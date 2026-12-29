import fraktur from '@fontsource/unifrakturmaguntia/files/unifrakturmaguntia-latin-400-normal.woff2?inline'
import cinzel from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff2?inline'

import frakturLicense from '@fontsource/unifrakturmaguntia/LICENSE?raw'
import cinzelLicense from '@fontsource/cinzel/LICENSE?raw'

function surface(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w
 canvas.height=h
 return canvas.getContext('2d')
}

// A reusable layer of pitting, hammer marks and weathering on exposed metal.
function patina(){
 const c=surface(256,256)
 let seed=117
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 for(let i=0;i<120;i++){
  const x=rand()*256,y=rand()*256,r=rand()*13
  for(let j=0;j<95;j++){
   c.fillStyle=j%3?'#7d3418a1':'#ba6532ab'
   c.fillRect(x+(rand()-rand())*r,y+(rand()-rand())*r,rand()*3,rand()*2)
  }
 }
 for(let i=0;i<23000;i++){
  c.fillStyle=i%2?'#fff5db50':'#09060759'
  c.fillRect(rand()*256,rand()*256,i%11?1:rand()*12,1)
 }
 return c.canvas
}
function gradient(c,y,height,stops){
 const g=c.createLinearGradient(0,y,0,y+height)
 for(const [at,color] of stops)g.addColorStop(at,color)
 return g
}
const chrome=[[0,'#ffedcb'],[.11,'#788395'],[.3,'#dfe5e6'],[.45,'#fffbf1'],[.5,'#848e98'],[.54,'#52596a'],[.7,'#b3c2ce'],[.83,'#f4e8d6'],[1,'#785b46']]

// Work at a fixed resolution once, independent of animation and viewport changes.
function lettering(word,font,grain,bevel){
 const ruler=surface(1,1)
 ruler.font=font
 const m=ruler.measureText(word)
 const pad=bevel*4,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
 const x=pad+m.actualBoundingBoxLeft,y=pad+m.actualBoundingBoxAscent
 // The historical Fraktur x resembles a modern r. Give the mark its own
 // crossed strokes and cut their outline from the same metal as the type.
 const mark=word==='Hexflight'
 const left=ruler.measureText('He').width
 const right=m.width-ruler.measureText('flight').width
 const gap=mark?32:0
 const cross=new Path2D(),initial=new Path2D()
 const cap=ruler.measureText('H')
 if(mark){
  // The font's looped H reads like a lower-case h at chase-view size.
  // Two full-height stems and an unbroken crossbar keep the capital legible.
  const capital=new Path2D(`
   M 1 17 Q 13 -1 24 1 L 37 9 L 32 16 L 32 47
   Q 47 40 66 43 L 66 21 Q 65 15 59 14 L 75 0
   Q 83 7 96 4 Q 94 11 84 17 L 84 83 Q 89 91 100 85
   L 99 89 L 84 103 Q 74 102 63 94 L 66 88 L 66 56
   Q 49 53 32 61 L 32 85 Q 35 91 43 90 L 28 103
   Q 18 96 1 100 L 1 97 Q 10 93 14 86 L 14 22
   Q 14 12 1 19 Z`)
  initial.addPath(capital,new DOMMatrix().translate(3,-cap.actualBoundingBoxAscent).scale((cap.width-9)/100,cap.actualBoundingBoxAscent/100))
  const glyph=new Path2D('M3 18 L22 0 Q33 4 40 18 L54 41 L70 20 Q73 9 86 0 L98 12 Q85 23 77 22 L59 49 L79 76 Q87 84 97 78 L98 81 L79 100 Q69 98 60 84 L45 60 L26 87 L14 101 L1 90 Q9 78 21 77 L40 52 L21 24 Q14 15 3 21 Z')
  const ascent=ruler.measureText('e').actualBoundingBoxAscent
  cross.addPath(glyph,new DOMMatrix().translate(left+3,-ascent).scale((right+gap-left-6)/100,ascent/100))
 }
 function imprint(ctx,dx,dy,method){
  ctx.save()
  ctx.translate(x+dx,y+dy)
  if(mark){
   ctx[method](initial)
   ctx[method+'Text']('e',cap.width,0)
   ctx[method](cross)
   ctx[method+'Text']('flight',right+gap,0)
  }else ctx[method+'Text'](word,0,0)
  ctx.restore()
 }
 const c=surface(Math.ceil(x+m.actualBoundingBoxRight+pad+gap),Math.ceil(h+2*pad))
 c.font=font
 c.lineJoin='round'
 // Draw in baseline coordinates so the reflection crosses the letter faces.
 c.fillStyle=gradient(c,pad-y,h,chrome)
 imprint(c,0,0,'fill')
 c.globalCompositeOperation='source-atop'
 c.globalAlpha=.73
 c.fillStyle=c.createPattern(grain,'repeat')
 c.fillRect(0,0,c.canvas.width,c.canvas.height)
 c.globalAlpha=1
 // Cut two opposing facets into the face using the glyph silhouette.
 for(const dir of [-1,1]){
  const edge=surface(c.canvas.width,c.canvas.height)
  edge.fillStyle=dir===1?'#fff8d7':'#453026'
  edge.fillRect(0,0,edge.canvas.width,edge.canvas.height)
  edge.globalCompositeOperation='destination-out'
  edge.font=font
  imprint(edge,dir*bevel*.62,dir*bevel,'fill')
  c.drawImage(edge.canvas,0,0)
 }
 c.globalCompositeOperation='destination-over'
 for(const [offset,width,color] of [[0,.72,'#2a2423'],[.3,1.1,'#b98853'],[1,1.6,'#382a24'],[1.6,1.8,'#130f10']]){
  c.strokeStyle=color
  c.lineWidth=width*bevel
  imprint(c,0,offset*bevel,'stroke')
 }
 return c.canvas
}

