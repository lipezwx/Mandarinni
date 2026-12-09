// Mandarinni's mascot: the app icon brought to life. A toon-shaded mandarin with an ink outline and a
// 1930s rubber-hose cartoon face (arched eyes, notched bean pupils resting on puffed cheeks, a hooked
// nose, a wide smile with flicked corners). The face is painted live on a canvas and wrapped onto the
// front of the body, so it can blink, look around and change expression on every thing you do:
// hover, click, grab and stretch (Mario 64 style), shake the cursor, scroll, type, start, pause, skip,
// reset, finish a session, turn the music on, or leave it alone long enough to doze off.
// THREE is injected so web (CDN) and desktop (node_modules) can load it from different places.
//
// Performance: toon material, one face texture redrawn only when the expression changes, no
// post-processing, pixel ratio capped, 30 fps while nothing is happening, nothing drawn while hidden.

// ---------- The face, in the same coordinates as scripts/make-icons.py (a 1184 x 1120 drawing box)
const INK = '#1a0c06';
const FACE = {
  pupilL: 'M268,330 C265,270 340,255 390,295 C450,345 495,420 505,500 C510,545 505,575 520,590 C535,605 565,615 562,628 C555,640 530,615 500,605 C460,592 420,598 385,612 C355,625 340,650 325,648 C310,645 345,610 352,580 C360,545 345,500 340,475 C335,455 360,440 378,432 C390,425 380,412 355,408 C320,400 300,395 290,380 C275,360 268,345 268,330 Z',
  pupilR: 'M715,300 C712,245 790,228 845,268 C905,315 945,390 955,470 C960,510 958,540 972,560 C985,575 1015,585 1010,597 C1003,608 985,585 955,575 C915,562 870,565 835,578 C805,590 790,620 776,615 C765,610 795,585 800,560 C808,520 796,470 795,445 C795,420 815,405 828,398 C838,390 828,380 805,378 C770,374 745,362 732,345 C720,328 715,315 715,300 Z',
  archL: 'M172,326 C160,240 200,150 275,143 C352,136 422,196 468,276',
  archR: 'M624,298 C610,228 642,112 712,108 C782,104 862,152 914,242',
  nose: 'M654,612 C702,598 746,616 749,660 C751,700 712,722 642,726',
  flickL: 'M330,802 Q368,798 388,786 Q392,756 406,736',
  flickR: 'M958,752 Q926,748 904,772 Q896,742 872,720',
  closedL: 'M325,640 Q440,570 562,628', closedR: 'M776,612 Q890,548 1010,597',
  happyL: 'M330,610 Q445,455 556,605', happyR: 'M780,590 Q892,440 1004,585',
  strainL: 'M350,455 L490,530 L350,605', strainR: 'M990,435 L850,510 L990,585'
};
const FACE_C = [588, 520], FACE_W = 855;
// Where each pupil pivots: [centre x, cheek line y]
const EYE_L = [415, 610], EYE_R = [870, 590];

