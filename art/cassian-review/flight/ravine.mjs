import * as T from 'three'
import {point,span,routeLength} from './route.mjs'
import {smooth,noise,random} from './dynamics.mjs'
import {shoreline} from './water.mjs'
import {grove} from './forest.mjs'

function wall(x,s,half){
 const ledge=Math.abs(x)-half
 const sign=Math.sign(x)
 const fault=noise(s*.027,sign*6.3+.026*x)
 const rough=noise(.13*x,.12*s)
 const shelf=ledge+(fault-.43)*3.85+.73*(rough-.5)+smooth(ledge/6)*2.45*(rough-.5)
 const height=28+13*Math.sin(.014*s+sign*1.6)+35*noise(.018*s,sign*9.2)
 const rise=smooth((shelf-1.1)/4.7)*.26+smooth((shelf-6.9)/2.6)*.26+smooth((shelf-10)/9)*.34+smooth((shelf-15)/25)*.14
 const bed=Math.max(-5.8,shelf*.58)+.32*(rough-.5)
 return Math.min(1.65,bed)+rise*(height+11*(rough-.5))+smooth((ledge-26)/80)*(noise(x*.014,.013*s)*96-34)
}

// The banks follow the same normal as the broom. Extend the distant
// hinterland parallel to X, before offset curves can fold upon themselves.
const ridge=38
function place(s,x){
 const u=Math.max(-ridge,Math.min(ridge,x))
 const p=point(s,u)
 p.x+=x-u
 return p
}
// Keep every triangle, but pack the banks from left to right so
// offscreen cliffs can be trimmed from either end of one indexed draw.
// Each bound includes all three vertices, even across a band boundary.
function bankBands(geo){
 const bins=new Map(),v=new T.Vector3()
 const indices=geo.index.array,p=geo.attributes.position
 for(let i=0;i<indices.length;i+=3){
  const key=Math.floor(p.getX(indices[i])/24)
  if(!bins.has(key))bins.set(key,{box:new T.Box3(),faces:[]})
  const {box,faces}=bins.get(key)
  for(let j=i;j<i+3;j++){
   box.expandByPoint(v.fromBufferAttribute(p,indices[j]))
   faces.push(indices[j])
  }
 }
 let end=0
 return [...bins.keys()].sort((a,b)=>a-b).map(key=>{
  const {box,faces}=bins.get(key),start=end
  indices.set(faces,start)
  end+=faces.length
  return {box:box.expandByScalar(.005),start,end}
 })
}

