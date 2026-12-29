import {Vector3, Matrix4, Quaternion, Euler, BufferAttribute} from 'three'
import {rideAgain,catchClock} from './fall.mjs'
import {clamp, smooth} from './dynamics.mjs'

// Joint centres measured on Cassian in rest space, in metres. He faces +Z.
const v=(x,y,z)=>new Vector3(x,y,z)
const hips=v(0,-.038,.11),lumbar=v(0,.002,.144)
const ribs=v(0,.181,.291),neck=v(0,.447,.469)
const arms=[
 [v(-.18,.341,.502),v(-.193,.113,.563),v(-.087,-.08,.727)],
 [v(.18,.341,.385),v(.182,.09,.414),v(.096,-.097,.587)]
]
const knees=[v(-.2,-.28,.387),v(.2,-.28,.387)]
const ease=(a,b,x)=>smooth((x-a)/(b-a))
const {sin,abs,sqrt}=Math

// Rest-space corrections are baked once in the flight viewer. Treat the
// skull, eyes and groom as one rigid piece so the lids never drift apart.
export function centerRest(geo,part){
 if(part==='head'){
  geo.translate(-.049,.0,-.514)
  geo.rotateY(-5*Math.PI/180)
  geo.rotateZ(-.014)
  geo.translate(-.00775,0,.514)
  return
 }
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  let a=x,b=y,c=z
  if(part==='suit'){
   // The shaft and gloves are one surface. Align the fore-end and both
   // grips together, tapering the correction into each sleeve.
   const arm=ease(.31,.59,z)*ease(.29,-.045,y)
   const leg=ease(-.12,-.282,y)*ease(.06,.118,abs(x))*(1-ease(.48,.55,z))
   const foot=ease(-.34,-.57,y)
   a-=arm*(.011+.034*ease(.845,1.085,z))
   a+=.017*ease(-.2,-.035,y)*(1-ease(.02,.34,y))*(1-ease(.135,.44,z))
   a+=leg*(.011+.018*ease(-.28,-.44,y)-.027*foot)
   b+=leg*(x<0?.024:-.02)*ease(-.145,-.46,y)
   c+=leg*(x<0?-1:1)*(.014+.02*foot)
   b+=.018*x*ease(.17,.32,y)
  }else if(part==='waist'){
   a+=.038-.037*ease(-.01,.34,y)
  }else if(part==='collar'){
   a-=.024+.009*ease(.32,.455,y)
  }else if(part==='shoulder'){
   a+=.002
   b+=.049*x
  }
  p.setXYZ(i,a,b,c)
 }
}

