import * as T from 'three'

// Ground and road paint share a plane so paint erodes along the actual cracks.
// Linear light is used throughout, including the sky and lamp reflections.
const pavement=`
  float stripe(float distanceToLine, float halfWidth) {
    float blur=max(.002,min(.04,fwidth(distanceToLine)*.56));
    return 1.-smoothstep(halfWidth-blur,halfWidth+blur,abs(distanceToLine));
  }
  float whitePaint(vec2 p) {
    float x=p.x-11.;
    float z=p.y;
    float whiteLine=stripe(abs(x)-1.49,.025)*stripe(mod(z,.94)-.47,.211);
    float crossings=stripe(z+1.24,.444)+stripe(z-5.49,.453);
    float zebra=crossings*stripe(mod(x,.246)-.125,.053);
    float stop=stripe(z+1.895,.037)+stripe(z-1.144,.04);
    float edge=stripe(abs(x)-3.274,.025);
    float junction=stripe(z+.18,.912);
    return stripe(x,3.26)*max(zebra,max(whiteLine+edge,stop)*(1.-junction));
  }
  vec3 wetGlint(vec2 p,float wallZ,float strength,float flicker,float grain) {
    // Streak along the view bearing, broken by asphalt ridges.
    vec2 delta=p-vec2(7.29,wallZ);
    float side=dot(delta,vec2(.90631,-.42262));
    float along=dot(delta,vec2(.42262,.90631));
    float u=side*side/(.011+.005*grain);
    float v=along-1.725;
    float width=exp2(-u-v*v*3.5)+.18*exp2(-u*.176-v*v*.951);
    vec3 beacon=vec3(1.61,.026,.008)*width*flicker;
    v=along-.944;
    float lamp=exp2(-u*.89-v*v*6.1)+.17*exp2(-u*.162-v*v*2.73);
    return (beacon+vec3(.88,.469,.178)*lamp)*strength*grain;
  }
`
const surface=`
  vec2 p=vec2(vMapUv.x-.5,.5-vMapUv.y)*160.;
  vec3 road=texture2D(map,vec2(p.x,-p.y)/6.17).rgb;
  vec3 slab=texture2D(courtyard,vec2(p.x,-p.y)/5.78).rgb;
  // Rotate a second layer to break up long repeated streets and courtyard bays.
  vec2 s=mat2(.823,.568,-.568,.823)*p;
  vec3 stone=texture2D(map,s/10.17).rgb;
  vec3 dirt=texture2D(courtyard,s/17.22).rgb;
  float edge=max(abs(p.x),abs(p.y));
  float yard=1.-smoothstep(6.74,7.46,edge+dirt.g);
  vec3 base=mix(road*vec3(.661,.723,.768)+stone*.328,slab*vec3(.528,.599,.693)+stone*.31,yard);
  float damp=1.-smoothstep(.153,.244,dirt.g+stone.g*.38);
  base*=.713+1.36*dirt.g-.277*damp;
  // Moss and road grime accumulate beside walls and raised kerbs.
  float gutter=min(abs(edge-7.11),abs(p.x-14.42));
  float moss=(1.-smoothstep(.073,.88,gutter))*smoothstep(.089,.215,stone.g+slab.g*.237);
  base*=mix(vec3(1.),vec3(.422,.629,.292),moss);
  float grime=smoothstep(.054,.183,road.g*.784+slab.g*.258);
  float paint=whitePaint(p)+whitePaint(vec2(-p.x+1.7,p.y))*.74;
  float horizontal=stripe(p.y,.029)*stripe(mod(p.x,1.03)-.515,.26);
  paint=max(paint,horizontal*step(14.37,p.x));
  float centerLine=stripe(abs(p.x-11.)-.073,.017)*(1.-stripe(p.y+.075,1.896));
  centerLine=max(centerLine,stripe(abs(p.x-11.)-3.109,.02));
  float wear=clamp(grime*.89+slab.r*.29-.102,0.,.89);
  base=mix(base,vec3(.626,.605,.557),paint*wear);
  base=mix(base,vec3(.559,.348,.104),centerLine*wear);
  float wet=smoothstep(.112,.201,road.g+.21*stone.g)*(.916-.41*yard);
  vec3 cloud=vec3(.478,.511,.549)*(.293+dirt.g);
  base=mix(base,cloud,.655*wet);
  float grain=smoothstep(.069,.182,road.g+stone.b*.43)*(1.296+slab.g);
  vec3 flares=wetGlint(p,-4.,wallLights.x,beacon,grain)
             +wetGlint(p,-2.,wallLights.y,beacon,grain)
             +wetGlint(p,1.,wallLights.z,beacon,grain)
             +wetGlint(p,2.,wallLights.w,beacon,grain);
  totalEmissiveRadiance+=flares*(1.18-.314*sunlight);
  diffuseColor.rgb*=base*(1.-.66*smoothstep(22.,31.,edge));
`

export function makeGround(parent,asphalt,concrete) {
  asphalt.wrapS=asphalt.wrapT=concrete.wrapS=concrete.wrapT=T.MirroredRepeatWrapping
  const uniforms={
    courtyard:{value:concrete}, wallLights:{value:new T.Vector4()},
    beacon:{value:1}, sunlight:{value:1}
  }
  const mat=new T.MeshPhongMaterial({map:asphalt,shininess:29,specular:0x46505b})
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=`
      uniform sampler2D courtyard;
      uniform vec4 wallLights;
      uniform float beacon,sunlight;
      ${pavement}
    `+shader.fragmentShader
      .replace('#include <map_fragment>',surface)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float ridge=base.g*(.484-.32*wet);
        normal=normalize(normal+vec3(-dFdx(ridge),-dFdy(ridge),0.));
      `)
  }
  const plane=new T.Mesh(new T.PlaneGeometry(160,160).rotateX(-Math.PI/2),mat)
  plane.position.y=-.003
  plane.receiveShadow=true
  plane.name='wet paving'
  parent.add(plane)
  const posts=[-4,-2,1,2]
  const release=()=>mat.dispose()
  release.update=(state,time,day)=>{
    uniforms.wallLights.value.set(0,0,0,0)
    for(const b of state.structures) {
      if(b.item!=='wall'||b.x!==7) continue
      const i=posts.indexOf(b.y)
      if(i>=0) uniforms.wallLights.value.setComponent(i,1)
    }
    uniforms.sunlight.value=day
    uniforms.beacon.value=.694+.306*Math.sin(time*4.82)
  }
  return release
}
