import {encounter,dive,ceiling} from './dive.mjs'
import {cast} from './magic.mjs'
import {cruise,top,yawAt,curvature,startCourse,advanceCourse} from './course.mjs'
// Coordinates in metres. +s points down the glen, which maps to -Z in Three.
export const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
export const smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x))
export const mix=(a,b,x)=>a+(b-a)*x
const {sin,cos,abs,floor,max,min,exp}=Math
export function random(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
const rand=random(1625)
export const noiseTable=Uint8Array.from({length:512*512},()=>floor(rand()*256))
export function noise(x,z){
 const i=floor(x),j=floor(z),a=smooth(x-i),b=smooth(z-j)
 const u=i&511,v=(i+1)&511,l=(j&511)*512,h=((j+1)&511)*512
 return mix(mix(noiseTable[l+u],noiseTable[l+v],a),mix(noiseTable[h+u],noiseTable[h+v],a),b)/255
}
export const river=s=>-21+48*sin(s*.0041-.44)+27*sin(s*.0091+1.78)+9*sin(s*.017+1.5)+39*sin(s*.00174)
export const width=s=>22+32*noise(s*.0039,7.43)+9*cos(s*.01)+23*smooth((noise(6.4,s*.0019)-.51)*5)
export function height(x,s){
 const b=abs(x-river(s))-width(s)
 const c=noise(x*.0091+32,s*.0093+11)
 const r=noise(x*.004+70,s*.0031+4)
 const distance=max(0,b)
 const lower=min(1,distance/160)
 const peak=max(distance-160,0)
 const high=1-abs(noise(x*.0035+5,s*.003-17)*2-1)
 const base=b*.144+(.5-noise(x*.024,s*.024))*5.2+(noise(x*.073,s*.073)-.5)*1.5
 return base-1.2+lower*(36*(r-.47)+34*(c-.43))+peak*(.08+.37*r+.19*high)+
   smooth(peak/220)*(116*(c-.37)+96*(high-.5)+39*(noise(x*.022,s*.022)-.5)+138*(noise(x*.0014,s*.0012)-.45))
}
export const canopy=h=>smooth((h+.2)/5.8)*19
function clearance(x,s){
 const h=height(x,s)
 return max(h+canopy(h)+3.6,2.15)
}
export const stepTime=1/120
function spring(body,name,target,omega,damping,dt){
 const v=name+'Rate'
 body[v]=(body[v]||0)+((target-body[name])*omega*omega-2*damping*omega*(body[v]||0))*dt
 body[name]+=body[v]*dt
}
export class Flight {
 constructor(gorge=false){this.gorge=gorge;this.reset()}
 reset(){
  for(const k in this)if(k.endsWith('Rate'))this[k]=0
  Object.assign(this,{time:0,s:0,x:25,y:38,vy:0,vx:0,speed:27,boost:0,turn:0,
    roll:0,pitch:0,yaw:0,head:0,lean:0,seat:0,tuck:0,brace:0,trail:0,
    wave:0,hem:0,fold:0,lift:0,curl:0,whisk:0,flutter:0,load:0,
    yokeWind:0,yokePulse:0,backPulse:0,skirtPulse:0,
    floor:0,safe:0,turnLoad:0,clearance:38,steering:0,distance:0,cameraX:0,cameraY:0})
  this.dragon=null;this.dragonCount=0;this.dragonGrace=0
  this.outro=null;this.finishLine=null
  if(this.gorge)startCourse(this)
 }
 step(input,dt=stepTime,pack=null){
  if(this.gorge){
   if(input.cast&&input.cast!==this.castKey)cast(this,input.cast,pack)
   this.castKey=input.cast||''
  }
  const steer=clamp(input.x||0,-1,1),climb=clamp(input.y||0,-1,1)
  const t=this.time+=dt
  const gorge=this.gorge
  if(gorge&&!this.cruising)encounter(this,dt)
  const plunge=this.dragon?.hit
  // Regain control as the rider's weight comes back onto the saddle.
  const recovery=gorge?(this.hardHit?1-smooth((this.hitTime-2.08)/.68):1-smooth((this.hitTime-.18)/.5)):0
  const grip=plunge?0:1-recovery*(this.hardHit?.8:.46)
  this.boost+=((input.fast&&!plunge?1-recovery:0)-this.boost)*(1-exp(-(gorge?5:3.8)*dt))
  const trim=gorge?mix(input.slow?16:cruise+this.boost*(top-cruise),this.hardHit?17:26,recovery):input.slow?12:29+this.boost*26
  const speedGoal=plunge?25+16*(1-(this.dragon.balance||0)):trim-.49*this.vy-abs(this.roll)*2
  this.speed+=gorge?clamp((speedGoal-this.speed)*2.45,-53,51)*dt:clamp((speedGoal-this.speed)*1.48,-19,24)*dt
  const offset=this.x-river(this.s)*.38
  const boundary=Math.sign(offset)*smooth((abs(offset)-118)/56)
  const turn=gorge?steer*grip:clamp(steer-1.55*boundary,-1,1)
  spring(this,'turn',turn,gorge?15:10,.89,dt)
  const prev=this.vx
  if(gorge){
   // Velocity is relative to the moving tangent. Counter the outward
   // acceleration v²/r by banking or slowing. Only the cutscenes recenter.
   const drag=7.1,lateral=14+this.speed*.19
   this.turnLoad=this.cruising ? .55*this.lane : curvature(this.s)*this.speed**2/drag
   this.vx+=(this.turn*lateral-this.vx-this.turnLoad)*drag*dt
  }else this.vx+=(this.turn*(10.5+this.speed*.25)-this.vx)*3.15*dt
  if(this.gorge)advanceCourse(this,dt)
  const axial=this.gorge?this.axial:Math.sqrt(Math.max(25,this.speed**2-.74*this.vx**2))
  if(!this.gorge){this.s+=axial*dt;this.x+=this.vx*dt}
  this.distance+=(gorge?Math.hypot(this.speed,this.vy):Math.hypot(axial,this.vx,this.vy))*dt
  const ground=this.gorge?0:max(height(this.x,this.s),0)
  // Look ahead through the next 1.65 seconds of terrain and treetops.
  const local=gorge?1.04+(this.hardHit?1.51*smooth(this.hitTime/.32)*(1-smooth((this.hitTime-1.77)/.57)):0):clearance(this.x,this.s)
  let safe=local
  for(let i=1;!this.gorge&&i<12;i++){
   const lead=i*.15
   const f=clearance(this.x+this.vx*lead,this.s+axial*lead)
   safe=max(safe,f-6.3*lead**2)
  }
  this.safe=safe
  const minVy=clamp((safe-this.y)*5.2,-18,27)
  const vertical=climb*grip*(gorge?14+this.speed*.085:10.9+this.speed*.085)
  const oldVy=this.vy
  const goal=this.gorge?clamp(max(vertical,minVy),-18,Math.max(0,(ceiling-this.y)*4.5)):clamp(max(vertical,minVy),-18,max(0,(130-this.y)*1.75))
  this.vy+=(gorge?clamp((goal-this.vy)*6.1,-65,69):clamp((goal-this.vy)*3.8,-36,47))*dt
  this.y+=this.vy*dt
  if(plunge)dive(this,dt)
  if(this.y<local){this.y=local;this.vy=max(0,this.vy)}
  this.floor=ground;this.clearance=this.y-ground
  const slip=this.vx/19,acc=clamp((this.vx-prev)/dt,-95,95)
  const curve=gorge&&this.cruising?clamp(curvature(this.s+6)*this.speed*1.2,-.65,.65):0
  const bank=clamp(this.turn+curve,-1,1)
  const knock=gorge&&!this.hardHit?this.kick*this.impact*Math.sin(this.impact*14):0
  const suspension=this.fall&&this.hitTime<2.6?this.fall.stretch:0
  const gust=sin(2.3*t)+.42*cos(t*3.57)+.23*sin(t*6.78)
  // The rider looks into the bend before the broom has rolled in.
  spring(this,'roll',plunge?this.dragon.roll:-(gorge?.55:.423)*bank-.081*slip+.014*gust*abs(bank)+.23*knock,plunge?15:gorge?10.6:8.2,.79,dt)
  spring(this,'pitch',plunge?this.dragon.pitch:clamp(Math.atan2(this.vy,axial),-.41,.46)*.87-.078*this.boost+.011*sin(3.5*t)-.21*abs(knock)-.25*suspension,plunge?15:7,.91,dt)
  spring(this,'yaw',this.gorge?yawAt(this.s+6)-Math.atan2(this.vx,axial)*(.78-.62*recovery): -Math.atan2(this.vx,axial)*.80-.045*this.turn,gorge?14:9,.92,dt)
  this.steering=turn
  spring(this,'head',.39*clamp(turn+curve,-1,1)+.074*(turn-slip),16,.82,dt)
  spring(this,'lean',clamp(.75*turn+.25*this.turn+.1*(this.turn-slip)+curve+.37*knock,-1.13,1.13),10.8,.76,dt)
  spring(this,'seat',.65*bank+.35*slip,7,.77,dt)
  spring(this,'brace',input.slow?1:0,8,.78,dt)
  spring(this,'load',clamp((this.vy-oldVy)/dt/37,-1,1),8.4,.6,dt)
  const crouch=!plunge&&input.fast&&!input.slow?1-recovery:0
  spring(this,'tuck',(plunge?.56*this.dragon.balance:crouch)-.24*this.brace+.076*this.load-.006*this.vy,
    crouch?9.4:7.6,.74,dt)
  spring(this,'trail',.78*this.tuck+.22*this.boost,6.8,.68,dt)
  // The shoulder catches crosswind first. Keep its load and the heavier
  // belt and hem on the physics clock, including during a quick reversal.
  this.wave=(this.wave+dt*(5.6+.33*this.speed))%(200*Math.PI)
  const cross=.22*curve+.59*slip+acc*.017+.076*gust
  spring(this,'yokeWind',clamp(cross+.35*bank,-1.12,1.12),19.4,.73,dt)
  spring(this,'fold',clamp(cross+.21*bank,-1.14,1.14),12.2,.63,dt)
  spring(this,'hem',this.fold,8.7,.54,dt)
  spring(this,'lift',clamp(1.67*suspension+.018*(this.speed-24)+.23*this.boost-.026*this.vy+.105*gust+.16*this.load,-.48,1.06),7.6,.57,dt)
  // Dynamic pressure loads each panel in turn. A crest continues down
  // the cloth after the player brakes or lets go of boost.
  const air=.32+.74*Math.min(1.14,(this.speed/76)**2)
  const pulse=air*(.72*sin(.41*this.wave)+.3*sin(.73*this.wave+.62)+.18*gust)
  spring(this,'yokePulse',pulse+.22*this.lift,22,.61,dt)
  spring(this,'backPulse',this.yokePulse,18,.56,dt)
  spring(this,'skirtPulse',this.backPulse,15,.58,dt)
  spring(this,'curl',clamp(.59*slip+acc*.013+.14*gust+.042*this.headRate,-1.08,1.08),15,.54,dt)
  spring(this,'flutter',this.lift+.14*gust+.31*this.boost+.12*sin(this.wave*.47),13,.51,dt)
  spring(this,'whisk',clamp(.67*slip+acc*.009,-1,1),8,.56,dt)
  spring(this,'cameraX',this.vx*.038,5.1,.92,dt)
  spring(this,'cameraY',this.vy*.017,4.65,.91,dt)
 }
}
