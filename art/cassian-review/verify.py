"""Check the rider geometry and the models embedded in Starfall Gorge."""
from load_mesh import *
data=Path('Cassian.glb').read_bytes()
magic,version,length,jl,jtag=struct.unpack('<4s4I',data[:20])
assert magic==b'glTF' and version==2 and length==len(data)
g=json.loads(data[20:20+jl]);buf=memoryview(data)[28+jl:]
assert len(buf)==g['buffers'][0]['byteLength']
def arr(i):
 a=g['accessors'][i];b=g['bufferViews'][a['bufferView']]
 assert b['byteOffset']%4==0 and b['byteOffset']+b['byteLength']<=len(buf)
 return np.frombuffer(buf[b['byteOffset']:][:b['byteLength']],'<u4' if a['type']=='SCALAR' else '<f4').reshape(a['count'],-1)
total=0
for m in g['meshes']:
 p=m['primitives'][0]
 attrs={name:arr(i) for name,i in p['attributes'].items()}
 v=attrs['POSITION'];n=attrs['NORMAL'];f=arr(p['indices']).reshape(-1,3)
 assert np.allclose(np.linalg.norm(n,axis=1),1.,atol=1e-4),m['name']
 assert all(np.isfinite(a).all() and len(a)==len(v) for a in attrs.values())
 assert np.max(f)<len(v) and np.min(f)>=0
 a,b,c=v[f].transpose(1,0,2)
 assert np.all(np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-15),m['name']
 total+=len(f)
for side in ['Right','Left']:
 for part in ['globe','iris','pupil','sculpted lids','catchlight']:
  assert any(m['name'].startswith(side) and part in m['name'] for m in g['meshes'])
for im in g['images']:
 b=g['bufferViews'][im['bufferView']]
 assert buf[b['byteOffset']+8:][:4]==b'WEBP' or buf[b['byteOffset']:][:4]==b'\x89PNG'
from base64 import b64encode
game=Path('../../index.html').read_bytes()
assert b64encode(data) in game
for asset in ['Red-Dragon.glb','glen.webp','../../public/faces.webp']:
 assert b64encode(Path(asset).read_bytes()) in game,asset
print('Verified',total,'triangles,',len(g['meshes']),'mesh parts, vertex attributes, eyes, images, offline embed')
