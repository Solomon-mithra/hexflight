import {at,span,gateRadius,boltRadius,point} from './course.mjs'

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const hash=i=>{const v=Math.sin(i*318.71+7.65)*9339.82;return v-Math.floor(v)}

const hazards=['tree','bolt','boulder','tornado','bridge']
// Each 10-marker stretch contains one of each hazard. Keep three
// distinct profiles and fit each to the actual width at its new location.
const treeLength=22.25
const trees=[1,19,25].map(i=>branches(i,treeLength))
export const bridgeSpan=29
export function marker(i,origin=0){
 const s=at(i)+origin
 let side=i===5?-1:hash(i+5)<.5?-1:1
 const n=(i-1)/2,round=Math.floor(n/5)
 // Each stretch contains all five threats, with a different starting point and stride.
 const kind=i%2===0?'gate':hazards[(round*2+n*(1+round%4))%5]
 let x=0,y=0
 if(kind==='gate'){
  x=i?side*(2.6+hash(i+2)*3.15):0
  y=i?6.25+hash(i+1)*5.75:7.6
 }else if(kind==='tree'){
  x=side*(span(s)+.65)
  y=2.1
 }else if(kind==='bolt'||kind==='tornado'){
  // Shuffle the three columns separately for each storm type. A full
  // race sees each lane exactly once for lightning and once for wind.
  // The start and stretch seed it for consistent visuals, magic and AI.
  const seed=origin+Math.floor(round/3)*71+(kind==='bolt'?8:14)
  const column=(Math.floor(hash(seed)*3)+round*(hash(seed+1)<.5?1:2))%3-1
  x=column*span(s)*.60
  side=column||side
 }else if(kind==='bridge')y=8.1+hash(i+17)*1.1
 else{
  x=side*(1.2+hash(i+9)*1.35)
  y=8.15+hash(i+16)*.92
 }
 const mark={i,s,side,x,y,kind}
 if(kind==='tree'){
  mark.limbs=trees[round%3]
  mark.stretch=(Math.abs(x)+2.1)/treeLength
 }
 if(kind==='bridge')mark.width=span(s)+9
 if(kind==='boulder')mark.run=span(s)+5-Math.abs(x)
 return mark
}
// Local X is the length of the trunk after it falls. Keep even the high
// forks below the high escape line. The same segments build the bark.
function branches(seed,L){
 const limbs=[]
 // All forks on a given segment flex together at the middle joint.
 const add=(a,b,r,t,upper=true)=>limbs.push({a,b,r,t,upper})
 const trunk=t=>[L*t,4.4*t+.43*Math.sin(t*7),.38*Math.sin(t*11)]
 for(let j=0;j<10;j++)add(trunk(j/10),trunk((j+1)/10),1.06-j*.081,.98-j*.081,j>=5)
 // A broken crown reaches across the centre of the flight line.
 const crown=trunk(.88),fork=[L-1.68,5.63,.12]
 add(crown,fork,.247,.158)
 add(fork,[L-.43,6.33,.58],.165,.034)
 add(fork,[L-2.24,7.18,-.33],.116,.017)
 add(trunk(1),[L+.84,5.13,-.09],.205,.026)
 for(let j=0;j<13;j++){
  const u=hash(seed*7+j),p=trunk(.083+j*.067+.05*u)
  const twig=(a,b,r,t)=>add(a,b,r,t,p[0]>=L*.5)
  const h=(hash(seed+j*4)<.33?-1:1)*(1.45+u*3.94),z=(hash(seed+j+34)-.5)*4.1
  const q=[p[0]+.35+hash(79+j)*1.53,p[1]+h*.38,p[2]+z*.35]
  const r=[q[0]-.5+1.65*u,q[1]+h*.33,p[2]+z*.81]
  const tip=[r[0]+.24+.93*hash(j*13),r[1]+h*.29,p[2]+z]
  twig(p,q,.35,.235);twig(q,r,.25,.14);twig(r,tip,.158,.038)
  const split=[q[0]-.58,q[1]+h*.27,q[2]-z*.42]
  twig(q,split,.14,.071)
  twig(split,[split[0]+.35,split[1]+h*.25,split[2]+.44],.08,.018)
  twig(r,[r[0]+1.35,r[1]+h*.08,r[2]+.42],.088,.016)
  twig(tip,[tip[0]+.19,tip[1]+h*.15,tip[2]-.11],.05,.012)
  for(const [v,k] of [[r,1],[split,-1],[tip,-1]]){
   const fork=[v[0]+k*u,v[1]+.26*h,v[2]+k*.48]
   twig(v,fork,.062,.024)
   twig(fork,[fork[0]+k*.59,fork[1]+h*.06,fork[2]-.38],.027,.011)
  }
 }
 return limbs
}

// The renderer and hit test sample the same parabolic fall, in metres
// relative to the predicted point of impact. Braking cannot skip the rock.
export const boulderRadius=4.15
export function release(delta){
 // Roll off the shelf from rest, matching the free trajectory and its
 // tangent before the rider enters the collision interval.
 const t=1-Math.min(1,delta/84)
 const u=Math.min(1,t/.35)
 return t*u*(2-u)
}
export function fallOffset(m,delta){
 const t=release(delta)
 return [m.side*m.run*(1-t)*(1-.38*t),18*(1-t*(.74+.26*t))]
}
// Storm cross sections match the rendered shells at rider height.
export const funnelRadius=y=>1.86+.184*Math.min(16,y)+2.36*Math.tanh(Math.max(0,y-16)/12.83)+.88*Math.exp(-y*1.7)
export const stormRadius=y=>boltRadius+2.9*Math.tanh(Math.max(0,y-13)/19)
export const funnelLean=y=>.91*Math.sin(y*.29)+.032*y
export const bridgeHeight=x=>.37*Math.cos(x*.38)-.011*Math.abs(x)

export function strikes(mark,lane,y,delta){
 let dx=lane-mark.x
 const h=y-mark.y
 // At an apex the inside lane covers fewer world metres. Test each
 // shape in the same local frame as the scene object, including depth.
 const advance=delta
 if(delta&&mark.kind!=='gate'){
  const a=point(mark.s,mark.x),b=point(mark.s-delta,lane)
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw)
  dx=(b.x-a.x)*c-(b.z-a.z)*s
  delta=(b.x-a.x)*s+(b.z-a.z)*c
 }
 switch(mark.kind){
  case 'gate':return Math.hypot(dx,h)>gateRadius
  case 'bolt':return Math.hypot(dx,delta)<stormRadius(y)+.36
  case 'boulder':{
   const [x0,y0]=fallOffset(mark,advance)
   return Math.hypot(dx-x0,h-y0,delta)<boulderRadius+.57
  }
  case 'tornado':return Math.hypot(dx-mark.side*funnelLean(y),delta)<funnelRadius(y)+.56
  case 'bridge':return Math.abs(delta)<2.48&&Math.abs(h-bridgeHeight(dx*bridgeSpan/mark.width))<2.58
 }
 const x=-dx*mark.side/mark.stretch
 for(const {a,b,r,t} of mark.limbs){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  const u=clamp(((x-a[0])*dx+(h-a[1])*dy+(delta-a[2])*dz)/(dx*dx+dy*dy+dz*dz),0,1)
  if(Math.hypot(x-a[0]-dx*u,h-a[1]-dy*u,delta-a[2]-dz*u)<.69+r+(t-r)*u)return true
 }
 return false
}
