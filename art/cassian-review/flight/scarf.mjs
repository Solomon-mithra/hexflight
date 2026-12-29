import * as T from 'three'

// Each ribbon starts inside the folded cravat, in the rider's rest space.
const dyes=[0xab2b43,0xcf302e,0xbe97ed,0x29ad9e,0xf2a537,0x4b91ed,0xa93360]
const {sin,cos}=Math
const rows=36,across=[-1,-.92,-.81,-.42,0,.42,.81,.92,1]

export function scarf(parent,rig,id,{surface,flow}){
 const cloth=new T.PlaneGeometry(1,1,across.length-1,rows)
 const p=cloth.attributes.position
 p.setUsage(T.DynamicDrawUsage)
 const wool=new T.Color(dyes[id]),braid=new T.Color(0xf4c57a),colors=[]
 for(let i=0;i<=rows;i++){
  for(const s of across){
   const trim=Math.abs(s)===.92||i===rows-3||i===rows-5
   const c=trim?braid:wool
   colors.push(c.r,c.g,c.b)
  }
 }
 cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const tail=new T.Mesh(cloth,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91}))
 tail.name='Trailing scarf'
 tail.frustumCulled=false
 parent.add(tail)
 const center=new T.Vector3(),skull=new T.Vector3(),dir=new T.Vector3(),width=new T.Vector3()
 const side=new T.Vector3(),out=new T.Vector3()
 return f=>{
  const wave=f.wave+id*1.72
  const pressure=Math.min(1.26,.22+flow.front/39)
  // The lighter ribbon sees the same air as the leading edge of the cape.
  const drift=.94*flow.side-.12*f.roll
  // Same shoulder/skull blend as COWL at this point on its rear edge.
  center.set(.082,.462,.4)
  skull.copy(center).applyMatrix4(rig.matrices[4])
  center.applyMatrix4(rig.matrices[3]).lerp(skull,.505)
  out.set(.65,.48,-1).transformDirection(rig.matrices[3])
  side.set(1,0,0).transformDirection(rig.matrices[3])
  for(let i=0;i<=rows;i++){
   const u=i/rows,root=Math.max(0,1-3*u)**2
   const bend=.81*wave-7*u
   const flutter=1.37*wave-13*u
   // Integrate the tangent in equal steps so the cloth can curl and
   // change direction without gaining length when the rider falls.
   dir.set(.27+drift+pressure*(.33*sin(bend)+.17*sin(flutter)),
     -.27+.46*flow.lift+.27*pressure+.26*f.tuck+pressure*(.55*cos(bend)+.32*sin(flutter+.8))*(.46+u),
     -1).normalize().lerp(out,root).normalize()
   if(i)center.addScaledVector(dir,.615/rows)
   // Carry the ribbon frame around the curve so it cannot flip when
   // the rider tumbles and the wind aligns with the torso.
   side.addScaledVector(dir,-side.dot(dir)).normalize()
   width.copy(side).applyAxisAngle(dir,.55+.67*sin(bend+.6)+.37*cos(flutter))
   const radius=.039-.017*root
   const height=surface(center.x,center.z)+.014+radius*Math.abs(width.y)
   const lift=Math.max(0,height-center.y)*Math.min(1,u*8)
   for(let j=0;j<across.length;j++){
    const s=across[j],a=s*radius
    const notch=-.024*(1-Math.abs(s))*u**12
    p.setXYZ(i*across.length+j,center.x+width.x*a+dir.x*notch,
     center.y+lift+width.y*a+dir.y*notch,center.z+width.z*a+dir.z*notch)
   }
  }
  p.needsUpdate=true
  cloth.computeVertexNormals()
 }
}
