// Mandarinni's mascot: a soft, squishy clay-orange blob with black capsule eyes and a leaf on top,
// in the spirit of Grok Bot avatars. It turns its head and eyes toward the cursor, blinks, squishes,
// and reacts to clicks, sessions and music. Around it: a progress halo and drifting dust.
// THREE is injected so web (CDN) and desktop (node_modules) can load it from different places.
//
// Performance: one matte material for the body, tiny eye meshes, no post-processing, pixel ratio capped,
// antialias only on low-DPI screens, 30 fps while nothing is happening, nothing drawn while hidden.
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

  // ---------- Body: clay blob, lighter on top and warmer underneath (vertex colours act as soft clay AO)
  const geo = new THREE.SphereGeometry(1, 64, 48);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const cols = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0xffa44a), mid = new THREE.Color(0xff8424), bottom = new THREE.Color(0xd9540c), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const y = v.y;
    v.y *= 0.9; v.x *= 1.02; v.z *= 0.96;
    pos.setXYZ(i, v.x, v.y, v.z);
    if (y > 0) c.copy(mid).lerp(top, y * 0.9); else c.copy(mid).lerp(bottom, Math.min(1, -y * 1.1));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, emissive: 0x2a0e00, emissiveIntensity: 0.6 }));
  squish.add(body);

  // Soft warm rim, like light passing through the edge of the clay
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, depthFunc: THREE.LessEqualDepth,
    uniforms: { uC: { value: new THREE.Color(0xffb36a) }, uPow: { value: 0.35 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uPow; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1. - max(dot(vN, vV), 0.), 3.); gl_FragColor = vec4(uC, f * uPow); }`
  });
  squish.add(new THREE.Mesh(geo, rimMat));

  // ---------- Eyes: black capsules sitting on the face, each with a small shine
  const eyeGeo = new THREE.CapsuleGeometry(0.085, 0.16, 6, 16);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.22, metalness: 0 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const happyGeo = new THREE.TorusGeometry(0.085, 0.03, 8, 20, Math.PI);
  const eyes = [-1, 1].map((side) => {
    const g = new THREE.Group();
    const capsule = new THREE.Mesh(eyeGeo, eyeMat); capsule.scale.z = 0.5;
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), shineMat); shine.position.set(-0.03, 0.08, 0.05);
    const happy = new THREE.Mesh(happyGeo, eyeMat); happy.visible = false; happy.position.y = -0.02;
    g.add(capsule, shine, happy); squish.add(g);
    return { g, capsule, shine, happy, side };
  });
  // Put an object on the blob's surface at face coordinates (x, y), facing outward
  const n = new THREE.Vector3();
  function onFace(obj, x, y, lift = 0.995) {
    n.set(x / 1.02, y / 0.9, 0); n.z = Math.sqrt(Math.max(0.02, 1 - n.x * n.x - n.y * n.y));
    obj.position.set(n.x * 1.02 * lift, n.y * 0.9 * lift, n.z * 0.96 * lift);
    obj.lookAt(obj.position.x * 3, obj.position.y * 3, obj.position.z * 3);
  }

  // ---------- Leaf on top: short stem and a glossy leaf that wobbles behind head movement
  const leafRoot = new THREE.Group(); leafRoot.position.set(0, 0.86, 0); squish.add(leafRoot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x4f6b22, roughness: 0.6 }));
  stem.position.y = 0.06; leafRoot.add(stem);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(0.22, 0.2, 0.62, 0.02); shape.quadraticCurveTo(0.26, -0.16, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 18 });
  leafGeo.translate(0, 0, -0.0125);
  const leafPivot = new THREE.Group(); leafPivot.position.y = 0.12; leafRoot.add(leafPivot);
  const leaf = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x5fbd45, roughness: 0.42, emissive: 0x0d2a06, emissiveIntensity: 0.5 }));
  leaf.rotation.set(-0.35, 0.5, 0.55); leafPivot.add(leaf);

  // ---------- Light: soft and warm, like a desk lamp in a dark room
  scene.add(new THREE.HemisphereLight(0xfff1e2, 0x3a2418, 1.5));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(-2.5, 3.5, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffb27a, 0.8); fill.position.set(3, -1, 3); scene.add(fill);
  const back = new THREE.DirectionalLight(0xff7a3a, 1.6); back.position.set(2, 2, -4); scene.add(back);

  // ---------- Glow sprites
  const ac = document.createElement('canvas'); ac.width = ac.height = 128;
  const ag = ac.getContext('2d'), grd = ag.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  ag.fillStyle = grd; ag.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(ac);
  const sprite = (parent, color, opacity, size, x, y, z) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
    s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s); return s;
  };
  const aura = sprite(rig, 0xff8a2a, 0.22, 3.6, 0, -0.1, -1.4);

  // ---------- Progress halo: thin core torus + wide faint bloom torus + a glowing comet head
  const ringUniforms = { uP: { value: 0 }, uA: { value: accent }, uB: { value: hot }, uOn: { value: 0 } };
  const ringVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
  const ringFrag = (core) => `uniform float uP, uOn; uniform vec3 uA, uB; varying vec2 vUv;
    void main(){ float a = vUv.x; float filled = step(a, uP);
      float head = exp(-pow((a - uP) * ${core ? '55.' : '18.'}, 2.));
      float edge = ${core ? '1.' : 'pow(1. - abs(vUv.y - .5) * 2., 2.)'};
      vec3 c = mix(uA, uB, a) * (1. + head * 1.6);
      gl_FragColor = vec4(c, (${core ? '.08' : '0.'} + filled * ${core ? '.85' : '.22'} + head * ${core ? '1.4' : '.6'}) * edge * uOn); }`;
  for (const [tube, core] of [[0.013, true], [0.09, false]]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.5, tube, core ? 6 : 10, 240), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: ringUniforms, vertexShader: ringVert, fragmentShader: ringFrag(core)
    }));
    m.rotation.z = -Math.PI / 2; m.scale.x = -1; // start at 12 o'clock, run clockwise
    halo.add(m);
  }
  const comet = sprite(halo, 0xffffff, 1, 0.24, 0, 1.5, 0.01);

  // ---------- Dust: warm-white motes, one in five orange
  const N = reduce ? 80 : 220;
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
        gl_PointSize = (1.5 + aSeed * 4.) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv; vA = .3 + .7 * fract(aSeed * 7.31); vS = aSeed; }`,
    fragmentShader: `uniform vec3 uA, uB; uniform float uOpacity; varying float vA; varying float vS;
      void main(){ float d = length(gl_PointCoord - .5);
        vec3 c = vS > .8 ? mix(uA, uB, (vS - .8) * 5.) : vec3(.93, .89, .82);
        gl_FragColor = vec4(c, smoothstep(.5, 0., d) * vA * uOpacity * (vS > .8 ? 1. : .55)); }`
  });
  halo.add(new THREE.Points(pg, pMat));

  // ---------- State
  // Layouts: [avatar y, avatar scale, halo on]. In the timer the avatar peeks over the digits.
  // A null y means "sit on top of the timer digits", measured from the page (see setAnchor).
  const LAYOUT = { welcome: [0.95, 0.58, 0], timer: [null, 0.4, 1], mini: [null, 0.62, 1] };
  let anchorClientY = null;
  const anchorY = (scale) => {
    const h = canvas.clientHeight || 1;
    if (anchorClientY == null) return 0.9;
    const world = (1 - 2 * anchorClientY / h) * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    return world + 0.9 * scale * 0.72; // overlap the digits by about a quarter of its height
  };
  const targetY = () => (layout[0] == null ? anchorY(layout[1]) : layout[0]);
  let layout = LAYOUT.welcome, ly = 0.62, ls = 0.2, lr = 0;
  let progress = 0, shown = 0, run = 0, running = false, burst = 0, music = false;
  let px = 0, py = 0, lastMove = -10, lookX = 0, lookY = 0, lookD = 1;
  let sq = 0, sqV = 0;      // squash spring: + squashed, - stretched
  let leafA = 0, leafV = 0; // leaf wobble spring
  let prevYaw = 0, prevPx = 0, prevPy = 0;
  let blinkAt = 2, blinkT = -1, doubleBlink = false, happyUntil = 0, spin = 0, spinAngle = 0, hopT = -1;
  let t = 0, last = performance.now(), acc = 0;
  const white = new THREE.Color(0xffffff), proj = new THREE.Vector3();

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
    const busy = running || music || t - lastMove < 1.5 || burst > 0.02 || Math.abs(sqV) > 0.02 || blinkT >= 0 || hopT >= 0 ||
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

    // What to look at: the cursor, measured from where the avatar sits on screen.
    // After a few quiet seconds it looks around on its own (down at the timer while focusing).
    proj.set(0, ly, 0).project(camera);
    let tx, ty;
    if (t - lastMove < 4) { tx = px - proj.x; ty = -py - proj.y; }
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
    head.rotation.z = -clamp(lookX, -1, 1) * 0.08 * m + Math.sin(t * 0.8) * 0.03 * m;

    // Eyes slide across the face toward the target, and cross slightly when the cursor comes close
    const ex = clamp(lookX, -1, 1) * 0.16, ey = clamp(lookY, -1, 1) * 0.12;
    const converge = (1 - lookD) * 0.05;
    for (const e of eyes) onFace(e.g, e.side * (0.25 - converge) + ex, 0.06 + ey);

    // Blinks on a random rhythm, sometimes twice
    if (blinkT < 0 && t > blinkAt) blinkT = 0;
    let lid = 1;
    if (blinkT >= 0) {
      blinkT += dt; const d = 0.16;
      lid = 1 - Math.sin(Math.min(blinkT / d, 1) * Math.PI) * 0.92;
      if (blinkT > d) {
        blinkT = -1;
        if (doubleBlink) { doubleBlink = false; blinkAt = t + 2 + Math.random() * 4; }
        else { doubleBlink = Math.random() < 0.22; blinkAt = t + (doubleBlink ? 0.1 : 2 + Math.random() * 4); }
      }
    }
    const happy = t < happyUntil;
    for (const e of eyes) {
      e.capsule.visible = e.shine.visible = !happy;
      e.happy.visible = happy;
      e.capsule.scale.y = lid; e.shine.visible = !happy && lid > 0.5;
    }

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

    aura.material.opacity = 0.16 + run * 0.1 + burst * 0.4;
    ringUniforms.uP.value = shown; ringUniforms.uOn.value = lr;
    const ang = Math.PI / 2 - shown * Math.PI * 2;
    comet.position.set(Math.cos(ang) * 1.5, Math.sin(ang) * 1.5, 0.01);
    comet.material.opacity = lr * (0.75 + 0.25 * Math.sin(t * 4));
    comet.material.color.copy(hot).lerp(white, 0.55);
    halo.rotation.set(clamp(py, -1, 1) * 0.08 * m, clamp(px, -1, 1) * 0.12 * m, 0);
    pMat.uniforms.uTime.value = t * (1 + run * 1.2) * m;
    pMat.uniforms.uBurst.value = burst;
    pMat.uniforms.uOpacity.value = 0.4 + run * 0.35;
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else { last = performance.now(); acc = 0; renderer.setAnimationLoop(frame); }
  });

  const kick = (v) => { sqV += v; };
  return {
    setProgress(p) { progress = Math.min(1, Math.max(0, p)); },
    setRunning(r) { running = r; },
    setPhase(i) { const col = PHASE[i] || PHASE[0]; accentTarget.set(col[0]); hotTarget.set(col[1]); kick(1.2); },
    setLayout(name) { layout = LAYOUT[name] || LAYOUT.timer; },
    setAnchor(clientY) { anchorClientY = clientY; },
    pointer(x, y) { px = x; py = y; lastMove = t; },
    burst() { burst = 1; spin = 14; hopT = 0; happyUntil = t + 1.6; kick(2.5); },
    setMusic(on) { music = on; if (on) { happyUntil = t + 1; kick(1.5); } },
    hop() { hopT = 0; kick(2); },
    react() { happyUntil = t + 0.9; kick(3); }
  };
}
