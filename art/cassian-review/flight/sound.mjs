import {impacts} from './impacts.mjs'
import bank from '../../../public/audio/gorge/flight.mp3?inline'
import cues from '../../../public/audio/gorge/cues.json'
import {blastTime,splashTime} from './dive.mjs'

const limit=x=>Math.min(1,Math.max(0,x))
const vary=()=>.94+Math.random()*.12

// The air and spray are continuous. Crossfade inside the decoded bank to
// avoid codec padding and keep the two layers on independent clocks.
function ambience(ctx,buffer,bus,name,offset,length,fade){
 const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
 const start=cues[name][0]+offset,n=Math.round(fade*buffer.sampleRate)
 const first=Math.round(start*buffer.sampleRate),end=Math.round((start+length)*buffer.sampleRate)
 for(let c=0;c<buffer.numberOfChannels;c++){
  const data=buffer.getChannelData(c)
  for(let i=0;i<n;i++){
   const a=i/(n-1)*Math.PI/2
   data[end-n+i]=data[end-n+i]*Math.cos(a)+data[first+i]*Math.sin(a)
  }
 }
 gain.gain.value=0
 source.buffer=buffer;source.loop=true
 source.loopStart=(first+n)/buffer.sampleRate
 source.loopEnd=end/buffer.sampleRate
 source.connect(gain);gain.connect(pan);pan.connect(bus)
 source.start(0,source.loopStart)
 return (t,level,rate,side)=>{
  gain.gain.setTargetAtTime(level,t,.09)
  source.playbackRate.setTargetAtTime(rate,t,.16)
  pan.pan.setTargetAtTime(side,t,.10)
 }
}

