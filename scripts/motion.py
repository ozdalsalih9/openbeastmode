"""Offline rendering of the OBM exercise illustrations. Python 3.13, numpy,
moderngl, opencv-python and av. From the project root: python scripts/motion.py [movement ...]
Coordinates in metres: X forward, Y up, Z to the athlete's left. No network.
"""

import sys, math, functools, re
from pathlib import Path
import av, cv2
import numpy as np
import moderngl as gl
from math import sin, cos, pi, sqrt, radians as rad

out = Path("public/form")
source = (
    Path("public/plan.js")
    .read_text(encoding="utf8")
    .split("const exercises = {", 1)[1]
    .split("const focusNames", 1)[0]
)
IDs = re.findall(r"^  (\w+): \[\s*\n\s*\x22", source, re.M)
variants = {
    a: b
    for a, b, g in (
        line.split("|")[0].split()
        for line in Path("scripts/variations.txt")
        .read_text(encoding="utf8")
        .splitlines()
        if line
    )
}
IDs = list(dict.fromkeys(IDs + list(variants)))
alternating = set(
    "altFloor altBench armSwim oneReach altRow altPress altSide altFront altReverse altCurl altHammer crossHammer altKick freeExt crossCrunch altLower altProneCurl".split()
)
pauses = set("pikePause proneHold rowPause pauseSquat pauseBridge dbThrust".split())
C = gl.create_standalone_context()
W, H = 800, 500
aa = 2
colorMap = C.texture((W * aa, H * aa), 4)
depthMap = C.depth_texture(colorMap.size)
depthMap.compare_func = ""
depthMap.repeat_x = depthMap.repeat_y = colorMap.repeat_x = colorMap.repeat_y = False
target = C.framebuffer([colorMap], depthMap)
final = C.simple_framebuffer((W, H), components=3)
program = C.program(
    vertex_shader="""#version 330
in vec3 v,n;
uniform mat4 model;
uniform mat4 camera;
uniform vec3 tint;
uniform int passID;
out vec3 normal,pos,local;
void main(){
 vec4 p=model*vec4(v,1);
 normal=transpose(inverse(mat3(model)))*n;
 pos=p.xyz;local=v;
 if(passID==1){ p.x-=p.y*.28; p.z-=p.y*.18; p.y=.001; }
 gl_Position=camera*p;
}
""",
    fragment_shader="""#version 330
in vec3 normal,pos,local;
uniform int material;
uniform vec3 tint,eye;
uniform int passID;
out vec4 frag;
void main(){
 if(passID==1){frag=vec4(.038,.04,.055,0);return;}
 vec3 N=normalize(normal);
 vec3 V=normalize(eye);
 vec3 R=normalize(cross(vec3(0,1,0),V));
 vec3 key=normalize(vec3(.0,1.2,.0)+.63*V-.82*R);
 float lit=dot(key,N);
 float facing=clamp(dot(N,V),0.,1.);
 vec3 rim=normalize(R-.52*V+vec3(0,.54,0));
 vec3 albedo=tint;
 float gloss=.055;
 if(material==1) {
    // Compression singlet with curved side insets and piping.
    float line=abs(local.x-.06)-(.20+.12*local.y);
    albedo=mix(vec3(.19,.215,.26),vec3(.095,.11,.15),smoothstep(.24,.88,local.y));
    if(line<0.)albedo=vec3(.69,.075,.065);
    if(line>-.04 && line<0.)albedo=vec3(1.,.235,.16);
    albedo*=.96+.04*cos(55.*local.y+local.x*2.);
 } else if(material==2){
    if(abs(local.x-.02)<.078)albedo=vec3(.92,.13,.1);
 } else if(material==3){
    gloss=.038;
 }
 vec3 L=vec3(.36,.31,.315)+vec3(.68,.72,.76)*smoothstep(-.48,1.,lit);
 float sp=pow(max(dot(normalize(V+key),N),0.),33.);
 vec3 rgb=albedo*L+gloss*sp;
 rgb+=vec3(.64,.21,.15)*pow(max(dot(rim,N),0.),4.);
 rgb+=vec3(.24,.27,.34)*pow(max(dot(normalize(-R-.48*V+vec3(0,.55,0)),N),0.),3.);
 rgb+=pow(1.-facing,3.)*vec3(.085,.09,.11);
 rgb*=.72+.28*smoothstep(.0,.125,pos.y);
 frag=vec4(rgb,1);
}
""",
)
back = C.program(
    vertex_shader="""#version 330
out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,.98,1);}
""",
    fragment_shader="""#version 330
in vec2 uv;out vec4 frag;
void main(){
 vec2 p=(uv-.5)*vec2(1.25,.88);
 float light=exp(-3.95*dot(p,p));
 float floorLight=exp(-30.*(uv.y-.16)*(uv.y-.16));
 vec3 rgb=vec3(.065,.064,.084)+vec3(.115,.117,.131)*light+floorLight*vec3(.043,.038,.04);
 rgb+=vec3(.063,.001,.001)*pow(uv.x,3.)*pow(uv.y,2.);
 frag=vec4(rgb,1);
}
""",
)
bg = C.vertex_array(back, [])
finish = C.program(
    vertex_shader="""#version 330
out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,.98,1);}
""",
    fragment_shader="""#version 330
uniform sampler2D pixels,zbuf;
uniform float extent;
in vec2 uv;
out vec4 frag;
void main(){
 vec4 sample0=texture(pixels,uv);
 float d=texture(zbuf,uv).r;
 vec3 rgb=sample0.rgb;
 vec2 delta=vec2(.625,1.)/extent;
 // Depth-aware contact shading. The shadow pass is identified by its alpha.
 if(d<.97 && sample0.a>.5){
    float occ=0.;
    for(int i=1;i<=16;i++){
       float t=float(i)*2.39996;
       float r=.004+.058*float(i)/16.;
       float h=(d-texture(zbuf,uv+vec2(cos(t),sin(t))*delta*r).r)/.095;
       occ+=smoothstep(.002,r+.004,h)*(1.-smoothstep(.04,.19,h));
    }
    rgb*=1.-.034*occ;
 }else{
    float ink=0.;
    for(int i=1;i<=24;i++){
       float t=float(i)*2.39996;
       float r=.038*float(i)/24.;
       ink+=1.-texture(pixels,uv+vec2(cos(t),sin(t))*delta*r).a;
    }
    vec2 p=(uv-.5)*vec2(1.25,.88);
    vec3 base=vec3(.047,.052,.068)+vec3(.16,.172,.2)*exp(-3.95*dot(p,p));
    base+=vec3(.042,.022,.02)*pow(uv.x*uv.y,2.);
    rgb=base*(1.-.62*ink/24.);
 }
 frag=vec4(rgb,1.);
}
""",
)
finish["pixels"] = 0
finish["zbuf"] = 1
composite = C.vertex_array(finish, [])


def vec(a, b=0, c=0):
    return np.array([a, b, c], dtype=float)


X, Y, Z = vec(1), vec(0, 1), vec(0, 0, 1)


def norm(x):
    return sqrt(x @ x)


def unit(v):
    return v / max(norm(v), 0.000001)


def avg(a, b, t=0.5):
    return a * (1 - t) + b * t


def cross(a, b):
    return vec(
        a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]
    )


def clamp(x):
    return min(1, max(0, x))


def blend(t):
    return clamp(t) ** 2 * (3 - 2 * clamp(t))


def ray(deg):
    a = rad(deg)
    return vec(sin(a), cos(a))


def foot_frame(theta):
    """Toe and instep directions must rotate together around the ankle."""
    return ray(theta), ray(theta - 90)


def free_foot(k, a, point=12):
    # Use the actual shin as a reference when the leg leaves the floor.
    return foot_frame(math.degrees(math.atan2(a[0] - k[0], a[1] - k[1])) - 90 + point)


def joint(a, b, d, l=0.311, m=0.312):
    ab = b - a
    r = max(norm(ab), 0.001)
    u = ab / r
    v = unit(d - (u @ d) * u)
    t = (l * l - m * m + r * r) / (2 * r)
    return a + t * u + sqrt(max(0, l * l - t * t)) * v


def knee(a, b, d=X):
    return joint(a, b, d, 0.439, 0.438)


def col(h):
    return tuple(bytes.fromhex(h)[j] / 255 for j in range(3))


skin = col("e2a47b")
trim = col("fa3529")
fabric = col("282c39")
black = col("171921")
steel = col("787f8a")
silver = col("c0c8d7")
rubber = col("41454d")
equip = col("555966")
mat = col("323440")
framing = False
shapes = {
    "oval": [(0.5 - 0.5 * cos(i * pi / 18), sin(i * pi / 18)) for i in range(19)],
    "tube": [
        (0, 0.01),
        (0.001, 0.96),
        (0.012, 1),
        (0.988, 1),
        (0.999, 0.96),
        (1, 0.01),
    ],
    "chest": [
        (0, 0.65, 0.71),
        (0.06, 0.87, 0.89),
        (0.19, 0.93, 0.89),
        (0.33, 0.87, 0.81),
        (0.46, 0.91, 0.87),
        (0.65, 0.98, 1.07),
        (0.78, 1.025, 1.19),
        (0.89, 0.946, 1.23),
        (0.93, 0.794, 1.12),
        (1, 0.41, 0.47),
    ],
}


@functools.lru_cache(None)
def mesh(shape):
    if shape == "box":
        verts = []
        faces = []
        for axis in range(3):
            for sign in [-1, 1]:
                start = len(verts)
                for u, v in [(-1, -1), (-1, 1), (1, 1), (1, -1)]:
                    p = [0] * 3
                    n = [0] * 3
                    n[axis] = p[axis] = sign
                    p[(axis + 1) % 3] = u
                    p[(axis + 2) % 3] = v
                    p[1] = (1 + p[1]) / 2
                    verts.append(p + n)
                faces.extend([start + i for i in (0, 1, 2, 2, 3, 0)])
    else:
        rings = shapes[shape]
        seg = (
            12
            if shape in ("digit", "cord")
            else 32
            if shape in ("chest", "face")
            else 20
        )
        theta = np.arange(seg) * 2 * pi / seg
        grid = []
        for item in rings:
            y, r = item[:2]
            s = item[2] if len(item) > 2 else r
            offset = item[3] if len(item) > 3 else 0
            grid.append(
                np.stack(
                    [np.cos(theta) * r + offset, np.ones(seg) * y, np.sin(theta) * s],
                    axis=1,
                )
            )
        grid = np.stack(grid)
        if shape == "chest":
            y = grid[:, :, 1]
            # Anatomical relief below the fabric, mirrored about the sternum.
            z = np.abs(grid[:, :, 2])
            bell = lambda x: np.exp(-x * x)
            grid[:, :, 0] += np.where(
                grid[:, :, 0] > 0,
                0.18 * bell((y - 0.75) / 0.105) * bell((z - 0.52) / 0.5)
                - 0.045 * bell((y - 0.71) / 0.16) * bell(z / 0.095)
                + 0.033 * bell((y - 0.49) / 0.22) * bell((z - 0.27) / 0.24),
                -0.085 * bell((y - 0.73) / 0.18) * bell((z - 0.57) / 0.45),
            )
        n = np.cross(
            np.gradient(grid, axis=0),
            np.roll(grid, -1, axis=1) - np.roll(grid, 1, axis=1),
        )
        verts = np.concatenate(
            [grid, n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-8)],
            axis=2,
        )
        faces = []
        for i in range(len(rings) - 1):
            for j in range(seg):
                a = i * seg + j
                b = i * seg + (j + 1) % seg
                faces.extend((a, b, a + seg, b, b + seg, a + seg))
    return C.vertex_array(
        program,
        [(C.buffer(np.array(verts, "f4").tobytes()), "3f 3f", "v", "n")],
        C.buffer(np.array(faces, "i4").tobytes()),
    )


def volume(shape, a, b, rx, color, rz=None, hint=Z):
    y = b - a
    if norm(y) < 0.00001:
        return
    u = unit(y)
    x = cross(u, hint)
    if norm(x) < 0.001:
        x = cross(u, X if abs(u[0]) < 0.8 else Y)
    x = unit(x)
    z = cross(x, u)
    model = np.eye(4, dtype="f4")
    model[:3, :] = np.array([x * rx, y, z * (rz or rx), a]).T
    parts.append(
        (
            mesh(shape),
            model.T.tobytes(),
            color,
            1
            if shape == "chest"
            else 2
            if shape == "sleeve"
            else 3
            if color == skin
            else 0,
        )
    )
    if framing:
        bounds.extend(
            [
                a,
                b,
                avg(a, b) + x * rx,
                avg(a, b) - x * rx,
                avg(a, b) + z * (rz or rx),
                avg(a, b) - z * (rz or rx),
            ]
        )


def bar(a, b, r=0.018, c=steel):
    volume("tube", a, b, r, c)


def box(a, b, r, c=steel, depth=None):
    volume("box", a, b, r, c, depth)


def oval(p, r, c=skin, h=None, w=None, d=Y, side=Z):
    volume("oval", p - d * (h or r), p + d * (h or r), r, c, w, side)


def db(p, axis=Z):
    grips.append((p, unit(axis), 0.022))
    bar(p - axis * 0.165, p + axis * 0.165, 0.017, silver)
    for s in [-1, 1]:
        z = axis * s
        bar(p + z * 0.078, p + z * 0.154, 0.079, rubber)
        bar(p + z * 0.154, p + z * 0.163, 0.066, black)
        bar(p + z * 0.16, p + z * 0.169, 0.035, trim)


def barbell(p, r=0.14):
    grips.append((p, Z, 0.60))
    bar(p - Z * 0.88, p + Z * 0.88, 0.016, silver)
    for s in [-1, 1]:
        z = Z * s
        bar(p + z * 0.625, p + z * 0.722, r, rubber)
        bar(p + z * 0.722, p + z * 0.74, r * 0.93, black)
        bar(p + z * 0.74, p + z * 0.747, r * 0.75, trim)
        bar(p + z * 0.747, p + z * 0.758, r * 0.59, black)
        bar(p + z * 0.758, p + z * 0.868, 0.032, silver)


def bench(a, b, w=0.18):
    box(a, b, 0.044, rubber, w)
    box(a - Y * 0.043, b - Y * 0.043, 0.009, trim, w)
    for p in [avg(a, b, 0.17), avg(a, b, 0.83)]:
        box(p - Y * 0.045, p * vec(1, 0, 1) + Y * 0.021, 0.026, steel, 0.034)
        bar(p * X + Y * 0.025 - Z * 0.26, p * X + Y * 0.025 + Z * 0.26, 0.024)


