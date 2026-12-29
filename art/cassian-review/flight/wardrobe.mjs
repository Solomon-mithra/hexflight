import * as T from 'three'
import {point} from './route.mjs'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {skinMaterial} from './rider.mjs'
import {createPose} from './pose.mjs'
import {flightCape} from './cape.mjs'
import {waistcoat} from './waistcoat.mjs'
import {scarf} from './scarf.mjs'
import {gloves} from './gloves.mjs'
import {random} from './dynamics.mjs'

// Field dress, ordered by starting number. Panel measurements are
// relative to the waist seam, so that the grip and legs stay registered.
const cuts=[
 // cloth, lining, braid, collar, width, stature, coat length, flare
 ['#922d21','#391b1d','#ecb565','#331c17',1.095,1.054,1.12,1.10],
 ['#593d84','#291941','#d6dfec','#dec9bb',.87,.967,1.24,1.29],
 ['#125d53','#102829','#d29e58','#142423',1.13,1.10,.78,.90],
 ['#be722b','#552621','#f4d481','#3a2920',.9,.953,.84,1.19],
 ['#214d88','#122943','#bccbd7','#172232',1,1.01,1.08,1.02],
 ['#9a294b','#421730','#e5ae70','#68213a',.875,1.025,1.19,1.03]
]

