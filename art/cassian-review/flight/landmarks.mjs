import {obstacles,treeFall,breakage,cloudBase} from './obstacles.mjs'
import * as T from 'three'
import {random,smooth} from './dynamics.mjs'
import {stormRadius,bridgeSpan} from './hazards.mjs'
import {filmGrade} from './film.mjs'
import {at,point,marker,hasViaduct,boltRadius,gateRadius} from './course.mjs'

// An antique brass setting with a translucent, rotating star dial.
function dial(hue){
 const c=document.createElement('canvas')
 c.width=c.height=1024
 const g=c.getContext('2d')
 g.translate(512,512)
 const line=(r,w,color,from=0,to=2*Math.PI)=>{
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(0,0,r,from,to);g.stroke()
 }
 const gold='#ffe19c',white='#fffde3'
 g.shadowColor=hue;g.shadowBlur=38
 line(400,28,hue+'50')
 line(400,10,hue);line(400,4,white)
 g.shadowBlur=6
 line(379,2,hue);line(428,3,gold);line(434,1,white)
 for(let i=0;i<96;i++){
  g.rotate(Math.PI/48)
  g.fillStyle=i%4?hue:white
  g.fillRect(-1.5,406,3,i%4?7:15)
  if(i%12===0){
   for(let j=-1;j<=1;j++){
    g.rotate(j*.039)
    g.fillStyle=j?gold:hue;g.strokeStyle=white;g.lineWidth=2
    g.beginPath();g.moveTo(0,357);g.lineTo(j?4:12,407);g.lineTo(0,j?440:480);g.lineTo(j?-4:-12,407)
    g.closePath();g.fill();g.stroke()
    g.rotate(-j*.039)
   }
   line(365,3,white,.105,.67)
   line(373,2,hue,.185,.59)
  }
 }
 const tex=new T.CanvasTexture(c)
 tex.anisotropy=4
 return tex
}
function spark(){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [t,a] of [[0,1],[.07,.92],[.22,.38],[.56,.095],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}

// Batch masonry, timber and metal by primitive so every span can stream out.
function batch(parent,material){
 const shapes=new Map()
 const dummy=new T.Object3D(),axis=new T.Vector3(0,1,0),dir=new T.Vector3()
 function put(kind,color){
  dummy.updateMatrix()
  if(!shapes.has(kind))shapes.set(kind,[])
  shapes.get(kind).push([dummy.matrix.clone(),new T.Color(...color)])
 }
 function block(x,y,z,w,h,d,col,angle=0,kind='box'){
  dummy.position.set(x,y,z);dummy.rotation.set(0,0,angle);dummy.scale.set(w,h,d);put(kind,col)
 }
 function rod(a,b,r,col,kind='rod'){
  dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
  dummy.position.set(...a).addScaledVector(dir,.5)
  dummy.scale.set(r,dir.length()+r*.25,r)
  dummy.quaternion.setFromUnitVectors(axis,dir.normalize())
  put(kind,col)
 }
 function flush(){
  for(const [kind,parts] of shapes){
   const geo=kind==='box'?new T.BoxGeometry():kind==='gem'?new T.OctahedronGeometry(1):
     new T.CylinderGeometry(kind==='spire'?.016:kind==='stick'?.39:kind==='bark'?.844:1,1,1,kind==='spire'?10:8)
   const m=new T.InstancedMesh(geo,material,parts.length)
   parts.forEach(([mx,col],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,col)})
   parent.add(m)
  }
 }
 return {block,rod,flush}
}

