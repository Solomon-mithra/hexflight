import * as T from 'three'
import {skinMaterial} from './rider.mjs'
import {smooth} from './dynamics.mjs'

const {sin,cos,abs,exp,PI}=Math
const wool=[0x60232f,0x8d3725,0x685188,0x28574e,0x99542e,0x315180,0x7d2c4a]
const brass=0xb58345,light=0xcaa469,hide=0x552715,dark=0x240f0d
// Each row gives the height, half-width and rear seam of the doublet.
const cut=new T.CatmullRomCurve3([
 [-.135,.191,-.081],[-.095,.19,-.093],[-.05,.179,-.091],
 [-.005,.167,-.079],[.054,.158,-.047],[.12,.157,.002],[.20,.166,.052]
].map(v=>new T.Vector3(...v)))
function panel(a,t,depth=0){
 const {x:y,y:w,z:back}=cut.getPoint(t)
 const flare=1-smooth(t/.42),vent=exp(-abs(a)*7)
 const flute=.004*sin(14*a+2*t)+.002*sin(28*a-6*t)
 const r=depth+flute*flare+.003*sin(16*a+8*t)*smooth((t-.55)/.32)
 const side=.099+.15*t*t
 return new T.Vector3((w+r)*sin(a),
   y+flare*(.052*vent+.034*sin(a)**2)-.009*cos(2*a),
   side-(side-back+r)*cos(a))
}

// One draw each for the wool and the hardware, with all details sharing
// the same rest-space skin weights as the torso beneath them.
export function waistcoat(parent,rig,id,coverHeight){
 const positions=[],colors=[],faces=[]
 const tint=new T.Color()
 function grid(cols,rows,surface,color){
  const base=positions.length/3
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows
   const p=surface(u,v)
   positions.push(p.x,p.y,p.z)
   if(typeof color==='function')color(u,v,tint)
   else tint.set(color)
   colors.push(tint.r,tint.g,tint.b)
   if(i&&j){
    const k=base+j*(cols+1)+i
    faces.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
   }
  }
 }
 function finish(name,roughness,metalness){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(faces.slice())
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness,metalness})
  const o=new T.Mesh(g,skinMaterial(mat,['WAIST','UNDERCOAT'],{joints:{value:rig.matrices},coverHeight}))
  o.name=name
  o.frustumCulled=false
  o.userData.waistcoat=true
  parent.add(o)
  positions.length=colors.length=faces.length=0
 }
 function band(a,b,low,high,depth,color,n=12){
  grid(id?Math.max(1,Math.ceil(n*.4)):n,id?1:3,(u,v)=>panel(a+(b-a)*u,low+(high-low)*v,depth+.001*sin(PI*v)),color)
 }
 function stud(a,t,d,r,color){
  const c=panel(a,t,d)
  grid(id?6:10,id?3:5,(u,v)=>{
   const h=PI*(v-.5),theta=a+2*PI*u
   return new T.Vector3(c.x+r*cos(h)*sin(theta),c.y+r*sin(h),c.z-r*cos(h)*cos(theta))
  },color)
 }
 const half=1.96
 const facing=0x845636
 for(const sign of [-1,1]){
  grid(id?24:64,id?16:42,(u,t)=>panel(sign*(half*u+.059*(1-u)*(1-smooth(t/.27))),t),
   (u,t,c)=>{
    const a=half*u
    const shade=a<.55+.19*(1-t)?1.04:a<1.36?.68:.48
    const weave=cos(51*a+47*t)*cos(51*a-47*t)
    c.set(wool[id]).multiplyScalar(shade*(1+.18*weave))
   })
  // Princess seams and narrow turned facing around the centre vent.
  for(const seam of [0,1,2]){
   grid(id?2:4,id?12:28,(u,t)=>{
    const a=[.059*(1-smooth(t/.27)),.55+.19*(1-t),1.36][seam]
    return panel(sign*(a+.04*u),t,.002+.002*sin(u*PI))
   },seam===0?facing:hide)
  }
  grid(id?16:40,id?1:3,(u,v)=>panel(sign*(.059+u*(half-.059)),.022*v,.003),facing)
 }
 // Belt with raised borders and saddle stitching.
 band(-half,half,.319,.518,.006,hide,88)
 for(const t of [.316,.506]){
  band(-half,half,t,t+.018,.009,dark,88)
  for(let k=-18;k<=18;k++)band(k*.101-.029,k*.101+.029,t+.007,t+.014,.011,facing,2)
 }
 band(-.32,1.05,.357,.481,.011,0x733819,32)
 for(const sign of [-1,1]){
  for(const a of [.57,1.32]){
   band(sign*a-.078,sign*a+.078,.286,.557,.015,0x381910,5)
   band(sign*a-.049,sign*a+.049,.291,.552,.017,hide,4)
  }
 }
 finish('Tailored wool and bridle leather',.85,.04)
 // Rear adjuster, rolled corners, tongue, keepers and paired skirt buttons.
 for(const sign of [-1,1]){
  const a=sign*.26
  band(a-.03,a+.03,.332,.507,.021,brass,4)
  for(const t of [.347,.492])stud(a,t,.022,.006,light)
  for(const loop of [.57,1.32])for(const t of [.329,.513])stud(sign*loop,t,.019,.006,brass)
  for(const t of [.19,.63,.746])stud(sign*(.575+.19*(1-t)),t,.004,.0085,brass)
 }
 for(const t of [.33,.478])band(-.26,.26,t,t+.031,.021,light,12)
 band(-.24,.088,.407,.433,.023,brass)
 stud(.089,.42,.024,.006,light)
 for(const a of [.39,.78,.94])stud(a,.42,.013,.0048,brass)
 finish('Brass waistcoat fittings',.51,.54)
}
