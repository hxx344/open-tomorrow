import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, addPlayer, applyAction, step, snapshot } from '../sim/index.js'
import { WAVE_SIZES } from '../shared/catalog.js'

function campaign() {
  const w = createWorld(9001,150)
  addPlayer(w,'a','工长','brass')
  return w
}

test('the initial defenses cannot survive all five waves without player decisions', () => {
  const w = campaign()
  const count = w.structures.length
  step(w,900)
  assert.equal(w.phase,'lost')
  assert.ok(w.structures.length<count,'the horde must be able to breach a structure')
  assert.ok(w.structures[0].hp===0 || w.infection===100)
  assert.ok(w.kills>0)
})

test('a real build order wins on standard income against a thousand simultaneous infected', () => {
  const w = campaign()
  const command = action => applyAction(w,'a',action)
  const build = (item,x,y) => {
    const result = command({type:'build',item,x,y})
    assert.ok(result.ok,item+' ('+x+','+y+') '+result.message)
  }
  // Every expense below goes through the same authoritative commands as a
  // network client. No resource grants, health edits or time skips.
  const schedule = new Map([
    [0,[['wall',7,-1],['wall',7,0],['frost',5,0],['flare',6,0],['flare',-5,-2]]],
    [25,[['house',-4,3],['plant',-2,-5]]],
    [45,[['flare',0,-5],['frost',2,5]]],
    [75,[['frost',0,-4],['coil',-5,1]]],
    [125,[['house',3,4],['farm',-6,-5]]],
    [175,[['coil',1,-4],['coil',0,5],['plant',-3,5],['coil',5,-1]]]
  ])
  const terrain = new Set(w.terrain.map(t => t.x+','+t.y))
  let peak = 0
  for (let t=0;t<800 && w.phase!=='lost' && w.phase!=='won';t++) {
    for (const plan of schedule.get(t) || []) build(...plan)
    if (t===300) {
      for (const x of [-1,0,1]) {
        build('wall',x,7)
        build('wall',x,-7)
      }
    }
    if (t>=200 && t%50===0) {
      for (const type of ['flare','coil','frost']) {
        for (const s of w.structures.filter(v=>v.item===type)) {
          while (s.level<3) if (!command({type:'upgrade',id:s.id}).ok) break
        }
      }
      for (const s of w.structures) if (s.hp<s.maxHp) command({type:'repair',id:s.id})
    }
    if (t===685) assert.ok(command({type:'boost'}).ok)
    step(w,1)
    peak = Math.max(peak,w.zombies.length)
    for (const z of w.zombies) {
      assert.ok(!terrain.has(Math.round(z.x)+','+Math.round(z.y)),'horde entered blocked terrain')
    }
  }
  assert.equal(w.phase,'won')
  assert.equal(snapshot(w).remaining,0)
  assert.ok(peak>=1000)
  assert.ok(w.kills>=WAVE_SIZES.reduce((a,b)=>a+b,0))
})
