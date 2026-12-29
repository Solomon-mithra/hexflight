import * as T from 'three'
import {point} from './route.mjs'
import {random,smooth} from './dynamics.mjs'
import {boulderRadius,release,fallOffset,bridgeHeight,funnelRadius,funnelLean,stormRadius} from './hazards.mjs'

// Faceted slabs, splinters and airborne gravel share one draw per moving mass.
function rubble(parent,material,parts){
 const mesh=new T.InstancedMesh(new T.DodecahedronGeometry(1),material,parts.length)
 const obj=new T.Object3D()
 parts.forEach(({pos,size,color,spin},i)=>{
  obj.position.set(...pos)
  obj.scale.set(...size)
  obj.rotation.set(...spin)
  obj.updateMatrix()
  mesh.setMatrixAt(i,obj.matrix)
  mesh.setColorAt(i,new T.Color(...color))
 })
 parent.add(mesh)
 return mesh
}

// Accelerate around a fixed hinge, then briefly flex under the load.
function hinge(progress){
 if(progress<0)return 1
 if(progress<=1)return 1-progress*(.21+.79*progress)
 const t=progress-1
 return -.074*Math.sin(19*t)*Math.exp(-6.6*t)*(1-smooth(t*2))
}

// One deterministic burst per obstacle. Each fragment leaves its parent
// at a sampled point on the motion path, then tumbles independently.
function scatter(group,material,rand,count,emit){
 const bits=Array.from({length:count},(_,i)=>{
  const size=.048+.14*rand()**2,v=.43+rand()*.44
  return {size:[size,size*.68,size],color:[v,v*.86,v*.71],spin:[rand()*6,rand()*6,rand()*6],
   vel:[rand()*6-3,rand()*3,rand()*5-2.5],gravity:7+rand()*6,life:32+rand()*26,...emit(i)}
 })
 const mesh=rubble(group,material,bits),obj=new T.Object3D()
 const first=Math.max(...bits.map(b=>b.start)),last=Math.min(...bits.map(b=>b.start-b.life))
 mesh.frustumCulled=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return (d,scale=1)=>{
  if(d>=first||d<=last){mesh.visible=false;return}
  let visible=false
  for(let i=0;i<count;i++){
   const {start,life,pos,vel,gravity,size,spin}=bits[i]
   const t=(start-d)/life
   if(t<=0||t>=1){
    obj.scale.setScalar(.00001)
   }else{
    visible=true
    obj.position.set(pos[0]*scale+vel[0]*t,pos[1]+vel[1]*t-gravity*t*t,pos[2]+vel[2]*t)
    obj.rotation.set(spin[0]+t*7,spin[1]+t*4,spin[2]-t*9)
    obj.scale.set(...size).multiplyScalar(smooth(t*10)*smooth((1-t)*3))
   }
   obj.updateMatrix()
   mesh.setMatrixAt(i,obj.matrix)
  }
  mesh.visible=visible
  mesh.instanceMatrix.needsUpdate=visible
 }
}

export function treeFall(roots,trunk,pivot,m,material){
 const rand=random(m.i*719)
 const angle=d=>1.37*hinge((64-d)/31)-.054*(smooth((76-d)/6)-smooth((70-d)/6))
 // The crown trails the trunk and bends through contact before it settles.
 const flex=d=>.048*smooth((61-d)/22)*(1-smooth((39-d)/6))+1.28*hinge(1+Math.max(0,33-d)/35)
 const tips=m.limbs.filter(l=>l.t<.03)
 const leaves=scatter(roots,material,rand,85,i=>{
  if(i<19)return {start:62-rand()*10,pos:[rand()*.9,rand()*1.2,rand()-.5],color:[.47,.33,.17]}
  const tip=tips[Math.floor(rand()*tips.length)]
  const start=33+(rand()-.25)*14,a=angle(start)
  const pos=new T.Vector3(...tip.b),axis=new T.Vector3(0,0,1)
  if(tip.upper)pos.sub(pivot.position).applyAxisAngle(axis,flex(start)).add(pivot.position)
  return {start,pos:pos.applyAxisAngle(axis,a).toArray(),
   color:i%3?[.58,.36,.13]:[.41,.49,.23],size:[.16,.036,.088],
   vel:[rand()*3,rand()*3-1,rand()*6-3],gravity:4+rand()*5}
 })
 return (f,d)=>{
  trunk.rotation.z=angle(d)
  pivot.rotation.z=flex(d)
  leaves(d)
 }
}

