import * as T from 'three'
import {PI,random} from './geometry.js'
import {FIRE,SUN,iron,shadow,steel,rim,coal,timber,planks} from './finishes.js'
import {fabric,prop,stock,solar,lamp,vent} from './depot.js'

const hearth={x:.073,z:.758}

function shelter(b) {
  // The pitched fly and parted door flaps use the station's worn canvas.
  // A shallow catenary, reinforced edges and guy ropes break up the roof.
  b.frame(-.51,-.483,-.179)
  const ridge=(v)=>1.061-.041*Math.sin(v*PI)
  const floor=.067,width=.674,length=.659
  b.box(0,.042,0,width*1.93,.066,length*2.02,0x4b4339)
  for(const side of [-1,1]){
    fabric(b,(u,v)=>{
      const fold=Math.sin(v*31+u*3+.2)*.012*Math.sin(u*PI)
      const x=side*width*u
      const y=ridge(v)*(1-u)+u*floor-.043*Math.sin(PI*u)+fold
      return [x,y,(2*v-1)*length]
    },side>0?0xffefdd:0xcfbbab,.12)
    // The rear is closed. Smaller front panels tie back to the stakes.
    for(const end of [-1,1]) {
      fabric(b,(u,v)=>{
        const outer=width*v-.035*Math.sin(v*PI)
        const slit=end>0?.278*(v**.72):0
        return [side*(slit+u*(outer-slit)),1.058-.986*v,
          end*(length-.016-.019*Math.sin(u*PI)+.009*Math.sin(u*25)*v)]
      },end>0?0xf2d8b9:0xa48862,.235)
      b.rod(0,1.076,end*length,side*width,floor,end*length,.014,0x6f5432)
      b.rod(side*.575,.193,end*length,side*.771,.031,end*.734,.006,0x988166)
      b.rod(side*.771,.021,end*.734,side*.779,.127,end*.752,.012,iron)
    }
    b.rod(side*width,floor,-length,side*width,floor,length,.014,timber)
    b.rod(side*.274,floor,.652,0,1.056,.651,.023,0x9c794c)
    b.box(side*.328,.108,-.018,.363,.083,1.063,side>0?0x566054:0x68604d)
    b.rod(side*.328-.173,.163,-.446,side*.328+.173,.163,-.446,.066,0xb6a68b,8)
  }
  b.rod(0,1.067,-.733,0,1.067,.776,.017,planks)
  b.rod(0,.029,-.604,0,1.087,-.604,.023,timber)
  b.rod(0,1.082,.719,0,.879,.719,.005,iron)
  b.cylinder(0,.865,.719,.061,.04,timber,9)
  b.cylinder(0,.798,.719,.039,.099,SUN,9)
  b.cylinder(0,.743,.719,.052,.019,iron,9)
  lamp(b,0,.786,.74,.949)
  b.frame()
}

function worktable(b) {
  b.frame(.916,-.561,.081)
  for(const sign of [-1,1])for(const end of [-1,1]){
    b.box(sign*.351,.179,end*.123,.029,.356,.031,timber)
    b.rod(sign*.35,.052,end*.124,-sign*.344,.283,end*.124,.011,iron)
  }
  for(let i=-1;i<=1;i++)b.box(0,.354,i*.119,.9,.044,.115,i?planks:timber)
  b.box(-.113,.382,.039,.306,.009,.171,0xdacbaa,.142)
  for(let j=0;j<4;j++)b.box(-.189,.39,-.018+j*.028,.083,.006,.007,0x69635a,.142)
  b.box(.194,.465,-.032,.203,.184,.169,0x586053)
  b.box(.197,.469,.058,.164,.09,.014,shadow)
  b.rod(.271,.536,.015,.257,.772,.015,.006,steel)
  b.box(.235,.497,.071,.043,.016,.011,SUN)
  b.cylinder(-.374,.439,.078,.043,.127,rim,8)
  b.cylinder(-.374,.505,.078,.032,.006,coal,8)
  b.rod(-.415,.013,-.148,-.415,1.051,-.148,.019,timber)
  b.rod(-.415,1.033,-.148,-.186,.981,-.104,.015,steel)
  b.cylinder(-.211,.953,-.113,.074,.066,iron,9,.41)
  b.cylinder(-.211,.908,-.113,.048,.034,SUN)
  lamp(b,-.211,.895,-.113,.63)
  b.frame(.943,-1.117,-.114)
  solar(b,0,.181,0,.838,.505)
  b.box(.03,.177,.016,.593,.258,.317,0x47544f)
  for(const s of [-1,1])b.box(s*.209,.186,.016,.028,.265,.338,shadow)
  b.frame()
}

