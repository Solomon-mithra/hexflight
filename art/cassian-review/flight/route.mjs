// Distance down the gorge is measured along its centre. A cross section
// stays perpendicular to the flight line, including at the hairpins.
// Mirror the second half so successive races never drift sideways.
export const routeLength=3200
const half=routeLength/2
const turns=[
 [0,0],[155,0],[236,-39],[339,34],[405,34],
 [535,-77],[595,-77],[762,77],[830,77],[925,8],
 [998,8],[1087,-46],[1186,28],[1258,74],[1310,74],
 [1474,-76],[1500,-76],[1600,0]
]
// Ease the curvature over the first and last 18 m of a turn. This gives
// the rider a distinct turn-in and exit with a constant-radius apex.
const array=()=>new Float64Array(routeLength+1)
const yaw=array(),x=array(),z=array(),dx=array(),dz=array()
for(let j=1;j<turns.length;j++){
 const [start,a]=turns[j-1],[stop,b]=turns[j]
 const length=stop-start,ease=Math.min(18,length/2)
 for(let i=0;i<=length;i++){
  const t=Math.min(i,length-i)
  const u=(t<ease?t*t/(2*ease):t-ease/2)/(length-ease)
  const angle=(a+(b-a)*(i>length/2?1-u:u))*Math.PI/180
  yaw[start+i]=angle
  yaw[half+start+i]=-angle
 }
}
for(let i=0;i<=routeLength;i++){
 dx[i]=-Math.sin(yaw[i])
 dz[i]=-Math.cos(yaw[i])
 if(!i)continue
 x[i]=x[i-1]+(dx[i-1]+dx[i])*.5
 z[i]=z[i-1]+(dz[i-1]+dz[i])*.5
}
const index=s=>s-routeLength*Math.floor(s/routeLength)
const sample=(a,i,u)=>a[i]+(a[i+1]-a[i])*u
const position=(p,d,i,u)=>p[i]+u*(d[i]+(d[i+1]-d[i])*.5*u)
export function yawAt(s){
 const t=index(s),i=Math.floor(t)
 return sample(yaw,i,t-i)
}
export const curvature=s=>(yawAt(s-1)-yawAt(s+1))*.5
export function bend(s){
 const t=index(s),i=Math.floor(t)
 return position(x,dx,i,t-i)
}
export function slope(s){
 const t=index(s),i=Math.floor(t)
 return sample(dx,i,t-i)
}
export function point(s,lane=0){
 const lap=Math.floor(s/routeLength),t=s-lap*routeLength,i=Math.floor(t),u=t-i
 const angle=sample(yaw,i,u)
 return {x:position(x,dx,i,u)+lane*Math.cos(angle),
  z:lap*z[routeLength]+position(z,dz,i,u)-lane*Math.sin(angle),yaw:angle}
}
// A 39 m average opening. Keep even the narrowest crossing wide enough
// to dodge an outer storm column and approach a gate from either side.
export const span=s=>{
 const a=s*2*Math.PI/routeLength
 return 19.5+2.6*Math.cos(12*a)+1.3*Math.sin(34*a)+2.2*Math.sin(5*a)
}