const stone=[.32,.301,.293],edge=[.48,.414,.323],tile=[.104,.164,.204],gold=[.913,.596,.217],night=[.095,.135,.146]
function viaduct(parent,material,seed){
 const {block,flush}=batch(parent,material)
 const rand=random(381+seed*111)
 const base=10.3+3*rand(),rise=12+rand()*3
 const radius=15.6,deck=base+rise+2.5
 const lamp=[2.4,1.55,.53]
 for(const side of [-1,1]){
  const x=(radius+2)*side
  // Rusticated pier bases with projecting capitals.
  block(x,base*.5-2,0,4.2,base+4,4.95,stone)
  for(let i=0;i<9;i++)block(x,base*i/8,0,4.46,base/8-.09,5.18,i%2?stone:[.382,.355,.316])
  for(const y of [1.1,1.5,base-.3,base,base+.43])block(x,y,0,5.36,.32,5.97,edge)
  block(x,deck*.5+base*.5,0,4.2,deck-base,4.95,stone)
  block(x,deck+4,0,3.44,9,3.44,stone,0,'rod')
  for(let k=0;k<3;k++)block(x,deck+7.25+k*.57,0,3.92,.37,3.92,edge,0,'rod')
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5,dx=Math.cos(a)*3.35,dz=Math.sin(a)*3.35
   block(x+dx,deck+5,dz,1.02,3.24,1.02,edge)
   block(x+dx*1.04,deck+5,dz*1.04,.85,2.9,.85,night)
   block(x+dx*1.1,deck+5,dz*1.1,.61,2.47,.61,[1.42,.86,.33])
  }
  for(const y of [2.91,3.23,6.91])block(x,deck+y,0,3.92,.23,3.92,edge,0,'rod')
  for(const y of [1.25,8.12,8.46])block(x,deck+y,0,4.09,.14,4.09,gold,0,'rod')
  block(x,deck+15.1,0,4.5,13.7,4.5,tile,0,'spire')
  for(const t of [.09,.41,.77]){
   const r=4.5*(1-t)+.13
   block(x,deck+8.25+t*13.7,0,r,.21,r,gold,0,'rod')
  }
  block(x,deck+21.8,0,.22,3.8,.22,gold,0,'spire')
  block(x,deck+22.5,0,.38,.72,.38,lamp,0,'gem')
  for(const z of [-3.2,3.2]){
   // Long wine-red swallowtail standards and a gilded sigil.
   const cloth=[.49,.069,.112],X=side*(radius-.7)
   block(X,base+4,z,.22,12.5,.22,edge)
   block(X,base+8.2,z,4.1,.18,.19,gold)
   block(X,base+3.67,z,2.04,9,.07,cloth)
   for(const d of [-1,1]){
    block(X+d*.97,base+3.67,z,.112,9,.105,gold)
    block(X+d*.59,base-.79,z,.79,1.56,.074,cloth,d*.43)
   }
   block(X,base+4.1,z,.529,1.67,.124,lamp,0,'gem')
   block(X,base+4.1,z,.884,.34,.132,gold,0,'gem')
  }
 }
 const steps=32
 for(let i=0;i<steps;i++){
  const a=(i+.5)*Math.PI/steps,x=radius*Math.cos(a),y=base+rise*Math.sin(a)
  block(x,(y+deck)*.5,0,Math.sin(a)*1.63+.22,deck-y,4.12,stone)
  for(const z of [-2.2,2.2]){
   block(x,y,z,1.58,1.41,.74,i%3?edge:[.414,.359,.299],a-Math.PI/2)
   block(x,y,z,.84,1.06,.88,stone,a-Math.PI/2)
   block(x,y-.38,z,.47,.14,.94,i%4?gold:lamp,a-Math.PI/2)
  }
 }
 block(0,deck,0,88,1.4,5.74,stone)
 for(const side of [-1,1]){
  block(0,deck+1.37,side*2.75,88,.13,.82,edge)
  for(let j=-17;j<=17;j++)block(j*2.18,deck-1.04,side*2.36,.64,.97,.84,edge)
  block(0,deck+.98,side*2.75,88,.72,.68,edge)
  block(0,deck-.85,side*2.72,88,.32,.51,edge)
  for(let j=-18;j<=18;j++)block(j*2.18,deck+1.75,side*2.75,1.1,1.08,.72,stone)
 }
 block(0,deck-2.05,2.85,1.08,1.92,.88,gold,0,'gem')
 block(0,deck-2.05,3.45,.53,1.25,.43,[.27,1.87,1.72],0,'gem')
 flush()
}
const vertex=`
 varying vec3 tint,world,norm,local;
 #ifdef GRANITE
 varying vec3 faceNormal;
 #endif
 varying vec2 face;
 void main(){
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  mat3 A=mat3(modelMatrix*instanceMatrix);
  norm=normalize(A*(normal/vec3(dot(A[0],A[0]),dot(A[1],A[1]),dot(A[2],A[2]))));
  #ifdef GRANITE
   mat3 B=mat3(instanceMatrix);
   faceNormal=normalize(B*(normal/vec3(dot(B[0],B[0]),dot(B[1],B[1]),dot(B[2],B[2]))));
  #endif
  tint=instanceColor;world=p.xyz;
  local=(instanceMatrix*vec4(position,1.)).xyz;
  face=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`
