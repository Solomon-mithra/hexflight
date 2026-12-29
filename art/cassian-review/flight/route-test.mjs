import assert from 'node:assert/strict'
import {MeshBasicMaterial,Vector3} from 'three'
import {point,curvature,yawAt,span,routeLength} from './route.mjs'
import {ravine} from './ravine.mjs'

const angles=[[595,762],[1310,1474],[2195,2362],[2910,3074]].map(([a,b])=>
 Math.round(Math.abs(yawAt(a)-yawAt(b))*180/Math.PI))
assert(angles.every(x=>x>=150&&x<=175))
let width=0,minRadius=Infinity
for(let s=0;s<routeLength;s++){
 const half=span(s),a=point(s,-half),b=point(s,half),p=point(s),q=point(s+1)
 width+=Math.hypot(a.x-b.x,a.z-b.z)/routeLength
 assert(half>13.5)
 assert(Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-1)<.0001)
 assert(q.z<p.z)
 assert(Math.abs(Math.hypot(b.x-p.x,b.z-p.z)-half)<1e-7)
 assert(Math.abs((b.x-p.x)*Math.sin(p.yaw)+(b.z-p.z)*Math.cos(p.yaw))<1e-7)
 minRadius=Math.min(minRadius,1/Math.abs(curvature(s)))
}
assert(width>38&&width<40&&minRadius>50)
assert(Math.abs(point(-1).x-point(routeLength-1).x)<1e-7)

// Validate both sides of every rendered triangle across all 25 strips.
// No fold-over at the apex, holes at the shore or seams on a second run.
const size=128,material=new MeshBasicMaterial()
let last,first,triangles=0
for(let i=0;i<routeLength/size;i++){
 const part=ravine(i,size,material,material,material,material)
 const [land,trees,,lake]=part.children
 const p=land.geometry.attributes.position
 const vertex=new Vector3(),indices=land.geometry.index.array
 let start=0
 for(const band of part.bands){
  assert.equal(band.start,start)
  assert.equal(band.end%3,0)
  for(let k=start;k<band.end;k++)assert(band.box.containsPoint(vertex.fromBufferAttribute(p,indices[k])))
  start=band.end
 }
 assert.equal(start,indices.length)
 const row=j=>Array.from({length:121},(_,k)=>{
  const idx=j*121+k
  return [p.getX(idx),p.getY(idx),p.getZ(idx)+point(i*size).z]
 })
 const match=(a,b)=>a.forEach((v,k)=>v.forEach((n,j)=>assert(Math.abs(n-b[k][j])<.0001)))
 if(last)match(row(0),last)
 else first=row(0)
 last=row(64)
 if(i===routeLength/size-1){
  for(const v of last)v[2]-=point(routeLength).z
  match(first,last)
 }
 for(const mesh of [land,lake]){
  const index=mesh.geometry.index.array
  for(let k=0;k<index.length;k+=3){
   const a=index[k],b=index[k+1],c=index[k+2]
   const area=(p.getX(c)-p.getX(a))*(p.getZ(b)-p.getZ(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))
   assert(area>=-1e-5,'inverted face '+i+' '+k+' area '+area)
   triangles++
  }
 }
 assert(trees.geometry.boundingSphere.radius>0&&lake.geometry.boundingSphere.radius>0)
}
console.log({hairpins:angles,meanWidth:width.toFixed(1),minRadius:minRadius.toFixed(1),triangles})
