import bpy, math, sys, os
from mathutils import Vector
from PIL import Image
NF, COLS, FS, ORTHO, ZT = 64, 8, 192, 4.2, 0.7     # 64방향
PHI = math.radians(35)      # 카메라 기울기(수직에서 35도 = 지평선 위 55도)
only = sys.argv[1:] 
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out') + os.sep
os.makedirs(OUT, exist_ok=True)

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; col = sc.collection
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); col.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = ORTHO
    cam.rotation_euler = (PHI, 0, 0); cam.location = (0, -20 * math.sin(PHI), ZT + 20 * math.cos(PHI))
    for name, d, e, c in (('sun', (0.6, 0.45, -0.75), 4.0, (1, 0.96, 0.9)), ('fill', (-0.7, 0.5, -0.4), 1.2, (0.7, 0.8, 1.0)), ('front', (0.0, 1.0, -0.5), 1.0, (1, 1, 1))):
        s = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')); col.objects.link(s)
        s.data.energy = e; s.data.color = c; s.data.angle = math.radians(4)
        s.rotation_euler = Vector(d).normalized().to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); sc.world = w
    try: w.use_nodes = True
    except Exception: pass
    nt = w.node_tree
    bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (0.6, 0.65, 0.75, 1); bg.inputs[1].default_value = 0.45
    ow = next((n for n in nt.nodes if n.type == 'OUTPUT_WORLD'), None) or nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs[0], ow.inputs[0])
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 64; sc.cycles.max_bounces = 3
    sc.cycles.use_denoising = False; r.film_transparent = True
    r.resolution_x = r.resolution_y = FS; r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    try: sc.render.use_persistent_data = True
    except Exception: pass
    return sc

def metal(name, color, metallic=0.55, rough=0.45, vary=0.3, emis=None, strength=0.0):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    b.inputs['Metallic'].default_value = metallic; b.inputs['Roughness'].default_value = rough
    if emis:
        b.inputs['Base Color'].default_value = (*emis, 1); b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = strength
        return m
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.75
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = 0.3; e[0].color = tuple(c * (1 - vary) for c in color) + (1,)
    e[1].position = 0.75; e[1].color = tuple(min(1, c * (1 + vary * 0.6)) for c in color) + (1,)
    nt.links.new(nz.outputs['Fac'], rp.inputs['Fac']); nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.02
    nz2 = nt.nodes.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 60; nt.links.new(tc.outputs['Object'], nz2.inputs['Vector'])
    nt.links.new(nz2.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

class B:
    """부품 생성 도우미"""
    def __init__(self, glow):
        self.LT = metal('lt', (0.34, 0.35, 0.36), 0.6, 0.42, 0.4); self.MD = metal('md', (0.15, 0.155, 0.16), 0.6, 0.45, 0.35); self.DK = metal('dk', (0.04, 0.042, 0.047), 0.5, 0.5)
        self.YL = metal('yl', (0.75, 0.50, 0.04), 0.2, 0.6, 0.35); self.WH = metal('wh', (0.82, 0.82, 0.80), 0.1, 0.5, 0.1)
        self.RD = metal('rd', (0.65, 0.07, 0.04), 0.2, 0.5, 0.2); self.GL = metal('gl', (0, 0, 0), 0, 0.4, emis=glow, strength=3.5)
        self.col = bpy.context.scene.collection
    def _fin(self, ob, loc, rot, mat, parent, bev):
        ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(mat)
        if bev:
            md = ob.modifiers.new('bev', 'BEVEL'); md.width = bev; md.segments = 2; md.limit_method = 'ANGLE'
        if parent: ob.parent = parent
        return ob
    def box(self, sx, sy, sz, x, y, z, mat, parent=None, rot=(0, 0, 0), bev=0.035):
        bpy.ops.mesh.primitive_cube_add(size=1); ob = bpy.context.object
        for v in ob.data.vertices: v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
        return self._fin(ob, (x, y, z), rot, mat, parent, bev)
    def cyl(self, r, l, x, y, z, mat, parent=None, axis='X', verts=20, r2=None, rot=None, bev=0.02):
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=l); ob = bpy.context.object
        if rot is None: rot = {'X': (0, math.pi / 2, 0), 'Y': (-math.pi / 2, 0, 0), 'Z': (0, 0, 0)}[axis]
        if verts >= 12:
            for p in ob.data.polygons: p.use_smooth = len(p.vertices) == 4
        return self._fin(ob, (x, y, z), rot, mat, parent, bev)
    def empty(self, x=0, y=0, z=0, rot=(0, 0, 0), parent=None):
        e = bpy.data.objects.new('e', None); self.col.objects.link(e); e.location = (x, y, z); e.rotation_euler = rot
        if parent: e.parent = parent
        return e

