import { SCOUTS, EAST_GAPS } from '../shared/depot.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, addPlayer, setOnline, applyAction, step, snapshot } from '../sim/index.js'
import { costFor, incomeFor, placementError } from '../sim/interaction.js'
import { ITEMS } from '../shared/catalog.js'

function game(seed=7,seconds=150) {
  const w = createWorld(seed,seconds)
  addPlayer(w,'p1','一号','brass')
  const act = (type,params={},id='p1') => applyAction(w,id,{type,...params})
  return {w,act}
}

test('a seeded settlement has open road approaches and a live shared economy', () => {
  const {w} = game()
  assert.deepEqual(w.terrain,game().w.terrain)
  assert.notDeepEqual(w.terrain,game(9).w.terrain)
  assert.ok(w.terrain.every(t => Math.abs(t.x)>1))
  assert.ok(w.structures.every(s => s.active))
  const state = snapshot(w)
  const mill = state.structures.find(s => s.item==='mill')
  assert.ok(incomeFor(state,mill.item,mill.x,mill.y).wood>ITEMS.mill.income.wood)
  step(w,5)
  for (const k of ['wood','gold','stone']) assert.equal(w.resources[k],state.resources[k]+state.rates[k])
  assert.ok(w.resources.workers>0 && w.resources.power>0 && w.resources.food>0)
})

test('only one commander pays for a shared tile, and placement rules match the preview', () => {
  const {w,act} = game()
  addPlayer(w,'p2','二号','jade')
  for (const [item,x,y] of [['coil',1,1],['core',3,4],['wall',8,3],['wall',0,25],['house',-24,-24],
    ['wall',0.5,1],['mill',3,4],['quarry',-4,4],['constructor',0,0]]) {
    const message = placementError(snapshot(w),item,x,y)
    assert.ok(message)
    assert.deepEqual(act('build',{item,x,y}),{ok:false,message})
  }
  const before = w.resources.gold
  const plan = {item:'wall',x:0,y:7}
  assert.ok(act('build',plan).ok)
  assert.equal(act('build',plan,'p2').ok,false)
  assert.equal(w.resources.gold,before-ITEMS.wall.cost.gold)
  const core = w.structures[0]
  assert.equal(act('demolish',{id:core.id}).ok,false)
  assert.equal(act('upgrade',{id:core.id}).ok,false)
})

test('relays extend supply, and disconnected branches stop and restart', () => {
  const {w,act} = game()
  const far = {item:'coil',x:0,y:13}
  assert.equal(act('build',far).ok,false)
  const pole = {item:'relay',x:0,y:8}
  assert.ok(act('build',pole).ok)
  const relay = w.structures.at(-1)
  assert.ok(act('build',far).ok)
  const tower = w.structures.at(-1)
  assert.ok(tower.active)
  assert.ok(act('demolish',{id:relay.id}).ok)
  assert.ok(!tower.active && !tower.powered)
  assert.equal(act('demolish',{id:relay.id}).ok,false)
  assert.ok(act('build',pole).ok)
  assert.ok(tower.active)
})

test('tower and wall upgrades are capped, preserve damage and charge the quoted repair price', () => {
  const {w,act} = game()
  for (const item of ['wall','coil']) {
    const s = w.structures.find(v => v.item===item)
    const {id} = s
    s.hp /= 2
    s.recovery = 2
    assert.equal(act('repair',{id}).ok,false)
    assert.ok(act('upgrade',{id}).ok)
    assert.ok(act('upgrade',{id}).ok)
    assert.equal(act('upgrade',{id}).ok,false)
    assert.ok(Math.abs(s.hp/s.maxHp-0.5)<0.002)
    if (item==='coil') assert.ok(s.range>ITEMS[item].range)
    step(w,2)
    const price = costFor(snapshot(w),{type:'repair',id})
    const before = w.resources.gold
    assert.ok(act('repair',{id}).ok)
    assert.equal(before-w.resources.gold,price.gold)
    assert.equal(s.hp,s.maxHp)
    assert.equal(act('repair',{id}).ok,false)
  }
})

test('all online players must vote and an early wave cannot manufacture income', () => {
  const {w,act} = game()
  addPlayer(w,'p2','二号','jade')
  addPlayer(w,'p3','三号','red')
  assert.ok(act('ready').ok)
  assert.ok(act('ready',{},'p2').ok)
  assert.equal(w.phase,'build')
  const gold = w.resources.gold
  setOnline(w,'p3',false)
  assert.equal(act('ready',{},'p3').ok,false)
  step(w,0.05)
  assert.equal(w.phase,'warning')
  assert.ok(w.nextWaveIn<=3)
  step(w,2.95)
  assert.equal(w.phase,'wave')
  assert.ok(Math.abs(w.hour-20)<0.001)
  assert.equal(w.resources.gold,gold)
  assert.ok(act('boost').ok)
  assert.equal(act('boost',{},'p2').ok,false)
  assert.equal(w.infection,5)
  step(w,10)
  assert.equal(w.boostLeft,0)
  assert.ok(w.boostCooldown>0)
})

