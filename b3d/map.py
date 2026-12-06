import bpy, bmesh, math, sys, random
import numpy as np
from mathutils import Vector, noise
import os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layout as L
PREVIEW = len(sys.argv) > 1 and sys.argv[1] == 'preview'
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection
def P(x, y, z=0.0): return Vector((x/100.0, -y/100.0, z))

# ---------- 재질 ----------
def mat(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out
def N(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items():
        if k in n.inputs: n.inputs[k].default_value = v
        else: setattr(n, k, v)
    return n
def ramp(nt, stops, src):
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for i, (p, c) in enumerate(stops):
        e[i].position = p; e[i].color = (c[0], c[1], c[2], 1) if isinstance(c, tuple) else (c, c, c, 1)
    nt.links.new(src, r.inputs['Fac']); return r
def coords(nt): return nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
def noise_n(nt, co, scale, detail=6, rough=0.6):
    n = N(nt, 'ShaderNodeTexNoise', Scale=scale, Detail=detail, Roughness=rough); nt.links.new(co, n.inputs['Vector']); return n
def bump(nt, h, strength=0.5, dist=0.05):
    b = N(nt, 'ShaderNodeBump', Strength=strength, Distance=dist); nt.links.new(h, b.inputs['Height']); return b
def diffuse(nt, colsock, nrm=None, rough=0.9):
    d = N(nt, 'ShaderNodeBsdfDiffuse', Roughness=rough); nt.links.new(colsock, d.inputs['Color'])
    if nrm: nt.links.new(nrm.outputs['Normal'], d.inputs['Normal'])
    return d
def mixs(nt, fac, a, b):
    m = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(fac, m.inputs[0]); nt.links.new(a.outputs[0], m.inputs[1]); nt.links.new(b.outputs[0], m.inputs[2]); return m

def ground_mat():
    m, nt, out = mat('ground'); co = coords(nt)
    fine = noise_n(nt, co, 14, 12, 0.8); mid = noise_n(nt, co, 2.2, 8, 0.65); big = noise_n(nt, co, 0.45, 5, 0.6)
    hi = noise_n(nt, co, 55, 4, 0.8)
    bmp = bump(nt, hi.outputs['Fac'], 0.9, 0.03)
    grass = diffuse(nt, ramp(nt, [(0.25, (0.025, 0.045, 0.012)), (0.5, (0.085, 0.115, 0.03)), (0.75, (0.22, 0.19, 0.07))], fine.outputs['Fac']).outputs[0], bmp)
    dirt = diffuse(nt, ramp(nt, [(0.25, (0.09, 0.06, 0.035)), (0.5, (0.23, 0.16, 0.09)), (0.8, (0.42, 0.36, 0.27))], fine.outputs['Fac']).outputs[0], bmp)
    rock = diffuse(nt, ramp(nt, [(0.3, (0.10, 0.10, 0.10)), (0.55, (0.32, 0.32, 0.31)), (0.8, (0.62, 0.61, 0.58))], fine.outputs['Fac']).outputs[0], bmp)
    s1 = mixs(nt, ramp(nt, [(0.44, 0), (0.56, 1)], big.outputs['Fac']).outputs[0], grass, dirt)
    s2 = mixs(nt, ramp(nt, [(0.56, 0), (0.62, 1)], mid.outputs['Fac']).outputs[0], s1, rock)
    # 강바닥 자갈
    vor = N(nt, 'ShaderNodeTexVoronoi', Scale=26.0); nt.links.new(co, vor.inputs['Vector'])
    gb = bump(nt, vor.outputs['Distance'], 1.0, 0.06)
    grav = diffuse(nt, ramp(nt, [(0.0, (0.52, 0.50, 0.46)), (0.5, (0.33, 0.31, 0.28)), (1.0, (0.14, 0.13, 0.12))], vor.outputs['Distance']).outputs[0], gb)
    # 보도블록
    br = N(nt, 'ShaderNodeTexBrick', Scale=2.2); nt.links.new(co, br.inputs['Vector'])
    br.inputs['Color1'].default_value = (0.50, 0.45, 0.36, 1); br.inputs['Color2'].default_value = (0.36, 0.33, 0.27, 1)
    br.inputs['Mortar'].default_value = (0.05, 0.08, 0.03, 1); br.inputs['Mortar Size'].default_value = 0.05
    tile = diffuse(nt, br.outputs['Color'], bmp)
    tile2 = mixs(nt, ramp(nt, [(0.48, 0), (0.58, 1)], mid.outputs['Fac']).outputs[0], tile, grass)
    at = N(nt, 'ShaderNodeAttribute', attribute_name='mask'); sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(at.outputs['Color'], sep.inputs[0])
    s3 = mixs(nt, sep.outputs[1], s2, tile2)
    s4 = mixs(nt, sep.outputs[0], s3, grav)
    nt.links.new(s4.outputs[0], out.inputs['Surface']); return m
def asphalt_mat():
    m, nt, out = mat('asphalt'); co = coords(nt)
    fine = noise_n(nt, co, 40, 6, 0.8); big = noise_n(nt, co, 2.5, 10, 0.8)
    vor = N(nt, 'ShaderNodeTexVoronoi', Scale=7.0, feature='DISTANCE_TO_EDGE'); 
    wob = noise_n(nt, co, 5, 4, 0.6)
    mp = N(nt, 'ShaderNodeMapping'); nt.links.new(co, mp.inputs['Vector'])
    vadd = nt.nodes.new('ShaderNodeVectorMath'); vadd.operation = 'ADD'; nt.links.new(co, vadd.inputs[0]); nt.links.new(wob.outputs['Color'], vadd.inputs[1]); nt.links.new(vadd.outputs[0], vor.inputs['Vector'])
    base = ramp(nt, [(0.3, (0.07, 0.068, 0.065)), (0.55, (0.14, 0.135, 0.125)), (0.85, (0.25, 0.235, 0.21))], big.outputs['Fac'])
    crack = ramp(nt, [(0.0, 0.0), (0.035, 1.0)], vor.outputs['Distance'])
    mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; nt.links.new(base.outputs[0], mul.inputs[0]); nt.links.new(crack.outputs[0], mul.inputs[1])
    d = diffuse(nt, mul.outputs[0], bump(nt, fine.outputs['Fac'], 0.6, 0.02))
    nt.links.new(d.outputs[0], out.inputs['Surface']); return m
def simple_mat(name, stops, scale=10, bstr=0.6, bscale=40, rand=False):
    m, nt, out = mat(name); co = coords(nt)
    n = noise_n(nt, co, scale, 6, 0.7); hi = noise_n(nt, co, bscale, 5, 0.8)
    src = n.outputs['Fac']
    if rand:
        oi = nt.nodes.new('ShaderNodeObjectInfo'); mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'ADD'
        mx2 = nt.nodes.new('ShaderNodeMath'); mx2.operation = 'MULTIPLY'; mx2.inputs[1].default_value = 0.5
        nt.links.new(n.outputs['Fac'], mx.inputs[0]); nt.links.new(oi.outputs['Random'], mx.inputs[1]); nt.links.new(mx.outputs[0], mx2.inputs[0]); src = mx2.outputs[0]
    d = diffuse(nt, ramp(nt, stops, src).outputs[0], bump(nt, hi.outputs['Fac'], bstr, 0.04))
    nt.links.new(d.outputs[0], out.inputs['Surface']); return m
def roof_mat():
    m, nt, out = mat('roof'); co = coords(nt)
    br = N(nt, 'ShaderNodeTexBrick', Scale=9.0); nt.links.new(co, br.inputs['Vector'])
    br.inputs['Color1'].default_value = (0.42, 0.40, 0.37, 1); br.inputs['Color2'].default_value = (0.30, 0.29, 0.27, 1)
    br.inputs['Mortar'].default_value = (0.10, 0.10, 0.09, 1)
    d = diffuse(nt, br.outputs['Color'], bump(nt, noise_n(nt, co, 30).outputs['Fac'], 0.5, 0.03))
    nt.links.new(d.outputs[0], out.inputs['Surface']); return m

M_GROUND = ground_mat(); M_ROAD = asphalt_mat(); M_ROOF = roof_mat()
M_CURB = simple_mat('curb', [(0.3, (0.16, 0.155, 0.145)), (0.7, (0.36, 0.35, 0.32))], 14)
M_ROCK = simple_mat('rock', [(0.25, (0.10, 0.10, 0.11)), (0.5, (0.36, 0.36, 0.36)), (0.8, (0.70, 0.70, 0.68))], 3.5, 1.0, 14)
M_PEB = simple_mat('pebble', [(0.2, (0.20, 0.27, 0.33)), (0.5, (0.42, 0.47, 0.52)), (0.85, (0.80, 0.80, 0.78))], 3, 0.4, 30, rand=True)
M_LEAF = simple_mat('leaf', [(0.2, (0.02, 0.07, 0.01)), (0.5, (0.10, 0.22, 0.03)), (0.85, (0.36, 0.42, 0.08))], 5, 1.0, 26, rand=True)
M_BUSH = simple_mat('bush', [(0.2, (0.04, 0.09, 0.01)), (0.5, (0.16, 0.24, 0.04)), (0.85, (0.45, 0.40, 0.10))], 8, 1.0, 40, rand=True)
M_WALL = simple_mat('wall', [(0.3, (0.22, 0.21, 0.20)), (0.7, (0.50, 0.49, 0.46))], 6)

# ---------- 길 ----------
pts = np.array(L.catmull(L.PATH_CP, 40), dtype=float)
seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)])
u = np.arange(0, cum[-1], 8.0)
road = np.stack([np.interp(u, cum, pts[:, 0]), np.interp(u, cum, pts[:, 1])], axis=1)
riv = np.array(L.catmull(L.RIVER, 30), dtype=float)
def mind(xy, line):
    out = np.empty(len(xy))
    for i in range(0, len(xy), 4000):
        c = xy[i:i+4000]
        out[i:i+4000] = np.sqrt(((c[:, None, :] - line[None, :, :]) ** 2).sum(-1)).min(1)
    return out
