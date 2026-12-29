import assert from 'node:assert/strict'
import {Flight,stepTime} from './dynamics.mjs'
import {bend,marker,strikes} from './course.mjs'
import {cast,capacity} from './magic.mjs'
import {pilot} from './demo.mjs'
import {createPack} from './pack.mjs'
import {rideAgain} from './fall.mjs'
import {createPose} from './pose.mjs'
import {raceAxis,raceMarkers} from './strip.mjs'

// One shared horizontal scale, from launch to the finish. Even if all six
// rivals finish together, they overlap at the flag without moving sideways.
for(const width of [124,240,450]){
 const origin=789,length=3200,end=origin+length
 const {start,end:right,pos}=raceAxis({origin,length},width)
 assert.equal(pos(origin-1),start)
 assert.equal(pos(end+1),right)
 assert.equal(pos(origin+length/2),Math.round((start+right)/2))
 for(const gaps of [[20,17,14,11,8,5],[1230,1463,1232,1223,1310,1500],[3200,3201,3218,3205,3231,3222]]){
  const bots=gaps.map((d,i)=>({s:origin+d,lane:[-6,5,-2,3,-7,7][i],color:i}))
  const markers=raceMarkers(bots,pos)
  assert.equal(markers.length,bots.length)
  for(const a of markers){
   assert.equal(a.x,pos(bots[a.color].s))
   assert(a.y>=25&&a.y<=29)
  }
  if(gaps[0]===3200){
   assert(markers.every(a=>a.x===right))
   assert(new Set(markers.map(m=>m.y)).size>1)
   for(const a of markers)for(const b of markers)assert(Math.hypot(a.x-b.x,a.y-b.y)<6)
  }
 }
}

const dt=stepTime
function duel(){
 const f=new Flight(true),p=createPack()
 const [b,...others]=p.bots
 for(const t of others)t.finishTime=0
 Object.assign(b,{charges:1,cooldown:0})
 Object.assign(f,{s:23,x:bend(23)})
 return {p,f,b}
}
// A guard can shoot back down the course, but cannot cast across the
// whole map. An early ward stays targetable and blocks on contact.
for(const gap of [95,125]){
 const {p,f,b}=duel()
 f.s=b.s-gap;f.ward=2
 p.step(f,dt)
 if(gap===125){assert(!p.incoming&&b.charges===1);continue}
 assert(p.incoming&&p.incoming.from===b.id&&p.incoming.duration>.9)
 for(let i=0;i<150;i++)p.step(f,dt)
 assert.equal(f.blocks,1)
 assert.equal(f.hits,0)
}
for(const mode of ['ward','dodge','hit','fall','dragon','altitude']){
 const {p,f,b}=duel()
 if(mode==='dragon')f.dragon={}
 if(mode==='altitude')f.y=22
 p.step(f,dt)
 if(f.dragon){
  assert.equal(p.incoming,null)
  assert.equal(b.charges,1)
  continue
 }
 assert.equal(p.incoming.from,b.id)
 assert.equal(b.charges,0)
 assert.equal(f.speed,44)
 if(mode==='dodge')f.lane=6
 if(mode==='ward')f.ward=1
 if(mode==='fall')Object.assign(f,{hitTime:.1,hardHit:true,fall:{}})
 // Hold the player still to isolate spell contact and recovery.
 for(let i=0;i<150;i++)p.step(f,dt)
 assert.equal(p.incoming,null)
 assert.equal(f.blocks,Number(mode==='ward'))
 assert.equal(f.ward,0)
 const hit=mode==='hit'||mode==='altitude'
 assert.equal(p.playerHits,Number(hit))
 assert.equal(f.speed<44,hit)
 assert.equal(f.hits,Number(hit))
 assert.equal(f.hardHit,mode==='fall'||hit)
 if(mode==='dodge')assert(f.event.includes(b.name))
 if(hit){
  assert.equal(f.contactType,'spell')
  assert(f.fall&&f.hitTime===0)
  b.charges=1;b.cooldown=0
  f.s=b.s+4;f.hitTime=rideAgain;f.time=3
  p.step(f,dt)
  assert.equal(p.incoming,null)
  assert.equal(b.charges,1)
  continue
 }
 assert.equal(f.hitTime,mode==='fall' ? .1 : 10)
}
{
 const {p,f,b}=duel()
 assert.equal(p.fire(f),false)
 f.s=b.s-1
 assert(p.fire(f))
 assert.equal(p.shots[0].from,0)
 assert.equal(p.shots[0].to,b.id)
 assert.equal(p.fire(f),false)
 assert.equal(f.charges,0)
 assert.equal(p.rank(f),7)
 f.s=30
 assert.equal(p.rank(f),6)
 b.finishTime=4
 f.time=3.99
 assert.equal(p.rank(f),6)
 f.time=4.01
 assert.equal(p.rank(f),7)
}

