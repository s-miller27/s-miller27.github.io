/* The desk phone at the top of the page. Scrolling takes it apart, one part per
   fact, then puts it back together. Drawn with three.js (js/vendor/three.min.js).
   If this script can't run, or the visitor prefers reduced motion, the page shows
   a still picture of the phone with the same facts listed under it. */
import * as T from './vendor/three.min.js';

const RED = 0xff4a2c, INK = 0x12163a, YELLOW = 0xffc02e, WHITE = 0xffffff, BLUE = 0x1d3fe0;
const clamp = (x) => Math.min(1, Math.max(0, x));
const range = (p, a, b) => clamp((p - a) / (b - a));
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- The model ---------- */
export function buildPhone() {
  const phone = new T.Group();
  const plastic = (color, more) => new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.16, ...more });
  const red = plastic(RED), ink = plastic(INK, { roughness: 0.5, clearcoat: 0.3 }), white = plastic(0xf7f7f2);
  const brass = new T.MeshStandardMaterial({ color: 0xffb52b, metalness: 1, roughness: 0.2 });
  const steel = new T.MeshStandardMaterial({ color: 0xdfe5f2, metalness: 1, roughness: 0.28 });
  const add = (group, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m;
  };
  const box = (w, h, d, r = 0.05) => new T.RoundedBoxGeometry(w, h, d, 4, Math.min(r, h / 2.01));
  const part = (y) => { const g = new T.Group(); g.userData.y = y; g.position.y = y; phone.add(g); return g; };

  /* Base plate */
  const base = part(0);
  add(base, box(3.36, 0.2, 3.26, 0.1), ink);
  add(base, box(3.1, 0.08, 3.0, 0.04), plastic(0x232a63, { roughness: 0.7 }), 0, 0.1, 0);
  for (const x of [-1.35, 1.35]) for (const z of [-1.3, 1.3]) {
    add(base, new T.CylinderGeometry(0.2, 0.17, 0.12, 24), plastic(0x05071a, { roughness: 0.9, clearcoat: 0 }), x, -0.14, z);
    add(base, new T.CylinderGeometry(0.09, 0.09, 0.14, 20), steel, x, 0.14, z);
  }

  /* Circuit board */
  const board = part(0.24);
  add(board, box(2.75, 0.08, 2.65, 0.03), plastic(YELLOW, { roughness: 0.5 }));
  const chip = (x, z, w, d) => {
    add(board, box(w, 0.13, d, 0.02), ink, x, 0.1, z);
    const n = Math.round(w / 0.12);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) add(board, new T.BoxGeometry(0.05, 0.04, 0.09), steel, x - w / 2 + (i + 0.5) * (w / n), 0.06, z + s * (d / 2 + 0.03));
  };
  chip(-0.1, 0.55, 0.9, 0.44); chip(0.85, 0.9, 0.5, 0.34); chip(-0.95, 0.95, 0.42, 0.3);
  for (const [x, z, h, m] of [[-1.05, 0.35, 0.3, red], [-0.8, 0.35, 0.3, red], [0.75, 0.3, 0.22, white], [1.0, 0.3, 0.32, white], [0.5, 1.05, 0.2, red]]) add(board, new T.CylinderGeometry(0.09, 0.09, h, 20), m, x, h / 2 + 0.04, z);
  const trace = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  for (let i = 0; i < 7; i++) {
    add(board, new T.BoxGeometry(0.03, 0.012, 0.75 - i * 0.05), trace, -0.45 + i * 0.13, 0.044, -0.05).castShadow = false;
    add(board, new T.BoxGeometry(0.5, 0.012, 0.03), trace, 0.72, 0.044, 0.45 + i * 0.045).castShadow = false;
  }
  for (const x of [-1.22, 1.22]) for (const z of [-1.17, 1.17]) add(board, new T.CylinderGeometry(0.07, 0.07, 0.05, 20), steel, x, 0.06, z);

  /* Bells */
  const bells = part(0.3);
  add(bells, box(2.3, 0.05, 0.5, 0.02), steel, 0, 0.03, -0.7);
  const dome = [];
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI / 2; dome.push(new T.Vector2(Math.cos(a) * 0.56, Math.sin(a) * 0.36)); }
  dome.unshift(new T.Vector2(0.6, -0.03), new T.Vector2(0.6, 0)); dome.push(new T.Vector2(0.001, 0.36));
  const bellMat = brass.clone(); bellMat.side = T.DoubleSide;
  for (const x of [-0.68, 0.68]) {
    add(bells, new T.LatheGeometry(dome, 56), bellMat, x, 0.2, -0.7);
    add(bells, new T.CylinderGeometry(0.05, 0.05, 0.2, 16), steel, x, 0.12, -0.7);
    add(bells, new T.CylinderGeometry(0.09, 0.1, 0.07, 6), steel, x, 0.58, -0.7);
  }
  const striker = new T.Group(); striker.position.set(0, 0.1, -0.35); bells.add(striker);
  add(striker, new T.CylinderGeometry(0.025, 0.025, 0.42, 10), steel, 0, 0.05, -0.2).rotation.x = Math.PI / 2;
  add(striker, new T.SphereGeometry(0.085, 24, 16), brass, 0, 0.07, -0.42);
  add(bells, box(0.4, 0.3, 0.4, 0.04), red, 0, 0.16, -0.12);

  /* Shell: a wedge, pulled out of its side view */
  const shell = part(0.16);
  const s = new T.Shape();
  s.moveTo(-1.5, 0.05); s.lineTo(1.5, 0.05); s.lineTo(1.5, 0.28);
  s.quadraticCurveTo(1.5, 0.4, 1.38, 0.45); s.lineTo(-0.2, 1.08); s.quadraticCurveTo(-0.36, 1.14, -0.5, 1.14);
  s.lineTo(-1.3, 1.14); s.quadraticCurveTo(-1.5, 1.14, -1.5, 0.92); s.closePath();
  const wedge = new T.ExtrudeGeometry(s, { depth: 2.96, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 6, curveSegments: 14 });
  wedge.translate(0, 0, -1.48); wedge.rotateY(-Math.PI / 2);
  add(shell, wedge, red);
  for (const x of [-0.98, 0.98]) for (const z of [-1.28, -0.5]) add(shell, box(0.3, 0.42, 0.14, 0.07), red, x, 1.32, z);
  for (const x of [-0.98, 0.98]) add(shell, new T.CylinderGeometry(0.09, 0.09, 0.1, 20), white, x, 1.24, -0.89);

  /* Keypad, on the slope */
  const slope = Math.atan2(0.63, 1.58);
  const keypad = part(0.16);
  const pad = new T.Group(); pad.position.set(0, 0.88, 0.62); pad.rotation.x = slope; keypad.add(pad);
  add(pad, box(1.86, 0.1, 1.5, 0.05), ink);
  const names = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'], letters = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', 'OPER', ''];
  const keys = names.map((n, i) => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 100;
    const g = c.getContext('2d'); g.fillStyle = '#12163a'; g.textAlign = 'center';
    g.font = '700 ' + (n === '*' ? 84 : 58) + 'px Archivo, Arial, sans-serif'; g.fillText(n, 80, letters[i] ? 58 : n === '*' ? 92 : 70);
    g.font = '600 20px Archivo, Arial, sans-serif'; g.fillText(letters[i], 80, 86);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const k = new T.Group(); k.position.set((i % 3 - 1) * 0.57, 0.1, (Math.floor(i / 4 * 4 / 3) - 1.5) * 0.345); pad.add(k);
    add(k, box(0.5, 0.14, 0.28, 0.05), i === 9 || i === 11 ? plastic(YELLOW) : white);
    const face = new T.Mesh(new T.PlaneGeometry(0.44, 0.275), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 }));
    face.rotation.x = -Math.PI / 2; face.position.y = 0.0712; k.add(face); return k;
  });

  /* Handset */
  const handset = part(0.16);
  const hs = new T.Group(); hs.position.set(0, 1.42, -0.89); handset.add(hs);
  const arch = new T.CatmullRomCurve3([[-1.6, 0.16], [-1.3, 0.36], [-0.7, 0.5], [0, 0.54], [0.7, 0.5], [1.3, 0.36], [1.6, 0.16]].map(([x, y]) => new T.Vector3(x, y, 0)));
  const bar = new T.TubeGeometry(arch, 60, 0.25, 24); bar.scale(1, 0.92, 1.25); add(hs, bar, red);
  const cup = [[0.001, 0.32], [0.3, 0.31], [0.42, 0.24], [0.48, 0.1], [0.5, -0.1], [0.46, -0.19], [0.38, -0.2], [0.36, -0.15], [0.001, -0.13]].map(([x, y]) => new T.Vector2(x, y));
  for (const x of [-1.58, 1.58]) {
    const c = add(hs, new T.LatheGeometry(cup, 48), red, x, 0.1, 0); c.material = red.clone(); c.material.side = T.DoubleSide; c.rotation.z = x > 0 ? 0.12 : -0.12;
    for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 2, r = i === 6 ? 0 : 0.17; add(hs, new T.CylinderGeometry(0.03, 0.03, 0.02, 10), ink, x + Math.cos(a) * r, -0.05, Math.sin(a) * r); }
  }

  /* Coiled cord, redrawn as the handset moves */
  const cord = new T.Mesh(new T.BoxGeometry(0.01, 0.01, 0.01), red); cord.castShadow = true; phone.add(cord);
  class Coil extends T.Curve {
    constructor(line, turns, r) { super(); this.line = line; this.turns = turns; this.r = r; }
    getPoint(t, out = new T.Vector3()) {
      const p = this.line.getPoint(t), a = t * this.turns * Math.PI * 2, k = this.r * Math.min(1, t * 12, (1 - t) * 12);
      const d = this.line.getTangent(t), u = new T.Vector3(0, 0, 1).cross(d).normalize(), v = d.clone().cross(u);
      return out.copy(p).addScaledVector(u, Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k);
    }
  }
  let cordY = null;
  const drawCord = () => {
    const y = handset.position.y - base.position.y + hs.position.y, out = handset.position.x;
    if (cordY !== null && Math.abs(y - cordY) < 0.004) return; cordY = y;
    const line = new T.CubicBezierCurve3(new T.Vector3(-2.0 + out, handset.position.y + 1.5, -0.89), new T.Vector3(-2.75 + out, handset.position.y + 1.1, -0.6), new T.Vector3(-2.7, base.position.y - 0.25, 0.9), new T.Vector3(-1.66, base.position.y + 0.02, 0.5));
    cord.geometry.dispose(); cord.geometry = new T.TubeGeometry(new Coil(line, 24, 0.115), 420, 0.036, 6);
  };
  const parts = [handset, keypad, shell, bells, board, base];
  return { phone, parts, handset, hs, keys, striker, drawCord };
}

