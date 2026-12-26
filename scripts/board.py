"""The pictures in src/art: one per tab of the statistics screen, and one per card on the home screen.

uv venv v --python 3.13 && uv pip install --python v/bin/python bpy pillow fonttools brotli
v/bin/python scripts/board.py x01        (or any other name in VIEWS; one or two minutes each)
"""

import bpy, math, os, sys, tempfile
from mathutils import Vector
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LIGHTS = [
    [[2.6, 2.6, 2.2], [0.3, 0.8, 0], 1.2, 190, '#ffffff'],
    [[-3, 0.5, 1.4], [0, 0.6, 0.2], 1.5, 26, '#ccff33'],
    [[0.5, -2.5, 3], [0, 0.5, 0.6], 2, 16, '#cfd6ff'],
    [[-1.2, 2.8, 2.2], [0, 1, 0.8], 1, 40, '#ffffff'],
    [[0.3, -2.4, 3.2], [0.1, 0.7, 1.2], 0.8, 26, '#ffffff'],
]
# Things on their own: white from the front left, our green along the edge.
STUDIO = [
    [[-2.8, -3.8, 2.8], [0, 0, 0], 2.0, 300, '#ffffff'],
    [[3.0, 0.8, 1.4], [0, 0, 0], 1.2, 190, '#ccff33'],
    [[-2.6, 2.0, 1.6], [0, 0, 0.2], 1.0, 110, '#ffffff'],
    [[0.8, -1.6, 4.2], [0, 0, 0], 2.0, 140, '#ffffff'],
]
# A dart is x, y, tilt, tilt, roll and the colour of its flight. One unit is ten centimetres.
VIEWS = {
    'x01': dict(
        darts=[[0.0, 1.015, 0.2, 0.12, 0.5]], cam=[0.45, -2.75, 2.95], to=[-0.72, 0.78, 0.62], focus=[0, 1, 0.55], lens=54
    ),
    'cricket': dict(
        darts=[[0.0, 0.02, 0.2, 0.04, 0.4], [-0.78, 0.62, 0.24, -0.02, 0.9]],
        cam=[0.7, -3.9, 2.9],
        to=[-0.98, 0.05, 0.72],
        focus=[0, 0, 0.55],
        lens=54,
    ),
    'training': dict(
        darts=[[0.0, 1.66, 0.05, 0.04, 0.5]], cam=[0.45, -2.2, 3.0], to=[-0.78, 1.42, 0.68], focus=[0, 1.6, 0.5], lens=54
    ),
    'party': dict(
        darts=[[-0.02, 1.015, 0.2, 0.06, 0.5], [-0.42, 0.55, 0.3, -0.02, 0.2, 'w'], [0.42, 0.3, 0.12, 0.02, 0.8, 'r']],
        cam=[0.7, -3.7, 3.3],
        to=[-0.78, 0.5, 0.62],
        focus=[0, 0.6, 0.55],
        lens=50,
    ),
    # The cards on the home screen.
    'samen': dict(res=[522, 630], darts=[[-0.03, 1.015, 0.2, 0.08, 0.5], [0.34, 0.42, 0.22, 0.02, 0.9, 'w']], cam=[0.75, -2.75, 3.1], to=[0.16, 0.7, 0.42], focus=[0.05, 0.8, 0.7], lens=44),
    'bot': dict(res=[522, 630], darts=[], thing='bot', lights=[[[-2.8, -3.6, 2.4], [0, 0, 0], 2.2, 330, '#ffffff'], [[2.8, 0.8, 1.6], [0, 0, 0], 1.2, 210, '#ccff33'], [[-2.6, 1.6, 1.4], [0, 0, 0.2], 1, 110, '#ccff33'], [[0.6, -1.4, 4], [0, 0, 0], 2, 150, '#ffffff']], cam=[-1.7, -5.4, 0.7], to=[-0.02, 0, -0.22], focus=[0, -0.7, 0], lens=54, f=1.4),
    # The same robot with an empty screen: the app draws the face of the opponent on it.
    'foe': dict(res=[780, 800], blank=True, darts=[], thing='bot', lights=[[[-2.8, -3.6, 2.4], [0, 0, 0], 2.2, 330, '#ffffff'], [[2.8, 0.8, 1.6], [0, 0, 0], 1.2, 210, '#ccff33'], [[-2.6, 1.6, 1.4], [0, 0, 0.2], 1, 110, '#ccff33'], [[0.6, -1.4, 4], [0, 0, 0], 2, 150, '#ffffff']], cam=[-1.7, -5.4, 0.7], to=[-0.02, 0, -0.22], focus=[0, -0.7, 0], lens=54, f=1.4),
    'cup': dict(res=[462, 330], darts=[], thing='cup', lights=[[[-2.6, -3.4, -0.4], [0, 0, 1.6], 1.5, 150, '#fff4e0'], [[1.9, -4.2, -0.6], [0, 0, 1.6], 0.8, 70, '#ffffff'], [[-2.2, -3.2, 3.4], [0, 0, 1], 1.6, 170, '#fff0d0'], [[0.4, 2.6, 2.8], [0, 0, 1.4], 1.6, 110, '#ffcf7a'], [[-4.5, -0.6, 1.2], [0, 0, 1.5], 2, 120, '#ffe2a8'], [[4.2, -0.8, 1.2], [0, 0, 1.5], 1.4, 90, '#ffe2a8']], cam=[-0.9, -6.2, 2.3], to=[0, 0, 1.05], focus=[0, -0.3, 1.3], lens=60, f=2),
    # The small cards: one object each, without the board, in the top right corner.
    **{
        n: dict(dict(res=[522, 384], darts=[], thing=n, lights=STUDIO, cam=[-1.3, -7.4, 1.5], to=[0, 0, 0], focus=[0, -0.5, 0], lens=52, f=2.8, sx=-0.215, sy=-0.12), **v)
        for n, v in {
            'clock': {},
            'bobs': dict(cam=[-2.2, -7.0, 1.5], lens=56, to=[-0.05, 0, 0.12], sy=-0.165),
            'c121': dict(cam=[-0.9, -7.4, 0.9], to=[0.12, 0, 0.12], lens=50),
            'scoren': dict(cam=[-0.6, -7.4, 0.6], lens=58, to=[0, 0, 0.12]),
            'shanghai': dict(cam=[-0.6, -7.4, 0.9], to=[0, 0, -0.12], lens=50),
            'killer': dict(cam=[-1.9, -7.1, 0.5], to=[0, 0, 0.12]),
        }.items()
    },
    # The big moments, full screen: a 180 dart by dart, the winning double and the cup.
    **{
        f'hit{n}': dict(
            res=[900, 1200],
            darts=[[-0.1, 1.02, 0.2, -0.1, 0.5], [0.09, 1.0, 0.16, 0.12, 0.2], [0.0, 1.05, 0.06, 0.01, 0.8]][:n],
            cam=[0.62, -1.75, 3.0], to=[0.02, 1.12, 0.94], focus=[0, 1, 0.75], lens=58, f=0.7,
        )
        for n in (1, 2, 3)
    },
    'shot': dict(res=[900, 1200], darts=[[0.0, 1.66, 0.12, 0.06, 0.5]], cam=[-0.75, -0.75, 2.75], to=[-0.02, 1.7, 0.94], focus=[0, 1.66, 0.7], lens=54, f=0.6),
}
VIEWS['win'] = dict(VIEWS['cup'], res=[900, 1080], lens=82, to=[0, 0, 1.08])
name = sys.argv[1]
o = dict(dict(lights=LIGHTS, f=0.45, s=int(os.environ.get('SAMPLES', 90)), res=[1074, 630]), **VIEWS[name])
tmp = tempfile.mkdtemp()
out = os.path.join(tmp, name + '.png')
font = TTFont(os.path.join(ROOT, 'src/fonts/barlow-condensed-latin-700.woff2'))
font.flavor = None
font.save(os.path.join(tmp, 'font.ttf'))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = o.get('s', 48)
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = o.get('res', [600, 450])
sc.render.resolution_percentage = int(os.environ.get('SCALE', 100))
sc.render.film_transparent = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Punchy'
sc.view_settings.exposure = o.get('exp', 0)
w = bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.0033, 0.0033, 0.0037, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1


