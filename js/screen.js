/* What plays on the laptop's screen: a short loop of an ordinary support moment.
   A notification comes in, the chat opens, the triage bot answers, the ticket closes.
   Everything here is drawn for this page: sample messages, made-up tickets, and the
   visitor's own clock. draw(ctx, w, h, t) paints the loop at t seconds. */
export const LOOP = 17;
const INK = '#12163a', BLUE = '#1d3fe0', RED = '#ff5236', YELLOW = '#ffc02e', PINK = '#ff8fc4', ICE = '#dfe6ff', GREY = '#5a6088', GREEN = '#1f9d5b';
const clamp = (x) => Math.min(1, Math.max(0, x)), at = (t, a, d) => clamp((t - a) / d);
const out = (x) => 1 - Math.pow(1 - x, 4), io = (x) => x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;

export function draw(g, W, H, t) {
  const small = W < 800, F = (px, w = 500) => { g.font = `${w} ${px}px Archivo, Arial, sans-serif`; };
  const rr = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
  const say = (s, x, y, c) => { g.fillStyle = c; g.fillText(s, x, y); };
  const shadow = (b, y, a) => { g.shadowColor = `rgba(18,22,58,${a})`; g.shadowBlur = b; g.shadowOffsetY = y; };
  const flat = () => { g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; };
  const scale = g.getTransform().a, sh = (b, y, a) => shadow(b * scale, y * scale, a);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';

  /* Wallpaper: slow folds of color */
  const sky = g.createLinearGradient(0, 0, W, H); sky.addColorStop(0, '#ffd9ea'); sky.addColorStop(1, '#ffe7b0'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const a = t / LOOP * Math.PI * 2;
  [[PINK, .30, .20, 0], [RED, .46, .17, 1.1], [YELLOW, .63, .15, 2.3], ['#5b77ff', .80, .13, 3.2], [BLUE, .95, .10, 4.1]].forEach(([c, y, amp, ph]) => {
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * (y + amp * Math.sin(ph + a * 0 + .4)));
    g.bezierCurveTo(W * .32, H * (y - amp * (1.5 + .25 * Math.sin(a + ph))), W * .55, H * (y + amp * (1.5 + .25 * Math.cos(a + ph))), W, H * (y - amp * (1.1 + .15 * Math.sin(a + ph * 2))));
    g.lineTo(W, H); g.closePath(); sh(26, -6, .22); g.fillStyle = c; g.fill(); flat();
  });

  const bar = small ? 46 : 50, D = H - bar, u = small ? 1 : 1;
  const opened = out(at(t, 4.3, .45)), closing = io(at(t, 14.6, .4)), chat = opened * (1 - closing), done = t > 14.9;

  /* A window: rounded, light, with three plain buttons */
  const win = (x, y, w, h, title, dot, k, body) => {
    if (k <= 0) return;
    g.save(); g.globalAlpha = Math.min(1, k * 1.6);
    const cx = x + w / 2, cy = y + h; g.translate(cx, cy + (1 - k) * 60); g.scale(mix(.86, 1, k), mix(.86, 1, k)); g.translate(-cx, -cy);
    sh(34, 14, .34); rr(x, y, w, h, 11, '#fff'); flat(); g.clip();
    g.fillStyle = '#eef1fd'; g.fillRect(x, y, w, 36); rr(x + 12, y + 11, 14, 14, 4, dot); F(15, 700); say(title, x + 34, y + 23.5, INK);
    g.strokeStyle = GREY; g.lineWidth = 1.5; g.beginPath(); const b = x + w - 22, m = y + 18;
    g.moveTo(b - 5, m - 5); g.lineTo(b + 5, m + 5); g.moveTo(b + 5, m - 5); g.lineTo(b - 5, m + 5); g.rect(b - 36, m - 4.5, 9, 9); g.moveTo(b - 68, m); g.lineTo(b - 58, m); g.stroke();
    body(); g.restore();
  };

  /* Ticket queue, behind */
  const tq = small ? [22, 20, W - 44, D - 40] : [44, 34, W * .60, D - 96];
  win(...tq, 'Ticket queue', BLUE, 1, () => {
    const [x, y, w] = tq, rows = [['VPN keeps timing out', done ? 'Resolved' : t > 4.3 ? 'In progress' : 'New'], ['Second monitor stays black', 'In progress'], ['Printer shows offline', 'Resolved'], ['Cannot open shared folder', 'Resolved'], ['Headset cuts out on calls', 'Resolved'], ['Outlook stuck on updating', 'Resolved']];
    F(26, 800); say('My tickets', x + 22, y + 78, INK);
    rows.forEach(([n, s], i) => {
      const ry = y + 98 + i * 50, flash = i ? 0 : 1 - at(t, 14.9, 1.4);
      if (!i && done && flash > 0) { g.globalAlpha = flash; g.fillStyle = '#c9f4db'; g.fillRect(x, ry, w, 50); g.globalAlpha = 1; }
      g.fillStyle = '#e3e7f7'; g.fillRect(x + 22, ry, w - 44, 1.5); F(17, 600); say(n, x + 22, ry + 31, INK);
      F(14, 700); const tw = g.measureText(s).width + 22, c = s === 'New' ? RED : s === 'Resolved' ? '#d8f5e4' : '#ffedc2';
      rr(x + w - 22 - tw, ry + 12, tw, 27, 8, c); say(s, x + w - 11 - tw, ry + 30.5, s === 'New' ? INK : s === 'Resolved' ? '#0e6337' : '#6b4700');
    });
  });

  /* Support chat, in front */
  const cw = small ? [14, 10, W - 28, D - 22] : [W * .345, 22, W * .625, D - 40];
  win(...cw, 'Support chat', '#6d5bf0', chat, () => {
    const [x, y, w, h] = cw, pad = small ? 16 : 22, L = x + pad;
    if (small) { g.beginPath(); g.rect(x, y + 36, w, h - 36); g.clip(); g.translate(0, -74 * io(at(t, 11.2, .4))); } /* scroll up for the last reply */
    const face = (c, s, fy) => { g.beginPath(); g.arc(L + 17, fy + 17, 17, 0, 7); g.fillStyle = c; g.fill(); F(14, 800); g.textAlign = 'center'; say(s, L + 17, fy + 22, INK); g.textAlign = 'left'; };
    const pop = (from, fn) => { const k = out(at(t, from, .4)); if (k > 0) { g.save(); g.globalAlpha *= k; g.translate(0, (1 - k) * 18); fn(); g.restore(); } };
    pop(4.5, () => { face(PINK, 'L1', y + 52); F(14, 700); say('L1 agent', L + 46, y + 62, GREY); F(18, 600); say(small ? 'Caller’s VPN keeps timing out. Ideas?' : 'Caller’s VPN keeps timing out. Any ideas?', L + 46, y + 86, INK); });
    if (t > 5.7 && t < 7.3) pop(5.7, () => { face(YELLOW, 'B', y + 112); rr(L + 46, y + 112, 74, 34, 12, ICE); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(L + 67 + i * 16, y + 129 - Math.max(0, Math.sin(t * 7 - i * .9)) * 5, 4, 0, 7); g.fillStyle = GREY; g.fill(); } });
    if (t >= 7.3) {
      pop(7.3, () => { face(YELLOW, 'B', y + 108); F(14, 700); say('Triage bot', L + 46, y + 118, GREY); F(18, 700); say('3 past fixes look similar:', L + 46, y + 141, INK); });
      [['82%', 'Reset the VPN profile', '#35d07f'], ['82%', 'Switch Wi-Fi to 5 GHz', '#35d07f'], ['71%', 'Correct the split-tunnel policy', YELLOW]].forEach(([p, s, c], i) => pop(7.8 + i * .35, () => {
        const ry = y + 156 + i * 45; rr(L + 46, ry, w - pad * 2 - 46, 39, 10, '#f1f4ff'); g.beginPath(); g.arc(L + 65, ry + 19.5, 6.5, 0, 7); g.fillStyle = c; g.fill();
        F(18, 800); say(p, L + 82, ry + 26, INK); F(17, 600); say(s, L + 134, ry + 26, INK);
      }));
      pop(11.4, () => { const s = 'First one worked. Thanks!'; F(18, 600); const tw = g.measureText(s).width + 34, by = y + (small ? 302 : 314); rr(x + w - pad - tw, by, tw, 42, 14, BLUE); say(s, x + w - pad - tw + 17, by + 27, '#fff'); });
    }
    if (!small) { g.lineWidth = 2; rr(L, y + h - 60, w - pad * 2, 42, 12); g.strokeStyle = '#ccd3ef'; g.stroke(); F(16, 500); say('Type a message', L + 16, y + h - 33.5, GREY); }
  });

  /* Taskbar: icons in the middle, clock on the right */
  g.fillStyle = 'rgba(247,249,255,.93)'; g.fillRect(0, D, W, bar);
  const s = 32, gap = small ? 9 : 13, n = 6, x0 = (W - (n * s + (n - 1) * gap)) / 2, iy = D + (bar - s) / 2 - 1;
  const ic = (i, c) => { const x = x0 + i * (s + gap); rr(x, iy, s, s, 9, c); return x; };
  const dot = (i, on) => { rr(x0 + i * (s + gap) + (on ? 8 : 12), D + bar - 5, on ? 16 : 8, 3, 1.5, on ? BLUE : '#9aa3c9'); };
  let x = ic(0, INK); g.beginPath(); g.arc(x + 16, iy + 16, 7, 0, 7); g.lineWidth = 4; g.strokeStyle = YELLOW; g.stroke();
  x = ic(1, '#fff'); g.beginPath(); g.arc(x + 14.5, iy + 14.5, 6, 0, 7); g.moveTo(x + 19, iy + 19); g.lineTo(x + 24, iy + 24); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = INK; g.stroke(); g.lineCap = 'butt';
  x = ic(2, BLUE); g.fillStyle = '#fff'; [9, 15, 21].forEach((d, i) => { rr(x + 8, iy + d - 1, i === 2 ? 10 : 16, 3, 1.5, '#fff'); }); dot(2, chat < .5);
  x = ic(3, '#6d5bf0'); rr(x + 7, iy + 8, 18, 13, 4, '#fff'); g.beginPath(); g.moveTo(x + 11, iy + 19); g.lineTo(x + 11, iy + 26); g.lineTo(x + 18, iy + 20); g.fillStyle = '#fff'; g.fill(); if (chat > 0) dot(3, chat >= .5);
  if (t > 1.6 && t < 4.3) { g.beginPath(); g.arc(x + s - 2, iy + 3, 7.5, 0, 7); g.fillStyle = RED; g.fill(); F(11, 800); g.textAlign = 'center'; say('1', x + s - 2, iy + 7, INK); g.textAlign = 'left'; }
  x = ic(4, YELLOW); rr(x + 7, iy + 10, 18, 14, 3, INK); rr(x + 7, iy + 8, 9, 5, 2, INK);
  x = ic(5, RED); rr(x + 7, iy + 9, 18, 14, 3, '#fff'); g.beginPath(); g.moveTo(x + 8, iy + 11); g.lineTo(x + 16, iy + 17); g.lineTo(x + 24, iy + 11); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  const now = new Date(), tm = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); g.textAlign = 'right';
  F(small ? 14 : 15, 700); say(tm, W - 14, D + bar / 2 - 2, INK); F(small ? 12 : 13, 500); say(now.toLocaleDateString([], { month: 'short', day: 'numeric' }), W - 14, D + bar / 2 + 14, INK); g.textAlign = 'left';

  /* The notification */
  const inn = out(at(t, 1.6, .5)), gone = io(at(t, 4.25, .25)), nw = small ? 330 : 360, nh = 104, nx = W - nw - 16 + (1 - inn) * (nw + 40), ny = D - nh - 16;
  if (inn > 0 && gone < 1) {
    g.save(); g.globalAlpha = 1 - gone; sh(30, 10, .4); rr(nx, ny, nw, nh, 13, '#fff'); flat();
    rr(nx + 16, ny + 15, 20, 20, 6, '#6d5bf0'); rr(nx + 20.5, ny + 20, 11, 8, 2.5, '#fff'); F(14, 700); say('Support chat', nx + 45, ny + 30, GREY); g.textAlign = 'right'; F(13, 500); say('now', nx + nw - 16, ny + 30, GREY); g.textAlign = 'left';
    F(18, 800); say('New question from an L1 agent', nx + 16, ny + 62, INK); F(16, 500); say('Caller’s VPN keeps timing out…', nx + 16, ny + 86, GREY); g.restore();
  }

  /* Pointer */
  const path = [[0, .52, .74], [2.6, .52, .74], [3.8, (W - nw * .55) / W, (ny + 62) / H], [4.7, (W - nw * .55) / W, (ny + 62) / H], [6, .9, .72], [13.2, .9, .72], [14.3, (cw[0] + cw[2] - 22) / W, (cw[1] + 20) / H], [14.9, (cw[0] + cw[2] - 22) / W, (cw[1] + 20) / H], [16.6, .52, .74], [LOOP, .52, .74]];
  let i = 0; while (i < path.length - 2 && t > path[i + 1][0]) i++;
  const k = io(at(t, path[i][0], path[i + 1][0] - path[i][0])), px = mix(path[i][1], path[i + 1][1], k) * W, py = mix(path[i][2], path[i + 1][2], k) * H;
  [4.1, 14.5].forEach((c) => { const q = at(t, c, .45); if (q > 0 && q < 1) { g.beginPath(); g.arc(px, py, 6 + q * 22, 0, 7); g.lineWidth = 3 * (1 - q); g.strokeStyle = BLUE; g.stroke(); } });
  g.save(); g.translate(px, py); g.scale(1.25, 1.25); g.beginPath(); [[0, 0], [0, 17], [4.2, 13.2], [7, 19.6], [9.8, 18.4], [7.1, 12.2], [12.6, 12]].forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); sh(5, 2, .4); g.fillStyle = INK; g.fill(); flat(); g.lineWidth = 1.4; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke(); g.restore();
}
