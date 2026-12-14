import * as T from 'three'
import {Batch, PI, random} from './geometry.js'
import {iron, shadow, steel, rim, coal, timber, planks, brick, SUN} from './finishes.js'
import {face,tile,stock,prop,canopy,cooler,solar,fixture,vent,roof,mountPanels} from './depot.js'
import {camp} from './camp.js'

const CONCRETE=0x8a8678, METAL=0xaaa9a0

function tank(b,x,z) {
  b.box(x,2.428,z,.589,.05,.589,iron)
  for(const s of [-1,1]) for(const t of [-1,1]) {
    b.box(x+s*.232,2.27,z+t*.232,.043,.35,.044,iron)
    b.rod(x+s*.235,2.123,z+t*.235,x-s*.235,2.403,z+t*.235,.011,steel)
  }
  b.cylinder(x,2.742,z,.279,.591,METAL,20)
  b.cylinder(x,3.084,z,.289,.106,rim,20,.205)
  b.cylinder(x,3.14,z,.065,.025,steel,12)
  for(let i=0;i<=4;i++) b.cylinder(x,2.468+i*.142,z,.287,.012,steel,20)
  for(let j=0;j<8;j++) {
    const a=j*PI/4
    b.rod(x,3.134,z,x+.285*Math.cos(a),3.031,z+.285*Math.sin(a),.008,steel)
  }
  b.rod(x+.226,2.963,z+.191,x+.226,2.111,z+.191,.015,iron)
}

