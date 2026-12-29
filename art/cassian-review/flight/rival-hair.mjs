import * as T from 'three'

const {sin,cos,PI,abs}=Math
const smooth=T.MathUtils.smoothstep
const v=(x,y,z)=>new T.Vector3(x,y,z)

// Hair guides from groom.py have 38 rows of seven vertices per card.
// Sample a lighter grid, preserving both the silhouette and the strand UVs.
function comb(p,tile){
 const {x,y,z}=p
 const crown=smooth(y,105,330),side=smooth(abs(x),194,320)
 const top=smooth(y,244,466),front=smooth(z,219,379)
 const short=tile===4, tied=tile===1||tile===3||tile===5
 const squeeze=short?.25:tied?.20:.07
 p.x*=1-squeeze*side*(.42+.58*crown)
 p.y-=top*(short?117:tied?75:tile===2?43:0)
 p.z-=front*crown*(short?83:tied?64:tile===2?31:0)
 p.z+=smooth(-z,180,414)*(short?80:tied?61:0)
 if(tied){
  // Pull the fringe back for a high, softly rounded hairline.
  const lift=front*crown*(1-smooth(y,274,440))
  p.y+=lift*(6+10*cos(x*.013))
  p.z-=lift*7
 }
 if(tile===1){
  p.y+=smooth(-z,110,380)*55
  p.z-=crown*front*30
  p.x*=1-.11*side
 }
 if(tile===3)p.y-=front*crown*93*smooth(-x,-165,80)
 if(tile===5)p.y-=front*crown*120*smooth(x,-60,145)
 if(tile===3)p.x-=top*58
 if(tile===5)p.x+=top*46
 if(tile===0)p.x+=top*42
 if(short||tile===2){
  const k=short?.081:.048
  const amplitude=(short?7:13)*smooth(y,90,245)
  p.y+=amplitude*sin(k*x+cos(k*z))*sin(k*z)
  p.z+=amplitude*cos(k*y+sin(k*x))*cos(k*x)
 }
 return p
}

