import * as T from 'three'

const daySun=new T.Color(0xffebd3), nightSun=new T.Color(0xd7e3ff), amber=new T.Color(0xffbc86)
const daySky=new T.Color(0xe1e7ff), nightSky=new T.Color(0xb5cbe5)
const dayGround=new T.Color(0x887972), nightGround=new T.Color(0x756e6c)
const dayFog=new T.Color(0x918b89), nightFog=new T.Color(0x647382)
const {smoothstep,lerp}=T.MathUtils

export function createAtmosphere(scene,renderer) {
  const sun=new T.DirectionalLight(0xffdb9b,3.25)
  const sky=new T.HemisphereLight(0xc0d6e1,0x655851,1.22)
  const rim=new T.DirectionalLight(0x91c4d9,.46)
  rim.position.set(15,6,-23)
  sun.castShadow=true
  const resolution=Math.min(renderer.capabilities.maxTextureSize,2048)
  sun.shadow.mapSize.set(resolution,resolution)
  sun.shadow.bias=-.000127
  sun.shadow.normalBias=.013
  scene.add(sun,sun.target,sky,rim)
  const fog=scene.fog=new T.Fog(0x777568,41,72)
  scene.background=fog.color

  // Snap the shadow projection in the light's basis to keep fine rails and
  // leaves stable when the player scrolls across the town.
  const lightDir=new T.Vector3(-15,23,12), up=new T.Vector3(0,1,0)
  const east=new T.Vector3().crossVectors(up,lightDir).normalize()
  const north=new T.Vector3().crossVectors(lightDir,east).normalize()
  const pos=new T.Vector3(),target=new T.Vector3()
  let lastWidth=0
  function update(state,focus,t,width,span) {
    const hour=state.hour
    const day=smoothstep(hour,4.55,7.62)*(1-smoothstep(hour,16.76,20.12))
    const dusk=day*(1-smoothstep(Math.min(hour-5.25,19.34-hour),0,3.91))
    sun.color.copy(nightSun).lerp(daySun,day).lerp(amber,.36*dusk)
    sun.intensity=lerp(1.39,2.44,day)
    sky.color.copy(nightSky).lerp(daySky,day)
    sky.groundColor.copy(nightGround).lerp(dayGround,day)
    sky.intensity=lerp(1.64,1.81,day)
    rim.intensity=lerp(.69,.57,day)
    fog.color.copy(nightFog).lerp(dayFog,day).lerp(amber,.051*dusk)
    fog.near=46.3-Math.min(span*.154,4.9)
    fog.far=68.1+span*.69

    const half=Math.ceil(Math.min(41,Math.max(width*.573,span*.846)+2))
    if(lastWidth!==half) {
      const c=sun.shadow.camera
      Object.assign(c,{left:-half,right:half,top:half,bottom:-half,near:.25,far:89})
      c.updateProjectionMatrix()
      lastWidth=half
    }
    const step=half*2/resolution
    pos.set(focus.x,0,focus.z)
    target.copy(pos)
    for(const v of [east,north]) {
      const offset=v.dot(pos)
      target.addScaledVector(v,Math.round(offset/step)*step-offset)
    }
    sun.target.position.copy(target)
    sun.position.copy(target).add(lightDir)
    return day
  }
  return {update,dispose(){sun.shadow.dispose()}}
}

