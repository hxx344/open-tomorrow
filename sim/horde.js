import { DISTRICTS } from '../shared/expedition.js'
import { ITEMS } from '../shared/catalog.js'
import { center, dist2, isTower, LIMIT } from './interaction.js'
import { economy, effect, log, random } from './settlement.js'
import { navigation, advance, reachable, passable, walkingGrid } from './navigation.js'
import { hurt } from './expedition.js'

const kinds = [
  {hp:35,speed:1.16,hit:5},
  {hp:23,speed:1.85,hit:4},
  {hp:105,speed:0.92,hit:10},
  {hp:395,speed:0.76,hit:22}
]

function spawn(w,x,y,kind,roaming=false) {
  const data = kinds[kind]
  const pool = roaming ? w.roamers : w.zombies
  pool.push({
    id:++w.serial,kind,x,y,dir:Math.atan2(-x,-y),hp:data.hp,maxHp:data.hp,attacking:false,roaming,
    speed:data.speed*(0.87+random(w)*0.26),slow:0,cooldown:random(w)*0.5,
    next:-1,plan:-1,jx:random(w)*0.84-0.42,jy:random(w)*0.84-0.42
  })
  return pool.at(-1)
}

// Walkers hunt around their own neighbourhood, never count towards a timed
// assault, and cannot keep a wave alive when a survivor is far from home.
export function wanderers(w) {
  const grid=walkingGrid(w)
  const place = (x,y,kind) => {
    if (!passable(grid,x,y)) return
    const z=spawn(w,x,y,kind,true)
    z.patrol={x,y,angle:random(w)*Math.PI*2,radius:1.2}
  }
  for (const d of DISTRICTS) {
    const dx=Math.sign(d.x),dy=Math.sign(d.y)
    for (const side of [-1,1]) {
      place(d.x+side*5,d.y+.8,0)
      place(d.x-.8,d.y+side*6,1)
      place(d.x+side*9,d.y-.8,2)
      place(dx*27+dy*side,dy*27+dx*side,side===1 ? 0 : 1)
      place(dx*71+dy*side,dy*71+dx*side,0)
    }
  }
}

function exposed(w) {
  return Object.values(w.players).filter(p=>p.online && !p.down)
}

function bite(w,z,p) {
  z.attacking=true
  z.dir=Math.atan2(p.x-z.x,p.y-z.y)
  if (z.cooldown>0) return
  z.cooldown=1
  hurt(w,p,[12,10,18,30][z.kind])
}

function prowl(w,z,grid,players,dt) {
  const home=z.patrol
  let target=null, best=z.roaming ? 36 : 6.25
  for (const p of players) {
    if (p.down) continue
    const d=dist2(p,z)
    if (d<best && dist2(p,home)<100) {best=d;target=p}
  }
  z.cooldown=Math.max(0,z.cooldown-dt)
  z.slow=Math.max(0,z.slow-dt)
  z.attacking=false
  if (target && best<=.85**2) {
    bite(w,z,target)
    return
  }
  const angle=home.angle+w.elapsed*(.52+z.speed*.14)
  const tx=target?.x ?? home.x+Math.sin(angle)*home.radius*1.2
  const ty=target?.y ?? home.y+Math.cos(angle)*home.radius
  const dx=tx-z.x,dy=ty-z.y
  const speed=z.speed*(z.slow>0 ? .46 : 1)*(target && w.phase==='wave'?1.3:1)
  const share=Math.min(1,speed*dt/Math.max(.001,Math.hypot(dx,dy)))
  z.dir=Math.atan2(dx,dy)
  if (passable(grid,z.x+dx*share,z.y)) z.x+=dx*share
  if (passable(grid,z.x,z.y+dy*share)) z.y+=dy*share
}

