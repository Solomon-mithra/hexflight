import * as T from 'three'
import {clamp,mix,smooth,noise} from './dynamics.mjs'
import {yawAt} from './route.mjs'

const {abs,sin,cos,exp,sqrt,max,min}=Math
const collar=new T.Vector3(0,.472,.346)

// A single sheet in broom space. The only fixed particles are the narrow
// strip under the cravat. Everything else, including the shoulder corners,
// carries velocity and shares tension with its neighbours.
export function capeCloth(id=0,length=1,width=1){
 const hero=id===0,nx=hero?16:8,ny=hero?22:12,stride=nx+1,size=stride*(ny+1)
 const pos=new Float32Array(size*3),vel=new Float32Array(size*3)
 const before=pos.slice(),mass=new Float32Array(size),lag=new Float64Array(size)
 const root=new T.Vector3(),lastRoot=new T.Vector3(),neck=new T.Vector3()
 const links=[]
 const cut=new Float32Array(stride)
 for(let i=0;i<=nx;i++){
  const q=i*2/nx-1
  cut[i]=[0,-.18*exp(-q*q*77),.04*cos(12*q),.15*q,-.08*abs(q),.11*exp(-q*q*8),-.09*sin(5*q)][id]
 }
 // Warp, weft, shear and two-hop bending distances of the unstrained cloth.
 const breadth=t=>.299+(.487*width-.299)*t**.72+.041*sin(Math.PI*t)
 const reach=(t,i)=>t*1.082*length+.47*cut[i]*smooth((t-.47)/.53)
 function link(i,j,di,dj,k){
  if(i<di||i-di>nx||j<dj)return
  const a=j*stride+i,b=a-di-dj*stride
  const t=j/ny,u=(j-dj)/ny
  const x=(2*i/nx-1)*breadth(t)-(2*(i-di)/nx-1)*breadth(u)
  const y=reach(t,i)-reach(u,i-di)
  const w=mass[a]+mass[b]
  if(w)links.push(a*3,b*3,sqrt(x*x+y*y),k*mass[a]/w,k*mass[b]/w)
 }
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  lag[j*stride+i]=.36*smooth((j*stride+i)/size*2)
  mass[j*stride+i]=j===0?smooth((abs(i*2/nx-1)-.36)*2.3):j===ny?.78:1
  link(i,j,0,1,.94);link(i,j,1,0,.93)
  link(i,j,1,1,.27);link(i,j,-1,1,.27)
  link(i,j,0,2,.19);link(i,j,2,0,.13)
 }
 // Long-range tethers distribute wind load to the collar without
 // pulling a folded section straight. Each row may slacken freely.
 const limits=new Float32Array((ny-1)*stride*3)
 for(let j=2;j<=ny;j++)for(let i=0;i<=nx;i++){
  const t=j/ny,w=(breadth(t)-breadth(0))*(2*i/nx-1)
  const start=3*((j-2)*stride+i)
  limits[start]=3*(j*stride+i);limits[start+1]=3*i
  limits[start+2]=1.013*Math.hypot(w,reach(t,i))
 }
 const constraints=Float32Array.from(links)
 // Rounded volumes for the shoulder caps, ribs, belt, seat and head.
 const body=[
  [3,-.165,.348,.416,.148],[3,.165,.34,.392,.149],
  [3,0,.336,.348,.13],[2,0,.173,.208,.165],
  [1,0,.01,.092,.19],[4,0,.56,.518,.137]
 ].map(([joint,x,y,z,r])=>({joint,p:new T.Vector3(x,y,z),center:new T.Vector3(),r}))
 const rotation=new T.Quaternion(),angles=new T.Euler()
 const air=new T.Vector3(),gravity=new T.Vector3()
 const flow={side:0,lift:0,front:0}
 const profile=new Float32Array(stride*3),force=pos.slice()
 const lateral=new Float32Array(ny+1)
 let lastTime,travel=0,lastVx=0,back
 function sample(f,rig,dt){
  const shoulder=rig.matrices[3],m=shoulder.elements
  neck.copy(collar).applyMatrix4(rig.matrices[4])
  root.copy(collar).applyMatrix4(shoulder).lerp(neck,.25)
  back=Infinity
  for(const b of body){
   b.center.copy(b.p).applyMatrix4(rig.matrices[b.joint]).sub(root)
   back=min(back,b.center.z-b.r)
  }
  // The lane frame rotates with the gorge. Transform the oncoming air
  // into the broom frame using the rider's yaw relative to the tangent.
  // The model faces +Z and its +X points to the rider's left.
  const axial=f.axial??sqrt(max(0,f.speed*f.speed-.74*f.vx*f.vx))
  const gorge=f.gorge||f.id!=null
  const heading=gorge?yawAt(f.s):0
  // A gust stays in the same part of the gorge for nearby riders. It
  // only loads the fabric, leaving steering and collision physics alone.
  const crosswind=gorge?9*(noise(.029*f.s,.044*f.x+.009*f.s)-.5):0
  rotation.setFromEuler(angles.set(f.pitch+(f.fall?.pitch||0),f.yaw-heading,f.roll+(f.fall?.bank||0),'YXZ')).invert()
  air.set(crosswind-f.vx,-f.vy,axial).applyQuaternion(rotation)
  air.x*=-1;air.z*=-1
  gravity.set(0,-9.81,0).applyQuaternion(rotation)
  gravity.x*=-1;gravity.z*=-1
  const speed=min(90,air.length()),front=max(0,-air.z)
  const inertia=dt?clamp((f.vx-lastVx)/dt,-100,100):0
  lastVx=f.vx
  // The torso shields the centre from the headwind. Air coming around
  // either shoulder, and the inertia of a lane change, can still sweep it.
  const deflection=front*clamp(.84*f.seat+.13*f.lean,-.42,.42)
  const cross=clamp((2.12*air.x+deflection+.17*inertia)/max(33,front),-.96,.96)
  const lift=clamp(air.y/max(30,front),-.52,.52)
  const tuck=clamp(f.tuck,0,1)
  // Ease off the quadratic pressure at racing speeds to limit stretch.
  const pressure=1.59*speed*speed/((6+speed)*(1+.014*speed))
  // A shift in direction reaches the shoulders before the trailing edge.
  for(let j=0;j<=ny;j++){
   const lag=.005+.117*(j/ny)**2.1
   lateral[j]=dt?mix(cross,lateral[j],exp(-dt/lag)):cross
  }
  flow.side=lateral[2];flow.lift=lift;flow.front=front
  if(dt)travel+=dt*(2.8+.13*speed)*min(1,speed/10)
  else travel=id*19
  const gust=noise(travel*.61,72+id*9)-.5
  const roll=noise(travel*.47,11+id*4)-.5
  for(let i=0;i<=nx;i++){
   const q=i*2/nx-1,edge=q*q
   const x=q*(breadth(0)-.018*edge),y=.013*edge-.04*edge**3,z=.066*edge
   profile[3*i]=m[0]*x+m[4]*y+m[8]*z
   profile[3*i+1]=m[1]*x+m[5]*y+m[9]*z
   profile[3*i+2]=m[2]*x+m[6]*y+m[10]*z
  }
  for(let j=0;j<=ny;j++){
   const t=j/ny,free=smooth(t/.18),side=lateral[j]
   const sweep=.49*inertia*(1-smooth(t/.72))
   for(let i=0;i<=nx;i++){
    const a=3*(j*stride+i),q=2*i/nx-1,edge=q*q
    if(!dt){
     // Initial drape only. No per-frame target for the free fabric.
     const d=reach(t,i),drop=clamp(.78-speed*.008,.14,.74)
     pos[a]=profile[3*i]+q*(breadth(t)-breadth(0))+.46*d*cross
     pos[a+1]=profile[3*i+1]-d*drop-.09*edge*free+.027*sin(11*q)*free
     pos[a+2]=profile[3*i+2]-d*sqrt(1-drop*drop)*.93
    }
    // Advect pressure pockets along the incident air. The changing angle
    // changes both which edge catches the gust and how it travels across.
    const u=pos[a]-side*t*.52
    const v=travel+2.9*pos[a+2]-1.3*side*pos[a]
    const wake=(noise(v,3.5*u+92)-.5)*1.35+(noise(v*1.78,6*u+85)-.5)*.68
    const exposed=.85-.38*(1-edge)*(1-t)-.27*q*side
    const spread=q*(.076+.052*edge)
    const ripple=sin(12*q+1.5*noise(v*.46,7+u)+.72*v-4.6*side*t)
    const flutter=sin(18*q-v*1.44+.64*ripple-3.4*side*t)
    const channel=.65*ripple+.46*flutter
    const up=.68*lift+.05+.042*tuck+.14*gust+.11*roll*q
      -.32*edge+.49*q*side+channel+(.48+.17*t+.22*edge)*wake
    force[a]=sweep+pressure*(side+spread+.12*roll+.11*wake)+gravity.x
    force[a+1]=pressure*up+gravity.y
    force[a+2]=-pressure*exposed+gravity.z
   }
  }
  return pressure
 }
 // Fold normals come from the current sheet, so the same airstream
 // pushes differently on a raised edge and a panel streaming aft.
 function applyWind(pressure){
  const drag=.43*pressure/max(18,air.length())
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const a=3*(j*stride+i)
   const l=i?a-3:a,r=i<nx?a+3:a,b=j<ny?a+stride*3:a,t=j?a-stride*3:a
   const x=pos[r]-pos[l],y=pos[r+1]-pos[l+1],z=pos[r+2]-pos[l+2]
   const dx=pos[b]-pos[t],dy=pos[b+1]-pos[t+1],dz=pos[b+2]-pos[t+2]
   const u=y*dz-z*dy,v=z*dx-x*dz,w=x*dy-y*dx
   const projection=(u*(air.x-vel[a])+v*(air.y-vel[a+1])+w*(air.z-vel[a+2]))
   const push=projection*drag/(u*u+v*v+w*w+1e-12)
   force[a]+=u*push;force[a+1]+=v*push;force[a+2]+=w*push
  }
 }
 function constrain(reverse){
  for(let k=0;k<limits.length;k+=3){
   const a=limits[k]|0,b=limits[k+1]|0,limit=limits[k+2]
   const x=pos[a]-profile[b],y=pos[a+1]-profile[b+1],z=pos[a+2]-profile[b+2]
   const d=x*x+y*y+z*z
   if(d>limit*limit){
    const u=.47*(1-limit/sqrt(d))
    pos[a]-=u*x;pos[a+1]-=u*y;pos[a+2]-=u*z
   }
  }
  for(let s=0;s<constraints.length;s+=5){
   const k=reverse?constraints.length-5-s:s
   const a=constraints[k]|0,b=constraints[k+1]|0
   const x=pos[a]-pos[b],y=pos[a+1]-pos[b+1],z=pos[a+2]-pos[b+2]
   const correction=1-constraints[k+2]/sqrt(x*x+y*y+z*z+1e-12)
   const u=correction*constraints[k+3],v=correction*constraints[k+4]
   pos[a]-=u*x;pos[a+1]-=u*y;pos[a+2]-=u*z
   pos[b]+=v*x;pos[b+1]+=v*y;pos[b+2]+=v*z
  }
 }
 function contacts(){
  const floorY=-.094-root.y-1.6*max(0,.24-root.y),strength=smooth(root.y/.22)
  for(let i=0;i<size;i++){
   if(!mass[i])continue
   const a=i*3
   // Most of the sheet is already behind all six body volumes.
   if(pos[a+2]>back)for(let k=0;k<body.length;k++){
    const b=body[k]
    const x=pos[a]-b.center.x,y=pos[a+1]-b.center.y,z=pos[a+2]-b.center.z
    const d=x*x+y*y+z*z
    if(d<b.r*b.r){
     const push=b.r/sqrt(max(1e-9,d))-1
     pos[a]+=x*push;pos[a+1]+=y*push;pos[a+2]+=z*push
    }
   }
   // Roll off the sides of the broom continuously. As the rider slips
   // underneath it, release the cape instead of catching it on the shaft.
   if(strength&&pos[a+1]<floorY){
    const side=max(0,abs(pos[a]+root.x)-.065),front=max(0,pos[a+2]+root.z-.04)
    const floor=floorY-.86*side-front
    pos[a+1]+=max(0,floor-pos[a+1])*strength
   }
  }
 }
 function update(f,rig){
  const dt=f.time-lastTime
  if(dt===0)return false
  const reset=lastTime===undefined||dt<0||dt>.16
  lastTime=f.time
  const pressure=sample(f,rig,reset?0:dt)
  if(reset){vel.fill(0);lastRoot.copy(root)}
  applyWind(pressure)
  const steps=reset?3:min(20,max(1,Math.ceil(dt*(hero?120:60)-1e-6)))
  const h=reset?1/120:dt/steps,damp=exp(-(6.4+.044*pressure)*h)
  const dx=clamp(lastRoot.x-root.x,-.16,.16)/steps
  const dy=clamp(lastRoot.y-root.y,-.16,.16)/steps
  const dz=clamp(lastRoot.z-root.z,-.16,.16)/steps
  lastRoot.copy(root)
  for(let n=0;n<steps;n++){
   for(let i=0;i<size;i++){
    const a=i*3
    if(!mass[i]){
     for(let j=a;j<a+3;j++)pos[j]=before[j]=profile[j]
     continue
    }
    pos[a]+=lag[i]*dx;pos[a+1]+=lag[i]*dy;pos[a+2]+=lag[i]*dz
    for(let j=a;j<a+3;j++){
     before[j]=pos[j]
     const seam=i<stride?710*(profile[j]-pos[j]):0
     pos[j]+=vel[j]*damp*h+(seam+force[j])*h*h
    }
   }
   for(let j=0;j<(hero?5:3);j++){constrain((n+j)%2);contacts()}
   for(let i=0;i<pos.length;i++)vel[i]=clamp((pos[i]-before[i])/h,-6,6)
  }
  return true
 }
 // Height of the cloth beneath the scarf. Project onto each weft row,
 // using a rounded contact band so the ribbon slides over moving ridges.
 function surface(x,z){
  x-=root.x;z-=root.z
  let high=-2
  for(let j=0;j<=ny;j++){
   const start=j*stride*3,end=start+nx*3
   let a=start
   while(a<end-3&&pos[a+3]<x)a+=3
   const t=clamp((x-pos[a])/max(.001,pos[a+3]-pos[a]),0,1)
   const dx=x-mix(pos[a],pos[a+3],t),dz=z-mix(pos[a+2],pos[a+5],t)
   const y=mix(pos[a+1],pos[a+4],t)
   high=max(high,y-14*(dx*dx+dz*dz))
  }
  return root.y+high
 }
 return {nx,ny,root,pos,update,surface,flow}
}


