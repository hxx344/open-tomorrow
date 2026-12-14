import {createScene} from './scene/index.js'
import {lobby,choose,saves,handbook,conclusion,pauseScreen,shareScreen,done} from './lobby.js'
import {$,hide,layout,head,toast,btn,pref,listenButton} from './ui.js'
import {order,news,mountHud,updateHud,feedback,focusPoint} from './hud.js'
import {center,placementError,incomeFor,costFor} from '../sim/interaction.js'
import {ITEMS} from '../shared/catalog.js'
import {decodeTick} from '../shared/wire.js'
import {hitMap} from './map.js'
import {wake,hasSound,toggle,ambient,sound} from './sound.js'

const canvas=$('#view'),keys=new Set()
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')
let ws,scene,state,own,room,hosts=[],panel='',back='',pending,retry,retries=0,stored=0
let pointer=null,drag=null,lay=null,front=0,lastTrouble=0
const control={mode:null,selected:null,hover:null}
const me=()=>state?.players.find(p=>p.id===own)
const chat=()=>!!state&&!$('#talk').hidden
const existing=id=>pref.get('saves',[]).find(g=>g.room===id)
const selected=()=>state.structures.find(b=>b.id===control.selected)
const send=d=>{if(ws?.readyState===1)ws.send(JSON.stringify(d))}
const act=(type,args={})=>send({type,...args})
function keep(){
  if(!me()||!pending)return
  const {wave,day,hour,phase}=state
  const save={room,name:me().name,key:pending.key,wave,day,hour,phase,date:new Date().toLocaleDateString('zh-CN')}
  pref.set('saves',[save,...pref.get('saves',[]).filter(e=>e.room!==room)])
  stored=Date.now()
}
function stop(){
  keys.clear()
  drag=null;lay=null;pointer=null
  control.hover=null
}
function cancel(){
  control.mode=null;control.selected=null
  if(scene){
    scene.preview(null,0,0,false);scene.select(null)
    feedback('')
  }
  lay=null
}
function leave(){
  keep();stop();cancel()
  clearTimeout(retry);retries=0
  ws?.close();ws=null;own=null;state=null;pending=null;panel='';back='';room=null
  scene?.dispose();scene=null;ambient(null)
  layout('');hide('#hud',true);hide('#view',true);hide('#start',false)
  $('#hud').innerHTML=''
  lobby(hasSound())
}
function fail(msg){leave();toast(msg,true)}
function welcome(d,resume) {
  own=d.id;state=d.state;hosts=d.hosts;room=d.room;retries=0;front=0
  pending={type:'join',room,key:pending.key,resume:true}
  keep()
  layout('');panel='';back=''
  hide('#start',true);hide('#view',false);hide('#hud',false)
  mountHud(room)
  try{
    scene??=createScene(canvas)
    scene.update(state,own,0)
  }catch(e){
    console.error(e)
    return fail('无法初始化战场。请使用已启用 WebGL 2 和硬件加速的 Chrome 或 Edge。')
  }
  if(done(state))open('outcome')
  else if(resume)toast('已恢复联防连接')
  else {news('指挥部',state.log.at(-1));sound('enter')}
  if(location.search)history.replaceState({},'',location.pathname)
}
function tick(d) {
  const last=state.log.at(-1),phase=state.phase
  Object.assign(state,d.state)
  if(last!==state.log.at(-1))news('战报',state.log.at(-1),state.phase==='warning')
  if(phase!==state.phase){
    front=0
    sound(state.phase)
    if(done(state)){
      stop();cancel();back='';keep();open('outcome')
    }
  }
  if(control.selected&&!selected())cancel()
  if(panel==='pause')$('#pausehint').textContent=state.paused?'战局暂停，等待指挥官返回。':'同伴仍在活动，时间继续流逝。'
  if(panel==='share'&&d.state.players)shareScreen(room,hosts,state)
  if(Date.now()-stored>15000)keep()
}
function connect(data,resume=false){
  pending=data
  panel='connecting'
  layout(head(resume?'正在恢复战局':'正在进入旧客运站')+'<p>正在连接主机，装载街区与营地。</p>','compact')
  const client=ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play')
  client.binaryType='arraybuffer'
  const timeout=setTimeout(()=>{if(ws===client&&panel==='connecting')client.close()},12000)
  client.onopen=()=>send(data)
  client.onmessage=e=>{
    if(client!==ws)return
    const d=typeof e.data==='string'?JSON.parse(e.data):decodeTick(new Uint8Array(e.data))
    if(d.type==='error')return fail(d.message)
    if(d.type==='welcome'){clearTimeout(timeout);return welcome(d,resume)}
    if(!state)return
    if(d.type==='chat')return news(d.name,d.text,false,state.players.find(p=>p.name===d.name)?.role)
    if(d.type==='tick')return tick(d)
    if(d.type==='result'){
      const wall=d.action==='build'&&d.item==='wall'
      if(d.message&&(!d.ok||!wall))toast(d.message,!d.ok)
      if(!wall||!d.ok||!lay)sound(d.ok?d.action:'warn')
    }
  }
  client.onclose=()=>{
    clearTimeout(timeout)
    if(client!==ws)return
    if(state&&retries++<6){
      stop();cancel();ambient(null);panel='connecting'
      layout(head('联防中断')+'<p>正在重新连接原主机…</p>','compact')
      retry=setTimeout(()=>connect(pending,true),Math.min(4000,800*retries))
    }else fail('连接主机失败。请检查房主是否已启动游戏。')
  }
}
function open(name,code){
  if(state){
    stop()
    hide('#talk',true)
    if(name==='pause'&&panel!=='pause')act('pause',{value:true})
  }
  if(panel==='pause'&&['manual','share'].includes(name))back='pause'
  panel=name
  if(name==='manual')handbook()
  if(name==='new'||name==='join')choose(name==='join',code)
  if(name==='saved')saves()
  if(name==='pause')pauseScreen(room,state,hasSound())
  if(name==='share')shareScreen(room,hosts,state)
  if(name==='outcome')conclusion(state)
}
function close(){
  if(panel==='connecting')return leave()
  if(back){panel=back;back='';pauseScreen(room,state,hasSound());return}
  if(panel==='pause')act('pause',{value:false})
  panel='';layout('')
  if(!state&&location.search)history.replaceState({},'',location.pathname)
}
function focus(b){
  const c=center(b)
  scene.focus(c.x,c.y);cancel();control.selected=b.id
}
function handle(what,arg){
  wake()
  if(what==='volume'){
    toggle();sound('click')
    if(panel==='pause')pauseScreen(room,state,hasSound())
    if(!state)lobby(hasSound())
    return
  }
  if(what==='fullscreen'){
    const op=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
    op?.catch(()=>toast('此浏览器不支持自动全屏，可使用 F11。'))
    return
  }
  if(what==='close')return close()
  if(what==='cancel')return cancel()
  if(what==='resume'){
    const s=existing(arg)
    if(s)return connect({type:'join',room:s.room,key:s.key,resume:true})
  }
  if(['new','join','saved','manual','share','pause','outcome'].includes(what)){
    sound('click');return panel===what?close():open(what)
  }
  if(!state||!scene||panel==='connecting')return
  if(what==='copy'){
    const input=$('#invite'+arg)
    input.select()
    const fallback=()=>toast(document.execCommand('copy')?'已复制邀请链接':'请按 Ctrl+C 复制')
    if(navigator.clipboard)navigator.clipboard.writeText(input.value).then(()=>toast('已复制邀请链接')).catch(fallback)
    else fallback()
  }
  if(what==='leave')return leave()
  if(what==='again'){
    const data={type:'create',seed:state.seed,daySeconds:state.daySeconds,name:me().name,key:randomKey()}
    leave();connect(data);return
  }
  if(what==='chat'){stop();hide('#talk',false);$('#talk input').focus()}
  if(what==='plus'||what==='minus')scene.zoom(what==='plus'?1:-1)
  if(what==='home'){cancel();scene.home()}
  if(what==='front'){
    const side=state.approach[front++%state.approach.length]
    scene.focus(...focusPoint(side))
  }
  if(what==='trouble'){
    const list=state.structures.filter(b=>b.hp<b.maxHp||!b.active)
    if(list.length)focus(list[lastTrouble++%list.length])
    else focus(state.structures[0])
  }
  if(what==='save'){act('save');keep()}
  if(done(state))return
  if(['ready','boost'].includes(what))act(what)
  if(what==='pin'||what==='build'){
    const item=what==='pin'?'pin':arg,already=control.mode===item
    cancel()
    if(!already)control.mode=item
    sound('click')
  }
  if(['upgrade','repair'].includes(what)&&selected())act(what,{id:control.selected})
  if(what==='demolish'&&selected()){
    const b=selected()
    const c=costFor(state,{id:b.id,type:'demolish'})
    panel='demolish';stop()
    layout(head('拆除'+ITEMS[b.item].name)+'<p>将回收 '+(c.gold||0)+' 物资、'+(c.wood||0)+' 木材和 '+(c.stone||0)+' 废料。拆除会影响全体指挥官。</p>'+
      btn('confirm:'+b.id,'确认拆除','wide gold')+btn('close','保留建筑','wide metal'),'compact')
  }
  if(what==='confirm'&&panel==='demolish'){act('demolish',{id:arg});cancel();close()}
}
listenButton(handle)
document.addEventListener('submit',e=>{
  e.preventDefault()
  const f=e.target,d=Object.fromEntries(new FormData(f))
  if(f.id==='talk'){
    if(d.text.trim())act('chat',{text:d.text})
    f.reset();f.hidden=true;return
  }
  if(f.id!=='choose')return
  wake();pref.set('name',d.name.trim())
  const code=d.room?.trim().toUpperCase()
  if(!code)pref.set('difficulty',Number(d.length))
  connect({type:code?'join':'create',room:code,name:d.name.trim(),key:existing(code)?.key||randomKey(),seed:Number(d.seed),daySeconds:Number(d.length)})
})
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='Escape'){
    if(panel)close()
    else if($('#stores')?.open)$('#stores').open=false
    else if(chat())hide('#talk',true)
    else if(control.mode||control.selected)cancel()
    else if(state)open('pause')
    return
  }
  if(!scene||chat()||panel||e.repeat)return
  if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
  keys.add(e.code)
  const what={Space:'home',KeyG:'pin',KeyH:'manual',Enter:'chat',Equal:'plus',Minus:'minus'}[e.code]
  if(what)handle(what)
  else if (/^Digit[0-9]$/.test(e.code)) handle('build',order[(+e.code.at(-1)||10)-1])
  else if (e.code==='KeyQ') handle('build','clinic')
})
document.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('pointerover',e=>{control.hover=e.target.closest('[data-item]')?.dataset.item})
document.addEventListener('pointerout',e=>{if(e.target.closest('[data-item]'))control.hover=null})
window.addEventListener('blur',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();ambient(null)}})
window.addEventListener('pagehide',()=>{keep();ws?.close()})
document.addEventListener('contextmenu',e=>{if(state)e.preventDefault()})
document.addEventListener('pointerdown',e=>{
  if(!state||panel)return
  if(!e.target.closest('#stores'))$('#stores').open=false
  if(e.target.id!=='map')return
  const pos=hitMap(e)
  if(control.mode==='pin'){act('ping',pos);cancel()}
  else scene.focus(pos.x,pos.y)
})
canvas.addEventListener('wheel',e=>{if(scene&&!panel){e.preventDefault();scene.zoom(-Math.sign(e.deltaY))}},{passive:false})
function at(e){
  const p=scene.pickGround(e.clientX,e.clientY)
  const n=((ITEMS[control.mode]?.size||1)-1)/2
  return {x:Math.round(p.x-n),y:Math.round(p.y-n)}
}
function place(pos,quiet=false){
  const item=control.mode
  if(item==='pin'){act('ping',pos);return true}
  const msg=placementError(state,item,pos.x,pos.y)
  if(msg){if(!quiet)toast(msg,true);return false}
  act('build',{item,...pos})
  return true
}
function dragWall(to){
  let {x,y}=lay.pos
  if(Math.abs(to.x-x)+Math.abs(to.y-y)>12)return
  while(x!==to.x||y!==to.y){
    if(Math.abs(x-to.x)>=Math.abs(y-to.y))x+=Math.sign(to.x-x)
    else y+=Math.sign(to.y-y)
    if(!lay.seen.has(x+','+y)){place({x,y},true);lay.seen.add(x+','+y)}
  }
  lay.pos={x,y}
}
canvas.addEventListener('pointermove',e=>{
  pointer=e
  if(drag&&e.pointerId===drag.id){
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY
    if(Math.abs(dx)+Math.abs(dy)>1){
      scene.pan(dx,dy);drag.moved=true;drag.x=e.clientX;drag.y=e.clientY
    }
  }else if(lay&&e.pointerId===lay.id)dragWall(at(e))
})
canvas.addEventListener('pointerleave',()=>{pointer=null})
canvas.addEventListener('pointerdown',e=>{
  if(!scene||panel)return
  if(chat()){hide('#talk',true);return}
  pointer=e
  if(e.button===1||e.button===2||(!control.mode&&e.pointerType==='touch')){
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,touch:e.pointerType==='touch'}
    return
  }
  if(e.button!==0)return
  const pos=at(e)
  if(control.mode){
    if(control.mode==='wall'){
      canvas.setPointerCapture(e.pointerId)
      lay={id:e.pointerId,pos,seen:new Set([pos.x+','+pos.y])}
      place(pos);return
    }
    if(place(pos)&&(!e.shiftKey||control.mode==='pin'))cancel()
  }else pick(e)
})
function pick(e){
  const pos=at(e)
  const b=state.structures.find(b=>b.x<=pos.x&&b.y<=pos.y&&b.x+ITEMS[b.item].size>pos.x&&b.y+ITEMS[b.item].size>pos.y)
  control.selected=scene.pickBuilding(e.clientX,e.clientY)??b?.id??null
  if(control.selected)sound('click')
}
canvas.addEventListener('pointerup',e=>{
  if(drag&&!drag.moved){if(drag.touch)pick(e);else cancel()}
  drag=null;lay=null
})
canvas.addEventListener('pointercancel',()=>{drag=null;lay=null})
function navigate(dt){
  if(panel||chat())return
  const has=(a,b)=>Number(keys.has(a)||keys.has(b))
  const x=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')
  const y=has('KeyS','ArrowDown')-has('KeyW','ArrowUp')
  if(x||y)scene.pan(x*dt*670,y*dt*670)
}
function preview(){
  const item=control.mode
  scene.select(selected())
  if(!item||!pointer||panel||drag){scene.preview(null,0,0,false);feedback('');return}
  const {x,y}=at(pointer)
  if(item==='pin'){feedback('标记位置','',pointer.clientX,pointer.clientY);return}
  const why=placementError(state,item,x,y)
  scene.preview(item,x,y,!why)
  const income=incomeFor(state,item,x,y)
  const gain=item==='mill'?' · 木材 +'+(income.wood||0):item==='quarry'?' · 废料 +'+(income.stone||0):''
  feedback(ITEMS[item].name+gain,why,pointer.clientX,pointer.clientY)
}
let prev=performance.now(),lastAudio=0
function frame(now){
  const dt=(now-prev)/1000
  prev=now
  if(state&&scene&&panel!=='connecting'&&!document.hidden){
    navigate(Math.min(.1,dt));preview()
    scene.update(state,own,state.paused?0:dt)
    updateHud(state,me(),scene,now,control)
    if(now>lastAudio+100){ambient(state);lastAudio=now}
  }
  requestAnimationFrame(frame)
}
lobby(hasSound())
const invite=new URLSearchParams(location.search).get('room')?.toUpperCase()
if(invite&&/^[A-Z2-9]{6}$/.test(invite))open('join',invite)
requestAnimationFrame(frame)
