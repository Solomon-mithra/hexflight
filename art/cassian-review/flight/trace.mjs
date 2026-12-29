// Fixed simulation-time samples. All three traces use the same direction
// convention and unit input, independent of the camera and frame rate.
export function motionTrace(){
 const el=name=>document.getElementById(name)
 const plot=el('trace'),panel=el('motion')
 const ctx=plot.getContext('2d')
 const dt=.025,N=121
 const data=Array.from({length:3},()=>new Float32Array(N))
 let cursor=0,stamp=-dt,slow=false
 function toggle(open=panel.hidden){
  panel.hidden=!open
 }
 function rate(next=!slow){
  slow=next
  el('slow').textContent=next?'¼×':'1×'
  el('slow').setAttribute('aria-pressed',String(next))
 }
 function sample(f,command){
  if(f.time<stamp){cursor=0;stamp=-dt;for(const a of data)a.fill(0)}
  if(f.time-stamp+1e-8<dt)return
  data[0][cursor]=Math.max(-1,Math.min(1,command.x||0))
  data[1][cursor]=f.hem
  data[2][cursor]=f.curl
  cursor=(cursor+1)%N
  stamp=f.time
 }
 function draw(f){
  if(panel.hidden)return
  const w=plot.width,h=plot.height
  const degrees=a=>Math.round(180*a/Math.PI)+'°'
  el('bank').value=degrees(-f.roll)
  el('pitch').value=degrees(f.pitch)
  ctx.clearRect(0,0,w,h)
  ctx.strokeStyle='#ffe7bd30';ctx.lineWidth=1.5
  ctx.beginPath()
  for(const y of [.1,.5,.9]){ctx.moveTo(0,h*y);ctx.lineTo(w,h*y)}
  for(const x of [0,1/3,2/3,.999]){ctx.moveTo(w*x,0.1*h);ctx.lineTo(w*x,h*.9)}
  ctx.stroke()
  ctx.lineJoin='round'
  for(let j=0;j<data.length;j++){
   const series=data[j]
   ctx.lineWidth=j===0?2.15:3.2
   ctx.strokeStyle=['#fce4af','#86d4d0','#eba7a9'][j]
   ctx.beginPath()
   for(let k=0;k<N;k++)ctx.lineTo(w*k/(N-1),h*(.5-.39*series[(cursor+k)%N]))
   ctx.stroke()
  }
 }
 return {sample,draw,toggle,rate,get scale(){return slow?.25:1}}
}
