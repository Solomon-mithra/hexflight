import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {pilot} from './demo.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true})
const url=pathToFileURL(resolve('../../index.html')).href
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-500))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const shot=async name=>{
  if(process.env.SHOTS)await page.screenshot({path:resolve(process.env.SHOTS,name+'.jpg'),quality:93})
 }
 const resize=async (width,height)=>{
  await page.setViewportSize({width,height})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 }
 const t=Date.now()
 const gameURL=url+'?test&lobby&seed=1625'
 await page.goto(gameURL)
 await page.waitForFunction(()=>window.flight,null,{timeout:60000})
 assert.equal(page.url(),gameURL,'The game must stay on index.html')
 console.log('Loaded in',Date.now()-t,'ms')
 await page.addScriptTag({content:'window.racePilot='+pilot.toString()})
 const state=()=>page.evaluate(()=>window.flight.info())
 const advance=(dt,input={})=>page.evaluate(([dt,input])=>window.flight.advance(dt,input),[dt,input])
 const box=selector=>page.locator(selector).boundingBox()
 for(const [w,h] of [[1280,720],[390,844],[844,390]]){
  await resize(w,h)
  const sub=await box('#crest small'),mark=await box('#crest canvas')
  assert(sub.y>=0&&sub.y+sub.height<=mark.y+1)
  assert.equal(await page.textContent('#crest small'),'STARFALL GORGE')
  await shot('menu'+w)
 }
 await resize(1280,720)
 await page.click('#launch')
 await advance(2.9)
 assert.equal((await state()).rank,7)
 const racing=await state()
 await page.keyboard.press('r')
 assert.equal((await state()).s,racing.s)
 await page.keyboard.press('p')
 await page.keyboard.press('r')
 assert((await state()).paused)
 assert.deepEqual(await page.locator('#pause button').allTextContents(),['Restart','Resume'])
 await page.click('#resume')
 assert(!(await state()).paused)
 for(const [w,h] of [[1280,720],[390,844],[844,390],[320,568],[679,805],[620,390],[621,720],[761,710],[866,700],[1024,768]]){
  await resize(w,h)
  const nav=await box('nav'),mark=await box('header b canvas'),strip=await box('#raceStrip')
  assert(mark.x>=0&&mark.x+mark.width<w/2)
  assert(nav.x>w/2&&nav.x+nav.width<=w)
  assert.equal(await page.locator('#totals').count(),0)
  assert(mark.width>=(w<=670||h<=510?98:130))
  assert(strip.x+strip.width<nav.x||strip.y>=nav.y+nav.height)
  assert(strip.x>mark.x+mark.width||strip.y>=mark.y+mark.height)
  assert(strip.x>=0&&strip.x+strip.width<=w)
  const spells=await box('#spells'),meters=await box('aside')
  const help=await box('#help')
  assert(help&&help.x>=0&&help.x+help.width<=w,'Control hints clipped at '+w)
  for(const panel of [meters,spells])assert(help.y+help.height+4<=panel.y||help.x+help.width+4<=panel.x,'Control hints overlap the HUD at '+w)
  assert.equal(await page.locator('#help span:visible').count(),4)
  assert(spells.x>=0&&spells.x+spells.width<=w,'Spell bar outside viewport at '+w)
  assert(spells.x+spells.width+4<=meters.x||spells.y+spells.height+4<=meters.y,'Spell bar over meters at '+w)
  await shot('start'+w)
 }
 await resize(1280,720)
 // Check all unobstructed dot centres and the occupied area of overlapping groups.
 async function verifyStrip(){
  const markers=await page.evaluate(()=>{
   const f=window.flight.info(),c=document.querySelector('#raceStrip canvas'),ctx=c.getContext('2d')
   const pos=s=>20+Math.round(Math.max(0,Math.min(1,(s-f.origin)/3200))*(c.width-40))
   const color=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data.slice(0,3)).map(n=>n.toString(16).padStart(2,'0')).join('')
   const positions=f.bots.map(b=>({x:pos(b.s),y:27+Math.round(Math.max(-2,Math.min(2,b.lane*.4))),color:b.color.slice(1)}))
   const dots=positions.map(({x,y,color:ink},i)=>{
    const visible=!positions.slice(i+1).some(b=>Math.hypot(b.x-x,b.y-y)<4)
    return !visible||color(x,y)===ink
   })
   const top=positions.map(({x,y})=>ctx.getImageData(x,y,1,1).data[3]===255)
   return [color(pos(f.s),22)==='ffce76',...dots,...top]
  })
  assert(markers.length===13&&markers.every(Boolean))
 }
 await verifyStrip()
 let warned=false
 for(let i=0;i<80;i++){
  await advance(.08,{fast:true})
  if(await page.isVisible('#signal[data-kind=incoming]')){
   const f=await state(),shotToPlayer=f.shots.find(q=>!q.to)
   assert(shotToPlayer)
   const name=f.bots[shotToPlayer.from-1].name
   assert((await page.textContent('#signal')).includes(name))
   warned=true
   await shot('incoming')
   if(f.charges)await page.keyboard.press('q')
   break
  }
 }
 assert(warned)
 // Fly through both orientations, including the seam into the next stretch.
 for(const target of [560,662,737,1390,2270,2970,3240]){
  const s=await page.evaluate(target=>{
   let f=window.flight.info()
   for(let i=0;i<1250&&f.s<target&&!f.finished;i++){
    const input=window.racePilot(f)
    if(f.shots.some(q=>!q.to)&&f.charges)input.cast='ward'
    window.flight.advance(.10,input)
    f=window.flight.info()
   }
   return {s:f.s,hits:f.hits,rank:f.rank,gates:f.gates,blocks:f.blocks}
  },target)
  console.log(s)
  assert(s.s>=target)
  const opacity=await page.locator('#help').evaluate(el=>Number(getComputedStyle(el).opacity))
  assert(opacity>=.45&&opacity<.8,'Control hints must stay visible throughout the race')
  await verifyStrip()
  await shot('bend'+target)
 }
 await advance(14)
 assert((await state()).finished)
 assert(await page.isVisible('#raceAction'))
 await shot('result')
 await page.keyboard.press('r')
 assert((await state()).finished)
 await page.click('#launch')
 await advance(2.9)
 const f=await state()
 assert(!f.finished&&f.rank===7&&f.origin>3280)
 await resize(320,568)
 await page.click('#toggle')
 const menu=await box('#pause')
 assert(menu.x>=0&&menu.x+menu.width<=320)
 await page.click('#restart')
 assert(!(await state()).paused&&(await state()).entry)
 await advance(2.9)
 assert.equal((await state()).origin,78)
 await resize(1280,720)
 // Old bookmarks must launch the same six-rival race.
 await page.goto(url+'?test&solo&seed=1625')
 await page.waitForFunction(()=>window.flight,null,{timeout:60000})
 assert.equal((await state()).bots.length,6)
 assert.equal((await state()).finishLine,3200)
 assert(await page.isVisible('#rival'))
 assert.equal(await page.title(),'Hexflight | 3D Broom Racing in Starfall Gorge')
 // Use the first gate charge to ward off the impact camera and clear the tree.
 await advance(1.15)
 await advance(.8,{y:1,cast:'ward'})
 await advance(1.05)
 const cameraYaw=()=>page.evaluate(()=>window.flight.cameraYaw())
 assert(Math.abs(await cameraYaw())<.001)
 await advance(1)
 const look=await cameraYaw()
 assert(look<-.02&&look>-.24,'Chase camera should ease into the curve')
 await advance(.6)
 const bend=await state()
 assert(bend.s>190&&bend.lane<0&&bend.steering===0&&bend.yaw<-.2)
 const lead=bend.yaw-await cameraYaw()
 assert(lead>.02&&lead<.24,'Camera should lead the assisted turn slightly')
 await shot('lookahead')
 assert.deepEqual(errors,[])
 console.log('Passed offline menu, desktop and mobile HUD, marker pixels, attack warning, turns, finish, replay and assisted flight and camera look-ahead.')
}finally{await browser.close()}
