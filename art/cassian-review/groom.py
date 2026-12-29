"""Hair cards in head space, swept along cubic 3D guides with free tips."""
from meshwriter import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d

def groom(g,v,world):
 rng=np.random.default_rng(39406)
 origin=np.array([11.,135.,-6.])
 def unit(a):return a/np.maximum(1e-6,np.linalg.norm(a,axis=-1,keepdims=True))
 # Use the upper envelope of the sculpt as a guide. Strands lie on the
 # surface on all sides, including undercuts near the ears and nape.
 h=v-origin
 tree=cKDTree(unit(h))
 length=np.linalg.norm(h,axis=1)
 def radius(d):
  idx=tree.query(d,35)[1]
  return np.percentile(length[idx],91,axis=1)
 scalp=trimesh.creation.icosphere(subdivisions=4)
 skull=scalp.vertices*[195,257,252]+[9,144,-62]
 skull[:,1]-=smooth((-skull[:,2]-90)/135)*76
 g.add('Roots | chestnut',g.material('Under curls','221711',.97),world(skull),None,None,scalp.faces)
 # Main locks at the forehead, parted off centre.
 guides=[
 [[-32,245,305],[-34,330,404],[30,396,403],[123,362,398],[208,280,373],[327,237,296],[347,285,214]],
 [[-12,252,296],[18,368,390],[100,406,393],[219,332,341],[322,301,282],[335,354,153]],
 [[25,253,295],[79,333,373],[158,318,413],[236,217,362],[312,197,316],[364,252,241]],
 [[66,247,316],[149,290,378],[187,228,392],[278,171,330],[368,201,269],[346,253,152]],
 [[-14,251,312],[-97,330,374],[-147,379,312],[-146,423,218],[-112,464,131],[20,466,52]],
 [[-15,236,306],[-101,292,364],[-160,338,314],[-259,270,227],[-289,278,149],[-284,343,83]],
 [[-87,268,287],[-166,286,304],[-244,208,257],[-315,175,107],[-348,221,44],[-327,300,22]],
 [[-129,257,239],[-178,261,288],[-252,157,242],[-300,119,168],[-343,145,68],[-354,212,-30]],
 [[-32,306,327],[-9,415,360],[87,472,171],[188,437,62],[221,407,-116],[214,389,-219]],
 [[70,343,341],[171,431,235],[225,438,164],[254,384,5],[211,425,-90],[205,405,-210]],
 [[-4,317,334],[-74,398,287],[-130,463,170],[-243,389,92],[-253,401,-49],[-178,406,-197]]]
 for sign in [-1,1]:
  for j in range(8):
   q=j/7
   guides.append([[13+sign*176,108+q*214,172+q*82],
     [13+sign*249,137+q*239,225+55*q],
     [13+sign*317,103+q*281,151+49*q],
     [13+sign*346,92+q*258,58],
     [15+sign*328,125+q*240,-86],
     [8+sign*303,98+q*253,-193],[sign*226,49+q*273,-285]])
  for j in range(3):
   guides.append([[17+sign*194,167+j*37,185],[15+sign*250,105+j*26,177],[14+sign*263,44+j*27,132],[18+sign*232,8+j*31,89]])
 # Curls falling out of the crown, with irregular waves through the back.
 for j in range(27):
  a=j/26*np.pi*.96-.48*np.pi
  path=[]
  off=rng.random()*5
  for q in np.linspace(0,1,11):
   b=-.44+(2.94-.62*smooth((abs(a)-.92)/.57))*q
   phi=a+.11*np.sin(q*13+off)+.08*np.sin(7*q+a)
   path.append(origin+np.array([337*np.sin(phi)*np.sin(b),354*np.cos(b),-400*np.cos(phi)*np.sin(b)]))
  guides.append(path)
 for j in range(21):
  a=(j/20-.5)*2.94
  path=[]
  for q in np.linspace(0,1,9):
   b=.62+(1.86-.64*smooth((abs(a)-.92)/.57))*q
   phi=a+.095*np.sin(8*q+j*1.41)
   path.append(origin+np.array([315*np.sin(phi)*np.sin(b),355*np.cos(b),-394*np.cos(phi)*np.sin(b)]))
  guides.append(path)
 vs=[];uvs=[];shades=[];faces=[]
 res=38;steps=7
 t=np.linspace(0,1,res)[:,None]
 w=np.linspace(-1,1,steps)[None,:,None]
 for i,guideset in enumerate(guides):
  curve=CubicSpline(np.linspace(0,1,len(guideset)),guideset)(t[:,0])
  d=unit(curve-origin)
  tan=unit(np.gradient(curve,axis=0))
  side=unit(np.cross(tan,d))
  for layer in range(4):
   fly=layer==3
   offset=[-20,14,-1,4][layer]+rng.uniform(-8,8)
   dr=unit(curve-origin+side*(offset+np.sin(9*t+i+layer)*rng.uniform(6,18)))
   dist=gaussian_filter1d(radius(dr),1.35)[:,None]
   arch=(11+5*np.sin(12*t+1.1*i+layer)+[0,1,10,15][layer])*np.sin(np.pi*t)**.55
   arch-=33*(1-smooth(t/.14))+10*smooth((t-.89)/.11)
   if fly:arch+=rng.uniform(7,29)*smooth((t-.59)/.35)
   base=origin+dr*(dist+arch)
   if i<11:base+=np.array([0,0,1])*np.sin(t*np.pi)*4
   base-=dr*(49*(1-smooth(t/.22))+9*smooth((t-.91)/.09))
   base+=dr*(3*np.sin(t*21+layer+i))
   if 11<=i<33:base[:,1]+=11
   tangent=unit(np.gradient(base,axis=0))
   right=unit(np.cross(tangent,dr))
   up=unit(np.cross(right,tangent))
   twist=rng.uniform(-.57,.57)+.33*np.sin(t*6+i)
   width=(rng.uniform(26,39) if i<11 else rng.uniform(37,56))*(1.-.94*smooth((t-.65)/.35))
   width*= [.91,.71,.44,.22][layer]*smooth(t/.12).clip(.01,1)
   p=base[:,None,:]+(right*np.cos(twist)+up*np.sin(twist))[:,None,:]*w*width[:,None,:]
   p-=up[:,None,:]*(w**2)*width[:,None,:]*.3
   p+=up[:,None,:]*np.sin(w*6+t[:,None,:]*4)*1.65
   # Seat the forward root under the temple and forehead.
   ax=np.abs(p[:,:,0]-18)
   minY=np.interp(ax,[0,90,148,180,220,248,288],[252,263,247,213,129,81,-12])
   front=smooth((p[:,:,2]-157)/113)
   p[:,:,1]+=np.maximum(minY-p[:,:,1],0)*front
   p[:,:,2]-=np.maximum(minY+14-p[:,:,1],0)*front*1.5
   vs.append(world(p))
   uvs.append(np.stack(np.broadcast_arrays((rng.integers(0,8)+.5+w[:,:,0]*.49)/8,.005+.99*t),-1))
   tint=(.41+.59*smooth(t/.26))*(1-.25*t)*rng.uniform(.72,1.)
   shades.append(np.broadcast_to(tint[:,None,:],p.shape))
   faces.append(grid(res,steps)+len(faces)*res*steps)
 m=g.material('Chestnut | brushed fibres','babaaf',.87,0,[Path('source/curl-coverage.png').read_bytes()],True)
 g.g['materials'][m].update(alphaMode='MASK',alphaCutoff=.56)
 g.add('Groom | swept curls',m,np.vstack(vs).reshape(-1,3),None,np.vstack(uvs).reshape(-1,2),np.vstack(faces),np.vstack(shades).reshape(-1,3))
