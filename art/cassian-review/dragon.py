"""Pose and rig the CC0 Grab3D Red Dragon for the Starfall Gorge flyby.
Run in art/cassian-review. The original mesh and PBR maps stay in source/.
"""
from pathlib import Path
import subprocess
import hashlib
from tempfile import TemporaryDirectory
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.interpolate import RBFInterpolator, CubicSpline
from scipy.spatial import cKDTree
from meshwriter import File, read, smooth, tubes, grid

source = Path('source/red-dragon.glb')
assert hashlib.sha256(source.read_bytes()).hexdigest() == '914f9019a3af1b695ba523637430c7708711549cbb2d66e27728ca0dca2aeb7b'
vertices, _, _, _, images = read(source)
indices = subprocess.check_output(['node', 'flight/reduce-dragon.mjs'])
ids, index = np.unique(np.frombuffer(indices, 'u4'), return_inverse=True)
faces = index.reshape(-1, 3)
# This export interleaves position, normal and UV in a single buffer view.
def rotate(p, axis, angle):
    return Rotation.from_euler(axis, angle).apply(p)

verts = rotate(vertices[ids,:3], 'y', .508)
uv = vertices[ids,6:]
x, y, z = verts.T
out = verts.copy()
file = File()
g = file.g
g['asset'].update(generator='Hexflight', copyright='Red Dragon by Grab3D, CC0 1.0. Flight rig and mouth by Hexflight.')
g.pop('extensionsRequired')
g.pop('extensionsUsed')
bones = []
pivots = {}
weights = {}

def joint(name, pos, parent=None):
    i = len(bones)
    bones.append(name)
    pivots[name] = np.array(pos)
    offset = pivots[name] - pivots[parent] if parent else pivots[name]
    g['nodes'].append(dict(name=name, translation=offset.tolist()))
    if parent:
        g['nodes'][bones.index(parent)].setdefault('children', []).append(i)
    else:
        g['scenes'][0]['nodes'].append(i)
    weights[name] = np.zeros(len(x))

joint('Chest', [0, 1.48, .16])
joint('Neck', [0, 1.82, .88], 'Chest')
joint('Throat', [0, 2.01, 1.47], 'Neck')
joint('Skull', [0, 2.08, 2.13], 'Throat')
joint('Jaw', [0, 2.08, 2.13], 'Skull')

def blend(a, b, u):
    return a + (b-a)*u[:,None]

# Classify along the skin, so the membranes and horns can overlap in projection.
# Weld UV seams for distances and normal reconstruction only.
_, first, weld = np.unique(verts, axis=0, return_index=True, return_inverse=True)
weld = weld.ravel()
a, b, c = weld[faces].T
i, j = np.unique(np.vstack([np.stack(e,1) for e in [(a,b),(b,c),(c,a)]]), axis=0).T
dist = np.linalg.norm(verts[first[i]]-verts[first[j]],axis=1)
graph = coo_matrix((dist, (i,j)),shape=(len(first),len(first))).tocsr()
def nearest(mask):
    return dijkstra(graph, directed=False, indices=np.unique(weld[mask]), min_only=True)[weld]

