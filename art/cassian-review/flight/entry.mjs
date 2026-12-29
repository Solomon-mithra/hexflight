import {rideAgain,swing} from './fall.mjs'
import {at,bend,marker,yawAt,startCourse,hasViaduct} from './course.mjs'
import {clamp,mix,smooth,stepTime} from './dynamics.mjs'

// The launch is in world metres. Leave the water, stone arches and every
// camera spring where the cruise put them. Only the race origin is new.
export function enterRace(f,field){
 f.outro=null
 const duration=2.85,start=f.s
 const end=start+78
 const middle=start+38,pier=at(4*Math.max(0,Math.round((middle-70)/424)))+26
 // A narrow canyon can put a viaduct across a normal descent. Move the
 // descent earlier or later so everyone crosses above or below its deck.
 const drop=Math.abs(pier-middle)<16?pier+(pier<middle?16:-16):middle
 f.origin=end
 f.next=marker(0,end)
 f.entry={start,duration,drop,y:f.y,lane:f.lane,elapsed:0,v0:f.axial,v1:44}
 const pack=field(end)
 f.finishLine=pack.end
 for(const b of pack.bots)place(b,f,0)
 return pack
}
const altitude=(e,s)=>mix(e.y,7.6,smooth((s-e.drop+21)/42))
function place(b,f,dt){
 const e=f.entry,t=e.elapsed,i=b.id-1,side=i%2?1:-1
 const pass=.56+.3*i
 const u=clamp((t-pass)/(e.duration-pass),0,1)
 const gap=[20,17,14,11,8,5][i]
 // Decreasing closing speed keeps each coat and wake in the frame.
 const delta=t<pass?(t-pass)*15:gap*(1-(1-u)**1.6)
 const prev=b.s
 b.s=f.s+delta
 b.axial=dt?(b.s-prev)/dt:f.axial+15
 const offset=side*(2.12+.67*(i%3))
 b.lane=mix(offset,b.dx,smooth(u))
 b.x=bend(b.s)+b.lane
 b.y=altitude(e,b.s)+mix(.32+(i%3)*.32,b.dy,smooth(u))
 b.vy=(altitude(e,b.s+.1)-altitude(e,b.s-.1))*5*b.axial
 b.pitch=clamp(Math.atan2(b.vy,b.axial)*.67,-.72,.32)
 b.yaw=yawAt(b.s+2)
 b.roll=side*(.21*Math.sin(u*5)+.07)
 b.speed=44+15*(1-u)
 b.time=t
 b.wave+=dt*(6+b.speed*.33)
 b.tuck=b.trail=.58+.16*Math.sin(t+i)
 b.seat=b.lean=-b.roll
 b.head=-b.lean*.25
}
export function flyIn(f,pack,dt){
 const e=f.entry
 // Step the original rider springs throughout the pullback.
 f.step({fast:false},dt)
 e.elapsed=Math.min(e.duration,e.elapsed+dt)
 const t=e.elapsed/e.duration,h=smooth(t)
 const span=f.origin-e.start
 const a=e.v0*e.duration,b=e.v1*e.duration
 f.s=e.start+span*h+t*(1-t)*((1-t)*a-t*b)
 f.axial=(6*t*(1-t)*span+(3*t*t-4*t+1)*a+(3*t*t-2*t)*b)/e.duration
 f.y=altitude(e,f.s)
 f.vy=(altitude(e,f.s+.1)-altitude(e,f.s-.1))*5*f.axial
 f.lane=e.lane*(1-h)
 f.x=bend(f.s)+f.lane
 f.speed=Math.hypot(f.axial,f.vy)
 f.clearance=f.y
 f.courseYaw=yawAt(f.s+10)+Math.atan2(.33*f.lane,21)
 for(const bot of pack.bots)place(bot,f,dt)
 if(t>=1-1e-8){
  f.cruising=false;f.entry=null
  f.startTime=f.time
  f.distance=0
 }
}

export const cruiseDuration=4.8
const glideSpeed=16,glideHeight=51
const forward=(e,t)=>mix(e.forward,glideSpeed,smooth(t/cruiseDuration))

