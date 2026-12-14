import * as T from 'three'
import {Batch, PI, random} from './geometry.js'
import {makeGround} from './streetGround.js'
import {Facets,bus,sedan,traffic,tenement} from './streetProps.js'

const pick=(arr,r)=>arr[Math.floor(r()*arr.length)]
const rubble=[0x68605a,0x7c7770,0x8a8678,0x56565a,0x767675,0x655c56]
const leaves=[0x9b6435,0x976430,0xaf8a3b,0x72552b,0xb79341,0xbb8c32,0x6a5d3c,0x534939]
const crowns=[0xc4d899,0xf3ce9a,0xffffff,0x8dd798,0xdbd5be,0xacd18b]

function tree(sprites,x,z,h,rng,bush=false) {
  const w=h*(.568+rng()*.302)
  const crop=rng()<.5?[0,0,1,1]:[1,0,0,1]
  const tint=pick(crowns,rng)
  // Fixed camera bearing allows photographic foliage with alpha-tested depth
  // and projected shadows. Keep roots at the actual midpoint of the trunk.
  const dx=crop[0]===0?w*.051:-w*.051
  sprites.frame(x,z,.436+(rng()-.5)*.332)
  sprites.panel(dx,h*(bush?.193:.481),0,w,h,0,0,crop,tint)
}

function salvage(b,x,z,rng) {
  const angle=rng()*.32-.165
  b.frame(x,z,angle)
  b.box(0,.048,0,.746,.099,.677,0x494842)
  for(let i=0;i<11;i++) {
    const d=(rng()-.5)*.571
    const h=.096+rng()*.139
    b.box((rng()-.5)*.427,h*.72+i*.021,d,.167+rng()*.23,h,.112+rng()*.145,
      pick(rubble,rng),rng()*PI,rng()*.394-.166,rng()*.33-.147)
  }
  for(const side of [-1,1]) b.rod(-.307,.163,.287*side,.289,.469,.226*side,.022,0x604836)
  b.box(.044,.402,-.032,.573,.061,.41,0x5d544a,-.137,.189,-.121)
  b.frame()
}

// Collapsed ground floors keep the southern and eastern approach lanes
// visible even when a survivor stands immediately behind the old frontage.
function ruins(b,trees,x,z,w,d,rng) {
  b.box(x+(w-1)/2,.073,z+(d-1)/2,w-.21,.149,d-.21,0x56565a)
  for(let i=0;i<w;i++) for(let j=0;j<d;j++) {
    const u=x+i,v=z+j
    const h=.112+rng()**1.53*.603
    if(i===0||i===w-1) b.box(u+(i===0?-.337:.337),h/2,v,.141,h,.984,pick(rubble,rng))
    if(j===0||j===d-1) b.box(u,h/2,v+(j===0?-.337:.337),.966,h,.148,pick(rubble,rng))
    for(let k=0;k<3;k++) {
      const dx=(rng()-.5)*.694,dz=(rng()-.5)*.744
      b.box(u+dx,.203+k*.051,v+dz,.264+rng()*.205,.13,.163+rng()*.111,
        pick(rubble,rng),rng()*PI,rng()*.315,rng()*.287)
    }
    tree(trees,u+.239,v-.117,.734+rng()*.374,rng,true)
    if((i===0||i===w-1)&&j%2===0) {
      b.rod(u,.143,v,u+rng()*.268,.415+rng()*.407,v-.148,.016,0x543c31)
    }
  }
  if(z===11) {
    for(let t=0;t<w;t+=2) tree(trees,x+t,z-.285,2.251+rng()*.712,rng)
  } else {
    for(let t=0;t<d;t+=2) tree(trees,x+.257,z+t,1.419+rng()*.454,rng)
  }
}