def strip(name, line, off1, off2, z, material, skirt=None):
    t = np.gradient(line, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nrm = np.stack([-t[:, 1], t[:, 0]], axis=1)
    a = line + nrm * off1; b = line + nrm * off2
    verts = [tuple(P(p[0], p[1], z)) for p in a] + [tuple(P(p[0], p[1], z)) for p in b]
    n = len(line); faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    if skirt is not None:
        base = len(verts)
        verts += [tuple(P(p[0], p[1], skirt)) for p in a] + [tuple(P(p[0], p[1], skirt)) for p in b]
        faces += [(i, i + 1, base + i + 1, base + i) for i in range(n - 1)] + [(n + i, n + i + 1, base + n + i + 1, base + n + i) for i in range(n - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    ob = bpy.data.objects.new(name, me); ob.data.materials.append(material); col.objects.link(ob); return ob
strip('road', road, -L.ROAD_HALF, L.ROAD_HALF, 0.03, M_ROAD, skirt=-0.5)
strip('curbL', road, -L.ROAD_HALF - 5, -L.ROAD_HALF + 1, 0.05, M_CURB, skirt=-0.5)
strip('curbR', road, L.ROAD_HALF - 1, L.ROAD_HALF + 5, 0.05, M_CURB, skirt=-0.5)
# 다리 난간 (강 위 구간)
br = road[(road[:, 0] > 1215) & (road[:, 0] < 1700) & (road[:, 1] > 600)]
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
strip('railL', br, -L.ROAD_HALF - 12, -L.ROAD_HALF - 3, 0.22, M_CURB, skirt=0.0)
strip('railR', br, L.ROAD_HALF + 3, L.ROAD_HALF + 12, 0.22, M_CURB, skirt=0.0)

# ---------- 지면 ----------
X0, Y0, X1, Y1 = L.EXT
NX, NY = (192, 108) if PREVIEW else (640, 360)
xs = np.linspace(X0 - 40, X1 + 40, NX + 1); ys = np.linspace(Y0 - 40, Y1 + 40, NY + 1)
gx, gy = np.meshgrid(xs, ys); xy = np.stack([gx.ravel(), gy.ravel()], axis=1)
dr = mind(xy, road); dv = mind(xy, riv)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
nz = np.array([noise.noise(Vector((x * 0.004, y * 0.004, 0.3))) for x, y in xy])
nz2 = np.array([noise.noise(Vector((x * 0.02, y * 0.02, 5.1))) for x, y in xy])
rmask = 1 - sstep(L.RIVER_HALF * 0.55, L.RIVER_HALF * 1.1, dv + nz2 * 45)
h = 0.16 * nz + 0.04 * nz2 + 0.06
h = h * sstep(50, 120, dr)                       # 길 주변은 평평하게
h = h - 0.26 * rmask * sstep(40, 60, dr) - 0.26 * rmask * (1 - sstep(40, 60, dr))
x1, y1, x2, y2 = L.PLAZA
pm = sstep(0, 30, xy[:, 0] - x1 + nz2 * 30) * sstep(0, 30, x2 - xy[:, 0] + nz2 * 30) * sstep(0, 30, xy[:, 1] - y1 + nz2 * 30) * sstep(0, 30, y2 - xy[:, 1] + nz2 * 30)
h = h * (1 - pm) + 0.01 * pm
h = np.where(dr < L.ROAD_HALF + 8, np.minimum(h, 0.0), h)
verts = [tuple(P(x, y, z)) for (x, y), z in zip(xy, h)]
W1 = NX + 1
faces = [(j * W1 + i, j * W1 + i + 1, (j + 1) * W1 + i + 1, (j + 1) * W1 + i) for j in range(NY) for i in range(NX)]
me = bpy.data.meshes.new('ground'); me.from_pydata(verts, [], faces); me.update()
ca = me.color_attributes.new('mask', 'FLOAT_COLOR', 'POINT')
ca.data.foreach_set('color', np.stack([rmask, pm, np.zeros_like(pm), np.ones_like(pm)], axis=1).ravel())
for p in me.polygons: p.use_smooth = True
g = bpy.data.objects.new('ground', me); g.data.materials.append(M_GROUND); col.objects.link(g)
def height(x, y):
    i = int(np.clip(np.searchsorted(xs, x), 0, NX)); j = int(np.clip(np.searchsorted(ys, y), 0, NY)); return float(h[j * W1 + i])

# ---------- 덩어리(바위/나뭇잎) 메쉬 ----------
def blob_mesh(name, subdiv, amp, freq, seed):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    for v in bm.verts:
        d = noise.noise(v.co * freq + Vector((seed, seed * 1.7, seed * 0.3))) + 0.5 * noise.noise(v.co * freq * 2.7 + Vector((seed * 3.1, 0, 0)))
        v.co *= 1 + amp * d
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return me
def inst(me, material_ob_mat, x, y, z, s, rz=None):
    ob = bpy.data.objects.new(me.name, me); col.objects.link(ob)
    ob.location = P(x, y, z); ob.scale = s; ob.rotation_euler = (0, 0, random.uniform(0, 6.28) if rz is None else rz); return ob
def with_mat(me, m): me.materials.append(m); return me
sub = 2 if PREVIEW else 3
ROCKM = [with_mat(blob_mesh('rock%d' % i, sub + 1, 0.55, 1.3, i * 9.1), M_ROCK) for i in range(4)]
PEBM = [with_mat(blob_mesh('peb%d' % i, 1, 0.35, 1.5, i * 4.3), M_PEB) for i in range(4)]
LEAFM = [with_mat(blob_mesh('leaf%d' % i, sub, 0.6, 3.6, i * 5.7), M_LEAF) for i in range(4)]
BUSHM = [with_mat(blob_mesh('bush%d' % i, 2, 0.5, 2.8, i * 2.9), M_BUSH) for i in range(4)]

for i, (x, y, r) in enumerate(L.ROCKS):
    R = r / 100
    inst(ROCKM[i % 4], None, x, y, height(x, y) + R * 0.15, (R * 1.05, R * 0.85, R * 0.7))
    for k in range(3):
        a = random.uniform(0, 6.28); rr = R * random.uniform(0.25, 0.45)
        px, py = x + math.cos(a) * r * 1.0, y + math.sin(a) * r * 0.9
        inst(ROCKM[(i + k) % 4], None, px, py, height(px, py) + rr * 0.2, (rr, rr * 0.9, rr * 0.7))
for (x, y, r) in L.TREES:
    R = r / 100
    for k in range(38):
        a = random.uniform(0, 6.28); d = math.sqrt(random.random()) * r * 0.75; br_ = R * random.uniform(0.2, 0.38)
        inst(LEAFM[k % 4], None, x + math.cos(a) * d, y + math.sin(a) * d, 0.55 + R * random.uniform(0.3, 1.0), (br_, br_, br_ * 0.8))
# 자갈/수풀 뿌리기
cnt = 0
while cnt < (250 if PREVIEW else 1500):
    x = random.uniform(1050, 1750); y = random.uniform(Y0 - 20, Y1 + 20)
    j = np.argmin(((riv - (x, y)) ** 2).sum(1)); d = math.dist((x, y), riv[j])
    if d > L.RIVER_HALF * random.uniform(0.5, 1.15): continue
    if np.sqrt(((road - (x, y)) ** 2).sum(1)).min() < L.ROAD_HALF + 16: continue
    s = random.uniform(0.035, 0.11) * (1.6 if random.random() < 0.08 else 1)
    inst(PEBM[cnt % 4], None, x, y, height(x, y) + s * 0.3, (s, s * random.uniform(0.7, 1), s * 0.6)); cnt += 1
cnt = 0
while cnt < (150 if PREVIEW else 3200):
    x = random.uniform(X0, X1); y = random.uniform(Y0, Y1)
    if np.sqrt(((road - (x, y)) ** 2).sum(1)).min() < L.ROAD_HALF + 22: continue
    if np.sqrt(((riv - (x, y)) ** 2).sum(1)).min() < L.RIVER_HALF * 0.8: continue
    if x1 < x < x2 and y1 < y < y2 and random.random() < 0.8: continue
    s = random.uniform(0.025, 0.085) * (1.8 if random.random() < 0.06 else 1)
    inst(BUSHM[cnt % 4], None, x, y, height(x, y) + s * 0.4, (s, s, s * 0.7)); cnt += 1
for k in range(460):
    x = random.uniform(X0, X1); y = random.uniform(Y0, Y1)
    if np.sqrt(((road - (x, y)) ** 2).sum(1)).min() < L.ROAD_HALF + 30: continue
    s = random.uniform(0.03, 0.12)
    inst(ROCKM[k % 4], None, x, y, height(x, y) + s * 0.2, (s, s * 0.8, s * 0.6))

# ---------- 폐건물 ----------
def cube(name, cx, cy, z, w, d, hh, deg, m, bevel=0.02):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w / 100; v.co.y *= d / 100; v.co.z *= hh
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    ob.location = P(cx, cy, z + hh / 2); ob.rotation_euler = (0, 0, -math.radians(deg)); return ob
for (cx, cy, w, d, deg) in L.BUILDINGS:
    hh = 0.55 if w < 200 else 0.8
    cube('wall', cx, cy, -0.1, w, d, hh, deg, M_WALL)
    cube('roof', cx, cy, hh - 0.1, w - 14, d - 14, 0.05, deg, M_ROOF)
    ca_, sa_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    for k in range(int(w * d / 1500)):
        lx = random.uniform(-w / 2, w / 2); ly = random.uniform(-d / 2, d / 2)
        if random.random() < 0.55: lx = (w / 2) * random.choice((-1, 1)) * random.uniform(0.75, 1.1)
        px = cx + lx * ca_ - ly * sa_; py = cy + lx * sa_ + ly * ca_
        s = random.uniform(0.12, 0.3)
        inst(LEAFM[k % 4], None, px, py, hh - 0.08 if abs(lx) < w / 2 and abs(ly) < d / 2 else 0.1, (s, s, s * 0.35))

# ---------- 조명/카메라/렌더 ----------
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); col.objects.link(sun)
sun.data.energy = 5.0; sun.data.angle = math.radians(3); sun.data.color = (1.0, 0.95, 0.85)
sun.rotation_euler = Vector((0.8, -0.5, -0.45)).normalized().to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); scene.world = w
try: w.use_nodes = True
except Exception: pass
bgn = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
bgn.inputs[0].default_value = (0.55, 0.65, 0.85, 1); bgn.inputs[1].default_value = 0.4
outw = next((n for n in w.node_tree.nodes if n.type == 'OUTPUT_WORLD'), None) or w.node_tree.nodes.new('ShaderNodeOutputWorld')
w.node_tree.links.new(bgn.outputs[0], outw.inputs[0])
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); col.objects.link(cam); scene.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = (X1 - X0) / 100; cam.location = ((X0 + X1) / 200, -(Y0 + Y1) / 200, 20); cam.data.clip_end = 100
r = scene.render; r.engine = 'CYCLES'; scene.cycles.device = 'CPU'
r.resolution_x, r.resolution_y = (640, 360) if PREVIEW else (X1 - X0, Y1 - Y0); r.resolution_percentage = 100
scene.cycles.samples = 24 if PREVIEW else 56; scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
try: scene.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: scene.cycles.use_denoising = False
scene.view_settings.view_transform = 'Standard'
try: scene.view_settings.look = 'Medium High Contrast'
except Exception: pass
r.image_settings.file_format = 'PNG'; r.filepath = os.path.join(HERE, 'out', 'map_preview.png') if PREVIEW else os.path.join(HERE, 'out', 'map1.png')
bpy.ops.render.render(write_still=True)
print('DONE', r.filepath)
