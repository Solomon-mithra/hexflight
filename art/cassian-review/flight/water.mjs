import * as T from 'three'
import {wakeShader} from './wake.mjs'

// Cut each crossing edge once. Land and water share the same Float32
// shoreline vertices, with no overlapping bed or moving intersection.
export function shoreline(P,light,faces){
 const n=light.length,positions=Array.from(P),shade=Array.from(light)
 const dry=[],wet=[],edges=new Map()
 function cut(a,b){
  if(a>b){const c=a;a=b;b=c}
  if(P[3*a+1]===0)return a
  if(P[3*b+1]===0)return b
  const key=a*n+b
  if(edges.has(key))return edges.get(key)
  const f=P[a*3+1]/(P[a*3+1]-P[b*3+1]),i=shade.length
  const lerp=(x,y)=>x+f*(y-x)
  positions.push(lerp(P[3*a],P[3*b]),0,lerp(P[3*a+2],P[3*b+2]))
  shade.push(lerp(light[a],light[b]))
  edges.set(key,i)
  return i
 }
 for(let i=0;i<faces.length;i+=3){
  let a=faces[i],b=faces[i+1],c=faces[i+2]
  const A=P[3*a+1]<0,B=P[3*b+1]<0,C=P[3*c+1]<0
  if(A===B&&B===C){(A?wet:dry).push(a,b,c);continue}
  // Rotate so the single vertex on one side of the line comes first.
  if(A===B)[a,b,c]=[c,a,b]
  else if(A===C)[a,b,c]=[b,c,a]
  const u=cut(a,b),v=cut(a,c),under=P[3*a+1]<0
  const one=under?wet:dry,two=under?dry:wet
  if(a!==u&&a!==v)one.push(a,u,v)
  if(u!==b)two.push(u,b,c)
  if(c!==v&&u!==v)two.push(u,c,v)
 }
 const bank=new T.BufferGeometry(),surface=new T.BufferGeometry()
 const pos=new T.Float32BufferAttribute(positions,3)
 bank.setAttribute('position',pos)
 bank.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
 bank.setIndex(dry)
 bank.computeVertexNormals()
 surface.setAttribute('position',pos)
 surface.setIndex(wet)
 return [bank,surface]
}

export const waterVertex=`
 varying vec3 vw;
 varying vec4 proj;
 varying float depth;
 uniform mat4 mirrorVP;
 void main(){
   depth=max(0.,-position.y);
   vw=(modelMatrix*vec4(position.x,0.,position.z,1.)).xyz;
   proj=mirrorVP*vec4(vw,1.);
   gl_Position=projectionMatrix*viewMatrix*vec4(vw,1.);
 }`
export const waterFragment=wakeShader+`
 uniform sampler2D reflected;
 uniform vec4 rider;
 varying vec4 proj;
 varying float depth;
 // Slopes of four crossing gravity waves. Frequencies are in cycles/m
 // and cycles/s, with angular speed near sqrt(g*k). Integer cycle counts
 // at the travel and clock wraps keep the field continuous on long runs.
 vec2 swell(vec2 uv,float pixel,float bend){
  vec4 kx=vec4(.093,-.166,.392,-.571);
  vec4 ks=vec4(.1875,.5,1.125,2.625);
  vec4 hz=vec4(585.,929.,1397.,2097.)/1024.;
  vec4 phase=kx*uv.x+ks*(uv.y+bend)-hz*clock;
  vec4 visible=1.-smoothstep(vec4(.09),vec4(.43),pixel*ks);
  vec4 slope=cos(6.283185*fract(phase))*visible*vec4(.084,.041,.014,.005);
  return vec2(-dot(slope,kx),dot(slope,ks));
 }
 void main(){
  vec3 ray=normalize(vw-cameraPosition);
  vec2 uv=vec2(vw.x,mod(travel,16384.)-vw.z);
  float edge=smoothstep(.016,.65,depth);
  float deep=smoothstep(.12,3.4,depth);
  float pixel=max(length(dFdx(uv)),length(dFdy(uv)));
  float tide=n(uv*vec2(.09375,.0625));
  float t=clock*.125;
  // Wind stretches the short chop across the longer wave fronts.
  vec2 a=vec2(1.8*uv.x+.75*uv.y,-1.29*uv.x+4.25*uv.y);
  vec2 b=vec2(-4.1*uv.x+2.5*uv.y,3.73*uv.x+11.5*uv.y);
  vec2 chop=vec2(n(a+vec2(t,-4.*t)),n(b+vec2(2.*t,-7.*t)))-.5;
  vec2 slopes=swell(uv,pixel,.48*tide);
  slopes+=vec2(.029*chop.x-.038*chop.y,.068*chop.x+.056*chop.y);
  vec2 q=vw.xz-rider.xz;
  float skim=1.-smoothstep(1.25,5.5,rider.y);
  vec3 wake=vec3(0.);
  if(abs(q.x)<30.&&abs(q.y)<17.&&rider.y<23.)
   wake=bootWave(1.,rightTrack[0],chop,pixel,rider.w)+bootWave(-1.,leftTrack[0],chop,pixel,rider.w);
  slopes=edge*(slopes+wake.xy);
  vec3 normal=normalize(vec3(slopes.x,1.,slopes.y));
  vec3 bounce=reflect(ray,normal);
  float s=max(0.,dot(bounce,sun));
  float lunar=max(0.,dot(bounce,moon));
  float fr=.106+.84*pow(1.-clamp(-dot(ray,normal),0.,1.),3.4);
  vec2 p=proj.xy/proj.w*.5+.5;
  // Project the change in reflection direction into the rolled camera.
  // Limit the footprint so narrow highlights survive on moving crests.
  vec3 delta=bounce-vec3(ray.x,-ray.y,ray.z);
  vec2 waveUV=-(mat3(viewMatrix)*delta).xy*vec2(.118,.185);
  float border=min(min(p.x,p.y),min(1.-p.x,1.-p.y));
  vec2 mirrorUV=clamp(p+waveUV*smoothstep(.0,.05,border),.001,.999);
  vec3 reflection=textureGrad(reflected,mirrorUV,dFdx(p)+.23*dFdx(waveUV),dFdy(p)+.23*dFdy(waveUV)).rgb;
  vec3 bed=mix(vec3(.146,.15,.121),vec3(.225,.315,.248),tide);
  bed+=(n(uv*1.75)-.5)*.073+(n(uv*6.)-.5)*.057;
  vec3 pool=mix(vec3(.081,.262,.240),vec3(.024,.145,.168),deep)+.024*tide;
  vec3 lake=mix(bed,pool,smoothstep(0.,.95,depth));
  lake*=tintLight*(1.+1.43*slopes.y+.58*slopes.x);
  lake=mix(lake,reflection*vec3(.835,.942,.982),fr*(.14+.86*edge));
  lake*=1.-.42*skim*exp(-length(vec2(q.x*2.1,q.y*.95))*1.47);
  lake+=edge*vec3(.46,.77,1.)*night*(.69*pow(lunar,578.)+.13*pow(lunar,71.));
  lake+=edge*shineColor*(1.-night)*(.86*pow(s,655.)+.135*pow(s,68.));
  lake=mix(lake,vec3(.79,.938,.977)*mix(tintLight,vec3(1.),.48),edge*min(.94,wake.z));
  gl_FragColor=vec4(mist(lake,vw-cameraPosition),1.);
 }`