function median(b,trees,x,start,n,rng) {
  const middle=start+(n-1)*.5
  b.box(x,.027,middle,.711,.067,n-.432,0x484237)
  for(const sign of [-1,1]) {
    const z=middle+sign*(n*.5-.225)
    b.cylinder(x,.036,z,.349,.08,0x645c4d,14)
    for(let i=0;i<8;i++) {
      const a=(i+.5)*PI/8
      b.box(x+.347*Math.cos(a),.054,z+sign*.347*Math.sin(a),.081,.119,.135,0x8a8678,-a*sign)
    }
    for(let j=0;j<12;j++) {
      const step=(n-.452)/12
      b.box(x+sign*.348,.056,start-.275+(j+.5)*step,.082,.113,step-.011,pick(rubble,rng))
    }
  }
  for(let i=0;i<n*7;i++) {
    const u=x+(rng()-.5)*.445,z=start+i/7-.373
    tree(trees,u,z,.245+rng()*.38,rng,true)
  }
  tree(trees,x,start+.32,2.614,rng)
  tree(trees,x+.039,start+n-1.287,2.273,rng)
}

function drains(b,rng) {
  for(const x of [7.55,14.48]) for(let j=-6;j<=6;j++) {
    const z=j*2.761
    b.box(x,.002,z,.186,.012,.315,0x393939)
    for(let i=-3;i<=3;i++) b.box(x,.011,z+i*.041,.163,.008,.014,0x756e5b)
  }
  for(const [x,z] of [[9.482,3.125],[12.715,-2.217],[5.285,.725],[3.612,-1.937],[-8.718,1.982]]) {
    b.cylinder(x,.002,z,.153,.015,0x4b4948,18)
    b.cylinder(x,.012,z,.133,.012,0x353638,18)
    for(let i=-2;i<=2;i++) {
      b.box(x,.021,z+.039*i,.213-i*i*.013,.005,.013,0x595855)
    }
  }
  // Displaced steel covers and paint fragments embedded in the wet yard.
  for(let i=0;i<31;i++) {
    const x=2.867+(rng()-.5)*.023,z=i*.11-1.739
    if(rng()<.248) continue
    b.box(x,.002,z,.036,.006,.086,0x9c8550)
  }
}

// Hundreds of individual leaves along gutters need just one unlit geometry
// submission per view. Ground-level fragments also tuck under vehicle tires.
function scatter(parent,rng,trees) {
  const pos=[],colors=[]
  const color=new T.Color()
  function cluster(x,z,radius,count) {
    for(let i=0;i<count;i++) {
      const theta=rng()*PI*2, d=radius*rng()**1.249
      const u=x+Math.cos(theta)*d,v=z+Math.sin(theta)*d
      const r=.009+rng()**1.232*.031, a=rng()*PI
      const dx=Math.cos(a)*r,dz=Math.sin(a)*r
      pos.push(u-dx,.007,v-dz,u+dz*.853,.009,v-dx*.862,u+dx,.011,v+dz)
      color.set(pick(leaves,rng))
      for(let j=0;j<3;j++) colors.push(color.r,color.g,color.b)
    }
  }
  for(const [x,z] of trees) cluster(x,z,1.882,176)
  for(let i=0;i<144;i++) {
    const z=(rng()-.5)*27
    cluster(i%2?7.538:14.526,z,.885,22)
    cluster(11+(rng()-.5)*.822,rng()*4.711+1.553,.87,14)
  }
  for(let i=0;i<103;i++) cluster((rng()-.5)*28,(rng()-.5)*26,.798,13)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const layer=new T.Mesh(g,m)
  layer.name='windblown leaves'
  parent.add(layer)
  return m
}

