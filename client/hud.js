import {ITEMS} from '../shared/catalog.js'
import {costFor,shortage,isTower,incomeFor} from '../sim/interaction.js'
import {$,icon,esc,btn,ib,time,updateHtml,color} from './ui.js'
import {done} from './lobby.js'
import {paintMap,overlays} from './map.js'

export const order=['house','farm','mill','quarry','plant','relay','wall','coil','frost','flare','clinic','core']
const meta={
  pop:['人口','Users','#e8e6de'],workers:['空闲工人','HardHat','#e1bb8c'],
  food:['余粮','Wheat','#efc966'],gold:['物资','Package','#f1d097'],
  wood:['木材','Logs','#cc9570'],stone:['废料','Recycle','#c4cbd0'],power:['电力','Zap','#f4ce59']
}
const side={N:'北',W:'西',S:'南',E:'东'}
const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
let next=0
function thumb(id){
  const n=order.indexOf(id)
  return `<i class="thumb" style="background-position:${n%4*100/3}% ${Math.floor(n/4)*50}%"></i>`
}
const values=(obj,sign=false)=>Object.entries(obj).filter(([k,v])=>meta[k]&&v).map(([k,v])=>`<span title="${meta[k][0]}" class="${v<0?'warn':''}"><i style="color:${meta[k][2]}">${icon(meta[k][1],15)}</i>${sign&&v>0?'+':''}${v}</span>`).join('')
const price=(v)=>Object.entries(v).map(([k,n])=>meta[k][0]+n).join('　')
export const focusPoint=d=>({N:[0,-10],S:[0,10],E:[10,0],W:[-10,0]})[d]
export function mountHud(room) {
  next=0
  const tiles=order.slice(0,-1).map((id,i)=>btn('build:'+id,thumb(id)+'<sup>'+('1234567890Q'[i])+'</sup>',
    'blueprint',`data-item="${id}" aria-label="${ITEMS[id].name}"`)).join('')
  $('#hud').innerHTML=`
    <canvas id="overlays"></canvas>
    <section id="strip">
      <button data-do="home" id="date" title="回到客运站 (空格)"></button>
      <details id="stores">
        <summary id="resource" aria-label="资源明细"></summary>
        <div class="metal" id="ledger"></div>
      </details>
      <div id="wave">
        <button data-do="front" class="direction" title="查看来袭方向"></button>
        <span id="vote"></span>
      </div>
    </section>
    <div id="report" class="metal" hidden></div>
    <div id="team" class="metal">
      ${btn('share',icon('Users',17)+'<b>'+room+'</b><span id="count"></span>','room','title="邀请联防"')}
      ${ib('chat','队伍聊天 (Enter)','MessageCircle')}${ib('manual','指挥手册 (H)','BookOpen')}${ib('pause','战局菜单 (Esc)','Menu')}
    </div>
    <div id="news"></div>
    <form id="talk" hidden><input name="text" maxlength="64" placeholder="队伍聊天 · Enter 发送" autocomplete="off"></form>
    <div id="mini" class="metal">
      <div id="controls">${ib('minus','拉远','Minus')}${ib('plus','拉近','Plus')}${ib('home','回到客运站','Focus')}${ib('pin','标记位置 (G)','Flag')}</div>
      <canvas id="map" width="416" height="416" title="北朝上 · 点击移动视角，按 G 后点击标记"></canvas>
    </div>
    <div id="bar">
      <div id="help"></div>
      <div class="blueprints">${tiles}</div>
    </div>
    <div id="selected" class="metal" hidden></div>
    <div id="tip" hidden></div><div id="command"></div>`
}
export function news(title,msg,urgent=false,role){
  const root=$('#news')
  if(!root)return
  const div=document.createElement('div')
  div.innerHTML='<b>'+esc(title)+'</b> '+esc(msg)
  if(role){
    div.style.borderColor=color[role]
    div.firstElementChild.style.color=color[role]
  }
  if(urgent)div.className='warn'
  while(root.children.length>=4)root.firstElementChild.remove()
  root.append(div)
  setTimeout(()=>div.remove(),8000)
}
function topbar(s,p){
  const online=s.players.filter(p=>p.online)
  updateHtml($('#count'),online.map(player=>`<i style="background:${color[player.role]}" title="${esc(player.name)}"></i>`).join('')+online.length+'/4')
  $('#team .room').title='邀请联防 · '+p.name
  updateHtml($('#date'),`第 ${s.day} 天 <b>${time(s.hour)}</b>`)
  updateHtml($('#resource'),Object.entries(meta).map(([k,[name,pic,col]])=>{
    const value=s.resources[k],rate=s.rates[k]
    const title=rate?name+'每 5 秒 +'+rate:name
    return `<span title="${title}"><i style="color:${col}">${icon(pic,21)}</i><b class="${value<0?'warn':''}">${value}</b></span>`
  }).join(''))
  const core=s.structures[0]
  const damaged=s.structures.filter(b=>b.hp<b.maxHp).length
  const idle=s.structures.filter(b=>!b.active).length
  const report=$('#report')
  report.hidden=!damaged&&!idle&&!s.infection
  if(!report.hidden){
    const info=[]
    if(core.hp<core.maxHp)info.push('客运站 '+core.hp+'/'+core.maxHp)
    if(s.infection)info.push('感染 '+Math.ceil(s.infection)+'%')
    if(damaged)info.push(damaged+' 处受损')
    if(idle)info.push(idle+' 处停工')
    updateHtml(report,btn('trouble',icon('TriangleAlert',16)+info.join('　'),'status warn','title="逐个查看异常设施"'))
  }
  if($('#stores').open){
    const rows=Object.entries(meta).map(([k,[name,pic,col]])=>
      `<div><i style="color:${col}">${icon(pic,16)}</i>${name}<b>${s.resources[k]}</b><em>${s.rates[k]?'+'+s.rates[k]+' / 5 秒':''}</em></div>`
    ).join('')
    updateHtml($('#ledger'),rows+`<p>客运站 ${core.hp} / ${core.maxHp}　感染 ${Math.ceil(s.infection)}%</p><p>击退 ${s.kills} 名感染者　·　设施 ${s.structures.length}</p>`)
  }
}
function wave(s,p){
  const hot=s.phase==='wave',alarm=hot||s.phase==='warning'
  const dir=s.approach.map(k=>side[k]).join('、')
  const count=s.players.filter(a=>a.online&&a.ready).length
  const online=s.players.filter(a=>a.online).length
  const info=hot?'余 '+s.remaining:'共 '+s.waveSize
  $('#wave').className=alarm?'alarm':''
  const action=done(s)?btn('outcome',s.phase==='won'?'撤离成功':'营地沦陷'):
    hot?btn('boost',icon('Zap',15)+(s.boostLeft>0?'供电 '+Math.ceil(s.boostLeft)+'s':s.boostCooldown>0?'冷却 '+Math.ceil(s.boostCooldown)+'s':'应急供电'),'',`title="全塔加速 10 秒，感染 +5" ${s.boostCooldown||s.infection>=95?'disabled':''}`):
    btn('ready',icon('FastForward',15)+(p.ready?'已准备':online>1?'准备':'提前迎敌')+(online>1?' '+count+'/'+online:''),'',`title="全员同意后，跳过剩余备战时间" ${s.nextWaveIn<=3?'disabled':''}`)
  const title=done(s)?'终局':hot?'尸潮来袭':clock(Math.ceil(s.nextWaveIn))
  updateHtml($('#wave .direction'),`<span class="progress">第 ${s.wave}/${s.totalWaves} 波</span><b>${alarm?icon('TriangleAlert',16):icon('Clock3',16)}${title}</b><span>${dir}</span><span class="size">${info}</span>`)
  updateHtml($('#vote'),action)
}
function summary(state,b,mode){
  const st=$('#selected')
  st.hidden=!b&&!ITEMS[mode]
  if(st.hidden)return
  if(mode&&ITEMS[mode]){
    const a=ITEMS[mode]
    updateHtml(st,`<div class="title">${thumb(mode)}<div><b>${a.name}</b><div class="values">${values(a.cost)}</div></div></div><p>${a.desc}</p>`+btn('cancel','取消放置','small metal'))
    return
  }
  const data=ITEMS[b.item],up=data.maxLevel>b.level,cost=type=>costFor(state,{type,id:b.id})
  const tool=(type,img,label,ok)=>btn(type,icon(img,15)+label,'small metal',`title="${label}　${price(cost(type))}" ${ok?'':'disabled'}`)
  const info=isTower(b.item)?'范围 '+Number(b.range.toFixed(2))+' 格':b.item==='core'||b.item==='relay'?'电网 '+b.range+' 格':b.item==='wall'?'拦截感染者':''
  updateHtml(st,`<div class="title">${thumb(b.item)}<div><b>${data.name}${data.maxLevel>1?'  · '+b.level+' 级':''}</b>
    <small>${Math.max(0,Math.ceil(b.hp))} / ${b.maxHp}　${b.active?info:esc(b.reason)}</small></div>${ib('cancel','取消选择','X')}</div>
    <div class="values">${values({...incomeFor(state,b.item,b.x,b.y),workers:data.workers,power:data.power,food:data.food},true)||data.desc}</div>
    <div class="tools">${tool('repair','Wrench','维修',b.hp<b.maxHp&&!b.recovery)}${data.maxLevel>1?tool('upgrade','ChevronsUp',up?'升级':'满级',up):''}${b.item!=='core'?tool('demolish','Trash2','拆除',!b.recovery):''}</div>`)
}
function tooltip(s,item){
  const el=$('#tip')
  const def=ITEMS[item]
  el.hidden=!def
  if(!def)return
  const details=values({...def.income,workers:def.workers,power:def.power,food:def.food},true)
  updateHtml(el,`<div class="title">${thumb(item)}<div><b>${def.name}</b><div class="values">${values(def.cost)}</div></div></div>
      <p>${def.desc}</p><div class="values">${details} ${def.range?'范围 '+def.range+' 格':''}</div>
      <span class="warn">${shortage(s,def.cost)}</span>`)
  const r=document.querySelector('[data-item="'+item+'"]').getBoundingClientRect()
  el.style.left=Math.max(7,Math.min(innerWidth-el.offsetWidth-7,r.x+r.width/2-el.offsetWidth/2))+'px'
}
export function feedback(info,why,x,y){
  const cmd=$('#command')
  cmd.hidden=!info
  if(!info)return
  updateHtml(cmd,'<span class="'+(why?'warn':'good')+'">'+esc(why||info)+'</span>')
  cmd.style.left=Math.max(4,Math.min(x+17,innerWidth-cmd.offsetWidth-12))+'px'
  cmd.style.top=Math.min(y+24,innerHeight-cmd.offsetHeight-12)+'px'
}
export function updateHud(s,p,scene,now,input){
  overlays(s,scene,input,p.id)
  if(now<next)return
  next=now+85
  topbar(s,p);wave(s,p);paintMap(s,scene)
  tooltip(s,input.hover)
  summary(s,s.structures.find(b=>b.id===input.selected),input.mode)
  for(const tile of document.querySelectorAll('[data-item]')){
    const id=tile.dataset.item
    tile.classList.toggle('active',input.mode===id)
    tile.classList.toggle('lacks',!!shortage(s,ITEMS[id].cost))
  }
  const mode=input.mode
  updateHtml($('#help'),mode?btn('cancel',(mode==='pin'?'点击地图标记':mode==='wall'?'拖动铺墙':'点击放置，按住 Shift 连建')+'　·　右键取消'):'')
}