// Upper and lower sleeves, gloves, legs, vest and part of the broom are
// joined in the source mesh. Bind the surface once, before the first draw.
export function bindSuit(geo){
 const points=geo.getAttribute('position'),count=points.count
 // Split the triangles bridging the seat to the wood. Keep the original
 // grain along the exposed shaft, fill the hidden upper surface in rider.
 const cut=new Uint8Array(count),shaft=new Uint8Array(count),armMask=new Uint8Array(count)
 for(let i=0;i<count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  const centerY=-.223+.028*z+.043*Math.max(0,z-.37)
  // The inside armpits and one cuff are welded to the jacket. Sever those
  // seams so extending an elbow cannot drag a triangle out of the chest.
  const plane=x>0?.315-.54*y+1.38*Math.max(0,-y):.459-.31*y
  armMask[i]=(z>.517&&y<.214)||
   (z>plane&&Math.abs(x)>.107&&y>-.085&&y<.325)||
   (z>.435&&x>.055&&y>-.119&&y<.084)
  if(armMask[i]&&y>.07&&z<.5){
   const [s,e]=arms[x<0?0:1]
   const u=clamp((y-e.y)/(s.y-e.y),0,1)
   if(Math.hypot(x-e.x-u*(s.x-e.x),z-e.z-u*(s.z-e.z))>.102)armMask[i]=0
  }
  // Remove the two sculpted fists, which were welded to one another
  // and the wood. The new articulated cuffs overlap the cut lines.
  const tip=z>=.857
  cut[i]=!tip&&((z>.521&&y<-.086)||(z>.455&&x>.057&&y<-.071&&y>-.18)
   ||(z>.62&&y<-.052&&x<0)||(z>.746&&y<.01))
  shaft[i]=tip||z<.558&&Math.hypot(x-.009,y-centerY)<.052
 }
 const triangles=geo.index.array,faces=[]
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
  if(cut[a]||cut[b]||cut[c])continue
  if(shaft[a]!==shaft[b]||shaft[a]!==shaft[c])continue
  if((armMask[a]!==armMask[b]||armMask[a]!==armMask[c])&&points.getY(a)<.304)continue
  faces.push(a,b,c)
 }
 geo.setIndex(faces)
 const n=11,raw=new Float32Array(count*n)
 for(let i=0;i<count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i),a=abs(x)
  const side=x<0?0:1
  const j=i*n
  if(shaft[i])continue
  // Leave the front cap fixed, bind each cuff to the forearm.
  const [,elbow]=arms[side]
  const sleeve=armMask[i]?ease(.368,.279,y):0
  const fore=ease(-.064,.068,.78*(elbow.y-y)+.5*(z-elbow.z)+.18*(abs(elbow.x)-a))
  raw[j+3+2*side]=sleeve*(1-fore)
  raw[j+4+2*side]=sleeve*fore
  const core=1-sleeve
  const leg=core*Math.max(ease(-.19,-.316,y),ease(-.081,.123,.67*(z-.19)-.79*(y+.115))*ease(.026,.132,a))
  const shin=ease(-.225,-.378,y)
  const along=y+.4*(z-.16)
  const chest=ease(.094,.317,along),waist=ease(-.068,.125,along)
  raw[j]=(core-leg)*(1-waist)
  raw[j+1]=(core-leg)*(waist-chest)
  raw[j+2]=(core-leg)*chest
  raw[j+7+side]=leg*shin
  raw[j+9+side]=leg*(1-shin)
 }
 // Laplacian smoothing along edges keeps the inner elbow continuous without
 // borrowing weights from nearby surfaces on the other side of the air gap.
 const idx=geo.index.array,deg=new Uint16Array(count)
 let a=raw,b=new Float32Array(a.length)
 for(const i of idx)deg[i]++
 for(let pass=0;pass<4;pass++){
  b.fill(0)
  for(let i=0;i<idx.length;i+=3){
   const u=idx[i]*n,w=idx[i+1]*n,q=idx[i+2]*n
   for(let k=0;k<n;k++){
    b[u+k]+=a[w+k]+a[q+k]
    b[w+k]+=a[u+k]+a[q+k]
    b[q+k]+=a[u+k]+a[w+k]
   }
  }
  for(let i=0;i<count;i++){
   const weight=deg[i] ? .30/deg[i] : 0
   for(let j=i*n;j<(i+1)*n;j++)b[j]=a[j]*.4+b[j]*weight
  }
  ;[a,b]=[b,a]
 }
 let off=0
 for(const [name,size] of [['trunk',3],['sleeves',4],['boots',4]]){
  const data=new Float32Array(count*size)
  for(let i=0;i<count;i++)for(let k=0;k<size;k++)data[i*size+k]=a[i*n+off+k]
  geo.setAttribute(name,new BufferAttribute(data,size))
  off+=size
 }
}

const temp=v(),axis=v(),start=v(),pole=v(),elbow=v(),rest=v(),moved=v()
const angle=new Euler(),unbank=new Matrix4()
function hinge(out,parent,p,x,y,z){
 out.makeRotationFromEuler(angle.set(x,y,z,'YXZ'))
 out.setPosition(temp.copy(p).applyMatrix4(out).negate().add(p))
 return out.premultiply(parent)
}