export function effects(ctx){
 const bus=ctx.createGain(),noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
 const sounds=impacts(ctx),active=new Set()
 function track(source){
  active.add(source)
  source.onended=()=>active.delete(source)
 }
 function play(buffer,t,volume,rate,side=0,offset=0,duration=buffer.duration){
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer
  source.playbackRate.value=rate
  gain.gain.value=volume
  source.connect(gain)
  if(side){
   const pan=ctx.createStereoPanner()
   pan.pan.setValueAtTime(side,t)
   pan.pan.linearRampToValueAtTime(side*.2,t+duration/rate)
   gain.connect(pan);pan.connect(bus)
  }else gain.connect(bus)
  track(source)
  source.start(t,offset,duration)
 }
 const data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 bus.gain.value=.68
 bus.connect(ctx.destination)
 let samples,air,spray
 const ready=fetch(bank).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buffer=>{
  samples=buffer
  air=ambience(ctx,buffer,bus,'wind',.09,9,.48)
  spray=ambience(ctx,buffer,bus,'splash',.24,1.65,.32)
 }).catch(error=>console.warn('Flight effects unavailable',error))
 function cue(name,t,volume,rate=1,side=0){
  if(samples)play(samples,t,volume,rate,side,...cues[name])
 }
 // Leave the original transients, discharges and debris on the spells.
 function transient(at,from,to,duration,volume,hiss=true){
  const g=ctx.createGain(),v=hiss?ctx.createBufferSource():ctx.createOscillator()
  if(hiss)v.buffer=noise
  const node=hiss?ctx.createBiquadFilter():v
  if(hiss){node.type='bandpass';node.Q.value=1.46;v.connect(node)}
  node.frequency.setValueAtTime(from,at)
  node.frequency.exponentialRampToValueAtTime(to,at+duration)
  g.gain.setValueAtTime(0,at)
  g.gain.linearRampToValueAtTime(volume,at+.014)
  g.gain.exponentialRampToValueAtTime(.0001,at+duration)
  node.connect(g);g.connect(bus)
  track(v)
  v.start(at);v.stop(at+duration+.01)
 }
 function contact(kind,t,hard,side){
  const power=hard?.6:.4
  if(kind==='spell')play(sounds.lightning,t,.73,.93)
  else if(kind==='bolt')cue('storm',t,power,vary(),side)
  else if(kind==='tree')cue('wood',t,power,vary(),side)
  else if(kind==='tornado'){
   cue('dash',t,.46,.69,side)
   cue('thump',t,.47,.8)
  }else if(hard||kind==='boulder'||kind==='bridge'){
   cue('stone',t,power,vary()*(kind==='boulder'?.83:kind==='bridge'?1.12:1),side)
  }else{
   cue('scrape',t,.42,vary(),side)
   cue('thump',t,.23,1.19)
  }
 }

 // Predict the closest approach so the loudest part of a pass arrives
 // beside the rider. Ignore small changes of order when flying in formation.
 const lastPass=new WeakMap()
 function traffic(f,pack,t){
  if(!pack||f.cruising)return
  for(const b of pack.bots){
   const closing=b.axial-f.axial
   if(b.finishTime!=null||Math.abs(closing)<6||t-(lastPass.get(b)??-Infinity)<1.6)continue
   const dt=(f.s-b.s)/closing
   if(dt<0||dt>.27)continue
   const lateral=b.lane-f.lane,distance=Math.hypot(lateral,b.y-f.y)
   if(distance>13)continue
   lastPass.set(b,t)
   cue('pass',t,.34*(1-distance/16),vary(),Math.sign(lateral)*.78)
  }
 }
 let prev={},silent=false,lastDash=-Infinity
 function tick(f,t=ctx.currentTime,pack){
  if(!samples&&f.entry)return
  if(silent){
   bus.gain.setTargetAtTime(.68,t,.01)
   silent=false
  }
  const entry=f.entry?.elapsed
  if(entry!=null){
   if(entry<.3&&prev.entry==null)cue('latch',t,.42,.94)
   const last=prev.entry<=entry?prev.entry:entry-.09
   for(let i=0;i<6;i++){
    // Vary the rustle of cloth and the rush of air with the rider's distance.
    const cloth=i===1||i===4,rate=[1.03,1.32,1.14,.86,1.54,1.08][i]
    const start=.56+i*.3-(cloth?.46:.26)/rate
    if(last<start&&entry>=start)cue(cloth?'dash':'pass',t,[.24,.13,.14,.23,.09,.2][i],rate,i%2 ? .82 : -.82)
   }
  }else traffic(f,pack,t)

  const pace=limit(f.speed/80),banking=Math.min(.5,Math.max(-.5,f.roll||0))
  air?.(t,.024+.12*pace+.055*Math.abs(banking),.65+.52*pace,banking)
  spray?.(t,limit((2.55-f.y)*.9)*(.24+.36*pace),.71+.48*pace,-banking)
  if(f.boost>.32&&prev.boost<=.32&&t-lastDash>1.55){
   lastDash=t
   cue('dash',t,.21,1.34*vary())
  }
  const changed=key=>f[key]>(prev[key]??f[key])
  const sky=f.dragon?.time||0
  if(sky>0&&!prev.sky)cue('dragon',t,.84,1.04,f.dragon.side*.6)
  if(sky>=blastTime&&prev.sky<blastTime)cue('thump',t,.48,.74)
  if(sky>=splashTime&&prev.sky<splashTime)cue('splash',t,.83,1.13)

  const fracture=f.fracture&&f.fracture.time!==prev.fracture&&f.time-f.fracture.time<.1
  if(changed('hits'))contact(f.contactType,t,f.hardHit,f.kick*.4)
  else if(fracture)contact(f.fracture.wood?'tree':'bridge',t,false,f.fracture.side*.4)
  if(changed('rivalHits')){
   play(sounds.lightning,t,.54,1.28)
   transient(t+.045,635,1350,.34,.105,false)
  }
  if(changed('gates'))cue('gate',t,f.chargePulse>0?.39:.26,.91+.04*f.charges)
  if(f.outro&&f.outro.elapsed<.15&&!prev.outro)cue('chime',t,.37,.84)
  if(changed('casts'))transient(t,360,4700,.67,.25)
  if(changed('shattered')){
   play(sounds.lightning,t,.39,1.17)
   const kind=f.burst?.kind
   if(kind==='tree')play(sounds.wood,t+.027,.84*.61,.94+.15*Math.random())
   else if(['bridge','boulder'].includes(kind))play(sounds.stone,t+.027,.64*.61,(kind==='bridge'?1.12:.83)+.09*Math.random())
  }
  if(changed('blocks')){
   transient(t,3410,135,.76,.52)
   transient(t,162,37,.54,.25,false)
   for(let j=0;j<6;j++)transient(t+.043*j,4850,620,.12,.21)
  }
  prev={sky,entry,outro:!!f.outro,boost:f.boost,fracture:f.fracture?.time,rivalHits:f.rivalHits,hits:f.hits,gates:f.gates,casts:f.casts,shattered:f.shattered,blocks:f.blocks}
 }
 function silence(t=ctx.currentTime){
  silent=true
  bus.gain.setTargetAtTime(0,t,.005)
  for(const source of active)source.stop(t+.025)
  active.clear()
  prev={entry:prev.entry,fracture:prev.fracture,sky:prev.sky,outro:prev.outro}
 }
 return {tick,silence,ready}
}
