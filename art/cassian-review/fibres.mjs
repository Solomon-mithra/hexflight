// Parametric fibre coverage for tapered hair bundles, stored as a glTF
// MASK material. Each tile contains locks and a finer scatter of flyaways.
import {deflateSync,crc32} from 'node:zlib'
import {writeFileSync} from 'node:fs'
const ww=2048, hh=1024
const raw=Buffer.alloc((ww*4+1)*hh)
let seed=49
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296}
const gauss=()=>rand()+rand()+rand()+rand()-2
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
for(let k=0;k<8;k++){
 for(let j=0;j<237;j++){
  const fine=j>=152
  const root=clamp(.5+gauss()*(fine?.32:.205))
  const tail=clamp(.5+(root-.5)*.8+gauss()*.081)
  const phase=rand()*6.28
  const tip=(fine?.89:.74)+rand()*(fine?.1:.24)
  const width=(fine?.9:1.2)+rand()*1.6
  const shade=(.35+.67*rand()**2)*(fine?1.18:1)
  const warm=rand()-.5
  const start=Math.floor((fine?.11:.05)*rand()*hh)
  const amp=(fine?14:6)*rand(),freq=rand()*5+6
  for(let y=start;y<hh*tip;y++){
   const t=y/hh,f=t/tip
   const pos=128+(root-.5)*(1-t)*250+(tail-.5)*250*t*(1-.66*smooth((t-.26)/.74))
       +amp*Math.sin(freq*t+phase)+6*Math.sin(6*t+k*1.56+root)+2*gauss()*.23
   const r=width*(.25+.75*smooth((1-f)*3))*.82
   const sh=shade*(.69+.25*smooth(t*5)+.11*Math.sin(t*17+phase)+.13*rand())
   for(let x=Math.max(3,Math.floor(pos-r));x<Math.min(252,pos+r+1);x++){
     const a=clamp(r+.5-Math.abs(x-pos))*smooth((y-start)/26)*smooth((1-f)*18)
     if(a<=0)continue
     let p=y*(ww*4+1)+(x+256*k)*4+1
     const s=sh*(1.12-.3*Math.abs(x-pos)/r)
     const q=raw[p+3]/255*(1-a)
     for(const b of [124+12*warm,81,56-7*warm]){
        raw[p]=Math.max(0,Math.min(255,Math.round((q*raw[p]+b*s*a)/(q+a))))
        p++
     }
     raw[p]=Math.round(255*(a+q))
   }
  }
 }
}
const int=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(v);return b}
const chunk=(name,data)=>{const bytes=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([int(data.length),bytes,int(crc32(bytes))])}
writeFileSync('source/curl-coverage.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([int(ww),int(hh),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))