// Use an anatomical elbow plane to orient the entire sleeve. A
// shortest-arc rotation alone flips when a hanging arm points opposite
// its rest direction. The plane supplies a consistent twist reference.
const reference=arms.map(([s,e,w])=>{
 const normal=v().crossVectors(v().subVectors(w,s),v().subVectors(e,s)).normalize()
 return [s,w].map(j=>{
  const bone=v().subVectors(e,j).normalize()
  return new Matrix4().makeBasis(normal,bone,v().crossVectors(normal,bone)).transpose()
 })
})
const normal=v(),third=v(),forward=v(0,0,1),poleRot=new Quaternion()
function align(out,bind,a,b,c,d){
 rest.subVectors(b,a)
 moved.subVectors(d,c)
 const ratio=moved.length()/rest.length()
 moved.normalize()
 out.makeBasis(normal,moved,third.crossVectors(normal,moved)).multiply(bind)
 if(Math.abs(ratio-1)>.00001){
  // Non-impact steering can use a small amount of ease in the cloth.
  const e=out.elements
  rest.normalize()
  for(let col=0;col<3;col++){
   const s=(ratio-1)*rest.getComponent(col)
   e[col*4]+=s*moved.x;e[col*4+1]+=s*moved.y;e[col*4+2]+=s*moved.z
  }
 }
 socket(out,a,c)
}
function solveArm(m,side,tuck,lean,hang,hand){
 const [s,e,w]=arms[side],sign=side*2-1
 start.copy(s).applyMatrix4(m[3])
 axis.subVectors(hand.wrist,start)
 const distance=axis.length(),a=e.distanceTo(s),b=w.distanceTo(e)
 axis.normalize()
 const along=(a*a-b*b+distance*distance)/(2*distance)
 const radius=sqrt(Math.max(1e-8,a*a-along*along))
 pole.subVectors(e,s)
 pole.x+=sign*(.018*tuck+.006)-.015*lean
 pole.z-=.081*tuck
 // Carry the bend direction around with the reaching arm. Projecting
 // a fixed pole into the grip plane can invert the elbow as it goes past.
 if(hang){
  poleRot.setFromUnitVectors(forward,axis)
  const high=ease(.11,1,axis.y)
  temp.set(sign*.88,high*.95-.21,0).normalize().applyQuaternion(poleRot)
  pole.normalize().lerp(temp,hang)
 }
 normal.crossVectors(axis,pole).normalize()
 pole.crossVectors(normal,axis)
 elbow.copy(start).addScaledVector(axis,along).addScaledVector(pole,radius)
 align(m[5+2*side],reference[side][0],s,e,start,elbow)
 align(m[6+2*side],reference[side][1],w,e,hand.wrist,elbow)
}