def chair(p):
    bench(p - X * 0.23, p + X * 0.20, 0.215)
    box(p - X * 0.2, p - X * 0.21 + Y * 0.50, 0.03, equip, 0.211)


# The axes of each section are anterior, longitudinal and lateral.
shapes.update(
    {
        "face": [
            (0, 0.05, 0.11, 0.66),
            (0.023, 0.29, 0.36, 0.51),
            (0.086, 0.58, 0.71, 0.28),
            (0.18, 0.73, 0.83, 0.18),
            (0.29, 0.87, 0.96, 0.095),
            (0.40, 0.98, 0.99, 0.024),
            (0.48, 1, 0.98, -0.029),
            (0.55, 1.035, 1, -0.026),
            (0.71, 0.99, 0.98, -0.06),
            (0.83, 0.85, 0.88, -0.07),
            (0.95, 0.53, 0.56, -0.06),
            (1, 0.025),
        ],
        "crop": [
            (0, 0.07, 0.07, -0.58),
            (0.13, 0.45, 0.62, -0.48),
            (0.31, 0.65, 0.95, -0.39),
            (0.49, 0.76, 1, -0.30),
            (0.60, 0.94, 0.997, -0.12),
            (0.72, 1.032, 0.97, 0.01),
            (0.84, 0.98, 0.84, 0.04),
            (0.94, 0.67, 0.64, 0.012),
            (1, 0.015, 0.015, -0.1),
        ],
        "digit": [
            (0, 0.03),
            (0.06, 0.76),
            (0.15, 1),
            (0.63, 0.96),
            (0.88, 0.86),
            (0.98, 0.5),
            (1, 0.025),
        ],
        "palm": [
            (0, 0.15),
            (0.1, 0.78, 0.59),
            (0.35, 1, 0.85),
            (0.68, 0.91, 1),
            (0.86, 0.77, 0.98),
            (1, 0.05, 0.8),
        ],
        "deltoid": [
            (0, 0.05),
            (0.06, 0.59),
            (0.16, 0.87),
            (0.31, 1),
            (0.52, 0.96),
            (0.79, 0.74),
            (0.96, 0.36),
            (1, 0.05),
        ],
        "sleeve": [
            (0, 0.33),
            (0.14, 0.96),
            (0.29, 1.05),
            (0.73, 0.99),
            (0.98, 0.954),
            (1, 0.95),
            (1.004, 0.05),
        ],
        "runner": [
            (0, 0.1),
            (0.045, 0.9, 0.78),
            (0.12, 1.01, 0.94),
            (0.4, 1.02, 0.98),
            (0.67, 0.98, 1.04),
            (0.9, 0.78, 0.91),
            (0.97, 0.56, 0.62),
            (1, 0.02),
        ],
    }
)
hair, fade, lip, ivory = map(col, ("231e21", "3b2c28", "914e3c", "f5f3ed"))
graphite, scarlet = col("383d49"), col("b51920")


def head(base, u, side, look):
    f = unit(cross(u, side))
    h = base + u * 0.181 + f * 0.020
    d = u if look is None else unit(look)
    f = unit(cross(d, side))
    lateral = cross(f, d)

    def at(x, y, z=0):
        return h + f * x + d * y + lateral * z

    volume("face", at(0, -0.111), at(0, 0.119), 0.1, skin, 0.083, lateral)
    # Short swept top, tapered temples and nape.
    volume("crop", at(0, -0.052), at(0, 0.134), 0.106, hair, 0.086, lateral)
    for i in range(-3, 4):
        a = abs(i)
        volume(
            "deltoid",
            at(0.105 - 0.004 * a * a, 0.080 - 0.003 * a * a, i * 0.019),
            at(-0.059, 0.115 - 0.005 * a * a, i * 0.019 + 0.018),
            0.028 - 0.002 * a,
            hair if i % 2 else col("2c2324"),
            0.023,
            lateral,
        )
    for sign in (-1, 1):
        z = sign * lateral
        oval(at(0.018, 0.042, 0.077 * sign), 0.03, fade, 0.04, 0.007, d, lateral)
        oval(at(-0.006, -0.015, 0.082 * sign), 0.015, skin, 0.028, 0.011, d, lateral)
        oval(
            at(-0.003, -0.015, 0.091 * sign),
            0.008,
            col("bd7658"),
            0.016,
            0.003,
            d,
            lateral,
        )
        brow = unit(z - f * 0.35 + d * 0.07)
        oval(at(0.093, 0.004, 0.031 * sign), 0.0055, ivory, 0.015, 0.004, brow, d)
        oval(at(0.098, 0.004, 0.030 * sign), 0.0034, hair, 0.004, 0.005, brow, d)
        oval(at(0.094, 0.009, 0.032 * sign), 0.004, fade, 0.016, 0.002, brow, d)
        volume(
            "digit",
            at(0.103, 0.014, 0.011 * sign),
            at(0.079, 0.022, 0.056 * sign),
            0.0048,
            fade,
            0.004,
            d,
        )
    volume("deltoid", at(0.106, -0.036), at(0.094, 0.02), 0.0105, skin, 0.011, lateral)
    oval(at(0.105, -0.026), 0.012, skin, 0.009, 0.014, d, lateral)
    oval(at(0.093, -0.061), 0.004, lip, 0.0019, 0.023, d, lateral)
    oval(at(0.091, -0.068), 0.005, col("d38c6a"), 0.004, 0.019, d, lateral)


def shoe(p, fwd=X, up=Y):
    u = unit(up)
    f = unit(fwd)
    z = unit(cross(f, u))
    a = p - u * 0.067
    volume("runner", a - f * 0.082, a + f * 0.195, 0.022, ivory, 0.056, z)
    volume(
        "runner",
        a - f * 0.082 - u * 0.013,
        a + f * 0.196 - u * 0.013,
        0.012,
        black,
        0.057,
        z,
    )
    oval(p + f * 0.041 - u * 0.022, 0.115, scarlet, 0.056, 0.054, u, z)
    oval(p - f * 0.01, 0.071, black, 0.058, 0.054, u, z)
    oval(p + f * 0.111 - u * 0.031, 0.085, trim, 0.041, 0.054, u, z)
    oval(p + f * 0.077, 0.058, black, 0.028, 0.032, u, z)
    for j in range(3):
        b = p + f * (0.059 + 0.019 * j) + u * (0.027 - 0.005 * j)
        bar(b - z * 0.028, b + z * 0.028, 0.0038, ivory)
    for sign in (-1, 1):
        b = p + z * sign * 0.052
        for i in range(2):
            c = b + f * (0.03 + 0.023 * i)
            bar(c + u * 0.002, c + f * 0.032 - u * 0.039, 0.006, ivory)


def finger(a, b, radius):
    d = unit(b - a) * radius * 0.79
    volume("digit", a - d, b + d, radius, skin)


def curled(w, forward, thumb, s):
    # Build the palm frame from the handle. Its sign determines whether
    # the thumb crosses over or under the bar. The wrist stays behind it.
    t = unit(thumb)
    n = s * unit(cross(t, forward))
    if norm(n) < 0.5:
        n = s * unit(cross(t, X if abs(t[0]) < 0.85 else Y))
    d = s * cross(n, t)
    root = w - d * 0.055 - n * 0.020
    volume("palm", root - d * 0.021, w + d * 0.031 - n * 0.029, 0.021, skin, 0.043, t)
    for i, offset in enumerate((0.030, 0.010, -0.010, -0.030)):
        c = w + t * offset
        a = c - n * 0.031 + d * 0.011
        b = c - n * 0.011 + d * 0.032
        end = c + n * 0.021 + d * 0.022
        tip = c + n * 0.025 - d * (0.015 if i != 3 else 0.005)
        finger(a, b, 0.0107)
        finger(b, end, 0.0101)
        finger(end, tip, 0.0094)
    a = w + t * 0.032 - d * 0.030 - n * 0.025
    b = w + t * 0.045 - d * 0.029 + n * 0.011
    finger(a, b, 0.016)
    finger(b, w + t * 0.013 - d * 0.004 + n * 0.038, 0.012)
    return root, t


def extended(w, direction, normal, s, contact=False, diamond=False):
    d = unit(direction)
    t = cross(d, normal)
    if norm(t) < 0.06:
        t = cross(d, Y if abs(d[1]) < 0.88 else X)
    t = s * unit(t)
    n = s * cross(t, d)
    # Cast the palm and pads onto the support plane, keeping the wrist raised.
    root = w + n * (0.010 if contact else 0)
    volume(
        "palm", root - d * 0.025, root + d * 0.088 + n * 0.006, 0.020, skin, 0.042, t
    )
    for i, (offset, length) in enumerate(
        zip((0.030, 0.010, -0.010, -0.030), (0.079, 0.088, 0.081, 0.063))
    ):
        a = root + d * (0.069 - 0.002 * i) + t * offset + n * 0.004
        bend = (
            a
            + d * length * 0.53
            + n * (0.009 if contact else 0.014)
            + t * offset * 0.14
        )
        tip = (
            bend
            + d * length * (0.47 if contact else 0.37)
            + n * (0.002 if contact else 0.024)
            + t * offset * 0.16
        )
        finger(a, bend, 0.0098)
        finger(bend, tip, 0.0091)
    b = root + d * 0.039 + t * (0.036 if diamond else 0.050) + n * 0.011
    finger(root + d * 0.013 + t * 0.021, b, 0.015)
    finger(
        b,
        root
        + d * (0.044 if diamond else 0.072)
        + t * (0.042 if diamond else 0.073)
        + n * (0.014 if contact else 0.027),
        0.0118,
    )
    return w, t


def hand(w, e, palm, s, side):
    name = variants.get(movement, movement)
    forward = unit(w - e)
    z = side * s
    # Handles are registered during equipment placement, before the figure.
    for center, axis, reach in grips:
        delta = w - center
        along = float(delta @ axis)
        if abs(along) > reach or norm(delta - axis * along) > 0.022:
            continue
        if movement == "scaption":
            thumb = axis
        elif movement == "zottman" or name == "dbBiceps":
            thumb = axis * s
        elif name == "curl":
            thumb = axis
        elif movement in ("barCurl", "underRow", "underhandRow") or name == "cableCurl":
            thumb = axis * s
        elif movement in ("floorExt", "benchExt", "dbLatPull"):
            thumb = -axis
        elif name == "kickTriceps":
            thumb = axis
        elif abs(axis[0]) > 0.68:
            thumb = axis * (
                -1
                if name
                in ("ohp", "bench", "floor", "pausePress", "inclineBench", "squeeze")
                or movement == "rackSquat"
                else 1
            )
        elif abs(axis[1]) > 0.86:
            thumb = axis
        else:
            thumb = -axis * s
        return curled(w, forward, thumb, s)

    if name in ("wall", "wallTriceps", "slide"):
        # For a back-to-wall slide the backs of the hands touch the wall.
        return extended(w, Y, X, s, True)
    if (
        movement in ("standCurl", "standSide", "standKick", "split", "splitSlow")
        and s < 0
    ):
        return curled(w, forward, Y, s)
    if movement in ("sitCalf", "sitDbCalf") or name == "machineCalf":
        return extended(w, X, -Y, s, True)
    if name == "dbCrunch":
        return extended(w, unit(forward - z * float(z @ forward)), -z, s, True)
    if movement in ("prisoner", "goodMorning") or name == "bicycle":
        return extended(w, unit(forward - z * 0.44), -z + Y * 0.18, s)
    if name == "shoulderTap" and movement != "plankReach":
        # Turn the fingers across the chest and roll the palm up as it
        # approaches the opposite shoulder, without crossing a zero vector.
        lift = clamp((w[1] - 0.035) / 0.52)
        angle = 0.5 * pi * lift
        roll = 2.48 * lift
        d = X * cos(angle) - z * sin(angle)
        normal = -Y * cos(roll) - (X * sin(angle) + z * cos(angle)) * sin(roll)
        return extended(w, d, normal, s, True)
    if name == "dbRow" and s < 0:
        return extended(w, X, -Y, s, True)
    if movement in ("proneY", "proneA"):
        # Derive the palm from the desired thumb direction in the mat plane.
        return extended(w, palm, s * cross(Y if movement == "proneY" else -Y, palm), s)
    if name in ("prone", "swimmer", "proneY", "reach") or movement in (
        "plankReach",
        "tuckCrunch",
    ):
        return extended(w, palm, -Y, s, True)
    if name == "selfCurl":
        if s > 0:
            return curled(w, forward, Z, s)
        return extended(w, unit(Z + forward * 0.42), -Y, s, True)
    if name == "towel":
        if s > 0:
            return curled(w + X * 0.035, forward, Y, s)
        return curled(w + Z * 0.044, unit(Z - Y * 0.33), X, s)
    if name in ("dbBridge", "hipThrust") and movement not in (
        "freeThrust",
        "oneThrust",
    ):
        return extended(w, X, -Y, s, True)
    if palm is not None:
        diamond = movement == "diamond"
        # The hand can lift during a release, with its digits still pointing ahead.
        if abs(palm[1]) < 0.01 and (
            w[1] < 0.15
            or name
            in (
                "incline",
                "push",
                "plank",
                "pike",
                "knees",
                "bird",
                "offset",
                "pause",
                "slow",
            )
        ):
            return extended(
                w, palm - z * 0.08 if diamond else palm, -Y, s, True, diamond
            )
        return extended(w, palm, -z if abs(palm @ z) < 0.8 else -Y, s)
    if any(
        abs(axis[1]) > 0.96 and norm(w - center) < 0.13 for center, axis, _ in grips
    ):
        # Goblet and two-handed extensions support the upper plate.
        return extended(w - 0.056 * X, X, Y - z * 0.42, s, True)
    if movement in ("cableFront", "rearCable", "oneLat", "oneCableRow") and not (
        movement.startswith("one") and s < 0
    ):
        return curled(w, forward, -z if movement in ("cableFront", "oneLat") else Y, s)
    if movement in ("ropeCurl", "ropePress"):
        return curled(w, forward, unit(cross(forward, -Z)), s)
    if name == "cableLateral" and s < 0:
        return extended(w, forward, -z, s)
    if name == "cableLateral" and s > 0:
        return curled(w, forward, X, s)
    if name in ("calf", "singleCalf", "dbCalf") and s < 0 and movement != "freeCalf":
        return curled(w, forward, Y, s)
    if name in ("fly", "pecDeck", "chest", "facePull") and not (
        movement.startswith("one") and s < 0
    ):
        return curled(w, forward, Y, s)
    if name in (
        "pullup",
        "pulldown",
        "triceps",
        "straightPull",
        "cableBack",
        "pallof",
        "cableCurl",
        "row",
        "cableCrunch",
    ) and not (movement.startswith("one") and s < 0):
        return curled(
            w, forward, z if name == "cableCurl" or movement == "barCurl" else -z, s
        )
    if name in (
        "punchStep",
        "ropeHop",
        "highKnees",
        "march",
        "briskMarch",
        "kneeDrive",
    ):
        return curled(w + forward * 0.038, forward, cross(forward, -Z), s)
    if name in ("jumpingJack", "stepJack"):
        return extended(w, forward, -X, s)
    if w[1] < 0.078 and abs(forward[1]) < 0.46:
        return extended(w, forward, -Y, s, True)
    return extended(w, forward, -z, s)