span = abs(x+.12)
w = (y>1.14)&(z>-1.13)&((span>.99)|((span>.6)&(z<.69)&(y>1.9)))
other = (span<.27)|((y<1.63)&(span<.7))|((y>2.24)&(z>.88)&(x>-.6))|(z<-1.23)
dw, db = nearest(w & ~other), nearest(other)
wing = np.where(np.isfinite(dw+db), smooth((np.minimum(db,10)-np.minimum(dw,10)+.19)/.59), w.astype(float))
# The neck is curved nearly 90 degrees to one side. Unwind the lower neck
# before lining up the muzzle and the bite plane with the new forward axis.
skull = rotate(verts-[.575,2.61,1.205], 'y', -1.49)
skull = rotate(skull, 'x', -.49)*1.22 + pivots['Skull']
lower = rotate(verts-[.015,1.89,1.02], 'x', 1.22) + [0,1.87,1.05]
base = smooth((y-1.53)/.61)*smooth((z-.23)/.57)*(1-wing)
turn = smooth((x+.32*(y-2.45)-.01)/.44)*smooth((y-2.16)/.25)*smooth((z-.57)/.31)
turn = np.maximum(turn, smooth((y-2.80)/.25)*smooth((z-.59)/.31))
# Keep the low chin rigid with the skull. Its barbs dip below neck height.
turn = np.maximum(turn, smooth((x-.23)/.21)*smooth((z-.76)/.13)*smooth((y-2.08)/.19))
neck = blend(lower,skull,turn)
out = blend(out,neck,base)
neck_w = smooth((out[:,2]-.74)/.77)*base
head_w = smooth((out[:,2]-1.44)/.62)
head_w = np.maximum(head_w,turn)
weights['Skull'] = base*head_w
weights['Throat'] = (base-weights['Skull'])*neck_w
weights['Neck'] = base-weights['Skull']-weights['Throat']

# Unfold the bent wrists and sweep the long fingers backwards. The source
# has one wing partially tucked. Each list pins its actual joints and tips.
def spread(side, controls):
    arm, wrist, tips = ['Port','Starboard'][side>0]+'Arm', 'Wrist'+str(side), 'Web'+str(side)
    joint(arm, [.38*side,1.8,.21], 'Chest')
    joint(wrist, [2.05*side,2.44,.57], arm)
    joint(tips, [3.17*side,2.43,.25], wrist)
    anchors = np.array(controls)
    target = np.array([
        [.4,1.82,.21],[.39,1.64,-.66],[1.12,2.16,-.19],[2.05,2.44,.57],
        [3.25,2.38,.22],[4.65,2.03,-.72],[4.19,1.83,-1.86],[2.79,1.89,-2.03],
        [1.09,1.85,-1.08],[2.32,2.28,-.64],[3.34,2.19,-.97]])
    # Guide the thickness direction at the wrist, fingertips and elbow.
    src, dst = [anchors],[target]
    for shift in [-.15,.15]:
        src.append(anchors[2:]+[0,0,shift])
        dst.append(target[2:]+[0,-shift,.48*shift])
    warp = RBFInterpolator(np.vstack(src),np.vstack(dst), smoothing=.0002)
    m = (wing>0)&((x+.12)*side>0)
    points = verts[m].copy()
    points[:,0] = (points[:,0]+.12)*side
    spread = warp(points)
    radius = spread[:,0].copy()
    spread[:,0] *= side
    out[m] = blend(out[m],spread,wing[m])
    outer = smooth((radius-1.53)/1.01)
    tip = smooth((radius-2.76)/1.22)
    influence = wing[m]*smooth((radius-.31)/.56)
    weights[arm][m] = influence*(1-outer)
    weights[wrist][m] = influence*(outer-tip)
    weights[tips][m] = influence*tip

spread(1, [[.4,1.82,.21],[.39,1.64,-.66],[.76,2.31,-.25],[.98,3.44,.55],
           [1.94,3.06,.01],[2.47,2.37,-.45],[2.32,1.34,-.92],[1.36,1.36,-1.02],
           [.82,1.76,-.76],[1.31,2.45,-.48],[1.91,2.18,-.64]])
spread(-1,[[.4,1.82,.21],[.39,1.64,-.66],[.94,2.31,.09],[1.02,3.44,.81],
           [1.96,2.96,.58],[2.56,1.96,.28],[2.35,1.39,-.29],[1.57,1.37,-.54],
           [.93,1.8,-.5],[1.42,2.46,.07],[1.95,2.15,.06]])

