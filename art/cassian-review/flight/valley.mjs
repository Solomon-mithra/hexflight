import {cruiseDuration} from './entry.mjs'
import {skyClock,skyShader,cycleMetres} from './sky.mjs'
import {filmGrade} from './film.mjs'
import {landmarks} from './landmarks.mjs'
import {ravine} from './ravine.mjs'
import {point,routeLength} from './route.mjs'
import {bootWake} from './wake.mjs'
import * as T from 'three'
import {shoreline,waterVertex,waterFragment} from './water.mjs'
import {boulders,stoneVertex,stoneFragment} from './banks.mjs'
import {noiseTable,noise,height,random,smooth,canopy} from './dynamics.mjs'
import {surfaces,fractures,rockShader} from './surfaces.mjs'
import {grove,treeVertex,forestAtlas} from './forest.mjs'

const common=filmGrade+`
 uniform sampler2D field;
 uniform float travel;
 uniform bool reflecting;
 uniform bool gorge;
 uniform float clock;
 varying vec3 vw;
 uniform vec3 sun,moon,horizon,zenith,shineColor,tintLight;
 uniform float night;
 float n(vec2 p){return texture2D(field,(p+.5)/512.).r;}
 // Reflections stay ungraded until the water composes them with the
 // riverbed and specular light. The camera sees the film curve once.
 vec3 displayColor(vec3 color){
  return reflecting?color:filmGrade(color,night);
 }
 vec3 mist(vec3 color, vec3 v){
   float d=length(v);
   vec3 ray=v/d;
   float shine=max(0.,dot(ray,sun));
   // A shallow layer of river mist leaves the higher ridges distinct.
   float low=1.-smoothstep(9.,gorge?83.:147.,vw.y);
   float f=1.-exp(-d*(gorge?2.04:1.)*(.00119+.00142*low)+.024);
   // Skylight fills the shadow side of the gorge. Amber forward
   // scattering is strongest near the horizon and along the river.
   vec3 overcast=mix(zenith,horizon,.29+.12*low);
   vec3 ambient=mix(overcast,vec3(.38,.48,.55),.46*(1.-night));
   vec3 haze=mix(ambient,shineColor,pow(shine,8.)*(1.-night));
   haze+=night*vec3(.065,.155,.212)*pow(max(0.,dot(ray,moon)),11.);
   vec3 c=mix(color,haze,clamp(f,0.,.97));
   c+=shineColor*.48*pow(shine,22.)*(.07+.58*f)*(1.-night);
   // Shafts catch the morning mist in the deeper bends.
   if(gorge){
    float morning=(1.-night)*(1.-smoothstep(-.24,-.07,sun.x));
    float shaft=n(vec2((vw.x+.68*vw.y)*.065,(travel-vw.z+vw.y*.7)*.063));
    c+=vec3(.31,.167,.064)*morning*smoothstep(.48,.83,shaft)*smoothstep(12.,93.,d);
   }
   return displayColor(c);
 }
 vec3 fog(vec3 color,vec3 v){
   float high=smoothstep(2.,42.,vw.y);
   vec3 shade=mix(tintLight,vec3(.70,.847,.96),(.71-.51*high)*(1.-night));
   vec3 lit=mix(color,color.ggg*.99,night*.54)*shade;
   lit+=vec3(.012,.039,.061)*night*high;
   return mist(lit,v);
 }
`
const groundVertex=`
 attribute float shade;
 varying vec3 vw;varying vec3 norm;varying float ao;
 void main(){
  vw=(modelMatrix*vec4(position,1.)).xyz;
  norm=normal;ao=shade;
  gl_Position=projectionMatrix*viewMatrix*vec4(vw,1.);
 }`