function firepit(b) {
  const {x,z}=hearth
  const rng=random(608)
  b.frame(x,z)
  b.cylinder(0,.037,0,.251,.044,coal,16)
  for(let j=0;j<14;j++){
    const t=j*PI/7
    b.poly(.228*Math.cos(t),.079,.228*Math.sin(t),.078,.057+.023*rng(),.063,
      j%2?0x655c56:0x8a8678,rng()*.719)
  }
  b.cylinder(0,.078,0,.164,.039,FIRE,11)
  for(let j=0;j<7;j++){
    const t=j*2.13
    b.rod(.193*Math.sin(t),.078,.193*Math.cos(t),-.087*Math.sin(t),.181,-.088*Math.cos(t),
      .029,j%2?0x583525:0x412c20)
  }
  for(let i=0;i<3;i++) {
    const t=i*PI*2/3+1.63
    b.rod(.309*Math.sin(t),.025,.309*Math.cos(t),-.023*Math.sin(t),.786,-.023*Math.cos(t),.012,iron)
  }
  b.rod(0,.755,0,0,.519,0,.006,shadow)
  b.cylinder(0,.413,0,.107,.119,iron,10,.903)
  b.cylinder(0,.481,0,.111,.023,coal,10)
  b.rod(-.104,.451,0,0,.556,0,.008,steel)
  b.rod(.104,.451,0,0,.556,0,.008,steel)
  lamp(b,0,.224,0,1.73,FIRE)
  vent(b,0,.493,0,.412)
  b.frame()
}

export function camp(b) {
  shelter(b)
  worktable(b)
  firepit(b)
  b.frame(-.969,.868,.26)
  for(let i=-2;i<=2;i++)b.box(0,.061,i*.1,.649,.053,.092,i%2?planks:timber)
  prop(b,stock.crates,-.033,.084,-.036,.574,.433)
  prop(b,stock.drums,-.046,.075,-.383,.522,.466,true)
  b.box(.148,.201,.179,.237,.24,.141,0x52593f)
  b.rod(.038,.322,.193,.269,.322,.193,.039,0x796444,8)
  for(const side of [-1,1])b.box(.148+side*.067,.206,.179,.019,.241,.152,0x3d3328)
  b.frame(.98,.74,-.251)
  for(let i=0;i<3;i++)for(let j=0;j<4-i;j++){
    const x=(j+i*.5-1.5)*.095,y=.089+i*.074
    b.rod(x,y,-.178,x,y,.207,.046,timber,8)
    b.rod(x,y,.208,x,y,.218,.037,planks,8)
  }
  b.frame()
}

export function campfire(parent) {
  // Keep one light in the shader even before construction. Setting its
  // intensity to zero avoids a scene-wide shader recompile on the first camp.
  const radiance=new T.PointLight(0xff8f42,0,2.76)
  parent.add(radiance)
  return (camp,lights,t,day)=>{
    if(!camp) {radiance.intensity=0;return}
    const x=camp.x+hearth.x,z=camp.y+hearth.z
    const flicker=.96+.09*Math.sin(16.14*t)+.112*Math.cos(22.32*t)
    radiance.position.set(x,.38,z)
    radiance.intensity=(.732-day*.223)*flicker
    for(let i=0;i<18;i++){
      const age=(t*(1.96+i*.026)+i*.389)%1
      const side=Math.cos(i*13.515)*.089, h=.113+age*.252
      const dx=side*(1-age)-.034*age+.019*Math.sin(i*.435+t*11)*age
      const dz=.087*Math.sin(i*7.1)*(1-age)
      lights.add(x+dx,h,z+dz,.178-.116*age,t,3.74,1.34-age,.093,(1-age)*flicker)
      if(i<5) {
        const ember=(t*.766+i*.193)%1
        lights.add(x+side-.135*ember,.273+ember*.904,z+dz,.035,0,3.19,.938,.044,.95-ember*.91)
      }
    }
  }
}
