import {PI} from './geometry.js'
import {iron,shadow,steel,rim,timber,SUN} from './finishes.js'
import {tile,face,fixture,roof,lamp} from './depot.js'

const signal=0xff3830, beam=0xfff5d8
const posts=0x665347, brace=0x80684d

function beacon(b,x,y,z) {
  b.cylinder(x,y,z,.069,.049,iron)
  b.cylinder(x,y+.069,z,.049,.106,signal,10,.93)
  b.cylinder(x,y+.118,z,.037,.017,0xffd3b0,8)
  lamp(b,x,y+.086,z,.431,signal)
}

export function wall(b,level,mask) {
  const h=1.178+level*.068
  const isPost=mask&16, finish=[tile.slab,tile.concrete,tile.ivy,tile.patch,tile.concrete][mask>>5]
  function span(x,w) {
    b.box(x,h*.5,0,w,h,.157,0x7c7770)
    b.box(x,.093,0,w,.185,.317,0x6b6a65)
    b.box(x,h,0,w,.063,.181,0x8a8678)
    for(const s of [-1,1]) {
      face(b,finish,x,h*.5+.062,.081*s,w,h-.089,s>0?0:PI,0,finish===tile.patch?0xcbb8b2:0xe4e2dc)
      b.box(x+w*.476,h*.5,.09*s,.059,h,.034,iron)
      b.rod(x+w*.447,.044,.244*s,x+w*.447,.78,.051*s,.04,steel)
      if(level>1)b.rod(x-w*.396,.157,.121*s,x+w*.436,h-.073,.121*s,.028,steel)
      if(level>2)b.box(x,.48,.129*s,w,.386,.044,iron)
    }
    // Continuous coils sit on welded uprights, with a slight gap at each joint.
    b.rod(x+w*.483,h-.039,0,x+w*.483,h+.331,.047,.017,steel)
    b.rod(x-w*.5,h+.203,.031,x+w*.5,h+.203,.031,.008,rim)
    const count=w>.7?42:21
    let px=x-w*.5, py=h+.153, pz=.105
    for(let j=1;j<=count;j++){
      const a=j*PI/3.5
      const u=x-w*.5+w*j/count,v=h+.153+Math.sin(a)*.115,z=.105*Math.cos(a)
      b.rod(px,py,pz,u,v,z,.009,0xaaa9a3,3)
      px=u;py=v;pz=z
    }
    if(isPost) {
      b.box(0,h+.088,0,.117,.317,.195,iron)
      beacon(b,0,h+.274,0)
      fixture(b,0,h-.161,.121)
    }
  }
  if((mask&5)===0 || (mask&10)===0) {
    if(mask&5) b.frame(0,0,PI/2)
    span(0,1.002)
  } else {
    for(let i=0;i<4;i++) if(mask&(1<<i)) {
      b.frame(0,0,(i-1)*PI/2)
      span(.25,.501)
    }
  }
  b.frame()
}

export function relay(b) {
  b.box(0,.088,0,.792,.104,.654,0x7c7770)
  b.box(0,.466,0,.676,.649,.485,0x858783)
  b.box(0,.806,0,.741,.054,.53,rim)
  b.box(0,.462,.264,.538,.54,.048,iron)
  for(let i=-5;i<=5;i++)b.box(i*.049,.463,.304,.022,.529,.052,steel)
  b.box(.025,.573,.338,.144,.144,.017,0xe1a231,0,0,PI/4)
  b.box(.024,.588,.349,.021,.082,.009,shadow,0,0,-.19)
  b.box(.316,.482,.27,.042,.088,.031,SUN)
  for(const i of [-1,0,1]) {
    b.cylinder(i*.174,.947,-.061,.032,.22,iron)
    for(let j=0;j<4;j++) b.cylinder(i*.174,.883+j*.04,-.061,.056,.019,0x6d4432)
  }
  b.rod(-.174,.983,-.061,-.433,.851,-.074,.012,shadow)
}

