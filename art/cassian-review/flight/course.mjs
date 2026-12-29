import {rideAgain,slip,swing} from './fall.mjs'
import {startMagic,advanceMagic,absorb,chargeGate} from './magic.mjs'
import {marker,strikes} from './hazards.mjs'
export {marker,strikes}
import {bend,yawAt,span} from './route.mjs'
export {bend,slope,yawAt,curvature,point,span} from './route.mjs'
export const gateRadius=4.55
export const boltRadius=3.55
export const contactWindow=12
export const at=i=>44+i*106+Math.sin(i*5.83)*10
export const cruise=44,top=78
// Reserve clear airspace for the banner and the first moments of the climb.
// Use the same rule for scenery, pier contact and post-race flight planning.
export const hasViaduct=(s,finishLine)=>finishLine==null||Math.abs(s-finishLine)>42
export function startCourse(f){
 Object.assign(f,{origin:0,startTime:0,entry:null,cruising:false,rivalHits:0,x:bend(0),y:7.6,yaw:yawAt(0),lane:0,courseYaw:yawAt(10),
  speed:cruise,axial:cruise,gates:0,avoided:0,hits:0,impact:0,flare:0,kick:0,eventTime:0,
  event:'',next:marker(0),clearance:7.6,hitTime:10,hardHit:false,contactType:'',fall:null,fracture:null})
 startMagic(f)
}
const names={tree:'Tree',bolt:'Lightning',boulder:'Rockfall',tornado:'Tornado',bridge:'Crossing',wall:'Cliff',pier:'Pier',rock:'Rock',spell:'Spell'}
export function collide(f,kind,side,hard){
 if(f.dragon||f.dragonGrace>0||f.hitTime<(f.hardHit?rideAgain+.11:.83))return
 if(absorb(f)){f.vx=-side*9;return}
 f.hits++;f.hardHit=hard;f.hitTime=0;f.contactType=kind
 f.fall=hard?slip(f,side):null
 f.impact=hard?.91:.54;f.kick=side
 f.speed=Math.max(9,f.speed*(hard?.26:.59))
 f.boost=0;f.vx=-side*(hard?6.3:8.6)
 f.event=names[kind]+(hard?' hit':' scrape')
 f.eventTime=hard?1.26:.74
}
function canyon(f){
 const side=Math.sign(f.lane),half=span(f.s),c=bend(f.s)
 let edge=half+2.9,kind='wall'
 if(Math.abs(f.lane)>half-6){
  const contact=f.surface?.(f,side,half)
  if(contact){edge=contact.edge;kind=contact.kind}
  else if(!f.surface)edge=half-.8
 }
 const pier=at(4*Math.round((f.s-70)/424))+26
 if(Math.abs(f.s-pier)<3.48&&hasViaduct(pier,f.finishLine)){
  const room=16.5-.38*Math.min(6,Math.max(0,f.y-11))
  if(room<edge){edge=room;kind='pier'}
 }
 if(Math.abs(f.lane)>edge){
  const direct=side*f.vx>16||Math.abs(f.lane)>edge+.66
  collide(f,kind,side,direct&&f.speed>37||f.speed>67&&side*f.vx>9)
  f.vx=-side*Math.max(4,-side*f.vx)
  f.lane=side*(edge-.4)
 }
 f.x=c+f.lane
}
export function advanceCourse(f,dt){
 if(f.cruising){
  f.axial=f.speed
  f.s+=f.axial*dt
  f.lane+=f.vx*dt
  f.x=bend(f.s)+f.lane
  f.courseYaw=yawAt(f.s+11)+Math.atan2(f.lane,22)
  return
 }
 const m=f.next
 f.hitTime=Math.min(10,f.hitTime+dt)
 swing(f,dt)
 if(f.fracture&&f.time-f.fracture.time>.82)f.fracture=null
 f.impact=Math.max(0,f.impact-dt)
 f.flare=Math.max(0,f.flare-dt)
 f.eventTime=Math.max(0,f.eventTime-dt)
 f.axial=Math.sqrt(Math.max(25,f.speed**2-.6*f.vx**2))
 f.s+=f.axial*dt
 f.lane+=f.vx*dt
 advanceMagic(f,dt)
 canyon(f)
 f.courseYaw=yawAt(f.s+10.5)+Math.atan2(.33*f.lane,21)
 const delta=m.s-f.s
 if(f.dragon||f.cleared.includes(m.i)){
  if(delta<0)f.next=marker(m.i+1,f.origin)
  return
 }
 if(m.kind==='gate'){
  if(delta>0)return
  if(Math.hypot(f.lane-m.x,f.y-m.y)<gateRadius){
   f.gates++;f.flare=.76;chargeGate(f)
   if(f.hitTime>rideAgain)f.speed=Math.min(top+6,f.speed+6)
  }else f.event='Gate missed'
 }else{
  if(Math.abs(delta)<contactWindow && strikes(m,f.lane,f.y,delta)){
   const direct=m.kind==='tree'||m.kind==='bridge'||Math.abs(f.lane-m.x)<3.05
   if(['tree','boulder','bridge'].includes(m.kind)){
    f.fracture={time:f.time,wood:m.kind==='tree',lane:f.lane,s:f.s+1.1,y:f.y,side:m.side}
    f.cleared.push(m.i)
    if(f.cleared.length>4)f.cleared.shift()
   }
   collide(f,m.kind,m.side,f.speed>61||f.speed>37&&direct)
   f.next=marker(m.i+1,f.origin)
   return
  }else if(delta< -contactWindow){
   f.avoided++;f.event=names[m.kind]+' dodged'
  }else return
 }
 f.eventTime=.82
 f.next=marker(m.i+1,f.origin)
}
