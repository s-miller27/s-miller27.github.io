/* Aggro Meter Offline: playable demo in the Projects section.
   The scoring below is a port of the mod's update.lua and logic.lua, using the
   defaults from state.lua. Only the driving and the traffic are simulated.
   The loop only runs while the demo is on screen. */
(function () {
  'use strict';
  var card = document.getElementById('aggro');
  var cv = document.getElementById('ag-cv');
  if (!card || !cv || !cv.getContext) { return; }
  var $ = function (id) { return document.getElementById(id); };
  var ctx = cv.getContext('2d');

  /* Defaults from state.lua */
  var C = { thr: 80, maxMult: 100, decay: 0.15, proxR: 6, nmR: 2.5, proxPts: 425, nmBonus: 1700,
    gainNM: 2.55, gainClose: 0.10, gainSpeed: 0.08, maxStrikes: 2, cooldown: 10, majorDepth: 0.8, minorPen: 0.5 };
  var COL = { pink: 'rgb(255,102,179)', orange: 'rgb(255,166,0)', red: 'rgb(255,51,51)',
    tPink: 'rgb(255,217,235)', tOrange: 'rgb(255,235,191)', tRed: 'rgb(255,217,217)' };
  var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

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

    cars = cars.filter(function (c) { return c.z > P.z - 60; });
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

  /* Drawing */
  var W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    draw();
  }
  if ('ResizeObserver' in window) { new ResizeObserver(resize).observe(cv); } else { window.addEventListener('resize', resize); }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); } else { ctx.rect(x, y, w, h); }
    ctx.fill();
  }
  function car(a, l, col, me) {
    ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(a - 2.1, l - 0.75, 4.5, 1.8, 0.45);
    var g = ctx.createLinearGradient(a + 2.25, 0, a + 16, 0);
    g.addColorStop(0, 'rgba(255,240,200,.22)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(a + 2.2, l - 0.75); ctx.lineTo(a + 16, l - 2.6); ctx.lineTo(a + 16, l + 2.6); ctx.lineTo(a + 2.2, l + 0.75); ctx.fill();
    ctx.fillStyle = col; rr(a - 2.25, l - 0.9, 4.5, 1.8, 0.45);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(a - 2.0, l - 0.85, 4.0, 0.18);
    ctx.fillStyle = 'rgba(8,10,14,.72)'; rr(a - 1.15, l - 0.74, 2.3, 1.48, 0.3);
    ctx.fillStyle = 'rgba(150,185,225,.55)'; ctx.fillRect(a + 0.9, l - 0.68, 0.22, 1.36);
    if (me) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(a - 2.25, l - 0.12, 4.5, 0.24); }
    ctx.fillStyle = '#fff4d6'; ctx.fillRect(a + 2.05, l - 0.78, 0.18, 0.4); ctx.fillRect(a + 2.05, l + 0.38, 0.18, 0.4);
    ctx.fillStyle = 'rgba(255,40,50,.95)'; ctx.fillRect(a - 2.27, l - 0.8, 0.14, 0.42); ctx.fillRect(a - 2.27, l + 0.38, 0.14, 0.42);
  }

  function draw() {
    if (!W || !H) { return; }
    var vert = H > W, s = (vert ? W : H) / 20.5, len = vert ? H : W, o = vert ? H * 0.72 : W * 0.48;
    var back = -o / s - 6, fwd = (len - o) / s + 18;
    var scr = function (a, l) { return vert ? [W / 2 + l * s, o - a * s] : [o + a * s, H / 2 + l * s]; };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#07080b'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (vert) { ctx.translate(W / 2, o); ctx.rotate(-Math.PI / 2); } else { ctx.translate(o, H / 2); }
    ctx.scale(s, s);
    ctx.fillStyle = '#0d1014'; ctx.fillRect(back, -ROAD - 4, fwd - back, ROAD * 2 + 8);
    var rg = ctx.createLinearGradient(0, -ROAD, 0, ROAD);
    rg.addColorStop(0, '#191c22'); rg.addColorStop(0.5, '#20242b'); rg.addColorStop(1, '#191c22');
    ctx.fillStyle = rg; ctx.fillRect(back, -ROAD, fwd - back, ROAD * 2);
    ctx.fillStyle = '#cfd2d6'; ctx.fillRect(back, -ROAD + 0.3, fwd - back, 0.14); ctx.fillRect(back, ROAD - 0.44, fwd - back, 0.14);
    ctx.fillStyle = 'rgba(225,228,232,.55)';
    var per = 12, z0 = Math.floor((P.z + back) / per) * per, z, L;
    [-3.5, 0, 3.5].forEach(function (L) {
      for (z = z0; z < P.z + fwd; z += per) { ctx.fillRect(z - P.z, L - 0.07, 3, 0.14); }
    });
    var lp = 40, l0 = Math.floor((P.z + back - 20) / lp) * lp;
    for (z = l0; z < P.z + fwd; z += lp) {
      [-1, 1].forEach(function (side) {
        var a = z - P.z + (side > 0 ? 20 : 0), cy = side * (ROAD - 1.5);
        var gl = ctx.createRadialGradient(a, cy, 0, a, cy, 9);
        gl.addColorStop(0, 'rgba(255,190,120,.10)'); gl.addColorStop(1, 'rgba(255,190,120,0)');
        ctx.fillStyle = gl; ctx.fillRect(a - 9, cy - 9, 18, 18);
        ctx.fillStyle = '#3a3f48'; ctx.beginPath(); ctx.arc(a, side * (ROAD + 1.2), 0.35, 0, 7); ctx.fill();
      });
    }
    /* Scoring radii around the player's car */
    ctx.fillStyle = 'rgba(255,102,179,.07)'; ctx.strokeStyle = 'rgba(255,102,179,.45)'; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.arc(0, P.lat, C.proxR, 0, 7); ctx.fill(); ctx.stroke();
    ctx.setLineDash([0.45, 0.3]); ctx.strokeStyle = 'rgba(255,166,0,.75)';
    ctx.beginPath(); ctx.arc(0, P.lat, C.nmR, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    cars.forEach(function (c) { car(c.z - P.z, c.lat, c.col, false); });
    car(0, P.lat, COL.pink, true);
    ctx.restore();

    ctx.font = '700 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var side = P.lat > 0 ? -1 : 1, pt;
    pt = vert ? scr(-C.proxR - 0.8, P.lat) : scr(0, P.lat + side * (C.proxR + 0.9));
    ctx.fillStyle = 'rgba(255,140,200,.9)'; ctx.fillText('6 m: proximity points', pt[0], pt[1]);
    pt = vert ? scr(-C.nmR - 0.9, P.lat) : scr(0, P.lat + side * (C.nmR + 0.8));
    ctx.fillStyle = 'rgba(255,190,80,.95)'; ctx.fillText('2.5 m: near miss', pt[0], pt[1]);
    ctx.font = '800 17px ' + FONT;
    pops.forEach(function (p) {
      var q = scr(p.z - P.z + (vert ? 3 : 0), p.lat), y = q[1] - 30 - p.t * 30;
      ctx.globalAlpha = Math.max(0, 1 - p.t / 1.6);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(p.text, q[0] + 1, y + 1);
      ctx.fillStyle = p.color; ctx.fillText(p.text, q[0], y);
    });
    ctx.globalAlpha = 1;
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.font = '700 19px ' + FONT;
      ctx.fillText(reduce ? 'Paused. Press Play to start.' : 'Paused', W / 2, H / 2);
    }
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
      onScreen = entries[0].isIntersecting;
      if (onScreen) { kick(); }
    }).observe(cv);
  } else { onScreen = true; }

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
