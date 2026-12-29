import * as T from 'three'
import {random} from './dynamics.mjs'

// Three evergreen species and a copper-leafed birch, painted branch by branch
// onto alpha masks. Each instance is lit by the slope and the afternoon sun.
export function forestAtlas(){
 const c=document.createElement('canvas')
 const res=512
 c.width=res*4;c.height=res
 const ctx=c.getContext('2d')
 const r=random(9440)
 for(let variant=0;variant<4;variant++){
  ctx.save()
  ctx.translate(variant*res+256,0)
  const lean=r()*13-6
  const rgb=(col,v)=>'rgb('+col.map(k=>Math.floor(k*v)).join(',')+')'
  const pine=variant!==3
  const leaf=pine?[[49,81,52],[45,70,62],[80,92,43]][variant]:[169,86,29]
  const line=(x,y,u,v,w,color)=>{
   ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  ctx.lineCap='round'
  line(0,506,lean*.4,220,pine?8:13,pine?'#3f372f':'#6b5343')
  line(lean*.4,220,lean,17,3,'#4d3e30')
  line(1,508,lean,38,1.4,'#93755a')
  if(pine){
   const span=[147,111,174][variant]
   const branches=variant===1?94:121
   const lim=variant===2?343:415
   for(let b=branches;b>=0;b--){
    const t=b/branches
    const y=10+t*lim+r()*7
    const angle=b*2.4+r()*.6
    const length=span*Math.pow(t,.78)*(.56+.55*r())*(1-.19*t)
    const dx=Math.cos(angle)*length
    const drop=length*(.16+(.23*r())+.17*Math.sin(angle))
    const tx=lean*(1-y/505)
    const shade=(.45+.31*(1-t)+.24*Math.cos(angle)+.24*r()+.27*Math.sin(angle))
    line(tx,y,tx+dx,y+drop,1+t*2.5,rgb([76,57,40],shade))
    for(let j=0;j<19;j++){
     const s=j/19
     const x=tx+dx*s, yy=y+drop*s+Math.sin(s*3)*t*12
     const len=(1.6+5*t+10*t**.48+4*r())*(1-.55*s)*(.64+.54*r())
     for(let k=0;k<7;k++){
      const ax=(r()-.5)*len*2, ay=(r()-.65)*len*1.51-2+variant*2
      const sun=shade*(.88+.72*r())+(ay<0&&ax>0?.23:0)
      const tip=x+ax+dx*.07
      line(x,yy,tip,yy+ay,1.2+r()*1.94,rgb(leaf,sun))
      if(k%2===0)line(tip,yy+ay,tip+ax*.53,yy+ay-3-r()*5,1,rgb(leaf,sun*1.34))
     }
    }
   }
  }else{
   for(let i=0;i<78;i++){
    let a=i*2.4,y=66+r()*275
    const x=Math.cos(a)*Math.sqrt(Math.max(0,1-((y-210)/160)**2))*(67+99*r())
    const yy=y-23+r()*18
    line(0,y+81,x*.62,y+45,3.3,'#5d4537')
    line(x*.62,y+45,x,yy,1.6,'#554137')
    const size=21+r()*28,shade=.65+.48*r()+x/540+Math.sin(a)*.21
     for(let j=0;j<310;j++){
     let b=j*2.4,q=Math.sqrt(r()),px=size*Math.cos(b)*q,py=size*.79*Math.sin(b)*q
     ctx.fillStyle=rgb(leaf,shade+.41*r()-py/83)
     ctx.fillRect(x+px,yy+py,1.9+r()*3.4,1.9+r()*3.3)
    }
   }
  }
  ctx.restore()
 }
 const map=new T.CanvasTexture(c)
 map.anisotropy=4
 return map
}
export const treeVertex=`
uniform float clock;
attribute vec4 tree;
attribute vec3 species;
uniform vec3 sun;
uniform float night;
varying vec2 vc;
varying vec3 tint;
varying vec3 vw;
void main(){
 vec3 root=(modelMatrix*vec4(tree.xyz,1.)).xyz;
 vec3 sight=cameraPosition-root;
 vec3 right=normalize(vec3(sight.z,0.,-sight.x));
 vec3 p=root+right*(position.x*tree.w*species.y);
 p.y+=position.y*tree.w;
 p.x+=tree.w*position.y*position.y*(.033*sin(tree.x*4.)+.008*sin(1.65*clock+tree.x*.71+tree.z));
 // Keep the same crown and lean in the reflection and on every revisit.
 float seed=fract(tree.x*.377+tree.z*.173+tree.w*.819);
 float u=seed<.5?uv.x:1.-uv.x;
 vc=vec2((species.x+mix(.008,.992,u))*.25,uv.y);
 // Copper, russet and honey in the same stand. Cooler needles in shade.
 float warmth=fract(seed*7.21);
 vec3 leaf=species.x>2.5?mix(vec3(.79,.62,.82),vec3(1.04,1.38,1.03),warmth)
                          :mix(vec3(.78,.85,.99),vec3(1.14,1.,.82),warmth);
 float sunward=dot(sun,right)*position.x;
 float exposure=clamp(.18+position.y*.78+sunward*.91,0.,1.);
 vec3 light=mix(vec3(.67,.78,.91),vec3(1.07,1.,.89),mix(exposure,.68,night));
 tint=leaf*light*species.z*mix(.61,1.23,position.y);
 vw=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export function grove(list,material){
 const geo=new T.InstancedBufferGeometry()
 const base=new T.PlaneGeometry(1,1)
 base.translate(0,.5,0)
 geo.setIndex(base.index)
 geo.setAttribute('position',base.attributes.position)
 geo.setAttribute('uv',base.attributes.uv)
 const tree=new Float32Array(list.length*4)
 const species=new Float32Array(list.length*3)
 const box=new T.Box3(),p=new T.Vector3()
 list.forEach(([a,b,c,d,e,f,h],i)=>{
   tree.set([a,b,c,d],4*i)
   species.set([e,f,h],3*i)
   // Include the entire camera-facing crown, wind and lean at all angles.
   const r=d*(f*.5+.05)
   box.expandByPoint(p.set(a-r,b,c-r))
   box.expandByPoint(p.set(a+r,b+d,c+r))
 })
 geo.setAttribute('tree',new T.InstancedBufferAttribute(tree,4))
 geo.setAttribute('species',new T.InstancedBufferAttribute(species,3))
 geo.instanceCount=list.length
 geo.boundingBox=box.expandByScalar(.005)
 geo.boundingSphere=box.getBoundingSphere(new T.Sphere())
 return new T.Mesh(geo,material)
}

