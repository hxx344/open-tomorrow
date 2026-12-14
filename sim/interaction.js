import { ITEMS } from '../shared/catalog.js'

export const LIMIT = 24
export const goods = ['gold','wood','stone']
const names = {gold:'物资',wood:'木材',stone:'废料'}
export const isTower = item => item === 'coil' || item === 'frost' || item === 'flare'

export function center(s) {
  const offset = (ITEMS[s.item].size-1)/2
  return {x:s.x+offset,y:s.y+offset}
}
export function dist2(a,b) {
  return (a.x-b.x)**2 + (a.y-b.y)**2
}
export function inCoverage(state,item,x,y) {
  const pos = center({item,x,y})
  return state.structures.some(s => s.active !== false && (s.item === 'core' || s.item === 'relay') &&
    dist2(center(s),pos) <= ITEMS[s.item].range**2)
}

export function incomeFor(state,item,x,y) {
  const data = ITEMS[item]
  if (item !== 'mill' && item !== 'quarry') return {...data.income}
  const type = item === 'mill' ? 'wood' : 'stone'
  let cells = 0
  for (const r of state.terrain) {
    if (r.type === type && r.x >= x-1 && r.x <= x+data.size && r.y >= y-1 && r.y <= y+data.size) cells++
  }
  return cells ? {[type]:data.income[type] + Math.min(cells,6)*2} : {}
}

function scaled(cost,amount,round=Math.ceil) {
  const result = {}
  for (const [k,v] of Object.entries(cost)) {
    const quantity = round(v*amount)
    if (quantity > 0) result[k] = quantity
  }
  return result
}

export function costFor(state,action) {
  if (action.type === 'build') return {...ITEMS[action.item]?.cost}
  if (action.type === 'boost' || action.type === 'ready') return {}
  const s = state.structures.find(v => v.id === action.id)
  if (!s) return {}
  const unit = ITEMS[s.item]
  if (action.type === 'upgrade') {
    if (s.level >= unit.maxLevel) return {}
    return scaled(unit.cost,s.level === 1 ? 0.7 : 1)
  }
  const invested = s.level === 3 ? 2.7 : s.level === 2 ? 1.7 : 1
  if (action.type === 'demolish') return scaled(unit.cost,invested * 0.5 * s.hp/s.maxHp,Math.floor)
  if (action.type === 'repair') {
    const base = s.item === 'core' ? {gold:160,wood:120,stone:90} : unit.cost
    return scaled(base,invested * 0.55 * (1-s.hp/s.maxHp))
  }
  return {}
}

export function shortage(state,cost) {
  for (const item of goods) {
    if (cost[item] > state.resources[item]) return '缺少' + (cost[item]-state.resources[item]) + ' ' + names[item]
  }
  return ''
}

export function placementError(state,item,x,y) {
  if (!Object.hasOwn(ITEMS,item) || item === 'core') return '不能建造这项设施'
  if (state.phase === 'lost' || state.phase === 'won') return '本局已结束'
  const unit = ITEMS[item], n = unit.size
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < -LIMIT || y < -LIMIT || x+n-1 > LIMIT || y+n-1 > LIMIT) return '超出地图边界'
  if (state.terrain.some(r => r.x >= x && r.x < x+n && r.y >= y && r.y < y+n)) return '此处有树木、废料或街道障碍'
  if (state.structures.some(s => x < s.x+ITEMS[s.item].size && x+n > s.x && y < s.y+ITEMS[s.item].size && y+n > s.y)) return '这里已有建筑'
  if (!inCoverage(state,item,x,y)) return '超出电网，请先建造配电箱'
  if (state.zombies.some(z => z.x >= x-0.55 && z.x <= x+n-0.45 && z.y >= y-0.55 && z.y <= y+n-0.45)) return '感染者占据了地块'
  if (item === 'mill' && !incomeFor(state,item,x,y).wood) return '木料场须紧邻树林'
  if (item === 'quarry' && !incomeFor(state,item,x,y).stone) return '回收站须紧邻废料堆'
  if (unit.workers < 0 && state.resources.workers < -unit.workers) return '可用工人不足，请建临时宿舍'
  if (unit.power < 0 && state.resources.power < -unit.power) return '电力不足，请建发电站'
  if (item === 'house' && state.resources.food < -unit.food) return '口粮不足，请建社区菜地'
  return shortage(state,unit.cost)
}
