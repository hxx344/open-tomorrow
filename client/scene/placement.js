import * as T from 'three'
import { ITEMS } from '../../shared/catalog.js'
import { center, LIMIT } from '../../sim/interaction.js'

const brass=0xffbe54, jade=0x63ddae, red=0xff6548

export function createPlacement(scene) {
  const uniforms={
    site:{value:new T.Vector2()}, size:{value:1}, reach:{value:0},
    tint:{value:new T.Color(brass)}, planning:{value:0}
  }
  const ink=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,transparent:true,
    vertexShader:`
      varying vec2 world;
      void main(){
        world=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 world;
      uniform vec2 site;
      uniform float size, reach, planning;
      uniform vec3 tint;
      void main(){
        vec2 p=world-site;
        float r=length(p);
        float width=max(fwidth(r),.011);
        vec2 tile=abs(fract(world)-.5);
        vec2 lines=1.-smoothstep(vec2(0.),fwidth(world)*1.13,tile);
        float grid=max(lines.x,lines.y)*planning*(1.-smoothstep(2.,6.,r));
        vec3 light=vec3(.71,.76,.66)*grid*.196;
        float alpha=grid*.196;
        float radius=abs(reach-r);
        if(reach>.01) {
          float angle=atan(p.y,p.x);
          float dash=step(.27,fract(angle*13.369));
          float edge=1.-smoothstep(.012,.018+width,radius);
          float glow=1.-smoothstep(.0,.215,radius);
          float field=(edge*(.274+dash*.469)+glow*.078+step(r,reach)*.049);
          light+=tint*field;
          alpha+=field;
        }
        float square=max(abs(p.x),abs(p.y));
        float border=abs(square-.5*size-.048);
        float tick=step(.26*size,min(abs(p.x),abs(p.y)));
        float corners=1.-smoothstep(.018+.018*tick,.024+.022*tick+width,border);
        float frame=corners*(.46+.507*tick);
        float fill=step(square,size*.5)*planning*.176;
        alpha+=frame+fill;
        light+=tint*(frame+fill);
        if(alpha<.004) discard;
        gl_FragColor=vec4(light/max(.001,alpha),min(1.,alpha));
        #include <colorspace_fragment>
      }`
  })
  const side=LIMIT*2+1
  const plan=new T.Mesh(new T.PlaneGeometry(side,side).rotateX(-Math.PI/2),ink)
  plan.position.y=.03
  plan.renderOrder=25
  plan.visible=false
  scene.add(plan)
  const shell=new T.MeshLambertMaterial({transparent:true,depthWrite:true,opacity:.524})
  const powerRing=new T.RingGeometry(.996,1.003,180).rotateX(-Math.PI/2)
  const powerInk=new T.MeshBasicMaterial({color:0xeeb868,transparent:true,opacity:.42,
    depthWrite:false,depthTest:false,toneMapped:false})
  const coverage=new T.Group()
  scene.add(coverage)
  let next=null, selected=null, ghost=null, shape=null
  function preview(item,x,y,valid) {
    next=item ? {item,x,y,valid} : null
  }
  function select(s) { selected=s?.id??null }

  function update(state,city) {
    const active=next||state.structures.find(s=>s.id===selected)
    const valid=!next || next.valid
    const color=!next ? brass : valid ? jade : red
    plan.visible=!!active
    coverage.visible=!!next
    if(ghost) ghost.visible=false
    if(!active) return
    const xy=center(active)
    uniforms.site.value.set(xy.x,xy.y)
    uniforms.size.value=ITEMS[active.item].size
    uniforms.reach.value=active.range??ITEMS[active.item].range
    uniforms.planning.value=next?1:0
    uniforms.tint.value.set(color)
    if(!next) return

    if(shape!==next.item) {
      if(ghost) scene.remove(ghost)
      shape=next.item
      ghost=city.ghost(shape)
      if(ghost) {
        ghost.traverse(part=>{
          if(!part.isMesh) return
          part.material=shell
          part.renderOrder=22
          part.castShadow=false
          part.receiveShadow=false
        })
        scene.add(ghost)
      }
    }
    if(ghost) {
      ghost.visible=true
      ghost.position.set(xy.x,.042,xy.y)
      shell.color.set(color)
      shell.emissive.set(color).multiplyScalar(.284)
    }
    let n=0
    for(const s of state.structures) if((s.item==='core'||s.item==='relay') && s.active!==false) {
      let ring=coverage.children[n++]
      if(!ring) {
        ring=new T.Mesh(powerRing,powerInk)
        ring.renderOrder=23
        coverage.add(ring)
      }
      const c=center(s)
      ring.visible=true
      ring.position.set(c.x,.042,c.y)
      ring.scale.setScalar(s.range||ITEMS[s.item].range)
    }
    for(;n<coverage.children.length;n++) coverage.children[n].visible=false
  }
  return {update,preview,select,dispose(){
    if(ghost) scene.remove(ghost)
    scene.remove(coverage,plan)
    shell.dispose()
    plan.geometry.dispose()
    ink.dispose()
    powerRing.dispose()
    powerInk.dispose()
  }}
}