const fragment=filmGrade+`
 varying vec3 tint,world,norm,local;
 #ifdef GRANITE
 varying vec3 faceNormal;
 #endif
 varying vec2 face;
 uniform sampler2D field,masonry,slate,mineral,faults;
 uniform bool reflecting;
 uniform vec3 tintLight,horizon,sun,moon;
 uniform float night;
 void main(){
  if(reflecting&&world.y<0.)discard;
  vec3 N=normalize(norm),axis=abs(N);
  vec2 uv=axis.y>.72?local.xz:vec2(axis.x>axis.z?local.z:local.x,local.y);
  vec3 L=mix(sun,moon,night);
  float diffuse=max(0.,dot(N,L));
  float sky=.65+.23*N.y+.12*N.z;
  vec3 light=tintLight*(vec3(.825,.99,1.18)*sky+diffuse*vec3(.84,.645,.4));
  vec3 stone=tint*light;
  #ifdef GRANITE
   // Project in the mass's own frame. Fractures turn with the stone.
   vec3 weight=faceNormal*faceNormal;
   weight*=weight;
   weight/=dot(weight,vec3(1.));
   vec3 P=local*.079;
   P.y+=P.z*.23-P.x*.17;
   vec4 cut=texture2D(faults,P.xy)*weight.z+texture2D(faults,P.zy)*weight.x+texture2D(faults,P.xz)*weight.y;
   vec3 chip=texture2D(mineral,vec2(P.x+P.z*.73,P.y-.24*P.x)*4.2).rgb;
   float cavity=cut.b*(.42+.68*cut.a+.43*(cut.g-cut.r));
   stone*=cavity*(.53+chip);
   stone*=mix(vec3(.43,.54,.56),vec3(1.),smoothstep(.1,2.,world.y));
   stone+=max(0.,N.y)*vec3(.033,.041,.019)*cut.a;
  #else
  if(abs(tint.r-1.42)<.005){
   vec2 lead=abs(fract(face*vec2(2.,4.))-.5);
   float pane=1.-smoothstep(.39,.51,max(lead.x,lead.y));
   stone=tint*(.25+pane*.75)*(.83+.28*night);
  }else if(max(max(tint.x,tint.y),tint.z)>1.)stone=tint;
  else if(abs(tint.g-.66*tint.r)<.005&&abs(tint.b-.46*tint.r)<.005){
   // Every falling branch carries its own grain through the fall.
   vec2 bark=face*vec2(2.1,.27);
   bark.x+=.047*texture2D(field,face*.034).r;
   vec4 ridges=texture2D(faults,bark.yx);
   float fibre=texture2D(mineral,bark).r;
   stone*=ridges.b*(.31+.92*fibre+.75*ridges.a+.73*(ridges.g-.5));
   stone+=night*vec3(.093,.033,.015)*ridges.a;
  }else if(abs(tint.r-.104)<.002){
   stone*=texture2D(slate,face*vec2(2.,1.25)).rgb*2.09;
  }else if(tint.r>.8){
   float spec=pow(max(0.,dot(reflect(-L,N),normalize(cameraPosition-world))),12.);
   float patina=texture2D(mineral,face*vec2(.9,.19)).r;
   stone=mix(stone,stone*vec3(.38,.68,.67),smoothstep(.57,.86,patina));
   stone+=tint*(.11+.68*spec);
  }else if(abs(tint.r-.49)<.002){
   stone*=.99+.17*sin(19.*face.x+.66*cos(5.*face.y))+.11*sin(34.*face.x);
  }else{
   vec3 blocks=texture2D(masonry,uv/14.).rgb;
   vec3 patina=texture2D(mineral,uv*vec2(.19,.069)).rgb;
   float damp=1.-smoothstep(.1,3.,world.y+.94*patina.r);
   stone*=max(vec3(.27),blocks*2.59-.32)*(.59+.89*patina);
   stone=mix(stone,stone*vec3(.52,.64,.48),damp);
  }
  #endif
  float d=distance(world,cameraPosition);
  vec3 c=mix(stone,horizon*.82,1.-exp(-max(0.,d-14.)*.004));
  // Keep emissive spell, lantern and beacon colours intact.
  if(!reflecting&&max(tint.r,max(tint.g,tint.b))<=1.)c=filmGrade(c,night);
  gl_FragColor=vec4(c,1.);
 }`
