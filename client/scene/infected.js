import * as T from 'three'

// Silhouettes are built from irregular cross sections. Each section is
// [height, half-width, half-depth, forward offset, lateral offset].
function sculpt(compact) {
  const pos=[], normal=[], color=[]
  const seams=new Map(), corners=[]
  const edge=new T.Vector3(), axis=new T.Vector3()
  const tint=new T.Color()
  function triangle(a,b,c,col,shade) {
    axis.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
    tint.set(col).multiplyScalar(shade)
    for (const p of [a,b,c]) {
      pos.push(p.x,p.y,p.z)
      normal.push(axis.x,axis.y,axis.z)
      if(!seams.has(p)) seams.set(p,new T.Vector3())
      corners.push(seams.get(p).add(axis))
      color.push(tint.r,tint.g,tint.b)
    }
  }
  function loft(sides,sections,colors) {
    if(compact) {
      sides=Math.min(4,sides)
      if(sections.length>4) {
        const last=sections.length-1
        const keys=[0,Math.ceil(last/3),Math.round(last*2/3),last]
        sections=keys.map(i=>sections[i])
        colors=keys.slice(0,-1).map(i=>colors[i]??colors[0])
      }
    }
    const rows=sections.map(([y,w,d,z=0,x=0])=>Array.from({length:sides},(_,i)=>{
      const a=(i+.5)*Math.PI*2/sides
      return new T.Vector3(x+w*Math.sin(a),y,z+d*Math.cos(a))
    }))
    for(let r=1;r<rows.length;r++) for(let i=0;i<sides;i++) {
      const j=(i+1)%sides, prev=rows[r-1], next=rows[r]
      const ink=colors[r-1] ?? colors[0]
      const shade=.83+.17*Math.sin(r*21.1+i*5.3)**2
      triangle(prev[i],prev[j],next[j],ink,shade)
      triangle(prev[i],next[j],next[i],ink,shade*.964)
    }
    const low=rows[0], top=rows[rows.length-1]
    for(let i=2;i<sides;i++) {
      triangle(low[0],low[i],low[i-1],colors[0],.58)
      triangle(top[0],top[i-1],top[i],colors[colors.length-1],1.09)
    }
  }
  function mass(col,x,y,z,w,h,d,sides=5){
    if(compact && w<.105) return
    loft(sides,[[y-h,w*.58,d*.51,z,x],[y,w,d,z,x],[y+h,w*.6,d*.61,z,x]],[col])
  }
  function slash(col,x,y,z,x2,y2,z2,w) {
    if(compact) return
    const a=new T.Vector3(x,y,z), b=new T.Vector3(x2,y2,z2)
    const c=new T.Vector3(x2+w,y2,z2), d=new T.Vector3(x+w,y,z)
    triangle(a,d,c,col,1.06)
    triangle(a,c,b,col,.93)
  }
  function geometry() {
    // Smooth curved skin and fabric, retaining distinct seams between pieces.
    for(const n of seams.values()) n.normalize()
    for(let i=0;i<corners.length;i++) {
      edge.fromArray(normal,i*3).lerp(corners[i],.574).normalize().toArray(normal,i*3)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    g.setAttribute('color',new T.Float32BufferAttribute(color,3))
    g.computeBoundingSphere()
    return g
  }
  return {loft,mass,slash,geometry}
}

const bone=0x9d8b76, mud=0x473d37, dark=0x211e1d, rust=0x743c31, clot=0x52271f
const skin=[0xb7a28d,0xaa9987,0xa49a8e,0x908478]
const shirt=[0x948678,0x85685a,0x717774,0x715852]
const pants=[0x444448,0x4d4847,0x393f44,0x4a413e]
function trunk(kind,compact) {
  const {loft,mass,slash,geometry}=sculpt(compact)
  const coat=shirt[kind], heavy=kind>=2, giant=kind===3
  const breadth=heavy?.316:.254
  loft(8,[
    [-.107,.199,.145,-.014],[.026,.186,.154],[.115,.161,.131,-.018],
    [.233,.15,.132,-.03],[.376,breadth*.85,.176,-.039],
    [.543,breadth,.174,-.041],[.609,breadth*.78,.145,-.029],
    [.665,.116,.104,.007],[.74,.083,.085,.035]
  ],[pants[kind],mud,coat,coat,giant?rust:coat,coat,clot,skin[kind]])
  // Frayed seams and uneven hems.
  slash(clot,-.072,.314,.133,-.153,.588,.135,.092)
  slash(mud,.047,.1,.124,.13,.573,.141,.061)
  slash(bone,-.092,.457,.145,.016,.596,.142,.031)
  mass(rust,-.097,.596,.093,.077,.055,.041)
  slash(mud,-.026,.133,-.16,-.032,.487,-.218,-.019)
  slash(0xb5a697,.191,.437,-.164,-.138,.361,-.198,-.033)
  slash(clot,-.152,.322,-.107,-.128,.476,-.192,-.054)
  // Stained, split shoulder seam visible on the retreating side of the coat.
  slash(clot,.191,.326,-.187,.115,.57,-.219,-.082)
  slash(bone,-.101,.388,-.204,-.071,.576,-.193,-.041)
  mass(clot,.086,.585,-.155,.113,.075,.064)
  mass(rust,.135,.526,-.187,.062,.09,.036)
  for (const s of [-1,1]) {
    mass(coat,breadth*.77*s,.543,-.021,.117,.097,.128)
    if (!giant) {
      loft(4,[[-.194+(s+1)*.062,.102,.025,-.176,s*.119],
        [.11,.103,.051,-.132,s*.096],[.27,.074,.05,-.116,s*.089]],[coat,mud])
    }
    if (heavy) mass(kind===2?0x84715a:rust,s*breadth,.548,-.018,.154,.125,.174)
  }
  if (kind===2) {
    loft(6,[[.186,.259,.196,-.022],[.426,.325,.223,-.025],[.532,.311,.207,-.017]],
      [0x3d4547,0x78695a])
    for(const s of [-1,1]) mass(0xab8457,s*.112,.472,.166,.046,.066,.03)
  }
  if (giant) {
    mass(clot,-.147,.52,-.191,.281,.303,.19)
    for(let i=0;i<6;i++) {
      const s=i%2?1:-1
      mass(i%2?0xcd7540:0x9d3420,-.133+s*.116,.467+i*.058,-.295,.094,.106,.1)
    }
    mass(rust,.253,.411,.077,.183,.207,.208)
  }
  return geometry()
}

function skull(kind,compact) {
  const {loft,mass,geometry}=sculpt(compact)
  const k=skin[kind], hair=kind===2 ? 0x483f34 : 0x695a4e
  loft(7,[[-.127,.061,.076,.046],[-.08,.088,.083,.041],[-.044,.099,.117,.013],
    [.009,.121,.124,.005],[.076,.118,.122,-.007],[.139,.082,.096,-.023]],
    [clot,k,k,hair,hair])
  // A tight, uneven cap on the back and sides keeps the face in shadow.
  loft(7,[[-.079,.071,.066,-.057],[-.026,.113,.099,-.043],
    [.051,.127,.123,-.02],[.124,.103,.096,-.027],[.153,.059,.061,-.032]],
    [0x453b35,0x55463c,hair,0x75665b])
  mass(0x82746b,.085,.048,-.074,.046,.054,.042)
  mass(clot,-.062,.081,-.056,.048,.038,.051)
  for (const s of [-1,1]) {
    mass(dark,s*.051,.006,.116,.045,.027,.024,4)
    mass(0x8e745c,s*.051,.004,.14,.018,.011,.008,4)
  }
  mass(clot,-.015,-.072,.116,.059,.024,.021,4)
  mass(k,.003,-.024,.134,.025,.032,.024,4)
  if (kind===2) mass(0x877454,0,.1,-.02,.153,.079,.154)
  if (kind===3) mass(0xbb4d2d,-.112,.043,0,.067,.093,.098)
  return geometry()
}
function upperArm(kind,s,compact) {
  const {loft,mass,geometry}=sculpt(compact)
  const k=skin[kind], cloth=shirt[kind], large=kind>=2
  const bulk=large ? .128 : .084
  loft(5,[[-.361,.055,.051],[-.261,bulk*.92,bulk*.94,-.008],
    [-.231,bulk*1.12,bulk*1.085],[ -.076,bulk*1.17,bulk*1.33],
    [.056,bulk,bulk*.93]],[mud,s<0?rust:mud,s<0?mud:cloth,cloth])
  if(large) mass(kind===2?0x4b5150:clot,s*.017,-.057,.023,.144,.148,.138)
  return geometry()
}
function forearm(kind,s,compact) {
  const {loft,mass,geometry}=sculpt(compact)
  const k=skin[kind], width=kind===3?.108:.072
  loft(5,[[-.438,.038,.053,.044],[-.334,.047,.043,.018],[-.229,.054,.05],
    [-.104,width,width*1.12],[.016,.058,.057,.003]],[clot,k,s<0?mud:k,s<0?mud:rust])
  if (kind>=2) mass(mud,0,-.216,0,width*1.11,.047,width*1.23)
  return geometry()
}
function thigh(kind,s,compact) {
  const {loft,geometry}=sculpt(compact)
  const cloth=pants[kind]
  loft(5,[[-.427,.074,.069,.021],[-.316,.083,.092,.017],
    [-.136,.106,.11],[.024,.091,.103]],[s<0?0x84654e:cloth,cloth,cloth])
  return geometry()
}
function boot(kind,s,compact) {
  const {loft,geometry}=sculpt(compact)
  const cloth=pants[kind]
  loft(5,[[-.475,.084,.138,.061],[-.389,.079,.121,.047],[-.337,.064,.066],
    [-.197,.076,.079,-.012],[-.121,.084,.094,-.017],[.027,.069,.082]],
    [dark,mud,kind===1?skin[kind]:mud,cloth,s<0?cloth:0x5c473c])
  return geometry()
}

function contactMap() {
  const n=32, data=new Uint8Array(4*n*n)
  data.fill(255)
  for(let i=0;i<n*n;i++) {
    const x=(i%n+.5)*2/n-1, y=(Math.floor(i/n)+.5)*2/n-1
    data[4*i+3]=255*Math.max(0,1-x*x-y*y)**2
  }
  const texture=new T.DataTexture(data,n,n)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

// Each skeleton uses the same ten instanced parts regardless of crowd size.
// Reallocate only on a power-of-two capacity boundary, never per entity.
function skeleton(scene,kind,cloth,shade) {
  function build(compact) {
    const parts=[trunk(kind,compact),skull(kind,compact)]
    for(const side of [-1,1]) {
      parts.push(upperArm(kind,side,compact),forearm(kind,side,compact),
        thigh(kind,side,compact),boot(kind,side,compact))
    }
    parts.push(new T.PlaneGeometry(1.36,.932).rotateX(-Math.PI/2))
    return parts
  }
  const detailed=build(false), distant=build(true)
  const batches=[]
  let capacity=0, count=0
  function release(){
    for(const b of batches) {
      b.removeFromParent()
      b.dispose()
    }
    batches.length=0
  }
  function begin(n,compact) {
    count=0
    const parts=compact ? distant : detailed
    if(n<=capacity) {
      for(let i=0;i<batches.length;i++) batches[i].geometry=parts[i]
      return
    }
    release()
    capacity=2**Math.ceil(Math.log2(Math.max(16,n)))
    for (let i=0;i<parts.length;i++) {
      const b=new T.InstancedMesh(parts[i],i===10 ? shade : cloth,capacity)
      b.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if(i!==10) {
        b.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3)
        b.instanceColor.setUsage(T.DynamicDrawUsage)
      }
      b.frustumCulled=false
      b.castShadow=i!==10
      b.receiveShadow=i!==10
      b.name='infected-'+kind+'-'+i
      batches.push(b)
      scene.add(b)
    }
  }
  const origin=new T.Matrix4(), hips=new T.Matrix4(), body=new T.Matrix4()
  const limb=new T.Matrix4(), tip=new T.Matrix4(), euler=new T.Euler()
  const tint=new T.Color(), head=new T.Color(), frozen=new T.Color(0x9eafb8), base=new T.Color()
  function joint(out,parent,x,y,z,pitch,yaw,roll) {
    out.makeRotationFromEuler(euler.set(pitch,yaw,roll))
    out.setPosition(x,y,z)
    out.premultiply(parent)
  }
  function submit(slot,matrix,color) {
    const b=batches[slot]
    b.setMatrixAt(count,matrix)
    if (color) b.setColorAt(count,color)
  }
  function pose(z,t) {
    const s=z.scale, phase=z.phase
    const speed=z.weight, attack=z.attack
    const swing=Math.sin(phase)*speed, load=Math.cos(phase*2)*speed
    const sway=Math.sin(z.seed+t*2.145)
    const lunge=attack*(.5+.5*Math.cos(phase*1.5))
    const fall=z.fall, arc=fall*fall
    const pitch=(kind===1?.578:kind===3?.27:.406)+.186*Math.cos(z.seed)+.075*sway+.056*load+.435*lunge
    const dy=.858+.036*load+.012*sway-.075*lunge-.654*arc
    const k=s*(1-.36*arc)
    origin.makeRotationY(z.angle)
    origin.scale(axis.set(k,k,k))
    origin.setPosition(z.x,.026,z.y)
    submit(10,origin)
    joint(hips,origin,0,dy,0,-1.53*arc,.095*swing,.093*swing)
    joint(body,hips,0,0,0,pitch,-.23*swing,.08*sway)
    base.copy(z.tint)
    if(z.slow>0) base.lerp(frozen,.341)
    base.multiplyScalar(1-.85*fall)
    tint.copy(base).multiply(z.cloth)
    submit(0,body,tint)
    joint(tip,body,0,.777,.079,-pitch*.72+.104*sway,.166*sway,.171*Math.sin(t*1.46+z.seed))
    head.copy(base).multiplyScalar(z.hair)
    submit(1,tip,head)
    for(let side=-1,slot=2;side<=1;side+=2,slot+=4) {
      const reach=(kind===1?.413:.541)+z.reach+.379*side*Math.sin(z.seed*6.3)
      const spread=kind>=2 ? .378 : .264
      const shove=1.128*lunge
      joint(limb,body,side*spread,.513,-.022,-reach+side*swing*.469-shove,
        .092*side,side*(.202+.098*sway))
      submit(slot,limb,tint)
      joint(tip,limb,0,-.344,0,-.216-.133*sway-.526*attack,0,-side*.079)
      submit(slot+1,tip,base)
      const lift=Math.max(0,side*Math.cos(phase))*speed
      joint(limb,hips,side*.105,0,0,-.115-side*swing*.56-.411*lift,0,side*.076)
      submit(slot+2,limb,tint)
      joint(tip,limb,0,-.407,.016,.16+.906*lift,0,-side*.051)
      submit(slot+3,tip,base)
    }
    count++
  }
  const axis=new T.Vector3()
  function end() {
    for (const b of batches) {
      b.visible=count>0
      b.count=count
      if(!count) continue
      for(const attr of [b.instanceMatrix,b.instanceColor]) if(attr) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
  return {begin,pose,end,dispose(){
    release()
    for(const p of [...detailed,...distant]) p.dispose()
  }}
}

const hues=[0xdcdada,0x95857d,0x87918b,0x8d949c,0xd1a698,0xc4b8a6,0x8e8a89,
  0xeae1d8,0x827777,0xbeb2a6,0xb1acaa,0x9fa099,0x7e8088]
function spawn(p) {
  const seed=Number(p.id)*.61803398875%1
  const tone=.846+seed*.293
  return {
    x:p.x,y:p.y,angle:p.dir||0,kind:p.kind,slow:0,phase:seed*31,seed:seed*6.28,
    scale:[.32,.31,.38,.531][p.kind]*(.881+.238*seed),hair:.393+1.08*((p.id*.73471)%1),
    weight:0,attack:0,fall:0,rate:8,reach:seed*.878-.453,
    tint:new T.Color().setScalar(tone),
    cloth:new T.Color(hues[Number(p.id)%hues.length]).multiplyScalar(1.241)
  }
}

export function createHorde(scene) {
  const cloth=new T.MeshPhongMaterial({vertexColors:true,specular:0x161613,shininess:22})
  // The low moon also reaches the crowd from behind. Directional sky wrap
  // separates shoulders from the soil without drawing a screen-space outline.
  const moon={value:0}
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.moon=moon
    shader.vertexShader='varying vec3 fabric;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n fabric=position;')
    shader.fragmentShader='uniform float moon; varying vec3 fabric;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      float folds=sin(fabric.y*65.+fabric.x*18.)*cos(fabric.z*35.-fabric.x*13.);
      float dust=fract(52.982*fract(dot(floor(fabric*36.),vec3(.06711,.005837,.02531))));
      diffuseColor.rgb*=.81+.13*folds+.29*dust;
      `).replace(
      '#include <opaque_fragment>',`
      float grazing=pow(1.-saturate(dot(normal,geometryViewDir)),2.15);
      float skySide=saturate(dot(normal,vec3(-.61,.75,.20))*.72+.42);
      vec3 indirect=mix(vec3(.075,.073,.065),vec3(.249,.268,.277),moon);
      outgoingLight+=diffuseColor.rgb*indirect*(.78+.56*skySide);
      outgoingLight+=(diffuseColor.rgb+.085)*grazing*skySide*
        mix(vec3(.28,.21,.154),vec3(.45,.61,.81),moon);
      #include <opaque_fragment>`)
  }
  const shade=new T.MeshBasicMaterial({map:contactMap(),transparent:true,
    opacity:.82,depthWrite:false,color:0x090907})
  const actors=new Map()
  const rigs=Array.from({length:4},(_,kind)=>skeleton(scene,kind,cloth,shade))
  const visible=[], totals=[0,0,0,0]
  const point=new T.Vector3()
  let stamp=0, compact=false
  function update(state,camera,dt,t,day=1) {
    moon.value=1-day
    stamp++
    visible.length=0
    totals.fill(0)
    const blend=1-Math.exp(-dt*15), turn=1-Math.exp(-dt*10)
    for(const p of state.zombies) {
      let z=actors.get(p.id)
      if(!z || z.kind!==p.kind) {
        z=spawn(p)
        actors.set(p.id,z)
      }
      z.stamp=stamp
      const dx=p.x-z.x, dy=p.y-z.y, left=Math.hypot(dx,dy)
      const alpha=left>2.4?1:blend
      z.x+=dx*alpha
      z.y+=dy*alpha
      const direction=p.dir??(left>.004?Math.atan2(dx,dy):z.angle)
      const delta=direction-z.angle
      z.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*turn
      z.slow=p.slow||0
      const attacking=p.attacking??(left<.009)
      z.attack+=((attacking?1:0)-z.attack)*turn
      z.weight+=((attacking||left<.003?0:1)-z.weight)*turn
      const step=left*alpha/Math.max(.001,dt)
      const rate=attacking ? 4.19 : Math.max(3.94,Math.min(17,step*4.19/z.scale))
      z.rate+=(rate-z.rate)*turn*.52
      z.phase+=dt*z.rate*(z.slow>0?.72:1)
      z.fall=0
    }
    for(const [id,z] of actors) {
      if(z.stamp!==stamp) {
        z.fall+=dt*1.854
        if(z.fall>=1) { actors.delete(id); continue }
      }
      point.set(z.x,.34,z.y).project(camera)
      if(Math.abs(point.x)>1.163 || Math.abs(point.y)>1.225) continue
      totals[z.kind]++
      visible.push(z)
    }
    // Retain every joint, omitting sub-pixel detail only for distant crowds.
    const span=camera.top-camera.bottom
    compact=span>22 || visible.length>(compact?265:332)
    for(let i=0;i<4;i++) rigs[i].begin(totals[i],compact)
    for(const z of visible) rigs[z.kind].pose(z,t)
    for(const r of rigs) r.end()
  }
  return {update,dispose(){
    for(const r of rigs) r.dispose()
    actors.clear()
    shade.map.dispose()
    shade.dispose()
    cloth.dispose()
  }}
}
