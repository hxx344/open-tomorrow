import {encodeTick,decodeTick} from '../shared/wire.js'
import {ITEMS} from '../shared/catalog.js'
import {STARTER_ID,TIMBER_ID,atDepot,bagLoad,siteDistance} from '../shared/expedition.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync,readFileSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'
import { gameServer } from '../server/game.js'
import { storage } from '../server/storage.js'
import { randomBytes } from 'node:crypto'

async function harness(t){
  const directory=mkdtempSync(join(tmpdir(),'bastion-server-'))
  let g,port
  const restart=async()=>{
    if(g)await g.stop()
    g=gameServer({staticDir:null,host:'127.0.0.1',port:0,directory})
    port=await g.start()
  }
  await restart()
  t.after(async()=>{await g.stop();rmSync(directory,{recursive:true,force:true})})
  async function connect(room,key=randomBytes(24).toString('hex'),resume=false){
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/play')
    const send=packet=>ws.send(JSON.stringify(packet))
    const c={state:{},ws,key,send,queue:[],ticks:0,terrainUpdates:0,siteUpdates:0,wait:async cond=>{
      const start=Date.now()
      while(!cond(c)){
        if(Date.now()-start>4500)throw Error('Timed out: '+String(cond))
        await new Promise(r=>setTimeout(r,8))
      }
    }}
    ws.on('error',()=>{})
    ws.on('message',(data,binary)=>{
      const d=binary?decodeTick(data):JSON.parse(data)
      if(d.type==='welcome')Object.assign(c,{id:d.id,room:d.room})
      if(d.type==='tick'){
        c.ticks++
        if('terrain' in d.state)c.terrainUpdates++
        if('sites' in d.state)c.siteUpdates++
      }
      if(d.type==='error')c.error=d.message
      if(d.state)Object.assign(c.state,d.state)
      else c.queue.push(d)
    })
    ws.on('open',()=>send({type:room?'join':'create',room,key,resume,name:'灯塔',seed:4272,daySeconds:150}))
    await c.wait(a=>a.room||a.error)
    return c
  }
  return {connect,restart,directory,url:'http://127.0.0.1:'+port}
}

const player=(c,id=c.id)=>c.state.players.find(p=>p.id===id)
const starter=c=>c.state.sites.find(s=>s.id===STARTER_ID)
const footprint=c=>c.state.terrain.filter(t=>t.siteId===STARTER_ID)
const waitAll=(clients,cond)=>Promise.all(clients.map(c=>c.wait(cond)))

async function runTo(c,direction,reached){
  const run=()=>c.send({type:'move',...direction,run:true})
  run()
  const timer=setInterval(run,110)
  try{
    await c.wait(o=>player(o).running&&reached(o))
  }finally{
    clearInterval(timer)
    c.send({type:'move',x:0,y:0,run:false})
  }
  await c.wait(o=>!player(o).moving)
}

async function request(c,action){
  const from=c.queue.length
  const result=()=>c.queue.slice(from).find(m=>m.action===action.type)
  c.send(action)
  await c.wait(result)
  return result()
}

async function compete(clients,action){
  const results=await Promise.all(clients.map(c=>request(c,action)))
  const winners=clients.filter((c,i)=>results[i].ok)
  assert.equal(winners.length,1,'one successful '+action.type)
  return winners[0]
}