export function abandonedDepot(group,kit,x,z) {
  const b=new Batch(kit,false), rng=random(39161)
  b.parent=new T.Group()
  b.parent.position.set(x,0,z)
  b.lamps=[]
  group.add(b.parent)
  // The original cross-street predates the orthogonal fence. Canting the hall
  // turns the doors towards the yard, keeping the full roof inside the 5x5 site.
  const yaw=.846
  b.frame(-.06,-.035,yaw)
  b.box(0,1.054,0,4.27,2.057,2.128,brick)
  for(const h of [.082,1.081,2.041]) {
    b.box(0,h,0,4.368,.114,2.198,CONCRETE)
    b.box(0,h+.053,0,4.407,.025,2.223,0xaca79b)
  }
  for(let i=-1;i<=1;i++) {
    const x=i*1.413
    face(b,tile.dark,x,1.564,1.066,1.413,.862,0,0,0xcdd0d1,1)
    face(b,[tile.shutter,tile.garage,tile.patch][i+1],x,.544,1.067,1.413,.965,0,0,0xb2b5b7,1)
    b.box(x,1.338,1.081,1.22,.031,.048,steel)
    b.box(x,.961,1.095,1.221,.044,.055,iron)
    b.box(x,.069,1.159,1.34,.057,.27,CONCRETE)
    for(const s of [-1,1]) b.box(x+s*.601,.525,1.099,.031,.86,.055,iron)
    b.box(x-.529,.906,1.16,.171,.054,.089,iron)
    for(let j=0;j<(i===1?1:3);j++) {
      b.box(x,.217+j*.173,1.12+j*.031,1.273,.121,.041,j%2?timber:0x81644d,0,0,(rng()-.5)*.417)
    }
  }
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*1.413
    b.box(x,1.043,1.072,.085,2.015,.102,CONCRETE)
    if(i!==2) b.cylinder(x+.02,1.073,1.139,.023,1.93,steel)
    b.box(x,1.078,1.136,.119,.081,.041,steel)
  }
  for(const s of [-1,1]) {
    b.box(s*2.143,2.168,0,.072,.168,2.222,CONCRETE)
    b.box(s*2.143,2.254,0,.094,.024,2.235,rim)
    b.box(0,2.167,s*1.085,4.268,.163,.063,CONCRETE)
    b.box(0,2.251,s*1.085,4.332,.019,.09,rim)
    for(const y of [.562,1.572]) for(const z of [-.52,.52]) {
      face(b,y<1?tile.brick:tile.dark,s*2.139,y,z,1.039,.87,s*PI/2,0,0xcdc5b5,.27)
    }
    for(const x of [-1.038,1.038]) face(b,tile.wet,x,2.106,0,2.079,2.107,0,-PI/2)
  }
  // External service ladder, condensers and rooftop water supply.
  for(const z of [-.023,.195]) b.rod(-2.23,.13,z,-2.23,2.463,z,.012,steel)
  for(let j=0;j<19;j++) b.rod(-2.23,.157+.122*j,-.023,-2.23,.157+.122*j,.196,.009,iron)
  for(const x of [-1.444,-.769]) tank(b,x,-.448)
  solar(b,.06,2.113,.57,.976,.662)
  b.box(1.15,2.161,.494,.974,.043,.66,iron,.26,.067)
  face(b,tile.solar,1.15,2.188,.494,.94,.63,.26,.067-PI/2,0xc5b9aa)
  b.rod(.73,2.255,.491,1.576,2.174,.277,.022,steel)
  cooler(b,.33,2.105,-.704)
  cooler(b,1.641,2.105,-.293)
  cooler(b,-1.748,2.105,.734)
  for(const x of [-.27,1.76]) {
    b.cylinder(x,2.3,-.751,.079,.384,0x675b50)
    b.cylinder(x,2.493,-.751,.106,.069,iron)
  }
  b.rod(-1.409,2.122,-.021,1.713,2.122,-.021,.023,steel)
  b.rod(-1.409,2.122,-.021,-1.409,2.432,-.407,.022,steel)
  canopy(b,.053,1.013,1.107,1.581,.891)
  prop(b,stock.bench,.219,.04,1.734,.626,.365,true)
  prop(b,stock.bench,-1.255,.043,1.406,.568,.333,true)
  prop(b,stock.crates,-.474,.042,1.786,.379,.346)
  prop(b,stock.drums,-.836,.044,1.482,.397,.343)
  prop(b,stock.drums,1.683,.045,1.32,.36,.33,true)
  prop(b,stock.tank,1.205,.041,1.573,.435,.397)
  for(const [x,w,h] of [[-2.065,.512,1.203],[-.726,.421,.895],[1.992,.325,.664]]) {
    prop(b,stock.vine,x,2.236-h,1.246,w,h,x<0)
  }
  b.frame()
  for(let i=0;i<31;i++){
    const x=(rng()-.5)*2.72,z=1.733+.597*rng()
    b.box(x,.053+rng()*.057,z,.078+rng()*.167,.09,.113,
      i%3?0x68605a:brick,rng()*PI,rng()*.24,rng()*.167)
  }
  for(let i=0;i<4;i++)b.box(.295,.102+.056*i,1.935+.084*i,1.071,.064,.158,
    i%2?planks:timber,.29+rng()*.586,.04,.15)
  b.ring(-.419,.17,1.984,.175,.053,shadow,.53,.094)
  b.ring(-.194,.062,2.107,.163,.054,shadow)
  prop(b,stock.scrub,.815,.054,2.105,.771,.586,true)
  // Reclaimed freight container and a covered overflow bay at the two ends.
  b.box(-1.736,.443,1.893,1.307,.82,.753,0x43576e)
  face(b,tile.patch,-1.736,.445,2.274,1.299,.808)
  face(b,tile.zinc,-1.078,.442,1.893,.748,.809,PI/2,0,0x7a8fa4)
  roof(b,-1.736,.874,1.895,1.387,.809,.04,0x9aafc0)
  prop(b,stock.tank,-.827,.051,2.175,.426,.412)
  prop(b,stock.scrub,-2.174,.041,1.239,.533,.494)
  prop(b,stock.scrub,-.414,.036,2.134,.457,.392)
  prop(b,stock.scrub,2.235,.04,-.893,.412,.58)
  b.box(1.94,.47,-1.891,.863,.881,.961,0x51514b)
  face(b,tile.zinc,1.941,.471,-1.406,.862,.88)
  roof(b,1.94,.931,-1.887,.941,1.056)
  b.cylinder(1.961,1.19,-1.927,.056,.619,iron)
  b.mesh(b.parent,'abandoned station')
  mountPanels(b)
}