function wind(mat,clock){
 mat.onBeforeCompile=s=>{
  s.uniforms.air=clock
  s.vertexShader='uniform vec3 air;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float tail=1.-smoothstep(.165,.389,position.z);
   float crest=smoothstep(.598,.713,position.y);
   float wave=air.x+position.z*24.+position.x*7.;
   transformed.x+=(tail+.075*crest)*(.038*sin(wave)+.10*air.y)*air.z;
   transformed.y+=(tail+.12*crest)*.031*sin(wave*1.18)*air.z;`)
  if(!mat.map){
   // The compressed scalp has back-facing folds under the guide strands.
   // Shade the roots radially, keeping the woven locks independently lit.
   s.vertexShader='attribute float scalp; varying float root; varying vec3 fibreCoord;\n'+s.vertexShader.replace('#include <uv_vertex>',
    '#include <uv_vertex>\nroot=scalp;fibreCoord=position;')
   s.fragmentShader='varying float root; varying vec3 fibreCoord;\n'+s.fragmentShader
    .replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     if(root>.5&&!gl_FrontFacing)normal=-normal;
     float noise=fract(sin(dot(floor(fibreCoord*1155.),vec3(34.14,7.87,62.56)))*43758.5);
     diffuseColor.rgb*=.75+.44*noise;`)
    .replace('#include <lights_physical_fragment>',`
     #include <lights_physical_fragment>
     material.specularColor*=mix(.29,.045,root); material.specularColorBlended=material.specularColor;`)
  }
  if(mat.map)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec4 fibres=texture2D(map,vMapUv);
    diffuseColor*=vec4(vec3(clamp(fibres.r*8.,.13,2.8)),fibres.a);`)
 }
 return mat
}

function batch(material){
 const pos=[],rgb=[],uv=[],index=[]
 return {
  add(p,c,u=0,w=0){
   pos.push(p.x,p.y,p.z)
   rgb.push(c.r,c.g,c.b)
   uv.push(u,w)
  },
  get count(){return pos.length/3},
  index,
  mesh(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   if(material.map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(index)
   g.computeVertexNormals()
   return new T.Mesh(g,material)
  }
 }
}

// Sweep the extra locks around each style's guide curves. The small ridges
// and colour variation follow each strand throughout the braid or knot.
function locks(out,face,shape,random,roots){
 const tile=face.tile,colour=new T.Color(face.hair)
 function rope(path,radius,steps,rings,shade,metal=false){
  const first=out.count,curve=new T.CatmullRomCurve3(path)
  curve.arcLengthDivisions=steps*2
  const frame=curve.computeFrenetFrames(steps,false)
  const phase=random()*PI
  for(let i=0;i<=steps;i++){
   const t=i/steps,centre=curve.getPointAt(t)
   const width=radius*(1-.38*t)*(1-.97*smooth(t,.86,1))
   for(let j=0;j<rings;j++){
    const a=j*2*PI/rings+.34*sin(t*4+phase)
    const f=1+.074*sin(j*27+phase)
    const p=centre.clone().addScaledVector(frame.normals[i],width*f*cos(a)).addScaledVector(frame.binormals[i],width*f*sin(a))
    const c=metal?new T.Color(0xc79453):colour.clone()
    out.add(shape(p),c.multiplyScalar(shade*(.69+.27*sin(phase+j*35))))
    if(i){
     const a=first+i*rings+j,b=first+i*rings+(j+1)%rings
     out.index.push(a-rings,b-rings,a,b-rings,b,a)
    }
   }
  }
 }
 if(tile===1||tile===3){
  const bun=tile===1
  for(let j=0;j<(bun?18:9);j++){
   const phase=j*PI*2/3,offset=random()*22
   const path=[]
   for(let i=0;i<=40;i++){
    const t=i/40
    if(bun){
     const a=t*PI*2.35+j*.39,b=3*a+phase,r=96+36*sin(b)+offset
     path.push(v(r*cos(a),398+r*sin(a),-269+75*cos(b)-t*32))
    }else{
     const a=t*26+phase,r=(58-29*t)*(.92+.07*sin(j*11))
     path.push(v(r*cos(a)+offset-34*t,207-112*t+89*sin(t*3)+r*.61*sin(2*a),-261-829*t))
    }
   }
   rope(path,bun?38:44,bun?24:54,8,.51+random()*.78)
  }
  if(!bun){
   for(const t of [.126,.852]){
    const path=[]
    for(let i=0;i<=18;i++){
     const a=i/18*PI*3,r=117-69*t
     path.push(v(r*cos(a)+9-34*t,207-112*t+89*sin(t*3)+r*.69*sin(a),-261-829*t-i*1.3))
    }
    rope(path,12,28,6,1,true)
   }
  }
 }
 if(tile===5){
  for(let j=0;j<34;j++){
   const path=[],a=random()*6.28
   for(let i=0;i<=12;i++){
    const t=i/12
    const r=(44+64*t)*(.6+random()*.37)
    path.push(v(r*cos(a+t*5)+72*sin(t*6),226-260*t+112*sin(t*4)+r*sin(a+t*7),-268-(546+random()*31+j*7)*t))
   }
   rope(path,15+random()*24,22,6,.54+random()*.65)
  }
 }
 // Helical locks over the hairline and temples, from tight coils to ringlets.
 if(tile===2||tile===4){
  const coils=tile===4
  for(let j=0;j<(coils?360:77);j++){
   const a=(random()-.5)*PI*1.27,b=.24+random()*.98
   const dir=v(sin(a)*sin(b),cos(b),cos(a)*sin(b))
   const right=v(cos(a),0,-sin(a)),up=dir.clone().cross(right)
   const root=coils?roots[Math.floor(random()*roots.length)]:v(dir.x*311,120+dir.y*325,dir.z*384-4)
   if(coils){
    dir.copy(root).sub(v(0,126,0)).normalize()
    right.crossVectors(v(0,1,0),dir).normalize()
    up.crossVectors(dir,right)
   }
   const path=[],r=(coils?18:20)*(.68+random()*.62)
   for(let i=0;i<=12;i++){
    const t=i/12,angle=t*8+j
    path.push(root.clone().addScaledVector(right,r*cos(angle)).addScaledVector(up,r*sin(angle)).addScaledVector(dir,r*(coils?1.4*sin(PI*t)-.41:1.4*sin(PI*t)-1.04)))
   }
   rope(path,r*.66,coils?8:10,coils?4:5,.51+random()*.65)
  }
 }
 if(tile===1||tile===3||tile===5){
  for(const side of [-1,1])for(let i=0;i<12;i++){
   const x=side*(234+random()*34)
   const length=(tile===1?148:tile===5?230:284)*(.63+.52*random())
   rope([v(x*.63,195,201),v(x,128,161),v(x*1.03,86,127),v(x*.95,84-length*.43,118),v(x*1.09,86-length*.81,88),v(x*1.03,86-length,36)],1+random()*4,14,4,.7+random()*.48)
  }
 }
}

export function dressHair(group,cap,groom,face,local,shape){
 const air={value:new T.Vector3()},base=new T.Color(face.hair)
 const solid=batch(wind(new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.97}),air))
 const strands=batch(wind(new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91,map:groom.material.map,
  alphaToCoverage:true,alphaTest:.38}),air))
 const remap=new Map(),p=new T.Vector3(),smoothNormals=[],roots=[]
 const attrs=cap.mesh.geometry.attributes
 for(const id of cap.idx){
  if(!remap.has(id)){
   remap.set(id,solid.count)
   p.fromBufferAttribute(attrs.position,id).applyMatrix4(local)
   comb(p,face.tile)
   if(face.tile===4&&p.y>-80)roots.push(p.clone())
   solid.add(shape(p),base.clone().multiplyScalar(.46*(.72+.28*attrs.color.getX(id))))
   p.sub(v(0,.59,.51)).normalize()
   smoothNormals.push(p.x,p.y,p.z)
  }
  solid.index.push(remap.get(id))
 }
 let seed=face.tile+731
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 locks(solid,face,shape,random,roots)
 const {position,uv,color}=groom.geometry.attributes
 for(let start=0;start<position.count;start+=266){
  const layer=start/266%4
  if(face.tile===4||layer===3)continue
  const offset=strands.count,shade=.81+.38*random()
  for(let i=0;i<=16;i++)for(let j=0;j<=3;j++){
   const id=start+Math.round(i*37/16)*7+j*2
   p.fromBufferAttribute(position,id).applyMatrix4(local)
   strands.add(shape(comb(p,face.tile)),base.clone().multiplyScalar(color.getX(id)*shade),uv.getX(id),uv.getY(id))
   if(i&&j){
    const n=offset+i*4+j
    strands.index.push(n-5,n-4,n-1,n-4,n,n-1)
   }
  }
 }
 const scalp=solid.mesh(),cards=strands.count?strands.mesh():null
 scalp.geometry.attributes.normal.array.set(smoothNormals)
 scalp.geometry.setAttribute('scalp',new T.BufferAttribute(new Float32Array(solid.count).fill(1,0,remap.size),1))
 scalp.name=face.name+' locks'
 group.add(scalp)
 if(cards){cards.name=face.name+' strands';group.add(cards)}
 group.userData.update=(bot,time=0)=>air.value.set(time*7+face.tile,bot.roll||0,Math.min(1.45,(bot.speed||0)/46))
 return [scalp,cards]
}