export function createPose(){
 // 0 fixed, 1 pelvis, 2 spine, 3 shoulders, 4 skull, 5..8 arms, 9..10 shins, 11..12 thighs.
 const m=Array.from({length:13},()=>new Matrix4()),focus=v()
 const hands=arms.map(([,e,w])=>({wrist:w.clone(),pivot:v(),rotation:new Quaternion(),free:0}))
 function update(f){
  const {time:t,lean,seat,tuck,head,trail}=f
  const h=f.fall?catchClock(f):f.hitTime??10,d=f.kick||1
  const breath=sin(2.83*t)+.36*sin(4.8*t)
  const buffet=tuck*(.012*sin(f.wave*.29)+.006*sin(f.wave*.48))
  const sway=abs(lean)*(.012*sin(t*2.39)+.006*sin(t*4.1))
  const pressure=clamp(f.leanRate||0,-6,6)
  const weight=.021*seat+.012*lean
  hinge(m[1],m[0],hips,.037*tuck,-.029*seat,.057*seat)
  m[1].elements[12]-=weight
  m[1].elements[13]+=.013*tuck-.01*f.load+.004*breath
  m[1].elements[14]+=.019*tuck
  hinge(m[2],m[1],lumbar,.299*tuck+.014*breath+.023*abs(lean),
   -.055*lean,.124*lean+sway)
  hinge(m[3],m[2],ribs,.113*tuck+.028*abs(lean)+.01*sin(3.75*t)+.015*f.load+buffet,
   -.096*lean-.009*pressure,.123*lean+.008*pressure+sway+buffet*.53*abs(lean))
  // Keep the eyes up in a tuck. Spot the next turn before the chest
  // catches up, counter-rolling the head against the bank.
  // Construct the gaze in a level frame, then return to broom space.
  // Otherwise yaw toward the inside shoulder also points the face down.
  unbank.makeRotationFromEuler(angle.set(-f.pitch,0,-f.roll,'YXZ')).transpose()
  m[4].makeRotationFromEuler(angle.set(-.69*f.pitch+.027*tuck+.014*breath-.025*f.load,
   -.93*head+.02*abs(lean)*sin(2.1*t),.112*lean-.36*f.roll+.005*pressure,'YXZ')).premultiply(unbank)
  let hang=0,action=0
  if(f.hardHit&&h<rideAgain){
   action=ease(0,.14,h)*ease(rideAgain,2.29,h)
   hang=ease(.01,.126,h)*ease(2.58,2.04,h)
   recover(m,h,d,action,f.fall,hands)
  }else if(h<.68){
   const jolt=pulse(h,.0,.09,.325)-.38*pulse(h,.21,.34,.58)
   const lag=pulse(h,.04,.145,.39)-.31*pulse(h,.32,.44,.68)
   hinge(offset,m[0],hips,.055*jolt,-.061*d*jolt,-.25*d*jolt)
   offset.elements[12]+=.062*d*jolt
   offset.elements[13]+=.036*jolt
   for(let i=1;i<=3;i++)m[i].premultiply(offset)
   hinge(offset,m[0],neck,-.15*lag,-.18*d*lag,-.25*d*lag)
   m[4].premultiply(offset)
  }
  const dive=f.dragon?.balance||0
  if(dive){
   // The hands stay planted. The shoulders lag the broom's roll, the
   // head counters it, and the trailing boots swing out on the next beat.
   const {time,side,roll}=f.dragon
   const lurch=side*dive*sin(8.6*(time-1.45)-.52)
   hinge(offset,m[0],hips,-.056*dive,.13*lurch,-.31*roll-.12*lurch)
   offset.elements[12]-=.057*lurch
   for(let i=1;i<=3;i++)m[i].premultiply(offset)
   hinge(offset,m[0],neck,.14*dive,-.23*lurch,-.31*roll)
   m[4].premultiply(offset)
  }
  start.copy(neck).applyMatrix4(m[3])
  m[4].setPosition(temp.copy(neck).applyMatrix4(m[4]).negate().add(start))
  focus.set(0,.554,.52).applyMatrix4(m[4])
  for(let i=0;i<2;i++){
   const side=i*2-1
   if(!action)grip(hands[i],i,grips[i],0)
   solveArm(m,i,tuck,lean,hang,hands[i])
   m[11+i].identity()
   hinge(m[9+i],m[0],knees[i],.247*trail+.071*side*seat+.029*abs(lean)+.018*sin(3*t+2*i),
    .09*seat-.048*side*trail,.086*seat-.032*side*trail)
   if(dive){
    const kick=.41*dive*sin(f.dragon.time*8.6+.55*i)
    hinge(offset,m[0],knees[i],.48*dive+kick*.35,.27*side*dive,kick-.22*side*dive)
    m[9+i].premultiply(offset)
   }
   if(action){
    offset.copy(m[9+i])
    moveLeg(m,i,h,d,action,f.fall)
   }else if(!f.hardHit&&h<.68){
    const swing=pulse(h,.022,.17,.47)-.3*pulse(h,.28,.48,.68)
    hinge(offset,m[0],knees[i],.18*swing,.16*d*swing,.29*d*swing)
    m[9+i].premultiply(offset)
   }
  }
 }
 return {matrices:m,focus,hands,update}
}

