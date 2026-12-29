import {pilot} from './demo.mjs'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const browser=await chromium.launch({channel:'chrome',headless:true})
const w=+process.env.W||1440,h=+process.env.H||810
const fps=30
// Silent viewport study for inspecting the flight rig. Keep the gameplay reel intact.
try{
 const page=await browser.newPage({viewport:{width:w,height:h}})
 page.on('pageerror',e=>console.error(e.message))
 page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(-300))})
 await page.goto(pathToFileURL('../../index.html').href+'?test&seed=1625')
 await page.waitForFunction(()=>window.flight,null,{timeout:25000})
 await page.addScriptTag({content:'window.racePilot='+pilot.toString()})
 const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-crf','16','-preset','fast','-movflags','+faststart','proof/viewport.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(ff,'close')
 for(let i=0;i<fps*35;i++){
  const t=i/fps
  const data=await page.evaluate(([input,mode,dt])=>{
    const f=window.flight
    if(f.info().mode!==mode)f.view(mode)
    if(!input)input=window.racePilot(f.info(),true)
    f.advance(dt,input)
    return document.getElementById('world').toDataURL('image/jpeg',.963).split(',')[1]
  },[null,0,1/fps])
  const frame=Buffer.from(data,'base64')
  if(i%30===0){console.log(t);writeFileSync('proof/race'+t+'.jpg',frame)}
  if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
 }
 console.log(await page.evaluate(()=>{const {gates,hits,avoided,distance}=window.flight.info();return {gates,hits,avoided,distance}}))
 ff.stdin.end()
 if((await done)[0]!==0)throw Error('Encoding failed')
}finally{await browser.close()}
