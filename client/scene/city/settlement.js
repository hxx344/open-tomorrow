import {PI,random} from './geometry.js'
import {iron,steel,rim,planks,timber,shadow} from './finishes.js'
import {tile,stock,face,prop,fixture,roof,vent,canopy,cooler,solar} from './depot.js'

function cabin(b,x,y,z,w,d,h,tint) {
  b.box(x,y+h*.5,z,w,h,d,0x56565a)
  face(b,y>.8?tile.dwelling:tile.cabin,x,y+h*.5,z+d*.5+.005,w,h,0,0,tint,1.48)
  for(const s of [-1,1]) {
    face(b,tile.zinc,x+w*.504*s,y+h*.5,z,d,h,s*PI/2,0,tint)
    for(const t of [-1,1]) b.box(x+w*.495*s,y+h*.5,z+d*.495*t,.041,h,.043,iron)
  }
  b.box(x,y+.032,z,w+.04,.052,d+.056,iron)
  b.box(x+w*(y>.8?.217:-.217),y+h*.883,z+d*.5+.061,w*.356,.023,.168,steel,0,.173)
  roof(b,x,y+h+.043,z,w+.11,d+.127,.069,tint)
}

function stairs(b) {
  b.box(-.575,.945,.566,.592,.052,.41,iron)
  for(let j=0;j<=10;j++) {
    const x=.854-j*.107
    const y=.071+j*.082
    b.box(x,y,.562,.124,.039,.321,j%3?steel:iron)
    if(j%2===0) b.rod(x,y,.728,x,y+.286,.728,.012,steel)
  }
  for(const z of [.398,.724]) {
    b.rod(.921,.043,z,-.336,.936,z,.023,iron)
    b.rod(.877,.351,z,-.32,1.228,z,.012,steel)
  }
  for(const x of [-.835,-.577,-.324]) b.rod(x,.046,.753,x,1.224,.753,.014,iron)
  b.rod(-.835,1.224,.753,-.32,1.224,.753,.015,steel)
}

function house(b,variant) {
  cabin(b,0,.042,-.243,1.721,1.134,.846,variant?0xc2b4a2:0xd5e2ec)
  if(variant) {
    cabin(b,-.121,.94,-.241,1.492,1.146,.79,0xffeed8)
    stairs(b)
    fixture(b,-.797,1.539,.364)
    prop(b,stock.crates,.656,.042,.343,.343,.295)
  } else {
    canopy(b,.09,.891,.353,1.235,.464)
    prop(b,stock.bench,.111,.036,.671,.625,.359,true)
    prop(b,stock.drums,.724,.046,.636,.407,.354)
    prop(b,stock.crates,-.588,.045,.791,.333,.294)
    cooler(b,-.541,.94,-.411)
    fixture(b,-.783,.713,.354)
    prop(b,stock.scrub,.823,.036,.239,.317,.592)
  }
  const y=variant?1.76:.94
  b.cylinder(.413,y+.111,-.477,.041,.489,iron)
  b.cylinder(.413,y+.369,-.477,.053,.072,steel)
  vent(b,.413,y+.415,-.477,.308)
}

function farm(b,variant) {
  const rand=random(289+variant*41)
  for(let bed=0;bed<3;bed++) {
    const z=(bed-1)*.653,kind=(bed+variant)%3
    b.box(0,.067,z,1.816,.073,.489,0x503e30)
    for(const s of [-1,1]) {
      b.box(s*.895,.103,z,.031,.125,.521,planks)
      for(const h of [.073,.131]) b.box(0,h,z+s*.246,1.818,.051,.025,h>.1?0x856a52:timber)
      for(let i=-2;i<=2;i++) b.box(.432*i,.118,z+s*.233,.031,.16,.026,0x967856)
    }
    if(kind===1) {
      for(let i=-2;i<=2;i++) {
        const x=i*.355
        b.rod(x-.11,.119,z-.145,x+.047,.711,z+.061,.011,planks)
        b.rod(x+.089,.119,z+.145,x-.023,.711,z-.061,.011,timber)
        prop(b,stock.tomato,x,.092,z,.334+rand()*.101,.435+rand()*.105,i%2!==0)
      }
      b.rod(-.845,.615,z,.836,.615,z,.009,planks)
    } else {
      for(let i=0;i<7;i++)for(const s of [-1,1]) {
        const x=(i-3)*.241+(rand()-.5)*.047
        const r=.212+rand()*.085
        prop(b,kind===0?stock.cabbage:stock.lettuce,x,.094,z+s*.107,r,r*(kind===0?.848:.931),rand()<.5,rand()<.5?0xdee6c1:0xffffff)
      }
    }
  }
}

function clinic(b) {
  cabin(b,0,.041,-.189,1.755,1.189,.966,0xcef5e5)
  cooler(b,-.548,1.081,-.443)
  solar(b,.331,1.072,-.36,.723,.372)
  b.box(-.18,1.054,.482,.736,.384,.055,0xd3d8c9)
  b.box(-.18,1.054,.516,.271,.073,.029,0x40997e)
  b.box(-.18,1.054,.515,.073,.281,.031,0x40997e)
  fixture(b,.573,.852,.463)
  prop(b,stock.tank,.623,.047,.666,.465,.472)
  b.box(-.413,.105,.615,.608,.093,.355,rim)
  b.box(-.413,.066,.837,.634,.053,.151,steel)
  b.box(-.413,.041,.949,.643,.026,.101,iron)
  b.box(.166,.289,.477,.217,.364,.148,shadow)
}

export const settlement={house,farm,clinic}
