import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld,addPlayer,applyAction,step,snapshot } from '../sim/index.js'
import { WAVE_SIZES } from '../shared/catalog.js'
import { DISTRICTS, nearestSite, STARTER_ID, TIMBER_ID } from '../shared/expedition.js'

// No grants, health edits or skips. Move using the same bounded inputs sent
// by a client, with the host handling time, collisions, loot and delivery.
function campaign(seed=9001) {
  const w=createWorld(seed,150)
  const p=addPlayer(w,'a','队长','brass')
  function act(type,params) {
    const result=applyAction(w,p.id,{type,...params})
    assert.ok(result.ok,JSON.stringify({type,...params})+' '+result.message)
  }
  function go(x,y) {
    for (let i=0;;i++) {
      const d=Math.hypot(x-p.x,y-p.y)
      if (d<=.14) break
      assert.ok(i<200 && !p.down,'could not reach '+[x,y]+' from '+[p.x,p.y])
      act('move',{x:(x-p.x)/d,y:(y-p.y)/d,run:true})
      step(w,d<.6 ? .05 : .15)
    }
    act('move',{x:0,y:0})
  }
  function take() {
    const site=nearestSite(w,p)
    assert.ok(site)
    act('gather',{siteId:site.id})
    step(w,site.duration)
    assert.ok(!p.down)
    return site
  }
  const build=(item,x,y)=>act('build',{item,x,y})
  const upgrade=(x,y)=>{
    const {id}=w.structures.find(s=>s.x===x&&s.y===y)
    act('upgrade',{id})
    act('upgrade',{id})
  }
  function start(clear=false) {
    go(2,8.5)
    const car=take()
    assert.equal(car.id,STARTER_ID)
    if (clear) {
      act('clear',{siteId:car.id})
      step(w,car.clearTime)
    }
    go(3,8.5)
    assert.equal(take().id,TIMBER_ID)
    build('core',0,4)
  }
  function defend() {
    build('coil',3,5)
    for (let y=4;y<=6;y++) build('wall',4,y)
  }
  return {w,p,act,go,take,build,upgrade,start,defend}
}

test('day one waits for a player, then nightfall without shelter ends the match',()=>{
  for (const [daySeconds,firstDay] of [[75,90],[150,165],[240,240]]) {
    const w=createWorld(7,daySeconds)
    addPlayer(w,'p','新队员')
    assert.equal(w.camp,null)
    assert.deepEqual(w.structures,[])
    assert.equal(w.nextWaveIn,firstDay)
    assert.equal(applyAction(w,'p',{type:'ready'}).ok,false)
    assert.equal(applyAction(w,'p',{type:'build',item:'coil',x:3,y:5}).ok,false)
    assert.equal(applyAction(w,'p',{type:'build',item:'core',x:-1,y:-1}).ok,false)
    applyAction(w,'p',{type:'move',x:0,y:0})
    step(w,400)
    assert.equal(w.elapsed,0)
    assert.ok(!w.started)
    applyAction(w,'p',{type:'move',x:0,y:1})
    step(w,firstDay-1)
    assert.equal(w.phase,'warning')
    assert.ok(Object.values(w.resources).every(n=>n===0))
    assert.ok(Object.values(w.rates).every(n=>n===0))
    step(w,1)
    assert.equal(w.phase,'lost')
    assert.equal(w.loss,'noCamp')
    assert.ok(Math.abs(w.hour-20)<.001)
  }
})

test('an undefended camp falls on night one, and one tower plus three walls buys time but not victory',()=>{
  for (const seed of [7,4272,9001]) {
    const bare=campaign(seed)
    bare.start()
    step(bare.w,235)
    assert.equal(bare.w.phase,'lost')
    assert.equal(bare.w.loss,'breach')
    assert.equal(bare.w.wave,1)
    const team=campaign(seed)
    team.start()
    team.defend()
    step(team.w,220)
    assert.equal(team.w.wave,2)
    assert.equal(team.w.phase,'build')
    assert.ok(team.w.structures.some(s=>s.hp<s.maxHp))
    step(team.w,600)
    assert.equal(team.w.phase,'lost')
    assert.ok(team.w.wave<team.w.totalWaves)
  }
})

test('a real solo expedition, production and defense order wins against a thousand simultaneous infected',()=>{
  const {w,p,go,take,act,build,upgrade,start,defend}=campaign()
  start(true)
  defend()
  const terrain=new Set(w.terrain.map(t=>t.x+','+t.y))
  let peak=0
  function until(time) {
    while (w.elapsed<time-.001 && w.phase!=='won') {
      assert.notEqual(w.phase,'lost',w.log.at(-1))
      step(w,Math.min(1,time-w.elapsed))
      peak=Math.max(peak,w.zombies.length)
      for (const z of w.zombies) {
        assert.ok(!terrain.has(Math.round(z.x)+','+Math.round(z.y)),'a horde member entered a blocked tile')
      }
    }
  }

  // Use the trunk roads and recover between trips. The caches are finite:
  // a single pack cannot carry a district's entire stock.
  go(.9,8.5)
  go(.9,43.4)
  take()
  assert.ok(p.hp<100 && !w.supplied.length)
  go(.9,8.5)
  step(w,5)
  go(-1.1,8.5)
  go(-1.1,.9)
  go(-43.4,.9)
  take()
  go(-1.1,.9)
  step(w,12)
  go(-1.1,-43.4)
  take()
  go(-1.1,.9)
  step(w,12)
  go(45,.9)
  take()
  go(-1.1,.9)
  assert.deepEqual(new Set(w.supplied),new Set(DISTRICTS.map(d=>d.name)))
  assert.equal(p.delivered,600)

  build('farm',-2,8)
  build('house',2,1)
  build('house',-2,6)
  upgrade(3,5)
  until(150)
  build('plant',4,1)
  build('house',2,10) // the cleared starter car footprint
  until(180)
  build('coil',-1,5)
  until(225)
  upgrade(-1,5)
  build('coil',1,3)
  go(-2,1.5)
  assert.equal(take().type,'depot')
  go(-1,.9)
  until(275)
  upgrade(1,3)
  build('coil',2,7)
  until(310)
  upgrade(2,7)
  until(450)
  build('flare',0,3)
  upgrade(0,3)
  build('frost',0,7)
  until(600)
  build('plant',-2,2)
  build('flare',3,6)
  upgrade(3,6)
  until(632)
  act('boost')
  until(750)
  build('flare',3,4)
  upgrade(3,4)
  build('coil',-1,4)
  upgrade(-1,4)
  build('coil',2,3)
  until(785)
  act('boost')
  until(900)
  assert.equal(w.phase,'won')
  assert.equal(snapshot(w).remaining,0)
  assert.ok(peak>=1000)
  assert.ok(w.kills>=WAVE_SIZES.reduce((a,b)=>a+b,0))
})
