// Run a repeatable, full-resolution chase in Chrome. Advance the simulation
// by the same amount per draw. Measure real time between animation frames.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const url=pathToFileURL(resolve(process.argv[2]||'../../index.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))})
 const start=Date.now()
 await page.goto(url+'?test&lobby&seed=1625')
 await page.waitForFunction(()=>window.flight,null,{timeout:60000})
 console.log('Loaded in',Date.now()-start,'ms')
 await page.keyboard.press('Space')
 const frames=await page.evaluate(async step=>{
  const rows=[]
  const next=()=>new Promise(r=>requestAnimationFrame(r))
  let last=await next()
  for(let i=0;i*step<150;i++){
   const t=performance.now()
   const {s,origin,finished,draws,tris,visibleRivals}=window.flight.info()
   if(finished)break
   window.flight.advance(step,{fast:true})
   const cost=performance.now()-t
   const now=await next()
   rows.push({s:Math.round(s-origin),ms:now-last,cost,draws,tris,visibleRivals})
   last=now
  }
  if(!window.flight.info().finished)throw Error('Benchmark did not reach the finish')
  return rows
 },Number(process.env.STEP||.1))
 assert.deepEqual(errors,[])
 const race=frames.filter(f=>f.s>=0)
 const summary=key=>{
  const sorted=race.map(f=>f[key]).sort((a,b)=>a-b)
  return [50,95,99,100].map(q=>Number(sorted[Math.ceil(sorted.length*q/100)-1].toFixed(1)))
 }
 console.log({samples:race.length,metres:race.at(-1).s,fps:Math.round(1000*race.length/race.reduce((a,f)=>a+f.ms,0)),frameMs:summary('ms'),submitMs:summary('cost'),draws:summary('draws'),triangles:summary('tris'),latePer1000:Math.round(1000*race.filter(f=>f.ms>35).length/race.length)})
 console.table(race.slice().sort((a,b)=>b.ms-a.ms).slice(0,5))
 if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(frames))
}finally{await browser.close()}