export function roam(w,dt) {
  const grid=walkingGrid(w),players=exposed(w)
  if (w.phase!=='wave') for (const s of w.structures) fire(w,s,dt,w.roamers)
  let alive=0
  for (const z of w.roamers) {
    if (z.hp<=0) {
      w.kills++
      effect(w,'death',z,z,.45)
      continue
    }
    w.roamers[alive++]=z
    prowl(w,z,grid,players,dt)
  }
  w.roamers.length=alive
}

// Start outside the most distant fortification on each front. Picking only
// reachable, empty cells avoids stragglers trapped inside ruined city blocks.
function perimeter(w) {
  const edge={N:-LIMIT,W:-LIMIT,S:-LIMIT,E:-LIMIT}
  for (const s of w.structures) {
    const n=ITEMS[s.item].size-1
    edge.N=Math.max(edge.N,-s.y)
    edge.W=Math.max(edge.W,-s.x)
    edge.S=Math.max(edge.S,s.y+n)
    edge.E=Math.max(edge.E,s.x+n)
  }
  return edge
}

function entry(grid,side,distance,along) {
  const axis=side==='W'||side==='E'
  const sign=side==='N'||side==='W' ? -1 : 1
  const first=Math.min(LIMIT,distance)
  for (let i=0;i<=LIMIT*4;i++) {
    const a=along+(i%2 ? (i+1)/2 : -i/2)
    if (Math.abs(a)>LIMIT) continue
    for (let d=first;d<=Math.min(first+4,LIMIT);d++) {
      const x=axis ? d*sign : a, y=axis ? a : d*sign
      if (passable(grid,x,y) && reachable(grid,x,y)) return {x,y}
    }
  }
  // Only possible if a whole edge is occupied. Approach that edge from its
  // nearest open corner instead of repeatedly spawning into the same wall.
  return null
}

// A warning party appears on the announced front(s) of this particular camp.
export function scouts(w) {
  const grid=walkingGrid(w),bounds=perimeter(w)
  const count=w.wave===1 ? 6 : 12
  for (let i=0;i<count;i++) {
    const side=w.approach[i%w.approach.length]
    const axis=side==='E'||side==='W'
    const along=(axis ? w.camp.y : w.camp.x)+(i%2 ? 1 : -1)*(1+Math.floor(i/2))
    const front=(axis ? w.camp.x : w.camp.y)*(side==='E'||side==='S' ? 1 : -1)
    const pos=entry(grid,side,Math.max(front+13,bounds[side]+4)+i%4,along)
    if (!pos) continue
    const z=spawn(w,pos.x,pos.y,i%5===1 ? 1 : 0)
    z.patrol={...pos,radius:.3,angle:random(w)*Math.PI*2}
    w.spawned++
  }
}

export function patrol(w,dt) {
  const players=exposed(w)
  if (w.phase === 'warning') {
    const grid = navigation(w)
    for (const z of w.zombies) {
      advance(grid,z,dt*0.145)
      z.attacking = false
      z.cooldown=Math.max(0,z.cooldown-dt)
      for (const p of players) if (!p.down && dist2(z,p)<=.85**2) {bite(w,z,p);break}
    }
    return
  }
  const grid=walkingGrid(w)
  for (const z of w.zombies) prowl(w,z,grid,players,dt)
}

function arrivals(w,dt) {
  w.waveAge += dt
  const total = Math.floor(w.waveSize * Math.min(1,0.2+w.waveAge/11))
  if (w.spawned>=total) return
  const bounds=perimeter(w),grid=walkingGrid(w)
  while (w.spawned < total) {
    const side = w.approach[w.spawned++ % w.approach.length]
    const axis=side==='E'||side==='W'
    const front=(axis ? w.camp.x : w.camp.y)*(side==='E'||side==='S' ? 1 : -1)
    const edge=Math.max(front+(w.wave===1 ? 16 : 23),bounds[side]+5)+random(w)*2
    const along=(axis ? w.camp.y : w.camp.x)+(random(w)*2-1)*(w.wave===1 ? 3 : 16)
    const pos=entry(grid,side,edge,along) || entry(grid,'N',LIMIT,0) || entry(grid,'S',LIMIT,0)
    if (!pos) continue
    const r = random(w)
    let kind = 0
    if (w.wave >= 3 && r < [0,0,0,0.012,0.024,0.042][w.wave]) kind = 3
    else if (w.wave >= 2 && r < w.wave*0.044) kind = 2
    else if (r > 0.77) kind = 1
    spawn(w,pos.x,pos.y,kind)
  }
}