def base(b):
    b.cyl(1.02, 0.22, 0, 0, 0.11, b.DK, axis='Z', verts=8, rot=(0, 0, math.radians(22.5)), bev=0.03)
    b.cyl(0.84, 0.20, 0, 0, 0.31, b.MD, axis='Z', verts=8, rot=(0, 0, math.radians(22.5)), r2=0.74, bev=0.03)
    b.cyl(0.58, 0.14, 0, 0, 0.47, b.DK, axis='Z', verts=24)
    b.cyl(0.60, 0.035, 0, 0, 0.45, b.GL, axis='Z', verts=24, bev=0)
    b.cyl(0.34, 0.26, 0, 0, 0.62, b.MD, axis='Z', verts=12, r2=0.28)
    for i in range(4):
        a = math.radians(45 + 90 * i); c, s = math.cos(a), math.sin(a)
        b.box(0.50, 0.34, 0.30, 0.86 * c, 0.86 * s, 0.20, b.LT, rot=(0, math.radians(18), a), bev=0.05)
        b.box(0.20, 0.36, 0.10, 1.04 * c, 1.04 * s, 0.07, b.MD, rot=(0, 0, a))
    for i in range(4):
        a = math.radians(90 * i); c, s = math.cos(a), math.sin(a)
        b.box(0.05, 0.26, 0.07, 0.95 * c, 0.95 * s, 0.12, b.GL, rot=(0, 0, a), bev=0)
        b.box(0.05, 0.34, 0.09, 0.80 * c, 0.80 * s, 0.33, b.YL, rot=(0, math.radians(-14), a), bev=0.01)

# ----- 포탑 머리 (모두 +X 방향을 보고 있음). 반환값: (포구까지 거리, 포구 높이) -----
def h_mg(b, h):
    b.box(0.72, 0.64, 0.50, -0.12, 0, 1.02, b.LT, h, bev=0.07); b.box(0.46, 0.40, 0.10, -0.18, 0, 1.31, b.MD, h)
    for s in (-1, 1):
        b.box(0.52, 0.10, 0.42, -0.06, 0.36 * s, 1.0, b.MD, h, rot=(0, 0, 0.12 * s)); b.box(0.22, 0.03, 0.07, 0.02, 0.425 * s, 1.08, b.GL, h, bev=0)
        b.box(0.18, 0.05, 0.14, -0.2, 0.42 * s, 0.92, b.YL, h, bev=0.01)
    b.cyl(0.23, 0.34, 0.36, 0, 1.0, b.DK, h, verts=12)
    for i in range(6):
        a = i * math.pi / 3; b.cyl(0.05, 0.95, 0.95, 0.13 * math.cos(a), 1.0 + 0.13 * math.sin(a), b.DK, h, verts=10, bev=0)
    b.cyl(0.215, 0.07, 0.80, 0, 1.0, b.MD, h, verts=16); b.cyl(0.215, 0.07, 1.34, 0, 1.0, b.MD, h, verts=16)
    return 1.45, 1.0
def h_laser(b, h):
    b.box(0.72, 0.62, 0.52, -0.3, 0, 1.02, b.LT, h, bev=0.07); b.box(0.36, 0.44, 0.12, -0.36, 0, 1.33, b.MD, h)
    b.box(0.30, 0.50, 0.30, -0.72, 0, 1.0, b.MD, h)
    b.cyl(0.27, 0.07, 0.10, 0, 1.0, b.GL, h, bev=0); b.cyl(0.30, 0.06, 0.16, 0, 1.0, b.DK, h)
    b.box(1.15, 0.24, 0.24, 0.72, 0, 1.0, b.DK, h); b.box(1.02, 0.30, 0.10, 0.72, 0, 1.0, b.GL, h, bev=0); b.box(1.02, 0.10, 0.30, 0.72, 0, 1.0, b.GL, h, bev=0)
    for x in (0.32, 0.58, 0.84, 1.10):
        b.box(0.11, 0.38, 0.14, x, 0, 1.13, b.LT, h, rot=(0, 0.25, 0)); b.box(0.11, 0.38, 0.14, x, 0, 0.87, b.LT, h, rot=(0, -0.25, 0))
    b.cyl(0.016, 0.6, -0.62, 0.2, 1.55, b.DK, h, axis='Z', verts=6, bev=0); b.cyl(0.014, 0.4, -0.70, 0.12, 1.45, b.DK, h, axis='Z', verts=6, bev=0)
    b.cyl(0.07, 0.06, 1.31, 0, 1.0, b.GL, h, bev=0)
    return 1.36, 1.0
