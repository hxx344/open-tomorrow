import * as T from 'three'
import {LIMIT} from '../../../sim/interaction.js'

// Include enough non-playable verge to pan to the last tile at full zoom.
const pavementSize=2*(LIMIT+68)
export const beaconSite=(s,camp)=>!!camp && (s.x-camp.x-s.y+camp.y)%3===0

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
  float routePaint(float crossStreet,float along,float junction) {
    float stop=stripe(junction-2.424,.041);
    float walk=stripe(junction-1.946,.317)*stripe(mod(crossStreet+.071,.228)-.114,.051);
    float shoulder=stripe(crossStreet-1.32,.021)*(1.-stripe(junction,1.516));
    float center=stripe(crossStreet,.024)*stripe(mod(along,.995)-.498,.254)*step(2.65,junction);
    return max(max(stop,walk),max(shoulder,center))*stripe(crossStreet,1.357);
  }
  vec3 wetGlint(vec2 p,vec2 post,float flicker,float grain) {
    // Streak along the view bearing, broken by asphalt ridges.
    vec2 delta=p-post;
    float side=dot(delta,vec2(.90631,-.42262));
    float along=dot(delta,vec2(.42262,.90631));
    float u=side*side/(.011+.005*grain);
    float v=along-1.725;
    float width=exp2(-u-v*v*3.5)+.18*exp2(-u*.176-v*v*.951);
    vec3 beacon=vec3(1.61,.026,.008)*width*flicker;
    v=along-.944;
    float lamp=exp2(-u*.89-v*v*6.1)+.17*exp2(-u*.162-v*v*2.73);
    return (beacon+vec3(.88,.469,.178)*lamp)*grain;
  }
