/* The laptop at the top of the page, drawn with three.js. Its screen plays the loop
   in js/screen.js. If this can't run, or the visitor prefers reduced motion, a still
   picture of the same laptop shows instead. */
import * as T from './vendor/three.min.js';
import { draw, LOOP } from './screen.js';

const clamp = (x) => Math.min(1, Math.max(0, x));

export function setup(canvas, small) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75;
  const sun = new T.DirectionalLight(0xffffff, 1.7); sun.position.set(-3, 7, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -3, near: 1, far: 16 }); scene.add(sun);

  const lap = new T.Group(); lap.position.x = -0.07; scene.add(lap);
  const metal = new T.MeshPhysicalMaterial({ color: 0xe6e8ee, metalness: 0.5, roughness: 0.46, clearcoat: 0.12, clearcoatRoughness: 0.6 });
  const dark = new T.MeshPhysicalMaterial({ color: 0x0c0f28, roughness: 0.42, clearcoat: 0.4 });
  const add = (group, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  /* A slab with rounded corners, w by d, h thick, lying flat */
  const slab = (w, d, h, r) => {
    const s = new T.Shape(), a = w / 2, b = d / 2, e = Math.min(0.018, h / 3);
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 4, curveSegments: 12 });
    g.translate(0, 0, -h / 2 + e); g.rotateX(-Math.PI / 2); return g;
  };
  /* Shaped after a slim silver business laptop: matte pale metal, dark gray keys
     between two narrow speaker strips, one long hinge, thin screen borders. No maker's marks. */
  const W = 3.4, D = 2.36;
  /* Side view of the base: thicker at the back, thinner at the front */
  const deck = slab(W, D, 0.13, 0.12), pos = deck.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0) pos.setY(i, pos.getY(i) * (1 - 0.5 * (pos.getZ(i) / D + 0.5)));
  deck.computeVertexNormals(); add(lap, deck, metal);
  const TOP = 0.065;
  const well = new T.MeshPhysicalMaterial({ color: 0xb4bac8, metalness: 0.5, roughness: 0.45 });
  add(lap, slab(2.86, 1.12, 0.006, 0.05), well, 0, TOP, -0.4);
  /* Touchpad, with a hairline edge */
  add(lap, slab(1.24, 0.74, 0.006, 0.05), well, 0, TOP, 0.66);
  add(lap, slab(1.222, 0.722, 0.008, 0.045), new T.MeshPhysicalMaterial({ color: 0xd3d8e4, metalness: 0.35, roughness: 0.32, clearcoat: 0.3 }), 0, TOP + 0.0005, 0.66);
  /* Keys: six rows, as [width] in units, 15 units across */
  const keyMat = new T.MeshPhysicalMaterial({ color: 0x3b4152, roughness: 0.62, clearcoat: 0.12 });
  const U = 0.186, X0 = -7.5 * U, R = [0.112, 0.17, 0.17, 0.17, 0.17, 0.17], G = 0.022;
  const row = [Array(15).fill(1), [...Array(13).fill(1), 2], [1.5, ...Array(12).fill(1), 1.5], [1.75, ...Array(11).fill(1), 2.25], [2.25, ...Array(10).fill(1), 2.75], [1.25, 1, 1.25, 1.25, 5, 1.25, 1, 1, 1, 1]];
  const byWidth = {}; let kz = -0.4 - (R.reduce((n, r) => n + r, 0)) / 2;
  row.forEach((r, i) => { let x = X0; r.forEach((w) => { (byWidth[w + '|' + R[i]] ||= []).push([x + w * U / 2, kz + R[i] / 2]); x += w * U; }); kz += R[i]; });
  const o = new T.Object3D();
  for (const k in byWidth) {
    const [w, h] = k.split('|').map(Number), im = new T.InstancedMesh(new T.RoundedBoxGeometry(w * U - G, 0.028, h - 0.034, 2, 0.012), keyMat, byWidth[k].length);
    byWidth[k].forEach(([x, z], i) => { o.position.set(x, TOP + 0.014, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; lap.add(im);
  }
  /* Speaker strips: rows of tiny holes */
  const holes = [], hole = new T.MeshBasicMaterial({ color: 0x4a5062 });
  for (const s of [-1, 1]) for (let c = 0; c < 4; c++) for (let r = 0; r < 34; r++) holes.push([s * (1.5 + c * 0.032), -0.94 + r * 0.032 + (c % 2) * 0.016]);
  const grille = new T.InstancedMesh(new T.CylinderGeometry(0.0085, 0.0085, 0.002, 8), hole, holes.length);
  holes.forEach(([x, z], i) => { o.position.set(x, TOP + 0.0015, z); o.updateMatrix(); grille.setMatrixAt(i, o.matrix); }); lap.add(grille);
  /* Ports along the side */
  for (const [x, z, w] of [[-1, -0.7, 0.24], [-1, -0.36, 0.13], [-1, -0.14, 0.13], [1, -0.7, 0.18], [1, -0.4, 0.18]]) add(lap, new T.BoxGeometry(0.006, 0.034, w), dark, x * (W / 2 + 0.0005), 0.004, z);
  /* One long hinge */
  add(lap, new T.CylinderGeometry(0.052, 0.052, 2.86, 24), new T.MeshPhysicalMaterial({ color: 0x9aa1b1, metalness: 0.6, roughness: 0.4 }), 0, 0.055, -D / 2 + 0.03).rotation.z = Math.PI / 2;

  /* Lid: built standing up, hinged at the back edge */
  const lid = new T.Group(); lid.position.set(0, 0.07, -D / 2 + 0.035); lap.add(lid);
  const LH = 2.32, back = slab(W, LH, 0.06, 0.12); back.rotateX(Math.PI / 2); add(lid, back, metal, 0, LH / 2, -0.018);
  const glass = slab(W - 0.03, LH - 0.03, 0.01, 0.108); glass.rotateX(Math.PI / 2); add(lid, glass, new T.MeshPhysicalMaterial({ color: 0x0b0c12, roughness: 0.55 }), 0, LH / 2, 0.014);
  const view = document.createElement('canvas'); view.width = small ? 1024 : 1440; view.height = view.width * 0.625;
  const g = view.getContext('2d'), tex = new T.CanvasTexture(view); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const lit = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
  const screen = new T.Mesh(new T.PlaneGeometry(3.25, 2.03), lit); screen.position.set(0, LH / 2 + 0.03, 0.0205); lid.add(screen);
  /* Webcam and its privacy shutter */
  add(lid, new T.CylinderGeometry(0.013, 0.013, 0.004, 16), new T.MeshPhysicalMaterial({ color: 0x2b3350, roughness: 0.15, clearcoat: 1 }), 0, LH - 0.056, 0.02).rotation.x = Math.PI / 2;
  for (const x of [-0.09, 0.09]) add(lid, new T.BoxGeometry(0.03, 0.007, 0.002), new T.MeshBasicMaterial({ color: 0x3a3f4d }), x, LH - 0.056, 0.0195);
  const lw = small ? 600 : 960, lh = lw * 0.625;
  const paint = (t) => { g.setTransform(view.width / lw, 0, 0, view.width / lw, 0, 0); draw(g, lw, lh, t); tex.needsUpdate = true; };

  /* Soft shade under it */
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), gr = q.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, 'rgba(5,10,70,.8)'); gr.addColorStop(0.55, 'rgba(5,10,70,.35)'); gr.addColorStop(1, 'rgba(5,10,70,0)'); q.fillStyle = gr; q.fillRect(0, 0, 256, 256);
  const shade = new T.Mesh(new T.PlaneGeometry(4.3, 3.1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(0, -0.075, 0.1); lap.add(shade);

  const camera = new T.PerspectiveCamera(19, 1, 0.5, 60);
  /* open: 0 shut, 1 open. wide: how much of the picture's width the laptop fills */
  const look = (w, h, { yaw = small ? -0.2 : -0.27, el = 0.21, open = 1, fill = 0.94, cy = 0.5 } = {}) => {
    const half = Math.tan(camera.fov * Math.PI / 360), dist = Math.max((small ? 4.08 : 4.3) / fill / (2 * half * w / h), 3.1 / (2 * half));
    camera.aspect = w / h; camera.position.set(0, 0.95 + Math.sin(el) * dist, Math.cos(el) * dist); camera.lookAt(0, 0.95 + (cy - 0.5) * 2, 0); camera.updateProjectionMatrix();
    lap.rotation.y = yaw; lid.rotation.x = -0.24 + (1 - open) * 1.8;
    lit.color.setScalar(clamp((open - 0.55) / 0.45));
  };
  return { renderer, scene, camera, look, paint, small };
}

function start() {
  const rig = document.querySelector('.rig'), pause = document.getElementById('lap-pause');
  if (!rig || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  let w; try { w = setup(canvas, rig.clientWidth < 560); } catch (e) { return; }
  rig.append(canvas); rig.classList.add('on'); pause.hidden = false;
  let W = 0, H = 0, raf = 0, on = true, stopped = false, t = 0, prev = 0, born = 0, mx = 0, sx = 0, last = 0;
  const size = () => { W = rig.clientWidth; H = rig.clientHeight; w.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); w.renderer.setSize(W, H, false); last = 0; kick(); };
  function frame(now) {
    raf = 0;
    if (!born) born = now;
    const intro = clamp((now - born - 150) / 1300), moving = intro < 1 || Math.abs(mx - sx) > 0.002;
    /* 30 pictures a second is plenty for this, and easy on batteries */
    if (now - last > 31 || !last) {
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0; prev = now; last = now;
      if (!stopped && intro > 0.7) t = (t + dt) % LOOP;
      sx += (mx - sx) * 0.12; const e = 1 - Math.pow(1 - intro, 3);
      w.paint(t); w.look(W, H, { open: e, yaw: (w.small ? -0.2 : -0.27) - (1 - e) * 0.5 + sx * 0.16 });
      w.renderer.render(w.scene, w.camera);
    }
    if (on && !document.hidden && (!stopped || moving)) raf = requestAnimationFrame(frame); else prev = 0;
  }
  function kick() { if (!raf) { prev = 0; raf = requestAnimationFrame(frame); } }
  new IntersectionObserver((e) => { on = e[e.length - 1].isIntersecting; if (on) kick(); }).observe(rig);
  document.addEventListener('visibilitychange', kick);
  new ResizeObserver(size).observe(rig);
  if (window.matchMedia('(hover: hover)').matches) window.addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; if (on) kick(); }, { passive: true });
  pause.addEventListener('click', () => { stopped = !stopped; pause.textContent = stopped ? 'Play screen' : 'Pause screen'; kick(); });
  canvas.addEventListener('webglcontextlost', () => { on = false; canvas.remove(); rig.classList.remove('on'); pause.hidden = true; });
}
if (document.querySelector('.rig')) (document.fonts && document.fonts.load ? Promise.race([Promise.all([500, 600, 700, 800].map((n) => document.fonts.load(n + ' 18px Archivo'))), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(start, start);
