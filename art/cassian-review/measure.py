from load_mesh import *
def yaw(theta):
 a=np.deg2rad(theta)
 return np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
v0,n,uv,f,im=read('source/original.glb')
v=v0@yaw(36).T
x,y,z=v.T
def scan(sel,axis='y',step=.02,low=-1,high=1):
 np.set_printoptions(precision=3,suppress=True)
 arr={'x':x,'y':y,'z':z}[axis]
 for a in np.arange(low,high,step):
    m=sel&(arr>=a)&(arr<a+step)
    q=v[m]
    if len(q): print('%+.3f'%a,len(q),q.min(0),q.mean(0),q.max(0))
if __name__=='__main__':
 scan(y<-.2,'y',.04)
 scan((y>-.17)&(y<-.06),'z',.04,-.55,.6)
 scan((z>.155)&(y>.16),'y',.015,.16,.38)
 scan((y>-.09)&(y<.19),'z',.03,-.55,.35)
