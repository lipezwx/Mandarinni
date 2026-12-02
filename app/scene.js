// Three.js mandarin: dimpled lobed rind, stem and leaf, a progress halo and drifting zest particles.
// THREE is injected so web (CDN) and desktop (node_modules) can load it from different places.
export function createScene(THREE, canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 7);
  const rig = new THREE.Group();
  const fruit = new THREE.Group();
  scene.add(rig); rig.add(fruit);

  // --- Rind pores as a procedural bump map
  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 512;
  const g = tc.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 16000; i++) {
    const v = Math.random() < 0.6 ? 50 : 190;
    g.fillStyle = `rgba(${v},${v},${v},${0.2 + Math.random() * 0.35})`;
    g.beginPath(); g.arc(Math.random() * 1024, Math.random() * 512, 0.6 + Math.random() * 2.2, 0, 7); g.fill();
  }
  const bump = new THREE.CanvasTexture(tc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  // --- Body: oblate sphere with segment lobes and dimples at the poles
  const geo = new THREE.SphereGeometry(1, 160, 120);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const lat = v.y, phi = Math.atan2(v.z, v.x);
    v.multiplyScalar(1 + 0.024 * Math.cos(phi * 10) * (1 - lat * lat));
    v.y *= 0.84;
    const a = Math.acos(Math.min(1, lat)), b = Math.acos(Math.max(-1, -lat));
    v.y -= 0.08 * Math.exp(-(a * a) / 0.05);
    v.y += 0.04 * Math.exp(-(b * b) / 0.03);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const rind = new THREE.MeshPhysicalMaterial({
    color: 0xf47a10, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.32,
    sheen: 0.9, sheenColor: new THREE.Color(0xffb562), sheenRoughness: 0.55, bumpMap: bump, bumpScale: 1.4
  });
  fruit.add(new THREE.Mesh(geo, rind));

  const green = new THREE.MeshPhysicalMaterial({ color: 0x3d7f2a, roughness: 0.45, clearcoat: 0.6, side: THREE.DoubleSide });
  const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.035, 5), green);
  calyx.position.y = 0.77; fruit.add(calyx);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x4a5a22, roughness: 0.8 }));
  stem.position.set(0.01, 0.86, 0); stem.rotation.z = -0.18; fruit.add(stem);

  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(0.3, 0.24, 0.8, 0); shape.quadraticCurveTo(0.3, -0.24, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(shape, 32);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i); lp.setZ(i, -0.28 * x * x + 0.6 * y * y); }
  leafGeo.computeVertexNormals();
  const leaf = new THREE.Mesh(leafGeo, green);
  leaf.position.set(0.03, 0.93, 0); leaf.rotation.set(0.3, 0.7, 0.42); fruit.add(leaf);
  fruit.rotation.x = 0.22;

  // --- Light
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1406, 1.1));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.8); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8a2a, 4); rim.position.set(3, 1.5, -4); scene.add(rim);
  const fill = new THREE.PointLight(0xffa64d, 10, 12); fill.position.set(2.5, -2, 3); scene.add(fill);

  // --- Progress halo: one torus, the shader draws track + filled arc + glowing head
  const accent = new THREE.Color(0xffa53a), accentTarget = accent.clone();
  const ringMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uP: { value: 0 }, uColor: { value: accent }, uOn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float uP, uOn; uniform vec3 uColor; varying vec2 vUv;
      void main(){ float a = vUv.x; float filled = step(a, uP);
        float head = exp(-pow((a - uP) * 60., 2.));
        float alpha = (0.1 + filled * 0.75 * (0.4 + 0.6 * a / max(uP, .001)) + head * 1.4) * uOn;
        gl_FragColor = vec4(uColor * (1. + head * 1.5), alpha); }`
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.014, 12, 360), ringMat);
  ring.rotation.z = Math.PI / 2; ring.scale.x = -1; // start at 12 o'clock, run clockwise
  rig.add(ring);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true }));
  rig.add(head);

  // --- Zest particles
  const N = reduce ? 120 : 460;
  const pp = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 1.9 + Math.random() * 2.2, t = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * 2.4;
    pp.set([Math.cos(t) * r, y, Math.sin(t) * r], i * 3); seed[i] = Math.random();
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uBurst: { value: 0 }, uScale: { value: 34 * dpr }, uColor: { value: accent }, uOpacity: { value: 0.8 } },
    vertexShader: `uniform float uTime, uBurst, uScale; attribute float aSeed; varying float vA;
      void main(){ vec3 p = position; float an = uTime * (.04 + aSeed * .1);
        p.xz = mat2(cos(an), -sin(an), sin(an), cos(an)) * p.xz;
        p.y += sin(uTime * .5 + aSeed * 20.) * .12;
        p *= 1. + uBurst * (.5 + aSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (1.5 + aSeed * 4.5) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv; vA = .3 + .7 * fract(aSeed * 7.31); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uColor, smoothstep(.5, 0., d) * vA * uOpacity); }`
  });
  rig.add(new THREE.Points(pg, pMat));

  // --- State + animation
  const PHASE = [0xffa53a, 0xc8e86e, 0xff8f7a];
  const LAYOUT = { welcome: [0.38, 0.95, 0], timer: [0, 1, 1], mini: [0, 1.25, 1] };
  let layout = LAYOUT.welcome, ly = layout[0], ls = 0.2, lr = 0;
  let progress = 0, shown = 0, run = 0, running = false, burst = 0, spin = 0, px = 0, py = 0, rx = 0, ry = 0;
  const clock = new THREE.Clock();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the fruit inside narrow (portrait) windows
    camera.position.z = w / h < 0.75 ? 7 * (0.75 / (w / h)) ** 0.9 : 7;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const lerp = (a, b, k) => a + (b - a) * k;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, k = 1 - Math.exp(-dt * 4);
    run = lerp(run, running ? 1 : 0, k);
    ly = lerp(ly, layout[0], k); ls = lerp(ls, layout[1], k * 0.9); lr = lerp(lr, layout[2], k);
    shown = lerp(shown, progress, 1 - Math.exp(-dt * 8));
    burst *= Math.exp(-dt * 2.2); spin *= Math.exp(-dt * 1.6);
    accent.lerp(accentTarget, k * 0.6);
    rx = lerp(rx, py * 0.28, k); ry = lerp(ry, px * 0.4, k);

    const m = reduce ? 0.25 : 1;
    fruit.rotation.y += dt * (0.18 + run * 0.45 + spin) * m;
    fruit.position.y = Math.sin(t * 1.1) * 0.05 * m;
    fruit.scale.setScalar(1 + Math.sin(t * (running ? 2.4 : 1.2)) * 0.012 * m + burst * 0.08);
    rig.position.y = ly; rig.scale.setScalar(ls);
    rig.rotation.set(rx, ry, 0);
    ringMat.uniforms.uP.value = shown; ringMat.uniforms.uOn.value = lr;
    const ang = Math.PI / 2 - shown * Math.PI * 2;
    head.position.set(Math.cos(ang) * 1.5, Math.sin(ang) * 1.5, 0);
    head.material.opacity = lr * (0.6 + 0.4 * Math.sin(t * 4));
    head.material.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.5);
    pMat.uniforms.uTime.value = t * (1 + run * 1.2) * m;
    pMat.uniforms.uBurst.value = burst;
    pMat.uniforms.uOpacity.value = 0.45 + run * 0.4;
    rim.color.copy(accent);
    renderer.render(scene, camera);
  });

  return {
    setProgress(p) { progress = Math.min(1, Math.max(0, p)); },
    setRunning(r) { running = r; },
    setPhase(i) { accentTarget.set(PHASE[i] ?? PHASE[0]); },
    setLayout(name) { layout = LAYOUT[name] || LAYOUT.timer; },
    pointer(x, y) { px = x; py = y; },
    burst() { burst = 1; spin = 9; }
  };
}
