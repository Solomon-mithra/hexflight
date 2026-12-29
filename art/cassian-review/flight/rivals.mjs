import * as T from 'three'
import {halo} from './arcana.mjs'
import {point} from './route.mjs'
import {wardrobe} from './wardrobe.mjs'
import {createHeads} from './heads.mjs'

const luminous={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}
export async function rivals(scene,hero,pack){
 const [dress,heads]=await Promise.all([wardrobe(hero),createHeads(hero)])
 const riders=pack.bots.map((b,i)=>dress(b,heads[i]))
 const map=halo()
 for(const {mount} of riders)scene.add(mount)
 // One buffer holds the six broom trails, impact sparks and all live spells.
 const count=1280,points=new Float32Array(count*3),colors=new Float32Array(count*3),sizes=new Float32Array(count)
 const cloud=new T.BufferGeometry()
 for(const [key,data,n] of [['position',points,3],['color',colors,3],['size',sizes,1]])
  cloud.setAttribute(key,new T.BufferAttribute(data,n).setUsage(T.DynamicDrawUsage))
 const dust=new T.Points(cloud,new T.ShaderMaterial({...luminous,uniforms:{glow:{value:map},height:{value:1}},
  vertexShader:`attribute vec3 color;attribute float size;uniform float height;varying vec3 col;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(height*size/max(1.,-p.z),.9,185.);col=color;}`,
  fragmentShader:`varying vec3 col;uniform sampler2D glow;void main(){
   gl_FragColor=vec4(col,texture2D(glow,gl_PointCoord).a);
   #include <colorspace_fragment>
  }`}))
 dust.frustumCulled=false;scene.add(dust)
 const spark=new T.Color(),tip=new T.Vector3()
 let n=0
 function put(x,y,z,r,c,p){
  const j=n*3
  points[j]=x;points[j+1]=y;points[j+2]=z
  colors[j]=c.r*p;colors[j+1]=c.g*p;colors[j+2]=c.b*p
  sizes[n++]=r
 }
 function draw(f,pack,camera){
  dust.visible=!f.cruising||!!f.entry
  n=0
  for(let i=0;i<6;i++){
   const bot=pack.bots[i],v=riders[i]
   v.draw(bot,f,camera)
   if(!v.mount.visible)continue
   const p=v.mount.position
   tip.set(0,-.24,.98).applyQuaternion(v.mount.quaternion).add(p)
   const length=1.4+bot.speed*.023
   for(let k=0;k<36;k++){
    const u=k/36,a=u*length
    const wave=f.time*9+u*13
    put(tip.x+Math.sin(bot.yaw)*a+.12*u*Math.sin(wave),tip.y-a*bot.pitch+.1*u*Math.cos(wave),
     tip.z+Math.cos(bot.yaw)*a,.24+.24*u,v.dye,(1-u)**2*.77)
   }
   if(bot.impact>0){
    const t=1-bot.impact/.65
    for(let k=0;k<34;k++){
     const r=(.36+1.9*t)*Math.sin(k*9)
     put(p.x+Math.cos(k*13)*r,p.y+Math.sin(k*13)*r-t*t,p.z+4*t*Math.sin(k),.25+.22*(1-t),v.dye,3*(1-t))
    }
   }
  }
  const originZ=point(f.s).z
  for(const q of pack.shots){
   spark.set(q.color)
   const incoming=q.to===0
   const t=q.age/q.duration
   const origin=q.startS+q.axial*q.age
   for(let k=0;k<52;k++){
    const u=k/52,h=Math.max(0,t-u*.26)
    const s=t>0?origin+(q.s-origin)*h/t:q.s
    const a=42*h+q.id*1.73
    const p=point(s,q.startLane+(q.aimLane-q.startLane)*h+.41*u*Math.cos(a))
    const y=q.startY+(q.aimY-q.startY)*h+Math.sin(h*Math.PI)*1.2+.41*u*Math.sin(a)
    const radius=k===0?2.35:.65*(1-u*.78)
    put(p.x,y,p.z-originZ,radius*(incoming?1.45:1),spark,(1-u)*(k===0?3:1.5))
    if(incoming&&!k)put(p.x,y,p.z-originZ,.93,{r:1,g:.95,b:.8},3.6)
   }
  }
  dust.material.uniforms.height.value=innerHeight
  cloud.setDrawRange(0,n)
  for(const a of Object.values(cloud.attributes))a.needsUpdate=true
 }
 draw.riders=riders
 // Cull the whole articulated model per camera. A rider outside the chase
 // view may still be in the reflection. Keep animating both the coat and
 // the broom trail, which can cross the screen after its rider has left.
 const planes=new T.Frustum(),vp=new T.Matrix4(),volume=new T.Sphere(new T.Vector3(),3.5)
 draw.cull=camera=>{
  planes.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const {mount} of riders){
   if(!mount.visible)continue
   volume.center.copy(mount.position)
   mount.children[0].visible=planes.intersectsSphere(volume)
  }
 }
 return draw
}
