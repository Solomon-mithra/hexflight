import * as T from 'three'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {centerRest} from './pose.mjs'
import {dressHair} from './rival-hair.mjs'

// Local pixel landmarks on the six 512px portraits. Order follows the grid.
// Eyes (left, right, height), nose (centre, nostrils), lips (centre, seam), chin.
// Sculpt adjustments are width, height, jaw, nose depth, lid aperture.
const faces=[
 {name:'Rook',tile:0,points:[193,343,206,268,312,271,377,485],shape:[1.02,1,1.04,1,1],iris:0x615f4a,skin:0xf9e6da,hair:0x443128},
 {name:'Iris',tile:1,points:[186,331,218,263,324,262,381,476],shape:[.985,.936,.96,.69,1.28],iris:0x7292ab,skin:0xfff2eb,hair:0xd2c4aa},
 {name:'Vale',tile:4,points:[182,342,210,262,309,263,377,494],shape:[1.055,1.03,1.03,.79,1.04],iris:0x412519,skin:0xab775e,hair:0x292428},
 {name:'Nell',tile:3,points:[193,347,223,272,330,273,387,491],shape:[.998,.965,.97,.78,1.28],iris:0x512b21,skin:0xe2b091,hair:0x302527},
 {name:'Ash',tile:2,points:[196,347,202,273,306,274,375,481],shape:[1,1.04,1.065,.91,1.13],iris:0x694022,skin:0xfadac3,hair:0x894823},
 {name:'Pip',tile:5,points:[192,348,214,272,327,273,388,491],shape:[.992,.94,.955,.71,1.25],iris:0x796338,skin:0xffe6d6,hair:0x773c22}
]
const {abs,exp}=Math, blend=T.MathUtils.smoothstep
// Invert assemble.py and the rider's rest corrections for landmark fitting.
const rest=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([
 0,0,0, 1,0,0, 0,1,0, 0,0,1
],3))
centerRest(rest,'head')
const basis=i=>new T.Vector3().fromBufferAttribute(rest.attributes.position,i)
const origin=basis(0)
const world=new T.Matrix4().makeBasis(...[1,2,3].map(i=>basis(i).sub(origin))).setPosition(origin)
 .multiply(new T.Matrix4().makeRotationY(5*Math.PI/180).setPosition(.042,.55,.514))
 .multiply(new T.Matrix4().makeRotationX(.024)).scale(new T.Vector3().setScalar(.000332))
 .multiply(new T.Matrix4().makeTranslation(21,0,0))
const local=world.clone().invert()
const falloff=t=>exp(-t*t)

function shape(p,face){
 const {x,y,z}=p,[w,h,jaw,nose,lid]=face.shape
 const cheek=blend(z,75,240),lower=blend(-y,25,218)
 const female=face.tile%2
 const socket=falloff((abs(x)-96)/73)*falloff((y-52)/39)*cheek
 const brow=falloff((abs(x)-98)/102)*falloff((y-101)/25)*cheek
 const eye=falloff((abs(x)-95)/51)*falloff((y-55)/23)*cheek
 const bridge=falloff(x/43)*falloff((y+48)/82)*cheek
 p.x=x*w*(1+(jaw-1)*lower)*(1+bridge*(face.name==='Vale'?.2:face.tile%2?-.075:0))
 p.y=y+(h-1)*(y+230)*blend(y,-285,-95)+(y-55)*(lid-1)*eye
 p.z=z+bridge*(nose-1)*87+(jaw-1)*50*lower*cheek+socket*(female?18:11)-brow*(female?16:5)
 if(female){
  p.z-=lower*cheek*11
  p.x*=1-.13*blend(-y,230,304)*(1-blend(z,32,196))
 }
 return p.applyMatrix4(world)
}

function project({x,y,z},face,lids){
 const [left,right,height,nose,nostril,lip,seam,chin]=face.points
 const a=abs(x),centre=(left+right)/2
 const side=x>0?1:-1
 const cy=55+side*1.4
 const focus=blend(y,-42,37),mouth=blend(-y,71,145)
 const reach=(right-left)/190
 const lateral=reach*(1+.077*mouth)+.074*falloff((a-95)/55)*focus
 let u=T.MathUtils.lerp(T.MathUtils.lerp(nose,lip,mouth),centre,focus)+x*lateral
 let v=y>=cy?height-(y-cy)*.865:
  y>=-74?height+(nostril-height)*(cy-y)/(cy+74):
  y>=-148?nostril+(seam-nostril)*(-74-y)/74:
  seam+(chin-seam)*(-148-y)/149
 // Seat the painted lash line just outside the opening, leaving the globe clear.
 const dx=a-95,dy=y-cy
 const eye=falloff(dx/58)*falloff(dy/26)
 u+=((side>0?right:left)+side*dx*.927-u)*eye
 v+=((height-dy*(dy>0?1.37:1.29)+dx*.141)-v)*eye
 v+=(face.tile%2?8:3)*falloff((y-104)/24)
 const mask=lids?1:blend(z,125,242)*(1-blend(a,156,213))*(1-blend(y,202,274))*(1-blend(-y,251,292))
 return [(face.tile%3+T.MathUtils.clamp(u,15,492)/512)/3,
  (Math.floor(face.tile/3)+T.MathUtils.clamp(v,9,498)/512)/2,mask,blend(z,-180,102)*blend(-y,183,298)]
}

