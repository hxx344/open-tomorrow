import * as T from 'three'
import { ROLES } from '../../shared/catalog.js'

const life={coil:.22,flare:.42,frost:.55,death:.45,break:.8,boost:1.1}
const emitter={coil:2.07,frost:1.812,flare:2.054}
const white=0xffefd2, foam=0xc4d4da, gold=0xffbd62, flame=0xf96d20
const tau=Math.PI*2
const hash=n=>{const v=Math.sin(n*133.71+48.31)*237.17; return v-Math.floor(v)}
const palette=new Map()
function hue(c) {
  if(!palette.has(c)) palette.set(c,new T.Color(c))
  return palette.get(c)
}

// Reuse one indexed stream of quads for all short-lived streaks and ripples.
function ribbons(scene,additive,limit) {
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(limit*12),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(limit*16),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',points)
  geo.setAttribute('color',colors)
  const index=[]
  for(let i=0;i<limit*4;i+=4) index.push(i,i+1,i+2,i+2,i+1,i+3)
  geo.setIndex(index)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    fog:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
    blending:additive?T.AdditiveBlending:T.NormalBlending})
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=additive?12:1
  scene.add(mesh)
  let n=0
  function paint(c,a,b) {
    const h=hue(c)
    colors.setXYZW(n++,h.r,h.g,h.b,a)
    colors.setXYZW(n++,h.r,h.g,h.b,b)
    colors.setXYZW(n++,h.r,h.g,h.b,a)
    colors.setXYZW(n++,h.r,h.g,h.b,b)
  }
  function line(x,y,z,tx,ty,tz,w,c,a) {
    if(n>=points.count || a<.003) return
    // Cross the segment with the fixed view vector for a screen-facing strip.
    const dx=tx-x,dy=ty-y,dz=tz-z
    const x0=.785*dy-.5*dz,y0=.366*dz-.785*dx,z0=.5*dx-.366*dy
    const k=w*.5/Math.max(.0001,Math.sqrt(x0*x0+y0*y0+z0*z0))
    const ex=x0*k,ey=y0*k,ez=z0*k
    points.setXYZ(n,x-ex,y-ey,z-ez)
    points.setXYZ(n+1,x+ex,y+ey,z+ez)
    points.setXYZ(n+2,tx-ex,ty-ey,tz-ez)
    points.setXYZ(n+3,tx+ex,ty+ey,tz+ez)
    paint(c,a,a)
  }
  function ring(x,z,y,r,w,c,a,fade=a,segs=56) {
    if(r<=0 || a<.004) return
    const inside=Math.max(0,r-w)
    let s=0,d=1
    for(let i=1;i<=segs && n<points.count;i++) {
      const t=i*tau/segs, ns=Math.sin(t),nd=Math.cos(t)
      points.setXYZ(n,x+s*r,y,z+d*r)
      points.setXYZ(n+1,x+s*inside,y,z+d*inside)
      points.setXYZ(n+2,x+ns*r,y,z+nd*r)
      points.setXYZ(n+3,x+ns*inside,y,z+nd*inside)
      paint(c,a,fade)
      s=ns
      d=nd
    }
  }
  // Scattered fragments along a short drag mark leave the soil visible.
  function stain(x,z,seed,r,a) {
    const angle=hash(seed+39.7)*tau
    const u=Math.cos(angle),v=Math.sin(angle)
    for(let i=0;i<17 && n<points.count;i++){
      const k=seed*17.3+i*13
      const fine=i>6
      const drift=(hash(k)-.37)*r*(fine?1.83:1.04)
      const scatter=(hash(k+1)-.5)*r*(fine?1.19:.58)
      const cx=x+drift*u-scatter*v, cz=z+drift*v+scatter*u
      const dx=(.32+hash(k+2))*(fine?.079:.346)*r
      const dz=(.18+hash(k+3))*(fine?.05:.128)*r
      const theta=angle+(hash(k+4)-.5)*1.49
      const w=Math.sin(theta),q=Math.cos(theta)
      const height=.031+hash(k+7)*.003
      points.setXYZ(n,cx-dx*q,height,cz-dx*w)
      points.setXYZ(n+1,cx-dz*w,height,cz+dz*q)
      points.setXYZ(n+2,cx+dz*w,height,cz-dz*q)
      points.setXYZ(n+3,cx+dx*q*.68+dz*w*.47,height,cz+dx*w*.68-dz*q*.47)
      const alpha=(.37+hash(k+6)*.41)*a
      paint(i%3?0x25110e:0x170f0a,alpha*.55,alpha)
    }
  }
  function flush(){
    geo.setDrawRange(0,n*1.5)
    mesh.visible=n!==0
    for(const attr of [points,colors]){
      attr.clearUpdateRanges()
      if(n) attr.addUpdateRange(0,n*attr.itemSize)
      attr.needsUpdate=true
    }
    n=0
  }
  return {line,ring,stain,flush,dispose(){scene.remove(mesh); geo.dispose(); mat.dispose()}}
}