function platform(b,h,level) {
  for(const s of [-1,1]) for(const t of [-1,1]){
    b.box(s*.361,.095,t*.361,.178,.161,.18,0x787066)
    b.rod(s*.367,.171,t*.367,s*.298,h,t*.298,.046,posts,4)
    for(let i=0;i<2;i++) {
      const v=.136+i*(h-.136)*.5,u=v+(h-.136)*.5,l=.363-.033*i
      b.rod(s*l,v,t*l,-s*(l-.033),u,t*(l-.033),.023,brace,4)
      b.rod(s*l,v,t*l,s*(l-.033),u,-t*(l-.033),.024,posts,4)
    }
    b.box(s*.34,(h+.15)*.5,0,.039,.058,.737,iron)
    b.box(0,(h+.15)*.5,t*.34,.737,.058,.039,posts)
  }
  b.box(0,h,0,.918,.091,.912,posts)
  for(let i=-1;i<=1;i++) b.box(i*.306,h+.052,0,.298,.019,.91,timber)
  for(let i=0;i<4;i++) {
    b.frame(0,0,i*PI/2)
    for(const j of [0,1]) b.box(0,h+.172+.162*j,.437,.926,.023,.026,j?brace:iron)
    for(const j of [-2,-1,0,1,2]) b.box(j*.218,h+.178,.436,.021,.353,.026,iron)
    if(level>=2)b.box(0,h+.142,.413,.841,.167,.021,0x775849)
    if(level>2)b.box(0,h+.053,.447,.703,.06,.03,0xd3a046)
  }
  b.frame()
  for(const z of [-.103,.107]) b.rod(.471,.04,z,.422,h+.277,z,.014,steel)
  for(let i=1;i<14;i++) {
    const f=i/14
    b.rod(.471-f*.049,(h+.278)*f,-.103,.471-f*.049,(h+.278)*f,.107,.011,brace)
  }
}

function watchtower(b,h) {
  for(const s of [-1,1])for(const t of [-1,1]) b.box(s*.368,h+.415,t*.368,.046,.818,.044,brace)
  b.box(-.115,h+.421,-.292,.562,.763,.174,0x534c3e)
  face(b,tile.window,-.115,h+.495,-.2,.565,.51,0,0,0xffe4bb,1.27)
  for(const s of [-1,1]) {
    b.box(-.331,h+.206,s*.068,.043,.276,.666,0x50433b)
    b.box(-.336,h+.744,0,.052,.106,.764,brace)
    b.box(-.023,h+.751,s*.353,.72,.094,.049,posts)
  }
  fixture(b,-.22,h+.672,.014)
  roof(b,0,h+.839,0,1.034,.95,.134,0xe1d7c6)
  beacon(b,.358,h+.411,.367)
  b.rod(.415,h+.085,-.143,.415,h+.596,-.143,.022,iron)
  b.rod(.319,h+.627,-.144,.505,h+.577,-.144,.118,iron,10)
  b.rod(.505,h+.577,-.144,.521,h+.573,-.144,.092,beam,10)
  lamp(b,.565,h+.563,-.144,.997,beam)
}

function foam(b,h) {
  for(const s of [-1,1]) {
    const x=s*.194
    b.cylinder(x,h+.442,-.038,.182,.681,0x3876aa,14)
    b.cylinder(x,h+.826,-.038,.181,.099,0x4679a6,14,.419)
    for(const j of [0,1,2]) b.cylinder(x,h+.143+.287*j,-.038,.192,.024,steel,14)
    b.cylinder(x,h+.933,-.039,.031,.169,rim)
    b.rod(x,h+.399,.152,x,h+.07,.329,.022,steel)
  }
  b.rod(-.196,h+1.017,-.04,.196,h+1.017,-.04,.029,rim)
  b.box(0,h+.293,.338,.174,.249,.122,steel)
  b.box(.03,h+.361,.406,.051,.033,.017,0x64e19b)
  beacon(b,-.403,h+.359,.416)
}

function siren(b,h) {
  b.cylinder(0,h+.537,0,.059,.977,iron,9)
  for(let j=0;j<8;j++){
    const angle=j*PI/4,y=h+.652+j%2*.283
    const x=Math.sin(angle),z=Math.cos(angle)
    b.rod(x*.062,y,z*.062,x*.387,y-.02,z*.387,.058,0xc07441,10,2.16)
    b.rod(x*.39,y-.018,z*.39,x*.409,y-.02,z*.409,.108,0x673b26,10)
    b.rod(x*.407,y-.02,z*.407,x*.426,y-.02,z*.426,.032,shadow,8)
  }
  beacon(b,0,h+1.061,0)
}

export function tower(b,item,level,bearing) {
  const h=item==='coil'?1.589:1.331
  platform(b,h,level)
  if(item==='coil') {
    b.frame(0,0,bearing)
    watchtower(b,h)
    b.frame()
  }
  else if(item==='frost') foam(b,h)
  else siren(b,h)
}