# Flex elbows, hocks and feet away from the ground pose.
for rear in [False,True]:
    for side in [-1,1]:
        name = ('Hip' if rear else 'Shoulder')+str(side)
        toe = 'Claw'+name
        pivot = np.array([-.12+.4*side,1.27 if rear else 1.4,-.64 if rear else .74])
        joint(name,pivot,'Chest')
        lift = .94 if rear else .66
        elbow = np.array([pivot[0],.69,-.52 if rear else .66])
        foot = np.array([pivot[0],.225,-1.08 if rear else 1.01])
        local = blend(verts,rotate(verts-foot,'x',.86 if rear else .09)+foot,smooth((.47-y)/.34))
        local = blend(local,rotate(local-elbow,'x',-.51 if rear else .63)+elbow,smooth((.93-y)/.46))
        paw = rotate(foot-elbow,'x',-.51 if rear else .63)+elbow
        joint(toe,rotate(paw-pivot,'x',lift)+pivot,name)
        local = rotate(local-pivot,'x',lift)+pivot
        local[:,0] += side*.097*smooth((1.38-y)/.82)
        influence = smooth((1.55-y)/.69)*smooth((span-.12+.26*smooth((.9-y)/.47))/.21)*(1-wing)
        influence *= smooth(((-z if rear else z)-.01)/.32)*((x+.12)*side>0)
        if rear:
            influence *= smooth((z+1.54)/.23)
        out = blend(out,local,influence)
        weights[toe] = influence*smooth((.59-y)/.48)
        weights[name] = influence-weights[toe]

# Pull the coiled tail into the slipstream by projecting onto its centreline.
path = np.array([[-.064,1.24,-.87],[.01,1.04,-1.33],[.16,.8,-1.7],
                 [.42,.57,-1.97],[.76,.45,-2.12],[1.16,.45,-2.23],[1.43,.6,-2.29],
                 [1.48,.87,-2.3],[1.35,1.13,-2.29],[.86,1.39,-2.28]])
arc = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
curve = CubicSpline(arc,path)
samples = np.linspace(0,arc[-1],600)
u = samples[cKDTree(curve(samples)).query(verts)[1]]
tangent = curve(u,1)
tangent /= np.linalg.norm(tangent,axis=1,keepdims=True)
normal = np.cross([0,1,0],-tangent)
normal /= np.linalg.norm(normal,axis=1,keepdims=True)
vertical = np.cross(-tangent,normal)
d = verts-curve(u)
tail = np.column_stack([np.sum(d*normal,axis=1)+.22*np.sin(u*1.65),
                        np.sum(d*vertical,axis=1)+1.24-.33*np.sin(u*1.09),
                        -.87-u*1.22])
tail_w = smooth((-z-1.11)/.47)*smooth((y-.25)/.17+smooth((-z-1.46)/.14))
out = blend(out,tail,tail_w)
parent = 'Chest'
for k in range(6):
    name = 'Tail'+str(k)
    joint(name,[.22*np.sin(k*.82),1.24-.33*np.sin(k*.545),-.99-k*.61],parent)
    w = tail_w*smooth((u-.50*k+.12)/.5)
    if k:
        weights[parent] -= w
    weights[name] = w
    parent = name

# Open along the sculpted lip seam. Duplicate the lower edge so the two
# surfaces can separate, then cap both openings with the lining of the mouth.
lateral, height, along = (out-pivots['Skull']).T
bite = np.interp(along,[.10,.19,.26,.32,.41,.46,.54],[.023,.017,.009,-.005,-.003,-.016,-.02])
below = (along>.108)&(height<bite)&(height>-.35)&(abs(lateral)<.36)&(base>.98)
bottom = below[faces].sum(1)>=2
# Include identical points on both sides of every UV boundary.
rim_weld = np.intersect1d(weld[faces[bottom]],weld[faces[~bottom]])
duplicates = np.flatnonzero(np.isin(weld,rim_weld))
new = np.arange(len(duplicates)) + len(verts)
mapping = np.arange(len(verts))
mapping[duplicates] = new
faces[bottom] = mapping[faces[bottom]]
lower_idx = np.unique(faces[bottom])
keep = np.r_[np.arange(len(verts)),duplicates]
lips = duplicates[(along[duplicates]>.12)&(abs(height[duplicates]-bite[duplicates])<.027)]
out[lips,1] = pivots['Skull'][1]+bite[lips]
out, uv = out[keep], uv[keep]
face_w = smooth((along[keep]-.11)/.135)
jw = np.zeros(len(out))
# The lining shares vertices from both sides of UV seams. Give even
# seam copies unused by outer triangles the lower lip's skin weights.
jw[lower_idx] = face_w[lower_idx]
jw[new] = face_w[new]
weights = {key:v[keep] for key,v in weights.items()}
weights['Jaw'] = jw
weights['Skull'] -= jw
weights['Chest'] = 1-sum(weights.values())

