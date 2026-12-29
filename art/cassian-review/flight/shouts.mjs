import {effects} from './sound.mjs'
import bank from '../../../public/audio/combat/0.mp3?inline'
import cues from '../../../public/audio/combat/cues.json'

// Decode the existing male combat takes once, after a user gesture.
export function battleVoice(){
 let ctx,data,voice,last,fx,muted=false
 function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext()
   fx=effects(ctx)
   data=fetch(bank).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null)
  }
  if(!muted&&ctx.state==='suspended')ctx.resume()
 }
 function stop(){
  last=null
  if(voice){voice.stop();voice=null}
 }
 async function shout(name,number){
  unlock()
  stop()
  if(muted)return
  const id=last={},buffer=await data
  if(!buffer||last!==id)return
  const cue=cues[0][(name==='Aegoria'?8:0)+12*((number-1)%3)]
  voice=ctx.createBufferSource()
  voice.buffer=buffer
  const level=ctx.createGain()
  level.gain.value=.89
  voice.connect(level);level.connect(ctx.destination)
  voice.start(0,cue[0],cue[1])
 }
 function mute(){
  muted=!muted
  if(muted){stop();fx?.silence()}
  return muted
 }
 return {
  get context(){return ctx},
  get muted(){return muted},
  unlock,shout,mute,
  tick(f,pack){if(!muted)fx?.tick(f,ctx.currentTime,pack)},
  stop(){stop();fx?.silence()}
 }
}
