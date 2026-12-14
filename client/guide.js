import {ITEMS} from '../shared/catalog.js'
import {BAG_CAPACITY,CAMP_REACH,CAMP_LIMIT,DISTRICTS,REACH,STARTER_ID,TIMBER_ID,bagLoad,atDepot,siteDistance,nearestSite} from '../shared/expedition.js'
import {placementError,campSupplies,goods} from '../sim/interaction.js'
import {pref,key,esc} from './ui.js'

export const distance=(p,t)=>Math.hypot(p.x-t.x,p.y-t.y)
export const sitePoint=s=>({x:s.x+(s.w-1)/2,y:s.y+(s.h-1)/2,name:s.name,siteId:s.id})
export const home=s=>s.camp&&{...s.camp,name:'营地',home:true}
export const firstDay=s=>s.day===1&&s.wave===1&&['build','warning'].includes(s.phase)&&s.supplied.length<DISTRICTS.length
export const lootText=loot=>goods.map((k,i)=>loot[k]?['物资','木材','废料'][i]+' '+loot[k]:'').filter(Boolean).join('　')
const missing=(cost,have)=>Object.fromEntries(goods.map(k=>[k,Math.max(0,cost[k]-have[k])]))
const needed=(loot,need)=>goods.some(k=>need[k]&&loot[k])
export function lineStatus(s,p,name){
  if(s.supplied.includes(name))return '已接通'
  if(p.found.includes(name))return '携带中'
  if(s.players.some(a=>a.found.includes(name)))return '队友携带中'
  return '待接通'
}
export function readGuide(room,p,restart=false){
  const id='guide.'+room+'.'+p.id
  const old=restart?{}:pref.get(id,{})
  const guide={id,closed:!!old.closed,braked:Array.isArray(old.braked)?old.braked:[]}
  if(restart)saveGuide(guide)
  return guide
}
export function saveGuide(guide){
  const {closed,braked}=guide
  pref.set(guide.id,{closed,braked})
}
export function firstStop(s,p,input){
  const {guide,target}=input
  if(s.camp||guide.closed||input.mode||input.waypoint||![STARTER_ID,TIMBER_ID].includes(target?.siteId)||guide.braked.includes(target.siteId))return false
  const site=s.sites.find(t=>t.id===target.siteId)
  if(!site||!bagLoad(site.loot)||siteDistance(p,site)>REACH||reserved(s,p,site))return false
  input.nearby=site.id
  guide.braked.push(site.id)
  saveGuide(guide)
  return true
}
export const reserved=(s,p,site)=>s.players.some(a=>a.id!==p.id&&a.action?.siteId===site.id)
export function interactionSite(s,p,input){
  // Keep an explicitly chosen point when several cars or dropped bags overlap.
  for(const id of [p.action?.siteId,input.waypoint?.siteId,input.nearby,input.target?.siteId]){
    const choice=id&&s.sites.find(t=>t.id===id)
    if(choice&&siteDistance(p,choice)<=REACH)return choice
  }
  return nearestSite(s,p)
}
export function supplySite(s,p,need={},district){
  let best,score=Infinity
  const busy=new Set(s.players.filter(a=>a.id!==p.id&&a.action).map(a=>a.action.siteId))
  const required=goods.some(k=>need[k])
  for(const t of s.sites){
    if(!bagLoad(t.loot)||(district&&t.district!==district)||(required&&!needed(t.loot,need)))continue
    const d=siteDistance(p,t)
    const complete=goods.every(k=>!need[k]||t.loot[k]>=need[k])
    let cost=d+(complete?0:4)+(busy.has(t.id)?120:0)
    if(!s.camp&&t.id===STARTER_ID&&d<12&&need.gold)cost-=14
    if(!s.camp&&t.id===TIMBER_ID&&d<8&&!need.gold&&need.wood)cost-=6
    if(t.type==='bag'&&t.owner===p.id&&d<3&&!complete)cost+=15
    if(cost<score){best=t;score=cost}
  }
  return best
}
export function movementHint(scene,p,t){
  const a=scene.project(p.x,p.y),b=scene.project(t.x,t.y)
  const angle=Math.round(Math.atan2(b.y-a.y,b.x-a.x)*4/Math.PI)
  return ['D','S+D','S','S+A','A','W+A','W','W+D'][(8+angle)%8]
}