// Preserve the scan on the ears, jaw underside and neck. The same projection
// covers the sculpt and the orbital patches, including their overlapping rings.
function skinMaterial(map,scan,face){
 const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.84,vertexColors:true,color:0xe5d8d0})
 mat.onBeforeCompile=s=>{
  s.uniforms.scan={value:scan}
  s.uniforms.tone={value:new T.Color(face.skin)}
  s.vertexShader='attribute vec4 portrait; varying vec4 faceUv;\n'+s.vertexShader.replace('#include <uv_vertex>',
   '#include <uv_vertex>\nfaceUv=portrait;')
  s.fragmentShader='uniform sampler2D scan; uniform vec3 tone; varying vec4 faceUv;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec3 ears=texture2D(scan,vMapUv).rgb*tone;
    vec3 portraitColor=texture2D(map,faceUv.xy).rgb;
    ears=mix(ears,vec3(.39,.19,.117)*tone,faceUv.w*.77);
    diffuseColor.rgb*=mix(ears,portraitColor,faceUv.z);
    totalEmissiveRadiance+=diffuseColor.rgb*.16;`)
 }
 return mat
}

function reduced(mesh,budget){
 const g=mesh.geometry
 const idx=budget?MeshoptSimplifier.simplify(g.index.array,g.attributes.position.array,3,budget*3,.08)[0]:g.index.array
 return {mesh,idx}
}

function portrait(parts,face,skin){
 const iris=new T.Color(face.iris).multiply(new T.Color(8,14,29))
 return [true,false].map(isSkin=>{
  const positions=[],normals=[],colors=[],uv=[],portraitUV=[],indices=[]
  const p=new T.Vector3(),tint=new T.Color(),srcTint=new T.Color()
  for(const {mesh,idx} of parts){
   const lids=mesh.name.includes('lids')
   if(isSkin!==(lids||mesh.name.includes('base_sculpt')))continue
   const {position,normal,color,uv:src}=mesh.geometry.attributes
   const remap=new Map()
   for(const id of idx){
    if(!remap.has(id)){
     remap.set(id,positions.length/3)
     p.fromBufferAttribute(position,id).applyMatrix4(local)
     if(isSkin){
      portraitUV.push(...project(p,face,lids))
      uv.push(src.getX(id),src.getY(id))
     }
     const orbital=isSkin?falloff((abs(p.x)-95)/74)*falloff((p.y-55)/55)*blend(p.z,133,251):0
     shape(p,face).toArray(positions,positions.length)
     normals.push(normal.getX(id),normal.getY(id)*(1-.38*orbital),normal.getZ(id)+orbital*.59)
     if(isSkin)tint.setHex(0xffffff)
     else tint.copy(mesh.material.color)
     if(color)tint.multiply(srcTint.fromBufferAttribute(color,id))
     if(mesh.name.includes('iris'))tint.multiply(iris)
     if(mesh.name.includes('catchlight'))tint.setScalar(4)
     tint.toArray(colors,colors.length)
    }
    indices.push(remap.get(id))
   }
  }
  const g=new T.BufferGeometry()
  for(const [name,data,n] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2],['portrait',portraitUV,4]])
   if(data.length)g.setAttribute(name,new T.Float32BufferAttribute(data,n))
  g.setIndex(indices)
  const mesh=new T.Mesh(g,isSkin?skin:new T.MeshStandardMaterial({vertexColors:true,roughness:.45,side:T.DoubleSide}))
  mesh.name=face.name+(isSkin?' complexion':' eyes')
  return mesh
 })
}

export async function createHeads(hero){
 const [atlas]=await Promise.all([new T.TextureLoader().loadAsync(window.facesData||'/public/faces.webp'),MeshoptSimplifier.ready])
 atlas.colorSpace=T.SRGBColorSpace
 atlas.flipY=false
 atlas.anisotropy=4
 const parts=[]
 let scan,groom,cap
 hero.group.children[0].traverse(m=>{
  if(!m.isMesh)return
  if(m.name.includes('base_sculpt')){scan=m.material.map;parts.push(reduced(m))}
  if(/^Left_|^Right_/.test(m.name)){
   const budget=m.name.includes('lids')?1550:m.name.includes('globe')?820:m.name.includes('iris')?1100:
    m.name.includes('lash')?355:m.name.includes('pupil')?275:55
   parts.push(reduced(m,budget))
  }
  if(m.name.includes('Groom'))groom=m
  if(m.name.includes('Curls')){
   const g=m.geometry
   cap={mesh:m,idx:MeshoptSimplifier.simplifySloppy(g.index.array,g.attributes.position.array,3,null,4700*3,.09)[0]}
  }
 })
 if(!scan||!cap||!groom)throw Error('Missing portrait geometry')
 return faces.map(face=>{
  const group=new T.Group()
  group.name=face.name
  const [skin,eyes]=portrait(parts,face,skinMaterial(atlas,scan,face))
  group.add(skin,eyes)
  const [scalp,cards]=dressHair(group,cap,groom,face,local,p=>shape(p,face))
  // Outside the inspection radius the head occupies just a few dozen pixels.
  const lod=[skin,eyes,scalp].map((mesh,i)=>{
   const g=mesh.geometry,high=g.index
   const indices=MeshoptSimplifier.simplifySloppy(high.array,g.attributes.position.array,3,null,[1600,260,1250][i]*3,.14)[0]
   return {g,high,low:new T.BufferAttribute(indices,1)}
  })
  group.userData.detail=on=>{
   if(cards)cards.visible=on
   for(const {g,high,low} of lod)g.setIndex(on?high:low)
  }
  return group
 })
}
