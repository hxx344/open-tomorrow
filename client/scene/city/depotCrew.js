import * as T from 'three'
import {ROLES} from '../../../shared/catalog.js'
import {BAG_CAPACITY,bagLoad} from '../../../shared/expedition.js'

const jackets=[0x38506a,0x605649,0x8d6949,0x456061,0x716048,0xb9aea1]
const denim=[0x414345,0x383637,0x444f58,0x36383a]
const skin=0xd8a17c
const boots=0x312724

// The host publishes ten positions a second. Interpolate only the visual
// rig, never extrapolate through a building or feed it back to the simulation.
function walkers() {
  const poses=new Map()
  function move(state,dt) {
    for(const [id] of poses) if(!state.players.some(p=>p.id===id && p.online)) poses.delete(id)
    for(const p of state.players) {
      if(!p.online)continue
      let a=poses.get(p.id)
      const {x,y}=p
      if(!a || Math.hypot(x-a.x,y-a.y)>1.65 || (a.fall && !p.down)) {
        a={x,y,toX:x,toY:y,step:0,yaw:p.dir||0,hp:p.hp,hit:0,fall:0,stride:0,work:0,remaining:0}
        poses.set(p.id,a)
      }
      if(a.toX!==x || a.toY!==y) {
        a.toX=x
        a.toY=y
        a.remaining=.1
      }
      const dx=x-a.x,dy=y-a.y
      const f=a.remaining>dt ? dt/a.remaining : 1
      a.remaining=Math.max(0,a.remaining-dt)
      a.x+=dx*f
      a.y+=dy*f
      let dir=p.dir??a.yaw
      if(p.action) {
        const s=state.sites.find(site=>site.id===p.action.siteId)
        if(s) dir=Math.atan2(s.x+(s.w-1)*.5-x,s.y+(s.h-1)*.5-y)
      }
      const angle=dir-a.yaw, turn=1-Math.exp(-dt*16)
      a.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*turn
      a.hit=a.hp>p.hp?1:Math.max(0,a.hit-2.2*dt)
      a.hp=p.hp
      a.fall=Math.min(1,a.fall+(p.down?dt*3.8:0))
      a.work+=((p.action?1:0)-a.work)*turn
      a.stride+=((p.moving||a.remaining>0?p.running?1.25:1:0)-a.stride)*turn
      a.step+=Math.min(dt*20,Math.hypot(dx,dy)*f*5.2)
    }
  }
  return {move,get:id=>poses.get(id)}
}

