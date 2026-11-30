(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const stage = $('#stage');
  const slides = $$('.slide');
  let cur = -1, step = 0, busy = false;

  /* ---------------- stage scale ---------------- */
  function fit() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
    stage.style.left = '0'; stage.style.top = '0';
    window.dispatchEvent(new Event('stagefit'));
  }
  addEventListener('resize', fit); fit();

  /* ---------------- brand ---------------- */
  $$('.ua-path').forEach(p => p.setAttribute('d', window.UA_PATH || ''));

  /* ---------------- people ---------------- */
  const PEOPLE = [
    { n: 'Vincent Rontani', t: 'EVP, Americas and Europe', c: 'Solace', img: 'rontani.jpg' },
    { n: 'Thomas Kunnumpurath', t: 'VP, Solution Engineering, Americas', c: 'Solace', img: 'kunnumpurath.jpg' },
    { n: 'Julee Evans', t: 'Senior Manager, United Intelligent Airport', c: 'United Airlines', img: 'evans.jpg', ua: 1 },
    { n: 'Charles Greenwold', t: 'Principal Architect', c: 'United Airlines', img: 'greenwold.jpg', ua: 1 }
  ];
  $('#crew').innerHTML = PEOPLE.map(p => `
    <div class="card person ${p.ua ? 'ua' : ''}" data-a="up">
      <div class="ph"><div><img src="assets/${p.img}" alt=""></div></div>
      <div><div class="nm">${p.n}</div><div class="tt">${p.t}</div><span class="co">${p.c}</span></div>
    </div>`).join('');
  $('#panel').innerHTML = PEOPLE.map(p => `
    <div class="p person ${p.ua ? 'ua' : ''}" data-a="up">
      <div class="ph"><div><img src="assets/${p.img}" alt=""></div></div>
      <div class="nm">${p.n}</div><div class="tt">${p.c}</div>
    </div>`).join('');

  /* ---------------- sound (off by default, M toggles) ---------------- */
  const Snd = {
    on: false, ctx: null, lastClick: 0,
    ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return this.ctx; },
    click() {
      if (!this.on || !this.ensure()) return; const t = this.ctx.currentTime;
      if (t - this.lastClick < 0.03) return; this.lastClick = t;
      const b = this.ctx.createBuffer(1, 400, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 2600; g.gain.value = 0.25;
      s.buffer = b; s.connect(f).connect(g).connect(this.ctx.destination); s.start();
    },
    chime() {
      if (!this.on || !this.ensure()) return; const t = this.ctx.currentTime;
      [[1318.5, 0], [1046.5, 0.42]].forEach(([fr, dl]) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = fr;
        g.gain.setValueAtTime(0, t + dl); g.gain.linearRampToValueAtTime(0.18, t + dl + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dl + 1.4);
        o.connect(g).connect(this.ctx.destination); o.start(t + dl); o.stop(t + dl + 1.5);
      });
    },
    whoosh(){
      if (!this.on || !this.ensure()) return; const c=this.ctx,t=c.currentTime,len=c.sampleRate*1.4;
      const b=c.createBuffer(1,len,c.sampleRate),d=b.getChannelData(0); for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
      const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(); f.type='lowpass';
      f.frequency.setValueAtTime(300,t); f.frequency.exponentialRampToValueAtTime(2400,t+.6); f.frequency.exponentialRampToValueAtTime(200,t+1.4);
      g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.22,t+.55); g.gain.exponentialRampToValueAtTime(.0001,t+1.4);
      s.buffer=b; s.connect(f).connect(g).connect(c.destination); s.start();
    }
  };

  /* ---------------- split flap ---------------- */
  const CH = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:&-.·'";
  function flap(el, len) {
    el.innerHTML = ''; el._cells = [];
    for (let i = 0; i < len; i++) { const c = document.createElement('span'); c.className = 'c blank'; c.textContent = ' '; el.appendChild(c); el._cells.push(c); }
    el._timers = []; return el;
  }
  function flapSet(el, text, color, opts = {}) {
    if (!el._cells) flap(el, text.length);
    el._timers.forEach(clearTimeout); el._timers = [];
    el.classList.remove('green', 'amber', 'blue'); if (color) el.classList.add(color);
    const tx = text.toUpperCase().padEnd(el._cells.length, ' ');
    el._cells.forEach((c, i) => {
      const target = tx[i] || ' ';
      if (c.textContent === target && !opts.force) return;
      const spins = (opts.spins || 6) + Math.floor(Math.random() * 6);
      let k = 0;
      const tick = () => {
        k++;
        const ch = k >= spins ? target : CH[Math.floor(Math.random() * CH.length)];
        c.textContent = ch; c.classList.toggle('blank', ch === ' ');
        c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); Snd.click();
        if (k < spins) el._timers.push(setTimeout(tick, 55));
      };
      el._timers.push(setTimeout(tick, (opts.delay || 0) + i * 35));
    });
  }

  /* ---------------- reveal helpers ---------------- */
  const FROM = {
    up: { y: 50, opacity: 0 }, left: { x: -90, rotationY: 14, opacity: 0 }, right: { x: 90, rotationY: -14, opacity: 0 },
    fade: { opacity: 0 }, scale: { scale: 0.82, opacity: 0 }, sky: { opacity: 0, scale: 1.12 },
    pass: { rotationY: -38, rotationX: 14, z: -400, y: 80, opacity: 0 }
  };
  function reveal(els, delay = 0, fast) {
    els.forEach((el, i) => {
      const type = el.dataset.a || el.dataset.r || 'up';
      const from = FROM[type] || FROM.up;
      gsap.fromTo(el, from, {
        x: 0, y: 0, z: 0, rotationY: 0, rotationX: 0, scale: 1, opacity: 1,
        duration: fast ? 0.35 : (type === 'pass' ? 1.6 : 1.0), delay: fast ? 0 : delay + i * 0.09,
        ease: type === 'pass' ? 'expo.out' : 'power3.out',
        clearProps: type === 'pass' ? '' : 'transform'
      });
    });
  }
  function countUp(root) {
    $$('[data-count]', root).forEach(el => {
      const o = { v: 0 }, to = +el.dataset.count;
      gsap.to(o, { v: to, duration: 2, ease: 'power2.out', onUpdate: () => el.textContent = Math.round(o.v) });
    });
  }

  /* ---------------- seatbelt sign ---------------- */
  const belt = $('#seatbelt'); let beltT;
  function seatbelt(cardBelt) {
    belt.classList.add('on'); cardBelt && cardBelt.classList.add('on');
    clearTimeout(beltT); beltT = setTimeout(() => { belt.classList.remove('on'); $$('.vcard .belt').forEach(b => b.classList.remove('on')); }, 1500);
    Snd.chime();
  }

  /* ================= SLIDE 1 ================= */
  const pass = $('#pass');
  const tiltX = gsap.quickTo(pass, 'rotationX', { duration: 0.8, ease: 'power3' });
  const tiltY = gsap.quickTo(pass, 'rotationY', { duration: 0.8, ease: 'power3' });
  addEventListener('pointermove', e => {
    if (cur !== 0) return;
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    tiltY(x * 18 - 6); tiltX(-y * 14 + 4);
  });
  let s1Loops = [];
  function s1Enter() {
    gsap.set(pass, { rotationY: -6, rotationX: 4 });
    s1Loops.push(gsap.to('.pass-wrap', { y: -14, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 2.6 }));
    s1Loops.push(gsap.fromTo('.pass .shine', { xPercent: -120 }, { xPercent: 120, duration: 1.6, ease: 'power2.inOut', repeat: -1, repeatDelay: 3.4, delay: 1.4 }));
  }
  function s1Leave() { s1Loops.forEach(t => t.kill()); s1Loops = []; }

  /* ================= SLIDE 2 ================= */
  const TICKS = [['ES', '6,412.25', '+0.38%'], ['NQ', '22,905.50', '+0.61%'], ['EUR/USD', '1.0872', '-0.12%'], ['UST 10Y', '4.112', '+0.03'], ['GBP/USD', '1.2741', '+0.09%'],
    ['USD/JPY', '151.36', '-0.22%'], ['CL', '71.84', '+1.12%'], ['GC', '2,741.6', '+0.27%'], ['VIX', '14.82', '-3.10%'], ['BTC', '97,250', '+2.04%']];
  const tapeHTML = TICKS.map(t => `<span>${t[0]} ${t[1]} <b class="${t[2][0] === '-' ? 'dn' : 'up'}">${t[2][0] === '-' ? '▼' : '▲'}${t[2].replace(/^[-+]/, '')}</b></span>`).join('');
  $('#tape').innerHTML = tapeHTML + tapeHTML;
  const bPath = $('#bridgePath'), bPlane = $('#bridgePlane');
  let s2Loops = [];
  function flyBridge(fast) {
    const L = bPath.getTotalLength();
    gsap.set(bPath, { opacity: 1 });
    s2Loops.push(gsap.fromTo(bPath, { strokeDashoffset: 0 }, { strokeDashoffset: -120, duration: 3, ease: 'none', repeat: -1 }));
    const o = { p: 0 };
    const place = () => {
      const a = bPath.getPointAtLength(o.p * L), b = bPath.getPointAtLength(Math.min(L, o.p * L + 1));
      const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      bPlane.setAttribute('transform', `translate(${a.x},${a.y}) rotate(${ang})`);
    };
    gsap.set(bPlane, { opacity: 1 });
    s2Loops.push(gsap.to(o, { p: 1, duration: fast ? 0.01 : 3.2, ease: 'power1.inOut', onUpdate: place, onComplete: () => {
      $('#verticals .air').classList.add('hl');
      s2Loops.push(gsap.fromTo(o, { p: 0 }, { p: 1, duration: 5, ease: 'none', repeat: -1, onUpdate: place, delay: 1 }));
    } }));
    $$('#verticals span').forEach((s, i) => gsap.fromTo(s, { opacity: 0, y: 20 }, { opacity: 1, y: 0, delay: fast ? 0 : 0.4 + i * 0.5, duration: 0.5 }));
  }
  function s2Leave() { s2Loops.forEach(t => t.kill()); s2Loops = []; gsap.set([bPath, bPlane], { opacity: 0 }); $('#verticals .air').classList.remove('hl'); }

  /* ================= SLIDE 3 : charts ================= */
  function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; }
  function Chart(canvas, labels, seed, beltEl, cardEl) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, off = 0, run = false, raf = 0, lastT = 0;
    const spikes = []; let nx = 420 + seed * 90, li = 0;
    function ensure(x) { while (nx < x + 400) { spikes.push({ x: nx, h: 0.5 + hash(nx + seed) * 0.3, label: labels[li++ % labels.length], fired: false }); nx += 300 + hash(nx * 3 + seed) * 170; } }
    function size() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight; if (!W) return;
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    }
    function f(x) {
      let v = 0.16 + 0.04 * Math.sin(x * 0.03 + seed) + 0.035 * Math.sin(x * 0.071 + 1 + seed) + 0.06 * vnoise(x / 6 + seed * 50);
      for (const s of spikes) {
        const d = x - s.x; if (d < -40 || d > 260) continue;
        v += d < 0 ? s.h * Math.exp(-d * d / 110) : s.h * (0.7 * Math.exp(-d / 40) + 0.3 * Math.exp(-d / 130)) * (0.9 + 0.2 * vnoise(x / 3));
      }
      return Math.min(0.98, v);
    }
    const top = 56, bot = 14;
    const Y = v => top + (1 - v) * (H - top - bot);
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(150,185,255,.08)'; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) { const y = top + i * (H - top - bot) / 4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ensure(off + W);
      // area
      const g = ctx.createLinearGradient(0, top, 0, H);
      g.addColorStop(0, 'rgba(255,181,71,.55)'); g.addColorStop(1, 'rgba(255,181,71,0)');
      ctx.beginPath(); ctx.moveTo(0, H - bot);
      for (let x = 0; x <= W; x += 2) ctx.lineTo(x, Y(f(off + x)));
      ctx.lineTo(W, H - bot); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath();
      for (let x = 0; x <= W; x += 2) { const y = Y(f(off + x)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2.2; ctx.shadowColor = 'rgba(255,181,71,.8)'; ctx.shadowBlur = 10; ctx.stroke();
      // latency (steady)
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) { const y = Y(0.06 + 0.012 * vnoise((off + x) / 9 + 99)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = '#00C895'; ctx.lineWidth = 2.6; ctx.shadowColor = 'rgba(0,200,149,.9)'; ctx.shadowBlur = 12; ctx.stroke();
      ctx.shadowBlur = 0;
      // labels
      ctx.font = '600 13px JBM, monospace'; ctx.textBaseline = 'middle';
      for (const s of spikes) {
        const sx = s.x - off + 8; if (sx < -200 || sx > W + 50) continue;
        if (!s.fired && sx < W * 0.92) { s.fired = true; seatbelt(beltEl); cardEl.classList.remove('shake'); void cardEl.offsetWidth; cardEl.classList.add('shake'); }
        if (!s.fired || sx < 0) continue;
        const py = Y(f(s.x + 8)) - 12, tw = ctx.measureText(s.label).width + 22;
        const lx = Math.min(W - tw - 4, sx - tw / 2);
        const ly = Math.max(4, py - 30);
        ctx.globalAlpha = Math.min(1, sx / 70);
        ctx.strokeStyle = 'rgba(255,181,71,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, py); ctx.lineTo(sx, ly + 26); ctx.stroke();
        ctx.fillStyle = 'rgba(28,18,0,.85)'; ctx.strokeStyle = '#ffb547';
        roundRect(lx, ly, tw, 26, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffd27a'; ctx.fillText(s.label, lx + 11, ly + 13.5);
        ctx.beginPath(); ctx.arc(sx, py + 12, 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function loop(t) { const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t; off += dt * 95; draw(); if (run) raf = requestAnimationFrame(loop); }
    addEventListener('stagefit', () => { if (run) size(); });
    return {
      start() { if (run) return; size(); run = true; lastT = performance.now(); raf = requestAnimationFrame(loop); },
      stop() { run = false; cancelAnimationFrame(raf); }
    };
  }
  const ch1 = Chart($('#ch1'), ['GDP PRINT', 'UNEMPLOYMENT REPORT', 'ELECTION NIGHT', 'GEOPOLITICAL CONFLICT', 'RATE DECISION'], 1, $('#belt1'), $('#vc1'));
  const ch2 = Chart($('#ch2'), ['WINTER STORM · IROPS', 'ATC GROUND STOP', 'THANKSGIVING SURGE', 'HURRICANE REROUTES', 'SPRING BREAK RUSH'], 2, $('#belt2'), $('#vc2'));

  /* ================= SLIDE 4 : peak week, hub, board ================= */
  const WEEK = [['FRI', 58], ['SAT', 50], ['SUN', 62], ['MON', 66], ['TUE', 78], ['WED', 94, 1], ['THU', 46], ['FRI', 64], ['SAT', 70], ['SUN', 100, 1], ['MON', 84]];
  $('#weekbars').innerHTML = WEEK.map(w => `<div class="bar ${w[2] ? 'pk' : ''}"><i data-h="${w[1]}"></i><span>${w[0]}</span></div>`).join('');

  const NS = 'http://www.w3.org/2000/svg', hub = $('#hubsvg');
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
  const HX = 280, HY = 400, RING = 228, CORE = 92;
  const NODES = [['i-ticket', 'Check-in'], ['i-bag', 'Bag tracking'], ['i-crew', 'Crew scheduling'], ['i-rebook', 'Rebooking'],
    ['i-route', 'Rerouting'], ['i-gate', 'Gate & turn ops'], ['i-weather', 'Weather & flight ops'], ['i-phone', 'Customer alerts']];
  const defs = mk('defs', {}, hub);
  defs.innerHTML = `<radialGradient id="hubGlow"><stop offset="0" stop-color="#00C895" stop-opacity=".45"/><stop offset=".55" stop-color="#3b7bff" stop-opacity=".12"/><stop offset="1" stop-color="#3b7bff" stop-opacity="0"/></radialGradient>
    <linearGradient id="outG" x1="0" x2="1"><stop offset="0" stop-color="#00C895"/><stop offset="1" stop-color="#00C895" stop-opacity=".1"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  mk('circle', { cx: HX, cy: HY, r: 210, fill: 'url(#hubGlow)', class: 'hubglow' }, hub);
  const spokesG = mk('g', {}, hub);
  mk('path', { d: `M ${HX + CORE} ${HY} L 600 ${HY}`, stroke: 'url(#outG)', 'stroke-width': 3, class: 'spoke out' }, hub);
  const nodePos = NODES.map((n, i) => { const a = (-67.5 + 45 * i) * Math.PI / 180; return { x: HX + RING * Math.cos(a), y: HY + RING * Math.sin(a), a }; });
  nodePos.forEach(p => {
    const ex = HX + CORE * Math.cos(p.a), ey = HY + CORE * Math.sin(p.a);
    mk('line', { x1: p.x - 42 * Math.cos(p.a), y1: p.y - 42 * Math.sin(p.a), x2: ex, y2: ey, stroke: 'rgba(127,178,255,.4)', 'stroke-width': 1.6, class: 'spoke' }, spokesG);
  });
  const pG = mk('g', { filter: 'url(#glow)' }, hub);
  const nodesG = mk('g', {}, hub);
  NODES.forEach((n, i) => {
    const p = nodePos[i], g = mk('g', { class: 'node', transform: `translate(${p.x},${p.y})` }, nodesG);
    mk('circle', { r: 42, fill: 'rgba(8,18,48,.92)', stroke: '#7fb2ff', 'stroke-width': 1.6 }, g);
    mk('use', { href: '#' + n[0], x: -17, y: -17, width: 34, height: 34, stroke: '#dbe7ff', fill: 'none', 'stroke-width': 1.7 }, g);
    const c = Math.cos(p.a), s = Math.sin(p.a);
    const t = mk('text', { x: 0, y: s < 0 ? -54 : 66, 'text-anchor': 'middle', fill: '#c6d3ee', 'font-size': 18, 'font-weight': 500 }, g);
    t.textContent = n[1];
  });
  const coreG = mk('g', { transform: `translate(${HX},${HY})` }, hub);
  mk('circle', { r: 118, fill: 'none', stroke: '#3b7bff', 'stroke-width': 1, 'stroke-dasharray': '2 6', class: 'spin rev' }, coreG);
  mk('circle', { r: 104, fill: 'none', stroke: '#00C895', 'stroke-width': 2, 'stroke-dasharray': '30 14', class: 'spin' }, coreG);
  const coreC = mk('circle', { r: CORE, fill: '#06122f', stroke: '#00C895', 'stroke-width': 2.5 }, coreG);
  mk('image', { href: 'assets/solace-logo.svg', x: -62, y: -56, width: 124, height: 32 }, coreG);
  const tl1 = mk('text', { y: -6, 'text-anchor': 'middle', fill: '#93a6cc', 'font-size': 12, 'letter-spacing': '3', 'font-family': 'JBM, monospace' }, coreG); tl1.textContent = 'EVENT MESH';
  const rateT = mk('text', { y: 34, 'text-anchor': 'middle', fill: '#fff', 'font-size': 38, 'font-weight': 700 }, coreG); rateT.textContent = '0';
  const tl2 = mk('text', { y: 56, 'text-anchor': 'middle', fill: '#00C895', 'font-size': 12, 'letter-spacing': '2', 'font-family': 'JBM, monospace' }, coreG); tl2.textContent = 'MSGS / SEC';
  mk('text', { x: 582, y: HY - 12, 'text-anchor': 'end', fill: '#00C895', 'font-size': 13, 'letter-spacing': '2', 'font-family': 'JBM, monospace' }, hub).textContent = 'TO DEPARTURES';

  const POOL = 240, parts = [];
  for (let i = 0; i < POOL; i++) parts.push({ el: mk('circle', { r: 3.6, fill: '#fff', opacity: 0 }, pG), on: false });
  const H4 = { rate: 6, run: false, raf: 0, acc: 0, last: 0, shown: 0 };
  function spawn(kind, ni) {
    const p = parts.find(q => !q.on); if (!p) return;
    p.on = true; p.t = 0; p.kind = kind;
    if (kind === 'in') {
      const n = nodePos[ni]; p.x0 = n.x - 42 * Math.cos(n.a); p.y0 = n.y - 42 * Math.sin(n.a);
      p.x1 = HX + CORE * Math.cos(n.a); p.y1 = HY + CORE * Math.sin(n.a); p.sp = 1.1 + Math.random() * 0.6;
      p.el.setAttribute('fill', Math.random() < 0.5 ? '#7fb2ff' : '#ffffff'); p.el.setAttribute('r', 3.4);
    } else {
      const j = (Math.random() - 0.5) * 10; p.x0 = HX + CORE; p.y0 = HY + j; p.x1 = 600; p.y1 = HY + j * 2; p.sp = 1.4 + Math.random() * 0.6;
      p.el.setAttribute('fill', '#33e0b0'); p.el.setAttribute('r', 3);
    }
  }
  function hubLoop(t) {
    const dt = Math.min(0.05, (t - H4.last) / 1000); H4.last = t;
    H4.acc += dt * H4.rate;
    while (H4.acc > 1) { H4.acc -= 1; spawn('in', Math.floor(Math.random() * NODES.length)); }
    parts.forEach(p => {
      if (!p.on) return; p.t += dt * p.sp;
      if (p.t >= 1) { p.on = false; p.el.setAttribute('opacity', 0); if (p.kind === 'in' && Math.random() < 0.7) spawn('out'); return; }
      const e = p.kind === 'in' ? p.t * p.t : p.t;
      p.el.setAttribute('cx', p.x0 + (p.x1 - p.x0) * e); p.el.setAttribute('cy', p.y0 + (p.y1 - p.y0) * e);
      p.el.setAttribute('opacity', p.kind === 'out' ? 1 - p.t * 0.8 : Math.min(1, p.t * 4));
    });
    const target = Math.min(160, 30 + (H4.rate / 70) * 130) * (0.94 + 0.06 * Math.sin(t / 300));
    H4.shown += (target - H4.shown) * 0.08;
    rateT.textContent = Math.round(H4.shown) + 'K';
    coreC.setAttribute('stroke-width', 2.5 + (H4.rate / 70) * 2 * (0.5 + 0.5 * Math.sin(t / 140)));
    if (H4.run) H4.raf = requestAnimationFrame(hubLoop);
  }
  let surgeTw;
  function hubStart() {
    H4.run = true; H4.rate = 6; H4.shown = 0; H4.last = performance.now(); H4.raf = requestAnimationFrame(hubLoop);
    surgeTw = gsap.timeline({ repeat: -1, delay: 0.8 })
      .to(H4, { rate: 70, duration: 4, ease: 'power2.in' })
      .to(H4, { rate: 70, duration: 3 })
      .to(H4, { rate: 34, duration: 3, ease: 'sine.inOut' })
      .to(H4, { rate: 34, duration: 1.5 });
  }
  function hubStop() { H4.run = false; cancelAnimationFrame(H4.raf); surgeTw && surgeTw.kill(); parts.forEach(p => { p.on = false; p.el.setAttribute('opacity', 0); }); }

  const FLIGHTS = [['UA 1520', 'DENVER', 'B12'], ['UA 2214', 'CHICAGO', 'C7'], ['UA 0437', 'NEWARK', 'E3'], ['UA 1108', 'HOUSTON', 'D21'],
    ['UA 0902', 'HONOLULU', 'F9'], ['UA 1763', 'BOSTON', 'C14'], ['UA 2339', 'SEATTLE', 'B5'], ['UA 0618', 'ORLANDO', 'E11']];
  const PENDING = ['REBOOKING', 'CREW SWAP', 'REROUTED', 'GATE CHG', 'CHECK-IN', 'BOARDING'];
  $('#rows').innerHTML = FLIGHTS.map((f, i) => `<div class="row"><div class="flap" id="fr${i}a"></div><div class="flap" id="fr${i}b"></div><div class="flap" id="fr${i}c"></div><div class="flap" id="fr${i}d"></div></div>`).join('');
  flap($('#bh'), 10);
  FLIGHTS.forEach((f, i) => { flap($(`#fr${i}a`), 7); flap($(`#fr${i}b`), 8); flap($(`#fr${i}c`), 3); flap($(`#fr${i}d`), 9); });
  let boardTimers = [], clockI;
  function bt(fn, ms) { boardTimers.push(setTimeout(fn, ms)); }
  function boardStart(fast) {
    flapSet($('#bh'), 'DEPARTURES', 'amber');
    FLIGHTS.forEach((f, i) => {
      const d = fast ? 0 : i * 120;
      flapSet($(`#fr${i}a`), f[0], null, { delay: d }); flapSet($(`#fr${i}b`), f[1], null, { delay: d + 60 });
      flapSet($(`#fr${i}c`), f[2], null, { delay: d + 120 }); flapSet($(`#fr${i}d`), PENDING[i % PENDING.length], 'amber', { delay: d + 180 });
      bt(() => flapSet($(`#fr${i}d`), 'ON TIME', 'green'), fast ? 300 : 2600 + i * 380);
    });
    bt(() => flapSet($('#fr0d'), 'DEPARTED', 'blue'), fast ? 400 : 6400);
    const cycle = () => {
      const i = 1 + Math.floor(Math.random() * (FLIGHTS.length - 1)), st = PENDING[Math.floor(Math.random() * 4)];
      flapSet($(`#fr${i}d`), st, 'amber');
      if (st === 'GATE CHG') flapSet($(`#fr${i}c`), 'CDE'[Math.floor(Math.random() * 3)] + (2 + Math.floor(Math.random() * 28)), null);
      bt(() => flapSet($(`#fr${i}d`), 'ON TIME', 'green'), 1900);
      bt(cycle, 3600);
    };
    bt(cycle, fast ? 1500 : 7600);
    let m = 40; const clk = $('#clock');
    clockI = setInterval(() => { m++; clk.textContent = `SUN 29 NOV · ${String(6 + Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }, 1500);
  }
  function boardStop() { boardTimers.forEach(clearTimeout); boardTimers = []; clearInterval(clockI); }

  /* ================= SLIDE 5 ================= */
  flap($('#qa1'), 12); flap($('#qa2'), 9);
  const tk = $('#takeoff'); let tkI, tkLoops = [];
  function takeoff() {
    const sy = 900 + Math.random() * 200, ey = 60 + Math.random() * 240, cx = 700 + Math.random() * 500, s = 0.6 + Math.random() * 0.8;
    const d = `M -120 ${sy} Q ${cx} ${sy - 40 - Math.random() * 120} 2060 ${ey}`;
    const path = mk('path', { d, fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': 2.5 * s, 'stroke-linecap': 'round' }, tk);
    const L = path.getTotalLength(); path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
    const pl = mk('use', { href: '#i-plane', x: -24, y: -24, width: 48, height: 48, fill: '#fff' }, tk);
    const o = { p: 0 };
    const tw = gsap.to(o, { p: 1, duration: 5.5 / (0.6 + s * 0.4), ease: 'power1.in', onUpdate: () => {
      const a = path.getPointAtLength(o.p * L), b = path.getPointAtLength(Math.min(L, o.p * L + 2));
      const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90;
      pl.setAttribute('transform', `translate(${a.x},${a.y}) rotate(${ang}) scale(${s})`);
      path.style.strokeDashoffset = L * (1 - o.p);
    }, onComplete: () => { gsap.to(path, { opacity: 0, duration: 1.5, onComplete: () => { path.remove(); pl.remove(); } }); } });
    tkLoops.push(tw);
  }
  function s5Enter() {
    flapSet($('#qa1'), 'NOW BOARDING', 'amber', { delay: 500 });
    flapSet($('#qa2'), 'PANEL Q&A', null, { delay: 900, spins: 10 });
    gsap.fromTo('#s5 .sky img', { scale: 1.08 }, { scale: 1, duration: 12, ease: 'none' });
    setTimeout(takeoff, 800); tkI = setInterval(takeoff, 3200);
  }
  function s5Leave() { clearInterval(tkI); tkLoops.forEach(t => t.kill()); tkLoops = []; tk.innerHTML = ''; }

  /* ================= slide registry ================= */
  const G = [
    { x: 1500, y: 430, r: 440, dots: 1, atm: 1, markets: 0.55, united: 1, jets: 1, speed: 1, spin: 0.05 },
    { x: 960, y: 1360, r: 840, dots: 0.6, atm: 0.85, markets: 1, united: 0, jets: 0, speed: 0.8, spin: 0.03 },
    { x: 960, y: 560, r: 360, dots: 0.22, atm: 0.35, markets: 0.45, united: 0.45, jets: 0, speed: 1.6, spin: 0.06 },
    { x: 940, y: 552, r: 300, dots: 0.22, atm: 0.6, markets: 0, united: 0.6, jets: 0, speed: 3.2, spin: 0.08 },
    { x: 960, y: 1600, r: 900, dots: 0, atm: 0, markets: 0, united: 0, jets: 0, speed: 1, spin: 0.03 }
  ];
  const SLIDES = [
    { enter: s1Enter, leave: s1Leave, steps: {} },
    { enter() {}, leave: s2Leave, steps: {
      1: fast => { flyBridge(fast); Globe.to({ united: 0.9, markets: 0.5 }, 2.4); },
      2: () => countUp($('#s2')) } },
    { enter() { ch1.start(); }, leave() { ch1.stop(); ch2.stop(); }, steps: { 1: () => ch2.start() } },
    { enter() {
        hubStart();
        $$('#weekbars i').forEach((b, i) => gsap.fromTo(b, { height: 0 }, { height: b.dataset.h + '%', duration: 1, delay: 0.6 + i * 0.07, ease: 'back.out(1.6)' }));
      }, leave() { hubStop(); boardStop(); }, steps: { 1: fast => boardStart(fast), 2: () => Globe.pulse() } },
    { enter: s5Enter, leave: s5Leave, steps: {} }
  ];
  slides.forEach(s => s._steps = Math.max(0, ...$$('[data-step]', s).map(e => +e.dataset.step)));

  /* ---------------- route progress ---------------- */
  const route = $('#route'), LABELS = ['Welcome', 'Origin', 'Turbulence', 'Peak season', 'Q&A'];
  LABELS.forEach((l, i) => { const w = document.createElement('div'); w.className = 'wp'; w.style.left = (i / (LABELS.length - 1) * 100) + '%'; w.innerHTML = `<i></i><span>${l}</span>`; route.appendChild(w); });
  function updateRoute(i) {
    const pct = i / (LABELS.length - 1) * 100;
    gsap.to('#route .plane', { left: pct + '%', duration: 1.6, ease: 'power3.inOut' });
    gsap.to('#route .done', { width: pct + '%', duration: 1.6, ease: 'power3.inOut' });
    $$('#route .wp').forEach((w, k) => { w.classList.toggle('current', k === i); w.classList.toggle('passed', k < i); });
    gsap.to('.chrome.top .lockup', { opacity: i === 0 ? 0 : 1, duration: 0.6 });
  }

  /* ---------------- transition FX ---------------- */
  const transit = $('#transit'), clouds = [];
  for (let i = 0; i < 9; i++) { const c = document.createElement('div'); c.className = 'cloud'; transit.appendChild(c); clouds.push(c); }
  const tplane = document.createElementNS(NS, 'svg'); tplane.setAttribute('class', 'tplane'); tplane.innerHTML = '<use href="#i-plane"/>'; transit.appendChild(tplane);
  const trail = document.createElement('div'); trail.className = 'trail'; transit.appendChild(trail);
  function transitFX(dir) {
    const W = innerWidth, H = innerHeight;
    clouds.forEach((c, i) => {
      const sz = (0.35 + Math.random() * 0.5) * Math.max(W, H);
      gsap.set(c, { width: sz, height: sz * 0.62, left: Math.random() * W - sz / 2, top: Math.random() * H - sz * 0.31, x: 0, scale: 0.5, opacity: 0 });
      gsap.timeline({ delay: i * 0.05 })
        .to(c, { opacity: 0.55, scale: 1.2, x: -dir * 220, duration: 0.8, ease: 'sine.inOut' })
        .to(c, { opacity: 0, scale: 1.6, x: -dir * 600, duration: 1.0, ease: 'sine.inOut' });
    });
    const sx = dir > 0 ? -320 : W + 320, ex = dir > 0 ? W + 320 : -320, sy = H * 0.78, ey = H * 0.18;
    const ang = Math.atan2(ey - sy, ex - sx), deg = ang * 180 / Math.PI, dist = Math.hypot(ex - sx, ey - sy);
    gsap.set(tplane, { x: sx - 130, y: sy - 130, rotation: deg + 90, opacity: 1, scale: 0.7 });
    gsap.set(trail, { x: sx, y: sy, rotation: deg, width: 0 });
    const o = { p: 0 };
    gsap.to(o, { p: 1, duration: 1.6, ease: 'sine.inOut', onUpdate: () => {
      gsap.set(tplane, { x: sx + (ex - sx) * o.p - 130, y: sy + (ey - sy) * o.p - 130, scale: 0.7 + Math.sin(o.p * Math.PI) * 0.4 });
      gsap.set(trail, { width: dist * o.p * 0.98 });
    }, onComplete: () => { gsap.to(trail, { opacity: 0, duration: 0.8, ease: 'sine.out' }); gsap.set(tplane, { opacity: 0 }); } });
    gsap.fromTo(trail, { opacity: 0 }, { opacity: 0.6, duration: 0.4, ease: 'sine.out' });
    Snd.whoosh();
  }

  /* ---------------- navigation ---------------- */
  function enterSlide(i, full) {
    const s = slides[i];
    $$('[data-step]', s).forEach(e => gsap.set(e, { opacity: 0 }));
    step = 0;
    reveal($$('[data-a]', s).filter(e => !e.closest('[data-step]')), 0.15);
    SLIDES[i].enter();
    if (full) for (let k = 1; k <= s._steps; k++) doStep(k, true);
  }
  function doStep(k, fast) {
    const s = slides[cur];
    const els = $$(`[data-step="${k}"]`, s);
    els.forEach(e => { e.dataset.r = e.dataset.r || (e.classList.contains('card') ? (e.matches('.al,#vc2') ? 'right' : 'up') : 'up'); });
    reveal(els, 0, fast);
    SLIDES[cur].steps[k] && SLIDES[cur].steps[k](fast);
    step = k;
  }
  function go(i, dir, full) {
    if (i < 0 || i >= slides.length || i === cur || busy) return;
    busy = true; dir = dir || (i > cur ? 1 : -1);
    const from = slides[cur], to = slides[i], prev = cur;
    updateRoute(i);
    Globe.to(G[i], 2.0); Globe.rush(dir);
    transitFX(dir);
    const tl = gsap.timeline({ onComplete: () => { busy = false; } });
    if (from) tl.to(from, { z: 180 * dir, opacity: 0, duration: 0.8, ease: 'sine.inOut' }, 0);
    tl.add(() => {
      if (from) { from.classList.remove('active'); SLIDES[prev].leave(); gsap.set(from, { clearProps: 'all' }); }
      cur = i; to.classList.add('active'); enterSlide(i, full);
      try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) {}
    }, from ? 0.8 : 0);
    tl.fromTo(to, { z: -260 * dir, opacity: 0 }, { z: 0, opacity: 1, duration: 1.0, ease: 'sine.out', clearProps: 'transform' }, from ? 0.8 : 0);
  }
  function next() {
    if (busy) return;
    if (cur >= 0 && step < slides[cur]._steps) { doStep(step + 1); busy = true; setTimeout(() => busy = false, 350); }
    else go(cur + 1, 1);
  }
  function prev() { if (!busy) go(cur - 1, -1, true); }

  addEventListener('keydown', e => {
    const k = e.key;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0, -1);
    else if (k === 'End') go(slides.length - 1, 1, true);
    else if (/^[1-5]$/.test(k)) go(+k - 1, null, true);
    else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
    else if (k === 'm' || k === 'M') { Snd.on = !Snd.on; Snd.ensure(); Snd.ctx && Snd.ctx.resume(); flashHint(Snd.on ? 'SOUND ON' : 'SOUND OFF'); }
  });
  addEventListener('click', e => { if (e.button === 0) next(); });
  addEventListener('contextmenu', e => { e.preventDefault(); prev(); });
  let wheelQuiet, wheelArmed = true, wheelAcc = 0;
  addEventListener('wheel', e => {
    e.preventDefault();
    clearTimeout(wheelQuiet); wheelQuiet = setTimeout(() => { wheelArmed = true; wheelAcc = 0; }, 260);
    if (!wheelArmed) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 40) return;
    wheelArmed = false;
    wheelAcc < 0 ? prev() : next();
  }, { passive: false });
  let tx0 = null;
  addEventListener('touchstart', e => tx0 = e.touches[0].clientX, { passive: true });
  addEventListener('touchend', e => { if (tx0 == null) return; const dx = e.changedTouches[0].clientX - tx0; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); tx0 = null; });

  const hint = $('#navhint'), hintText = hint.textContent;
  function flashHint(t) { hint.textContent = t; gsap.fromTo(hint, { opacity: 1 }, { opacity: 1, duration: 1.2, onComplete: () => { hint.textContent = hintText; gsap.to(hint, { opacity: 0.0, duration: 1, delay: 2 }); } }); }
  gsap.to(hint, { opacity: 0, duration: 1, delay: 6 });

  let idle; addEventListener('pointermove', () => { document.body.style.cursor = ''; clearTimeout(idle); idle = setTimeout(() => document.body.style.cursor = 'none', 2200); });

  /* ---------------- boot ---------------- */
  const start = () => {
    const h = parseInt(location.hash.slice(1), 10);
    const first = h >= 1 && h <= slides.length ? h - 1 : 0;
    Globe.to(Object.assign({}, G[first], { r: G[first].r * 0.15 }), 0);
    Globe.to(G[first], 3.2);
    go(first, 1, first > 0);
  };
  (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(start);
})();
