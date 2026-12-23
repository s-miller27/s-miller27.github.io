/* Teams Triage Bot demo. A small, real version of the idea: words are grouped by
   meaning, every past ticket and every question becomes a list of numbers, and the
   closest three win (cosine similarity). It runs entirely in the browser.
   All tickets below are made up. */
(function () {
  'use strict';
  var root = document.getElementById('tb');
  if (!root) { return; }
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';

  /* Meaning groups: different words, same idea */
  var MEANING = {
    'remote access': 'vpn remote tunnel offsite home',
    'network': 'network wifi wi-fi internet connection connect connectivity ethernet online signal',
    'dropping out': 'timeout timing timed times drop drops dropping dropped disconnect disconnects disconnecting disconnected kicks kicked unstable intermittent cuts cutting',
    'password': 'password passwords passcode credentials expired reset forgot',
    'locked out': 'lock locked lockout attempts tries blocked suspended',
    'sign-in': 'login log sign signin signing logon account authentication',
    'second step': 'mfa authenticator code codes verification token approve prompt twofactor',
    'email': 'email emails mail outlook inbox message messages attachment send sending',
    'calendar': 'calendar invite invites schedule appointment booking',
    'printer': 'printer printers print prints printing toner scanner',
    'paper': 'paper jam jammed tray',
    'offline': 'offline unavailable unreachable down',
    'sound': 'audio sound hear hearing mic microphone headset speaker speakers mute muted volume voice',
    'calls': 'call calls meeting meetings conference zoom teams',
    'camera': 'camera webcam video picture',
    'slow': 'slow slowly sluggish crawl crawling crawls lag laggy lagging forever performance speed',
    'freezing': 'freeze freezes freezing frozen hang hangs hanging crash crashes crashing crashed stuck unresponsive closes',
    'computer': 'laptop computer pc desktop machine workstation',
    'screen': 'monitor monitors screen screens display displays black blank flicker flickers',
    'dock': 'dock docking usb port cable charger charging battery',
    'files': 'file files folder folders drive share shared document documents spreadsheet excel',
    'permission': 'permission permissions access denied restricted allowed',
    'updates': 'update updates updating upgrade patch restart reboot',
    'software': 'app apps application software install installing program license'
  };
  var DIM = Object.keys(MEANING), WORD = {};
  DIM.forEach(function (d, i) { MEANING[d].split(' ').forEach(function (w) { WORD[w] = i; }); });

  var T = [
    ['VPN connectivity timeout for remote users', 'Reset the VPN profile and cleared cached credentials.', 'Mar 12', 14, 20],
    ['Network timeout issues on office Wi-Fi', 'A switch firmware update stopped the intermittent drops.', 'Jan 15', 26, 33],
    ['VPN split-tunnel configuration error', 'Corrected the split-tunnel policy. Worked at next login.', 'Feb 28', 10, 36],
    ['Internet cuts out when working from home', 'Switched to the 5 GHz band and renewed the connection.', 'Apr 02', 25, 14],
    ['Locked out of sign-in after too many password attempts', 'Unlocked the account and cleared the old saved password.', 'Mar 30', 45, 13],
    ['Password expired while offsite', 'Reset it through self-service, then reconnected the VPN.', 'Feb 10', 36, 22],
    ['Authenticator app shows no code at sign-in', 'Re-registered the phone and synced its clock.', 'May 06', 57, 21],
    ['Login loops back to the sign-in page', 'Cleared browser cookies and signed in again.', 'Jan 22', 49, 29],
    ['Outlook inbox stuck on "updating"', 'Rebuilt the mail profile and let it sync overnight.', 'Apr 18', 74, 16],
    ['Email attachment will not send', 'File was over the size limit. Sent a shared link.', 'Mar 05', 86, 24],
    ['Meeting invites missing from calendar', 'Turned off a duplicate calendar add-in.', 'Feb 19', 73, 30],
    ['Printer shows offline', 'Removed the printer, then added it back by address.', 'Mar 21', 88, 47],
    ['Paper jam warning with no paper in the tray', 'Cleaned the tray sensor and restarted the printer.', 'Jan 30', 90, 62],
    ['Print jobs stuck in the queue', 'Restarted the print service and cleared the queue.', 'May 14', 78, 54],
    ['No one can hear me on Teams calls', 'Picked the headset as the microphone in call settings.', 'Apr 09', 47, 50],
    ['Headset sound cuts out in meetings', 'Moved the USB receiver and updated the headset.', 'Feb 04', 58, 45],
    ['Camera not found in video meetings', 'Opened the privacy shutter and allowed camera access.', 'Mar 17', 60, 58],
    ['Laptop very slow after start-up', 'Turned off extra start-up apps and ran updates.', 'Apr 25', 14, 62],
    ['Computer freezes with many files open', 'Added memory and moved large files off the desktop.', 'Jan 09', 25, 72],
    ['Excel crashes when opening a shared file', 'Repaired the app and turned off a broken add-in.', 'May 20', 38, 78],
    ['Second monitor stays black on the dock', 'Updated the dock and swapped the display cable.', 'Mar 27', 14, 82],
    ['Laptop not charging through the dock', 'Reset the dock power and replaced the cable.', 'Feb 23', 27, 88],
    ['Access denied on a shared folder', 'Requested the right permission group from the owner.', 'Apr 14', 54, 80],
    ['Software install blocked by permissions', 'Installed the approved version from the app catalog.', 'Mar 09', 67, 73]
  ].map(function (t) { return { subj: t[0], fix: t[1], date: t[2], x: t[3], y: t[4], v: vec(t[0]) }; });

  function vec(text) {
    var v = {}, any = false;
    (text.toLowerCase().match(/[a-z]+(?:-[a-z]+)?/g) || []).forEach(function (w) {
      (w in WORD ? [w] : w.split('-')).forEach(function (q) { if (q in WORD) { v[WORD[q]] = 1; any = true; } });
    });
    return any ? v : null;
  }
  function cosine(a, b) {
    var d = 0, na = 0, nb = 0, k;
    for (k in a) { na += a[k] * a[k]; if (b[k]) { d += a[k] * b[k]; } }
    for (k in b) { nb += b[k] * b[k]; }
    return d / Math.sqrt(na * nb);
  }

  /* The map: every ticket is a dot, and similar problems sit near each other */
  var map = $('tb-map'), dots = [], links = [];
  function el(n, at, parent) { var e = document.createElementNS(NS, n); for (var k in at) { e.setAttribute(k, at[k]); } (parent || map).appendChild(e); return e; }
  var web = el('g', { 'class': 'tb-web' });
  T.forEach(function (a, i) {
    T.map(function (b, j) { return [Math.hypot(a.x - b.x, a.y - b.y), j]; }).sort(function (p, q) { return p[0] - q[0]; }).slice(1, 3).forEach(function (n) {
      el('line', { x1: a.x, y1: a.y, x2: T[n[1]].x, y2: T[n[1]].y }, web);
    });
  });
  [['Connection', 16, 7], ['Sign-in', 49, 6], ['Email', 80, 9], ['Printing', 89, 71], ['Calls', 53, 66], ['Speed', 9, 53], ['Hardware', 18, 97], ['Access', 63, 88]].forEach(function (l) { el('text', { x: l[1], y: l[2], 'text-anchor': 'middle' }).textContent = l[0]; });
  for (var i = 0; i < 3; i++) { links.push(el('line', { 'class': 'tb-link' })); }
  T.forEach(function (t) { dots.push(el('circle', { cx: t.x, cy: t.y, r: 1.5, 'class': 'tb-dot' })); });
  var ring = el('circle', { r: 0, 'class': 'tb-ring' }), you = el('circle', { r: 0, 'class': 'tb-you' });

  var out = $('tb-out'), form = $('tb-form'), input = $('tb-q'), chips = $('tb-chips');
  function make(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text) { e.textContent = text; } return e; }
  function ask(q) {
    q = q.trim(); if (!q) { return; }
    Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.textContent === q)); });
    var v = vec(q);
    var hits = v ? T.map(function (t) { return { t: t, s: cosine(v, t.v || {}) }; }).filter(function (h) { return h.s > 0.28; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3) : [];
    dots.forEach(function (d) { d.setAttribute('class', 'tb-dot'); });
    links.forEach(function (l) { l.setAttribute('class', 'tb-link'); });
    you.setAttribute('class', 'tb-you'); ring.setAttribute('class', 'tb-ring');
    out.textContent = '';
    if (!hits.length) {
      out.appendChild(make('p', 'tb-none', 'No close match in past threads. This one goes to a senior agent.'));
      return;
    }
    var sum = 0, x = 0, y = 0;
    hits.forEach(function (h) { var w = h.s * h.s * h.s * h.s; sum += w; x += h.t.x * w; y += h.t.y * w; });
    x = x / sum + 2.6; y = y / sum - 3.6;
    [you, ring].forEach(function (c) { c.setAttribute('cx', x); c.setAttribute('cy', y); });
    void map.getBoundingClientRect();
    you.setAttribute('class', 'tb-you on'); ring.setAttribute('class', 'tb-ring on');
    var list = make('ol', 'tb-list');
    hits.forEach(function (h, n) {
      var level = h.s >= 0.8 ? 'high' : h.s >= 0.55 ? 'mid' : 'low';
      var L = links[n]; L.setAttribute('x1', x); L.setAttribute('y1', y); L.setAttribute('x2', h.t.x); L.setAttribute('y2', h.t.y); L.setAttribute('class', 'tb-link on ' + level);
      dots[T.indexOf(h.t)].setAttribute('class', 'tb-dot hit ' + level);
      var li = make('li', level); li.style.setProperty('--n', n);
      li.appendChild(make('p', 'tb-score', Math.min(99, Math.round(h.s * 100)) + '%')).appendChild(make('span', '', ' match'));
      var b = make('div'); li.appendChild(b);
      b.appendChild(make('p', 'tb-subj', h.t.subj)); b.appendChild(make('p', 'tb-fix', h.t.fix));
      b.appendChild(make('p', 'tb-why', h.t.date + ' · matched on ' + DIM.filter(function (d, k) { return v[k] && h.t.v[k]; }).join(', ')));
      list.appendChild(li);
    });
    out.appendChild(list);
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  chips.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { input.value = b.textContent; ask(b.textContent); } });
  root.hidden = false;
  var first = chips.children[0].textContent;
  input.value = first;
  ask(first); /* fill in the results now, so the page keeps its height while people scroll */
  function begin() { if (input.value === first) { ask(first); } }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); begin(); } }, { threshold: 0.25 }); io.observe(map);
  }
})();