# A single continuous skin per limb. Sections are measured relative to the
# elbow or knee, with separate radii across the bend and along its axis.
arm_profile = [
    (-1.24, 0.001, 0.001),
    (-1.21, 35, 34),
    (-1.13, 61, 60),
    (-1.01, 76, 76),
    (-0.88, 78, 73),
    (-0.76, 72, 67),
    (-0.67, 66, 60),
    (-0.53, 64, 58),
    (-0.40, 63, 56),
    (-0.28, 56, 49),
    (-0.16, 46, 43),
    (-0.09, 42, 40),
    (-0.045, 41, 40),
    (0, 40, 40),
    (0.04, 41, 40),
    (0.10, 45, 43),
    (0.20, 50, 46),
    (0.31, 49, 45),
    (0.43, 44, 42),
    (0.58, 38, 37),
    (0.74, 31, 33),
    (0.86, 26, 30),
    (0.96, 24, 29),
    (1.024, 22, 27),
    (1.05, 0.01, 0.01),
]
leg_profile = [
    (-0.74, 61, 65),
    (-0.60, 74, 71),
    (-0.52, 80, 76),
    (-0.45, 83, 77),
    (-0.33, 81, 74),
    (-0.20, 70, 65),
    (-0.14, 63, 60),
    (-0.085, 57, 55),
    (-0.04, 55, 53),
    (0, 54, 52),
    (0.04, 53, 51),
    (0.095, 54, 52),
    (0.16, 58, 54),
    (0.26, 64, 57),
    (0.34, 63, 55),
    (0.48, 54, 48),
    (0.60, 45, 40),
    (0.73, 36, 34),
    (0.87, 33, 31),
    (1.02, 31, 30),
    (1.034, 4, 5),
]


@functools.lru_cache(None)
def skin_buffer(arm, sign):
    sections = np.asarray(arm_profile if arm else leg_profile)
    rings, steps = len(sections), 24
    vbo = C.buffer(reserve=rings * steps * 6 * 4, dynamic=True)
    faces = []
    for i in range(rings - 1):
        for j in range(steps):
            a = i * steps + j
            b = i * steps + (j + 1) % steps
            faces.extend((a, b, a + steps, b, b + steps, a + steps))
    vao = C.vertex_array(
        program, [(vbo, "3f 3f", "v", "n")], C.buffer(np.array(faces, "i4").tobytes())
    )
    theta = np.arange(steps) * (2 * pi / steps)
    t = sections[:, 0:1]
    x = sections[:, 1:2] * 0.001 * np.cos(theta)
    z = sections[:, 2:3] * 0.001 * np.sin(theta)
    return vbo, vao, t, x, z


def limb(a, j, b, arm, s, side):
    if framing:
        for c in (a, j, b):
            r = 0.083 if c is a else 0.059
            bounds.extend(
                (c + X * r, c - X * r, c + Y * r, c - Y * r, c + Z * r, c - Z * r)
            )
        return
    vbo, vao, t, x, z = skin_buffer(arm, s)
    v, h = unit(j - a), unit(b - j)
    lateral = cross(h, v)
    if norm(lateral) < 0.001:
        lateral = side
        lateral = lateral - v * float(v @ lateral)
        if norm(lateral) < 0.001:
            lateral = cross(v, X if abs(v[0]) < 0.8 else Y)
    lateral = unit(lateral)
    flex = (1 - np.clip(v @ h, -1, 1)) * 0.5
    # Vary the biceps belly with flexion and flatten the crease at deep bends.
    if arm:
        x = x + np.exp(-(((t + 0.46) / 0.22) ** 2)) * flex * 0.017 * (
            0.62 + 0.38 * np.sign(x)
        )
    else:
        x = (
            x
            + 0.012 * np.exp(-(((t - 0.32) / 0.26) ** 2))
            - 0.006 * np.exp(-(((t + 0.43) / 0.25) ** 2))
        )
    f = np.clip(0.5 + t * 3.9, 0, 1)
    tangents = (1 - f) * v + f * h
    tangents /= np.maximum(np.linalg.norm(tangents, axis=1, keepdims=True), 1e-6)
    axes = np.cross(tangents, lateral)
    centers = j + np.minimum(t, 0) * (j - a) + np.maximum(t, 0) * (b - j)
    xyz = (
        centers[:, None, :] + axes[:, None, :] * x[:, :, None] + z[:, :, None] * lateral
    )
    # Spread the outer arc around the joint and avoid inverted inner rings.
    bisector = unit(v + h)
    distance = (xyz - j) @ bisector
    limit = t * 0.055
    xyz += (
        np.where(
            t < 0, np.minimum(0, limit - distance), np.maximum(0, limit - distance)
        )[:, :, None]
        * bisector
    )
    for _ in range(3):
        zone = np.clip(1.0 - np.abs(t) * 6, 0, 1)[:, :, None] * 0.238
        xyz += zone * (np.roll(xyz, 1, axis=0) + np.roll(xyz, -1, axis=0) - 2 * xyz)
    normals = np.cross(
        np.gradient(xyz, axis=0), np.roll(xyz, -1, axis=1) - np.roll(xyz, 1, axis=1)
    )
    normals /= np.maximum(np.linalg.norm(normals, axis=2, keepdims=True), 1.0e-8)
    vbo.write(np.concatenate((xyz, normals), axis=2).astype("f4").tobytes())
    parts.append((vao, np.eye(4, dtype="f4").tobytes(), skin, 3))


def person(p, u, legs, arms, side=Z, look=None, spine=None, shoulderLift=0):
    front = unit(cross(u, side))
    base = p + u * 0.515 if spine is None else p + spine * 0.18 + u * 0.335
    volume("chest", p - u * 0.054, base + u * 0.043, 0.118, fabric, 0.149, side)
    oval(p - u * 0.008, 0.118, fabric, 0.122, 0.169, u, side)
    volume("tube", p + u * 0.043, p + u * 0.083, 0.116, black, 0.145, side)
    # Trapezius and collar, continuous from the deltoids into the neck.
    volume(
        "deltoid",
        base - u * 0.023 - front * 0.012,
        base + u * 0.147 + front * 0.015,
        0.067,
        skin,
        0.061,
        side,
    )
    oval(base - u * 0.006, 0.082, black, 0.065, 0.157, u, side)
    oval(base + u * 0.034, 0.070, graphite, 0.017, 0.096, u, side)
    head(base, u, side, look)
    for s in (-1, 1):
        z = side * s
        hip = p + (z if spine is None else Z * s) * 0.093
        k, a, foot, up = legs[s]
        long = k - hip
        limb(hip, k, a, False, s, side)
        volume(
            "sleeve",
            hip - unit(long) * 0.092,
            hip + long * 0.524,
            0.107,
            fabric,
            0.103,
            side,
        )
        volume(
            "tube", hip + long * 0.485, hip + long * 0.527, 0.104, black, 0.100, side
        )
        volume("tube", avg(a, k, 0.024), avg(a, k, 0.224), 0.039, ivory, 0.037, side)
        volume("tube", avg(a, k, 0.164), avg(a, k, 0.187), 0.0395, black, 0.0375, side)
        shoe(a, foot, up)
        shoulder = base + z * 0.185 + shoulderLift
        e, w, palm = arms[s]
        wrist, t = hand(w, e, palm, s, side)
        lower = unit(wrist - e)
        limb(shoulder, e, wrist, True, s, side)
        oval(avg(shoulder, base, 0.45), 0.072, black, 0.057, 0.075, u, side)
        volume(
            "tube", wrist - lower * 0.046, wrist - lower * 0.009, 0.032, black, 0.033, t
        )
        volume(
            "tube",
            wrist - lower * 0.018,
            wrist - lower * 0.012,
            0.0326,
            trim,
            0.0336,
            t,
        )


def render(view):
    global framing
    eye, side, up, center, scale = view
    matrix = np.eye(4, dtype="f4")
    matrix[:3, :3] = np.stack((side / scale * H / W, up / scale, -eye * 0.19))
    matrix[:3, 3] = -matrix[:3, :3] @ center
    program["camera"].write(matrix.T.tobytes())
    program["eye"].value = tuple(eye)
    target.use()
    C.disable(gl.DEPTH_TEST)
    target.clear()
    bg.render(vertices=3)
    C.enable(gl.DEPTH_TEST)
    for mode in [1, 0]:
        program["passID"].value = mode
        for g, m, c, style in parts:
            program["material"].value = style
            program["model"].write(m)
            program["tint"].value = c
            g.render()
    C.disable(gl.DEPTH_TEST)
    final.use()
    colorMap.use(0)
    depthMap.use(1)
    finish["extent"].value = float(scale * 2)
    composite.render(vertices=3)
    return (
        np.frombuffer(final.read(components=3), np.uint8).reshape(H, W, 3)[::-1].copy()
    )


cardio = "march briskMarch heelDig stepJack kneeDrive punchStep jumpingJack ropeHop highKnees squatJump".split()


def aerobic(key, phase):
    # Two complete left/right cycles, or a sequence of ballistic hops.
    idx = cardio.index(key)
    wave = sin(phase * 4 * pi)
    openjack = (1 - cos(phase * 4 * pi)) / 2
    hop = (phase * (4 if idx == 6 else 6 if idx == 7 else 2)) % 1
    air = max(0, 1 - ((hop - 0.5) / (0.23 if idx != 9 else 0.16)) ** 2)
    height = (0.075 if idx == 6 else 0.046 if idx == 7 else 0.17) * air
    if idx == 8:
        height = 0.042 * max(0, 1 - ((abs(wave) - 0.0) / 0.55) ** 2)
    if idx < 6:
        height = 0
    spread = 0.124 + (0.256 * openjack if idx == 6 else 0)
    drop = 0.034 * (1 - abs(wave)) if idx < 6 else 0.065 * (1 - air)
    if idx == 9:
        drop = (
            0.26 * (1 - blend(min(1, hop / 0.35)))
            if hop < 0.5
            else 0.26 * blend(max(0, (hop - 0.65) / 0.35))
        )
    lean = 0.04 + (0.49 * drop / 0.26 if idx == 9 else 0)
    p = vec(
        -0.67 * drop if idx == 9 else 0,
        0.95
        - drop
        + height
        - (0.056 * openjack if idx == 6 else 0.073 * abs(wave) if idx in (2, 3) else 0),
        -0.055 * wave if idx < 6 else 0,
    )
    u = vec(sin(lean), cos(lean))
    legs, arms = {}, {}
    for s in (-1, 1):
        z = Z * s
        q = max(0, wave * s)
        r = max(0, -wave * s)
        ankle = vec(0, 0.09 + height, s * spread)
        if idx in (0, 1, 4, 5, 8):
            ankle += vec(
                0.12 * q, [0.115, 0.22, 0, 0, 0.36, 0.085, 0, 0, 0.38][idx] * q
            )
        if idx == 2:
            ankle += vec(0.32 * q, 0.086 * sin(pi * q) + 0.016 * q)
        if idx == 3:
            ankle += vec(0, 0.085 * sin(pi * q), s * 0.30 * q)
        legs[s] = (
            knee(p + z * 0.093, ankle, X + z * 0.19),
            ankle,
            *foot_frame(90 - 24 * q if idx == 2 else 90),
        )
        shoulder = p + u * 0.515 + z * 0.185
        if idx in (3, 6):
            angle = 0.1 + 2.72 * openjack
            d = z * sin(angle) - Y * cos(angle)
            elbow = shoulder + d * 0.31
            hand = elbow + d * 0.29 + X * 0.075
        elif idx == 7:
            elbow = shoulder + z * 0.088 - Y * 0.292
            hand = (
                elbow
                + unit(
                    X * 0.24
                    + z * (0.135 + 0.033 * sin(12 * pi * phase))
                    + Y * (0.06 * cos(12 * pi * phase) - 0.092)
                )
                * 0.307
            )
        elif idx == 9:
            angle = 1.25 - 2.3 * drop / 0.26
            d = unit(X * sin(angle) - Y * cos(angle) + z * 0.18)
            elbow = shoulder + 0.31 * d
            hand = elbow + 0.31 * d
        else:
            a = 0.84 * (r - q)
            elbow = shoulder + 0.31 * (X * sin(a) - Y * cos(a)) + z * 0.036
            hand = elbow + 0.30 * (X * cos(a) + Y * sin(a))
            if idx == 5:
                hand = shoulder + X * (0.22 + 0.39 * r) + Y * 0.04
                elbow = joint(shoulder, hand, -Y + z * 0.25)
        arms[s] = (elbow, hand, None)
    person(p, u, legs, arms)
    return (67 if idx in (3, 6, 7) else 36), 7