`
const surface=`
  vec2 p=vec2(vMapUv.x-.5,.5-vMapUv.y)*${pavementSize.toFixed(1)};
  vec3 road=texture2D(map,vec2(p.x,-p.y)/6.17).rgb;
  vec3 slab=texture2D(courtyard,vec2(p.x,-p.y)/5.78).rgb;
  // Rotate a second layer to break up long repeated streets and courtyard bays.
  vec2 s=mat2(.823,.568,-.568,.823)*p;
  vec3 stone=texture2D(map,s/10.17).rgb;
  vec3 dirt=texture2D(courtyard,s/17.22).rgb;
  float edge=max(abs(p.x),abs(p.y));
  vec2 fromCamp=abs(p-camp);
  float yard=1.-smoothstep(1.337,1.749,max(fromCamp.x,fromCamp.y)+dirt.g);
  vec2 lane=min(abs(p),abs(abs(p)-48.));
  float strip=min(lane.x,lane.y);
  float arterial=1.-smoothstep(2.98,3.431,abs(p.x-11.));
  float roadEdge=min(strip,abs(abs(p.x-11.)-3.211)+1.33);
  float estate=(1.-arterial)*smoothstep(1.346,1.812,strip+dirt.r*.4);
  vec3 base=mix(road*vec3(.661,.723,.768)+stone*.328,slab*vec3(.528,.599,.693)+stone*.31,yard);
  // Suppress repeated paving in large lots. Clay and windblown leaves to
  // the south, oxide and grease around the breakers' yard in the west.
  float forest=smoothstep(17.,39.,p.y)*(1.-smoothstep(15.,60.,abs(p.x)));
  float scrap=smoothstep(24.,42.,-p.x)*(1.-smoothstep(11.,54.,abs(p.y)));
  float freight=smoothstep(24.,42.,p.x)*(1.-smoothstep(14.,49.,abs(p.y)));
  vec3 lot=slab*.487+stone*.297+road*.206;
  lot*=mix(vec3(.97,1.,1.052),mix(vec3(.61,.642,.421),vec3(.976,.694,.416),smoothstep(.041,.17,dirt.r)),forest);
  lot*=vec3(1.,1.-scrap*.18,1.-scrap*.25);
  lot*=mix(vec3(1.),vec3(.687,.82,.93),freight);
  base=mix(base,lot,estate*.92);
  float damp=1.-smoothstep(.153,.244,dirt.g+stone.g*.38);
  base*=.713+1.36*dirt.g-.277*damp;
  // Moss and road grime accumulate beside walls and raised kerbs.
  float gutter=min(abs(p.x-14.42),abs(roadEdge-1.58));
  float moss=(1.-smoothstep(.073,.88,gutter))*smoothstep(.089,.215,stone.g+slab.g*.237);
  base*=mix(vec3(1.),vec3(.422,.629,.292),moss);
  float grime=smoothstep(.054,.183,road.g*.784+slab.g*.258);
  float paint=whitePaint(p)+whitePaint(vec2(-p.x+1.7,p.y))*.74*(1.-smoothstep(11.,16.,abs(p.y)));
  float lanes=max(routePaint(lane.x,p.y,lane.y),routePaint(lane.y,p.x,lane.x));
  paint=max(paint,lanes*(1.-arterial));
  float centerLine=stripe(abs(p.x-11.)-.073,.017)*(1.-stripe(p.y+.075,1.896));
  centerLine=max(centerLine,stripe(abs(p.x-11.)-3.109,.02))*(1.-stripe(abs(p.y)-48.,1.433));
  // Old parking bays and diagonal loading markings in the freight district.
  float bay=stripe(abs(lane.x-3.58),1.49)*stripe(mod(p.y,1.264)-.632,.023);
  bay=max(bay,stripe(lane.x-5.07,.026));
  float hatching=stripe(lane.y-2.86,.73)*stripe(mod(p.x+p.y,.51)-.254,.049);
  centerLine=max(centerLine,max(bay*step(3.6,lane.y),hatching*step(2.137,lane.x))*freight*.89);
  float wear=clamp(grime*.89+slab.r*.29-.102,0.,.89)*(1.-yard);
  base=mix(base,vec3(.626,.605,.557),paint*wear);
  base=mix(base,vec3(.559,.348,.104),centerLine*wear);
  float wet=smoothstep(.112,.201,road.g+.21*stone.g)*(.916-.41*yard-.254*estate);
  vec3 cloud=vec3(.478,.511,.549)*(.293+dirt.g);
  base=mix(base,cloud,.655*wet);
  float grain=smoothstep(.069,.182,road.g+stone.b*.43)*(1.296+slab.g);
  vec3 flares=vec3(0.);
  for(int i=0;i<postCount;i++)flares+=wetGlint(p,wallLights[i],beacon,grain);
  totalEmissiveRadiance+=flares*(1.18-.314*sunlight);
  float border=edge-${(LIMIT+.5).toFixed(1)};
  float warning=stripe(border+.087,.054)*stripe(mod(p.x+p.y,.974)-.487,.323);
  base=mix(base,vec3(.698,.477,.177),warning*.87);
  diffuseColor.rgb*=base*(1.-.918*smoothstep(-.132,3.19,border));
`

export function makeGround(parent,asphalt,concrete) {
  asphalt.wrapS=asphalt.wrapT=concrete.wrapS=concrete.wrapT=T.MirroredRepeatWrapping
  const uniforms={
    courtyard:{value:concrete}, wallLights:{value:Array.from({length:4},()=>new T.Vector2())},
    postCount:{value:0},camp:{value:new T.Vector2()},
    beacon:{value:1}, sunlight:{value:1}
  }
  const mat=new T.MeshPhongMaterial({map:asphalt,shininess:29,specular:0x46505b})
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=`
      uniform sampler2D courtyard;
      uniform vec2 wallLights[4],camp;
      uniform int postCount;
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
  const plane=new T.Mesh(new T.PlaneGeometry(pavementSize,pavementSize).rotateX(-Math.PI/2),mat)
  plane.position.y=-.003
  plane.receiveShadow=true
  plane.name='wet paving'
  parent.add(plane)
  const release=()=>mat.dispose()
  release.update=(state,time,day)=>{
    uniforms.camp.value.set(state.camp?.x??999,state.camp?.y??999)
    let count=0
    for(const b of state.structures) {
      if(b.item!=='wall'||!beaconSite(b,state.camp)) continue
      uniforms.wallLights.value[count++].set(b.x,b.y)
      if(count===4)break
    }
    uniforms.postCount.value=count
    uniforms.sunlight.value=day
    uniforms.beacon.value=.694+.306*Math.sin(time*4.82)
  }
  return release
}