export function environment(parent,kit,state) {
  const rng=random(state.seed+193)
  const loader=new T.TextureLoader()
  const textures=[]
  function texture(id) {
    const map=loader.load('/street-'+id+'.png')
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    textures.push(map)
    return map
  }
  const releaseGround=makeGround(parent,texture('pavement'),texture('court'))
  const facades=new Facets(),trees=new Facets(),vehicles=new Facets()
  const details=new Batch(kit),land=new Batch(kit),road=new Batch(kit)
  const blocks=new Map(state.terrain.map(t=>[t.x+','+t.y,t.type]))
  const has=(x,y,t)=>blocks.get(x+','+y)===t
  const litter=[]
  for(const {x,y:z,type} of state.terrain) {
    if(type==='wood') {
      const h=(x===8?1.813:x>=2 && z===-8?1.648:1.663)+rng()*1.134
      tree(trees,x+(rng()-.5)*.236,z,h,rng)
      tree(trees,x-.212,z+.117,.76+rng()*.326,rng,true)
      if(Math.abs(x)<12 && Math.abs(z)<12) litter.push([x,z])
    } else if(type==='stone') {
      if(Math.abs(x)<12 && Math.abs(z)<12) salvage(details,x,z,rng)
      else {
        land.box(x,.148,z,.879,.376,.834,pick(rubble,rng),rng()*.21,.052)
        land.box(x-.091,.419,z,.579,.277,.562,pick(rubble,rng),rng()*.49,.148)
      }
    } else if(type==='water') {
      land.box(x,.001,z,1,.017,1,0x3b4746)
      for(let j=0;j<4;j++) {
        land.box(x+(rng()-.5)*.736,.011,z+(rng()-.5)*.78,.237,.007,.013,0x737c78)
      }
    } else {
      // Collapse occupied rectangles from the same immutable cells used for
      // pathfinding. The western edge of each vehicle stays in its own lane.
      if(has(x-1,z,type)||has(x,z-1,type)) continue
      let w=1,d=1
      while(has(x+w,z,type)) w++
      while(has(x,z+d,type)) d++
      const cx=x+(w-1)/2,cz=z+(d-1)/2
      if(type==='bus') {
        bus(details,vehicles,cx,cz)
        kit.shade(parent,cx,cz,1.45,4.873)
        for(let i=0;i<8;i++) {
          tree(trees,cx-.184+rng()*.202,cz+1.693+rng()*.193,.462+rng()*.327,rng,true)
        }
      } else if(type==='car') {
        sedan(details,vehicles,cx,cz,rng()*.26-.13,rng)
        kit.shade(parent,cx,cz,1.093,2.141)
      } else if(type==='island') {
        if(d>1) median(details,trees,x,z,d,rng)
        else {
          details.box(x,.024,z,.85,.068,.838,0x7c7770)
          traffic(details,x+.31,z-.337,.082)
          litter.push([x,z])
        }
      } else if(type==='apartment') {
        if(cx>14||cz>9) ruins(details,trees,x,z,w,d,rng)
        else tenement(details,facades,cx,cz,w-.172,d-.212,4,rng)
        kit.shade(parent,cx,cz,w*1.352,d*1.352)
      }
    }
  }
  // A second row beyond the playable boundary keeps the skyline continuous.
  for(const sign of [-1,1]) for(let j=-5;j<=5;j++) {
    if(j===0 || j===2) continue
    const u=j*6.54
    tenement(land,facades,u,sign*28.2,5.9,3.3,3+Math.floor(rng()*3),rng,true)
    if(Math.abs(j)<4) tenement(land,facades,sign*28.2,u,3.3,5.9,3+Math.floor(rng()*3),rng,true)
    for(let i=-2;i<=2;i++) {
      tree(trees,u+i,sign*25.84,2.337+rng()*1.36,rng)
      tree(trees,sign*25.84,u+i,2.114+rng()*1.47,rng)
    }
  }
  drains(road,rng)
  road.mesh(parent,'drainage',false).castShadow=false
  land.mesh(parent,'perimeter').material=kit.landscape
  details.mesh(parent,'street fixtures')
  const materials=[
    facades.mount(parent,texture('tenement'),'vacant apartments'),
    vehicles.mount(parent,texture('bus'),'abandoned vehicles'),
    trees.mount(parent,texture('autumn'),'street trees',true),
    scatter(parent,rng,litter)
  ]
  const release=()=>{
    releaseGround()
    for(const mat of materials) mat.dispose()
    for(const map of textures) map.dispose()
  }
  release.update=releaseGround.update
  return release
}
