"""Assemble Cassian as a single posed glTF asset. Frame in model units, +Z forward."""
from measure import yaw
from meshwriter import *
from scipy.spatial import cKDTree
np.set_printoptions(precision=3,suppress=True)
g=File()
P,N,U,F,M=read("source/original.glb")
P=P@yaw(36).T*1000.
N=N@yaw(36).T
x,y,z=P.T
# Remove trailing oversize cloth, head and low detail brush. Preserve original
# front fastenings, hands, sleeves, bent legs and the wood between the knees.
border=np.interp(y,[-400,-200,-158,-141,-70,-10,60,100,180,230,400],[-180,-165,-148,-110,-40,5,50,84,153,205,250])
keep=(z>border)&(np.abs(x+5)<np.interp(y,[-320,-200,-160,-110,-60,20,120,190,264],[275,258,199,188,162,145,179,171,112]))
keep &= ~((y>203)&(z>265)&(x>-52)&(x<121))
keep &= (y<np.interp(z,[-600,150,180,225,275,340],[200,210,235,245,202,202]))
keep |= (z> -90)&(y< -55)&(y> -144)&(np.abs(x-12)<52)
P,N,U,F=cut(keep,P,N,U,F)
x,y,z=P.T
# Tuck the calves, center seat over shaft, narrow stance.
x-=np.interp(z,[-150,0,100,190,290,338,380,425,565],[29,20,5,0,4,10,20,26,40])
weight=smooth((179-z)/211)*smooth((-y-119)/56)
foot=smooth((-y-202)/95)
x+=weight*np.where(x<0,94+19*foot,1)+np.where(x<0,12*foot,0)
x*=1-.14*smooth((-y-27)/116)*smooth((z+50)/140)
y+=weight*(-.089*x-2)
z-=weight*np.where(x<0,73.,27.)
# Narrow scarf around nape.
x-=.03*(x-12)*smooth((y-115)/100)
# Drop isolated fragments that survived the cut.
def connected(v,f,less=25):
 from scipy.sparse import coo_matrix,csgraph
 _,r=np.unique(np.round(v,3),return_inverse=True,axis=0)
 r=r.flatten()
 I=r[f];a=I.flatten();b=np.roll(I,1,axis=1).flatten()
 mat=coo_matrix((np.ones(len(a)),(a,b)),shape=(r.max()+1,r.max()+1))
 _,labels=csgraph.connected_components(mat,directed=False)
 groups=labels[r]
 return np.bincount(groups)[groups]>=less
# Trim remnants of the old flared shoulder on the rider’s right.
keep=~((x < np.interp(y,[-140,-75,10,90,150,209],[-220,-127,-110,-108,-122,-121]))&(z<np.interp(y,[-150,-85,0,80,140,215],[-160,-12,159,185,211,235])))
keep &= ~((y>-91)&(x<-79)&(z<np.interp(y,[-100,-42,40,100,140,215],[-40,9,92,136,158,190])))
keep &= ~((y>180)&(z<242))
keep &= ~((y>191)&(z<298))
keep &= ~((y>160)&(z>210)&(x>68))
keep &= ~((y>147)&(x>80)&(z<195))
keep &= ~((x>95)&(y<80)&(y>32)&(z<173))
keep &= ~((z<70)&(y>-97)&(y<15)&(x>72))
P,N,U,F=cut(keep,P,N,U,F)
P,N,U,F=cut(connected(P,F,180),P,N,U,F)
g.add("Storm | fitted racing coat and flight gear",g.material("Racing leathers",'fff7f1',1,.4,M,True),P,N,U,F)

# Face and hair in a separate high-resolution mesh. Seat the neck behind the collar.
hp,hn,hu,hf,hm=read("source/head.glb")
hp,hn,hu,hf=cut(hp[:,1]>-.316,hp,hn,hu,hf)
hp,hn,hu,hf=cut(connected(hp,hf,40),hp,hn,hu,hf)
tx=.024;ty=.026
rot=yaw(5)@np.array([[1,0,0],[0,np.cos(tx),-np.sin(tx)],[0,np.sin(tx),np.cos(tx)]])
V=hp@rot.T*166+[21,275,257]
V[:,2]-=smooth((-.18-hp[:,1])/.18)*12
neck=smooth((-.191-hp[:,1])/.106)*smooth((.26-hp[:,2])/.155)
V[:,1]-=neck*23
V[:,2]-=neck*3.2
V[:,0]+=(V[:,0]-21)*neck*.12
from portrait import portrait
portrait(g,hp,hn,hu,hf,hm,V,rot)

