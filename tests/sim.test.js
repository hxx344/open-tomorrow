import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld,addPlayer,setOnline,applyAction,step,snapshot } from '../sim/index.js'
import { costFor,incomeFor,placementError } from '../sim/interaction.js'
import { ITEMS } from '../shared/catalog.js'
import { atDepot } from '../shared/expedition.js'

// Settlement unit tests isolate placement, production and combat from funding.
// The companion campaign tests use only resources earned through normal play.
function game(seed=7,seconds=150) {
  const w=createWorld(seed,seconds)
  const p=addPlayer(w,'p1','一号','brass')
  const act=(type,params={},id=p.id)=>applyAction(w,id,{type,...params})
  const build=(item,x,y)=>act('build',{item,x,y})
  act('move',{x:-1,y:0})
  step(w,.4)
  assert.ok(act('gather').ok)
  step(w,2.8)
  assert.ok(build('core',-1,-1).ok)
  Object.assign(w.resources,{gold:600,wood:300,stone:200})
  return {w,p,act,build}
}

test('a seed reproduces the city, working producers raise rates and clearing a source stops its mill',()=>{
  const {w,p,act,build}=game()
  assert.deepEqual(w.terrain,game().w.terrain)
  assert.notDeepEqual(w.terrain,game(9).w.terrain)
  for (const plan of [['farm',2,2],['house',-2,-4],['mill',3,-7],['quarry',4,-3]]) {
    const result=build(...plan)
    assert.ok(result.ok,plan+' '+result.message)
  }
  assert.ok(w.structures.every(s=>s.active))
  const state=snapshot(w)
  const mill=w.structures.find(s=>s.item==='mill')
  assert.ok(incomeFor(state,mill.item,mill.x,mill.y).wood>ITEMS.mill.income.wood)
  step(w,5)
  for (const k of ['wood','gold','stone']) assert.equal(w.resources[k],state.resources[k]+state.rates[k])
  assert.ok(w.resources.workers>0 && w.resources.power>0 && w.resources.food>0)
  Object.assign(p,{x:2,y:-8})
  const source=w.sites.find(s=>s.x===3&&s.y===-8)
  assert.ok(act('clear',{siteId:source.id}).ok)
  step(w,source.clearTime)
  assert.ok(!mill.active)
  assert.equal(w.rates.wood,0)
  assert.equal(w.resources.workers,state.resources.workers+2)
})

test('only one teammate pays for a shared tile, with the same rules as the preview',()=>{
  const {w,p,act}=game()
  addPlayer(w,'p2','二号','jade')
  for (const [item,x,y] of [['coil',1,1],['core',3,4],['wall',8,3],['wall',0,81],['house',-24,-24],
    ['wall',.5,1],['mill',3,4],['quarry',-4,4],['constructor',0,0]]) {
    const message=placementError(snapshot(w),item,x,y,p)
    assert.ok(message)
    assert.deepEqual(act('build',{item,x,y}),{ok:false,message})
  }
  const before=w.resources.gold
  const plan={item:'wall',x:0,y:7}
  assert.ok(act('build',plan).ok)
  assert.equal(act('build',plan,'p2').ok,false)
  assert.equal(w.resources.gold,before-ITEMS.wall.cost.gold)
  const core=w.structures[0]
  assert.equal(act('demolish',{id:core.id}).ok,false)
  assert.equal(act('upgrade',{id:core.id}).ok,false)
})

test('relays extend supply and disconnected branches stop and restart',()=>{
  const {w,act,build}=game()
  assert.ok(!build('coil',0,13).ok)
  assert.ok(build('relay',0,8).ok)
  const relay=w.structures.at(-1)
  assert.ok(build('coil',0,13).ok)
  const tower=w.structures.at(-1)
  assert.ok(tower.active)
  assert.ok(act('demolish',{id:relay.id}).ok)
  assert.ok(!tower.active && !tower.powered)
  assert.ok(!act('demolish',{id:relay.id}).ok)
  assert.ok(build('relay',0,8).ok)
  assert.ok(tower.active)
})

test('upgrades retain damage, are capped and charge the quoted repair price',()=>{
  const {w,act,build}=game()
  for (const [item,x,y] of [['wall',3,0],['coil',2,0]]) {
    assert.ok(build(item,x,y).ok)
    const s=w.structures.at(-1)
    const {id}=s
    s.hp/=2
    s.recovery=2
    assert.equal(act('repair',{id}).ok,false)
    assert.ok(act('upgrade',{id}).ok)
    assert.ok(act('upgrade',{id}).ok)
    assert.equal(act('upgrade',{id}).ok,false)
    assert.ok(Math.abs(s.hp/s.maxHp-.5)<.002)
    if (item==='coil') assert.ok(s.range>ITEMS[item].range)
    step(w,2)
    const price=costFor(snapshot(w),{type:'repair',id})
    const before=w.resources.gold
    assert.ok(act('repair',{id}).ok)
    assert.equal(before-w.resources.gold,price.gold)
    assert.equal(s.hp,s.maxHp)
    assert.equal(act('repair',{id}).ok,false)
  }
})

