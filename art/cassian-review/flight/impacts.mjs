// Render the tiny grains once. A whole shower of chips then costs one source
// during the race. Independent noise for each grain keeps the tail diffuse.
export function impacts(ctx){
 const rate=24000,tau=Math.PI*2
 let seed=9157
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 function render(duration,build){
  const buffer=ctx.createBuffer(1,Math.ceil(rate*duration),rate)
  const data=buffer.getChannelData(0)
  // Damped resonance or noise between two one-pole low-pass cutoffs.
  function grain(at,length,amp,from,to,noise=false,attack=.001){
   const start=Math.floor(at*rate),n=Math.min(data.length-start,Math.floor(length*rate))
   const rise=Math.round(rate*attack),decay=Math.exp(-7/Math.max(1,n-rise))
   let phase=0,lo=0,hi=0,gain=amp
   for(let i=0;i<n;i++){
    const v=1-i/n,f=to+(from-to)*v*v*v
    let sample
    if(noise){
     const k=Math.min(.94,tau*f/rate),x=2*rand()-1
     hi+=k*(x-hi);lo+=.14*k*(x-lo)
     sample=(hi-lo)/Math.sqrt(k)
    }else{
     phase+=tau*f/rate
     sample=Math.sin(phase)
    }
    if(i>rise)gain*=decay
    data[start+i]+=sample*gain*Math.min(1,i/rise)
   }
  }
  build(grain)
  let peak=0
  for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]))
  for(let i=0;i<data.length;i++)data[i]/=peak
  return buffer
 }
 const wood=render(.99,g=>{
  g(0,.26,.85,272,125)
  g(0,.11,1,6400,950,true)
  // Fibres let go in clusters, then the trunk swings down and lands.
  for(let i=0;i<19;i++){
   const t=.005+.24*rand()**2,f=380+rand()*1900
   g(t,.035+.09*rand(),.26,f*4,f,true)
   g(t,.054,.12,f,f*.82)
  }
  g(.084,.52,.21,494,112,true,.13)
  g(.32,.56,.59,123,46)
  g(.32,.65,.74,1100,150,true)
  for(let i=0;i<10;i++)g(.34+.47*rand(),.105,.15,3700,640,true)
 })
 const stone=render(1.28,g=>{
  g(0,.63,.93,138,39)
  g(0,.21,.85,3200,320,true)
  g(.026,1.24,.85,240,66,true,.043)
  // Large chunks hit first. Smaller, brighter grains roll away.
  for(let i=0;i<58;i++){
   const u=rand()**1.6,t=.01+u*.91,f=105+rand()*(480+u*1860)
   g(t,.18-.11*u,.36-.24*u,f*3,f,true)
   g(t,.16-.08*u,.17-.12*u,f,f*.94)
  }
 })
 const lightning=render(1.09,g=>{
  g(0,.14,1,8400,1820,true)
  g(0,.174,.39,2780,94)
  g(.012,.62,.87,161,43)
  g(.065,.99,.74,415,73,true,.052)
  // Repeat discharges, each with a short, descending electrical whine.
  for(let i=0;i<13;i++){
   const t=.023+rand()**2*.32
   g(t,.067,.45,7800,1800,true)
   g(t,.045,.17,1250+rand()*2300,365)
  }
 })
 return {wood,stone,lightning}
}
