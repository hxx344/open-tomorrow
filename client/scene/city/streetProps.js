import * as T from 'three'

const PI=Math.PI
const dark=0x302e2c, steel=0x7c8789, rim=0x96938a, rust=0x634738

// Faces with hand-authored UVs, merged once per atlas. Angles follow Batch.frame.
export class Facets {
  points=[]
  paint=[]
  tex=[]
  idx=[]
  frame(x=0,z=0,a=0) {
    this.x=x
    this.z=z
    this.c=Math.cos(a)
    this.s=Math.sin(a)
  }
  panel(x,y,z,w,h,yaw,pitch,crop,tint=0xffffff) {
    const [left,top,right,bottom]=crop
    const col=new T.Color(tint)
    const start=this.points.length/3
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const u=i*w*.5,v=j*h*.5
      const a=x+Math.cos(yaw)*u+Math.sin(yaw)*Math.sin(pitch)*v
      const b=z-Math.sin(yaw)*u+Math.cos(yaw)*Math.sin(pitch)*v
      this.points.push(this.x+this.c*a+this.s*b,y+v*Math.cos(pitch),this.z-this.s*a+this.c*b)
      this.paint.push(col.r,col.g,col.b)
      this.tex.push(i<0?left:right,1-(j<0?bottom:top))
    }
    this.idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  mount(parent,map,name,isTree=false) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.tex,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.paint,3))
    geo.setIndex(this.idx)
    geo.computeVertexNormals()
    const mat=new T.MeshPhongMaterial({
      map,vertexColors:true,side:T.DoubleSide,alphaTest:isTree?.27:0,
      specular:isTree?0x181a13:0x262a2c,shininess:isTree?14:34
    })
    mat.color.multiplyScalar(isTree?1.72:1.23)
    if(isTree) {
      // Sky fill on the backs of the alpha-tested leaf clusters.
      mat.emissiveMap=map
      mat.emissive.setScalar(.215)
      mat.alphaToCoverage=true
    }
    const mesh=new T.Mesh(geo,mat)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=name
    parent.add(mesh)
    return mat
  }
}

function wheels(b,width,axles,r) {
  for(const sign of [-1,1]) for(const z of axles) {
    b.rod(sign*(width-.092),r,z,sign*(width+.012),r,z,r,0x262622,14)
    b.rod(sign*(width+.012),r,z,sign*(width+.018),r,z,r*.675,0x766753,14)
    b.rod(sign*(width+.018),r,z,sign*(width+.022),r,z,r*.469,dark,10)
    b.rod(sign*(width+.022),r,z,sign*(width+.024),r,z,r*.296,0x857761,8)
    for(let j=0;j<5;j++) {
      const cy=r+.372*r*Math.sin(j*PI*.4),cz=z+.372*r*Math.cos(j*PI*.4)
      b.rod(sign*(width+.022),cy,cz,sign*(width+.026),cy,cz,r*.059,rim,5)
    }
  }
}
const atlas=(x,y,r,d)=>[x/1536,y/1024,r/1536,d/1024]

export function bus(b,v,x,z) {
  const w=.387,l=1.781
  b.frame(x,z,-.026)
  v.frame(x,z,-.026)
  b.box(0,.136,0,w*1.64,.19,3.262,dark)
  b.box(0,.527,0,w*2-.02,.787,l*2-.023,0x846030)
  for(const sign of [-1,1]) {
    // The two sides of the body read the same atlas sheet in reverse order.
    const crop=sign>0?atlas(1465,32,16,332):atlas(16,32,1465,332)
    v.panel(sign*w,.522,0,l*2,.805,sign*PI/2,0,crop)
    b.rod(sign*w,.779,1.661,sign*.487,.779,1.803,.012,dark)
    b.box(sign*.484,.699,1.797,.06,.175,.053,dark)
    b.box(sign*.484,.699,1.768,.043,.134,.016,steel)
    b.box(sign*.36,.924,0,.046,.024,l*1.97,0xa37840)
    b.rod(sign*.371,.187,-1.773,sign*.371,.872,-1.773,.029,0x735432)
    b.box(0,.136,sign*l,.737,.046,.043,rust)
  }
  v.panel(0,.522,l,w*2,.805,0,0,atlas(50,656,342,982))
  v.panel(0,.522,-l,w*2,.805,PI,0,atlas(415,655,716,977))
  v.panel(0,.926,0,l*2,w*2,-PI/2,-PI/2,atlas(20,393,1446,617))
  b.box(0,.958,-.11,.475,.063,1.402,0x908477)
  v.panel(0,.992,-.11,1.394,.468,-PI/2,-PI/2,atlas(465,425,1066,573))
  for(const d of [-1.15,1.25]) {
    b.box(0,.944,d,.274,.029,.243,0x866e4c)
    b.box(0,.967,d,.229,.014,.214,0xaa987c)
  }
  wheels(b,w,[-.85,1.071],.167)
  b.frame()
}

