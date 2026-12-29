// All source art is generated locally, without network requests.
// Run from the project root with node scripts/world-materials.mjs.
import { chromium } from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const page=await browser.newPage()
await page.exposeFunction('save',async(name,uri)=>{
  const bytes=Buffer.from(uri.split(',')[1],'base64')
  await writeFile('public/world/'+name,bytes)
  console.log(name,bytes.length)
})
await page.evaluate(async()=>{
  let seed=51685
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const w=1024
  const make=(width=w,height=w)=>{
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    return canvas.getContext('2d')
  }
  function periodicNoise(freq){
    const hash=Float32Array.from({length:freq*freq},()=>rand()-.5)
    const ease=x=>x*x*(3-2*x)
    const result=new Float32Array(w*w)
    for(let y=0;y<w;y++){
      const b=y*freq/w,j=Math.floor(b),v=ease(b-j)
      for(let x=0;x<w;x++){
        const a=x*freq/w,i=Math.floor(a),u=ease(a-i),k=(j+1)%freq
        result[y*w+x]=(1-v)*(hash[j*freq+i]*(1-u)+hash[j*freq+(i+1)%freq]*u)+v*(hash[k*freq+i]*(1-u)+hash[k*freq+(i+1)%freq]*u)
      }
    }
    return result
  }
  const fields=[4,11,22,45,90,181,370,769].map(periodicNoise)
  const grains=Float32Array.from({length:w*w},()=>rand()-.5)
  const stone=make(),walls=stone.createImageData(w,w)
  const ridge=make(),rock=ridge.createImageData(w,w)
  const slate=make(),roof=slate.createImageData(w,w)
  const table=Array.from({length:65536},rand)
  const hash=(x,y)=>table[(x*1037+y*107)&65535]
  for(let y=0;y<w;y++){
    for(let x=0;x<w;x++){
      const i=y*w+x,t=i*4
      const a=fields[0][i],b=fields[1][i],c=fields[2][i],d=fields[3][i],e=fields[4][i],f=fields[5][i],g=fields[6][i],h=fields[7][i],r=grains[i]
      const grain=r*26+h*31+g*23+f*19+e*16
      const mineral=a*32+b*27+c*19+d*17+grain
      const seam=Math.abs(Math.sin(a*5.+b*1.4+c*.67+d*.54+e*.31+f*.14+g*.11))
      const vein=seam<.065?(-58+seam*885):0
      function brick(cols,rows){
        const scale=w/cols, ht=w/rows
        const yy=y+g*.85+f*1.23+e*1.56+b*1.68
        const j=Math.floor(yy/ht),row=(j+rows)%rows
        const xx=x+h*.85+e*1.78+d*2.32+scale*hash(10,row)
        const col=Math.floor(xx/scale)
        const shift=k=>scale*(.5+hash((k+cols)%cols,row)*.53)
        const start=xx-col*scale<shift(col)?col-1:col
        const u=xx-start*scale-shift(start),v=yy-j*ht
        const du=scale+shift(start+1)-shift(start)-u,dv=ht-v
        const delta=Math.min(u,v,du,dv)
        const chamfer=Math.min(u,v)<Math.min(du,dv)?1:-1
        const width=1.15+Math.max(.0,f+h+r)*1.49
        const val=hash((start+cols)%cols,row)
        const colShade=delta<width?51+grain:147+(val-.5)*47+mineral+vein*.6
          +chamfer*(delta<width+1.8?43:17*Math.exp(-(delta-width)/5))-41*Math.exp(-(delta-width)/2)
        return colShade
      }
      const s=brick(9,19)
      const stain=Math.max(0,a+b+c*.5-.17)*39
      walls.data.set([s+3,s+1,s-4-stain,255],t)
      const crag=131+mineral+vein+a*64+b*35+c*32+g*12-Math.abs(d)*31
      rock.data.set([crag-5,crag+stain*.38,crag-2-stain*.62,255],t)
      const sy=y+d*1.25+h*.81,row=Math.floor(sy/32)
      const sx=x+32*(row%2)+h*.87
      const tile=hash(Math.floor(sx/64)%16,(row+32)%32)
      const shingle=129+mineral*.35+tile*39-42*Math.exp(-(sy-row*32)/8)-(sx%64<2?48:0)+(sy-row*32>30?36:0)
      roof.data.set([shingle-8,shingle,shingle+10,255],t)
    }
  }
  for(const [name,ctx,data] of [['stone',stone,walls],['crag',ridge,rock],['slate',slate,roof]]){
    ctx.putImageData(data,0,0)
    await window.save(name+'.webp',ctx.canvas.toDataURL('image/webp',.9))
  }
})
}finally{await browser.close()}
