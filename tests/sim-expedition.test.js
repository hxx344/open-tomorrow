import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld,addPlayer,setOnline,step,applyAction,snapshot } from '../sim/index.js'
import { LIMIT,placementError,campSupplies } from '../sim/interaction.js'
import { BAG_CAPACITY,DISTRICTS,bagLoad,nearestSite,STARTER_ID,TIMBER_ID } from '../shared/expedition.js'
import { navigation,passable,reachable } from '../sim/navigation.js'

function world(seed=9001) {
  const w=createWorld(seed,150)
  const p=addPlayer(w,'p','巡查员','jade')
  const act=(type,params={},id=p.id)=>applyAction(w,id,{type,...params})
  return {w,p,act}
}

test('the full seeded city has four navigable districts with complete rectangular footprints',()=>{
  for (const seed of [7,421,9001]) {
    const {w,p,act}=world(seed)
    Object.assign(p,{x:-1.6,y:4})
    assert.ok(act('gather').ok)
    step(w,3)
    assert.ok(act('build',{item:'core',x:-1,y:-1}).ok)
    const grid=navigation(w)
    const cells=new Map()
    for (const t of w.terrain) {
      assert.ok(Math.max(Math.abs(t.x),Math.abs(t.y))<=LIMIT)
      assert.equal(cells.has(t.x+','+t.y),false)
      cells.set(t.x+','+t.y,t.siteId)
    }
    assert.equal(cells.size,w.sites.reduce((a,s)=>a+s.w*s.h,0))
    for (const site of w.sites) {
      for (let x=site.x;x<site.x+site.w;x++) for (let y=site.y;y<site.y+site.h;y++) {
        assert.equal(cells.get(x+','+y),site.id)
      }
    }
    for (const d of DISTRICTS) {
      assert.ok(passable(grid,d.x,d.y))
      assert.ok(reachable(grid,d.x,d.y))
      const sites=w.sites.filter(s=>s.district===d.name)
      assert.equal(sites.length,4)
      assert.ok(sites.every(s=>bagLoad(s.loot)>BAG_CAPACITY))
    }
    assert.equal(LIMIT,80)
    assert.equal(w.terrainRev,0)
    const delta=snapshot(w,{terrain:false,sites:false})
    assert.ok(!('terrain' in delta) && !('sites' in delta))
    assert.ok(delta.zombies.some(z=>z.roaming && z.x<-64))
  }
})

test('intent is normalised and expires, sliding along obstacles stops at the map edge',()=>{
  const {w,p,act}=world()
  const q=addPlayer(w,'q','向导','red')
  for (const x of [Infinity,NaN,'1',2,-2]) assert.ok(!act('move',{x,y:0}).ok)
  const start={x:p.x,y:p.y}
  Object.assign(p,{x:-79,y:-79})
  assert.ok(act('move',{x:-1,y:-1,run:true,id:q.id,speed:80}).ok)
  step(w,.2)
  assert.ok(Math.abs(Math.hypot(p.x+79,p.y+79)-1.04)<.0001)
  assert.ok(p.running && p.stamina<100)
  step(w,.2)
  assert.equal(p.x,-LIMIT)
  assert.equal(p.y,-LIMIT)
  act('move',{x:1,y:0})
  step(w,1.2)
  assert.ok(Math.abs(p.x+LIMIT-1.28)<.0001)
  assert.ok(!p.moving)
  assert.notEqual(q.x,p.x)
  Object.assign(p,{x:1,y:9})
  act('move',{x:1,y:1})
  step(w,.4)
  assert.ok(p.x>1.5 && p.y<9.5)
  Object.assign(p,start)
  act('move',{x:.2,y:1,run:true})
  setOnline(w,p.id,false)
  step(w,.5)
  assert.deepEqual({x:p.x,y:p.y},start)
  setOnline(w,p.id,true)
  step(w,.5)
  assert.deepEqual({x:p.x,y:p.y},start)
})

test('a nearby search has one owner, can be interrupted and cannot pay twice',()=>{
  const {w,p,act}=world()
  const q=addPlayer(w,'q','向导','red')
  const target={siteId:STARTER_ID}
  assert.equal(act('gather',target).ok,false)
  assert.equal(act('clear',target).ok,false)
  Object.assign(p,{x:2,y:9})
  Object.assign(q,{x:3,y:9})
  assert.equal(nearestSite(w,p).id,STARTER_ID)
  assert.ok(act('gather',target).ok)
  step(w,.35)
  assert.ok(p.action.left>0 && p.action.left<p.action.duration)
  assert.equal(act('gather',target,q.id).ok,false)
  assert.equal(act('clear',target,q.id).ok,false)
  act('move',{x:1,y:0})
  step(w,.05)
  act('move',{x:0,y:0})
  assert.equal(p.action,null)
  assert.ok(act('gather',target,q.id).ok)
  setOnline(w,q.id,false)
  step(w,2)
  assert.equal(bagLoad(q.bag),0)
  assert.ok(act('gather').ok)
  const before={...w.resources}
  step(w,1.6)
  assert.equal(p.action,null)
  assert.equal(p.searched,1)
  assert.equal(bagLoad(p.bag),80)
  assert.deepEqual(w.resources,before)
  assert.equal(act('gather',target).ok,false)
  const terrain=w.terrain
  assert.ok(act('clear',target).ok)
  step(w,2)
  assert.equal(p.cleared,1)
  assert.equal(w.terrainRev,1)
  assert.equal(w.terrain.length,terrain.length-2)
  assert.ok(w.terrain.every(t=>t.siteId!==target.siteId))
  assert.ok(passable(navigation(w),2,10))
  assert.equal(act('clear',target).ok,false)
})