function boulder(group,m,material){
 const rand=random(m.i*973),r=boulderRadius
 const parts=[{pos:[0,0,0],size:[r,r,r],color:[.34,.31,.32],spin:[.23,.7,.28]}]
 // Broken plates and pale mineral seams along the shear planes.
 for(let i=0;i<36;i++){
  const a=i*2.4,h=2*(i+.5)/36-1,w=Math.sqrt(1-h*h)
  const dir=new T.Vector3(w*Math.cos(a),h,w*Math.sin(a))
  const tilt=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir)
  const spin=new T.Euler().setFromQuaternion(tilt).toArray().slice(0,3)
  const v=.31+rand()*.29,size=1.1+rand()*.95
  const pos=dir.multiplyScalar(3.14).toArray()
  parts.push({pos,size:[size,.75+rand()*.65,1.84],spin,color:[v,v*.87,v*.8]})
  if(i%3===0)parts.push({pos,size:[size+.07,1.24,1.96],spin,color:[.71,.61,.47]})
 }
 // A projecting rock shelf ties the release point back to the wall.
 const shelf=[]
 for(let j=0;j<7;j++){
  shelf.push({pos:[m.side*(m.run+4+j*.76),11-j*2,0],
   size:[5.4+rand(),3.45,4.1+rand()*2],spin:[.08,.28*j,-m.side*.19],
   color:[.4,.38,.36]})
 }
 const ledge=rubble(group,material,shelf)
 const mass=rubble(group,material,parts)
 const chips=scatter(group,material,rand,112,i=>{
  const start=84-rand()*64,[x,y]=fallOffset(m,start)
  const a=rand()*Math.PI*2,w=rand()*2-1,k=r*Math.sqrt(1-w*w)
  const s=.055+.36*rand()**3
  return {start,pos:[x+Math.cos(a)*k,y+w*r,Math.sin(a)*k],size:[s,s*1.28,s*.82],
   vel:[-m.side*(3+rand()*7),3-rand()*6,Math.sin(a)*3]}
 })
 return (f,d,mark=m)=>{
  const [x,y]=fallOffset(mark,d),t=release(d)
  ledge.position.x=m.side*(mark.run-m.run)
  mass.position.set(x*m.side*mark.side,y,0)
  mass.rotation.set(.72*t,1.72*t,2.74*t*m.side)
  chips(d,mark.run/m.run)
  group.visible=d> -30
 }
}

function bridge(group,m,material){
 const rand=random(m.i*661)
 const halves=[],footings=[]
 for(const side of [-1,1]){
  const parts=[],count=Math.ceil(m.width/2.3),pitch=m.width/count
  for(let i=0;i<count;i++){
   const x=side*(i+.5)*pitch,h=bridgeHeight(x)
   const tilt=.29*rand()-.145,v=.53+rand()*.28
   parts.push({pos:[x,h,0],size:[pitch*1.09,2.2,2.1],spin:[.24,rand(),tilt],color:[v,v*.92,v*.86]})
   for(let j=0;j<13;j++){
    const dx=(rand()-.5)*pitch*1.22,dy=(rand()-.5)*3.22
    const z=1.52-.28*Math.abs(dy),w=.18+rand()*.44
    const shade=.42+rand()*.41
    parts.push({pos:[x+dx,h+dy,z],size:[w*1.58,w,1.28*w],spin:[rand(),.25,tilt],
     color:[shade,shade*.93,shade*.82]})
   }
   // A broken band of quartz catches the moonlight on each leading face.
   for(let k=-2;k<=2;k++){
    const dx=k*pitch*.21
    parts.push({pos:[x+dx,h+.83+.31*Math.sin(.82*(x+dx)),1.65+rand()*.16],
     size:[.46,.08+rand()*.15,.34],spin:[.15,.2,tilt],color:[.98,.92,.76]})
   }
   // Strips of moss and hanging stone teeth break up the silhouette.
   for(let j=0;j<6;j++){
    const top=j%3!==0,dx=(rand()-.5)*pitch
    parts.push({pos:[x+dx,h+(top?1.77:-1.62),.36+rand()*.62],
     size:top?[.59,.25+rand()*.28,.67]:[.38,rand()*.83+.25,.49],spin:[.2,.3,tilt],
     color:top?[.19,.34+rand()*.22,.18]:[.36,.31,.32]})
   }
  }
  const pivot=new T.Group()
  group.add(pivot)
  pivot.position.x=side*(m.width-6)
  // Hinges sit inside two stepped abutments set into the cliff.
  for(let i=0;i<7;i++){
   const w=i===5?3.1:2.45
   footings.push({pos:[pivot.position.x+side*2.46,(i-5)*1.92,0],
    size:[w,1.59,w*1.36],spin:[.09,i*.19,.04],color:[.4,.36,.32]})
  }
  const mesh=rubble(pivot,material,parts)
  mesh.position.x=-pivot.position.x
  halves.push({side,pivot,delay:side===m.side?0:4})
 }
 rubble(group,material,footings)
 const debris=scatter(group,material,rand,116,i=>{
  const side=i%2?1:-1,x=side*rand()**2*(m.width-7)
  return {start:49-rand()*6,pos:[x,bridgeHeight(x)+rand()*3-1.5,1.5+rand()],
   vel:[side*rand()*5,rand()*6-1,rand()*3]}
 })
 return (f,d)=>{
  const collapse=smooth((-10-d)/22)
  for(const {side,pivot,delay} of halves){
   const swing=hinge((90-d-delay)/41)
   pivot.rotation.z=side*(-1.43*swing+collapse*1.37)
   pivot.position.y=-collapse*13
  }
  debris(d)
 }
}

