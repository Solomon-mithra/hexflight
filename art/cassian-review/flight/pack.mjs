import {bend,yawAt,curvature,span,marker,strikes,gateRadius,contactWindow,collide,top} from './course.mjs'
import {chargeGate} from './magic.mjs'
import {clamp,random} from './dynamics.mjs'
import {rideAgain,slip,swing} from './fall.mjs'

const {abs,min,max,sin,hypot}=Math
// Grid position, gate offsets and individual speed relative to full boost.
// Mixing sprinters and steady fliers keeps duels alive across the field.
const grid=[
 ['Rook','#ff664a',-6,-4.6, 8.2,-2.3, .7, 4],
 ['Iris','#ae88ff',-8, 5.4, 6.4, 2.4,-1, 4],
 ['Vale','#51ebcf',-11,-2.7, 5.2,-1.1,-2.3, 2],
 ['Nell','#ffa935',-14, 3.3,10.3, 1.1, 2.2, -4],
 ['Ash', '#62bdff',-17,-6.6,11.1,-2.4, 2, -12],
 ['Pip', '#ff72be',-20, 7.1, 7.9, 2.7, .8, -25]
]

export function createPack(seed=1625,length=3200,origin=0){
 const end=origin+length
 const rand=random(seed),marks=[marker(0,origin)]
 const bots=grid.map(([name,color,s,lane,y,dx,dy,pace],i)=>({
  id:i+1,name,color,s:origin+s,lane,x:bend(origin+s)+lane,y,dx,dy,speed:top-i*2,axial:top-i*2,
  vx:0,vy:0,yaw:yawAt(origin+s),roll:0,pitch:0,finishTime:null,
  time:0,lean:0,seat:0,tuck:0,head:0,trail:0,wave:i,load:0,
  hitTime:10,hardHit:false,kick:0,fall:null,catchRandom:random(seed+817*i),
  cast:0,impact:0,dodge:0,trip:0,casts:0,hits:0,dodges:0,trips:0,gates:0,charges:0,
  next:0,tx:dx,ty:7.6+dy,evade:0,cooldown:1.43+(grid.length-1-i)*1.03+rand()*1.08,
  pace:top+pace-rand()*4.5,skill:.52+rand()*.42,route:random(seed+i*173)
 }))
 const shots=[]
 let serial=0,safeUntil=0
 const pack={bots,shots,length,origin,end,step,fire,rank,incoming:null,playerHits:0,landed:0}
 return pack

 function rank(f){
  let place=1
  const time=f.time-max(0,f.s-end)/f.axial
  for(const b of bots)if(b.finishTime===null?b.s>f.s:b.finishTime<=time)place++
  return place
 }

 // Choose a passing line once per obstacle. A rushed approach can cut a
 // corner too tightly. The regular course contact test decides the outcome.
 function plan(b){
  const i=++b.next,m=marks[i]??(marks[i]=marker(i,origin))
  const rush=m.kind!=='gate'&&b.route()<.19-.16*b.skill
  // Some pilots hesitate before committing to the escape line.
  b.late=rush?12+18*b.route():0
  if(m.kind==='gate'){
   b.tx=m.x+b.dx
   b.ty=m.y+b.dy
  }else if(m.kind==='bridge'){
   b.tx=b.dx*2
   b.ty=b.y>10?13.5:3.8
  }else{
   const farSide=m.kind!=='tree'&&m.side*b.lane+4*b.route()>4.8
   b.tx=m.side*(farSide?8.9:-6.5)+b.dx*.55
   b.ty=8.4+b.dy+b.route()-.5
  }
 }

 function tumble(b,side,kind){
  b.fall=slip(b,side)
  b.hardHit=true;b.kick=side;b.hitTime=0;b.contactType=kind
  b.trip=rideAgain;b.impact=.65;b.dodge=0
  // Keep the broom moving through the catch before it loses speed.
  b.speed*=.94;b.vy=-4;b.vx=-6*side
 }

 function fly(b,f,dt){
  b.time+=dt
  b.hitTime=min(10,b.hitTime+dt)
  swing(b,dt)
  const gap=b.s-f.s,m=marks[b.next]
  b.cast=max(0,b.cast-dt)
  b.impact=max(0,b.impact-dt)
  b.trip=max(0,b.trip-dt)
  b.dodge=max(0,b.dodge-dt)
  b.cooldown=max(0,b.cooldown-dt)
  const wave=sin(b.time*1.8+b.id)
  let tx=b.tx+wave*.55,ty=b.ty+.36*sin(b.time*2+b.id)
  if(b.late&&m.s-b.s>b.late){
   tx=m.kind==='tree'?0:m.x
   ty=m.y>6?m.y:7.5
  }
  if(b.dodge)tx=b.evade
  // Look ahead to the pass, leaving the chase camera a clear corridor.
  const future=gap+(b.axial-f.axial)*.36
  if(future>-13&&future<9&&abs(b.y-f.y)<3.7){
   const side=b.lane===f.lane?Math.sign(b.dx):Math.sign(b.lane-f.lane)
   const room=f.lane+clamp(f.vx*.19,-3,3)+side*5.3
   if(side*(tx-room)<0)tx=room
   if(abs(tx)>10)ty=f.y+(f.y>8?-4:4)
  }
  for(const other of bots){
   if(b===other||abs(other.s-b.s)>6||abs(other.y-b.y)>2.4)continue
   const diff=b.lane-other.lane
   if(abs(diff)<4.2){
    const side=diff>0?1:-1,room=other.lane+3*side
    if(side*(tx-room)<0)tx=room
   }
  }
  const edge=min(11.5,span(b.s)-1.9)
  const turn=clamp((clamp(tx,-edge,edge)-b.lane)*4,-23,23)
  const lift=clamp((ty-b.y)*4,-16,16)
  b.vx+=clamp((turn-b.vx)*9,-92,92)*dt
  b.vy+=clamp((lift-b.vy)*8,-69,69)*dt
  b.lane+=b.vx*dt
  b.y=clamp(b.y+b.vy*dt,b.trip?2.7:1.2,16)
  // A flying start gives way to individual pace and sprint rhythm.
  const opening=clamp((2.25-b.time)*2,0,1)
  // Brake into the tightest turns. Faster riders take more risk.
  const corner=min(1,abs(curvature(b.s+22))*52)
  const pace=b.pace+2.7*sin(b.time*.67+b.id)+wave*1.6-corner*(11-7*b.skill)
  const goal=pace+(top+6-pace)*opening
  const recover=clamp((b.hitTime-2.08)/.68,0,1)
  b.speed+=clamp((17+(goal-17)*recover-.45*b.vy-b.speed)*2.4,-46,47)*dt
  b.axial=Math.sqrt(max(25,b.speed**2-.6*b.vx**2))
  b.s+=b.axial*dt
  b.x=bend(b.s)+b.lane
  const wobble=sin(18*b.impact)*b.impact
  const curve=curvature(b.s+6)*b.speed*.64
  b.roll+=(-.58*clamp(curve+b.vx/21,-1,1)+wobble-b.roll)*dt*10
  b.yaw+=(yawAt(b.s+6)-Math.atan2(b.vx,b.axial)*.8-b.yaw)*dt*12
  b.pitch+=(Math.atan2(b.vy,b.axial)-.05-b.pitch)*dt*9
  b.lean=clamp(curve+b.vx/21,-1,1)
  b.head=b.lean*.39;b.seat+=dt*7*(b.lean-b.seat)
  b.tuck=clamp((b.speed-36)/42,0,1);b.trail=b.tuck
  b.wave+=dt*(5.6+.33*b.speed);b.load=clamp((lift-b.vy)*.2,-1,1)
  if(b.finishTime!==null)return
  const d=m.s-b.s
  if(m.kind==='gate'){
   if(d<=0){
    if(hypot(b.lane-m.x,b.y-m.y)<gateRadius){
     b.gates++
     chargeGate(b)
     if(!b.trip)b.speed=min(top+6,b.speed+6)
    }
    plan(b)
   }
  }else if(d<contactWindow){
   if(f.cleared.includes(m.i)||d< -contactWindow)plan(b)
   else if(strikes(m,b.lane,b.y,d)){
    if(!b.trip){b.trips++;tumble(b,m.side,m.kind)}
    plan(b)
   }
  }
  if(b.s>=end)b.finishTime=f.time-(b.s-end)/b.axial
 }

 function targeted(id){
  for(const q of shots)if(q.to===id)return true
  return false
 }
 function fire(f){return launch(f,null)}
 function launch(f,caster){
  const a=caster||f
  let target=null,to=-1,best=Infinity
  const defend=caster!==null&&rand()<.2
  for(let i=caster?0:1;i<=6;i++){
   const t=i?bots[i-1]:f
   if(t===a||t.finishTime!=null||t.impact>0||t.trip)continue
   if(!i&&(f.dragon||f.dragonGrace>0||f.time<safeUntil||f.hitTime<rideAgain))continue
   const d=t.s-a.s
   if(d<(caster?-120:0)||d>120)continue
   // The rear guard can defend its place against a trailing player. Keep
   // trading with other rivals between volleys, with one warning at a time.
   const challenge=!i&&(!safeUntil||f.time>safeUntil+2)
   const score=challenge?-1:abs(d)+((d<0)===defend?0:36)+.32*hypot(t.lane-a.lane,t.y-a.y)
   if(score>=best||targeted(i))continue
   best=score;target=t;to=i
  }
  if(!target)return false
  const duration=(to===0 ? .94 : caster ? .74 : .42)+abs(target.s-a.s)*.002
  const lead=duration*.38
  const q={id:++serial,from:caster?.id||0,to,color:caster?.color||'#94faff',
   age:0,duration,s:a.s,x:a.x,lane:a.lane,y:a.y,
   startS:a.s,axial:a.axial,startLane:a.lane,startY:a.y,
   aimLane:target.lane+clamp(target.vx*lead,-3,3),
   aimY:target.y+clamp(target.vy*lead,-2,2)}
  shots.push(q)
  if(caster){
   caster.cast=.5;caster.casts++;caster.charges--;caster.cooldown=7+rand()*4
  }
  if(to===0){
   pack.incoming=q
   safeUntil=f.time+6.5
  }else if(rand()<target.skill*(caster ? .94 : .46)){
   q.react=duration*(.25+rand()*.25)
  }
  return true
 }

 function missiles(f,dt){
  for(let i=shots.length-1;i>=0;i--){
   const q=shots[i],t=q.to?bots[q.to-1]:f
   q.age+=dt
   const u=min(1,q.age/q.duration)
   // Incoming aim locks on release so a late bank can evade the bolt.
   q.s=(q.startS+q.axial*q.age)*(1-u)+t.s*u
   // A player bolt follows the target until the last 290 ms.
   if(!q.from&&q.duration-q.age>.29){
    q.aimLane=t.lane+clamp(t.vx*.13,-2,2)
    q.aimY=t.y+clamp(t.vy*.13,-2,2)
   }
   q.lane=q.startLane+(q.aimLane-q.startLane)*u
   q.x=bend(q.s)+q.lane
   q.y=q.startY+(q.aimY-q.startY)*u+sin(u*Math.PI)*1.2
   if(q.react&&q.age>=q.react){
    q.react=0
    if(!t.trip&&!t.impact&&marks[t.next].s-t.s>23){
     t.dodge=.55
     t.evade=q.aimLane+(q.aimLane>0?-6:6)
     t.dodges++
    }
   }
   if(u<1)continue
   shots[i]=shots[shots.length-1];shots.pop()
   if(!q.to)pack.incoming=null
   if(hypot(t.lane-q.aimLane,t.y-q.aimY)>(q.from?2.45:2.95)||t.finishTime!=null||t.trip){
    if(!q.from&&f.hitTime>=rideAgain){f.event=t.name+' evaded';f.eventTime=.75}
    if(!q.to&&!f.dragon&&!f.dragonGrace&&f.hitTime>=rideAgain){
     f.event='Dodged '+bots[q.from-1].name+'’s spell';f.eventTime=.85
    }
    continue
   }
   const side=Math.sign(q.startLane-t.lane)||1
   if(q.to){
    t.hits++;tumble(t,side,'spell')
    if(!q.from){
     pack.landed++;f.rivalHits++
     if(f.hitTime>=rideAgain){f.event=t.name+' knocked off';f.eventTime=.82}
    }
   }else if(!f.dragon&&!f.dragonGrace&&f.hitTime>=rideAgain){
    const before=f.hits
    collide(f,'spell',side,true)
    if(f.hits>before){
     pack.playerHits++
     f.event='Hit by '+bots[q.from-1].name
    }
   }
  }
 }

 function step(f,dt){
  for(const b of bots){
   if(b.s>end+125)continue
   fly(b,f,dt)
   if(b.charges&&!b.cooldown&&!b.impact&&!b.trip&&!b.dodge&&b.finishTime===null){
    if(!launch(f,b))b.cooldown=.29
   }
  }
  missiles(f,dt)
 }
}
