"""Mesh repair in head coordinates. One unit = 0.332 mm. Eyes face +Z."""
from meshwriter import *
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt
def depth_field(v,f):
 # Rasterise the front-facing sculpt for the cheek/temple/brow attachment points.
 x,y,z=v.T
 limited=(z>145)&(np.abs(x-20)<244)&(np.abs(y-50)<123)
 depth=np.zeros((240,512))
 for face in f[limited[f].all(1)]:
  tri=v[face]
  a,b,c=tri
  h,k=np.floor(tri[:,:2].min(0)).astype(int)
  i,j=np.ceil(tri[:,:2].max(0)).astype(int)
  if h< -224 or i>265 or k< -69 or j>168:continue
  ab=b-a;ac=c-a
  det=ab[0]*ac[1]-ab[1]*ac[0]
  if abs(det)<.0001:continue
  sx=np.arange(h,i+1)[None,:]-a[0];sy=np.arange(k,j+1)[:,None]-a[1]
  r=(sx*ac[1]-sy*ac[0])/det;t=(sy*ab[0]-sx*ab[1])/det
  mask=(r>=-.0001)&(t>=-.0001)&(r+t<=1.0001)
  chunk=depth[k+70:j+71,h+225:i+226]
  chunk[:]=np.maximum(chunk,np.where(mask,a[2]+ab[2]*r+ac[2]*t,0))
 depth=depth[tuple(distance_transform_edt(depth==0,return_distances=False,return_indices=True))]
 soft=gaussian_filter(depth,3.9)
 def sample(x,y):return map_coordinates(soft,[y+70,x+225],order=1,mode='nearest')
 return sample

