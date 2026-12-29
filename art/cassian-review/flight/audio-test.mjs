import {chromium} from 'playwright-core'
import {build} from 'vite'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

// Render the same inline assets as the file:// build through Chrome Web Audio.
// No speakers, development server or hardware clock required.
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(['warning','error'].includes(e.type()))errors.push(e.text().slice(0,200))})
 for(const name of ['sound','score']){
  const [bundle]=await build({
   configFile:false,publicDir:false,logLevel:'warn',
   build:{lib:{entry:new URL('./'+name+'.mjs',import.meta.url).pathname,formats:['iife'],name},write:false}
  })
  await page.addScriptTag({content:bundle.output[0].code})
 }
 const result=await page.evaluate(async()=>{
  const rate=48000,ctx=new OfflineAudioContext(2,rate*62,rate)
  const f={speed:44,axial:44,s:10,lane:0,y:8,roll:0,boost:0,gates:0,charges:0,
   hits:0,rivalHits:0,casts:0,shattered:0,blocks:0,impact:0}
  const music=score.score({context:ctx,muted:false}),fx=sound.effects(ctx)
  music(f,false)
  await fx.ready
  for(let i=0;i<100&&music.volume()===undefined;i++)await new Promise(r=>setTimeout(r,20))
  if(music.volume()===undefined)throw Error('Missing score')
  music(f,true)
  const b={s:7,lane:4,y:8,axial:58},pack={bots:[b]}
  for(let i=0;i<20*60;i++){
   const t=i/60
   f.entry=t<2.85?{elapsed:t}:null
   f.boost=+(t>=3&&t<5);f.speed=44+34*f.boost
   f.roll=.3*Math.sin(1.7*t)
   if(t===4){f.gates++;f.chargePulse=.5;f.charges=1}
   if(t===5||t===7||t===9||t===11||t===13){
    f.hits++
    f.contactType=['tree','bolt','wall','boulder','tornado'][(t-5)/2]
    f.hardHit=t!==9
    f.kick=t%4===1?-1:1
   }
   if(t===14)f.casts++
   if(t===14.5)f.rivalHits++
   if(t>=15&&t<19)f.dragon={time:t-15,side:1}
   else f.dragon=null
   if(t>=18.3)f.y=1.05
   fx.tick(f,t,t>=4.5&&t<5?pack:null)
  }
  fx.silence(20)
  // Let the score play through the loop point following the mute check.
  const pause=ctx.suspend(20),resume=ctx.suspend(21)
  const render=ctx.startRendering()
  await pause
  music(f,false)
  await ctx.resume()
  await resume
  music(f,true)
  await ctx.resume()
  const wave=await render
  window.mix=wave
  const a=wave.getChannelData(0),b2=wave.getChannelData(1)
  let peak=0
  for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]),Math.abs(b2[i]))
  const rms=(start,end)=>Math.sqrt(a.subarray(rate*start,rate*end).reduce((sum,v)=>sum+v*v,0)/(rate*(end-start)))
  const levels=Array.from({length:20},(_,i)=>rms(i,i+1))
  return {peak,levels,mute:rms(20.25,20.95),loop:Array.from({length:8},(_,i)=>rms(55+i*.25,55+(i+1)*.25))}
 })
 console.log(result,errors)
 assert.deepEqual(errors,[])
 assert(result.peak<.97)
 assert(result.mute<.0001)
 assert(result.levels.every(v=>v>.005))
 assert(result.loop.every(v=>v>.008&&v<.12))
 if(process.env.MIX){
  const data=await page.evaluate(()=>{
   const a=mix.getChannelData(0),b=mix.getChannelData(1)
   const bytes=new Uint8Array(Int16Array.from(a,(x,i)=>(x+b[i])*16383).buffer)
   let s=''
   for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return btoa(s)
  })
  writeFileSync(process.env.MIX,Buffer.from(data,'base64'))
 }
}finally{await browser.close()}
