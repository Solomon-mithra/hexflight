// Cassian leaning into the wind, coat and broom twigs trailing to the left.
const rider=[
 '          ###',
 '         #####',
 '         ####',
 '    ##  ###',
 '  ####### ##',
 '    #####  ##  ##',
 ' ##   ### #####',
 '###########',
 ' ####    #',
 '##       ##'
]

export function raceAxis({origin,length},width){
 const start=20,end=width-20
 const progress=s=>Math.max(0,Math.min(1,(s-origin)/length))
 const pos=s=>start+Math.round(progress(s)*(end-start))
 return {start,end,progress,pos}
}

// Keep distance exact. A few pixels of lateral movement let the dots
// overlap in a pack and still show which side of the gorge a rider took.
const markerY=lane=>27+Math.round(Math.max(-2,Math.min(2,lane*.4)))
export function raceMarkers(bots,pos){
 return bots.map(bot=>({x:pos(bot.s),y:markerY(bot.lane),color:bot.color}))
}

export function raceStrip(){
 const main=document.querySelector('main')
 const header=main.querySelector('header'),nav=main.querySelector('nav')
 const style=document.createElement('style')
 style.textContent=`
 #raceStrip{position:fixed;top:var(--y);height:50px;pointer-events:none;
   display:flex;align-items:center;padding:3px 12px}
 #raceStrip b{font:700 23px Royal,Georgia;color:var(--gold);min-width:16px;text-align:center}
 #raceStrip span{font:700 13px Royal,Georgia;color:#fff3d8;margin:0 6px 0 3px;padding-right:10px;border-right:1px solid #b79469}
 #raceStrip canvas{min-width:0;flex:1;height:42px;image-rendering:pixelated}
 #raceStrip:not([hidden])~#signal{top:calc(var(--y) + 71px)}
 #raceStrip.lower{top:calc(var(--y) + 54px)}
 #raceStrip.lower:not([hidden])~#motion{top:calc(var(--y) + 116px)}
 #raceStrip.lower:not([hidden])~#signal{top:calc(var(--y) + 111px)}
 #raceStrip.lower:not([hidden])~#notice{top:max(17%,calc(var(--y) + 143px))}
 #raceStrip.lower:not([hidden])~#pause{top:max(20%,calc(var(--y) + 117px))}
 `
 document.head.append(style)
 const strip=document.createElement('div')
 strip.id='raceStrip'
 strip.hidden=true
 strip.setAttribute('role','img')
 strip.innerHTML='<b></b><span>/ 7</span><canvas></canvas>'
 main.prepend(strip)
 const rank=strip.querySelector('b'),plot=strip.querySelector('canvas')
 const ctx=plot.getContext('2d')
 const sprite=new Path2D()
 rider.forEach((row,y)=>[...row].forEach((pixel,x)=>{
  if(pixel==='#')sprite.rect(x*2,y*2,2,2)
 }))
 let flight,race,lastPlayer=-1
 const lastX=new Int32Array(6),lastY=new Int32Array(6)
 function layout(){
  const h=header.getBoundingClientRect(),n=nav.getBoundingClientRect()
  const left=Math.min(h.right,n.right)+12
  const right=Math.max(h.left,n.left)-12
  const lower=right-left<218
  const width=Math.min(530,lower?innerWidth-32:right-left)
  const x=(innerWidth-width)/2
  strip.classList.toggle('lower',lower)
  strip.style.width=width+'px'
  strip.style.left=Math.round(lower?x:Math.max(left,Math.min(x,right-width)))+'px'
 }
 const observer=new ResizeObserver(layout)
 for(const el of [header,nav,document.body])observer.observe(el)
 new ResizeObserver(([entry])=>{
  const width=Math.round(entry.contentRect.width)
  if(!width)return
  plot.width=width
  plot.height=42
  lastPlayer=-1
  if(race)draw(flight,race)
 }).observe(plot)

 function draw(f,pack){
  const w=plot.width
  const {start,end,progress,pos}=raceAxis(pack,w)
  const player=pos(f.s),place=String(pack.rank(f))
  if(rank.textContent!==place)rank.textContent=place
  const label='Race position '+place+' of 7, '+Math.floor(progress(f.s)*100)+'% complete'
  if(strip.getAttribute('aria-label')!==label)strip.setAttribute('aria-label',label)
  // Several animation frames can share exactly the same pixel positions.
  let moved=lastPlayer!==player
  lastPlayer=player
  for(let i=0;i<pack.bots.length;i++){
   const bot=pack.bots[i],x=pos(bot.s),y=markerY(bot.lane)
   if(x!==lastX[i]||y!==lastY[i])moved=true
   lastX[i]=x;lastY[i]=y
  }
  if(!moved)return
  ctx.clearRect(0,0,w,plot.height)
  ctx.fillStyle='#06080c'
  ctx.fillRect(start-1,21,end-start+2,4)
  ctx.fillStyle='#968d80'
  for(let i=1;i<4;i++)ctx.fillRect(Math.round(start+(end-start)*i/4),20,1,6)
  ctx.fillRect(start,22,end-start,2)
  ctx.fillRect(start-1,17,2,8)
  ctx.fillStyle='#ffce76'
  ctx.fillRect(start,22,player-start,2)
  ctx.fillStyle='#fff8e9'
  ctx.fillRect(end,21,6,3)
  ctx.fillRect(end+4,22,2,16)
  ctx.fillRect(end+6,25,12,9)
  ctx.fillStyle='#102025'
  for(let i=0;i<12;i++)if((i+Math.floor(i/4))%2)ctx.fillRect(end+6+i%4*3,25+Math.floor(i/4)*3,3,3)
  ctx.save()
  ctx.translate(player-17,0)
  ctx.fillStyle='#8b5c31'
  ctx.translate(0,1)
  ctx.fill(sprite)
  ctx.translate(0,-1)
  ctx.fillStyle='#ffdf96'
  ctx.fill(sprite)
  ctx.restore()

  const marks=raceMarkers(pack.bots,pos)
  // Outline the group first so the rim of a dot never erases a neighbour.
  ctx.fillStyle='#06080c'
  for(const {x,y} of marks){
   ctx.beginPath()
   ctx.arc(x+.5,y+.5,4,0,Math.PI*2)
   ctx.fill()
  }
  for(const {x,y,color} of marks){
   ctx.fillStyle=color
   ctx.beginPath()
   ctx.arc(x+.5,y+.5,3,0,Math.PI*2)
   ctx.fill()
  }
  ctx.fillStyle='#ffce76'
  ctx.fillRect(player-2,21,5,4)
 }
 return (f,pack)=>{
  flight=f
  race=pack
  if(strip.hidden!==!pack)strip.hidden=!pack
  if(pack)draw(f,pack)
 }
}
