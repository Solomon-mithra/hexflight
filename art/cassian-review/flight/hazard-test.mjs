import assert from 'node:assert/strict'
import {Group,MeshBasicMaterial} from 'three'
import {marker,strikes,span,contactWindow} from './course.mjs'
import {funnelLean,funnelRadius,stormRadius} from './hazards.mjs'
import {canopyLine,ceiling} from './dive.mjs'
import {obstacles} from './obstacles.mjs'

const weather=obstacles({},new MeshBasicMaterial())
for(const i of [3,7]){
 const m=marker(i),group=new Group(),rain=m.kind==='bolt'
 if(rain)weather.rain(group,m)
 else weather.tornado(group,m)({time:1},0)
 const shell=group.children.find(c=>c.geometry?.type==='CylinderGeometry')
 const p=shell.geometry.attributes.position
 let high=0
 for(let j=0;j<p.count;j++){
  const y=p.getY(j)
  high=Math.max(high,y)
  if(y>ceiling)continue
  const x=rain?0:m.side*funnelLean(y)
  const radius=rain?stormRadius(y):funnelRadius(y)
  assert(Math.abs(Math.hypot(p.getX(j)-x,p.getZ(j))-radius)<1e-5)
 }
 assert(high>ceiling)
}
for(let i=1;i<600;i+=2){
 const m=marker(i)
 if(!['bolt','tornado'].includes(m.kind))continue
 for(const y of [1,7,18,29,36,canopyLine-.01,canopyLine,ceiling]){
  const x=m.x+(m.kind==='bolt'?0:m.side*funnelLean(y))
  assert.equal(strikes(m,0,y,0),m.x===0)
  assert(strikes(m,x,y,0))
  assert(!strikes(m,x,y,contactWindow))
  assert(!strikes(m,-m.side*(span(m.s)-3),y,0))
 }
}
// Every race visits three well-separated columns for each storm. Verify
// the full shuffle from the player's moving launch position, and ensure
// the two hazard families do not always follow one another.
const orders={bolt:new Set(),tornado:new Set()}
for(let j=0;j<60;j++){
 const origin=j*68.731
 const columns={bolt:[],tornado:[]}
 for(let i=1;i<30;i+=2){
  const m=marker(i,origin)
  if(!columns[m.kind])continue
  assert.deepEqual(m,marker(i,origin))
  const column=Math.sign(m.x)
  assert.equal(m.x,column*.60*span(m.s))
  assert(strikes(m,m.x,7,0))
  assert(!strikes(m,-m.side*.60*span(m.s),7,0))
  columns[m.kind].push(column)
 }
 for(const [kind,row] of Object.entries(columns)){
  orders[kind].add(row.join(','))
  assert.deepEqual(row.sort((a,b)=>a-b),[-1,0,1])
 }
}
assert.equal(orders.bolt.size,6)
assert.equal(orders.tornado.size,6)
console.log('Storm geometry, 60 launch origins, all six column orders, contacts and bypass lanes passed.')
