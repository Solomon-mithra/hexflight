import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({hasTouch:true,viewport:{width:900,height:560}})
 const errors=[]
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,240))})
 p.on('pageerror',e=>errors.push(e.message))
 const url=pathToFileURL('../../index.html').href
 await p.goto(url+'?test&seed=1625')
 await p.waitForFunction(()=>window.flight,null,{timeout:60000})
 // Exercise the same finish and replay transitions as a player.
 let final
 for(let i=0;i<8;i++){
  if(i)await p.click('#launch')
  final=await p.evaluate(()=>{
    window.flight.advance(180,{fast:true})
    return window.flight.info()
  })
  assert(final.finished&&final.lastResult.end>=(i+1)*3200)
  assert.equal(final.parts,23)
 }
 console.log('Finished 8 races with',final.parts,'active strips')
 await p.click('#launch')
 await p.evaluate(()=>window.flight.advance(12))
 await p.locator('#touch').waitFor({state:'visible'})
 const opacity=await p.locator('#touch').evaluate(async el=>{
  await Promise.all(el.getAnimations().map(animation=>animation.finished))
  return Number(getComputedStyle(el).opacity)
 })
 assert(opacity>=.5&&opacity<.9,'Touch controls should stay translucent during flight')
 await p.screenshot({path:'proof/long.jpg'})
 await p.setViewportSize({width:392,height:832})
 await p.evaluate(()=>window.flight.reset())
 await p.screenshot({path:'proof/touch.jpg'})
 const move=await p.locator('#stick').boundingBox()
 assert(move,'Touch controls must stay visible')
 await p.mouse.move(move.x+40,move.y+41)
 await p.mouse.down()
 await p.mouse.move(move.x+68,move.y+17)
 await p.evaluate(()=>window.flight.advance(.37))
 const flight=await p.evaluate(()=>window.flight.info())
 assert(flight.vx>0&&flight.vy>0)
 await p.mouse.up()
 await p.evaluate(()=>window.flight.advance(.45))
 assert.equal(await p.evaluate(()=>window.flight.info().steering),0)
 console.log('Stick',flight.vx,flight.vy)
 console.log('Errors:',errors);assert.equal(errors.length,0)
}finally{await browser.close()}
