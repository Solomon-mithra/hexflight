import assert from 'node:assert/strict'
import {Flight,random,stepTime as dt} from './dynamics.mjs'
import {at,bend,marker} from './course.mjs'
import {enterRace,flyIn} from './entry.mjs'
import {createPack} from './pack.mjs'
import {pilot} from './demo.mjs'

// Include Play at either lip of the first viaduct, later viaducts and a
// long idle on the title. No resets, teleports or scoring during the pass.
const waits=[0,1.8,2.3,3,4.3,6.7,18,36,42,71,140]
for(const wait of waits){
 const f=new Flight(true)
 Object.assign(f,{cruising:true,y:51,clearance:51,speed:16,axial:16,catchRandom:random(1627)})
 for(let i=0;i<Math.round(wait/dt);i++){
  f.step({slow:true,x:.058*Math.sin(f.time*.56),y:.036*Math.cos(f.time*.61)},dt)
 }
 const pos=()=>[f.x,f.y,f.s,f.time,f.wave,f.yaw]
 const before=pos(),pack=enterRace(f,o=>createPack(1627,3200,o))
 assert.deepEqual(pos(),before)
 assert.equal(pack.rank(f),1)
 let previous=f.s,place=1
 while(f.entry){
  flyIn(f,pack,dt)
  assert(f.s>previous&&f.s-previous<.5)
  assert(Math.abs(f.x-bend(f.s)-f.lane)<1e-7)
  assert(f.y>=7.59&&Number.isFinite(f.vy))
  const viaduct=at(4*Math.max(0,Math.round((f.s-70)/424)))+26
  if(Math.abs(f.s-viaduct)<3.5)assert(f.y<16||f.y>27,'unsafe descent at '+wait)
  assert([place,place+1].includes(pack.rank(f)))
  previous=f.s;place=pack.rank(f)
 }
 assert.equal(place,7)
 assert(Math.abs(f.s-pack.origin)<1e-8)
 assert.equal(f.startTime,f.time)
 assert.equal(f.distance,0)
 assert.equal(f.hits+f.gates+f.charges+f.dragonCount,0)
 assert.equal(f.cruising,false)
 assert(Math.abs(f.speed-44)<1e-8)
 assert(Math.abs(f.axial-44)<1e-6)
 assert.deepEqual(f.next,marker(0,pack.origin))
 assert(Math.abs(pack.end-f.s-3200)<1e-8)
 let firstAttack,lastAttack
 const run=input=>{
  const prev=pack.incoming
  f.step(input,dt,pack)
  pack.step(f,dt)
  if(!prev&&pack.incoming){
   firstAttack??=f.time-f.startTime
   if(lastAttack!=null)assert(f.time-lastAttack>=6.5-1e-8)
   lastAttack=f.time
  }
 }
 for(let i=0;i<240&&f.s<pack.origin+45;i++)run(pilot(f))
 assert.equal(f.gates,1)
 assert.equal(f.charges,1)
 if(wait===0||wait===1.8||wait===140){
  while(f.s<pack.end&&f.time-f.startTime<110)run(pilot(f))
  assert(f.s>=pack.end)
  assert(firstAttack>1&&firstAttack<6)
  assert(pack.rank(f)>=1&&pack.rank(f)<=7)
  for(let i=0;i<100*120&&pack.bots.some(b=>!b.finishTime);i++)run({})
  assert(pack.bots.every(b=>b.finishTime>f.startTime))
  f.reset()
  assert.equal(f.origin,0)
  assert.equal(f.startTime,0)
  assert.equal(f.entry,null)
 }
}
console.log(waits.length,'continuous starts, viaduct clearance, first gates and 3 complete fields passed')