def h_tesla(b, h):
    b.box(0.62, 0.74, 0.46, -0.42, 0, 1.05, b.LT, h, bev=0.07)
    for s in (-1, 1):
        b.box(0.40, 0.26, 0.16, -0.42, 0.22 * s, 1.34, b.MD, h, bev=0.05)
        for k in range(5): b.box(0.035, 0.20, 0.03, -0.56 + k * 0.07, 0.22 * s, 1.425, b.GL, h, bev=0)
        b.box(1.60, 0.11, 0.28, 0.62, 0.135 * s, 1.0, b.DK, h); b.box(0.5, 0.06, 0.2, -0.3, 0.39 * s, 0.95, b.YL, h, bev=0.01)
    b.box(1.50, 0.12, 0.12, 0.62, 0, 1.0, b.GL, h, bev=0)
    for x in (0.12, 0.62, 1.12): b.box(0.14, 0.46, 0.36, x, 0, 1.0, b.LT, h, bev=0.05); b.box(0.15, 0.2, 0.37, x, 0, 1.0, b.DK, h, bev=0)
    b.box(0.10, 0.40, 0.32, 1.40, 0, 1.0, b.MD, h)
    return 1.48, 1.0
def h_frost(b, h):
    b.box(0.60, 0.66, 0.58, -0.42, 0, 1.02, b.MD, h, bev=0.08); b.box(0.30, 0.30, 0.14, -0.42, 0, 1.36, b.LT, h)
    b.cyl(0.33, 1.0, 0.28, 0, 1.02, b.LT, h, verts=12); b.cyl(0.36, 0.14, 0.05, 0, 1.02, b.DK, h, verts=12)
    for i in range(8):
        a = i * math.pi / 4 + 0.39; b.box(0.28, 0.22, 0.13, 0.80, 0.42 * math.cos(a), 1.02 + 0.42 * math.sin(a), b.LT, h, rot=(a - math.pi / 2, 0, 0), bev=0.04)
    b.cyl(0.40, 0.10, 0.72, 0, 1.02, b.DK, h, verts=16); b.cyl(0.31, 0.05, 0.88, 0, 1.02, b.GL, h, verts=20, bev=0)
    for s in (-1, 1):
        b.box(0.34, 0.03, 0.06, 0.2, 0.335 * s, 1.08, b.GL, h, bev=0); b.box(0.2, 0.05, 0.2, -0.42, 0.34 * s, 1.0, b.YL, h, bev=0.01)
    b.box(0.3, 0.06, 0.03, 0.2, 0, 1.355, b.GL, h, bev=0)
    return 0.98, 1.02
def h_flame(b, h):
    b.box(0.56, 0.52, 0.44, -0.05, 0, 1.0, b.LT, h, bev=0.07); b.box(0.3, 0.3, 0.1, -0.05, 0, 1.26, b.MD, h)
    for s in (-1, 1):
        b.cyl(0.19, 0.72, -0.42, 0.25 * s, 1.14, b.RD, h, verts=16, bev=0.05); b.cyl(0.20, 0.06, -0.42, 0.25 * s, 1.14, b.DK, h, verts=16)
        b.cyl(0.035, 0.5, 0.15, 0.2 * s, 0.92, b.DK, h, verts=8, bev=0)
    b.cyl(0.10, 0.85, 0.62, 0, 1.0, b.DK, h, verts=12); b.cyl(0.13, 0.07, 0.45, 0, 1.0, b.MD, h); b.cyl(0.13, 0.07, 0.75, 0, 1.0, b.MD, h)
    b.cyl(0.11, 0.22, 1.08, 0, 1.0, b.MD, h, r2=0.17, verts=12); b.cyl(0.13, 0.03, 1.19, 0, 1.0, b.GL, h, bev=0)
    b.box(0.2, 0.03, 0.06, -0.02, 0.265, 1.06, b.GL, h, bev=0); b.box(0.2, 0.03, 0.06, -0.02, -0.265, 1.06, b.GL, h, bev=0)
    return 1.22, 1.0
def h_rocket(b, h):
    b.box(0.42, 0.34, 0.56, 0.0, 0, 1.0, b.LT, h, bev=0.07); b.box(0.2, 0.2, 0.05, 0.215, 0, 1.08, b.GL, h, rot=(0, math.pi / 2, 0), bev=0)
    b.cyl(0.016, 0.5, -0.1, 0, 1.5, b.DK, h, axis='Z', verts=6, bev=0)
    for s in (-1, 1):
        p = b.empty(0.05, 0.50 * s, 1.12, rot=(0, math.radians(-24), 0), parent=h)
        b.box(0.78, 0.50, 0.66, 0, 0, 0, b.MD, p, bev=0.06); b.box(0.04, 0.42, 0.58, 0.385, 0, 0, b.DK, p, bev=0)
        b.box(0.5, 0.03, 0.12, -0.05, 0.255 * s, 0.1, b.YL, p, bev=0.01)
        for i in range(2):
            for j in range(3):
                y, z = (i - 0.5) * 0.2, (j - 1) * 0.19
                b.cyl(0.07, 0.3, 0.28, y, z, b.WH, p, verts=10, bev=0); b.cyl(0.07, 0.14, 0.50, y, z, b.RD, p, verts=10, r2=0.005, bev=0)
    return 0.55, 1.35
