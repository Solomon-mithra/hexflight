import * as T from 'three'
import {point,span} from './route.mjs'

// Physical finish across the canyon at the same cross section as the timer.
export function finishLine(scene,length){
 const group=new T.Group(),x=span(length)-.24
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=128
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#16262b';ctx.fillRect(0,0,1024,128)
 ctx.fillStyle='#ffe4a8'
 for(let j=0;j<4;j++)for(let i=0;i<32;i++){
  if((i+j)%2&&(i<9||i>=23))ctx.fillRect(i*32,j*32,32,32)
 }
 ctx.fillRect(0,0,1024,4);ctx.fillRect(0,124,1024,4)
 ctx.textAlign='center';ctx.font='74px Georgia,serif';ctx.fillText('F I N I S H',512,89)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const banner=new T.Mesh(new T.PlaneGeometry(x*2,3.5),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
 banner.position.y=18.9
 group.add(banner)
 const gold=new T.MeshBasicMaterial({color:0xffcb79})
 for(const dir of [-1,1]){
  const post=new T.Mesh(new T.CylinderGeometry(.08,.16,21,12),gold)
  post.position.set(dir*x,10.5,0)
  group.add(post)
  for(let j=0;j<10;j++){
   const flag=new T.Mesh(new T.OctahedronGeometry(.32),gold)
   flag.position.set(dir*(x-.52),j*1.82+.7,0)
   flag.scale.y=1.84
   group.add(flag)
  }
 }
 group.visible=false
 scene.add(group)
 return f=>{
  const end=f.origin+length
  group.visible=!f.cruising&&end-f.s<235&&f.s-end<12
  if(!group.visible)return
  const p=point(end)
  group.position.set(p.x,0,p.z-point(f.s).z)
  group.rotation.y=p.yaw
  group.scale.x=(span(end)-.24)/x
 }
}
