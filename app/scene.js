// Three.js lofi mandarin: cel-shaded with ink outlines, a sleepy face and headphones, a soft rim and aura,
// a gradient progress halo and drifting zest particles.
// THREE is injected so web (CDN) and desktop (node_modules) can load it from different places.
//
// Performance: standard (not physical) material, fewer segments and particles, pixel ratio capped,
// antialias only on low-DPI screens, 30 fps while paused, and no rendering while the page is hidden.
export function createScene(THREE, canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, powerPreference: 'low-power' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 7);
  const rig = new THREE.Group();
  const fruit = new THREE.Group();
  scene.add(rig); rig.add(fruit);

  // Signature palette per phase: [glow, hot edge]. Focus is tangerine into blood orange.
  const PHASE = [[0xff9a3c, 0xff4f5e], [0xc6e86a, 0x46d6a0], [0xff9f7a, 0xd8579f]];
  const accent = new THREE.Color(PHASE[0][0]), accentTarget = accent.clone();
  const hot = new THREE.Color(PHASE[0][1]), hotTarget = hot.clone();

  // --- Lofi toon look: 3-step cel shading, ink outlines (inverted hulls), a sleepy face and headphones.
  // Toon materials are cheaper than PBR, and each outline is one extra draw of an existing geometry.
  const steps = new Uint8Array([70, 150, 255]);
  const ramp = new THREE.DataTexture(steps, 3, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
  // Outline: back faces pushed out along their normals (hugs rings and offset parts, unlike scaling)
  const inkMats = {};
  const inkMat = (w) => (inkMats[w] ||= new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uW: { value: w } },
    vertexShader: 'uniform float uW; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uW, 1.); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(.118, .082, .07, 1.); }'
  }));
  const outline = (mesh, w = 0.03) => {
    const o = new THREE.Mesh(mesh.geometry, inkMat(w));
    o.position.copy(mesh.position); o.rotation.copy(mesh.rotation); o.scale.copy(mesh.scale);
    mesh.parent.add(o); return o;
  };

  // Body: oblate sphere with soft segment lobes and a dimple at the stem
  const geo = new THREE.SphereGeometry(1, 64, 48);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const lat = v.y, phi = Math.atan2(v.z, v.x);
    v.multiplyScalar(1 + 0.018 * Math.cos(phi * 10) * (1 - lat * lat));
    v.y *= 0.86;
    const a = Math.acos(Math.min(1, lat));
    v.y -= 0.07 * Math.exp(-(a * a) / 0.05);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, toon(0xf7842a));
  fruit.add(body); outline(body, 0.028);

  // Fresnel rim kept, but softer: a warm edge on the toon body
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, depthFunc: THREE.LessEqualDepth,
    uniforms: { uA: { value: accent }, uB: { value: hot }, uPow: { value: 0.5 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uA, uB; uniform float uPow; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = smoothstep(.55, .75, 1. - max(dot(vN, vV), 0.));
        gl_FragColor = vec4(mix(uB, uA, smoothstep(-.8, .8, vY)), f * uPow); }`
  });
  fruit.add(new THREE.Mesh(geo, rimMat));

  // Painted highlight and a few pores, like the icon
  const cream = 0xf2e8da, flat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });
  const onSurface = (m, x, y, scale) => {
    const n = new THREE.Vector3(x, y / 0.86, 0); n.z = Math.sqrt(Math.max(0, 1 - n.x * n.x - n.y * n.y));
    m.position.set(n.x * 1.002, n.y * 0.86 * 1.002, n.z * 1.002);
    m.lookAt(m.position.clone().multiplyScalar(2)); m.scale.set(...scale); fruit.add(m); return m;
  };
  const disc = new THREE.CircleGeometry(1, 24);
  onSurface(new THREE.Mesh(disc, flat(0xffd59a)), -0.42, 0.42, [0.16, 0.09, 1]);
  onSurface(new THREE.Mesh(disc, flat(0xffd59a)), -0.2, 0.52, [0.04, 0.04, 1]);
  for (const [x, y] of [[0.5, 0.25], [0.35, -0.35], [-0.55, -0.2], [0.62, -0.05], [-0.15, -0.5]]) onSurface(new THREE.Mesh(disc, flat(0xd8631c)), x, y, [0.025, 0.025, 1]);

  // Sleepy face: closed eyes, blush and a small smile
  const arc = new THREE.TorusGeometry(0.07, 0.014, 6, 20, Math.PI);
  const face = new THREE.Group(); fruit.add(face);
  const inkFlat = new THREE.MeshBasicMaterial({ color: 0x1e1512 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(arc, inkFlat); eye.position.set(sx * 0.28, -0.02, 0.972); face.add(eye);
    const blush = onSurface(new THREE.Mesh(disc, flat(0xff8f86, 0.55)), sx * 0.36, -0.15, [0.075, 0.045, 1]);
    face.add(blush);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 16, Math.PI), inkFlat);
  smile.rotation.z = Math.PI; smile.position.set(0, -0.1, 0.995); face.add(smile);

  // Stem and a chunky toon leaf
  const green = toon(0x79c25a);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.2, 8), toon(0x5a4a22));
  stem.position.set(0.0, 0.84, 0); stem.rotation.z = -0.15; fruit.add(stem); outline(stem, 0.018);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), green);
  leaf.scale.set(0.34, 0.05, 0.15); leaf.position.set(0.28, 0.95, 0.02); leaf.rotation.set(0.25, 0.3, 0.42);
  fruit.add(leaf); outline(leaf, 0.09);

  // Headphones: cream band and ear cups with dark cushions; they bounce gently when the lofi radio plays
  const phones = new THREE.Group(); fruit.add(phones);
  const creamT = toon(cream), dark = toon(0x403a36);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.05, 8, 48, Math.PI), creamT);
  band.position.y = 0.06; band.rotation.y = 0; phones.add(band); outline(band, 0.02);
  for (const sx of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 28), creamT);
    cup.rotation.z = Math.PI / 2; cup.position.set(sx * 1.04, 0.06, 0); phones.add(cup); outline(cup, 0.022);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24), dark);
    pad.rotation.z = Math.PI / 2; pad.position.set(sx * 1.14, 0.06, 0); phones.add(pad);
  }
  fruit.rotation.x = 0.08;

  // --- Aura: two additive sprites behind the fruit (cheap stand-in for bloom)
  const ac = document.createElement('canvas'); ac.width = ac.height = 128;
  const ag = ac.getContext('2d'), grd = ag.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  ag.fillStyle = grd; ag.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(ac);
  const sprite = (color, opacity, size, x, y, z) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
    s.scale.setScalar(size); s.position.set(x, y, z); rig.add(s); return s;
  };
  const aura = sprite(accent, 0.3, 4.2, 0, 0, -1.2);
  const aura2 = sprite(hot, 0.08, 6.5, 0.5, -0.6, -2);

  // --- Light
  scene.add(new THREE.HemisphereLight(0xf4ede4, 0x2a2420, 1.4));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.8); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff6a3a, 2.4); rim.position.set(3, 1.5, -4); scene.add(rim);

  // --- Progress halo: a thin core torus (track, gradient arc, hot head) plus a wide, faint torus
  // around it as its soft bloom.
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
    rig.add(m);
  }
  const head = sprite(0xffffff, 1, 0.24, 0, 1.5, 0.01);

  // --- Zest particles, two-tone
  const N = reduce ? 80 : 240;
  const pp = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 1.9 + Math.random() * 2.2, a = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * 2.4;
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
      void main(){ float d = length(gl_PointCoord - .5); vec3 c = vS > .8 ? mix(uA, uB, (vS - .8) * 5.) : vec3(.93, .89, .82);
        gl_FragColor = vec4(c, smoothstep(.5, 0., d) * vA * uOpacity * (vS > .8 ? 1. : .55)); }`
  });
  rig.add(new THREE.Points(pg, pMat));

  // --- State + animation
  const LAYOUT = { welcome: [0.78, 0.58, 0], timer: [0, 0.86, 1], mini: [0, 1.1, 1] };
  let layout = LAYOUT.welcome, ly = layout[0], ls = 0.2, lr = 0;
  let music = false, beat = 0, hop = 0, progress = 0, shown = 0, run = 0, running = false, burst = 0, spin = 0, px = 0, py = 0, rx = 0, ry = 0;
  let t = 0, last = performance.now(), acc = 0, spinAngle = 0;
  const white = new THREE.Color(0xffffff);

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
  function frame(now) {
    acc += Math.min((now - last) / 1000, 0.1); last = now;
    // Full frame rate while running, bursting or changing layout; 30 fps when idle.
    const busy = running || music || burst > 0.02 || Math.abs(lr - layout[2]) > 0.01 || Math.abs(ly - layout[0]) > 0.01;
    if (!busy && acc < 1 / 30) return;
    const dt = Math.min(acc, 0.05); acc = 0; t += dt;
    const k = 1 - Math.exp(-dt * 4);
    run = lerp(run, running ? 1 : 0, k);
    ly = lerp(ly, layout[0], k); ls = lerp(ls, layout[1], k * 0.9); lr = lerp(lr, layout[2], k);
    shown = lerp(shown, progress, 1 - Math.exp(-dt * 8));
    burst *= Math.exp(-dt * 2.2); spin *= Math.exp(-dt * 1.6);
    if (spin < 0.05) spinAngle = lerp(spinAngle, Math.round(spinAngle / (Math.PI * 2)) * Math.PI * 2, k);
    accent.lerp(accentTarget, k * 0.6); hot.lerp(hotTarget, k * 0.6);
    rx = lerp(rx, py * 0.28, k); ry = lerp(ry, px * 0.4, k);

    const m = reduce ? 0.25 : 1, breathe = Math.sin(t * (running ? 2.2 : 1.1));
    // Gentle sway keeps the face toward you; a finished session adds one happy spin and a hop.
    spinAngle += dt * spin * m;
    fruit.rotation.y = Math.sin(t * (0.5 + run * 0.4)) * 0.38 * m + spinAngle + ry * 0.4;
    fruit.rotation.z = Math.sin(t * 0.7) * 0.04 * m;
    beat = music ? Math.abs(Math.sin(t * Math.PI * 1.45)) : beat * 0.9; // ~87 bpm head-nod while lofi plays
    hop *= Math.exp(-dt * 3);
    fruit.position.y = Math.sin(t * 1.1) * 0.05 * m + beat * 0.04 * m + Math.sin(Math.min(hop, 1) * Math.PI) * 0.25;
    phones.scale.setScalar(1 + beat * 0.02);
    fruit.scale.set(1 + breathe * 0.012 * m + beat * 0.015, 1 + breathe * 0.012 * m - beat * 0.02 + burst * 0.06, 1);
    rig.position.y = ly; rig.scale.setScalar(ls);
    rig.rotation.set(rx, ry, 0);
    rimMat.uniforms.uPow.value = 0.8 + run * 0.5 + burst * 1.2;
    aura.material.opacity = 0.2 + run * 0.12 + breathe * 0.04 * m + burst * 0.5;
    aura.scale.setScalar(4.2 + run * 0.4 + burst * 2);
    aura2.material.opacity = 0.06 + run * 0.06;
    ringUniforms.uP.value = shown; ringUniforms.uOn.value = lr;
    const ang = Math.PI / 2 - shown * Math.PI * 2;
    head.position.set(Math.cos(ang) * 1.5, Math.sin(ang) * 1.5, 0.01);
    head.material.opacity = lr * (0.75 + 0.25 * Math.sin(t * 4));
    head.material.color.copy(hot).lerp(white, 0.55);
    pMat.uniforms.uTime.value = t * (1 + run * 1.2) * m;
    pMat.uniforms.uBurst.value = burst;
    pMat.uniforms.uOpacity.value = 0.4 + run * 0.35;
    rim.color.copy(accent).lerp(hot, 0.5);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else { last = performance.now(); acc = 0; renderer.setAnimationLoop(frame); }
  });

  return {
    setProgress(p) { progress = Math.min(1, Math.max(0, p)); },
    setRunning(r) { running = r; },
    setPhase(i) { const c = PHASE[i] || PHASE[0]; accentTarget.set(c[0]); hotTarget.set(c[1]); },
    setLayout(name) { layout = LAYOUT[name] || LAYOUT.timer; },
    pointer(x, y) { px = x; py = y; },
    burst() { burst = 1; spin = 9; hop = 1; },
    setMusic(on) { music = on; },
    hop() { hop = 1; }
  };
}
