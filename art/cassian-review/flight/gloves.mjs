import * as T from 'three'

// Gloves use the same wrist and grip centre as the two-bone arm solve.
// Rounded leather phalanges wrap around the wood and straighten on release.
export function gloves(rider){
 const geo=new T.SphereGeometry(1,12,9)
 const material=new T.MeshStandardMaterial({roughness:.56,metalness:.16})
 const mesh=new T.InstancedMesh(geo,material,100)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false
 rider.add(mesh)
 const dark=0x2f1c19,palm=0x39231c,knuckle=0x493127,edge=0x694633,brass=0xb98141
 const ob=new T.Object3D(),up=new T.Vector3(0,1,0)
 const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),t=new T.Vector3(),seam=new T.Vector3()
 const color=new T.Color(),finger=new T.Vector3(),tip=new T.Vector3()
 let count=0,first=true
 function part(p,q,r,w,col,pad=.54){
  n.subVectors(q,p)
  ob.scale.set(r,n.length()*.5+pad*r,w)
  ob.position.copy(p).lerp(q,.5)
  ob.quaternion.setFromUnitVectors(up,n.normalize())
  ob.updateMatrix()
  mesh.setMatrixAt(count,ob.matrix)
  if(first)mesh.setColorAt(count,color.setHex(col))
  count++
 }
 return function update(rig){
  count=0
  for(let i=0;i<2;i++){
   const sign=i?1:-1
   const hand=rig.hands[i],open=hand.free
   const pt=(out,x,y,z)=>out.set(sign*x,y,z).applyQuaternion(hand.rotation).add(hand.pivot)
   // The shoulder pads ride on the torso. Fill the fold beneath each
   // pad with a short sleeve that follows the upper arm through the pull.
   a.set(sign*.18,.341,i?.385:.502).applyMatrix4(rig.matrices[3])
   b.set(i?.182:-.193,i?.09:.113,i?.414:.563).applyMatrix4(rig.matrices[5+2*i])
   part(a,t.copy(a).lerp(b,.33),.076,.074,0x41332a,.76)
   part(t.copy(b).lerp(a,.17),b,.061,.061,0x392d26,.8)
   // A shaped gauntlet closes the cut at the original cuff.
   a.set(...(i?[.182,.09,.414]:[-.193,.113,.563])).applyMatrix4(rig.matrices[6+2*i])
   b.copy(hand.wrist)
   a.lerp(b,.51)
   part(a,b,.061,.059,dark,.44)
   for(let j=0;j<3;j++){
    t.copy(a).lerp(b,.21+j*.13)
    part(t,seam.copy(b).lerp(a,.75-j*.13),.064,.063,j===1?brass:edge,.075)
   }
   pt(a,.033,.05,0)
   part(b,a,.053,.058,palm)
   part(pt(a,.049,.042,-.04),pt(b,.049,.042,.044),.037,.034,dark)
   part(pt(a,.011,.052,-.04),pt(b,.011,.052,.041),.029,.028,knuckle)
   for(let j=0;j<4;j++){
    const z=(j-1.5)*.0245,reach=j===0?.86:j===1?1:j===2?.97:.9
    pt(finger,.009,.057,z)
    for(let k=0;k<4;k++){
     const angle=[.21,.96,1.91,2.66][k]*(1-open)+open*(.09+.11*k)
     const length=[.042,.038,.035,.026][k]*reach
     tip.set(-sign*length*Math.cos(angle),-length*Math.sin(angle),open*z*.105)
      .applyQuaternion(hand.rotation).add(finger)
     part(finger,tip,.0158-.0012*k,.0144-.0009*k,k?dark:knuckle,.79)
     finger.copy(tip)
    }
   }
   part(pt(a,.065,.045,.023),pt(b,.04,.012,.073),.024,.022,palm)
   part(b,pt(a,.015+.034*open,-.026,.069+.048*open),.021,.02,knuckle)
  }
  first=false
  mesh.count=count
  mesh.instanceMatrix.needsUpdate=true
 }
}

export function handle(rider){
 const points=[[-.123,-.22],[.056,-.222],[.493,-.205],[.63,-.182],[.795,-.154],[.89,-.132]]
 const shaft=new T.MeshStandardMaterial({color:0x4b2818,roughness:.51})
 const wrap=new T.MeshStandardMaterial({color:0x34201a,roughness:.67})
 const ring=new T.MeshStandardMaterial({color:0xb28240,metalness:.62,roughness:.35})
 function section([z0,y0],[z1,y1],radius,material){
  const length=Math.hypot(z1-z0,y1-y0)
  const wood=new T.Mesh(new T.CylinderGeometry(radius,radius,length+.003,18),material)
  wood.position.set(.006,(y0+y1)/2,(z0+z1)/2)
  wood.rotation.x=Math.atan2(z1-z0,y1-y0)
  rider.add(wood)
 }
 for(let i=1;i<points.length;i++)section(points[i-1],points[i],i<3?.031:.027,shaft)
 section([-.036,-.224],[.261,-.213],.033,wrap)
 section([-.041,-.224],[-.031,-.224],.034,ring)
 section([.257,-.213],[.269,-.213],.034,ring)
}
