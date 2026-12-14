import { ROLES, WAVE_SIZES } from '../shared/catalog.js'
import { LIMIT } from './interaction.js'
import { settlement, ok, fail, log, construction, harvest, effect } from './settlement.js'
import { combat, scouts, patrol } from './horde.js'

const sides = {N:'北',S:'南',W:'西',E:'东'}
const approaches = [['E'],['E','W'],['N','S','E'],['N','W','S','E'],['N','S','W','E']]

export function createWorld(seed,daySeconds=150) {
  if (!Number.isFinite(daySeconds) || daySeconds<=0) daySeconds = 150
  const w = {
    seed:seed>>>0,rng:seed>>>0,daySeconds,layout:0,serial:0,elapsed:0,
    day:1,hour:8,phase:'build',wave:1,totalWaves:WAVE_SIZES.length,nextWaveIn:daySeconds/2,
    approach:[...approaches[0]],waveSize:WAVE_SIZES[0],waveAge:0,spawned:0,
    resources:{gold:300,wood:175,stone:128},rates:{},tickIn:5,infection:0,kills:0,
    players:{},structures:[],terrain:[],zombies:[],effects:[],pings:[],activity:[],log:[],
    boostCooldown:0,boostLeft:0
  }
  settlement(w)
  scouts(w)
  log(w,'按 7 选择隔离墙，拖过东侧两格缺口。')
  return w
}

export function addPlayer(w,id,name,role) {
  if (Object.hasOwn(w.players,id)) return w.players[id]
  const players = Object.values(w.players)
  if (typeof id !== 'string' || !id || id in Object.prototype || players.length>=4) return null
  if (!Object.hasOwn(ROLES,role) || players.some(p => p.role === role)) {
    role = Object.keys(ROLES).find(k => !players.some(p => p.role === k))
  }
  const player = {id,name,role,online:true,ready:false}
  w.players[id] = player
  return player
}

export function setOnline(w,id,online) {
  if (!Object.hasOwn(w.players,id)) return
  const p = w.players[id]
  p.online = !!online
  if (!p.online) p.ready = false
}

const over = w => w.phase === 'lost' || w.phase === 'won'
const countdown = (seconds,dt) => seconds-dt<1e-8 ? 0 : seconds-dt

function clock(w,dt) {
  const hours = w.hour+24*dt/w.daySeconds
  const rounded = Math.round(hours*1e10)/1e10
  w.day += Math.floor(rounded/24)
  w.hour = rounded%24
}

function early(w) {
  if (over(w) || w.phase === 'wave' || w.nextWaveIn<=3) return
  const voters = Object.values(w.players).filter(p=>p.online)
  if (!voters.length || voters.some(p=>!p.ready)) return
  // Skip the wait, never the cost or cooldown. Only real simulation ticks
  // produce goods, remove infection and recharge the shared boost.
  clock(w,w.nextWaveIn-3)
  w.nextWaveIn = 3
  w.phase = 'warning'
  log(w,'全员准备就绪，3 秒后迎敌。')
}

export function applyAction(w,id,a) {
  const p = Object.hasOwn(w.players,id) && w.players[id]
  if (!p?.online || !a || typeof a !== 'object') return fail('指挥官不在线')
  if (over(w)) return fail('本局已经结束')
  switch (a.type) {
    case 'ping':
      if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || Math.abs(a.x)>LIMIT || Math.abs(a.y)>LIMIT) return fail('标记超出地图')
      w.pings = w.pings.filter(v => v.player!==id)
      w.pings.push({id:++w.serial,player:id,x:a.x,y:a.y,name:p.name,life:5})
      return ok('已向队友标记位置')
    case 'ready':
      if (w.phase==='wave' || w.nextWaveIn<=3) return fail('本波已开始倒计时')
      p.ready = !p.ready
      early(w)
      return ok(p.ready ? '已准备迎敌' : '已取消准备')
    case 'boost':
      if (w.phase!=='wave') return fail('尸潮来袭时可启动应急供电')
      if (w.boostCooldown>0) return fail('应急供电尚未冷却')
      if (w.infection>=95) return fail('感染过高，无法启动应急供电')
      w.boostCooldown = 75
      w.boostLeft = 10
      w.infection += 5
      effect(w,'boost',{x:0,y:0},{x:0,y:0},1.1)
      log(w,p.name+' 启动应急供电，全城防御塔攻速翻倍 10 秒。')
      return ok('应急供电 · 感染 +5')
    case 'build':
    case 'repair':
    case 'demolish':
    case 'upgrade':
      return construction(w,p,a)
    default: return fail('未知指令')
  }
}