export function ravine(id,size,ground,wood,basalt,water){
 const chunk=new T.Group(),start=id*size,rng=random((id+6547)*17141)
 const originZ=point(start).z
 const nx=120,nz=64,P=new Float32Array((nx+1)*(nz+1)*3),light=new Float32Array(P.length/3),F=[]
 const forest=[],rocks=[],obj=new T.Object3D()
 const offsets=Array.from({length:nx+1},(_,i)=>{
  const t=i-nx/2
  return t+Math.sign(t)*.055*Math.max(0,Math.abs(t)-38)**3
 })
 chunk.obstacles=[]
 for(let j=0;j<=nz;j++){
  const s=j*size/nz+start,p=point(s),half=span(s)
  const blend=smooth(1+(s-routeLength)/size)
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  for(let i=0;i<=nx;i++){
   const a=j*(nx+1)+i
   const x=offsets[i],u=Math.max(-ridge,Math.min(ridge,x))
   let h=wall(x,s,half),l=.17*noise(.071*x,.075*s)+.1*noise(x*.14,s*.16)
   if(blend){
    const b=s-routeLength
    h+=blend*(wall(x,b,half)-h)
    l+=blend*(.17*noise(.071*x,.075*b)+.1*noise(x*.14,b*.16)-l)
   }
   P[3*a]=p.x+x+u*(cos-1)
   P[3*a+1]=h
   P[3*a+2]=p.z-originZ-u*sin
   light[a]=.67+l+.3*smooth(h/27)
   if(i<nx&&j<nz)F.push(a,a+1,a+nx+1,a+nx+1,a+1,a+nx+2)
  }
 }
 // Measure how much sky a shelf loses to higher rock on either side.
 // Sample across each row so both strips share identical seam lighting.
 for(let j=0;j<=nz;j++)for(let i=5;i<=nx-5;i++){
  const a=j*(nx+1)+i,k=3*a+1,h=P[k]
  if(h<0)continue
  const near=Math.max(P[k-3],P[k+3])-h
  const rim=Math.max(P[k-15],P[k+15])-h
  const basin=P[k-6]+P[k+6]-2*h
  light[a]*=1-.12*smooth((rim-1.5)/12)*(1-smooth(near/3))-.19*smooth(basin/5)
 }
 // Interpolate on the actual terrain triangle under a tree. The analytic
 // cliff height can miss a steep ledge by several metres between grid rows.
 function surfaceAt(x,z){
  const row=Math.floor(z*nz/size),q=z*nz/size-row,rowOffset=3*(nx+1)
  let col=0,hi=nx
  while(hi-col>1){
   const mid=(hi+col)>>1
   if(offsets[mid]<x)col=mid
   else hi=mid
  }
  const dx=offsets[hi]-offsets[col],u=(x-offsets[col])/dx
  const i=3*(row*(nx+1)+col)+1
  const a=P[i],b=P[i+3],c=P[i+rowOffset],d=P[i+rowOffset+3]
  return u+q<1?[a+(b-a)*u+(c-a)*q,Math.abs(a-b)/dx]:
    [d+(c-d)*(1-u)+(b-d)*(1-q),Math.abs(c-d)/dx]
 }
 chunk.surface=(x,z)=>surfaceAt(x,Math.max(0,Math.min(size-1e-7,z)))[0]
 for(let i=0;i<1460;i++){
  const z=rng()*size,s=start+z,side=rng()<.5?-1:1
  const x=side*(span(s)+rng()**1.9*86)
  const [h,steep]=surfaceAt(x,z)
  if(steep>1.78||h<.32||noise(.09*x,.053*s)+rng()*.47<.48)continue
  const y=2.2+rng()**1.3*(h<4?7:18)
  const species=rng()<.165?3:Math.floor(rng()*3)
  const w=.84+.46*rng(),lum=.82+.48*rng(),r=w*y*(species===3?.35:.245)
  if(Math.abs(x)-r<span(s)-2.2)continue
  // Leave the crown clear of the uphill wall on narrow ledges.
  if(surfaceAt(x+side*r*.74,z)[0]>h+y*.47)continue
  const foot=h-Math.min(.86,.084*y)
  const p=place(s,x)
  forest.push([p.x,foot,p.z-originZ,y,species,w,lum])
  if(h<23&&Math.abs(x)<span(s)+6)chunk.obstacles.push({x,y:foot+.51*y,z,rx:r,ry:.49*y,rz:r})
 }
 const geo=new T.DodecahedronGeometry(1,0)
 const verts=geo.attributes.position
 for(let i=0;i<verts.count;i++){
  const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i)
  verts.setXYZ(i,x+.11*Math.sin(y*5+z),y+.13*x+.12*Math.sin(z*9),z+.13*Math.sin(x*5-y))
 }
 geo.computeVertexNormals()
 for(let i=0;i<320;i++){
  const z=rng()*size,s=start+z,side=rng()<.5?-1:1
  const big=i<82
  const x=side*(span(s)+(big?3.7+9*rng():rng()*4-.81))
  const [h,steep]=surfaceAt(x,z)
  const r=big?1.9+2.6*rng():.24+rng()**2*1.74
  const a=(rng()-.5)*.32,b=rng()*6,c=(rng()-.5)*.21
  const ry=r*(big?1.5+2.35*rng():.4+.67*rng()),depth=r*(.71+.56*rng())
  const rx=Math.hypot(r*Math.cos(b),depth*Math.sin(b))+.4*Math.abs(c)*ry
  const rz=Math.hypot(r*Math.sin(b),depth*Math.cos(b))+.4*Math.abs(a)*ry
  if(!big&&steep>2.1||Math.abs(x)-rx-.57*rz<span(s)-2.3)continue
  const y=h-ry*(big?.26:.19)
  const p=place(s,x)
  obj.position.set(p.x,y,p.z-originZ)
  obj.rotation.set(a,b+p.yaw,c,'YXZ')
  obj.scale.set(r,ry,depth)
  obj.updateMatrix();rocks.push(obj.matrix.clone())
  if(r>.51&&y-ry<23)chunk.obstacles.push({x,y,z,rx,ry,rz})
 }
 const outcrops=new T.InstancedMesh(geo,basalt,rocks.length)
 rocks.forEach((m,i)=>outcrops.setMatrixAt(i,m))
 outcrops.computeBoundingBox()
 const [bed,sheet]=shoreline(P,light,F)
 // Land and water share positions but use different indices. Using all
 // vertices for the water bound would include the entire mountain range.
 const box=new T.Box3(),v=new T.Vector3()
 for(const index of sheet.index.array)box.expandByPoint(v.fromBufferAttribute(sheet.attributes.position,index))
 // Depth drives the wave shader but the water vertices are projected at y=0.
 box.min.y=box.max.y=0
 sheet.boundingBox=box
 sheet.boundingSphere=box.getBoundingSphere(new T.Sphere())
 bed.computeBoundingBox()
 chunk.bands=bankBands(bed)
 const lake=new T.Mesh(sheet,water)
 lake.renderOrder=1
 chunk.add(new T.Mesh(bed,ground),grove(forest,wood),outcrops,lake)
 return chunk
}
