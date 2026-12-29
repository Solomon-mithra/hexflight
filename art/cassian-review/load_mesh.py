import struct,json,sys
from pathlib import Path
import numpy as np
def read(path):
    data=Path(path).read_bytes()
    jl=struct.unpack('<I',data[12:16])[0]
    info=json.loads(data[20:20+jl])
    buf=memoryview(data)[28+jl:]
    views=info["bufferViews"]
    def readview(i):
        v=views[i]
        off=v.get('byteOffset',0)
        return buf[off:off+v['byteLength']]
    def a(i):
        spec=info['accessors'][i]
        return np.frombuffer(readview(spec["bufferView"]),dtype={5125:'u4',5126:'f4',5123:'u2'}[spec['componentType']]).reshape((spec['count'],-1)).copy()
    p=info['meshes'][0]['primitives'][0]
    attrs=p['attributes']
    return a(attrs['POSITION']),a(attrs['NORMAL']),a(attrs['TEXCOORD_0']),a(p['indices']).reshape(-1,3),[bytes(readview(im['bufferView'])) for im in info['images']]
if __name__=='__main__':
    v,n,uv,f,im=read('source/'+sys.argv[1]+'.glb')
    print(len(v),len(f),[(len(i),i[:5]) for i in im])
    np.set_printoptions(precision=3,suppress=True)
    print('xyz bounding box by world Z')
    for z in np.arange(-.50,.5,.04):
        q=v[(v[:,2]>z)&(v[:,2]<z+.04)]
        if len(q): print('%+.2f'%z,len(q),q.min(0),q.mean(0),q.max(0))
    print('by Y')
    for y in np.arange(-.37,.4,.04):
        q=v[(v[:,1]>y)&(v[:,1]<y+.04)]
        if len(q):print('%+.2f'%y,len(q),q.min(0),q.mean(0),q.max(0))