function targetOf(enemies,s,camp) {
  let result = null, best = Infinity
  const reach = s.range*s.range
  for (const z of enemies) {
    if (z.hp <= 0 || (z.x-s.x)**2+(z.y-s.y)**2 > reach) continue
    const threat = dist2(z,camp) - (z.attacking ? 12 : 0) + (s.item==='frost' && z.slow>0.45 ? 200 : 0)
    if (threat < best) {best=threat;result=z}
  }
  return result
}

function fire(w,s,dt,enemies) {
  if (!s.active || !isTower(s.item)) return
  s.cooldown -= dt*(w.boostLeft>0 ? 2 : 1)
  if (s.cooldown > 0) return
  const target = targetOf(enemies,s,w.camp)
  if (!target) {s.cooldown=0.12;return}
  const unit = ITEMS[s.item]
  const damage = Math.round(unit.damage*[0,1,1.55,2.25][s.level])
  const duration = {coil:0.22,flare:0.42,frost:0.55}[s.item]
  effect(w,s.item,s,target,duration)
  s.cooldown = Math.max(-dt*2,s.cooldown)+unit.interval
  target.hp -= damage
  if (s.item === 'frost') target.slow = 2.35
  let left = unit.targets-1
  for (const z of enemies) {
    if (z === target || z.hp<=0 || (z.x-target.x)**2+(z.y-target.y)**2>unit.splash**2) continue
    if (s.item === 'frost') z.slow = 2.35
    z.hp -= s.item === 'coil' ? Math.round(damage*0.54) : damage
    if (!--left) break
  }
}

function breach(w,s) {
  const pos = center(s)
  effect(w,'break',pos,pos,0.8)
  if (s.item === 'core') {
    s.hp = 0
    return
  }
  w.structures.splice(w.structures.indexOf(s),1)
  w.layout++
  if (s.item === 'wall') return
  if (s.item === 'house') {
    w.infection = Math.min(100,w.infection+18)
    for (let i=0;i<5;i++) spawn(w,s.x+random(w),s.y+random(w),i===0?1:0)
    log(w,'临时宿舍被攻破，5 名居民转化成了感染者。')
  } else {
    w.infection = Math.min(100,w.infection+5)
    log(w,ITEMS[s.item].name+' 已失守，感染升高。')
  }
}

export function combat(w,dt) {
  arrivals(w,dt)
  const enemies=w.zombies.concat(w.roamers),players=exposed(w)
  for (const s of w.structures) fire(w,s,dt,enemies)
  const grid = navigation(w)
  let living = 0
  const fallen = new Set()
  for (const z of w.zombies) {
    if (z.hp <= 0) {
      w.kills++
      if (w.effects.length < 80) effect(w,'death',z,z,0.45)
      continue
    }
    w.zombies[living++] = z
    z.slow = Math.max(0,z.slow-dt)
    z.cooldown -= dt*(z.slow>0 ? 0.48 : 1)
    const s = advance(grid,z,dt)
    for (const p of players) if (!p.down && dist2(z,p)<=.85**2) {bite(w,z,p);break}
    if (!s || s.hp<=0 || z.cooldown>0) continue
    s.hp = Math.max(0,s.hp-kinds[z.kind].hit)
    s.recovery = 2
    z.cooldown = 1
    if (s.hp === 0) fallen.add(s)
  }
  w.zombies.length = living
  if (fallen.size) {
    for (const s of fallen) breach(w,s)
    economy(w)
  }
}