def add_skin(attrs, w):
    w = np.clip(w,0,1)
    j = np.argsort(-w,axis=1)[:,:4].copy()
    values = np.take_along_axis(w,j,axis=1)
    values /= values.sum(1)[:,None]
    j[values==0] = 0
    assert np.isfinite(values).all()
    attrs['JOINTS_0'] = len(g['accessors'])
    g['accessors'].append(dict(bufferView=file.put(j.astype('u1').tobytes()),componentType=5121,count=len(j),type='VEC4'))
    attrs['WEIGHTS_0'] = file.array(values,'VEC4')

def normals(p,f):
    # Accumulate across texture seams for unbroken specular highlights.
    unique, index = np.unique(p,axis=0,return_inverse=True)
    index = index.ravel()
    tri = p[f]
    fn = np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    n = np.zeros_like(unique)
    for j in range(3):
        np.add.at(n,index[f[:,j]],fn)
    n[np.linalg.norm(n,axis=1)<1e-10] = [0,1,0]
    return n[index]/np.linalg.norm(n[index],axis=1,keepdims=True)

def mesh(name, p, f, material, w, attrs):
    used, idx = np.unique(f, return_inverse=True)
    if not attrs and len(used)<len(p):
        p, w, f = p[used], w[used], idx.reshape(-1,3)
    n = normals(p,f)
    if name in ('Palate','Floor'):
        n[:] = [0,1 if name=='Floor' else -1,0]
    assert np.isfinite(p).all() and np.isfinite(n).all()
    attrs.update(POSITION=file.array(p,'VEC3'),NORMAL=file.array(n,'VEC3'))
    add_skin(attrs,w)
    primitive = dict(attributes=attrs,indices=file.array(f.ravel(),'SCALAR'),material=material)
    g['scenes'][0]['nodes'].append(len(g['nodes']))
    g['nodes'].append(dict(name=name,mesh=len(g['meshes']),skin=0))
    g['meshes'].append(dict(name=name,primitives=[primitive]))

def jpeg(blob):
    i = len(g['images'])
    g['images'].append(dict(bufferView=file.put(blob),mimeType='image/jpeg'))
    g['textures'].append(dict(source=i))
    return dict(index=i)

mat = file.material('Scales','ffffff',.85,.03,double=True)
g['materials'][mat]['pbrMetallicRoughness'].update(baseColorTexture=jpeg(images[1]), metallicRoughnessTexture=jpeg(images[2]))
g['materials'][mat]['normalTexture'] = dict(**jpeg(images[0]),scale=.84)
skin = np.column_stack(list(weights.values()))
used, compact = np.unique(faces,return_inverse=True)
mesh('RedDragon',out[used],compact.reshape(-1,3),mat,skin[used],dict(TEXCOORD_0=file.array(uv[used],'VEC2')))
# Every edge bordering both halves goes to the centre of its own palate.
upper = np.zeros(len(out),bool)
upper[duplicates] = True
edge = np.concatenate([faces[~bottom][:,[j,(j+1)%3]] for j in range(3)])
edge = edge[upper[edge].all(1)]
_, idx, ct = np.unique(np.sort(edge,axis=1),axis=0,return_index=True,return_counts=True)
edge = edge[idx[ct==1]]
edge = edge[((along[edge]>.115)&(height[edge]>-.034)).all(1)]
centre = np.array([0,2.08,2.24])
gum = file.material('Gums','370914',1,double=True)
g['materials'][gum]['extensions'] = {'KHR_materials_specular':{'specularFactor':.035}}
g['extensionsUsed'] = ['KHR_materials_specular']
for part in [0,1]:
    ring = duplicates if not part else new
    rim = np.searchsorted(duplicates,edge)
    if part:
        rim = rim[:,::-1]
    tris = np.column_stack([rim,np.full(len(rim),len(ring))])
    middle_w = np.eye(len(bones))[bones.index('Jaw' if part else 'Skull')]
    mesh(['Palate','Floor'][part],np.vstack([out[ring],centre]),tris,gum,np.vstack([skin[ring],middle_w]),{})

