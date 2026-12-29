import * as T from 'three'
import {random} from './dynamics.mjs'
import {point} from './route.mjs'

// Bright airborne seeds make ground speed legible, especially over water.
// Streak length and density grow at boost speed. They have a fixed world
// position until passed and are recycled out of sight, ahead of the camera.
export function pollen(){
 const rng=random(7),count=1550
 const p=new Float32Array(count*6),attrib=new Float32Array(count*4)
 for(let i=0;i<count;i++){
  const x=rng()*39,y=rng()*23,s=rng()*63,d=rng()
  p.set([x,y,s,x,y,s],i*6)
  attrib.set([d,0,d,1],i*4)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(p,3))
 geometry.setAttribute('grain',new T.BufferAttribute(attrib,2))
 const offset={value:new T.Vector4()},wind={value:new T.Vector3()},glow={value:new T.Vector2()}
 const material=new T.ShaderMaterial({
  uniforms:{offset,wind,glow},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute vec2 grain;
   uniform vec4 offset;
   uniform vec3 wind;
   varying float brightness;
   void main(){
    vec3 box=vec3(39.,23.,63.);
    vec3 rel=position-vec3(offset.x,offset.y,offset.z);
    vec3 v=mod(rel+box*.5,box)-box*.5;
    v.z*=-1.;
    v.y+=sin(wind.x+grain.x*91.)*.26;
    v.x+=sin(wind.x*.71+grain.x*46.)*.34;
    float r=length(v);
    float sparkle=.72+.28*sin(grain.x*124.+wind.x*3.);
    float a=smoothstep(1.15,3.3,r)*(1.-smoothstep(6.,17.,r));
    a*=1.-smoothstep(7.4,10.4,abs(v.y));
    brightness=a*(.08+.48*grain.x)*sparkle*(.49+.65*wind.z);
    brightness*=smoothstep(.5-.47*wind.z,.78,grain.x);
    brightness*=1.-.86*grain.y;
    vec3 pos=vec3(offset.xy,offset.w)+v;
    vec3 dir=vec3(sin(wind.y),0.,cos(wind.y));
    pos+=grain.y*dir*(.035+.12*grain.x+.92*wind.z*grain.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:`
   varying float brightness;
   uniform vec2 glow;
   void main(){
    vec3 hue=mix(vec3(1.,.874,.56),vec3(.42,.9,1.),glow.x);
    gl_FragColor=vec4(mix(hue,vec3(1.,.84,.38),glow.y),brightness*(1.+glow.x*.52+glow.y*2.7));
   }
  `
 })
 const lines=new T.LineSegments(geometry,material)
 lines.frustumCulled=false
 lines.renderOrder=6
 return {lines,update(f,night){
  glow.value.set(night,f.flare||0)
  const p=point(f.s,f.lane)
  offset.value.set(p.x,f.y,-p.z%63,p.z-point(f.s).z)
  wind.value.set(f.time,f.yaw,f.boost)
 }}
}

// Fireflies congregate on the sheltered sides of the gorge and scatter
// in the slipstream. Wrap positions behind the viewer, never at the camera.
export function fireflies(){
 const rng=random(994),count=1750,points=new Float32Array(count*3)
 for(let i=0;i<count;i++){
  const flank=i%2?-1:1
  points.set([flank*(8.4+8.8*rng()),1.1+17*rng()**1.7,225*rng()],3*i)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(points,3))
 const phase={value:new T.Vector4()},rider={value:new T.Vector3()}
 const anchors=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('anchor',anchors)
 const mat=new T.ShaderMaterial({
  uniforms:{phase,rider},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform vec4 phase;
   uniform vec3 rider;
   attribute vec3 anchor;
   varying vec3 light;
   void main(){
    float d=anchor.z-phase.x;
    float t=phase.y+position.z*2.;
    float flutter=.54+.46*sin(t*1.8+position.y*3.);
    vec3 p=vec3(anchor.x+1.55*cos(t*.66),position.y+sin(t*1.13)*.71,anchor.y-phase.w);
    float gust=(1.-smoothstep(.0,6.,length(p-rider)))*smoothstep(-5.,0.,-d);
    p.x+=sign(p.x-rider.x)*gust*1.77;
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(232./max(1.,-mv.z),1.5,33.);
    light=mix(vec3(1.,.48,.11),vec3(.32,1.,.92),step(12.,p.y));
    light*=phase.z*flutter*(1.-smoothstep(56.,133.,abs(d)))*smoothstep(.5,3.,-mv.z);
   }`,
  fragmentShader:`
   varying vec3 light;
   void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(light*(exp(-10.*r)*1.13+.9*exp(-110.*r)),1.);
   }`
 })
 const dots=new T.Points(geo,mat)
 dots.frustumCulled=false
 dots.renderOrder=4
 let last
 return {dots,update(f,night){
  // A firefly stays attached to its bank. Reproject only recycled ones.
  const z=point(f.s).z,p=point(f.s,f.lane)
  let changed=false
  if(last!==f.s)for(let i=0;i<count;i++){
   const s=anchors.getZ(i)
   if(last!=null&&s>=f.s-42&&s<f.s+183)continue
   const slot=points[3*i+2],next=slot+225*Math.ceil((f.s-42-slot)/225)
   const a=point(next,points[3*i])
   anchors.setXYZ(i,a.x,a.z,next)
   changed=true
  }
  if(changed)anchors.needsUpdate=true
  last=f.s
  phase.value.set(f.s,f.time%8192,.17+.83*night,z)
  rider.value.set(p.x,f.y,p.z-z)
 }}
}