const pulse=(h,a,b,c)=>ease(a,b,h)*ease(c,b,h)
const clavicle=v(0,.341,.444),thighs=[v(-.102,-.051,.135),v(.102,-.051,.135)]
const offset=new Matrix4(),goal=v(),origin=v(),target=new Quaternion(),current=new Quaternion()
const zero={force:.7,angle:0,roll:0,leg:0,stretch:0}
function turnJoint(matrix,k,pitch,yaw,roll){
 target.setFromEuler(angle.set(pitch,yaw,roll,'YXZ'))
 current.setFromRotationMatrix(matrix).slerp(target,k)
 matrix.makeRotationFromQuaternion(current)
}
function socket(matrix,joint,position){
 matrix.setPosition(0,0,0)
 matrix.setPosition(temp.copy(joint).applyMatrix4(matrix).negate().add(position))
}
// Solve the chest position from the hands that are gripping the wood,
// then work down the spine. Values are local metres and radians.
// t, lateral, height, fore-aft, chest pitch, yaw, roll, lumbar flex, hip roll
const reachPath=[
 [0,0,.19,.55,.39,0,0,-.31,0],
 [.089,.067,.336,.349,-.045,-.045,-.158,.05,.012],
 [.169,.172,.359,.052,-.76,-.185,-.247,.19,.216],
 [.267,.275,.215,-.194,-1.17,-.204,-.223,.282,.39],
 [.377,.332,-.021,-.343,-1.14,-.296,-.047,.33,.295],
 [.455,.271,-.265,-.298,-.942,-.34,.112,.302,.183],
 [.564,.142,-.688,-.158,-.602,-.271,.184,.19,.004],
 [.738,.055,-.733,.002,-.397,-.192,.05,.055,-.182],
 [.922,.059,-.681,.09,-.445,-.184,-.037,-.027,-.105],
 [1.122,.122,-.68,.173,-.58,-.128,-.12,-.047,.02],
 [1.296,.194,-.54,.228,-.446,-.147,-.144,.04,.157],
 [1.46,.248,-.388,.31,-.32,-.231,-.019,.14,.165],
 [1.642,.284,-.12,.481,-.029,-.246,.084,.095,.091],
 [1.809,.217,.077,.613,.314,-.29,.103,.233,.147],
 [1.938,.099,.162,.678,.555,-.285,.194,.029,.156],
 [2.056,-.003,.216,.623,.592,-.138,.142,-.057,.14],
 [2.172,-.05,.229,.615,.565,.056,.032,-.235,.044],
 [2.282,-.044,.186,.591,.43,.094,-.097,-.211,-.092],
 [2.42,.017,.305,.49,.124,-.026,.018,-.107,.048],
 [2.58,.009,.269,.51,.21,-.015,.04,-.16,-.015],
 [rideAgain,0,.192,.554,.40,0,0,-.28,0]
]
// Shape-preserving cubic interpolation. A reversal stops at the key,
// while uninterrupted motion retains its speed through unevenly spaced keys.
function sample(keys,t,out){
 let j=0
 while(j<keys.length-2&&keys[j+1][0]<t)j++
 const b=keys[j],c=keys[j+1],a=keys[j-1],e=keys[j+2]
 const dt=c[0]-b[0],u=clamp((t-b[0])/dt,0,1)
 const slope=(l,r)=>l*r<=0?0:2*l*r/(l+r)
 for(let i=1;i<b.length;i++){
  const v=(c[i]-b[i])/dt
  const left=a?slope((b[i]-a[i])/(b[0]-a[0]),v):v
  const right=e?slope(v,(e[i]-c[i])/(e[0]-c[0])):v
  out[i-1]=b[i]+smooth(u)*(c[i]-b[i])+u*(1-u)*dt*((1-u)*left-u*right)
 }
 return out
}
const reach=new Float64Array(8),legLine=new Float64Array(6)
function recover(m,h,d,k,fall,hands){
 const {force,angle:arc,roll,stretch}=fall||zero
 const [x,y,z,pitch,yaw,tilt,bend,lag]=sample(reachPath,h,reach)
 const flying=pulse(h,.012,.195,.43)
 const caught=ease(.355,.57,h)*ease(1.7,1.16,h)
 const one=fall?.hand!=='both'?(fall?.primary?1:-1)*pulse(h,.455,.674,fall?.secondAt||1.17):0
 const side=d*(tilt+.4*roll*caught)+.42*one
 goal.set(d*(x+.093*roll*caught)-.161*one,y-.45*stretch*caught+.024*force*flying-.065*Math.abs(one),
  z+.143*arc*caught-.18*(force-.71)*flying)
 origin.copy(clavicle).applyMatrix4(m[3]).lerp(goal,k)
 turnJoint(m[3],k,pitch+.23*arc*caught,d*yaw-.34*one,side)
 socket(m[3],clavicle,origin)
 for(let i=0;i<2;i++)catchGrip(hands[i],i,h,fall)
 for(let j=0;j<8;j++)for(let i=0;i<2;i++){
  const [s,e,restWrist]=arms[i],w=hands[i].wrist
  if(hands[i].free>=1)continue
  axis.copy(s).applyMatrix4(m[3]).sub(w)
  const length=axis.length(),limit=s.distanceTo(e)+restWrist.distanceTo(e)-.009
  if(length>limit){
   origin.addScaledVector(axis,-k*(1-hands[i].free)*(length-limit)/length)
   socket(m[3],clavicle,origin)
  }
 }
 for(let i=0;i<2;i++)releaseHand(m,hands[i],i,h,fall)
 const fold=bend+.34*arc*caught
 const hipRoll=d*(lag+.45*roll*caught)-.27*one
 origin.copy(ribs).applyMatrix4(m[3])
 turnJoint(m[2],k,pitch+fold*.55,d*yaw*.64,side+hipRoll*.6)
 socket(m[2],ribs,origin)
 origin.copy(lumbar).applyMatrix4(m[2])
 turnJoint(m[1],k,pitch+fold,d*(yaw*.37+.38*pulse(h,1.46,1.92,2.27)),side+hipRoll)
 socket(m[1],lumbar,origin)
 // Eyes lead the recovery. He checks the shaft, then looks up the course.
 const look=ease(.28,.6,h)*ease(1.68,1.18,h)
 turnJoint(m[4],k,-.46*flying-.47*look+.31*pulse(h,1.6,1.96,2.32)+.14*pulse(h,2.12,2.31,2.51),
  d*(yaw*.66-.33*look-.28*one-.18*pulse(h,1.44,1.73,2.15)),.43*side)
}