const groundFragment=common+rockShader+`
 varying vec3 norm;varying float ao;
 void main(){
   vec3 v=vw-cameraPosition;
   vec2 uv=vec2(vw.x,-vw.z+travel);
   vec3 N=normalize(norm);
   float moss=n(uv*.151);
   float foliage=n(uv*.036);
   vec2 rockuv=uv*vec2(.42,1.)+vec2(vw.y*.55,-vw.y*.71);
   float flint=n(rockuv*.86);
   float grit=n(rockuv*3.24);
   float textureVal=(moss-.5)*.22+(flint-.5)*.27+(grit-.5)*.19+(n(uv*12.)-.5)*.13;
   float light=mix(dot(N,sun),dot(N,moon),night);
   float slope=1.-N.y+textureVal*.44;
   vec3 shale=mix(vec3(.245,.224,.207),vec3(.57,.50,.411),.55*flint+.45*moss)+textureVal*.65;
   vec3 turf=mix(vec3(.133,.197,.164),vec3(.42,.393,.219),smoothstep(.12,.99,foliage*.63+.37*moss));
   vec3 col=mix(turf+textureVal,shale,smoothstep(.075,.285,slope)+.15*smoothstep(90.,205.,vw.y));
   col=mix(col,vec3(.78,.79,.793)+textureVal,smoothstep(244.,304.,vw.y+foliage*47.-slope*105.));
   col=mix(shale*vec3(.98,.96,.86),col,smoothstep(.15,2.5,vw.y+textureVal*4.));
   col*=mix(.56,1.,smoothstep(-.08,.6,vw.y));
   col*=vec3(.54,.579,.607)+max(0.,light+.16)*vec3(.97,.764,.498);
   float bank=smoothstep(-.05,1.8,vw.y+grit*.35);
   col=mix(col*vec3(.66,.76,.74),col,bank);
   float plants=smoothstep(.4,.62,foliage*.41+n(uv*.43)*.39+.23*grit);
   col*=mix(vec3(.61,.76,.53),vec3(1.,.94,.86),plants*.64+.36*smoothstep(.15,.5,slope));
   float rockMix=smoothstep(.08,.39,slope);
   if(rockMix>0.){
     vec3 P=vec3(vw.xy,vw.z-travel);
     vec3 rock=graniteFace(P,N,gorge?28.:56.,1.-bank);
     float snow=gorge?0.:smoothstep(235.,294.,vw.y+foliage*47.-slope*105.);
     col=mix(col,rock,rockMix*(1.-snow));
   }
   col*=ao*(.86+.21*n(uv*.0082));
   gl_FragColor=vec4(fog(col,v),1.);
 }`
const forestFragment=common+`
 uniform sampler2D leaves;
 varying vec2 vc;varying vec3 tint;
 void main(){
   if(reflecting&&vw.y<0.)discard;
   vec4 sampleLeaf=texture2D(leaves,vc);
   if(sampleLeaf.a<.36)discard;
   vec3 col=sampleLeaf.rgb*tint;
   vec2 world=vec2(vw.x,travel-vw.z);
   float relief=n(world*.13)*.35+.75;
   // Pull yellow-green needles toward spruce while retaining the
   // translucent copper canopies under direct backlight.
   float pine=smoothstep(-.036,.035,col.g-col.r);
   col*=relief*mix(vec3(.96,.92,.90),vec3(.84,.89,1.01),pine);
   float edge=abs(fract(vc.x*4.)-.5);
   float rim=smoothstep(.3,.68,edge+vc.y*.48);
   float transmission=max(0.,dot(normalize(vw-cameraPosition),sun));
   col*=mix(.61,1.05,smoothstep(.08,.88,vc.y));
   float backlight=rim*pow(transmission,4.)*(1.-night);
   col+=col*vec3(.66,.41,.135)*backlight;
   gl_FragColor=vec4(fog(col,vw-cameraPosition),1.);
 }`