def scene(key, phase):
    global parts, grips, movement
    parts, grips, movement = [], [], key
    if key in cardio:
        return aerobic(key, phase)
    yaw, el = 29, 9
    TAU = pi * 2
    vkey = key
    key = variants.get(key, key)
    double = vkey in alternating or key in (
        "reverse",
        "bird",
        "deadbug",
        "walkout",
        "offset",
        "bridgeMarch",
        "shoulderTap",
        "mountain",
        "bicycle",
        "heelTap",
        "suitcaseMarch",
        "sideLunge",
        "forwardLunge",
        "dbReverse",
    )
    sideNow = 1 if phase < 0.5 else -1
    t = (phase * (2 if double else 1)) % 1
    q = 0.5 - 0.5 * cos(TAU * t)
    if key in ("slow", "splitSlow"):
        q = blend(t * 1.5) if t < 0.71 else 1 - blend((t - 0.71) / 0.29)
    if key in ("pause", "pausePress"):
        q = blend(t * 4) if t < 0.68 else 1 - blend((t - 0.68) / 0.32)
    if vkey in pauses:
        q = blend(t * 4) if t < 0.75 else 1 - blend((t - 0.75) * 4)
    if key == "halfSquat" or vkey in ("halfPush", "halfCurl", "gobletHalf", "calfHalf"):
        m = t * 4
        i = int(m)
        q = avg([0, 1, 0.5, 1][i], [1, 0.5, 1, 0][i], blend(m - i))
    if key in ("plank", "sidePlank"):
        q = 0.5 - 0.5 * cos(TAU * t)
    legs = {}
    arms = {}
    S = (-1, 1)
    side = Z
    look = None
    spine = None
    shoulderLift = 0
    p = Y * 0.956
    u = Y

    def stand(spread=0.14):
        for s in S:
            a = vec(0, 0.09, s * spread)
            legs[s] = (knee(p + side * (s * 0.093), a, X + Z * (s * 0.063)), a, X, Y)

    def hip(x, y, z=0):
        return vec(x, y, z)

    def elbow(s, hand, bend, palm=None):
        arms[s] = (joint(shoulder(s), hand, bend), hand, palm)

    def shoulder(s):
        base = p + u * 0.515 if spine is None else p + spine * 0.18 + u * 0.335
        return base + side * s * 0.185 + shoulderLift

    def hanging(s, dumb=False):
        a = shoulder(s)
        hand = a - Y * 0.618 + Z * s * 0.05 + X * 0.016
        elbow(s, hand, -X)
        if dumb:
            db(hand, X)

    def seat():
        chair(p - Y * 0.16 - X * 0.073)
        for s in S:
            k = p + vec(0.437, -0.035, 0.114 * s)
            legs[s] = (k, k - Y * 0.437, X, Y)

    def goblet():
        b = p + u * 0.395 + cross(u, side) * 0.218
        db(b, Y)
        for s in S:
            elbow(s, b + Y * 0.059 + Z * s * 0.065, -Y)

    def other(s):
        return (vkey in alternating and s != sideNow) or (
            vkey.startswith(("single", "one")) and s == -1
        )

    if vkey in ("proneCurl", "altProneCurl"):
        p = Y * 0.135
        u = X
        yaw, el = 30, 17
        for s in S:
            k = p + vec(-0.432, -0.066, s * 0.121)
            r = q if vkey == "proneCurl" or s == sideNow else 0
            a = k + ray(-74 + 89 * r) * 0.436
            legs[s] = (k, a, *free_foot(k, a, -24))
            # Rest both forearms on the floor, outside the face.
            e = shoulder(s) + vec(0.213, -0.085, 0.207 * s)
            arms[s] = (e, e + vec(0.238, -0.012, -0.196 * s), unit(X - Z * 0.68 * s))
    elif vkey in ("standCurl", "standKick", "standSide"):
        stand()
        box(vec(0.342, 0, -0.395), vec(0.342, 1.222, -0.395), 0.026)
        elbow(-1, vec(0.342, 1.147, -0.395), -Y)
        if vkey == "standSide":
            elbow(1, p + vec(0.057, 0.026, 0.213), -X + Z * 0.42)
        else:
            hanging(1)
        h = p + Z * 0.096
        if vkey == "standCurl":
            k = h - ray(-4) * 0.438
            a = k + ray(189 + 78 * q) * 0.437
            legs[1] = (k, a, *foot_frame(91 + 86 * q))
        else:
            yaw = 63 if vkey == "standSide" else 24
            axis = Z if vkey == "standSide" else -X
            d = axis * sin(rad(8 + q * (31 if vkey == "standSide" else 19))) - Y * cos(
                rad(8 + q * (31 if vkey == "standSide" else 19))
            )
            legs[1] = (h + d * 0.438, h + d * 0.861, X, Y)
    elif vkey in ("sitCalf", "sitDbCalf"):
        p = Y * 0.57
        seat()
        foot = ray(90 + 32 * q)
        up = ray(32 * q)
        for s in S:
            a = vec(0.613, 0.03, 0.132 * s) - foot * 0.18 + up * 0.058
            k = knee(p + Z * 0.093 * s, a, X + Y)
            legs[s] = (k, a, foot, up)
            w = k + vec(-0.143, 0.119, 0.01 * s)
            if vkey == "sitDbCalf":
                db(w + X * 0.065 + Y * 0.048, X)
                w += Y * 0.101
            elbow(s, w, -X + Z * s * 0.43)
    elif vkey in (
        "legLower",
        "altLower",
        "marchCore",
        "tuckCrunch",
        "toeCrunch",
        "crossCrunch",
        "armCrunch",
        "longCrunch",
    ):
        p = Y * 0.147
        u = -X
        yaw, el = 28, 14
        if key in ("crunch", "reverseCrunch"):
            spine = -X
            u = ray(-90 + 32 * q)
            look = ray(-90 + 37 * q)
        if vkey == "crossCrunch":
            yaw, el = 39, 38
            twist = rad(32 * q * sideNow)
            side = Z * cos(twist) - cross(u, Z) * sin(twist)
        if vkey == "tuckCrunch":
            p += Y * 0.044 * q
        for s in S:
            h = p + Z * 0.103 * s
            a = vec(0.53, 0.091, 0.124 * s)
            k = knee(h, a, Y)
            if vkey in ("legLower", "altLower", "toeCrunch"):
                r = (
                    q
                    if vkey == "legLower" or vkey == "altLower" and s == sideNow
                    else 0
                )
                k = h + ray(6 + 54 * r) * 0.438
                a = k + ray(18 + 54 * r) * 0.438
            if vkey == "marchCore" and s == sideNow:
                a = avg(a, vec(0.435, 0.58, 0.123 * s), q)
                k = knee(h, a, Y - X * 0.26)
            if vkey == "tuckCrunch":
                k = h + ray(-27 * q) * 0.438
                a = k + ray(90 - 26 * q) * 0.438
            if vkey in ("legLower", "altLower", "toeCrunch", "tuckCrunch"):
                legs[s] = (k, a, *free_foot(k, a))
            elif vkey == "marchCore" and s == sideNow:
                legs[s] = (k, a, *foot_frame(90 - 74 * q))
            else:
                legs[s] = (k, a, X, Y)
            sh = shoulder(s)
            if key == "crunch":
                d = ray(
                    {
                        "armCrunch": 2,
                        "toeCrunch": 33 - 12 * q,
                        "crossCrunch": 74 - 9 * q,
                        "longCrunch": -68 + 28 * q,
                    }[vkey]
                )
                elbow(s, sh + d * 0.604, Y + Z * s * 0.12, d)
            else:
                e = sh + vec(0.29, -0.088, 0.065 * s)
                arms[s] = (e, e + X * 0.3, X)
    elif vkey == "wallSlideSquat":
        p = vec(-0.394, 0.876 - 0.28 * q)
        stand(0.16)
        box(vec(-0.541, 0), vec(-0.541, 1.58), 0.024, equip, 0.39)
        for s in S:
            elbow(s, shoulder(s) + vec(0.248, -0.104, -s * 0.153), -Y)
    elif vkey in ("oneExt", "freeExt"):
        p = Y * 0.57
        seat()
        yaw = 26
        for s in S:
            k = legs[s][0]
            r = 0 if other(s) else q
            d = ray(175 - 81 * r)
            a = k + d * 0.436
            legs[s] = (k, a, ray(85 - 81 * r), -d)
            elbow(s, p + vec(0.156, -0.035, 0.251 * s), -X)
            if vkey == "oneExt" and s > 0:
                b = k + d * 0.357 + ray(85 - 81 * r) * 0.103
                bar(b - Z * 0.1, b + Z * 0.206, 0.056, equip)
                bar(b + Z * 0.2, k + Z * 0.269, 0.021)
                box(k + Z * 0.269, k + Z * 0.269 - Y * k[1], 0.022)
    elif vkey in ("floorExt", "benchExt"):
        pad = 0.438 if vkey == "benchExt" else 0
        p = Y * (pad + 0.135)
        u = -X
        if pad:
            bench(vec(-0.89, pad - 0.044), vec(0.209, pad - 0.044))
        for s in S:
            a = vec(0.584 if pad else 0.65, 0.09, s * 0.185)
            legs[s] = (knee(p + Z * s * 0.093, a, Y), a, X, Y)
            e = shoulder(s) + vec(-0.036, 0.301, 0.055 * s)
            w = e + ray(-9 - 102 * q) * 0.303
            arms[s] = (e, w, None)
            db(w, ray(81 - 102 * q))
    elif vkey in ("singleKick", "altKick", "oneReverse", "altReverse"):
        p = vec(-0.226, 0.846)
        u = ray(61)
        stand()
        yaw, el = (21, 14) if key == "kickTriceps" else (-41, 27)
        for s in S:
            if s < 0 and vkey not in alternating:
                elbow(s, p + vec(0.19, -0.025, -0.194), -X)
                continue
            sh = shoulder(s)
            r = q if not other(s) else 0
            if key == "kickTriceps":
                e = sh - u * 0.291 + Z * s * 0.077
                w = e + ray(176 + 62 * r) * 0.303
                arms[s] = (e, w, None)
                db(w, ray(86 + 62 * r))
            else:
                v = rad(8 + 74 * r)
                w = sh + vec(-0.03, -0.603 * cos(v), s * 0.603 * sin(v))
                elbow(s, w, -X)
                db(w, X)
    elif vkey == "rearCable":
        stand()
        yaw, el = 138, 25
        for s in S:
            z = Z * s
            v = rad(-13 + 92 * q)
            w = shoulder(s) + X * 0.59 * cos(v) + z * 0.59 * sin(v) - Y * 0.038
            elbow(s, w, -Y + z)
            c = X * 1.08 - z * 0.75
            box(c, c + Y * 1.68, 0.033, equip)
            bar(c + Y * (1.43 + s * 0.024), w, 0.008, silver)
            bar(w - Y * 0.067, w + Y * 0.067)
    elif vkey in variants and key in (
        "ohp",
        "lateral",
        "frontRaise",
        "dbBiceps",
        "curl",
        "cableCurl",
        "overhead",
        "triceps",
    ):
        yaw, el = (56, 10) if key in ("ohp", "lateral") else (28, 10)
        if vkey.startswith("seat"):
            p = Y * 0.57
            seat()
        else:
            stand()
        if key in ("cableCurl", "triceps") or vkey == "cableFront":
            c = X * (0.90 if vkey != "cableFront" else -0.75)
            if vkey == "cableFront":
                c += Z * 0.312
            box(c, c + Y * 2.015, 0.032, equip)
            anchor = c + Y * (1.99 if key == "triceps" else 0.068)
        for s in S:
            z = Z * s
            a = shoulder(s)
            if other(s) and vkey not in alternating:
                hanging(s)
                continue
            r = 0 if other(s) else q
            if key == "ohp":
                v = rad(57 + 113 * r)
                e = a - Y * 0.308 * cos(v) + z * 0.303 * sin(v) + X * 0.086
                w = e + Y * 0.302 - z * (0.008 + 0.032 * r)
                arms[s] = (e, w, None)
                db(w, X)
            elif key == "lateral":
                v = rad(10 + 78 * r)
                if vkey == "bentSide":
                    e = a + z * 0.308 * sin(v) - Y * 0.308 * cos(v)
                    w = e + X * 0.302
                    arms[s] = (e, w, None)
                    db(w, Y)
                else:
                    d = unit(z + X * (1 if vkey == "scaption" else 0.15))
                    w = a - Y * 0.60 * cos(v) + d * 0.60 * sin(v)
                    elbow(s, w, -X)
                    db(w, X if vkey != "scaption" else Y * sin(v) + d * cos(v))
            elif key == "frontRaise":
                w = (
                    a
                    + ray(162 - 72 * r) * 0.607
                    + z * (0.116 if vkey == "seatFront" else 0.062)
                )
                elbow(s, w, -X - Y)
                if vkey == "cableFront":
                    bar(w, anchor, 0.009, silver)
                    bar(w - z * 0.066, w + z * 0.066)
                elif vkey == "barFront":
                    if s == 1:
                        barbell(w - Z * w[2], 0.105)
                else:
                    db(w, Z)
            elif key == "overhead":
                one = vkey == "singleOver"
                e = a + vec(0.008, 0.305, 0 if one else -s * 0.038)
                w = e + ray(-132 + 127 * q) * 0.297 - z * (0 if one else 0.085)
                arms[s] = (e, w, None)
                if s == 1:
                    db(w if one else w - Z * w[2] - Y * 0.058, Z if one else Y)
            else:
                e = a + vec(
                    0.052, -0.302, (0.098 if vkey.startswith("seat") else 0.048) * s
                )
                angle = 69 + 104 * q if key == "triceps" else 164 - 125 * r
                delta = ray(angle) - z * (0.98 * r if vkey == "crossHammer" else 0)
                if vkey == "ropePress":
                    delta += z * 0.20 * q
                w = e + unit(delta) * 0.304
                arms[s] = (e, w, None)
                if vkey == "barCurl":
                    if s == 1:
                        barbell(w - Z * w[2], 0.114)
                elif key in ("cableCurl", "triceps"):
                    if vkey.startswith("one"):
                        bar(w, anchor, 0.009, silver)
                        bar(w - z * 0.083, w + z * 0.083)
                    else:
                        mid = w - Z * w[2] + unit(anchor - w) * 0.19
                        bar(w, mid, 0.017, rubber)
                        oval(w, 0.037, trim)
                        if s == 1:
                            bar(mid, anchor, 0.009, silver)
                elif vkey == "zottman":
                    rot = pi * (blend((t - 0.38) / 0.22) - blend((t - 0.87) / 0.13))
                    db(w, Z * cos(rot) + s * ray(angle - 90) * sin(rot))
                else:
                    if key == "dbBiceps":
                        turn = 0.5 * pi * blend(r / 0.68)
                        db(w, Z * sin(turn) + s * ray(angle - 90) * cos(turn))
                    else:
                        db(w, ray(angle - 90) if key == "curl" else Z)
    elif key in ("squat", "chair", "goblet", "backSquat", "halfSquat", "squatMachine"):
        low = 0.548 if key == "chair" else 0.516
        p = vec(-0.04 - 0.252 * q, 0.957 - (0.957 - low) * q)
        u = ray(4 + 29 * q)
        if key == "squatMachine":
            yaw = 19
            u = ray(-31)
            p = vec(-0.42 - 0.178 * q, 0.85 - 0.296 * q)
            box(
                p - X * 0.126 - u * 0.075,
                p - X * 0.126 + u * 0.585,
                0.033,
                equip,
                0.175,
            )
            box(vec(-0.55, 0.02), vec(-1.36, 1.40), 0.045, steel, 0.057)
            box(-X * 1.42, -X * 0.29, 0.047, equip, 0.25)
            barbell(p + u * 0.566 - cross(u, side) * 0.066, 0.153)
        stand(0.157)
        if key == "chair":
            chair(vec(-0.454, 0.393))
        for s in S:
            a = shoulder(s)
            if vkey == "boxGoblet":
                if s == 1:
                    goblet()
            elif vkey == "prisoner":
                elbow(s, a + u * 0.185 - cross(u, side) * 0.067 - Z * s * 0.056, Z * s)
            elif vkey == "overSquat":
                elbow(s, a + ray(8) * 0.611, Y, Y)
            elif vkey == "suitSquat":
                w = a + vec(0.01, -0.602, 0.114 * s)
                elbow(s, w, -X)
                db(w, X)
            elif vkey == "rackSquat":
                w = a + vec(0.18, 0.062, s * 0.057)
                elbow(s, w, -Y)
                db(w, X)
            elif key in ("backSquat", "squatMachine"):
                b = p + u * 0.566 - cross(u, side) * 0.066
                if s == -1 and key == "backSquat":
                    barbell(b)
                    for j in S:
                        r = vec(-0.35, 0, j * 0.534)
                        box(r, r + Y * 1.67, 0.024, rubber)
                        box(
                            r + Y * 0.875 - X * 0.14,
                            r + Y * 0.875 + X * 0.59,
                            0.022,
                            steel,
                        )
                elbow(s, b + Z * s * 0.387, -Y - cross(u, side) * 0.4)
            elif key == "goblet":
                b = p + u * 0.395 + cross(u, side) * 0.218
                if s == -1:
                    db(b, Y)
                elbow(s, b + Y * 0.059 + Z * s * 0.065, -Y)
            else:
                w = a + ray(148 - 58 * q) * 0.605
                elbow(s, w, -Y - X * 0.08, ray(148 - 58 * q))
    elif key in (
        "split",
        "dbSplit",
        "splitSlow",
        "reverse",
        "dbReverse",
        "forwardLunge",
    ):
        stepping = key in ("reverse", "dbReverse", "forwardLunge")
        sup = key in ("split", "splitSlow") and vkey != "freeSplit"
        yaw = 20
        front = sideNow if stepping else 1
        f = blend(t / 0.27) if t < 0.5 else blend((1 - t) / 0.27)
        step = f if stepping else 1
        dip = blend((t - 0.16) / 0.34) if t <= 0.5 else blend((0.84 - t) / 0.34)
        if not stepping:
            dip = q
        u = ray(8 + 6 * dip)
        p = vec(-step * 0.283, 0.955 - step * 0.062 - dip * 0.328)
        shift = 0.704 * step if key == "forwardLunge" else 0
        p += X * shift
        for s in S:
            back = s != front
            a = vec(
                -0.704 * step if back else 0,
                0.09 + (0.125 * step if back else 0),
                s * 0.121,
            )
            a += X * shift
            if (back and key in ("reverse", "dbReverse")) or (
                not back and key == "forwardLunge"
            ):
                a += Y * 0.058 * sin(pi * step)
            foot = ray(90 + step * 68) if back else X
            legs[s] = (
                knee(p + Z * 0.093 * s, a),
                a,
                foot,
                ray(68 * step) if back else Y,
            )
            if sup and s == -1:
                box(vec(0.31, 0.0, -0.36), vec(0.31, 1.195, -0.36), 0.03)
                elbow(s, vec(0.31, 1.12, -0.36), -Y)
            elif vkey in ("gobletSplit", "gobletReverse"):
                if s == 1:
                    goblet()
            elif key in ("dbSplit", "dbReverse") or vkey == "dbForward":
                hanging(s, True)
            else:
                elbow(s, shoulder(s) + vec(0.238, -0.10, -s * 0.13), -Y)
    elif key in ("hinge", "rdl", "deadlift", "reverseFly", "dbRow"):
        if key in ("reverseFly", "dbRow"):
            qlean = 0.915
        else:
            qlean = q
        deep = key == "deadlift"
        p = vec(-0.043 - 0.235 * qlean, 0.955 - (0.358 if deep else 0.145) * qlean)
        u = ray(4 + (58 if deep else 63) * qlean)
        stand(0.147)
        if vkey in ("oneRdl", "balanceHinge"):
            h = p - Z * 0.093
            d = ray(186 + 63 * q)
            legs[-1] = (h + d * 0.437, h + d * 0.86, ray(96 + 63 * q), ray(6 + 63 * q))
        if key == "reverseFly":
            yaw = -40
            el = 26
        if key == "dbRow":
            bench(vec(0.165, 0.585, -0.336), vec(0.725, 0.585, -0.336), 0.135)
            yaw = 11
        for s in S:
            a = shoulder(s)
            if key == "dbRow" and s == -1:
                elbow(s, vec(0.385, 0.667, -0.318), -X, X)
            elif key == "dbRow":
                hand = a + vec(-0.24 * q, -0.61 + 0.36 * q, 0.106)
                elbow(s, hand, -X + Z * 0.32)
                db(hand, X)
            elif key == "reverseFly":
                v = rad(8 + 74 * q)
                hand = a + vec(-0.03, -0.603 * cos(v), s * 0.603 * sin(v))
                elbow(s, hand, -X)
                db(hand, X)
            elif vkey == "goodMorning":
                elbow(s, a + u * 0.185 - cross(u, side) * 0.067 - Z * s * 0.056, Z * s)
            elif vkey == "dbGood":
                if s == 1:
                    goblet()
            elif key == "hinge":
                elbow(s, p + vec(0.037, 0.045, 0.202 * s), -X)
            elif key == "rdl":
                hand = vec(0.150, 0.869 - 0.459 * q, 0.246 * s)
                elbow(s, hand, -X)
                if vkey == "barRdl":
                    if s == 1:
                        barbell(hand - Z * hand[2], 0.143)
                else:
                    db(hand, Z)
            else:
                hand = vec(0.143, 0.863 - 0.626 * q, 0.266 * s)
                elbow(s, hand, -X)
                if s == -1:
                    barbell(hand - Z * hand[2], 0.225)
    elif key in ("calf", "dbCalf", "singleCalf"):
        yaw = 10
        el = 6
        foot = ray(90 + 31 * q)
        normal = ray(31 * q)
        a = X * 0.18 + Y * 0.03 + normal * 0.055 - foot * 0.18
        p = a + Y * 0.862
        if vkey == "bendCalf":
            p -= Y * 0.082 + X * 0.119
            u = ray(13)
        if vkey != "freeCalf":
            box(vec(0.417, 0, -0.36), vec(0.417, 1.328, -0.36), 0.027)
        for s in S:
            ankle = a + Z * s * 0.113
            legs[s] = (knee(p + Z * 0.093 * s, ankle), ankle, foot, normal)
            if key == "singleCalf" and s == -1:
                k = p + vec(0.086, -0.423, -0.112)
                legs[s] = (k, k + vec(-0.245, -0.359, 0), ray(126), ray(36))
            if vkey == "freeCalf":
                hanging(s)
            elif s == -1:
                elbow(s, vec(0.417, 1.271, -0.36), -Y)
            else:
                hanging(s, key == "dbCalf" or vkey == "dbSingleCalf")
    elif key in (
        "push",
        "wall",
        "knees",
        "incline",
        "pause",
        "slow",
        "offset",
        "plank",
        "pike",
    ):
        yaw = 17
        el = 12
        if vkey == "handRelease":
            q = min(1, 1.13 * q)
        wall = key == "wall"
        knees = key == "knees"
        fixed = key == "plank"
        if key == "offset":
            yaw = 57
            el = 26
        if fixed:
            q = 0.84 - 0.019 * q
        heel = vec(0, 0.208)
        if wall:
            heel = Y * 0.09
        base = vec(0.47, 0.06) if knees else heel
        length = 0.955 if knees else 1.392
        if wall:
            if vkey == "wallNarrow":
                yaw = -23
            angle = 14 + 14 * q
            wallX = length * sin(rad(14)) + 0.644
            box(vec(wallX + 0.017, 0), vec(wallX + 0.017, 1.89), 0.016, equip, 0.476)
        else:
            high = 0.577 if key == "incline" else 0
            angle = math.degrees(
                math.acos(
                    (high + 0.662 - base[1] - (0.41 * q if not fixed else 0.365 * q))
                    / length
                )
            )
        if key == "incline":
            # Tilt the whole plank around the toes. Fixed wrists, elbows behind
            # the shoulder line, with clearance above the edge of the bench.
            angle = math.degrees(math.acos((1.201 - 0.326 * q - base[1]) / length))
            yaw, el = 20, 15
        u = ray(angle)
        p = base + u * (length - 0.515)
        edge = (
            base
            + ray(
                14
                if wall
                else math.degrees(math.acos((high + 0.662 - base[1]) / length))
            )
            * length
        )
        if key == "incline":
            bench(vec(1.075, 0.533), vec(1.51, 0.533), 0.414)
        if key == "pike":
            yaw = 16
            el = 8
            p = vec(0.42 + 0.125 * q, 0.947 - 0.084 * q)
            u = ray(130 + 9 * q)
        for s in S:
            a = heel + Z * s * 0.118
            if knees:
                a = vec(0.055, 0.204, 0.125 * s)
            if vkey == "legPush" and s == 1:
                a = p - ray(angle + 9) * 0.876 + Z * 0.118
            if key == "offset":
                p = p + Z * 0.084 * sideNow * q if s == -1 else p
            k = knee(p + Z * 0.093 * s, a, -X - Y * 0.1)
            if knees:
                k = base + Z * 0.103 * s
            tilt = 90 if wall else 151 if key == "pike" else 157
            legs[s] = (k, a, *foot_frame(tilt))
            w = vec(
                edge[0] + 0.052, high + 0.034 if not wall else edge[1] - 0.065, 0.27 * s
            )
            if wall:
                w[0] = wallX - 0.033
            if key == "offset":
                w[2] = 0.395 * s
            if key == "pike":
                w = vec(1.025, 0.034, 0.273 * s)
            if key == "incline":
                w = vec(1.165, 0.611, s * 0.247)
                if vkey == "inclineClose":
                    w[2] = 0.136 * s
                if vkey == "inclineWide":
                    w[2] = 0.346 * s
                elbow(
                    s,
                    w,
                    -X + Y * 0.25 + Z * s * (0.18 if vkey == "inclineClose" else 0.52),
                    X,
                )
            elif fixed:
                e = vec(1.387, 0.046, 0.19 * s)
                arms[s] = (e, e + X * 0.30, X)
            else:
                if vkey in ["widePress", "wideKnees", "wallWide"]:
                    w[2] = s * 0.365
                    yaw, el = (-39, 19) if wall else (44, 25)
                if vkey in ["wallNarrow", "closeKnees"]:
                    w[2] = s * 0.135
                if vkey == "handRelease":
                    w[1] += 0.050 * blend((0.115 - abs(t - 0.5)) / 0.105)
                elbow(
                    s,
                    w,
                    (
                        -X + Y * 0.17 + Z * s * 0.065
                        if vkey == "closeKnees"
                        else -Y
                        - X
                        + Z
                        * (
                            0.12
                            if abs(w[2]) < 0.16
                            else 0.78
                            if vkey == "wideKnees"
                            else 0.41
                        )
                        * s
                    ),
                    Y if wall else X,
                )
    elif key in (
        "bridge",
        "ham",
        "dbBridge",
        "oneBridge",
        "hipThrust",
        "walkout",
        "elbowRow",
        "deadbug",
        "bench",
        "floor",
        "pausePress",
        "inclineBench",
        "barBench",
    ):
        yaw = 22
        el = 13
        press = key in ("floor", "pausePress", "inclineBench", "bench", "barBench")
        pad = 0.438 if key in ("inclineBench", "bench", "barBench") else 0
        if press or key == "deadbug":
            u = ray(-90 + (28 if key == "inclineBench" else 0))
            p = Y * (pad + 0.135)
            if pad:
                bench(-X * 0.0 + Y * (pad - 0.044), u * 0.865 + Y * (pad - 0.044))
            if pad:
                bench(Y * (pad - 0.044), X * 0.206 + Y * (pad - 0.044))
            if key == "deadbug":
                yaw = 29
                el = 17
            for s in S:
                if key == "deadbug":
                    l = q if s == sideNow and vkey != "armBug" else 0
                    k = p + ray(l * 78) * 0.439 + Z * 0.10 * s
                    legs[s] = (k, k + ray(90 + 5 * l) * 0.44, *foot_frame(9 + 5 * l))
                    w = (
                        shoulder(s)
                        + ray(-76 * (q if s != sideNow and vkey != "legBug" else 0))
                        * 0.61
                    )
                    elbow(s, w, X, unit(w - shoulder(s)))
                else:
                    a = vec(0.584 if pad else 0.65, 0.09, s * 0.185)
                    legs[s] = (knee(p + Z * s * 0.093, a, Y), a, X, Y)
                    if vkey in ("flatFly", "floorFly", "inclineFly"):
                        yaw, el = 52, 32
                        v = rad(6 + (72 if pad else 63) * q)
                        z = Z * s
                        w = (
                            shoulder(s)
                            + Y * (0.59 * cos(v))
                            + z * (0.59 * sin(v))
                            + X * 0.074
                        )
                        elbow(s, w, z - Y * 0.6 + X * 0.55)
                        db(w, X)
                        continue
                    if vkey == "singleFloor" and s < 0:
                        e = shoulder(s) + vec(0.262, -0.086, -0.139)
                        arms[s] = (e, e + vec(0.300, -0.013, -0.048), X)
                        continue
                    r = 0 if vkey in ("altFloor", "altBench") and s != sideNow else q
                    w = shoulder(s) + vec(
                        0.052 + 0.101 * r,
                        0.614 - (0.278 if not pad else 0.347) * r,
                        s * (0.05 + 0.237 * r),
                    )
                    if key == "barBench":
                        w[2] = (0.209 if vkey == "closeBar" else 0.355) * s
                        w[1] = pad + 0.737 - 0.436 * q
                    if vkey in ("neutralFloor", "neutralBench", "closeBar"):
                        if vkey != "closeBar":
                            w[2] = s * (0.20 + 0.09 * q)
                        elbow(s, w, Z * s * 0.32 + X - Y * 0.1)
                    else:
                        elbow(s, w, Z * s * 0.94 + X * 0.61 - Y * 0.1)
                    if key == "barBench":
                        if s == 1:
                            barbell(w - Z * w[2], 0.148)
                            for j in S:
                                rack = vec(-0.763, 0, j * 0.567)
                                box(rack, rack + 1.27 * Y, 0.023, rubber)
                                box(
                                    rack + 0.693 * Y,
                                    rack + 0.693 * Y + X * 0.651,
                                    0.02,
                                    steel,
                                )
                    else:
                        db(w, X if vkey in ("neutralFloor", "neutralBench") else Z)
        else:
            thrust = key == "hipThrust"
            if thrust:
                bench(vec(-0.91, 0.368), vec(-0.406, 0.368))
            if vkey == "pulseBridge":
                q = 0.64 + 0.36 * q
            sh = vec(-0.487, 0.143 + (0.382 if thrust else 0))
            rot = 27 - 27 * q if thrust else -29 * q
            if key == "walkout":
                rot = -22
            if key == "elbowRow":
                rot = 11 * q
                sh += Y * 0.097 * q
            u = ray(-90 + rot)
            p = sh - u * 0.515
            for s in S:
                a = vec(
                    0.413 if thrust else 0.618 if key == "ham" else 0.476,
                    0.09,
                    s * 0.133,
                )
                if key == "walkout":
                    # Two separate heel steps out and two back for each side.
                    for j in range(4):
                        progress = clamp(phase * 8 - j * 2 - (1 if s < 0 else 0))
                        a += X * (0.117 if j < 2 else -0.117) * blend(
                            progress
                        ) + Y * 0.04 * sin(pi * progress)
                k = knee(p + Z * 0.093 * s, a, Y)
                if vkey in ("frogBridge", "dbFrog"):
                    yaw, el = 53, 28
                    a = vec(0.407, 0.096, 0.046 * s)
                    k = knee(p + Z * 0.093 * s, a, Y * 0.53 + Z * s)
                elif vkey in ("sideBridge", "staggerBridge", "longBridge"):
                    if vkey == "sideBridge":
                        a[2] = 0.271 * s
                        yaw = 59
                    if vkey == "longBridge":
                        a[0] = 0.723
                    if vkey == "staggerBridge" and s < 0:
                        a[0] = 0.663
                    k = knee(p + Z * 0.093 * s, a, Y + Z * s * 0.14)
                if (
                    key == "oneBridge"
                    or vkey in ("dbOneBridge", "oneThrust", "heelSingle")
                ) and s == 1:
                    k = p + vec(0.357, 0.244, 0.106)
                    a = k + vec(0.373, 0.23, 0.014)
                toe = ray(65) if key in ("ham", "walkout") else X
                if vkey in ("frogBridge", "dbFrog"):
                    toe = unit(X + Z * 0.52 * s)
                normal = ray(-25) if key in ("ham", "walkout") else Y
                if vkey == "sideBridge":
                    toe = unit(X + Z * s * 0.23)
                if (
                    key == "oneBridge"
                    or vkey in ("dbOneBridge", "oneThrust", "heelSingle")
                ) and s == 1:
                    toe, normal = free_foot(k, a, 10)
                legs[s] = (k, a, toe, normal)
                if key == "elbowRow":
                    dy = sh[1] - 0.049
                    e = sh + vec(sqrt(0.311**2 - dy**2 - 0.075**2), -dy, s * 0.260)
                    arms[s] = (e, e + Y * 0.304, None)
                elif vkey in ("freeThrust", "oneThrust"):
                    elbow(
                        s,
                        shoulder(s) + cross(u, side) * 0.193 - u * 0.14 - Z * s * 0.135,
                        Z * s,
                    )
                elif thrust or key == "dbBridge":
                    elbow(
                        s,
                        p
                        + vec(
                            -0.064,
                            0.28 if key == "dbBridge" or vkey == "dbThrust" else 0.255,
                            0.116 * s,
                        ),
                        -Y + Z * s * 0.31,
                    )
                else:
                    e = sh + vec(0.292, -0.089, s * 0.244)
                    arms[s] = (e, e + X * 0.294, X)
            if key == "dbBridge" or vkey == "dbThrust":
                db(p + Y * 0.17)
            if thrust and vkey not in ("freeThrust", "dbThrust", "oneThrust"):
                bar(p + Y * 0.164 - Z * 0.303, p + Y * 0.164 + Z * 0.303, 0.06, rubber)
                box(vec(-0.455, 0.027, -0.3), p + Y * 0.164 - Z * 0.30, 0.023)
                box(-X * 0.798, -X * 0.004, 0.045, equip, 0.32)
    elif key in ("bird", "reach", "prone"):
        u = X
        p = Y * (0.50 if key == "bird" else 0.149)
        if key == "bird":
            u = ray(76)
        yaw, el = (24, 14) if key == "bird" else (6, 61 if key == "reach" else 46)
        for s in S:
            sh = shoulder(s)
            hip = p + Z * s * 0.096
            if key == "bird":
                j = q if s == sideNow and vkey != "birdArm" else 0
                k = hip + ray(180 + 90 * j) * 0.439
                a = k + ray(289 - 19 * j) * 0.438
                legs[s] = (k, a, *foot_frame(192 + 26 * j))
                l = q if s != sideNow and vkey != "birdLeg" else 0
                d = ray(180 - 90 * l)
                elbow(s, sh + d * (0.57 + 0.05 * l), -X - Y * 0.08, X)
            else:
                a = hip - X * 0.864 + Y * 0.033
                k = knee(hip, a, -Y)
                legs[s] = (k, a, *free_foot(k, a, -39))
                if key == "prone":
                    e = sh + vec(-0.157, -0.093 + 0.168 * q, s * 0.264)
                    w = e + vec(0.291, -0.009 + 0.028 * q, 0.098 * s)
                    arms[s] = (e, w, X)
                else:
                    w = sh + vec(
                        0.594
                        - 0.418 * (0 if vkey == "oneReach" and s != sideNow else q),
                        0.003,
                        0.144 * s,
                    )
                    elbow(s, w, -X * 0.9 + Z * s * 0.8, X)
    elif key in ("sidePlank", "hipAbduction"):
        yaw, el = -12, 13
        raised = key == "sidePlank"
        theta = rad(17 + 0.41 * q if raised else 0)
        u = -X * cos(theta) + Y * sin(theta)
        side = X * sin(theta) + Y * cos(theta)
        p = vec(0, 0.387 + 0.004 * q if raised else 0.212)
        for s in S:
            d = rad((43 * q if not raised else 0) - 5 if s == 1 else 0)
            direction = -u * cos(d) + side * sin(d)
            base = p + side * s * 0.095
            a = base + direction * 0.876
            legs[s] = (avg(base, a), a, Z, -direction)
            if s == 1:
                elbow(s, p + Y * 0.2 + Z * 0.077, Z * 0.6 + Y)
            elif raised:
                e = vec(shoulder(s)[0], 0.047)
                arms[s] = (e, e + 0.302 * Z, Z)
            else:
                elbow(s, shoulder(s) + vec(-0.604, 0.032, 0.035), Z, -X)
    elif key in (
        "lateral",
        "ohp",
        "curl",
        "overhead",
        "fly",
        "triceps",
        "slide",
        "pullup",
        "towel",
        "selfCurl",
    ):
        yaw, el = 63, 8
        if key in ("towel", "selfCurl"):
            yaw, el = 37, 19
        if key in ("curl", "overhead", "triceps"):
            yaw = 23
        if key == "slide":
            box(vec(-0.158, 0), vec(-0.158, 2.31), 0.02, equip, 0.865)
            yaw = 78
        if key == "pullup":
            if vkey == "scapPull":
                q *= 0.065
            p = Y * (1.067 + 0.633 * q) - X * (0.09 + 0.073 * q)
            u = ray(-4 * q)
            if vkey == "scapPull":
                # Scapular depression lifts the torso while straight arms stay on the bar.
                p = vec(-0.065, 1.039 + 0.633 * q)
                u = Y
                shoulderLift = Y * (0.004 - 0.633 * q)
            bar(vec(0, 2.171, -0.665), vec(0, 2.171, 0.665), 0.022)
            yaw = 48
        if key == "towel":
            p = Y * 0.562
            seat()
        elif key == "pullup":
            for s in S:
                k = p + vec(0.013, -0.438, s * 0.104)
                legs[s] = (k, k + vec(-0.156, -0.408, 0), ray(125), ray(35))
        else:
            stand()
        for s in S:
            a = shoulder(s)
            z = Z * s
            if key == "lateral":
                v = rad(7 + 82 * q)
                w = a - Y * 0.607 * cos(v) + z * 0.597 * sin(v) + X * 0.102 * sin(v)
                elbow(s, w, -X)
                db(w, X)
            elif key in ("ohp", "slide"):
                v = rad(
                    (78 if key == "slide" else 57) + (89 if key == "slide" else 113) * q
                )
                e = (
                    a
                    - Y * 0.308 * cos(v)
                    + z * 0.303 * sin(v)
                    + X * (-0.090 if key == "slide" else 0.086)
                )
                w = e + Y * 0.302 - z * (0.008 + 0.032 * q)
                if key == "slide":
                    w[0] = -0.113
                arms[s] = (e, w, Y if key == "slide" else None)
                if key == "ohp":
                    db(w, X)
            elif key in ("curl", "triceps"):
                e = a + vec(0.045, -0.304, 0.05 * s)
                w = e + ray(68 + 105 * q if key == "triceps" else 168 - 134 * q) * 0.304
                arms[s] = (e, w, None)
                if key == "curl":
                    db(w, ray(78 - 134 * q))
                if key == "triceps" and s == 1:
                    b = w - Z * w[2]
                    bar(b - Z * 0.31, b + Z * 0.31)
                    box(X * 0.552, vec(0.552, 2.01), 0.037, equip, 0.072)
                    bar(b, vec(0.537, 1.993), 0.008, silver)
            elif key == "selfCurl":
                e = shoulder(1) + vec(0.043, -0.305, 0.007)
                w = e + ray(138 - 108 * q) * 0.284 - Z * 0.119
                if s == 1:
                    arms[s] = (e, w, None)
                else:
                    elbow(s, w + Y * 0.046 - Z * 0.087, -Y - Z * 0.26)
            elif key == "towel":
                # The opposite hand resists at the working wrist.
                w = p + vec(0.545 - 0.30 * q, 0.341, 0.040)
                if s == 1:
                    elbow(s, w, -Y - X + Z * 0.36)
                else:
                    elbow(s, w - X * 0.040 - Z * 0.044, -Y - Z * 0.85)
            elif key == "overhead":
                e = a + vec(0.008, 0.305, -s * 0.038)
                w = e + ray(-132 + 127 * q) * 0.297 - z * 0.085
                arms[s] = (e, w, None)
                if s == 1:
                    db(w - Z * w[2] - Y * 0.058, Y)
            elif key == "fly":
                if vkey in ("oneFly", "highFly", "lowFly"):
                    if vkey == "oneFly" and s < 0:
                        hanging(s)
                        continue
                    v = rad(12 + (78 if vkey == "oneFly" else 86) * q)
                    direction = {"oneFly": 0, "highFly": 1, "lowFly": -1}[vkey]
                    w = (
                        a
                        + unit(
                            z * cos(v)
                            + X * sin(v)
                            + Y * (direction * (0.27 - 0.78 * q) - 0.08)
                        )
                        * 0.575
                    )
                    elbow(s, w, -X - Y + z)
                    c = z * 1.03 - X * 0.40
                    box(c, c + Y * 2.05, 0.035, equip)
                    bar(
                        c + Y * {1: 1.98, 0: 1.39, -1: 0.1}[direction], w, 0.008, silver
                    )
                    bar(w - Y * 0.075, w + Y * 0.075)
                    continue
                v = rad(3 + 99 * q)
                w = a + z * 0.592 * cos(v) + X * 0.592 * sin(v) - Y * 0.098
                elbow(s, w, -X - Y + z)
                c = z * 0.965 - X * 0.514
                box(c, c + Y * 1.86, 0.039, equip)
                bar(c + Y * 1.51, w, 0.008, silver)
                bar(w - Y * 0.079, w + Y * 0.079)
            elif key == "pullup":
                if vkey == "scapPull":
                    w = vec(0, 2.171, s * 0.23)
                    arms[s] = (avg(a, w), w, None)
                    continue
                elbow(
                    s,
                    vec(0, 2.171, s * (0.155 if vkey == "narrowPull" else 0.303)),
                    (
                        X - Y * 0.8 + z * 0.22
                        if vkey == "narrowPull"
                        else -X * 0.55 - Y + z * 0.66
                    ),
                )
    elif key in ("leg", "ext", "legCurl", "chest", "row", "pulldown"):
        p = Y * 0.57
        if key == "leg":
            p += Y * 0.069
            u = ray(-26)
            yaw = 22
            bench(vec(-0.022, 0.512), vec(0.249, 0.512))
            box(p - X * 0.141 - Y * 0.104, p - X * 0.141 + u * 0.614, 0.035, equip, 0.2)
            box(vec(0.308, 0.105, -0.393), vec(1.111, 0.776, -0.393), 0.027)
            box(X * 0.82, X * 0.83 + Y * 0.541, 0.027, equip, 0.124)
            for s in S:
                a = p + vec(0.796 - 0.282 * q, 0.32 - 0.203 * q, 0.168 * s)
                d, normal = foot_frame(17)
                if s == 1:
                    base = a - Z * a[2] - normal * 0.115
                    box(base - d * 0.244, base + d * 0.244, 0.026, rubber, 0.313)
                    bar(base - Z * 0.314, base - Z * 0.393 - Y * 0.359, 0.024)
                legs[s] = (knee(p + Z * s * 0.093, a, Y), a, d, normal)
                elbow(s, p + vec(0.135, -0.04, 0.234 * s), -X)
        elif key in ("ext", "legCurl"):
            seat()
            yaw = 21
            for s in S:
                k = legs[s][0]
                if vkey == "oneLegCurl" and s == -1:
                    elbow(s, p + vec(0.156, -0.035, -0.251), -X)
                    continue
                d = ray(175 - 81 * q if key == "ext" else 94 + 82 * q)
                a = k + d * 0.436
                legs[s] = (k, a, ray(85 - 81 * q if key == "ext" else 4 + 82 * q), -d)
                elbow(s, p + vec(0.156, -0.035, 0.251 * s), -X)
                if s == 1:
                    b = (
                        k
                        + d * 0.357
                        + ray(85 - 81 * q if key == "ext" else 184 + 82 * q) * 0.103
                        - Z * k[2]
                    )
                    bar(
                        b - Z * (0.0 if vkey == "oneLegCurl" else 0.34),
                        b + Z * 0.34,
                        0.056,
                        equip,
                    )
                    pivot = k + Z * (0.25 if vkey == "oneLegCurl" else -0.454)
                    bar(b + Z * (0.34 if vkey == "oneLegCurl" else -0.34), pivot, 0.022)
                    box(pivot, pivot - Y * k[1], 0.024)
                    if key == "legCurl":
                        bar(
                            vec(0.32, 0.625, -0.244),
                            vec(0.32, 0.625, 0.244),
                            0.06,
                            equip,
                        )
        else:
            if key == "row":
                bench(vec(-0.215, 0.408), vec(0.318, 0.408))
                box(X * 0.862, vec(0.862, 0.986), 0.037, equip, 0.057)
                box(vec(0.736, 0.085), vec(0.978, 0.327), 0.03, rubber, 0.248)
                yaw = 23
            else:
                seat()
            if key == "pulldown":
                bar(vec(0.304, 0.632, -0.27), vec(0.304, 0.632, 0.27), 0.063, equip)
                box(X * 0.679, vec(0.679, 1.968), 0.026, steel)
                box(vec(0.679, 1.96), vec(0.201, 1.96), 0.038)
                yaw = 49
            for s in S:
                if key == "row":
                    a = vec(0.775, 0.253, 0.131 * s)
                    legs[s] = (knee(p + Z * s * 0.093, a, Y), a, ray(45), ray(-45))
                    w = p + vec(0.574 - 0.387 * q, 0.31, 0.124 * s)
                    if vkey == "oneCableRow" and s < 0:
                        elbow(s, p + vec(0.26, 0.126, -0.145), -X)
                        continue
                    if vkey == "wideCableRow":
                        w[2] = s * 0.343
                    elbow(
                        s, w, -X - Y + Z * s * (0.81 if vkey == "wideCableRow" else 0)
                    )
                    if vkey == "oneCableRow":
                        bar(w, vec(0.832, 0.826), 0.009, silver)
                        bar(w - Y * 0.067, w + Y * 0.067)
                    elif s == 1:
                        b = w - Z * w[2]
                        bar(
                            b - Z * (0.41 if vkey == "wideCableRow" else 0.17),
                            b + Z * (0.41 if vkey == "wideCableRow" else 0.17),
                        )
                        bar(b, vec(0.832, 0.826), 0.01, silver)
                elif key == "pulldown":
                    w = p + vec(0.166 + 0.037 * q, 1.096 - 0.657 * q, 0.308 * s)
                    if vkey == "oneLat" and s < 0:
                        elbow(s, p + vec(0.26, 0.119, -0.147), -X)
                        continue
                    if vkey == "narrowLat":
                        w[2] = s * 0.125
                        w[0] += 0.076 * sin(pi * q)
                    elbow(
                        s,
                        w,
                        (
                            X * (1 - 0.9 * q) - Y + Z * s * 0.16
                            if vkey == "narrowLat"
                            else -X * 0.41 - Y + Z * s * 0.85
                        ),
                    )
                    if vkey == "oneLat":
                        bar(w, vec(0.201, 1.937), 0.009, silver)
                        bar(w - Z * 0.067, w + Z * 0.067)
                    elif s == 1:
                        b = w - Z * w[2]
                        bar(b - Z * 0.451, b + Z * 0.451)
                        bar(b, vec(0.201, 1.937), 0.009, silver)
                else:
                    w = p + vec(
                        0.174 + 0.43 * (0 if vkey == "singleMachine" and s < 0 else q),
                        0.438,
                        s * 0.305,
                    )
                    elbow(s, w, -X - Y + Z * s * 0.61)
                    top = p + vec(-0.049, 1.01, s * 0.372)
                    box(top, top - Y * 1.512, 0.017, rubber)
                    bar(top, w + Y * 0.109, 0.021)
                    bar(w + Y * 0.109, w - Y * 0.088, 0.018, silver)
    elif key in (
        "crunch",
        "tabletopCrunch",
        "reverseCrunch",
        "bicycle",
        "heelTap",
        "hollow",
        "dbCrunch",
        "squeeze",
        "pullover",
        "bridgeMarch",
    ):
        yaw, el = 21, 11
        p = Y * 0.147
        u = -X
        if key in ("crunch", "dbCrunch", "tabletopCrunch", "bicycle", "hollow"):
            lift = (
                q
                if key not in ("hollow", "bicycle")
                else (0.54 + 0.032 * q if key == "hollow" else 0.51 + 0.44 * q)
            )
            spine = -X
            u = ray(-90 + lift * 30)
            look = ray(-90 + lift * 41)
            if key == "bicycle":
                yaw, el = 37, 31
                twist = rad(29 * q * sideNow)
                side = Z * cos(twist) - cross(u, Z) * sin(twist)
        elif key == "reverseCrunch":
            # Shoulder blades stay grounded as the pelvis curls upward.
            u = ray(-90 - 10 * q)
            p = vec(-0.515, 0.147) - u * 0.515
        elif key == "bridgeMarch":
            u = ray(-117)
            p = vec(-0.515, 0.147) - u * 0.515
        for s in S:
            h = p + Z * s * 0.101
            z = Z * s
            sh = shoulder(s)
            a = vec(0.535, 0.09, s * 0.134)
            k = knee(h, a, Y)
            toe = X
            normal = Y
            if key in ("reverseCrunch", "tabletopCrunch", "heelTap"):
                r = (q if s == sideNow else 0) if key == "heelTap" else 0
                curl = q if key == "reverseCrunch" else 0
                k = h + ray(50 * r - 31 * curl) * 0.438
                a = k + ray(90 + 49 * r - 24 * curl) * 0.438
                toe, normal = free_foot(k, a, 13 + 29 * r)
            if key == "hollow":
                d = ray(72 + 1 * q)
                k = h + d * 0.437
                a = k + d * 0.437
                toe, normal = free_foot(k, a, 22)
            if key == "bicycle":
                ang = 28 + (1 if s == sideNow else -1) * -43 * q
                k = h + ray(ang) * 0.438
                a = k + ray(93 + (ang - 28) * 0.013) * 0.438
                toe, normal = free_foot(k, a, 15)
            if key == "bridgeMarch":
                a = vec(
                    0.50 - 0.168 * (q if s == sideNow else 0),
                    0.09 + 0.216 * (q if s == sideNow else 0),
                    s * 0.14,
                )
                k = knee(h, a, Y)
            legs[s] = (k, a, toe, normal)
            if key in ("crunch", "tabletopCrunch", "hollow"):
                w = sh + ray(82 - 9 * lift) * 0.61 + z * 0.027
                elbow(s, w, Y, unit(w - sh))
            elif key == "dbCrunch":
                center = sh - side * s * 0.185 - u * 0.14 + cross(u, side) * 0.207
                elbow(
                    s,
                    center + side * s * 0.202 - cross(u, side) * 0.046 - u * 0.033,
                    -u + side * s * 0.62,
                )
                if s == 1:
                    db(center, side)
            elif key == "bicycle":
                w = sh + u * 0.194 + cross(u, side) * 0.064 - side * 0.04 * s
                elbow(s, w, side * s * 0.82 + cross(u, side) * 0.69 - u * 0.18, u)
            elif key == "squeeze":
                w = sh + vec(0.085, 0.238 + 0.344 * q, -s * 0.103)
                elbow(s, w, X + 0.58 * z)
                db(w, X)
            elif key == "pullover":
                d = ray(3 - 75 * q)
                if vkey == "dbLatPull":
                    w = sh + d * 0.584
                    elbow(s, w, z - X * 0.2)
                    db(w, ray(93 - 75 * q))
                    continue
                c = p + u * 0.515 + d * 0.582
                elbow(s, c + 0.065 * z, z * 0.55 - X * 0.4 - Y * 0.28)
                if s == 1:
                    db(c - Y * 0.049, Y)
            else:
                e = sh + vec(0.29, -0.093, s * 0.068)
                arms[s] = (e, e + X * 0.3, X)
    elif key in (
        "shoulderTap",
        "mountain",
        "highPlank",
        "narrowPush",
        "staggerPush",
        "scapPush",
    ):
        pushing = key in ("narrowPush", "staggerPush")
        yaw, el = (
            (88, 9)
            if key == "shoulderTap"
            else (50, 24)
            if key in ("staggerPush", "narrowPush")
            else (21, 13)
        )
        if key == "scapPush":
            shoulderLift = Y * 0.074 * q
        h = 0.632 - (
            0.374 * q if pushing else 0.086 * q if key == "scapPush" else 0.004 * q
        )
        u = ray(math.degrees(math.acos((h - 0.205) / 1.39)))
        p = Y * 0.205 + u * 0.875
        if key == "shoulderTap":
            p -= Z * 0.045 * q * sideNow
        elif key == "mountain":
            p += Y * (0.040 * sin(pi * q) ** 2 + 0.033 * q)
        for s in S:
            z = Z * s
            hip = p + z * 0.093
            a = Y * 0.205 + z * (0.228 if key == "shoulderTap" else 0.117)
            k = avg(hip, a)
            if key == "mountain" and s == sideNow:
                # Rotate a constant-length thigh out of the same plank on both sides.
                start = math.degrees(math.atan2((a - hip)[0], (a - hip)[1])) % 360
                k = (
                    hip
                    + ray(start + (129 - start) * q) * 0.438
                    + (a - hip)[2] * Z * 0.5
                )
                dy = 0.205 + 0.015 * q - k[1]
                a = (
                    k
                    + Y * dy
                    - X * sqrt(max(0.001, 0.438**2 - dy**2))
                    + Z * (a - hip)[2] * 0.5
                )
                if q < 0.05:
                    k = avg(avg(hip, Y * 0.205 + z * 0.117), k, blend(q / 0.05))
                    a = avg(Y * 0.205 + z * 0.117, a, blend(q / 0.05))
            legs[s] = (k, a, ray(157), ray(67))
            w = vec(
                1.376 + (s * 0.113 if key == "staggerPush" else 0),
                0.035,
                s * (0.128 if key == "narrowPush" else 0.227),
            )
            if vkey == "diamond":
                w[2] = s * 0.056
                yaw, el = 55, 29
            if vkey == "plankReach" and s == sideNow:
                yaw = 38
                w = (
                    shoulder(s)
                    + ray(176 - 86 * q) * 0.602
                    + (w - shoulder(s) - ray(176) * 0.602) * (1 - q)
                )
            elif key == "shoulderTap" and s == sideNow:
                w = avg(w, shoulder(-s) - Y * 0.105 - X * 0.026 + z * 0.074, q)
            if key == "scapPush":
                w = vec(1.346, 0.035, 0.201 * s)
                e = avg(shoulder(s), w)
                arms[s] = (e, w, X)
            else:
                elbow(
                    s,
                    w,
                    (
                        -X * 0.5 - Y * 0.90 + z * 0.75
                        if key == "shoulderTap" and vkey != "plankReach"
                        else -X - Y * 0.24 + z * 0.24
                    ),
                    X,
                )
    elif key in ("bearHold", "kickback", "hydrant"):
        p = Y * (0.563 + 0.006 * q if key == "bearHold" else 0.50)
        u = ray(82 if key == "bearHold" else 76)
        yaw, el = (-39, 26) if key == "hydrant" else (22, 13)
        for s in S:
            h = p + Z * s * 0.1
            if vkey == "straightKick" and s == 1:
                k = h + ray(249 + 19 * q) * 0.438
                a = k + ray(252 + 19 * q) * 0.438
                foot = ray(166 + 25 * q)
            elif key == "kickback" and s == 1:
                k = h + ray(180 + 89 * q) * 0.438
                a = k + ray(289 + 68 * q) * 0.438
                foot = ray(192 + 77 * q)
            elif key == "hydrant" and s == 1:
                angle = rad(59 * q)
                k = h + vec(0, -cos(angle), sin(angle)) * 0.438
                a = k + ray(289 - 17 * q) * 0.438
                foot = ray(192 + 26 * q)
            else:
                k = h - Y * 0.439
                a = k + ray(281 if key == "bearHold" else 289) * 0.438
                foot = ray(164 if key == "bearHold" else 192)
            legs[s] = (k, a, foot, vec(-foot[1], foot[0]))
            elbow(s, vec(0.53, 0.035, 0.2 * s), -X, X)
    elif key in ("kneeSide", "clam"):
        raised = key == "kneeSide"
        theta = rad(21 + 0.55 * q if raised else 0)
        u = -X * cos(theta) + Y * sin(theta)
        side = X * sin(theta) + Y * cos(theta)
        p = vec(0, 0.36 + 0.005 * q if raised else 0.211)
        yaw, el = (158, 13) if raised else (145, 23)
        for s in S:
            h = p + side * s * 0.094
            if raised:
                k = h - u * 0.438 - side * (0.07 if s == 1 else 0)
                a = k + Z * 0.431
            else:
                a = p + vec(0.685, s * 0.062, 0.026)
                d = rad(53 * q if s == 1 else 0)
                k = knee(h, a, -Z * cos(d) + Y * sin(d))
            legs[s] = (k, a, -Z, X)
            if raised:
                legs[s] = (k, a, X, -Z)
            if s == 1:
                elbow(s, p + Y * 0.19 + Z * 0.072, Z + Y * 0.8)
            elif raised:
                e = vec(shoulder(s)[0], 0.049)
                arms[s] = (e, e - 0.306 * Z, -Z)
            else:
                elbow(s, shoulder(s) + vec(-0.602, 0.044, 0), Z, -X)
    elif key in ("swimmer", "proneY"):
        u = X
        p = Y * 0.146
        yaw, el = 8, 62 if key == "swimmer" else 31
        for s in S:
            h = p + Z * s * 0.097
            a = h - X * 0.864 + Y * 0.036
            k = knee(h, a, -Y)
            legs[s] = (k, a, *free_foot(k, a, -39))
            v = rad(165 - 141 * q if key == "swimmer" else 33)
            if vkey in ("proneT", "proneA", "proneI", "armSwim"):
                v = rad({"proneT": 90, "proneA": 154, "proneI": 3, "armSwim": 17}[vkey])
                yaw, el = 15, 36
            d = X * cos(v) + Z * s * sin(v)
            w = (
                shoulder(s)
                + d * 0.592
                + Y
                * (
                    -0.027
                    if key == "swimmer"
                    else -0.083
                    + 0.10 * (0 if vkey == "armSwim" and s != sideNow else q)
                )
            )
            elbow(s, w, -Y * 0.13 - X * sin(v) + Z * s * cos(v), d)
    elif key in ("sumo", "sumoDB", "sideLunge", "wallSit"):
        yaw, el = 61, 11
        spread = 0.282
        p = vec(-0.032 - 0.198 * q, 0.937 - 0.403 * q)
        u = ray(5 + 21 * q)
        if key == "sideLunge":
            yaw = 78
            spread = 0.539
            p = vec(-0.046 - 0.163 * q, 0.842 - 0.262 * q, 0.297 * sideNow * q)
            u = ray(4 + 28 * q)
        if key == "wallSit":
            yaw = 28
            spread = 0.16
            p = vec(-0.394, 0.59 + 0.006 * q)
            u = Y
            box(vec(-0.541, 0), vec(-0.541, 1.58), 0.024, equip, 0.39)
        for s in S:
            z = Z * s
            a = z * spread + Y * 0.09
            d = unit(X + z * (0.126 if key in ("wallSit", "sideLunge") else 0.44))
            k = knee(p + z * 0.093, a, d)
            legs[s] = (k, a, d, Y)
            if vkey == "gobletSide":
                if s == 1:
                    goblet()
            elif key == "sumoDB":
                b = p + X * (0.203 + 0.103 * q) - Y * 0.078
                if s == 1:
                    db(b, Y)
                elbow(s, b + Y * 0.071 + z * 0.059, -X + z * 0.8)
            else:
                elbow(s, shoulder(s) + vec(0.248, -0.104, -s * 0.153), -Y)
    elif key in ("suitcaseMarch", "cableBack"):
        if key == "suitcaseMarch":
            yaw = 53
        else:
            yaw = 18
            u = ray(9)
            box(X * 0.483, X * 0.483 + Y * 1.325, 0.032, steel, 0.071)
            bar(vec(0.483, 1.22, -0.29), vec(0.483, 1.22, 0.29))
        for s in S:
            z = Z * s
            h = p + z * 0.094
            a = vec(0, 0.09, 0.131 * s)
            k = knee(h, a, X)
            d = X
            if key == "suitcaseMarch":
                if s == sideNow:
                    a = avg(a, h + vec(0.419, -0.55, 0.037 * s), q)
                    k = knee(h, a, X)
                hanging(s, s == 1)
            else:
                if s == 1:
                    d = ray(94 + 25 * q)
                    k = h + ray(188 + 23 * q) * 0.439
                    a = k + ray(193 + 25 * q) * 0.438
                    bar(a, a + unit(k - a) * 0.09, 0.05, trim)
                    bar(a + Y * 0.035, vec(0.483, 0.105, 0.092), 0.008, silver)
                elbow(s, vec(0.483, 1.22, s * 0.209), -Y)
            legs[s] = (k, a, d, Y if key == "suitcaseMarch" else unit(k - a))
    elif key in ("bentRow", "kickTriceps", "barRow", "kickstand"):
        lean = q if key == "kickstand" else 0.86
        p = vec(-0.025 - 0.205 * lean, 0.956 - 0.128 * lean)
        u = ray(5 + 61 * lean)
        stand()
        yaw, el = 24, 14
        for s in S:
            z = Z * s
            sh = shoulder(s)
            if key == "kickstand":
                if s == -1:
                    a = vec(-0.279, 0.20, -0.138)
                    legs[s] = (knee(p - z * -0.093, a), a, ray(143), ray(53))
                w = vec(0.155, 0.864 - 0.435 * q, 0.252 * s)
                elbow(s, w, -X)
                if vkey == "barStance":
                    if s == 1:
                        barbell(w - Z * w[2], 0.15)
                else:
                    db(w, Z)
            elif key == "kickTriceps":
                e = sh - u * 0.291 + z * 0.077
                w = e + ray(176 + 62 * q) * 0.303
                arms[s] = (e, w, None)
                db(w, ray(86 + 62 * q))
            else:
                if vkey == "singleRow" and s < 0:
                    elbow(s, p + vec(0.20, -0.035, -0.195), -X)
                    continue
                r = 0 if vkey == "altRow" and s != sideNow else q
                w = sh + vec(-0.092 * r, -0.604 + 0.37 * r, 0.098 * s)
                if vkey in ("wideBarRow", "wideRow"):
                    w = sh + vec(0.018 * r, -0.573 + 0.34 * r, 0.186 * s)
                    elbow(s, w, -X + z * 1.24)
                    if key == "bentRow":
                        db(w, Z)
                    elif s == 1:
                        barbell(w - Z * w[2])
                    yaw, el = -32, 19
                    continue
                if vkey == "underRow":
                    w = sh + vec(-0.22 * q, -0.607 + 0.34 * q, 0.036 * s)
                elbow(s, w, -X + z * 0.23)
                if key == "bentRow":
                    db(w, X)
                elif s == 1:
                    barbell(w - Z * w[2], 0.147)
    elif key in (
        "wallTriceps",
        "frontRaise",
        "dbBiceps",
        "dbShrug",
        "pallof",
        "cableCurl",
        "facePull",
        "straightPull",
        "cableLateral",
        "pecDeck",
    ):
        stand()
        yaw, el = 32, 9
        if key == "wallTriceps":
            u = ray(11 + 11 * q)
            p = Y * 0.09 + u * 0.866
            stand()
            box(vec(0.813, 0), vec(0.813, 1.918), 0.021, equip, 0.454)
            yaw = -22
        if key == "straightPull":
            u = ray(18)
            p = vec(-0.137, 0.934)
            stand()
        if key == "pecDeck":
            p = Y * 0.575
            seat()
            yaw = 62
            box(vec(-0.368, 0.012), vec(-0.368, 1.719), 0.043, equip, 0.083)
            bar(vec(-0.368, 1.72, -0.26), vec(-0.368, 1.72, 0.26), 0.042)
        if key == "dbShrug":
            yaw = 61
            shoulderLift = Y * 0.062 * q
            if vkey == "oneShrug":
                side = unit(Z + Y * 0.15 * q)
                shoulderLift *= 0.5
            if vkey == "seatedShrug":
                p = Y * 0.57
                seat()
        if key in ("pallof", "cableLateral"):
            yaw = 45 if key == "pallof" else 72
            mast = -Z * 0.91 + X * 0.168
            box(mast, mast + Y * 1.58, 0.028, equip)
        if key in ("cableCurl", "straightPull", "facePull"):
            mast = X * 1.09
            cable = (
                mast
                + Y * {"cableCurl": 0.078, "straightPull": 2.15, "facePull": 1.59}[key]
            )
            box(mast, cable + Y * 0.19, 0.036, equip, 0.069)
        for s in S:
            z = Z * s
            sh = shoulder(s)
            if key == "wallTriceps":
                w = vec(0.755, 1.706, 0.17 * s)
                elbow(s, w, -Y, Y)
            elif key == "frontRaise":
                w = sh + ray(169 - 79 * q) * 0.612 + z * 0.033
                elbow(s, w, -Y - X)
                db(w, Z)
            elif key in ("dbBiceps", "cableCurl"):
                e = sh + vec(0.046, -0.303, 0.054 * s)
                w = e + ray(166 - 124 * q) * 0.309
                arms[s] = (e, w, None)
                if key == "dbBiceps":
                    turn = 0.5 * pi * blend(q / 0.68)
                    db(w, Z * sin(turn) + s * unit(cross(w - e, -Z)) * cos(turn))
                elif s == 1:
                    mid = w - Z * w[2]
                    bar(mid - Z * 0.334, mid + Z * 0.334)
                    bar(mid, cable, 0.008, silver)
            elif key == "dbShrug":
                if vkey == "barShrug":
                    w = sh + vec(0.184, -0.586, 0.094 * s)
                    elbow(s, w, -X)
                    if s == 1:
                        barbell(w - Z * w[2])
                elif vkey == "oneShrug" and s == -1:
                    elbow(s, p + vec(0.014, 0.09, -0.182), -X)
                else:
                    hanging(s, True)
            elif key == "pecDeck":
                v = rad(11 + 92 * q)
                w = sh + z * 0.588 * cos(v) + X * 0.588 * sin(v) - Y * 0.079
                elbow(s, w, -X - Y + z)
                b = w + Y * 0.71
                bar(vec(-0.368, 1.72, 0.21 * s), b, 0.026)
                bar(b, w - Y * 0.098, 0.02, silver)
            elif key == "pallof":
                w = vec(0.224 + 0.36 * q, 1.369, s * 0.043)
                elbow(s, w, -Y + z * 0.286)
                if s == -1:
                    bar(w - z * 0.083, w + z * 0.061, 0.017)
                    bar(w, mast + Y * 1.369, 0.008, silver)
            elif key == "cableLateral":
                if s == -1:
                    elbow(s, p + vec(0.061, 0.122, -0.197), -X + z * 0.78)
                else:
                    v = rad(-14 + 102 * q)
                    w = sh + vec(0.202, -0.56 * cos(v), 0.56 * sin(v))
                    elbow(s, w, -X + 0.66 * z)
                    bar(w, mast + Y * 0.088, 0.008, silver)
                    bar(w - X * 0.056, w + X * 0.056)
            elif key == "straightPull":
                if vkey == "oneStraight":
                    if s < 0:
                        elbow(s, p + vec(0.12, 0.11, -0.163), -X)
                    else:
                        w = sh + ray(65 + 98 * q) * 0.614 + z * 0.037
                        elbow(s, w, -X)
                        bar(w, cable, 0.009, silver)
                        bar(w - z * 0.072, w + z * 0.072)
                    continue
                w = sh + ray(65 + 98 * q) * 0.614 + z * 0.037
                elbow(s, w, -Y - X)
                if s == 1:
                    mid = w - Z * w[2]
                    bar(mid - Z * 0.32, mid + Z * 0.32)
                    bar(mid, cable, 0.008, silver)
            else:
                w = vec(0.585 - 0.474 * q, 1.492 + 0.116 * q, s * (0.105 + 0.149 * q))
                elbow(s, w, -X + z * 0.94 - Y * 0.21)
                mid = vec(0.833 - 0.439 * q, 1.536 + 0.066 * q)
                if s == 1:
                    bar(mid, cable, 0.009, silver)
                bar(mid, w, 0.018, rubber)
                oval(w + z * 0.05, 0.027, trim)
    elif key == "cableCrunch":
        p = Y * 0.507
        spine = ray(14)
        u = ray(23 + 36 * q)
        look = ray(30 + 39 * q)
        yaw = 18
        box(X * 1.078, X * 1.078 + Y * 1.855, 0.037, equip)
        apex = p + spine * 0.18 + u * 0.617
        top = apex + u * 0.083 + cross(u, Z) * 0.153
        bar(vec(1.071, 1.846), top, 0.009, silver)
        for s in S:
            k = p + vec(0.017, -0.437, 0.121 * s)
            a = k + vec(-0.414, 0.131, 0)
            legs[s] = (k, a, ray(175), ray(85))
            w = apex + Z * s * 0.141 - u * 0.088
            elbow(s, w, cross(u, Z) - u)
            bar(w, top, 0.015, rubber)
    elif key == "machineCalf":
        p = Y * 0.601
        bench(vec(-0.179, 0.438), vec(0.254, 0.438))
        yaw = 26
        box(vec(0.494, 0.048), vec(0.685, 0.048), 0.048, rubber, 0.232)
        d = ray(87 + 32 * q)
        normal = ray(-3 + 32 * q)
        for s in S:
            a = vec(0.602, 0.11, 0.134 * s) - d * 0.158 + normal * 0.077
            k = knee(p + Z * s * 0.098, a, X + Y)
            legs[s] = (k, a, d, normal)
            b = k + vec(-0.081, 0.097, -k[2])
            if s == 1:
                bar(b - Z * 0.25, b + Z * 0.25, 0.063, rubber)
                bar(vec(0.825, 0.06), b, 0.031)
            elbow(s, b + Y * 0.088 + Z * s * 0.11, -X + Z * s * 0.52)
    else:
        raise ValueError(key)
    person(p, u, legs, arms, side, look, spine, shoulderLift)
    return yaw, el


