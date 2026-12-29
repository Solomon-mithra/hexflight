from load_mesh import *
from scipy.interpolate import CubicSpline
import trimesh
import math
def cut(keep,v,n,u,f):
    fs=f[keep[f].all(1)]
    ids,ix=np.unique(fs.ravel(),return_inverse=True)
    return [v[ids],n[ids],u[ids],ix.reshape(-1,3)]
def smooth(x): 
    t=np.clip(x,0.,1.)
    return t*t*(3.-2.*t)
def rgb(c):
    if isinstance(c,str): c=bytes.fromhex(c)
    return [(i/255)**2.2 for i in c]
def normals(v,f):
    tri=v[f]
    fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    ns=np.zeros_like(v)
    for j in range(3): np.add.at(ns,f[:,j],fn)
    return ns/np.maximum(1e-12,np.linalg.norm(ns,axis=1,keepdims=True))
class File:
 def __init__(self):
    self.b=bytearray()
    self.g={'asset':{'version':'2.0','generator':'Hexflight / Cassian bespoke riding study'},'extensionsUsed':['EXT_texture_webp'],'extensionsRequired':['EXT_texture_webp'],'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'accessors':[],'bufferViews':[],'materials':[],'images':[],'textures':[]}
 def put(self,data):
    ls=self.g['bufferViews'];ls.append(dict(buffer=0,byteLength=len(data),byteOffset=len(self.b)))
    self.b.extend(data);self.b.extend(b'\0'*(-len(self.b)%4));return len(ls)-1
 def array(self,a,kind):
    index=kind=='SCALAR'
    data=np.array(a,dtype='<u4' if index else '<f4')
    acc=dict(bufferView=self.put(data.tobytes()),componentType=5125 if index else 5126,count=len(data),type=kind)
    if kind=='VEC3':
        acc.update(min=data.min(0).tolist(),max=data.max(0).tolist())
    self.g['accessors'].append(acc);return len(self.g['accessors'])-1
 def texture(self,blob):
    i=len(self.g['images'])
    if blob[:4]==b'\x89PNG':
        self.g['images'].append({'bufferView':self.put(blob),'mimeType':'image/png'})
        self.g['textures'].append({'source':i})
        return {'index':i}
    self.g['images'].append({'bufferView':self.put(blob),'mimeType':'image/webp'})
    self.g['textures'].append({'extensions':{'EXT_texture_webp':{'source':i}}})
    return {'index':i}
 def material(self,name,color='ffffff',rough=.8,metal=0.,images=(),double=False):
    params={'baseColorFactor':rgb(color)+[1.0],'roughnessFactor':rough,'metallicFactor':metal}
    if len(images):params['baseColorTexture']=self.texture(images[0])
    if len(images)>1:params['metallicRoughnessTexture']=self.texture(images[1])
    self.g["materials"].append(dict(name=name,pbrMetallicRoughness=params,doubleSided=double))
    return len(self.g['materials'])-1
 def add(self,name,mat,v,n,u,f,colors=None):
    # Drop collapsed faces in the same float32 coordinates used by WebGL.
    # Compact all attributes together so seams, UVs and indexing stay aligned.
    p=np.asarray(v*.002,dtype='<f4')
    tri=p[f]
    valid=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)>1e-15
    if not valid.all():
        take,remap=np.unique(f[valid].reshape(-1),return_inverse=True)
        f=remap.reshape(-1,3)
        v=v[take]
        if n is not None:n=n[take]
        if u is not None:u=u[take]
        if colors is not None:colors=colors[take]
    if n is None:n=normals(v,f)
    magnitude=np.linalg.norm(n,axis=1,keepdims=True)
    assert np.all(magnitude>1e-12), name
    n=n/magnitude
    assert np.isfinite(v).all() and np.isfinite(n).all()
    assert f.min()>=0 and f.max()<len(v)
    attrs={'POSITION':self.array(v*.002,'VEC3'),'NORMAL':self.array(n,'VEC3')}
    if u is not None:attrs['TEXCOORD_0']=self.array(u,'VEC2')
    if colors is not None:attrs['COLOR_0']=self.array(colors,'VEC'+str(colors.shape[1]))
    obj=dict(attributes=attrs,indices=self.array(f.ravel(),'SCALAR'),material=mat)
    self.g['scenes'][0]['nodes'].append(len(self.g['nodes']))
    self.g['nodes'].append(dict(name=name,mesh=len(self.g['meshes'])))
    self.g['meshes'].append(dict(name=name,primitives=[obj]))
    print(name,len(v),len(f))
 def save(self,path):
    self.g['buffers']=[dict(byteLength=len(self.b))]
    s=json.dumps(self.g,separators=(',',':')).encode()
    s+=b' '*(-len(s)%4)
    Path(path).write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(s)+len(self.b),len(s),0x4e4f534a)+s+struct.pack('<II',len(self.b),0x004e4942)+self.b)
def grid(i,j,reverse=False):
    t=np.arange(i*j).reshape(i,j)[:-1,:-1].ravel()
    fs=np.vstack([np.stack([t,t+1,t+j],axis=-1),np.stack([t+1,t+1+j,t+j],axis=-1)])
    return fs[:,::-1] if reverse else fs
def tubes(lines,radii,seg=6):
    curves=np.array(lines,dtype=float)
    a,b,_=curves.shape
    ra=np.broadcast_to(np.array(radii,dtype=float),(a,b))
    d=np.gradient(curves,axis=1)
    unit=lambda a:a/np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))
    d=unit(d)
    temp=np.broadcast_to(np.eye(3)[np.argmin(abs(d).max(axis=1),axis=1)][:,None,:],d.shape)
    side=unit(np.cross(temp,d))
    up=unit(np.cross(d,side))
    angles=np.arange(seg+1)/seg*(2*np.pi)
    norm=side[:,:,None,:]*np.cos(angles[None,None,:,None])+up[:,:,None,:]*np.sin(angles[None,None,:,None])
    verts=curves[:,:,None,:]+norm*ra[:,:,None,None]
    fs=grid(b,seg+1)[None,:,:]+np.arange(a)[:,None,None]*b*(seg+1)
    return verts.reshape(-1,3),norm.reshape(-1,3),None,fs.reshape(-1,3)
