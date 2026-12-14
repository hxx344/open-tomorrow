import * as T from 'three'
import {ITEMS} from '../../../shared/catalog.js'
import {Batch} from './geometry.js'
import {makeFinishes, softTexture} from './finishes.js'
import {environment} from './terrain.js'
import {works} from './works.js'
import {depotMaterials, mountPanels} from './depot.js'
import {settlement} from './settlement.js'
import {tower, relay, wall} from './defences.js'
import {searchlights} from './depotLights.js'
import {createCrew} from './depotCrew.js'
import {campfire} from './camp.js'
import {beaconSite} from './streetGround.js'

function prototype(kit,item,level,variant,active) {
  const group=new T.Group()
  const b=new Batch(kit,active)
  b.parent=group
  group.userData.bearing=item==='coil'?variant*Math.PI/2:0
  b.smoke=group.userData.smoke=[]
  b.lamps=group.userData.lamps=[]
  const size=ITEMS[item].size
  if(item==='wall') wall(b,level,variant)
  else {
    if(item==='relay') relay(b)
    else if(size===1) tower(b,item,level,group.userData.bearing)
    else if(works[item]) works[item](b)
    else settlement[item](b,variant)
  }
  b.mesh(group,item)
  mountPanels(b)
  return group
}

// A single depth-tested particle pass per effect, independent of the number
// of buildings. Radius is in cells so smoke remains coherent as the user zooms.
function particleLayer(group, capacity, glow=false) {
  const g=new T.BufferGeometry()
  const xyz=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  const rgba=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const size=new T.BufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',xyz)
  g.setAttribute('tint',rgba)
  g.setAttribute('dimensions',size)
  const map=softTexture(!glow), screen=new T.Vector2()
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending,
    uniforms:{map:{value:map},pixelScale:{value:1}},
    vertexShader:`
      uniform float pixelScale;
      attribute vec4 tint;
      attribute vec2 dimensions;
      varying vec4 paint;
      varying vec2 turn;
      void main(){
        paint=tint;
        turn=vec2(cos(dimensions.y),sin(dimensions.y));
        gl_PointSize=max(1.,dimensions.x*pixelScale);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D map;
      varying vec4 paint;
      varying vec2 turn;
      void main(){
        vec2 tc=mat2(turn.x,turn.y,-turn.y,turn.x)*(gl_PointCoord-.5)+.5;
        gl_FragColor=vec4(paint.rgb,paint.a*texture2D(map,tc).a);
        #include <colorspace_fragment>
      }
    `
  })
  const points=new T.Points(g,material)
  points.frustumCulled=false
  points.renderOrder=glow?4:3
  points.onBeforeRender=(renderer,scene,camera)=>{
    material.uniforms.pixelScale.value=renderer.getDrawingBufferSize(screen).y/(camera.top-camera.bottom)
  }
  group.add(points)
  let n=0
  return {
    add(x,y,z,radius,rotation,r,g,b,a) {
      if(n>=capacity)return
      xyz.setXYZ(n,x,y,z)
      size.setXY(n,radius,rotation)
      rgba.setXYZW(n++,r,g,b,a)
    },
    draw(){
      g.setDrawRange(0,n)
      points.visible=n>0
      if(n) xyz.needsUpdate=rgba.needsUpdate=size.needsUpdate=true
      n=0
    },
    dispose(){map.dispose();material.dispose()}
  }
}

function stack(smoke,lights,x,y,z,strength,clock,day) {
  const count=strength<.55?6:13
  for(let j=0;j<count;j++) {
    const id=j*6.089+x*17.23-z*4.638
    const age=(clock*.48+j/count+Math.abs(x*.937+z*.876))%1
    const q=age*(.421+strength)
    const px=x-.491*q*q+q*.174*Math.sin(clock*1.411+id)
    const pz=z-q*.241+.144*q*Math.sin(id*.767)
    const shade=.017+day*(.014+.026*age)+age*.031
    smoke.add(px,y+q*1.687,pz,(.47+1.004*q)*(.68+strength*.489),id+age*2.7,
      shade*1.016,shade,shade*.968,Math.pow(1-age,.97)*.992)
  }
  if(strength>.6) {
    for(let j=0;j<4;j++) {
      const p=(.7*clock+.283*j+Math.abs(x*.53))%1
      lights.add(x-.272*p*p+.131*Math.sin(j*11.63),y+1.455*p,z+Math.sin(j*4.124)*.113,.043+.036*p,0,2.26,.65,.12,.96-p*.76)
    }
  }
}

function adjacency(set,x,y) {
  return (set.has(x+','+(y+1))?1:0) | (set.has((x+1)+','+y)?2:0) |
    (set.has(x+','+(y-1))?4:0) | (set.has((x-1)+','+y)?8:0)
}

