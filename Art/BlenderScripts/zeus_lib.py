# Helpers for building Zeus in Blender on the KayKit Rig_Medium proportions.
# World space, metres, Z up, the character faces -Y, its left is +X. Feet at z=0.
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

Y0 = 0.084  # the rig's centre line in Y
SCENE = 'Zeus'
COLL = 'Zeus'

PALETTE = {
    'Skin': 0xe8b48a,
    'SkinShade': 0xd99a72,
    'Robe': 0xf4efe4,
    'Gold': 0xe0b341,
    'Royal': 0x2f57b0,
    'RoyalDark': 0x1f3a7a,
    'Hair': 0xe9edf3,
    'Ink': 0x1b1424,
    'EyeWhite': 0xffffff,
    'Leather': 0x8a5a3a,
    'Bolt': 0xfff3a0,
    # Heroes
    'Wood': 0x7a5232, 'WoodDark': 0x5a3a20, 'Bronze': 0xc9883a, 'BronzeDark': 0x8a5a2a, 'Silver': 0xd4dbe2,
    'Tan': 0xc68a5a, 'TanShade': 0xa8703f, 'Crimson': 0xc8352c, 'Sky': 0x4f8ef7, 'SkyDark': 0x3f6fb0,
    'Brown': 0x4a3020, 'DarkHair': 0x2a1e18, 'Black': 0x1e1a22, 'Auburn': 0xb5552c, 'Blond': 0xf0c860,
    'Honey': 0xe8b84a, 'White': 0xeef1f5, 'Leaf': 0x6fb544, 'Ivy': 0x4f8a2e, 'Felt': 0x9a6a3a, 'FeltDark': 0x7a4e2a,
    'Pelt': 0xc8913f, 'Mane': 0x8a5424, 'Forest': 0x3f6b5a, 'ForestDark': 0x2c4c40, 'Mail': 0x8a939e,
    'Trousers': 0x6b5a48, 'Boot': 0x533a24, 'Emerald': 0x2f8a4a, 'EmeraldDark': 0x1f5e33, 'Charcoal': 0x2a2630,
    'Snake': 0x6fbf3a, 'SnakeBelly': 0xd8e27a, 'Moss': 0x3f8a5a, 'Feather': 0x8a6040, 'FeatherLight': 0xb08560,
    'Amber': 0xffb84a, 'Wanderer': 0x4e5a74, 'WandererDark': 0x3a4256, 'HatGrey': 0x4e535c, 'Raven': 0x22202a,
    'SetHide': 0xb04a32, 'Lioness': 0xd9a24a, 'LionMane': 0xb8762a, 'Cream': 0xeec98a, 'Falcon': 0x6e4a2e,
    'FalconWhite': 0xf2ebdd, 'Beak': 0xf2c94c, 'Sun': 0xff9a2e, 'Garnet': 0xb8352c, 'Sand': 0xd9c69b, 'Rose': 0xe89aa8,
    # Anubis
    'Jackal': 0x2e2836,
    'Turquoise': 0x3fae9a,
    'Linen': 0xf1ead8,
    'EyeGold': 0xffd45c,
    # Thor
    'SkinFair': 0xf2c4a0,
    'Ginger': 0xc4532b,
    'Iron': 0x8d97a3,
    'DarkIron': 0x59616c,
    'Steel': 0xc9d0d8,
    'Fur': 0x7b5a3c,
    'Tunic': 0x3e7a4f,
    'LeatherDark': 0x5b3a26,
    'Slate': 0x3b4c63,
    'SlateDark': 0x2a3647,
    # Enemies
    'Corpse': 0x8ea69c, 'GraveHair': 0xb9c0bd, 'WightEye': 0x7fe8ff, 'Rust': 0x8a5a3c, 'RustMail': 0x6e6862,
    'Shroud': 0x3d4a4c, 'ShroudDark': 0x2a3335, 'GraveWood': 0x5c5446,
}

# Materials that glow (unlit and full bright in the game). A build file can add its own.
GLOWS = {'Bolt', 'EyeGold', 'Sun', 'Amber', 'WightEye'}


