import { DISTRICTS, STARTER_ID, TIMBER_ID } from './expedition.js'

// Street fixtures use the same grid as structures, movement and placement.
const fixtures = {
  depot:     ['旧客运站',2.8,6,  58,24,25],
  wood:      ['树丛',    1.3,2.2, 3,28, 0],
  stone:     ['废料堆',  1.4,2.5, 8, 0,24],
  apartment: ['废弃公寓',2.8,6,  53,17,10],
  bus:       ['旧巴士',  2.2,4,  48,10,23],
  island:    ['交通岛',  1.2,2.8, 0,14,13],
  car:       ['废车',    1.6,2,  34, 6,14]
}

export function depotSites(random) {
  const sites = [], used = new Set()
  function put(type,x,y,w=1,h=1,options={}) {
    for (let i=x;i<x+w;i++) for (let j=y;j<y+h;j++) if (used.has(i+','+j)) return
    for (let i=x;i<x+w;i++) for (let j=y;j<y+h;j++) used.add(i+','+j)
    const [name,duration,clearTime,gold,wood,stone] = fixtures[type]
    sites.push({id:'t'+(sites.length+1),type,name,x,y,w,h,duration,clearTime,loot:{gold,wood,stone},...options})
  }
  // The first two searches fill a pack together. Teammates can search the
  // station and nearby scrap yard instead of competing for a single cache.
  put('car',2,10,1,2,{id:STARTER_ID,loot:{gold:60,wood:4,stone:16}})
  put('wood',4,8,2,2,{id:TIMBER_ID,loot:{gold:8,wood:32,stone:0}})
  put('depot',-7,2,5,5)
  put('car',-5,-4,1,2)
  put('stone',4,-5,2,2)
  put('car',-3,9,1,2)
  put('wood',-6,10,2,2)
  put('stone',6,10,2,1)
  put('bus',-5,15,1,4)
  put('car',4,16,1,2)
  put('wood',-8,-2,2,2)
  put('stone',-5,-6,4,1)
  put('wood',-7,-8,4,1)
  put('wood',3,-8,3,1)
  put('wood',8,-9,1,2)
  put('bus',8,3,1,4)
  put('island',11,2,1,5)
  put('island',14,3)
  put('car',13,3,1,2)
  put('car',8,-12,1,2)
  put('car',-9,-6,1,2)
  put('car',-8,5,1,2)
  put('car',14,-10,1,2)
  // Break up the old ring of flats. Wide plots to the south and west are
  // reserved for player-led expansion, and all remaining flats can be cleared.
  put('apartment',-7,-13,6,3)
  put('apartment',3,-13,5,3)
  put('apartment',-15,-8,3,6)
  put('apartment',16,-7,3,6)
  put('apartment',16,4,3,6)
  put('apartment',-11,17,5,3)
  put('apartment',6,17,6,3)
  put('wood',-17,6,3,3)
  put('stone',-12,13,3,2)
  put('car',-17,2,1,2)
  put('car',-3,-16,1,2)
  put('stone',4,-17,3,2)
  put('wood',-16,-16,3,2)

  // Keep the arterial roads and the blocks at ±48 navigable for every seed.
  const road = (x,y) => Math.abs(x)<=1 || Math.abs(y)<=1 ||
    Math.abs(Math.abs(x)-48)<=1 || Math.abs(Math.abs(y)-48)<=1 || (x>=9 && x<=13)
  function outlying(type,x,y,w,h,options) {
    for (let i=x;i<x+w;i++) for (let j=y;j<y+h;j++) {
      if (Math.max(Math.abs(i),Math.abs(j))>78 || road(i,j)) return
    }
    put(type,x,y,w,h,options)
  }
  const regional = [
    ['apartment',6,3,{gold:240,wood:30,stone:20}],
    ['wood',3,3,{gold:20,wood:200,stone:10}],
    ['stone',3,2,{gold:35,wood:15,stone:190}],
    ['bus',1,4,{gold:170,wood:50,stone:60}]
  ]
  for (const [index,d] of DISTRICTS.entries()) {
    const [type,w,h,loot] = regional[index]
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      const x=d.x+(sx===1?2:-1-w),y=d.y+(sy===1?2:-1-h)
      outlying(type,x,y,w,h,{district:d.name,name:d.name+' · '+fixtures[type][0],loot:{...loot}})
      if (index===3) outlying('stone',d.x+(sx===1?5:-7),d.y+(sy===1?3:-5),3,3)
      if (index===1) outlying('wood',d.x+(sx===1?6:-7),d.y+(sy===1?5:-7),2,3)
    }
  }
  // Sparse and dense blocks alternate. The same seed reconstructs the entire
  // street plan, and the individual rectangular footprints never intersect.
  const rand = n => Math.floor(random()*n)
  const mix = [
    ['wood',2,2],['wood',2,3],['stone',2,2],['car',1,2],['car',1,2],
    ['apartment',6,3],['apartment',3,6],['bus',1,4],['island',1,4]
  ]
  for (let bx=-80;bx<80;bx+=16) for (let by=-80;by<80;by+=16) {
    const density = 5+rand(6)
    for (let i=0;i<density;i++) {
      const [type,w,h] = mix[rand(mix.length)]
      const x=bx+1+rand(15-w), y=by+1+rand(15-h)
      if (Math.max(Math.abs(x+w/2),Math.abs(y+h/2))<21) continue
      if (DISTRICTS.some(d=>Math.hypot(d.x-x,d.y-y)<9)) continue
      outlying(type,x,y,w,h)
    }
  }
  return sites
}

export function terrainFrom(sites) {
  const cells = []
  for (const s of sites) {
    if (s.type==='bag') continue
    for (let x=s.x;x<s.x+s.w;x++) for (let y=s.y;y<s.y+s.h;y++) {
      cells.push({x,y,type:s.type,siteId:s.id})
    }
  }
  return cells
}