// A compact site with space for the player, their teammates and an east-facing
// first defence. The same checks apply when choosing another plot by mouse.
function plot(s,p){
  const x0=Math.round(p.x),y0=Math.round(p.y)
  const nearby=campSupplies(s,x0-1,y0-1)
  const candidates=[]
  const usable=s.players.filter(a=>a.online&&!a.down)
  const enough=have=>goods.every(k=>have[k]>=ITEMS.core.cost[k])
  if(!enough(nearby)&&!enough(Object.fromEntries(goods.map(k=>[k,usable.reduce((sum,a)=>sum+a.bag[k],0)]))))return {nearby}
  const vacant=(x,y)=>!s.terrain.some(t=>t.x===x&&t.y===y)&&!usable.some(a=>Math.abs(a.x-x)<.67&&Math.abs(a.y-y)<.67)
  for(let x=x0-CAMP_REACH;x<=x0+CAMP_REACH;x++)for(let y=y0-CAMP_REACH;y<=y0+CAMP_REACH;y++){
    if(Math.max(Math.abs(x),Math.abs(y))>CAMP_LIMIT||Math.hypot(x-p.x,y-p.y)>CAMP_REACH)continue
    const available=campSupplies(s,x-1,y-1)
    if(!enough(available))continue
    const score=Math.hypot(p.x-1.5-x,p.y-3.3-y)+(atDepot(p,{camp:{x,y}})?0:10)
    candidates.push({x,y,score,available})
  }
  candidates.sort((a,b)=>a.score-b.score)
  let fallback
  for(const c of candidates){
    const {x,y}=c
    const pad={x:x-1,y:y-1,size:3}
    if(placementError(s,'core',pad.x,pad.y,p))continue
    const option={nearby:c.available,pad}
    fallback??=option
    if(vacant(x+2,y)&&[-1,0,1].every(k=>vacant(x+3,y+k)))return option
  }
  return fallback||{nearby}
}
const vectors={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]}
export function defenseSpot(s,depth,offset=0,side=s.approach[0]){
  const [x,y]=vectors[side]||vectors.E
  return {x:s.camp.x+x*depth-y*offset,y:s.camp.y+y*depth+x*offset}
}
function defense(s,p,input){
  const hasTower=s.structures.some(b=>b.item==='coil')
  const walls=s.structures.filter(b=>b.item==='wall').length
  if(hasTower&&walls>=3)return {complete:true}
  const item=hasTower?'wall':'coil',step=hasTower?5:4
  const need=missing(ITEMS[item].cost,s.resources)
  if(bagLoad(need))return {step,need}
  const pads=[]
  for(const depth of hasTower?[3,4,5,2]:[2,3,4]){
    for(const offset of hasTower?[-1,0,1,-2,2]:[0,-1,1]){
      const t=defenseSpot(s,depth,offset)
      if(!placementError(s,item,t.x,t.y,p))pads.push(t)
      if(pads.length>=(hasTower?3-walls:1))break
    }
    if(pads.length>=(hasTower?3-walls:1))break
  }
  const title=hasTower?'建一段隔离墙　'+walls+'/3':'搭起第一座警戒塔'
  const target={...(pads[0]||s.camp),build:item,name:hasTower?'建议墙线':'建议塔位'}
  const prep=input.mode===item?'左键':key(hasTower?'7':'8')+' 选'+ITEMS[item].name+'，'
  let hint=prep+(hasTower?'拖过虚线框':'点击虚线框')
  if(!pads.length){
    hint=s.resources.workers < -ITEMS[item].workers?'人手不足，先按 1 建临时宿舍':
      s.resources.power < -ITEMS[item].power?'电力不足，先按 5 建发电站':'靠近空地，搜完障碍物按 F 清障'
  }
  return {step,title,hint,item,target,pads}
}
function mission(s,p,input,scene){
  const {guide,site,plot}=input
  if(guide.closed||p.down||!firstDay(s))return null
  const camp=s.camp,load=bagLoad(p.bag)
  const build=camp?defense(s,p,input):{need:missing(ITEMS.core.cost,plot.nearby)}
  if(camp&&!build.need){
    if(build.target){
      const {x,y}=scene.project(build.target.x,build.target.y)
      if(x<0||y<50||x>innerWidth||y>innerHeight-90)build.hint=key('空格')+' 查看营地，再按 '+key(build.item==='coil'?'8':'7')+' 建造'
    }
    return build
  }
  const need=build.need
  if(!camp&&!bagLoad(need)){
    const title=plot.pad?'材料已齐，选址扎营':'找一块 3 × 3 空地'
    const hint=plot.pad?(input.mode==='core'?key('Enter')+' 选推荐地，或左键另选':key('B')+' 扎营，选身边 3 × 3 空地'):'往街区内走，避开队员和障碍'
    const target=plot.pad&&{x:plot.pad.x+1,y:plot.pad.y+1,build:'core',name:'推荐营地'}
    return {step:3,title,hint,target,item:'core',pads:plot.pad?[plot.pad]:[]}
  }
  if(camp&&load&&needed(p.bag,need)){
    return {step:build.step,title:'带回 '+load+' 份补给',hint:'靠近营地自动入库，再继续建造',target:home(s)}
  }
  if(!camp&&load===BAG_CAPACITY){
    return {step:2,title:'背包已满，还缺'+lootText(need),hint:key('I')+' 放下整包，先找缺少的材料'}
  }
  const step=camp?build.step:need.gold?1:2
  const next=supplySite(s,p,need)
  const nearby=site&&needed(site.loot,need)&&!reserved(s,p,site)
  const gather=nearby&&(site===next||(!p.moving&&site.type!=='bag'))
  const chosen=gather?site:next
  if(!chosen)return {step,title:'附近没有所需材料',hint:key('M')+' 查看其他街区，和队友分头搜集'}
  const target=sitePoint(chosen)
  if(gather)return {step,title:'搜集'+esc(site.name),hint:p.action?'原地等待，移动会中断':key('E')+' 按一次，等 '+site.duration+' 秒搜完',target}
  let direct=movementHint(scene,p,target)
  const stop=[STARTER_ID,TIMBER_ID].includes(chosen.id)&&!guide.braked.includes(chosen.id)&&!camp&&!input.mode
  // All four spawn positions can reach the first cache with S alone.
  // Do not oscillate between diagonal and cardinal keys on the last step.
  if(chosen.id===STARTER_ID&&Math.abs(p.x-(p.y-4)*.466)<1&&p.y>=2.9&&p.y<8.9)direct='S'
  if(chosen.id===TIMBER_ID&&p.x>1.5&&p.x<3.5&&p.y>7.8&&p.y<9.7)direct='D'
  const title=!camp&&step===1?'搜集材料，在入夜前扎营':'还缺'+lootText(need)
  const hint='按住 '+key(direct)+' 走近'+esc(chosen.name)+(stop?'，自动停步':'，按 '+key('E'))
  return {step,title,hint,target}
}
function returnReason(s,p){
  if(!s.camp||p.down||atDepot(p,s))return ''
  if(p.hp<40)return '重伤，尽快回营疗伤'
  if(s.phase==='wave')return '尸潮来袭，撤回营地'
  if(s.phase==='warning')return '尸潮将至，尽快返营'
  if(bagLoad(p.bag)>=BAG_CAPACITY)return '背包已满，回营入库'
  if(p.found.some(name=>!s.supplied.includes(name)))return '回营接通补给线'
  return ''
}
export function updateRoute(s,p,input,scene){
  const site=interactionSite(s,p,input)
  if(input.nearby!==site?.id)input.nearby=null
  input.site=site
  input.plot=s.camp?null:plot(s,p)
  input.task=mission(s,p,input,scene)
  const pin=input.waypoint
  if(pin){
    const object=pin.siteId&&s.sites.find(t=>t.id===pin.siteId)
    if(object&&object===site)input.nearby=object.id
    if(pin.siteId?(!object||siteDistance(p,object)<=REACH):pin.home?atDepot(p,s):distance(p,pin)<1.5)input.waypoint=null
  }
  input.warning=returnReason(s,p)
  input.target=p.down?null:input.warning?home(s):input.waypoint||input.task?.target
}
