// Mandarinni's mascot: the app icon as a real 3D figure, like a glossy vinyl toy.
// A clear-coated fruit with a 1930s rubber-hose cartoon face (arched eyes, notched bean pupils on puffed
// cheeks, a hooked nose, a wide smile with flicked corners). Every part of the face is sculpted: the pupils
// and mouth are raised, bevelled shapes that hug the curve of the fruit, and each line is a tapered ink
// tube, so light and reflections roll across them as it turns.
//
// It comes in three bodies (characters.js): a mandarin with a dimpled peel, a ribbed tomato and a lemon with
// pointed tips. A body is only a list of numbers that the vertex shader turns into a shape and a skin, so
// changing character slides from one list to the other while the mascot jumps and spins. The face, the
// expressions and the springs below are the same for all three.
//
// The face lives on the surface. Each part is stored as distances along the fruit (arc length from its
// anchor) plus a height, and the vertex shader wraps it back onto whichever body is underneath. Sliding a
// pupil, lifting a brow, bending, widening, shifting or turning the mouth all happen along the surface, so
// parts travel the same distance wherever they are and don't squeeze sideways near the edges, and ink lines
// keep their pen width however the mouth bends.
//
// Motion is built on springs solved exactly for each frame's time step (closed form, with the target
// ramping across the frame), so it moves the same at 30, 60, 120 or 240 Hz. The eyes snap to whatever
// catches their attention and hand part of the turn over to the head, which follows with a little
// overshoot; blinks snap shut and ease open, hops crouch before they jump and squash when they land, and
// the leaf trails behind. Cursor speed is measured from timed pointer events, not from frames.
//
// Grab and stretch (Mario 64 style): up to two soft pulls bend the body on the GPU (a new grab can start
// while the last one is still wobbling). Hovering and grabbing hit-test the same pulled shape on the CPU,
// and the cursor is re-projected every frame, so the point you grab stays under the cursor.
//
// It reacts to everything you do: hover, pet it with slow cursor strokes, boop it (the nose makes it
// giggle, the leaf says "ow", a cheek makes it blush; poke too often and it pouts), grab and stretch it,
// fling it, shake the cursor, come close, stare at it (it gets shy), scroll, type, start (a determined
// look), pause, skip, reset (an "aww"), open settings (a raised brow), save, finish a session (proud),
// take a break (a sigh of relief), play music, or leave it alone: it peeks at the timer, glances over its
// shoulder, looks up at its leaf, thinks, hums, winks when you come back, yawns and nods off.
// THREE is injected so web (CDN) and desktop (node_modules) can load it from different places.
//
// Performance: the stretch and the face wrapping run on the GPU, the face is plain meshes switched on and
// off (no textures redrawn at runtime), the reflection map is baked once at start, the pixel ratio is
// capped, 30 fps while nothing is happening, nothing drawn while hidden.

import { FACE, CHARACTERS, isCharacter } from './characters.js';

const FC = [588, 520], FU = 1.4 / 855;                 // face units -> body units (face is 1.4 wide)
const toRest = (fx, fy) => [(fx - FC[0]) * FU, -(fy - FC[1]) * FU - 0.02];
const EA = 1.02, EB = 0.9, EC = 0.96;                  // the face is drawn on an ellipsoid with these radii (the mandarin's)
const RIBS = 6;                                        // grooves around a ribbed fruit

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

// A damped spring x'' = k (target - x) - c x', advanced by dt in closed form (no sub-steps, no error from the
// step size). The target ramps linearly from last frame's value to this one, so a moving target is followed
// the same way at any frame rate instead of being held still for a frame. s = { x, v, T }.
export function step(s, target, k, c, dt) {
  const T0 = s.T === undefined ? target : s.T; s.T = target;
  if (!(dt > 0)) return s.x;
  const slope = (target - T0) / dt, off = T0 - (c * slope) / k;     // follows off + slope * time exactly
  const e = s.x - off, ev = s.v - slope, a = c / 2, w2 = k - a * a, ex = Math.exp(-a * dt);
  let E, EV;
  if (w2 > 1e-9) {        // bouncy
    const w = Math.sqrt(w2), co = Math.cos(w * dt), si = Math.sin(w * dt), B = (ev + a * e) / w;
    E = ex * (e * co + B * si); EV = ex * ((B * w - a * e) * co - (e * w + a * B) * si);
  } else if (w2 < -1e-9) { // overdamped
    const r = Math.sqrt(-w2), r1 = -a + r, r2 = -a - r, C2 = (r1 * e - ev) / (r1 - r2), C1 = e - C2, e1 = Math.exp(r1 * dt), e2 = Math.exp(r2 * dt);
    E = C1 * e1 + C2 * e2; EV = C1 * r1 * e1 + C2 * r2 * e2;
  } else {                 // critically damped
    const B = ev + a * e; E = (e + B * dt) * ex; EV = (B - a * (e + B * dt)) * ex;
  }
  s.x = off + slope * dt + E; s.v = slope + EV;
  return s.x;
}

