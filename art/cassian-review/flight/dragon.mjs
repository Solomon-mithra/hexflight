import * as T from 'three'
import {loadModel} from './model.mjs'
import {smooth,random,mix} from './dynamics.mjs'
import {blastTime} from './dive.mjs'

const {sin,cos,PI}=Math
const up=new T.Vector3(0,1,0)

// The texture carries both the bright horn tips and the dark recesses
// between scales. Deepen the red pigment without tinting the ivory.
function firelight(model,heat){
 const scales=model.getObjectByName('RedDragon').material
 scales.onBeforeCompile=shader=>{
  shader.uniforms.heat=heat
  shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n rest=position;')
  shader.fragmentShader='varying vec3 rest; uniform float heat;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 albedo=diffuseColor.rgb;
    float hide=smoothstep(.28,.73,(albedo.r-albedo.g)/max(.001,albedo.r));
    vec3 pigment=albedo*vec3(.37,.59,.76)+vec3(.009,.009,.012);
    diffuseColor.rgb=mix(albedo*.74,pigment,hide);
    vec3 head=rest-vec3(0.,2.08,2.13);
    vec3 iris=head-(head.x>0.?vec3(.15,.159,.145):vec3(-.163,.143,.134));
    float eye=(1.-smoothstep(.012,.025,length(iris)))*smoothstep(.034,.101,albedo.g);
    float web=smoothstep(.8,1.9,abs(rest.x))*(1.-smoothstep(1.5,2.2,abs(rest.z)));
   `)
   .replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=vec3(2.95,.79,.021)*eye*(1.+heat);
    float lip=exp(-13.*length((head-vec3(0.,-.035,.27))*vec3(.83,1.,.56)));
    totalEmissiveRadiance+=heat*lip*vec3(.61,.062,.003);
    totalEmissiveRadiance+=albedo*vec3(.43,.18,.07)*web;
   `)
 }
}

