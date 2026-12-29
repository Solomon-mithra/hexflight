import * as T from 'three'
import {MeshoptEncoder} from 'meshoptimizer/encoder'
import {point} from './route.mjs'
import {flightCape} from './cape.mjs'
import {waistcoat} from './waistcoat.mjs'
import {scarf} from './scarf.mjs'
import {gloves,handle} from './gloves.mjs'
import {loadModel} from './model.mjs'
import {bindSuit,createPose,centerRest} from './pose.mjs'

const common=`
 uniform mat4 joints[13];
 uniform vec4 wind;
 uniform float whisk;
 uniform vec2 fibres;
 #ifdef UNDERCOAT
  uniform vec3 coverHeight;
  varying float mantleShade;
 #endif
 #ifdef SUIT
  attribute vec3 trunk;
  attribute vec4 sleeves;
  attribute vec4 boots;
 #endif
 mat4 skinPose(vec3 p) {
  #ifdef SUIT
   float fixedPart=1.-dot(trunk,vec3(1.))-dot(sleeves,vec4(1.))-dot(boots,vec4(1.));
   return mat4(fixedPart)+joints[1]*trunk.x+joints[2]*trunk.y+joints[3]*trunk.z
     +joints[5]*sleeves.x+joints[6]*sleeves.y+joints[7]*sleeves.z+joints[8]*sleeves.w
     +joints[9]*boots.x+joints[10]*boots.y+joints[11]*boots.z+joints[12]*boots.w;
  #elif defined(RIGID_HEAD)
   return joints[4];
  #elif defined(PORTRAIT)
   float n=smoothstep(.395,.469,p.y+.39*max(p.z-.471,0.));
   return joints[3]*(1.-n)+joints[4]*n;
  #elif defined(WAIST)
   float along=p.y+.4*(p.z-.16);
   float lower=smoothstep(-.068,.125,along);
   float upper=smoothstep(.094,.317,along);
   return joints[1]*(1.-lower)+joints[2]*(lower-upper)+joints[3]*upper;
  #elif defined(COWL)
   float n=.61*smoothstep(.338,.469,p.y+.17*(p.z-.439));
   return joints[3]*(1.-n)+joints[4]*n;
  #elif defined(YOKE)
   return joints[3];
  #else
   return mat4(1.);
  #endif
 }
 vec3 stream(vec3 p) {
  vec3 rest=p;
  float wave=wind.x;
  float pressure=wind.y;
  float lift=wind.z;
  float boost=wind.w;
  #ifdef HAIR
   float crown=smoothstep(.542,.708,p.y);
   float nape=(1.-smoothstep(.394,.504,p.z))*smoothstep(.405,.511,p.y);
   float flex=max(crown,nape);
   float phase=(p.x+.049)*39.+p.z*27.+p.y*11.;
   #ifdef GUIDES
    float tip=smoothstep(.035,.968,uv.y);
    flex*=tip*(1.30+.21*nape);
    phase+=floor(uv.x*8.)*1.73-uv.y*3.2;
   #else
    flex*=.39;
   #endif
   float flutter=sin(wave*1.18+phase)+.37*sin(wave*1.77+p.x*59.+p.z*41.);
   float toss=sin(wave*.72+phase*.56)+.32*sin(wave*1.43-phase);
   p.x+=flex*(.052*fibres.x+.011*pressure*flutter);
   p.y+=flex*(.019*fibres.y+.012*pressure*toss+.004*pressure*flutter);
   p.z-=flex*(.014*pressure+.03*boost+.009*pressure*flutter+.011*abs(fibres.x));
   #ifdef GUIDES
    // Lift loose ends out of the silhouette without expanding the scalp.
    float fly=tip*max(crown,nape)*pressure;
    p.x+=fly*(.009*sin(phase-.81*wave)+.008*clamp(p.x*12.,-1.,1.));
    p.y+=fly*.011*(.64+sin(phase*.62+.66*wave));
   #endif
  #elif defined(BRUSH)
   // Stiff heather bundle. Only the exposed ends of the twigs flex.
   float bristle=smoothstep(.735,.93,-p.z);
   p.x+=bristle*(.003*whisk+.002*pressure*sin(1.36*wave+32.*p.y));
   p.y+=bristle*(.003*lift+.002*pressure*sin(wave+35.*p.x));
  #endif
  return (skinPose(rest)*vec4(p,1.)).xyz;
 }`