// Single, depth-aware finishing pass. Paired samples reject continuous sloping
// planes and accent contact where roofs, machinery or bodies meet the ground.
function cloudTexture() {
  const n=128, data=new Uint8Array(n*n)
  let state=607
  const rand=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296 }
  const values=new Float32Array(data.length)
  for(const step of [4,8,16,32,64,128]) {
    const grid=Float32Array.from({length:step*step},rand)
    const sample=(x,y)=>grid[x%step+y%step*step]
    const weight=.477*(4/step)**.827
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const a=x*step/n,b=y*step/n,i=Math.floor(a),j=Math.floor(b)
      const dx=smoothstep(a-i,0,1),dy=smoothstep(b-j,0,1)
      const v=lerp(lerp(sample(i,j),sample(i+1,j),dx),lerp(sample(i,j+1),sample(i+1,j+1),dx),dy)
      values[x+n*y]+=(v-.5)*weight
    }
  }
  for(let i=0;i<values.length;i++) data[i]=Math.max(0,Math.min(255,128+values[i]*255))
  const tex=new T.DataTexture(data,n,n,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

export function createFinish(renderer) {
  const floating=renderer.extensions.has('EXT_color_buffer_float')
  const colorTarget=new T.WebGLRenderTarget(1,1,{
    type:floating?T.HalfFloatType:T.UnsignedByteType,
    samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const screen=new T.Scene()
  const screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const noise=cloudTexture()
  const uniforms={
    image:{value:colorTarget.texture}, depthMap:{value:colorTarget.depthTexture},
    grainMap:{value:noise}, texel:{value:new T.Vector2()}, distanceSpan:{value:110},
    viewSize:{value:new T.Vector2()}, focus:{value:new T.Vector2()},
    day:{value:1}, time:{value:0}, danger:{value:0}
  }
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:`
      varying vec2 tc;
      void main() {
        tc=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 tc;
      uniform sampler2D image, depthMap, grainMap;
      uniform vec2 texel, viewSize, focus;
      uniform float distanceSpan, time, day, danger;
      float pairOcclusion(vec2 offset, float center, inout vec3 glow) {
        vec2 tap = max(texel.y*1.33,.072/viewSize.y)*offset;
        tap.x *= viewSize.y/viewSize.x;
        float d0 = (center-texture2D(depthMap,tc+tap).r)*distanceSpan;
        float d1 = (center-texture2D(depthMap,tc-tap).r)*distanceSpan;
        float rim = max(d0,d1);
        float dip = max(0.,d0+d1-.016);
        vec3 a=texture2D(image,tc+tap*1.55).rgb;
        vec3 b=texture2D(image,tc-tap*1.55).rgb;
        glow += max(a-.74,vec3(0.))+max(b-.74,vec3(0.));
        return smoothstep(.012,.194,dip)*(1.-smoothstep(.15,1.12,rim));
      }
      void main() {
        vec3 rgb=texture2D(image,tc).rgb;
        float d=texture2D(depthMap,tc).r;
        vec3 glow=vec3(0.);
        float ao=pairOcclusion(vec2(.27,.91),d,glow);
        ao+=pairOcclusion(vec2(.93,-.32),d,glow);
        ao+=pairOcclusion(vec2(1.71,1.19),d,glow);
        ao+=pairOcclusion(vec2(-1.28,1.77),d,glow);
        rgb*=1.-mix(.084,.108,day)*ao;
        rgb+=min(glow*.018,vec3(.129));
        vec2 fromCenter=tc-vec2(.5,.55);
        vec2 terrain=fromCenter*viewSize+focus;
        float shadow=texture2D(grainMap,terrain*vec2(.033,.046)+time*vec2(.0038,-.0011)).r;
        float veil=texture2D(grainMap,terrain*vec2(.026,.069)-time*vec2(.004,.0019)).r;
        rgb*=.891+shadow*.219;
        float mist=smoothstep(.49,.90,veil)*(.008+.088*max(0.,tc.y-.33));
        rgb+=mist*mix(vec3(.39,.52,.61),vec3(.83,.82,.67),day);
        float edge=smoothstep(.085,.537,dot(fromCenter,fromCenter));
        rgb*=1.-edge*mix(.17,.219,day);
        // Open the deepest night shadows while keeping the yard lights warm.
        float shadowFill=(1.-day)*(1.-smoothstep(.012,.128,max(max(rgb.r,rgb.g),rgb.b)));
        rgb+=shadowFill*vec3(.0039,.0059,.0068);
        rgb+=vec3(.095,.008,.002)*edge*danger;
        float grey=dot(rgb,vec3(.2126,.7152,.0722));
        rgb=mix(vec3(grey),rgb,.884);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor.rgb+=(grain-.5)*.018;
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  screen.add(quad)
  function draw(scene,camera,center,day,t,state) {
    const w=renderer.domElement.width,h=renderer.domElement.height
    if(colorTarget.width!==w || colorTarget.height!==h) colorTarget.setSize(w,h)
    uniforms.texel.value.set(1/w,1/h)
    uniforms.distanceSpan.value=camera.far-camera.near
    uniforms.viewSize.value.set(camera.right-camera.left,camera.top-camera.bottom)
    // Anchor drifting mist to the same axes as the orthographic camera.
    const axes=camera.matrixWorld.elements
    uniforms.focus.value.set(center.x*axes[0]+center.z*axes[2],center.x*axes[4]+center.z*axes[6])
    uniforms.time.value=t
    uniforms.day.value=day
    uniforms.danger.value=state.phase==='warning' ? .49+.43*Math.sin(t*4) : 0
    renderer.setRenderTarget(colorTarget)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(screen,screenCamera)
  }
  return {draw,dispose(){
    mat.dispose()
    noise.dispose()
    quad.geometry.dispose()
    colorTarget.dispose()
  }}
}