function plate(grain,replay=false){
 const c=surface(960,288)
 c.scale(3,3)
 const rim=new Path2D('M2 48 L19 33 19 21 34 21 46 10 H144 L160 4 176 10 H274 L286 21 H301 V33 L318 48 301 63 V75 H286 L274 86 H176 L160 92 144 86 H46 L34 75 H19 V63Z')
 c.lineJoin='round'
 c.clip(rim)
 c.fillStyle=gradient(c,10,76,[[0,'#86654b'],[.09,'#373b40'],[.48,'#202328'],[.51,'#141619'],[.92,'#363333'],[1,'#100c0b']])
 c.fill(rim)
 for(const [width,color] of [[22,'#15100f'],[19,gradient(c,6,82,chrome)],[16,'#382621'],[14,gradient(c,0,96,chrome)],[8,'#2c2422'],[6,'#cca677'],[4,'#141011']]){
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke(rim)
 }
 // Paired spearheads, chased filigree and a faceted copper stud.
 for(let i=0;i<2;i++){
  c.fillStyle=gradient(c,26,44,chrome)
  c.fill(new Path2D('M19 48 38 38 55 46 89 48 55 50 38 58 Z M42 32 Q60 15 90 28 Q64 22 53 33 L78 40 58 38Z M42 64 Q60 81 90 68 Q64 74 53 63 L78 56 58 58Z'))
  c.fillStyle='#261916'
  c.fill(new Path2D('M24 48 38 40 52 48 38 56 Z'))
  c.fillStyle='#be6937'
  c.fill(new Path2D('M28 48 38 43 48 48 38 53 Z'))
  c.fillStyle='#ffe5aa'
  c.fill(new Path2D('M28 48 38 43 48 48 38 46 Z'))
  c.translate(320,0)
  c.scale(-1,1)
 }
 c.resetTransform()
 c.globalAlpha=.43
 c.fillStyle=c.createPattern(grain,'repeat')
 c.fillRect(0,0,960,288)
 c.globalAlpha=1
 const play=replay?lettering('Restart','700 94px Royal, Georgia',grain,2.6):lettering('Play','700 133px Royal, Georgia',grain,3)
 c.drawImage(play,(960-play.width)/2,(288-play.height)/2)
 return c.canvas
}

