import {build} from 'vite'
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const file=path=>resolve(import.meta.dirname,path)
const data=path=>readFileSync(file(path),'base64')
const entry='flight/app.mjs'
const [result]=await build({
 configFile:false, publicDir:false, logLevel:'warn',
 build:{lib:{entry:file(entry),formats:['iife'],name:'Hexflight'},write:false,minify:true}
})
const js=result.output.find(r=>r.type==='chunk').code
const html=readFileSync(file('flight.html'),'utf8')
const tag=`<script type="module" src="./${entry}"></script>`
if(!html.includes(tag))throw Error('Flight entry script missing')
const game=html.replace(tag,()=>`<script>
window.glenData="data:image/webp;base64,${data('glen.webp')}";
window.cassianData="${data('Cassian.glb')}";
window.dragonData="${data('Red-Dragon.glb')}";
window.facesData="data:image/webp;base64,${data('../../public/faces.webp')}";
${js.replaceAll('</script','<\\/script')}
</script>`)
writeFileSync(file('../../index.html'),game)
console.log('index.html',Math.ceil(game.length/1048576),'MiB')
if(process.argv.includes('--dist')){
 // Keep the hosted HTML readable before the 3D assets arrive. Relative URLs
 // let the same build run at the project subpath and in local preview.
 const dist=name=>file('../../dist/'+name)
 mkdirSync(dist(''),{recursive:true})
 for(const name of ['glen.webp','Cassian.glb','Red-Dragon.glb','hexflight-share.jpg']){
  copyFileSync(file(name),dist(name))
 }
 copyFileSync(file('../../public/faces.webp'),dist('faces.webp'))
 const site=html.replace('</head>',`<link rel="preload" href="./Cassian.glb" as="fetch" crossorigin>
<link rel="preload" href="./Red-Dragon.glb" as="fetch" crossorigin>
<style>#load{--landscape:url("./glen.webp")}</style>
</head>`).replace(tag,'<script defer src="./game.js"></script>')
 writeFileSync(dist('index.html'),site)
 writeFileSync(dist('game.js'),'window.facesData="./faces.webp";\n'+js)
 const [,canonical]=site.match(/<link rel="canonical" href="([^"]+)"/)
 writeFileSync(dist('sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${canonical}</loc></url>
</urlset>
`)
 console.log('dist/index.html',Math.ceil(Buffer.byteLength(site)/1024),'KiB')
}
