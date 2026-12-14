import * as T from 'three'
import {ITEMS,ROLES} from '../../../shared/catalog.js'
import {Batch,PI} from './geometry.js'

const jackets=[0x38506a,0x605649,0x8d6949,0x456061,0x716048,0xb9aea1]
const denim=[0x414345,0x383637,0x444f58,0x36383a]
const skin=0xd8a17c
const boots=0x312724
const places=[[3.49,.14],[3.882,-.065],[3.458,-.53],[3.911,-.817]]
const key=(x,z)=>Math.round(x)*128+Math.round(z)

// This is a visual population only. Work sites and players are taken from
// live state, with no client-side actors occupying or reserving buildable cells.
function handcart(root,kit) {
  const b=new Batch(kit)
  b.box(0,.129,.391,.342,.037,.446,0x5f4939)
  for(const s of [-1,1]){
    b.box(s*.16,.191,.391,.023,.111,.451,0x916d4c)
    b.box(0,.189,.393+s*.213,.323,.106,.019,0x86694b)
    b.rod(s*.098,.292,.064,s*.161,.119,.444,.01,0x66584b)
    b.ring(s*.19,.106,.439,.091,.017,0x282425,0,PI/2,10)
    b.rod(s*.19,.017,.439,s*.19,.201,.439,.008,0x7d7d71)
    b.rod(s*.19,.106,.351,s*.19,.106,.527,.008,0x7d7d71)
    for(let i=0;i<3;i++)b.poly(s*.073,.22,.263+.134*i,.072,.068,.074,i%2?0x889844:0x51653d)
  }
  b.rod(-.211,.107,.439,.211,.107,.439,.018,0x4d4641)
  return b.mesh(root,'produce cart')
}