const skyVertex=`
 varying vec3 vw;
 void main(){vw=position;vec4 pos=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=pos.xyww;}
`
const skyFragment=common+skyShader
const size=128,nx=196,nz=32
const xAt=i=>{
 const t=(i-nx/2)/(nx/2)
 return 278*t+1290*t**7
}
function section(id,ground,wood,basalt,water){
 const chunk=new T.Group()
 const seed=random((id+131071)*3989)
 const start=id*size
 const N=(nx+1)*(nz+1),P=new Float32Array(3*N),light=new Float32Array(N),F=[]
 const forest=[]
 light.fill(1)
 for(let j=0;j<=nz;j++){
  const z=j*size/nz
  for(let i=0;i<=nx;i++){
   const a=j*(nx+1)+i
   const x=xAt(i),h=height(x,start+z)
   P[a*3]=x;P[a*3+1]=h;P[a*3+2]=-z
   if(i<nx&&j<nz)F.push(a,a+1,a+nx+1,a+nx+1,a+1,a+nx+2)
  }
 }
 // Densities follow the local treeline. Cast long dappled contact shadows
 // into terrain vertices instead of rendering a second forest shadow map.
 for(let i=0;i<5100;i++){
  const x=(seed()-.5)*940,z=seed()*size,s=z+start
  const h=height(x,s)
  if(h<.36||h>116)continue
  const cluster=noise(.032*x,.031*s)
  if(seed()>.39+cluster*.75||cluster<.22)continue
  const variation=noise(.012*x-4,.016*s)
  const high=(.75+canopy(h))*(.23+seed()*.47+.20*variation)*smooth((119-h)/32)
  if(high<.83)continue
  const autumn=variation>.69&&seed()>.62||seed()<.035
  const key=autumn?3:Math.floor(seed()*3)
  const scale=high*(autumn?.76:1)
  const lum=.76+seed()*.42+.075*(height(x-3,s)-height(x+3,s))
  const width=.7+.54*seed()
  let a=0,b=nx
  while(b-a>1){const m=(a+b)>>1;if(xAt(m)<x)a=m;else b=m}
  // Sample the exact triangle on the irregular grid at the root.
  const row=Math.floor(z*nz/size),v=z*nz/size-row,u=(x-xAt(a))/(xAt(b)-xAt(a))
  const k=3*(row*(nx+1)+a)+1,next=k+3*(nx+1)
  const bedY=u+v<1?P[k]+u*(P[k+3]-P[k])+v*(P[next]-P[k]):
   P[next+3]+(1-u)*(P[next]-P[next+3])+(1-v)*(P[k+3]-P[next+3])
  if(bedY<.24)continue
  forest.push([x,bedY-Math.min(.73,.08*scale),-z,scale,key,width,Math.max(.35,lum)])
  for(let l=0;l<4;l++){
    const ii=a-Math.floor(l*.65),jj=Math.round((z-scale*.36*l)*nz/size)
    if(jj<0||jj>nz||ii<0||ii>nx)continue
    const idx=jj*(nx+1)+ii
    light[idx]=Math.max(.43,light[idx]*(.69+.065*l))
  }
 }
 const [geo,surface]=shoreline(P,light,F)
 const lake=new T.Mesh(surface,water)
 lake.renderOrder=1
 const bed=new T.Mesh(geo,ground)
 chunk.add(bed,grove(forest,wood),boulders(id,size,basalt),lake)
 chunk.userData.id=id
 return chunk
}
export function valley(scene,glen,gorge=false){
 const map=new T.DataTexture(noiseTable,512,512,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const viewport=new T.Vector2()
 const mirror=new T.PerspectiveCamera()
 const daylight=skyClock()
 const u={...daylight.u,...surfaces,faults:fractures(),gorge:{value:gorge},reflecting:{value:false},rider:{value:new T.Vector4()},field:{value:map},leaves:{value:forestAtlas()},travel:{value:0},clock:{value:0},glen:{value:glen},
   reflected:{value:target.texture},mirrorVP:{value:new T.Matrix4()}}
 const mat=(vs,fs,ops={})=>new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false,...ops})
 const ground=mat(groundVertex,groundFragment)
 const basalt=mat(stoneVertex,common+rockShader+stoneFragment)
 const trees=mat(treeVertex,forestFragment,{side:T.DoubleSide})
 const sky=new T.Mesh(new T.BoxGeometry(2,2,2),mat(skyVertex,skyFragment,{side:T.BackSide,depthWrite:false}))
 sky.frustumCulled=false;sky.renderOrder=2
 const wake=bootWake(scene)
 Object.assign(u,wake.uniforms)
 const water=mat(waterVertex,common+waterFragment)
 scene.add(sky)
 // The canyon tiles once per race. Build each section during loading,
 // then recycle its geometry, instance buffers and collision data in place.
 const strips=new Map(),cache=[]
 if(gorge){
  for(let i=0;i<routeLength/size;i++){
   const part=ravine(i,size,ground,trees,basalt,water)
   part.visible=false
   cache.push(part)
   scene.add(part)
  }
 }
 const tile=id=>cache[(id%cache.length+cache.length)%cache.length]
 const race=gorge?landmarks(scene,u):null
 const fwd=new T.Vector3()
 const display=new T.Frustum(),reflected=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Box3()
 // Test individual layers against each camera. Bounding spheres alone
 // enclose large empty regions of the curved river and its steep banks.
 function inView(view,box,part){
  return view.intersectsBox(bounds.copy(box).translate(part.position))
 }
 function visibleBank(view,part,bed){
  if(!inView(view,bed.geometry.boundingBox,part))return false
  const bands=part.bands
  let first=0,last=bands.length-1
  while(first<=last&&!inView(view,bands[first].box,part))first++
  if(first>last)return false
  while(last>first&&!inView(view,bands[last].box,part))last--
  const start=bands[first].start
  bed.geometry.setDrawRange(start,bands[last].end-start)
  return true
 }
 function cull(view){
  if(!gorge)return
  for(const part of strips.values()){
   if(!part.visible)continue
   const [bed,trees,rocks]=part.children
   bed.visible=visibleBank(view,part,bed)
   trees.visible=part.drawTrees&&inView(view,trees.geometry.boundingBox,part)
   rocks.visible=part.drawRocks&&inView(view,rocks.boundingBox,part)
  }
  race.cull(view)
 }
 function waterInView(){
  let visible=false
  for(const part of strips.values()){
   if(!part.visible)continue
   const sheet=part.children[3]
   sheet.visible=inView(display,sheet.geometry.boundingBox,part)
   if(sheet.visible)visible=true
  }
  return visible
 }
 return {
  prepare(){race?.prepare()},
  // Resolve the narrowest clearance at rider height. Use both terrain
  // triangles and the volumes of individual outcrops across strip seams.
  contact(f,side,half){
   const here=Math.floor(f.s/size),chunk=tile(here)
   if(!chunk?.surface)return null
   let edge=half+6,kind='wall'
   for(let x=half-4;x<=half+7;x+=.45){
    if(chunk.surface(side*x,f.s-here*size)>f.y-.55){edge=x-.78;break}
   }
   for(let id=Math.floor((f.s-10)/size);id<=Math.floor((f.s+10)/size);id++){
    for(const o of tile(id).obstacles){
     const dx=o.x*side
     if(dx<0||dx-o.rx-.52>edge)continue
     const chord=1-((id*size+o.z-f.s)/(o.rz+.58))**2-((o.y-f.y)/(o.ry+.64))**2
     if(chord<=0)continue
     const e=dx-(o.rx+.52)*Math.sqrt(chord)
     if(e<edge){edge=e;kind='rock'}
    }
   }
   return {edge,kind}
  },
  update(f,hero){
   const lightFade=f.entry?1-smooth(f.entry.elapsed/f.entry.duration):1
   const idle=lightFade*(92+54*Math.sin(f.time*.068))
   if(f.outro){
    // Carry the last light through dawn before settling on the menu sky.
    const phase=f.outro.distance%cycleMetres
    const target=idle+(phase>idle+cycleMetres*.2?cycleMetres:0)
    daylight.update(phase+(target-phase)*smooth(f.outro.elapsed/cruiseDuration))
   }else daylight.update(f.cruising?idle:gorge?f.distance:0)
   const current=Math.floor(f.s/size),eye=gorge?point(f.s).z:-f.s
   for(const [id,c] of strips)if(Math.abs(id-current)>11){
    if(gorge)c.visible=false
    else{
     c.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()})
     scene.remove(c)
    }
    strips.delete(id)
   }
   for(let j=-11;j<=11;j++){
    const id=current+j,distance=Math.abs(f.s-id*size)
    if(!strips.has(id)){
     const part=gorge?tile(id):section(id,ground,trees,basalt,water)
     if(!gorge)scene.add(part)
     strips.set(id,part)
    }
    const c=strips.get(id)
    c.position.z=(gorge?point(id*size).z:-id*size)-eye
    c.visible=!gorge||distance<750
    c.drawTrees=c.children[1].visible=distance<(gorge?560:1024)
    c.drawRocks=c.children[2].visible=distance<(gorge?465:888)
   }
   u.travel.value=-eye%131072
   u.clock.value=f.time%8192
   if(race)race(f)
   wake.update(f,hero)
   u.rider.value.set(hero.group.position.x,f.y,hero.group.position.z,f.speed)
  },
  reflect(renderer,camera,hero){
    camera.getWorldDirection(fwd)
    display.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    if(gorge&&!waterInView()){cull(display);return}
    renderer.getDrawingBufferSize(viewport)
    const scale=Math.min(.76,1024/Math.max(viewport.x,viewport.y))
    target.setSize(Math.ceil(viewport.x*scale),Math.ceil(viewport.y*scale))
    mirror.copy(camera)
    mirror.position.y*=-1
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion)
    mirror.up.y*=-1
    fwd.y*=-1
    mirror.lookAt(fwd.add(mirror.position))
    mirror.updateMatrixWorld()
    u.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    u.reflecting.value=true
    water.visible=hero.visible=false
    cull(reflected.setFromProjectionMatrix(u.mirrorVP.value))
    renderer.setRenderTarget(target);renderer.render(scene,mirror)
    renderer.setRenderTarget(null);water.visible=hero.visible=true
    cull(display)
    u.reflecting.value=false
  },
  get count(){return strips.size},get night(){return u.night.value},get sun(){return u.sun.value}
 }
}
