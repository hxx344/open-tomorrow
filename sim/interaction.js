import { ITEMS } from '../shared/catalog.js'
import { CAMP_LIMIT, CAMP_REACH } from '../shared/expedition.js'

export const LIMIT = 80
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
  return cells ? {[type]:data.income[type]+(cells>=2?1:0)+(cells>=5?1:0)} : {}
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
    const base = s.item === 'core' ? {gold:60,wood:36,stone:16} : unit.cost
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

export function campCrew(state,x,y) {
  const pos=center({item:'core',x,y})
  return Object.values(state.players).filter(p=>p.online && !p.down && dist2(p,pos)<=CAMP_REACH**2)
}

export function campSupplies(state,x,y) {
  const total={gold:0,wood:0,stone:0}
  for (const p of campCrew(state,x,y)) for (const k of goods) total[k]+=p.bag[k]
  return total
}

// Most preview frames have the same layout and cursor. A player's exact
// footprint is checked separately on every call, but only crossing a grid
// boundary changes which cells this reachability test must visit.
const exits = new WeakMap()
function closesExit(state,x,y,n,players) {
  const signature = state.layout+'|'+players.map(p=>Math.round(p.x)+','+Math.round(p.y)).join('|')
  let previous = exits.get(state)
  if (previous?.signature!==signature) {
    previous={signature,tiles:new Map()}
    exits.set(state,previous)
  }
  const key=x+','+y+','+n
  if (!previous.tiles.has(key)) previous.tiles.set(key,blocksReturn(state,x,y,n,players))
  return previous.tiles.get(key)
}

// Test the proposed footprint on the same four-way grid as movement. A ring
// of towers must not imprison someone, including a temporarily offline player.
function blocksReturn(state,x,y,n,players) {
  const width = LIMIT*2+1
  const cell = (a,b) => (Math.round(b)+LIMIT)*width+Math.round(a)+LIMIT
  const open = new Uint8Array(width*width)
  for (const s of state.structures) {
    if (s.item==='wall') continue
    const size = ITEMS[s.item].size
    for (let i=0;i<size;i++) for (let j=0;j<size;j++) open[cell(s.x+i,s.y+j)]=1
  }
  for (const t of state.terrain) open[cell(t.x,t.y)]=1
  for (let i=0;i<n;i++) for (let j=0;j<n;j++) open[cell(x+i,y+j)]=1
  const camp=state.camp || center({item:'core',x,y})
  const queue = [cell(camp.x,camp.y+2)]
  if (open[queue[0]]) return true
  open[queue[0]]=2
  const goals = new Set(players.map(p=>cell(p.x,p.y)))
  let outside=false
  const steps = [-1,1,-width,width]
  for (let i=0;i<queue.length && (goals.size || !outside);i++) {
    const a = queue[i]
    goals.delete(a)
    if (a<width || a>=width*(width-1) || a%width===0 || a%width===width-1) outside=true
    for (const step of steps) {
      const b = a+step
      if (open[b]===0 && Math.abs(a%width-b%width)<=1) {
        open[b]=2
        queue.push(b)
      }
    }
  }
  return goals.size>0 || !outside
}

export function placementError(state,item,x,y,player) {
  if (!Object.hasOwn(ITEMS,item)) return '不能建造这项设施'
  if (state.phase === 'lost' || state.phase === 'won') return '本局已结束'
  const founding=item==='core'
  if (!state.camp && !founding) return '先搜集材料，按 B 扎营'
  if (founding && state.camp) return '小队已建成营地'
  const unit = ITEMS[item], n = unit.size
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < -LIMIT || y < -LIMIT || x+n-1 > LIMIT || y+n-1 > LIMIT) return '超出地图边界'
  if (founding) {
    const pos=center({item,x,y})
    if (Math.max(Math.abs(pos.x),Math.abs(pos.y))>CAMP_LIMIT) return '请在地图边缘向内 16 格扎营'
    if (!player?.online || player.down || dist2(player,pos)>CAMP_REACH**2) return '请走到营地中心 6 格内再扎营'
  }
  if (state.terrain.some(r => r.x >= x && r.x < x+n && r.y >= y && r.y < y+n)) return '走近障碍物，按 E 搜集、F 清障后再建造'
  if (state.structures.some(s => x < s.x+ITEMS[s.item].size && x+n > s.x && y < s.y+ITEMS[s.item].size && y+n > s.y)) return '这里已有建筑'
  if (!founding && !inCoverage(state,item,x,y)) return '超出电网，请先建造配电箱'
  const occupied = z => z.x >= x-.66 && z.x <= x+n-.34 && z.y >= y-.66 && z.y <= y+n-.34
  if (state.zombies.some(occupied) || state.roamers?.some(occupied)) return '感染者占据了地块'
  if (item === 'mill' && !incomeFor(state,item,x,y).wood) return '木料场须紧邻树林'
  if (item === 'quarry' && !incomeFor(state,item,x,y).stone) return '回收站须紧邻废料堆'
  if (unit.workers < 0 && state.resources.workers < -unit.workers) return '可用工人不足，请建临时宿舍'
  if (unit.power < 0 && state.resources.power < -unit.power) return '电力不足，请建发电站'
  if (item === 'house' && state.resources.food < -unit.food) return '口粮不足，请建社区菜地'
  const missing = shortage(founding ? {resources:campSupplies(state,x,y)} : state,unit.cost)
  if (missing || item==='wall') return missing
  const c=state.camp
  if (c && x<=c.x && x+n>c.x && y<=c.y+2 && y+n>c.y+2) return '请留出营地南口通道'
  const players = Object.values(state.players)
  if (players.some(occupied)) return '这里有队员，请先离开地块'
  if (closesExit(state,x,y,n,players)) return '请给队员留一条回营通道'
  return ''
}