test('all online players must vote and early night cannot manufacture income',()=>{
  const {w,act}=game()
  addPlayer(w,'p2','二号','jade')
  addPlayer(w,'p3','三号','red')
  step(w,w.tickIn)
  assert.ok(act('ready').ok)
  assert.ok(act('ready',{},'p2').ok)
  assert.equal(w.phase,'build')
  const gold=w.resources.gold
  setOnline(w,'p3',false)
  assert.equal(act('ready',{},'p3').ok,false)
  step(w,.05)
  assert.equal(w.phase,'warning')
  assert.ok(w.nextWaveIn<=3)
  step(w,2.95)
  assert.equal(w.phase,'wave')
  assert.ok(Math.abs(w.hour-20)<.001)
  assert.equal(w.resources.gold,gold)
  assert.ok(act('boost').ok)
  assert.equal(act('boost',{},'p2').ok,false)
  assert.equal(w.infection,5)
  step(w,10)
  assert.equal(w.boostLeft,0)
  assert.ok(w.boostCooldown>0)
})

test('a running horde resumes from JSON with the same paths and shared commands',()=>{
  const {w,act}=game(2384,75)
  step(w,w.nextWaveIn-10)
  assert.equal(w.phase,'warning')
  step(w,15)
  assert.equal(w.phase,'wave')
  assert.ok(w.zombies.length>0)
  act('ping',{x:0,y:5})
  const saved=JSON.parse(JSON.stringify(w))
  step(w,10)
  step(saved,10)
  assert.deepEqual(snapshot(w),snapshot(saved))
  assert.deepEqual(saved.pings,[])
  setOnline(w,'p1',false)
  const frozen=snapshot(w)
  step(w,10)
  assert.deepEqual(snapshot(w),frozen)
})

test('loss of food raises infection, a clinic slows it, and unchecked infection ends the game',()=>{
  const {w,act,build}=game()
  assert.ok(build('farm',2,2).ok)
  const farm=w.structures.at(-1)
  for (const [x,y] of [[-2,-4],[2,-3],[-4,-1]]) assert.ok(build('house',x,y).ok)
  assert.ok(act('demolish',{id:farm.id}).ok)
  assert.ok(w.resources.food<0)
  step(w,5)
  const first=w.infection
  assert.ok(first>0)
  assert.ok(build('clinic',3,4).ok)
  step(w,5)
  assert.equal(w.infection-first,first-4)
  assert.ok(act('demolish',{id:w.structures.at(-1).id}).ok)
  step(w,100)
  assert.equal(w.phase,'lost')
  assert.equal(w.infection,100)
  assert.equal(w.loss,'infection')
  assert.equal(build('wall',0,7).ok,false)
})

test('a friendly wall remains a route home and facilities cannot entomb an offline teammate',()=>{
  const {w,act,build}=game()
  const q=addPlayer(w,'p2','向导')
  Object.assign(q,{x:4,y:0})
  setOnline(w,q.id,false)
  for (const [x,y] of [[3,0],[4,1],[4,-1]]) assert.ok(build('relay',x,y).ok)
  assert.ok(!build('relay',5,0).ok)
  assert.ok(!build('relay',4,0).ok)
  assert.ok(build('wall',5,0).ok)
  setOnline(w,q.id,true)
  act('move',{x:1,y:0},q.id)
  step(w,.4)
  assert.ok(q.x>5)
})

test('building off-centre changes spawn, delivery, reinforcement fronts and the breach target',()=>{
  const w=createWorld(9001)
  const p=addPlayer(w,'p','流浪者')
  const act=(type,params)=>applyAction(w,p.id,{type,...params})
  Object.assign(p,{x:-55,y:3})
  p.bag={gold:60,wood:35,stone:25}
  act('move',{x:1,y:0})
  act('move',{x:0,y:0})
  assert.ok(!act('build',{item:'core',x:-1,y:-1}).ok)
  assert.ok(!act('build',{item:'core',x:-66,y:-1}).ok)
  assert.ok(act('build',{item:'core',x:-56,y:-1}).ok)
  const q=addPlayer(w,'q','向导')
  assert.ok(atDepot(q,w))
  assert.ok(!atDepot({x:0,y:0},w))
  Object.assign(p,{x:0,y:0})
  p.bag.gold=20
  step(w,.1)
  assert.equal(p.bag.gold,20)
  Object.assign(p,{x:-54,y:3})
  step(w,.1)
  assert.equal(p.bag.gold,0)
  assert.ok(act('build',{item:'relay',x:-47,y:0}).ok)
  assert.ok(act('build',{item:'wall',x:-40,y:0}).ok)
  step(w,w.nextWaveIn-15)
  assert.ok(w.zombies.length>0 && w.zombies.every(z=>z.x>-40))
  const ids=new Set(w.zombies.map(z=>z.id))
  step(w,16)
  const arrivals=w.zombies.filter(z=>!ids.has(z.id))
  assert.ok(arrivals.length>0 && arrivals.every(z=>z.x>-40))
  step(w,100)
  assert.equal(w.loss,'breach')
})

test('shared construction indicates the latest work per player and expires independently of pings',()=>{
  const {w,act}=game()
  addPlayer(w,'p2','二号','jade')
  for (const y of [0,1]) assert.ok(act('build',{item:'wall',x:3,y},'p2').ok)
  assert.ok(act('ping',{x:4,y:2}).ok)
  const seen=snapshot(w)
  assert.equal(seen.activity.length,1)
  assert.equal(seen.activity[0].player,'p2')
  assert.equal(seen.activity[0].y,1)
  step(w,3.1)
  assert.equal(snapshot(w).activity.length,0)
  assert.equal(snapshot(w).pings.length,1)
})