def lin(h):
    v = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v] + [1]


def mat(n, col, rough=0.8, metal=0, sisal=False, emit=0):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(col)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = lin(col)
        p.inputs['Emission Strength'].default_value = emit
    if sisal:
        co = t.nodes.new('ShaderNodeTexCoord')
        no = t.nodes.new('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value = 95
        no.inputs['Detail'].default_value = 4
        t.links.new(co.outputs['Object'], no.inputs['Vector'])
        r = t.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position = 0.3
        r.color_ramp.elements[1].position = 0.7
        c = lin(col)
        r.color_ramp.elements[0].color = [x * 0.55 for x in c[:3]] + [1]
        r.color_ramp.elements[1].color = [min(1, x * 1.25) for x in c[:3]] + [1]
        t.links.new(no.outputs['Fac'], r.inputs['Fac'])
        t.links.new(r.outputs['Color'], p.inputs['Base Color'])
        b = t.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = 0.35
        b.inputs['Distance'].default_value = 0.01
        t.links.new(no.outputs['Fac'], b.inputs['Height'])
        t.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


DARK = mat('dark', '#1b1b1f', 0.85, sisal=True)
LIGHT = mat('light', '#a5a49c', 0.85, sisal=True)
VOLT = mat('volt', '#b4ee12', 0.7, sisal=True)
GR = mat('gr', '#3c3c44', 0.85, sisal=True)
RIM = mat('rim', '#0e0e10', 0.6)
STEEL = mat('steel', '#d8d8de', 0.22, 1)
TUNG = mat('tung', '#5c5c64', 0.28, 1)
BLK = mat('blk', '#0c0c0e', 0.3)
FL = mat('fl', '#ccff33', 0.45, emit=0.22)
FW = mat('fw', '#f0f0ee', 0.45, emit=0.1)
FR = mat('fr', '#ff5a3c', 0.45, emit=0.25)
NUM = mat('num', '#e9e9ea', 0.35, 0.6)


def mesh(n, v, f, m, smooth=False):
    me = bpy.data.meshes.new(n)
    me.from_pydata(v, [], f)
    me.materials.append(m)
    ob = bpy.data.objects.new(n, me)
    sc.collection.objects.link(ob)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return ob


def bed(r1, r2, i, m):
    a0 = math.radians(i * 18 - 9)
    N = 10
    v = []
    for k in range(N + 1):
        a = a0 + math.radians(18) * k / N
        v += [(math.sin(a) * r1, math.cos(a) * r1, 0), (math.sin(a) * r2, math.cos(a) * r2, 0)]
    mesh('b', v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(N)][::1], m)


