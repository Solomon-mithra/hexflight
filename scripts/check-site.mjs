import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {preview} from 'vite'

const canonical='https://solomon-mithra.github.io/hexflight/'
const base=new URL(canonical).pathname
const local=process.argv[2]!=='--live'
const server=local?await preview({configFile:false,base,preview:{host:'127.0.0.1',port:5196}}):null
const url=local?server.resolvedUrls.local[0]:canonical
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 // Inspect the response as a crawler without JavaScript, then play the same URL.
 const staticPage=await browser.newPage({javaScriptEnabled:false})
 const response=await staticPage.goto(url)
 assert.equal(response.status(),200)
 assert.equal(response.url(),url)
 assert((await response.body()).length<65536)
 assert.match(await staticPage.title(),/Hexflight.*Broom Racing/)
 assert.match(await staticPage.textContent('h1'),/Hexflight/)
 const meta=key=>staticPage.locator('meta[name="'+key+'"],meta[property="'+key+'"]').getAttribute('content')
 assert.match(await meta('description'),/six rivals/)
 assert.doesNotMatch(await meta('robots'),/noindex|nofollow/)
 assert.equal(await staticPage.getAttribute('link[rel=canonical]','href'),canonical)
 assert.equal(await meta('og:url'),canonical)
 const schema=JSON.parse(await staticPage.textContent('script[type="application/ld+json"]'))
 assert.equal(schema['@type'],'VideoGame')
 assert.equal(schema.url,canonical)
 assert.equal(schema.image,canonical+'hexflight-share.jpg')
 assert.equal(await meta('og:image'),schema.image)
 assert.equal(await meta('twitter:image'),schema.image)
 const sitemap=await staticPage.request.get(url+'sitemap.xml')
 assert.equal(sitemap.status(),200)
 assert((await sitemap.text()).includes('<loc>'+canonical+'</loc>'))
 await staticPage.goto(url+'hexflight-share.jpg')
 assert.deepEqual(await staticPage.locator('img').evaluate(i=>[i.naturalWidth,i.naturalHeight]),[1200,630])
 await staticPage.close()
 console.log('Verified HTML, sitemap, structured data and share image at',url)

 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[],files=new Set()
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 page.on('response',r=>{
  if(!r.url().startsWith('http'))return
  if(!r.ok()||!r.url().startsWith(url))errors.push(r.status()+' '+r.url().slice(0,150))
  files.add(r.url().slice(url.length))
 })
 await page.goto(url,{timeout:120000})
 await page.waitForFunction(()=>window.flight||document.getElementById('load').textContent.includes('could not start'),null,{timeout:120000})
 assert.deepEqual(errors,[])
 assert(await page.evaluate(()=>!!window.flight),'Game failed to initialize')
 for(const file of ['game.js','Cassian.glb','Red-Dragon.glb','glen.webp','faces.webp'])assert(files.has(file),file)
 await page.click('#launch')
 await page.waitForFunction(()=>{
  const f=window.flight.info()
  return !f.ready&&!f.entry&&!f.cruising&&f.s>80
 },null,{timeout:90000})
 assert.equal(await page.evaluate(()=>window.flight.info().bots.length),6)
 await page.click('#toggle')
 await page.locator('#restart').waitFor({state:'visible'})
 assert.deepEqual(errors,[])
 console.log('Started a six-rival race, crossed the start line and opened the pause menu.')
}finally{
 await browser?.close()
 await server?.close()
}