def srgb(h):
    def f(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (f(((h >> 16) & 255) / 255), f(((h >> 8) & 255) / 255), f((h & 255) / 255), 1.0)


def mat(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    col = srgb(PALETTE[name])
    m.diffuse_color = col
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = col
        bsdf.inputs['Roughness'].default_value = 0.75
        bsdf.inputs['Metallic'].default_value = 0.0
        if name in GLOWS:
            bsdf.inputs['Emission Color'].default_value = col
            bsdf.inputs['Emission Strength'].default_value = 3.0
    return m


def zcoll():
    c = bpy.data.collections.get(COLL)
    if c is None:
        c = bpy.data.collections.new(COLL)
        bpy.data.scenes[SCENE].collection.children.link(c)
    return c


def clear():
    c = zcoll()
    for o in list(c.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for me in list(bpy.data.meshes):
        if me.users == 0:
            bpy.data.meshes.remove(me)


def finish(name, bm, matname, smooth=True, subsurf=0, bone=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mat(matname))
    ob = bpy.data.objects.new(name, me)
    zcoll().objects.link(ob)
    if subsurf:
        m = ob.modifiers.new('Subsurf', 'SUBSURF')
        m.levels = subsurf
        m.render_levels = subsurf
    if bone:
        ob['bone'] = bone
    return ob


def xform(c=(0, 0, 0), r=(1, 1, 1), rot=(0, 0, 0)):
    return Matrix.Translation(Vector(c)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((r[0], r[1], r[2], 1))


def ellipsoid(name, c, r, matname, rot=(0, 0, 0), seg=20, rings=12, subsurf=0, bone=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    bmesh.ops.transform(bm, matrix=xform(c, r, rot), verts=bm.verts)
    return finish(name, bm, matname, smooth, subsurf, bone)


def box(name, c, size, matname, rot=(0, 0, 0), subsurf=2, bevel=0.0, bone=None, smooth=True, basis=None):
    """basis: optional 3x3 (columns = the box's local x, y, z in world), instead of rot."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    M = xform(c, size, rot) if basis is None else Matrix.Translation(Vector(c)) @ basis.to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    ob = finish(name, bm, matname, smooth, 0, bone)
    if bevel:
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
    if subsurf:
        m = ob.modifiers.new('Subsurf', 'SUBSURF')
        m.levels = subsurf
        m.render_levels = subsurf
    return ob


def loft_bm(pts, radii, seg=20, mod=None, caps=(True, True), up=(0, 0, 1), frame=None, closed=False):
    """Rings along a polyline. radii[i] = (ru, rv). mod(t, angle) scales the radius (folds).
    frame(i, p, t) -> u gives the ring's first axis; otherwise it comes from `up`."""
    pts = [Vector(p) for p in pts]
    up = Vector(up)
    n = len(pts)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        if closed:
            t = (pts[(i + 1) % n] - pts[(i - 1) % n]).normalized()
        else:
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        if frame:
            u = Vector(frame(i, p, t))
            u = (u - t * u.dot(t)).normalized()
        else:
            ref = up if abs(t.dot(up)) < 0.9 else Vector((1, 0, 0))
            u = (ref - t * ref.dot(t)).normalized()
        v = t.cross(u)
        ru, rv = radii[i]
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            s = mod(i / max(1, n - 1), a) if mod else 1.0
            ring.append(bm.verts.new(p + u * (math.cos(a) * ru * s) + v * (math.sin(a) * rv * s)))
        rings.append(ring)
    last = n if closed else n - 1
    for i in range(last):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for k in range(seg):
            bm.faces.new((r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]))
    if not closed:
        if caps[0]:
            bm.faces.new(list(reversed(rings[0])))
        if caps[1]:
            bm.faces.new(rings[-1])
    return bm


def loft(name, pts, radii, matname, seg=20, mod=None, caps=(True, True), up=(0, 0, 1), frame=None,
         subsurf=1, bone=None, closed=False, smooth=True):
    bm = loft_bm(pts, radii, seg, mod, caps, up, frame, closed)
    return finish(name, bm, matname, smooth, subsurf, bone)


def catmull(points, steps=6, closed=False):
    """Smooth a polyline through its points."""
    P = [Vector(p) for p in points]
    n = len(P)
    out = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = P[(i - 1) % n] if closed else P[max(i - 1, 0)]
        p1 = P[i]
        p2 = P[(i + 1) % n] if closed else P[i + 1]
        p3 = P[(i + 2) % n] if closed else P[min(i + 2, n - 1)]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    if not closed:
        out.append(P[-1])
    return out


def blobs(name, balls, matname, res=0.025, threshold=0.6, decimate=None, bone=None, smooth=True):
    """Metaball blob turned into a mesh. balls: (centre, r) for a sphere of surface radius r, or
    (centre, (rx, ry, rz)[, rot]) for an ellipsoid with those semi-axes. Neighbours closer than ~1.7 r melt together."""
    K = 1.742  # surface radius / element radius at threshold 0.6 is 0.574
    mb = bpy.data.metaballs.new(name + 'MB')
    mb.resolution = res
    mb.render_resolution = res
    mb.threshold = threshold
    for b in balls:
        e = mb.elements.new()
        e.co = Vector(b[0])
        if isinstance(b[1], (int, float)):
            e.radius = b[1] * K
        else:
            e.type = 'ELLIPSOID'
            e.radius = K
            e.size_x, e.size_y, e.size_z = b[1]
            if len(b) > 2:
                e.rotation = Euler(b[2]).to_quaternion()
    tmp = bpy.data.objects.new(name + 'MB', mb)
    zcoll().objects.link(tmp)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.metaballs.remove(mb)
    me.name = name
    me.materials.clear()
    me.materials.append(mat(matname))
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    zcoll().objects.link(ob)
    if decimate:
        d = ob.modifiers.new('Decimate', 'DECIMATE')
        d.ratio = decimate
    if bone:
        ob['bone'] = bone
    return ob


def head_point(x, z, out=0.0, c=(0, 0.065, 1.31), r=(0.40, 0.38, 0.40), back=False):
    """Point on the front (or back) of the head ellipsoid at (x, z), pushed out along its normal."""
    cx, cy, cz = c
    rx, ry, rz = r
    dx, dz = (x - cx) / rx, (z - cz) / rz
    s = max(0.0, 1 - dx * dx - dz * dz)
    dy = math.sqrt(s) * (1 if back else -1)
    p = Vector((x, cy + dy * ry, z))
    nrm = Vector((dx / rx, dy / ry, dz / rz)).normalized()
    return p + nrm * out, nrm


def look_rot(nrm):
    """Euler that turns local -Y to face along nrm (local +Z stays roughly up)."""
    fwd = Vector(nrm).normalized()
    q = Vector((0, -1, 0)).rotation_difference(fwd)
    return q.to_euler()


def view(rot=(math.radians(80), 0, 0), dist=3.0, loc=(0, 0, 0.95), shading='SOLID'):
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type != 'VIEW_3D':
                continue
            sp = area.spaces.active
            r3d = sp.region_3d
            r3d.view_perspective = 'PERSP'
            r3d.view_location = Vector(loc)
            r3d.view_distance = dist
            r3d.view_rotation = Euler(rot).to_quaternion()
            sp.shading.type = shading
            if shading == 'SOLID':
                sp.shading.color_type = 'MATERIAL'
                sp.shading.light = 'STUDIO'
                sp.shading.show_object_outline = False
                sp.shading.show_cavity = True
            sp.overlay.show_floor = True
            sp.overlay.show_relationship_lines = False
            sp.overlay.show_extras = False
            area.tag_redraw()


def face_rot(nrm, roll=0.0, pitch=0.0):
    """Euler for a face piece: local -Y along nrm, then rolled about the normal and pitched."""
    from mathutils import Quaternion
    q = Vector((0, -1, 0)).rotation_difference(Vector(nrm).normalized())
    q = q @ Quaternion((0, 1, 0), -roll) @ Quaternion((1, 0, 0), pitch)
    return q.to_euler()


def shot():
    bpy.ops.object.select_all(action='DESELECT')
    return {"ok": True}


def ring(name, c, rx, ry, tube, matname, axis='Z', seg=24, tseg=8, flat=1.0, subsurf=0, bone=None, mod=None):
    """A closed band: an ellipse of radii (rx, ry) around `axis` through c, with a tube of radius `tube`.
    flat > 1 makes the band taller than it is thick (along the axis)."""
    c = Vector(c)
    pts = []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        if axis == 'Z':
            pts.append(c + Vector((math.cos(a) * rx, math.sin(a) * ry, 0)))
        elif axis == 'X':
            pts.append(c + Vector((0, math.cos(a) * rx, math.sin(a) * ry)))
        else:
            pts.append(c + Vector((math.cos(a) * rx, 0, math.sin(a) * ry)))
    ax = {'Z': (0, 0, 1), 'X': (1, 0, 0), 'Y': (0, 1, 0)}[axis]
    return loft(name, pts, [(tube * flat, tube)] * seg, matname, seg=tseg, closed=True, subsurf=subsurf, bone=bone,
                frame=lambda i, p, t: ax, mod=mod)


def lerp_profile(prof, z):
    """prof: [(z, rx, ry), ...] sorted by z descending or ascending; linear in between."""
    pr = sorted(prof)
    if z <= pr[0][0]:
        return pr[0][1], pr[0][2]
    if z >= pr[-1][0]:
        return pr[-1][1], pr[-1][2]
    for (z0, a0, b0), (z1, a1, b1) in zip(pr, pr[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
    return pr[-1][1], pr[-1][2]


def shell_bm(prof, ztop, zbot, seg=32, rows=16, mod=None, a0=0.0, a1=2 * math.pi, closed=True, cy=None):
    """A cloth shell around the Z axis (centre y = cy). Column k at angle a runs from ztop(a) down to zbot(a).
    prof gives the radii by height; mod(t, a) scales them (t = 0 at the top, 1 at the hem). Open top and bottom."""
    cy = Y0 if cy is None else cy
    bm = bmesh.new()
    cols = seg if closed else seg + 1
    grid = []
    for k in range(cols):
        a = a0 + (a1 - a0) * k / seg
        zt = ztop(a) if callable(ztop) else ztop
        zb = zbot(a) if callable(zbot) else zbot
        col = []
        for j in range(rows + 1):
            t = j / rows
            z = zt + (zb - zt) * t
            rx, ry = lerp_profile(prof, z)
            s = mod(t, a) if mod else 1.0
            col.append(bm.verts.new((math.cos(a) * rx * s, cy + math.sin(a) * ry * s, z)))
        grid.append(col)
    for k in range(seg):
        c0, c1 = grid[k], grid[(k + 1) % cols]
        for j in range(rows):
            bm.faces.new((c0[j], c1[j], c1[j + 1], c0[j + 1]))
    return bm, grid


def leaf_into(bm, M, L=0.07, W=0.028, T=0.01):
    """A lens-shaped leaf along local +Y, added to bm with matrix M."""
    pts = [(0, L, 0), (0, -L * 0.35, 0), (W, L * 0.15, 0), (-W, L * 0.15, 0), (0, L * 0.1, T), (0, L * 0.1, -T)]
    v = [bm.verts.new(M @ Vector(p)) for p in pts]
    tip, base, r, l, up, dn = v
    for f in ((tip, r, up), (tip, up, l), (tip, l, dn), (tip, dn, r), (base, up, r), (base, l, up), (base, dn, l), (base, r, dn)):
        bm.faces.new(f)


def dome(name, c, r, zcut, matname, thickness=0.02, seg=28, rings=16, bone=None):
    """Top of an ellipsoid above zcut, as a shell (helmets)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    bmesh.ops.transform(bm, matrix=xform(c, r), verts=bm.verts)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < zcut - 1e-4], context='VERTS')
    ob = finish(name, bm, matname, True, 0, bone)
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 1.0
    return ob


def ring_in_plane(name, c, u, v, ru, rv, tube, matname, seg=20, tseg=6, flat=1.0, bone=None):
    """A closed band in the plane spanned by unit vectors u, v (any orientation)."""
    c, u, v = Vector(c), Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v).normalized()
    pts = [c + u * math.cos(2 * math.pi * k / seg) * ru + v * math.sin(2 * math.pi * k / seg) * rv for k in range(seg)]
    return loft(name, pts, [(tube * flat, tube)] * seg, matname, seg=tseg, closed=True, subsurf=0, bone=bone,
                frame=lambda i, p, t: n)
