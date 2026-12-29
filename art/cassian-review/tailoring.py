from meshwriter import *
def dress(g,coatp,fabric,piping,oxblood,gold,jade):
 wool=g.material('Wine wool','571929',.95,0,double=True)
 burgundy=g.material('Cordovan edging','370f17',.8,0,double=True)
 dark=g.material('Undercoat','2b1c1b',.92,0,double=True)
 def ellipsoid(name,center,rad,mat,angle=0):
  m=trimesh.creation.icosphere(subdivisions=3)
  ax=np.deg2rad(angle)
  A=np.array([[1,0,0],[0,np.cos(ax),-np.sin(ax)],[0,np.sin(ax),np.cos(ax)]])
  g.add(name,mat,(m.vertices*rad)@A.T+center,None,None,m.faces)
 ellipsoid('Doublet | hips',[-19,-16,36],[82,77,82],dark,8)
 ellipsoid('Fitted waist',[-11,68,84],[75,126,55],dark,49)
 ellipsoid('Leather yoke',[-2,168,174],[120,63,58],oxblood,26)
 ellipsoid('Shoulder cap | right',[-85,171,214],[46,43,37],oxblood,15)
 ellipsoid('Shoulder cap | left',[84,169,203],[44,46,41],oxblood,15)
 # Wrap around neck with asymmetric edge folds.
 a=np.linspace(0,2*np.pi,145)[None,:]
 t=np.linspace(0,1,57)[:,None]
 def cowl(t,a):
  c=np.cos(a);s=np.sin(a)
  fold=4.2*np.sin(18*t+.4*np.sin(3*a))+1.5*np.sin(44*t-2*a)+.7*np.sin(58*t+3*a)
  roll=smooth(t/.11)*smooth((1-t)/.12)
  width=45+fold*roll+9*t+7*roll-18*(1-roll)
  y=232-57*t-6*c-12*t*c-18*(1-roll)*(1-t)+1.2*np.cos(11*a-16*t)+5.8*s+np.sin(3*a+1.6*t)*3+np.sin(9*a+2*t)
  x=18-11*t+s*(width+7*t)
  z=243-12*t+(width+10*t)*c
  return np.stack([x,y,z],-1)
 cowlp=cowl(t,a)
 F=grid(*cowlp.shape[:2],True)
 uv=np.stack(np.broadcast_arrays(.5+.37*a/6.28,.68+.15*t),-1)
 m=g.material('Damson wool','a13746',.88,0,[],True)
 mat=g.g["materials"]
 mat[m]['pbrMetallicRoughness']['baseColorTexture']=mat[fabric]['pbrMetallicRoughness']['baseColorTexture']
 g.add('Folded cravat',m,cowlp.reshape(-1,3),None,uv.reshape(-1,2),F)
 g.add('Selvedge',burgundy,*tubes([cowlp[5],cowlp[50]],1.6))
 g.add('Gilt stitching',piping,*tubes([cowlp[6]+[0,.32,0]],.71))
 ellipsoid("Scarf lining",[14,198,239],[43,15,43],burgundy)
 ellipsoid("Collar clasp",[12,176,306],[11,10,4.5],gold)
 ellipsoid("Verdigris",[12,176,309],[7,6,3],jade)
 # Front storm flaps hide the junction of the tunic and back panel. Rivets sit
 # on the binding and the embossed trim follows the arched shoulder seam.
 for d in [-1,1]:
  a=np.linspace(-np.pi,np.pi,129)[None,:]
  t=np.linspace(0,1,50)[:,None]
  c=np.cos(a);s=np.sin(a)
  span=np.sin(1.76*t)**.88
  cx=-1+d*(74+9*t)
  z0=201-11*d+11*t
  ry=70+5*c+9*np.cos(a+d)
  X=cx+64*span*s
  Z=z0+span*(75*c+6*np.cos(2*a))+(12-7*d)*span
  Y=235-(1-np.cos(t*1.76))*(62+6*d)-span*(10*s*d-1.5+9*c)+span*3*np.sin(a*4+1.2)
  # Windward side fitted to the chest
  Z-=np.maximum(0,-d*s)*10+np.maximum(0,-d)*8*span
  vs=np.stack(np.broadcast_arrays(X,Y,Z),-1)
  uvs=np.stack(np.broadcast_arrays(.16+(a/np.pi+1)*.32,.47+.526*t),-1)
  g.add('Storm flap',fabric,vs.reshape(-1,3),None,uvs.reshape(-1,2),grid(len(t),a.shape[1],True))
  g.add('Rolled edging',oxblood,*tubes([vs[-1]],2.15,9))
  g.add('Storm flap trim',piping,*tubes([vs[-3]],.9,8))
  for idx in [64,64+16*d]:
   ellipsoid('Brass pin',vs[-6,idx],[2.2]*3,gold)
  # Lower side gusset and tail of the coat overlap the belt.
  t=np.linspace(0,1,61)[:,None];s=np.linspace(0,1,41)[None,:]
  p=coatp[33:94,0 if d<0 else -1][:,None]
  bend=np.sin(np.pi*s)
  X=p[:,:,0]-d*(s**1.35*(64+29*t)+6-bend*1.5)
  if d<0:X-=13*bend*(1-t)
  Y=p[:,:,1]-s*24+12*s*t
  Z=p[:,:,2]+s*(40+44*t+4*np.sin(4*t))
  Y-=8*bend*t
  gusset=np.stack([X,Y,Z],-1)
  uv=np.stack(np.broadcast_arrays(.28+s*.41,.28+.7*t),-1)
  g.add('Side vent',fabric,gusset.reshape(-1,3),None,uv.reshape(-1,2),grid(len(t),s.size,reverse=d<0))