// The stone arches stay in world space when the race origin moves.
// Forecast the crossing using the very same deceleration as the glide.
// Allow five metres on each side for the deck, railings and broom.
function crossing(e,s,finishLine){
 let i=Math.max(0,Math.round((s-70)/424))
 if(at(4*i)+26<s-5)i++
 const pier=at(4*i)+26
 if(!hasViaduct(pier,finishLine))return {arrive:Infinity,leave:Infinity}
 let arrive=Infinity,leave=Infinity
 for(let t=0;t<=cruiseDuration;t+=stepTime){
  if(s>=pier-5)arrive=Math.min(arrive,t)
  if(s>=pier+5){leave=t;break}
  s+=stepTime*forward(e,t+stepTime)
 }
 return {arrive,leave}
}

export function beginCruise(f){
 // Reset the score and spell state while carrying the live pose, camera,
 // wind springs, velocity and any unfinished catch across the line.
 const {x,y,lane,yaw,courseYaw,axial,speed,clearance,hitTime,hardHit,fall,kick}=f
 const e={elapsed:0,distance:f.distance,lane,vx:f.vx,y,vy:f.vy,speed,
  forward:axial}
 const {arrive,leave}=crossing(e,f.s,f.finishLine)
 e.center=Math.abs(lane)<8?2.1:clamp(arrive,.65,2.1)
 // Choose a low passage only when there is insufficient room to climb.
 // A high finish can drift toward cruise altitude over the entire glide.
 const under=(y<24||y<27&&f.vy<0)&&arrive<2.25
 e.hold=under?leave:0
 e.rise=under||y>=24?cruiseDuration:Math.min(arrive*1.31,cruiseDuration)
 e.approach=clamp(arrive,.27,1.5)
 e.target=under?clamp(y,Math.min(10,y+5*arrive),12):y
 if(!under&&y>=24&&y<34&&arrive<3)e.target=35
 // Limit the initial carry near the deck. The maximum of t exp(-kt)
 // is 1/(ek), so the rider has room to arrest a dive or a climb.
 const margin=under?16-y:y-34
 const closing=under?f.vy:-f.vy
 e.brake=arrive<1.5&&margin>=0?Math.max(3.7,closing/(Math.E*Math.max(.5,margin))):3.7
 startCourse(f)
 Object.assign(f,{x,y,lane,yaw,courseYaw,axial,speed,clearance,cruising:true,outro:e,
  distance:0,dragon:null,dragonGrace:0,dragonCount:0,catchBag:[],lastCatch:null})
 if(hitTime<rideAgain)Object.assign(f,{hitTime,hardHit,fall,kick})
}

// A smooth ramp with a short, independently damped carry of initial
// momentum. The endpoint and its velocity agree with the idle glide.
function altitudeAt(e,t){
 const approach=smooth(t/e.approach)
 const low=mix(e.y,e.target,approach)
 const high=mix(low,glideHeight,smooth((t-e.hold)/(e.rise-e.hold)))
 return Math.max(1.04,high+e.vy*t*Math.exp(-e.brake*t)*(1-approach))
}

export function cruiseStep(f,dt=stepTime){
 const e=f.outro
 if(!e){
  const t=f.time
  f.step({slow:true,x:.058*Math.sin(t*.56),y:.036*Math.cos(t*.61)+.04*(glideHeight-f.y)},dt)
  f.distance=0
  return
 }
 const t=e.elapsed=Math.min(cruiseDuration,e.elapsed+dt)
 if(f.hitTime<rideAgain){
  f.hitTime+=dt
  swing(f,dt)
  if(f.hitTime>=rideAgain)Object.assign(f,{fall:null,hardHit:false,hitTime:10,kick:0})
 }
 const s=f.s
 // Advance all articulated motion on its usual clock, then place the
 // broom on the planned curve. Cruise mode bypasses gates and attacks.
 f.step({slow:true},dt)
 f.speed=mix(e.speed,glideSpeed,smooth(t/cruiseDuration))
 f.axial=forward(e,t)
 f.s=s+dt*f.axial
 const u=Math.min(1,t/e.center)
 f.lane=e.lane*(1-smooth(u))+e.vx*t*(1-u)**3
 f.vx=-6*e.lane*u*(1-u)/e.center+e.vx*(1-u)**2*(1-4*u)
 f.x=bend(f.s)+f.lane
 f.y=f.clearance=altitudeAt(e,t)
 f.vy=(altitudeAt(e,t+.001)-altitudeAt(e,t-.001))*500
 f.courseYaw=yawAt(f.s+10)+Math.atan2(.33*f.lane,21)
 f.distance=0
 if(t>=cruiseDuration-1e-8)f.outro=null
}