export function createScene(THREE, canvas, { character = 'mandarin' } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, powerPreference: 'low-power' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  // Colours for the halo and dust, from the character and the phase: accent and hot edge
  let who = isCharacter(character) ? character : 'mandarin';
  const accent = new THREE.Color(CHARACTERS[who].accent[0][0]), accentTarget = accent.clone();
  const hot = new THREE.Color(CHARACTERS[who].accent[0][1]), hotTarget = hot.clone();

  const halo = new THREE.Group(); scene.add(halo);    // progress ring + dust, stays centred on the timer
  const rig = new THREE.Group(); scene.add(rig);      // the avatar's place on screen (moves per layout)
  const head = new THREE.Group(); rig.add(head);      // turns toward the cursor
  const squish = new THREE.Group(); head.add(squish); // squash, stretch and spin

  const V3 = () => new THREE.Vector3();
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const bell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));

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

  // ---------- What makes each fruit, as plain numbers, so one can turn into another
  const rgb = (hex) => new THREE.Color(hex).toArray();
  const GENES = Object.fromEntries(Object.entries(CHARACTERS).map(([id, { shape, face, span, ring, skin }]) => [id, {
    radii: shape.radii, poles: [...shape.top, ...shape.bottom], ribs: [shape.ribs], crown: [shape.crown], face: [face.size, face.y], span, ring: [ring],
    top: rgb(skin.top), mid: rgb(skin.mid), bottom: rgb(skin.bottom), tint: rgb(skin.poles), tintK: skin.polesK, rim: rgb(skin.rim), blush: rgb(skin.blush),
    coat: [...skin.pores, skin.gloss, skin.glint]
  }]));
  const BOUNCY = new Set(['radii', 'poles', 'ribs', 'crown', 'face', 'span', 'ring']); // these may overshoot, colours may not
  const copyOf = (g) => Object.fromEntries(Object.entries(g).map(([k, a]) => [k, a.slice()]));
  const fruit = copyOf(GENES[who]), morph = { x: 1, v: 0, T: 1 }; // the body as it is right now
  let from = GENES[who], morphing = false;

  // ---------- Body: a unit sphere that the vertex shader shapes and paints as the current fruit
  const geo = new THREE.SphereGeometry(1, 72, 56), dirs = geo.attributes.position.array;
  // How far the skin is from the ellipsoid in the direction (x, y, z) of the unit sphere. Same as skin() in the shader.
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const skinAt = ({ poles: p, ribs }, x, y, z) => 1 + p[0] * Math.exp((y - 1) * p[1]) + p[2] * Math.exp((-y - 1) * p[3]) +
    ribs[0] * Math.cos(RIBS * Math.atan2(x, z + 1e-5)) * (1 - y * y) * smooth(-0.15, 0.85, y);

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

  // ---------- The stretch: two pulls (A = the one in your hand, B = the last one, still springing back),
  // each a vector with a soft falloff around its grab point, all in the body's resting space.
  const SIGMA2 = 0.32;
  const pullA = V3(), grabA = V3(), pullB = V3(), grabB = V3();
  const deform = {
    uPull: { value: pullA }, uGrab: { value: grabA }, uPull2: { value: pullB }, uGrab2: { value: grabB }, uSig: { value: SIGMA2 },
    uE: { value: V3() }, uPoles: { value: new THREE.Vector4() }, uRibs: { value: 0 }, uFace: { value: 1 }, uRimCol: { value: new THREE.Color() } // the fruit
  };
  const bodyM = { value: new THREE.Matrix4() }, bodyInv = { value: new THREE.Matrix4() };
  const E3 = new THREE.Vector3(EA, EB, EC);
  const TOY_VERT = `
    uniform vec3 uPull, uGrab, uPull2, uGrab2; uniform float uSig; uniform mat4 uBody, uBodyInv;
    uniform vec3 uE; uniform vec4 uPoles; uniform float uRibs, uFace; // the fruit: radii, poles, ribs, size of its face
    #ifdef BODY
      uniform vec3 uTop, uMid, uBottom, uTint, uTintK;
    #endif
    #ifdef SURFACE
      // where this face part sits: its anchor on the fruit, the anchor's frame (right, up, out), and how the
      // part is moved this frame along the surface (a 2D map in arc-length units, plus the pen width)
      uniform vec3 uA; uniform mat3 uF; uniform vec4 uL; uniform vec2 uT; uniform float uPen;
      attribute vec4 aTube; // ink lines: offset from the line's centre (xy) and the line's direction (zw)
    #endif
    varying vec3 vN; varying vec3 vView; varying vec2 vUv; varying vec3 vCol;
    // how far the skin is from the ellipsoid along the unit direction q: tips or dimples at the poles, and ribs
    float skin(vec3 q) {
      return 1. + uPoles.x * exp((q.y - 1.) * uPoles.y) + uPoles.z * exp((-q.y - 1.) * uPoles.w)
        + uRibs * cos(${RIBS}. * atan(q.x, q.z + 1e-5)) * (1. - q.y * q.y) * smoothstep(-.15, .85, q.y);
    }
    // turn v by the smallest rotation that takes direction a to direction b
    vec3 carry(vec3 a, vec3 b, vec3 v) { vec3 k = cross(a, b); return v * dot(a, b) + cross(k, v) + k * (dot(k, v) / (1. + dot(a, b))); }
    void main() {
      vec3 p, n; vCol = vec3(1.);
      #if defined(BODY)
        vec3 q = normalize(position); float r = skin(q);
        p = uE * q * r;
        // the normal, from the slope of the skin along two directions across the sphere
        vec3 t1 = normalize(cross(abs(q.y) < .95 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), q)), t2 = cross(q, t1);
        const float h = .01;
        float g1 = skin(normalize(q + h * t1)) - skin(normalize(q - h * t1)), g2 = skin(normalize(q + h * t2)) - skin(normalize(q - h * t2));
        n = normalize((r * q - (g1 * t1 + g2 * t2) / (2. * h)) / uE);
        vCol = q.y > 0. ? mix(uMid, uTop, q.y * .75) : mix(uMid, uBottom, min(1., -q.y * 1.15)); // lighter on top, deeper underneath
        vCol = mix(vCol, uTint, uTintK.x * exp((q.y - 1.) * uTintK.z) + uTintK.y * exp((-q.y - 1.) * uTintK.z));
      #elif defined(SURFACE)
        // position.xy is the part's offset from its anchor measured along the fruit, position.z its height.
        // Bend, scale and turn it in those terms, then wrap it onto the fruit (exact on the unit sphere the
        // ellipsoid is stretched from, and arc-length preserving to first order on the fruit itself).
        mat2 L = mat2(uL.xy, uL.zw);
        vec2 st; vec3 nl;
        if (dot(aTube.zw, aTube.zw) > .25) {
          // an ink line: bend its centre line, but keep the round pen stroke square to it and the same width
          vec2 d0 = aTube.zw, d1 = L * d0; float dl = length(d1); d1 = dl > 1e-5 ? d1 / dl : d0;
          vec2 q0 = vec2(-d0.y, d0.x), q1 = vec2(-d1.y, d1.x);
          st = L * (position.xy - aTube.xy) + uPen * (d1 * dot(aTube.xy, d0) + q1 * dot(aTube.xy, q0));
          nl = vec3(d1 * dot(normal.xy, d0) + q1 * dot(normal.xy, q0), normal.z);
        } else {
          // a raised shape scales as a whole: normals follow with the cofactor of the map (no division)
          st = L * position.xy;
          nl = vec3(mat2(L[1][1], -L[1][0], -L[0][1], L[0][0]) * normal.xy, (L[0][0] * L[1][1] - L[0][1] * L[1][0]) * normal.z);
          if (dot(nl, nl) < 1e-12) nl = vec3(0., 0., 1.);
        }
        st = (st + uT) * uFace;
        vec3 qA = uA / uE, tq = (uF[0] * st.x + uF[1] * st.y) / uE;
        float th = length(tq);
        vec3 q = th > 1e-6 ? qA * cos(th) + tq * (sin(th) / th) : qA;
        p = uE * q * (skin(q) + position.z * uFace);
        n = carry(uF[2], normalize(q / uE), uF * nl);
      #else
        // stem and leaf: into the body's resting space
        mat4 toBody = uBodyInv * modelMatrix;
        p = (toBody * vec4(position, 1.)).xyz;
        n = transpose(inverse(mat3(toBody))) * normal;
      #endif
      // The stretch moves points by the two pulls. Normals follow with the cofactor of its Jacobian: exact,
      // and well behaved even where a hard pull folds the surface.
      vec3 d1 = p - uGrab, d2 = p - uGrab2;
      float w1 = exp(-dot(d1, d1) / uSig), w2 = exp(-dot(d2, d2) / uSig);
      mat3 J = mat3(1.) + outerProduct(uPull, d1 * (-2. * w1 / uSig)) + outerProduct(uPull2, d2 * (-2. * w2 / uSig));
      n = mat3(cross(J[1], J[2]), cross(J[2], J[0]), cross(J[0], J[1])) * n;
      p += uPull * w1 + uPull2 * w2;
      vec4 mv = viewMatrix * (uBody * vec4(p, 1.));
      vN = normalize(mat3(viewMatrix) * (transpose(mat3(uBodyInv)) * n)); vView = -mv.xyz; vUv = uv;
      gl_Position = projectionMatrix * mv;
    }`;
  const TOY_FRAG = `
    uniform sampler2D uMatcap; uniform vec3 uColor; uniform vec3 uRimCol; uniform float uRim, uSpec, uAmb, uDiff, uEdge, uOpacity, uGlint;
    #ifdef BODY
      uniform sampler2D uPores; uniform vec2 uRep, uPore; // uPore: how much the pores darken the skin and break up the gloss
    #endif
    #ifdef BLUSH
      uniform sampler2D uMap;
    #endif
    varying vec3 vN; varying vec3 vView; varying vec2 vUv; varying vec3 vCol;
    void main() {
      #ifdef BLUSH
        gl_FragColor = vec4(uColor, texture2D(uMap, vUv).a * uOpacity);
      #else
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vView);
        vec3 x = normalize(vec3(v.z, 0., -v.x)), y = cross(v, x);
        vec4 m = texture2D(uMatcap, vec2(dot(x, n), dot(y, n)) * .495 + .5);
        vec2 pore = vec2(1.);
        #ifdef BODY
          pore = mix(pore, vec2(texture2D(uPores, vUv * uRep).r), uPore);
        #endif
        vec3 base = uColor * vCol;
        vec3 c = base * (uAmb + m.r * uDiff) * pore.x + uSpec * m.g * pore.y * pore.y + uRimCol * uRim * m.b;
        c *= 1. - uEdge * pow(1. - max(0., dot(n, v)), 3.);
        c += uGlint * smoothstep(.9988, .9996, dot(n, normalize(vec3(-.36, .5, 1.)))); // a small, crisp cartoon catchlight
        gl_FragColor = vec4(c, uOpacity);
      #endif
      #include <colorspace_fragment>
    }`;
  function toy({ color = 0xffffff, spec = 0.6, rim = 0.5, amb = 0.38, diff = 0.8, edge = 0.25, glint = 0, body: isBody = false, place = null, blush = null } = {}) {
    const u = {
      uBody: bodyM, uBodyInv: bodyInv, uMatcap: { value: matcap }, uColor: { value: new THREE.Color(color) }, uSpec: { value: spec }, uRim: { value: rim },
      uAmb: { value: amb }, uDiff: { value: diff }, uEdge: { value: edge }, uOpacity: { value: 1 }, uGlint: { value: glint }, ...deform
    };
    if (isBody) Object.assign(u, { uPores: { value: poreTex }, uRep: { value: new THREE.Vector2(7, 3.5) }, uPore: { value: new THREE.Vector2() },
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() }, uTint: { value: new THREE.Color() }, uTintK: { value: V3() } });
    if (place) Object.assign(u, place);
    if (blush) u.uMap = { value: blush };
    const defines = isBody ? { BODY: '' } : place ? (blush ? { SURFACE: '', BLUSH: '' } : { SURFACE: '' }) : {};
    const mat = new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: TOY_VERT, fragmentShader: TOY_FRAG });
    if (blush) Object.assign(mat, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    return mat;
  }
  const bodyMat = toy({ body: true, rim: 0.8, amb: 0.42, diff: 0.78, edge: 0.42 });
  const body = new THREE.Mesh(geo, bodyMat);
  body.frustumCulled = false; squish.add(body);

  // ---------- Hit tests run against the shape you see: a copy of the body (same triangles) that is given the
  // current fruit's shape on the CPU, and bent with the shader's formula only while something is pulled. A hit
  // on the bent copy is mapped back to the resting surface with the same barycentric weights.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), dragPlane = new THREE.Plane();
  const restP = new Float32Array(dirs.length), hitP = new Float32Array(dirs.length), hitGeo = new THREE.BufferGeometry();
  hitGeo.setIndex(geo.index); hitGeo.setAttribute('position', new THREE.BufferAttribute(hitP, 3));
  const hitMesh = new THREE.Mesh(hitGeo, bodyMat);
  hitMesh.matrixAutoUpdate = hitMesh.matrixWorldAutoUpdate = false; // not in the scene: it borrows the body's matrix
  let reshaped = true, bent = false; // reshaped: the fruit changed since restP was built
  const hA = V3(), hB = V3(), hC = V3(), bary = V3(), hitLocal = V3(), toLocal = new THREE.Matrix4();
  const wAt = (x, y, z, g) => { const dx = x - g.x, dy = y - g.y, dz = z - g.z; return Math.exp(-(dx * dx + dy * dy + dz * dz) / SIGMA2); };
  function toNdc(cx, cy) { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) { ndc.set(0, 0); return; } ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); }
  function hitBody(cx, cy) {
    toNdc(cx, cy); ray.setFromCamera(ndc, camera);
    if (reshaped) for (let i = 0; i < dirs.length; i += 3) {
      const x = dirs[i], y = dirs[i + 1], z = dirs[i + 2], r = skinAt(fruit, x, y, z);
      restP[i] = fruit.radii[0] * x * r; restP[i + 1] = fruit.radii[1] * y * r; restP[i + 2] = fruit.radii[2] * z * r;
    }
    const pulled = pullA.lengthSq() + pullB.lengthSq() > 1e-8;
    if (pulled) for (let i = 0; i < restP.length; i += 3) {
      const x = restP[i], y = restP[i + 1], z = restP[i + 2], a = wAt(x, y, z, grabA), b = wAt(x, y, z, grabB);
      hitP[i] = x + pullA.x * a + pullB.x * b; hitP[i + 1] = y + pullA.y * a + pullB.y * b; hitP[i + 2] = z + pullA.z * a + pullB.z * b;
    }
    else if (reshaped || bent) hitP.set(restP);
    if (pulled || reshaped || bent) hitGeo.computeBoundingSphere();
    bent = pulled; reshaped = false;
    hitMesh.matrixWorld.copy(body.matrixWorld);
    const hit = ray.intersectObject(hitMesh, false)[0];
    if (!hit) return null;
    const f = hit.face, rest = V3().fromArray(restP, f.a * 3);
    hitLocal.copy(hit.point).applyMatrix4(toLocal.copy(body.matrixWorld).invert()); // (worldToLocal would recompute hitMesh's matrix)
    if (THREE.Triangle.getBarycoord(hitLocal, hA.fromArray(hitP, f.a * 3), hB.fromArray(hitP, f.b * 3), hC.fromArray(hitP, f.c * 3), bary)) {
      rest.multiplyScalar(bary.x).addScaledVector(hA.fromArray(restP, f.b * 3), bary.y).addScaledVector(hB.fromArray(restP, f.c * 3), bary.z);
    }
    return { point: hit.point, rest };
  }

  // ---------- Placing things on the surface of the fruit
  const UP = new THREE.Vector3(0, 1, 0);
  function surf(x, y, out, nOut, E = E3) {
    const nx = x / E.x, ny = y / E.y, nz = Math.sqrt(Math.max(1e-4, 1 - nx * nx - ny * ny));
    out.set(x, y, E.z * nz); nOut.set(nx / E.x, ny / E.y, nz / E.z).normalize();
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
  // A raised, bevelled shape that hugs the surface (built in the body's resting space)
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
    const p = g.attributes.position, s = V3(), n = V3();
    const isTop = new Uint8Array(p.count), topN = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      surf(ax + p.getX(i), ay + p.getY(i), s, n);
      if (z > topZ) { isTop[i] = 1; n.toArray(topN, i * 3); }
      s.addScaledVector(n, z + (o.lift ?? -0.004)); p.setXYZ(i, s.x, s.y, s.z);
    }
    smoothNormals(g, 50);
    // the top follows the surface exactly, so its normals do too (no faceting on the glossy face)
    const nn = g.attributes.normal.array;
    for (let i = 0; i < p.count; i++) if (isTop[i]) { nn[i * 3] = topN[i * 3]; nn[i * 3 + 1] = topN[i * 3 + 1]; nn[i * 3 + 2] = topN[i * 3 + 2]; }
    return { geo: g, ax, ay };
  }
  // A tapered ink stroke: a tube lying on the surface, thick in the middle and round at the ends. Also
  // returns its centre line, so the shader can bend the line without changing the pen width.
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
    const P = [], NO = [], I = [], ring = [], T = V3(), B = V3(), U = V3(), dir = V3(), tmpC = V3();
    const ends = [];
    for (let i = 0; i < M; i++) {
      T.subVectors(C[Math.min(M - 1, i + 1)], C[Math.max(0, i - 1)]).normalize();
      B.crossVectors(T, N[i]).normalize(); U.crossVectors(B, T);
      const ri = radius(i / (M - 1));
      tmpC.copy(C[i]).addScaledVector(N[i], r * 0.3);
      for (let j = 0; j < R; j++) {
        const a = (2 * Math.PI * j) / R;
        dir.copy(B).multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a));
        P.push(tmpC.x + dir.x * ri, tmpC.y + dir.y * ri, tmpC.z + dir.z * ri); NO.push(dir.x, dir.y, dir.z); ring.push(i);
      }
      if (i === 0 || i === M - 1) ends.push([tmpC.clone().addScaledVector(T, (i ? 1 : -1) * ri * 0.9), T.clone().multiplyScalar(i ? 1 : -1)]);
    }
    for (let i = 0; i < M - 1; i++) for (let j = 0; j < R; j++) {
      const a = i * R + j, b = i * R + ((j + 1) % R), cI = (i + 1) * R + j, d = (i + 1) * R + ((j + 1) % R);
      I.push(a, cI, b, b, cI, d);
    }
    const s0 = P.length / 3; P.push(...ends[0][0].toArray()); NO.push(...ends[0][1].toArray()); ring.push(0);
    const s1 = P.length / 3; P.push(...ends[1][0].toArray()); NO.push(...ends[1][1].toArray()); ring.push(M - 1);
    for (let j = 0; j < R; j++) {
      I.push(s0, j, (j + 1) % R);
      I.push(s1, (M - 1) * R + ((j + 1) % R), (M - 1) * R + j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(NO, 3));
    g.setIndex(I);
    return { geo: g, ax, ay, C, ring };
  }

  // ---------- Surface coordinates. A point is stored relative to its part's anchor A as (u, v, h):
  // (u, v) is a tangent vector at A whose length is the distance along the fruit (arc length) and whose
  // direction says which way, written in A's right/up frame; h is the height above the surface. The
  // ellipsoid is a stretched unit sphere, where these maps are exact, so the shader's way back (above)
  // returns every point to exactly where it was built.
  const qa = V3(), pe = V3(), perp = V3(), nf = V3(), xf = V3(), yf = V3(), nv = V3(), pv = V3(), kk = V3(), kv = V3();
  function toSurface(P, A, X, Y, out) {
    qa.copy(A).divide(E3).normalize();
    pe.copy(P).divide(E3); const r = pe.length(); pe.divideScalar(r);
    const cs = clamp(qa.dot(pe), -1, 1); perp.copy(pe).addScaledVector(qa, -cs);
    const sn = perp.length(), th = Math.atan2(sn, cs);
    perp.multiplyScalar(sn > 1e-9 ? th / sn : 1).multiply(E3);
    out[0] = perp.dot(X); out[1] = perp.dot(Y); out[2] = r - 1; return out;
  }
  // turn v by the smallest rotation that takes direction a to direction b (same as carry() in the shader)
  function carry(a, b, v, out) { kk.crossVectors(a, b); const cs = a.dot(b); kv.crossVectors(kk, v); return out.copy(v).multiplyScalar(cs).add(kv).addScaledVector(kk, kk.dot(v) / (1 + cs)); }
  function onSurface(raw, A, Nn, X, Y) {
    const src = raw.geo, sp = src.attributes.position, sn = src.attributes.normal, n = sp.count;
    const P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), TB = new Float32Array(n * 4), o = [0, 0, 0];
    let cUV = null, cDir = null;
    if (raw.C) {
      cUV = raw.C.map((p) => toSurface(p, A, X, Y, [0, 0, 0]));
      cDir = cUV.map((_, i) => {
        const a = cUV[Math.max(0, i - 1)], b = cUV[Math.min(cUV.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [dx / l, dy / l];
      });
    }
    for (let i = 0; i < n; i++) {
      toSurface(pv.fromBufferAttribute(sp, i), A, X, Y, o); P3.set(o, i * 3);
      // the normal, in the anchor's frame carried over to this point (the shader carries it back the same way)
      nf.copy(pv).divide(E3).normalize().divide(E3).normalize();
      carry(Nn, nf, X, xf); carry(Nn, nf, Y, yf); nv.fromBufferAttribute(sn, i);
      N3[i * 3] = nv.dot(xf); N3[i * 3 + 1] = nv.dot(yf); N3[i * 3 + 2] = nv.dot(nf);
      if (raw.C) { const r = raw.ring[i]; TB.set([o[0] - cUV[r][0], o[1] - cUV[r][1], cDir[r][0], cDir[r][1]], i * 4); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P3, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N3, 3));
    g.setAttribute('aTube', new THREE.BufferAttribute(TB, 4));
    if (src.index) g.setIndex(src.index);
    if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv);
    return g;
  }

  // ---------- The face: each part is a "feature" with an anchor on the surface. Every frame it gets an
  // offset (tx, ty), a turn (rot) and a scale (sx, sy), all measured along the surface around its anchor.
  const INK = { color: 0x150804, spec: 0.05, rim: 0.18, amb: 0.55, diff: 0.4, edge: 0, glint: 0.95 };
  const MOUTH = { color: 0x4a120a, spec: 0.2, rim: 0.1, amb: 0.5, diff: 0.6, edge: 0, glint: 0.5 };
  const TONGUE = { color: 0xff6a66, spec: 0.3, rim: 0.15, amb: 0.45, diff: 0.7, edge: 0, glint: 0.35 };
  const blushTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; return tex;
  })();
  const face = new THREE.Group(); squish.add(face);
  const feats = [];
  function feature(parts, anchorF) {
    const [ax, ay] = anchorF ? toRest(...anchorF) : [parts[0][0].ax, parts[0][0].ay];
    const A = V3(), Nn = V3(), X = V3(), Y = V3();
    surf(ax, ay, A, Nn); X.crossVectors(UP, Nn).normalize(); Y.crossVectors(Nn, X);
    const u = {
      uA: { value: V3() }, uF: { value: new THREE.Matrix3() }, // where it sits on the current fruit: see seat()
      uL: { value: new THREE.Vector4(1, 0, 0, 1) }, uT: { value: new THREE.Vector2() }, uPen: { value: 1 }
    };
    const g = new THREE.Group(), mats = [];
    for (const [raw, look] of parts) {
      const mat = toy({ ...look, place: u }), mesh = new THREE.Mesh(onSurface(raw, A, Nn, X, Y), mat);
      raw.geo.dispose(); mesh.frustumCulled = false; mats.push(mat); g.add(mesh);
    }
    const f = { obj: g, ax, ay, u, mats, tx: 0, ty: 0, rot: 0, sx: 1, sy: 1, pop: { x: 1, v: 0, T: 1 }, on: true, out: false };
    face.add(g); feats.push(f); return f;
  }
  // Put a part's anchor on the current fruit: the same place on the face, at that fruit's size
  const seatA = V3(), seatN = V3(), seatX = V3(), seatY = V3();
  function seat(f) {
    const [size, up] = fruit.face;
    surf(f.ax * size, f.ay * size + up, seatA, seatN, deform.uE.value); seatX.crossVectors(UP, seatN).normalize(); seatY.crossVectors(seatN, seatX);
    f.u.uA.value.copy(seatA); f.u.uF.value.set(seatX.x, seatY.x, seatN.x, seatX.y, seatY.y, seatN.y, seatX.z, seatY.z, seatN.z);
  }
  const EYE_L = [415, 610], EYE_R = [870, 590];
  const ellipse = (rx, ry) => { const s = new THREE.Shape(); s.absellipse(0, 0, rx, ry, 0, Math.PI * 2); return s; };
  const spiralPts = (cx, cy) => { const p = []; for (let a = 0.4; a < Math.PI * 5; a += 0.12) p.push([cx + Math.cos(a) * a * 9, cy + Math.sin(a) * a * 9]); return p; };
  const fx = {
    pupilL: feature([[blob(FACE.pupilL, EYE_L, { depth: 0.018 }), INK]], EYE_L),
    pupilR: feature([[blob(FACE.pupilR, EYE_R, { depth: 0.018 }), INK]], EYE_R),
    archL: feature([[stroke(FACE.archL), INK]]),
    archR: feature([[stroke(FACE.archR), INK]]),
    nose: feature([[stroke(FACE.nose), INK]]),
    smile: feature([[stroke(FACE.smile, [646, 850]), INK]], [646, 850]),
    cornerL: feature([[stroke(FACE.flickL, [646, 790]), INK]], [646, 790]),
    cornerR: feature([[stroke(FACE.flickR, [646, 790]), INK]], [646, 790]),
    open: feature([[blob(FACE.mouth, [646, 792], { depth: 0.004, bevel: 0.008, lift: -0.002 }), MOUTH], [blob(FACE.tongue, [646, 792], { depth: 0.002, bevel: 0.006, lift: 0.006 }), TONGUE]], [646, 792]),
    o: feature([[blob(ellipse(58 * FU, 74 * FU), [646, 850], { depth: 0.01 }), INK]], [646, 850]),
    closedL: feature([[stroke(FACE.closedL, null, 0.027), INK]]), closedR: feature([[stroke(FACE.closedR, null, 0.027), INK]]),
    happyL: feature([[stroke(FACE.happyL, null, 0.027), INK]]), happyR: feature([[stroke(FACE.happyR, null, 0.027), INK]]),
    strainL: feature([[stroke(FACE.strainL, null, 0.027), INK]]), strainR: feature([[stroke(FACE.strainR, null, 0.027), INK]]),
    spiralL: feature([[stroke(spiralPts(410, 470), [410, 470], 0.02), INK]], [410, 470]),
    spiralR: feature([[stroke(spiralPts(865, 450), [865, 450], 0.02), INK]], [865, 450]),
    blushL: null, blushR: null
  };
  for (const [k, at] of [['blushL', [360, 700]], ['blushR', [940, 680]]]) {
    const [ax, ay] = toRest(...at), g = new THREE.CircleGeometry(0.15, 28), p = g.attributes.position, nrm = g.attributes.normal, s = V3(), n = V3();
    for (let i = 0; i < p.count; i++) { surf(ax + p.getX(i), ay + p.getY(i) * 0.75, s, n); s.addScaledVector(n, 0.004); p.setXYZ(i, s.x, s.y, s.z); nrm.setXYZ(i, n.x, n.y, n.z); }
    fx[k] = feature([[{ geo: g, ax, ay }, { blush: blushTex }]], at);
    fx[k].obj.children[0].renderOrder = 1;
  }
  const blushMats = [fx.blushL.mats[0], fx.blushR.mats[0]];
  const MOUTH_PARTS = [fx.smile, fx.cornerL, fx.cornerR, fx.open, fx.o], MP = toRest(646, 820); // the mouth turns about MP
  // Each eye and the mouth show one shape at a time. A shape that leaves shrinks away while the next one
  // pops in with a little overshoot, so changes of expression overlap instead of cutting.
  const SETS = {
    eyeL: { open: ['pupilL'], closed: ['closedL'], happy: ['happyL'], strain: ['strainL'], dizzy: ['spiralL'] },
    eyeR: { open: ['pupilR'], closed: ['closedR'], happy: ['happyR'], strain: ['strainR'], dizzy: ['spiralR'] },
    mouth: { smile: ['smile', 'cornerL', 'cornerR'], open: ['open', 'cornerL', 'cornerR'], o: ['o'] }
  };
  const shown = { eyeL: '', eyeR: '', mouth: '' };
  function show(kind, mode, pop = true) {
    if (shown[kind] === mode) return;
    const want = SETS[kind][mode];
    for (const keys of Object.values(SETS[kind])) for (const key of keys) {
      const f = fx[key], on = want.includes(key);
      if (on && !f.on) {
        f.on = true; f.out = false;
        if (!pop) Object.assign(f.pop, { x: 1, v: 0, T: 1 });
        else if (f.pop.x < 0.45) Object.assign(f.pop, { x: 0.45, v: 0, T: 1 });
      } else if (!on && f.on) { f.on = false; f.out = pop; }
      f.obj.visible = f.on || f.out;
    }
    shown[kind] = mode;
  }
  show('eyeL', 'open', false); show('eyeR', 'open', false); show('mouth', 'smile', false);

  // ---------- What grows on top. Each fruit has its own; the others are folded away. All of it trails behind
  // head movement: sway(a, b) gets the side-to-side swing and the nod, in radians.
  const crowns = new THREE.Group(); squish.add(crowns);
  const G = () => new THREE.Group(), at = (x, y) => new THREE.Vector2(x, y);
  // A puffy leaf: an ellipse swept along a line of [x, y] points, as wide as width(u) for u = 0..1, with a pointed end
  function blade(line, width, thick) {
    const R = 10, M = line.length, P = [], I = [];
    line.forEach(([x, y], i) => {
      const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(M - 1, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1;
      const w = width(i / (M - 1)), h = thick * Math.min(1, w * 14);
      for (let j = 0; j < R; j++) {
        const a = (j / R) * Math.PI * 2, u = Math.sin(a) * h - Math.cos(a) ** 2 * w * 0.28; // the edges curl down a little
        P.push(x - ((by - ay) / l) * u, y + ((bx - ax) / l) * u, Math.cos(a) * w);
      }
    });
    for (let i = 0; i < M - 1; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); I.push(a, a + R, b, b, a + R, b + R); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const LEAF = { spec: 0.45, rim: 0.35, amb: 0.45, diff: 0.75, edge: 0.15, glint: 0.3 };
  const CROWNS = {
    mandarin() {
      const g = G(), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.05, 0.18, 12), toy({ color: 0x7a4524, spec: 0.25, rim: 0.3, edge: 0.2 }));
      stem.position.y = 0.07; stem.rotation.z = -0.12; g.add(stem);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.bezierCurveTo(0.12, 0.2, 0.42, 0.22, 0.62, 0.1); shape.bezierCurveTo(0.45, -0.08, 0.18, -0.1, 0, 0);
      const leafGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3, curveSegments: 16 });
      { // curl the leaf a little so it is not a flat cut-out
        const p = leafGeo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + x * x * 0.35 - Math.abs(y - 0.05) * 0.12); }
        leafGeo.computeVertexNormals();
      }
      const pivot = G(); pivot.position.y = 0.14; g.add(pivot);
      const leaf = new THREE.Mesh(leafGeo, toy({ color: 0x66c45a, ...LEAF }));
      leaf.rotation.set(-0.35, 0.5, 0.45); pivot.add(leaf);
      const vein = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02, 0.01, 0.045), new THREE.Vector3(0.3, 0.1, 0.07), new THREE.Vector3(0.56, 0.1, 0.16)), 16, 0.008, 5), toy({ color: 0x3f8f3a, spec: 0.3, rim: 0.1, edge: 0 }));
      leaf.add(vein);
      return [g, (a, b) => pivot.rotation.set(b, 0, a)];
    },
    // A star of sepals that drapes over the shoulders of the tomato and curls up at the tips, and a bent stem
    tomato() {
      const g = G(), T = GENES.tomato, green = toy({ color: 0x55b046, ...LEAF }), sepals = [];
      // each one follows the skin outward from the stem: how far it reaches (radians from the top) and how much its
      // tip lifts. The first falls over the forehead like a lock of hair.
      [[0.76, 0.03], [0.64, 0.2], [0.68, 0.32], [0.6, 0.36], [0.66, 0.3], [0.68, 0.16]].forEach(([reach, curl], k) => {
        const turn = -Math.PI / 2 + (k * Math.PI) / 3 + 0.06, line = [];
        for (let i = 0; i <= 16; i++) {
          const u = i / 16, a = 0.03 + reach * u, x = Math.sin(a) * Math.cos(turn), y = Math.cos(a), z = -Math.sin(a) * Math.sin(turn), r = skinAt(T, x, y, z);
          line.push([Math.hypot(T.radii[0] * x, T.radii[2] * z) * r, T.radii[1] * y * r - T.crown[0] + 0.024 + curl * u ** 2.6]);
        }
        const m = new THREE.Mesh(blade(line, (u) => 0.125 * (0.55 + 1.5 * u) * (1 - u) ** 0.8, 0.022), green), arm = G();
        arm.rotation.y = turn; arm.add(m); g.add(arm); sepals.push(m);
      });
      const path = new THREE.CatmullRomCurve3([[0, -0.03, 0], [0.004, 0.1, 0], [0.03, 0.21, 0.005], [0.1, 0.3, 0.01]].map((q) => new THREE.Vector3(...q)));
      const stemGeo = new THREE.TubeGeometry(path, 14, 0.036, 10), sp = stemGeo.attributes.position, c0 = V3(), q0 = V3();
      for (let i = 0; i < sp.count; i++) { // thicker where it meets the fruit and at the cut end
        const u = Math.floor(i / 11) / 14; path.getPointAt(u, c0); q0.fromBufferAttribute(sp, i).sub(c0).multiplyScalar(1 + 0.55 * (1 - u) ** 3 + 0.35 * smooth(0.6, 1, u)).add(c0); sp.setXYZ(i, q0.x, q0.y, q0.z);
      }
      stemGeo.computeVertexNormals();
      const bark = toy({ color: 0x3f8c38, spec: 0.3, rim: 0.3, edge: 0.2 }), cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), bark);
      cap.position.copy(path.getPointAt(1)); cap.scale.set(0.45, 1, 1); cap.rotation.z = 0.7;
      const stem = G(); stem.add(new THREE.Mesh(stemGeo, bark), cap); g.add(stem);
      return [g, (a, b) => { sepals.forEach((m, i) => (m.rotation.z = -a * 0.32 + b * 0.2 * (i % 2 ? 1 : -1))); stem.rotation.set(b * 0.5, 0, a * 0.5); }];
    },
    // A short stem and one long, darker leaf
    lemon() {
      const g = G(), stem = new THREE.Mesh(new THREE.LatheGeometry([at(0, -0.06), at(0.062, -0.05), at(0.05, 0), at(0.034, 0.05), at(0.036, 0.1), at(0, 0.108)], 14), toy({ color: 0x77803a, spec: 0.25, rim: 0.3, edge: 0.2 }));
      g.add(stem);
      const pivot = G(); pivot.position.y = 0.06; g.add(pivot);
      const line = []; for (let i = 0; i <= 18; i++) { const u = i / 18; line.push([0.68 * u, 0.2 * Math.sin(u * Math.PI * 0.72) - 0.05 * u * u]); }
      const leaf = new THREE.Mesh(blade(line, (u) => 0.155 * Math.sin(Math.PI * Math.min(1, u) ** 0.8) ** 0.85 + 0.012 * (1 - u), 0.02), toy({ color: 0x3f9a45, ...LEAF }));
      leaf.rotation.set(0.95, 0.35, 0.28); pivot.add(leaf);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.slice(1, -1).map(([x, y]) => new THREE.Vector3(x, y + 0.017, 0))), 20, 0.009, 5), toy({ color: 0x2c7434, spec: 0.3, rim: 0.1, edge: 0 }));
      leaf.add(rib);
      return [g, (a, b) => pivot.rotation.set(b, 0, a)];
    }
  };
  const tops = Object.entries(CROWNS).map(([id, build]) => { const [obj, sway] = build(), x = id === who ? 1 : 0; crowns.add(obj); return { id, obj, sway, pop: { x, v: 0, T: x } }; });

  // Put the numbers in `fruit` on screen
  function wear() {
    deform.uE.value.fromArray(fruit.radii); deform.uPoles.value.fromArray(fruit.poles); deform.uRibs.value = fruit.ribs[0]; deform.uFace.value = fruit.face[0]; deform.uRimCol.value.fromArray(fruit.rim);
    const u = bodyMat.uniforms;
    u.uTop.value.fromArray(fruit.top); u.uMid.value.fromArray(fruit.mid); u.uBottom.value.fromArray(fruit.bottom); u.uTint.value.fromArray(fruit.tint); u.uTintK.value.fromArray(fruit.tintK);
    u.uPore.value.fromArray(fruit.coat); u.uSpec.value = fruit.coat[2]; u.uGlint.value = fruit.coat[3];
    for (const m of blushMats) m.uniforms.uColor.value.fromArray(fruit.blush);
    for (const f of feats) seat(f);
    crowns.position.y = fruit.crown[0]; reshaped = true;
  }
  wear();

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
    const [below, above, wide] = fruit.span; // the mandarin goes from 0.92 below its centre (body) to 1.2 above it (leaf)
    const sc = Math.max(0.45, Math.min(layout[1], (yt - yb) / (below + above), (halfW * 2 * 0.86) / wide));
    return [yb + below * sc, sc];
  }
  const targetY = () => { const f = fit(); return f ? f[0] : layout[0]; };
  const targetS = () => { const f = fit(); return f ? f[1] : layout[1]; };
  let layout = LAYOUT.welcome, ly = 0.62, ls = 0.3, lr = 0;
  let progress = 0, shownP = 0, run = 0, running = false, burst = 0, music = false;
  let px = 0, py = 0, lastMove = -10;
  // Springs: { x, v, T } (T = last target), advanced with step()
  const S = (x = 0) => ({ x, v: 0, T: x });
  const yawS = S(), pitchS = S(), rollS = S(), gxS = S(), gyS = S(), sqS = S(), leafS = S(), leanS = S(), convS = S();
  const lidLS = S(1), lidRS = S(1), pupilS = S(1), upS = S(), upLS = S(), upRS = S(), tiltS = S(), openS = S(), wideS = S(), curveS = S(1);
  const shiftS = S(), twistS = S(), smirkS = S();
  const PA = [S(), S(), S()], PB = [S(), S(), S()];        // the two pulls, per axis
  let blush = 0.3;
  let blinkAt = 2, blinkT = -1, doubleBlink = false, hopT = -1, spinT = -1, spinDur = 1, spinAngle = 0;
  let sacAt = 0, sacX = 0, sacY = 0;
  // Reactions: each is "until" a time on the scene clock
  let happyUntil = 0, surpriseUntil = 0, dizzyUntil = 0, ohUntil = 0, sideUntil = 0, sideDir = 1, rollUntil = 0, rollDir = 0;
  let typingUntil = 0, curiousUntil = 0, lastInput = 0, hovered = false, maxPull = 0, shake = 0, shakeDir = 0;
  let grumpyUntil = 0, owUntil = 0, pokes = [], petT = 0, hoverT = 0, yawnT = -1, wasSleepy = false, phaseIdx = 0, left = Infinity;
  let msAt = 0, msX = 0, msY = 0, attX = 0, attY = 0, attQuiet = 0, cheerAt = 0, nodPh = 0;
  // Cursor velocity from timed pointer events (window units per second), smoothed over ~50 ms
  let ptrAt = -1, spx = 0, spy = 0, pvx = 0, pvy = 0;
  let grabbing = false;
  const pullTarget = V3(), grabStart = V3(), dragW = V3(), hitW = V3(), tmp = V3(), camDir = V3();
  let t = 0, last = performance.now(), acc = 0;
  const proj = new THREE.Vector3();

  // ---------- Expressions. A pose is a set of targets; springs carry the face from one to the next.
  // Sides: s = +1 is the viewer's right. up* lift brows (arc length), tilt raises the inner brow ends,
  // curve bends the smile (1 icon, 0 straight, < 0 frown), shift/twist slide and turn the whole mouth along
  // the surface, smirk makes one corner bigger, roll/yaw/pitch add to the head's angle (radians).
  const NEUTRAL = { eyeL: 'open', eyeR: 'open', mouth: 'smile', lidL: 1, lidR: 1, pupil: 1, up: 0, upL: 0, upR: 0, tilt: 0, open: 0, wide: 0, blush: 0.3, curve: 1, shift: 0, twist: 0, smirk: 0, roll: 0, yaw: 0, pitch: 0, jiggle: 0 };
  const P = { ...NEUTRAL };
  const side = (s, right, left) => (s > 0 ? right : left);
  // Short moods, played by reactions and idle moments: duration, where to look (null: at the cursor if
  // it is moving, else at you), and the pose for progress u (0..1) and side s.
  const atYou = () => null;
  const MOODS = {
    // a cheeky wink: one eye shuts into a happy arc, the smile slides and tips up toward it
    wink: { dur: 0.85, look: atYou, pose(P, u, s) { P[side(s, 'eyeR', 'eyeL')] = 'happy'; P[side(s, 'upL', 'upR')] = 0.022; P.curve = 1.25; P.wide = 0.35; P.smirk = 0.7 * s; P.shift = 0.045 * s; P.twist = 0.12 * s; P.blush = 0.6; P.roll = -0.15 * s; } },
    // "really?": one brow up, the other eye narrowed, a lopsided half smile
    skeptic: { dur: 1.9, look: (u, s) => [0.35 * s, 0.12], pose(P, u, s) { P[side(s, 'upR', 'upL')] = 0.05; P[side(s, 'upL', 'upR')] = -0.018; P[side(s, 'lidL', 'lidR')] = 0.6; P.curve = 0.35; P.wide = -0.15; P.shift = 0.05 * s; P.twist = 0.1 * s; P.smirk = 0.6 * s; P.roll = 0.14 * s; } },
    // "aww": inner brows up, a small frown pushed to one side, big eyes
    worried: { dur: 1.4, look: atYou, pose(P, u, s) { P.tilt = 0.5; P.up = 0.02; P.curve = -0.35; P.wide = -0.25; P.pupil = 1.15; P.shift = 0.02 * s; P.twist = 0.05 * s; P.pitch = 0.08; P.blush = 0.45; } },
    // starting to focus: brows down and in, eyes a touch narrower, a firm little smile, chin down
    determined: { dur: 1.6, look: () => [0, -0.2], pose(P) { P.tilt = -0.38; P.up = -0.012; P.lidL = P.lidR = 0.8; P.curve = 0.35; P.wide = -0.2; P.pitch = 0.1; } },
    // a break begins: a long sigh with eyes shut, then a relaxed smile
    relief: { dur: 1.8, look: atYou, pose(P, u) { const sigh = u < 0.55; P.eyeL = P.eyeR = sigh ? 'closed' : 'happy'; P.mouth = sigh ? 'o' : 'smile'; P.open = sigh ? 0.1 : 0.3; P.up = 0.012; P.tilt = 0.15; P.pitch = sigh ? -0.14 : -0.04; P.blush = 0.5; P.curve = 1.2; } },
    // a session done: chin up, a big grin
    proud: { dur: 2, look: atYou, pose(P) { P.eyeL = P.eyeR = 'happy'; P.open = 0.85; P.wide = 0.6; P.curve = 1.3; P.blush = 0.85; P.pitch = -0.2; P.up = 0.02; } },
    // stared at for a while: looks away and down, blushing, then peeks back
    shy: { dur: 2.4, look: (u, s) => (u < 0.7 ? [-0.75 * s, -0.45] : [0.4 * s, -0.2]), pose(P, u, s) { P.blush = 1; P.curve = 1.15; P.wide = -0.1; P.lidL = P.lidR = 0.75; P.roll = -0.2 * s; P.pitch = 0.12; P.up = 0.008; P.tilt = 0.22; } },
    // thinking: eyes up and to the side, one brow up, the mouth pushed aside into a small "hm"
    think: { dur: 2.6, look: (u, s) => [0.55 * s, 0.6], pose(P, u, s) { P[side(s, 'upR', 'upL')] = 0.035; P.mouth = 'o'; P.open = -0.25; P.shift = 0.07 * s; P.twist = 0.1 * s; P.roll = -0.12 * s; P.pitch = 0.12; P.lidL = P.lidR = 0.9; } },
    // looks up at its own leaf
    leaf: { dur: 1.9, look: () => [0.3, 0.75], pose(P, u) { P.mouth = u < 0.45 ? 'o' : 'smile'; P.open = 0.05; P.up = 0.03; P.pupil = 1.1; P.pitch = 0.16; P.roll = -0.1; P.curve = 1.1; P.tilt = 0.1; } },
    // hums to itself, swaying
    hum: { dur: 2.8, look: atYou, pose(P, u) { P.eyeL = P.eyeR = 'happy'; P.curve = 1.2; P.wide = 0.3; P.blush = 0.55; P.roll = Math.sin(u * Math.PI * 4) * 0.13; P.open = 0.1; P.pitch = -0.05; } },
    // checks the timer below it
    peek: { dur: 1.7, look: () => [0.05, -1.1], pose(P) { P.pitch = 0.06; P.lidL = P.lidR = 0.85; P.curve = 0.85; P.up = 0.008; } },
    // a look over its shoulder
    glance: { dur: 1.6, look: (u, s) => [1.05 * s, 0.05], pose(P, u, s) { P.yaw = 0.1 * s * bell(u); P.up = 0.012; P.roll = 0.05 * s; } },
    // a boop on the nose: laughs, head shaking
    giggle: { dur: 1.1, look: atYou, pose(P, u) { P.eyeL = P.eyeR = 'happy'; P.open = 0.6 + 0.3 * Math.sin(u * Math.PI * 6); P.wide = 0.5; P.curve = 1.25; P.blush = 0.8; P.up = 0.012; P.jiggle = Math.sin(u * Math.PI * 9) * 0.07 * (1 - u); } }
  };
  let mood = null, lastMood = '', beatAt = 5;
  function play(name, s) {
    mood = { name, t0: t, side: s || (Math.random() < 0.5 ? -1 : 1) }; lastMood = name;
    beatAt = Math.max(beatAt, t + MOODS[name].dur + 3);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 0.75 ? 7 * (0.75 / (w / h)) ** 0.9 : 7;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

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
    acc += clamp((now - last) / 1000, 0, 0.1); last = now; // (the first frame's clock can start a little before `last`)
    let moving = Math.abs(sqS.v) + Math.abs(yawS.v) + Math.abs(pitchS.v) + Math.abs(rollS.v) + Math.abs(gxS.v) + Math.abs(gyS.v) + Math.abs(leafS.v);
    for (const s of PA) moving += Math.abs(s.v) + Math.abs(s.x);
    for (const s of PB) moving += Math.abs(s.v) + Math.abs(s.x);
    const busy = grabbing || morphing || moving > 0.02 || hovered || running || music || mood || t - lastMove < 1.5 || burst > 0.02 || blinkT >= 0 || hopT >= 0 || spinT >= 0 ||
      t < dizzyUntil || t < happyUntil || t < surpriseUntil || t < grumpyUntil || t < owUntil || yawnT >= 0 || petT > 0 || Math.abs(lr - layout[2]) > 0.01 || Math.abs(ly - targetY()) > 0.01 || Math.abs(ls - targetS()) > 0.01;
    if (!busy && acc < 1 / 30) return;
    const dt = Math.min(acc, 0.05); acc = 0; t += dt;
    const k = 1 - Math.exp(-dt * 4), m = reduce ? 0.3 : 1;

    run = lerp(run, running ? 1 : 0, k);
    ly = lerp(ly, targetY(), k); ls = lerp(ls, targetS(), k * 0.9); lr = lerp(lr, layout[2], k);
    shownP = lerp(shownP, progress, 1 - Math.exp(-dt * 8));
    burst *= Math.exp(-dt * 2.2);
    accent.lerp(accentTarget, k * 0.6); hot.lerp(hotTarget, k * 0.6);
    if (morphing) { // turning into another fruit
      const to = GENES[who], u = step(morph, 1, 110, 13, dt);
      if (Math.abs(u - 1) < 1e-3 && Math.abs(morph.v) < 0.01) morphing = false;
      for (const key in fruit) { const w = !morphing ? 1 : BOUNCY.has(key) ? u : clamp(u, 0, 1); for (let i = 0; i < to[key].length; i++) fruit[key][i] = lerp(from[key][i], to[key][i], w); }
      wear();
    }

    rig.position.y = ly + Math.sin(t * 1.2) * 0.025 * m;
    rig.scale.setScalar(ls);
    halo.position.y = ly; halo.scale.setScalar(ls * 0.76 * fruit.ring[0]);

    // ----- Cursor speed: from timed pointer events, fading out once they stop (same at any frame rate)
    if (now / 1000 - ptrAt > 0.05) { const f = Math.exp(-dt / 0.06); pvx *= f; pvy *= f; }
    const speed = Math.hypot(pvx, pvy);
    shake *= Math.exp(-dt * 1.2);
    if (shake > 5 && !grabbing) { shake = 0; dizzyUntil = t + 1.8; sqS.v += 3; }          // shaking the cursor: dizzy
    if (hovered && !grabbing && speed > 0.04 && speed < 1.6) petT += dt; else petT = Math.max(0, petT - dt * 1.5); // slow strokes: petting

    // ----- States
    proj.set(0, ly, 0).project(camera);
    const idle = t - lastInput;
    const tracking = t - lastMove < 4;
    const cdx = px - proj.x, cdy = -py - proj.y, near = Math.hypot(cdx, cdy); // cursor relative to the face
    const stretch = grabbing ? Math.hypot(PA[0].x, PA[1].x, PA[2].x) : pullA.length(); // how far the grabbed point is out
    if (grabbing) maxPull = Math.max(maxPull, Math.hypot(PA[0].x - grabStart.x, PA[1].x - grabStart.y, PA[2].x - grabStart.z));
    const asleep = idle > 45 && !running && !music && !grabbing;
    const sleepy = idle > 18 && !running && !grabbing;
    if (sleepy && !wasSleepy && !reduce) yawnT = 0;               // drifting off starts with a yawn
    wasSleepy = sleepy;
    if (yawnT >= 0) { yawnT += dt; if (yawnT > 2.2) yawnT = -1; }
    const focusing = running && phaseIdx === 0, resting = running && phaseIdx !== 0;
    const lastMinute = focusing && left <= 60 && left > 0;
    if (lastMinute && t > cheerAt) { cheerAt = t + 3.2; sqS.v += 2.4; if (blinkT < 0) blinkAt = t + 0.1; } // little excited bounces
    // Hovering for a while without petting: it gets shy
    if (hovered && !grabbing && petT < 0.3 && !mood) { hoverT += dt; if (hoverT > 3.5) { play('shy', cdx > 0 ? 1 : -1); hoverT = -4; } }
    else if (!hovered) hoverT = 0;
    // Idle beats: when nobody is moving the cursor, it finds small things to do
    if (tracking || grabbing || hovered || music || sleepy || mood || t < happyUntil || t < surpriseUntil || reduce) beatAt = Math.max(beatAt, t + 2.5);
    else if (t > beatAt) {
      const pool = focusing ? ['peek', 'peek', 'peek', 'think', 'glance'] : resting ? ['hum', 'hum', 'glance', 'leaf', 'think'] : ['think', 'leaf', 'glance', 'hum', 'peek'];
      let name = pool[(Math.random() * pool.length) | 0]; if (name === lastMood) name = pool[(Math.random() * pool.length) | 0];
      play(name);
      beatAt = t + MOODS[name].dur + (focusing ? 14 + Math.random() * 18 : resting ? 4 + Math.random() * 6 : 5 + Math.random() * 8);
    }
    const md = mood && t - mood.t0 < MOODS[mood.name].dur ? mood : (mood = null);
    const mu = md ? (t - md.t0) / MOODS[md.name].dur : 0;
    const look = md && MOODS[md.name].look ? MOODS[md.name].look(mu, md.side) : undefined; // null: at you, or the cursor if it moves

    // ----- Where to look
    let tx, ty;
    if (t < grumpyUntil) { tx = cdx > 0 ? -0.7 : 0.7; ty = 0.2; }            // looks away, offended
    else if (t < sideUntil) { tx = sideDir * 1.2; ty = 0.1; }
    else if (t < rollUntil) { tx = Math.sin((rollUntil - t) * 9) * 0.3; ty = rollDir; }
    else if (yawnT >= 0) { tx = 0; ty = 0.7; }
    else if (look || (look === null && !tracking)) [tx, ty] = look || [0, 0.08];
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
    // A big jump of attention often comes with a blink, as it does in people. It is measured against where
    // the attention was ~80 ms ago (a time constant, not a frame), so a quick flick counts at any frame rate.
    if (Math.hypot(tx - attX, ty - attY) > 0.6 && blinkT < 0 && t > attQuiet) { if (Math.random() < 0.55) blinkAt = t; attQuiet = t + 0.5; }
    const af = 1 - Math.exp(-dt / 0.08); attX += (tx - attX) * af; attY += (ty - attY) * af;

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

    // ----- The pose for this moment (first match wins)
    Object.assign(P, NEUTRAL);
    if (t < dizzyUntil) { P.eyeL = P.eyeR = 'dizzy'; P.mouth = 'o'; P.open = 0.2; P.up = 0.015; P.tilt = 0.25; P.roll = Math.sin(t * 5) * 0.12; }
    else if (grabbing && stretch > 0.55) { P.eyeL = P.eyeR = 'strain'; P.open = 0.55; P.blush = 0.8; P.up = -0.02; P.tilt = 0.3; P.roll = clamp(-pullA.x * 0.25, -0.25, 0.25); P.twist = clamp(pullA.x * 0.15, -0.15, 0.15); }
    else if (grabbing) { P.mouth = 'o'; P.pupil = 0.78; P.up = 0.045; P.open = 0.35; P.blush = 0.5; P.tilt = 0.2; }
    else if (t < owUntil) { P.eyeL = P.eyeR = 'strain'; P.mouth = 'o'; P.open = 0.1; P.tilt = 0.35; P.blush = 0.5; }
    else if (t < surpriseUntil) { P.mouth = 'o'; P.pupil = 0.8; P.up = 0.055; P.open = 0.55; P.tilt = 0.1; P.pitch = -0.06; }
    else if (t < grumpyUntil) { P.pupil = 0.92; P.up = -0.012; P.tilt = -0.45; P.curve = -0.6; P.wide = -0.25; P.blush = 0.15; P.lidL = 0.72; P.shift = -0.03; P.twist = -0.08; P.roll = -0.08; } // a lopsided pout
    else if (md) MOODS[md.name].pose(P, mu, md.side);
    else if (t < happyUntil) { P.eyeL = P.eyeR = 'happy'; P.open = 0.8; P.wide = 0.6; P.blush = 0.75; P.up = 0.012; P.curve = 1.25; }
    else if (yawnT >= 0) { const u = Math.sin(Math.min(1, yawnT / 2.2) * Math.PI); P.eyeL = P.eyeR = 'closed'; P.mouth = 'o'; P.open = u * 1.1; P.up = 0.035 * u; P.tilt = 0.15 * u; P.pitch = -0.1 * u; }
    else if (asleep) { // nods off: the head droops slowly, then lifts with a start
      const ph = (t * 0.16) % 1, droop = ph < 0.88 ? easeInOut(ph / 0.88) : 1 - easeInOut((ph - 0.88) / 0.12);
      if (nodPh < 0.88 && ph >= 0.88) sqS.v -= 1.2;
      nodPh = ph;
      P.eyeL = P.eyeR = 'closed'; P.mouth = 'o'; P.open = Math.max(0, Math.sin(t * 1.3)) * 0.3 - 0.25; P.up = -0.016; P.blush = 0.22; P.tilt = 0.05; P.pitch = 0.05 + droop * 0.22; P.roll = droop * 0.07;
    }
    else if (sleepy) { P.lidL = P.lidR = 0.42; P.wide = -0.3; P.up = -0.02; P.curve = 0.7; P.pitch = 0.08; P.roll = 0.05; }
    else if (t < ohUntil) { P.mouth = 'o'; P.up = 0.03; P.tilt = 0.12; }
    else if (petT > 1.2) { P.eyeL = P.eyeR = 'happy'; P.open = 0.25; P.wide = 0.5; P.blush = 0.9; P.curve = 1.3; P.tilt = 0.12; }
    else if (hovered) { P.pupil = 1.12; P.open = 0.05; P.wide = 0.35; P.blush = 0.7; P.up = 0.016; P.curve = 1.3; }
    else if (music) { const b = Math.sin(t * Math.PI * 0.725); P.eyeL = P.eyeR = b > 0.55 ? 'happy' : 'open'; P.wide = 0.3; P.open = 0.2; P.blush = 0.5; P.curve = 1.15; P.roll = b * 0.07; }
    else if (lastMinute) { P.pupil = 1.1; P.up = 0.014; P.wide = 0.25; P.open = 0.18; P.blush = 0.55; P.curve = 1.2; P.tilt = 0.05; }
    else if (focusing) { P.up = -0.013; P.wide = -0.1; P.tilt = -0.12; P.curve = 0.75; P.pitch = 0.05; }       // calm, concentrated company
    else if (resting) { P.lidL = P.lidR = 0.78; P.wide = 0.15; P.blush = 0.45; P.curve = 1.1; P.tilt = 0.1; P.roll = Math.sin(t * 0.6) * 0.06; P.pitch = -0.04; } // relaxed on a break
    else if (progress > 0.001 && progress < 0.999) { P.up = -0.006; P.upR = 0.015; P.tilt = 0.14; P.curve = 0.18; P.wide = -0.2; P.shift = 0.035; P.twist = 0.07; P.roll = 0.09; } // paused: a lopsided "hm"

    // ----- Head and eyes. The eyes snap to the target on a stiff spring and then give back part of the
    // turn as the head arrives on a softer one (like people: the eyes lead, the head follows).
    const nod = music ? Math.sin(t * Math.PI * 1.45) * 0.07 * m : 0;
    // Coming very close: it leans back a touch and its eyes cross slightly toward the cursor
    const close = tracking && !hovered && !grabbing ? clamp(1 - near / 0.45, 0, 1) : 0;
    step(leanS, close * 0.16 + (yawnT >= 0 ? 0.25 * Math.sin(Math.min(1, yawnT / 2.2) * Math.PI) : 0), 90, 14, dt);
    step(convS, tracking ? clamp(1 - near / 0.6, 0, 1) * 0.02 : 0, 120, 18, dt);
    const hk = grabbing ? 0.45 : 1;  // held: the head turns less, the eyes still follow
    const yaw = step(yawS, (clamp(tx, -1, 1) * 0.9 * hk + P.yaw) * m, 64, 11, dt);
    step(pitchS, clamp(clamp(-ty, -1, 1) * 0.55 * hk + P.pitch, -0.6, 0.6) * m - leanS.x, 64, 11, dt);
    // roll: lean into the turn, a slow weight shift, a curious tilt, leaning into a pet, and the pose's tilt
    const sway = (Math.sin(t * 0.45) * 0.03 + Math.sin(t * 0.23 + 1.7) * 0.02) * m;
    const petLean = petT > 1.2 ? clamp(cdx, -1, 1) * -0.18 : 0;
    step(rollS, -yaw * 0.2 + sway + ((t < curiousUntil ? 0.22 : 0) + P.roll) * m + petLean, 50, 9, dt);
    head.rotation.set(pitchS.x + nod, yaw, rollS.x + P.jiggle * m);
    const gx = step(gxS, clamp(tx - 0.4 * yawS.x / 0.9, -1.25, 1.25), 520, 42, dt);
    const gy = step(gyS, clamp(ty + 0.4 * pitchS.x / 0.55, -1.25, 1.25), 520, 42, dt);

    // ----- Face springs
    const open = step(openS, P.open, 260, 24, dt);
    const curve = step(curveS, P.curve, 200, 20, dt);
    const lidL = step(lidLS, P.lidL, 300, 30, dt) * blink, lidR = step(lidRS, P.lidR, 300, 30, dt) * blink;
    // A blink closes into a lid line instead of squashing the pupils to nothing
    for (const [kind, mode, lid] of [['eyeL', P.eyeL, lidL], ['eyeR', P.eyeR, lidR]]) {
      const swap = mode === 'open' && (lid < 0.16 || shown[kind] === 'closed');
      show(kind, mode === 'open' && lid < 0.16 ? 'closed' : mode, !swap);
    }
    show('mouth', P.mouth === 'smile' && open > 0.3 && curve > 0.35 ? 'open' : P.mouth); // a small opening reads better as a smile
    const pupil = step(pupilS, P.pupil * (close > 0 && P.eyeL === 'open' ? 1 + close * 0.12 : 1), 320, 22, dt);
    const up = step(upS, P.up - (1 - blink) * 0.01, 260, 20, dt);
    const upL = step(upLS, P.upL, 220, 20, dt), upR = step(upRS, P.upR, 220, 20, dt);
    const wide = step(wideS, P.wide, 220, 20, dt);
    const tilt = step(tiltS, P.tilt, 240, 22, dt);
    const shift = step(shiftS, P.shift, 120, 16, dt), twist = step(twistS, P.twist, 120, 16, dt), smirk = step(smirkS, P.smirk, 160, 18, dt);
    blush = lerp(blush, P.blush, 1 - Math.exp(-dt * 5));
    for (const bm of blushMats) bm.uniforms.uOpacity.value = blush * 0.75;

    // ----- Place the face. Offsets, bends and turns are measured along the surface; the shader wraps them.
    for (const f of feats) {
      if (f.on || f.out) {
        const want = f.on ? 1 : 0;
        if (Math.abs(f.pop.x - want) > 1e-3 || Math.abs(f.pop.v) > 1e-3) step(f.pop, want, f.on ? 380 : 900, f.on ? 17 : 55, dt); // pop in, shrink out
        if (f.out && f.pop.x < 0.06) f.out = false;
      }
      f.obj.visible = f.on || f.out;
      f.tx = f.ty = f.rot = 0; f.sx = f.sy = 1;
    }
    const conv = convS.x;
    fx.pupilL.tx = gx * 0.068 + conv; fx.pupilR.tx = gx * 0.068 - conv; fx.pupilL.ty = fx.pupilR.ty = gy * 0.05;
    const brow = up + gy * 0.014 - Math.abs(tilt) * 0.006;
    fx.archL.ty = brow + upL; fx.archR.ty = brow + upR;
    // Brows tilt around their middle: positive raises the inner ends (worried), negative lowers them (cross)
    fx.archL.rot = tilt * 0.55; fx.archR.rot = -tilt * 0.55;
    fx.closedL.ty = fx.closedR.ty = fx.happyL.ty = fx.happyR.ty = gy * 0.01;
    // A big smile pushes the cheeks (and the blush) up into the eyes (a real, "Duchenne" smile)
    const cheekUp = clamp((curve - 1) * 0.9, 0, 0.22);
    for (const [e, lid] of [[fx.pupilL, lidL], [fx.pupilR, lidR]]) { const l = Math.max(0.16, lid); e.sx = pupil * (1 + (1 - l) * 0.12); e.sy = pupil * l * (1 - cheekUp); }
    fx.blushL.ty = fx.blushR.ty = cheekUp * 0.06;
    // The mouth bends (1 = icon smile, 0 = straight line, below 0 = frown) and widens; as a whole it slides
    // and turns along the surface for lopsided looks. Ink lines keep their pen width through all of it.
    const sw = 1 + wide * 0.12, cornerK = clamp(curve, 0, 1);
    fx.smile.sx = sw; fx.smile.sy = curve * (1 + wide * 0.1);
    fx.cornerL.sx = fx.cornerR.sx = sw; fx.cornerL.sy = cornerK * clamp(1 - smirk, 0, 1.6); fx.cornerR.sy = cornerK * clamp(1 + smirk, 0, 1.6);
    fx.open.sx = sw; fx.open.sy = clamp(open, 0.15, 1.1);
    const os = 0.7 + clamp(open, -0.35, 1.2) * 0.55; fx.o.sx = os * 0.9; fx.o.sy = os;
    const ct = Math.cos(twist), st = Math.sin(twist);
    for (const f of MOUTH_PARTS) { const dx = f.ax - MP[0], dy = f.ay - MP[1]; f.tx += shift + dx * ct - dy * st - dx; f.ty += dx * st + dy * ct - dy; f.rot += twist; }
    for (const f of [fx.cornerL, fx.cornerR]) if (f.sy < 0.12) f.obj.visible = false;
    if (fx.spiralL.obj.visible) { fx.spiralL.rot = t * 7; fx.spiralR.rot = -t * 7; }
    for (const f of feats) {
      if (!f.obj.visible) continue;
      const p = f.pop.x, cr = Math.cos(f.rot), sr = Math.sin(f.rot), sx = f.sx * p, sy = f.sy * p;
      f.u.uL.value.set(cr * sx, sr * sx, -sr * sy, cr * sy); f.u.uT.value.set(f.tx, f.ty); f.u.uPen.value = p;
    }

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

    // ----- Spin (session end)
    if (spinT >= 0) { spinT += dt; const u = Math.min(1, spinT / spinDur); spinAngle = Math.PI * 2 * easeInOut(u); if (u >= 1) { spinT = -1; spinAngle = 0; } }
    squish.rotation.y = spinAngle;

    // ----- Leaf: secondary motion trailing turns, hops and squishes
    const leafA = step(leafS, -yawS.v * 0.09 - sqS.v * 0.05 - (hopT >= 0 ? 0.25 : 0), 55, 4.5, dt);
    for (const c of tops) {
      const on = c.id === who ? 1 : 0;
      if (Math.abs(c.pop.x - on) > 1e-3 || Math.abs(c.pop.v) > 1e-3) step(c.pop, on, on ? 260 : 700, on ? 15 : 50, dt); // springs up, folds away
      c.obj.visible = c.pop.x > 0.02; c.obj.scale.setScalar(Math.max(0.02, c.pop.x));
      if (c.obj.visible) c.sway(clamp(leafA, -0.7, 0.7) * m + Math.sin(t * 1.7) * 0.04 * m, clamp(-pitchS.v * 0.05, -0.4, 0.4));
    }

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

    // ----- The pulls. The last pull springs back on its own. While you hold the body, PA is where the grabbed
    // point should be (relative to rest): it follows the cursor, which is re-projected into the body every
    // frame because the body keeps turning and squashing under it. The pull in your hand is PA minus whatever
    // the last pull still adds at that point, so the grabbed point stays under the cursor even while the
    // rest of the body is still wobbling.
    for (let i = 0; i < 3; i++) step(PB[i], 0, 70, 3.2, dt);
    pullB.set(PB[0].x, PB[1].x, PB[2].x);
    if (grabbing) {
      body.worldToLocal(tmp.copy(dragW)).sub(grabA);
      const L = tmp.length(); if (L > 1.2) tmp.multiplyScalar((1.2 + (L - 1.2) * 0.15) / L); // rubbery resistance past a point
      if (Number.isFinite(tmp.x + tmp.y + tmp.z)) pullTarget.copy(tmp);
    }
    const ka = grabbing ? 260 : 70, ca = grabbing ? 26 : 3.2;   // stiff while held, loose and bouncy on release
    pullA.set(step(PA[0], pullTarget.x, ka, ca, dt), step(PA[1], pullTarget.y, ka, ca, dt), step(PA[2], pullTarget.z, ka, ca, dt));
    if (grabbing) pullA.addScaledVector(pullB, -wAt(grabA.x, grabA.y, grabA.z, grabB));
    const rest = (P3, vec) => { if (P3.every((s) => Math.abs(s.x) < 3e-4 && Math.abs(s.v) < 3e-3)) { for (const s of P3) s.x = s.v = s.T = 0; vec.set(0, 0, 0); } };
    if (!grabbing) rest(PA, pullA);
    rest(PB, pullB);
    if (!ok(pullA.x, pullA.y, pullA.z, pullB.x, pullB.y, pullB.z) || pullA.length() > 3 || pullB.length() > 3) healPulls();

    bodyM.value.copy(body.matrixWorld); bodyInv.value.copy(body.matrixWorld).invert();
    renderer.render(scene, camera);
  }
  // Safety net: if any motion value ever turns invalid (NaN or Infinity), reset it instead of letting the
  // mascot vanish. Also caps the stretch so a runaway spring can never fling the body off screen.
  const ok = (...v) => v.every(Number.isFinite);
  let warned = 0;
  const report = (what) => { if (warned++ < 5) console.warn('Mandarinni: reset mascot ' + what); };
  const SPRINGS = [['brow tilt', tiltS, 0], ['smile curve', curveS, 1], ['lean', leanS, 0], ['convergence', convS, 0], ['squash', sqS, 0], ['leaf', leafS, 0], ['yaw', yawS, 0], ['pitch', pitchS, 0], ['roll', rollS, 0], ['gaze', gxS, 0], ['gaze', gyS, 0],
    ['lid', lidLS, 1], ['lid', lidRS, 1], ['pupil', pupilS, 1], ['brow', upS, 0], ['brow', upLS, 0], ['brow', upRS, 0], ['mouth', openS, 0], ['smile', wideS, 0], ['mouth shift', shiftS, 0], ['mouth turn', twistS, 0], ['smirk', smirkS, 0], ['body', morph, 1]];
  function healPulls() {
    report('stretch');
    for (const s of [...PA, ...PB]) s.x = s.v = s.T = 0;
    pullA.set(0, 0, 0); pullB.set(0, 0, 0); pullTarget.set(0, 0, 0); grabbing = false;
  }
  function heal() {
    if (![...PA, ...PB].every((s) => ok(s.x, s.v, s.T)) || !ok(dragW.x, dragW.y, dragW.z)) { healPulls(); dragW.set(0, 0, 0); }
    for (const [name, s, r] of SPRINGS) if (!ok(s.x, s.v, s.T)) { report(name); s.x = s.T = r; s.v = 0; }
    for (const f of feats) if (!ok(f.pop.x, f.pop.v, f.pop.T)) { report('face'); f.pop.x = f.pop.T = f.on ? 1 : 0; f.pop.v = 0; }
    for (const c of tops) if (!ok(c.pop.x, c.pop.v, c.pop.T)) { report('leaf'); c.pop.x = c.pop.T = c.id === who ? 1 : 0; c.pop.v = 0; }
    if (!ok(spinAngle)) { report('spin'); spinAngle = 0; spinT = -1; squish.rotation.y = 0; }
    if (!ok(px, py, pvx, pvy)) { report('pointer'); px = py = pvx = pvy = 0; }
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
    if (pokes.length >= 4) { grumpyUntil = t + 1.8; pokes = []; mood = null; kick(1.2); return; }
    const x = at.x / fruit.radii[0], y = at.y / fruit.radii[1];
    if (y > 0.61) { owUntil = t + 0.45; leafS.v += (x >= 0 ? -1 : 1) * 9; kick(1.8); play('leaf'); }   // the leaf: "ow", then looks up at it
    else if (Math.abs(x) > 0.49 && y < 0.22) { happyUntil = t + 0.9; rollS.v += (x > 0 ? 1 : -1) * 2.5; blush = 1; kick(2); } // a cheek: blushes
    else { happyUntil = t + 0.75; kick(3.2); play('giggle'); } // the face: boop! a giggle
  }
  // Any input wakes it; waking from a doze is a little startling
  function note() {
    if (t - lastInput > 45 && !running && !music) { surpriseUntil = t + 0.7; kick(2.2); blinkAt = t + 0.75; }
    lastInput = t;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (Math.random() < 0.35) play('wink'); else happyUntil = t + 1.2;   // welcome back
    kick(1.5); note();
  });
  document.documentElement.addEventListener('pointerleave', () => { hovered = false; lastMove = t - 4; });
  const tint = () => { const [a, h] = CHARACTERS[who].accent[phaseIdx] || CHARACTERS[who].accent[0]; accentTarget.set(a); hotTarget.set(h); };
  return {
    // Change body: it jumps, spins once and lands as the other fruit (with reduced motion it only changes shape)
    setCharacter(id) {
      if (!isCharacter(id) || id === who) return;
      who = id; from = copyOf(fruit); Object.assign(morph, { x: 0, v: 0, T: 0 }); morphing = true; tint(); note();
      mood = null; grumpyUntil = owUntil = surpriseUntil = 0; happyUntil = t + 1.5; blinkAt = t + 1.5;
      if (reduce) return;
      if (spinT < 0) { spinT = 0; spinDur = 0.85; }
      if (hopT < 0) hopT = 0;
      burst = Math.max(burst, 0.55);
    },
    setProgress(p, secondsLeft) { progress = Math.min(1, Math.max(0, p)); if (Number.isFinite(secondsLeft)) left = secondsLeft; },
    setRunning(r) {
      if (r === running) return;
      if (!r && progress > 0.001 && progress < 0.999) ohUntil = t + 0.8; // paused: "oh"
      if (r) { if (phaseIdx === 0) play('determined'); else { play('relief'); kick(1); } }
      running = r;
    },
    setPhase(i) { phaseIdx = i | 0; tint(); kick(1.2); blinkAt = t; },
    setLayout(name) { layout = LAYOUT[name] || LAYOUT.timer; },
    // Free space for the mascot, as client pixels: the bottom of what is above it and the top of what is below
    setBand(topPx, bottomPx) {
      const r = canvas.getBoundingClientRect();
      if (Number.isFinite(topPx) && Number.isFinite(bottomPx) && bottomPx - topPx > 40) band = [topPx - r.top, bottomPx - r.top];
    },
    // Cursor position in window units (-1..1). Its velocity comes from the time between events, so the
    // shake and petting gestures read the same whatever the frame rate or the pointer's report rate.
    pointer(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const now = performance.now() / 1000, d = now - ptrAt;
      if (ptrAt < 0 || d > 0.2) { pvx = pvy = 0; ptrAt = now; spx = x; spy = y; }
      else if (d > 0.004) {
        const a = 1 - Math.exp(-d / 0.05);
        pvx += ((x - spx) / d - pvx) * a; pvy += ((y - spy) / d - pvy) * a;
        ptrAt = now; spx = x; spy = y;
        if (Math.abs(pvx) > 1.5 && Math.sign(pvx) !== shakeDir) { shake += 1; shakeDir = Math.sign(pvx); }
      }
      px = x; py = y; lastMove = t; note();
    },
    burst() { burst = 1; spinT = 0; spinDur = 1.1; hopT = 0; happyUntil = t + 1.8; kick(1.5); play('proud'); },
    setMusic(on) { if (on === music) return; music = on; if (on) { happyUntil = t + 1; kick(1.5); } else { ohUntil = t + 0.7; } note(); },
    hop() { hopT = 0; },
    react() { happyUntil = t + 0.9; kick(3); note(); },
    // Play one of the named expressions (wink, skeptic, worried, determined, relief, proud, shy, think,
    // leaf, hum, peek, glance, giggle). side: +1 toward the viewer's right, -1 left, omitted = random.
    express(name, s) { if (MOODS[name]) play(name, s); },
    // Small things the user does: a key press, a scroll, or a named action from the UI
    key(typing) { note(); kick(0.6); if (typing) { typingUntil = t + 1.4; pitchS.v -= 0.6; } else if (blinkT < 0) blinkAt = t; }, // nods along as you type
    wheel(dy) { note(); rollDir = dy > 0 ? -1 : 1; rollUntil = t + 0.7; kick(0.5); },
    action(name) {
      note();
      if (name === 'reset') {
        if (progress > 0.05 && Math.random() < 0.6) play('worried');      // throwing away progress: "aww"
        else { surpriseUntil = t + 0.5; blinkAt = t + 0.55; doubleBlink = true; }
        kick(1.8);
      } else if (name === 'skip') {
        if (running && phaseIdx === 0 && Math.random() < 0.5) play('skeptic'); // skipping focus: "really?"
        else { sideDir = Math.random() < 0.5 ? -1 : 1; sideUntil = t + 0.7; yawS.v += sideDir * 6; }
        kick(1.2);
      }
      else if (name === 'settings') { if (Math.random() < 0.5) curiousUntil = t + 1.6; else play('skeptic', 1); kick(0.8); }
      else if (name === 'saved') { if (Math.random() < 0.5) play('wink'); else happyUntil = t + 0.9; kick(1.5); }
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
      // Still wobbling from the last pull? Hand that wobble to the second slot, where it keeps springing
      // back on its own, and start this grab fresh at the point under the cursor (no jump, no drift).
      const size = (P3) => P3.reduce((a, s) => a + s.x * s.x + s.v * s.v * 0.01, 0);
      if (size(PA) > 1e-8 && size(PA) >= size(PB)) { grabB.copy(grabA); PA.forEach((s, i) => Object.assign(PB[i], s)); pullB.set(PB[0].x, PB[1].x, PB[2].x); }
      grabA.copy(hit.rest);
      // the grabbed point starts where it is drawn, moving the way it was moving
      const w = wAt(grabA.x, grabA.y, grabA.z, grabB);
      PA.forEach((s, i) => { s.x = s.T = pullB.getComponent(i) * w; s.v = PB[i].v * w; });
      pullA.set(0, 0, 0); grabStart.set(PA[0].x, PA[1].x, PA[2].x); pullTarget.copy(grabStart);
      camera.getWorldDirection(camDir); dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);
      dragW.copy(hit.point);
      grabbing = true; maxPull = 0; return true;
    },
    drag(cx, cy) {
      if (!grabbing) return;
      toNdc(cx, cy); ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(dragPlane, hitW) && Number.isFinite(hitW.x + hitW.y + hitW.z)) dragW.copy(hitW);
    },
    release() {
      if (!grabbing) return; grabbing = false; pullTarget.set(0, 0, 0); kick(1.5);
      // let go: the hand's pull keeps exactly its current shape and speed, then springs back with the other
      const w = wAt(grabA.x, grabA.y, grabA.z, grabB);
      PA.forEach((s, i) => { s.x -= pullB.getComponent(i) * w; s.v -= PB[i].v * w; s.T = 0; });
      if (maxPull < 0.06) return poke(grabA);  // barely moved: it was a boop
      if (maxPull > 0.8) dizzyUntil = t + 1.4;    // flung hard: sees stars
      else happyUntil = t + 0.8;                  // a gentle tug: giggles
    }
  };
}