// Launch with the full boost held. Verify a staggered pass and a usable
// attack window before the first obstacle.
{
 const f=new Flight(true),p=createPack(),passes=[]
 assert.equal(p.rank(f),1)
 for(let i=0;i<2.1/dt;i++){
  f.step(pilot(f),dt,p);p.step(f,dt)
  for(const b of p.bots)if(b.s>f.s)passes[b.id-1]??=f.time
 }
 assert.equal(passes.filter(Number.isFinite).length,6)
 assert(Math.max(...passes)-Math.min(...passes)>1)
 assert.equal(p.rank(f),7)
}

// Outside spell and passing range the pack runs the same race even
// when the trailing player flies at a very different speed.
function independent(speed){
 const f=new Flight(true),p=createPack()
 f.s=-1000;f.speed=speed
 for(let tick=0;tick<12/dt;tick++){
  f.time+=dt;f.s+=speed*dt
  p.step(f,dt)
 }
 return p.bots.map(b=>[b.s,b.speed,b.lane,b.y,b.trips,b.hits])
}
assert.deepEqual(independent(16),independent(78))

// The key handler and the scripted replay use the same charge rules.
{
 const f=new Flight(true),p=createPack(2000)
 assert(!cast(f,'rival',p))
 for(let i=0;i<128;i++){
  f.step({fast:true},dt,p);p.step(f,dt)
 }
 assert.equal(f.charges,1)
 assert(cast(f,'rival',p))
 assert.equal(f.charges,0)
 assert.equal(f.casts,1)
 assert(!cast(f,'rival',p))
 for(let i=0;i<75;i++){
  f.step({fast:true},dt,p);p.step(f,dt)
 }
 assert.equal(p.landed,1)
 const victim=p.bots.find(b=>b.hits),pose=createPose()
 assert.equal(victim.contactType,'spell')
 assert(victim.trip&&victim.fall)
 while(victim.trip){
  f.step(pilot(f),dt,p);p.step(f,dt)
  pose.update(victim)
  for(const m of pose.matrices)assert(m.elements.every(Number.isFinite))
  if(Math.abs(victim.hitTime-.8)<dt)assert(pose.focus.y<-.2)
  assert(victim.y>=2.7)
 }
 assert(victim.hitTime>=rideAgain&&victim.s<f.s)
 assert(pose.focus.y>.25)
 for(const b of p.bots)b.finishTime=f.time
 f.cooldown=0;f.charges=2
 assert(!cast(f,'rival',p))
 assert.equal(f.charges,2)
}
function race(seed,mode){
 const p=createPack(seed),f=new Flight(true)
 let ticks=0,seen=0,incoming=0,attempts=0
 while(f.s<p.length){
  const input=pilot(f)
  if(mode==='cruise')input.fast=false
  if(mode==='attack'&&f.charges&&f.cooldown<=0&&cast(f,'rival',p))attempts++
  const prev=p.incoming
  f.step(mode==='idle'?{}:input,dt)
  p.step(f,dt)
  if(!prev&&p.incoming){
   assert.equal(p.shots.filter(q=>q.to===0).length,1)
   assert(p.incoming.duration>=.94)
   incoming++
  }
  assert(++ticks<180/dt)
  for(const q of p.shots){
   assert(q.age>=0&&q.age<q.duration)
   assert(Number.isFinite(q.x+q.y+q.s))
   assert.notEqual(q.from,q.to)
  }
  for(const b of p.bots){
   if(b.s>f.s&&b.s-f.s<65)seen++
   if(b.hitTime===0&&b.contactType!=='spell'){
    const m=marker(b.next-1)
    assert.equal(m.kind,b.contactType)
    assert(strikes(m,b.lane,b.y,m.s-b.s))
    assert(b.fall&&b.hardHit&&b.trip===rideAgain)
   }
   assert(Number.isFinite(b.x+b.s+b.y+b.pitch+b.yaw+b.roll))
   assert(b.charges>=0&&b.charges<=capacity)
   assert(b.charges+b.casts<=b.gates)
  }
 }
 const sum=k=>p.bots.reduce((n,b)=>n+b[k],0)
 return {seed,mode,rank:p.rank(f),seconds:+f.time.toFixed(2),nearby:+(seen/ticks).toFixed(2),
  trips:sum('trips'),casts:sum('casts'),dodges:sum('dodges'),hits:sum('hits'),
  incoming,playerHits:p.playerHits,attempts,landed:p.landed}
}
const results=['boost','cruise','attack','idle'].flatMap(mode=>[1625,43,11,3].map(seed=>race(seed,mode)))
console.table(results)
assert.deepEqual(results[0],race(1625,'boost'))
assert(results.some(r=>r.mode==='boost'&&r.rank===1))
assert(results.every(r=>r.mode!=='idle'||r.rank===7))
assert(results.some(r=>r.mode==='attack'&&r.rank===1))
assert(results.every(r=>r.mode!=='cruise'||r.rank===7&&r.nearby<.5))
assert(results.some(r=>r.attempts>r.landed&&r.landed>0))
assert(results.every(r=>r.incoming>0))
assert(results.some(r=>r.incoming>r.playerHits&&r.playerHits>0))
for(const r of results)assert(r.casts>r.hits&&r.hits&&r.dodges)
assert(results.some(r=>r.trips))
