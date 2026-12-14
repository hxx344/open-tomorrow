import * as T from 'three'
import {PI} from './geometry.js'
import {SUN, shadow, iron, steel, rim} from './finishes.js'

// Opaque surfaces and small cutouts are each merged once per prototype.
// Positions are in local metres / 3.2 and share the parent Batch's current frame.
export const tile={window:0, garage:1, brick:2, zinc:3, cabin:4, wet:5, solar:6, tarp:7, concrete:8,
  curtains:9, dark:10, glass:11, bay:12, shutter:13, dwelling:14, slab:15, patch:16, ivy:17}
export const stock={crates:0, drums:1, bench:2, cabbage:3, tomato:4, lettuce:5, vine:6, scrub:7, tank:8}
const bounds=[
  [30,28,397,386],[449,15,794,389],[835,20,1243,397],
  [13,420,411,790],[438,402,799,799],[826,431,1247,788],
  [14,802,404,1228],[411,809,826,1211],[855,798,1222,1229]
]
const pigment=new T.Color()

export function depotMaterials(kit) {
  const loader=new T.TextureLoader()
  function make(url,cutout) {
    const map=loader.load(url)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    const mat=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:cutout?.37:0,side:T.DoubleSide})
    mat.onBeforeCompile=shader=>{
      shader.uniforms.power=kit.glow
      shader.vertexShader='attribute float warm; varying float lamp;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlamp=warm;')
      shader.fragmentShader='varying float lamp; uniform float power;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>', `
          // Bright amber pixels in the workshop image are bulbs and lit glass.
          float tungsten=smoothstep(.07,.38,diffuseColor.r-diffuseColor.b)*smoothstep(.07,.54,diffuseColor.r);
          float light=tungsten*max(0.,lamp);
          diffuseColor.rgb*=1.-tungsten*step(lamp,-.1)*.93;
          totalEmissiveRadiance+=diffuseColor.rgb*(.16+light*power*1.65);
        `)
    }
    return mat
  }
  const siding=make('/depot.png',false), stock=make('/depot-yard.png',true)
  const facades=make('/depot-facades.png',false)
  return {siding,stock,facades,dispose(){
    for(const m of [siding,stock,facades]) {m.map.dispose();m.dispose()}
  }}
}

export function mountPanels(b) {
  for(const name of ['siding','stock','facades']) {
    const mesh=b[name]
    if(!mesh)continue
    const g=new T.BufferGeometry()
    for(const [key,n] of [['position',3],['uv',2],['color',3],['warm',1]]) {
      g.setAttribute(key,new T.Float32BufferAttribute(mesh[key],n))
    }
    g.setIndex(mesh.index)
    g.computeVertexNormals()
    const part=new T.Mesh(g,b.kit.depot[name])
    part.receiveShadow=true
    part.castShadow=true
    part.name=name
    b.parent.add(part)
  }
}

function batch(b,name){
  return b[name]??={position:[],uv:[],color:[],warm:[],index:[]}
}
function vertex(b,m,x,y,z,u,v,warm) {
  m.position.push(b.x+x*b.cs+z*b.sn,b.y+y,b.z-x*b.sn+z*b.cs)
  m.uv.push(u,v)
  m.color.push(pigment.r,pigment.g,pigment.b)
  m.warm.push(warm&&!b.powered?-1:warm)
}

// Two-sided folds on the same worn tarpaulin atlas as the old station.
export function fabric(b,surface,tint=0xffffff,warm=0) {
  const mesh=batch(b,'siding'), columns=12, rows=12
  pigment.setHex(tint)
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=j/rows
    const [x,y,z]=surface(u,v)
    vertex(b,mesh,x,y,z,.34+u*.32,.327-v*.32,warm)
    if(i&&j){
      const k=mesh.warm.length-1
      mesh.index.push(k-columns-2,k-1,k,k-columns-2,k,k-columns-1)
    }
  }
}

