// Render both approaches in the self-contained game. MOVIE=1 also records
// the first pass at quarter speed and the water recovery at normal speed.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const movie=!!process.env.MOVIE
const file=resolve('../../index.html')
assert(readFileSync(file,'utf8').includes(readFileSync('Red-Dragon.glb').toString('base64')))
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
let ff
try{
 const page=await browser.newPage({viewport:{width:1440,height:810},offline:true})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.goto(pathToFileURL(file).href+'?test&seed=1625',{timeout:90000})
 await page.waitForFunction(()=>window.flight,null,{timeout:90000})
 const step=async (dt,x=0,capture=false)=>page.evaluate(([dt,x,capture])=>{
  const flight=window.flight
  flight.advance(dt,{x,y:1})
  const {dragon,dragonCount,dragonGrace,y,tris}=flight.info()
  const image=capture?document.getElementById('world').toDataURL('image/jpeg',.966).split(',')[1]:null
  return {dragon,dragonCount,dragonGrace,y,tris,image}
 },[dt,x,capture])
 for(const side of [-1,1]){
  const recording=movie&&side===-1
  if(side===1){
   await page.setViewportSize({width:420,height:850})
   await page.evaluate(()=>window.flight.reset())
  }
  await step(.2,-side*.29)
  let state=await step(1.9)
  assert(!state.dragon)
  if(recording){
   ff=spawn('ffmpeg',['-loglevel','error','-y','-framerate','30','-f','image2pipe','-c:v','mjpeg',
    '-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-threads','4',
    '-crf','16','-movflags','+faststart','Dragon-Flight.mp4'],{stdio:['pipe','inherit','inherit']})
  }
  const done=recording&&once(ff,'close')
  let sawAttack=false,sawStrike=false,sawSkim=false,frames=0
  while(frames++<320){
   const t=state.dragon?.time||0
   const dt=recording?(t>.22&&t<1.65?1/120:1/30):.1
   state=await step(dt,0,recording)
   if(recording){
    const jpg=Buffer.from(state.image,'base64')
    if(!ff.stdin.write(jpg))await once(ff.stdin,'drain')
    if(t>=1.35&&t<1.35+dt)writeFileSync('Dragon-Flight.jpg',jpg)
   }
   if(!state.dragon){
    if(state.dragonCount===1)break
    continue
   }
   assert.equal(state.dragon.side,side)
   assert(state.tris>0)
   if(state.dragon.time>.9&&!state.dragon.hit)sawAttack=true
   if(state.dragon.hit)sawStrike=true
   if(state.dragon.skim){
    assert.equal(state.y,1.04)
    sawSkim=true
   }
  }
  if(recording){
   ff.stdin.end()
   assert.equal((await done)[0],0)
  }
  assert(sawAttack&&sawStrike&&sawSkim&&state.dragonGrace>0)
  assert((await step(.46)).y>2)
  console.log({side,frames,sawAttack,sawStrike,sawSkim})
 }
 assert.deepEqual(errors,[])
}finally{
 if(ff&&ff.exitCode===null)ff.kill()
 await browser.close()
}
