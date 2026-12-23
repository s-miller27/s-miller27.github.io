/* The laptop at the top of the page, drawn with three.js. Its screen plays the loop
   in js/screen.js. If this can't run, or the visitor prefers reduced motion, a still
   picture of the same laptop shows instead. */
import * as T from './vendor/three.min.js';
import { draw, LOOP } from './screen.js';

const INK = 0x12163a;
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
  const metal = new T.MeshPhysicalMaterial({ color: 0xe3e8f6, metalness: 0.55, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const dark = new T.MeshPhysicalMaterial({ color: 0x0c0f28, roughness: 0.42, clearcoat: 0.4 });
  const add = (group, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  /* A slab with rounded corners, w by d, h thick, lying flat */
  const slab = (w, d, h, r) => {
    const s = new T.Shape(), a = w / 2, b = d / 2, e = Math.min(0.018, h / 3);
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 4, curveSegments: 12 });
    g.translate(0, 0, -h / 2 + e); g.rotateX(-Math.PI / 2); return g;
  };
  const W = 3.4, D = 2.2;
  add(lap, slab(W, D, 0.12, 0.13), metal, 0, 0, 0);
  add(lap, slab(3.02, 1.06, 0.02, 0.05), dark, 0, 0.054, -0.33);
  add(lap, slab(1.12, 0.66, 0.012, 0.05), new T.MeshPhysicalMaterial({ color: 0xcdd4ea, metalness: 0.4, roughness: 0.28 }), 0, 0.057, 0.66);
  /* Keys: four are in the page's own colors */
  const keyMat = new T.MeshPhysicalMaterial({ color: 0x2a3060, roughness: 0.5, clearcoat: 0.25 }), tint = (c) => new T.MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.4 });
  const spots = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) spots.push([-1.365 + c * 0.21, -0.755 + r * 0.183, 0.186, 0.158]);
  const plain = spots.filter((_, i) => ![0, 13, 55, 69].includes(i));
  const keyGeo = new T.RoundedBoxGeometry(0.186, 0.04, 0.158, 3, 0.018), keys = new T.InstancedMesh(keyGeo, keyMat, plain.length), o = new T.Object3D();
  plain.forEach(([x, z], i) => { o.position.set(x, 0.082, z); o.updateMatrix(); keys.setMatrixAt(i, o.matrix); }); keys.castShadow = keys.receiveShadow = true; lap.add(keys);
  [[0, 0xff5236], [13, 0xffc02e], [55, 0x4f6dff], [69, 0xff8fc4]].forEach(([i, c]) => add(lap, keyGeo, tint(c), spots[i][0], 0.082, spots[i][1]));
  [[-1.155, 0.606], [0, 1.65], [1.155, 0.606]].forEach(([x, w]) => add(lap, new T.RoundedBoxGeometry(w, 0.04, 0.12, 3, 0.018), keyMat, x, 0.082, 0.137));
  add(lap, new T.CylinderGeometry(0.045, 0.045, 2.5, 20), dark, 0, 0.05, -D / 2 + 0.02).rotation.z = Math.PI / 2;

  /* Lid: built standing up, hinged at the back edge */
  const lid = new T.Group(); lid.position.set(0, 0.06, -D / 2 + 0.03); lap.add(lid);
  const LH = 2.24, back = slab(W, LH, 0.07, 0.13); back.rotateX(Math.PI / 2); add(lid, back, metal, 0, LH / 2, -0.02);
  const glass = slab(W - 0.05, LH - 0.05, 0.012, 0.11); glass.rotateX(Math.PI / 2); add(lid, glass, dark, 0, LH / 2, 0.017);
  const view = document.createElement('canvas'); view.width = small ? 1024 : 1440; view.height = view.width * 0.625;
  const g = view.getContext('2d'), tex = new T.CanvasTexture(view); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const lit = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
  const screen = new T.Mesh(new T.PlaneGeometry(3.2, 2.0), lit); screen.position.set(0, LH / 2 + 0.015, 0.0245); lid.add(screen);
  add(lid, new T.CylinderGeometry(0.014, 0.014, 0.004, 16), tint(0x3a427c), 0, LH - 0.058, 0.025).rotation.x = Math.PI / 2;
  const lw = small ? 600 : 960, lh = lw * 0.625;
  const paint = (t) => { g.setTransform(view.width / lw, 0, 0, view.width / lw, 0, 0); draw(g, lw, lh, t); tex.needsUpdate = true; };

  /* Soft shade under it */
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), gr = q.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, 'rgba(5,10,70,.8)'); gr.addColorStop(0.55, 'rgba(5,10,70,.35)'); gr.addColorStop(1, 'rgba(5,10,70,0)'); q.fillStyle = gr; q.fillRect(0, 0, 256, 256);
  const shade = new T.Mesh(new T.PlaneGeometry(4.3, 3.1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(0, -0.075, 0.1); lap.add(shade);

  const camera = new T.PerspectiveCamera(19, 1, 0.5, 60);
  /* open: 0 shut, 1 open. wide: how much of the picture's width the laptop fills */
  const look = (w, h, { yaw = small ? -0.2 : -0.27, el = 0.21, open = 1, fill = 0.94, cy = 0.5 } = {}) => {
    const half = Math.tan(camera.fov * Math.PI / 360), dist = Math.max((small ? 3.95 : 4.2) / fill / (2 * half * w / h), 3.1 / (2 * half));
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