function halos(scene) {
  const cap=3072, geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  const size=new T.BufferAttribute(new Float32Array(cap),1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',points)
  geo.setAttribute('heat',colors)
  geo.setAttribute('diameter',size)
  const mat=new T.ShaderMaterial({
    uniforms:{px:{value:1}},
    vertexShader:`
      attribute vec4 heat;
      attribute float diameter;
      uniform float px;
      varying vec4 tint;
      void main(){
        tint=heat;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(1.,diameter*px);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 p=gl_PointCoord*2.0-1.0;
        float a=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(tint.rgb,tint.a*a*a*a*a);
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  })
  const mesh=new T.Points(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=13
  scene.add(mesh)
  let n=0
  function light(x,y,z,w,c,a) {
    if(n>=cap || a<.004) return
    const h=hue(c)
    points.setXYZ(n,x,y,z)
    colors.setXYZW(n,h.r,h.g,h.b,a)
    size.setX(n++,w)
  }
  function flush(px) {
    mat.uniforms.px.value=px
    geo.setDrawRange(0,n)
    mesh.visible=n>0
    for(const attr of [points,colors,size]){
      attr.clearUpdateRanges()
      if(n) attr.addUpdateRange(0,n*attr.itemSize)
      attr.needsUpdate=true
    }
    n=0
  }
  return {light,flush,dispose(){scene.remove(mesh);geo.dispose();mat.dispose()}}
}

export function createEffects(scene) {
  const bright=ribbons(scene,true,12288), stains=ribbons(scene,false,4096)
  const {ring,line}=bright, glow=halos(scene), {light}=glow
  const events=new Map(), point=new T.Vector3()

  function flash(e,p,seed,top) {
    const {x,y,tx,ty}=e
    const fade=1-p
    const end=Math.min(1,p*3.7+.19),start=Math.max(0,end-.206)
    const dx=tx-x,dz=ty-y
    light(x,top,y,.574,gold,fade*.697)
    if(end<1) {
      line(x+dx*start,top*(1-start)+.29*start,y+dz*start,
        x+dx*end,top*(1-end)+.29*end,y+dz*end,.013,white,fade*.73)
    } else {
      light(tx,.302,ty,.365,gold,fade*.694)
      for(let j=0;j<4;j++) {
        const a=hash(seed+j)*tau
        const u=Math.cos(a)*p*.171,v=Math.sin(a)*p*.171
        line(tx+u,.211,ty+v,tx+u*.77,.237,ty+v*.77,.014,white,fade*.678)
      }
    }
  }
  function dispersion(e,p,seed,top,spray) {
    const {x,y,tx,ty}=e, fade=1-p
    const impact=Math.max(0,p-.173)/.827
    if(spray) {
      for(let i=0;i<16;i++){
        const f=Math.min(1,p*2.31-i*.036)
        if(f<0||f>=1) continue
        const k=hash(seed+i)*.264*f
        const xx=x+(tx-x)*f+k*Math.cos(i*19+p*9)
        const yy=top*(1-f)+.218*f+.37*Math.sin(f*Math.PI)
        const zz=y+(ty-y)*f+k*Math.sin(i*17+p*7)
        light(xx,yy,zz,.182+.282*f,foam,.338*fade)
      }
    } else {
      light(x,top,y,.563,white,fade*.471)
    }
    if(!impact) return
    const r=(spray?2.5:2)*(1-(1-impact)**2)
    if(!spray) {
      ring(tx,ty,.087,r,.076,white,.297*fade,0)
      ring(tx,ty,.053,r*.733,.122,gold,.147*fade,0)
    }
    for(let i=0;i<27;i++){
      const a=hash(seed+14+i)*tau
      const d=r*(.162+.838*hash(seed+131+i))
      const xx=tx+Math.cos(a)*d, zz=ty+Math.sin(a)*d
      const h=.086+Math.sin(impact*Math.PI)*hash(seed+53+i)*.34
      if(spray) light(xx,h,zz,.634,foam,fade*.302)
      else stains.line(xx,h,zz,xx-.024,h+.053,zz+.028,.019,0x443a32,.686*fade)
    }
  }

  function debris(e,p,seed) {
    const broken=e.type==='break'
    const k=broken?1:.38
    const d=Math.min(1,p*4.5)
    const last=broken?1-p:1-Math.max(0,p-1)/7
    stains.stain(e.x,e.y,seed,(.71+.24*hash(seed))*k*d,last)
    if(p>1) return
    const count=broken?26:5
    for(let i=0;i<count;i++){
      const ang=hash(seed+21+i)*tau
      const r=(.6+.84*hash(seed+63+i))*p*k
      const x=e.x+Math.sin(ang)*r,z=e.y+Math.cos(ang)*r
      const y=(.32+p*(1.76+2.6*hash(seed+i))-3.4*p*p)*k
      if(y<.031) continue
      if(broken) {
        light(x,y,z,.582,flame,.653*(1-p))
        line(x,y,z,x-.048,y-.137,z-.039,.037,gold,.796*(1-p))
      } else stains.line(x,y,z,x+.025,y-.064,z,.032,0x411e18,1-p)
    }
  }
  function update(state,camera,dt,t,px) {
    for(const e of state.effects) if(!events.has(e.id)) {
      const duration=life[e.type]
      if(!duration) continue
      const seed=Number(e.id)||Math.round((e.x+31)*923+e.y*13)
      const top=emitter[e.type]||0
      events.set(e.id,{e,duration,seed,top,time:Math.max(0,duration-e.life)*.45})
    }
    for(const [id,b] of events) {
      const {e,seed,duration}=b
      b.time+=dt
      const p=b.time/duration
      if(p>(e.type==='death'?8:1)) {
        if(!state.effects.some(event=>event.id===id)) events.delete(id)
        continue
      }
      point.set(e.x,.54,e.y).project(camera)
      if(Math.abs(point.x)>2.4 || Math.abs(point.y)>2.5) continue
      if(e.type==='coil') flash(e,p,seed,b.top)
      else if(e.type==='flare'||e.type==='frost') dispersion(e,p,seed,b.top,e.type==='frost')
      else if(e.type==='boost') {
        ring(e.x,e.y,.046,.8+5*p,.071,gold,.263*(1-p),0,112)
        light(e.x,2.34,e.y,2.09,gold,.52*(1-p))
      } else debris(e,p,seed)
    }
    for(const p of state.pings) {
      const flag=ROLES[state.players.find(player=>player.id===p.player)?.role]?.color||gold
      const pulse=(t*1.353)%1
      ring(p.x,p.y,.06,.26+.82*pulse,.074,flag,1-pulse)
      ring(p.x,p.y,.062,.333,.039,white,.8)
      line(p.x,.08,p.y,p.x,1.43,p.y,.034,flag,.78)
      light(p.x,.16,p.y,.993,flag,.86)
      light(p.x,1.43,p.y,.47,white,.94)
    }
    bright.flush()
    stains.flush()
    glow.flush(px)
  }
  return {update,dispose(){
    bright.dispose()
    stains.dispose()
    glow.dispose()
    events.clear()
  }}
}