export function sedan(b,v,x,z,angle,rng) {
  b.frame(x,z,angle)
  v.frame(x,z,angle)
  const body=[0x88857e,0x686151,0x8d8b81,0x62554f][Math.floor(rng()*4)]
  const glass=0x333535
  b.box(0,.159,0,.536,.175,1.394,body)
  b.box(0,.096,0,.486,.063,1.394,dark)
  b.box(0,.244,.47,.542,.064,.462,body,0,.033)
  b.box(0,.239,-.551,.536,.033,.312,body)
  b.box(0,.33,-.063,.48,.164,.64,glass)
  b.box(0,.426,-.092,.457,.036,.493,body)
  b.box(0,.341,.239,.465,.029,.273,glass,0,.654)
  b.box(0,.337,-.389,.46,.025,.223,glass,0,-.803)
  v.panel(0,.176,.699,.544,.187,0,0,atlas(764,823,1101,963))
  v.panel(0,.174,-.699,.545,.182,PI,0,atlas(1162,814,1515,959))
  v.panel(0,.342,.243,.455,.248,0,-.914,atlas(825,723,1033,806))
  for(const side of [-1,1]) {
    b.box(side*.258,.215,0,.018,.023,.92,0x453c33)
    b.box(side*.237,.339,-.088,.019,.166,.032,body)
    b.box(side*.239,.337,.239,.02,.027,.287,body,0,.654)
    b.box(side*.239,.337,-.392,.022,.024,.225,body,0,-.803)
    b.box(side*.287,.321,.215,.083,.052,.048,0x595852)
    for(const d of [-.372,-.046]) b.box(side*.271,.24,d,.014,.014,.062,rim)
  }
  wheels(b,.262,[-.461,.462],.109)
  for(let j=0;j<9;j++) b.box((rng()-.5)*.31,.446,-.26+rng()*.35,rng()*.071,.005,.017,0x756454,rng()*3)
  b.frame()
}

export function traffic(b,x,z,direction) {
  b.frame(x,z,direction)
  b.cylinder(0,.891,0,.039,1.84,0x756554)
  b.cylinder(0,.216,0,.061,.451,0x4a4641)
  b.cylinder(0,1.834,0,.075,.064,rim)
  b.rod(0,1.719,0,-1.53,1.684,0,.029,0x725645)
  b.rod(0,1.367,0,-.68,1.702,0,.019,0x735f4e)
  for(const u of [-.61,-1.42]) {
    b.box(u,1.497,0,.148,.371,.133,0x252623)
    b.box(u,1.499,-.054,.167,.391,.039,0x564937)
    for(let j=0;j<3;j++) {
      const y=1.607-j*.116
      b.cylinder(u,y,.075,.045,.022,[0x692a21,0x57452a,0x25463d][j],10,1,PI/2)
      b.box(u,y+.047,.102,.108,.018,.116,dark)
    }
  }
  for(let i=0;i<4;i++) b.cylinder(0,.109+i*.07,0,.063,.038,0xa37d38)
  b.frame()
}

// Most of the housing is distant. Balconies, pipes, roof caps and wiring
// extend past the photographic elevations to give the street real parallax.
export function tenement(b,facades,x,z,w,d,h,rng,far=false) {
  const tint=[0xddd6cc,0xe9e8e7,0xbebfc0,0xc3b7a5][Math.floor(rng()*4)]
  const roof=0x7c7770
  b.frame(x,z)
  facades.frame(x,z)
  const start=.161
  const rows=h/4
  for(let i=0;i<4;i++) {
    const width=i%2?d:w,depth=i%2?w:d,a=i*PI/2
    const u=i%2?.502:0
    const rect=[0,1-rows,1-u,1]
    facades.panel(Math.sin(a)*depth/2,start+h/2,Math.cos(a)*depth/2,width,h,a,0,rect,tint)
  }
  b.box(0,.088,0,w+.058,.209,d+.056,0x514d46)
  const top=h+start
  b.box(0,top,0,w+.09,.105,d+.096,roof)
  for(const sign of [-1,1]) {
    b.box(sign*(w/2-.048),top+.093,0,.098,.18,d,roof)
    b.box(0,top+.093,sign*(d/2-.046),w,.18,.095,roof)
  }
  if(!far) {
    for(let i=0;i<w/1.5;i++) {
      const u=-w*.5+.754+1.5*i
      b.cylinder(u-.69,top*.5,d*.5+.026,.029,top,0x604c41)
      for(let j=0;j<h;j++) {
        if((i+j)%2 || (j===0 && i===0)) continue
        b.box(u,j+.243,d*.5+.078,1.219,.091,.204,0x695f52)
        b.box(u,j+1.063,d*.5+.062,1.252,.054,.214,0x665f58,0,.102)
        for(let k=0;k<5;k++) b.box(u-.539+k*.269,j+.661,d*.5+.141,.016,.801,.024,0x4f4339)
        b.box(u,j+.42,d*.5+.148,1.109,.021,.025,0x413930)
        b.box(u,j+.893,d*.5+.148,1.109,.027,.032,0x54463c)
      }
    }
    b.box(-w*.5+.623,.494,d*.5+.026,.686,.989,.021,0x353639)
    b.box(-w*.5+.623,1.023,d*.5+.189,.911,.064,.493,0x695e51,0,.068)
    for(let i=0;i<4;i++) {
      const xx=(rng()-.5)*(w-.67),zz=(rng()-.5)*(d-.8)
      b.box(xx,top+.18,zz,.415,.339,.361,0x68605a)
      b.box(xx,top+.367,zz,.473,.037,.409,0x8a8678)
      if(i===0) b.cylinder(xx,top+.661,zz,.022,1.26,steel)
    }
  }
  b.frame()
}
