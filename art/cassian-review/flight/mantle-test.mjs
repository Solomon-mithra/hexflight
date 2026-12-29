import assert from 'node:assert/strict'
import {capeCloth,flightCape} from './cape.mjs'
import {createPose} from './pose.mjs'
import {collide} from './course.mjs'
import {Texture} from 'three'
import {Flight,random,stepTime} from './dynamics.mjs'

const panels=['yokePulse','backPulse','skirtPulse']
const f=new Flight(true)
for(const side of [-1,1]){
 f.reset()
 f.cruising=true
 // Reverse sharply. The shoulders should already have crossed back
 // while the trailing edge is still carried into the previous bend.
 for(let i=0;i<82;i++){
  f.step({x:i<55?side:-side,fast:true})
  if(i===54)assert(f.hem*side>.7)
 }
 assert(f.yokeWind*side<-.7&&f.fold*side<-.4&&f.hem*side>.35)
}

function run(input){
 f.reset()
 f.cruising=true
 const samples=[]
 for(let i=0;i<3000;i++){
  f.step(input)
  if(i>=120)samples.push(panels.map(name=>f[name]))
 }
 for(const row of samples)for(const load of row)assert(Math.abs(load)<2)
 // Cross-correlation measures actual transport through the springs.
 for(let i=0;i<2;i++){
  const lags=Array.from({length:40},(_,lag)=>samples.slice(0,-40)
   .reduce((sum,a,t)=>sum+a[i]*samples[t+lag][i+1],0))
  const delay=lags.indexOf(Math.max(...lags))*stepTime
  assert(delay>.03&&delay<.16)
 }
 return panels.map((_,i)=>Math.sqrt(samples.reduce((sum,row)=>sum+row[i]**2,0)/samples.length))
}
const idle=run({slow:true}),boost=run({fast:true})
for(let i=0;i<3;i++)assert(boost[i]>idle[i]*2)
f.reset()
for(const key of [...panels,'yokeWind'])assert.equal(Math.abs(f[key])+Math.abs(f[key+'Rate']),0)

// Check the solved geometry, including the portion that used to be
// rigidly skinned to the torso. Displacements are relative to the collar.
const cloth=capeCloth(),rig=createPose()
const {pos,nx,ny}=cloth
const at=(i,j)=>(j*(nx+1)+i)*3
const span=(a,b)=>Math.hypot(pos[a]-pos[b],pos[a+1]-pos[b+1],pos[a+2]-pos[b+2])
function tick(input,steps=2){
 for(let i=0;i<steps;i++)f.step(input)
 rig.update(f)
 cloth.update(f,rig)
 const pin=at(nx/2,0)
 assert.equal(Math.hypot(pos[pin],pos[pin+1],pos[pin+2]),0)
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const a=at(i,j)
  if(i)assert(span(a,a-3)<.088,'weft stretched across a joint')
  if(j)assert(span(a,at(i,j-1))<.088,'warp stretched along the back')
 }
}
f.cruising=true
const rows=[at(0,0),at(3,3),at(8,4),at(8,10),at(8,22)]
const low=rows.map(()=>Infinity),high=rows.map(()=>-Infinity)
// Sample the straight and the first full change of bank. The shoulder
// corners see almost no crosswind until the turn begins at 155 metres.
let maxBank=0
for(let frame=0;frame<900;frame++){
 tick({slow:true})
 if(frame<45)continue
 maxBank=Math.max(maxBank,Math.abs(f.roll))
 rows.forEach((a,i)=>{
  low[i]=Math.min(low[i],pos[a+1])
  high[i]=Math.max(high[i],pos[a+1])
 })
}
assert(f.s>236&&maxBank>.05,'cloth check did not reach the first bend')
for(let i=0;i<rows.length;i++)assert(high[i]-low[i]>.032,'cloth stuck at sample '+i)
const still=pos.slice()
cloth.update(f,rig)
assert.deepEqual(pos,still,'camera refresh advanced paused fabric')

f.reset()
f.cruising=true
for(let frame=0;frame<165;frame++){
 tick({x:frame<80?.8:-.8,fast:true})
 if(frame===88)assert(pos[at(8,7)]<0&&pos[at(8,22)]>.07,'trailing edge lost inertia')
 if(frame===120)assert(pos[at(8,22)]<-.12,'side wind did not reach hem')
}
f.catchRandom=random(7733)
for(const side of [1,-1]){
 f.reset()
 collide(f,'tree',side,true)
 for(let i=0;i<100;i++)tick({fast:true},4)
 assert(f.hitTime>2.8)
}
for(const id of [0,1,2,3,4,5,6]){
 const cape=flightCape(new Texture(),rig,id)
 cape.update(f)
 const {position,normal}=cape.mesh.geometry.attributes
 assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
 const version=position.version,shading=normal.array.slice()
 cape.update(f)
 assert.equal(position.version,version,'paused cloth requested a new upload')
 cape.mesh.geometry.computeVertexNormals()
 assert.deepEqual(normal.array,shading,'sheet normals changed the lighting')
 assert(cape.mesh.position.distanceTo(rig.focus)<.32)
 assert(Number.isFinite(cape.surface(.082,.2)))
}
// Keep the pose and steering springs identical. Only change the velocity
// or yaw. A travelling fabric pattern alone cannot satisfy these cases.
function measureAir(state){
 const flight=Object.assign(new Flight(),{speed:48},state)
 const sheet=capeCloth(),pose=createPose()
 pose.update(flight)
 let back=0,hem=0,twist=0,height=0
 const center=(j,k)=>{
  let sum=0
  for(let i=0;i<=nx;i++)sum+=sheet.pos[at(i,j)+k]
  return sum/(nx+1)
 }
 for(let frame=0;frame<135;frame++){
  flight.time=frame/60
  sheet.update(flight,pose)
  if(frame<55)continue
  back+=center(4,0)
  hem+=center(ny,0)
  height+=center(ny,1)
  twist+=sheet.pos[at(nx,ny)+1]-sheet.pos[at(0,ny)+1]
 }
 return {back:back/80,hem:hem/80,height:height/80,twist:twist/80}
}
for(const sign of [-1,1]){
 const vx=sign*14
 const side=measureAir({vx})
 assert(side.back*sign>.065&&side.hem*sign>.32,'side wind failed to sweep the upper back and hem')
 assert(side.twist*sign>.15,'the wrong edge lifted')
 assert(measureAir({yaw:.19*sign}).hem*sign>.18,'incident angle ignored')
 // Turning to face the direction of travel cancels lateral airflow.
 assert(Math.abs(measureAir({vx,axial:48,yaw:-Math.atan2(vx,48)}).hem)<.065)
}
assert(measureAir({speed:78}).height>measureAir({speed:16}).height+.23,'missing headwind lift')
assert(measureAir({vy:-10}).height>measureAir({vy:10}).height+.17,'vertical airflow ignored')
console.log('Passed relative airflow, edge lift, pressure travel, loose shoulders, collar contact, turn reversal, paused cloth, recovery and seven cape meshes.')