// One continuous shell from the river to the cloud base. Only the anvil
// above flight height spreads beyond the simulated cross section.
export const cloudBase=76
const weatherVertex=`
 uniform float clock;
 varying vec3 world;
 varying vec2 flow;
 varying float rim,key;
 uniform vec3 sun,moon;
 uniform float night;
 void main(){
  float a=uv.x*6.2831853,h=position.y;
  flow=vec2(a,h);
  vec3 p=position;
  float gust=.24*sin(3.*a+h*.7-clock*4.)+.13*cos(a*5.-h*.57-clock*6.);
  p+=normal*gust*(1.+smoothstep(69.,84.,h)*6.);
  world=(modelMatrix*vec4(p,1.)).xyz;
  vec3 n=normalize(mat3(modelMatrix)*normal);
  rim=1.-abs(dot(normalize(cameraPosition-world),n));
  key=dot(n,mix(sun,moon,night));
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const weatherFragment=`
 uniform sampler2D field;
 uniform float clock,night;
 uniform vec3 horizon,tintLight;
 varying vec3 world;
 varying vec2 flow;
 varying float rim,key;
 void main(){
  float h=flow.y;
  float cap=smoothstep(69.,80.,h);
  float a=flow.x-clock*mix(3.15,.24,cap);
  float y=h-clock*3.1-.89*sin(h*.37+a)-.46*cos(h*.61+2.*a);
  vec2 p=vec2(.013*cos(a),y*.006+.01*sin(a));
  #ifdef RAIN
   a=flow.x;
   y=h+clock*22.;
   p=vec2(.12*cos(a),y*.0013+.09*sin(a));
  #endif
  p=mix(p,world.xz*.00037+clock*.00034,cap);
  float grain=texture2D(field,p).r*.54+texture2D(field,p*2.74).r*.31+texture2D(field,p*7.91).r*.15;
  float streak=smoothstep(.45,.98,sin(y*2.3-a*2.+grain*3.4))*grain;
  float froth=1.-smoothstep(.0,3.,h);
  vec3 dark=mix(vec3(.14,.18,.26),vec3(.035,.08,.18),night);
  vec3 lit=mix(vec3(.93,.95,1.)*tintLight,vec3(.57,.83,1.),night);
  float shade=grain*.71+key*.24+rim*.24+streak*.48+froth*.49;
  float alpha=.23+grain*.71+streak*.31+froth*.24;
  #ifdef RAIN
   lit=vec3(.73,.65,1.);
   shade=.53+grain*.6;
   alpha=.08+smoothstep(.49,.94,grain)*.43+rim*.07;
  #endif
  shade=mix(shade,grain*.57+.16*key,cap);
  alpha=mix(alpha,.41+grain*.6,cap)*(1.-smoothstep(79.,92.,h+grain*5.));
  vec3 col=mix(dark,lit,clamp(shade,0.,1.));
  float haze=1.-exp(-.004*distance(cameraPosition,world));
  gl_FragColor=vec4(mix(col,horizon*.84,haze),min(.96,alpha));
 }`

export function obstacles(uniforms,metal,granite=metal){
 const weather=[false,true].map(rain=>new T.ShaderMaterial({uniforms,defines:rain?{RAIN:1}:{},
  vertexShader:weatherVertex,fragmentShader:weatherFragment,transparent:true,depthWrite:false}))
 // The current draws broken foam spirals into the foot of the spout.
 const foam=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 river;
   void main(){
    river=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D field;
   uniform float clock;
   uniform vec3 tintLight;
   uniform bool reflecting;
   varying vec2 river;
   void main(){
    if(reflecting)discard;
    float d=length(river),a=clock*2.2+d*6.;
    vec2 flow=mat2(cos(a),-sin(a),sin(a),cos(a))*river;
    float grain=texture2D(field,flow*.025).r;
    float breaking=smoothstep(.43,.91,grain+.14*sin(d*48.+clock*10.));
    vec3 col=mix(vec3(.06,.13,.15),vec3(.82,.97,1.),breaking);
    gl_FragColor=vec4(col*tintLight,.78*(1.-smoothstep(.39,1.,d)));
   }`})
 function column(group,m,rain){
  const shell=new T.CylinderGeometry(1,1,92,44,96,true)
  const p=shell.attributes.position
  for(let i=0;i<p.count;i++){
   const h=p.getY(i)+46,y=Math.min(h,cloudBase)
   const r=(rain?stormRadius(y):funnelRadius(y))+38*smooth((h-69)/19)
   const x=rain?0:m.side*funnelLean(y)
   p.setXYZ(i,x+p.getX(i)*r,h,p.getZ(i)*r)
  }
  group.add(new T.Mesh(shell,weather[+rain]))
 }
 function tornado(group,m){
  column(group,m,false)
  const ripples=new T.Mesh(new T.PlaneGeometry(14,14),foam)
  ripples.rotation.x=-Math.PI/2
  ripples.position.y=.037
  group.add(ripples)
  const rand=random(1117*m.i),spray=[]
  // Split by altitude so debris can orbit the leaning axis, with shear
  // between the swift spray at the foot and heavier debris aloft.
  for(const [height,span,count,rate] of [[0,3,280,4.2],[3,12,166,3.1],[15,53,116,2.2]]){
   const parts=[],axis=m.side*funnelLean(height+span*.4)
   for(let i=0;i<count;i++){
    const y=height+rand()**2*span,angle=rand()*Math.PI*2,r=funnelRadius(y)+rand()*(1.1+Math.exp(-y)*3)
    const s=.02+rand()**3*(height?.19:.12)
    parts.push({pos:[Math.sin(angle)*r,y,Math.cos(angle)*r],size:[s*2.72,s,s],spin:[0,angle,.19],
     color:y<2||i%4?[.65,.84,.91]:[.22,.17,.14]})
   }
   const mesh=rubble(group,metal,parts)
   mesh.position.x=axis
   spray.push({mesh,rate})
  }
  return (f,d,mark=m)=>{
   const size=smooth((100-d)/47)*(1-smooth((-9-d)/28))
   group.scale.set(mark.side*m.side*Math.max(.001,size),1,Math.max(.001,size))
   group.visible=size>0
   for(const {mesh,rate} of spray)mesh.rotation.y=f.time*rate
  }
 }
 return {boulder:(g,m)=>boulder(g,m,granite),bridge:(g,m)=>bridge(g,m,granite),tornado,
  rain:(group,m)=>column(group,m,true)}
}

