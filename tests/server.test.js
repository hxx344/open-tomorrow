import {encodeTick,decodeTick} from '../shared/wire.js'
import {ITEMS} from '../shared/catalog.js'
import {EAST_GAPS,SCOUTS} from '../shared/depot.js'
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
    const c={state:{},ws,key,send,queue:[],wait:async cond=>{
      const start=Date.now()
      while(!cond(c)){
        if(Date.now()-start>3000)throw Error('Timed out: '+String(cond))
        await new Promise(r=>setTimeout(r,8))
      }
    }}
    ws.on('error',()=>{})
    ws.on('message',(data,binary)=>{
      const d=binary?decodeTick(data):JSON.parse(data)
      if(d.type==='welcome')Object.assign(c,{id:d.id,room:d.room})
      if(d.type==='error')c.error=d.message
      if(d.state)Object.assign(c.state,d.state)
      else c.queue.push(d)
    })
    ws.on('open',()=>send({type:room?'join':'create',room,key,resume,name:'灯塔',seed:4272,daySeconds:150}))
    await c.wait(a=>a.room||a.error)
    return c
  }
  return {connect,restart,directory}
}

test('four commanders share one grid, no double charge, team marks, rejoin and restore',async t=>{
  const {connect,restart,directory}=await harness(t)
  const a=await connect()
  const {room}=a
  const [b,c,d]=await Promise.all([connect(room),connect(room),connect(room)])
  await a.wait(o=>o.state.players.length===4)
  assert.equal(new Set(a.state.players.map(p=>p.role)).size,4)
  assert.match((await connect(room)).error,/已满/)
  const [first,second]=EAST_GAPS
  const grid=(o,gap=first)=>o.state.structures.filter(v=>v.x===gap.x&&v.y===gap.y)
  const before=a.state.resources
  for(const client of [a,b])client.send({type:'build',item:'wall',...first})
  await Promise.all([a,b,c,d].map(v=>v.wait(o=>grid(o).length&&o.state.activity.length)))
  for(const v of [a,b,c,d]){
    assert.equal(grid(v).length,1)
    for(const [key,cost] of Object.entries(ITEMS.wall.cost))assert.equal(v.state.resources[key],before[key]-cost)
    assert.equal(v.state.zombies.length,SCOUTS)
  }
  await Promise.all([a,b].map(v=>v.wait(o=>o.queue.some(x=>x.action==='build'))))
  assert.equal([a,b].flatMap(o=>o.queue).filter(v=>v.action==='build'&&v.ok).length,1)
  c.send({type:'chat',text:'补东墙'})
  c.send({type:'ping',...second})
  await d.wait(o=>o.queue.some(x=>x.type==='chat'&&x.text==='补东墙')&&o.state.pings.some(p=>p.player===c.id&&p.x===second.x&&p.y===second.y))
  d.send({type:'build',item:'wall',...second})
  d.send({type:'upgrade',id:grid(d)[0].id})
  await a.wait(o=>grid(o)[0].level===2&&grid(o,second).length===1)
  a.send({type:'save'})
  await a.wait(o=>o.queue.some(x=>x.ok&&x.message.includes('已保存')))
  d.ws.close()
  await b.wait(o=>!o.state.players.find(p=>p.id===d.id).online)
  const recovered=await connect(room,d.key,true)
  assert.equal(recovered.id,d.id)
  await restart()
  const restored=await connect(room,b.key,true)
  assert.equal(restored.id,b.id)
  assert.equal(grid(restored)[0].level,2)
  assert.equal(grid(restored,second)[0].item,'wall')
  assert.equal(restored.state.players.filter(p=>p.online).length,1)
  const save=readFileSync(join(directory,room+'.json'),'utf8')
  assert.equal(save.includes(b.key),false)
  assert.equal(JSON.parse(save).version,3)
})

test('a previous map cannot be opened or replaced through a custom saves directory',async t=>{
  const {connect,directory}=await harness(t)
  const id='ABC234',path=join(directory,id+'.json')
  const old=JSON.stringify({version:2,world:{players:{}},members:{}})
  const db=storage(directory)
  db.save(id,{world:{players:{},day:3},members:{}})
  db.save(id,{world:{players:{},day:4},members:{}})
  const backup=readFileSync(path+'.bak','utf8')
  writeFileSync(path,old)
  assert.match((await connect(id)).error,/不兼容/)
  assert.throws(()=>db.save(id,{world:{players:{}},members:{}}),/不兼容/)
  assert.equal(readFileSync(path,'utf8'),old)
  assert.equal(readFileSync(path+'.bak','utf8'),backup)
})

test('snapshot wire round trips a thousand infected including attack, facing and position',()=>{
  const z=Array.from({length:1080},(_,id)=>({id,x:(id%41)-19.3,y:-0.741,kind:id%4,attacking:!!(id%2),slow:.5,hp:340,maxHp:395,dir:-1.2}))
  const bytes=encodeTick(JSON.stringify({log:['开始联防']}),z)
  const {state}=decodeTick(bytes)
  assert.equal(state.log[0],'开始联防')
  assert.ok(bytes.length<=1080*15+40)
  assert.equal(state.zombies.length,z.length)
  for(const p of state.zombies){
    const q=z[p.id]
    assert.ok(Math.abs(q.x-p.x)<.001&&Math.abs(q.y-p.y)<.001)
    assert.ok(Math.abs(Math.cos(p.dir)-Math.cos(q.dir))<.013)
    for(const k of ['kind','attacking','slow','hp','maxHp'])assert.equal(p[k],q[k])
  }
})
test('world separation, group pause, clock after resuming',async t=>{
  const {connect}=await harness(t)
  const a=await connect(),b=await connect(a.room),other=await connect()
  a.send({type:'pause',value:true})
  b.send({type:'pause',value:true})
  await a.wait(o=>o.state.paused)
  const time=a.state.hour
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
