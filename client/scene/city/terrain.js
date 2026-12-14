import * as T from 'three'
import {Batch, PI, random} from './geometry.js'
import {makeGround} from './streetGround.js'
import {Facets,bus,sedan,traffic,tenement} from './streetProps.js'
import {mountPanels,prop,stock} from './depot.js'
import {bagLoad} from '../../../shared/expedition.js'
import {cacheBox,fieldObjects} from './fieldObjects.js'
import {abandonedDepot} from './works.js'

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
function scatter(parent,rng,trees,street=false) {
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
  for(const [x,z] of trees) cluster(x,z,1.882,147)
  if(street)for(let i=0;i<144;i++) {
    const z=(rng()-.5)*27
    cluster(i%2?7.538:14.526,z,.885,22)
  }
  if(street)for(let i=0;i<103;i++) cluster((rng()-.5)*28,(rng()-.5)*26,.798,13)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const layer=new T.Mesh(g,m)
  layer.name='windblown leaves'
  parent.add(layer)
  return m
}

// Rebuild only the block containing a changed site. The seed depends on
// the individual footprint so clearing a lot never moves neighbouring props.
const tileSize=12
const cell=x=>Math.floor((x+tileSize*.5)/tileSize)
const salt=(seed,x,z)=>seed^Math.imul(x+331,177617)^Math.imul(z+283,19349663)
function drawBlock(parent,kit,seed,block,maps,compact) {
  const group=new T.Group(), materials=[], litter=[]
  const facades=new Facets(),trees=new Facets(),vehicles=new Facets()
  const b=new Batch(kit)
  b.parent=group
  group.name='street '+block.x+','+block.z
  const bounds=[]
  for(const site of block.sites) {
    const {x,y:z,w,h:d,type}=site
    const rng=random(salt(seed,x,z))
    const cx=x+(w-1)*.5,cz=z+(d-1)*.5
    const stocked=bagLoad(site.loot)>0
    let height=.58
    if(type==='depot') {
      abandonedDepot(group,kit,cx,cz)
      height=2.38
      kit.shade(group,cx,cz,6.147,6.147)
      if(stocked)cacheBox(b,cx+1.443,.029,cz+1.749)
      litter.push([cx+1.911,cz+.777],[cx-1.156,cz+1.954])
    } else if(type==='wood') {
      for(let i=x;i<x+w;i++) for(let j=z;j<z+d;j++){
        const h=(i===8?1.813:i>=2 && j===-8?1.648:1.663)+rng()*1.134
        tree(trees,i+(rng()-.5)*.236,j,h,rng)
        tree(trees,i-.212,j+.117,.76+rng()*.326,rng,true)
        height=Math.max(height,h)
        litter.push([i,j])
      }
      if(stocked)cacheBox(b,cx,.022,z+d-.69)
      if(site.district)fieldObjects(b,site,cx,cz,rng)
    } else if(type==='stone') {
      if(x>=40 && Math.abs(z)<10 && w>=2) {
        fieldObjects(b,site,cx,cz,rng)
        height=1.11
      } else {
        for(let i=x;i<x+w;i++) for(let j=z;j<z+d;j++)salvage(b,i,j,rng)
        if(site.district) {
          fieldObjects(b,site,cx,cz,rng)
          height=1.44
        }
      }
      if(stocked)cacheBox(b,cx,height-.13,cz)
    } else if(type==='bus') {
      bus(b,vehicles,cx,cz)
      height=1.01
      kit.shade(group,cx,cz,1.45,4.873)
      for(let i=0;i<7;i++) {
        tree(trees,cx-.184+rng()*.202,cz+1.693+rng()*.193,.462+rng()*.327,rng,true)
      }
      litter.push([cx,cz+1.64])
      if(stocked)cacheBox(b,cx,.941,cz+.885)
      if(site.district)fieldObjects(b,site,cx,cz,rng)
    } else if(type==='car') {
      sedan(b,vehicles,cx,cz,rng()*.26-.13,rng)
      kit.shade(group,cx,cz,1.093,2.141)
      if(stocked)cacheBox(b,cx,.447,cz-.086)
      if(site.id==='starter'){
        b.frame(cx,cz)
        prop(b,stock.scrub,-.258,.011,-.473,.476,.33)
        b.frame()
        litter.push([cx,cz-.483])
      }
    } else if(type==='island') {
      if(d>1) {
        median(b,trees,x,z,d,rng)
        height=2.37
        for(let j=z;j<z+d;j++)litter.push([x,j])
      } else {
        b.box(x,.024,z,.85,.068,.838,0x7c7770)
        traffic(b,x+.31,z-.337,.082)
        litter.push([x,z])
      }
      if(stocked)cacheBox(b,cx,.12,cz)
    } else if(type==='apartment') {
      // Preserve the north elevation. Lower the fronts of southern blocks
      // to reveal the street and expansion plots behind them.
      const damaged=cz>9 || (cx>14 && Math.abs(cz)<13) || (site.district && cz>-48)
      if(damaged) {
        ruins(b,trees,x,z,w,d,rng)
        height=.946
      } else {
        const floors=cz< -8 && cz> -20?4:2+Math.floor(rng()*3)
        tenement(b,facades,cx,cz,w-.172,d-.212,floors,rng,compact)
        height=floors+.281
      }
      if(stocked)cacheBox(b,cx,damaged?.269:.012,z+d-.537)
      kit.shade(group,cx,cz,w*1.352,d*1.352)
      if(site.district)fieldObjects(b,site,cx,cz,rng)
    } else if(type==='bag') {
      cacheBox(b,cx,.02,cz,true)
      kit.shade(group,cx,cz,.686,.567)
    }
    const box=new T.Box3(
      new T.Vector3(x-.411,0,z-.411),
      new T.Vector3(x+w-.589,height,z+d-.589))
    bounds.push({box,id:site.id})
  }
  if(b.p.length)b.mesh(group,'street fixtures')
  mountPanels(b)
  if(facades.idx.length)materials.push(facades.mount(group,maps.tenement,'vacant apartments'))
  if(vehicles.idx.length)materials.push(vehicles.mount(group,maps.bus,'abandoned vehicles'))
  if(trees.idx.length)materials.push(trees.mount(group,maps.autumn,'street trees',true))
  if(litter.length && !compact) materials.push(scatter(group,random(salt(seed,block.x,block.z)),litter))
  parent.add(group)
  return {group,bounds,compact,dispose(){
    parent.remove(group)
    group.traverse(obj=>{if(obj.geometry && obj.geometry!==kit.plane)obj.geometry.dispose()})
    for(const mat of materials)mat.dispose()
  }}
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
  const maps={tenement:texture('tenement'),autumn:texture('autumn'),bus:texture('bus')}
  const road=new Batch(kit)
  drains(road,rng)
  road.mesh(parent,'drainage',false).castShadow=false
  const streetLeaves=scatter(parent,rng,[],true)
  let blocks=new Map(), byId=new Map(), current, terrainRev
  function index(state) {
    const next=new Map()
    byId=new Map()
    for(const site of state.sites) {
      const x=cell(site.x)*tileSize, z=cell(site.y)*tileSize, key=x+','+z
      if(!next.has(key))next.set(key,{x,z,sites:[],stamp:''})
      const block=next.get(key)
      block.sites.push(site)
      block.stamp+=site.id+':'+site.x+','+site.y+':'+(bagLoad(site.loot)>0?1:0)+'/'
      byId.set(site.id,site)
    }
    for(const [key,old] of blocks) {
      const block=next.get(key)
      if(old.stamp===block?.stamp) block.drawn=old.drawn
      else old.drawn?.dispose()
    }
    blocks=next
    terrainRev=state.terrainRev
    current=state.sites
  }
  const release=()=>{
    releaseGround()
    streetLeaves.dispose()
    for(const block of blocks.values())block.drawn?.dispose()
    for(const map of textures)map.dispose()
    blocks.clear()
    byId.clear()
  }
  // Only build the blocks intersecting the view plus a narrow offscreen
  // buffer. Keep a slightly wider resident set during quick pans.
  const point=new T.Vector3()
  let lastX=Infinity,lastZ=Infinity,lastSpan=0,lastWidth=0,compact=false
  release.update=(state,clock,day,camera)=>{
    releaseGround.update(state,clock,day)
    const changed=current!==state.sites || terrainRev!==state.terrainRev
    if(changed)index(state)
    const span=camera.top-camera.bottom,width=camera.right-camera.left
    if(!changed && Math.abs(lastX-camera.position.x)<.55 && Math.abs(lastZ-camera.position.z)<.55 &&
      Math.abs(lastSpan-span)<.35 && Math.abs(lastWidth-width)<.57)return false
    lastX=camera.position.x
    lastZ=camera.position.z
    lastSpan=span
    lastWidth=width
    compact=span>(compact?18:21)
    let dirty=changed
    for(const block of blocks.values()){
      point.set(block.x+1.5,1.35,block.z+1.5).project(camera)
      const side=(Math.abs(point.x)-1)*width*.5
      const end=(Math.abs(point.y)-1)*span*.5
      const visible=side<16 && end<10.5
      if(!visible && block.drawn && (side>21 || end>14)) {
        block.drawn.dispose()
        block.drawn=null
      }
      if(visible && block.drawn?.compact!==compact) {
        block.drawn?.dispose()
        block.drawn=drawBlock(parent,kit,state.seed,block,maps,compact)
        dirty=true
      }
      if(block.drawn)block.drawn.group.visible=visible
    }
    return dirty
  }
  release.pickTerrain=ray=>{
    let nearest=null,dist=Infinity
    for(const {drawn} of blocks.values()) {
      if(!drawn?.group.visible)continue
      for(const {box,id} of drawn.bounds){
        if(!ray.intersectBox(box,point))continue
        const d=point.distanceToSquared(ray.origin)
        if(d<dist){nearest=byId.get(id);dist=d}
      }
    }
    return nearest
  }
  return release
}