// Keep the camera clear of a broken trunk or slab. Fragments inherit
// some of the broom's speed, with separate spin and ballistic arcs.
export function breakage(scene,material){
 const rand=random(275),object=new T.Object3D()
 const bits=Array.from({length:61},(_,i)=>{
  const r=.026+rand()**3*.11
  return {size:[r,r,r],pos:[0,0,0],spin:[0,0,0],color:[.36,.23,.16],
   direction:(i%2?-1:1),v:2+rand()*8,w:rand()*11-5,j:rand()*12,spinRate:rand()*27-13}
 })
 const chips=rubble(scene,material,bits)
 chips.frustumCulled=false
 const tint=new T.Color()
 let prev
 return f=>{
  const b=f.fracture
  chips.visible=!!b
  if(!b)return
  const t=f.time-b.time
  const p=point(b.s,b.lane)
  chips.position.set(p.x,b.y,p.z-point(f.s).z)
  chips.rotation.y=p.yaw
  bits.forEach(({size,direction,v,w,j,spinRate},i)=>{
   object.position.set(direction*(.09*v+v*t),w*(t+.078)-5*t*t,-j*t)
   object.rotation.set(i*.91+spinRate*t,w+3.8*t,j-16*t)
   const r=size[0]*(1-smooth((t-.36)/.46))
   object.scale.set(r,b.wood?r*.44:r*.87,b.wood?r*3.1:r*1.15)
   object.updateMatrix()
   chips.setMatrixAt(i,object.matrix)
   if(prev!==b){
    const l=.32+v*.039
    chips.setColorAt(i,b.wood?tint.setRGB(l,l*.66,l*.46):tint.setRGB(l,l*.9,l*.86))
   }
  })
  if(prev!==b)chips.instanceColor.needsUpdate=true
  chips.instanceMatrix.needsUpdate=true
  prev=b
 }
}
