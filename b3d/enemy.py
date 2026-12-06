"""적 유닛(병사/트럭/전차/중전차/보스) 3D 모델 -> 방향별 스프라이트 시트
   python enemy.py all | inf | truck | tank | heavy | boss   (마지막에 test 를 붙이면 1장만)"""
import bpy, math, sys, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'turret.py'), encoding='utf-8').read().split('def base(b):')[0], globals())   # setup(), metal(), B 재사용
args = sys.argv[1:]

def sph(b, r, x, y, z, mat, parent, sc=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=14, ring_count=8); ob = bpy.context.object
    for p in ob.data.polygons: p.use_smooth = True
    ob.scale = sc; return b._fin(ob, (x, y, z), (0, 0, 0), mat, parent, 0)
def glow(name, c, s=5.0): return metal(name, (0, 0, 0), emis=c, strength=s)

def truck(b, R):
    OL = metal('ol', (0.17, 0.20, 0.09), 0.3, 0.55, 0.45); CV = metal('cv', (0.20, 0.22, 0.12), 0.0, 0.95, 0.35)
    RB = metal('rb', (0.025, 0.025, 0.025), 0.0, 0.9, 0.3); GLS = metal('gls', (0.03, 0.05, 0.07), 0.8, 0.15, 0.1)
    AM = glow('am', (1, 0.6, 0.1), 4); WT = glow('wt', (1, 1, 1), 5)
    b.box(2.7, 0.8, 0.22, 0, 0, 0.5, b.DK, R)
    for x in (0.92, -0.35, -1.0):
        for s in (-1, 1):
            b.cyl(0.33, 0.26, x, 0.52 * s, 0.33, RB, R, axis='Y', verts=14, bev=0.05); b.cyl(0.15, 0.28, x, 0.52 * s, 0.33, OL, R, axis='Y', verts=10, bev=0)
        b.box(0.78, 1.34, 0.06, x, 0, 0.71, b.DK, R)
    b.box(0.86, 1.10, 0.70, 0.78, 0, 1.02, OL, R, bev=0.1); b.box(0.40, 1.12, 0.44, 1.28, 0, 0.72, b.DK, R, bev=0.07)
    b.box(0.05, 0.92, 0.30, 1.215, 0, 1.14, GLS, R, rot=(0, -0.22, 0), bev=0); b.box(0.5, 0.9, 0.05, 0.75, 0, 1.39, b.DK, R)
    for s in (-1, 1):
        b.box(0.04, 0.22, 0.10, 1.485, 0.37 * s, 0.80, WT, R, bev=0); b.box(0.04, 0.14, 0.08, 1.485, 0.37 * s, 0.63, AM, R, bev=0)
        b.box(0.40, 0.03, 0.24, 0.82, 0.555 * s, 1.14, GLS, R, bev=0); b.box(0.14, 0.04, 0.30, 1.05, 0.565 * s, 0.80, b.YL, R, bev=0.01)
        b.box(0.24, 0.10, 0.34, 0.25, 0.50 * s, 0.95, OL, R, bev=0.03)
    b.box(1.62, 1.14, 0.30, -0.62, 0, 0.78, b.DK, R); b.box(1.52, 1.06, 0.56, -0.62, 0, 1.18, CV, R, bev=0.15)
    for x in (-0.15, -0.62, -1.1): b.box(0.045, 1.09, 0.58, x, 0, 1.18, b.DK, R, bev=0)
    b.box(0.5, 0.03, 0.12, -0.9, 0.575, 0.78, b.YL, R, bev=0); b.box(0.5, 0.03, 0.12, -0.9, -0.575, 0.78, b.YL, R, bev=0)
    b.cyl(0.15, 0.10, 0.82, 0.22, 1.45, b.DK, R, axis='Z', verts=12); b.box(0.32, 0.22, 0.17, 0.88, 0.22, 1.56, b.DK, R); b.cyl(0.03, 0.62, 1.30, 0.22, 1.56, b.DK, R, verts=8, bev=0)
    b.box(0.08, 0.52, 0.26, 0.42, -0.22, 1.66, b.MD, R, rot=(0, -0.3, 0)); b.cyl(0.05, 0.2, 0.42, -0.22, 1.5, b.DK, R, axis='Z', verts=8, bev=0)
    b.cyl(0.015, 0.8, 0.28, 0.46, 1.7, b.DK, R, axis='Z', verts=6, bev=0); b.cyl(0.015, 0.6, 0.28, 0.34, 1.6, b.DK, R, axis='Z', verts=6, bev=0)