export function createCrew(root,kit) {
  const cart=handcart(root,kit)
  const capacity=44
  const section=[[.08,-.5],[.79,-.477],[.93,-.273],[1,.236],[.82,.456],[.15,.5]]
  const shape=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),7)
  const fabric=new T.MeshLambertMaterial()
  const rig=new T.InstancedMesh(shape,fabric,capacity*24)
  const rings=new T.InstancedMesh(new T.RingGeometry(.149,.167,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({toneMapped:false}),4)
  const contact=new T.InstancedMesh(new T.CircleGeometry(1,10).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x201c18,transparent:true,opacity:.62,depthWrite:false}),capacity)
  rig.castShadow=rig.receiveShadow=true
  for(const mesh of [rig,rings,contact]){
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(mesh)
  }
  const tint=new T.Color(), up=new T.Vector3(0,1,0),dir=new T.Vector3()
  const rotation=new T.Quaternion(), origin=new T.Matrix4(), part=new T.Matrix4()
  const offset=new T.Vector3(),scale=new T.Vector3()
  const blocked=new Set()
  let n=0,count=0,people=0
  function segment(x,y,z,u,v,w,r,color,thickness=1) {
    dir.set(u-x,v-y,w-z)
    const length=dir.length()
    rotation.setFromUnitVectors(up,dir.normalize())
    offset.set((x+u)*.5,(y+v)*.5,(z+w)*.5)
    part.compose(offset,rotation,scale.set(r,length,r*thickness)).premultiply(origin)
    rig.setMatrixAt(n,part)
    rig.setColorAt(n++,tint.set(color))
  }
  function pose(x,y,z,yaw,style,t,stride=0,lean=0,role=null,pushing=false) {
    if(people>=capacity) return
    origin.makeRotationY(yaw).setPosition(x,y,z)
    if(role){
      rings.setMatrixAt(count,part.makeTranslation(x,y+.018,z))
      rings.setColorAt(count++,tint.set(role))
    }
    contact.setMatrixAt(people++,part.makeScale(.092,1,.067).setPosition(x,y+.011,z))
    const jacket=jackets[style%jackets.length], pants=denim[style%denim.length]
    const swing=Math.sin(t)*stride, knee=.057*lean, hip=.273-.063*lean+.009*swing*swing
    const a=lean*1.08+.047+.036*Math.sin(t*.51)+.083*stride
    const shoulder=hip+.164*Math.cos(a),forward=.168*Math.sin(a)
    const head=shoulder+.089-.044*lean
    segment(0,hip-.037,0,0,hip+.035,0,.057,pants,.769)
    segment(0,hip+.003,0,0,shoulder+.03,forward,.069,jacket,.65)
    segment(0,hip-.006,0,0,hip+.016,0,.059,boots,.812)
    segment(0,shoulder,forward,0,head,forward+.009,.026,skin)
    segment(0,head-.042,forward+.018,0,head+.039,forward+.015,.039,skin,1.05)
    const hat=style%2?0x30271f:role?0x293135:0x6e6252
    segment(0,head+.006,forward+.01,0,head+.052,forward+.006,.044,hat)
    if(style%2===0)segment(0,head+.012,forward+.041,0,head+.024,forward+.041,.042,hat)
    if(role)segment(0,shoulder-.033,forward,0,shoulder-.007,forward,.069,role,.733)
    for(const sign of [-1,1]) {
      const lift=stride*Math.max(0,Math.cos(t)*sign)*.055
      const step=sign*swing*.101
      const u=.036*sign, side=.068*sign
      segment(u,hip,0,u,.139+lift,knee+.51*step,.032,pants)
      segment(u,.151+lift,knee+.51*step,u*1.16,.024+lift,step,.027,pants)
      segment(u*1.16,.024+lift,step-.024,u*1.16,.025+lift,step+.045,.024,boots,.863)
      const elbow=pushing?.026:forward-.032-.39*step+.031*lean
      const hand=pushing?.076:elbow+.067+.031*lean-.317*step
      segment(side,shoulder+.007,forward,side*1.158,shoulder-.098,elbow,.025,jacket)
      segment(side*1.158,shoulder-.088,elbow,side,shoulder-.164,hand,.021,jacket)
      segment(side,shoulder-.16,hand,side,shoulder-.197,hand+.009,.016,skin)
    }
  }
  function update(state,live,t) {
    n=count=people=0
    cart.visible=false
    blocked.clear()
    let station=false
    for(const s of state.structures){
      if(s.item==='core') station=s.hp>0
      if(s.x<1||s.y>3||s.x>6||s.y< -7)continue
      const size=ITEMS[s.item].size
      for(let i=0;i<size;i++) for(let j=0;j<size;j++) blocked.add(key(s.x+i,s.y+j))
    }
    let slot=0
    if(station) for(const p of state.players) {
      if(!p.online)continue
      const [x,z]=places[slot]
      const hue=ROLES[p.role]?.color??0xf2b155
      if(!blocked.has(key(x,z))) pose(x,.018,z,.83-.51*slot,slot,t,0,0,hue)
      else pose(1.487+.242*slot,.043,2.189-.061*slot,1.61,slot,t,0,0,hue)
      slot++
    }
    if(station) {
      pose(.812,.039,1.391,1.08,2,t*1.313,0,.23+.18*Math.sin(t*1.65))
      pose(1.82,.041,.238,-.883,1,t,0,.026)
      if(state.phase!=='lost') for(let i=0;i<2;i++){
        const a=t*(i?.306:.361)+4.46*i
        const x=i?5.04:2.811,z=(i?1.386:1.233)*Math.sin(a)-.389
        const yaw=Math.atan2(.093,Math.cos(a))
        if(blocked.has(key(x,z))||blocked.has(key(x,z+.501*Math.cos(yaw)))) continue
        pose(x,.011,z,yaw,4+i,t*7.38,Math.abs(Math.cos(a)),i?.105:0,null,!!i)
        if(i){
          cart.visible=true
          cart.position.set(x,.002,z)
          cart.rotation.y=yaw
        }
      }
    }
    for(const s of state.structures) {
      const {mesh}=live.get(s.id)
      if(!mesh.userData.active)continue
      if(s.item==='coil'){
        pose(s.x+.047,1.653,s.y+.103,Math.PI/2+mesh.userData.bearing+.33*Math.sin(t*.51),0,t)
      } else if(s.item==='farm'&&state.phase!=='lost'){
        const style=Math.abs(s.x*7+s.y*3)%6
        const a=style*7.22
        pose(s.x+.556+.385*Math.cos(a),.043,s.y+.166,0,style,t*1.588,0,.653+.33*Math.cos(a+t*1.188))
      }
    }
    for(const [mesh,amount] of [[rig,n],[rings,count],[contact,people]]){
      mesh.visible=amount>0
      mesh.count=amount
      if(!amount)continue
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]) if(attr){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,amount*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
  return {update,dispose(){
    for(const mesh of [rig,rings,contact]){mesh.material.dispose();mesh.dispose()}
  }}
}
