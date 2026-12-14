import { atDepot, BAG_CAPACITY, bagLoad, nearestSite, REACH, siteDistance } from '../shared/expedition.js'
import { goods, LIMIT } from './interaction.js'
import { deliver, economy, fail, log, ok } from './settlement.js'
import { passable, walkingGrid } from './navigation.js'

const spawns = [[0,4],[-.25,3],[.25,3],[0,5]]
const emptyBag = () => ({gold:0,wood:0,stone:0})
const round = n => Math.round(n*1000)/1000
const clamp = v => Math.max(-LIMIT,Math.min(LIMIT,v))

export function survivor(slot,camp) {
  const [x,y] = camp ? [camp.x+(slot%2 ? .2 : -.2),camp.y+2+(slot<2 ? -.2 : .2)] : spawns[slot]
  return {x,y,dir:0,stamina:100,hp:100,down:0,bag:emptyBag(),action:null,found:[],
    delivered:0,searched:0,cleared:0,moving:false,running:false,input:null,hitDelay:0}
}

export function playerView(p) {
  const {input,winded,hitDelay,action,...view} = p
  return {...view,x:round(p.x),y:round(p.y),dir:round(p.dir),down:round(p.down),
    hp:Math.ceil(p.hp),stamina:round(p.stamina),bag:{...p.bag},found:[...p.found],
    action:action && {...action,left:round(action.left)}}
}

export function halt(p) {
  p.moving=p.running=false
  p.input=p.action=null
}

export function expeditionAction(w,p,a) {
  if (p.down) return fail('正在等待救援')
  if (a.type==='move') {
    if (![a.x,a.y].every(v=>Number.isFinite(v) && Math.abs(v)<=1)) return fail('移动方向无效')
    const length = Math.hypot(a.x,a.y)
    if (length<.001) {
      p.input=null
      p.moving=p.running=false
    } else {
      p.action=null
      p.input={x:a.x/length,y:a.y/length,run:a.run===true,left:.4}
      p.dir=Math.atan2(a.x,a.y)
    }
    return ok()
  }
  if (p.action) return fail('操作进行中，移动可取消')
  if (a.type==='drop') {
    if (!bagLoad(p.bag)) return fail('背包里没有物资')
    drop(w,p)
    return ok('背包已放在脚下，按 E 可以拾回')
  }
  const site = a.siteId===undefined ? nearestSite(w,p) : w.sites.find(s=>s.id===a.siteId)
  if (!site || siteDistance(p,site)>REACH) return fail('请先走近目标')
  if (Object.values(w.players).some(other=>other.action?.siteId===site.id)) return fail('队友正在处理这里')
  if (a.type==='gather') {
    if (bagLoad(p.bag)>=BAG_CAPACITY) return fail(w.camp ? '背包已满，回营卸货' : '背包已满，可放下背包换取材料')
    if (!bagLoad(site.loot)) return fail('这里已搜空，按 F 可清障')
  } else if (!site.clearTime) return fail('请按 E 取回背包')
  halt(p)
  const duration = a.type==='gather' ? site.duration : site.clearTime
  p.action={siteId:site.id,type:a.type,left:duration,duration}
  return ok()
}

function finish(w,p) {
  const {siteId,type} = p.action
  p.action=null
  const site = w.sites.find(s=>s.id===siteId)
  if (!site || siteDistance(p,site)>REACH) return
  if (type==='clear') {
    w.terrain = w.terrain.filter(t=>t.siteId!==site.id)
    w.sites = w.sites.filter(s=>s!==site)
    w.terrainRev++
    w.layout++
    p.cleared++
    economy(w)
    log(w,p.name+' 清除了'+site.name+'，地块已腾空。')
    return
  }
  const loot = {...site.loot}
  let free = BAG_CAPACITY-bagLoad(p.bag)
  const room = free
  // Share the available space proportionally. Partial searches and recovered
  // backpacks always leave the remainder on site, including rounding units.
  const fraction = Math.min(1,free/bagLoad(loot))
  for (const key of goods) {
    const amount = Math.floor(loot[key]*fraction)
    p.bag[key]+=amount
    loot[key]-=amount
    free-=amount
  }
  for (const key of goods) {
    const amount = Math.min(free,loot[key])
    p.bag[key]+=amount
    loot[key]-=amount
    free-=amount
  }
  if (room===free) return
  p.searched++
  for (const name of site.type==='bag' ? site.found : [site.district]) {
    if (name && !w.supplied.includes(name) && !p.found.includes(name)) p.found.push(name)
  }
  if (site.type==='bag' && !bagLoad(loot)) w.sites=w.sites.filter(s=>s!==site)
  else w.sites=w.sites.map(s=>s===site ? {...site,loot,found:[]} : s)
}

function drop(w,p) {
  w.sites=[...w.sites,{id:'b'+ ++w.serial,type:'bag',owner:p.id,name:p.name+'的背包',
    x:p.x,y:p.y,w:1,h:1,loot:p.bag,duration:.7,clearTime:0,found:p.found}]
  p.bag=emptyBag()
  p.found=[]
}

export function hurt(w,p,damage) {
  // A group arriving on one simulation tick should still leave a chance to
  // break contact, especially while searching an exposed district cache.
  if (p.hitDelay>0) return
  p.hitDelay=.75
  p.hp=Math.max(0,p.hp-damage)
  if (p.hp) return
  halt(p)
  p.down=6
  const dropped = bagLoad(p.bag)>0
  if (dropped) drop(w,p)
  log(w,p.name+' 倒地，6 秒后返回'+(w.camp?'营地':'出发点')+'。'+(dropped?'队员可按 E 拾取掉落的背包。':''))
}

function move(w,p,dt) {
  const input = p.input
  const running = input?.run && !p.winded
  p.moving=p.running=false
  if (input) {
    const grid = walkingGrid(w)
    const speed = running ? 5.2 : 3.2
    const t = Math.min(input.left,dt)
    const x = clamp(p.x+input.x*speed*t), y = clamp(p.y+input.y*speed*t)
    const oldX = p.x, oldY = p.y
    if (passable(grid,x,p.y,true)) p.x=x
    if (passable(grid,p.x,y,true)) p.y=y
    p.moving = p.x!==oldX || p.y!==oldY
    p.running = p.moving && running
    if ((input.left-=dt)<=1e-8) p.input=null
  }
  p.stamina=Math.max(0,Math.min(100,p.stamina+(p.running ? -13 : p.moving ? 5 : 14)*dt))
  if (p.stamina<=0) p.winded=true
  if (p.stamina>=35) p.winded=false
}

export function expeditions(w,dt) {
  for (const p of Object.values(w.players)) {
    if (!p.online) continue
    p.hitDelay=Math.max(0,p.hitDelay-dt)
    if (p.down) {
      p.down=Math.max(0,p.down-dt)
      if (p.down>1e-8) continue
      p.down=0
      p.x=w.camp?.x ?? 0
      p.y=w.camp ? w.camp.y+2 : 4
      p.hp=50
      p.stamina=100
    }
    move(w,p,dt)
    if (p.action && (p.action.left-=dt)<=1e-8) finish(w,p)
    if (atDepot(p,w)) {
      deliver(w,p)
      p.hp=Math.min(100,p.hp+dt*8)
    }
  }
}