test('the visible scout group patrols, advances on warning and joins the same wave', () => {
  const {w} = game()
  const initial = snapshot(w)
  assert.equal(initial.zombies.length,SCOUTS)
  assert.equal(initial.remaining,initial.waveSize)
  assert.deepEqual(initial.approach,['E'])
  assert.ok(initial.zombies.every(z => z.x>7.5 && z.x<13.5 && z.y<1.5 && z.y>-6))
  for (const {x,y} of EAST_GAPS) assert.equal(placementError(initial,'wall',x,y),'')
  step(w,60)
  assert.equal(w.phase,'warning')
  assert.ok(w.zombies.some((z,i)=>Math.abs(z.x-initial.zombies[i].x)>0.15))
  const distance = () => w.zombies.reduce((sum,z)=>sum+Math.hypot(z.x,z.y),0)
  const far = distance()
  step(w,14.95)
  assert.ok(distance()<far)
  assert.equal(w.kills,0)
  step(w,0.05)
  assert.equal(w.phase,'wave')
  assert.equal(snapshot(w).remaining+w.kills,initial.waveSize)
  assert.ok(w.zombies.every(z=>initial.zombies.some(a=>a.id===z.id)))
})

test('a running horde resumes from JSON with the same paths and shared commands', () => {
  const {w,act} = game(2384,75)
  step(w,22.5)
  assert.equal(w.phase,'warning')
  step(w,24)
  assert.equal(w.phase,'wave')
  assert.ok(w.zombies.length>0)
  act('ping',{x:0,y:5})
  const saved = JSON.parse(JSON.stringify(w))
  step(w,10)
  step(saved,10)
  assert.deepEqual(snapshot(w),snapshot(saved))
  assert.deepEqual(saved.pings,[])
  setOnline(w,'p1',false)
  const frozen = snapshot(w)
  step(w,10)
  assert.deepEqual(snapshot(w),frozen)
})

test('loss of food raises infection, a clinic slows it, and unchecked infection ends the game', () => {
  const {w,act} = game()
  for (const farm of w.structures.filter(s => s.item==='farm')) {
    assert.ok(act('demolish',{id:farm.id}).ok)
  }
  assert.ok(w.resources.food<0)
  step(w,5)
  const first = w.infection
  assert.ok(first>0)
  assert.ok(act('build',{item:'clinic',x:-4,y:4}).ok)
  step(w,5)
  assert.equal(w.infection-first,first-4)
  assert.ok(act('demolish',{id:w.structures.at(-1).id}).ok)
  step(w,60)
  assert.equal(w.phase,'lost')
  assert.equal(w.infection,100)
  assert.equal(act('build',{item:'wall',x:0,y:7}).ok,false)
})


test('the eastern column follows the avenue and closing the marked gaps stops the advance', () => {
  for (const seed of [1,4272,9001]) {
    for (const sealed of [true,false]) {
      const {w,act} = game(seed)
      if (sealed) for (const pos of EAST_GAPS) assert.ok(act('build',{item:'wall',...pos}).ok)
      const street = new Set(w.terrain.map(t=>t.x+','+t.y))
      const entered = new Set()
      step(w,60)
      for (let i=0;i<700 && w.wave===1;i++) {
        step(w,.1)
        if (w.wave!==1) break
        for (const z of w.zombies) {
          assert.ok(!street.has(Math.round(z.x)+','+Math.round(z.y)))
          assert.ok(z.y>-7.5 || z.x>=7.5,'the first wave must not shortcut through the north gate')
          if (z.x<6.5) entered.add(z.id)
        }
      }
      assert.equal(w.wave,2)
      if (sealed) assert.equal(entered.size,0)
      else assert.ok(entered.size>SCOUTS/2)
    }
  }
})

test('shared construction indicates the latest work per player and expires independently of pings', () => {
  const {w,act} = game()
  addPlayer(w,'p2','二号','jade')
  for (const pos of EAST_GAPS) assert.ok(act('build',{item:'wall',...pos},'p2').ok)
  assert.ok(act('ping',{x:4,y:2}).ok)
  const seen = snapshot(w)
  assert.equal(seen.activity.length,1)
  assert.equal(seen.activity[0].player,'p2')
  assert.equal(seen.activity[0].y,EAST_GAPS.at(-1).y)
  step(w,3.1)
  assert.equal(snapshot(w).activity.length,0)
  assert.equal(snapshot(w).pings.length,1)
})
