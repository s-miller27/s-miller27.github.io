/* Menu, current-section marker, and the image viewer. */
(function () {
  'use strict';
  var root = document.documentElement; root.classList.add('js');
  var bar = document.querySelector('.bar'), button = document.querySelector('.menu-button'), nav = document.getElementById('nav');
  function setOpen(open, focus) {
    root.classList.toggle('menu-open', open); button.setAttribute('aria-expanded', String(open)); button.textContent = open ? 'Close' : 'Menu';
    if (!open && focus) { button.focus(); }
  }
  button.addEventListener('click', function () { setOpen(button.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) { setOpen(false); } });
  document.addEventListener('keydown', function (e) {
    if (!root.classList.contains('menu-open')) { return; }
    if (e.key === 'Escape') { setOpen(false, true); }
    if (e.key === 'Tab') { /* keep focus inside the open menu */
      var f = bar.querySelectorAll('a, button'), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  window.matchMedia('(min-width: 1000px)').addEventListener('change', function () { setOpen(false); });

  var links = Array.prototype.slice.call(nav.querySelectorAll('a')), tick = false, current = null;
  var spots = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  function spy() {
    tick = false; var id = '', end = window.innerHeight + window.pageYOffset >= root.scrollHeight - 4;
    spots.forEach(function (s) { if (s.getBoundingClientRect().top <= window.innerHeight * 0.25) { id = s.id; } });
    if (end) { id = 'contact'; }
    if (id === current) { return; } current = id;
    links.forEach(function (a) { if (a.getAttribute('href') === '#' + id) { a.setAttribute('aria-current', 'true'); } else { a.removeAttribute('aria-current'); } });
  }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; window.requestAnimationFrame(spy); } }, { passive: true }); spy();

  /* Before-and-after picture of this site */
  var swap = document.querySelector('.swap input');
  if (swap) { swap.addEventListener('input', function () { swap.parentNode.style.setProperty('--s', swap.value + '%'); }); }

  /* Links marked data-view open their image over the page */
  if (window.HTMLDialogElement) {
    var box = null;
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-view]'); if (!a) { return; }
      e.preventDefault();
      if (!box) {
        box = document.createElement('dialog'); box.className = 'viewer'; box.setAttribute('aria-label', 'Image viewer');
        box.innerHTML = '<button class="btn solid" type="button">Close</button><img alt="">';
        box.addEventListener('click', function (ev) { if (ev.target === box || ev.target.closest('button')) { box.close(); } });
        document.body.appendChild(box);
      }
      box.querySelector('img').src = a.href; box.querySelector('img').alt = a.dataset.view || ''; box.showModal();
    });
  }
})();
