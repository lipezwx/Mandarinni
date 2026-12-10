// Mandarinni's mascot: the app icon as a real 3D figure, like a glossy vinyl toy.
// A clear-coated mandarin with a dimpled peel and a 1930s rubber-hose cartoon face (arched eyes, notched
// bean pupils on puffed cheeks, a hooked nose, a wide smile with flicked corners). Every part of the face
// is sculpted: the pupils and mouth are raised, bevelled shapes that hug the curve of the fruit, and each
// line is a tapered ink tube, so light and reflections roll across them as it turns.
//
// Motion is built on springs: the eyes lead and the head follows with a little overshoot, blinks snap
// shut and ease open, hops crouch before they jump and squash when they land, and the leaf trails behind.
// It reacts to everything you do: hover, pet it with slow cursor strokes, boop it (poke the leaf, a
// cheek or the face; poke too often and it gets grumpy), grab and stretch it (Mario 64 style), fling it,
// shake the cursor, come close, scroll, type, start, pause, skip, reset, open settings, finish a session,
// play music, take a break, or leave it alone long enough to yawn and doze off. In the last minute of a
// focus session it gets excited. Its brows tilt, its smile can bend all the way into a frown, and its
// eyes close into a lid line when it blinks.
// THREE is injected so web (CDN) and desktop (node_modules) can load it from different places.
//
// Performance: the stretch runs on the GPU (vertex shader, with exact normals), the face is plain meshes
// switched on and off (no textures redrawn at runtime), materials are shared, the reflection map is baked
// once at start, the pixel ratio is capped, 30 fps while nothing is happening, nothing drawn while hidden.

// ---------- The face, in the same coordinates as scripts/make-icons.py (a 1184 x 1120 drawing box)
const FACE = {
  pupilL: 'M268,330 C265,270 340,255 390,295 C450,345 495,420 505,500 C510,545 505,575 520,590 C535,605 565,615 562,628 C555,640 530,615 500,605 C460,592 420,598 385,612 C355,625 340,650 325,648 C310,645 345,610 352,580 C360,545 345,500 340,475 C335,455 360,440 378,432 C390,425 380,412 355,408 C320,400 300,395 290,380 C275,360 268,345 268,330 Z',
  pupilR: 'M715,300 C712,245 790,228 845,268 C905,315 945,390 955,470 C960,510 958,540 972,560 C985,575 1015,585 1010,597 C1003,608 985,585 955,575 C915,562 870,565 835,578 C805,590 790,620 776,615 C765,610 795,585 800,560 C808,520 796,470 795,445 C795,420 815,405 828,398 C838,390 828,380 805,378 C770,374 745,362 732,345 C720,328 715,315 715,300 Z',
  archL: 'M172,326 C160,240 200,150 275,143 C352,136 422,196 468,276',
  archR: 'M624,298 C610,228 642,112 712,108 C782,104 862,152 914,242',
  nose: 'M654,612 C702,598 746,616 749,660 C751,700 712,722 642,726',
  smile: 'M388,786 C424,868 522,928 640,931 C760,934 858,878 904,772',
  flickL: 'M330,802 Q368,798 388,786 Q392,756 406,736',
  flickR: 'M958,752 Q926,748 904,772 Q896,742 872,720',
  mouth: 'M388,786 C424,938 522,1008 640,1011 C760,1014 858,948 904,772 Q646,802 388,786 Z',
  tongue: 'M520,975 Q540,905 646,900 Q752,905 772,975 C730,1000 690,1006 646,1006 C600,1006 560,1000 520,975 Z',
  closedL: 'M325,640 Q440,570 562,628', closedR: 'M776,612 Q890,548 1010,597',
  happyL: 'M330,610 Q445,455 556,605', happyR: 'M780,590 Q892,440 1004,585',
  strainL: 'M350,455 L490,530 L350,605', strainR: 'M990,435 L850,510 L990,585'
};
const FC = [588, 520], FU = 1.4 / 855;                 // face units -> body units (face is 1.4 wide)
const toRest = (fx, fy) => [(fx - FC[0]) * FU, -(fy - FC[1]) * FU - 0.02];
const EA = 1.02, EB = 0.9, EC = 0.96;                  // the body is an ellipsoid with these radii

// Minimal SVG path reader for the absolute M, L, C, Q and Z commands used above
function parsePath(d) {
  const tk = d.match(/[MLCQZ]|-?\d*\.?\d+/g), ops = [];
  let i = 0, cmd = 'M', cur = [0, 0], start = [0, 0];
  const num = () => +tk[i++], pt = () => [num(), num()];
  while (i < tk.length) {
    if (/[MLCQZ]/.test(tk[i])) cmd = tk[i++];
    if (cmd === 'M') { cur = start = pt(); ops.push(['M', cur]); cmd = 'L'; }
    else if (cmd === 'L') { cur = pt(); ops.push(['L', cur]); }
    else if (cmd === 'C') { const a = pt(), b = pt(), c = pt(); ops.push(['C', a, b, c]); cur = c; }
    else if (cmd === 'Q') { const a = pt(), c = pt(); ops.push(['Q', a, c]); cur = c; }
    else if (cmd === 'Z') { ops.push(['Z']); cur = start; }
  }
  return ops;
}
function samplePath(ops, n = 24) {
  const out = []; let cur = [0, 0];
  for (const op of ops) {
    if (op[0] === 'M') { cur = op[1]; out.push(cur); }
    else if (op[0] === 'L') { for (let k = 1; k <= 8; k++) out.push([cur[0] + (op[1][0] - cur[0]) * k / 8, cur[1] + (op[1][1] - cur[1]) * k / 8]); cur = op[1]; }
    else if (op[0] === 'Q') {
      const [a, c] = [op[1], op[2]];
      for (let k = 1; k <= n; k++) { const u = k / n, w = 1 - u; out.push([w * w * cur[0] + 2 * w * u * a[0] + u * u * c[0], w * w * cur[1] + 2 * w * u * a[1] + u * u * c[1]]); }
      cur = c;
    } else if (op[0] === 'C') {
      const [a, b, c] = [op[1], op[2], op[3]];
      for (let k = 1; k <= n; k++) {
        const u = k / n, w = 1 - u;
        out.push([w * w * w * cur[0] + 3 * w * w * u * a[0] + 3 * w * u * u * b[0] + u * u * u * c[0], w * w * w * cur[1] + 3 * w * w * u * a[1] + 3 * w * u * u * b[1] + u * u * u * c[1]]);
      }
      cur = c;
    }
  }
  return out;
}

