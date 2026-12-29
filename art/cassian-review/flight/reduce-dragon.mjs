// Preserve the head and the UV seams while reducing the 800k triangle sculpt.
import {MeshoptSimplifier as meshopt} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFileSync} from 'node:fs'
const file=readFileSync('source/red-dragon.glb')
const length=file.readUInt32LE(12)
const {bufferViews}=JSON.parse(file.toString('utf8',20,20+length))
function data(i,Type){
 const view=bufferViews[i]
 return new Type(file.buffer,file.byteOffset+28+length+view.byteOffset,view.byteLength/4)
}
const vertices=data(3,Float32Array),triangles=data(4,Uint32Array)
const locked=new Uint8Array(vertices.length/8)
const features=new Float32Array(vertices.length)
for(let i=0;i<vertices.length;i+=8){
 const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
 const face=y>2.28&&z>.91
 if(face&&x*.874+z*.486>.545&&y<2.78)locked[i/8]=1
 features.set([vertices[i+3],vertices[i+4],vertices[i+5],vertices[i+6],vertices[i+7],
  face?x:0,face?y:0,face?z:0],i)
}
await meshopt.ready
const [index]=meshopt.simplifyWithAttributes(triangles,vertices,8,features,8,
 [.021,.021,.021,.13,.13,.9,.9,.9],locked,3*118000,.012,['RegularizeLight'])
process.stdout.write(Buffer.from(index.buffer,index.byteOffset,index.byteLength))
