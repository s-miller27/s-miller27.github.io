/* AI Projects: each card shows a summary, and "Read more" opens the details.
   Until this runs the details stay visible and the buttons are hidden (see CSS). */
(function () {
  'use strict';
  var toggles = document.querySelectorAll('.project-toggle');
  if (!toggles.length) { return; }
  document.documentElement.classList.add('projects-ready');

  function setOpen(btn, open) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) { return; }
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.classList.toggle('open', open);
    btn.firstChild.nodeValue = open ? 'Show less' : 'Read more';
  }

  Array.prototype.forEach.call(toggles, function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      setOpen(btn, open);
      // Closing a long card can leave the reader far below it: bring its title back into view
      if (!open) {
        var card = btn.closest('.project');
        if (card && card.getBoundingClientRect().top < 0) { card.scrollIntoView({ block: 'start' }); }
      }
    });
  });

  // A link straight to a project (for example #aggro) opens that project
  function openFromHash() {
    var id = window.location.hash.slice(1);
    var card = id && document.getElementById(id);
    if (!card || !card.classList.contains('project')) { return; }
    var btn = card.querySelector('.project-toggle');
    if (btn) { setOpen(btn, true); }
    // On page load the cards above fold shut after the browser has picked where
    // to scroll, so line the card up again once they have finished (0.3s)
    window.setTimeout(function () { card.scrollIntoView({ block: 'start' }); }, 350);
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);

  /* Image viewer: links marked data-lightbox show their image over the page
     instead of leaving it. Close with the button, Escape, or a click outside. */
  var dialog = null, dialogImg = null;
  function viewer() {
    if (dialog) { return dialog; }
    dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Image viewer');
    dialog.innerHTML = '<button class="button button-secondary lightbox-close" type="button">Close<span aria-hidden="true">×</span></button><img alt="">';
    dialogImg = dialog.querySelector('img');
    dialog.querySelector('.lightbox-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) { dialog.close(); } });
    document.body.appendChild(dialog);
    return dialog;
  }
  if (window.HTMLDialogElement) {
    Array.prototype.forEach.call(document.querySelectorAll('a[data-lightbox]'), function (link) {
      link.addEventListener('click', function (e) {
        var img = link.querySelector('img');
        e.preventDefault();
        viewer();
        dialogImg.src = link.getAttribute('href');
        dialogImg.alt = img ? img.alt : '';
        dialog.showModal();
      });
    });
  }
})();
