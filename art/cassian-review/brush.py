"""Hand-shaped flights bound in an aged bronze ferrule, along negative Z."""
from meshwriter import *
def broom(g,gold,bronze,leather,jade):
 rng=np.random.default_rng(1961)
 walnut=g.material('Oiled walnut','422921',.59,0,double=True)
 twig=g.material('Dark heather','ffffff',.78,.0,double=True)
 bronze_dark=g.material('Aged bronze','73522c',.49,.59,double=True)
 def center(t):return (1+np.sin(t/115)*2,-113-4*(t-55)/156-68*(np.maximum(t-159,0)/320)**1.6)
 def rail(name,mat,ts,rs,pleat=0):
  t=np.asarray(ts)[:,None]
  a=np.linspace(0,2*np.pi,81)[None,:]
  r=np.array(rs)[:,None]*(1+pleat*np.sin(a*12+.009*t))
  cx,cy=center(t)
  x=cx+r*np.cos(a);y=cy+r*np.sin(a)
  P=np.stack([x,y,-np.broadcast_to(t,x.shape)],-1)
  g.add(name,mat,P.reshape(-1,3),None,None,grid(len(ts),a.shape[1],True))
 rail('Ash heart',walnut,[18,73,93,112,123,154,171],[10,17.8,18,19,19,19,7])
 rail('Cuff',leather,[45,62,83,112,121],[16,20,24,22,18])
 rail('Tapered socket',jade,[93,96,125,142,179,195,201,207],[20,26,30,34,44,46,47,46],.032)
 def hoop(t,r,w,m):
  rail('Chased binding',m,[t-w,t-w*.88,t-w*.61,t,t+w*.61,t+w*.88,t+w],[r-3,r-.8,r,r+.2,r,r-.8,r-3])
 for t,r,w,m in [(62,23,3,bronze),(82,23,3.4,gold),(97,27,4,bronze_dark),
 (112,27,1.25,gold),(120,27,1.3,gold),(136,29.9,3,bronze),(177,44.6,1.9,gold),
 (201,49.8,5,bronze),(205,49,1.9,gold),(217,45,3,leather),(224,46,3.5,bronze_dark)]:
  hoop(t,r,w,m)
 t=np.linspace(123,187,21)[None,:];a=np.arange(12)[:,None]*np.pi/6+t*.009
 cx,cy=center(t)
 r=np.interp(t,[123,142,172,184,190],[30,34,42,45,46])
 lines=np.stack([cx+r*np.cos(a),cy+r*np.sin(a),-t+0*a],-1)
 g.add('Fluted socket',bronze_dark,*tubes(lines,.94))
 # Stiff core inside, long supple twigs outside. Each has a different curve.
 for layer,total in enumerate([246,155,88]):
  count=21
  t=np.linspace(0,1,count)[None,:]
  def noise(a,b):return rng.uniform(a,b,(total,1))
  a=np.arange(total)[:,None]*2.399963+noise(-.15,.15)
  d=[noise(.015,.78)**.55,noise(.82,1),noise(.90,1.05)][layer]
  length=noise(190,284) if layer==0 else noise(218,295)
  w=169+t*length
  progress=np.minimum((w-169)/308,1.06)
  twist=a+.48*progress+.2*np.sin(t*5+a*2)*t+noise(-.055,.052)*np.sin(9*t+a)
  radius=np.interp(w,[169,192,220,260,320,368,409,460,501],[29,38,40,47,53,56,53,45,36])
  radius=radius*d+progress*(noise(2,7)*np.sin(t*9+1.3*a)+noise(-10,12)*t)
  cx,cy=center(w)
  x=cx+radius*np.cos(twist)+noise(-13,12)*t*t
  y=cy+radius*np.sin(twist)+noise(-16,7)*t*t-9*progress**4
  x+=noise(1,4.1)*np.sin(t*16+a*21)*t
  y+=noise(1.2,3.3)*np.cos(t*13+a*11)*t
  path=np.stack([x,y,-w],-1)
  radii=noise(3.55,5.2)*[1.09,.76,.48][layer]*(1-.48*progress)*(1-.91*smooth((t-.74)/.26))
  v,n,u,f=tubes(path,radii,5)
  colors=np.array([rgb(h) for h in ['231413','3a211c','49251a','653a26','784a34','965c34','583524','372219','271915']])
  tint=colors[rng.integers(0,len(colors),total)][:,None,:]
  tint=tint*(.52+.5*t[:,:,None])*[.41,.81,.88][layer]
  g.add('Heather | '+['heart','sweep','whiskers'][layer],twig,v,n,u,f,np.repeat(tint.reshape(-1,3),6,axis=0))