# Recess the throat and span the hinge with a flexible fold on each side.
rows, cols = 11, 25
u, t = np.mgrid[-1:1:complex(cols),0:1:complex(rows)].reshape(2,-1)
arch = np.column_stack([.152*u, .04-.09*t, .045+.12*u**4+.022*np.sin(t*np.pi)])
fold = np.zeros((len(arch),len(bones)))
fold[:,bones.index('Skull')] = 1-t
fold[:,bones.index('Jaw')] = t
mesh('ThroatFold',arch+pivots['Skull'],grid(cols,rows),gum,fold,{})

# Rebuild the teeth in relief. Upper canines curve inwards and interlock
# with a shorter, narrower row in the lower jaw.
ivory = file.material('Dentine','f6dfbd',.43,double=True)
lines, radii, dental = [], [], []
for lower_jaw in [False,True]:
    for side in [-1,1]:
        for i in range(13):
            t = i/12
            depth = .136+.307*t-.01*lower_jaw
            width = .147-.079*t**.74-.024*t**10
            r = [.015,.013,.011,.011,.012,.013,.013,.016,.013,.011,.019,.012,.009][i]
            h = r*(5.85 if i in (7,10) else 3.8)
            if lower_jaw:
                r *= .82
                h *= .67
                width -= .011
            d = 1 if lower_jaw else -1
            u = np.linspace(0,1,7)
            points = np.stack([.009+side*(width-.009*u*u),np.interp(depth,[.14,.32,.45],[.019,-.005,-.011])+d*(h*u-.01),depth-.025*u*u],axis=1)
            lines.append(points+pivots['Skull'])
            radii.append(r*(1-u**1.6)*(.98+.02*np.sin(i+u*5))+.00045)
            dental.append(bones.index('Jaw' if lower_jaw else 'Skull'))
teeth, _, _, tri = tubes(lines,radii,seg=9)
dental = np.repeat(np.eye(len(bones))[dental],70,axis=0)
mesh('Fangs',teeth,tri,ivory,dental,{})

# A fleshy tongue fills the lower channel and rounds into the throat.
tongue = file.material('Tongue','852335',.45,double=True)
lines = [[[0,-.059,.057],[.002,-.041,.116],[.002,-.024,.185],
          [.005,-.027,.275],[.006,-.03,.349],[.006,-.032,.378],[.006,-.04,.394]]]
t, _, _, tri = tubes(lines,[[.022,.091,.094,.079,.061,.049,.002]],seg=18)
t[:,1] *= .47
mesh('Tongue', t+pivots['Skull'],tri,tongue,np.tile(np.eye(len(bones))[bones.index('Jaw')],(len(t),1)),{})
inv = np.repeat(np.eye(4)[None],len(bones),axis=0)
inv[:,3,:3] = -np.array(list(pivots.values()))
g['skins'] = [dict(inverseBindMatrices=file.array(inv.reshape(-1,16),'MAT4'),joints=list(range(len(bones))),skeleton=0)]
# Keep the source at 4K. Limit GPU texture memory in the web build.
with TemporaryDirectory() as folder:
    full = Path(folder)/'dragon.glb'
    file.save(full)
    small = Path(folder)/'small.glb'
    cli = ['npm','exec','--yes','--package=@gltf-transform/cli@4.5.1','--','gltf-transform']
    subprocess.run([*cli,'resize',full,small,'--width','2048','--height','2048'],check=True)
    subprocess.run([*cli,'tangents',small,'Red-Dragon.glb'],check=True)
print(len(out),'vertices,',len(faces),'triangles,',len(bones),'bones')
