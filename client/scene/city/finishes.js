import * as T from 'three'
import {random, PI} from './geometry.js'

// Four colours of hot material are also used by the turbine and lamp masks.
export const FIRE = 0xff7627, ARC = 0x70cbe7, SUN = 0xffb550, FROST = 0xb7e6e2
export const iron = 0x485057, shadow = 0x25282a, steel = 0x7c8789, rim = 0xabb1a6
export const bronze = 0xa57c55, gilt = 0xcda36a, copper = 0x915939, rust = 0x694332
export const slate = 0x44545e, coal = 0x282423, plaster = 0xb9a789, brick = 0x97553b
export const aged = 0x466b63, timber = 0x705138, planks = 0xa67f58

export function canvasTexture(size,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  paint(canvas.getContext('2d'),size)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=4
  return texture
}

// Periodic, seeded value noise at several frequencies. The same texture can
// cover long flues and tiny braces without a visible seam.
export function patina(base, spread, seed, size=256) {
  const rng=random(seed)
  return canvasTexture(size,(c,n)=>{
    const pixels=c.createImageData(n,n)
    const values=new Float32Array(n*n)
    for(let grid=4;grid<=n;grid*=2) {
      const field=Float32Array.from({length:grid*grid},()=>rng()-.5)
      const at=(x,y)=>field[(x%grid)+grid*(y%grid)]
      for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
        const u=x*grid/n,v=y*grid/n, i=u|0,j=v|0
        let a=u-i,b=v-j
        a=a*a*(3-2*a)
        b=b*b*(3-2*b)
        const val=(at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
        values[x+n*y]+=val*(grid===n?1:.79)
      }
    }
    for(let i=0;i<n*n;i++) {
      const v=spread*values[i]
      for(let k=0;k<3;k++) pixels.data[i*4+k]=base[k]+v*(1+k*.073)
      pixels.data[i*4+3]=255
    }
    c.putImageData(pixels,0,0)
    for(let i=0;i<n*2;i++) {
      c.fillStyle=rng()<.5?'#341d1933':'#fff3c72d'
      c.fillRect(rng()*n,rng()*n,1+rng()**4*12,1+rng()*1.2)
    }
  })
}

export function softTexture(smoke=false) {
  const rng=random(821)
  const tex=canvasTexture(128,(c,n)=>{
    function dab(x,y,r,a) {
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,'rgba(255,255,255,'+a+')')
      g.addColorStop(.53,'rgba(255,255,255,'+a*.48+')')
      g.addColorStop(1,'rgba(255,255,255,0)')
      c.fillStyle=g
      c.fillRect(x-r,y-r,r*2,r*2)
    }
    if (!smoke) dab(64,64,n/2,1)
    else for(let i=0;i<43;i++) {
      const a=2*PI*rng(), r=rng()*40
      dab(64+r*Math.sin(a),64+r*Math.cos(a),10+rng()*17,.29)
    }
  })
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping
  return tex
}

// Ash, ballast and greasy soil collect irregularly around the edge of a yard.
// Bake this once for every footing, keeping the underlying terrain visible.
function yardTexture() {
  return canvasTexture(192,(c,n)=>{
    const pixels=c.createImageData(n,n), rng=random(570)
    for(let i=0;i<n*n;i++) {
      const x=(i%n)/n-.5,z=(i/n|0)/n-.5
      const edge=Math.max(Math.abs(x),Math.abs(z))+.13*Math.hypot(x,z)
      const noise=Math.cos(x*85+z*24)+Math.sin(x*31-z*61)+Math.cos(x*18+z*29)
      const d=edge+noise*.009+(rng()-.5)*.055
      const out=T.MathUtils.clamp((.419-d)*5.66,0,1)
      pixels.data.set([26,21,15,218*out*(.61+.39*rng())],4*i)
    }
    c.putImageData(pixels,0,0)
  })
}

export function makeFinishes() {
  const lights=new Map([[FIRE,2.18],[SUN,1.51],[ARC,1.92],[FROST,1.52],[0x64e19b,1.41]])
  const finishes=new Map()
  ;[[iron,steel,shadow,bronze,copper,gilt,rim,aged],[brick,rust,0x864835],[slate,0x384148,0x584a41],
    [0x7c7770,0x6b6a65,0x8a8678,0x56565a,0x767675,0x655c56,0x68605a,0x56514c,0x665f55,plaster]
  ].forEach((colors,i)=>colors.forEach(c=>finishes.set(c,i)))
  const blend={value:0}
  const atlas=new T.TextureLoader().load('/industry.png',tex=>{
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    blend.value=1
  })
  const glow={value:1}
  const grime=patina([229,228,224],43,14729)
  const material=new T.MeshPhongMaterial({
    map:grime,vertexColors:true,specular:0x373839,shininess:22,
    bumpMap:grime,bumpScale:.004
  })
  const landscape=new T.MeshLambertMaterial({map:grime,vertexColors:true})
  // Four independent tiled surfaces in one material. Sample gradients before
  // wrapping, keeping brick edges clean at the seams and at long distances.
  material.onBeforeCompile=landscape.onBeforeCompile=shader=>{
    shader.uniforms.heat=glow
    shader.uniforms.atlas={value:atlas}
    shader.uniforms.blendAtlas=blend
    shader.vertexShader='attribute float hot, finish; varying float lit, grade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n lit=hot; grade=finish;')
    shader.fragmentShader='uniform sampler2D atlas; uniform float heat, blendAtlas; varying float lit, grade;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*lit*heat;')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 grey=vec3(dot(diffuseColor.rgb,vec3(.262,.644,.094)));
        diffuseColor.rgb=mix(diffuseColor.rgb,grey,.178*(1.-step(.01,lit)));
      `)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float tile=floor(max(0.,grade)+.5);
        vec2 cell=vec2(mod(tile,2.),1.-floor(tile*.5));
        vec2 coord=cell*.5+fract(vMapUv)*.484+.008;
        vec3 detail=textureGrad(atlas,coord,dFdx(vMapUv)*.484,dFdy(vMapUv)*.484).rgb;
        vec3 mid=tile<.5?vec3(.091,.079,.071):tile<1.5?vec3(.217,.088,.052):
          tile<2.5?vec3(.101,.112,.137):vec3(.152,.143,.132);
        float weight=step(-.5,grade)*blendAtlas;
        vec3 pigment=clamp(detail/mid,.25,3.15);
        diffuseColor.rgb*=mix(vec3(1.),pigment,weight*.73);
        float relief=dot(pigment,vec3(.32,.46,.22));
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal-vec3(dFdx(relief),dFdy(relief),0.)*weight*.219);
      `)
  }
  const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2)
  const shadowMap=yardTexture()
  const ao=new T.MeshBasicMaterial({
    map:shadowMap,color:0xffffff,opacity:.86,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,toneMapped:false
  })
  const shade=(parent,x,z,size,d=size)=>{
    const mesh=new T.Mesh(plane,ao)
    mesh.position.set(x,.008,z)
    mesh.scale.set(size,1,d)
    mesh.renderOrder=-4
    parent.add(mesh)
    return mesh
  }
  return {lights,finishes,material,glow,landscape,shade,ao,shadowMap,plane,grime,atlas}
}
