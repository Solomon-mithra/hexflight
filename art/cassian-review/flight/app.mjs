import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {Flight,stepTime,clamp,mix,smooth,random} from './dynamics.mjs'
import {valley} from './valley.mjs'
import {motionTrace} from './trace.mjs'
import {pollen,fireflies} from './air.mjs'
import {cast,capacity} from './magic.mjs'
import {arcana} from './arcana.mjs'
import {battleVoice} from './shouts.mjs'
import {createPack} from './pack.mjs'
import {raceStrip} from './strip.mjs'
import {rivals} from './rivals.mjs'
import {score} from './score.mjs'
import {enterRace,flyIn,beginCruise,cruiseStep,cruiseDuration} from './entry.mjs'
import {regalia} from './regalia.mjs'
import {finishLine} from './finish.mjs'
import {dragonAttack} from './dragon.mjs'
import {loadRider} from './rider.mjs'
import {matchRiderLight} from './rider-light.mjs'

const $=id=>document.getElementById(id)
const canvas=$('world')
const landscape=window.glenData||'./glen.webp'
$('load').style.setProperty('--landscape','url("'+landscape+'")')
const params=new URLSearchParams(location.search)
const test=params.has('test')
const newField=(origin=0)=>createPack(test?Number(params.get('seed')||1625):Math.floor(Math.random()*4294967296),3200,origin)
let pack=newField(),ready=!test||params.has('lobby'),finished=false
document.body.classList.toggle('lobby',ready)
const lettering=regalia()
const f=new Flight(true)
if(!ready)f.finishLine=pack.end
if(ready){
 f.cruising=true
 f.speed=f.axial=16
 f.y=f.clearance=51
}
if(test)f.catchRandom=random(Number(params.get('seed')||1000))
function notifyRace(){
 const incoming=!f.dragon&&pack.incoming
 const attacker=incoming&&pack.bots[incoming.from-1]
 const warning=attacker?attacker.name+' attacks  ·  '+(f.ward?'Warded':f.charges&&f.cooldown<=0?'Dodge or ward':'Dodge'):''
 const el=$('signal'),text=warning||(f.dragon&&!f.dragon.hit?'Dragon above':f.eventTime>0?f.event:''),kind=incoming?'incoming':f.impact>0?'hit':'score'
 el.hidden=!text
 if(el.textContent!==text){el.textContent=text;el.dataset.kind=kind}
 $('impact').style.opacity=f.impact**2
 const stock=$('stock')
 if(stock.dataset.n!==String(f.charges)){
  stock.dataset.n=f.charges
  stock.setAttribute('aria-label',f.charges+' of '+capacity+' spell charges')
  Array.from(stock.children).forEach((item,i)=>{
   item.classList.toggle('lit',i<f.charges)
   item.style.transitionDelay=i<f.charges?'.04s':'0s'
  })
  $('spells').toggleAttribute('data-empty',!f.charges)
 }
 $('ward').classList.toggle('active',f.ward>0)
 $('strike').classList.toggle('active',!!f.shot)
 $('rival').classList.toggle('active',pack.shots.some(q=>!q.from))
}
const cameraNames=['Chase','Close chase','Side','Portrait']
// Some drivers defer compiling the pipeline until an actual draw, even
// after compileAsync. Exercise both the display and water reflection paths
// with one pixel behind the loading screen, including the hidden effects.
async function prepareGraphics(gl,scene,camera,hero,riders=[]){
 const mirror=new T.WebGLRenderTarget(1,1)
 const hidden=[],culled=[]
 scene.traverse(o=>{
  if(!o.visible){hidden.push(o);o.visible=true}
  if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
 })
 try{
  gl.setScissor(0,0,1,1)
  gl.setScissorTest(true)
  await gl.compileAsync(scene,camera)
  gl.render(scene,camera)
  // The first overtakes change the rival index buffers. Warm those too.
  if(riders.length){
   for(const rider of riders)rider.setDetail(false)
   gl.render(scene,camera)
   for(const rider of riders)rider.setDetail(true)
  }
  hero.group.visible=false
  gl.setRenderTarget(mirror)
  await gl.compileAsync(scene,camera)
  gl.render(scene,camera)
 }finally{
  gl.setRenderTarget(null)
  mirror.dispose()
  gl.setScissorTest(false)
  hero.group.visible=true
  for(const o of hidden)o.visible=false
  for(const o of culled)o.frustumCulled=true
 }
}
async function start(){
 const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:test})
 gl.outputColorSpace=T.SRGBColorSpace
 gl.toneMapping=T.ACESFilmicToneMapping
 gl.toneMappingExposure=.93
 const scene=new T.Scene()
 const camera=new T.PerspectiveCamera(47,1,.095,2200)
 const pm=new T.PMREMGenerator(gl)
 const env=new RoomEnvironment()
 scene.environment=pm.fromScene(env,.17).texture;scene.environmentIntensity=.34
 pm.dispose();env.dispose()
 const key=new T.DirectionalLight(0xffdaad,3.75)
 const rim=new T.DirectionalLight(0xffddae,1.68)
 const fill=new T.HemisphereLight(0xcfdff9,0x906448,.54)
 key.position.set(6.1,4.3,-3.8);rim.position.set(-2,3,4)
 scene.add(key,rim,fill)
 const [hero,glen,showPlace,dragon]=await Promise.all([loadRider(),new T.TextureLoader().loadAsync(landscape),lettering,dragonAttack(scene)])
 const valleyScene=valley(scene,glen,true)
 f.surface=valleyScene.contact
 const drawPack=await rivals(scene,hero,pack)
 hero.optimize()
 const finish=finishLine(scene,pack.length)
 const drawStrip=raceStrip()
 const magic=arcana(scene)
 const voice=battleVoice(),music=score(voice)
 const air=pollen(),sprites=fireflies()
 scene.add(sprites.dots)
 scene.add(hero.group,air.lines)
 const gradeNight=matchRiderLight(scene)
 const trace=motionTrace()
 hero.update(f)
 valleyScene.update(f,hero)
 valleyScene.prepare()
 dragon({dragon:{time:1.3,side:1},courseYaw:0},hero)
 await prepareGraphics(gl,scene,camera,hero,drawPack.riders)
 dragon(f,hero)
 valleyScene.update(f,hero)
 // The reflection and the display share a pose and world transforms.
 scene.matrixWorldAutoUpdate=false
 scene.onBeforeRender=(_,scene,view)=>drawPack.cull(view)
 const sunlight=new T.Color(0xffd59f),silver=new T.Color(0xabcff1)
 const backlight=new T.Color(0xffcb88),blue=new T.Color(0x8cc5eb)
 const skyFill=new T.Color(0xb4cbe0),slate=new T.Color(0x7695b9),gold=new T.Color(0xffba47)
 let lastResult=null,queuedStart=false
 const keys=new Set(),touch={x:0,y:0,fast:false}
 let cameraNum=0,orbit=0,elevation=0,magnify=1,paused=false,elapsed=0,stepBuffer=0,last=0
 let lastFrame=0,noticeTimer=0,drag=null,request=0,ratio
 const input=()=>({
   x:touch.x+Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),
   y:touch.y+Number(keys.has('ArrowUp')||keys.has('KeyW'))-Number(keys.has('ArrowDown')||keys.has('KeyS')),
   fast:keys.has('Space')||touch.fast,slow:keys.has('ShiftLeft')||keys.has('ShiftRight')
 })
 const p=new T.Vector3(),aim=new T.Vector3(),up=new T.Vector3(0,1,0)
 const render=dt=>{
  elapsed+=dt
  hero.update(f)
  valleyScene.update(f,hero)
  magic(f,hero)
  dragon(f,hero)
  const encounter=f.dragon?.time||0
  const approach=smooth(encounter/.42)*(1-smooth((encounter-1.45)/.38))
  const plunge=f.dragon?.balance||0
  const fire=smooth((encounter-1.09)/.36)*(1-smooth((encounter-1.45)/.44))
  const close=cameraNum===1,side=cameraNum===2,portrait=cameraNum===3
  const follow=hero.group.position
  const hang=f.hardHit?smooth((f.hitTime-.1)/.58)*(1-smooth((f.hitTime-1.53)/.8)):0
  const reveal=f.hardHit?smooth(f.hitTime/.65)*(1-smooth((f.hitTime-1.99)/.71)):0
  const frameDragon=smooth((1.04-camera.aspect)*1.53)*approach
  const intro=f.entry?f.entry.elapsed/f.entry.duration:ready?0:1
  const returning=f.outro?f.outro.elapsed/cruiseDuration:1
  const cameraBlend=finished?1-smooth(returning):smooth(intro*1.62)
  const pullback=smooth(intro*3.9)*(1-smooth((intro-.68)/.32))
  const titleYaw=-.015+.13*Math.sin(f.time*.153)+.41*Math.cos(f.time*.12)+f.yaw
  const chase=!portrait&&!side
  const followYaw=chase?f.courseYaw*.77+f.yaw*.23:f.yaw
  const yaw=mix(titleYaw,-.177*frameDragon*(f.dragon?.side||0)+(side?1.485:portrait?3.5:reveal?(f.fall?.primary===1?-1:1)*1.06*reveal:0)+orbit+followYaw,cameraBlend)
  const pitch=mix(.161+.078*Math.sin(f.time*.27),clamp((chase?-.21*approach+.61*plunge:0)+(portrait?.059:side?.079:mix(close?.231:.083,.025,hang))+elevation-f.pitch*(portrait?-.45:.34),-.59,1.18),cameraBlend)+.058*pullback
  const targetHeight=mix((close?.195:.018)-f.tuck*(close?.078:.038),-.89,hang)
  const scale=camera.aspect<1?Math.min(1.58,Math.pow(1/camera.aspect,.56)):1
  const dist=mix((4.37+.24*Math.cos(f.time*.31))*Math.max(1,.72/camera.aspect),(portrait?.996:mix(side?3.18:close?2.27:3.64,side?3.44:close?3.38:3.51,hang))*scale*magnify*(chase?1+approach*.27+plunge*.25:1),cameraBlend)+1.5*pullback*scale
  if(portrait)aim.copy(hero.focus)
  else aim.set(0,targetHeight,mix(side?-.055:close?-.115:.052,.19,hang))
  aim.applyQuaternion(hero.group.quaternion).add(follow)
  const lag=(side||portrait)?0:close?.095:.34
  p.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(aim)
  p.x-=Math.cos(f.courseYaw)*f.cameraX*lag
  p.z+=Math.sin(f.courseYaw)*f.cameraX*lag
  p.y-=f.cameraY*lag
  p.y=Math.max(.72,p.y)
  camera.position.copy(p)
  camera.up.copy(up)
  camera.lookAt(aim)
  camera.rotateZ(f.roll*(portrait?-.39:side?0:.16))
  camera.fov=mix(45,(chase?11*frameDragon:0)+(portrait?30:side?43:close?41:56)+(portrait||side?0:f.boost*(close?3:9)),cameraBlend)+6*pullback
  const h=innerHeight,w=innerWidth
  camera.setViewOffset(w,h,0,h*mix(-.055,portrait?0:side?-.018:close?-.035:-.075,cameraBlend),w,h)
  camera.updateProjectionMatrix()
  drawPack(f,pack,camera)
  finish(f)
  const night=valleyScene.night,flare=f.flare||0
  gradeNight.value=night
  rim.position.set(-2,3,4).applyAxisAngle(up,f.courseYaw)
  rim.intensity=mix(2.26,portrait?1.93:.82,cameraBlend)+night*1.93+flare*2.2
  rim.color.copy(backlight).lerp(blue,night).lerp(gold,flare)
  key.intensity=(portrait?2.32:3.75)*(1-night*.31)
  key.position.x=valleyScene.sun.x*13+1
  key.color.copy(sunlight).lerp(silver,night)
  if(fire){
   rim.color.set(0xff5214);rim.intensity+=fire*6
   key.color.set(0xffac47);key.intensity+=fire*4
  }
  fill.color.copy(skyFill).lerp(slate,night)
  scene.environmentIntensity=(portrait?.59:.38)*(1-.41*night)
  gl.toneMappingExposure=portrait?.86:.91
  air.lines.visible=false
  if(sprites)sprites.update(f,night)
  scene.updateMatrixWorld()
  valleyScene.reflect(gl,camera,hero.group)
  air.update(f,night);air.lines.visible=true
  gl.render(scene,camera)
  trace.draw(f)
  if(finished){
   $('crest').style.setProperty('--reveal',String(smooth((returning-.08)*3)))
   return
  }
  if(ready)return
  notifyRace()
  drawStrip(f,pack)
  const height=String(Math.round(f.clearance))
  const distance=(clamp(f.s-pack.origin,0,pack.length)/1000).toFixed(2)
  if($('height').textContent!==height)$('height').textContent=height
  if($('dist').textContent!==distance)$('dist').textContent=distance
 }
 function crossFinish(){
   const centis=Math.round(100*(f.time-f.startTime-(f.s-pack.end)/f.axial))
   const clock=Math.floor(centis/6000)+':'+String(Math.floor(centis/100)%60).padStart(2,'0')+'.'+String(centis%100).padStart(2,'0')
   lastResult={place:pack.rank(f),seconds:centis/100,gates:f.gates,hits:pack.landed,end:pack.end}
   showPlace(lastResult.place,clock)
   finished=true
   clearKeys();drag=null;trace.rate(false);trace.toggle(false)
   cameraNum=orbit=elevation=0;magnify=1
   voice.stop()
   pack.shots.length=0
   pack.incoming=null
   beginCruise(f)
   document.body.classList.remove('clean')
   document.body.classList.add('lobby','results')
   $('raceAction').hidden=true
 }
 const advance=(seconds,data)=>{
   stepBuffer+=seconds
   while(stepBuffer+1e-10>=stepTime){
    if(finished){
     cruiseStep(f,stepTime)
     stepBuffer-=stepTime
     if(!f.outro&&$('raceAction').hidden){
      if(queuedStart)beginFlyby()
      else $('raceAction').hidden=false
     }
     continue
    }
    if(ready){
     // A separate, unscored flight keeps hazards and rivals dormant.
     const t=f.time
     f.step({slow:true,x:.058*Math.sin(t*.56),y:.036*Math.cos(t*.61)},stepTime)
     stepBuffer-=stepTime
     continue
    }
    if(f.entry){
     flyIn(f,pack,stepTime)
     if(!f.entry)document.body.classList.remove('flyby')
     stepBuffer-=stepTime
     continue
    }
    f.step(data,stepTime,pack)
    pack.step(f,stepTime)
    trace.sample(f,data);stepBuffer-=stepTime
    if(f.s>=pack.end)crossFinish()
   }
 }
 // Adapt only after sustained slow frames. Keep the HUD, paused
 // inspection, and deterministic captures at their native resolution.
 let windowStart=0,samples=0,detail=1,peak=0
 const frameRate=document.createElement('span')
 frameRate.style.cssText='font-size:11px;color:#efd29c;font-variant-numeric:tabular-nums'
 $('slow').before(frameRate)
 function budget(now){
  if(!windowStart||!last){windowStart=now;samples=0;peak=0;return}
  peak=Math.max(peak,now-last)
  samples++
  if(now-windowStart<1500)return
  const ms=(now-windowStart)/samples
  frameRate.textContent=Math.round(1000/ms)+' fps'
  frameRate.title='Longest frame in this interval '+Math.round(peak)+' ms'
  peak=0
  const next=ms>26?Math.max(.72,detail-.14):ms<17.6?Math.min(1,detail+.07):detail
  if(next!==detail&&innerWidth*innerHeight*devicePixelRatio**2>1100000){
   detail=next;resize(false)
  }
  samples=0;windowStart=now
 }
 const tick=now=>{
   request=0
   if(paused||document.hidden)return
   budget(now)
   const raw=last?(now-last)/1000:0
   // Keep 100 ms display intervals in sync with the 120 Hz simulation.
   // Limit catch-up to 15 physics steps after a longer interruption.
   const dt=Math.min(raw,15*stepTime)*trace.scale
   last=now
   advance(dt,input())
   if(!ready)voice.tick(f,pack)
   music(f,!ready,finished)
   render(dt)
   lastFrame=now
   if(!request)request=requestAnimationFrame(tick)
 }
 function refresh(){if(paused||test||ready||finished)render(0)}
 let bufferWidth=0,bufferHeight=0
 function resize(redraw=true){
  const native=Math.min(1.6,devicePixelRatio,Math.sqrt(2440000/(innerWidth*innerHeight)))
  const scale=paused||cameraNum===3?1:detail
  const next=test?1:Math.min(native,Math.max(native*scale,Math.sqrt(980000/(innerWidth*innerHeight))))
  if(next!==ratio||bufferWidth!==innerWidth||bufferHeight!==innerHeight){
   ratio=next;bufferWidth=innerWidth;bufferHeight=innerHeight
   gl.setDrawingBufferSize(bufferWidth,bufferHeight,ratio)
   camera.aspect=bufferWidth/bufferHeight
  }
  if(redraw)refresh()
 }
 function clearKeys(){
   keys.clear();touch.x=touch.y=0;touch.fast=false
   $('stick').firstElementChild.style.transform=''
 }
 function pause(on){
   if(finished||ready)return
   $('raceAction').hidden=true
   paused=on;clearKeys()
   if(request)cancelAnimationFrame(request)
   request=0;last=0
   $('toggle').setAttribute('aria-label',on?'Resume':'Pause')
   $('toggle').querySelector('path').setAttribute('d',on?'M7 5L18 12 7 19Z':'M8 6V18M16 6V18')
   $('pause').hidden=!on
   if(on){music(f,false);voice.stop();document.body.classList.remove('clean')}
   resize()
   if(!on&&!test&&!ready)request=requestAnimationFrame(tick)
 }
 function announce(text){
   $('notice').textContent=text
   $('notice').style.opacity=1
   clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').style.opacity=0,1300)
 }
 function view(i){
   const portraitChanged=(i===3)!==(cameraNum===3)
   cameraNum=i
   orbit=elevation=0;magnify=1
   if(portraitChanged&&!test)resize();else refresh()
 }
 const cycle=()=>{view((cameraNum+1)%cameraNames.length);announce(cameraNames[cameraNum])}
 function reset(){
  voice.stop();trace.rate(false);f.reset()
  f.outro=null
  f.cruising=ready=finished=queuedStart=false
  document.body.classList.remove('lobby','flyby','results')
  stepBuffer=elapsed=0
  pack=newField()
  f.finishLine=pack.end
  $('raceAction').hidden=true
  $('toggle').hidden=false
  view(0)
 }
 function restart(){
  reset()
  f.cruising=true
  f.speed=f.axial=16
  f.y=f.clearance=51
  beginFlyby()
  pause(false)
 }
 function launch(){
  if(!(ready||finished)||paused)return
  voice.unlock()
  if(f.outro){queuedStart=true;return}
  beginFlyby()
 }
 function beginFlyby(){
  pack=enterRace(f,newField)
  ready=finished=queuedStart=false
  document.body.classList.remove('lobby','results')
  document.body.classList.add('flyby')
  $('raceAction').hidden=true
  $('launch').blur()
  if(test)render(0)
  if(!request&&!test)request=requestAnimationFrame(tick)
 }
 $('launch').onclick=launch
 const fullscreen=async()=>{
   if(document.fullscreenElement)await document.exitFullscreen()
   else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
 }
 function useSpell(type){
  if(paused||ready||finished||f.entry)return
  if(cast(f,type,pack))voice.shout(f.lastSpell,f.casts)
  refresh()
 }
 $('rival').onclick=()=>useSpell('rival')
 $('strike').onclick=()=>useSpell('strike')
 $('ward').onclick=()=>useSpell('ward')
 document.addEventListener('pointerdown',voice.unlock,{once:true})
 document.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey)return
   if(ready||finished){
    if(finished&&!e.repeat&&e.code==='KeyM')voice.mute()
    if(e.code==='Space'||e.code==='Enter'){
     e.preventDefault()
     if(!e.repeat){launch();keys.add(e.code)}
    }
    return
   }
   if(!/^(Arrow.*|Space|Key[ASDWCPHFITEQMX]|ShiftLeft|ShiftRight|Escape|Digit[1234])$/.test(e.code))return
   e.preventDefault()
   keys.add(e.code)
   if(e.repeat)return
   voice.unlock()
   switch(e.code){
    case 'KeyX':useSpell('rival');break
    case 'KeyM':announce(voice.mute()?'Sound off':'Sound on');break
    case 'KeyE':useSpell('strike');break
    case 'KeyQ':useSpell('ward');break
    case 'KeyC':cycle();break
    case 'KeyI':trace.toggle();refresh();break
    case 'KeyT':slowMotion();break
    case 'KeyF':fullscreen();break
    case 'KeyH':document.body.classList.toggle('clean');break
    case 'KeyP':case 'Escape':pause(!paused);break
    default:if(e.code.startsWith('Digit'))view(+e.code.at(-1)-1)
   }
 })
 document.addEventListener('keyup',e=>keys.delete(e.code))
 function slowMotion(){
   trace.rate()
   if(trace.scale!==1)trace.toggle(true)
   announce(trace.scale===1?'Normal speed':'Quarter speed')
   refresh()
 }
 $('slow').onclick=slowMotion
 $('toggle').onclick=()=>pause(!paused)
 $('restart').onclick=restart
 $('resume').onclick=()=>pause(false)
 $('full').onclick=fullscreen
 window.addEventListener('blur',clearKeys)
 window.addEventListener('resize',resize)
 document.addEventListener('visibilitychange',()=>{
   clearKeys()
   if(document.hidden){music(f,false);voice.stop();if(request)cancelAnimationFrame(request);request=0}
   else if(!paused&&!test){last=0;request=requestAnimationFrame(tick)}
 })
 canvas.onpointerdown=e=>{if(ready||finished)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
 canvas.onpointermove=e=>{
  if(!drag)return
  orbit-=(e.clientX-drag[0])*4.45/innerHeight
  elevation=clamp(elevation+(e.clientY-drag[1])*2.4/innerHeight,-.7,1.13)
  drag=[e.clientX,e.clientY]
  refresh()
 }
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>drag=null
 canvas.ondblclick=()=>{if(!ready&&!finished)view(cameraNum)}
 canvas.onwheel=e=>{
   e.preventDefault()
   if(ready||finished)return
   magnify=clamp(magnify*Math.exp(e.deltaY*.0016),cameraNum===3?.68:.66,1.9)
   refresh()
 }
 const stick=$('stick')
 function shift(e){
  const r=stick.getBoundingClientRect(),radius=r.width*.34
  let x=(e.clientX-r.left-r.width*.5)/radius,y=(e.clientY-r.top-r.height*.5)/radius
  const d=Math.max(1,Math.hypot(x,y))
  touch.x=x/d;touch.y=-y/d
  stick.firstElementChild.style.transform='translate('+touch.x*radius+'px,'+(-touch.y*radius)+'px)'
 }
 stick.onpointerdown=e=>{launch();stick.setPointerCapture(e.pointerId);shift(e)}
 stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))shift(e)}
 stick.onlostpointercapture=()=>{touch.x=touch.y=0;stick.firstElementChild.style.transform=''}
 $('fast').onpointerdown=e=>{launch();$('fast').setPointerCapture(e.pointerId);touch.fast=true}
 $('fast').onlostpointercapture=()=>{touch.fast=false}
 resize(false)
 $('raceAction').hidden=!ready
 render(0)
 if(!test)request=requestAnimationFrame(tick)
 $('load').hidden=true
 $('load').style.removeProperty('--landscape')
 const info=()=>({...f,audio:voice.context?.state,muted:voice.muted,score:music.volume(),ready,finished,lastResult,rank:finished?lastResult.place:pack.rank(f),visibleRivals:drawPack.riders.filter(r=>r.mount.visible).length,bots:pack.bots,shots:pack.shots,playerHits:pack.playerHits,landed:pack.landed,night:valleyScene.night,parts:valleyScene.count,mode:cameraNum,rate:trace.scale,paused,elapsed,frame:lastFrame,draws:gl.info.render.calls,tris:gl.info.render.triangles})
 window.flight={info}
 if(test)window.flight.inspect=(index,angle=.20,distance=.77,level=.542)=>{
   const {mount,rig}=drawPack.riders[index]
   const bot=pack.bots[index]
   drawPack.riders[index].draw(bot,f,camera,true)
   const anchor=new T.Vector3(0,level,level>.4?.53:.18)
   if(level>.4)anchor.applyMatrix4(rig.matrices[4])
   const model=mount.children[0]
   model.visible=true
   const studio=new T.Scene()
   const stand=mount.clone(false)
   stand.rotation.set(0,0,0)
   stand.position.setScalar(0)
   const hemi=new T.HemisphereLight(0xfff9f3,0xbdb3b3,1.45)
   const main=new T.DirectionalLight(0xffe3ca,2.6),edge=new T.DirectionalLight(0xffe0bc,3.2)
   main.position.set(4,5,-4);edge.position.set(-3,4,2)
   studio.background=new T.Color(0x26282d)
   studio.environment=scene.environment;studio.environmentIntensity=.36
   studio.add(hemi,main,edge,stand);stand.add(model)
   model.localToWorld(anchor)
   camera.position.set(Math.sin(angle)*distance,.04,-Math.cos(angle)*distance).add(anchor)
   camera.lookAt(anchor);camera.clearViewOffset();camera.fov=29;camera.updateProjectionMatrix()
   gl.render(studio,camera)
   mount.add(model)
  }
 if(test)Object.assign(window.flight,{view,advance:(dt,data=input())=>{advance(dt,data);render(dt)},reset,draw:()=>render(0),
  cameraYaw:()=>Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10])})
}
start().catch(e=>{console.error(e);$('load').textContent=test?e.stack:'Flight could not start. Enable WebGL 2 and reload.'})