def camera(key):
    global bounds, framing
    framing = True
    bounds = []
    for i in range(17):
        yaw, el = scene(key, i / 16)
    eye = vec(sin(rad(yaw)) * cos(rad(el)), sin(rad(el)), cos(rad(yaw)) * cos(rad(el)))
    right = unit(cross(Y, eye))
    up = cross(eye, right)
    a = np.array(bounds) @ np.stack([right, up, eye]).T
    low = a.min(0)
    hi = a.max(0)
    mid = (hi + low) / 2
    center = mid[0] * right + mid[1] * up + mid[2] * eye
    scale = max((hi[0] - low[0]) * H / W, hi[1] - low[1]) * 0.565 + 0.025
    framing = False
    return eye, right, up, center, scale


def animate(key, preview):
    view = camera(key)
    alt = key in alternating or variants.get(key, key) in (
        "reverse",
        "bird",
        "deadbug",
        "walkout",
        "offset",
        "bridgeMarch",
        "shoulderTap",
        "mountain",
        "bicycle",
        "heelTap",
        "suitcaseMarch",
        "sideLunge",
        "forwardLunge",
        "dbReverse",
    )
    scene(
        key,
        (0.1875 if key == "jumpingJack" else 0.25 if key == "squatJump" else 0.125)
        if key in cardio
        else 0.213
        if alt
        else 0.39,
    )
    photo = render(view)
    thumb = cv2.resize(
        photo[:, :, ::-1],
        (256, 160) if preview else (480, 300),
        interpolation=cv2.INTER_AREA,
    )
    if preview:
        cv2.putText(
            thumb,
            key,
            (4, 16),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.43,
            (218, 222, 232),
            1,
            cv2.LINE_AA,
        )
        return thumb
    cv2.imwrite(str(out / (key + ".webp")), thumb, [cv2.IMWRITE_WEBP_QUALITY, 89])
    count = (
        144
        if alt
        else 120
        if key in ("slow", "splitSlow", "pause", "halfSquat")
        else 92
    )
    if key in cardio:
        count = (
            80 if key == "squatJump" else 48 if key in ("highKnees", "ropeHop") else 64
        )
    with av.open(
        str(out / (key + ".mp4")), "w", options={"movflags": "+faststart"}
    ) as movie:
        stream = movie.add_stream("libx264", rate=24)
        stream.width = W
        stream.height = H
        stream.pix_fmt = "yuv420p"
        stream.options = {"crf": "17", "preset": "veryfast", "threads": "3"}
        for i in range(count):
            scene(key, i / count)
            frame = av.VideoFrame.from_ndarray(render(view), format="rgb24")
            for packet in stream.encode(frame):
                movie.mux(packet)
        for packet in stream.encode():
            movie.mux(packet)


if __name__ == "__main__":
    out.mkdir(exist_ok=True)
    preview = "--preview" in sys.argv
    clips = [v for v in sys.argv[1:] if v != "--preview"] or IDs + cardio
    print(len(clips), flush=True)
    if preview:
        sheet = np.zeros((160 * ((len(clips) + 4) // 5), 1280, 3), np.uint8)
    for i, key in enumerate(clips):
        if not preview:
            print(i + 1, key, flush=True)
        pic = animate(key, preview)
        if preview:
            sheet[
                (i // 5) * 160 : (i // 5 + 1) * 160, i % 5 * 256 : i % 5 * 256 + 256
            ] = pic
    if preview:
        cv2.imwrite("../motion-preview.jpg", sheet)