function wyrm(model){
 const bone=name=>model.getObjectByName(name)
 const neck=bone('Neck'),throat=bone('Throat'),skull=bone('Skull'),jaw=bone('Jaw')
 const wings=[-1,1].map(s=>({
  s,arm:bone(s<0?'PortArm':'StarboardArm'),wrist:bone('Wrist'+s),tip:bone('Web'+s),
  shoulder:bone('Shoulder'+s),claw:bone('ClawShoulder'+s),
  hip:bone('Hip'+s),foot:bone('ClawHip'+s)
 }))
 const tail=Array.from({length:6},(_,i)=>bone('Tail'+i))
 // The rig enters from beyond the frustum. Don't cull on bind-pose bounds.
 model.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
 const heat={value:0}
 firelight(model,heat)
 const gums=bone('Palate').material,tongue=bone('Tongue').material,teeth=bone('Fangs').material
 const target=new T.Vector3(),pivot=new T.Vector3(),mouth=new T.Vector3()
 const aim=new T.Quaternion(),orient=new T.Euler()
 model.scale.setScalar(4.35)
 skull.scale.setScalar(1.27)
 return (t,s)=>{
  const dt=blastTime-t,pass=smooth(-dt/.56),beat=t*5.28+.58
  const distance=6.25+dt*(dt>0?14+dt*9:29)
  const x=s*(4.06+dt*(dt>0?4.3+dt*5.5:12)+51*smooth((.63-t)/.63))
  const y=4.73+Math.max(0,dt)*7.75+pass*5.4
  target.set(x,y+.16*sin(beat),-distance)
  const gape=smooth((t-.39)/.55)*(1-smooth((t-1.48)/.26))
  const fire=smooth((t-.69)/.35)*(1-smooth((t-1.47)/.19))
  heat.value=fire
  gums.emissive.setRGB(.68*fire,.065*fire,.008*fire)
  tongue.emissive.setRGB(.48*fire,.024*fire,.01*fire)
  teeth.emissive.setRGB(.21*fire,.042*fire,.005*fire)

  // A heavy downstroke lifts the chest. The wrists and trailing fingers
  // follow later, folding slightly on the return stroke.
  model.rotation.set(.286+.058*cos(beat)-pass*.71,-s*(.71+.18*sin(t*3)-pass*.49),
   s*(.35*cos(t*2.5)+1.17*pass),'YXZ')
  for(const {s:side,arm,wrist,tip,shoulder,claw,hip,foot} of wings){
   const a=beat+side*s*.11
   arm.rotation.set(.11*cos(a),side*(.06-.12*cos(a)),side*(.57*sin(a)-.18))
   wrist.rotation.set(-.15*cos(a-.6),side*.19*cos(a-.91),side*(.41*sin(a-.86)-.03))
   tip.rotation.z=side*(.27*sin(a-1.33)-.15)
   shoulder.rotation.x=.63+.13*cos(a-1.4)-.28*gape
   claw.rotation.x=.12+.29*sin(a-.8)
   hip.rotation.x=.4+.13*sin(a-.9)
   foot.rotation.x=.35+.18*cos(a-.8)
  }
  tail.forEach((o,i)=>{
   o.rotation.set(.1*cos(beat*.73-.62*i),s*(.24*sin(t*3.26-i*.6)-.14*pass),0)
  })
  neck.rotation.set(-.04+.13*sin(beat-.64),s*.2*cos(t*2.9),-.11*s*cos(beat))
  throat.rotation.set(.076+.095*sin(beat-1.02),s*.16*cos(t*3.1-.6),0)
  jaw.rotation.x=.048+.719*gape
  // Keep the skull trained on the rider regardless of the bank. Compose
  // locally so both reflection and display passes get the same pose.
  aim.setFromEuler(orient.set(Math.atan2(target.y,Math.hypot(x,distance))*(1-pass)-.16*gape-.29*pass+.166*(1-pass),
   -(Math.atan2(x,Math.max(1,distance))+s*.29)*(1-pass),s*.105*cos(beat),'YXZ'))
  skull.quaternion.copy(model.quaternion).multiply(neck.quaternion).multiply(throat.quaternion).invert().multiply(aim)
  pivot.copy(skull.position).applyQuaternion(throat.quaternion).add(throat.position)
   .applyQuaternion(neck.quaternion).add(neck.position).add(neck.parent.position)
   .multiply(model.scale).applyQuaternion(model.quaternion)
  model.position.subVectors(target,pivot)
  // Midway between the upper and lower fangs in skull space.
  return mouth.set(.008,-.126*gape,.27).multiply(skull.scale).multiply(model.scale).applyQuaternion(aim).add(target)
 }
}

