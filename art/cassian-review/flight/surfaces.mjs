import * as T from 'three'
import {noiseTable,smooth} from './dynamics.mjs'
import crag from '../../../public/world/crag.webp?inline'
import masonry from '../../../public/world/stone.webp?inline'
import slate from '../../../public/world/slate.webp?inline'

function tile(texture){
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.anisotropy=4
 texture.generateMipmaps=true
 texture.magFilter=T.LinearFilter
 texture.minFilter=T.LinearMipmapLinearFilter
 return {value:texture}
}
const loader=new T.TextureLoader()
export const surfaces={
 mineral:tile(loader.load(crag)),
 masonry:tile(loader.load(masonry)),
 slate:tile(loader.load(slate))
}

// Bake a seamless field of sheared, fractured strata once. Green and red
// hold surface gradients; blue carries cavity shadow and alpha rock tone.
export function fractures(){
 const size=512,mask=size-1
 const level=new Float32Array(size*size)
 const texels=new Uint8ClampedArray(size*size*4)
 const index=(x,y)=>(x&mask)+size*(y&mask)
 const hash=(x,y)=>noiseTable[index(x,y)]/255
 function layer(x,y,sx,sy){
  x*=sx;y*=sy
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j)
  const a=i&(sx-1),b=(i+1)&(sx-1),c=j&(sy-1),d=(j+1)&(sy-1)
  return (hash(a,c)*(1-u)+hash(b,c)*u)*(1-v)+(hash(a,d)*(1-u)+hash(b,d)*u)*v-.5
 }
 for(let i=0;i<level.length;i++){
  const x=(i&mask)/size,y=Math.floor(i/size)/size
  const chip=layer(x,y,128,128)+.44*layer(x,y,256,256)+.34*(noiseTable[i]/255-.5)
  const ledge=layer(x,y,16,64)
  const warp=.044*layer(x,y,8,8)+.017*layer(x,y,32,32)+.009*chip
  const u=4*(x+warp+.044*layer(x,y,4,4))
  const v=15*(y+warp*.58+.012*ledge+.047*layer(x,y,4,4))
  let d1=5,d2=5,tone=0
  for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)for(let k=Math.floor(u)-1;k<=Math.floor(u)+1;k++){
   const a=(k+4)%4,b=(j+15)%15
   const dx=u-k-.16-.68*hash(a,b),dy=v-j-.19-.62*hash(a+20,b)
   const d=dx*dx+dy*dy
   if(d<d1){d2=d1;d1=d;tone=hash(a,b+50)}
   else if(d<d2)d2=d
  }
  const gap=Math.sqrt(d2)-Math.sqrt(d1)
  const seam=(1-smooth(gap*7))*.43+(1-smooth(gap*21))*.57
  level[i]=.52*tone-.41*seam+.44*gap+.48*ledge+.24*chip+.27*layer(x,y,8,16)
  texels[i*4+2]=241-95*seam+44*chip
  texels[i*4+3]=123+123*(tone-.5)+71*ledge+62*chip
 }
 const h=(x,y)=>level[index(x,y)]
 for(let i=0;i<level.length;i++){
  const x=i&mask,y=Math.floor(i/size)
  texels[i*4]=128+173*(h(x-1,y)-h(x+1,y))+72*(h(x-3,y)-h(x+3,y))
  texels[i*4+1]=128+173*(h(x,y-1)-h(x,y+1))+72*(h(x,y-3)-h(x,y+3))
 }
 const result=new T.DataTexture(new Uint8Array(texels.buffer),size,size)
 result.needsUpdate=true
 return tile(result)
}

export const rockShader=`
 uniform sampler2D faults,mineral;
 // Blend the three face projections instead of stretching a planar map
 // down vertical walls. Lock every scale to the course as strips recycle.
 vec3 graniteFace(vec3 P,vec3 N,float scale,float damp){
  vec3 w=N*N;w*=w;w/=w.x+w.y+w.z;
  // Broad folds carry across outcrops. Runoff follows vertical fissures
  // independently of the dip of the bedding planes.
  vec2 face=vec2(P.x*.81+P.z,P.y);
  float fold=n(face*vec2(.027,.016));
  float seep=n(face*vec2(.47,.054)+fold*.81);
  vec3 p=P/scale;
  p.y+=(fold-.5)*.125;
  p.x+=.082*(fold-.5);
  p.y+=.255*p.z-.136*p.x;
  p.z-=.26*p.y;
  vec4 a=texture2D(faults,p.zy),b=texture2D(faults,p.xz),c=texture2D(faults,p.xy);
  vec2 detail=vec2(p.z+.71*p.x,p.y+.23*p.x)*3.83;
  vec4 chip=texture2D(faults,detail);
  vec3 grain=texture2D(mineral,detail*1.57).rgb;
  vec4 layers=w.x*a+w.y*b+w.z*c;
  vec3 ripple=w.x*vec3(0.,a.g-.5,a.r-.5)+w.y*vec3(b.r-.5,0.,b.g-.5)+w.z*vec3(c.r-.5,c.g-.5,0.);
  ripple+=.42*(vec3(chip.r,chip.g,chip.r)-.5);
  vec3 B=normalize(N+1.73*(ripple-N*dot(N,ripple)));
  vec3 L=mix(sun,moon,night);
  float light=max(0.,dot(B,L)+.11);
  float sheltered=1.-smoothstep(1.,gorge?32.:18.,P.y+5.*(fold-.5));
  light*=1.-.32*sheltered;
  float bounce=.46+.17*B.y+.15*dot(B,vec3(-.63,.81,1.24));
  float cavity=layers.b*(.56+.44*chip.b);
  cavity*=.84+.17*smoothstep(.12,.57,layers.a);
  float value=.42*layers.a+.27*chip.a+.68*grain.g-.19;
  vec3 rock=mix(vec3(.171,.191,.227),vec3(.685,.602,.489),value);
  float streak=smoothstep(.49,.86,.56*seep+.28*fold+.16*chip.a);
  rock*=mix(vec3(.9,.95,1.04),vec3(1.12,1.04,.93),fold);
  rock*=1.-.3*streak;
  float moss=smoothstep(.49,.73,grain.g*.38+layers.a*.28+B.y*.25+.14*damp+.2*streak+.065*sheltered);
  rock=mix(rock,vec3(.165,.219,.124)*(.5+grain.g),moss*.77);
  vec3 lit=rock*cavity*(vec3(.862,1.04,1.28)*bounce+vec3(1.03,.78,.58)*light);
  return lit*(1.-.31*damp);
 }`
