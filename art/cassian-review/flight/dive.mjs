// One simulation clock drives the dragon's jaws, knockback and descent.
// The attack always resolves at water level, even with climb held down.
export const canopyLine=42,ceiling=68,blastTime=1.45,splashTime=3.32
const ramp=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
export function encounter(f,dt){
 f.dragonGrace=Math.max(0,f.dragonGrace-dt)
 if(!f.dragon&&f.y>=canopyLine&&f.hitTime>2.8){
  f.dragon={time:0,side:f.lane>0?-1:f.lane<0?1:f.dragonCount%2?-1:1,hit:false,skim:false}
  f.dragonCount++
 }
 const d=f.dragon
 if(!d)return
 d.time+=dt
 if(d.time>=blastTime&&!d.hit){
  d.hit=true
  d.top=f.y;d.rise=f.vy
  f.impact=.85;f.kick=d.side;f.boost=0;f.speed=Math.max(16,f.speed*.57)
  f.vx-=d.side*5
  f.event='Dragon strike';f.eventTime=.96
 }
 if(d.time>=splashTime&&!d.skim){
  d.skim=true
  f.event='Water skim';f.eventTime=.56
 }
 if(d.time>=4.04){
  // Leave time to steer if the dive put us directly in a trap.
  f.dragon=null
  f.dragonGrace=.85
 }
}

export function dive(f,dt){
 const d=f.dragon
 if(!d?.hit)return
 const span=splashTime-blastTime
 const t=Math.min(1,(d.time-blastTime)/span)
 // Retain vertical momentum at impact and brake in the last few metres.
 // Differentiating the path keeps the broom's pitch in step with altitude.
 const rise=d.rise*span*t*(1-t)**3
 f.y=1.04+(d.top-1.04)*(1-ramp(t))+rise
 f.vy=d.rise*(1-t)**2*(1-4*t)-6*t*(1-t)*(d.top-1.04)/span
 const elapsed=d.time-blastTime
 const wobble=Math.sin(elapsed*9.3)*Math.exp(-elapsed*.83)
 d.balance=(1-ramp((t-.87)/.13))*ramp(elapsed/.1)
 d.roll=d.side*(.79*wobble+.17*Math.sin(15*elapsed))*d.balance
 d.pitch=-1.09*ramp(elapsed/.42)*(1-ramp((t-.71)/.31))+.22*Math.sin(11*elapsed)*Math.exp(-elapsed*.9)
 f.vx+=(-f.lane*1.64+d.roll*6-f.vx)*(1-Math.exp(-dt*7))
}