T1, T2, D1, D2 = 0.955, 1.075, 1.60, 1.72
for i in range(20):
    e = i % 2 == 0
    bed(0.16, T1, i, DARK if e else LIGHT)
    bed(T2, D1, i, DARK if e else LIGHT)
    bed(T1, T2, i, VOLT if e else GR)
    bed(D1, D2, i, VOLT if e else GR)


def cyl(r, d, z, m, loc=(0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=(loc[0], loc[1], z), vertices=96)
    ob = bpy.context.object
    ob.data.materials.append(m)
    return ob


cyl(0.16, 0.004, 0.001, GR)
cyl(0.066, 0.006, 0.003, VOLT)
b = cyl(2.27, 0.36, -0.185, RIM)
md = b.modifiers.new('b', 'BEVEL')
md.width = 0.05
md.segments = 4


def ring(r, t=0.0065, m=STEEL, z=0.006):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, location=(0, 0, z), major_segments=200, minor_segments=10)
    ob = bpy.context.object
    ob.data.materials.append(m)
    for p in ob.data.polygons:
        p.use_smooth = True


for r in (0.066, 0.16, T1, T2, D1, D2):
    ring(r)
ring(2.18, 0.012, z=0.04)


def rod(a, b, r, m):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a + b) / 2, vertices=12)
    ob = bpy.context.object
    ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    ob.data.materials.append(m)
    return ob


