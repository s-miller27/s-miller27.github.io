/* Offline Aggro Meter: playable 3D demo in the AI Projects section.
   The scoring below is a port of the mod's update.lua and logic.lua, using the
   defaults from state.lua. Only the driving and the traffic are simulated.
   The loop only runs while the demo is on screen. */
import * as T from './vendor/three.min.js';
(function () {
  'use strict';
  var card = document.getElementById('aggro');
  var cv = document.getElementById('ag-cv');
  if (!card || !cv) { return; }
  var $ = function (id) { return document.getElementById(id); };

  /* Defaults from state.lua */
  var C = { thr: 80, maxMult: 100, decay: 0.15, proxR: 6, nmR: 2.5, proxPts: 425, nmBonus: 1700,
    gainNM: 2.55, gainClose: 0.10, gainSpeed: 0.08, maxStrikes: 2, cooldown: 10, majorDepth: 0.8, minorPen: 0.5 };
  var COL = { pink: 'rgb(255,102,179)', orange: 'rgb(255,166,0)', red: 'rgb(255,51,51)',
    tPink: 'rgb(255,217,235)', tOrange: 'rgb(255,235,191)', tRed: 'rgb(255,217,217)' };

  var S = { score: 0, mult: 1, strikes: 2, crashAge: 999, nmAge: 999, nmDist: 0, nmSpd: 0, nearby: 0, top: [], last: null };
  try {
    var saved = JSON.parse(localStorage.getItem('aggroTop') || '[]');
    if (Array.isArray(saved)) { S.top = saved.filter(function (n) { return typeof n === 'number'; }).slice(0, 10); }
  } catch (e) {}

  var ROAD = 7, LANES = [-5.25, -1.75, 1.75, 5.25];
  var PAL = ['#7d8796', '#b9bdc4', '#3f5f8a', '#8e3c3c', '#c8b27a', '#3e5a55', '#5b4b7a', '#d8d8d8'];
  var P = { z: 0, lat: 1.75, tlat: 1.75, v: 120, vt: 205, plan: null };
  var cars = [], pops = [], auto = true, keys = 0, held = 0;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = reduce, onScreen = false;

  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function pop(text, color) { pops.push({ text: text, color: color, t: 0, z: P.z, lat: P.lat }); }

  /* logic.lua */
  function saveTop() {
    var f = Math.floor(S.score);
    if (f <= 0) { return; }
    S.top.push(f);
    S.top.sort(function (a, b) { return b - a; });
    S.top = S.top.slice(0, 10);
    S.last = f;
    try { localStorage.setItem('aggroTop', JSON.stringify(S.top)); } catch (e) {}
  }
  function resetRun() {
    saveTop();
    S.score = 0; S.mult = 1; S.strikes = C.maxStrikes;
    cars.forEach(function (c) { c.was = false; c.min = 9999; });
  }
  function majorCrash() { resetRun(); S.crashAge = 0; pop('Crash: run over', COL.red); }
  function minorStrike() {
    S.strikes--; S.crashAge = 0;
    if (S.strikes <= 0) { resetRun(); S.strikes = C.maxStrikes; pop('2nd strike: run over', COL.red); }
    else { S.mult = Math.max(1, S.mult * C.minorPen); pop('Scrape: strike', COL.orange); }
  }
  function nearMiss(d, kmh) {
    var close = Math.max(0, 1 - d / C.nmR), sf = Math.min(2, kmh / 100);
    var bonus = C.nmBonus * (0.5 + close) * sf * S.mult;
    S.score += bonus;
    S.mult = Math.min(S.mult + C.gainNM * (0.5 + close), C.maxMult);
    S.nmAge = 0; S.nmDist = d; S.nmSpd = kmh;
    pop('+' + fmt(Math.floor(bonus)) + ' near miss', COL.orange);
  }

  /* Simulated traffic and autopilot */
  function spawn(zMin, zMax) {
    for (var tries = 0; tries < 20; tries++) {
      var lat = LANES[Math.floor(Math.random() * 4)], z = rand(zMin, zMax);
      if (cars.some(function (c) { return c.lat === lat && Math.abs(c.z - z) < 16; })) { continue; }
      if (cars.filter(function (c) { return Math.abs(c.z - z) < 12; }).length >= 2) { continue; }
      var r = Math.random();
      cars.push({ z: z, lat: lat, v: rand(85, 118), col: PAL[Math.floor(Math.random() * PAL.length)],
        gap: r < 0.015 ? 0.95 : r < 0.07 ? 1.62 : rand(1.95, 2.7), was: false, min: 9999 });
      return;
    }
  }
  for (var i = 0; i < 9; i++) { spawn(25, 220); }

  function pathClear(x, target) {
    var lo = Math.min(P.lat, x) - 1.95, hi = Math.max(P.lat, x) + 1.95, tdz = target.z - P.z;
    return !cars.some(function (c) {
      var dz = c.z - P.z;
      return c !== target && ((dz > -6 && dz < 10 && c.lat > lo && c.lat < hi) ||
        (Math.abs(c.lat - x) < 2.05 && dz > -6 && dz < tdz + 10));
    });
  }
  function byZ(a, b) { return a.z - b.z; }
  function autopilot() {
    if (P.plan && (P.plan.c.z - P.z < -5 || cars.indexOf(P.plan.c) < 0)) { P.plan = null; }
    P.vt = 205;
    if (!P.plan) {
      var next = cars.filter(function (c) { return c.z - P.z > 5 && c.z - P.z < 70; }).sort(byZ)[0];
      if (next) {
        var opts = [next.lat - next.gap, next.lat + next.gap]
          .filter(function (x) { return Math.abs(x) < ROAD - 1.15; })
          .sort(function (a, b) { return Math.abs(a - P.lat) - Math.abs(b - P.lat); })
          .filter(function (x) { return pathClear(x, next); });
        if (opts.length) { P.plan = { c: next, lat: opts[0] }; }
      }
    }
    if (P.plan) { P.tlat = P.plan.lat; }
    var blk = cars.filter(function (c) { return Math.abs(c.lat - P.lat) < 2.1 && c.z - P.z > 4 && c.z - P.z < 28; }).sort(byZ)[0];
    if (blk && !(P.plan && P.plan.c === blk)) { P.vt = Math.max(blk.v, 90); }
  }

  function step(dt) {
    S.nmAge += dt; S.crashAge += dt;
    cars.forEach(function (c) { c.z += c.v / 3.6 * dt; });
    if (auto) { autopilot(); }
    else { P.tlat = clamp(P.tlat + (keys + held) * 6 * dt, -ROAD, ROAD); P.vt = 205; }
    var m = (auto ? 4.8 : 7) * dt;
    P.lat += clamp(P.tlat - P.lat, -m, m);
    P.v += clamp(P.vt - P.v, -60 * dt, 22 * dt);
    P.z += P.v / 3.6 * dt;

    /* Collisions: a wall or a deep overlap is a major crash, a light touch a strike */
    if (S.crashAge > 2) {
      if (Math.abs(P.lat) > ROAD - 0.95) {
        majorCrash(); P.v *= 0.45; P.lat = P.tlat = Math.sign(P.lat) * (ROAD - 1.6);
      } else {
        for (var k = 0; k < cars.length; k++) {
          var c = cars[k], dl = P.lat - c.lat;
          if (Math.abs(dl) < 1.8 && Math.abs(P.z - c.z) < 4.5) {
            var depth = 1.8 - Math.abs(dl), dir = Math.sign(dl) || 1;
            if (depth >= C.majorDepth) { majorCrash(); P.v = 75; } else { minorStrike(); P.v *= 0.85; }
            P.lat = c.lat + dir * 1.85; P.tlat = c.lat + dir * 2.4; P.plan = null;
            break;
          }
        }
      }
    }
    if (S.strikes < C.maxStrikes && S.crashAge > C.cooldown) { S.strikes = C.maxStrikes; }

    cars = cars.filter(function (c) { var keep = c.z > P.z - 60; if (!keep && c.mesh) { c.mesh.visible = false; G.pool.push(c.mesh); c.mesh = null; } return keep; });
    while (cars.length < 9) { spawn(P.z + 110, P.z + 200); }

    /* update.lua scoring loop */
    if (P.v <= C.thr) { S.mult = Math.max(1, S.mult - dt * C.decay); return; }
    if (S.crashAge < 6) { S.nearby = 0; return; }
    var near = 0, earned = false;
    cars.forEach(function (c) {
      var dist = Math.hypot(P.lat - c.lat, P.z - c.z);
      if (dist <= C.proxR) {
        near++; earned = true;
        var close = 1 - dist / C.proxR, sf = Math.min(2, P.v / 100);
        S.score += C.proxPts * close * sf * S.mult * dt;
        S.mult = Math.min(S.mult + dt * C.gainClose * close, C.maxMult);
        c.was = true;
        if (dist < c.min) { c.min = dist; }
      } else {
        if (c.was && c.min <= C.nmR) { nearMiss(c.min, P.v); }
        c.was = false; c.min = 9999;
      }
    });
    S.nearby = near;
    if (!earned) { S.mult = Math.min(C.maxMult, S.mult + dt * C.gainSpeed); }
  }

  /* On-screen windows, as in ui_score.lua and ui_windows.lua */
  function multColor(mu, f) {
    if (mu >= 15) { return COL.pink; }
    if (mu >= 10) { return COL.orange; }
    if (mu >= 5) { return COL.red; }
    return 'rgb(255,' + Math.round(255 * Math.max(0.25, 1 - f * 0.75)) + ',' + Math.round(255 * Math.max(0, 1 - f)) + ')';
  }
  function multText(mu) { return mu >= 15 ? COL.tPink : mu >= 10 ? COL.tOrange : mu >= 5 ? COL.tRed : '#fff'; }
  var rankCol = ['rgb(255,217,0)', 'rgb(204,204,217)', 'rgb(217,140,64)'];
  var el = { spd: $('ag-spd'), mul: $('ag-mul'), fill: $('ag-fill'), pts: $('ag-pts'), str: $('ag-str'),
    score: $('ag-score'), smul: $('ag-smul'), near: $('ag-near'), nm: $('ag-nm'), top: $('ag-top') };
  var lastTop = '';
  function hud() {
    var sc = Math.floor(S.score), f = Math.min(1, (S.mult - 1) / (C.maxMult - 1)), mc = multColor(S.mult, f);
    el.spd.textContent = Math.floor(P.v);
    el.mul.textContent = S.mult.toFixed(1) + 'X'; el.mul.style.color = mc;
    el.fill.style.width = (f * 100) + '%'; el.fill.style.background = mc;
    el.pts.textContent = fmt(sc) + ' PTS'; el.pts.style.color = multText(S.mult);
    var marks = [];
    for (var n = 0; n < C.maxStrikes; n++) { marks.push(n < S.strikes ? 'O' : 'X'); }
    el.str.textContent = S.strikes < C.maxStrikes ? 'STRIKES: ' + marks.join(' ') : '';
    el.score.textContent = 'Score: ' + sc + ' pts';
    el.smul.textContent = 'Multiplier: x' + S.mult.toFixed(1);
    el.near.textContent = 'Nearby cars: ' + S.nearby;
    el.nm.textContent = S.nmAge < 2 ? 'NEAR MISS! ' + S.nmDist.toFixed(2) + 'm @ ' + Math.floor(S.nmSpd) + ' km/h' : '';
    var key = S.top.join(',') + '|' + S.last;
    if (key === lastTop) { return; }
    lastTop = key;
    el.top.textContent = '';
    if (!S.top.length) {
      var empty = document.createElement('li');
      empty.className = 'ag-muted'; empty.textContent = 'No scores yet.';
      el.top.appendChild(empty);
    }
    S.top.forEach(function (s, idx) {
      var li = document.createElement('li'), isNew = s === S.last;
      li.textContent = (idx + 1) + '. ' + s + ' pts' + (isNew ? '  NEW' : '');
      li.style.color = isNew ? 'rgb(89,255,102)' : (rankCol[idx] || 'rgb(166,166,166)');
      el.top.appendChild(li);
    });
  }

  /* Drawing: the road in 3D, from behind the car. The scene is built the first
     time the demo comes near the screen. x = lane position, -z = ahead. */
  var W = 0, H = 0, G = null, popBox = $('ag-pops'), msg = $('ag-msg');
  function mat(c) { return new T.MeshStandardMaterial({ color: c, roughness: 0.55 }); }
  function makeCar(color, glow) {
    var g = new T.Group();
    var paint = new T.MeshPhysicalMaterial({ color: color, roughness: 0.3, clearcoat: 0.7 });
    if (glow) { paint.emissive = new T.Color(color); paint.emissiveIntensity = 0.12; }
    function add(geo, m, x, y, z) { var o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }
    add(G.geo.body, paint, 0, 0.62, 0);
    add(G.geo.cabin, G.m.glass, 0, 1.12, 0.2);
    add(G.geo.roof, paint, 0, 1.4, 0.25);
    [-0.88, 0.88].forEach(function (x) { [-1.35, 1.4].forEach(function (z) { var w = add(G.geo.wheel, G.m.tyre, x, 0.36, z); w.rotation.z = Math.PI / 2; }); });
    [-0.62, 0.62].forEach(function (x) { add(G.geo.lamp, G.m.tail, x, 0.74, 2.24); });
    add(G.geo.plate, G.m.white, 0, 0.6, 2.25);
    if (glow) { add(G.geo.stripe, G.m.white, 0, 0.93, -1.3); add(G.geo.wing, paint, 0, 1.18, 2.0); [-0.6, 0.6].forEach(function (x) { add(G.geo.post, paint, x, 1.02, 2.0); }); }
    var sh = add(G.geo.shade, G.m.shade, 0, 0.03, 0); sh.rotation.x = -Math.PI / 2;
    G.scene.add(g); return g;
  }
  function build() {
    var r;
    try { r = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return false; }
    r.toneMapping = T.NeutralToneMapping;
    var PINK = 0xff8fc4, scene = new T.Scene();
    scene.background = new T.Color(PINK); scene.fog = new T.Fog(PINK, 70, 210);
    scene.add(new T.HemisphereLight(0xffffff, 0xff8fc4, 2.1));
    var sun = new T.DirectionalLight(0xfff0d0, 2.4); sun.position.set(-6, 9, 5); scene.add(sun);
    G = { r: r, scene: scene, cam: new T.PerspectiveCamera(46, 1, 0.3, 400), pool: [], roll: [] };
    G.geo = { body: new T.RoundedBoxGeometry(1.8, 0.62, 4.5, 4, 0.22), cabin: new T.RoundedBoxGeometry(1.5, 0.6, 2.3, 4, 0.2), roof: new T.RoundedBoxGeometry(1.36, 0.1, 1.6, 3, 0.05),
      wheel: new T.CylinderGeometry(0.36, 0.36, 0.24, 20), lamp: new T.RoundedBoxGeometry(0.42, 0.14, 0.08, 2, 0.03), plate: new T.BoxGeometry(0.5, 0.16, 0.04),
      stripe: new T.BoxGeometry(0.3, 0.02, 1.7), wing: new T.RoundedBoxGeometry(1.7, 0.07, 0.42, 2, 0.03), post: new T.BoxGeometry(0.07, 0.3, 0.2), shade: new T.PlaneGeometry(2.3, 5) };
    G.m = { glass: new T.MeshPhysicalMaterial({ color: 0x171b45, roughness: 0.12, clearcoat: 1 }), tyre: mat(0x0b0d22), white: mat(0xffffff),
      tail: new T.MeshBasicMaterial({ color: 0xff2a2a }), shade: new T.MeshBasicMaterial({ color: 0x05071a, transparent: true, opacity: 0.45, depthWrite: false }) };
    function flat(w, l, c, x, y) { var o = new T.Mesh(new T.PlaneGeometry(w, l), new T.MeshLambertMaterial({ color: c })); o.rotation.x = -Math.PI / 2; o.position.set(x, y, -140); scene.add(o); return o; }
    flat(500, 400, 0x1d3fe0, 0, -0.06); flat(ROAD * 2, 400, 0x20244f, 0, 0);
    [-1, 1].forEach(function (s) { flat(0.2, 400, 0xffffff, s * (ROAD - 0.35), 0.012); var w = new T.Mesh(new T.BoxGeometry(0.35, 0.75, 400), mat(0xffc02e)); w.position.set(s * (ROAD + 0.35), 0.36, -140); scene.add(w); });
    /* The sun, half set at the end of the road */
    var disc = new T.Mesh(new T.CircleGeometry(30, 64), new T.MeshBasicMaterial({ color: 0xffc02e, fog: false })); disc.position.set(0, 13, -330); scene.add(disc); G.disc = disc;
    var o3 = new T.Object3D();
    function rolling(geo, material, n, gap, place) {
      var im = new T.InstancedMesh(geo, material, n); im.frustumCulled = false; scene.add(im);
      G.roll.push(function () {
        var base = Math.floor((P.z - 20) / gap);
        for (var i = 0; i < n; i++) { var k = base + i; o3.scale.set(1, 1, 1); place(o3, k, -(k * gap - P.z), i); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }
        im.instanceMatrix.needsUpdate = true;
      });
    }
    function h(k) { var x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); }
    [-3.5, 0, 3.5].forEach(function (l) { rolling(new T.BoxGeometry(0.15, 0.02, 3), G.m.white, 22, 12, function (o, k, z) { o.position.set(l, 0.012, z); }); });
    rolling(new T.BoxGeometry(0.16, 7, 0.16), mat(0x12163a), 12, 40, function (o, k, z) { o.position.set((k & 1 ? 1 : -1) * (ROAD + 4.4), 3.5, z); });
    rolling(new T.BoxGeometry(2.6, 0.14, 0.3), mat(0x12163a), 12, 40, function (o, k, z) { var s = k & 1 ? 1 : -1; o.position.set(s * (ROAD + 3.2), 7, z); });
    [[-1, 0xff4a2c, 3], [1, 0xffffff, 7], [-1, 0x5b77ff, 11], [1, 0x2f51f2, 17]].forEach(function (b) {
      rolling(new T.BoxGeometry(1, 1, 1), mat(b[1]), 12, 23, function (o, k, z) {
        var a = h(k * 1.7 + b[2]), c = h(k * 3.1 + b[2] * 2), t = 4 + a * a * 24; o.scale.set(7 + c * 6, t, 7 + a * 8); o.position.set(b[0] * (19 + c * 22 + b[2]), t / 2, z);
      });
    });
    G.me = makeCar(0xff4fa3, true);
    function ring(rad, width, c, op) { var q = new T.Mesh(new T.RingGeometry(rad - width, rad, 72), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false })); q.rotation.x = -Math.PI / 2; q.position.y = 0.035; scene.add(q); return q; }
    G.rings = [ring(C.proxR, 0.12, 0xff8fc4, 0.95), ring(C.proxR, C.proxR, 0xff8fc4, 0.13), ring(C.nmR, 0.1, 0xffc02e, 1)];
    return true;
  }
  function resize() {
    W = cv.clientWidth; H = cv.clientHeight;
    if (!G || !W || !H) { return; }
    G.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2200000 / (W * H)))); G.r.setSize(W, H, false);
    G.cam.aspect = W / H; G.cam.fov = W < H ? 62 : W / H > 2 ? 40 : 48; G.cam.updateProjectionMatrix(); G.disc.position.y = W < H ? 13 : -6; draw();
  }
  if ('ResizeObserver' in window) { new ResizeObserver(resize).observe(cv); } else { window.addEventListener('resize', resize); }
  var carPaint = [0xffffff, 0xffc02e, 0x4f6dff, 0xff4a2c, 0xdfe6ff], v3 = new T.Vector3(), camX = 1.75, leanX = 1.75;
  function draw() {
    if (!G || !W || !H) { return; }
    camX += (P.lat * 0.62 - camX) * 0.1; leanX += (P.lat - leanX) * 0.12;
    var shake = S.crashAge < 0.5 ? Math.sin(S.crashAge * 90) * 0.25 * (1 - S.crashAge * 2) : 0;
    G.cam.position.set(camX + shake, W < H ? 7.4 : 5.4, W < H ? 13 : 11); G.cam.lookAt(camX * 0.8, 0.6, W >= H ? -5.5 : auto ? -13 : -7.5);
    G.me.position.set(P.lat, 0, 0); G.me.rotation.y = -(P.lat - leanX) * 0.12; G.me.rotation.z = (P.lat - leanX) * 0.05;
    G.rings.forEach(function (q) { q.position.x = P.lat; });
    cars.forEach(function (c) { if (!c.mesh) { c.mesh = G.pool.pop() || makeCar(carPaint[G.n = ((G.n || 0) + 1) % 5]); c.mesh.visible = true; } c.mesh.position.set(c.lat, 0, -(c.z - P.z)); });
    G.roll.forEach(function (f) { f(); });
    G.r.render(G.scene, G.cam);
    /* Score pop-ups float over the car as ordinary text */
    while (popBox.children.length < pops.length) { popBox.appendChild(document.createElement('span')); }
    while (popBox.children.length > pops.length) { popBox.removeChild(popBox.lastChild); }
    pops.forEach(function (p, i) {
      v3.set(p.lat, 1.8, -(p.z - P.z) * 0.15).project(G.cam);
      var e = popBox.children[i], x = clamp((v3.x * 0.5 + 0.5) * W, 90, W - 90), y = (0.5 - v3.y * 0.5) * H - 24 - p.t * 46;
      e.textContent = p.text; e.style.cssText = 'left:' + x + 'px;top:' + y + 'px;opacity:' + Math.max(0, 1 - p.t / 1.6) + ';--c:' + p.color;
    });
    msg.textContent = paused ? (reduce ? 'Paused. Press Play to start.' : 'Paused') : ''; msg.hidden = !paused;
  }

  /* Loop: runs only while the demo is on screen and the tab is visible */
  var prev = 0, rafId = 0;
  function frame(now) {
    rafId = 0;
    var dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    if (!paused) {
      step(dt / 2); step(dt / 2);
      pops.forEach(function (p) { p.t += dt; });
      pops = pops.filter(function (p) { return p.t < 1.6; });
    }
    hud(); draw();
    if (onScreen && !paused) { rafId = window.requestAnimationFrame(frame); }
  }
  function kick() {
    if (!rafId) { prev = 0; rafId = window.requestAnimationFrame(frame); }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen && !G) { if (!build()) { onScreen = false; msg.textContent = 'This demo needs 3D graphics (WebGL), which are turned off in this browser.'; msg.hidden = false; card.classList.add('no3d'); return; } resize(); }
      if (onScreen) { kick(); }
    }, { rootMargin: '120px' }).observe(cv);
  }

  /* Controls */
  var bAuto = $('ag-auto'), bPause = $('ag-pause'), hint = $('ag-hint');
  var autoHint = hint.textContent;
  function setPause(v) { paused = v; bPause.textContent = v ? 'Play' : 'Pause'; kick(); }
  bAuto.addEventListener('click', function () {
    auto = !auto; P.plan = null; P.tlat = P.lat;
    bAuto.setAttribute('aria-pressed', String(!auto));
    bAuto.textContent = auto ? 'Drive it yourself' : 'Back to autopilot';
    card.classList.toggle('manual', !auto);
    hint.textContent = auto ? autoHint
      : 'Steer with the arrow keys or A and D, or hold the arrow buttons. Stay above 80 km/h and pass close without touching.';
    if (paused) { setPause(false); }
  });
  bPause.addEventListener('click', function () { setPause(!paused); });
  $('ag-reset').addEventListener('click', function () { resetRun(); S.crashAge = 999; kick(); });

  var kmap = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 };
  var down = {};
  function keyDir() {
    keys = 0;
    Object.keys(down).forEach(function (k) { keys += kmap[k]; });
    keys = clamp(keys, -1, 1);
  }
  /* Arrow keys steer only while you are driving and the demo is on screen, so
     they still scroll the page the rest of the time. */
  window.addEventListener('keydown', function (e) {
    if (auto || !onScreen || !(e.key in kmap)) { return; }
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) { return; }
    e.preventDefault(); down[e.key] = true; keyDir();
  });
  window.addEventListener('keyup', function (e) { if (down[e.key]) { delete down[e.key]; keyDir(); } });
  window.addEventListener('blur', function () { down = {}; keys = 0; held = 0; });
  [['ag-l', -1], ['ag-r', 1]].forEach(function (pair) {
    var b = $(pair[0]);
    b.addEventListener('pointerdown', function (e) { held = pair[1]; if (b.setPointerCapture) { b.setPointerCapture(e.pointerId); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { held = 0; }); });
  });

  setPause(paused);
  hud();
})();