test('luring street walkers into a search costs health and leaves exactly one retrievable pack',()=>{
  const {w,p,act}=world()
  const q=addPlayer(w,'q','医护员','red')
  Object.assign(p,{x:2,y:9})
  assert.ok(act('gather').ok)
  step(w,1.6)
  const load={...p.bag}
  const z=w.roamers[0]
  Object.assign(p,{x:z.x,y:z.y})
  for (let i=0;i<120&&!p.down;i++) step(w,.1)
  assert.equal(p.hp,0)
  assert.equal(p.down,6)
  assert.equal(bagLoad(p.bag),0)
  assert.equal(act('move',{x:0,y:1}).ok,false)
  const bags=w.sites.filter(s=>s.type==='bag')
  assert.equal(bags.length,1)
  const bag=bags[0]
  assert.deepEqual(bag.loot,load)
  Object.assign(q,{x:p.x,y:p.y})
  assert.ok(act('gather',{siteId:bag.id},q.id).ok)
  step(w,.7)
  assert.deepEqual(q.bag,load)
  assert.equal(w.sites.some(s=>s.id===bag.id),false)
  setOnline(w,q.id,false)
  step(w,5.4)
  assert.ok(p.hp>0 && !p.down && p.x===0 && p.y===4)
})

test('four players approach separate caches by screen keys, fund one camp and keep the balance',()=>{
  const {w,p,act}=world()
  const b=addPlayer(w,'b','二号'),c=addPlayer(w,'c','三号'),d=addPlayer(w,'d','四号')
  const directions={S:[.423,.906],D:[.906,-.423],A:[-.906,.423]}
  function press(player,key,ticks) {
    const [x,y]=directions[key]
    for (let i=0;i<ticks;i++) {
      act('move',{x,y},player.id)
      step(w,.1)
    }
    act('move',{x:0,y:0},player.id)
  }
  press(p,'S',15)
  press(b,'S',17)
  press(b,'D',2)
  press(c,'A',6)
  press(d,'A',5)
  press(d,'S',8)
  press(d,'A',6)
  const crew=[p,b,c,d]
  const sites=crew.map(q=>nearestSite(w,q))
  assert.equal(sites[0].id,STARTER_ID)
  assert.equal(sites[1].id,TIMBER_ID)
  assert.equal(sites[2].type,'depot')
  assert.equal(sites[3].type,'car')
  assert.equal(new Set(sites).size,4)
  for (const q of crew) assert.ok(act('gather',{},q.id).ok)
  step(w,3)
  const materials=campSupplies(w,0,4)
  assert.equal(bagLoad(materials),sites.reduce((sum,t)=>sum+bagLoad(t.loot),0))
  assert.equal(placementError(snapshot(w),'core',0,4,p),'')
  const core={item:'core',x:0,y:4}
  assert.ok(act('build',core).ok)
  assert.equal(act('build',core,b.id).ok,false)
  assert.equal(w.structures.length,1)
  assert.deepEqual(w.camp,{x:1,y:5})
  assert.deepEqual([w.resources.gold,w.resources.wood,w.resources.stone],
    [materials.gold-24,materials.wood-16,materials.stone-4])
  assert.ok(crew.every(q=>!bagLoad(q.bag)))
})

test('a full pack with the wrong mix can be put down, exchanged and partially recovered',()=>{
  const {w,p,act}=world()
  Object.assign(p,{x:2,y:9})
  act('gather',{siteId:STARTER_ID})
  step(w,1.6)
  Object.assign(p,{x:5.9,y:9.9})
  assert.ok(act('gather').ok)
  step(w,1.5)
  assert.equal(act('build',{item:'core',x:0,y:4}).ok,false)
  assert.ok(act('drop').ok)
  const dropped=w.sites.find(s=>s.owner===p.id)
  assert.equal(act('drop').ok,false)
  assert.equal(bagLoad(p.bag),0)
  Object.assign(p,{x:3,y:8})
  act('gather',{siteId:TIMBER_ID})
  step(w,1.3)
  Object.assign(p,{x:dropped.x,y:dropped.y})
  assert.ok(act('gather',{siteId:dropped.id}).ok)
  step(w,.7)
  assert.equal(bagLoad(p.bag),BAG_CAPACITY)
  const left=w.sites.find(s=>s.id===dropped.id)
  assert.equal(bagLoad(left.loot)+bagLoad(p.bag),bagLoad(dropped.loot)+40)
  assert.equal(act('gather',{siteId:dropped.id}).ok,false)
  Object.assign(p,{x:3,y:8})
  assert.ok(act('build',{item:'core',x:0,y:4}).ok)
})