function lose(w) {
  if (w.infection<100 && w.structures[0].hp>0) return false
  w.phase = 'lost'
  log(w,w.infection>=100 ? '感染席卷全城，聚落沦陷。' : '客运站失守，救援车队无法进入。')
  return true
}

function advanceWave(w) {
  if (w.wave===w.totalWaves) {
    w.phase = 'won'
    log(w,'救援车队已抵达，聚落守住了最后一道防线！')
    return
  }
  w.wave++
  w.waveSize = WAVE_SIZES[w.wave-1]
  w.approach = [...approaches[w.wave-1]]
  w.phase = 'build'
  w.nextWaveIn = (20-w.hour+24)%24*w.daySeconds/24
  if (w.nextWaveIn < 20) w.nextWaveIn += w.daySeconds
  w.spawned = w.waveAge = 0
  scouts(w)
  log(w,'第 '+(w.wave-1)+' 波已清除。下一波来自'+w.approach.map(k=>sides[k]).join('、')+'方。')
}

function tick(w,dt) {
  w.elapsed += dt
  clock(w,dt)
  w.boostLeft = countdown(w.boostLeft,dt)
  w.boostCooldown = countdown(w.boostCooldown,dt)
  for (const s of w.structures) if (s.recovery>0) s.recovery=countdown(s.recovery,dt)
  for (const key of ['pings','effects','activity']) {
    if (w[key].length) w[key] = w[key].filter(v => (v.life-=dt)>0)
  }
  w.tickIn = countdown(w.tickIn,dt)
  if (!w.tickIn) {
    w.tickIn = 5
    harvest(w)
    if (lose(w)) return
  }
  if (w.phase !== 'wave') {
    w.nextWaveIn = countdown(w.nextWaveIn,dt)
    if (w.nextWaveIn<=15+1e-8 && w.phase==='build') {
      w.phase='warning'
      log(w,'尸潮将在 15 秒内抵达，注意'+w.approach.map(k=>sides[k]).join('、')+'侧防线。')
    }
    if (w.nextWaveIn>0) {
      patrol(w,dt)
      return
    }
    w.phase = 'wave'
    for (const p of Object.values(w.players)) p.ready = false
    log(w,'第 '+w.wave+' 波尸潮到达，规模 '+w.waveSize+'。')
  }
  combat(w,dt)
  if (!lose(w) && w.spawned>=w.waveSize && !w.zombies.length) advanceWave(w)
}

export function step(w,dt) {
  if (!Number.isFinite(dt) || dt<=0 || over(w) || !Object.values(w.players).some(p=>p.online)) return
  early(w)
  for (let t=dt;t>1e-8 && !over(w);t-=0.05) tick(w,Math.min(0.05,t))
}

const round = n => Math.round(n*1000)/1000
export function snapshot(w) {
  return {
    seed:w.seed,daySeconds:w.daySeconds,day:w.day,hour:Math.floor(w.hour*1e5)/1e5,
    phase:w.phase,wave:w.wave,totalWaves:w.totalWaves,nextWaveIn:round(w.nextWaveIn),
    approach:[...w.approach],waveSize:w.waveSize,remaining:w.waveSize-w.spawned+w.zombies.length,
    resources:{...w.resources},rates:{...w.rates},tickIn:round(w.tickIn),infection:w.infection,kills:w.kills,
    players:Object.values(w.players).map(p=>({...p})),
    structures:w.structures.map(({cooldown,recovery,...s})=>({...s,recovery:round(recovery)})),
    terrain:w.terrain.map(t=>({...t})),
    zombies:w.zombies.map(z=>({
      id:z.id,x:round(z.x),y:round(z.y),kind:z.kind,hp:z.hp,maxHp:z.maxHp,
      dir:round(z.dir),slow:round(z.slow),attacking:z.attacking
    })),
    effects:w.effects.map(v=>({...v,life:round(v.life)})),
    pings:w.pings.map(v=>({...v,life:round(v.life)})),
    activity:w.activity.map(v=>({...v,life:round(v.life)})),
    log:[...w.log],boostCooldown:round(w.boostCooldown),boostLeft:round(w.boostLeft)
  }
}
