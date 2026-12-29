import assert from 'node:assert/strict'
import {Flight,stepTime as dt,random} from './dynamics.mjs'
import {at,bend,collide,marker,hasViaduct} from './course.mjs'
import {createPack} from './pack.mjs'
import {pilot} from './demo.mjs'
import {createPose} from './pose.mjs'
import {beginCruise,cruiseStep,cruiseDuration,enterRace,flyIn} from './entry.mjs'

const motion=f=>[f.s,f.x,f.y,f.lane,f.axial,f.vx,f.vy,f.speed,f.time,f.wave,f.roll,f.pitch,f.yaw]
const pose=createPose()
let above=0,below=0
function finish(s,height,speed){
 const f=new Flight(true)
 Object.assign(f,{s,y:height,speed,axial:speed,x:bend(s)+5,
  lane:5,vx:-8,vy:-3,time:50,distance:3321,wave:210,roll:.4,pitch:.19,boost:.91,
  catchRandom:random(167),gates:8,avoided:7,hits:4,rivalHits:2,casts:4,charges:3,
  ward:2,blocks:1,cooldown:.6,shot:{},burst:{},fracture:{},event:'Hit',eventTime:.7,
  dragonCount:1,dragonGrace:.5,cleared:[1,3]})
 return f
}
function glide(f){
 const before=motion(f)
 beginCruise(f)
 assert.deepEqual(motion(f),before)
 assert.equal(f.outro.distance,3321)
 assert(f.cruising&&!f.dragon&&!f.shot&&!f.burst&&!f.fracture&&!f.event)
 assert.equal(f.gates+f.hits+f.casts+f.charges+f.blocks+f.distance+f.cooldown+f.ward+
  f.avoided+f.rivalHits+f.dragonCount+f.dragonGrace+f.cleared.length,0)
 let ticks=0,prior=f.s
 while(f.outro){
  const x=f.x,y=f.y
  cruiseStep(f,dt)
  assert(++ticks<=Math.ceil(cruiseDuration/dt))
  assert(f.s>prior&&f.s-prior<.75&&Math.abs(f.x-x)<1&&Math.abs(f.y-y)<.65)
  assert(Math.abs(f.x-bend(f.s)-f.lane)<1e-7)
  assert(!f.dragon&&f.y>=1.04&&motion(f).every(Number.isFinite))
  const pier=at(4*Math.round((f.s-70)/424))+26
  if(Math.abs(f.s-pier)<4&&hasViaduct(pier,f.finishLine)){
   assert(Math.abs(f.lane)<12)
   if(f.y<16)below++
   else{assert(f.y>34,'deck crossing at '+f.s+' altitude '+f.y);above++}
  }
  if(f.fall){pose.update(f);assert(pose.focus.toArray().every(Number.isFinite))}
  prior=f.s
 }
 assert.equal(ticks,Math.round(cruiseDuration/dt))
 assert.equal(f.y,51)
 assert.equal(f.speed,16)
 assert(!f.hardHit&&!f.fall&&!f.impact&&!f.kick)
 assert(f.cruising&&f.distance===0)
}

// The race origin can move. Sample both lips of the arch and approaches
// at racing speed, after a collision and during a high dragon descent.
const pier=at(32)+26
for(const speed of [10,44,82])for(const h of [1.04,11,41,66]){
 for(const lead of [-12,-3,0,3,8,17,26,45,65,90,116,153,190,228,256]){
  const f=finish(pier-lead,h,speed)
  if(h>40){f.vy=-43;f.dragon={hit:true,time:2.15}}
  glide(f)
 }
}
// For a finish level with the stone, leave enough space for a turn.
for(const y of [19,23,25,29,33])for(const vy of [-37,17]){
 const f=finish(pier-32,y,80)
 f.vy=vy
 glide(f)
}
assert(above&&below)
for(const dx of [-6,0,5,34]){
 const f=finish(pier-dx,22,80)
 f.finishLine=f.s
 assert(!hasViaduct(pier,f.finishLine))
 glide(f)
}

for(const wait of [0, .21, .72, 1.83, 2.6]){
 const f=finish(3230,7.6,74)
 f.ward=f.dragonGrace=0
 collide(f,'rock',1,true)
 for(let i=0;i<wait/dt;i++)f.step({},dt)
 f.distance=3321
 assert(f.fall)
 glide(f)
 for(let i=0;i<wait*1200;i++)cruiseStep(f,dt)
 assert(Math.abs(f.y-51)<1&&Math.abs(f.speed-16)<.6)
 const before=motion(f),pack=enterRace(f,o=>createPack(33,3200,o))
 assert.deepEqual(motion(f),before)
 while(f.entry)flyIn(f,pack,dt)
 assert(!f.cruising&&!f.outro&&!f.fall&&!f.dragon)
 assert.equal(f.distance+f.gates+f.hits+f.charges,0)
 assert.deepEqual(f.next,marker(0,pack.origin))
 while(f.s<pack.origin+45)f.step(pilot(f),dt,pack)
 assert.equal(f.gates,1)
}
console.log('190 finish paths, both viaduct routes, five catch recoveries and relaunches passed')
