import { ITEMS } from '../shared/catalog.js'
import { LIMIT } from './interaction.js'

const SIDE = LIMIT*2+1, CELLS = SIDE*SIDE
const cache = new WeakMap()
const cardinal = [-1,1,-SIDE,SIDE]
const directions = cardinal.concat([-SIDE-1,-SIDE+1,SIDE-1,SIDE+1])
const cell = (x,y) => Math.round(x)+LIMIT+(Math.round(y)+LIMIT)*SIDE
const xOf = i => i%SIDE-LIMIT
const yOf = i => Math.floor(i/SIDE)-LIMIT

// Compute one reverse field for the entire horde. Breachable structures have
// a cost in walking distance. Impassable natural obstacles are never entered.
function field(w) {
  const dist = new Float32Array(CELLS).fill(Infinity)
  const cost = new Uint8Array(CELLS)
  const sites = new Array(CELLS)
  for (const t of w.terrain) cost[cell(t.x,t.y)] = 255
  const queue = [], queued = new Uint8Array(CELLS)
  for (const s of w.structures) {
    const n = ITEMS[s.item].size
    for (let dx=0;dx<n;dx++) for (let dy=0;dy<n;dy++) {
      const i = cell(s.x+dx,s.y+dy)
      sites[i] = s
      if (s.item === 'core') {
        dist[i] = 0
        queue.push(i)
        queued[i] = 1
      } else cost[i] = s.item === 'wall' ? 3+s.level*2 : 3
    }
  }
  for (let head=0;head<queue.length;head++) {
    const i = queue[head]
    queued[i] = 0
    const distance = dist[i]+cost[i]+1
    for (const delta of cardinal) {
      const j = i+delta
      if (j<0 || j>=CELLS || cost[j]===255 || dist[j]<=distance || Math.abs(i%SIDE-j%SIDE)>1) continue
      dist[j] = distance
      if (!queued[j]) {queued[j]=1;queue.push(j)}
    }
  }
  const grid = {layout:w.layout,sites,cost,dist,traffic:new Uint16Array(CELLS)}
  cache.set(w,grid)
  return grid
}

export function walkingGrid(w) {
  let grid = cache.get(w)
  if (!grid || grid.layout !== w.layout) grid = field(w)
  return grid
}

// Feet stay within the open part of a cell. Friendly patrols can use the
// gates in our walls. Infected still have to go around or breach them.
export function passable(grid,x,y,friendly=false) {
  if (Math.abs(x)>LIMIT || Math.abs(y)>LIMIT) return false
  for (let a=Math.round(x-.16);a<=Math.round(x+.16);a++) {
    for (let b=Math.round(y-.16);b<=Math.round(y+.16);b++) {
      const i = cell(a,b)
      if (grid.cost[i]===255 || (grid.sites[i] && !(friendly && grid.sites[i].item==='wall'))) return false
    }
  }
  return true
}

export function navigation(w) {
  const grid = walkingGrid(w)
  grid.traffic.fill(0)
  for (const z of w.zombies) grid.traffic[z.next>=0 ? z.next : cell(z.x,z.y)]++
  return grid
}

export function reachable(grid,x,y) {
  return Number.isFinite(grid.dist[cell(x,y)])
}

function nextCell(grid,i,z) {
  const {dist,cost,traffic} = grid
  let best = Infinity, target = i
  const x = i%SIDE
  // Heavy brutes and stragglers break into nearby buildings instead of
  // following the entire crowd through a single gap to the core.
  if (z.kind === 3 || z.id%5===0) {
    for (const delta of cardinal) {
      const j = i+delta
      if (grid.sites[j] && Math.abs(x-j%SIDE)<=1) return j
    }
  }
  for (let k=0;k<directions.length;k++) {
    const j = i+directions[k]
    if (j<0 || j>=CELLS || dist[j]>=dist[i] || Math.abs(x-j%SIDE)>1) continue
    if (k>=4) {
      // Never cut diagonally across a wall corner.
      const dx = j%SIDE-x
      if (cost[i+dx] || cost[j-dx]) continue
    }
    const score = dist[j]+cost[j]+(k>=4 ? 0.42 : 0)+Math.min(5,traffic[j]*0.24)+((z.id*23+j*13)%29)/45
    if (score < best) {
      best = score
      target = j
    }
  }
  return target
}

export function advance(grid,z,dt) {
  if (z.plan !== grid.layout || z.next < 0) {
    const i = cell(z.x,z.y)
    z.next = grid.sites[i] ? i : nextCell(grid,i,z)
    z.plan = grid.layout
    grid.traffic[z.next]++
  }
  const j = z.next, site = grid.sites[j]
  const tx = xOf(j), ty = yOf(j)
  const dx = tx-z.x+(site || Math.abs(tx)===LIMIT ? 0 : z.jx)
  const dy = ty-z.y+(site || Math.abs(ty)===LIMIT ? 0 : z.jy)
  const d = Math.sqrt(dx*dx+dy*dy)
  z.dir = Math.atan2(dx,dy)
  z.attacking = !!site && d<=0.92
  if (z.attacking) return site
  const speed = z.speed*(z.slow>0 ? 0.46 : 1)*(grid.traffic[j]>6 ? 0.8 : 1)
  const step = Math.min(speed*dt,d)
  if (d > 0) {
    z.x += dx*step/d
    z.y += dy*step/d
  }
  if (d<=step) z.next = -1
  return null
}