const normals=`
 #include <beginnormal_vertex>
 vec3 posedPosition=stream(position);
 #ifdef UNDERCOAT
  float q=clamp(position.x*5.,-1.,1.);
  float opening=mix(coverHeight.y,q<0.?coverHeight.x:coverHeight.z,abs(q));
  float cover=smoothstep(-.11,.119,position.y-.41*(opening-.212)+.19*abs(position.x));
  mantleShade=mix(.81,.19,cover);
 #endif
 #if defined(GUIDES) || defined(BRUSH)
  vec3 ref=abs(normal.y)<.82?vec3(0.,1.,0.):vec3(1.,0.,0.);
  vec3 u=normalize(cross(ref,normal));
  vec3 v=cross(normal,u);
  vec3 du=stream(position+.001*u)-posedPosition;
  vec3 dv=stream(position+.001*v)-posedPosition;
  objectNormal=normalize(cross(du,dv));
 #else
  objectNormal=mat3(skinPose(position))*normal;
 #endif
 #ifdef USE_TANGENT
  objectTangent=mat3(skinPose(position))*objectTangent;
 #endif
`

export function skinMaterial(mat,flags,uniforms){
 mat.defines={...mat.defines,...Object.fromEntries(flags.map(f=>[f,1]))}
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  if(flags.includes('UNDERCOAT')){
   shader.fragmentShader='varying float mantleShade;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>','outgoingLight*=mantleShade;\n#include <opaque_fragment>')
  }
  shader.vertexShader=common+'\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>',normals)
    .replace('#include <begin_vertex>','vec3 transformed = posedPosition;')
 }
 mat.customProgramCacheKey=()=>flags.join('/')
 return mat
}

// The neck blend ends at .469 m. Include the 1 mm offsets used to
// differentiate the groom normals before specializing a whole mesh.
function headBinding(position){
 for(let i=0;i<position.count;i++){
  if(position.getY(i)+.39*Math.max(0,position.getZ(i)-.471)<.471)return 'PORTRAIT'
 }
 return 'RIGID_HEAD'
}

// Keep vertex attributes, winding, and every triangle. Reorder only opaque
// draws, after the rivals have sampled the original indices for their rigs.
function optimizeMesh({geometry,material}){
 const source=geometry.index.array,n=geometry.attributes.position.count
 const Index=n<=65535?Uint16Array:Uint32Array
 const out=new Index(source.length)
 const flags=material.defines
 // meshwriter.grid emits one half of every cell before the other half.
 // Pair them on each 38x7 hair card or 21x6 broom twig to reuse vertices.
 const half=flags?.GUIDES?37*6*3:flags?.BRUSH?20*5*3:0
 if(!material.transparent&&half&&source.length%(2*half)===0){
  for(let base=0;base<source.length;base+=half*2){
   for(let j=0;j<half;j+=3)for(let k=0;k<3;k++){
    out[base+2*j+k]=source[base+j+k]
    out[base+2*j+3+k]=source[base+half+j+k]
   }
  }
 }else if(!material.transparent&&source.length>3000&&source.length>4.2*n&&MeshoptEncoder.supported){
  // Wide grids such as the irises and cravat need cache-sized patches.
  // Undo the encoder's vertex renumbering to retain the exact skin data.
  const order=new Uint32Array(source)
  const [remap,used]=MeshoptEncoder.reorderMesh(order,true,false)
  const inverse=new Index(used)
  for(let j=0;j<remap.length;j++)if(remap[j]!==0xffffffff)inverse[remap[j]]=j
  for(let j=0;j<out.length;j++)out[j]=inverse[order[j]]
 }else if(source instanceof Index)return
 else out.set(source)
 geometry.setIndex(new T.BufferAttribute(out,1))
}