// Sample the coarse physical sheet with a smooth cubic surface. Each point
// on the embroidered border stays on the same yarn through every fold.
function resample(input,output,count,lines,step,line,outStep,outLine,parts){
 for(let j=0;j<lines;j++){
  for(let i=0;i<count;i++){
   const a=j*line+i*step,b=j*outLine+i*parts*outStep
   for(let c=0;c<3;c++){
    const p=input[a+c],q=input[a+step+c]
    const v=(q-input[a-(i?step:0)+c])*.5
    const w=(input[a+(i<count-1?2:1)*step+c]-p)*.5
    // Hermite samples at the fixed half and quarter intervals of the mesh.
    output[b+c]=p
    output[b+parts/2*outStep+c]=mix(p,q,.5)+.25*(.5*v-.5*w)
    if(parts===4){
     output[b+outStep+c]=mix(p,q,.15625)+.1875*(.75*v-.25*w)
     output[b+3*outStep+c]=mix(p,q,.84375)+.1875*(.25*v-.75*w)
    }
    if(i===count-1)output[b+parts*outStep+c]=q
   }
  }
 }
}

// This indexed sheet always has tightly packed Float32 XYZ attributes.
// Accumulate area-weighted normals in the same triangle order as Three,
// avoiding temporary Vector3 objects and repeated attribute dispatch.
function sheetNormals(index,p,n){
 n.fill(0)
 for(let i=0;i<index.length;i+=3){
  const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
  const dx=p[c]-p[b],dy=p[c+1]-p[b+1],dz=p[c+2]-p[b+2]
  const ex=p[a]-p[b],ey=p[a+1]-p[b+1],ez=p[a+2]-p[b+2]
  const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex
  n[a]+=x;n[a+1]+=y;n[a+2]+=z
  n[b]+=x;n[b+1]+=y;n[b+2]+=z
  n[c]+=x;n[c+1]+=y;n[c+2]+=z
 }
 for(let i=0;i<n.length;i+=3){
  const x=n[i],y=n[i+1],z=n[i+2],scale=1/(sqrt(x*x+y*y+z*z)||1)
  n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale
 }
}

