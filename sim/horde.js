import { SCOUTS } from '../shared/depot.js'
import { ITEMS } from '../shared/catalog.js'
import { center, isTower } from './interaction.js'
import { economy, effect, log, random } from './settlement.js'
import { navigation, advance, reachable } from './navigation.js'

const kinds = [
  {hp:35,speed:1.16,hit:5},
  {hp:23,speed:1.85,hit:4},
  {hp:105,speed:0.92,hit:10},
  {hp:395,speed:0.76,hit:22}
]

function spawn(w,x,y,kind) {
  const data = kinds[kind]
  w.zombies.push({
    id:++w.serial,kind,x,y,dir:Math.atan2(-x,-y),hp:data.hp,maxHp:data.hp,attacking:false,
    speed:data.speed*(0.87+random(w)*0.26),slow:0,cooldown:random(w)*0.5,
    next:-1,plan:-1,jx:random(w)*0.84-0.42,jy:random(w)*0.84-0.42
  })
  return w.zombies.at(-1)
}

// The scouts are part of this wave's roster. Patrol offsets stay inside a
// reserved street space. On warning they join the assault on the same routes.
export function scouts(w) {
  const grid = navigation(w)
  const taken = new Set(w.terrain.map(t=>t.x+','+t.y))
  for (const s of w.structures) {
    const size = ITEMS[s.item].size
    for (let dx=0;dx<size;dx++) for (let dy=0;dy<size;dy++) taken.add((s.x+dx)+','+(s.y+dy))
  }
  const assign = (x,y,i,radius=.3) => {
    const key = Math.round(x)+','+Math.round(y)
    if (taken.has(key) || !reachable(grid,x,y)) return false
    if (w.wave>1) taken.add(key)
    const z = spawn(w,x,y,i%5===1 ? 1 : 0)
    z.patrol = {x,y,radius,angle:random(w)*Math.PI*2}
    w.spawned++
    return true
  }
  if (w.wave===1) {
    // Dense knots by the crossing, scattered stragglers at either end.
    // Reject near-overlaps so walkers have room to turn around one another.
    const knots = [[8.6,.25],[9.1,-2.3],[9.7,-.2],[10.2,-2.8],[10.5,-4.2],[11.6,-3.3],[11.9,-1]]
    for (let i=0;i<SCOUTS;i++) {
      for (let attempt=0;attempt<60;attempt++) {
        const [cx,cy] = knots[(i+Math.floor(attempt/8))%knots.length]
        const x = cx+random(w)*1.5-.75, y = cy+random(w)*2-1
        if (w.zombies.some(z=>(z.x-x)**2+(z.y-y)**2<.25)) continue
        if (assign(x,y,i,.14)) break
      }
    }
    patrol(w,0)
    return
  }
  for (let i=0;i<12;i++) {
    const side = w.approach[i%w.approach.length]
    const along = i%2===0 ? -(1+i/2) : (i+1)/2
    const forward = side==='S' || side==='E' ? 1 : -1
    for (let d=15+i%4;d<=23;d++) {
      const x = side==='S' || side==='N' ? along : d*forward
      const y = side==='S' || side==='N' ? d*forward : along
      if (assign(x,y,i)) break
    }
  }
  patrol(w,0)
}

export function patrol(w,dt) {
  if (w.phase === 'warning') {
    const grid = navigation(w)
    for (const z of w.zombies) {
      advance(grid,z,dt*0.145)
      z.attacking = false
    }
    return
  }
  for (const z of w.zombies) {
    const anchor = z.patrol
    const p = anchor.angle + w.elapsed*(0.52+z.speed*0.14)
    z.x = anchor.x+Math.sin(p)*anchor.radius*1.2
    z.y = anchor.y+Math.cos(p)*anchor.radius
    z.dir = Math.atan2(Math.cos(p)*0.36,-Math.sin(p)*0.3)
  }
}

function arrivals(w,dt) {
  w.waveAge += dt
  const total = Math.floor(w.waveSize * Math.min(1,0.2+w.waveAge/11))
  while (w.spawned < total) {
    const side = w.approach[w.spawned++ % w.approach.length]
    if (w.wave===1) {
      // The main group approaches from the north end of the eastern avenue.
      const z = spawn(w,9+random(w)*4,-21-random(w)*2,random(w)>.77?1:0)
      z.street = true
      continue
    }
    const edge = (side === 'N' || side === 'W' ? -1 : 1)*(23.88-random(w)*1.9)
    const along = (random(w)*2-1)*18
    const r = random(w)
    let kind = 0
    if (w.wave >= 3 && r < [0,0,0,0.012,0.024,0.042][w.wave]) kind = 3
    else if (w.wave >= 2 && r < w.wave*0.044) kind = 2
    else if (r > 0.77) kind = 1
    if (side === 'N' || side === 'S') spawn(w,along,edge,kind)
    else spawn(w,edge,along,kind)
  }
}

function targetOf(w,s) {
  let result = null, best = Infinity
  const reach = s.range*s.range
  for (const z of w.zombies) {
    if (z.hp <= 0 || (z.x-s.x)**2+(z.y-s.y)**2 > reach) continue
    const threat = z.x*z.x+z.y*z.y - (z.attacking ? 12 : 0) + (s.item==='frost' && z.slow>0.45 ? 200 : 0)
    if (threat < best) {best=threat;result=z}
  }
  return result
}

function fire(w,s,dt) {
  if (!s.active || !isTower(s.item)) return
  s.cooldown -= dt*(w.boostLeft>0 ? 2 : 1)
  if (s.cooldown > 0) return
  const target = targetOf(w,s)
  if (!target) {s.cooldown=0.12;return}
  const unit = ITEMS[s.item]
  const damage = Math.round(unit.damage*[0,1,1.55,2.25][s.level])
  const duration = {coil:0.22,flare:0.42,frost:0.55}[s.item]
  effect(w,s.item,s,target,duration)
  s.cooldown = Math.max(-dt*2,s.cooldown)+unit.interval
  target.hp -= damage
  if (s.item === 'frost') target.slow = 2.35
  let left = unit.targets-1
  for (const z of w.zombies) {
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
  for (const s of w.structures) fire(w,s,dt)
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
