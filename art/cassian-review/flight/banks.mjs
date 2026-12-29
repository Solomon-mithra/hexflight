// Freestanding outcrops and shoreline stones. Local transforms use a
// fixed strip index so returning to the same river bend is deterministic.
import * as T from 'three'
import {river,width,height,noise,random} from './dynamics.mjs'
export const stoneVertex=`
 varying vec3 vw;
 varying vec3 normalWS;
 void main(){
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  vw=(modelMatrix*vec4(p,1.)).xyz;
  mat3 im=mat3(instanceMatrix);
  normalWS=normalize(im*(normal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]))));
  gl_Position=projectionMatrix*viewMatrix*vec4(vw,1.);
 }`
export const stoneFragment=`
 varying vec3 normalWS;
 void main(){
  if(reflecting&&vw.y<0.)discard;
  vec3 P=vec3(vw.xy,vw.z-travel);
  float stain=n(vec2(P.x+P.z,P.y)*2.);
  float damp=1.-smoothstep(.05,.62,P.y+.27*(stain-.5));
  vec3 lit=graniteFace(P,normalize(normalWS),9.,damp);
  gl_FragColor=vec4(fog(lit,vw-cameraPosition),1.);
 }`
export function boulders(id,size,material){
 const rng=random(id*9311+982714)
 const list=[]
 const obj=new T.Object3D()
 for(let i=0;i<70;i++){
  const z=rng()*size,s=id*size+z
  const x=river(s)+(rng()>.5?1:-1)*(width(s)+rng()*23-7)
  const y=height(x,s)
  if(y>5.7||y< -2.1)continue
  let scale=.13+Math.pow(rng(),2.9)*1.88
  for(let j=0;j<9;j++){
   const a=x+(rng()-.5)*scale*7,b=z+(rng()-.5)*scale*7
   let sy=height(a,id*size+b)
   const r=scale*(.45+.65*rng())/(1+.38*j)
   if(sy+r<-.12)continue
   obj.position.set(a,sy-r*.09,-b)
   obj.rotation.set(.5*rng(),rng()*6.28,.46*rng())
   obj.scale.set(r*(1+rng()),r*(.68+.33*rng()),r)
   obj.updateMatrix();list.push(obj.matrix.clone())
  }
 }
 // Wind-split basalt high on the slope adds broken ridgelines.
 for(let i=0;i<30;i++){
  const x=(rng()<.5?-1:1)*(225+390*rng())
  const z=size*rng(),s=id*size+z
  const h=height(x,s)
  if(h<70||noise(.018*x,.018*s)<.45)continue
  const r=7+25*rng()
  for(let j=0;j<5;j++){
    obj.rotation.set(.15*rng(),rng()*.44,-.12+.22*rng())
    obj.position.set(x+r*1.12*(rng()-.5),h-r*.58,-z+r*(rng()-.5))
    obj.scale.set(.56*r,.69*r+1.27*r*rng(),.7*r)
    obj.updateMatrix();list.push(obj.matrix.clone())
  }
 }
 const geo=new T.DodecahedronGeometry(1,0)
 const a=geo.getAttribute('position')
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
  a.setXYZ(i,x+.13*Math.sin(3*z+y),y*(1-.14*Math.sin(x*8+z))+.14*x,z+.11*Math.sin(x*9))
 }
 geo.computeVertexNormals()
 const mesh=new T.InstancedMesh(geo,material,list.length)
 list.forEach((m,i)=>mesh.setMatrixAt(i,m))
 mesh.computeBoundingSphere()
 return mesh
}
