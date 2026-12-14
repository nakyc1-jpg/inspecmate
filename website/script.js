(function () {
  var body = document.body;
  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  var menu = document.getElementById('menu');

  /* header border on scroll */
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* hamburger overlay */
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? (menuBtn.dataset.closeLabel || 'Close menu') : (menuBtn.dataset.openLabel || 'Open menu'));
  }

  /* language menu: close when clicking elsewhere */
  var langMenu = document.querySelector('.lang-menu');
  if (langMenu) {
    document.addEventListener('click', function (e) { if (!langMenu.contains(e.target)) langMenu.removeAttribute('open'); });
  }

  /* pricing "choose this" buttons preselect the service in the hero form */
  document.querySelectorAll('[data-tier]').forEach(function (a) {
    a.addEventListener('click', function () {
      var sel = document.querySelector('#request select[name="service"]');
      if (sel) sel.value = a.getAttribute('data-tier');
    });
  });
  menuBtn.addEventListener('click', function () { setMenu(!body.classList.contains('menu-open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('resize', function () { if (window.innerWidth >= 1100) setMenu(false); });

  /* submenu accordion */
  menu.querySelectorAll('button[aria-controls]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var sub = document.getElementById(btn.getAttribute('aria-controls'));
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      sub.hidden = !open;
    });
  });

  /* carousels */
  document.querySelectorAll('[data-carousel]').forEach(function (root) {
    var track = root.querySelector('.carousel-track');
    var prev = root.querySelector('[data-prev]');
    var next = root.querySelector('[data-next]');
    var count = root.querySelector('.count');
    var ctrl = root.querySelector('.carousel-ctrl');

    function pages() { return Math.max(1, Math.round(track.scrollWidth / track.clientWidth)); }
    function update() {
      var max = track.scrollWidth - track.clientWidth;
      var total = pages();
      ctrl.style.display = max <= 2 ? 'none' : '';
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max - 2;
      var current = next.disabled ? total : Math.min(total, Math.round(track.scrollLeft / track.clientWidth) + 1);
      count.textContent = current + '/' + total;
    }
    function go(dir) {
      var item = track.firstElementChild;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      var step = item ? item.getBoundingClientRect().width + gap : track.clientWidth;
      var perView = Math.max(1, Math.floor((track.clientWidth + gap) / step));
      track.scrollBy({ left: dir * step * perView, behavior: 'smooth' });
    }
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* request form: opens the Inspecto web app with the listing link and service filled in */
  var APP_URL = 'https://app.inspectorentals.com.au/new';
  var form = document.getElementById('request');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var link = form.listing.value.trim();
      var tier = form.service ? form.service.value : '';
      var lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
      if (['en', 'ko', 'ja', 'zh', 'es'].indexOf(lang) < 0) lang = 'en';
      var q = [];
      if (/^https?:\/\//i.test(link)) q.push('listing=' + encodeURIComponent(link));
      if (tier) q.push('tier=' + encodeURIComponent(tier));
      q.push('lang=' + lang);
      window.location.href = APP_URL + '?' + q.join('&');
    });
  }

  /* reveal on scroll */
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* hero background video: poster first, video after load; respects reduced motion and data saver */
  var video = document.querySelector('.hero-bg');
  var toggle = document.querySelector('.video-toggle');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  if (video && !reduce && !saveData) {
    var userPaused = false;
    var small = window.matchMedia('(max-width: 767px)').matches;
    var sources = small
      ? [[video.dataset.mobile, 'video/mp4']]
      : [[video.dataset.webm, 'video/webm'], [video.dataset.mp4, 'video/mp4']];
    var start = function () {
      sources.forEach(function (s) {
        if (!s[0]) return;
        var el = document.createElement('source');
        el.src = s[0]; el.type = s[1];
        video.appendChild(el);
      });
      video.preload = 'auto';
      video.load();
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    };
    video.addEventListener('playing', function () {
      video.classList.add('is-playing');
      if (toggle) toggle.hidden = false;
    });
    // load after the page (and its poster) has finished, so the video never delays first paint
    if (document.readyState === 'complete') setTimeout(start, 200);
    else window.addEventListener('load', function () { setTimeout(start, 200); });

    if (toggle) {
      toggle.addEventListener('click', function () {
        userPaused = !video.paused;
        if (userPaused) video.pause(); else video.play();
        toggle.classList.toggle('is-paused', userPaused);
        toggle.setAttribute('aria-label', userPaused ? toggle.dataset.playLabel : toggle.dataset.pauseLabel);
      });
    }
    // pause when the hero is off screen
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!video.classList.contains('is-playing') || userPaused) return;
          if (en.isIntersecting) video.play(); else video.pause();
        });
      }, { threshold: 0.05 }).observe(video.closest('.hero'));
    }
  }
})();
