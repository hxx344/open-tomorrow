import {ITEMS} from '../shared/catalog.js'
import {costFor,shortage,isTower,incomeFor,goods} from '../sim/interaction.js'
import {$,icon,esc,btn,ib,time,updateHtml,color,key} from './ui.js'
import {done} from './lobby.js'
import {paintMap,overlays} from './map.js'
import {BAG_CAPACITY,bagLoad,atDepot} from '../shared/expedition.js'
import {updateRoute,saveGuide,lineStatus,distance,movementHint,reserved} from './guide.js'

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
  if(id==='core')return '<i class="campThumb">'+icon('Tent',30)+'</i>'
  const n=order.indexOf(id)
  return `<i class="thumb" style="background-position:${n%4*100/3}% ${Math.floor(n/4)*50}%"></i>`
}
const values=(obj,sign=false)=>Object.entries(obj).filter(([k,v])=>meta[k]&&v).map(([k,v])=>`<span title="${meta[k][0]}" class="${v<0?'warn':''}"><i style="color:${meta[k][2]}">${icon(meta[k][1],15)}</i>${sign&&v>0?'+':''}${v}</span>`).join('')
const price=(v)=>Object.entries(v).map(([k,n])=>meta[k][0]+n).join('　')
export function mountHud(room) {
  next=0
  const tiles=order.slice(0,-1).map((id,i)=>btn('build:'+id,thumb(id)+'<sup>'+('1234567890Q'[i])+'</sup>',
    'blueprint',`data-item="${id}" aria-label="${ITEMS[id].name}"`)).join('')
  $('#hud').innerHTML=`
    <canvas id="overlays"></canvas>
    <section id="strip">
      <button data-do="home" id="date" title="查看营地或自己 (空格)"></button>
      <details id="stores">
        <summary id="resource" aria-label="资源明细"></summary>
        <div class="metal" id="ledger"></div>
      </details>
      <div id="wave">
        <button data-do="front" class="direction" title="查看来袭方向"></button>
        <span id="vote"></span>
      </div>
    </section>
    <div id="dispatch">
      <div id="mission" hidden></div>
      <div id="report" class="metal" hidden></div>
    </div>
    <div id="team" class="metal">
      ${btn('share',icon('Users',17)+'<b>'+room+'</b><span id="count"></span>','room','title="邀请联防"')}
      ${ib('chat','队伍聊天 (Enter)','MessageCircle')}${ib('manual','指挥手册 (H)','BookOpen')}${ib('pause','战局菜单 (Esc)','Menu')}
    </div>
    <div id="news"></div>
    <form id="talk" hidden><input name="text" maxlength="64" placeholder="队伍聊天 · Enter 发送" autocomplete="off"></form>
    <div id="mini" class="metal">
      <div id="controls">${ib('minus','拉远','Minus')}${ib('plus','拉近','Plus')}${ib('home','查看营地或自己 (空格)','Tent')}${ib('pin','标记位置 (G)','Flag')}${ib('atlas','街区地图 (M)','Map')}</div>
      <canvas id="map" width="416" height="416" title="北朝上 · 左键查看，右键立路标，按 G 后点击标记"></canvas>
    </div>
    <div id="vitals" class="metal"></div>
    <div id="near" hidden></div>
    <div id="bar">
      <div id="help"></div>
      <div id="found" class="metal" hidden></div>
      <div class="blueprints" hidden>${tiles}</div>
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
function topbar(s,p,input){
  const online=s.players.filter(p=>p.online)
  updateHtml($('#count'),online.map(player=>`<i style="background:${color[player.role]}" title="${esc(player.name)}"></i>`).join('')+online.length+'/4')
  $('#team .room').title='邀请联防 · '+p.name
  updateHtml($('#date'),`第 ${s.day} 天 <b>${time(s.hour)}</b>`)
  if(!s.camp){
    const supply=input.plot.nearby
    const need=ITEMS.core.cost
    updateHtml($('#resource'),'<span class="supplyTitle">扎营材料</span>'+goods.map(k=>{
      const [name,pic,col]=meta[k]
      return `<span title="${name}　附近队员背包合计 / 扎营所需"><i style="color:${col}">${icon(pic,21)}</i><b class="${supply[k]>=need[k]?'good':''}">${supply[k]}<em> / ${need[k]}</em></b></span>`
    }).join(''))
    if($('#stores').open)updateHtml($('#ledger'),goods.map(k=>
      `<div><i style="color:${meta[k][2]}">${icon(meta[k][1],16)}</i>${meta[k][0]}<b>${supply[k]} / ${need[k]}</b></div>`
    ).join('')+'<p>营地中心 6 格内的队员合出材料，扎营后解锁公共仓库。</p>')
    return
  }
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
    if(core.hp<core.maxHp)info.push('营地 '+core.hp+'/'+core.maxHp)
    if(s.infection)info.push('感染 '+Math.ceil(s.infection)+'%')
    if(damaged)info.push(damaged+' 处受损')
    if(idle)info.push(idle+' 处停工')
    updateHtml(report,btn('trouble',icon('TriangleAlert',16)+info.join('　'),'status warn','title="逐个查看异常设施"'))
  }
  if($('#stores').open){
    const rows=Object.entries(meta).map(([k,[name,pic,col]])=>
      `<div><i style="color:${col}">${icon(pic,16)}</i>${name}<b>${s.resources[k]}</b><em>${s.rates[k]?'+'+s.rates[k]+' / 5 秒':''}</em></div>`
    ).join('')
    updateHtml($('#ledger'),rows+`<p>营地 ${core.hp} / ${core.maxHp}　感染 ${Math.ceil(s.infection)}%</p><p>击退 ${s.kills} 名感染者　·　设施 ${s.structures.length}</p><p>补给线 ${s.supplied.length} / 4　·　个人入库 ${p.delivered}</p>`)
  }
}
function wave(s,p){
  const hot=s.phase==='wave',alarm=hot||s.phase==='warning'
  const dir=s.approach.map(k=>side[k]).join('、')
  const count=s.players.filter(a=>a.online&&a.ready).length
  const online=s.players.filter(a=>a.online).length
  const info=hot?'余 '+s.remaining:'共 '+s.waveSize
  $('#wave').className=alarm?'alarm':''
  if(!s.camp){
    const countdown=done(s)?'未能扎营':(s.started?'天黑前 ':'移动或搜集后计时 ')+clock(Math.ceil(s.nextWaveIn))
    updateHtml($('#wave .direction'),`<b>${icon(alarm?'TriangleAlert':'Clock3',16)}${countdown}</b>`)
    updateHtml($('#vote'),done(s)?btn('outcome','查看结局'):'<span class="deadline">入夜前未扎营将失败</span>')
    return
  }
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
function vitals(s,p){
  const load=bagLoad(p.bag),at=atDepot(p,s)
  const meter=(pic,name,n,c)=>`<span class="meter" title="${name}" style="color:${c}">${icon(pic,15)}<i><i style="width:${n}%"></i></i><b>${Math.ceil(n)}</b></span>`
  const health=meter('Heart','生命',p.hp,'#f18a71')
  const stamina=meter('Footprints','耐力',p.stamina,'#c0da9d')
  const pack=btn('inventory',icon('Backpack',16)+key('I')+'<b>'+load+' / '+BAG_CAPACITY+'</b>','pack','title="管理背包 (I)"')
  const count=values(p.bag)||'<small>'+(p.down?'倒地':at?(p.hp<100?'正在疗伤':'营地内'):s.camp?'距营 '+Math.ceil(distance(p,s.camp))+' 格':'空背包')+'</small>'
  updateHtml($('#vitals'),`
    <div>${health}${stamina}</div>
    <div>${pack}<span class="values">${count}</span></div>
    <div class="locate">${btn('follow','<i style="background:'+color[p.role]+'"></i><span>'+esc(p.name)+'</span>'+key('R'),'','title="跟随自己 (R)"')}${btn('atlas',icon('Map',14)+'地图'+key('M'))}</div>`)
}
function mission(s,p,scene,input){
  const {task,waypoint,warning,target}=input
  const box=$('#mission')
  box.hidden=done(s)||!(task||waypoint||warning)
  if(box.hidden)return
  const route=target&&(warning||waypoint)
  let title,body,cmd,lead
  if(route){
    const nav=key(movementHint(scene,p,target))+' '+Math.ceil(distance(p,target))+' 格'
    lead=icon(warning?'TriangleAlert':'MapPin',17)
    title=warning||esc(target.name)
    body=nav+'　'+(warning?'靠近营地自动入库疗伤':'按屏幕方向移动，绕开障碍')
    cmd=warning?'':btn('routeOff','取消')
  }else if(task?.complete){
    title='防线就绪';lead=icon('ShieldCheck',17)
    body=key('M')+' 选一处街区，带回物资接通补给线'
    cmd=btn('skip','完成')
  }else if(task){
    lead='<small>'+task.step+' / 5</small>'
    title=task.title;body=task.hint
    cmd=btn('skip','跳过','','title="跳过指引，按 H 可重新查看"')
  }else{box.hidden=true;return}
  box.className=warning?'danger':''
  updateHtml(box,`<div>${lead}<b>${title}</b>${cmd}</div><div class="instruction">${body}</div>`)
}
function interaction(s,p,input){
  const root=$('#near'),a=p.action,t=input.site
  root.hidden=done(s)||!(p.down||a||(t&&!input.mode&&!input.hover))
  if(root.hidden)return
  if(p.down){
    updateHtml(root,icon('Heart',16)+' 已倒地　'+Math.ceil(p.down)+' 秒后'+(s.camp?'送回营地':'回到出发点'))
    return
  }
  if(a){
    const progress=100*(1-a.left/a.duration)
    updateHtml(root,`<b>${a.type==='clear'?'清障':'搜集'}中　${a.left.toFixed(1)} 秒</b><small>移动会中断</small><i class="work" style="width:${progress}%"></i>`)
    return
  }
  const left=bagLoad(t.loot),full=bagLoad(p.bag)>=BAG_CAPACITY
  const busy=reserved(s,p,t)
  const title=esc(t.name)+(t.district?'　'+lineStatus(s,p,t.district):t.found?.length?'　含补给线':'')
  const search=left?(full?btn('inventory',key('I')+' 背包已满'):btn('gather',key('E')+' 搜集 '+t.duration+' 秒')):''
  const clear=t.clearTime?btn('clear',key('F')+' 清障'):''
  const details=left?values(t.loot):'<small>已搜空</small>'
  updateHtml(root,`<span><b>${title}</b><span class="values">${details}</span></span>${busy?'<small>队友正在处理</small>':search+clear}`)
}
export function updateHud(s,p,scene,now,input){
  if(now>=next){
    updateRoute(s,p,input,scene)
    if(input.task?.complete){
      input.guide.finishedAt??=now
      if(now-input.guide.finishedAt>8000){input.guide.closed=true;saveGuide(input.guide)}
    }
  }
  overlays(s,scene,input,p.id)
  if(now<next)return
  next=now+85
  topbar(s,p,input);wave(s,p);paintMap(s,scene,p,input)
  vitals(s,p);mission(s,p,scene,input);interaction(s,p,input)
  tooltip(s,s.camp?input.hover:null)
  $('#found').hidden=!!s.camp||done(s)
  $('.blueprints').hidden=!s.camp
  const mode=input.mode
  if(!s.camp){
    const reason=shortage({resources:input.plot.nearby},ITEMS.core.cost)
    const ready=!!input.plot.pad
    const detail=reason||(!ready?'靠近街区内的空地':mode==='core'?'左键选址，右键取消':'材料已齐，选择空地')
    const label=mode==='core'?'取消选址':'扎营'
    updateHtml($('#found'),btn('build:core',thumb('core')+'<b>'+label+'</b>'+key('B')+'<small>'+detail+'</small>',ready?'available':'')+
      (mode==='core'&&ready?btn('accept',key('Enter')+' 推荐位置','accept'):''))
  }
  summary(s,s.structures.find(b=>b.id===input.selected),input.mode)
  for(const tile of document.querySelectorAll('[data-item]')){
    const id=tile.dataset.item
    tile.classList.toggle('active',input.mode===id)
    tile.classList.toggle('advised',input.task?.item===id&&!input.mode&&!input.waypoint)
    tile.classList.toggle('lacks',!!shortage(s,ITEMS[id].cost))
  }
  updateHtml($('#help'),mode&&mode!=='core'?btn('cancel',(mode==='pin'?'点击地图标记':mode==='wall'?'拖动铺墙':'点击放置，按住 Shift 连建')+'　·　右键取消'):'')
}
