import recording from '../../../public/audio/gorge/moonrun.mp3?inline'

// Cross the room tails in the decoded buffer, then loop inside the piece
// without another network request, timer or new audio context.
export function loopScore(ctx,buffer){
 const n=buffer.length, overlap=Math.round(buffer.sampleRate*.42)
 for(let c=0;c<buffer.numberOfChannels;c++){
  const samples=buffer.getChannelData(c)
  for(let i=0;i<overlap;i++){
   const blend=.5-.5*Math.cos(Math.PI*i/(overlap-1))
   samples[n-overlap+i]=samples[n-overlap+i]*(1-blend)+samples[i]*blend
  }
 }
 const track=ctx.createBufferSource()
 track.buffer=buffer;track.loop=true;track.loopStart=overlap/buffer.sampleRate
 const gain=ctx.createGain()
 gain.gain.value=0
 track.connect(gain);gain.connect(ctx.destination)
 track.start()
 return gain.gain
}
export function score(voice){
 let task,gain,previous,duckUntil=0,casts=0
 function update(f,active,gliding=false){
  const ctx=voice.context
  if(!ctx)return
  if(!task){
   task=fetch(recording).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
    .then(buffer=>{gain=loopScore(ctx,buffer)}).catch(error=>console.warn('Score unavailable',error))
  }
  if(!gain)return
  if(casts!==f.casts){casts=f.casts;duckUntil=ctx.currentTime+.9}
  const volume=!active||voice.muted?0:gliding?.32:ctx.currentTime<duckUntil||f.impact>.23?.22:.50
  if(volume===previous)return
  gain.setTargetAtTime(volume,ctx.currentTime,volume===0?.012:volume===.22?.044:.35)
  previous=volume
 }
 update.volume=()=>gain?.value
 return update
}
