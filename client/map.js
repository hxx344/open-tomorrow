import {ITEMS} from '../shared/catalog.js'
import {EAST_GAPS} from '../shared/depot.js'
import {LIMIT,center} from '../sim/interaction.js'
import {$,color} from './ui.js'

// North up. The view polygon carries camera heading and zoom.
const edge=416,half=edge/2,f=edge/(LIMIT*2+1)
const sides={N:[0,-22],E:[22,0],S:[0,22],W:[-22,0]}
const point=(x,y)=>[half+x*f,half+y*f]
let map,terrain
export function hitMap(e){
  const rect=$('#map').getBoundingClientRect()
  const grid=u=>Math.max(-LIMIT,Math.min(LIMIT,Math.round((u*edge-half)/f)))
  return {x:grid((e.clientX-rect.left)/rect.width),y:grid((e.clientY-rect.top)/rect.height)}
}
function base(s){
  map=document.createElement('canvas')
  map.width=map.height=edge;terrain=s.terrain
  const g=map.getContext('2d')
  g.translate(half,half);g.scale(f,f)
  g.fillStyle='#333634'
  g.fillRect(-24.5,-24.5,49,49)
  g.fillStyle='#515251'
  for(const x of [-16.5,-.5,8,21])g.fillRect(x,-25,x===8?6.5:2.2,50)
  for(const y of [-14,-1,8,16])g.fillRect(-25,y,50,2.5)
  g.fillStyle='#a5a08b'
  for(let y=-24;y<=24;y+=2)g.fillRect(11,y,.11,.9)
  const colors={water:'#24373d',wood:'#243329',stone:'#907b60',island:'#3d4b34',car:'#343435',bus:'#947a4d',apartment:'#6f6a60'}
  for(const t of s.terrain){
    g.fillStyle=colors[t.type]||'#171b19'
    g.fillRect(t.x-.54,t.y-.54,1.08,1.08)
  }
  let n=s.seed
  for(let i=0;i<3600;i++){
    n=(Math.imul(n,1664525)+1013904223)>>>0
    g.fillStyle=i%3?'#090d0d24':'#d1ccbe24'
    g.fillRect((n&65535)/65536*49-24.5,(n>>>16)/65536*49-24.5,.32+(n%4)*.1,.42)
  }
}
export function paintMap(s,scene){
  const g=$('#map').getContext('2d')
  if(terrain!==s.terrain)base(s)
  g.drawImage(map,0,0)
  const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(...point(x,y),r,0,7);g.fill()}
  for(const b of s.structures){
    const [x,y]=point(b.x-.5,b.y-.5)
    const n=ITEMS[b.item].size*f
    g.fillStyle=b.hp<b.maxHp*.35?'#ff794e':b.item==='core'?'#e4d4ac':b.item==='wall'?'#aba397':b.item==='farm'?'#858f66':'#b18d63'
    g.fillRect(x+.4,y+.4,n-.8,n-.8)
  }
  for(const z of s.zombies)dot(z.x,z.y,z.kind===3?5:3.65,z.kind===3?'#ffcc8d':'#ff402e')
  for(const ping of s.pings)dot(ping.x,ping.y,8,color[s.players.find(p=>p.id===ping.player)?.role]||'#fff')
  g.lineWidth=3
  g.strokeStyle='#f5f0db'
  g.beginPath()
  for(const q of scene.cameraBounds())g.lineTo(...point(q.x,q.y))
  g.closePath();g.stroke()
  const names={N:'北',S:'南',E:'东',W:'西'}
  g.font='bold 24px Microsoft YaHei';g.textAlign='center';g.textBaseline='middle'
  for(const [d,xy] of Object.entries(sides)){
    const hot=s.approach.includes(d)
    const [x,y]=point(...xy)
    g.fillStyle='#111313b0';g.fillRect(x-15,y-15,30,30)
    g.fillStyle=hot?'#ff8869':'#d7d4c7'
    g.fillText(names[d],x,y+1)
  }
}
function towerHeight(b){
  if(b.item==='wall')return 1.45+b.level*.068
  return ({core:2.3,relay:.98,house:1.82,plant:1.5,farm:.5,mill:1.05,quarry:1.05,clinic:1.18})[b.item]||2.46
}
function gaps(s,g,scene){
  if(s.wave!==1||!['build','warning'].includes(s.phase))return
  for(const {x,y} of EAST_GAPS){
    if(s.structures.some(b=>x>=b.x&&y>=b.y&&x<b.x+ITEMS[b.item].size&&y<b.y+ITEMS[b.item].size))continue
    g.beginPath()
    for(const [dx,dy] of [[-.45,-.45],[.45,-.45],[.45,.45],[-.45,.45]]){
      const p=scene.project(x+dx,y+dy,.05)
      g.lineTo(p.x,p.y)
    }
    g.closePath()
    g.fillStyle='#ffab4520';g.fill()
    g.lineWidth=1.7;g.strokeStyle='#ffbd65c4';g.setLineDash([6,5]);g.stroke();g.setLineDash([])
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
  if(!input.selected&&(!input.mode||input.mode==='wall'))gaps(s,g,scene)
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