/* How far each part rises above the one under it when apart: handset, keypad, shell, bells, board */
const GAP = [1.1, 0.9, 1.75, 0.95, 0.85];
const LIFT = [[0.07, 0.15], [0.22, 0.3], [0.37, 0.45], [0.52, 0.6], [0.67, 0.75]];
/* Which part each fact looks at, and when */
export const BEAT = [[0.1, 0.22], [0.25, 0.37], [0.4, 0.52], [0.55, 0.67], [0.7, 0.81]];
const CENTER = [1.6, 1.0, 0.75, 0.2, 0.05];

/* Parts already explained move well clear, so they never cover the words or the
   part being shown. They come back for the full view. */
const CLEAR = [[0.355, 0.42], [0.505, 0.575], [0.505, 0.575]];
export function pose(m, p, far = 0) {
  const back = 1 - ease(range(p, 0.92, 0.99));
  const g = GAP.map((d, i) => d * ease(range(p, LIFT[i][0], LIFT[i][1])) * back);
  let y = 0;
  const home = 1 - ease(range(p, 0.79, 0.86));
  for (let i = 5; i >= 0; i--) {
    if (i < 5) y += g[i];
    const away = i < 3 ? ease(range(p, ...CLEAR[far > 5 ? i : 2])) * home * far : 0;
    m.parts[i].position.y = m.parts[i].userData.y + y + away;
    if (!i) m.parts[0].position.x = far > 5 ? -away * 0.95 : 0; /* on tall screens the cord leans off to the left, away from the words */
  }
  m.drawCord();
}

