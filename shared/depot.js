// Street fixtures use the same grid as structures, movement and placement.
// Reserve the four approach corridors and the eastbound road for the opening.
export const EAST_GAPS = [{x:7,y:-1},{x:7,y:0}]
export const SCOUTS = 30
export const DEPOT = [
  ['core',-2,-2],['house',2,-5],['house',4,-4],['plant',5,4],['farm',3,2],['farm',1,3],
  ['mill',-6,-1],['quarry',-4,-5],['coil',6,-4],['coil',6,2],['frost',-5,3],['flare',-1,5]
]

export function depotTerrain(random) {
  const map = new Map()
  const put = (x,y,type) => map.set(x+','+y,{x,y,type})
  const block = (type,x,y,width,depth) => {
    for (let i=x;i<x+width;i++) for (let j=y;j<y+depth;j++) put(i,j,type)
  }
  // Only the outlying blocks vary with the seed. Keep the outer spawn ring open.
  for (let i=0;i<38;i++) {
    const x = Math.floor(random()*37)-18, y = Math.floor(random()*37)-18
    if (Math.max(Math.abs(x),Math.abs(y)) < 12) continue
    const type = ['wood','wood','stone','water'][i%4]
    const radius = type === 'stone' ? 2 : 3
    for (let dx=-radius;dx<=radius;dx++) for (let dy=-radius;dy<=radius;dy++) {
      const a=x+dx, b=y+dy
      if (Math.abs(a)<2 || Math.abs(b)<2 || (a>=8 && a<=15) ||
          (a>=-14 && a<=15 && Math.abs(b)<=14) ||
          dx*dx+dy*dy > radius*radius*(0.45+random()*0.65)) continue
      put(a,b,type)
    }
  }
  for (const start of [-7,2]) {
    block('apartment',start,-11,6,3)
    block('apartment',start,11,6,3)
    block('apartment',-13,start,3,6)
    block('apartment',16,start,3,6)
  }
  block('wood',-8,-2,2,4)
  block('stone',-5,-6,4,1)
  block('wood',-7,-8,4,1)
  block('wood',3,-8,3,1)
  block('wood',8,-9,1,2)
  block('bus',8,3,1,4)
  block('island',11,2,1,5)
  block('island',14,3,1,1)
  block('car',13,3,1,2)
  block('car',8,-12,1,2)
  block('car',-9,-6,1,2)
  block('car',-8,5,1,2)
  block('car',5,9,1,2)
  block('car',-5,9,1,2)
  block('car',14,-10,1,2)
  return [...map.values()]
}
