import * as T from 'three'
import {smooth,mix} from './dynamics.mjs'

export const cycleMetres=2400
// RGB values are in the same display space as the hand-lit terrain shaders.
// distance, darkness, light bearing/altitude, zenith, horizon, light, scene tint
const keys=[
 [0,0,.32,.225,0x34576f,0xf7ac69,0xffcc83,0xffedd4],
 [.115,.14,.26,.047,0x273d5a,0xe28653,0xffab64,0xf2c3a0],
 [.216,.70,.18,-.14,0x11213f,0x765368,0xf2a377,0x849abe],
 [.32,1,.12,-.36,0x05122a,0x2a5075,0x9ecdf7,0x5278a1],
 [.50,1,-.14,-.38,0x040f23,0x204763,0x99c6ec,0x496e97],
 [.60,.91,-.26,-.19,0x111c38,0x504866,0xc6b1e6,0x5e779b],
 [.70,.54,-.34,-.038,0x383754,0xda805a,0xffb77f,0xb1a3ae],
 [.796,.07,-.23,.119,0x63849f,0xffb679,0xffd29c,0xffe1c0],
 [.908,0,.035,.29,0x427088,0xb1cdd4,0xffe4b7,0xfff2dd],
 [1,0,.32,.225,0x34576f,0xf7ac69,0xffcc83,0xffedd4]
]
const vector=()=>({value:new T.Vector3()})
export function skyClock(){
 const u={sun:vector(),moon:vector(),night:{value:0},horizon:vector(),zenith:vector(),shineColor:vector(),tintLight:vector()}
 function rgb(dest,a,b,t){
  dest.set(mix(a>>16,b>>16,t)/255,mix(a>>8&255,b>>8&255,t)/255,mix(a&255,b&255,t)/255)
 }
 function update(distance){
  const phase=(distance%cycleMetres)/cycleMetres
  let j=1
  while(keys[j][0]<phase)j++
  const a=keys[j-1],b=keys[j],t=smooth((phase-a[0])/(b[0]-a[0]))
  u.night.value=mix(a[1],b[1],t)
  u.sun.value.set(mix(a[2],b[2],t),mix(a[3],b[3],t),-1).normalize()
  const orbit=2*Math.PI*(phase-.41)
  u.moon.value.set(.47*Math.sin(orbit),.41*Math.cos(orbit)-.169,-1).normalize()
  rgb(u.zenith.value,a[4],b[4],t)
  rgb(u.horizon.value,a[5],b[5],t)
  rgb(u.shineColor.value,a[6],b[6],t)
  rgb(u.tintLight.value,a[7],b[7],t)
 }
 return {u,update}
}

export const skyShader=`
 uniform sampler2D glen;
 float stars(vec2 angles,float scale){
  vec2 uv=angles*scale;
  vec2 id=floor(uv);
  float k=fract(52.982*fract(dot(id,vec2(.06711,.005837))));
  vec2 offset=fract(vec2(81.7,279.3)*k)*.71+.145;
  vec2 q=fract(uv)-offset;
  float radius=.043+.036*fract(k*1872.);
  float pixel=max(fwidth(uv.x),fwidth(uv.y));
  float val=1.-smoothstep(radius*.1,radius+pixel*.53,length(q));
  return step(.884,k)*val*(.71+.29*sin(clock*1.92+k*871.))*(1.-smoothstep(.12,.33,pixel));
 }
 void main(){
  vec3 ray=normalize(vw);
  float glare=clamp(dot(sun,ray),0.,1.);
  float silver=clamp(dot(moon,ray),0.,1.);
  float skyH=smoothstep(-.11,.51,ray.y);
  float dawn=1.-smoothstep(-.24,-.07,sun.x);
  vec3 sky=mix(horizon,zenith,pow(skyH,.69));
  vec2 st=ray.xz/max(.07,ray.y+.065)*1.62+vec2(clock*.004,1.);
  float cloud=.45*n(st)+.31*n(st*4.)+.15*n(st*9.)+.09*n(st*19.);
  float vapor=smoothstep(.43,.74,cloud)*smoothstep(-.02,.19,ray.y);
  vec3 litCloud=mix(shineColor,vec3(.098,.17,.25),night);
  sky=mix(sky,litCloud*(.69+.26*glare),vapor*(.83-.4*night));
  vec2 uv=vec2(.5+ray.x*.69,.72+ray.y*1.16);
  vec3 farPeaks=texture2D(glen,clamp(uv,.002,.998)).rgb*tintLight;
  sky=mix(sky,farPeaks,.21*(1.-smoothstep(.069,.21,ray.y)));
  float ridges=n(ray.xz*9.)*.078+n(ray.xz*35.)*.029+n(ray.xz*97.)*.014;
  float peaks=1.-smoothstep(.053+ridges,.056+ridges,ray.y);
  float sunlight=(1.-night)*smoothstep(-.14,.032,sun.y);
  sky+=shineColor*(.32*pow(glare,16.)+.82*pow(glare,278.)+1.6*smoothstep(.99936,.99953,glare))*sunlight;
  // Rose light on broken cloud edges ahead of the returning sun.
  float rift=n(3.2*st+vec2(0.,.004*clock));
  sky+=vec3(.42,.165,.047)*dawn*(1.-night)*pow(glare,5.)*(.4+rift);
  if(night>0.){
   float lon=atan(ray.x,-ray.z);
   float ribbon=.245+.071*sin(lon*6.+clock*.096)+.048*cos(lon*12.-clock*.166);
   float dy=ray.y-ribbon;
   float shafts=n(vec2(lon*95.+ray.y*4.,clock*.06))*.37+.62*n(vec2(lon*18.+clock*.17,ray.y));
   float silk=smoothstep(-.043,.006,dy)*exp(-max(0.,dy)*10.7);
   vec3 aurora=mix(vec3(.073,.74,.64),vec3(.416,.243,.83),smoothstep(.01,.18,dy));
   vec2 angles=vec2(lon,asin(clamp(ray.y,-1.,1.)));
   sky+=night*night*(aurora*silk*shafts*.75+vec3(.89,.932,1.)*(stars(angles,59.)+.65*stars(angles,117.))*(1.-vapor));
   float disk=smoothstep(.99864,.99884,silver);
   float maria=.57*n(ray.xy*116.)+.43*n(ray.xy*242.);
   sky+=vec3(.51,.74,1.)*night*(.23*pow(silver,62.)+.29*pow(silver,719.));
   sky=mix(sky,vec3(.88,.955,1.)*(.8+.27*maria),disk*night);
  }
  sky=mix(sky,horizon*.66,peaks*.68);
  gl_FragColor=vec4(displayColor(sky),1.);
 }`