export function createScene(THREE, canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, powerPreference: 'low-power' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  // Phase colours for the halo and dust: [glow, hot edge]
  const PHASE = [[0xff9a3c, 0xff4f5e], [0xc6e86a, 0x46d6a0], [0xff9f7a, 0xd8579f]];
  const accent = new THREE.Color(PHASE[0][0]), accentTarget = accent.clone();
  const hot = new THREE.Color(PHASE[0][1]), hotTarget = hot.clone();

  const halo = new THREE.Group(); scene.add(halo);    // progress ring + dust, stays centred on the timer
  const rig = new THREE.Group(); scene.add(rig);      // the avatar's place on screen (moves per layout)
  const head = new THREE.Group(); rig.add(head);      // turns toward the cursor
  const squish = new THREE.Group(); head.add(squish); // squash, stretch and spin

  // ---------- Toy shading: one small "studio" sphere painted once (a matcap). Its channels hold the soft
  // key light (R), the glossy highlight (G) and a warm rim from behind (B). Every material reads it once
  // per pixel, which looks like a lit, glossy vinyl toy for a fraction of the cost of real lights.
  const matcap = (() => {
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    const L = [-0.48, 0.62, 0.62], Ln = Math.hypot(...L), H = [L[0] / Ln, L[1] / Ln + 0.04, L[2] / Ln + 1], Hn = Math.hypot(...H);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 - 1, y = 1 - ((j + 0.5) / N) * 2, r2 = x * x + y * y, o = (j * N + i) * 4;
      if (r2 > 1) { d[o + 3] = 255; continue; }
      const z = Math.sqrt(1 - r2);
      const nl = (x * L[0] + y * L[1] + z * L[2]) / Ln;
      let dif = Math.min(1, Math.max(0, (nl + 0.4) / 1.4)); dif = dif * dif * (3 - 2 * dif);
      dif += 0.12 * Math.max(0, x * 0.5 - y * 0.6 + z * 0.4);                       // faint fill, lower right
      const nh = (x * H[0] + y * H[1] + z * H[2]) / Hn;
      const softbox = Math.min(1, Math.max(0, (nh - 0.955) / 0.035));               // soft window
      const spec = softbox * softbox * 0.85 + Math.pow(Math.max(0, nh), 900) * 1.0;  // plus a crisp glint
      const f = Math.pow(1 - z, 2.4), side = Math.min(1, Math.max(0, (x * 0.8 + y * 0.25 + 0.15) / 0.9));
      d[o] = Math.min(255, dif * 255); d[o + 1] = Math.min(255, spec * 255); d[o + 2] = Math.min(255, f * side * 255); d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; return tex;
  })();

  // ---------- Body: dimpled peel under a soft clear coat, lighter on top and deeper underneath
  const geo = new THREE.SphereGeometry(1, 64, 44);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const cols = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0xffad55), mid = new THREE.Color(0xf7862a), bottom = new THREE.Color(0xc94e14), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const y = v.y;
    pos.setXYZ(i, v.x * EA, v.y * EB, v.z * EC);
    if (y > 0) c.copy(mid).lerp(top, y * 0.75); else c.copy(mid).lerp(bottom, Math.min(1, -y * 1.15));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();

  // Peel pores: a small tiling texture drawn once (white = smooth, darker = a pore)
  const peel = document.createElement('canvas'); peel.width = peel.height = 128;
  {
    const g = peel.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 128, y = Math.random() * 128, r = 1.2 + Math.random() * 2.4;
      for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }
  const poreTex = new THREE.CanvasTexture(peel);
  poreTex.colorSpace = THREE.NoColorSpace; poreTex.wrapS = poreTex.wrapT = THREE.RepeatWrapping;

  // Grab-and-stretch runs in the vertex shader: one pull vector with a soft falloff around the grab point.
  // Normals are corrected exactly for this kind of displacement, so the shading follows the stretch.
  const deform = { uPull: { value: new THREE.Vector3() }, uGrab: { value: new THREE.Vector3() }, uSig: { value: 0.32 } };
  const bodyM = { value: new THREE.Matrix4() }, bodyInv = { value: new THREE.Matrix4() };
  const TOY_VERT = `
    uniform vec3 uPull; uniform vec3 uGrab; uniform float uSig; uniform mat4 uBody, uBodyInv;
    #ifdef CONFORM
      attribute float aH;
    #endif
    varying vec3 vN; varying vec3 vView; varying vec2 vUv; varying vec3 vCol;
    void main() {
      vec3 p = position, n = normal;
      #ifdef BODY
        vec3 dP = p - uGrab; float w = exp(-dot(dP, dP) / uSig); vec3 gW = -2. * dP / uSig * w;
        n = normalize(n - gW * dot(uPull, n) / max(.2, 1. + dot(uPull, gW)));
        p += uPull * w;
        vCol = color;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
      #else
        // face parts, stem and leaf: move with the stretched body (same falloff, in the body's space)
        vCol = vec3(1.);
        vec4 bp = uBodyInv * modelMatrix * vec4(p, 1.);
        #ifdef CONFORM
          // Face parts: put each point back on the fruit's surface at its own height. Scaling a pupil or
          // tilting a brow in a flat frame would otherwise sink part of it into the curved body.
          bp.xyz = bp.xyz * inversesqrt(dot(bp.xyz * bp.xyz, vec3(${(1 / (EA * EA)).toFixed(5)}, ${(1 / (EB * EB)).toFixed(5)}, ${(1 / (EC * EC)).toFixed(5)}))) + normalize(bp.xyz) * aH;
        #endif
        vec3 dP = bp.xyz - uGrab; bp.xyz += uPull * exp(-dot(dP, dP) / uSig);
        vec4 mv = viewMatrix * (uBody * bp);
      #endif
      vN = normalize(normalMatrix * n); vView = -mv.xyz; vUv = uv;
      gl_Position = projectionMatrix * mv;
    }`;
  const TOY_FRAG = `
    uniform sampler2D uMatcap; uniform vec3 uColor; uniform vec3 uRim; uniform float uSpec, uAmb, uDiff, uEdge, uOpacity, uGlint;
    #ifdef BODY
      uniform sampler2D uPores; uniform vec2 uRep;
    #endif
    varying vec3 vN; varying vec3 vView; varying vec2 vUv; varying vec3 vCol;
    void main() {
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 v = normalize(vView);
      vec3 x = normalize(vec3(v.z, 0., -v.x)), y = cross(v, x);
      vec4 m = texture2D(uMatcap, vec2(dot(x, n), dot(y, n)) * .495 + .5);
      float pore = 1.;
      #ifdef BODY
        pore = texture2D(uPores, vUv * uRep).r;
      #endif
      vec3 base = uColor * vCol;
      vec3 c = base * (uAmb + m.r * uDiff) * mix(1., pore, .25) + uSpec * m.g * pore * pore + uRim * m.b;
      c *= 1. - uEdge * pow(1. - max(0., dot(n, v)), 3.);
      c += uGlint * smoothstep(.9988, .9996, dot(n, normalize(vec3(-.36, .5, 1.)))); // a small, crisp cartoon catchlight
      gl_FragColor = vec4(c, uOpacity);
      #include <colorspace_fragment>
    }`;
  function toy({ color = 0xffffff, spec = 0.6, rim = 0.5, amb = 0.38, diff = 0.8, edge = 0.25, glint = 0, conform = false, body: isBody = false } = {}) {
    const u = {
      uBody: bodyM, uBodyInv: bodyInv, uMatcap: { value: matcap }, uColor: { value: new THREE.Color(color) }, uSpec: { value: spec }, uRim: { value: new THREE.Color(0xff8a3c).multiplyScalar(rim) },
      uAmb: { value: amb }, uDiff: { value: diff }, uEdge: { value: edge }, uOpacity: { value: 1 }, uGlint: { value: glint }
    };
    if (isBody) Object.assign(u, deform, { uPores: { value: poreTex }, uRep: { value: new THREE.Vector2(7, 3.5) } });
    else Object.assign(u, { uPull: deform.uPull, uGrab: deform.uGrab, uSig: deform.uSig });
    return new THREE.ShaderMaterial({ uniforms: u, vertexColors: isBody, defines: isBody ? { BODY: '' } : conform ? { CONFORM: '' } : {}, vertexShader: TOY_VERT, fragmentShader: TOY_FRAG });
  }
  const bodyMat = toy({ body: true, spec: 0.3, rim: 0.8, amb: 0.42, diff: 0.78, edge: 0.42, glint: 0.15 });
  const body = new THREE.Mesh(geo, bodyMat);
  squish.add(body);

  // ---------- Placing things on the surface of the fruit
  const V3 = () => new THREE.Vector3();
  const tN = V3(), tX = V3(), tY = V3(), tmpN = V3(), tM = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  function surf(x, y, out, nOut) {
    const nx = x / EA, ny = y / EB, nz = Math.sqrt(Math.max(1e-4, 1 - nx * nx - ny * ny));
    out.set(x, y, EC * nz); nOut.set(x / (EA * EA), y / (EB * EB), out.z / (EC * EC)).normalize();
  }
  // Height of a point above the body, measured along the ray from the centre (matches the shader)
  const radialH = (P) => P.length() * (1 - 1 / Math.sqrt((P.x / EA) ** 2 + (P.y / EB) ** 2 + (P.z / EC) ** 2));
  function frameAt(x, y, p, q) {
    surf(x, y, p, tN); tX.crossVectors(UP, tN).normalize(); tY.crossVectors(tN, tX);
    q.setFromRotationMatrix(tM.makeBasis(tX, tY, tN));
  }
  function baker(ax, ay) {
    const A = V3(), q = new THREE.Quaternion(); frameAt(ax, ay, A, q); const qi = q.invert();
    return { pt: (p) => p.sub(A).applyQuaternion(qi), dir: (d) => d.applyQuaternion(qi) };
  }
  // Smooth normals across bevels but keep the crease where the bevel meets the flat top
  function smoothNormals(g, deg) {
    const p = g.attributes.position.array, n = p.length / 3, fn = new Float32Array(p.length), out = new Float32Array(p.length);
    const a = V3(), b = V3(), cc = V3();
    for (let i = 0; i < n; i += 3) {
      a.fromArray(p, i * 3); b.fromArray(p, i * 3 + 3); cc.fromArray(p, i * 3 + 6);
      cc.sub(b); b.sub(a); b.cross(cc);
      for (let k = 0; k < 3; k++) b.toArray(fn, (i + k) * 3);
    }
    const buckets = new Map();
    for (let i = 0; i < n; i++) {
      const key = `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)}`;
      (buckets.get(key) || buckets.set(key, []).get(key)).push(i);
    }
    const cosT = Math.cos((deg * Math.PI) / 180), ni = V3(), nj = V3(), s = V3();
    for (const list of buckets.values()) for (const i of list) {
      ni.fromArray(fn, i * 3).normalize(); s.set(0, 0, 0);
      for (const j of list) { nj.fromArray(fn, j * 3); if (ni.dot(nj.clone().normalize()) > cosT) s.add(nj); }
      s.normalize().toArray(out, i * 3);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  }
  // A raised, bevelled shape that hugs the surface, baked in the frame of its anchor (its pivot)
  function blob(shapeOrPath, anchorF, o = {}) {
    const [ax, ay] = toRest(...anchorF);
    let shape = shapeOrPath;
    if (typeof shapeOrPath === 'string') {
      const m = (p) => { const r = toRest(p[0], p[1]); return [r[0] - ax, r[1] - ay]; };
      shape = new THREE.Shape();
      for (const op of parsePath(shapeOrPath)) {
        if (op[0] === 'M') shape.moveTo(...m(op[1]));
        else if (op[0] === 'L') shape.lineTo(...m(op[1]));
        else if (op[0] === 'C') shape.bezierCurveTo(...m(op[1]), ...m(op[2]), ...m(op[3]));
        else if (op[0] === 'Q') shape.quadraticCurveTo(...m(op[1]), ...m(op[2]));
      }
    }
    const bt = o.bevel ?? 0.012, depth = o.depth ?? 0.014, topZ = depth + bt - 1e-6;
    const ex = new THREE.ExtrudeGeometry(shape, { depth, curveSegments: 10, bevelEnabled: true, bevelThickness: bt, bevelSize: 0.005, bevelOffset: 0, bevelSegments: 3 });
    // Keep the walls and bevel, drop both flat caps (the bottom is buried), and rebuild the top from small
    // grid cells clipped to the outline: the extruder only puts points on the outline, so a wide flat top
    // would cut through the curve of the fruit. Small cells let the top follow the surface with few triangles.
    const src = ex.attributes.position.array, out = [];
    for (let i = 0; i < src.length; i += 9) {
      const z0 = src[i + 2], z1 = src[i + 5], z2 = src[i + 8];
      const flat = Math.abs(z0 - z1) < 1e-7 && Math.abs(z1 - z2) < 1e-7 && (z0 > topZ || z0 < -bt + 1e-6);
      if (!flat) for (let k = 0; k < 9; k++) out.push(src[i + k]);
    }
    ex.dispose();
    const ring = shape.extractPoints(10).shape.map((q) => [q.x, q.y]);
    if (ring.length > 1 && Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 1e-9) ring.pop();
    const clipHalf = (poly, axis, val, keepAbove) => {
      const res = [];
      for (let i = 0; i < poly.length; i++) {
        const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
        const d0 = keepAbove ? p0[axis] - val : val - p0[axis], d1 = keepAbove ? p1[axis] - val : val - p1[axis];
        if (d0 >= 0) res.push(p0);
        if ((d0 >= 0) !== (d1 >= 0)) { const u = d0 / (d0 - d1); res.push([p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u]); }
      }
      return res;
    };
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]), H = 0.035;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let cx = x0; cx < x1; cx += H) for (let cy = y0; cy < y1; cy += H) {
      let poly = clipHalf(ring, 0, cx, true);
      poly = clipHalf(poly, 0, cx + H, false); poly = clipHalf(poly, 1, cy, true); poly = clipHalf(poly, 1, cy + H, false);
      poly = poly.filter((q, i) => { const r = poly[(i + poly.length - 1) % poly.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-9; });
      if (poly.length < 3) continue;
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(poly.map((q) => new THREE.Vector2(q[0], q[1])), [])) {
        const A = poly[i], B = poly[j], C = poly[k];
        const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (Math.abs(area) < 1e-12) continue;
        const [P, Q] = area > 0 ? [B, C] : [C, B];
        out.push(A[0], A[1], topZ + 1e-6, P[0], P[1], topZ + 1e-6, Q[0], Q[1], topZ + 1e-6);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    const bk = baker(ax, ay), p = g.attributes.position, s = V3(), n = V3();
    const isTop = new Uint8Array(p.count), topN = new Float32Array(p.count * 3), hs = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      surf(ax + p.getX(i), ay + p.getY(i), s, n);
      if (z > topZ) { isTop[i] = 1; bk.dir(tmpN.copy(n)).toArray(topN, i * 3); }
      s.addScaledVector(n, z + (o.lift ?? -0.004)); hs[i] = radialH(s); bk.pt(s); p.setXYZ(i, s.x, s.y, s.z);
    }
    g.setAttribute('aH', new THREE.BufferAttribute(hs, 1));
    smoothNormals(g, 50);
    // the top follows the surface exactly, so its normals do too (no faceting on the glossy face)
    const nn = g.attributes.normal.array;
    for (let i = 0; i < p.count; i++) if (isTop[i]) { nn[i * 3] = topN[i * 3]; nn[i * 3 + 1] = topN[i * 3 + 1]; nn[i * 3 + 2] = topN[i * 3 + 2]; }
    return { geo: g, ax, ay };
  }
  // A tapered ink stroke: a tube lying on the surface, thick in the middle and round at the ends
  function stroke(pathOrPts, anchorF, r = 0.023) {
    const raw = (typeof pathOrPts === 'string' ? samplePath(parsePath(pathOrPts)) : pathOrPts).map((p) => toRest(p[0], p[1]));
    // even spacing along the line
    const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const M = Math.max(12, Math.round(L[L.length - 1] / 0.012)), pts = [];
    for (let k = 0, j = 0; k < M; k++) {
      const d = (L[L.length - 1] * k) / (M - 1);
      while (j < L.length - 2 && L[j + 1] < d) j++;
      const u = (d - L[j]) / Math.max(1e-9, L[j + 1] - L[j]);
      pts.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u]);
    }
    let ax, ay;
    if (anchorF) [ax, ay] = toRest(...anchorF);
    else { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); ax = (Math.min(...xs) + Math.max(...xs)) / 2; ay = (Math.min(...ys) + Math.max(...ys)) / 2; }
    const R = 10, C = [], N = [];
    for (const [x, y] of pts) { const s = V3(), n = V3(); surf(x, y, s, n); C.push(s); N.push(n); }
    const radius = (u) => r * (0.38 + 0.62 * Math.min(1, Math.sin(Math.PI * u) * 1.6));
    const P = [], NO = [], I = [], T = V3(), B = V3(), U = V3(), dir = V3(), tmpC = V3();
    const ends = [];
    for (let i = 0; i < M; i++) {
      T.subVectors(C[Math.min(M - 1, i + 1)], C[Math.max(0, i - 1)]).normalize();
      B.crossVectors(T, N[i]).normalize(); U.crossVectors(B, T);
      const ri = radius(i / (M - 1));
      tmpC.copy(C[i]).addScaledVector(N[i], r * 0.3);
      for (let j = 0; j < R; j++) {
        const a = (2 * Math.PI * j) / R;
        dir.copy(B).multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a));
        P.push(tmpC.x + dir.x * ri, tmpC.y + dir.y * ri, tmpC.z + dir.z * ri); NO.push(dir.x, dir.y, dir.z);
      }
      if (i === 0 || i === M - 1) ends.push([tmpC.clone().addScaledVector(T, (i ? 1 : -1) * ri * 0.9), T.clone().multiplyScalar(i ? 1 : -1)]);
    }
    for (let i = 0; i < M - 1; i++) for (let j = 0; j < R; j++) {
      const a = i * R + j, b = i * R + ((j + 1) % R), cI = (i + 1) * R + j, d = (i + 1) * R + ((j + 1) % R);
      I.push(a, cI, b, b, cI, d);
    }
    const s0 = P.length / 3; P.push(...ends[0][0].toArray()); NO.push(...ends[0][1].toArray());
    const s1 = P.length / 3; P.push(...ends[1][0].toArray()); NO.push(...ends[1][1].toArray());
    for (let j = 0; j < R; j++) {
      I.push(s0, j, (j + 1) % R);
      I.push(s1, (M - 1) * R + ((j + 1) % R), (M - 1) * R + j);
    }
    const bk = baker(ax, ay), pv = V3(), nv = V3(), hs = new Float32Array(P.length / 3);
    for (let i = 0; i < P.length; i += 3) {
      hs[i / 3] = radialH(pv.fromArray(P, i));
      bk.pt(pv).toArray(P, i);
      bk.dir(nv.fromArray(NO, i)).toArray(NO, i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aH', new THREE.BufferAttribute(hs, 1));
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(NO, 3));
    g.setIndex(I);
    return { geo: g, ax, ay };
  }

  // ---------- Materials, shared across the face
  const ink = toy({ color: 0x150804, spec: 0.05, rim: 0.18, amb: 0.55, diff: 0.4, edge: 0, glint: 0.95, conform: true });
  const mouthMat = toy({ color: 0x4a120a, spec: 0.2, rim: 0.1, amb: 0.5, diff: 0.6, edge: 0, glint: 0.5, conform: true });
  const tongueMat = toy({ color: 0xff6a66, spec: 0.3, rim: 0.15, amb: 0.45, diff: 0.7, edge: 0, glint: 0.35, conform: true });
  const blushTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
  })();
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff4d5a, map: blushTex, transparent: true, depthWrite: false, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

  // ---------- The face: each part is a "feature" with an anchor on the surface it can slide along
  const face = new THREE.Group(); squish.add(face);
  const feats = [];
  function feature(parts, anchorF) {
    const g = new THREE.Group();
    let ax, ay;
    for (const [made, mat] of parts) { g.add(new THREE.Mesh(made.geo, mat)); ax = made.ax; ay = made.ay; }
    if (anchorF) [ax, ay] = toRest(...anchorF);
    const f = { obj: g, ax, ay, dx: 0, dy: 0, pop: { x: 1, v: 0 }, on: true };
    face.add(g); feats.push(f); return f;
  }
  const EYE_L = [415, 610], EYE_R = [870, 590];
  const fx = {
    pupilL: feature([[blob(FACE.pupilL, EYE_L, { depth: 0.018 }), ink]]),
    pupilR: feature([[blob(FACE.pupilR, EYE_R, { depth: 0.018 }), ink]]),
    archL: feature([[stroke(FACE.archL), ink]]),
    archR: feature([[stroke(FACE.archR), ink]]),
    nose: feature([[stroke(FACE.nose), ink]]),
    smile: feature([[stroke(FACE.smile, [646, 850]), ink]]),
    corners: feature([[stroke(FACE.flickL, [646, 790]), ink], [stroke(FACE.flickR, [646, 790]), ink]]),
    open: feature([[blob(FACE.mouth, [646, 792], { depth: 0.004, bevel: 0.008, lift: -0.002 }), mouthMat], [blob(FACE.tongue, [646, 792], { depth: 0.002, bevel: 0.006, lift: 0.006 }), tongueMat]]),
    o: feature([[blob((() => { const s = new THREE.Shape(); s.absellipse(0, 0, 58 * FU, 74 * FU, 0, Math.PI * 2); return s; })(), [646, 850], { depth: 0.01 }), ink]]),
    closedL: feature([[stroke(FACE.closedL, null, 0.027), ink]]), closedR: feature([[stroke(FACE.closedR, null, 0.027), ink]]),
    happyL: feature([[stroke(FACE.happyL, null, 0.027), ink]]), happyR: feature([[stroke(FACE.happyR, null, 0.027), ink]]),
    strainL: feature([[stroke(FACE.strainL, null, 0.027), ink]]), strainR: feature([[stroke(FACE.strainR, null, 0.027), ink]]),
    spiralL: null, spiralR: null,
    blushL: null, blushR: null
  };
  const spiralPts = (cx, cy) => { const p = []; for (let a = 0.4; a < Math.PI * 5; a += 0.12) p.push([cx + Math.cos(a) * a * 9, cy + Math.sin(a) * a * 9]); return p; };
  fx.spiralL = feature([[stroke(spiralPts(410, 470), [410, 470], 0.02), ink]]);
  fx.spiralR = feature([[stroke(spiralPts(865, 450), [865, 450], 0.02), ink]]);
  for (const [k, at] of [['blushL', [360, 700]], ['blushR', [940, 680]]]) {
    const [ax, ay] = toRest(...at), g = new THREE.CircleGeometry(0.15, 28), p = g.attributes.position, bk = baker(ax, ay), s = V3(), n = V3();
    for (let i = 0; i < p.count; i++) { surf(ax + p.getX(i), ay + p.getY(i) * 0.75, s, n); s.addScaledVector(n, 0.004); bk.pt(s); p.setXYZ(i, s.x, s.y, s.z); }
    fx[k] = feature([[{ geo: g, ax, ay }, blushMat]]);
    fx[k].obj.children[0].renderOrder = 1; fx[k].cpuRide = true; // plain material: follows the stretch on the CPU
  }
  const SETS = {
    eyes: { open: ['pupilL', 'pupilR'], closed: ['closedL', 'closedR'], happy: ['happyL', 'happyR'], strain: ['strainL', 'strainR'], dizzy: ['spiralL', 'spiralR'] },
    mouth: { smile: ['smile', 'corners'], open: ['open', 'corners'], o: ['o'] }
  };
  const shown = { eyes: '', mouth: '' };
  function show(kind, mode, pop = true) {
    if (shown[kind] === mode) return;
    for (const [m, keys] of Object.entries(SETS[kind])) for (const k of keys) {
      const f = fx[k], want = m === mode || (kind === 'mouth' && k === 'corners' && (mode === 'smile' || mode === 'open'));
      if (want && !f.on) { f.pop.x = pop ? 0.45 : 1; f.pop.v = 0; } // pops in with a little overshoot
      f.on = f.obj.visible = want;
    }
    shown[kind] = mode;
  }
  show('eyes', 'open'); show('mouth', 'smile');
  const PUPILS = [fx.pupilL, fx.pupilR];

  // ---------- Stem and leaf on top; the leaf trails behind head movement
  const leafRoot = new THREE.Group(); leafRoot.position.set(0, 0.86, 0); squish.add(leafRoot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.05, 0.18, 12), toy({ color: 0x7a4524, spec: 0.25, rim: 0.3, edge: 0.2 }));
  stem.position.y = 0.07; stem.rotation.z = -0.12; leafRoot.add(stem);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.bezierCurveTo(0.12, 0.2, 0.42, 0.22, 0.62, 0.1); shape.bezierCurveTo(0.45, -0.08, 0.18, -0.1, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3, curveSegments: 16 });
  { // curl the leaf a little so it is not a flat cut-out
    const p = leafGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + x * x * 0.35 - Math.abs(y - 0.05) * 0.12); }
    leafGeo.computeVertexNormals();
  }
  const leafPivot = new THREE.Group(); leafPivot.position.y = 0.14; leafRoot.add(leafPivot);
  const leaf = new THREE.Mesh(leafGeo, toy({ color: 0x66c45a, spec: 0.45, rim: 0.35, amb: 0.45, diff: 0.75, edge: 0.15, glint: 0.3 }));
  leaf.rotation.set(-0.35, 0.5, 0.45); leafPivot.add(leaf);
  const vein = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02, 0.01, 0.045), new THREE.Vector3(0.3, 0.1, 0.07), new THREE.Vector3(0.56, 0.1, 0.16)), 16, 0.008, 5), toy({ color: 0x3f8f3a, spec: 0.3, rim: 0.1, edge: 0 }));
  leaf.add(vein);

  // ---------- Grab and stretch (Mario 64 title screen style)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), dragPlane = new THREE.Plane();
  const grabLocal = deform.uGrab.value, pull = deform.uPull.value, pullV = new THREE.Vector3(), pullTarget = new THREE.Vector3();
  const hitW = new THREE.Vector3(), tmp = new THREE.Vector3(), camDir = new THREE.Vector3();
  let grabbing = false;
  const SIGMA2 = 0.32;
  const weight = (x, y, z) => { const dx = x - grabLocal.x, dy = y - grabLocal.y, dz = z - grabLocal.z; return Math.exp(-(dx * dx + dy * dy + dz * dz) / SIGMA2); };
  function toNdc(cx, cy) { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) { ndc.set(0, 0); return; } ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); }
  function hitBody(cx, cy) { toNdc(cx, cy); ray.setFromCamera(ndc, camera); return ray.intersectObject(body, false)[0]; }
  // The blush is a plain material, so it follows the stretch here (everything else does it in the shader)
  const ride = (obj) => { if (pull.lengthSq() < 1e-8) return; const w = weight(obj.position.x, obj.position.y, obj.position.z); obj.position.addScaledVector(pull, w); };


  // ---------- Progress halo: thin core torus + wide faint bloom torus + a glowing comet head
  const ringUniforms = { uP: { value: 0 }, uA: { value: accent }, uB: { value: hot }, uOn: { value: 0 } };
  const ringVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
  const ringFrag = (core) => `uniform float uP, uOn; uniform vec3 uA, uB; varying vec2 vUv;
    void main(){ float a = vUv.x; float filled = step(a, uP);
      float head = 0.;
      float edge = ${core ? '1.' : 'pow(1. - abs(vUv.y - .5) * 2., 2.)'};
      vec3 c = mix(uA, uB, a) * (1. + head * 1.6);
      gl_FragColor = vec4(c, (${core ? '.2' : '0.'} + filled * ${core ? '1.' : '.22'} + head * ${core ? '1.4' : '.6'}) * edge * uOn); }`;
  for (const [tube, core] of [[0.017, true]]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.5, tube, core ? 6 : 10, 240), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: ringUniforms, vertexShader: ringVert, fragmentShader: ringFrag(core)
    }));
    m.rotation.z = -Math.PI / 2; m.scale.x = -1; // start at 12 o'clock, run clockwise
    halo.add(m);
  }
  const comet = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshBasicMaterial({ color: 0xf2e8da, transparent: true }));
  halo.add(comet);

  // ---------- Dust: warm-white motes, one in five orange
  const N = reduce ? 50 : 110;
  const pp = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 1.9 + Math.random() * 2.2, a = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * 2.6;
    pp.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); seed[i] = Math.random();
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uBurst: { value: 0 }, uScale: { value: 30 * dpr }, uA: { value: accent }, uB: { value: hot }, uOpacity: { value: 0.7 } },
    vertexShader: `uniform float uTime, uBurst, uScale; attribute float aSeed; varying float vA; varying float vS;
      void main(){ vec3 p = position; float an = uTime * (.04 + aSeed * .1);
        p.xz = mat2(cos(an), -sin(an), sin(an), cos(an)) * p.xz;
        p.y += sin(uTime * .5 + aSeed * 20.) * .12;
        p *= 1. + uBurst * (.5 + aSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (1. + aSeed * 2.5) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv; vA = .3 + .7 * fract(aSeed * 7.31); vS = aSeed; }`,
    fragmentShader: `uniform vec3 uA, uB; uniform float uOpacity; varying float vA; varying float vS;
      void main(){ float d = length(gl_PointCoord - .5);
        gl_FragColor = vec4(vec3(.93, .89, .82), smoothstep(.5, .2, d) * vA * uOpacity * .35); }`
  });
  halo.add(new THREE.Points(pg, pMat));

  // ---------- State
  // Layouts: [avatar y, avatar scale, ring on]. Big and centred everywhere; the ring circles the avatar.
  // Layouts: [fallback y, largest scale, ring on]. The UI tells the scene the free band (in pixels) between
  // the controls above and below the mascot; it is then made as big as that band allows, so it never
  // covers the timer digits or the greeting.
  const LAYOUT = { welcome: [0.82, 1.15, 0], timer: [0.3, 1.3, 1], mini: [0.2, 1.2, 1] };
  let band = null;
  const HALF_FOV = Math.tan((camera.fov * Math.PI) / 360);
  function fit() {
    const H = canvas.clientHeight; if (!band || !H) return null;
    const halfH = camera.position.z * HALF_FOV, halfW = halfH * camera.aspect;
    const toY = (p) => (0.5 - p / H) * 2 * halfH;
    const yt = toY(band[0]), yb = toY(band[1]);
    // the mascot spans from 0.92 below its centre (body) to 1.2 above it (leaf)
    const sc = Math.max(0.45, Math.min(layout[1], (yt - yb) / 2.12, (halfW * 2 * 0.86) / 2.1));
    return [yb + 0.92 * sc, sc];
  }
  const targetY = () => { const f = fit(); return f ? f[0] : layout[0]; };
  const targetS = () => { const f = fit(); return f ? f[1] : layout[1]; };
  let layout = LAYOUT.welcome, ly = 0.62, ls = 0.3, lr = 0;
  let progress = 0, shownP = 0, run = 0, running = false, burst = 0, music = false;
  let px = 0, py = 0, lastMove = -10, prevPx = 0, prevPy = 0;
  // Springs: { x, v }. Stepped in small sub-steps so stiff ones stay stable at any frame rate.
  const S = (x = 0) => ({ x, v: 0 });
  const yawS = S(), pitchS = S(), rollS = S(), gxS = S(), gyS = S();
  const lidS = S(1), pupilS = S(1), archS = S(), openS = S(), wideS = S(), sqS = S(), leafS = S();
  const browS = S(), curveS = S(1), leanS = S(), convS = S();
  let blush = 0.3;
  let blinkAt = 2, blinkT = -1, doubleBlink = false, hopT = -1, spinT = -1, spinDur = 1, spinAngle = 0;
  let sacAt = 0, sacX = 0, sacY = 0;
  // Reactions: each is "until" a time on the scene clock
  let happyUntil = 0, surpriseUntil = 0, dizzyUntil = 0, ohUntil = 0, sideUntil = 0, sideDir = 1, rollUntil = 0, rollDir = 0;
  let typingUntil = 0, curiousUntil = 0, lastInput = 0, hovered = false, maxPull = 0, shake = 0, lastVx = 0;
  let grumpyUntil = 0, owUntil = 0, pokes = [], petT = 0, yawnT = -1, wasSleepy = false, phaseIdx = 0, left = Infinity;
  let msAt = 0, msX = 0, msY = 0, prevTx = 0, prevTy = 0, cheerAt = 0;
  let t = 0, last = performance.now(), acc = 0;
  const proj = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 0.75 ? 7 * (0.75 / (w / h)) ** 0.9 : 7;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  function step(s, target, k, c, dt) {
    for (let h = dt; h > 1e-6; h -= 1 / 240) {
      const d = Math.min(h, 1 / 240);
      s.v += (k * (target - s.x) - c * s.v) * d; s.x += s.v * d;
    }
    return s.x;
  }
  // Hop: crouch, launch (stretch), fly, land (squash), settle. Returns height; kicks the squash spring.
  const HOP = 0.8;
  function hopHeight(u, prevU) {
    if (prevU < 0.14 && u >= 0.14) sqS.v -= 5.5; // launch: stretch
    if (prevU < 0.62 && u >= 0.62) sqS.v += 5.5; // land: squash
    if (u < 0.14) return -0.05 * Math.sin((u / 0.14) * Math.PI * 0.5);
    if (u < 0.62) { const k = (u - 0.14) / 0.48; return -0.05 + (4 * k * (1 - k)) * 0.42 + k * 0.05; }
    return 0;
  }

  function frame(now) {
    acc += Math.min((now - last) / 1000, 0.1); last = now;
    const moving = Math.abs(sqS.v) + Math.abs(yawS.v) + Math.abs(pitchS.v) + Math.abs(gxS.v) + Math.abs(gyS.v) + Math.abs(leafS.v) + pullV.lengthSq() > 0.02;
    const busy = grabbing || moving || hovered || running || music || t - lastMove < 1.5 || burst > 0.02 || blinkT >= 0 || hopT >= 0 || spinT >= 0 ||
      t < dizzyUntil || t < happyUntil || t < surpriseUntil || t < grumpyUntil || t < owUntil || yawnT >= 0 || petT > 0 || Math.abs(lr - layout[2]) > 0.01 || Math.abs(ly - targetY()) > 0.01 || Math.abs(ls - targetS()) > 0.01;
    if (!busy && acc < 1 / 30) return;
    const dt = Math.min(acc, 0.05); acc = 0; t += dt;
    const k = 1 - Math.exp(-dt * 4), m = reduce ? 0.3 : 1;

    run = lerp(run, running ? 1 : 0, k);
    ly = lerp(ly, targetY(), k); ls = lerp(ls, targetS(), k * 0.9); lr = lerp(lr, layout[2], k);
    shownP = lerp(shownP, progress, 1 - Math.exp(-dt * 8));
    burst *= Math.exp(-dt * 2.2);
    accent.lerp(accentTarget, k * 0.6); hot.lerp(hotTarget, k * 0.6);

    rig.position.y = ly + Math.sin(t * 1.2) * 0.025 * m;
    rig.scale.setScalar(ls);
    halo.position.y = ly; halo.scale.setScalar(ls * 0.76);

    // ----- Where to look. Eyes lead with quick saccades; the head follows on a softer spring.
    proj.set(0, ly, 0).project(camera);
    const idle = t - lastInput;
    const tracking = t - lastMove < 4;
    const cdx = px - proj.x, cdy = -py - proj.y, near = Math.hypot(cdx, cdy); // cursor relative to the face
    let tx, ty;
    if (t < grumpyUntil) { tx = cdx > 0 ? -0.7 : 0.7; ty = 0.2; }            // looks away, offended
    else if (t < sideUntil) { tx = sideDir * 1.2; ty = 0.1; }
    else if (t < rollUntil) { tx = Math.sin((rollUntil - t) * 9) * 0.3; ty = rollDir; }
    else if (yawnT >= 0) { tx = 0; ty = 0.7; }
    else if (t < typingUntil) { tx = Math.sin(t * 2.2) * 0.18; ty = -0.95; }
    else if (t < curiousUntil) { tx = 0.9; ty = 0.25; }
    else if (tracking) {
      if (t > msAt) { msX = (Math.random() * 2 - 1) * 0.04; msY = (Math.random() * 2 - 1) * 0.03; msAt = t + 0.25 + Math.random() * 0.5; } // tiny fixation jitter
      tx = cdx + msX; ty = cdy + msY;
    } else {
      if (t > sacAt) { // look around in small jumps, like eyes do
        sacX = (Math.random() * 2 - 1) * (running ? 0.35 : 0.8); sacY = (Math.random() * 2 - 1) * 0.35 + (running ? -0.6 : 0);
        sacAt = t + 0.5 + Math.random() * 1.8;
      }
      tx = sacX; ty = sacY;
    }
    tx = clamp(tx, -1.3, 1.3); ty = clamp(ty, -1.3, 1.3);
    // A big jump of attention often comes with a blink, as it does in people
    if (Math.hypot(tx - prevTx, ty - prevTy) > 0.6 && blinkT < 0 && Math.random() < 0.55) blinkAt = t;
    prevTx = tx; prevTy = ty;
    const gx = step(gxS, clamp(tx, -1, 1), 520, 42, dt), gy = step(gyS, clamp(ty, -1, 1), 520, 42, dt);
    const yaw = step(yawS, clamp(tx, -1, 1) * 0.9 * m, 64, 11, dt);
    const nod = music ? Math.sin(t * Math.PI * 1.45) * 0.07 * m : 0;
    // Coming very close: it leans back a touch and its eyes cross slightly toward the cursor
    const close = tracking && !hovered && !grabbing ? clamp(1 - near / 0.45, 0, 1) : 0;
    step(leanS, close * 0.16 + (yawnT >= 0 ? 0.25 * Math.sin(Math.min(1, yawnT / 2.2) * Math.PI) : 0), 90, 14, dt);
    step(convS, tracking ? clamp(1 - near / 0.6, 0, 1) * 0.02 : 0, 120, 18, dt);
    step(pitchS, clamp(-ty, -1, 1) * 0.55 * m - leanS.x, 64, 11, dt);
    // roll: lean into the turn, a slow weight shift, a curious tilt, and leaning into a pet
    const sway = (Math.sin(t * 0.45) * 0.03 + Math.sin(t * 0.23 + 1.7) * 0.02) * m;
    const petLean = petT > 1.2 ? clamp(cdx, -1, 1) * -0.18 : 0;
    step(rollS, -yaw * 0.2 + sway + (t < curiousUntil ? 0.22 : 0) + petLean, 50, 9, dt);
    head.rotation.set(pitchS.x + nod, yaw, rollS.x);

    // ----- Shaking the cursor back and forth makes it dizzy; slow strokes over it are petting
    const vx = (px - prevPx) / Math.max(dt, 1e-3), speed = Math.hypot(px - prevPx, py - prevPy) / Math.max(dt, 1e-3);
    prevPx = px; prevPy = py;
    if (Math.abs(vx) > 1.5 && Math.sign(vx) !== Math.sign(lastVx)) { shake += 1; lastVx = vx; }
    shake *= Math.exp(-dt * 1.2);
    if (shake > 5 && !grabbing) { shake = 0; dizzyUntil = t + 1.8; sqS.v += 3; }
    if (hovered && !grabbing && speed > 0.04 && speed < 1.6) petT += dt; else petT = Math.max(0, petT - dt * 1.5);

    // ----- Blink: snaps shut, holds a beat, eases open
    if (blinkT < 0 && t > blinkAt) blinkT = 0;
    let blink = 1;
    if (blinkT >= 0) {
      blinkT += dt;
      const c1 = 0.065, h = 0.04, o = 0.14;
      blink = blinkT < c1 ? 1 - (blinkT / c1) ** 2 : blinkT < c1 + h ? 0 : 1 - (1 - Math.min(1, (blinkT - c1 - h) / o)) ** 3;
      if (blinkT > c1 + h + o) {
        blinkT = -1;
        if (doubleBlink) { doubleBlink = false; blinkAt = t + 2 + Math.random() * 4; }
        else { doubleBlink = Math.random() < 0.2; blinkAt = t + (doubleBlink ? 0.08 : (running ? 3.5 : 2) + Math.random() * 4); }
      }
    }

    // ----- Expression for this moment (first match wins). Springs below make every change smooth.
    const stretch = pull.length();
    if (grabbing) maxPull = Math.max(maxPull, stretch);
    const asleep = idle > 45 && !running && !music && !grabbing;
    const sleepy = idle > 18 && !running && !grabbing;
    if (sleepy && !wasSleepy && !reduce) yawnT = 0;               // drifting off starts with a yawn
    wasSleepy = sleepy;
    if (yawnT >= 0) { yawnT += dt; if (yawnT > 2.2) yawnT = -1; }
    const focusing = running && phaseIdx === 0, resting = running && phaseIdx !== 0;
    const lastMinute = focusing && left <= 60 && left > 0;
    if (lastMinute && t > cheerAt) { cheerAt = t + 3.2; sqS.v += 2.4; if (blinkT < 0) blinkAt = t + 0.1; } // little excited bounces
    let eyesM = 'open', mouthM = 'smile', lidT = 1, pupilT = 1, archT = 0, openT = 0, wideT = 0, blushT = 0.3, browT = 0, curveT = 1;
    if (t < dizzyUntil) { eyesM = 'dizzy'; mouthM = 'o'; openT = 0.2; archT = -0.015; browT = 0.25; }
    else if (grabbing && stretch > 0.55) { eyesM = 'strain'; openT = 0.55; blushT = 0.8; archT = 0.02; browT = 0.3; }
    else if (grabbing) { mouthM = 'o'; pupilT = 0.78; archT = -0.045; openT = 0.35; blushT = 0.5; browT = 0.2; }
    else if (t < owUntil) { eyesM = 'strain'; mouthM = 'o'; openT = 0.1; browT = 0.35; blushT = 0.5; }
    else if (t < surpriseUntil) { mouthM = 'o'; pupilT = 0.8; archT = -0.055; openT = 0.55; browT = 0.1; }
    else if (t < grumpyUntil) { pupilT = 0.92; archT = 0.012; browT = -0.45; curveT = -0.6; wideT = -0.25; blushT = 0.15; }
    else if (t < happyUntil) { eyesM = 'happy'; openT = 0.8; wideT = 0.6; blushT = 0.75; archT = -0.012; curveT = 1.25; }
    else if (yawnT >= 0) { const u = Math.sin(Math.min(1, yawnT / 2.2) * Math.PI); eyesM = 'closed'; mouthM = 'o'; openT = u * 1.1; archT = -0.035 * u; browT = 0.15 * u; }
    else if (asleep) { eyesM = 'closed'; mouthM = 'o'; openT = Math.max(0, Math.sin(t * 1.3)) * 0.3 - 0.25; archT = 0.016; blushT = 0.22; browT = 0.05; }
    else if (sleepy) { lidT = 0.42; wideT = -0.3; archT = 0.02; curveT = 0.7; }
    else if (t < ohUntil) { mouthM = 'o'; archT = -0.03; browT = 0.12; }
    else if (petT > 1.2) { eyesM = 'happy'; openT = 0.25; wideT = 0.5; blushT = 0.9; curveT = 1.3; browT = 0.12; }
    else if (hovered) { pupilT = 1.12; openT = 0.05; wideT = 0.35; blushT = 0.7; archT = -0.016; curveT = 1.3; }
    else if (music) { eyesM = Math.sin(t * Math.PI * 0.725) > 0.55 ? 'happy' : 'open'; wideT = 0.3; openT = 0.2; blushT = 0.5; curveT = 1.15; }
    else if (lastMinute) { pupilT = 1.1; archT = -0.014; wideT = 0.25; openT = 0.18; blushT = 0.55; curveT = 1.2; browT = 0.05; }
    else if (focusing) { archT = 0.013; wideT = -0.1; browT = -0.12; curveT = 0.75; }      // calm, concentrated company
    else if (resting) { lidT = 0.78; wideT = 0.15; blushT = 0.45; curveT = 1.1; browT = 0.1; } // relaxed on a break
    else if (progress > 0.001 && progress < 0.999) { archT = 0.006; browT = 0.14; curveT = 0.18; wideT = -0.2; } // paused: "hm"
    if (close > 0 && eyesM === 'open') pupilT *= 1 + close * 0.12;
    const open = step(openS, openT, 260, 24, dt);
    const curve = step(curveS, curveT, 200, 20, dt);
    if (mouthM === 'smile' && open > 0.3 && curve > 0.35) mouthM = 'open'; // a small opening reads better as a smile
    const lid = step(lidS, lidT, 300, 30, dt) * blink;
    // A blink closes into a lid line instead of squashing the pupils to nothing
    const blinkSwap = eyesM === 'open' && (lid < 0.16 || shown.eyes === 'closed');
    show('eyes', eyesM === 'open' && lid < 0.16 ? 'closed' : eyesM, !blinkSwap);
    show('mouth', mouthM);
    const pupil = step(pupilS, pupilT, 320, 22, dt);
    const arch = step(archS, archT + (1 - blink) * 0.01, 260, 20, dt);
    const wide = step(wideS, wideT, 220, 20, dt);
    const brow = step(browS, browT, 240, 22, dt);
    blush = lerp(blush, blushT, 1 - Math.exp(-dt * 5)); blushMat.opacity = blush * 0.75;

    // ----- Place the face on the (maybe stretched) surface
    for (const f of feats) {
      if (!f.on) continue;
      if (Math.abs(f.pop.x - 1) > 1e-3 || Math.abs(f.pop.v) > 1e-3) step(f.pop, 1, 380, 17, dt);
    }
    const conv = convS.x;
    fx.pupilL.dx = gx * 0.058 + conv; fx.pupilR.dx = gx * 0.058 - conv; fx.pupilL.dy = fx.pupilR.dy = gy * 0.042;
    fx.archL.dy = fx.archR.dy = -arch + gy * 0.014 + Math.abs(brow) * -0.006;
    fx.closedL.dy = fx.closedR.dy = fx.happyL.dy = fx.happyR.dy = gy * 0.01;
    for (const f of feats) {
      if (!f.on) continue;
      frameAt(f.ax + f.dx, f.ay + f.dy, f.obj.position, f.obj.quaternion);
      if (f.cpuRide) ride(f.obj);
      const p = f.pop.x;
      f.obj.scale.set(p, p, 1);
    }
    // Brows tilt around their middle: positive raises the inner ends (worried), negative lowers them (cross)
    fx.archL.obj.rotateZ(brow * 0.55); fx.archR.obj.rotateZ(-brow * 0.55);
    // A big smile pushes the cheeks up into the eyes (a real, "Duchenne" smile)
    const cheekUp = clamp((curve - 1) * 0.9, 0, 0.22);
    for (const e of PUPILS) e.obj.scale.set(e.pop.x * pupil * (1 + (1 - Math.max(lid, 0.16)) * 0.12), e.pop.x * pupil * Math.max(0.16, lid) * (1 - cheekUp), 1);
    const sw = 1 + wide * 0.12;
    // The smile bends: 1 = icon smile, 0 = straight line, below 0 = frown
    fx.smile.obj.scale.set(fx.smile.pop.x * sw, fx.smile.pop.x * curve * (1 + wide * 0.1), 1);
    const cornerK = clamp(curve, 0, 1);
    fx.corners.obj.visible = fx.corners.on && cornerK > 0.12;
    fx.corners.obj.scale.set(fx.corners.pop.x * sw, fx.corners.pop.x * cornerK, 1);
    fx.open.obj.scale.set(fx.open.pop.x * sw, fx.open.pop.x * clamp(open, 0.15, 1.1), 1);
    const os = 0.7 + clamp(open, 0, 1.2) * 0.55; fx.o.obj.scale.set(fx.o.pop.x * os * 0.9, fx.o.pop.x * os, 1);
    if (fx.spiralL.on) { fx.spiralL.obj.rotateZ(t * 7); fx.spiralR.obj.rotateZ(-t * 7); }

    // ----- Squash and stretch (volume-preserving): kicked by cursor speed, clicks, hops and the beat
    sqS.v += clamp(speed, 0, 6) * 0.25 * dt * m;
    if (music) sqS.v += Math.max(0, Math.sin(t * Math.PI * 2.9)) * 1.2 * dt * m;
    let hopY = 0;
    if (hopT >= 0) { const prevU = hopT / HOP; hopT += dt; const u = Math.min(1, hopT / HOP); hopY = hopHeight(u, prevU); if (u >= 1) hopT = -1; }
    const crouch = hopT >= 0 && hopT / HOP < 0.14 ? 0.22 : yawnT >= 0 ? -0.1 * Math.sin(Math.min(1, yawnT / 2.2) * Math.PI) : 0;
    const sq = clamp(step(sqS, crouch, 170, 10, dt), -0.45, 0.45);
    const breathe = Math.sin(t * (focusing ? 1.6 : asleep ? 0.8 : 1.1)) * (asleep ? 0.022 : 0.013) * m;
    const sy = 1 - sq + breathe, sxz = 1 / Math.sqrt(Math.max(0.3, sy));
    squish.scale.set(sxz, sy, sxz);
    squish.position.y = -sq * 0.42;
    head.position.y = hopY;

    // ----- Spin (session end) and a glance to the side
    if (spinT >= 0) { spinT += dt; const u = Math.min(1, spinT / spinDur); spinAngle = Math.PI * 2 * easeInOut(u); if (u >= 1) { spinT = -1; spinAngle = 0; } }
    squish.rotation.y = spinAngle;

    // ----- Leaf: secondary motion trailing turns, hops and squishes
    const leafA = step(leafS, -yawS.v * 0.09 - sqS.v * 0.05 - (hopT >= 0 ? 0.25 : 0), 55, 4.5, dt);
    leafPivot.rotation.z = clamp(leafA, -0.7, 0.7) * m + Math.sin(t * 1.7) * 0.04 * m;
    leafPivot.rotation.x = clamp(-pitchS.v * 0.05, -0.4, 0.4);

    // ----- Pull spring: stiff toward the cursor while held, loose and bouncy on release
    const ks = grabbing ? 260 : 70, cs = grabbing ? 26 : 3.2;
    pullV.addScaledVector(tmp.copy(pull).sub(pullTarget), -ks * dt).multiplyScalar(Math.max(0, 1 - cs * dt));
    pull.addScaledVector(pullV, dt);
    if (!grabbing && pull.lengthSq() < 1e-7 && pullV.lengthSq() < 1e-7) { pull.set(0, 0, 0); pullV.set(0, 0, 0); }

    ringUniforms.uP.value = shownP; ringUniforms.uOn.value = lr;
    const ang = Math.PI / 2 - shownP * Math.PI * 2;
    comet.position.set(Math.cos(ang) * 1.5, Math.sin(ang) * 1.5, 0.01);
    comet.material.opacity = lr * (0.75 + 0.25 * Math.sin(t * 4));
    halo.rotation.set(clamp(py, -1, 1) * 0.08 * m, clamp(px, -1, 1) * 0.12 * m, 0);
    pMat.uniforms.uTime.value = t * (1 + run * 1.2) * m;
    pMat.uniforms.uBurst.value = burst;
    pMat.uniforms.uOpacity.value = 0.4 + run * 0.35;
    heal();
    scene.updateMatrixWorld();
    bodyM.value.copy(body.matrixWorld); bodyInv.value.copy(body.matrixWorld).invert();
    renderer.render(scene, camera);
  }
  // Safety net: if any motion value ever turns invalid (NaN or Infinity), reset it instead of letting the
  // mascot vanish. Also caps the stretch so a runaway spring can never fling the body off screen.
  const ok = (...v) => v.every(Number.isFinite);
  let warned = 0;
  const report = (what) => { if (warned++ < 5) console.warn('Mandarinni: reset mascot ' + what); };
  const SPRINGS = [['brow tilt', browS, 0], ['smile curve', curveS, 1], ['lean', leanS, 0], ['convergence', convS, 0], ['squash', sqS, 0], ['leaf', leafS, 0], ['yaw', yawS, 0], ['pitch', pitchS, 0], ['roll', rollS, 0], ['gaze', gxS, 0], ['gaze', gyS, 0], ['lid', lidS, 1], ['pupil', pupilS, 1], ['brow', archS, 0], ['mouth', openS, 0], ['smile', wideS, 0]];
  function heal() {
    if (!ok(pull.x, pull.y, pull.z, pullV.x, pullV.y, pullV.z) || pull.length() > 3) {
      report('stretch'); pull.set(0, 0, 0); pullV.set(0, 0, 0); pullTarget.set(0, 0, 0); grabbing = false;
    }
    for (const [name, s, rest] of SPRINGS) {
      if (!ok(s.x, s.v)) { report(name); s.x = rest; s.v = 0; }
    }
    if (!ok(spinAngle)) { report('spin'); spinAngle = 0; spinT = -1; squish.rotation.y = 0; }
    if (!ok(px, py)) { report('pointer'); px = py = 0; }
    if (!ok(head.position.y)) { report('hop'); hopT = -1; head.position.y = 0; }
    if (!ok(ly, ls)) { report('layout'); ly = targetY(); ls = targetS(); }
  }
  renderer.setAnimationLoop(frame); 
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else { last = performance.now(); acc = 0; renderer.setAnimationLoop(frame); }
  });

  const kick = (v) => { sqS.v += v * 1.6; };
  // A boop. Where you poke it matters, and poking it over and over makes it grumpy for a moment.
  function poke(at) {
    pokes = pokes.filter((x) => t - x < 2.5); pokes.push(t);
    if (pokes.length >= 4) { grumpyUntil = t + 1.8; pokes = []; kick(1.2); return; }
    if (at.y > 0.55) { owUntil = t + 0.45; leafS.v += (at.x >= 0 ? -1 : 1) * 9; kick(1.8); }   // the leaf: "ow"
    else if (Math.abs(at.x) > 0.5 && at.y < 0.2) { happyUntil = t + 0.9; rollS.v += (at.x > 0 ? 1 : -1) * 2.5; blush = 1; kick(2); } // a cheek: blushes
    else { happyUntil = t + 0.75; kick(3.2); } // the face: boop!
  }
  // Any input wakes it; waking from a doze is a little startling
  function note() {
    if (t - lastInput > 45 && !running && !music) { surpriseUntil = t + 0.7; kick(2.2); blinkAt = t + 0.75; }
    lastInput = t;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { happyUntil = t + 1.2; kick(1.5); note(); } });
  document.documentElement.addEventListener('pointerleave', () => { hovered = false; lastMove = t - 4; });
  return {
    setProgress(p, secondsLeft) { progress = Math.min(1, Math.max(0, p)); if (Number.isFinite(secondsLeft)) left = secondsLeft; },
    setRunning(r) {
      if (r === running) return;
      if (!r && progress > 0.001 && progress < 0.999) ohUntil = t + 0.8; // paused: "oh"
      running = r;
    },
    setPhase(i) { phaseIdx = i | 0; const col = PHASE[i] || PHASE[0]; accentTarget.set(col[0]); hotTarget.set(col[1]); kick(1.2); blinkAt = t; },
    setLayout(name) { layout = LAYOUT[name] || LAYOUT.timer; },
    // Free space for the mascot, as client pixels: the bottom of what is above it and the top of what is below
    setBand(topPx, bottomPx) {
      const r = canvas.getBoundingClientRect();
      if (Number.isFinite(topPx) && Number.isFinite(bottomPx) && bottomPx - topPx > 40) band = [topPx - r.top, bottomPx - r.top];
    },
    pointer(x, y) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; px = x; py = y; lastMove = t; note(); },
    burst() { burst = 1; spinT = 0; spinDur = 1.1; hopT = 0; happyUntil = t + 1.8; kick(1.5); },
    setMusic(on) { music = on; if (on) { happyUntil = t + 1; kick(1.5); } else { ohUntil = t + 0.7; } note(); },
    hop() { hopT = 0; },
    react() { happyUntil = t + 0.9; kick(3); note(); },
    // Small things the user does: a key press, a scroll, or a named action from the UI
    key(typing) { note(); kick(0.6); if (typing) { typingUntil = t + 1.4; pitchS.v -= 0.6; } else if (blinkT < 0) blinkAt = t; }, // nods along as you type
    wheel(dy) { note(); rollDir = dy > 0 ? -1 : 1; rollUntil = t + 0.7; kick(0.5); },
    action(name) {
      note();
      if (name === 'reset') { surpriseUntil = t + 0.5; blinkAt = t + 0.55; doubleBlink = true; kick(1.8); }
      else if (name === 'skip') { sideDir = Math.random() < 0.5 ? -1 : 1; sideUntil = t + 0.7; yawS.v += sideDir * 6; kick(1.2); }
      else if (name === 'settings') { curiousUntil = t + 1.6; kick(0.8); }
      else if (name === 'saved') { happyUntil = t + 0.9; kick(1.5); }
      else if (name === 'phase') { blinkAt = t; kick(1); }
    },
    // Grab API, driven by pointer events from the UI. Returns true when the avatar was hit.
    isOver(cx, cy) {
      const over = !!hitBody(cx, cy);
      if (over && !hovered) { blinkAt = t; kick(1); } // notices you: a quick blink and a wiggle
      hovered = over; return over;
    },
    grab(cx, cy) {
      const hit = hitBody(cx, cy); if (!hit) return false;
      note();
      if (pull.lengthSq() < 1e-6) grabLocal.copy(body.worldToLocal(hit.point.clone()));
      camera.getWorldDirection(camDir); dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);
      grabbing = true; maxPull = 0; pullTarget.copy(pull); return true;
    },
    drag(cx, cy) {
      if (!grabbing) return;
      toNdc(cx, cy); ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(dragPlane, hitW)) return;
      body.worldToLocal(tmp.copy(hitW)); tmp.sub(grabLocal);
      if (!Number.isFinite(tmp.x + tmp.y + tmp.z)) return;
      if (tmp.length() > 1.2) tmp.setLength(1.2 + (tmp.length() - 1.2) * 0.15); // rubbery resistance past a point
      pullTarget.copy(tmp);
    },
    release() {
      if (!grabbing) return; grabbing = false; pullTarget.set(0, 0, 0); kick(1.5);
      if (maxPull < 0.06) return poke(grabLocal);  // barely moved: it was a boop
      if (maxPull > 0.8) dizzyUntil = t + 1.4;    // flung hard: sees stars
      else happyUntil = t + 0.8;                  // a gentle tug: giggles
    }
  };
}