export function createCrew(root) {
  const players=walkers()
  const capacity=44
  const section=[[.08,-.5],[.79,-.477],[.93,-.273],[1,.236],[.82,.456],[.15,.5]]
  const shape=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),7)
  const fabric=new T.MeshLambertMaterial()
  const rig=new T.InstancedMesh(shape,fabric,capacity*26)
  // Draw a translucent silhouette only where the wall, foliage or roof is
  // closer than the character. A small depth bias excludes the rig itself.
  const veil=new T.MeshBasicMaterial({transparent:true,depthWrite:false,depthFunc:T.GreaterDepth,
    toneMapped:false,opacity:.52,fog:false})
  veil.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.z-=.004;')
  }
  const hidden=new T.InstancedMesh(shape,veil,4*40)
  hidden.renderOrder=19
  const ink=()=>new T.MeshBasicMaterial({toneMapped:false,transparent:true,depthWrite:false,
    depthTest:false,opacity:.98,fog:false})
  const rings=new T.InstancedMesh(new T.RingGeometry(.181,.207,48).rotateX(-Math.PI/2),ink(),4)
  const border=new T.InstancedMesh(new T.RingGeometry(.167,.222,48).rotateX(-Math.PI/2),ink(),4)
  border.material.color.set(0x241d17)
  border.material.opacity=.72
  const pointer=new T.BufferGeometry()
  pointer.setAttribute('position',new T.Float32BufferAttribute([-.054,0,.226,0,0,.32,.054,0,.226],3))
  const heading=new T.InstancedMesh(pointer,ink(),4)
  rings.renderOrder=heading.renderOrder=21
  border.renderOrder=20
  const contact=new T.InstancedMesh(new T.CircleGeometry(1,10).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x201c18,transparent:true,opacity:.62,depthWrite:false}),capacity)
  rig.castShadow=rig.receiveShadow=true
  const all=[rig,hidden,border,rings,heading,contact]
  for(const mesh of all){
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(mesh)
  }
  const tint=new T.Color(), up=new T.Vector3(0,1,0),dir=new T.Vector3()
  const rotation=new T.Quaternion(), origin=new T.Matrix4(), part=new T.Matrix4()
  const offset=new T.Vector3(),scale=new T.Vector3()
  const leaning=new T.Matrix4(), marker=new T.Matrix4(),strap=new T.Color()
  let n=0,count=0,people=0,silhouettes=0,frameScale=1
  function segment(x,y,z,u,v,w,r,color,thickness=1) {
    dir.set(u-x,v-y,w-z)
    const length=dir.length()
    rotation.setFromUnitVectors(up,dir.normalize())
    offset.set((x+u)*.5,(y+v)*.5,(z+w)*.5)
    part.compose(offset,rotation,scale.set(r,length,r*thickness)).premultiply(origin)
    rig.setMatrixAt(n,part)
    rig.setColorAt(n++,tint.set(color))
  }
  function pose(x,y,z,yaw,style,t,stride=0,lean=0,actor=null) {
    if(people>=capacity) return
    origin.makeRotationY(yaw).setPosition(x,y,z)
    const role=actor?.role, first=n
    if(actor){
      const size=frameScale*(actor.local?1.07:.87)
      marker.makeRotationY(yaw).scale(scale.set(size,1,size)).setPosition(x,y+.02,z)
      for(const mesh of [rings,heading,border])mesh.setMatrixAt(count,marker)
      tint.set(role).lerp(strap.set(0xff2720),actor.fall||actor.hit)
      rings.setColorAt(count,tint)
      heading.setColorAt(count++,tint)
      const k=actor.fall
      origin.multiply(leaning.makeRotationZ(k*1.512).setPosition(.222*k,-.17*k,0))
      origin.scale(scale.setScalar(1.08))
    }
    contact.setMatrixAt(people++,part.makeScale(.092,1,.067).setPosition(x,y+.011,z))
    const jacket=jackets[style%jackets.length], pants=denim[style%denim.length]
    const swing=Math.sin(t)*stride, knee=.068*lean, hip=.273-.092*lean+.009*swing*swing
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
    if(role) {
      const fill=actor.load, back=.053+fill*.017
      segment(0,shoulder-.033,forward,0,shoulder-.007,forward,.069,role,.733)
      // Waxed canvas pack, side pouches, shoulder straps and rolled bedding.
      segment(0,hip+.012,-back,0,shoulder+.016,forward-back,.064,0x6a583f,.735)
      segment(0,hip+.048,-back-.03,0,shoulder-.016,forward-back-.036,.052,0x493d2f,.57)
      segment(-.073,shoulder+.014,forward-back,.073,shoulder+.013,forward-back,.024,role)
      segment(.016,head-.016,forward+.057,.016,head+.002,forward+.057,.013,skin)
      for(const sign of [-1,1]) {
        segment(sign*.036,shoulder+.025,forward-.058,sign*.043,shoulder+.017,forward+.042,.009,0x362e24)
        segment(sign*.043,shoulder+.017,forward+.042,sign*.042,hip+.06,.038,.009,0x493b2c)
        segment(sign*.051,hip+.032,-back,sign*.063,hip+.083,-back,.024,0x8b7656)
      }
      if(fill>.05) segment(-.065,hip+.037,-back-.045,.065,hip+.037,-back-.045,.028,0x997f5d)
    }
    for(const sign of [-1,1]) {
      const lift=stride*Math.max(0,Math.cos(t)*sign)*.055
      const step=sign*swing*.101
      const u=.036*sign, side=.068*sign
      segment(u,hip,0,u,.139+lift,knee+.51*step,.032,pants)
      segment(u,.151+lift,knee+.51*step,u*1.16,.024+lift,step,.027,pants)
      segment(u*1.16,.024+lift,step-.024,u*1.16,.025+lift,step+.045,.024,boots,.863)
      const reach=actor?.work||0
      const liftHand=actor?reach*(.046+.071*Math.sin(actor.effort+sign))+.023*stride:0
      const elbow=forward-.032-.39*step+.031*lean+.054*reach
      const hand=elbow+.067+.031*lean-.317*step+.068*reach
      segment(side,shoulder+.007,forward,side*1.158,shoulder-.098+liftHand*.35,elbow,.025,jacket)
      segment(side*1.158,shoulder-.088+liftHand*.35,elbow,side,shoulder-.164+liftHand,hand,.021,jacket)
      segment(side,shoulder-.16+liftHand,hand,side,shoulder-.197+liftHand,hand+.009,.016,skin)
      if(actor)segment(side,shoulder-.042,forward,side*1.14,shoulder-.068,elbow,.027,role)
    }
    if(actor) {
      tint.set(actor.fall?0xfd6555:role)
      for(let i=first;i<n;i++){
        rig.getMatrixAt(i,part)
        hidden.setMatrixAt(silhouettes,part)
        hidden.setColorAt(silhouettes++,tint)
      }
    }
  }
  function update(state,live,t,localId,camera) {
    n=count=people=silhouettes=0
    frameScale=Math.max(1,(camera.top-camera.bottom)/13)
    for(const [slot,p] of state.players.entries()) {
      const a=players.get(p.id)
      if(!a) continue
      a.role=ROLES[p.role]?.color??0xf2b155
      a.local=localId===p.id
      a.load=Math.min(1,bagLoad(p.bag)/BAG_CAPACITY)
      a.effort=t*(p.action?.type==='clear'?10:6.2)
      const lean=(.73+.155*Math.sin(a.effort))*a.work+.237*a.hit
      pose(a.x,.017,a.y,a.yaw,slot,a.step+t*.53,a.stride,lean,a)
    }
    if(state.camp && state.phase!=='lost'){
      const {x,y}=state.camp
      pose(x-.351,.014,y+.862,1.781,2,t*1.313,0,.556+.204*Math.sin(t*1.65))
      pose(x+.844,.014,y-.212,3.01,5,t*1.54,0,.127+.062*Math.sin(t*2.447))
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
    for(const [mesh,amount] of [[rig,n],[hidden,silhouettes],[rings,count],[border,count],[heading,count],[contact,people]]){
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
  return {update,move:players.move,position:id=>{
    const p=players.get(id)
    return p?{x:p.x,y:p.y}:null
  },dispose(){
    for(const mesh of all){mesh.material.dispose();mesh.dispose()}
  }}
}