export function setup(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.7;
  const sun = new T.DirectionalLight(0xffffff, 2.0); sun.position.set(-4, 11, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 8, bottom: -5, near: 1, far: 26 }); scene.add(sun);
  const m = buildPhone(); scene.add(m.phone);
  /* Soft pool of shade on the ground */
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, 'rgba(5,10,70,.75)'); gr.addColorStop(0.5, 'rgba(5,10,70,.34)'); gr.addColorStop(1, 'rgba(5,10,70,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const shade = new T.Mesh(new T.PlaneGeometry(6.4, 6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = -0.21; m.phone.add(shade);
  const camera = new T.PerspectiveCamera(26, 1, 0.5, 90);
  return { renderer, scene, camera, m, shade };
}

/* view: look = height to look at, ppu = pixels per unit, cx/cy = where on screen that point sits */
export function aim(w, W, H, view) {
  const half = Math.tan(w.camera.fov * Math.PI / 360), dist = H / (view.ppu * 2 * half);
  const el = view.el, look = new T.Vector3(0, view.look, -0.05);
  w.camera.position.set(0, look.y + Math.sin(el) * dist, look.z + Math.cos(el) * dist); w.camera.lookAt(look);
  w.camera.aspect = W / H; w.camera.setViewOffset(W, H, (0.5 - view.cx) * W, (0.5 - view.cy) * H, W, H);
  w.m.phone.rotation.y = view.yaw;
}

