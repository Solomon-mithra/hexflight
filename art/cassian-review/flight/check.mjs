import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:+process.env.W||1100,height:+process.env.H||700}})
 page.on('pageerror',e=>console.error('page error',e.message.slice(-700)))
 page.on('console',m=>console.log(m.type(),m.text().slice(-800)))
 const url=process.env.LOCAL?pathToFileURL('../../index.html').href:'http://127.0.0.1:5173/'
 await page.goto(url+'?test')
 await page.waitForFunction(()=>window.flight,null,{timeout:20000})
 if(process.env.CLEAN)await page.keyboard.press('h')
 const shot=async(id)=>{
  const {s,x,y,roll,speed,parts,draws,tris}=await page.evaluate(()=>window.flight.info())
  console.log(id,Math.round(s),Math.floor(x),Math.floor(y),roll.toFixed(3),Math.round(speed),parts,draws,tris)
  await page.screenshot({path:'proof/'+(process.env.TAG||'sky')+id+'.jpg',quality:93})
 }
 await shot(0)
 for(const [id,dt,keys,camera,orbit,tilt=0,zoom=0] of JSON.parse(process.argv[2]||'[[1,1.1,{"x":1,"fast":true},0],[2,1,{"x":-1,"y":1},1],[3,0,{},2],[4,0,{},3],[5,8,{},0]]')){
  await page.evaluate(([dt,keys,c])=>{if(c!==null)window.flight.view(c);window.flight.advance(dt,keys)},[dt,keys,camera])
  if(orbit!=null){
   const {height:h,width:w}=page.viewportSize()
   await page.mouse.move(w/2,h/2)
   await page.mouse.down()
   await page.mouse.move(w/2-orbit*h/4.45,h/2+tilt*h/2.4)
   await page.mouse.up()
   if(zoom)await page.mouse.wheel(0,zoom)
   await page.waitForTimeout(70)
  }
  await shot(id)
 }
}finally{await browser.close()}
