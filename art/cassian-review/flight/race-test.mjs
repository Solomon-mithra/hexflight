import {pilot} from './demo.mjs'
import {slip,rideAgain} from './fall.mjs'
import {cast,capacity} from './magic.mjs'
import {createPose} from './pose.mjs'
import {bootWake} from './wake.mjs'
import {Scene,Group,Vector3,Quaternion} from 'three'
import assert from 'node:assert/strict'
import {Flight,stepTime,random} from './dynamics.mjs'
import {skyClock,cycleMetres} from './sky.mjs'
import {marker,span,strikes,slope,bend} from './course.mjs'
import {shoreline} from './water.mjs'

// A water edge belongs to the same two vertices as the dry shore.
for(const h of [[1,1,-2,-1],[-1,-1,1,-.1],[0,-1,-1,1],[3,-.01,2,-1]]){
 const a=Float32Array.from([0,h[0],0,1,h[1],0,0,h[2],-1,1,h[3],-1])
 const [land,lake]=shoreline(a,[1,1,1,1],[0,1,2,2,1,3])
 assert.equal(land.attributes.position,lake.attributes.position)
 const p=land.attributes.position
 let area=0
 const borders=[]
 for(const part of [land,lake]){
  const e=part.index.array,edge=new Set()
  for(let i=0;i<e.length;i+=3){
   const a=e[i],b=e[i+1],c=e[i+2]
   const twice=(p.getX(c)-p.getX(a))*(p.getZ(b)-p.getZ(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))
   assert(twice>=0)
   area+=twice*.5
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    assert(part===lake?p.getY(u)<=0:p.getY(u)>=0)
    if(!p.getY(u)&&!p.getY(v))edge.add(Math.min(u,v)+':'+Math.max(u,v))
   }
  }
  borders.push(edge)
 }
 assert.deepEqual(borders[0],borders[1])
 assert(Math.abs(area-1)<1e-6)
}
const clock=skyClock()
clock.update(0)
const start=clock.u.horizon.value.clone()
clock.update(cycleMetres*.42)
assert.equal(clock.u.night.value,1)
assert(clock.u.moon.value.y>0&&clock.u.sun.value.y<0)
clock.update(cycleMetres*.8)
assert(clock.u.night.value<.1&&clock.u.sun.value.y>0)
clock.update(cycleMetres)
assert(start.equals(clock.u.horizon.value))
for(let i=1;i<1200;i+=2){
 const m=marker(i)
 if(m.kind==='bridge'){
  assert(strikes(m,0,m.y,0))
  assert(!strikes(m,0,4,0)&&!strikes(m,0,13.5,0))
 }else assert(!strikes(m,-m.side*7.8,7.7,0))
 if(m.kind==='tree')assert(!strikes(m,0,15.94,0))
 const h=.0001
 assert(Math.abs(slope(m.s)-(bend(m.s+h)-bend(m.s-h))/(2*h))<1e-6)
}
// Release the stick off-centre. A straight section must preserve the line.
// Isolate the first full hairpin from hazard hits to compare steering input.
{
 const f=new Flight(true)
 Object.assign(f,{s:10,lane:6,x:bend(10)+6,next:marker(2)})
 while(f.s<106)f.step({})
 assert(Math.abs(f.lane-6)<.001)
}
function hairpin(input){
 const f=new Flight(true)
 Object.assign(f,{s:585,x:bend(585),next:marker(8)})
 for(let i=0;i<15*120&&f.s<763;i++)f.step(input)
 assert(f.s>=763,'Steering assist must carry the broom through the bend')
 return f
}
const outside=hairpin({fast:true}),inside=hairpin({fast:true,x:-.55})
const normal=hairpin({}),braked=hairpin({slow:true})
assert(normal.steering===0&&normal.yaw>1.2&&!normal.hits)
assert(outside.hits>=1&&outside.contactType==='wall'&&outside.lane>12)
assert(inside.hits===0&&Math.abs(inside.lane)<10)
assert(braked.lane>0&&braked.lane<normal.lane*.6&&normal.lane>12)
const flight=new Flight(true)
const step=(n,control)=>{for(let j=0;j<n;j++)flight.step(control)}
const fast={fast:true}
const crash=(control,kind,hard)=>{
 flight.reset()
 for(let i=0;i<1600&&!flight.hits;i++)flight.step(control)
 assert.equal(flight.contactType,kind)
 assert.equal(flight.hardHit,hard)
 assert(flight.speed<23)
}
crash({x:-1,slow:true},'wall',false)
assert(flight.kick===-1&&flight.vx>0)
crash({x:1,fast:true},'wall',true)
assert(flight.kick===1&&flight.vx<0)
crash({slow:true},'tree',false)
crash(fast,'tree',true)
step(120,fast)
assert(flight.speed<20&&flight.boost<.01)
step(260,fast)
assert(flight.speed>40&&flight.boost>.8)
flight.reset()
step(120*8,fast)
// The unsteered broom now drifts clear of the middle column on the S-bend.
assert.equal(flight.hits,1)
assert.equal(flight.avoided,1)
assert.equal(flight.next.i,4)
assert(flight.gates===1)
for(const spell of ['ward','strike']){
 flight.reset()
 assert(!cast(flight,spell))
 step(189,fast)
 assert.equal(flight.charges,1)
 step(145,{fast:true,cast:spell})
 assert.equal(flight.casts,1)
 assert(!flight.hits&&!flight.charges)
 assert.equal(spell==='ward'?flight.blocks:flight.shattered,1)
 assert.equal(flight.next.i,2)
}
flight.reset()
step(140,{y:1,fast:true})
step(220,fast)
assert.equal(flight.avoided,1)
assert.equal(flight.hits,0)
assert.equal(flight.charges,0)
assert.equal(flight.gates,0)
assert.equal(flight.chargePulse,0)
for(const initial of [0,1,capacity]){
 flight.reset()
 flight.charges=initial
 while(flight.s<marker(0).s-1)flight.step(fast)
 assert.equal(flight.charges,initial)
 assert.equal(flight.gates,0)
 const before=flight.speed
 while(flight.next.i===0)flight.step(fast)
 assert.equal(flight.gates,1)
 assert(flight.speed>before+5)
 assert.equal(flight.charges,Math.min(capacity,initial+1))
 assert.equal(flight.chargePulse>0,initial<capacity)
 step(24,fast)
 assert.equal(flight.charges,Math.min(capacity,initial+1))
}
flight.reset()
for(let i=0;i<120*180;i++){
 flight.step(pilot(flight))
 assert(Number.isFinite(flight.pitch+flight.yaw+flight.roll))
 assert(Math.abs(flight.lane)<=span(flight.s)-.799)
 assert(flight.charges<=3)
}
console.log({gates:flight.gates,avoided:flight.avoided,hits:flight.hits,distance:flight.distance})
assert(flight.avoided>=60&&flight.gates>=60&&flight.hits===0&&flight.charges===3)
flight.reset()
assert(!flight.hits&&!flight.gates&&!flight.eventTime&&!flight.avoided&&!flight.lane&&!flight.ward&&!flight.charges)
for(let i=0;i<120/stepTime;i++){
 flight.step({x:i%340>170?1:-1,y:i%700>350?1:-1,fast:true})
 assert(flight.y>=1.04&&flight.y<69)
 assert(Math.abs(flight.lane)<=span(flight.s)-.799)
}
// Inspect both sides of each catch at the physics rate. A hand in
// contact must be on the shaft, and cannot lengthen either bone.
const bones=[
 [[-.18,.341,.502],[-.193,.113,.563],[-.087,-.08,.727]],
 [[.18,.341,.385],[.182,.09,.414],[.096,-.097,.587]]
].map(arm=>arm.map(p=>new Vector3(...p)))
for(const side of [-1,1]){
 const f=new Flight(true),pose=createPose(),variants=new Set()
 f.catchRandom=random(2000)
 for(let n=0;n<6;n++){
  f.reset()
  while(!f.hits)f.step(fast)
  f.kick=f.fall.side=side
  variants.add(f.fall.hand)
  const old=[]
  for(let k=0;k<330;k++){
   pose.update(f)
   const {hands,matrices:m}=pose
   if(k===20)assert(hands.every(hand=>hand.free>.9))
   if(k===77){
    assert.equal(hands.filter(hand=>!hand.free).length,f.fall.hand==='both'?2:1)
    assert(hands[f.fall.primary].pivot.z<.17)
   }
   if(k>64)assert(hands.some(hand=>!hand.free))
   for(const [i,[s,e,w]] of bones.entries()){
    const hand=hands[i],upper=m[5+2*i],fore=m[6+2*i]
    const a=s.clone().applyMatrix4(m[3]),b=e.clone().applyMatrix4(upper),c=w.clone().applyMatrix4(fore)
    assert(a.distanceTo(s.clone().applyMatrix4(upper))<.00001)
    assert(b.distanceTo(e.clone().applyMatrix4(fore))<.00001)
    assert(c.distanceTo(hand.wrist)<.00001)
    if(k>20&&k<277){
     assert(Math.abs(a.distanceTo(b)-s.distanceTo(e))<.00001)
     assert(Math.abs(b.distanceTo(c)-e.distanceTo(w))<.00001)
    }
    if(!hand.free){
     const {x,y,z}=hand.pivot
     assert(Math.hypot(x-.006,y+.223-.038*z-.157*Math.max(z-.495,0))<.00001)
    }
    for(const [j,q] of [hand.rotation,...[upper,fore].map(m=>new Quaternion().setFromRotationMatrix(m).normalize())].entries()){
     if(k>144)assert(q.angleTo(old[i*3+j])<.32,'arm snapped during pull')
     old[i*3+j]=q.clone()
    }
   }
   f.step(fast)
  }
 }
 assert.equal(variants.size,3)
}
const rig=createPose(),group=new Group(),wake=bootWake(new Scene())
const feet=[new Vector3(.26,-.82,.56),new Vector3(-.26,-.8,.63)]
for(const kick of [-1,1])for(const hardHit of [false,true]){
 flight.reset()
 flight.catchRandom=random(255*12342039)
 Object.assign(flight,{kick,hardHit,hitTime:0,fall:hardHit?slip(flight,kick):null})
 let previous
 const samples=[[4,0,.55,.52],[1,0,-.038,.11],[9,-.2,-.63,.13],[10,.2,-.63,.13]]
 const joint=([id,x,y,z])=>new Vector3(x,y,z).applyMatrix4(rig.matrices[id])
 for(let i=0;i<345;i++){
  // Reverse and release so a second cliff strike cannot interrupt this catch.
  flight.step({x:i<45?.48:i<165?-.48:0,fast:true})
  rig.update(flight)
  for(const m of rig.matrices)assert(m.elements.every(Number.isFinite))
  const now=samples.map(joint)
  if(previous){
   // Catch single-frame flips during the hook, at the arm reach
   // constraint and as control returns from the fall to steering.
   now.forEach((pt,j)=>assert(pt.distanceTo(previous[j])<.102))
  }
  if(hardHit&&i===90)assert(now[1].y<-.83&&now[0].y<-.22)
  if(hardHit&&i/120>=rideAgain)assert(now[1].y>-.2)
  previous=now
  group.position.set(flight.x,flight.y,0)
  group.rotation.set(flight.pitch,flight.yaw,flight.roll,'YXZ')
  wake.update(flight,{group,feet})
  for(const [index,key] of ['rightTrack','leftTrack'].entries()){
   const sole=feet[index].clone().applyQuaternion(group.quaternion).add(group.position)
   const t=wake.uniforms[key].value[0]
   assert.equal(t.x,sole.x)
   assert.equal(t.y,sole.z)
   assert.equal(t.z,sole.y)
  }
 }
}
console.log('Passed gate charges, shoreline, cycle, hazard routes, impacts, spell controls, recovery, wake origins, reset and bounds.')