def portrait(g,hp,hn,hu,hf,hm,V,rot):
 v=hp.astype(float)*1000
 x,y,z=v.T
 def world(p): return p@rot.T*.166+[21,275,257]
 def shape(name,mat,p,uv=None,tint=None,reverse=False,normal=None):
  f=grid(*p.shape[:2],reverse)
  a=p.reshape(-1,3)
  ns=normals(a,f) if normal is None else normal.reshape(-1,3)
  g.add(name,mat,world(a),ns@rot.T,None if uv is None else uv.reshape(len(a),2),f,None if tint is None else tint.reshape(len(a),-1))
 # Base landmarks in sculpt space and in the high resolution albedo.
 pairs=[
 (-140,170,362,378),(20,180,562,359),(176,170,781,372),
 (-165,91,339,482),(-99,94,406,480),(-19,84,508,501),(22,86,557,492),(54,82,603,495),(140,96,715,471),(199,88,790,481),
 (-166,5,335,600),(-72,3,441,599),(21,3,556,595),(114,3,686,593),(203,4,826,589),
 (-30,-70,491,682),(21,-60,551,670),(74,-72,627,682),(21,-97,555,713),
 (-116,-151,398,810),(-56,-154,475,806),(21,-141,564,798),(100,-155,664,802),(164,-148,766,806),
 (24,-181,572,835),(22,-234,593,920),(26,-276,604,974),(-140,-90,366,729),(183,-89,810,727)]
 specs=[]
 for sign in [-1,1]:
  cx=21+sign*95;cy=55+sign*1.4
  # t increases from temporal to nasal along the upper lid.
  def lid(a):
   c=np.cos(a);s=np.sin(a)
   px=40*c
   py=3.1*c+np.where(s>=0,10.1,9.1)*s*(1-.14*c)
   return px,py
  def image_lid(a):
   c=np.cos(a);s=np.sin(a)
   return ((445 if sign<0 else 689)+sign*c*(55 if sign<0 else 59),
     (533 if sign<0 else 530)-c*(5 if sign<0 else 4)-np.where(s>0,18,13.6)*s*(1-.155*c))
  for a in np.arange(10)*np.pi/5:
   dx,dy=lid(a);px,py=image_lid(a)
   pairs.append((cx+sign*dx,cy+dy,px,py))
  specs.append((sign,cx,cy))
 p=np.array(pairs)
 mapping=RBFInterpolator(p[:,:2],p[:,2:]/1254,smoothing=.1)
 def tex(x,y):return mapping(np.stack([x.ravel(),y.ravel()],axis=1)).reshape(*x.shape,2)
 # Cut away the two collapsed eye sockets, keeping the underlying skin around them.
 keep=np.ones(len(x),bool)
 for sign,cx,cy in specs:
  keep &= ~((((x-cx)/56)**2+((y-cy)/26)**2<1)&(z>180))
 bodymat=g.material("Face, ears and neck",'fff7f1',.9,0,hm[:1],True)
 # Tint dark roots without carrying baked metallic flecks around the skull.
 from PIL import Image
 import io
 sampler=np.asarray(Image.open(io.BytesIO(hm[0])))
 col=sampler[(hu[:,1]*len(sampler)).astype(int),(hu[:,0]*sampler.shape[1]).astype(int),:3].astype(float)
 hairzone=(y>np.interp(abs(x-15),[0,139,185,219,280,350],[230,213,181,125,96,50]))|((z<-80)&(y>-190))|((abs(x-14)>204)&(z>67)&(y>-12))
 roots=(hairzone&(col[:,0]<col[:,2]+29))|(z<-257)|(y>310)
 face_idx=hf[keep[hf].all(axis=1)]
 matting=roots[face_idx].sum(axis=1)>=2
 temple=(y<100)&(z>97)&(abs(x-14)<258)
 matting&=~temple[face_idx].any(axis=1)
 def addpart(name,m,fs,uv,shade):
  ix,nf=np.unique(fs.flatten(),return_inverse=True)
  g.add(name,m,V[ix],hn[ix]@rot.T,uv[ix] if uv is not None else None,nf.reshape(-1,3),shade[ix])
 addpart('Cassian | base sculpt',bodymat,face_idx[~matting],hu,np.ones_like(col))
 tint=np.clip((col[:,1]+15)/64,.33,1.5)
 addpart('Curls | foundation',g.material('Dark chestnut','34271f',.95,0,[],True),face_idx[matting],None,np.tile(tint[:,None],(1,3)))
 from groom import groom
 groom(g,v,world)
 # The portrait is UV-registered to the facial surface, fading into the existing
 # ears, temples and hairline. Base mesh and retouched face share the same edges.
 skin=Path("source/skin.webp").read_bytes()
 base=g.material('Skin | cheeks and brow','e5d8d0',.84,0,[skin])
 g.g['materials'][base]['alphaMode']='BLEND'
 brow=smooth((y+20)/54)*smooth((140-y)/62)
 side=abs(x-20)
 distance=smooth((211+9*brow-side)/(91-28*brow))*smooth((z-171+8*brow)/(108-46*brow))*smooth((209-y)/76)*smooth((y+268)/89)
 distance*=smooth((hn[:,2]+.025)/.41)
 region=keep&(z>103)&(y<244)&(y>-295)&(abs(x-20)<234)
 fs=hf[region[hf].all(1)]
 ix,fs=np.unique(fs.flatten(),return_inverse=True);fs=fs.reshape(-1,3)
 vertex=np.ones((len(ix),4));vertex[:,3]=distance[ix]
 g.add("Cassian | facial albedo",base,V[ix]+(hn[ix]@rot.T)*.14,hn[ix]@rot.T,
     tex(x[ix],y[ix]),fs,vertex)
 depth=depth_field(v,hf)
 lids=g.material('Orbital skin','e5d8d0',.84,0,[],True)
 g.g['materials'][lids]['pbrMetallicRoughness']['baseColorTexture']=g.g['materials'][base]['pbrMetallicRoughness']['baseColorTexture']
 sclera=g.material('Sclera | moist film','ffffff',.285,.02,double=True)
 iris=g.material('Hazel | radial fibres','ffffff',.31,0,double=True)
 pupil=g.material('Pupils','100d0b',.32,0,double=True)
 lash=g.material('Umber lash line','3a2018',.66,0,double=True)
 glint=g.material('Corneal reflection','eeeae0',.075,0,double=True)
 g.g['materials'][glint]['emissiveFactor']=[1.,1.,1.]
 for sign,cx,cy in specs:
  side='Left' if sign>0 else 'Right'
  a=np.linspace(0,2*np.pi,145)[None,:];c=np.cos(a);s=np.sin(a)
  u,w=lid(a)
  # Corneal sag over ellipsoidal eyeballs. Span to the outer canthus drops
  # rearward to wrap the globe away from the bridge of the nose.
  def eyeball(dx,dy):
   return 298+sign*4-.266*dx+np.sqrt(np.maximum(4,54**2-(dx*.975)**2-(dy*1.09)**2))-54
  r=np.linspace(.0001,1.012,31)[:,None]
  X=u*r;Y=w*r
  Z=eyeball(X,Y)
  upper=np.clip((Y+6)/18,0,1)
  shadow=(1-.87*upper**1.39)*(1-.62*smooth((r-.50)/.50))*(1-.53*(X/40)**2)
  redness=smooth((-X-18)/17)
  rgbv=(np.array(rgb('9a887b'))[None,None,:]*(1-.69*redness[:,:,None]*np.array([.25,1,1])))*shadow[:,:,None]
  shape(side+' | globe',sclera,np.stack([cx+sign*X,cy+Y,Z],-1),tint=rgbv,reverse=sign>0)
  # Orbital rings travel from the tear duct and lid edge to the original sculpt.
  # First two rings fold under the eyelid; outer edge overlaps the scan.
  q=np.linspace(0,1,35)[:,None]
  dx=u+(84*c-u)*q
  dy=w+((55*s+2*c)-w)*q
  X=cx+sign*dx;Y=cy+dy
  z_outer=depth(X,Y)
  ez=eyeball(u,w)
  upper=smooth(s*5+.42)
  roll=2.85*np.exp(-((q-.135)/.105)**2)+upper*2.05*np.exp(-((q-.25)/.091)**2)
  transition=smooth((q-.115)/(.65+.01*upper))
  target=ez+2.05+roll+q*(2+upper*6)
  Z=target*(1-transition)+(z_outer+.46)*transition
  Z-=smooth((q-.89)/.11)*3.9
  Z[0,:]=ez-1.8
  coords=tex(X,Y)
  shade=1.-.34*np.exp(-((q-.04)/.095)**2)*upper
  shape(side+' | sculpted lids',lids,np.stack([X,Y,Z],-1),coords,np.repeat(shade[:,:,None],3,axis=2),sign>0)
  # Tapered lash line follows the upper lid.
  al=np.linspace(.06,np.pi-.08,78)
  lx,ly=lid(al)
  lashpath=np.stack([cx+sign*lx,cy+ly,eyeball(lx,ly)+4.95],1)
  g.add(side+' | lash roots',lash,*tubes([world(lashpath)],(.18+.67*np.sin(al))*.166,8))
  # Independent slightly domed iris, limbal ring and recessed dark pupil.
  rng=np.random.default_rng(21+sign)
  angles=np.linspace(0,2*np.pi,185)[None,:]
  R=np.linspace(.001,1,28)[:,None]
  X=-1.15+18.5*R*np.cos(angles);Y=3.48+18.5*R*np.sin(angles)
  Z=eyeball(X,Y)+.37+.85*(1-R**2)
  fibre=(1+.21*np.sin(77*angles+3*R)+.15*np.cos(126*angles-2*R)+.11*np.cos(43*angles+R*9))
  fibre*=rng.uniform(.88,1.09,X.shape)
  ring=(.14+.86*smooth((1-R)/.22))*(.40+.6*smooth((R-.30)/.25))
  shadow=1-.85*smooth((Y+2)/14)
  iris_col=np.array(rgb('704d30'))*(1-R[:,:,None]) + np.array(rgb('494633'))*R[:,:,None]
  color=iris_col*(shadow*ring*fibre)[:,:,None]
  shape(side+' | hazel iris',iris,np.stack([cx+sign*X,cy+Y,Z],-1),tint=color,reverse=sign>0)
  X=-1.15+7.35*R*np.cos(angles);Y=3.48+7.35*R*np.sin(angles)
  Z=eyeball(X,Y)+1.37-.1*R**2
  shape(side+' | pupil',pupil,np.stack([cx+sign*X,cy+Y,Z],-1),reverse=sign>0)
  for k,(hx,hy,size) in enumerate([(-5.1,6.75,1.49),(-1.5,7.4,.81)]):
   X=-1.15+hx*sign+size*R[::6]*np.cos(angles[:,::4]);Y=hy+size*.79*R[::6]*np.sin(angles[:,::4])
   shape(side+' | catchlight '+str(k),glint,np.stack([cx+sign*X,cy+Y,eyeball(X,Y)+1.56],-1),reverse=sign>0)
