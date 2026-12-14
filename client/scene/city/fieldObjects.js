import {PI} from './geometry.js'
import {face,prop,stock,tile} from './depot.js'
import {iron,steel,shadow,rim,planks,timber,rust,SUN} from './finishes.js'

// Yellow webbing marks a full case. Once looted only the underlying
// obstruction remains, and a dropped pack has its own footprint.
export function cacheBox(b,x,y,z,dropped=false) {
  const w=dropped?.42:.306,h=dropped?.229:.17,d=dropped?.292:.216
  b.frame(x,z,.223,y)
  b.box(0,h*.5,0,w,h,d,dropped?0x886642:0x634d35)
  b.box(0,h,0,w+.012,.033,d+.012,0x9b754d)
  for(const side of [-1,1]){
    b.box(side*w*.305,h*.54,0,.029,h+.026,d+.023,0xe6ad46)
    b.box(0,h*.771,side*(d*.5+.007),.044,.045,.012,iron)
  }
  b.box(0,h+.017,0,.113,.023,.039,shadow)
  b.box(-w*.2,h*.831,d*.5+.022,.032,.026,.012,SUN)
  if(dropped){
    b.rod(-.24,.102,-.191,.237,.102,-.191,.074,0x686852,9)
    b.rod(.19,.073,.131,.224,.123,.18,.054,steel,9)
  }
  b.frame()
}

function cargo(b,w,d,rng) {
  const tint=rng()<.5?0x8e4631:0x365a6a
  const width=w-.381
  b.box(0,.493,-.258,width,.95,.978,tint)
  face(b,tile.zinc,0,.979,-.258,width,.982,0,-PI/2,0xbeab98)
  for(let i=-width*.5+.072;i<width*.5;i+=.091) b.box(i,.492,.231,.032,.922,.037,tint)
  for(const side of [-1,1]) {
    b.box(0,.491+side*.457,.25,width+.048,.062,.033,iron)
    const x=side*width*.5
    b.box(x,.491,.24,.063,.985,.062,iron)
    for(const k of [-1,1]){
      b.box(x,.486,-.258+k*.239,.042,.86,.458,0x6d675b)
      b.box(x+side*.03,.486,-.258+k*.183,.033,.905,.037,steel)
    }
  }
  b.box(-width*.252,.704,.258,.337,.181,.021,0xcdc1a4)
  for(let i=0;i<6;i++) b.box(-width*.286+i*.029,.713,.271,.013,.119,.011,0x403f3d)
  prop(b,stock.crates,width*.198,.015,d*.5-.392,1.092,.764)
  prop(b,stock.drums,-width*.335,.015,d*.5-.417,.721,.617,true)
}

function scrap(b) {
  // Cutaway shells, greasy pipe ends and racks give the western intersection
  // a different silhouette from the container yard.
  for(const side of [-1,1]){
    b.box(side, .738,-.08,.084,1.47,.092,rust)
    for(let j=0;j<3;j++)b.box(side,.44+j*.423,0,.09,.062,1.237,steel)
    b.box(0,.947+side*.454,-.384,2.22,.059,.121,rust)
  }
  for(let i=0;i<3;i++){
    const h=.601+i*.404
    for(let j=0;j<3;j++){
      const z=-.437+j*.378
      const r=.124+.042*(j%2)
      b.rod(-1.211,h,z,1.191,h,z,r,i%2?iron:rust,9)
      b.rod(1.192,h,z,1.194,h,z,r*.801,shadow,9)
    }
  }
  prop(b,stock.drums,-.941,.017,.608,.727,.651)
}

function timberYard(b) {
  for(const sign of [-1,1]) {
    b.box(sign*.583,.068,.932,.111,.129,.681,timber)
    b.box(sign*.583,.299,1.218,.072,.634,.083,planks)
  }
  for(let i=0;i<3;i++) for(let j=0;j<4-i;j++) {
    const h=.201+i*.141,z=.661+.158*j+.079*i
    b.rod(-1.003,h,z,1.011,h,z,.082,timber,8)
    b.rod(1.012,h,z,1.016,h,z,.071,planks,8)
  }
  for(const side of [-1,1])b.rod(side*.411,.081,1.203,side*.411,.556,.912,.014,iron)
  prop(b,stock.scrub,-1.138,.017,1.128,.719,.453)
}

function loadingBay(b) {
  b.rod(-.302,1.031,-1.427,-.302,1.757,-1.427,.036,rust)
  b.rod(.302,1.031,-1.427,.302,1.757,-1.427,.036,rust)
  for(let i=0;i<4;i++)b.box(0,1.13+.17*i,-1.427,.676,.031,.052,iron)
  prop(b,stock.crates,.024,.929,-1.117,.62,.437)
}

export function fieldObjects(b,site,x,z,rng) {
  b.frame(x,z)
  if(site.type==='stone'){
    if(site.district)scrap(b)
    else cargo(b,site.w,site.h,rng)
  }else if(site.type==='wood')timberYard(b)
  else if(site.type==='bus')loadingBay(b)
  else if(site.type==='apartment' && z>-48){
    b.box(-1.66,.739,.514,.091,1.478,.083,iron)
    b.box(-1.66,1.263,.514,.772,.32,.048,0x375c59)
    for(const side of [-1,1])b.box(-1.66,1.263+.139*side,.546,.754,.021,.016,rim)
  }
  b.frame()
}