export async function loadRider(){
 const gltf=await loadModel('./Cassian.glb',window.cassianData)
 await MeshoptEncoder.ready
 const rider=gltf.scene,group=new T.Group()
 rider.rotation.y=Math.PI
 group.add(rider)
 const rig=createPose(),joints={value:rig.matrices}
 const wind={value:new T.Vector4()},whisk={value:0},fibres={value:new T.Vector2()}
 const oldPanels=[],staticMeshes=[]
 let cards,coat,suit
 const edits=new Map()
 rider.traverse(o=>{
  if(!o.isMesh)return
  const name=o.name
  const isHair=/Groom|Curls|Roots/.test(name)
  const isGroom=/Groom/.test(name)
  const isHead=isHair||/Cassian|^Left_|^Right_/.test(name)
  const isCoat=/Stormveil|Mantle|Regimental|Side_vent|Braided|Back_belt|Belt_edge/.test(name)
  const isBrush=name.includes('Heather')
  const isSuit=name.includes('fitted_racing_coat')
  const isWaist=/Doublet|Fitted_waist/.test(name)
  const isCowl=/Folded_cravat|Selvedge|Gilt_stitching|Scarf_lining/.test(name)
  const isYoke=/Leather_yoke|Shoulder_cap|Collar_clasp|Verdigris|Storm_flap|Rolled_edging|Brass_pin/.test(name)
  if(isGroom)cards=o
  if(isCoat){
   if(name.includes('Stormveil'))coat=o
   oldPanels.push(o)
   return
  }
  const part=isSuit?'suit':isHead?'head':isWaist?'waist':
   isCowl||/Collar_clasp|Verdigris/.test(name)?'collar':isYoke?'shoulder':null
  if(part)centerRest(o.geometry,part)
  if(name.includes('Doublet'))o.geometry.translate(0,.032,-.072).scale(.94,.93,.69).translate(0,-.032,.072)
  if(isSuit){suit=o;bindSuit(o.geometry)}
  if(o.geometry.index)staticMeshes.push(o)
  o.frustumCulled=false
  const flags=[isHead?headBinding(o.geometry.attributes.position):'',isHair?'HAIR':'',isGroom?'GUIDES':'',
   isBrush?'BRUSH':'',isSuit?'SUIT':'',isWaist?'WAIST':'',isYoke?'YOKE':'',isCowl?'COWL':''].filter(Boolean)
  if(!flags.length)return
  const variant=o.material.uuid+flags.join(',')
  if(!edits.has(variant)){
   const mat=o.material.clone()
   if(isWaist){mat.color.multiplyScalar(.4);mat.roughness=1}
   if(name.includes('Scarf_lining'))mat.color.multiplyScalar(.44)
   if(mat.map)mat.map.anisotropy=4
   if(mat.transparent)mat.depthWrite=false
   if(isGroom){mat.alphaToCoverage=true;mat.alphaTest=.35}
   skinMaterial(mat,flags,{joints,wind,whisk,fibres})
   edits.set(variant,mat)
  }
  o.material=edits.get(variant)
 })
 if(!coat||!cards||!suit)throw Error('Missing flight rig geometry')
 // Keep the original tapestry. The old leather shell, belt and piping
 // belonged to a fitted coat and would cinch the free sheet at the waist.
 for(const panel of oldPanels){panel.removeFromParent();panel.geometry.dispose()}
 const cape=flightCape(coat.material.map,rig)
 rider.add(cape.mesh)
 handle(rider)
 waistcoat(rider,rig,0,cape.coverHeight)
 const updateGloves=gloves(rider)
 const updateScarf=scarf(rider,rig,0,cape)
 const focus=new T.Vector3()
 const feet=[new T.Vector3(),new T.Vector3()]
 const position=suit.geometry.attributes.position
 const sole=[[],[]]
 for(let i=0;i<position.count;i++)if(position.getY(i)<-.54){
  sole[Number(position.getX(i)>0)].push(new T.Vector3().fromBufferAttribute(position,i))
 }
 const localUp=new T.Vector3(),inverse=new T.Quaternion()
 const bootUp=new T.Vector3(),linear=new T.Matrix3()
 function optimize(){
  for(const mesh of staticMeshes)optimizeMesh(mesh)
  staticMeshes.length=0
 }
 return {group,coat:cape.mesh,cards,focus,feet,optimize,update(f){
   rig.update(f)
   updateGloves(rig)
   cape.update(f)
   updateScarf(f)
   focus.set(-rig.focus.x,rig.focus.y,-rig.focus.z)
   const speed=Math.min(1.5,.19+f.speed/37)
   wind.value.set(f.wave,speed,f.lift,f.boost)
   whisk.value=f.whisk
   fibres.value.set(f.curl,f.flutter)
   const load=f.fall
   group.rotation.set(f.pitch+(load?.pitch||0),f.yaw,f.roll+(load?.bank||0),'YXZ')
   // Project up into each boot's rest frame once. Translation is the same
   // for every point on that boot, so only the lowest needs transforming.
   localUp.set(0,1,0).applyQuaternion(inverse.copy(group.quaternion).invert())
   localUp.x*=-1
   localUp.z*=-1
   for(let i=0;i<2;i++){
    const joint=rig.matrices[9+i],points=sole[i]
    bootUp.copy(localUp).applyMatrix3(linear.setFromMatrix4(joint).transpose())
    let low=Infinity,best=0
    for(let j=0;j<points.length;j++){
     const y=points[j].dot(bootUp)
     if(y<low){best=j;low=y}
    }
    const foot=feet[i].copy(points[best]).applyMatrix4(joint)
    foot.x*=-1;foot.z*=-1
   }
   const p=f.gorge?point(f.s,f.lane):{x:f.x,z:0}
   group.position.set(p.x,f.y+(load?.drop||0)+.054*Math.sin(f.time*2.62)+.021*Math.sin(f.time*4.31),f.gorge?p.z-point(f.s).z:0)
 }}
}
