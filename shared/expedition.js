// World units are grid cells. Interactions use the closest occupied cell,
// including the far end of a bus or the back of a large apartment block.
export const BAG_CAPACITY = 120
export const REACH = 1.75
export const STARTER_ID = 'starter'
export const TIMBER_ID = 'timber'
export const CAMP_LIMIT = 64
export const CAMP_REACH = 6
export const DISTRICTS = [
  {x:0,y:-48,name:'北部旧公寓',focus:'物资',bonus:{gold:2}},
  {x:0,y:48,name:'南部林场',focus:'木材',bonus:{wood:2}},
  {x:-48,y:0,name:'西部拆车厂',focus:'废料',bonus:{stone:2}},
  {x:48,y:0,name:'东部货运场',focus:'综合',bonus:{gold:1,wood:1,stone:1}}
]

export const bagLoad = bag => bag.gold+bag.wood+bag.stone
export const atDepot = (p,state) => !!state.camp && Math.max(Math.abs(p.x-state.camp.x),Math.abs(p.y-state.camp.y))<=4.5
export function siteDistance(p,site) {
  return Math.hypot(
    Math.max(0,site.x-p.x,p.x-site.x-site.w+1),
    Math.max(0,site.y-p.y,p.y-site.y-site.h+1)
  )
}
export function nearestSite(state,p) {
  let nearest = null, distance = REACH
  for (const site of state.sites) {
    const d = siteDistance(p,site)
    if (d<=distance) {nearest=site;distance=d}
  }
  return nearest
}