export function flightCape(map,rig,id=0,length=1,width=1){
 const cloth=capeCloth(id,length,width),{nx,ny,pos}=cloth
 const parts=id?2:4,cols=nx*parts+1
 const g=new T.PlaneGeometry(1,1,nx*parts,ny*parts)
 const {position,normal,uv}=g.attributes
 position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<uv.count;i++)uv.setXY(i,1-uv.getX(i),1-uv.getY(i))
 const temp=new Float32Array((ny+1)*cols*3)
 const coverHeight={value:new T.Vector3()}
 map.anisotropy=4
 const material=id?new T.MeshStandardMaterial({map,roughness:.9,side:T.DoubleSide}):
  new T.MeshPhysicalMaterial({map,side:T.DoubleSide,roughness:.91,sheen:.62,
    sheenColor:0x9f7960,sheenRoughness:.79,bumpMap:map,bumpScale:.0022})
 const mesh=new T.Mesh(g,material)
 mesh.name='Embroidered flight cape'
 mesh.frustumCulled=false
 function update(f){
  if(!cloth.update(f,rig))return
  mesh.position.copy(cloth.root)
  resample(pos,temp,nx,ny+1,3,(nx+1)*3,3,cols*3,parts)
  resample(temp,position.array,ny,cols,cols*3,3,cols*3,3,parts)
  position.needsUpdate=true
  sheetNormals(g.index.array,position.array,normal.array)
  normal.needsUpdate=true
  // Sample the actual canopy over the doublet for the falloff of its shadow.
  const row=Math.round(.67*ny)*(nx+1)
  for(let i=0;i<3;i++){
   const index=(row+nx*(i+1)/4)*3
   coverHeight.value.setComponent(i,cloth.root.y+pos[index+1])
  }
 }
 return {mesh,update,coverHeight,surface:cloth.surface,flow:cloth.flow}
}

