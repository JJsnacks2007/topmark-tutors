/* The movement on the main pages, in one place. Nothing in the pages has to be
   marked up for it: it finds the headings, lists and dark sections by itself.

     headings       rise word by word as they are reached
     lists, blocks  arrive one after another
     dark sections  open like a page, from the shape every TopMark card has
     .how-line      a gold line runs through the steps with the scroll
     scores         roll up from 90 to the real number
     photos, ticks  uncover and draw themselves

   Without this file, or for anyone who asks for less motion, everything simply
   shows. What is on screen when the page opens never blinks, and a section with
   a form in it is left alone, so nothing moves under someone filling it in.

   Words are only split into pieces in English, and are put back as they were:
   lang.js looks phrases up whole, and says "tm:lang" before it changes them. */
(function () {
  'use strict';
  if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root = document.documentElement;
  var english = !root.classList.contains('i18n-wait') && !root.hasAttribute('data-page-lang');
  var each = function (list, fn) { [].forEach.call(list, fn); };
  var clamp = function (x) { return Math.min(1, Math.max(0, x)); };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  var LISTS = '.prod-grid,.subjs,.results,.years,.grades,.faces,.offer,.rev-list,.guide-list,.proof-list,.faq,.cmp tbody,.how-line';

  /* ------------------------------------------------------- words, split and whole */
  var split = [];
  function cut(el, piece) {
    var kids = [].slice.call(el.childNodes), text = el.textContent.trim();
    el.textContent = '';
    text.split(/\s+/).forEach(function (w, i) { if (i) el.append(' '); el.append(piece(w, i)); });
    var s = { el: el, back: function () {
      if (split.indexOf(s) < 0) return;
      split.splice(split.indexOf(s), 1);
      el.textContent = '';
      kids.forEach(function (k) { el.appendChild(k); });
      el.classList.remove('mo-split', 'mo-lit');
    } };
    split.push(s);
    return s;
  }
  function span(cls, text) { var e = document.createElement('span'); e.className = cls; e.textContent = text; return e; }

  /* ------------------------------------------------------------ things that arrive */
  function arrive(el) {
    seen.unobserve(el); late.unobserve(el);
    if (!el.classList.contains('mo-wait')) return;
    var words = english && el.classList.contains('mo-head') && !el.children.length && el.textContent.trim();
    if (words) {
      var h = cut(el, function (w, i) {
        var o = span('mo-w', ''), t = span('', w);
        o.style.setProperty('--n', i); o.append(t); return o;
      });
      el.classList.add('mo-split');
      el.classList.remove('mo-wait');
      setTimeout(h.back, 1000 + 45 * words.split(/\s+/).length);
      return;
    }
    el.classList.add('mo-go');
    el.classList.remove('mo-wait');
    if (el.classList.contains('result')) roll(el.querySelector('.score'));
    /* then hand the element back, so its own hover movement is untouched */
    setTimeout(function () { el.classList.remove('mo-go', 'mo-up'); el.style.removeProperty('--n'); }, 1500);
  }
  function watch(foot) {
    return new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.bottom < 0) arrive(e.target); });
    }, { rootMargin: '0px 0px -' + foot + '% 0px' });
  }
  var seen = watch(8), late = watch(33);          /* late: words at the top of a section that is still opening */

  function hold(el, n, head) {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('mo-wait', head ? 'mo-head' : 'mo-up');
    el.style.setProperty('--n', n || 0);
    seen.observe(el);
  }
  function plan(el) {
    if (/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName)) return;
    if (el.matches('.how-line')) { each(el.children, function (li) { each(li.children, function (c, i) { hold(c, i); }); }); return; }
    if (el.matches(LISTS)) { each(el.children, function (c, i) { hold(c, Math.min(i % 6, 5)); }); return; }
    if (el.matches('.h-section')) { hold(el, 0, true); return; }
    if (el.querySelector('.h-section,' + LISTS)) each(el.children, plan); else hold(el);
  }

  /* 90.00 up to the real score, and exactly the original text at the end */
  function roll(el) {
    var real = el && el.textContent.trim();
    if (!/^9\d\.\d\d$/.test(real)) return;
    var t0 = 0, over = function () { el.textContent = real; };
    requestAnimationFrame(function step(t) {
      t0 = t0 || t;
      var k = clamp((t - t0) / 900);
      if (k === 1) return over();
      el.textContent = (90 + (real - 90) * (1 - Math.pow(1 - k, 3))).toFixed(2);
      requestAnimationFrame(step);
    });
    setTimeout(over, 1300);
  }

  /* --------------------------------------------------------- tied to the scroll */
  var opens = [], lits = [], line = document.querySelector('.how-line'), grow = document.querySelector('.find-box');
  each(document.querySelectorAll('main > section:not(.hero)'), function (s) {
    if (s.querySelector('form') || s.matches('.find')) return;
    each(s.children, function (w) { if (w.matches('.wrap')) each(w.children, plan); else plan(w); });
    if (!s.matches('.band-navy') || s.getBoundingClientRect().top < innerHeight) return;
    opens.push(s);
    var from = s.getBoundingClientRect().top;
    each(s.querySelectorAll('.mo-wait'), function (e) {
      if (e.getBoundingClientRect().top - from < innerHeight * .4) { seen.unobserve(e); late.observe(e); }
    });
    var lead = !s.matches('.closer') && s.querySelector('.lead');
    if (english && lead && !lead.children.length) {
      seen.unobserve(lead); late.unobserve(lead); lead.classList.remove('mo-wait', 'mo-up');
      cut(lead, function (w) { return span('', w); });
      lead.classList.add('mo-lit');
      lits.push(lead);
    }
  });
  if (line) line.classList.add('mo-line');

  var y = scrollY, raf = 0, last = 0;            /* y trails the scroll a little, so things glide */
  function draw() {
    var lag = y - scrollY, H = innerHeight, end = root.scrollHeight - H - scrollY;
    /* how far through its run something is: always finished by the bottom of the page */
    var run = function (gone, full) { return clamp(gone / Math.max(1, Math.min(full, gone + end))); };
    opens.forEach(function (s) {
      var r = s.getBoundingClientRect(), t = run(H - r.top + lag, H * .5), k = 1 - ease(t);
      var x = Math.min(150, r.width * .1) * k, c = 64 * k;
      s.style.clipPath = t === 1 || t === 0 ? '' : 'inset(0 ' + x.toFixed(1) + 'px ' + (x * .4).toFixed(1) + 'px round ' + c.toFixed(1) + 'px ' + c.toFixed(1) + 'px ' + c.toFixed(1) + 'px 0)';
    });
    lits.forEach(function (p) {
      var r = p.getBoundingClientRect(), t = run(H * .7 - r.top + lag, H * .22 + r.height), n = p.children.length;
      each(p.children, function (w, i) { w.classList.toggle('on', t > i / n || t === 1); });
    });
    if (line) {
      var tall = line.children.length > 1 && line.children[1].offsetTop > line.children[0].offsetTop;
      var q = line.getBoundingClientRect(), at = tall ? (H * .7 - q.top + lag) / q.height : (H * .86 - q.top + lag) / (H * .42);
      each(line.children, function (li, i) {
        var p = tall ? clamp((at * q.height - li.offsetTop + line.children[0].offsetTop) / li.offsetHeight) : clamp(at * line.children.length - i);
        li.style.setProperty('--p', p.toFixed(3));
        li.classList.toggle('on', p > 0);
      });
    }
    if (grow) {
      var g = clamp((H - grow.offsetTop + y) / (H * .8));
      grow.style.transform = g === 1 ? '' : 'scale(' + (.95 + .05 * ease(g)).toFixed(4) + ')';
    }
  }
  /* flicked straight past: already there when they come back up */
  function passed() {
    each(document.querySelectorAll('.mo-wait'), function (e) {
      if (!e.getClientRects().length) return;
      var b = e.getBoundingClientRect();
      if (b.top < innerHeight && root.scrollHeight - innerHeight - scrollY < 4) arrive(e);       /* the page ends here */
      else if (b.bottom < 0) { seen.unobserve(e); late.unobserve(e); e.classList.remove('mo-wait', 'mo-up', 'mo-head'); }
    });
  }
  function tick(now) {
    var dt = Math.min(50, now - (last || now)), d = scrollY - y;
    last = now;
    y = Math.abs(d) < .5 ? scrollY : y + d * (1 - Math.exp(-dt / 90));
    draw();
    if (y !== scrollY) raf = requestAnimationFrame(tick); else raf = last = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  var still = 0;
  addEventListener('scroll', function () { wake(); clearTimeout(still); still = setTimeout(passed, 160); }, { passive: true });
  addEventListener('resize', wake);
  draw();

  /* ------------------------------------------------------- when to stop pretending */
  function whole() { english = false; lits = []; split.slice().forEach(function (s) { s.back(); }); }
  document.addEventListener('tm:lang', whole);
  document.addEventListener('focusin', function (e) {              /* keyboard users never land on something unseen */
    for (var n = e.target; n && n.classList; n = n.parentElement) if (n.classList.contains('mo-wait')) arrive(n);
  });
  addEventListener('beforeprint', function () {
    whole(); each(document.querySelectorAll('.mo-wait'), function (e) { e.classList.remove('mo-wait', 'mo-up', 'mo-head'); });
    opens.forEach(function (s) { s.style.clipPath = ''; }); opens = [];
  });
})();
