"""The dartboard pictures in src/art, one per tab of the statistics screen.

uv venv v --python 3.13 && uv pip install --python v/bin/python bpy pillow fonttools brotli
v/bin/python scripts/board.py x01        (or cricket, training, party; about two minutes each)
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
}
name = sys.argv[1]
o = dict(VIEWS[name], lights=LIGHTS, f=0.45, s=int(os.environ.get('SAMPLES', 90)), res=[1074, 630])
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
Image.open(out).convert('RGB').save(os.path.join(ROOT, 'src/art', name + '.webp'), quality=80, method=6)