for i in range(20):
    a = math.radians(i * 18 + 9)
    rod((math.sin(a) * 0.16, math.cos(a) * 0.16, 0.006), (math.sin(a) * D2, math.cos(a) * D2, 0.006), 0.0065, STEEL)
f = bpy.data.fonts.load(os.path.join(tmp, 'font.ttf'))
for i, n in enumerate([20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]):
    a = math.radians(i * 18)
    c = bpy.data.curves.new('t', 'FONT')
    c.body = str(n)
    c.font = f
    c.size = 0.36
    c.align_x = 'CENTER'
    c.align_y = 'CENTER'
    c.extrude = 0.012
    c.bevel_depth = 0.003
    c.materials.append(NUM)
    ob = bpy.data.objects.new('t', c)
    sc.collection.objects.link(ob)
    ob.location = (math.sin(a) * 1.96, math.cos(a) * 1.96, 0.03)
    ob.rotation_euler = (0, 0, -a if not 5 < i < 15 else math.pi - a)


def lathe(prof, m, parent, seg=48):
    v = []
    fs = []
    n = len(prof)
    for s in range(seg):
        a = 2 * math.pi * s / seg
        for r, z in prof:
            v.append((math.cos(a) * r, math.sin(a) * r, z))
    for s in range(seg):
        for k in range(n - 1):
            p = s * n + k
            q = ((s + 1) % seg) * n + k
            fs.append((p, q, q + 1, p + 1))
    ob = mesh('l', v, fs, m, True)
    ob.parent = parent
    return ob


def dart(x, y, tx, ty, roll=0, fl=FL):
    e = bpy.data.objects.new('d', None)
    sc.collection.objects.link(e)
    e.location = (x, y, -0.06)
    e.rotation_euler = (tx, ty, roll)
    lathe([(0, 0), (0.009, 0.05), (0.0115, 0.3), (0.0115, 0.36)], STEEL, e)
    prof = [(0.0115, 0.35), (0.024, 0.36), (0.031, 0.40)]
    z = 0.42
    while z < 0.80:
        prof += [(0.035, z), (0.035, z + 0.013), (0.0315, z + 0.016), (0.0315, z + 0.021)]
        z += 0.024
    prof += [(0.034, 0.82), (0.030, 0.88), (0.021, 0.90)]
    lathe(prof, TUNG, e)
    lathe([(0.019, 0.895), (0.021, 0.91), (0.017, 0.95), (0.017, 1.18), (0.022, 1.2), (0.022, 1.28), (0.012, 1.30)], BLK, e)
    for k in range(4):
        a = k * math.pi / 2
        P = [(0.012, 1.17), (0.05, 1.2), (0.185, 1.36), (0.19, 1.52), (0.15, 1.58), (0.012, 1.58)]
        t = 0.0022
        ca, sa = math.cos(a), math.sin(a)
        v = []
        for s in (-t, t):
            v += [(ca * r - sa * s, sa * r + ca * s, z) for r, z in P]
        n = len(P)
        fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        ob = mesh('f', v, fs, fl)
        ob.parent = e


for d in o['darts']:
    dart(*d[:5], fl={'w': FW, 'r': FR}.get(d[5] if len(d) > 5 else '', FL))


def pill(ob):
    """Round upright corners only: a flat capsule."""
    me = ob.data
    at = me.attributes.new('bevel_weight_edge', 'FLOAT', 'EDGE')
    for e in me.edges:
        a, b = (me.vertices[i].co for i in e.vertices)
        at.data[e.index].value = 1.0 if abs(a.z - b.z) > 1e-4 else 0.0
    ob.modifiers['b'].limit_method = 'WEIGHT'