test('four survivors share searches and clearing, then fund one camp across reconnects and restarts',async t=>{
  const {connect,restart,directory,url}=await harness(t)
  const health=await fetch(url+'/health')
  assert.equal(health.headers.get('X-Game-Scenario'),'depot-v4')
  assert.equal(await health.text(),'open-tomorrow')
  const a=await connect()
  const {room}=a
  const [b,c,d]=await Promise.all([connect(room),connect(room),connect(room)])
  const team=[a,b,c,d]
  await waitAll(team,o=>o.state.players.length===4&&o.ticks>=2)
  assert.equal(new Set(a.state.players.map(p=>p.role)).size,4)
  assert.match((await connect(room)).error,/已满/)
  const loot=starter(a).loot,revision=a.state.terrainRev
  const timber=a.state.sites.find(s=>s.id===TIMBER_ID)
  const scrap=a.state.sites.find(s=>s.type==='stone'&&s.x===4&&s.y===-5)
  const camp={type:'build',item:'core',x:0,y:4}
  const tower={type:'build',item:'coil',x:3,y:5}
  assert.equal((await request(a,tower)).ok,false)
  assert.equal((await request(b,{type:'ready'})).ok,false)
  assert.equal((await request(d,{...camp,x:64})).ok,false)
  c.send({type:'chat',text:'在这里扎营'})
  c.send({type:'ping',x:1,y:5})
  await d.wait(o=>o.queue.some(x=>x.type==='chat'&&x.text==='在这里扎营')&&o.state.pings.some(p=>p.player===c.id&&p.x===1&&p.y===5))
  for(const v of team){
    const s=v.state
    assert.equal(s.started,false)
    assert.equal(s.hour,8)
    assert.equal(s.nextWaveIn,165)
    assert.equal(s.firstDay,s.nextWaveIn)
    assert.equal(s.camp,null)
    assert.equal(s.structures.length,0)
    assert.ok(Object.values(s.resources).every(n=>n===0))
    assert.ok(Object.values(s.rates).every(n=>n===0))
    assert.ok(s.zombies.every(z=>z.roaming))
    assert.ok(v.state.zombies.some(z=>z.roaming&&Math.abs(z.y)>60))
    assert.equal(v.state.remaining,v.state.waveSize)
    assert.ok(v.state.terrain.some(t=>t.x>70))
    assert.ok(v.state.sites.some(s=>s.y<-70))
    assert.equal(footprint(v).length,2)
    assert.equal(v.terrainUpdates,0)
    assert.equal(v.siteUpdates,0)
  }
  // Two players approach the car, another visits a distant scrap pile,
  // and the fourth leaves the proposed camp footprint clear.
  await Promise.all([
    ...[a,b].map(v=>runTo(v,{x:.423,y:.906},o=>siteDistance(player(o),starter(o))<=1.6)),
    runTo(c,{x:0,y:-1},o=>player(o).y<=-3.8),
    runTo(d,{x:-1,y:0},o=>player(o).x<=-1)
  ])
  assert.ok(a.state.started&&a.state.nextWaveIn<a.state.firstDay)
  const winner=await compete([a,b],{type:'gather',siteId:STARTER_ID})
  const other=winner===a?b:a
  await waitAll(team,o=>player(o,winner.id).action?.type==='gather')
  await waitAll(team,o=>player(o,winner.id).searched===1)
  for(const v of team){
    assert.deepEqual(player(v,winner.id).bag,loot)
    assert.equal(bagLoad(player(v,other.id).bag),0)
    assert.equal(bagLoad(starter(v).loot),0)
    assert.equal(v.siteUpdates,1)
    assert.equal(v.terrainUpdates,0)
    assert.equal(v.state.terrainRev,revision)
    assert.equal(bagLoad(v.state.resources),0)
    assert.ok(!v.queue.some(m=>m.action==='move'))
  }
  const {x,y}=player(winner)
  winner.ws.terminate()
  await c.wait(o=>!player(o,winner.id).online)
  const carrier=await connect(room,winner.key,true)
  assert.equal(carrier.id,winner.id)
  assert.deepEqual(player(carrier).bag,loot)
  assert.deepEqual([player(carrier).x,player(carrier).y],[x,y])
  assert.equal(bagLoad(starter(carrier).loot),0)
  assert.equal(footprint(carrier).length,2)

  const active=[carrier,other,c,d]
  const clearer=await compete([carrier,other],{type:'clear',siteId:STARTER_ID})
  await waitAll(active,o=>o.state.terrainRev===revision+1)
  for(const v of active){
    assert.equal(starter(v),undefined)
    assert.equal(footprint(v).length,0)
    assert.equal(player(v,clearer.id).cleared,1)
    assert.equal(v.terrainUpdates,1)
    assert.equal(v.siteUpdates,v===carrier?1:2)
  }

  assert.equal((await request(carrier,camp)).ok,false)
  const pack=o=>o.state.sites.find(s=>s.type==='bag'&&s.owner===carrier.id)
  await Promise.all([
    runTo(other,{x:.906,y:-.423},o=>player(o).x>=3),
    runTo(c,{x:1,y:0},o=>siteDistance(player(o),scrap)<=1.5),
    request(carrier,{type:'drop'})
  ])
  await waitAll(active,pack)
  assert.deepEqual(pack(c).loot,loot)
  assert.equal(bagLoad(player(c,carrier.id).bag),0)
  for(const [v,site] of [[carrier,pack(c)],[other,timber],[c,scrap]]){
    assert.ok((await request(v,{type:'gather',siteId:site.id})).ok)
  }
  await waitAll(active,o=>!pack(o)&&player(o,c.id).searched&&player(o,other.id).searched)
  for(const v of active)assert.equal(v.terrainUpdates,1)
  await restart()

  const resumed=await Promise.all(active.map(v=>connect(room,v.key,true)))
  const [first,second,scout,builder]=resumed
  await waitAll(resumed,o=>o.state.players.every(p=>p.online)&&o.state.tickIn>1)
  assert.deepEqual(resumed.map(v=>v.id),active.map(v=>v.id))
  assert.equal(first.state.camp,null)
  assert.deepEqual(player(first).bag,loot)
  assert.deepEqual(player(second).bag,timber.loot)
  assert.deepEqual(player(scout).bag,scrap.loot)
  assert.equal(player(first,clearer.id).cleared,1)
  assert.equal(starter(first),undefined)
  assert.equal(footprint(first).length,0)
  assert.equal(first.state.terrainRev,revision+1)
  await compete([first,second],camp)
  await waitAll(resumed,o=>o.state.camp&&o.state.activity.length)
  for(const v of resumed){
    assert.deepEqual(v.state.camp,{x:1,y:5})
    assert.deepEqual(v.state.structures.map(s=>s.item),['core'])
    assert.equal(player(v,first.id).delivered,bagLoad(loot))
    assert.equal(player(v,second.id).delivered,bagLoad(timber.loot))
    assert.equal(bagLoad(player(v,first.id).bag)+bagLoad(player(v,second.id).bag),0)
    assert.deepEqual(player(v,scout.id).bag,scrap.loot)
    for(const k of Object.keys(loot))assert.equal(v.state.resources[k],loot[k]+timber.loot[k]-ITEMS.core.cost[k])
  }
  const {resources,tickIn,rates}=scout.state
  await runTo(scout,{x:0,y:1},o=>atDepot(player(o),o.state))
  await waitAll(resumed,o=>player(o,scout.id).delivered===bagLoad(scrap.loot))
  for(const v of resumed){
    const production=v.state.tickIn>tickIn?1:0
    for(const k of Object.keys(loot))assert.equal(v.state.resources[k],resources[k]+scrap.loot[k]+production*rates[k])
    assert.equal(bagLoad(player(v,scout.id).bag),0)
  }

  assert.ok((await request(builder,tower)).ok)
  await compete([first,second],{type:'build',item:'wall',x:4,y:5})
  const wall=v=>v.state.structures.find(s=>s.item==='wall')
  await waitAll(resumed,wall)
  assert.ok((await request(builder,{type:'upgrade',id:wall(builder).id})).ok)
  await waitAll(resumed,o=>wall(o).level===2)
  first.send({type:'save'})
  await first.wait(o=>o.queue.some(x=>x.ok&&x.message.includes('已保存')))
  await restart()
  const restored=await connect(room,first.key,true)
  assert.equal(restored.id,first.id)
  assert.deepEqual(restored.state.camp,{x:1,y:5})
  assert.equal(wall(restored).level,2)
  assert.deepEqual(restored.state.structures.map(s=>s.item),['core','coil','wall'])
  assert.equal(player(restored,scout.id).delivered,bagLoad(scrap.loot))
  assert.equal(restored.state.players.filter(p=>p.online).length,1)
  const save=readFileSync(join(directory,room+'.json'),'utf8')
  for(const v of team)assert.equal(save.includes(v.key),false)
  assert.equal(JSON.parse(save).version,4)
})