// The jet grows from the moving jaws to the rider, then breaks up into
// embers travelling along the same axis. All offsets are in course space.
function breath(root){
 const rand=random(723),count=308
 // Each tongue has a feathered silhouette and hot turbulent core.
 // Computing the facing term in unit sphere space keeps elongated
 // streaks smooth when viewed directly down the jet.
 const mist=new T.ShaderMaterial({
  uniforms:{phase:{value:0}},
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
   varying vec3 local,ray,glow;
   varying float seed;
   void main(){
    mat4 mv=modelViewMatrix*instanceMatrix;
    vec4 q=mv*vec4(position,1.);
    local=position;
    glow=instanceColor;
    seed=float(gl_InstanceID);
    mat3 basis=mat3(mv);
    ray=(-q.xyz*basis)/max(vec3(.000001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
    gl_Position=projectionMatrix*q;
   }`,
  fragmentShader:`
   varying vec3 local,ray,glow;
   varying float seed;
   uniform float phase;
   void main(){
    float edge=max(0.,dot(normalize(local),normalize(ray)));
    vec3 p=local*vec3(5.,7.,5.)+seed;
    p.y-=phase*13.;
    vec3 swirls=sin(p+2.*sin(p.yzx*1.4+phase*4.));
    float noise=dot(swirls,vec3(.27,.19,.22));
    float density=smoothstep(.18,1.1,edge+.33*noise)*edge*edge;
    float opacity=seed>=114.&&seed<256.? .95 : seed<45.? .112 : .126;
    if(seed>=256.) {
     float tongues=smoothstep(-.18,.41,noise+.26*sin(swirls.x*4.+phase*16.));
     density=edge*edge*tongues;
     opacity=.38;
    }
    gl_FragColor=vec4(glow,density*opacity);
    #include <colorspace_fragment>
   }`
 })
 const fire=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mist,count)
 fire.frustumCulled=false
 root.add(fire)
 const seeds=Array.from({length:count},()=>[rand(),rand()*PI*2,rand(),rand()])
 seeds[0]=[1,0,0,.5]
 const pose=new T.Object3D(),direction=new T.Vector3(),color=new T.Color()
 const gold=new T.Color(1,.53,.11),red=new T.Color(1,.016,.0003)
 return (t,origin)=>{
  fire.visible=t>.83&&t<1.99
  if(!fire.visible)return
  mist.uniforms.phase.value=t
  direction.copy(origin).normalize().negate()
  pose.quaternion.setFromUnitVectors(up,direction)
  const front=smooth((t-1.04)/(blastTime-1.04)),back=smooth((t-blastTime+.02)/.23)
  const charge=smooth((t-.83)/.21),burst=Math.max(0,t-blastTime)
  seeds.forEach(([u,a,b,c],i)=>{
   const angle=a+6*t+u*2.6
   let r,l,heat
   if(i<180||i>=256){
    const streak=i>=114&&i<180
    const p=mix(back,front,i===0?1:(u+t*1.91)%1)
    const width=(.38+p*.51)*charge*(1-back)
    const spread=width*(i>=256?.47:i<45?.33:streak?2.23:1.16)*b*(.54+p)
    pose.position.copy(origin).multiplyScalar(1-p)
    pose.position.x+=cos(angle)*spread
    pose.position.y+=sin(angle)*spread
    pose.position.z+=cos(angle*3)*spread*.37
    r=width*(i<45?.74:streak?.018+.038*c:.20+.65*c)*(.87+.18*sin(t*36+a*9))
    l=r*(streak?4+b*13:2.5+b*2)
    heat=i<45?.54+.37*b:.32*(1-b)**3
    // Slower, wider tongues roll off the jet as the fire entrains air.
    if(i>=256){
     const radius=width*(.24+.37*p)*(.58+b*.52)
     pose.position.x+=radius*cos(angle+1.14)
     pose.position.y+=radius*sin(angle+1.14)+p*p*.37
     r=width*(.34+.53*c)
     l=r*(1.21+1.24*b)
     heat=.11*c*c
    }
   }else{
    const d=burst*(3+13*b)
    pose.position.set(cos(a)*d,sin(a)*d-burst*burst*8,d*(u-.37))
    pose.quaternion.setFromUnitVectors(up,direction.copy(pose.position).normalize())
    r=(.011+.032*c)*smooth(burst*50)*(1-smooth(burst*1.86))
    l=r*(2+b*7)
    heat=.74*u
   }
   pose.scale.set(r,l,r)
   pose.updateMatrix()
   fire.setMatrixAt(i,pose.matrix)
   fire.setColorAt(i,color.lerpColors(red,gold,heat))
  })
  fire.instanceMatrix.needsUpdate=true
  fire.instanceColor.needsUpdate=true
 }
}

export async function dragonAttack(scene){
 const gltf=await loadModel('./Red-Dragon.glb',window.dragonData)
 const root=new T.Group()
 scene.add(root)
 root.add(gltf.scene)
 root.visible=false
 const fly=wyrm(gltf.scene),flame=breath(root)
 return (f,hero)=>{
  root.visible=!!f.dragon&&f.dragon.time<2.2
  if(!root.visible)return
  root.position.copy(hero.group.position)
  root.rotation.y=f.courseYaw
  const {time,side}=f.dragon
  flame(time,fly(time,side))
 }
}
