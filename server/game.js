import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { join, extname } from 'node:path'
import { readFileSync, readdirSync } from 'node:fs'
import { randomInt, randomBytes, createHash } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { createWorld,addPlayer,applyAction,step,snapshot,setOnline } from '../sim/index.js'
import { halt } from '../sim/expedition.js'
import { encodeTick } from '../shared/wire.js'
import { storage, ROOM_ID, SCENARIO, DEFAULT_SAVES, IncompatibleSave } from './storage.js'

const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'}
const send=(ws,data)=>{if(ws.readyState===1) ws.send(JSON.stringify(data))}
const text=(v,limit)=>typeof v==='string'?Array.from(v.replace(/[\x00-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,limit).join(''):''
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newId=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
const digest=(code,key)=>createHash('sha256').update(code+':'+key).digest('hex')
const serverTick=50
const updateTime=1000/10

export function lanHosts(){
  return Object.values(networkInterfaces()).flat().filter(v=>v.family==='IPv4'&&!v.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(v.address)).map(v=>v.address)
}
export function gameServer({directory=DEFAULT_SAVES,staticDir='dist',host='0.0.0.0',port=17835}={}) {
  const disk=storage(directory)
  const files=new Map()
  if(staticDir) for (const name of readdirSync(staticDir)) {
    if (types[extname(name)]) files.set('/'+name,readFileSync(join(staticDir,name)))
  }
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0].replace(/^\/$/,'/index.html')
    if(path==='/health') {res.writeHead(200,{'Content-Type':'text/plain','X-Game-Scenario':SCENARIO});res.end('open-tomorrow');return}
    const body=files.get(path)
    if(!body||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':types[extname(path)],'Content-Length':body.length,
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; frame-ancestors 'none'"})
    res.end(body)
  })
  const rooms=new Map()
  const wss=new WebSocketServer({noServer:true,maxPayload:2048})
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/play'||wss.clients.size>=64) return socket.destroy()
    if(req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)) return socket.destroy()
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
  })
  const broadcast=(room,data)=>{for (const c of room.clients.values()) send(c,data)}
  function persist(r) {
    try {disk.save(r.id,r);r.failed=false;return true}
    catch(e){ console.error('存档写入失败',r.id,e.message); r.failed=true
      broadcast(r,{type:'result',ok:false,message:'存档写入失败，请检查硬盘空间和写入权限。'});return false }
  }
  function leave(ws){
    const r=ws.room
    if(!r || r.clients.get(ws.id)!==ws) return
    r.clients.delete(ws.id)
    setOnline(r.world,ws.id,false)
    ws.room=null
    if(persist(r)&&!r.clients.size) rooms.delete(r.id)
  }
  function enter(ws,d) {
    if(typeof d.key!=='string'|| !/^[0-9a-f]{48}$/.test(d.key)) return '本机指挥席凭据不可用，请重新进入'
    let code=d.room,room,justCreated=false
    if(d.type==='create'){
      do {code=newId()} while(rooms.has(code)||disk.exists(code))
      const seed=Number.isInteger(d.seed)&&d.seed>0?d.seed>>>0:randomInt(1,0xffffffff)
      const day=[75,150,240].includes(d.daySeconds)?d.daySeconds:150
      room={world:createWorld(seed,day),members:{}}
      justCreated=true
    } else {
      if(typeof code!=='string'||!ROOM_ID.test(code))return '请输入 6 位房间号'
      try {room=rooms.get(code) || disk.load(code)}
      catch(e){if(e instanceof IncompatibleSave)return e.message;throw e}
      if(!room) return '找不到这间房，请检查房间号和主机地址'
    }
    if(!room.clients) {
      if(rooms.size>=16) return '运行中的房间过多，请稍候再试'
      room.id=code;room.clients=new Map()
      room.terrain=room.world.terrain
      room.sites=room.world.sites
      for(const id of Object.keys(room.world.players))setOnline(room.world,id,false)
    }
    const key=digest(code,d.key)
    let id=Object.keys(room.members).find(id=>room.members[id]===key)
    if(!id){
      if(d.resume) return '本机没有这个战局的记录，请重新加入房间'
      if(Object.keys(room.members).length>=4) return '四个指挥席位已满，请用原来的浏览器继续'
      id='p'+randomBytes(5).toString('hex')
      const i=Object.keys(room.members).length
      const role=['brass','jade','blue','red'][i]
      const name=text(d.name,10)||('指挥官 '+(i+1))
      addPlayer(room.world,id,name,role)
      room.members[id]=key
      if(!persist(room)){delete room.members[id];delete room.world.players[id];return '无法保存房间，请检查存档目录'}
    }
    const old=room.clients.get(id)
    if(old){send(old,{type:'error',message:'已在其他标签页继续游戏'});old.close(4000)}
    room.clients.set(id,ws);ws.room=room;ws.id=id;ws.paused=false
    setOnline(room.world,id,true)
    rooms.set(code,room)
    send(ws,{type:'welcome',id,room:code,created:justCreated,hosts:host==='0.0.0.0'?lanHosts():[],state:snapshot(room.world)})
    return null
  }
  wss.on('connection',ws=>{
    ws.last=Date.now();ws.alive=true;ws.remaining=90
    ws.on('pong',()=>ws.alive=true)
    ws.on('error',()=>ws.terminate())
    ws.on('close',()=>leave(ws))
    ws.on('message',buf=>{
      const now=Date.now()
      ws.remaining=Math.min(90,ws.remaining+(now-ws.last)*0.045)
      ws.last=now
      if(ws.remaining<1)return
      ws.remaining--
      let d
      try {d=JSON.parse(buf.toString())} catch {return}
      if(!d || typeof d.type!=='string')return
      const r=ws.room
      try{
        if(!r){
          if(!['join','create'].includes(d.type))return
          const message=enter(ws,d)
          if(message){send(ws,{type:'error',message});ws.close(4001)}
          return
        }
        if(r.clients.get(ws.id)!==ws)return
        const p=r.world.players[ws.id]
        if(d.type==='pause'){
          ws.paused=Boolean(d.value)
          if(ws.paused)halt(p)
        } else if(d.type==='save') {
          if(!ws.savedAt||now-ws.savedAt>1500){
            ws.savedAt=now
            if(persist(r))send(ws,{type:'result',ok:true,message:'进度已保存到主机'})
          }
        } else if(d.type==='chat'){
          const line=text(d.text,64)
          if(line&&(!ws.spokeAt||now-ws.spokeAt>=500)){
            ws.spokeAt=now
            broadcast(r,{type:'chat',name:p.name,text:line})
          }
        } else if(!ws.paused && d.type==='move'){
          applyAction(r.world,ws.id,{type:'move',x:d.x,y:d.y,run:d.run===true})
        } else if(!ws.paused && ['build','repair','upgrade','demolish','ready','boost','ping','gather','clear','drop'].includes(d.type)){
          const action={type:d.type,x:d.x,y:d.y,item:typeof d.item==='string'?d.item:'',id:typeof d.id==='string'||Number.isInteger(d.id)?d.id:''}
          if(d.siteId!==undefined)action.siteId=typeof d.siteId==='string'?d.siteId:''
          if(['ping','build'].includes(d.type)&&(!Number.isFinite(d.x)||!Number.isFinite(d.y)))return
          const result=applyAction(r.world,ws.id,action)
          if(result)send(ws,{type:'result',action:d.type,item:action.item,...result})
        }
      }catch(e){
        console.error('房间操作失败',e)
        if(r)send(ws,{type:'result',ok:false,message:'操作未完成，请稍后再试'})
        else {send(ws,{type:'error',message:'无法读取存档，请检查主机控制台'});ws.close(4002)}
      }
    })
  })
  // Reliable WebSockets allow unchanged top-level fields to be skipped. A client
  // whose send queue grows is given a full frame when it catches up.
  function publish(r){
    // Sites and terrain are replaced on changes, never modified in place.
    // Skip even the copy/JSON step on unchanged map frames.
    const state=snapshot(r.world,{terrain:r.terrain!==r.world.terrain,sites:r.sites!==r.world.sites})
    r.terrain=r.world.terrain
    r.sites=r.world.sites
    state.paused=r.paused
    const prev=r.cache||{},next={},parts=[]
    for(const [k,v] of Object.entries(state)){
      if(k==='zombies')continue
      const s=JSON.stringify(v)
      next[k]=s
      if(s!==prev[k])parts.push(JSON.stringify(k)+':'+s)
    }
    r.cache=next
    const frame=encodeTick('{'+parts.join(',')+'}',state.zombies)
    for (const ws of r.clients.values()){
      if(ws.readyState!==1)continue
      if(ws.bufferedAmount>131072){ws.dirty=true;continue}
      if(ws.dirty){send(ws,{type:'tick',state:{...state,terrain:r.terrain,sites:r.sites}});ws.dirty=false}
      else if(parts.length||(!r.paused&&state.zombies.length))ws.send(frame)
    }
  }
  let stamp=performance.now(),lag=0,frameTime=0
  const tick=setInterval(()=>{
    const now=performance.now()
    lag+=Math.min(250,now-stamp);stamp=now
    while(lag>=serverTick){
      lag-=serverTick;frameTime+=serverTick
      for (const r of rooms.values()){
        if(!r.clients.size)continue
        r.paused=Array.from(r.clients.values()).every(c=>c.paused)
        if(!r.paused)step(r.world,serverTick/1000)
        if(frameTime>=updateTime)publish(r)
      }
      if(frameTime>=updateTime)frameTime-=updateTime
    }
  },20)
  const saveTimer=setInterval(()=>{
    for (const r of rooms.values()) if(persist(r)&&!r.clients.size)rooms.delete(r.id)
    for(const ws of wss.clients){
      if(!ws.alive||!ws.room){ws.terminate();continue}
      ws.alive=false
      ws.ping()
    }
  },15000)
  return {
    start:()=>new Promise((resolve,reject)=>{
      server.once('error',reject)
      server.listen(port,host,()=>resolve(server.address().port))
    }),
    stop:async()=>{
      clearInterval(tick);clearInterval(saveTimer)
      for(const ws of wss.clients){leave(ws);ws.terminate()}
      wss.close()
      let failed=false
      for (const r of rooms.values())if(!persist(r))failed=true
      if(server.listening) await new Promise(resolve=>server.close(resolve))
      if(failed)throw new Error('世界保存失败，请检查存档目录与磁盘空间。')
    }
  }
}
