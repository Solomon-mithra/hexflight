import * as T from 'three'
import {point as coursePoint} from './route.mjs'

// Store each sole's projected track in course space. Resample at equal
// distances so that wake width is independent of speed and frame rate.
const stride=1.25, count=13
export function bootWake(scene){
 const n=126,positions=new Float32Array(n*3)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(positions,3))
 const spray=new T.Points(geo,new T.PointsMaterial({color:0xd5fbff,size:.041,transparent:true,
  blending:T.AdditiveBlending,depthWrite:false,opacity:.72}))
 spray.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 drop=(gl_PointCoord-.5)*vec2(2.5,2.);
    diffuseColor.a*=1.-smoothstep(.18,1.,length(drop));
    #include <opaque_fragment>`)
 }
 spray.frustumCulled=false
 scene.add(spray)
 const uniform=()=>({value:Array.from({length:count},()=>new T.Vector4())})
 const uniforms={rightTrack:uniform(),leftTrack:uniform()}
 const tracks=[uniforms.rightTrack.value,uniforms.leftTrack.value]
 const history=[[],[]],point=new T.Vector3()
 let previous=-1
 function update(f,hero){
  const ds=f.s-previous
  const originZ=f.gorge?coursePoint(f.s).z:-f.s
  const sn=Math.sin(f.yaw),cs=Math.cos(f.yaw)
  for(let i=0;i<2;i++){
   const row=history[i],path=tracks[i]
   point.copy(hero.feet[i]).applyQuaternion(hero.group.quaternion).add(hero.group.position)
   // Sample by travelled metres, including during the return leg of a
   // hairpin. The world Z coordinate alone is not a distance along the wake.
   const s=f.s-(point.x-hero.group.position.x)*sn-(point.z-hero.group.position.z)*cs
   if(previous<0||ds<0||ds>count*stride)row.length=0
   while(row.length&&row[0].s>=s)row.shift()
   row.unshift({s,x:point.x,y:point.y,z:point.z+originZ})
   let j=0
   for(let k=0;k<count;k++){
    const u=s-k*stride
    while(j+1<row.length&&row[j+1].s>u)j++
    const a=row[j],b=row[j+1]||a
    const v=(a.s-u)/Math.max(.0001,a.s-b.s)
    path[k].set(a.x+(b.x-a.x)*Math.min(1,v),k===0?point.z:a.z+(b.z-a.z)*Math.min(1,v)-originZ,
     a.y+(b.y-a.y)*Math.min(1,v),v<=1?1:0)
   }
   row.length=Math.min(j+2,row.length)
  }
  spray.visible=f.y<2.55
  if(spray.visible){
   const strength=Math.min(1,(2.55-f.y)*.9)
   const splash=f.dragon?.hit?Math.max(0,1-Math.abs(f.dragon.time-3.39)*2.4):0
   spray.material.size=strength*(.018+.00027*f.speed+.05*splash)
   for(let i=0;i<n;i++){
    const t=(f.time*4.7+i*.618034)%1,u=t*(1.4+f.speed*.024)
    const k=Math.floor(u),row=tracks[i%2],a=row[k],b=row[k+1]
    const dx=(i%2?-1:1)*t*(.86+.041*f.speed+2.47*splash)*(.38+.15*Math.sin(94*i))
    positions[3*i]=a.x+(b.x-a.x)*(u-k)+cs*dx+.13*t*Math.sin(i*28)
    positions[3*i+1]=strength*t*(1-t)*(6.82*splash+.97+.65*Math.cos(i*87))
    positions[3*i+2]=a.y+(b.y-a.y)*(u-k)-sn*dx
   }
   geo.attributes.position.needsUpdate=true
  }
  previous=f.s
 }
 return {uniforms,update}
}

// Return the two horizontal normal components and foam coverage.
// Track entries store world x, local z, sole height and history validity.
export const wakeShader=`
 uniform vec4 leftTrack[13],rightTrack[13];
 vec3 bootWave(float side,vec4 toe,vec2 chop,float pixel,float speed){
   vec2 offset=vw.xz-toe.xy;
   float radius=length(offset);
   if(radius>=16.)return vec3(0.);
   vec2 behind=(side>0.?rightTrack[1]:leftTrack[1]).xy-toe.xy;
   float z=dot(offset,behind)/max(.01,length(behind));
   if(z<-.72||z>=15.)return vec3(0.);
   float index=max(0.,z)*.8;
   int k=min(11,int(index));
   vec4 a=side>0.?rightTrack[k]:leftTrack[k];
   vec4 b=side>0.?rightTrack[k+1]:leftTrack[k+1];
   vec4 p=mix(a,b,fract(index));
   vec2 tangent=(b.xy-a.xy)/max(.01,length(b.xy-a.xy));
   vec2 outward=vec2(tangent.y,-tangent.x)*side;
   float x=dot(vw.xz-p.xy,outward);
   float low=1.-smoothstep(.18,4.5,p.z);
   float energy=(.21*(1.-smoothstep(2.,10.,p.z))+.79*low)*p.w;
   if(energy<.001)return vec3(0.);

   // A pressure ring radiates about the sole, even ahead of the V.
   float ring=(1.-smoothstep(.03,.72,radius))*exp(-2.7*radius);
   float filterWave=1.-smoothstep(.035,.155,pixel);
   float pulse=sin(32.*radius-13.*clock);
   vec2 slope=offset/max(.01,radius)*pulse*ring*.18*filterWave;
   float cap=exp(-128.*radius*radius)+.44*ring*smoothstep(.38,1.,pulse)*filterWave;

   // Slice a pair of diverging crests along the recorded path. Keep
   // turbulence zero at emission, widening as the water disperses.
   float spread=mix(.34,.21,smoothstep(18.,66.,speed));
   float width=1.+.24*z;
   float front=(x-spread*z+.043*z*chop.x)/width;
   float trail=smoothstep(0.,.14,z)*(1.-smoothstep(4.,15.,z));
   float packet=trail*exp(-abs(front)*3.7);
   float wave=sin(23.*front+.72*sin(5.*z-7.*clock));
   slope+=(outward-tangent*spread)*packet*(.135*wave+.043*chop.y)*filterWave;
   float froth=smoothstep(-.36,.36,chop.y+.46*chop.x+.14*wave);
   float foam=exp(-95.*front*front)*(.24+.74*froth)+.28*froth*packet;
   return energy*vec3(slope,(cap+.09*ring+trail*foam)*(.67+.33*low));
 }
`