function panel(b,m,x,y,z,w,h,angle,pitch,tint,warm,u,v,du,dv){
  const c=Math.cos(angle),s=Math.sin(angle),a=Math.cos(pitch),p=Math.sin(pitch)
  const k=m.warm.length
  pigment.set(tint)
  for(const i of [-1,1]) for(const j of [-1,1]) {
    const l=j*w*.5,d=i*h*.5
    vertex(b,m,x+l*c+d*s*p,y+d*a,z-l*s+d*c*p,u+du*(j+1)*.5,v+dv*(i+1)*.5,warm)
  }
  m.index.push(k,k+1,k+2,k+1,k+3,k+2)
}
export function face(b,id,x,y,z,w,h,angle=0,pitch=0,tint=0xffffff,warm=0) {
  const surface=id<9?'siding':'facades'
  panel(b,batch(b,surface),x,y,z,w,h,angle,pitch,tint,warm,id%3/3+.005,2/3-Math.floor(id%9/3)/3+.005,1/3-.01,1/3-.01)
}
export function prop(b,id,x,y,z,w,h,flip=false,tint=0xffffff) {
  const [l,t,r,bt]=bounds[id],a=.43633-Math.atan2(b.sn,b.cs)
  panel(b,batch(b,'stock'),x,y+h*.476,z,w,h,a,-.29,tint,0,
    (flip?r:l)/1254,1-bt/1254,(flip?l-r:r-l)/1254,(bt-t)/1254)
}
export function lamp(b,x,y,z,r=.58,c=SUN) {
  b.lamps.push([b.x+x*b.cs+z*b.sn,b.y+y,b.z-x*b.sn+z*b.cs,r,c])
}
export function vent(b,x,y,z,r=.33) {
  b.smoke.push([b.x+x*b.cs+z*b.sn,b.y+y,b.z-x*b.sn+z*b.cs,r])
}

// A sagging sheet tensioned between a wall and two posts. It can be seen
// from both sides and leaves a shadow over the work area beneath it.
export function canopy(b,x,y,z,w,d) {
  const m=batch(b,'siding'), count=12, start=m.warm.length
  pigment.setHex(0xffecbc)
  const height=(u,v)=>y-.12*v-.17*Math.sin(u*PI)-.05*Math.sin(v*PI)+.014*Math.sin(u*57+v*5)
  for(let j=0;j<=count;j++) for(let i=0;i<=count;i++){
    const u=i/count,v=j/count
    vertex(b,m,x+w*(u-.5),height(u,v),z+d*v,.34+.32*u,.327-.32*v,0)
    if(i&&j) {
      const k=start+j*(count+1)+i
      m.index.push(k-count-2,k-1,k,k-count-2,k,k-count-1)
    }
  }
  for(const s of [-1,1]) {
    const u=x+s*w*.5
    b.rod(u,.01,z+d,u,y-.11,z+d,.013,iron)
    b.rod(u,y,z,u,y-.12,z+d,.011,steel)
    b.rod(u,y-.12,z+d,u+.09*s,0,z+d+.16,.005,shadow)
  }
  lamp(b,x,y-.38,z+.16,.95)
}

export function roof(b,x,y,z,w,d,pitch=.08,tint=0xffffff) {
  b.box(x,y,z,w,.034,d,iron,0,pitch)
  face(b,tile.zinc,x,y+.021,z,w,d,0,pitch-PI/2,tint)
  for(let i=-1;i<=1;i++){
    b.box(x+i*w*.466,y+.024,z,.014,.019,d,steel,0,pitch)
  }
  b.box(x,y-d*.5*Math.sin(pitch),z+d*.5,w+.028,.051,.03,steel)
}

export function solar(b,x,y,z,w,d) {
  const p=.44
  for(const s of [-1,1]) {
    const u=x+s*w*.42
    b.rod(u,y,z-d*.31,u,y+d*.39,z-d*.31,.015,iron)
    b.rod(u,y,z+d*.31,u,y+d*.12,z+d*.31,.015,iron)
    b.rod(u,y,z+d*.31,u,y+d*.39,z-d*.31,.01,steel)
  }
  b.box(x,y+d*.263,z,w,.035,d,rim,0,p)
  face(b,tile.solar,x,y+d*.263+.021,z,w-.03,d-.03,0,p-PI/2)
  b.box(x,y+d*.263+.023,z,.013,.011,d,0xc6c9cf,0,p)
}

export function cooler(b,x,y,z) {
  b.box(x,y+.016,z,.402,.03,.225,iron)
  b.box(x,y+.144,z,.387,.237,.214,0xbab8ad)
  b.cylinder(x-.056,y+.146,z+.111,.096,.016,shadow,14,1,PI/2)
  for(let i=-2;i<=2;i++) b.box(x-.056,y+.146+i*.032,z+.124,.158,.009,.007,steel)
  b.box(x+.11,y+.186,z+.11,.089,.021,.012,slateBlue)
  b.rod(x+.194,y+.09,z,x+.257,y+.009,z,.012,iron)
}
export const slateBlue=0x4f6678

export function fixture(b,x,y,z) {
  b.box(x,y+.024,z,.167,.032,.094,iron)
  b.box(x,y,z,.105,.044,.076,SUN)
  lamp(b,x,y,z+.034,.82)
}
