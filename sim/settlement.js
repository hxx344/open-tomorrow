import { DEPOT, EAST_GAPS, depotTerrain } from '../shared/depot.js'
import { ITEMS } from '../shared/catalog.js'
import { center, inCoverage, incomeFor, isTower, placementError, shortage, costFor } from './interaction.js'

export const ok = (message='') => ({ok:true,message})
export const fail = message => ({ok:false,message})
export function random(w) {
  w.rng = (Math.imul(w.rng,1664525)+1013904223)>>>0
  return w.rng/4294967296
}

export function log(w,line) {
  w.log.push(line)
  if (w.log.length > 9) w.log.shift()
}

export function effect(w,type,from,to,duration) {
  if (w.effects.length >= 120) w.effects.shift()
  w.effects.push({id:++w.serial,type,x:from.x,y:from.y,tx:to.x,ty:to.y,life:duration})
}

function erect(w,item,x,y) {
  const unit = ITEMS[item]
  const s = {id:'s'+ ++w.serial,item,x,y,hp:unit.hp,maxHp:unit.hp,
    level:1,range:unit.range,powered:true,active:true,reason:'',recovery:0,cooldown:0}
  w.structures.push(s)
  w.layout++
  return s
}

export function settlement(w) {
  w.terrain = depotTerrain(()=>random(w))
  for (const [item,x,y] of DEPOT) erect(w,item,x,y)
  for (let y=-7;y<=7;y++) {
    if (!EAST_GAPS.some(g=>g.y===y)) erect(w,'wall',7,y)
  }
  for (const sign of [-1,1]) {
    for (const x of [-5,-4,-3,-2,2,3,4,5,6]) erect(w,'wall',x,7*sign)
    for (const y of [3,4,5]) erect(w,'wall',-7,y*sign)
  }
  erect(w,'wall',-7,2)
  economy(w)
}

const priority = {plant:0,relay:1,house:2,farm:3,coil:4,flare:4,frost:4,clinic:5,mill:6,quarry:6}
function addValues(target,data,factor=1) {
  for (const [k,v] of Object.entries(data)) target[k] += v*factor
}

// Allocate shared capacity from the core outwards. Only a working relay can
// connect the next one. Disconnected islands never energise themselves.
export function economy(w) {
  const r = w.resources
  const core = ITEMS.core
  Object.assign(r,{food:core.food,power:core.power,workers:core.workers,pop:core.pop})
  w.rates = {...core.income}
  w.clinics = 0
  const others = w.structures.filter(s => s.item !== 'wall' && s.item !== 'core')
    .sort((a,b) => priority[a.item]-priority[b.item])
  for (const s of others) {
    s.powered = s.active = false
    s.reason = '电网断开'
  }
  let changed = true
  while (changed) {
    changed = false
    for (const s of others) {
      if (s.active || !inCoverage(w,s.item,s.x,s.y)) continue
      const u = ITEMS[s.item]
      s.powered = u.power+r.power >= 0
      if (!s.powered) {s.reason='电力不足';continue}
      if (r.workers+u.workers < 0) {s.reason='缺少工人';continue}
      s.active = true
      s.reason = ''
      changed = true
      r.pop += u.pop
      r.workers += u.workers
      r.food += u.food
      r.power += u.power
      if (s.item === 'clinic') w.clinics++
      addValues(w.rates,incomeFor(w,s.item,s.x,s.y))
    }
  }
}

export function harvest(w) {
  addValues(w.resources,w.rates)
  const famine = w.resources.food < 0 ? Math.min(10,Math.ceil(-w.resources.food/3)) : 0
  w.infection = Math.min(100,Math.max(0,w.infection+famine-w.clinics*4))
  if (famine && !w.hungry) log(w,'口粮不足，感染正在蔓延。恢复社区菜地供给。')
  w.hungry = !!famine
}

function activity(w,p,s,label) {
  if (Object.values(w.players).filter(other=>other.online).length<2) return
  w.activity = w.activity.filter(a=>a.player!==p.id)
  w.activity.push({...center(s),player:p.id,label:label+ITEMS[s.item].name,life:3})
}

function build(w,p,a) {
  const {item,x,y} = a
  if (typeof item !== 'string') return fail('未知设施')
  const error = placementError(w,item,x,y)
  if (error) return fail(error)
  addValues(w.resources,ITEMS[item].cost,-1)
  const s = erect(w,item,x,y)
  activity(w,p,s,'建造')
  if (item !== 'wall') {
    economy(w)
    log(w,p.name+' 建成了'+ITEMS[item].name)
  }
  return ok(s.active ? '已建造'+ITEMS[item].name : s.reason)
}

export function construction(w,p,a) {
  if (a.type === 'build') return build(w,p,a)
  const s = w.structures.find(t => t.id === a.id)
  if (!s) return fail('建筑已不存在')
  const data = ITEMS[s.item]
  const cost = costFor(w,a)
  if (s.recovery > 0 && a.type !== 'upgrade') return fail('受袭后 2 秒内不能维修或拆除')
  if (a.type === 'demolish') {
    if (s.item === 'core') return fail('不能拆除客运站')
    addValues(w.resources,cost)
    activity(w,p,s,'拆除')
    w.structures.splice(w.structures.indexOf(s),1)
    w.layout++
    if (s.item !== 'wall') economy(w)
    return ok('已拆除'+data.name+'，按剩余耐久回收材料')
  }
  const error = shortage(w,cost)
  if (error) return fail(error)
  if (a.type === 'repair') {
    if (s.hp >= s.maxHp) return fail('建筑完好')
    addValues(w.resources,cost,-1)
    s.hp = s.maxHp
    activity(w,p,s,'维修')
    return ok('已修复'+data.name)
  }
  if (a.type !== 'upgrade' || s.level >= data.maxLevel) return fail('无法继续升级')
  addValues(w.resources,cost,-1)
  s.level++
  activity(w,p,s,'升级')
  const old = s.maxHp
  s.maxHp = Math.round(data.hp*(s.level === 2 ? 1.7 : 2.7))
  s.hp = Math.max(1,Math.round(s.hp*s.maxHp/old))
  if (isTower(s.item)) s.range = data.range + (s.level-1)*0.5
  w.layout++
  return ok(data.name+' 已升至 '+s.level+' 级')
}
