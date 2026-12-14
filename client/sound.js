import {pref} from './ui.js'

let ctx,output,noiseBuffer,wind,windFilter,enabled=pref.get('sound',true),nextStep=0,nextNote=0,noteIndex=0
export const hasSound=()=>enabled
export function wake(){
  if(!enabled||!window.AudioContext)return
  if(ctx){if(ctx.state==='suspended')ctx.resume();return}
  ctx=new AudioContext()
  output=ctx.createGain()
  output.gain.value=.48
  output.connect(ctx.destination)
  noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
  const samples=noiseBuffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const air=ctx.createBufferSource()
  air.buffer=noiseBuffer
  air.loop=true
  windFilter=ctx.createBiquadFilter()
  wind=ctx.createGain()
  wind.gain.value=0
  air.connect(windFilter).connect(wind).connect(output)
  air.start()
}
export function toggle(){
  enabled=!enabled
  if(enabled)wake()
  if(output)output.gain.setTargetAtTime(enabled?.48:0,ctx.currentTime,.02)
  pref.set('sound',enabled)
}
function note(f,d,v,delay=0,end=f,kind='sine'){
  if(!enabled||!ctx)return
  const t=ctx.currentTime+delay,g=ctx.createGain(),osc=ctx.createOscillator()
  osc.type=kind
  osc.frequency.value=f
  osc.frequency.exponentialRampToValueAtTime(end,t+d)
  g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(v,t+.012)
  g.gain.exponentialRampToValueAtTime(.0001,t+d)
  osc.connect(g).connect(output)
  osc.start(t)
  osc.stop(t+d+.005)
}
function rustle(d,v,hz) {
  if(!ctx||!enabled)return
  const t=ctx.currentTime,g=ctx.createGain(),source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  filter.frequency.value=hz
  source.buffer=noiseBuffer
  g.gain.setValueAtTime(v,t)
  g.gain.exponentialRampToValueAtTime(.0001,t+d)
  source.connect(filter).connect(g).connect(output)
  source.start(t,Math.random())
  source.stop(t+d)
}
export function sound(event) {
  switch(event){
    case 'warning':case 'wave':
      for(const f of [98,147,196])note(f,1.8,.094,0,f*.94,'sawtooth')
      rustle(.9,.18,740);break
    case 'lost':case 'warn':note(149,.56,.3,0,75,'triangle');break
    case 'won':case 'enter':case 'ping': [196,293.66,392,440].forEach((f,i)=>note(f,1.9,.12,i*.16));break
    case 'boost':rustle(1.2,.37,2550);note(109,.9,.38,0,228,'triangle');break
    case 'demolish':case 'repair':case 'upgrade':case 'build':
      rustle(.42,.24,1050);note(142,.15,.5,0,84,'triangle');note(336,.47,.13,.13);note(702,.47,.06,.13);break
    default:note(361,.09,.13,0,185,'triangle')
  }
}
export function ambient(s){
  if(!ctx||!enabled)return
  const t=ctx.currentTime
  if(!s||s.paused||document.hidden||['won','lost'].includes(s.phase)){
    wind.gain.setTargetAtTime(0,t,.12);return
  }
  const battle=s.phase==='wave'
  windFilter.frequency.setTargetAtTime((battle?720:344)+Math.sin(t/4)*130,t,.8)
  wind.gain.setTargetAtTime(battle?.091:.046,t,.5)
  if(battle&&t>nextStep){
    const strikes=s.effects.filter(a=>a.type!=='death')
    if(strikes.length){
      const e=strikes.at(-1)
      rustle(.23,.15,e.type==='coil'?3150:850)
      note(e.type==='coil'?341:95,.22,.118,0,56,'triangle')
    }
    if(s.zombies.some(z=>z.attacking))note(78,.41,.37,0,37)
    nextStep=t+.22
  }
  if(t>=nextNote){
    const line=battle?[73,55,65,73,55,82,69,55]:[146.83,220,261.63,329.63,220,196,130.81,164.81]
    const f=line[noteIndex%line.length]
    note(f,3.5,.072);note(f*1.502,3,.023,.06)
    if(noteIndex%4===0)note(73.42,5,.046)
    noteIndex++
    nextNote=t+(battle?.7:noteIndex%4===0?9:1.72)
  }
}
