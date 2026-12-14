import {ITEMS} from '../shared/catalog.js'
import {LIMIT,center} from '../sim/interaction.js'
import {DISTRICTS,bagLoad,siteDistance} from '../shared/expedition.js'
import {$,color,btn,esc,head,layout,icon,updateHtml} from './ui.js'
import {sitePoint,distance,lineStatus,lootText,home} from './guide.js'

const size=LIMIT*2+1,scale=8
const clamp=(v,n)=>Math.max(-n,Math.min(n,v))
const projection=new WeakMap()
let map,terrain
export function hitMap(e){
  const cn=e.target,rect=cn.getBoundingClientRect()
  const {x,y,span}=projection.get(cn)||{x:0,y:0,span:size}
  const coord=(c,u)=>clamp(Math.round(c+(u-.5)*span),LIMIT)
  return {x:coord(x,(e.clientX-rect.left)/rect.width),y:coord(y,(e.clientY-rect.top)/rect.height)}
}
export function pointOfInterest(s,pos){
  if(s.camp&&distance(pos,s.camp)<=2.5)return home(s)
  let site,d=1.75
  for(const t of s.sites){
    const n=siteDistance(pos,t)
    if(n<d){d=n;site=t}
  }
  return site?sitePoint(site):{...pos,name:'路标'}
}
export function streetMap(s,p,control){
  layout(head('街区地图',size+' × '+size+' 格　北朝上')+
    `<div class="atlasRow"><canvas id="atlas" width="1120" height="1120"></canvas>
    <aside><h3>${icon('RadioTower',18)} 补给线</h3>
    <p>点选地点设置路标。搜集路口的物资并带回营地，每 5 秒获得一批补给。</p>
    <div id="districts"></div>
    <div id="legend"></div>
    <div id="routeHome"></div>
    <p id="mapNote">${control.mode==='pin'?'点击地图为全队标记位置':'金点有物资，红点是感染者。白框是镜头范围。'}</p>
    </aside></div>`,'atlas')
  $('#atlas').addEventListener('pointermove',e=>{
    const t=pointOfInterest(s,hitMap(e))
    const site=t.siteId&&s.sites.find(v=>v.id===t.siteId)
    const current=s.players.find(a=>a.id===p.id)||p
    $('#mapNote').textContent=t.name+'　'+Math.round(distance(current,t))+' 格'+(site?'　'+(lootText(site.loot)||'已搜空'):'')
  })
}
function routes(s,p){
  updateHtml($('#routeHome'),s.camp?btn('routeHome',icon('Tent',16)+'标记返营路线','wide metal'):'<p>扎营后可标记返营路线。</p>')
  const options=DISTRICTS.map((d,i)=>{
    const status=lineStatus(s,p,d.name)
    const supply=lootText(d.bonus).replaceAll(' ',' +')
    return btn('district:'+i,'<b>'+d.name+'</b><span class="'+(status==='已接通'?'good':'')+'">'+status+'</span><small>'+supply+'</small>','metal')
  })
  updateHtml($('#districts'),options.join(''))
  updateHtml($('#legend'),s.players.filter(a=>a.online).map(a=>
    '<span><i style="background:'+color[a.role]+'"></i>'+esc(a.id===p.id?'自己':a.name)+'</span>').join(''))
}
function base(s){
  terrain=s.terrain
  map??=document.createElement('canvas')
  map.width=map.height=size*scale
  const g=map.getContext('2d')
  g.translate(map.width/2,map.width/2);g.scale(scale,scale)
  g.fillStyle='#303532';g.fillRect(-size/2,-size/2,size,size)
  g.fillStyle='#494c4a'
  for(const n of [-48,0,48]){
    g.fillRect(n-1.5,-size/2,3,size)
    g.fillRect(-size/2,n-1.5,size,3)
  }
  g.fillRect(8.5,-size/2,5,size)
  for(const y of [-14,8,16])g.fillRect(-25,y,50,2.5)
  g.fillStyle='#a5a08b'
  for(let y=-LIMIT;y<=LIMIT;y+=2)g.fillRect(11,y,.14,.9)
  const colors={wood:'#1e3123',stone:'#907b60',island:'#3d4b34',car:'#585556',bus:'#947a4d',apartment:'#726d64'}
  for(const t of terrain){
    g.fillStyle=colors[t.type]||'#171b19'
    g.fillRect(t.x-.54,t.y-.54,1.08,1.08)
  }
  let n=s.seed
  for(let i=0;i<18000;i++){
    n=(Math.imul(n,1664525)+1013904223)>>>0
    g.fillStyle=i%3?'#090d0d24':'#d1ccbe24'
    g.fillRect((n&65535)/65536*size-size/2,(n>>>16)/65536*size-size/2,.32+(n%4)*.1,.42)
  }
}
function render(cn,s,p,scene,input,full){
  const g=cn.getContext('2d')
  const edge=cn.width,half=edge/2,span=full?size:43,unit=edge/span
  const x=clamp(p.x,(size-span)/2),y=clamp(p.y,(size-span)/2)
  const point=t=>[half+(t.x-x)*unit,half+(t.y-y)*unit]
  const border=t=>{
    const [u,v]=point(t),k=Math.max(1,Math.max(Math.abs(u-half),Math.abs(v-half))/(half-15))
    return [half+(u-half)/k,half+(v-half)/k]
  }
  projection.set(cn,{x,y,span})
  g.drawImage(map,(x+(size-span)/2)*scale,(y+(size-span)/2)*scale,span*scale,span*scale,0,0,edge,edge)
  const dot=([u,v],r,c,rim)=>{
    g.fillStyle=c;g.beginPath();g.arc(u,v,r,0,7);g.fill()
    if(rim){g.strokeStyle=rim;g.lineWidth=3;g.stroke()}
  }
  for(const b of s.structures){
    const [u,v]=point(b),n=ITEMS[b.item].size*unit
    g.fillStyle=b.hp<b.maxHp*.35?'#ff794e':b.item==='core'?'#e4d4ac':b.item==='wall'?'#aba397':b.item==='farm'?'#858f66':'#b18d63'
    g.fillRect(u-unit/2+.5,v-unit/2+.5,n-1,n-1)
  }
  for(const t of s.sites){
    if(!bagLoad(t.loot)||(!full&&(Math.abs(t.x-x)>27||Math.abs(t.y-y)>27)))continue
    const bag=t.type==='bag'
    dot(point(sitePoint(t)),bag?9:t.district?6:full?3.3:4.3,bag?'#80f9ef':'#ffca68',bag?'#163639':null)
  }
  for(const z of s.zombies){
    const [u,v]=point(z)
    if(u<0||v<0||u>edge||v>edge)continue
    dot([u,v],z.kind===3?5:3.6,z.kind===3?'#ffcc8d':'#ff422e')
  }
  if(input.target){
    g.strokeStyle='#ffcf73';g.lineWidth=3;g.setLineDash([10,8])
    g.beginPath();g.moveTo(...point(p));g.lineTo(...point(input.target));g.stroke()
    g.setLineDash([])
    dot(border(input.target),9,'#ffcb64','#271d12')
  }
  for(const ping of s.pings)dot(border(ping),8,color[s.players.find(a=>a.id===ping.player)?.role]||'#fff','#121b1d')
  g.lineWidth=3;g.strokeStyle='#f5f0dbbe'
  g.beginPath()
  for(const q of scene.cameraBounds())g.lineTo(...point(q))
  g.closePath();g.stroke()
  g.font='bold 26px Microsoft YaHei';g.textAlign='center';g.textBaseline='middle'
  // Reserve player dots and place landmarks before optional teammate names.
  // Names that do not fit remain visible in the roster alongside the map.
  const reserved=full?s.players.filter(a=>a.online).map(a=>{
    const [u,v]=border(a)
    return {u,v,w:32,h:32}
  }):[]
  function label([u,v],text,c='#e9e5d9',optional=false){
    const w=g.measureText(text).width+12
    if(full){
      const free=(x,y)=>x>=w/2&&x<=edge-w/2&&y>=18&&y<=edge-18&&
        !reserved.some(b=>Math.abs(x-b.u)<(b.w+w)/2+4&&Math.abs(y-b.v)<b.h/2+22)
      if(!free(u,v)){
        if(optional)return
        const safe=[v-44,v+92,v-88,v+136].find(y=>free(u,y))
        if(safe!==undefined)v=safe
      }
      reserved.push({u,v,w,h:36})
    }
    g.fillStyle='#111616de';g.fillRect(u-w/2,v-18,w,36)
    g.fillStyle=c;g.fillText(text,u,v)
  }
  if(full){
    for(const d of DISTRICTS){
      const [u,v]=point(d)
      label([u,v-61],d.name,s.supplied.includes(d.name)?'#b5d894':'#ffcf73')
    }
    if(s.camp){
      const [u,v]=point(s.camp)
      label([u,v-50],'营地','#b5d894')
    }
  }else if(s.camp&&(Math.abs(x-s.camp.x)>span/2||Math.abs(y-s.camp.y)>span/2))label(border(s.camp),'营')
  for(const [d,u,v,n] of [['N',half,18,'北'],['S',half,edge-18,'南'],['W',19,half,'西'],['E',edge-19,half,'东']])
    label([u,v],n,s.approach.includes(d)?'#ff8869':'#d7d4c7')
  for(const a of s.players){
    if(!a.online||p.id===a.id)continue
    dot(border(a),10,color[a.role],'#111618')
    if(full&&distance(p,a)>6){
      const [u,v]=border(a)
      label([u,v-40],a.name,color[a.role],true)
    }
  }
  dot(point(p),15,'#111618','#111618')
  dot(point(p),11,color[p.role],'#fff')
}
export function paintMap(s,scene,p,input){
  if(terrain!==s.terrain)base(s)
  render($('#map'),s,p,scene,input,false)
  const atlas=$('#atlas')
  if(atlas){render(atlas,s,p,scene,input,true);routes(s,p)}
}
function towerHeight(b){
  if(b.item==='wall')return 1.45+b.level*.068
  return ({core:2.3,relay:.98,house:1.82,plant:1.5,farm:.5,mill:1.05,quarry:1.05,clinic:1.18})[b.item]||2.46
}
function marker(g,scene,p,target,input){
  const t=scene.project(target.x,target.y,target.home?2.2:.65)
  const anchor=scene.project(target.x,target.y,.05)
  const label=target.name+'   '+Math.ceil(distance(p,target))+' 格'
  g.font='bold 13px Microsoft YaHei';g.textAlign='center'
  const w=g.measureText(label).width+22
  const mini=Math.max(110,Math.min(innerWidth*.124,innerHeight*.19,205))
  const ceiling=t.x<326?173:101
  const floor=innerHeight-(t.x<mini+w/2+24?mini+85:130)
  const x=Math.max(w/2+10,Math.min(innerWidth-10-w/2,t.x))
  const y=Math.max(ceiling,Math.min(floor,t.y-31))
  const c=input.warning?'#ff886b':'#ffcd72'
  const edge=Math.hypot(x-t.x,y+31-t.y)>4
  g.strokeStyle=c;g.lineWidth=2
  g.beginPath();g.ellipse(anchor.x,anchor.y,20,10,0,0,Math.PI*2);g.stroke()
  g.save()
  g.translate(x,y+9)
  if(edge)g.rotate(Math.atan2(anchor.y-y,anchor.x-x)-Math.PI/2)
  g.beginPath();g.moveTo(0,14);g.lineTo(-7,3);g.lineTo(0,5);g.lineTo(7,3);g.closePath()
  g.fillStyle=c;g.strokeStyle='#1a1917';g.stroke();g.fill();g.restore()
  g.fillStyle='#111719ed';g.fillRect(x-w/2,y-13,w,25)
  g.fillStyle=c;g.fillText(label,x,y+4)
}
function characters(s,g,scene,own){
  g.textAlign='center';g.font='bold 12px Microsoft YaHei'
  const occupied=[]
  const actors=[...s.players].sort((a,b)=>Number(b.id===own)-Number(a.id===own))
  for(const a of actors){
    if(!a.online)continue
    const pos=scene.playerPosition(a.id)||a
    const {x,y}=scene.project(pos.x,pos.y,.66)
    const tint=color[a.role]
    const label=a.down?'倒地':a.id===own?'我':a.name
    const w=g.measureText(label).width+12
    let top=y-27
    while(occupied.some(b=>Math.abs(x-b.x)<(w+b.w)/2+2&&Math.abs(top-b.top)<21))top-=22
    occupied.push({x,w,top})
    g.fillStyle='#0e1214d9';g.fillRect(x-w/2,top,w,20)
    g.fillStyle=tint;g.fillText(label,x,top+14)
    g.beginPath();g.moveTo(x-4,top+20);g.lineTo(x+4,top+20);g.lineTo(x,top+25);g.fill()
    if(a.action){
      g.fillRect(x-w/2,top+18,w*(1-a.action.left/a.action.duration),2)
    }
  }
}
function plots(g,scene,input){
  const pads=input.mode==='core'&&input.plot?.pad?[input.plot.pad]:input.task?.pads
  if(!pads)return
  for(const {x,y,size=1} of pads){
    const end=size-.55
    g.beginPath()
    for(const [dx,dy] of [[-.45,-.45],[end,-.45],[end,end],[-.45,end]]){
      const p=scene.project(x+dx,y+dy,.1)
      g.lineTo(p.x,p.y)
    }
    g.closePath()
    g.fillStyle='#ffae4a52';g.fill()
    g.lineWidth=2.5;g.strokeStyle='#ffcb75';g.setLineDash([7,4]);g.stroke();g.setLineDash([])
    if(size===3){
      const c=scene.project(x+1,y+1,.12)
      g.fillStyle='#191c1bed';g.fillRect(c.x-38,c.y-13,76,26)
      g.textAlign='center';g.fillStyle='#ffcd77';g.font='bold 13px Microsoft YaHei'
      g.fillText('推荐营地',c.x,c.y+4)
    }
  }
}
export function overlays(s,scene,input,own){
  const cn=$('#overlays')
  const ratio=Math.min(devicePixelRatio,1.6)
  if(cn.width!==Math.floor(innerWidth*ratio)||cn.height!==Math.floor(innerHeight*ratio)){
    cn.width=innerWidth*ratio;cn.height=innerHeight*ratio
  }
  const g=cn.getContext('2d')
  g.setTransform(ratio,0,0,ratio,0,0)
  g.clearRect(0,0,innerWidth,innerHeight)
  const me=s.players.find(p=>p.id===own)
  if(!input.selected&&!input.waypoint&&(!input.mode||input.mode==='core'||input.mode===input.task?.item))plots(g,scene,input)
  characters(s,g,scene,own)
  if(input.site&&!input.mode&&!me.down){
    const t=sitePoint(input.site)
    const pos=scene.project(t.x,t.y,.08)
    g.strokeStyle='#ffcf73';g.lineWidth=2
    g.beginPath();g.ellipse(pos.x,pos.y,19,9,0,0,Math.PI*2);g.stroke()
  }
  if(input.target&&!input.target.build&&!input.mode&&!me.action&&(!input.site||input.target.siteId!==input.site.id))
    marker(g,scene,me,input.target,input)
  for(const b of s.structures){
    if(b.hp>=b.maxHp&&b.active&&b.id!==input.selected)continue
    const c=center(b),pos=scene.project(c.x,c.y,towerHeight(b))
    const x=Math.round(pos.x),y=Math.round(pos.y)
    const w=b.item==='core'?65:b.item==='wall'?25:42
    const percent=Math.max(0,b.hp/b.maxHp)
    if(percent<1||b.id===input.selected){
      g.fillStyle='#070807dd';g.fillRect(x-w*.5-1,y-3,w+2,6)
      g.fillStyle=percent<.33?'#f04f34':percent<.65?'#eea440':'#9cce80'
      g.fillRect(x-w*.5,y-2,w*percent,4)
    }
    if(!b.active){
      g.fillStyle='#612919';g.fillRect(x-8,y-23,16,16)
      g.fillStyle='#fdca87';g.font='bold 14px Arial';g.textAlign='center';g.fillText('!',x,y-10)
    }
  }
  for(const p of [...s.activity,...s.pings]){
    if(p.label&&own===p.player)continue
    const player=s.players.find(a=>a.id===p.player)
    if(!player)continue
    const tint=color[player.role]
    const {x,y}=scene.project(p.x,p.y,1.6)
    const pt=scene.project(p.x,p.y,.05)
    g.globalAlpha=Math.min(1,p.life*3)
    g.strokeStyle=tint;g.lineWidth=2
    g.beginPath();g.ellipse(pt.x,pt.y,p.label?13:20,p.label?7:10,0,0,Math.PI*2);g.stroke()
    g.textAlign='center';g.font='bold 13px Microsoft YaHei'
    const line=player.name+(p.label?' · '+p.label:'')
    const w=g.measureText(line).width+16
    g.fillStyle='#141715e8';g.fillRect(x-w/2,y-18,w,25)
    g.fillStyle=tint;g.fillText(line,x,y)
    g.globalAlpha=1
  }
}