// Hand-drawn embroidery is baked into a mipmapped texture once at load.
// Different motifs and cuts keep the riders identifiable from behind.
function tapestry(id,source){
 const [cloth,lining,gilt]=cuts[id]
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=1280
 const ctx=canvas.getContext('2d'),rand=random(84+id)
 ctx.fillStyle=cloth;ctx.fillRect(0,0,768,1280)
 const stroke=(x,y,u,v,c,w=3)=>{
  ctx.strokeStyle=c;ctx.lineWidth=w
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
 }
 const shape=(d,c,w=0)=>{
  const path=new Path2D(d)
  if(w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(path)}
  else{ctx.fillStyle=c;ctx.fill(path)}
 }
 if(id===0){
  for(let i=0;i<3;i++){
   const h=550+i*158
   shape(`M0 ${h} L384 ${h+210} L768 ${h} v61 L384 ${h+271} L0 ${h+61}Z`,lining)
   shape(`M0 ${h} L384 ${h+210} L768 ${h}`,gilt,5)
  }
 }else if(id===1){
  for(let y=0;y<1280;y+=65)for(let x=y%130?4:32;x<800;x+=61){
   shape(`M${x} ${y} q26 -47 0 -57 q-26 10 0 57`,'#e2dcff42',2)
  }
  for(let i=0;i<18;i++)shape(`M${i*45} 1278 q-42 -111 0 -165 q42 54 0 165`,gilt,5)
 }else if(id===2){
  for(let x=-1120;x<950;x+=100){
   stroke(x,0,x+998,1280,lining,44)
   stroke(x+26,0,x+1024,1280,'#d7b98380',3)
  }
  stroke(56,0,737,590,lining,106)
  stroke(56,0,737,590,gilt,7)
 }else if(id===3){
  for(let x=0;x<768;x+=96){
   stroke(x,0,x,1280,'#5e25255c',41)
   stroke(x+24,0,x+24,1280,gilt,4)
   shape(`M${x-55} 1280 l55 -145 l55 145`,lining)
  }
 }else if(id===4){
  for(const sign of [-1,1])for(let x=-1280;x<2200;x+=116){
   stroke(x,0,x+sign*1130,1280,'#08122195',10)
   stroke(x+7,0,x+7+sign*1130,1280,'#87c7e8aa',3)
  }
  ctx.fillStyle=lining;ctx.fillRect(295,0,178,1280)
  for(const x of [295,473])stroke(x,0,x,1280,gilt,11)
 }else{
  for(let i=0;i<1340;i+=119){
   for(const [dx,w,c] of [[0,53,'#2b1828aa'],[11,6,'#f6b48688'],[63,12,'#2d1424be']]){
    stroke(i+dx,0,i+dx,1280,c,w);stroke(0,i+dx,768,i+dx,c,w)
   }
  }
 }
 for(const x of [78,690]){
  stroke(x,0,x,1280,lining,52)
  stroke(x,0,x,1280,gilt,6)
 }
 for(const y of [288,1190,1230]){
  stroke(0,y,768,y,lining,38)
  stroke(0,y,768,y,gilt,6)
 }
 for(let i=0;i<760;i+=23)stroke(i,1210,i+13,1210,gilt,4)
 ctx.save()
 ctx.translate(384,262);ctx.scale(.89,.68)
 const sides=[4,8,3,12,6,5][id]
 ctx.rotate([Math.PI/4,0,0,0,.53,Math.PI][id])
 const plate='M'+Array.from({length:sides},(_,i)=>{
  const a=i*Math.PI*2/sides
  return [Math.sin(a)*189,-Math.cos(a)*189].join(' ')
 }).join(' L')+' Z'
 shape(plate,lining);shape(plate,gilt,10)
 ctx.scale(.85,.85)
 shape(plate,gilt,3)
 for(let i=0;i<sides;i++){
  ctx.rotate(2*Math.PI/sides)
  shape('M0 -131 Q22 -101 12 -58 L0 -13 L-12 -58 Q-22 -102 0 -131',gilt)
 }
 ctx.restore()
 // Retain the grain, creases and wear of the original leather.
 ctx.save();ctx.globalCompositeOperation='luminosity';ctx.globalAlpha=.43
 ctx.drawImage(source,0,0,768,1280);ctx.restore()
 for(let i=0;i<40000;i++){
  const x=rand()*768,y=rand()*1280
  ctx.fillStyle=i%2?'#ffe9bd19':'#160a0e24'
  ctx.fillRect(x,y,.6+rand()*2,1+rand()*4)
 }
 const map=new T.CanvasTexture(canvas)
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

// Keep the authored UVs and skin weights. Only the index buffer changes
// with distance. Long shots use a sparser sample of the same coat pattern.
function reduce(g,triangles,sloppy=false){
 if(!g.index||g.index.count<=triangles*3)return g
 const geo=new T.BufferGeometry()
 for(const [key,attr] of Object.entries(g.attributes))geo.setAttribute(key,attr)
 const p=g.attributes.position
 const [idx]=sloppy?MeshoptSimplifier.simplifySloppy(g.index.array,p.array,3,null,triangles*3,.065):
  MeshoptSimplifier.simplify(g.index.array,p.array,3,triangles*3,.012,['Permissive'])
 geo.setIndex(new T.BufferAttribute(idx,1))
 return geo
}
// Bake the wood, metal bindings and socket in one draw, leaving an
// independent wind-driven brush and articulated hands on every mount.
function hardware(root){
 const items=[]
 root.traverse(o=>{
  if(!o.isMesh||o.userData.waistcoat||o.name==='Trailing scarf'||o.isInstancedMesh||o.material.defines?.SUIT||o.material.defines?.BRUSH)return
  if(o.name&&!/Ash_heart|Cuff|Tapered_socket|Fluted_socket|Chased_binding/.test(o.name))return
  o.updateMatrix()
  const g=o.geometry.clone().applyMatrix4(o.matrix)
  for(const key in g.attributes)if(!['position','normal'].includes(key))g.deleteAttribute(key)
  const c=new Float32Array(g.attributes.position.count*3)
  for(let j=0;j<c.length;j+=3)o.material.color.toArray(c,j)
  g.setAttribute('color',new T.BufferAttribute(c,3))
  items.push(g)
 })
 return mergeGeometries(items)
}

export async function wardrobe(hero){
 await MeshoptSimplifier.ready
 const base=hero.group.children[0]
 const find=rx=>base.children.find(o=>rx.test(o.name))
 const suit=find(/fitted_racing_coat/),coat=hero.coat
 const pieces=[]
 function piece(o,part,style,limit,far){
  if(!o)return
  const geo=reduce(o.geometry,limit,['BRUSH','WAIST'].includes(part))
  pieces.push({geo,low:reduce(geo,far,true),part,style,material:o.material})
 }
 piece(suit,'SUIT','suit',36500,4600)
 base.traverse(o=>{
  if(!o.isMesh)return
  const n=o.name
  if(/Folded_cravat/.test(n))piece(o,'COWL','scarf',6600,530)
  if(/Selvedge|Gilt_stitching/.test(n))piece(o,'COWL','trim',1152,70)
  if(/Shoulder_cap|Leather_yoke/.test(n))piece(o,'YOKE','leather',750,130)
  if(/Verdigris/.test(n))piece(o,'YOKE','stone',540,86)
  else if(/Storm_flap_trim|Collar_clasp|Brass_pin/.test(n))piece(o,'YOKE','trim',940,135)
  else if(/Storm_flap/.test(n))piece(o,'YOKE','pad',2360,260)
  if(/Doublet|Fitted_waist/.test(n))piece(o,'WAIST','leather',640,120)
  if(/Heather.*heart/.test(n))piece(o,'BRUSH','twigs',10400,690)
  if(/Heather.*sweep/.test(n))piece(o,'BRUSH','fine',4400,100)
 })
 const wood=hardware(base),woodFar=reduce(wood,610,true)
 return (bot,head)=>{
  const id=bot.id-1,[cloth,lining,gilt,collar,w,h]=cuts[id]
  const mount=new T.Group(),body=new T.Group()
  mount.name=bot.name
  mount.add(body);body.rotation.y=Math.PI;mount.scale.set(w,h,1)
  const rig=createPose(),updateHands=gloves(body)
  const wind={value:new T.Vector4()},whisk={value:0}
  const uniforms={joints:{value:rig.matrices},wind,whisk,fibres:{value:new T.Vector2()}}
  const map=tapestry(id,coat.material.map.image)
  const cape=flightCape(map,rig,bot.id,cuts[id][6],cuts[id][7])
  body.add(cape.mesh)
  const updateScarf=scarf(body,rig,bot.id,cape)
  waistcoat(body,rig,bot.id,cape.coverHeight)
  const lod=[],glove=body.children[0]
  function add(geo,low,mat){
   const mesh=new T.Mesh(geo,mat)
   body.add(mesh);mesh.frustumCulled=false
   lod.push({mesh,geo,low})
   return mesh
  }
  const materials=new Map()
  for(const {geo,low,part,style,material} of pieces){
   let mat=materials.get(part+style)
   if(!mat){
    mat=material.clone()
    if(style==='suit'){
     mat.color.set([0xfcd8bd,0xe9dbff,0xbdded3,0xffe8c6,0xc4d9fa,0xfde4e3][id])
    }else if(style==='stone'){
     mat.color.set(cloth);mat.metalness=.2;mat.roughness=.23
    }else if(['pad','scarf'].includes(style)){
     mat.map=map
     if(style==='scarf'){mat.map=coat.material.map;mat.color.set(collar).multiplyScalar(2.8)}
     else mat.color.set(style==='pad'&&id%2?0xfff2e5:0xe0d6d1)
    }else if(style==='trim'){
     mat.color.set(gilt);mat.metalness=.61;mat.roughness=.38
    }else if(style==='leather')mat.color.set(lining)
    mat=skinMaterial(mat,[part],uniforms)
    materials.set(part+style,mat)
   }
   add(geo,low,mat)
  }
  add(wood,woodFar,new T.MeshStandardMaterial({vertexColors:true,metalness:.29,roughness:.53}))
  body.add(head);head.matrixAutoUpdate=false
  let detail
  function setDetail(near){
   if(near===detail)return
   detail=near
   for(const {mesh,geo,low} of lod)mesh.geometry=near?geo:low
   head.userData.detail?.(near)
  }
  const dye=new T.Color(bot.color)
  return {mount,rig,head,dye,setDetail,draw(b,f,camera,force=false){
   const dz=f.s-b.s,load=b.fall
   const p=point(b.s,b.lane)
   mount.position.set(p.x,b.y+(load?.drop||0)+.054*Math.sin(f.time*3+b.id),p.z-point(f.s).z)
   const distance=camera.position.distanceToSquared(mount.position)
   mount.visible=force||((!f.cruising||!!f.entry)&&Math.abs(dz)<160&&distance>3.62)
   if(!mount.visible)return
   const near=force||distance<19**2
   setDetail(near)
   rig.update(b);cape.update(b);updateScarf(b)
   head.matrix.copy(rig.matrices[4]);head.matrixWorldNeedsUpdate=true
   head.userData.update?.(b,f.time)
   glove.visible=near||distance<36**2
   if(glove.visible)updateHands(rig)
   const speed=Math.min(1.5,.2+b.speed/44)
   wind.value.set(b.wave,speed,b.tuck*.63+.17+.22*Math.sin(b.wave*.45),b.tuck)
   whisk.value=-b.roll*.51
   mount.rotation.set(b.pitch+(load?.pitch||0),b.yaw,b.roll+(load?.bank||0),'YXZ')
   cape.mesh.material.emissive.copy(dye).multiplyScalar(.023+.48*b.cast+.47*b.impact)
  }}
 }
}
