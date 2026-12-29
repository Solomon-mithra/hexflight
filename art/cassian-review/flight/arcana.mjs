import * as T from 'three'
import {marker,point as coursePoint} from './course.mjs'
import {random,smooth} from './dynamics.mjs'
import {aimAt} from './magic.mjs'

const tau=Math.PI*2
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}
export function halo(){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [r,a] of [[0,1],[.12,.73],[.34,.24],[.64,.06],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}

// Arc segments and sparks use persistent vertex buffers. All effects
// are sampled on the same clock as flight, including pause and replay.
export function arcana(scene){
 const texture=halo()
 const shield=new T.Mesh(new T.SphereGeometry(1.32,48,32),new T.ShaderMaterial({
  ...additive,uniforms:{clock:{value:0},power:{value:0}},
  vertexShader:`varying vec3 n,p,v;
   void main(){vec4 pos=modelViewMatrix*vec4(position,1.);
    p=position;n=normalMatrix*normal;v=-pos.xyz;
    gl_Position=projectionMatrix*pos;}`,
  fragmentShader:`uniform float power,clock;
   varying vec3 n,p,v;
   void main(){
    float f=pow(1.-max(0.,dot(normalize(n),normalize(v))),2.);
    float pulse=abs(sin(5.*p.y+1.4*p.x-clock*3.));
    gl_FragColor=vec4(1.,.73+.25*f,.32+.48*f,power*(.035+.94*f+.19*pow(pulse,65.)));
   }`
 }))
 const count=156,rand=random(733),a=new Float32Array(count*3),vel=[]
 for(let i=0;i<count;i++){
  const size=rand()+.5,z=rand()*2-1,ang=rand()*tau,r=Math.sqrt(1-z*z)
  vel.push(new T.Vector3(r*Math.sin(ang),z,r*Math.cos(ang)).multiplyScalar(size))
 }
 const particles=new T.BufferGeometry()
 particles.setAttribute('position',new T.BufferAttribute(a,3))
 const sparks=new T.Points(particles,new T.PointsMaterial({map:texture,size:.21,color:0xffca54,...additive}))
 const wave=new T.Mesh(new T.TorusGeometry(1,.025,5,60),new T.MeshBasicMaterial({color:0x93faff,...additive}))
 const glow=new T.Sprite(new T.SpriteMaterial({map:texture,color:0x75e5ff,...additive}))
 const rays=new T.BufferGeometry()
 const path=new Float32Array(3*2*3*48)
 rays.setAttribute('position',new T.BufferAttribute(path,3))
 const arc=new T.LineSegments(rays,new T.LineBasicMaterial({...additive,color:0x8deaff}))
 arc.frustumCulled=sparks.frustumCulled=false
 arc.renderOrder=sparks.renderOrder=7
 scene.add(shield,sparks,wave,glow,arc)
 const start=new T.Vector3(),tip=new T.Vector3(),point=new T.Vector3()
 const line=Array.from({length:49},()=>new T.Vector3())
 let lastShot,aim
 return function draw(f,hero){
  shield.visible=f.ward>0
  if(shield.visible){
   shield.position.copy(hero.group.position)
   shield.material.uniforms.clock.value=f.time
   shield.material.uniforms.power.value=Math.min(1,f.ward*3)
   shield.scale.setScalar(.79+.21*smooth((3.3-f.ward)*6))
  }
  arc.visible=glow.visible=!!f.shot
  if(f.shot){
   if(lastShot!==f.shot){
    lastShot=f.shot
    aim=f.next.i===lastShot.i?f.next:marker(lastShot.i,f.origin)
   }
   const t=Math.min(1,(f.time-f.shot.start)/f.shot.duration),end=aimAt(f,aim)
   start.set(.2,-.13,-1.14).applyQuaternion(hero.group.quaternion).add(hero.group.position)
   // Bend the shatter spell along the gorge so it cannot cut through a
   // cliff when a storm column is just beyond a hairpin.
   const originZ=coursePoint(f.s).z
   for(let k=0;k<=48;k++){
    const h=t*k/48
    const p=coursePoint(f.s+(end.s-f.s)*h,f.lane+(end.lane-f.lane)*h)
    line[k].set(p.x,start.y+(end.y-start.y)*h+Math.sin(h*Math.PI)*1.48,p.z-originZ)
    line[k].x+=(start.x-hero.group.position.x)*(1-h)
    line[k].z+=(start.z-hero.group.position.z)*(1-h)
   }
   for(let j=0;j<3;j++){
    for(let k=0;k<=48;k++){
     const u=k/48,envelope=Math.sin(u*Math.PI)
     point.copy(line[k])
     const wobble=j===0?.17:.34
     point.x+=envelope*(wobble*Math.sin(k*84.3+j*24+f.time*51)+.44*j*Math.sin(11*u+12*f.time+j*3))
     point.y+=envelope*wobble*(Math.cos(k*22.81+j*15+f.time*63)+j*Math.cos(11*u+12*f.time+j*3))
     const n=(j*48+k)*6
     if(k>0)point.toArray(path,n-3)
     if(k<48)point.toArray(path,n)
    }
   }
   tip.copy(point);glow.position.copy(tip)
   glow.material.color.setHex(0x74ebff)
   glow.scale.setScalar(2.45+t*5);glow.material.opacity=1
   rays.attributes.position.needsUpdate=true
  }
  const burst=f.burst,charge=!burst&&f.chargePulse>0
  sparks.visible=!!burst||charge
  wave.visible=!!burst&&!burst.gold
  if(!sparks.visible)return
  const ward=burst?.gold
  const t=charge?1-f.chargePulse/.52:(f.time-burst.time)/.83
  const radius=charge?2.65*(1-smooth(t))+.14:(ward?2.2:10)*Math.pow(t,.7)
  if(charge||ward)sparks.position.copy(hero.group.position)
  else{
   const p=coursePoint(burst.s,burst.lane)
   sparks.position.set(p.x,burst.y,p.z-coursePoint(f.s).z)
   wave.rotation.y=p.yaw
  }
  for(let i=0;i<count;i++){
   const v=vel[i]
   if(charge){
    // Two spirals draw the magic from the gate down into the handle.
    const phase=i*2.4+3.9*t*(i%2?1:-1)
    point.set(radius*Math.cos(phase),radius*Math.sin(phase)-.14,.34*v.y-.78*t)
    point.applyQuaternion(hero.group.quaternion).toArray(a,i*3)
   }else{
    a[i*3]=v.x*radius
    a[i*3+1]=v.y*radius+(ward?t*.45:-3*t*t)
    a[i*3+2]=v.z*radius+(ward?t*1.7:0)
   }
  }
  particles.attributes.position.needsUpdate=true
  sparks.material.color.setHex(ward?0xffcd55:charge?0x62ffe6:0x56e7ff)
  sparks.material.size=charge?.093:ward?.18:1.28
  sparks.material.opacity=charge?.83*(1-smooth((t-.65)/.35)):(1-t)**2*1.83
  if(wave.visible){
   wave.position.copy(sparks.position);wave.rotation.set(.3,wave.rotation.y,f.time,'YXZ')
   wave.scale.setScalar(radius);wave.material.opacity=1-t
   glow.visible=true;glow.position.copy(sparks.position)
   glow.scale.setScalar(21);glow.material.opacity=1-smooth(t*2.7)
  }
 }
}