test('a previous map cannot be opened or replaced through a custom saves directory',async t=>{
  const {connect,directory}=await harness(t)
  const id='ABC234',path=join(directory,id+'.json')
  const db=storage(directory)
  db.save(id,{world:{players:{},day:3},members:{}})
  db.save(id,{world:{players:{},day:4},members:{}})
  const backup=readFileSync(path+'.bak','utf8')
  for(const version of [2,3]){
    const old=JSON.stringify({version,world:{players:{}},members:{}})
    writeFileSync(path,old)
    assert.match((await connect(id)).error,/不兼容/)
    assert.throws(()=>db.save(id,{world:{players:{}},members:{}}),/不兼容/)
    assert.equal(readFileSync(path,'utf8'),old)
    assert.equal(readFileSync(path+'.bak','utf8'),backup)
  }
})

test('snapshot wire preserves roaming, attack and 1/256 positions across the full map',()=>{
  const z=Array.from({length:1080},(_,id)=>({id,x:id%161-80,y:79.741-id%160,kind:id%4,attacking:!!(id%2),roaming:!!(id%3),slow:.5,hp:340,maxHp:395,dir:-1.2}))
  z[0].y=80
  z[1].y=-80
  const bytes=encodeTick(JSON.stringify({log:['开始联防']}),z)
  const {state}=decodeTick(bytes)
  assert.equal(state.log[0],'开始联防')
  assert.ok(bytes.length<=1080*15+40)
  assert.equal(state.zombies.length,z.length)
  for(const p of state.zombies){
    const q=z[p.id]
    for(const k of ['x','y'])assert.equal(p[k],Math.round(q[k]*256)/256)
    assert.ok(Math.abs(Math.cos(p.dir)-Math.cos(q.dir))<.013)
    for(const k of ['kind','attacking','roaming','slow','hp','maxHp'])assert.equal(p[k],q[k])
  }
})
test('movement input expires, and markers work at both map limits but not beyond',async t=>{
  const {connect}=await harness(t)
  const a=await connect(),b=await connect(a.room)
  a.send({type:'move',x:0,y:1})
  await b.wait(o=>player(o,a.id).moving)
  await b.wait(o=>!player(o,a.id).moving)
  const {y}=player(b,a.id)
  assert.ok(y>4&&y<=4+.4*3.2)
  a.send({type:'ping',x:80,y:-80})
  await b.wait(o=>o.state.pings.some(p=>p.x===80&&p.y===-80))
  a.send({type:'ping',x:80.01,y:-80})
  await a.wait(o=>o.queue.some(m=>m.action==='ping'&&!m.ok))
  assert.equal(player(b,a.id).y,y)
})
test('world separation, group pause, clock after resuming',async t=>{
  const {connect}=await harness(t)
  const a=await connect(),b=await connect(a.room),other=await connect()
  a.send({type:'move',x:0,y:1})
  await a.wait(o=>o.state.started&&o.state.hour>8)
  a.send({type:'pause',value:true})
  b.send({type:'pause',value:true})
  await a.wait(o=>o.state.paused)
  const time=a.state.hour
  assert.equal(other.state.hour,8)
  other.send({type:'move',x:0,y:1})
  await other.wait(o=>o.state.hour>time+0.01)
  assert.equal(a.state.hour,time)
  assert.equal(other.state.players.length,1)
  b.send({type:'pause',value:false})
  await a.wait(o=>!o.state.paused&&o.state.hour>time)
})
test('an interrupted save can be opened from the previous full copy',async t=>{
  const {directory}=await harness(t)
  const db=storage(directory)
  const save={world:{players:{},day:2},members:{}}
  db.save('ABC234',save)
  save.world.day=3
  db.save('ABC234',save)
  writeFileSync(join(directory,'ABC234.json'),'{')
  assert.equal(db.load('ABC234').world.day,2)
})