const bright=(map,opacity=1)=>new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,
 blending:T.AdditiveBlending,opacity,toneMapped:false})

export function landmarks(scene,uniforms){
 const metal=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment})
 const granite=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,defines:{GRANITE:1}})
 const fracture=breakage(scene,metal)
 const ring=bright(dial('#39ffed'),.68)
 const omen=new T.MeshBasicMaterial({color:0xbd73ff,transparent:true,opacity:.39,depthWrite:false,side:T.DoubleSide})
 const {rain,...solid}=obstacles(uniforms,metal,granite)
 const builders={gate,tree,bolt,...solid}
 const goldDial=bright(dial('#ffa636'),.37)
 const glow=spark(),glimmers=new Map()
 const tracked=new Map()
 function light(group,pos,size,color){
  if(!glimmers.has(color))glimmers.set(color,new T.SpriteMaterial({map:glow,color,transparent:true,
   blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
  const sprite=new T.Sprite(glimmers.get(color))
  sprite.position.set(...pos);sprite.scale.setScalar(size);group.add(sprite)
  return sprite
 }
 function glyph(group,material,r){
  const m=new T.Mesh(new T.PlaneGeometry(r*2.56,r*2.56),material)
  m.renderOrder=4;group.add(m);return m
 }
 function gate(group){
  const a=glyph(group,ring,gateRadius),b=glyph(group,goldDial,gateRadius*1.064)
  const {block,rod,flush}=batch(group,metal)
  for(let i=0;i<12;i++){
   const theta=i*Math.PI/6,s=Math.sin(theta),c=Math.cos(theta),r=gateRadius+.58
   block(c*r,s*r,0,.24,i%3?.48:.88,.22,gold,theta-Math.PI/2,'gem')
   block(c*r,s*r,.13,.101,.28,.176,[.51,1.71,1.41],theta-Math.PI/2,'gem')
   light(group,[c*r,s*r,.34],i%3?1.56:3.12,0x51fbe0)
   for(let j=0;j<5;j++){
    const t=theta+.064*j,pt=v=>[Math.cos(v)*(r-.19),Math.sin(v)*(r-.19),0]
    rod(pt(t),pt(t+.064),.071,gold)
    const outer=v=>[Math.cos(v)*(r+.16),Math.sin(v)*(r+.16),-.08]
    rod(outer(t),outer(t+.064),.044,edge)
    if(j%2===0)rod(pt(t),outer(t+.021),.032,gold)
   }
  }
  flush()
  return (f,d)=>{
   a.rotation.z=f.time*.26
   b.rotation.z=-f.time*.17
   group.scale.setScalar(1+smooth((-d+.5)/5)*.29)
  }
 }
 function tree(group,m){
  const roots=new T.Group()
  group.add(roots)
  roots.scale.x=-m.side
  const trunk=new T.Group();roots.add(trunk)
  const pivot=new T.Group(),crown=new T.Group()
  pivot.position.set(...m.limbs[5].a)
  crown.position.copy(pivot.position).negate()
  pivot.add(crown);trunk.add(pivot)
  const base=batch(trunk,metal),top=batch(crown,metal)
  const rand=random(m.i*56981)
  // A fixed stump and splayed buttress roots bite into the river bank.
  const stump=batch(roots,metal)
  stump.rod([0,-3.7,0],[0,.13,0],1.28,[.31,.2046,.1426],'bark')
  for(let i=0;i<13;i++){
   const a=i*2.4,x=Math.cos(a),z=Math.sin(a)
   const root=[x*1.61-.54,-.87-rand(),z*1.92]
   stump.rod([x*.55,-.22,z*.55],root,.46,[.27,.1782,.1242],'stick')
   stump.rod(root,[x*2.23-.83,-3.39,z*2.68],.29,[.23,.1518,.1058],'stick')
   stump.rod([x*.84,-.46,z*.84],[x*.91,.14+.82*rand(),z*.91],.18,[.62,.41,.29],'stick')
  }
  stump.flush()
  for(const {a,b,r,t,upper} of m.limbs){
   const {rod}=upper?top:base
   const shade=.22+rand()*.18
   rod(a,b,r,[shade,shade*.66,shade*.46],t/r>.71?'bark':'stick')
   if(t<.02&&rand()<.57){
    // Clusters of remaining autumn leaves ride the flexing tips.
    for(let i=0;i<4;i++){
     const a=i*1.57+rand(),k=.11+.14*rand()
     rod(b,[b[0]+k*Math.sin(a),b[1]+k*Math.cos(a),b[2]+rand()*.39-.19],.105,
      i%2?[.54,.31,.09]:[.32,.36,.13],'gem')
    }
   }
   if(r>.21){
    const p=[a[0],a[1]+.22*r,a[2]+.89*r],q=[b[0],b[1]-.11*t,b[2]+.83*t]
    rod(p,q,.073*r,[.62,.47,.31])
   }
  }
  base.flush();top.flush()
  return treeFall(roots,trunk,pivot,m,metal)
 }
 function bolt(group,m){
  const pool=new T.Mesh(new T.RingGeometry(boltRadius-.27,boltRadius+.13,72),omen)
  group.add(pool)
  pool.rotation.x=-Math.PI/2;pool.position.y=.045
  const beam=new T.Group()
  group.add(beam)
  rain(beam,m)
  const rand=random(9961*m.i)
  // Two independent branching leaders restrike down the rain shaft.
  // Keep a steady core between pulses without a screen-wide flash.
  const paths=[]
  for(let j=0;j<3;j++){
   const path=new T.Group()
   paths.push(path);beam.add(path)
   const {rod,flush}=batch(path,metal)
   for(let k=0;k<(j?2:1);k++){
    const angle=rand()*6.28+k*Math.PI
    let a=[0,0,0]
    for(let i=1;i<=76;i++){
     const h=i*cloudBase/76,t=angle+.46*Math.sin(.41*h+j)+.29*rand()
     const r=j?stormRadius(h)*(.54+.42*rand()):rand()*1.07
     const b=[Math.sin(t)*r,h,Math.cos(t)*r]
     rod(a,b,j?.062:.15,j?[1.38,.88,2.17]:[2.13,1.98,2.55])
     if(rand()<.24){
      const q=[b[0]-1.4*Math.cos(t),h-.93,b[2]+1.4*Math.sin(t)]
      rod(b,q,.049,[1.15,.57,2.1])
      rod(q,[q[0]*.77,h-2.21,q[2]*.77],.033,[.72,.65,1.72],'stick')
     }
     a=b
    }
   }
   flush()
  }
  const flares=[]
  for(let i=0;i<12;i++)flares.push(light(beam,[0,i*6+.5,0],13,0xa481ff))
  return (f,d)=>{
   pool.visible=d<104
   const surge=smooth((49-d)/9),pulse=.5+.5*Math.sin(17*f.time+Math.sin(f.time*9))
   beam.visible=surge>0
   beam.scale.set(Math.max(.001,surge),1,Math.max(.001,surge))
   paths[1].visible=pulse>.23
   paths[2].visible=pulse<.73
   for(const flare of flares)flare.scale.setScalar(11+5*pulse)
  }
 }
 // The seven-marker window fits four gates. Each of the three
 // stretches has a different model for every hazard. Refit these
 // meshes to the banks so Play and restarts never allocate geometry.
 const models=new Map()
 function create(i,origin){
  const m=marker(i,origin),p=point(m.s,m.x)
  const key=m.kind+(m.kind==='gate'?i/2%4:Math.floor(i/10)%3)
  let item=models.get(key)
  if(!item){
   const group=new T.Group()
   // Build facing the right bank. Reflect the entire model to switch
   // sides, including airborne debris, hinges and funnel lean.
   item={group,animate:builders[m.kind](group,{...m,side:1,width:bridgeSpan})}
   scene.add(group)
   models.set(key,item)
  }
  const {group}=item
  group.position.set(p.x,m.y,0)
  group.rotation.y=p.yaw
  const scale=m.kind==='bridge'?m.width/bridgeSpan:m.stretch??1
  group.scale.x=m.kind==='gate'?1:m.side*scale
  return {...item,m,z:p.z}
 }
 const arches=Array.from({length:8},(_,j)=>{
  const arch=new T.Group()
  viaduct(arch,metal,j*4)
  for(const x of [-15,15])light(arch,[x,15,3.77],6,0xffb059)
  light(arch,[0,23,3.85],9,0x56edff)
  // The span, towers and lamps are rigid in local space. Include the
  // full camera-facing extent of every six-metre glow sprite.
  arch.bounds=new T.Box3().setFromObject(arch).expandByScalar(5)
  arch.scale.x=1.15
  scene.add(arch)
  return arch
 })
 const active=[],viewBox=new T.Box3()
 const gateBox=new T.Box3(new T.Vector3(-9,-9,-3),new T.Vector3(9,9,3))
 let origin
 function update(f){
  active.length=0
  fracture(f)
  const section=Math.floor(f.s/424),eye=point(f.s).z
  for(const arch of arches)arch.visible=false
  for(let j=Math.max(0,section-1);j<=section+1;j++){
   const arch=arches[j%arches.length],s=at(j*4)+26,p=point(s)
   arch.position.set(p.x,0,p.z-eye)
   arch.rotation.y=p.yaw
   arch.visible=f.s-s>=-460&&f.s-s<105&&hasViaduct(s,f.finishLine)
   if(arch.visible)active.push(arch)
  }
  for(const {group} of models.values())group.visible=false
  if(f.cruising&&!f.entry)return
  if((f.origin??0)!==origin){
   origin=f.origin??0
   tracked.clear()
  }
  const index=Math.floor((f.s-origin)/106)
  for(const i of tracked.keys())if(i<index-2||i>index+4)tracked.delete(i)
  for(let i=Math.max(0,index-2);i<=index+4;i++){
   if(!tracked.has(i))tracked.set(i,create(i,origin))
   const {m,group,animate,z}=tracked.get(i)
   if(f.finishLine!=null&&m.s>f.finishLine)continue
   const delta=m.s-f.s
   group.position.z=z-eye
   group.visible=!f.cleared?.includes(m.i)&&delta> -86&&delta<(m.kind==='gate'?232:163)
   if(group.visible){
    animate(f,delta,m)
    if(m.kind==='gate')active.push(group)
   }
  }
 }
 update.cull=frustum=>{
  for(const group of active){
   viewBox.copy(group.bounds||gateBox).applyMatrix4(group.matrixWorld)
   group.visible=frustum.intersectsBox(viewBox)
  }
 }
 update.prepare=()=>{
  // Build every buffer before Play, including both weather shaders.
  tracked.clear()
  for(let i=0;i<30;i++){
   if(i>=8&&i%2===0)continue
   const {group,animate,m}=create(i,0)
   group.visible=true
   animate({time:0},0,m)
  }
 }
 return update
}