function start() {
  const hero = document.getElementById('top'), stage = hero && hero.querySelector('.stage');
  if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas'); canvas.className = 'phone3d'; canvas.setAttribute('aria-hidden', 'true');
  let w; try { w = setup(canvas); } catch (e) { return; }
  stage.insertBefore(canvas, stage.firstChild);
  const intro = hero.querySelector('.intro'), facts = [...hero.querySelectorAll('.fact')];
  const tagBox = document.createElement('div'); tagBox.className = 'tags3d'; tagBox.setAttribute('aria-hidden', 'true');
  const tags = facts.map((f) => { const t = document.createElement('span'); t.textContent = f.dataset.tag; tagBox.append(t); return t; }); stage.append(tagBox);
  const hash = location.hash;
  document.documentElement.classList.add('live');
  if (hash.length > 1) { const t = document.getElementById(hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'instant' }); }

  let W = 0, H = 0, shown = -1, raf = 0, on = true, born = 0, ringAt = -9e9, last = '';
  const v = new T.Vector3();
  function size() {
    W = stage.clientWidth; H = stage.clientHeight;
    w.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, W * H)))); w.renderer.setSize(W, H, false); last = '';
  }
  function views() {
    const wide = W >= 820 && W > H * 0.95;
    const hero = wide ? { ppu: Math.min(W * 0.115, H * 0.165), cx: H < 520 ? 0.77 : 0.7, cy: 0.56 } : { ppu: Math.min(W * 0.178, H * 0.094), cx: 0.53, cy: H < 640 ? 0.8 : 0.775 };
    const beat = wide ? { ppu: hero.ppu * 1.1, cx: 0.73, cy: 0.54 } : { ppu: hero.ppu * 1.08, cx: 0.54, cy: 0.71 };
    const all = wide ? { ppu: H * 0.094, cx: 0.5, cy: 0.54 } : { ppu: Math.min(W * 0.115, H * 0.083), cx: 0.4, cy: 0.55 };
    return { hero, beat, all };
  }
  function frame(now) {
    raf = 0;
    if (!born) born = now;
    const r = hero.getBoundingClientRect(), want = clamp(-r.top / Math.max(1, r.height - H));
    if (shown < 0) shown = want;
    shown += (want - shown) * 0.18; if (Math.abs(want - shown) < 0.0004) shown = want;
    const p = shown, drop = 1 - range(now, born, born + 1100), rt = (now - ringAt) / 1000, ringing = rt >= 0 && rt < 1.3;
    const key = p.toFixed(5) + W + 'x' + H;
    if (key !== last || drop > 0 || ringing || w.dirty) {
      last = key; w.dirty = ringing || drop > 0;
      const wide = W >= 820 && W > H * 0.95;
      pose(w.m, p, wide ? 3.4 : 8);
      const V = views();
      /* Move from view to view */
      let a = { ...V.hero, look: 0.75, yaw: -0.5, el: 0.52 };
      const go = (b, t) => { if (t <= 0) return; for (const k in b) a[k] = mix(a[k], b[k], t); };
      BEAT.forEach(([s], i) => go({ ...V.beat, cx: !wide && i > 1 ? (i === 2 ? 0.39 : 0.45) : V.beat.cx, look: w.m.parts[i].position.y + CENTER[i], yaw: [-0.28, 0.12, -0.55, 0.42, -0.2][i], el: [0.42, 0.72, 0.5, 0.66, 0.5][i] }, ease(range(p, s - 0.045, s + 0.03))));
      const top = w.m.parts[0].position.y + 1.7;
      go({ ...V.all, look: top / 2, yaw: 0.62, el: 0.34 }, ease(range(p, 0.8, 0.86)));
      go({ ...V.hero, look: 0.75, cx: 0.5, cy: 0.56, yaw: Math.PI * 2 - 0.5, el: 0.52 }, ease(range(p, 0.92, 1)));
      if (drop > 0) { const d = drop * drop * drop; w.m.parts.forEach((g, i) => { g.position.y += d * (5 - i) * 1.5; }); w.m.drawCord(); a.yaw -= d * 1.6; }
      const j = ringing ? Math.sin(rt * 95) * Math.max(0, Math.sin((rt % 0.65) / 0.65 * Math.PI)) : 0;
      w.m.hs.rotation.z = j * 0.035; w.m.hs.position.y = 1.42 + Math.abs(j) * 0.07; w.m.striker.rotation.y = j * 0.5;
      const press = range(p, 0.27, 0.37);
      w.m.keys.forEach((k, i) => { const t = press * 15 - i; k.position.y = 0.1 - (t > 0 && t < 2.2 ? Math.sin(t / 2.2 * Math.PI) * 0.055 : 0); });
      aim(w, W, H, a);
      w.renderer.render(w.scene, w.camera);
      text(p);
    }
    if (on && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function text(p) {
    const out = range(p, 0.02, 0.075);
    intro.style.opacity = 1 - out; intro.style.transform = `translateY(${-60 * out}px)`; intro.style.visibility = out >= 1 ? 'hidden' : '';
    facts.forEach((f, i) => {
      const [s, e] = BEAT[i], k = Math.min(range(p, s, s + 0.025), 1 - range(p, e - 0.02, e + 0.005));
      f.style.opacity = k; f.style.transform = `translateY(${(p < (s + e) / 2 ? 1 - k : k - 1) * 40}px)`; f.style.visibility = k > 0 ? 'visible' : 'hidden';
    });
    const t = Math.min(range(p, 0.845, 0.87), 1 - range(p, 0.91, 0.93)); tagBox.style.opacity = t; tagBox.style.visibility = t > 0 ? 'visible' : 'hidden';
    if (t > 0) tags.forEach((el, i) => {
      const q = [0, 1, 2, 3, 5][i]; v.set(0, w.m.parts[q].position.y + [1.7, 0.95, 0.75, 0.3, 0, 0][q], 0).project(w.camera);
      const wide = W >= 820, x = (v.x * 0.5 + 0.5) * W + (wide ? H * 0.094 : Math.min(W * 0.115, H * 0.083)) * 2.25, y = (0.5 - v.y * 0.5) * H;
      el.style.transform = `translate(${x}px, ${y}px) translateY(-50%)`;
    });
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver((e) => { on = e[e.length - 1].isIntersecting; if (on) kick(); }).observe(hero);
  document.addEventListener('visibilitychange', kick);
  new ResizeObserver(() => { size(); kick(); }).observe(stage);
  canvas.addEventListener('click', () => { ringAt = performance.now(); });
  setTimeout(() => { if (scrollY < 40) ringAt = performance.now(); }, 2300);
  size(); kick();
  canvas.addEventListener('webglcontextlost', () => { document.documentElement.classList.remove('live'); canvas.remove(); tagBox.remove(); on = false; [intro, ...facts].forEach((e) => e.removeAttribute('style')); });
}
if (document.getElementById('top')) (document.fonts && document.fonts.load ? Promise.race([document.fonts.load('700 58px Archivo'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(start, start);