def tank(b, R, lv):
    ST = metal('st', (0.20, 0.19, 0.18), 0.6, 0.5, 0.5); OLV = metal('olv', (0.15, 0.17, 0.09), 0.3, 0.6, 0.4)
    PT = metal('pt', (0.42, 0.06, 0.04), 0.4, 0.5, 0.35) if lv == 2 else ST
    WT = glow('wt', (1, 1, 1), 3); RG = glow('rg', (1, 0.08, 0.04), 5)
    b.box(2.5, 1.02, 0.42, 0, 0, 0.55, b.MD, R, bev=0.08); b.box(0.72, 1.0, 0.30, 1.12, 0, 0.52, PT, R, rot=(0, 0.5, 0), bev=0.05)
    b.box(0.9, 0.5, 0.05, 0.55, 0, 0.78, ST, R); b.box(0.5, 0.7, 0.22, -1.02, 0, 0.84, b.DK, R)
    b.box(0.36, 0.3, 0.2, -1.06, 0.3, 0.98, OLV, R); b.box(0.3, 0.26, 0.18, -1.06, -0.28, 0.97, b.MD, R)
    for s in (-1, 1):
        b.box(2.85, 0.44, 0.52, 0, 0.74 * s, 0.30, b.DK, R, bev=0.16); b.box(2.4, 0.34, 0.07, -0.08, 0.70 * s, 0.61, ST, R, bev=0.02)
        b.box(0.52, 0.48, 0.30, 1.06, 0.74 * s, 0.53, PT, R, rot=(0, 0.62, 0), bev=0.04)
        for i in range(5): b.cyl(0.19, 0.06, -1.02 + i * 0.5, 0.965 * s, 0.27, b.MD, R, axis='Y', verts=10, bev=0)
        b.box(0.04, 0.24, 0.08, 1.30, 0.62 * s, 0.70, WT, R, bev=0); b.box(0.5, 0.03, 0.16, -0.3, 0.985 * s, 0.50, b.YL, R, bev=0)
        b.box(0.9, 0.03, 0.22, 0.4, 0.985 * s, 0.50, PT, R, bev=0)
        if lv == 2: b.box(1.2, 0.03, 0.05, 0, 0.99 * s, 0.63, RG, R, bev=0)
    b.box(1.12, 0.96, 0.38, -0.12, 0, 1.02, ST, R, bev=0.11); b.box(0.52, 0.72, 0.30, 0.50, 0, 1.0, b.MD, R, bev=0.09)
    b.box(0.5, 0.5, 0.06, -0.2, 0, 1.24, PT, R); b.cyl(0.16, 0.12, -0.38, 0.22, 1.27, b.DK, R, axis='Z', verts=12)
    b.box(0.24, 0.24, 0.20, 0.08, -0.18, 1.31, b.DK, R); b.box(0.02, 0.12, 0.09, 0.205, -0.18, 1.31, RG, R, bev=0)
    b.cyl(0.015, 0.8, -0.55, -0.3, 1.6, b.DK, R, axis='Z', verts=6, bev=0); b.cyl(0.015, 0.6, -0.5, 0.36, 1.5, b.DK, R, axis='Z', verts=6, bev=0)
    rr = 0.085 + 0.02 * lv
    for y in ((-0.17, 0.17) if lv == 2 else (0,)):
        b.cyl(rr * 1.5, 0.45, 0.85, y, 1.02, b.MD, R, verts=12); b.cyl(rr, 1.45, 1.5, y, 1.02, b.DK, R, verts=12, bev=0)
        b.cyl(rr * 1.6, 0.30, 2.12, y, 1.02, b.MD, R, verts=8); b.cyl(rr * 1.08, 0.10, 1.25, y, 1.02, b.RD, R, verts=12, bev=0)
    if lv >= 1:
        for s in (-1, 1):
            b.box(0.62, 0.42, 0.36, -0.28, 0.72 * s, 1.16, b.MD, R, bev=0.06); b.box(0.03, 0.36, 0.30, 0.04, 0.72 * s, 1.16, b.DK, R, bev=0)
            b.box(0.3, 0.03, 0.1, -0.3, 0.935 * s, 1.2, b.YL, R, bev=0)
            for i in range(3):
                for j in range(2): b.cyl(0.05, 0.04, 0.06, 0.72 * s + (i - 1) * 0.11, 1.16 + (j - 0.5) * 0.14, RG if lv == 2 else b.RD, R, verts=10, bev=0)

