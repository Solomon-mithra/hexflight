import {marker,contactWindow} from './course.mjs'
import {fallOffset} from './hazards.mjs'

export const capacity=3
export function startMagic(f){
 Object.assign(f,{charges:0,ward:0,blocks:0,casts:0,lastSpell:'',castKey:'',cooldown:0,
  chargePulse:0,cleared:[],shattered:0,shot:null,burst:null})
}
export function chargeGate(f){
 if(f.charges<capacity){
  f.charges++
  f.chargePulse=.52
  f.event='Gate cleared  ·  +1 charge'
 }else f.event='Gate cleared  ·  Fully charged'
}
function signal(f,text){
 f.event=text;f.eventTime=.82
}
export function cast(f,key,pack){
 if(!f.gorge||f.dragon?.hit||f.cooldown>0||f.hitTime<(f.hardHit?2.37:.28))return false
 if(!f.charges){signal(f,'Fly through a gate to charge');return false}
 if(key==='rival'){
  if(!pack?.fire(f)){signal(f,'No rival in range');return false}
  f.lastSpell='Fulminara'
 }else if(key==='ward'){
  if(f.ward>0)return false
  f.ward=3.3
  f.lastSpell='Aegoria'
 }else{
  const m=f.next.kind==='gate'?marker(f.next.i+1,f.origin):f.next
  const range=m.s-f.s
  if(range>148||range<3.5){signal(f,'Out of range');return false}
  const duration=Math.max(.016,Math.min(.44,range/175,(range-3)/86))
  f.shot={start:f.time,duration,i:m.i}
  f.lastSpell='Fulminara'
 }
 f.casts++;f.charges--;f.cooldown=.72
 signal(f,f.lastSpell)
 return true
}
export function aimAt(f,m){
 const distance=m.s-f.s
 if(m.kind==='tree'){
  const a=Math.max(0,Math.min(1,(64-distance)/33))
  const t=1.37*(1-a*a*(3-2*a)),r=Math.abs(m.x)-1
  return {lane:m.x-m.side*(r*Math.cos(t)-4*Math.sin(t)),y:m.y+r*Math.sin(t)+4*Math.cos(t),s:m.s}
 }
 const [dx,dy]=m.kind==='boulder'?fallOffset(m,distance):[0,0]
 return {lane:m.x+dx,
  y:(m.y||Math.max(3,f.y))+dy,s:m.s}
}
export function absorb(f){
 if(!f.ward)return false
 f.blocks++;f.ward=0
 f.burst={time:f.time,lane:f.lane,s:f.s+1.8,y:f.y,gold:true}
 signal(f,'Ward absorbed hit')
 return true
}
export function advanceMagic(f,dt){
 f.cooldown=Math.max(0,f.cooldown-dt)
 f.ward=Math.max(0,f.ward-dt)
 f.chargePulse=Math.max(0,f.chargePulse-dt)
 if(f.burst&&f.time-f.burst.time>.83)f.burst=null
 if(!f.shot)return
 const {duration,start,i}=f.shot
 if(f.time-start<duration)return
 f.shot=null
 const m=f.next.i===i?f.next:marker(i,f.origin)
 if(m.s<f.s-contactWindow||f.next.i>i)return
 f.cleared.push(i)
 if(f.cleared.length>4)f.cleared.shift()
 f.shattered++
 f.burst={time:f.time,...aimAt(f,m),kind:m.kind,gold:false}
 f.flare=.4
 signal(f,'Spell hit')
}
