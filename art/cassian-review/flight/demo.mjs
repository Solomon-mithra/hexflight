// Drives the same controls as the keyboard and virtual stick.
// The showcase intentionally takes the first hit, then demonstrates
// a ward, a water skim and a mid-flight strike.
export function pilot(f,show=false){
 const {next:m,lane,vx,vy,y,s}=f
 const delta=m.s-s
 let tx=-m.side*6.9,ty=7.7,cast=''
 if(m.kind==='gate'){
  tx=m.x;ty=m.y
  if(show&&m.i===4)ty=1.05
 }else if(m.kind==='bridge'){
  tx=0;ty=show?1.04:3.35
 }
 if(show){
  if(m.i===1){tx=0;ty=7.6}
  if(m.i===3){tx=m.x;ty=7.2;if(delta<68)cast='ward'}
  if(m.i===5&&delta>55)ty=1.04
  if(m.i===11||m.i===19){
   tx=0
   if(delta<61)cast='strike'
  }
 }
 const x=((tx-lane)*4.8-vx*.52+f.turnLoad)/(14+f.speed*.19)
 const climb=((ty-y)*4.5-vy*.45)/19
 return {x,y:climb,fast:true,cast}
}