def rbox(size, loc, bev, m, parent=None, seg=8):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    d = ob.modifiers.new('b', 'BEVEL')
    d.width = bev
    d.segments = seg
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.materials.append(m)
    return ob


if o.get('thing'):
    for ob in list(sc.collection.objects):
        bpy.data.objects.remove(ob, do_unlink=True)

if o.get('thing') == 'bot':
    SHELL = mat('shell', '#6a6d74', 0.36, 0.35)
    EDGE = mat('edge', '#17181b', 0.35, 0.3)
    GLASS = mat('glass', '#020203', 0.06)
    EYE = mat('eye', '#8ff000', 0.5, emit=1.15)
    MOUTH = mat('mouth', '#8ff000', 0.5, emit=0.7)
    rbox((1.72, 1.25, 1.36), (0, 0, 0), 0.36, SHELL, seg=14)
    rbox((1.40, 0.2, 0.98), (0, -0.565, 0.0), 0.095, EDGE)
    rbox((1.30, 0.2, 0.88), (0, -0.59, 0.0), 0.09, GLASS)
    for x in () if o.get('blank') else (-0.31, 0.31):
        ob = rbox((0.19, 0.36, 0.05), (x, -0.70, 0.08), 0.09, EYE)
        ob.rotation_euler = (math.pi / 2, 0, 0)
        ob.modifiers['b'].affect = 'EDGES'
        ob.modifiers['b'].use_clamp_overlap = False
        pill(ob)
    if not o.get('blank'):
        rbox((0.42, 0.05, 0.055), (0, -0.70, -0.24), 0.02, MOUTH)
    for x in (-0.93, 0.93):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.27, depth=0.2, location=(x, 0, 0), rotation=(0, math.pi / 2, 0), vertices=64)
        q = bpy.context.object
        q.data.materials.append(EDGE)
        d = q.modifiers.new('b', 'BEVEL')
        d.width = 0.05
        d.segments = 5
    rod((0, 0, 0.66), (0, 0, 1.02), 0.035, STEEL)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.105, location=(0, 0, 1.08), segments=40, ring_count=20)
    bpy.context.object.data.materials.append(EYE)
    for p in bpy.context.object.data.polygons:
        p.use_smooth = True
    rbox((0.62, 0.55, 0.3), (0, 0, -0.78), 0.1, EDGE)
    rbox((2.3, 1.2, 1.2), (0, 0.05, -1.5), 0.45, SHELL, seg=14)

if o.get('thing') == 'cup':
    GOLD = mat('gold', '#f0b23a', 0.2, 1)
    BASE = mat('base', '#0d0d0f', 0.18)
    e = bpy.data.objects.new('cup', None)
    sc.collection.objects.link(e)
    lathe([(0, 0.92), (0.10, 0.93), (0.26, 1.02), (0.44, 1.22), (0.55, 1.5), (0.60, 1.85), (0.63, 2.05), (0.655, 2.07), (0.655, 2.11), (0.62, 2.12), (0.595, 2.07), (0.56, 1.85), (0.51, 1.5), (0.40, 1.25), (0.2, 1.1), (0, 1.06)], GOLD, e, 128)
    lathe([(0.0, 0.4), (0.36, 0.4), (0.37, 0.43), (0.30, 0.48), (0.14, 0.56), (0.08, 0.68), (0.075, 0.74), (0.13, 0.78), (0.13, 0.82), (0.075, 0.86), (0.10, 0.93), (0, 0.94)], GOLD, e, 128)
    lathe([(0, 0), (0.50, 0), (0.52, 0.02), (0.52, 0.16), (0.50, 0.18), (0.42, 0.19), (0.42, 0.38), (0.40, 0.40), (0, 0.40)], BASE, e, 128)
    for s in (-1, 1):
        cu = bpy.data.curves.new('h', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = 0.042
        cu.bevel_resolution = 8
        cu.resolution_u = 24
        sp = cu.splines.new('BEZIER')
        pts = [((0.60, 1.9), (0.75, 2.02), (0.5, 1.8)), ((0.98, 1.78), (1.0, 1.6), (0.96, 1.95)), ((0.50, 1.36), (0.40, 1.33), (0.74, 1.36))]
        sp.bezier_points.add(2)
        for bp, (co, hr, hl) in zip(sp.bezier_points, pts):
            bp.co = (s * co[0], 0, co[1])
            bp.handle_right = (s * hr[0], 0, hr[1])
            bp.handle_left = (s * hl[0], 0, hl[1])
        cu.materials.append(GOLD)
        sc.collection.objects.link(bpy.data.objects.new('h', cu))



def smooth(ob, m=None):
    if m:
        ob.data.materials.append(m)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def ball(loc, r, m=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=64, ring_count=32)
    ob = bpy.context.object
    ob.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return smooth(ob, m)


def disc(r, depth, y, m, bev=0.0, loc=(0, 0)):
    """A round plate that faces the camera."""
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=(loc[0], y, loc[1]), rotation=(math.pi / 2, 0, 0), vertices=128)
    ob = bpy.context.object
    ob.data.materials.append(m)
    if bev:
        d = ob.modifiers.new('b', 'BEVEL')
        d.width = bev
        d.segments = 6
    return ob


