import {readFile} from 'node:fs/promises'

const source='/art/cassian-review/flight.html'

// Serve live modules at the game URL without parsing the embedded offline assets.
export default {
 publicDir:false,
 optimizeDeps:{entries:[source.slice(1)]},
 plugins:[{
  name:'hexflight-dev',
  apply:'serve',
  configureServer(server){
   server.middlewares.use(async(req,res,next)=>{
    const path=req.url.split('?')[0]
    if(path!=='/'&&path!=='/index.html')return next()
    try{
     const html=await readFile(new URL('.'+source,import.meta.url),'utf8')
     const page=await server.transformIndexHtml(source,html.replace('<head>','<head><base href="/art/cassian-review/">'))
     res.setHeader('Content-Type','text/html; charset=utf-8')
     res.end(page)
    }catch(error){next(error)}
   })
  }
 }]
}