export async function regalia(){
 const style=document.createElement('style')
 const grain=patina()
 // Decode the shared metal texture before the first HUD paint. Keep its
 // CSS variable short so toggling the race UI doesn't reparse a data URL.
 const plateTexture=new Image()
 const blob=await new Promise(resolve=>grain.toBlob(resolve))
 plateTexture.src=blob?URL.createObjectURL(blob):grain.toDataURL()
 style.textContent=`
 @font-face{font-family:Guild;src:url("${fraktur}") format('woff2')}
 @font-face{font-family:Royal;font-weight:700;src:url("${cinzel}") format('woff2')}
 :root{
  --steel:linear-gradient(110deg,#b5a48a,#fff4d4 13%,#626872 37%,#474344 58%,#e6d1b2 81%,#71442a);
  --iron:linear-gradient(#525359ed,#282b30ef 16%,#24252aed 47%,#18191fef 54%,#222227ee 90%,#100e0df2) padding-box,url(${plateTexture.src})}
 #crest,.lobby main>:not(#raceAction,#crest),#raceAction canvas{display:none!important}
 .lobby #rim{background:linear-gradient(#120e1d66,transparent 42%,transparent 65%,#120d1d90),radial-gradient(ellipse at center,transparent 50%,#1e0d1680 115%)}
 .lobby #crest{position:fixed;display:block!important;pointer-events:none;left:50%;top:20%;width:min(94vw,92vh,960px);margin:0;transform:translate(-50%,-50%);filter:drop-shadow(0 5px 3px #140d11ac) drop-shadow(0 8px 24px #2215238a)}
 #crest canvas{display:block;width:100%}
 .lobby #raceAction{bottom:max(10%,env(safe-area-inset-bottom))}
 .lobby #raceAction #launch{width:clamp(174px,min(66vw,36vh),330px);padding:0;background:none;box-shadow:none;border:none;backdrop-filter:none;filter:drop-shadow(0 5px 5px #100908bc);transition:filter .18s,transform .18s}
 .lobby #launch canvas{display:block!important;width:100%;pointer-events:none}
 .lobby #launch:has(canvas) span{position:absolute;clip-path:inset(50%)}
 .lobby #raceAction #launch:hover{filter:brightness(1.23) drop-shadow(0 2px 10px #ffb05299);transform:translateY(-2px)}
 .lobby #raceAction #launch:active{filter:brightness(.86);transform:translateY(2px)}
 header b{font:normal 29px/.9 Guild,Georgia;letter-spacing:.3px;text-shadow:0 2px 2px #100e10,0 0 12px #150a11}
 header b canvas{display:block;width:4.55em;filter:brightness(1.24) drop-shadow(0 2px 2px #000)}
 header small{letter-spacing:2px}
 nav button,#spells button,#pause,#pause button,#motion,kbd,#raceStrip{
   border:1px solid transparent;border-radius:3px;color:#ffefd6;
   background:var(--iron) padding-box,var(--steel) border-box;
   box-shadow:inset 0 1px .5px #ffebbd66,inset 0 -1px #241a15,inset 0 0 0 2px #090909,inset 0 0 0 3px #b694723d,0 1px 1px 1px #0b0908bb,0 3px 5px #100d0a88}
 nav button,#spells button,#pause button{font:700 12px Royal,Georgia;text-shadow:0 1px 1px #000,0 2px #110d0b;letter-spacing:.35px}
 nav button:hover,#spells button:hover,#pause button:hover{background:#443329;color:white;border-color:#ecc591}
 .results #crest{top:20%;width:min(90vw,81vh,794px);text-align:center;opacity:var(--reveal,0)}
 .results #crest canvas{margin:auto;width:100%}
 #crest small{display:flex;align-items:center;justify-content:center;gap:.78em;margin-top:.13em;
   color:#ffe7b5;letter-spacing:.13em;font:700 clamp(13px,min(3.2vh,4vw),28px)/1.15 Royal,Georgia;
   text-shadow:0 1px #351e0d,0 2px 5px #0b0505,0 0 10px #150c08}
 .lobby:not(.results) #crest small{font-size:clamp(12px,min(2.7vh,3.5vw),26px);margin:0 0 .28em;letter-spacing:.24em;white-space:nowrap}
 #crest small::before,#crest small::after{content:"";height:.6em;width:23%;
   background:linear-gradient(90deg,#90613b00,#edc187 70%,#fff2b7);
   clip-path:polygon(0 44%,88% 36%,94% 0,100% 50%,94% 100%,88% 64%,0 55%)}
 #crest small::after{transform:scaleX(-1)}
 .results #raceAction #launch{width:clamp(209px,min(70vw,41vh),364px)}
 @media(prefers-reduced-motion:no-preference){
  .results #raceAction:not([hidden]){animation:replay .4s ease-out}
  @keyframes replay{from{opacity:0;translate:0 8px}to{opacity:1;translate:0 0}}
 }
 #help,#signal,aside small{font-family:Georgia,serif}
 @media(max-width:670px),(max-height:510px){header b{font-size:22px}header small{letter-spacing:1px}}
 @media(max-height:460px){.lobby #raceAction{bottom:5%}}
 `
 document.head.append(style,document.createComment(frakturLicense+'\n'+cinzelLicense))
 const launch=document.querySelector('#launch')
 const title=document.getElementById('crest')
 const subtitle=title.querySelector('small')
 await Promise.allSettled([document.fonts.load('400px Guild'),document.fonts.load('700 133px Royal'),plateTexture.decode()])
 const logo=lettering('Hexflight','400px Guild, Georgia',grain,8)
 logo.textContent='Hexflight'
 title.replaceChildren(subtitle,logo)
 const small=surface(400,Math.round(400*logo.height/logo.width))
 small.imageSmoothingQuality='high'
 small.drawImage(logo,0,0,small.canvas.width,small.canvas.height)
 small.canvas.setAttribute('role','img')
 small.canvas.setAttribute('aria-label','Hexflight')
 document.querySelector('header b').replaceChildren(small.canvas)
 const play=plate(grain)
 play.setAttribute('aria-hidden','true')
 launch.append(play)
 const restart=plate(grain,true)
 restart.setAttribute('aria-hidden','true')
 const placeMark=lettering('Place','350px Guild, Georgia',grain,7)
 // Assemble the seven possible finishes while the level is loading.
 // Rasterizing metal lettering on the finish frame stalls the glide.
 const results=Array.from({length:7},(_,i)=>{
  const place=i+1
  const suffix=['','st','nd','rd'][place]||'th'
  const number=lettering(String(place),'700 365px Royal, Georgia',grain,7)
  const ordinal=lettering(suffix,'700 124px Royal, Georgia',grain,3)
  const w=number.width+ordinal.width+placeMark.width+20,h=placeMark.height+10
  const mark=surface(w,h)
  mark.drawImage(number,0,0)
  mark.drawImage(ordinal,number.width-14,25)
  mark.drawImage(placeMark,w-placeMark.width,5)
  return {suffix,canvas:mark.canvas}
 })
 return function showPlace(place,clock){
  const {suffix,canvas}=results[place-1]
  const time=document.createElement('small')
  time.textContent=clock
  title.setAttribute('aria-label',place+suffix+' place · '+clock)
  title.replaceChildren(canvas,time)
  launch.querySelector('span').textContent='Restart'
  if(!restart.isConnected)launch.replaceChild(restart,play)
 }
}