def h_cannon(b, h):
    b.box(0.95, 0.84, 0.56, -0.28, 0, 1.02, b.LT, h, bev=0.09); b.box(0.5, 0.5, 0.12, -0.36, 0, 1.36, b.MD, h, bev=0.05)
    b.cyl(0.17, 0.07, -0.36, 0.0, 1.45, b.DK, h, axis='Z', verts=12)
    b.box(0.34, 0.56, 0.46, 0.34, 0, 1.02, b.DK, h, bev=0.06)
    b.cyl(0.17, 0.5, 0.72, 0, 1.03, b.MD, h, verts=14); b.cyl(0.115, 1.25, 1.2, 0, 1.03, b.DK, h, verts=14, bev=0)
    b.cyl(0.18, 0.28, 1.78, 0, 1.03, b.MD, h, verts=12); b.box(0.12, 0.40, 0.08, 1.78, 0, 1.03, b.DK, h, bev=0)
    for s in (-1, 1):
        b.box(0.5, 0.03, 0.07, -0.28, 0.425 * s, 1.1, b.GL, h, bev=0); b.box(0.3, 0.05, 0.2, -0.5, 0.43 * s, 0.92, b.YL, h, bev=0.01)
        b.box(0.6, 0.14, 0.3, -0.25, 0.48 * s, 0.9, b.MD, h, bev=0.05)
    return 1.92, 1.03
def h_missile(b, h):
    b.box(0.5, 0.5, 0.4, -0.1, 0, 0.95, b.LT, h, bev=0.07)
    p = b.empty(0.0, 0, 1.28, rot=(0, math.radians(-20), 0), parent=h)
    b.box(1.0, 1.0, 0.58, 0, 0, 0, b.MD, p, bev=0.07); b.box(0.04, 0.9, 0.5, 0.495, 0, 0, b.DK, p, bev=0)
    b.box(0.6, 0.6, 0.04, -0.05, 0, 0.3, b.LT, p)
    for s in (-1, 1):
        b.box(0.6, 0.03, 0.08, 0, 0.505 * s, 0.12, b.GL, p, bev=0); b.box(0.3, 0.03, 0.2, -0.3, 0.505 * s, -0.1, b.YL, p, bev=0.01)
    for i in range(4):
        y, z = (i - 1.5) * 0.225, 0.0
        b.cyl(0.095, 0.9, 0.2, y, z, b.WH, p, verts=12, bev=0); b.cyl(0.097, 0.08, 0.5, y, z, b.YL, p, verts=12, bev=0); b.cyl(0.095, 0.22, 0.76, y, z, b.RD, p, verts=12, r2=0.005, bev=0)
    return 0.75, 1.55

TURRETS = {
    'mg': (h_mg, (0.15, 0.6, 1.0)), 'frost': (h_frost, (0.1, 0.9, 1.0)), 'laser': (h_laser, (0.25, 1.0, 0.1)), 'rocket': (h_rocket, (1.0, 0.45, 0.05)),
    'tesla': (h_tesla, (0.6, 0.2, 1.0)), 'flame': (h_flame, (1.0, 0.3, 0.02)), 'cannon': (h_cannon, (1.0, 0.1, 0.05)), 'missile': (h_missile, (0.1, 0.5, 1.0)),
}
meta = {}
for name, (fn, glow) in TURRETS.items():
    if only and only[0] != 'all' and name not in only: continue
    sc = setup(); b = B(glow); base(b); head = b.empty()
    meta[name] = fn(b, head)
    nf = 1 if (only and only[-1] == 'test') else NF
    sheet = Image.new('RGBA', (COLS * FS, (NF // COLS) * FS), (0, 0, 0, 0))
    for k in range(nf):
        head.rotation_euler = (0, 0, -2 * math.pi * (k if nf > 1 else 3) / NF)
        sc.render.filepath = OUT + '_tmp_%s_%02d.png' % (name, k); bpy.ops.render.render(write_still=True)
        sheet.paste(Image.open(sc.render.filepath), ((k % COLS) * FS, (k // COLS) * FS))
    if nf > 1: sheet.save(OUT + 'tw_%s.webp' % name, quality=92, method=6)
    print('TURRET', name, meta[name], flush=True)
