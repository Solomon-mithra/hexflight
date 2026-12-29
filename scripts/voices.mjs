import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='public/audio/combat'
mkdirSync(dir,{recursive:true})
const input='audio-source/take2.mp3'
const raw=execFileSync('ffmpeg',['-loglevel','error','-i',input,'-ar','16000','-ac','1','-f','s16le','-'],{maxBuffer:10000000})
const audio=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2)
const spans=[]
for(let offset=0;offset<audio.length;offset+=160){
 let rms=0
 for(let j=offset;j<offset+160;j++)rms+=audio[j]**2
 if(Math.sqrt(rms/160)<440)continue
 const t=offset/16000,prev=spans.at(-1)
 if(!prev||t-prev[1]>.43)spans.push([t,t])
 else prev[1]=t
}
const cuts=spans.filter(([a,b])=>b-a>.23)
console.log(cuts.length,cuts.map(([a,b])=>a.toFixed(2)+'-'+b.toFixed(2)).join(' '))
if(cuts.length!==36)throw Error('Expected 36 voice cues')
let offset=0
const track=[],cues=[]
for(const [a,b] of cuts){
 const start=Math.floor(Math.max(0,a-.047)*16000),end=Math.min(Math.ceil((b+.13)*16000),audio.length)
 track.push(raw.subarray(start*2,end*2),Buffer.alloc(2*1600))
 cues.push([offset/16000,(end-start)/16000])
 offset+=end-start+1600
}
execFileSync('ffmpeg',['-y','-loglevel','error','-f','s16le','-ar','16000','-ac','1','-i','-','-af','highpass=f=95,equalizer=f=2500:t=q:w=1.7:g=3.6,acompressor=threshold=0.17:ratio=2:attack=8:release=55:makeup=1.5,alimiter=limit=0.92:latency=1','-ar','44100','-q:a','2',dir+'/0.mp3'],{input:Buffer.concat(track)})
writeFileSync(dir+'/cues.json',JSON.stringify([cues]))