export function createScene(THREE, canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, powerPreference: 'low-power' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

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
  const squish = new THREE.Group(); head.add(squish); // squash and stretch

  // ---------- Toon shading: a few flat bands, like the icon's cel look
  const bands = new Uint8Array([120, 185, 235, 255]);
  const toonRamp = new THREE.DataTexture(bands, bands.length, 1, THREE.RedFormat);
  toonRamp.magFilter = toonRamp.minFilter = THREE.NearestFilter; toonRamp.needsUpdate = true;
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x1a0c06, side: THREE.BackSide });
  // Ink outline: the same shape drawn slightly bigger, back faces only (an "inverted hull")
  const outline = (mesh, s) => { const o = new THREE.Mesh(mesh.geometry, inkMat); o.scale.setScalar(s); mesh.add(o); return o; };

  // ---------- Body: warm peel, lighter on top and deeper underneath
  const geo = new THREE.SphereGeometry(1, 64, 48);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const cols = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0xffb560), mid = new THREE.Color(0xf98a2c), bottom = new THREE.Color(0xd4561a), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const y = v.y;
    v.y *= 0.9; v.x *= 1.02; v.z *= 0.96;
    pos.setXYZ(i, v.x, v.y, v.z);
    if (y > 0) c.copy(mid).lerp(top, y * 0.8); else c.copy(mid).lerp(bottom, Math.min(1, -y * 1.1));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const base = Float32Array.from(pos.array); // rest shape, for grab-and-stretch and for placing the face
  geo.setAttribute('aRest', new THREE.BufferAttribute(base, 3));
  const body = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, emissive: 0x3a1400, emissiveIntensity: 0.35, toneMapped: false }));
  squish.add(body);
  outline(body, 1.045);

  // ---------- Face: a canvas painted like the icon, wrapped onto the front of the body.
  // It shares the body's geometry, so it stretches when you grab the mandarin. Each vertex is placed on
  // the canvas by its rest position seen from the front, so the face looks exactly like the icon head-on.
  const FS = 1.05;   // rest units covered by half the canvas
  const FHALF = 0.7; // half the face's width, in rest units
  const faceCanvas = document.createElement('canvas'); faceCanvas.width = faceCanvas.height = 1024;
  const fx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  const facePaths = Object.fromEntries(Object.entries(FACE).map(([k, d]) => [k, new Path2D(d)]));
  const faceMesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { uFace: { value: faceTex } },
    vertexShader: `attribute vec3 aRest; varying vec2 vUv; varying float vFront;
      void main(){ vUv = aRest.xy / ${(2 * FS).toFixed(3)} + .5; vFront = aRest.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D uFace; varying vec2 vUv; varying float vFront;
      void main(){ if (vFront < .05) discard; vec4 c = texture2D(uFace, vUv);
        gl_FragColor = vec4(c.rgb, c.a * smoothstep(.05, .2, vFront));
        #include <colorspace_fragment>
      }`
  }));
  faceMesh.renderOrder = 1;
  squish.add(faceMesh);

  // Expression state, eased every frame and painted when it changes
  const F = { gx: 0, gy: 0, lid: 1, pupil: 1, arch: 0, open: 0, wide: 0, blush: 0.35, eyes: 'open', mouth: 'smile', spin: 0 };
  let faceKey = '';
  function paintFace() {
    const key = [F.eyes, F.mouth, F.gx, F.gy, F.lid, F.pupil, F.arch, F.open, F.wide, F.blush, F.eyes === 'dizzy' ? F.spin : 0]
      .map((x) => (typeof x === 'number' ? x.toFixed(2) : x)).join('|');
    if (key === faceKey) return;
    faceKey = key;
    const W = faceCanvas.width, px = W / (2 * FS);
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, W, W);
    fx.translate(W / 2, W / 2);
    // shine on the peel (upper left), like the icon
    fx.strokeStyle = fx.fillStyle = 'rgba(255,228,182,.8)'; fx.lineCap = 'round';
    fx.lineWidth = 0.065 * px;
    fx.beginPath(); fx.arc(0, 0, 0.8 * px, Math.PI * 1.13, Math.PI * 1.3); fx.stroke();
    fx.beginPath(); fx.arc(Math.cos(Math.PI * 1.05) * 0.8 * px, Math.sin(Math.PI * 1.05) * 0.8 * px, 0.032 * px, 0, 7); fx.fill();
    // face, scaled so it is 2 * FHALF rest units wide
    const k = (2 * FHALF * px) / FACE_W;
    fx.translate(0, 0.02 * px); fx.scale(k, k); fx.translate(-FACE_C[0], -FACE_C[1]);
    // cheeks
    for (const [x, y] of [[360, 700], [940, 680]]) {
      const g = fx.createRadialGradient(x, y, 0, x, y, 150);
      g.addColorStop(0, `rgba(255,70,80,${(F.blush * 0.55).toFixed(3)})`); g.addColorStop(1, 'rgba(255,70,80,0)');
      fx.fillStyle = g; fx.fillRect(x - 150, y - 150, 300, 300);
    }
    fx.fillStyle = fx.strokeStyle = INK; fx.lineWidth = 26; fx.lineCap = fx.lineJoin = 'round';
    // arches
    fx.save(); fx.translate(0, F.arch); fx.stroke(facePaths.archL); fx.stroke(facePaths.archR); fx.restore();
    // eyes
    const ox = F.gx * 34, oy = -F.gy * 26;
    if (F.eyes === 'open' && F.lid > 0.12) {
      for (const [p, [cx, by]] of [[facePaths.pupilL, EYE_L], [facePaths.pupilR, EYE_R]]) {
        fx.save(); fx.translate(cx + ox, by + oy * F.lid); fx.scale(F.pupil, F.lid * F.pupil); fx.translate(-cx, -by); fx.fill(p); fx.restore();
      }
    } else if (F.eyes === 'dizzy') {
      for (const [cx, cy] of [[410, 470], [865, 450]]) {
        fx.save(); fx.translate(cx, cy); fx.rotate(F.spin); fx.lineWidth = 20; fx.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) { const r = a * 9; a ? fx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : fx.moveTo(0, 0); }
        fx.stroke(); fx.restore();
      }
    } else {
      const pair = F.eyes === 'happy' ? ['happyL', 'happyR'] : F.eyes === 'strain' ? ['strainL', 'strainR'] : ['closedL', 'closedR'];
      fx.save(); fx.lineWidth = 30; fx.stroke(facePaths[pair[0]]); fx.stroke(facePaths[pair[1]]); fx.restore();
    }
    // nose
    fx.stroke(facePaths.nose);
    // mouth
    if (F.mouth === 'o') {
      fx.beginPath(); fx.ellipse(646, 850, 46 + F.open * 26, 56 + F.open * 40, 0, 0, 7); fx.fill();
    } else if (F.mouth === 'flat') {
      fx.beginPath(); fx.moveTo(548, 858); fx.quadraticCurveTo(646, 874, 744, 852); fx.stroke();
    } else {
      // the icon's smile; "open" turns it into a laughing mouth with a tongue, "wide" stretches it
      fx.save(); fx.translate(646, 800); fx.scale(1 + F.wide * 0.12, 1 + F.wide * 0.08); fx.translate(-646, -800);
      if (F.open > 0.04) {
        const d = F.open;
        const m = new Path2D(`M388,786 C424,${868 + d * 70} 522,${928 + d * 80} 640,${931 + d * 80} C760,${934 + d * 80} 858,${878 + d * 70} 904,772 Q646,${812 - d * 10} 388,786 Z`);
        fx.fill(m);
        fx.save(); fx.clip(m); fx.fillStyle = '#ff6b6b'; fx.beginPath(); fx.ellipse(646, 935 + d * 80, 150, 70 + d * 40, 0, 0, 7); fx.fill(); fx.restore();
        fx.stroke(m);
      } else {
        fx.beginPath(); fx.moveTo(388, 786); fx.bezierCurveTo(424, 868, 522, 928, 640, 931); fx.bezierCurveTo(760, 934, 858, 878, 904, 772); fx.stroke();
      }
      fx.stroke(facePaths.flickL); fx.stroke(facePaths.flickR);
      fx.restore();
    }
    faceTex.needsUpdate = true;
  }

  // ---------- Stem and leaf on top, inked like the icon; the leaf wobbles behind head movement
  const leafRoot = new THREE.Group(); leafRoot.position.set(0, 0.86, 0); squish.add(leafRoot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.18, 12), new THREE.MeshToonMaterial({ color: 0x7a4524, gradientMap: toonRamp, toneMapped: false }));
  stem.position.y = 0.07; leafRoot.add(stem); outline(stem, 1.35);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.bezierCurveTo(0.12, 0.2, 0.42, 0.22, 0.62, 0.1); shape.bezierCurveTo(0.45, -0.08, 0.18, -0.1, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 18 });
  leafGeo.computeBoundingBox();
  const lc = leafGeo.boundingBox.getCenter(new THREE.Vector3());
  leafGeo.translate(-lc.x, -lc.y, -lc.z); // centred, so its outline scales evenly
  const leafPivot = new THREE.Group(); leafPivot.position.y = 0.14; leafRoot.add(leafPivot);
  const leafHolder = new THREE.Group(); leafHolder.rotation.set(-0.35, 0.5, 0.45); leafPivot.add(leafHolder);
  const leaf = new THREE.Mesh(leafGeo, new THREE.MeshToonMaterial({ color: 0x66c45a, gradientMap: toonRamp, emissive: 0x0d2a06, emissiveIntensity: 0.4, toneMapped: false }));
  leaf.position.copy(lc); leafHolder.add(leaf);
  const leafInk = outline(leaf, 1); leafInk.scale.set(1.08, 1.2, 2.2);

  // ---------- Grab and stretch (Mario 64 title screen style)
  // One pull vector, applied to the vertices around the grab point with a soft falloff. While held it
  // follows the cursor; on release a loose spring snaps it back so the whole blob wobbles like jelly.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), dragPlane = new THREE.Plane();
  const grabLocal = new THREE.Vector3(), pull = new THREE.Vector3(), pullV = new THREE.Vector3(), pullTarget = new THREE.Vector3();
  const hitW = new THREE.Vector3(), tmp = new THREE.Vector3(), camDir = new THREE.Vector3();
  let grabbing = false, deformed = false;
  const SIGMA2 = 0.32;
  const weight = (x, y, z) => { const dx = x - grabLocal.x, dy = y - grabLocal.y, dz = z - grabLocal.z; return Math.exp(-(dx * dx + dy * dy + dz * dz) / SIGMA2); };
  function toNdc(cx, cy) { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) { ndc.set(0, 0); return; } ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); }
  function hitBody(cx, cy) { toNdc(cx, cy); ray.setFromCamera(ndc, camera); return ray.intersectObject(body, false)[0]; }
  function applyDeform() {
    const a = pos.array, len = pull.length();
    if (len < 1e-4 && !grabbing) { if (deformed) { a.set(base); pos.needsUpdate = true; geo.computeVertexNormals(); deformed = false; } return; }
    for (let i = 0; i < a.length; i += 3) {
      const w = weight(base[i], base[i + 1], base[i + 2]);
      a[i] = base[i] + pull.x * w; a[i + 1] = base[i + 1] + pull.y * w; a[i + 2] = base[i + 2] + pull.z * w;
    }
    pos.needsUpdate = true; geo.computeVertexNormals(); deformed = true;
  }
  // Eyes and leaf ride on the deformed surface
  const ride = (obj) => { const w = weight(obj.position.x, obj.position.y, obj.position.z); obj.position.addScaledVector(pull, w); };

  // ---------- Light: soft and warm, like a desk lamp in a dark room
  scene.add(new THREE.HemisphereLight(0xfff1e2, 0x3a2418, 1.5));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(-2.5, 3.5, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffb27a, 0.8); fill.position.set(3, -1, 3); scene.add(fill);
  const back = new THREE.DirectionalLight(0xff7a3a, 1.6); back.position.set(2, 2, -4); scene.add(back);

  // ---------- Progress halo: thin core torus + wide faint bloom torus + a glowing comet head
  const ringUniforms = { uP: { value: 0 }, uA: { value: accent }, uB: { value: hot }, uOn: { value: 0 } };
  const ringVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
  const ringFrag = (core) => `uniform float uP, uOn; uniform vec3 uA, uB; varying vec2 vUv;
    void main(){ float a = vUv.x; float filled = step(a, uP);
      float head = 0.;
      float edge = ${core ? '1.' : 'pow(1. - abs(vUv.y - .5) * 2., 2.)'};
      vec3 c = mix(uA, uB, a) * (1. + head * 1.6);
      gl_FragColor = vec4(c, (${core ? '.08' : '0.'} + filled * ${core ? '.85' : '.22'} + head * ${core ? '1.4' : '.6'}) * edge * uOn); }`;
  for (const [tube, core] of [[0.012, true]]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.5, tube, core ? 6 : 10, 240), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: ringUniforms, vertexShader: ringVert, fragmentShader: ringFrag(core)
    }));
    m.rotation.z = -Math.PI / 2; m.scale.x = -1; // start at 12 o'clock, run clockwise
    halo.add(m);
  }
  const comet = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), new THREE.MeshBasicMaterial({ color: 0xf2e8da, transparent: true }));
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
  // Layouts: [avatar y, avatar scale, halo on]. In the timer the avatar peeks over the digits.
  // Layouts: [avatar y, avatar scale, ring on]. Big and centred everywhere; the ring circles the avatar.
  const LAYOUT = { welcome: [0.9, 0.78, 0], timer: [0.32, 0.92, 1], mini: [0.22, 0.95, 1] };
  const targetY = () => layout[0];
  let layout = LAYOUT.welcome, ly = 0.62, ls = 0.3, lr = 0;
  let progress = 0, shown = 0, run = 0, running = false, burst = 0, music = false;
  let px = 0, py = 0, lastMove = -10, lookX = 0, lookY = 0, lookD = 1;
  let sq = 0, sqV = 0;      // squash spring: + squashed, - stretched
  let leafA = 0, leafV = 0; // leaf wobble spring
  let prevYaw = 0, prevPx = 0, prevPy = 0;
  let blinkAt = 2, blinkT = -1, doubleBlink = false, happyUntil = 0, spin = 0, spinAngle = 0, hopT = -1;
  // Reactions: each is "until" a time on the scene clock
  let surpriseUntil = 0, dizzyUntil = 0, ohUntil = 0, sideUntil = 0, sideDir = 1, rollUntil = 0, rollDir = 0;
  let typingUntil = 0, curiousUntil = 0, lastInput = 0, hovered = false, maxPull = 0, shake = 0, lastVx = 0;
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
  function frame(now) {
    acc += Math.min((now - last) / 1000, 0.1); last = now;
    // Full rate while something moves; 30 fps when idle.
    const busy = grabbing || deformed || hovered || t < dizzyUntil || t < happyUntil || t < surpriseUntil || running || music || t - lastMove < 1.5 || burst > 0.02 || Math.abs(sqV) > 0.02 || blinkT >= 0 || hopT >= 0 ||
      Math.abs(lr - layout[2]) > 0.01 || Math.abs(ly - targetY()) > 0.01;
    if (!busy && acc < 1 / 30) return;
    const dt = Math.min(acc, 0.05); acc = 0; t += dt;
    const k = 1 - Math.exp(-dt * 4), m = reduce ? 0.3 : 1;

    run = lerp(run, running ? 1 : 0, k);
    ly = lerp(ly, targetY(), k); ls = lerp(ls, layout[1], k * 0.9); lr = lerp(lr, layout[2], k);
    shown = lerp(shown, progress, 1 - Math.exp(-dt * 8));
    burst *= Math.exp(-dt * 2.2);
    accent.lerp(accentTarget, k * 0.6); hot.lerp(hotTarget, k * 0.6);

    rig.position.y = ly + Math.sin(t * 1.2) * 0.03 * m;
    rig.scale.setScalar(ls);
    halo.position.y = ly; halo.scale.setScalar(ls * 0.82);

    // What to look at: the cursor, measured from where the avatar sits on screen.
    // After a few quiet seconds it looks around on its own (down at the timer while focusing).
    proj.set(0, ly, 0).project(camera);
    let tx, ty;
    const idle = t - lastInput;
    if (t < sideUntil) { tx = sideDir * 1.2; ty = 0.1; }
    else if (t < rollUntil) { tx = Math.sin((rollUntil - t) * 9) * 0.25; ty = rollDir; }
    else if (t < typingUntil) { tx = Math.sin(t * 2) * 0.15; ty = -0.9; }
    else if (t < curiousUntil) { tx = 0.9; ty = 0.25; }
    else if (t - lastMove < 4) { tx = px - proj.x; ty = -py - proj.y; }
    else if (running) { tx = Math.sin(t * 0.3) * 0.25; ty = -0.55 + Math.sin(t * 0.5) * 0.08; }
    else { tx = Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.13) * 0.3; ty = Math.sin(t * 0.29) * 0.3; }
    const kl = 1 - Math.exp(-dt * 7);
    lookX = lerp(lookX, clamp(tx, -1.4, 1.4), kl);
    lookY = lerp(lookY, clamp(ty, -1.4, 1.4), kl);
    lookD = lerp(lookD, Math.min(1, Math.hypot(tx, ty)), kl);

    // Head turns toward the target; music adds a gentle nod
    const nod = music ? Math.sin(t * Math.PI * 1.45) * 0.06 * m : 0;
    const yaw = clamp(lookX, -1, 1) * 0.6 * m;
    head.rotation.y = yaw;
    head.rotation.x = clamp(-lookY, -1, 1) * 0.42 * m + nod;
    head.rotation.z = -clamp(lookX, -1, 1) * 0.08 * m + Math.sin(t * 0.8) * 0.03 * m + (t < curiousUntil ? 0.18 : 0);

    // Shaking the cursor back and forth makes it dizzy
    const vx = (px - prevPx) / Math.max(dt, 1e-3);
    if (Math.abs(vx) > 1.5 && Math.sign(vx) !== Math.sign(lastVx)) { shake += 1; lastVx = vx; }
    shake *= Math.exp(-dt * 1.2);
    if (shake > 5 && !grabbing) { shake = 0; dizzyUntil = t + 1.8; kick(2); }

    // Blinks on a random rhythm, sometimes twice
    if (blinkT < 0 && t > blinkAt) blinkT = 0;
    let blink = 1;
    if (blinkT >= 0) {
      blinkT += dt; const d = 0.16;
      blink = 1 - Math.sin(Math.min(blinkT / d, 1) * Math.PI);
      if (blinkT > d) {
        blinkT = -1;
        if (doubleBlink) { doubleBlink = false; blinkAt = t + 2 + Math.random() * 4; }
        else { doubleBlink = Math.random() < 0.22; blinkAt = t + (doubleBlink ? 0.1 : 2 + Math.random() * 4); }
      }
    }

    // Pick the expression for this moment (first match wins), then ease toward it
    const stretch = pull.length();
    if (grabbing) maxPull = Math.max(maxPull, stretch);
    const asleep = idle > 45 && !running && !music && !grabbing;
    const sleepy = idle > 18 && !running && !grabbing;
    let eyesM = 'open', mouthM = 'smile', lidT = 1, pupilT = 1, archT = 0, openT = 0, wideT = 0, blushT = 0.35;
    if (t < dizzyUntil) { eyesM = 'dizzy'; mouthM = 'o'; openT = 0.2; archT = -10; }
    else if (grabbing && stretch > 0.55) { eyesM = 'strain'; mouthM = 'smile'; openT = 0.5; blushT = 0.8; archT = 12; }
    else if (grabbing) { mouthM = 'o'; pupilT = 0.78; archT = -28; openT = 0.3; blushT = 0.5; }
    else if (t < surpriseUntil) { mouthM = 'o'; pupilT = 0.8; archT = -34; openT = 0.5; }
    else if (t < happyUntil) { eyesM = 'happy'; openT = 0.75; wideT = 0.6; blushT = 0.75; archT = -8; }
    else if (asleep) { eyesM = 'closed'; mouthM = 'o'; openT = 0.05 + Math.max(0, Math.sin(t * 1.3)) * 0.25; archT = 10; blushT = 0.25; }
    else if (sleepy) { lidT = 0.42; wideT = -0.3; archT = 12; }
    else if (t < ohUntil) { mouthM = 'o'; archT = -18; }
    else if (hovered) { pupilT = 1.12; openT = 0.35; wideT = 0.4; blushT = 0.7; archT = -10; }
    else if (music) { eyesM = Math.sin(t * Math.PI * 0.725) > 0.55 ? 'happy' : 'open'; wideT = 0.3; openT = 0.15; blushT = 0.5; }
    else if (running) { archT = 8; wideT = -0.1; }
    else if (progress > 0.001 && progress < 0.999) { mouthM = 'flat'; archT = 4; } // paused mid-session: "hm"
    F.eyes = eyesM; F.mouth = mouthM;
    const kf = 1 - Math.exp(-dt * 12);
    F.lid = lerp(F.lid, lidT, kf); F.pupil = lerp(F.pupil, pupilT, kf); F.arch = lerp(F.arch, archT, kf);
    F.open = lerp(F.open, openT, kf); F.wide = lerp(F.wide, wideT, kf); F.blush = lerp(F.blush, blushT, kf * 0.5);
    F.gx = lerp(F.gx, clamp(lookX, -1, 1), kl); F.gy = lerp(F.gy, clamp(lookY, -1, 1), kl);
    F.spin += dt * 9;
    const lidNow = F.lid * blink;
    const keep = F.lid; F.lid = lidNow; paintFace(); F.lid = keep;

    // Squash and stretch: a spring kicked by cursor speed, clicks, hops and the beat
    const speed = Math.hypot(px - prevPx, py - prevPy) / Math.max(dt, 1e-3); prevPx = px; prevPy = py;
    sqV += clamp(speed, 0, 6) * 0.004 * m;
    if (music) sqV += Math.max(0, Math.sin(t * Math.PI * 2.9)) * 0.02 * m;
    sqV += (-120 * sq - 9 * sqV) * dt; sq += sqV * dt;
    const breathe = Math.sin(t * (running ? 2 : 1.1)) * 0.012 * m;
    squish.scale.set(1 + sq * 0.6 + breathe, 1 - sq + breathe, 1 + sq * 0.6 + breathe);
    squish.position.y = -sq * 0.4;

    // A hop (session start) and a hop with a happy spin (session end)
    if (hopT >= 0) { hopT += dt; if (hopT > 0.7) hopT = -1; }
    head.position.y = hopT >= 0 ? Math.sin((hopT / 0.7) * Math.PI) * 0.35 : 0;
    spinAngle += dt * spin; spin *= Math.exp(-dt * 2);
    if (spin < 0.1) spinAngle = lerp(spinAngle, Math.round(spinAngle / (Math.PI * 2)) * Math.PI * 2, Math.min(1, k * 2));
    squish.rotation.y = spinAngle;

    // Leaf: secondary motion trailing head turns and squishes
    const yawV = (yaw - prevYaw) / Math.max(dt, 1e-3); prevYaw = yaw;
    leafV += (-60 * leafA - 5 * leafV - yawV * 4 - sqV * 3) * dt; leafA += leafV * dt;
    leafPivot.rotation.z = clamp(leafA, -0.6, 0.6) * m + Math.sin(t * 1.7) * 0.05 * m;

    // Pull spring: stiff toward the cursor while held, loose and bouncy on release
    const ks = grabbing ? 260 : 70, cs = grabbing ? 26 : 3.2;
    pullV.addScaledVector(tmp.copy(pull).sub(pullTarget), -ks * dt).multiplyScalar(Math.max(0, 1 - cs * dt));
    pull.addScaledVector(pullV, dt);
    applyDeform();
    leafRoot.position.set(0, 0.86, 0); ride(leafRoot);

    ringUniforms.uP.value = shown; ringUniforms.uOn.value = lr;
    const ang = Math.PI / 2 - shown * Math.PI * 2;
    comet.position.set(Math.cos(ang) * 1.5, Math.sin(ang) * 1.5, 0.01);
    comet.material.opacity = lr * (0.75 + 0.25 * Math.sin(t * 4));
    halo.rotation.set(clamp(py, -1, 1) * 0.08 * m, clamp(px, -1, 1) * 0.12 * m, 0);
    pMat.uniforms.uTime.value = t * (1 + run * 1.2) * m;
    pMat.uniforms.uBurst.value = burst;
    pMat.uniforms.uOpacity.value = 0.4 + run * 0.35;
    heal();
    renderer.render(scene, camera);
  }
  // Safety net: if any motion value ever turns invalid (NaN or Infinity), reset it instead of letting the
  // mascot vanish. Also caps the stretch so a runaway spring can never fling vertices off screen.
  const ok = (...v) => v.every(Number.isFinite);
  let warned = 0;
  const report = (what) => { if (warned++ < 5) console.warn('Mandarinni: reset mascot ' + what); };
  function heal() {
    if (!ok(pull.x, pull.y, pull.z, pullV.x, pullV.y, pullV.z) || pull.length() > 3) {
      report('stretch'); pull.set(0, 0, 0); pullV.set(0, 0, 0); pullTarget.set(0, 0, 0); grabbing = false;
      pos.array.set(base); pos.needsUpdate = true; geo.computeVertexNormals(); deformed = false;
    }
    if (!ok(sq, sqV) || Math.abs(sq) > 0.6) { report('squash'); sq = 0; sqV = 0; squish.scale.set(1, 1, 1); squish.position.y = 0; }
    if (!ok(leafA, leafV)) { report('leaf'); leafA = 0; leafV = 0; leafPivot.rotation.z = 0; }
    if (!ok(spinAngle, spin)) { report('spin'); spinAngle = 0; spin = 0; squish.rotation.y = 0; }
    if (!ok(lookX, lookY, lookD, px, py)) { report('gaze'); lookX = lookY = 0; lookD = 1; px = py = 0; head.rotation.set(0, 0, 0); }
    if (!ok(head.position.y)) { report('hop'); hopT = -1; head.position.y = 0; }
    if (!ok(ly, ls)) { report('layout'); ly = targetY(); ls = layout[1]; }
  }
  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else { last = performance.now(); acc = 0; renderer.setAnimationLoop(frame); }
  });

  const kick = (v) => { sqV += v; };
  // Any input wakes it; waking from a doze is a little startling
  function note() {
    if (t - lastInput > 45 && !running && !music) { surpriseUntil = t + 0.7; kick(2.2); blinkAt = t + 0.75; }
    lastInput = t;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { happyUntil = t + 1.2; kick(1.5); note(); } });
  document.documentElement.addEventListener('pointerleave', () => { hovered = false; lastMove = t - 4; });
  return {
    setProgress(p) { progress = Math.min(1, Math.max(0, p)); },
    setRunning(r) {
      if (r === running) return;
      if (!r && progress > 0.001 && progress < 0.999) ohUntil = t + 0.8; // paused: "oh"
      running = r;
    },
    setPhase(i) { const col = PHASE[i] || PHASE[0]; accentTarget.set(col[0]); hotTarget.set(col[1]); kick(1.2); blinkAt = t; },
    setLayout(name) { layout = LAYOUT[name] || LAYOUT.timer; },
    pointer(x, y) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; px = x; py = y; lastMove = t; note(); },
    burst() { burst = 1; spin = 14; hopT = 0; happyUntil = t + 1.6; kick(2.5); },
    setMusic(on) { music = on; if (on) { happyUntil = t + 1; kick(1.5); } else { ohUntil = t + 0.7; } note(); },
    hop() { hopT = 0; kick(2); },
    react() { happyUntil = t + 0.9; kick(3); note(); },
    // Small things the user does: a key press, a scroll, or a named action from the UI
    key(typing) { note(); kick(0.6); if (typing) typingUntil = t + 1.4; else if (blinkT < 0) blinkAt = t; },
    wheel(dy) { note(); rollDir = dy > 0 ? -1 : 1; rollUntil = t + 0.7; kick(0.5); },
    action(name) {
      note();
      if (name === 'reset') { surpriseUntil = t + 0.5; blinkAt = t + 0.55; doubleBlink = true; kick(1.8); }
      else if (name === 'skip') { sideDir = Math.random() < 0.5 ? -1 : 1; sideUntil = t + 0.7; spin = 7; kick(1.4); }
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
      grabLocal.copy(body.worldToLocal(hit.point.clone()));
      camera.getWorldDirection(camDir); dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);
      grabbing = true; maxPull = 0; pullTarget.set(0, 0, 0); return true;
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
      if (maxPull > 0.8) dizzyUntil = t + 1.4; // flung hard: sees stars
      else happyUntil = t + 0.8;               // a gentle tug: giggles
    }
  };
}
