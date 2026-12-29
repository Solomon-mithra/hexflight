import {Flight,stepTime} from './dynamics.mjs'
import {createPose} from './pose.mjs'
import {Vector3,Matrix4,Euler} from 'three'
import assert from 'node:assert/strict'
const f=new Flight()
function run(n,control){
 for(let i=0;i<n;i++)f.step(control)
}
const pose=createPose()
pose.update(f)
const rest=pose.focus.clone()
assert.equal(rest.x,0)
for(let i=0;i<540;i++){
 f.step({fast:i>260})
 pose.update(f)
 assert.equal(f.roll,0)
 assert(Math.abs(pose.focus.x)<1e-6)
}
f.reset()
run(120,{fast:true})
pose.update(f)
const reach=pose.focus.z-rest.z,drop=rest.y-pose.focus.y
assert(reach>.145&&drop>.125&&f.trail>.9&&f.flutter>.35)
console.log('Full boost head travel in metres',{reach,drop})
run(240,{})
pose.update(f)
assert(pose.focus.distanceTo(rest)<.04&&Math.abs(f.tuck)<.002)
f.reset()

// The head leads the torso and counter-rolls relative to the bank.
run(14,{x:1})
assert(f.head/.39>f.lean&&f.lean>f.seat&&Math.abs(f.roll)<.05)
run(106,{x:1,fast:true})
pose.update(f)
assert(pose.focus.x<rest.x-.15&&f.hem>.5)
const level=new Matrix4().makeRotationFromEuler(new Euler(-f.pitch,0,-f.roll,'YXZ'))
const look=new Vector3(0,0,1).transformDirection(pose.matrices[4]).transformDirection(level)
assert(look.x<-.25&&Math.abs(look.y)<.14)
run(25,{x:-1,fast:true})
assert(f.curl<0&&f.hem>0)
run(110,{x:-1,fast:true})
pose.update(f)
assert(pose.focus.x>rest.x+.15&&f.hem<-.45)
f.reset()

const grip=[new Vector3(-.087,-.08,.727),new Vector3(.096,-.097,.587)]
const elbows=[new Vector3(-.193,.113,.563),new Vector3(.182,.09,.414)]
for(let i=0;i<2400;i++){
 const t=i*stepTime
 f.step({x:Math.sign(Math.sin(t*3.2)),y:Math.sign(Math.cos(t*1.5)),fast:t%5<2,slow:t%5>3})
 pose.update(f)
 for(let j=0;j<2;j++){
  const upper=pose.matrices[5+j*2],lower=pose.matrices[6+j*2]
  assert(grip[j].clone().applyMatrix4(lower).distanceTo(grip[j])<1e-7)
  assert(elbows[j].clone().applyMatrix4(lower).distanceTo(elbows[j].clone().applyMatrix4(upper))<1e-7)
  assert(Math.abs(upper.determinant()-1)<.13&&Math.abs(lower.determinant()-1)<.13)
 }
}
f.reset()
pose.update(f)
assert(pose.focus.equals(rest)&&!f.wave&&!f.flutter&&!f.tuck&&!f.seat)
console.log('Passed tuck, gaze, wind lag, wrist anchors, elbows and pose reset.')

run(6,{x:1})
assert(f.turn>0&&f.roll<0&&f.hem<f.turn)
run(114,{x:1,fast:true})
assert(f.vx>15&&f.speed>39&&f.hem>.4&&f.curl>.5&&f.lean>.5&&f.lift>.18)
const fast=f.speed
run(125,{x:-1,y:1})
assert(f.vx<0&&f.roll>0&&f.hem<0&&f.curl<0&&f.vy>4)
run(210,{slow:true})
assert(f.speed<fast*.5)
run(360,{})
assert(Math.abs(f.hem)<.12&&Math.abs(f.roll)<.05)
f.reset()
let maxX=0,minAGL=1e5,maxY=0,maxSnap=0
for(let i=0;i<1800/stepTime;i++){
 const t=i*stepTime,old=f.y,oldDistance=f.distance
 f.step({x:Math.sin(t*.112)>0?1:-1,y:t%41<9?1:-1,fast:t%32<24,slow:t%32>29})
 minAGL=Math.min(minAGL,f.clearance)
 maxX=Math.max(maxX,Math.abs(f.x))
 maxY=Math.max(maxY,f.y)
 maxSnap=Math.max(maxSnap,Math.abs(f.y-old))
 assert(f.distance>oldDistance&&Number.isFinite(f.hem+f.curl+f.lift+f.roll+f.pitch+f.whisk))
}
console.log({seconds:f.time,travel:f.distance,downValley:f.s,minAGL,maxY,maxX,maxSnap})
assert(f.distance>60000&&minAGL>=2.14&&maxY<140&&maxX<215&&maxSnap<1)
f.reset()
assert.deepEqual([f.x,f.y,f.s,f.time,f.hem,f.curl],[25,38,0,0,0,0])
console.log('Passed flight dynamics, reversal, brake, release, reset and endurance checks.')
