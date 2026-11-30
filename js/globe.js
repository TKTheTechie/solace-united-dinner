/* 3D globe: dotted land, atmosphere, flight arcs, event packets, jets, stars */
(function () {
  const canvas = document.getElementById('gl');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { window.Globe = { to(){}, rush(){}, pulse(){} }; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const FOV = 40, CAMZ = 900;
  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 1, 6000);
  camera.position.set(0, 0, CAMZ);
  const R = 200, D = Math.PI / 180;

  const root = new THREE.Group(); scene.add(root);
  const tilt = new THREE.Group(); root.add(tilt);
  tilt.rotation.x = 0.32; tilt.rotation.z = -0.12;
  const globe = new THREE.Group(); tilt.add(globe);
  globe.rotation.y = -1.6;

  function ll(lat, lng, r) {
    const phi = (90 - lat) * D, th = (lng + 180) * D;
    return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
  }

  /* ---------- shared point shader ---------- */
  const ptVert = `
    attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
    uniform float uScale; uniform float uFace;
    varying float vA; varying vec3 vC;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position,1.0);
      vec3 n = normalize(normalMatrix * position);
      float facing = dot(n, normalize(-mv.xyz));
      float f = mix(1.0, smoothstep(-0.15, 0.35, facing)*0.92+0.08, uFace);
      vA = aAlpha * f; vC = aColor;
      gl_PointSize = aSize * uScale * (900.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`;
  const ptFrag = `
    uniform float uOpacity; varying float vA; varying vec3 vC;
    void main(){
      vec2 c = gl_PointCoord - 0.5; float d = length(c);
      float a = smoothstep(0.5, 0.0, d); a = pow(a, 1.6);
      gl_FragColor = vec4(vC, a * vA * uOpacity);
    }`;
  function ptMat(face) {
    return new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 1 }, uScale: { value: 1 }, uFace: { value: face } },
      vertexShader: ptVert, fragmentShader: ptFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }

  /* ---------- ocean + land dots ---------- */
  const ocean = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 64),
    new THREE.MeshBasicMaterial({ color: 0x040c26, transparent: true, opacity: 0.92 }));
  globe.add(ocean);

  const LD = window.LAND_DOTS || [];
  const nDots = LD.length / 2;
  const dPos = new Float32Array(nDots * 3), dSize = new Float32Array(nDots), dA = new Float32Array(nDots), dCol = new Float32Array(nDots * 3);
  const cA = new THREE.Color(0x3b7bff), cB = new THREE.Color(0x00c895), tmpC = new THREE.Color();
  for (let i = 0; i < nDots; i++) {
    const v = ll(LD[i * 2], LD[i * 2 + 1], R);
    dPos.set([v.x, v.y, v.z], i * 3);
    dSize[i] = 3.4 + Math.random() * 1.2; dA[i] = 0.55 + Math.random() * 0.45;
    tmpC.copy(cA).lerp(cB, Math.max(0, Math.min(1, (LD[i * 2 + 1] + 40) / 220)) * 0.7 + Math.random() * 0.15);
    dCol.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
  dGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dA, 1));
  dGeo.setAttribute('aColor', new THREE.BufferAttribute(dCol, 3));
  const dMat = ptMat(1.0);
  globe.add(new THREE.Points(dGeo, dMat));

  /* ---------- atmosphere ---------- */
  const atmMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 }, uColor: { value: new THREE.Color(0x2f8cff) } },
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying vec3 vN;
      void main(){ float d = clamp(-vN.z / 0.62, 0.0, 1.0); float i = pow(d, 2.6) * 0.42 * uOpacity;
        gl_FragColor = vec4(mix(uColor, vec3(0.0,0.85,0.6), 0.2) * i, 1.0);} `,
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
  });
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.22, 64, 64), atmMat);
  tilt.add(atm);
  const rimMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform float uOpacity; varying vec3 vN; void main(){ float i = pow(1.0 - abs(dot(vN, vec3(0,0,1.0))), 3.2); gl_FragColor = vec4(vec3(0.35,0.6,1.0)*i*0.5*uOpacity, 1.0);} `,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
  });
  tilt.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 64, 64), rimMat));

  /* ---------- stars ---------- */
  const nS = 1800, sPos = new Float32Array(nS * 3), sSize = new Float32Array(nS), sA = new Float32Array(nS), sCol = new Float32Array(nS * 3);
  for (let i = 0; i < nS; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(1600 + Math.random() * 1800);
    sPos.set([v.x, v.y, v.z - 600], i * 3); sSize[i] = 1.5 + Math.random() * 3.5; sA[i] = 0.25 + Math.random() * 0.75;
    const w = Math.random(); sCol.set([0.75 + w * 0.25, 0.82 + w * 0.18, 1], i * 3);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  sGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sA, 1));
  sGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
  const sMat = ptMat(0.0);
  const stars = new THREE.Points(sGeo, sMat); scene.add(stars);

  /* ---------- arcs ---------- */
  const C = {
    NYC: [40.7, -74], LDN: [51.5, -0.1], TYO: [35.7, 139.7], HKG: [22.3, 114.2], SIN: [1.35, 103.8], FRA: [50.1, 8.7],
    CHI: [41.9, -87.6], SYD: [-33.9, 151.2], TOR: [43.7, -79.4], ZRH: [47.4, 8.5], SAO: [-23.5, -46.6], MUM: [19.1, 72.9],
    ORD: [41.98, -87.9], DEN: [39.86, -104.67], IAH: [29.98, -95.34], EWR: [40.69, -74.17], SFO: [37.62, -122.38],
    IAD: [38.95, -77.46], LAX: [33.94, -118.4], GUM: [13.48, 144.8], LAS: [36.08, -115.15], LHR: [51.47, -0.45],
    NRT: [35.77, 140.39], GRU: [-23.43, -46.47], HNL: [21.32, -157.92], MEX: [19.43, -99.07], BOS: [42.36, -71.0], SEA: [47.45, -122.3]
  };
  const MARKETS = [['NYC','LDN'],['LDN','FRA'],['LDN','TYO'],['NYC','TYO'],['LDN','HKG'],['HKG','SIN'],['NYC','CHI'],['TYO','SYD'],
    ['NYC','TOR'],['CHI','LDN'],['FRA','SIN'],['ZRH','NYC'],['SAO','NYC'],['MUM','LDN'],['HKG','TYO'],['SIN','SYD']];
  const UNITED = [['SFO','ORD'],['ORD','EWR'],['DEN','ORD'],['IAH','EWR'],['SFO','NRT'],['EWR','LHR'],['IAD','FRA'],['SFO','SYD'],
    ['IAH','GRU'],['LAX','HNL'],['DEN','LAS'],['ORD','LAS'],['SFO','LAS'],['EWR','LAS'],['GUM','NRT'],['IAD','ORD'],['DEN','SFO'],
    ['IAH','DEN'],['IAH','MEX'],['ORD','BOS'],['DEN','SEA'],['SFO','HNL'],['IAH','LAS'],['IAD','LAX']];

  function arcPts(a, b, n) {
    const va = ll(C[a][0], C[a][1], 1), vb = ll(C[b][0], C[b][1], 1);
    const ang = va.angleTo(vb), h = R * (0.08 + ang * 0.22), pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const v = new THREE.Vector3().copy(va).multiplyScalar(Math.sin((1 - t) * ang) / Math.sin(ang))
        .add(new THREE.Vector3().copy(vb).multiplyScalar(Math.sin(t * ang) / Math.sin(ang)));
      pts.push(v.normalize().multiplyScalar(R + Math.sin(Math.PI * t) * h));
    }
    return pts;
  }
  function sample(pts, t) {
    const f = Math.max(0, Math.min(0.9999, t)) * (pts.length - 1), i = Math.floor(f), k = f - i;
    return [pts[i].x + (pts[i + 1].x - pts[i].x) * k, pts[i].y + (pts[i + 1].y - pts[i].y) * k, pts[i].z + (pts[i + 1].z - pts[i].z) * k];
  }

  function makeSet(pairs, lineColor, pktColor, perArc) {
    const grp = new THREE.Group(); globe.add(grp);
    const arcs = pairs.map(p => arcPts(p[0], p[1], 80));
    const lineMat = new THREE.LineBasicMaterial({ color: lineColor, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    arcs.forEach(pts => grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat)));
    // endpoints
    const ends = new Set(); pairs.forEach(p => { ends.add(p[0]); ends.add(p[1]); });
    const eArr = [...ends], eN = eArr.length;
    const ePos = new Float32Array(eN * 3), eS = new Float32Array(eN), eA = new Float32Array(eN), eC = new Float32Array(eN * 3);
    const pc = new THREE.Color(pktColor);
    eArr.forEach((k, i) => { const v = ll(C[k][0], C[k][1], R + 1); ePos.set([v.x, v.y, v.z], i * 3); eS[i] = 16; eA[i] = 1; eC.set([pc.r, pc.g, pc.b], i * 3); });
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3)); eGeo.setAttribute('aSize', new THREE.BufferAttribute(eS, 1));
    eGeo.setAttribute('aAlpha', new THREE.BufferAttribute(eA, 1)); eGeo.setAttribute('aColor', new THREE.BufferAttribute(eC, 3));
    const eMat = ptMat(1.0); grp.add(new THREE.Points(eGeo, eMat));
    // packets with comet tails
    const TAIL = 7, pk = [];
    arcs.forEach((pts, ai) => { for (let j = 0; j < perArc; j++) pk.push({ ai, t: Math.random(), sp: 0.12 + Math.random() * 0.16, dir: Math.random() < 0.5 ? 1 : -1 }); });
    const n = pk.length * TAIL;
    const pPos = new Float32Array(n * 3), pS = new Float32Array(n), pA = new Float32Array(n), pC = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = i % TAIL; pS[i] = 13 - k * 1.5; pA[i] = 1 - k / TAIL; const w = k === 0 ? 1 : 0; pC.set([pc.r + (1 - pc.r) * w * 0.7, pc.g + (1 - pc.g) * w * 0.7, pc.b + (1 - pc.b) * w * 0.7], i * 3); }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('aSize', new THREE.BufferAttribute(pS, 1));
    pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pA, 1)); pGeo.setAttribute('aColor', new THREE.BufferAttribute(pC, 3));
    const pMat = ptMat(1.0); const pts = new THREE.Points(pGeo, pMat); pts.frustumCulled = false; grp.add(pts);
    return {
      arcs, lineMat, eMat, pMat, update(dt, speed, op) {
        lineMat.opacity = 0.32 * op; eMat.uniforms.uOpacity.value = op; pMat.uniforms.uOpacity.value = op;
        grp.visible = op > 0.01; if (!grp.visible) return;
        const a = pGeo.attributes.position.array;
        pk.forEach((p, i) => {
          p.t += dt * p.sp * speed * p.dir;
          if (p.t > 1) p.t -= 1; if (p.t < 0) p.t += 1;
          for (let k = 0; k < TAIL; k++) { const s = sample(arcs[p.ai], p.t - p.dir * k * 0.012); a.set(s, (i * TAIL + k) * 3); }
        });
        pGeo.attributes.position.needsUpdate = true;
      }
    };
  }
  const markets = makeSet(MARKETS, 0xffc861, 0xffd27a, 2);
  const united = makeSet(UNITED, 0x3b7bff, 0x33e0b0, 3);

  /* ---------- jets ---------- */
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x3b7bff, transparent: true, opacity: 1 });
  function makeJet() {
    const g = new THREE.Group();
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 7, 8), jetMat); fus.rotation.x = Math.PI / 2; g.add(fus);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 8), jetMat); nose.rotation.x = Math.PI / 2; nose.position.z = 4.2; g.add(nose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 1.5), jetMat); wing.position.z = 0.4; g.add(wing);
    const stab = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 0.8), jetMat); stab.position.z = -3.1; g.add(stab);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 1.1), tailMat); fin.position.set(0, 0.9, -3.0); g.add(fin);
    g.scale.setScalar(1.9); return g;
  }
  const jets = [];
  for (let i = 0; i < 9; i++) { const m = makeJet(); globe.add(m); jets.push({ m, ai: (i * 3) % UNITED.length, t: Math.random(), sp: 0.05 + Math.random() * 0.04 }); }
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3();
  function updateJets(dt, op) {
    jetMat.opacity = op; tailMat.opacity = op;
    jets.forEach(j => {
      j.m.visible = op > 0.01; if (!j.m.visible) return;
      j.t += dt * j.sp;
      if (j.t >= 1) { j.t = 0; j.ai = Math.floor(Math.random() * UNITED.length); }
      const pts = united.arcs[j.ai];
      const p = sample(pts, j.t), q = sample(pts, j.t + 0.01);
      j.m.position.set(p[0], p[1], p[2]);
      j.m.updateMatrixWorld();
      j.m.up.copy(tmpN.set(p[0], p[1], p[2]).transformDirection(globe.matrixWorld));
      j.m.lookAt(tmpV.set(q[0], q[1], q[2]).applyMatrix4(globe.matrixWorld));
    });
  }

  /* ---------- state + layout ---------- */
  const S = { x: 960, y: 540, r: 330, dots: 1, atm: 1, markets: 0, united: 0, jets: 0, speed: 1, spin: 0.04 };
  let stageScale = 1;
  function visH() { return 2 * CAMZ * Math.tan(FOV * D / 2); }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    stageScale = Math.min(innerWidth / 1920, innerHeight / 1080);
  }
  addEventListener('resize', resize); resize();

  let mx = 0, my = 0, pmx = 0, pmy = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  let last = performance.now(), pulseT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const u = (visH() / innerHeight) * stageScale; // world units per stage px
    root.position.set((S.x - 960) * u, -(S.y - 540) * u, 0);
    root.scale.setScalar((S.r * u) / R);
    pmx += (mx - pmx) * 0.04; pmy += (my - pmy) * 0.04;
    root.rotation.y = pmx * 0.25; root.rotation.x = pmy * 0.15;
    globe.rotation.y += dt * S.spin;
    pulseT = Math.max(0, pulseT - dt);
    dMat.uniforms.uOpacity.value = S.dots * (1 + pulseT * 0.8);
    atmMat.uniforms.uOpacity.value = S.atm; rimMat.uniforms.uOpacity.value = S.atm;
    stars.rotation.y += dt * 0.004;
    globe.updateMatrixWorld();
    markets.update(dt, S.speed, S.markets);
    united.update(dt, S.speed, S.united);
    updateJets(dt, S.jets);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.Globe = {
    to(cfg, dur) { gsap.to(S, Object.assign({ duration: dur == null ? 1.8 : dur, ease: 'power3.inOut', overwrite: 'auto' }, cfg)); },
    rush(dir) {
      gsap.timeline().to(camera.position, { z: CAMZ - 260 * (dir || 1), duration: 0.6, ease: 'power2.in' })
        .to(camera.position, { z: CAMZ, duration: 1.1, ease: 'power3.out' });
      gsap.timeline().to(camera, { fov: FOV + 14, duration: 0.6, ease: 'power2.in', onUpdate: () => camera.updateProjectionMatrix() })
        .to(camera, { fov: FOV, duration: 1.1, ease: 'power3.out', onUpdate: () => camera.updateProjectionMatrix() });
    },
    pulse() { pulseT = 0.6; },
    state: S
  };
})();