def empty(loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new('e', None)
    sc.collection.objects.link(e)
    e.location, e.rotation_euler, e.scale = loc, rot, (scale,) * 3
    return e


if o.get('thing') == 'clock':
    CASE = mat('case', '#6a6d74', 0.32, 0.5)
    FACE = mat('face', '#060607', 0.3)
    TICK = mat('tick', '#e9e9ea', 0.5, emit=0.25)
    HAND = mat('hand', '#a6f000', 0.5, emit=0.9)
    disc(0.86, 0.5, 0, CASE, 0.1, (0, -0.1))
    disc(0.73, 0.06, -0.25, FACE, 0.01, (0, -0.1))
    for i in range(12):
        a = math.radians(i * 30)
        t = rbox((0.055 if i % 3 == 0 else 0.03, 0.02, 0.15 if i % 3 == 0 else 0.09), (math.sin(a) * 0.6, -0.285, -0.1 + math.cos(a) * 0.6), 0.008, TICK, seg=2)
        t.rotation_euler = (0, a, 0)
    for a, l, w in ((-55, 0.38, 0.075), (62, 0.52, 0.055)):
        a = math.radians(a)
        t = rbox((w, 0.03, l), (math.sin(a) * l * 0.42, -0.31, -0.1 + math.cos(a) * l * 0.42), 0.014, HAND, seg=4)
        t.rotation_euler = (0, a, 0)
    disc(0.075, 0.08, -0.31, HAND, 0.02, (0, -0.1))
    for s in (-1, 1):
        e = empty((s * 0.5, 0, 0.68), (0, s * 0.6, 0))
        lathe([(0, 0.27), (0.1, 0.26), (0.2, 0.21), (0.28, 0.12), (0.31, 0.0), (0.29, -0.02), (0.0, 0.0)], CASE, e, 96)
        lathe([(0, 0.34), (0.035, 0.33), (0.04, 0.3), (0.03, 0.25), (0, 0.25)], STEEL, e)
        rod((s * 0.42, 0, -0.68), (s * 0.66, 0, -1.02), 0.07, CASE)
        ball((s * 0.66, 0, -1.02), 0.09, CASE)
    rod((0, 0, 0.7), (0, 0, 0.98), 0.03, STEEL)
    ball((0, 0, 1.0), 0.09, HAND)

if o.get('thing') == 'bobs':
    for t, x, z, size, m in (('x', -0.62, -0.62, 1.5, mat('sil', '#dcdcd6', 0.4, 0.1)), ('2', 0.42, -0.82, 2.5, mat('two', '#b4ee12', 0.28, 0.15, emit=0.12))):
        c = bpy.data.curves.new('t', 'FONT')
        c.body = t
        c.font = f
        c.size = size
        c.align_x = 'CENTER'
        c.extrude = 0.2
        c.bevel_depth = 0.035
        c.bevel_resolution = 5
        c.resolution_u = 24
        c.materials.append(m)
        ob = bpy.data.objects.new('t', c)
        sc.collection.objects.link(ob)
        ob.location = (x, 0, z)
        ob.rotation_euler = (math.pi / 2, 0, 0)

if o.get('thing') == 'c121':
    A, B = mat('a', '#b4ee12', 0.55, emit=0.12), mat('bb', '#141417', 0.5)
    e = empty((-0.62, 0, 0), (0, 0.2, 0))
    W, H, N, C = 1.62, 1.08, 72, 48
    v = []
    for j in range(C + 1):
        for i in range(N + 1):
            s, t = i / N, j / C
            v.append((0.03 + s * W, math.sin(s * 7.2 + t * 0.9) * 0.17 * min(1, s * 2.2), 0.98 - t * H - s * 0.1 + math.sin(s * 6.2) * 0.05))
    fs = [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(C) for i in range(N)]
    ob = mesh('flag', v, fs, A, True)
    ob.data.materials.append(B)
    for q, p in enumerate(ob.data.polygons):
        p.material_index = ((q % N) // (N // 6) + (q // N) // (C // 4)) % 2
    d = ob.modifiers.new('s', 'SOLIDIFY')
    d.thickness = 0.02
    ob.parent = e
    q = rod((0, 0, -1.25), (0, 0, 1.08), 0.045, STEEL)
    q.parent = e
    q = ball((0, 0, 1.1), 0.085, STEEL)
    q.parent = e

if o.get('thing') == 'scoren':
    TUNG = mat('tung2', '#a9a9b2', 0.42, 0.75)
    STEEL = mat('steel2', '#e6e6ea', 0.4, 0.6)
    BLK = mat('blk2', '#2a2a2e', 0.4)
    for x, y, tx, ty, r in ((-0.16, 0.1, 0.0, -0.3, 0.5), (0.16, 0.1, 0.0, 0.3, 0.2), (0.0, -0.12, 0.0, 0.0, 0.8)):
        n = set(sc.collection.objects)
        dart(0, 0, 0, 0, r)
        e = next(q for q in sc.collection.objects if q not in n and q.type == 'EMPTY')
        e.scale = (1.3,) * 3
        e.location = (x, y, -0.92)
        e.rotation_mode = 'ZYX'
        e.rotation_euler = (tx, ty, r)

if o.get('thing') == 'shanghai':
    PAPER = mat('paper', '#d92a12', 0.55, emit=0.16)
    GOLD = mat('gold', '#f0b23a', 0.25, 1)
    seg, n = 240, 40
    v = []
    for s in range(seg):
        a = 2 * math.pi * s / seg
        rib = 1 - 0.1 * abs(math.cos(a * 8)) ** 4
        for k in range(n + 1):
            u = -1.16 + 2.32 * k / n
            r = 0.92 * math.cos(u) ** 0.62
            v.append((math.cos(a) * r * (1 - (1 - rib) * math.cos(u)), math.sin(a) * r * (1 - (1 - rib) * math.cos(u)), 0.68 * math.sin(u) / math.sin(1.16)))
    fs = [(s * (n + 1) + k, ((s + 1) % seg) * (n + 1) + k, ((s + 1) % seg) * (n + 1) + k + 1, s * (n + 1) + k + 1) for s in range(seg) for k in range(n)]
    mesh('paper', v, fs, PAPER, True)
    e = empty()
    for z, s in ((0.66, 1), (-0.66, -1)):
        lathe([(0, z), (0.52, z), (0.545, z + s * 0.02), (0.545, z + s * 0.12), (0.52, z + s * 0.14), (0, z + s * 0.14)], GOLD, e, 96)
    rod((0, 0, 0.8), (0, 0, 1.02), 0.02, GOLD)
    ball((0, 0, 1.05), 0.055, GOLD)
    ball((0, 0, -0.9), 0.09, GOLD)
    for i in range(22):
        a = i * 2.4
        r = 0.09 * math.sqrt(i / 22)
        rod((math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, -0.95), (math.cos(a) * r, math.sin(a) * r, -1.42), 0.014, PAPER)

if o.get('thing') == 'killer':
    BONE = mat('bone', '#d9d8d0', 0.5)
    GLOW = mat('glow', '#ff3a1c', 0.5, emit=1.6)
    HOLE = mat('hole', '#0a0a0b', 0.9)
    parts = [ball((0, 0.12, 0.3), 0.9, None, (0.93, 1.05, 0.88)), ball((0, -0.5, 0.36), 0.46, None, (1.5, 0.8, 0.62)), rbox((0.84, 0.8, 0.74), (0, -0.36, -0.57), 0.24, BONE)]
    parts += [ball((s * 0.5, -0.46, -0.2), 0.24, None, (0.9, 1, 0.7)) for s in (-1, 1)]
    bpy.ops.object.select_all(action='DESELECT')
    for q in parts:
        q.select_set(True)
        bpy.context.view_layer.objects.active = q
        for md in list(q.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    skull = bpy.context.object

    def change(kind, **kw):
        md = skull.modifiers.new('m', kind)
        for a, b in kw.items():
            setattr(md, a, b)
        bpy.context.view_layer.objects.active = skull
        bpy.ops.object.modifier_apply(modifier=md.name)

    change('REMESH', mode='VOXEL', voxel_size=0.025)
    change('SMOOTH', factor=0.6, iterations=16)
    cut = [ball((s * 0.36, -0.93, 0.08), 0.29, None, (0.95, 1.5, 0.86)) for s in (-1, 1)]
    for q, s in zip(cut, (-1, 1)):
        q.rotation_euler = (0, s * 0.3, 0)
    for s in (-1, 1):
        n = ball((s * 0.065, -0.82, -0.27), 0.13, None, (0.6, 2, 1.25))
        n.rotation_euler = (0, s * 0.35, 0)
        cut.append(n)
    for x in (-0.26, -0.13, 0, 0.13, 0.26):
        cut.append(rbox((0.038, 0.6, 0.4), (x, -0.76, -0.84), 0.015, BONE, seg=3))
    for q in cut:
        change('BOOLEAN', operation='DIFFERENCE', solver='EXACT', object=q)
        bpy.data.objects.remove(q, do_unlink=True)
    change('REMESH', mode='VOXEL', voxel_size=0.016)
    change('SMOOTH', factor=0.5, iterations=5)
    skull.data.materials.clear()
    smooth(skull, BONE)
    for s in (-1, 1):
        ball((s * 0.35, -0.62, 0.07), 0.25, HOLE, (1, 0.5, 0.92))
        ball((s * 0.35, -0.75, 0.07), 0.07, GLOW)
    ball((0, -0.52, -0.27), 0.13, HOLE, (1.2, 0.5, 1.2))


def area(loc, to, size, en, col):
    l = bpy.data.lights.new('a', 'AREA')
    l.size = size
    l.energy = en
    l.color = lin(col)[:3]
    ob = bpy.data.objects.new('a', l)
    sc.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


for l in o['lights']:
    area(*l)
c = bpy.data.cameras.new('c')
cam = bpy.data.objects.new('c', c)
sc.collection.objects.link(cam)
sc.camera = cam
cam.location = o['cam']
q = (Vector(o['to']) - Vector(o['cam'])).to_track_quat('-Z', 'Y')
cam.rotation_euler = q.to_euler()
c.lens = o.get('lens', 50)
c.shift_x = o.get('sx', 0)
c.shift_y = o.get('sy', 0)
c.dof.use_dof = True
c.dof.focus_distance = (Vector(o['focus']) - Vector(o['cam'])).length
c.dof.aperture_fstop = o.get('f', 1.2)
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
Image.open(out).convert('RGB').save(os.path.join(os.environ.get('OUT') or os.path.join(ROOT, 'src/art'), name + '.webp'), quality=80, method=6)