function workshop(b,wood) {
  b.box(0,.519,-.39,1.778,.959,.934,0x6b6a65)
  face(b,tile.garage,-.274,.516,.08,1.182,.927,0,0,0xffffff,1.21)
  face(b,tile.zinc,.609,.517,.081,.557,.937,0,0,wood?0xbb8c72:0x7f939a)
  face(b,tile.zinc,.893,.517,-.391,.939,.933,PI/2)
  roof(b,0,1.034,-.389,1.907,1.081)
  fixture(b,.298,.875,.126)
  if(wood) {
    for(let i=0;i<4;i++)for(let j=0;j<4-i;j++) {
      const x=-.426+(j+.5*i)*.205
      b.cylinder(x,.15+i*.167,.51,.1,.761,0x61422f,8,1,PI/2)
      b.cylinder(x,.15+i*.167,.899,.079,.015,planks,8,1,PI/2)
    }
    for(let i=0;i<6;i++) b.box(.661,.075+i*.063,.48,.293,.056,.851,i%2?timber:planks)
    prop(b,stock.bench,-.66,.042,.57,.469,.345)
  } else {
    const rand=random(352)
    for(let i=0;i<44;i++){
      const x=rand()*1.064-.396
      b.box(x,.106+.477*Math.sin(i/44*PI)**5*rand(),.537+(rand()-.5)*.53,
        rand()*.382+.113,.039,.097+rand()*.183,[steel,0x925d45,iron,0x887e65][i%4],rand()*6,rand()*.62,(rand()-.5)*.9)
    }
    for(const s of [-1,1]) b.box(.135,.181,.562+s*.31,1.164,.33,.039,0x506f67)
    prop(b,stock.drums,-.609,.039,.526,.503,.403)
    for(const x of [.164,.593]) b.ring(x,.488,.578,.166,.056,shadow,.66)
  }
}

function plant(b) {
  for(const x of [-.579,.027,.63]) {
    b.box(x,.116,-.375,.56,.135,.892,0x7c7770)
    b.box(x,.5,-.38,.493,.683,.777,steel)
    b.box(x,.849,-.38,.53,.044,.807,rim)
    b.box(x,.532,.015,.409,.576,.02,0x969b94)
    b.box(x,.531,.031,.019,.557,.015,iron)
    b.box(x,.455,.044,.124,.119,.013,0xe6a836)
    b.box(x,.531,.05,.017,.053,.012,shadow)
    for(const i of [-1,0,1]) {
      b.cylinder(x+i*.152,.987,-.411,.038,.257,coal)
      for(let j=0;j<4;j++) b.cylinder(x+i*.152,.938+j*.043,-.411,.058,.017,0x6d4531)
    }
    for(let i=0;i<6;i++) b.box(x+.251,.51,-.64+i*.102,.028,.548,.035,iron)
  }
  for(const s of [-1,1]) {
    b.rod(s*.882,.055,-.491,s*.882,1.493,-.491,.026,steel)
    b.rod(-.882,1.356+s*.129,-.491,.882,1.356+s*.129,-.491,.019,steel)
    b.rod(s*.882,.05,.712,s*.882,.623,.712,.017,steel)
    for(let i=1;i<=4;i++) b.rod(s*.882,.133*i,-.498,s*.882,.133*i,.713,.008,iron)
  }
  for(const x of [-.743,-.517,-.146,.132,.462,.78]) b.rod(x,1.357,-.491,x,1.085,-.414,.01,coal)
  b.box(-.239,.105,.548,1.025,.121,.573,shadow)
  b.box(-.24,.351,.546,.974,.42,.518,0xd79a36)
  b.box(-.24,.567,.546,.978,.019,.523,0xc89232)
  for(const x of [-.671,.192])b.box(x,.571,.546,.034,.026,.524,iron)
  for(let j=0;j<7;j++) b.box(-.496+j*.046,.581,.558,.023,.011,.278,iron)
  b.box(.031,.574,.61,.211,.016,.169,0x8e733d)
  b.box(-.488,.363,.808,.297,.276,.024,iron)
  for(let j=0;j<5;j++) b.box(-.488,.261+.05*j,.827,.281,.012,.03,shadow)
  b.box(-.114,.406,.825,.193,.109,.034,shadow)
  b.box(-.119,.401,.846,.057,.049,.012,SUN)
  b.cylinder(.15,.673,.376,.03,.202,iron)
  vent(b,.15,.776,.376,.225)
  prop(b,stock.drums,.535,.05,.584,.456,.408)
}

export const works={core:camp,plant,mill:b=>workshop(b,true),quarry:b=>workshop(b,false)}