export function createCity(scene,state) {
  const root=new T.Group(), buildings=new T.Group()
  root.name='old bus terminal'
  scene.add(root)
  const kit=makeFinishes()
  kit.depot=depotMaterials(kit)
  kit.lights.set(0xff3830,3.15)
  kit.lights.set(0xfff5d8,2.47)
  const release=environment(root,kit,state)
  root.add(buildings)
  const cache=new Map(), live=new Map(), present=new Set(), connections=new Set()
  const smoke=particleLayer(root,1200)
  const lights=particleLayer(root,768,true)
  const beams=searchlights(root)
  const crew=createCrew(root)
  const fire=campfire(root)
  function model(key,item,level,variant,active) {
    if(!cache.has(key)) cache.set(key,prototype(kit,item,level,variant,active))
    return cache.get(key).clone()
  }
  function ghost(item) {
    if(!ITEMS[item]) return null
    return model(item+':1:0:true',item,1,0,true)
  }
  function sync(structures,camp) {
    present.clear()
    connections.clear()
    for(const s of structures) {
      present.add(s.id)
      if(s.item==='wall') connections.add(s.x+','+s.y)
    }
    for(const [id,old] of live) {
      if(present.has(id)) continue
      buildings.remove(old.mesh)
      root.remove(old.ao)
      live.delete(id)
    }
    for(const s of structures) {
      const {item,id,x,y}=s, level=s.level||1
      let variant=0
      if(item==='wall') {
        variant=adjacency(connections,x,y)
        if(beaconSite(s,camp)) variant|=16
        variant|=Math.abs(x*19+y*29+x*y)%5<<5
      } else if(item==='farm'||item==='house') variant=Math.abs(x+y)%2
      else if(item==='coil') variant=Math.round(Math.atan2(camp.y-y,x-camp.x)/(Math.PI/2))
      const active=s.powered!==false && s.active!==false
      const key=item+':'+level+':'+variant+':'+active
      let record=live.get(id)
      if(record && record.key===key) continue
      if(record) {
        buildings.remove(record.mesh)
        root.remove(record.ao)
      }
      const mesh=model(key,item,level,variant,active)
      const size=ITEMS[item].size, offset=(size-1)*.5
      mesh.position.set(x+offset,item==='wall'?0:-.032,y+offset)
      mesh.traverse(p=>{p.userData.buildingId=id})
      mesh.userData.active=active
      buildings.add(mesh)
      const ao=kit.shade(root,x+offset,y+offset,size*(item==='wall'?1.35:item==='core'?1.273:1.49))
      ao.raycast=()=>{}
      record={key,mesh,ao}
      live.set(id,record)
    }
  }
  let clock=0
  const tint=new T.Color()
  function update(state,dt,camera,localId) {
    clock+=dt
    sync(state.structures,state.camp)
    const day=T.MathUtils.smoothstep(state.hour,4.6,7.6)*(1-T.MathUtils.smoothstep(state.hour,16.7,20.2))
    const changed=release.update(state,clock,day,camera)
    beams.update(state.structures,live,camera,clock,day,state.camp)
    crew.update(state,live,clock,localId,camera)
    const burn=state.boostLeft>0
    kit.glow.value=(1.048-.421*day)*(1+.041*Math.sin(clock*9.31))*(burn?1.336:1)
    fire(state.phase==='lost'?null:state.camp,lights,clock,day)
    for(const s of state.structures) {
      const {mesh}=live.get(s.id)
      const {x,z}=mesh.position
      const boost=s.item==='core' && burn
      if(mesh.userData.active) {
        for(const part of mesh.children) {
          const {speed,axis}=part.userData
          if(speed) part.rotation[axis]+=dt*speed*(boost?2.514:1)
        }
        for(const [u,h,v,r,c] of mesh.userData.lamps) {
          tint.set(c)
          const a=c===0xff3830?.238+.124*Math.sin(clock*4.82):(.186-.068*day)*(1+.073*Math.sin(clock*8.06+x*3.324))
          lights.add(x+u,h,z+v,r*(boost?1.436:1),0,tint.r,tint.g,tint.b,a*1.562)
          lights.add(x+u,h+.012,z+v,r*.465,0,tint.r,tint.g,tint.b,a*1.827)
        }
        for(const [u,h,v,strength] of mesh.userData.smoke) stack(smoke,lights,x+u,h,z+v,strength,clock,day)
      }
      if(s.hp<s.maxHp*.46) {
        stack(smoke,lights,x,.826,z,.69,clock,day)
        lights.add(x,.841,z,1.132,0,1.77,.295,.032,.331)
      }
    }
    smoke.draw()
    lights.draw()
    return changed
  }
  function dispose() {
    scene.remove(root)
    release()
    const shapes=new Set()
    const keep=o=>{if(o.geometry) shapes.add(o.geometry)}
    root.traverse(keep)
    for(const group of cache.values()) group.traverse(keep)
    for(const g of shapes) g.dispose()
    for(const key of ['material','landscape','ao','shadowMap','grime','atlas']) kit[key].dispose()
    kit.depot.dispose()
    beams.dispose()
    crew.dispose()
    smoke.dispose()
    lights.dispose()
    root.clear()
    cache.clear()
    live.clear()
  }
  sync(state.structures,state.camp)
  return {root,buildings,ghost,update,dispose,move:crew.move,playerPosition:crew.position,pickTerrain:release.pickTerrain}
}
