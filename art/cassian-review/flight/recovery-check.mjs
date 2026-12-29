// Render isolated contact sheets against Vite. Direction ±1 for hard hits,
// ±2 for glances, followed by orbit radians, frame width and sample times.
// node flight/recovery-check.mjs 1 .8 420 0 .25 .6 .95 1.3 1.55 1.8 2.15
import {chromium} from 'playwright-core'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>console.log(m.text().slice(-500)))
 await page.route('**/flight.html',r=>r.fulfill({contentType:'text/html',body:'<body/>'}))
 await page.goto('http://127.0.0.1:5173/art/cassian-review/flight.html')
 let data=await page.evaluate(async({frames,sign,angle,size})=>{
 const url=(await (await fetch('./flight/rider.mjs')).text()).match(/from "([^"]+three.js[^"]*)"/)[1]
 const T=await import(url)
 const {loadRider}=await import('./flight/rider.mjs'),{Flight}=await import('./flight/dynamics.mjs')
 const scene=new T.Scene(),gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 const hero=await loadRider(),f=new Flight()
 scene.add(hero.group)
 const light=new T.DirectionalLight(0xffddbb,3.2)
 light.position.set(2,3,-3)
 scene.add(light,new T.HemisphereLight(0xeefaff,0xccbbcc,2.15))
 scene.background=new T.Color(0x83a9b3)
 const cam=new T.OrthographicCamera(-1.36,1.36,1.48,-1.48,.02,12)
 gl.setSize(size,Math.round(size*1.088))
 const output=document.createElement('canvas')
 output.width=size*Math.min(4,frames.length);output.height=gl.domElement.height*Math.ceil(frames.length/4)
 const ctx=output.getContext('2d')
 frames.forEach((t,i)=>{
   Object.assign(f,{time:t,wave:16*t,hitTime:t,hardHit:Math.abs(sign)===1,kick:Math.sign(sign),lift:.42})
   hero.update(f)
   hero.group.position.set(0,0,0)
   cam.position.set(Math.sin(angle)*5,-.25,Math.cos(angle)*5)
   cam.lookAt(0,-.62,0)
   gl.render(scene,cam)
   ctx.drawImage(gl.domElement,i%4*size,Math.floor(i/4)*gl.domElement.height)
   console.log(t,JSON.stringify(hero.feet.map(v=>v.toArray().map(x=>x.toFixed(2)))))
 })
 return output.toDataURL('image/jpeg',.94).split(',')[1]
 },{frames:process.argv.slice(5).map(Number),sign:+process.argv[2],angle:+process.argv[3],size:+process.argv[4]})
 fs.writeFileSync('/tmp/recovery'+process.argv[2]+'_'+process.argv[3]+'.jpg',Buffer.from(data,'base64'))
}finally{await browser.close()}
