import * as T from 'three'

// Project a cone across the actual air between the lamp and the road. Its
// transverse axis is perpendicular to the line of sight so the edges stay soft
// at every zoom. Both cone and ellipse use world depth (including the horde).
export function searchlights(root) {
  const capacity=128
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(capacity*8*3),3).setUsage(T.DynamicDrawUsage)
  const uv=[],index=[]
  for(let i=0;i<capacity*2;i++){
    const j=i*4
    index.push(j,j+1,j+2,j+1,j+3,j+2)
    const k=i%2
    const a=k?1:.073,b=k?1:.971
    uv.push(-a,0,k,a,0,k,-b,1,k,b,1,k)
  }
  geo.setAttribute('position',points)
  geo.setAttribute('beam',new T.Float32BufferAttribute(uv,3))
  geo.setIndex(index)
  const mat=new T.ShaderMaterial({
    uniforms:{strength:{value:1}},
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 beam;
      varying vec3 vBeam;
      void main(){
        vBeam=beam;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float strength;
      varying vec3 vBeam;
      void main(){
        float d=vBeam.y,r=abs(vBeam.x)/mix(mix(.073,.971,vBeam.y),1.,vBeam.z);
        float vol=(1.-smoothstep(.07,1.,r))*(1.-smoothstep(.05,1.,d));
        float spill=max(0.,1.-length(vec2(r,d*2.-1.)));
        float haze=mix(vol*(.144+.28*exp(-d*8.)),spill*spill*.198,vBeam.z);
        gl_FragColor=vec4(1.,.862,.626,haze*strength);
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  const shafts=new T.Mesh(geo,mat)
  shafts.name='watch lights'
  shafts.renderOrder=3
  shafts.frustumCulled=false
  root.add(shafts)
  const view=new T.Vector3(),side=new T.Vector3()
  function update(structures,live,camera,clock,day,camp){
    camera.getWorldDirection(view)
    mat.uniforms.strength.value=1.019-day*.315
    let n=0
    for(const s of structures){
      if(s.item!=='coil'||!live.get(s.id).mesh.userData.active) continue
      const {x,y:z}=s
      const orientation=live.get(s.id).mesh.userData.bearing
      const cross=(z-camp.y)*Math.cos(orientation)+(x-camp.x)*Math.sin(orientation)
      const bias=T.MathUtils.clamp(cross*.213,-.162,.549)
      const a=orientation+bias+.221*Math.sin(clock*.407+z*1.84+x)
      const r=5.311+.529*Math.sin(clock*.679+z)
      const c=Math.cos(a),p=Math.sin(a)
      const sx=x+.522*Math.cos(orientation)-.144*Math.sin(orientation)
      const sz=z-.522*Math.sin(orientation)-.144*Math.cos(orientation)
      const ex=sx+r*c,ez=sz-r*p
      side.set(r*c,-2.14,-r*p).cross(view).normalize()
      for(const j of [-1,1]) {
        points.setXYZ(n++,sx+side.x*.073*j,2.162+side.y*.073*j,sz+side.z*.073*j)
      }
      for(const j of [-1,1]) points.setXYZ(n++,ex+side.x*.971*j,.028+side.y*.971*j,ez+side.z*.971*j)
      for(const i of [-1,1])for(const j of [-1,1]){
        points.setXYZ(n++,ex+p*.908*j+c*1.607*i,.027,ez+c*.908*j-p*1.607*i)
      }
      if(n>=capacity*8)break
    }
    shafts.visible=n>0
    geo.setDrawRange(0,n*1.5)
    if(n){
      points.clearUpdateRanges()
      points.addUpdateRange(0,n*3)
      points.needsUpdate=true
    }
  }
  return {update,dispose(){mat.dispose()}}
}
