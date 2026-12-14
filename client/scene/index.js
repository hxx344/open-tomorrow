import * as T from 'three'
import { createCity } from './city/index.js'
import { createAtmosphere,createFinish } from './atmosphere.js'
import { createHorde } from './infected.js'
import { createEffects } from './effects.js'
import { createPlacement } from './placement.js'
import { LIMIT } from '../../sim/interaction.js'

const azimuth=25*Math.PI/180
const pitchSin=Math.sin(28.2*Math.PI/180)
const ux=Math.sin(azimuth), uz=Math.cos(azimuth)
const orbit=48*Math.sqrt(1-pitchSin*pitchSin)
const limit=x=>T.MathUtils.clamp(x,-LIMIT,LIMIT)

// Invert the same ground-plane projection as pointer dragging, then
// normalize so diagonals do not change the server's walking speed.
export function direction(dx,dy) {
  const north=dy/pitchSin, length=Math.hypot(dx,north)||1
  return {x:(uz*dx+ux*north)/length,y:(-ux*dx+uz*north)/length}
}

export function createScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.13
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-13,13,7,-8,.1,115)
  const finish=createFinish(renderer)
  const sky=createAtmosphere(scene,renderer)
  const ground=new T.Plane(new T.Vector3(0,1,0),0)
  const pointer=new T.Vector2(), ray=new T.Raycaster()
  const temp=new T.Vector3(), center=new T.Vector3(0,.47,0)
  let clock=0, shadowTime=-1, seed, city, crowd, battle, overlay
  let rect, span, goal, resolution=1
  let sample=0,frames=0,following=false,camp,me

  function position() {
    const w=Math.max(1,rect.width), h=Math.max(1,rect.height)
    const halfWidth=span*w/h*.5
    camera.left=-halfWidth
    camera.right=halfWidth
    // Find the centre of the command area above the bottom bar.
    camera.top=span*.46
    camera.bottom=-span*.54
    camera.updateProjectionMatrix()
    camera.position.set(center.x+ux*orbit,center.y+48*pitchSin,center.z+uz*orbit)
    camera.lookAt(center)
    camera.updateMatrixWorld()
    renderer.shadowMap.needsUpdate=true
  }
  function initialSpan() {
    // Frame the abandoned station, the bus and the first salvage point.
    return T.MathUtils.clamp(18.85*rect.height/Math.max(1,rect.width),8.8,19)
  }
  function resize() {
    rect=canvas.getBoundingClientRect()
    const w=Math.max(1,rect.width),h=Math.max(1,rect.height)
    if(!span) span=goal=initialSpan()
    const ratio=Math.min(window.devicePixelRatio||1,1.66,Math.sqrt(2430000/(w*h)))
    renderer.setPixelRatio(ratio*resolution)
    renderer.setSize(w,h,false)
    position()
  }
  resize()
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)

  function focus(x,y) {
    following=false
    center.set(limit(x),.47,limit(y))
    position()
  }
  function home() {
    span=goal=initialSpan()
    if(camp) focus(camp.x,camp.y)
    else if(me) {
      focus(me.x,me.y)
      follow()
    }
  }
  function pan(dx,dy) {
    following=false
    const factor=span/Math.max(1,rect.height)
    center.x=limit(center.x+factor*(uz*dx+ux*dy/pitchSin))
    center.z=limit(center.z+factor*(-ux*dx+uz*dy/pitchSin))
    position()
  }
  function follow() {following=true}
  function track(me,dt) {
    if(!following || !me) return
    const actor=city.playerPosition(me.id)??me
    const distance=Math.hypot(actor.x-center.x,actor.y-center.z)
    if(distance<.001) return
    // Jump back from a distant map inspection or a rescue. Ease into a
    // nearby walk so the first step out of the station stays legible.
    const alpha=distance>span*1.2 || !dt ? 1 : 1-Math.exp(-dt*8)
    center.x=T.MathUtils.lerp(center.x,limit(actor.x),alpha)
    center.z=T.MathUtils.lerp(center.z,limit(actor.y),alpha)
    position()
  }
  function zoom(delta) {
    goal=T.MathUtils.clamp(goal*Math.exp(-delta*.122),4.1,26)
  }
  function project(x,y,height=0) {
    temp.set(x,height,y).project(camera)
    return {x:rect.left+(temp.x+1)*rect.width*.5,y:rect.top+(1-temp.y)*rect.height*.5}
  }
  function aim(x,y) {
    pointer.set((x-rect.left)*2/Math.max(1,rect.width)-1,1-(y-rect.top)*2/Math.max(1,rect.height))
    ray.setFromCamera(pointer,camera)
  }
  function pickGround(x,y) {
    aim(x,y)
    ray.ray.intersectPlane(ground,temp)
    return {x:temp.x,y:temp.z}
  }
  function pickTerrain(x,y) {
    if(!city) return null
    aim(x,y)
    return city.pickTerrain(ray.ray)
  }
  function pickBuilding(x,y) {
    if(!city?.buildings) return null
    aim(x,y)
    const hits=ray.intersectObject(city.buildings,true)
    for(const hit of hits) {
      let id,visible=true
      for(let node=hit.object;node;node=node.parent) {
        if(!node.visible) {visible=false;break}
        id??=node.userData.buildingId
      }
      if(visible && id!==undefined) return id
    }
    return null
  }
  function cameraBounds() {
    const {left,top,right,bottom}=rect
    return [pickGround(left,top),pickGround(right,top),pickGround(right,bottom),pickGround(left,bottom)]
  }
  function adapt(dt) {
    if(!dt || dt>.6 || document.hidden) return
    sample+=dt
    frames++
    if(sample<3.8) return
    const fps=frames/sample
    const scale=fps<22?Math.max(.69,resolution-.155):fps>54?Math.min(1,resolution+.08):resolution
    if(Math.abs(scale-resolution)>.001) {
      resolution=scale
      resize()
    }
    frames=sample=0
  }
  function clearWorld() {
    overlay?.dispose()
    city?.dispose()
    crowd?.dispose()
    battle?.dispose()
  }
  function update(state,localId,delta) {
    me=state.players.find(p=>p.id===localId)
    camp=state.camp
    if(!city || seed!==state.seed) {
      clearWorld()
      seed=state.seed
      city=createCity(scene,state)
      crowd=createHorde(scene)
      battle=createEffects(scene)
      overlay=createPlacement(scene)
      if(!camp && me && Math.hypot(me.x,me.y-4)<1.5) {
        span=goal=initialSpan()
        focus(1.16,3.14)
      } else {
        home()
        if(camp && me && Math.hypot(camp.x-me.x,camp.y-me.y)>5)follow()
      }
    }
    const dt=T.MathUtils.clamp(delta||0,0,.16)
    clock+=dt
    adapt(delta)
    if(goal!==span) {
      span=dt?T.MathUtils.damp(span,goal,16,dt):goal
      if(Math.abs(span-goal)<.002) span=goal
      position()
    }
    city.move(state,dt)
    track(me,dt)
    const day=sky.update(state,center,clock,camera.right-camera.left,span)
    if(city.update(state,dt,camera,localId)) renderer.shadowMap.needsUpdate=true
    crowd.update(state,camera,dt,clock,day)
    battle.update(state,camera,dt,clock,canvas.height/span)
    overlay.update(state,city)
    const cadence=state.zombies.length?1/33:1/12
    if(clock-shadowTime>=cadence || renderer.shadowMap.needsUpdate) {
      renderer.shadowMap.needsUpdate=true
      shadowTime=clock
    }
    finish.draw(scene,camera,center,day,clock,state)
  }
  function dispose() {
    observer.disconnect()
    clearWorld()
    sky.dispose()
    finish.dispose()
    scene.clear()
    // The lobby reuses this canvas. Three.js creates placeholder 3D textures
    // on the next visit before its 2D uploader can clear either unpack flag.
    const gl=renderer.getContext()
    if(!gl.isContextLost()) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    }
    renderer.dispose()
  }
  return {
    update,project,pickGround,pickBuilding,pickTerrain,cameraBounds,focus,home,pan,zoom,dispose,
    direction,follow,playerPosition:id=>city?.playerPosition(id)??null,
    preview:(item,x,y,valid)=>overlay?.preview(item,x,y,valid),
    select:s=>overlay?.select(s)
  }
}