// Knee and boot directions relative to their parent sockets in broom
// space. The outside boot continues to fall while the other leg hooks.
// t, hip→knee xyz, knee→ankle xyz. Normalisation keeps bone lengths fixed.
const inside=[
 [0,-.1,-.23,.25,0,-.25,-.33],
 [.14,-.15,-.168,.231,-.08,-.08,-.42],
 [.25,-.188,-.079,.259,-.09,.134,-.38],
 [.405,-.087,-.231,.16,-.028,.02,-.41],
 [.60,-.06,-.32,.09,-.039,-.238,-.32],
 [.85,-.091,-.315,.13,-.022,-.391,-.106],
 [1.13,-.126,-.222,.22,.045,-.28,-.31],
 [1.33,-.116,-.3,.14,.003,-.31,-.22],
 [1.5,-.135,-.087,.33,.021,-.225,-.38],
 [1.66,-.116,.125,.306,.103,.017,-.414],
 [1.77,-.136,.118,.296,.078,.066,-.413],
 [1.90,-.256,-.034,.226,-.033,.022,-.43],
 [2.03,-.25,-.141,.206,-.115,-.229,-.33],
 [2.22,-.096,-.192,.276,-.032,-.293,-.254],
 [2.39,-.114,-.254,.24,0,-.24,-.33],
 [2.65,-.086,-.21,.26,-.01,-.235,-.31]
]
const outside=[
 [0,.1,-.23,.25,0,-.25,-.33],
 [.19,.152,-.212,.223,.081,-.18,-.39],
 [.34,.121,-.315,.052,.092,-.145,-.4],
 [.49,.12,-.33,-.06,.04,-.28,-.32],
 [.76,.093,-.287,.174,.114,-.338,-.17],
 [.97,.087,-.218,.252,.082,-.35,-.258],
 [1.21,.086,-.26,.162,.023,-.245,-.366],
 [1.475,.068,-.246,.198,.099,-.38,-.154],
 [1.72,.088,-.298,.057,.03,-.344,-.193],
 [1.945,.158,-.29,-.096,.109,-.161,-.358],
 [2.16,.205,-.177,.207,.136,-.155,-.376],
 [2.32,.141,-.219,.242,.072,-.291,-.305],
 [2.55,.088,-.253,.22,.019,-.3,-.29],
 [2.75,.093,-.231,.245,0,-.24,-.31]
]
const socketAt=v(),kneeAt=v(),aimDir=v(),shinTip=v(0,-.34,-.255)
function moveLeg(m,i,h,d,k,fall){
 const lead=(2*i-1)!==d,hip=thighs[i],knee=knees[i]
 const {leg,angle:arc}=fall||zero
 const pendulum=ease(.33,.655,h)*ease(1.64,1.16,h)
 const [x,y,z,a,b,c]=sample(lead?inside:outside,h,legLine)
 const thigh=m[11+i],shin=m[9+i]
 socketAt.copy(hip).applyMatrix4(m[1])
 aimDir.set(d*x,y,z+.29*arc*pendulum).normalize()
 rest.subVectors(knee,hip).normalize()
 target.setFromUnitVectors(rest,aimDir)
 thigh.makeRotationFromQuaternion(current.identity().slerp(target,k))
 socket(thigh,hip,socketAt)
 kneeAt.copy(knee).applyMatrix4(thigh)
 aimDir.set(d*a,b,c+.35*leg*pendulum).normalize()
 target.setFromUnitVectors(rest.copy(shinTip).normalize(),aimDir)
 current.setFromRotationMatrix(offset).slerp(target,k)
 shin.makeRotationFromQuaternion(current)
 socket(shin,knee,kneeAt)
}