# Jacquard-edged overcoat, fitted across scapulae and curling up behind the saddle.
# Each station defines center of back, width and reach of the two side seams.
spline=CubicSpline(np.array([0,.055,.128,.22,.30,.38,.44,.51,.61,.77,.92,1]),
 [[245,190,62,230,213],[237,143,119,191,219],[213,104,142,152,176],[176,70,137,118,165],
 [135,41,128,77,131],[105,16,117,55,108],[79,1,111,41,99],[58,-29,116,11,76],[40,-75,120,-31,44],[15,-147,129,-88,-18],[1,-201,134,-152,-97],[0,-239,140,-184,-158]])
rows,cols=161,161
t=np.linspace(0,1,rows)[:,None]
s=np.linspace(-1,1,cols)[None,:]
def coat(s,t):
 yc,zc,w,ys,zs=spline(t).transpose(2,0,1)
 sn=np.sin(s*1.32)/np.sin(1.32)
 edge=(1-np.cos(s*1.44))/(1-np.cos(1.44))
 wid=w + 8*np.sin(9*t+3*s)*smooth((t-.6)/.3)
 center=12-30*t + np.sin(t*9)*6-22*np.sin(t*3.14)**.6
 dy=(1-edge)*yc+edge*ys
 dz=(1-edge)*zc+edge*zs
 fl=smooth((t-.405)/.59)
 folds=(np.sin(14*s+.7*np.cos(t*8))*5+np.sin(s*19-t*3)*2.2+np.sin(s*5+6*t)*11.5)*(.07+fl)
 folds+=2.35*(np.sin(t*89-10*s)+.33*np.cos(t*184+11*s))*(.25+.55*np.abs(s))*smooth(t/.1)
 folds+=np.sin(15*s+5*t)*1.45
 seams=np.exp(-((abs(s)-.32)*58)**2)*1.5
 hem=(np.cos(7*s+t*6)*11+np.sin(s*5)*10)*fl
 return np.stack(np.broadcast_arrays(center+sn*wid+np.sign(s)*edge*folds*.36,
  dy+(.20+fl)*folds+hem*.55-seams*.45,
  dz-folds*(1-fl*.6)+hem+seams),axis=-1)
coatp=coat(s,t)
def surface(name,material,vs,us,cs=None,inv=False):
 p=vs.reshape(-1,3)
 fs=grid(*vs.shape[:2],reverse=inv)
 g.add(name,material,p,None,None if us is None else us.reshape(-1,2),fs,None if cs is None else cs.reshape(-1,3))
def uvgrid(s,t):return np.stack(np.broadcast_arrays((1-s)*.5,t),axis=-1)
fabric=g.material('Embossed chestnut leather','ffffff',.69,.04,[Path('source/mantle.webp').read_bytes()],True)
surface('Stormveil | wind-swept riding mantle',fabric,coatp,uvgrid(s,t))
# Cut leather racing belt, rolled rim and piping on seams.
gold=g.material('Antique gold','dba862',.37,.72,double=True)
piping=g.material('Raised binding','745331',.56,.18,double=True)
oxblood=g.material('Bridle leather','39231b',.65,.03,double=True)
jade=g.material('Patinated bronze','33554b',.46,.54,double=True)
B=np.linspace(.378,.405,8)[:,None]+.012*s**2
belt=coat(s,B)
belt[:,:,2]-=6
belt[:,:,1]+=3
surface('Back belt',oxblood,belt,None)
g.add("Belt edge",piping,*tubes([belt[0],belt[-1]],.72))
g.add("Mantle welt",piping,*tubes([coatp[32:,0],coatp[32:,-1]],1.54))
g.add("Regimental hem",piping,*tubes([coatp[-1,:]],2.2))
g.add("Braided shoulder piping",gold,*tubes([coatp[39]+[0,1,-1]],.95))
from tailoring import dress
dress(g,coatp,fabric,piping,oxblood,gold,jade)
from brush import broom
broom(g,gold,piping,oxblood,jade)
g.save("Cassian.glb")
