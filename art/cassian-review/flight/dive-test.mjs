import {Flight,stepTime,random} from './dynamics.mjs'
import {canopyLine,ceiling,blastTime,splashTime} from './dive.mjs'
import {createPose} from './pose.mjs'
import {createPack} from './pack.mjs'
import {cast} from './magic.mjs'
import assert from 'node:assert/strict'

for(const fast of [true,false])for(const direction of [-1,1]){
 const f=new Flight(true),pose=createPose(),pack=createPack(2000)
 f.catchRandom=random(2000)
 let high=0,steep=0,lowest=Infinity,roll=0,hit=0,skim=0,top=0
 for(let i=0;i<120*9;i++){
  const before=f.y
  const attack=f.dragon
  const y=attack&&direction<0?-1:1
  f.step({y,fast,x:i<25?.4*direction:0})
  pack.step(f,stepTime)
  pose.update(f)
  assert(pose.matrices.every(m=>m.elements.every(Number.isFinite)))
  assert(Math.abs(f.y-before)<.55)
  assert(f.y>=1.04&&f.y<=ceiling+1)
  high=Math.max(high,f.y)
  if(!f.dragon){
   if(f.dragonCount>0)break
   assert(before<canopyLine)
   continue
  }
  const d=f.dragon
  assert.equal(d.hit,d.time>=blastTime)
  assert.equal(d.skim,d.time>=splashTime)
  if(!d.hit)continue
  if(!hit){
   assert(d.time-blastTime<stepTime+.000001)
   assert(f.impact>.7)
   hit=f.time
   top=f.y
   f.charges=1
   assert(!cast(f,'ward'))
  }
  if(d.skim){
   if(!skim)skim=f.time
   assert.equal(f.y,1.04)
  }
  roll=Math.max(roll,Math.abs(f.roll))
  steep=Math.min(steep,f.pitch)
  lowest=Math.min(f.y,lowest)
 }
 assert(high>=canopyLine&&hit&&skim&&steep<-.94&&roll>.27)
 assert(Math.abs(skim-hit-(splashTime-blastTime))<stepTime+.00001)
 assert.equal(lowest,1.04)
 assert(!f.dragon&&f.dragonCount===1&&f.hits===0)
 for(let k=0;k<48;k++)f.step({x:direction,y:1,fast:true})
 assert(f.y>3&&f.vx*direction>3)
 console.log({fast,direction,top:top.toFixed(1),pitch:Math.round(steep*180/Math.PI),skim:skim.toFixed(2)})
 f.reset()
 assert(!f.dragon&&!f.dragonCount)
}
// Boost straight, start climbing after the first gate and release
// exactly at the skim. This places the rider inside the next lightning bolt.
const bolt=new Flight(true)
for(let k=0;k<120*8;k++){
 const y=k>=112&&!bolt.dragon?.skim&&!bolt.dragonGrace?1:0
 bolt.step({fast:!bolt.dragon?.skim&&!bolt.dragonGrace,y})
 if(bolt.dragonGrace>0)assert.equal(bolt.hits,0)
}
assert(bolt.next.i>=4&&!bolt.hits&&!bolt.dragonGrace&&bolt.dragonCount===1)
const glen=new Flight(false)
for(let i=0;i<120*10;i++)glen.step({fast:true,y:1})
assert(glen.y>canopyLine&&!glen.dragonCount)
const repeat=new Flight(true)
for(let i=0;i<120*15;i++)repeat.step({fast:true,y:1})
assert(repeat.dragonCount>=2)
console.log('Passed both approaches, attack timing, plunge, water skim, control recovery, repeat and glen checks.')