const grips=[.765,.618]
const alongShaft=z=>-.223+.038*z+.157*Math.max(z-.495,0)
const axisZ=v(0,0,1)
const handle=(out,z)=>out.set(.006,alongShaft(z),z)
const offsets=grips.map((z,i)=>arms[i][2].clone().sub(handle(v(),z)))
function grip(hand,i,z,turn){
 hand.free=0
 handle(hand.pivot,z)
 hand.rotation.setFromAxisAngle(axisZ,(i? -1:1)*turn)
 hand.wrist.copy(offsets[i]).applyQuaternion(hand.rotation).add(hand.pivot)
}
function catchGrip(hand,i,h,fall){
 const primary=(fall?.primary??0)===i,both=fall?.hand==='both'
 const first=primary||both
 const second=fall?.secondAt??1.15
 const close=first?.455:second
 const z0=(fall?.middle??.103)+(both?(primary?-.075:.075):0)
 // While one hand supports the rider the other reaches for its next
 // station. The wrists roll *around* the wood to turn a hang into a push.
 const take=primary?ease(1.25,1.63,h):ease(.80,second,h)
 const station=primary?(i===0?.744:.422):(i===0?.606:.453)
 const a=primary?1.99:1.68,b=primary?2.28:1.973
 const advance=ease(a,b,h)
 const release=ease(primary?.013:.003,primary?.133:.109,h)
 const turn=release*1.87*(1-(primary?ease(1.296,1.757,h):ease(1.52,1.91,h)))
 const catchZ=z0+(station-z0)*take+(grips[i]-station)*advance
 grip(hand,i,grips[i]+(catchZ-grips[i])*ease(.056,close,h),turn)
 const airborne=release*ease(close,close-(first?.286:.414),h)
 const switchGrip=primary?pulse(h,1.251,1.438,1.634):both?pulse(h,.802,.96,second):0
 // Lift the returning palm off the wood instead of sliding a closed fist.
 const step=Math.min(1,Math.abs(grips[i]-station)*7)*pulse(h,a,(a+b)*.5,b)
 hand.free=Math.max(airborne,switchGrip,step)
}
const from=v(),reachTo=v(),delta=v()
function releaseHand(m,hand,i,h,fall){
 if(!hand.free)return
 const sign=i*2-1
 from.copy(arms[i][0]).applyMatrix4(m[3])
 const strong=i===fall?.primary
 const whip=pulse(h,.024,strong?.196:.129,.49)
 const loose=fall?.hand==='both'?0:pulse(h,.24,.637,1.008)
 const transfer=h>1.25||fall?.hand==='both'&&h>.80
 const forwardStep=h>=1.68
 if(transfer){
  reachTo.copy(hand.wrist).add(temp.set((forwardStep?.039:.096)*sign,forwardStep?.046:-.023,forwardStep?.012:.063))
 }else{
  reachTo.set(sign*(.11+(strong?.12:.27)*whip+.079*loose),
    -.13+(strong?.277:.048)*whip-.283*loose,
    .382-.051*whip-.569*loose+.21*pulse(h,.664,.878,1.092)).add(from)
 }
 hand.wrist.lerp(reachTo,hand.free)
 delta.subVectors(hand.wrist,from)
 const max=arms[i][1].distanceTo(arms[i][0])+arms[i][2].distanceTo(arms[i][1])-.005
 if(delta.length()>max)hand.wrist.copy(from).add(delta.setLength(max))
 target.setFromEuler(angle.set(transfer?.1:.34-.81*loose,sign*(.16+.68*whip),
    sign*(forwardStep?-.16:transfer?-1.45:-1.64*whip-.64+.61*loose),'YXZ'))
 hand.rotation.slerp(target,hand.free)
 hand.pivot.copy(hand.wrist).sub(temp.copy(offsets[i]).applyQuaternion(hand.rotation))
}
