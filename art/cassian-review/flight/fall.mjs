// After the catch the torso swings from the planted hand and
// the heavier boots follow a second, longer arc. Radians and seconds.
export const rideAgain=2.76
// Draw once per impact, independently of the race and scenery seeds.
// A shuffled set gives all three catches before a repeat.
const catches=['left','right','both']
export function catchClock(f){
 const h=f.hitTime,delay=(f.fall?.catchAt??.455)-.455
 if(h>=1.34||!delay)return h
 // The initial recoil is ballistic. Vary the reach only after the head
 // clears the saddle, smoothly easing back to normal time at the grip.
 if(h<=.455+delay){
  const u=Math.max(0,(h-.128)/(.327+delay))
  return h-delay*u*u*(3-2*u)
 }
 const u=(h-.455-delay)/(.885-delay)
 return h-delay*(1-u*u*(3-2*u))
}
export function slip(f,side){
 const force=Math.min(1,f.speed/76)
 const slide=Math.max(-.72,Math.min(.72,side*f.vx/30))
 const rnd=f.catchRandom||Math.random
 const bag=f.catchBag??=[]
 if(!bag.length){
  const first=Math.floor(3*rnd()),stride=rnd()<.5?1:2
  for(let j=0;j<3;j++)bag.push(catches[(first+stride*j)%3])
  if(bag[2]===f.lastCatch)[bag[2],bag[0]]=[bag[0],bag[2]]
 }
 const hand=bag.pop(),primary=hand==='both'?Number(rnd()<.5):Number(hand==='left')
 f.lastCatch=hand
 const catchAt=.385+.138*rnd()
 return {hand,primary,catchAt,middle:.045+.105*rnd(),secondAt:1.075+.166*rnd(),
  force,side,slide,angle:0,v:0,roll:0,w:0,leg:0,d:0,stretch:0,bounce:0,drop:0,dy:0,pitch:0,dp:0,bank:0,db:0}
}
// A short unloaded rise, the weight hitting the handle, then a smaller
// landing. Drive the actual mount so the hands and handle move together.
function load(p,key,rate,x,k,dt){
 p[rate]+=(k*k*(x-p[key])-1.55*k*p[rate])*dt
 p[key]+=p[rate]*dt
}
const impulse=(time,at,width)=>Math.exp(-(((time-at)/width)**2))
export function swing(f,dt){
 const p=f.fall,h=catchClock(f)
 if(!p||h>rideAgain)return
 const hit=impulse(h,.044,.067)*p.force,free=impulse(h,.274,.154)
 const catchLoad=impulse(h,.529,.118),pull=impulse(h,1.44,.246),seat=impulse(h,2.235,.109)
 const rest=1-Math.min(1,Math.max(0,(h-2.34)/.33))
 load(p,'drop','dy',-.11*hit+.16*free-.3*catchLoad-.113*pull-.131*seat,19,dt)
 load(p,'pitch','dp',+.2*hit+.119*free+.13*catchLoad-.084*pull+.11*seat,18,dt)
 load(p,'bank','db',p.side*(.24*hit-.16*free+.133*catchLoad+.09*pull-.095*seat+.16*p.roll*rest),15,dt)
 if(h<.455){
  // The rider pitches forward while his boots trail the stopping broom.
  p.angle=-.46*p.force*Math.sin(h*3.4)
  p.roll=.35+.19*p.slide
  p.leg=-.32*p.force
  p.v=-.16-.56*p.force
  p.w=-1.18-.7*p.slide
  p.d=1.71
  p.bounce=2.36+.76*p.force
  return
 }
 // Shortening the lever as he hauls himself up also shortens the swing.
 const length=1.02-.58*Math.min(1,Math.max(0,(h-1.45)*1.63))
 const gravity=9.81/length
 p.v+=(-gravity*Math.sin(p.angle)-1.48*p.v-.037*f.speed)*dt
 p.w+=(-gravity*Math.sin(p.roll)-1.87*p.w+.71*f.roll*p.side)*dt
 p.d+=(-16.4*Math.sin(p.leg-p.angle)-1.69*p.d)*dt
 p.angle+=p.v*dt;p.roll+=p.w*dt;p.leg+=p.d*dt
 p.bounce+=(-286*p.stretch-12.1*p.bounce)*dt
 p.stretch+=p.bounce*dt
}