def soldier(b, R):
    NV = metal('nv', (0.05, 0.05, 0.09), 0.0, 0.8, 0.3); SK = metal('sk', (0.62, 0.38, 0.25), 0.0, 0.6, 0.1); OR = metal('or', (0.95, 0.33, 0.03), 0.1, 0.5, 0.15)
    AR = metal('ar', (0.58, 0.55, 0.50), 0.3, 0.5, 0.3); BR = metal('br', (0.22, 0.14, 0.08), 0.0, 0.8, 0.3); OLV = metal('olv', (0.20, 0.19, 0.10), 0.0, 0.8, 0.3)
    CY = glow('cy', (0.2, 0.9, 1.0), 4)
    T = b.empty(0, 0, 0, parent=R)
    b.box(0.24, 0.40, 0.36, 0, 0, 0.68, NV, T, bev=0.07); b.box(0.10, 0.34, 0.26, 0.12, 0, 0.68, OLV, T, bev=0.03); b.box(0.03, 0.08, 0.1, 0.18, 0.08, 0.72, CY, T, bev=0)
    b.box(0.17, 0.30, 0.30, -0.18, 0, 0.70, OLV, T, bev=0.05); b.box(0.22, 0.30, 0.07, 0, 0, 0.87, OR, T, bev=0.03)
    sph(b, 0.105, 0.02, 0, 0.97, SK, T); sph(b, 0.14, -0.01, 0, 1.01, AR, T, (1, 1, 0.78)); b.box(0.06, 0.22, 0.07, 0.115, 0, 0.99, OR, T, bev=0.02)
    b.cyl(0.012, 0.3, -0.1, 0.12, 1.15, b.DK, T, axis='Z', verts=6, bev=0)
    for s in (-1, 1):
        b.box(0.17, 0.15, 0.11, 0, 0.27 * s, 0.84, AR, T, bev=0.04); b.box(0.08, 0.16, 0.04, 0.03, 0.27 * s, 0.90, OR, T, bev=0)
        b.box(0.30, 0.10, 0.10, 0.15, 0.20 * s, 0.68, NV, T, rot=(0, 0.2, -0.55 * s), bev=0.03); sph(b, 0.05, 0.28, 0.11 * s - 0.03, 0.64, SK, T)
        b.box(0.12, 0.08, 0.14, -0.02, 0.24 * s, 0.52, OLV, T, bev=0.02)
    b.box(0.62, 0.06, 0.09, 0.30, -0.04, 0.64, b.DK, T, bev=0.02); b.box(0.2, 0.065, 0.04, 0.34, -0.04, 0.69, OR, T, bev=0); b.box(0.1, 0.05, 0.14, 0.2, -0.04, 0.56, b.DK, T, bev=0.01)
    legs = []
    for s in (-1, 1):
        H = b.empty(0, 0.10 * s, 0.50, parent=R); legs.append(H)
        b.box(0.15, 0.16, 0.36, 0, 0, -0.17, NV, H, bev=0.04); b.box(0.06, 0.15, 0.12, 0.08, 0, -0.22, AR, H, bev=0.02); b.box(0.25, 0.15, 0.13, 0.04, 0, -0.43, BR, H, bev=0.03)
    return T, legs

# 이름: (만드는 함수, 프레임 크기, 카메라 폭, 높이 기준, 방향 수, 열 수, 걷기 프레임)
UNITS = {
    'inf':   (soldier, 96, 2.0, 0.5, 16, 16, 4),
    'truck': (truck, 160, 4.8, 0.6, 32, 8, 0),
    'tank':  (lambda b, R: tank(b, R, 0), 160, 4.8, 0.6, 32, 8, 0),
    'heavy': (lambda b, R: tank(b, R, 1), 160, 4.8, 0.6, 32, 8, 0),
    'boss':  (lambda b, R: tank(b, R, 2), 160, 4.8, 0.6, 32, 8, 0),
}
test = bool(args) and args[-1] == 'test'
for name, (fn, FS, ORTHO, ZT, n, cols, walk) in UNITS.items():
    if args and args[0] != 'all' and name not in args: continue
    sc = setup(); b = B((1, 1, 1)); R = b.empty(); res = fn(b, R)
    rows = walk if walk else n // cols
    sheet = Image.new('RGBA', (cols * FS, rows * FS), (0, 0, 0, 0))
    shots = [(k, w) for w in range(max(1, walk)) for k in range(n)]
    if test: shots = [(3, 0), (11, 1)] if walk else [(3, 0)]
    for (k, w) in shots:
        R.rotation_euler = (0, 0, -2 * math.pi * k / n)
        if walk:
            T, legs = res; a = (0.65, 0.0, -0.65, 0.0)[w]
            legs[0].rotation_euler = (0, a, 0); legs[1].rotation_euler = (0, -a, 0); T.location = (0, 0, 0.0 if w % 2 == 0 else 0.03)
        sc.render.filepath = OUT + '_tmp_%s_%02d_%d.png' % (name, k, w); bpy.ops.render.render(write_still=True)
        im = Image.open(sc.render.filepath)
        sheet.paste(im, ((k if walk else k % cols) * FS, (w if walk else k // cols) * FS))
        if not test: os.remove(sc.render.filepath)
    if not test: sheet.save(OUT + 'en_%s.png' % name, optimize=True)
    print('UNIT', name, flush=True)
