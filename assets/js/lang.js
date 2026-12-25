/* The language switch: English, Chinese, Hindi, Arabic.

   Pages are written in English and stay that way in the HTML. Choosing a
   language loads assets/i18n/<lang>.json and swaps the words in place. Only
   what is shown changes: the value of every form answer stays English, so an
   enquiry reads the same to us whichever language it was filled in from.

   A phrase is looked up by a hash of its English, with inline tags written as
   <0>..</0> so a translation can move a link or a bold word to where its own
   grammar wants it. English that changes simply stops matching and shows in
   English until it is translated again: see tools/build_i18n.py. */
(function () {
  'use strict';
  var V = '4';
  var LANGS = {
    en: { html: 'en-AU', short: '\u4e2d \u0939\u093f \u0639' },
    zh: { html: 'zh-Hans', short: '\u4e2d\u6587', intl: 'zh-CN' },
    hi: { html: 'hi', short: '\u0939\u093f\u0928\u094d\u0926\u0940', intl: 'hi-IN' },
    ar: { html: 'ar', short: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', intl: 'ar-EG-u-nu-latn', rtl: true }
  };
  var INLINE = /^(A|B|STRONG|EM|I|SPAN|SMALL|SUB|SUP|BR|CODE|IMG|svg|INPUT|WBR|U|TIME|ABBR)$/;
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|IFRAME|svg)$/;
  var ATTRS = ['placeholder', 'aria-label', 'alt', 'title', 'data-done-title', 'data-done-body'];
  var DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
  var MONTHS = ('January February March April May June July August September ' +
                'October November December').split(' ');
  var DATE = new RegExp('(' + DAYS.join('|') + ') (\\d{1,2}) (' + MONTHS.join('|') + ')', 'g');

  var AROUND = [
    [/^Tell us where to send (.+)\. We will not ask again on this browser\.$/, 'Tell us where to send {t}. We will not ask again on this browser.']
  ];

  var root = document.documentElement;
  var lang = 'en', words = null, done = [], missing = {}, watcher = null, collecting = false;

  function hash(s) {                                    /* cyrb53 */
    var a = 0xdeadbeef, b = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  function clean(s) { return s.replace(/\s+/g, ' ').trim(); }
  function lettered(s) { return /[A-Za-z]{2}/.test(s.replace(/\d\s?[ap]m\b/g, '')); }

  /* Dates and numbers that the page works out as it goes. */
  function general(s, vals) {
    var keep = [];
    s = s.replace(/<\/?\d+\/?>/g, function (t) { keep.push(t); return '\u0001'; });
    s = s.replace(DATE, function (all, d, n, m) { vals.push([+n, m]); return '\u0002' + (vals.length - 1) + '\u0003'; });
    s = s.replace(/\u0002\d+\u0003|\d+(?:[.,]\d+)*/g, function (x) {
      if (x.charAt(0) === '\u0002') return '{' + x.slice(1, -1) + '}';
      vals.push(x); return '{' + (vals.length - 1) + '}';
    });
    return s.replace(/\u0001/g, function () { return keep.shift(); });
  }
  function showDate(v) {
    var now = new Date(), mo = MONTHS.indexOf(v[1]);
    var y = now.getFullYear() + (mo < now.getMonth() ? 1 : 0);
    return new Intl.DateTimeFormat(LANGS[lang].intl, {
      timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long'
    }).format(new Date(Date.UTC(y, mo, v[0])));
  }
  function look(key) {
    var hit = words[hash(key)];
    if (hit !== undefined) return hit;
    if (/[\u0600-\u06ff\u0900-\u097f\u4e00-\u9fff]/.test(key)) return null;     /* already done */
    var vals = [], g = general(key, vals);
    if (vals.length && (hit = words[hash(g)]) !== undefined) {
      return hit.replace(/\{(\d+)\}/g, function (m, n) {
        var v = vals[+n]; return v === undefined ? m : typeof v === 'string' ? v : showDate(v);
      });
    }
    /* a sentence with somebody else's words in the middle of it */
    for (var i = 0; i < AROUND.length; i++) {
      var m = AROUND[i][0].exec(key);
      if (m && (hit = words[hash(AROUND[i][1])]) !== undefined) return hit.replace('{t}', words[hash(m[1])] || m[1]);
    }
    missing[key] = 1;
    return null;
  }

  /* ------------------------------------------------ one phrase, to and fro */
  function ownText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && lettered(n.nodeValue)) return true;
    }
    return false;
  }
  function isUnit(el) {
    if (!ownText(el)) return false;
    var all = el.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      if (!INLINE.test(all[i].tagName) && !(all[i].closest && all[i].closest('svg'))) return false;
    }
    return true;
  }
  function write(el, bag) {
    var s = '';
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) {
        var i = bag.push(n) - 1;
        /* .step-state is a counter the form keeps rewriting: a phrase of its own */
        s += (n.tagName === 'svg' || !n.firstChild || n.classList.contains('step-state')) ? '<' + i + '/>' : '<' + i + '>' + write(n, bag) + '</' + i + '>';
      }
    }
    return s;
  }
  function read(el) { var bag = []; return { key: clean(write(el, bag)), bag: bag }; }
  function worded(text, i) {
    return text.indexOf('<' + i + '>') > -1 && !new RegExp('<' + i + '>\\s*\\d+\\s*</').test(text);
  }
  function rebuild(el, text, bag) {
    var stack = [el], re = /<(\/?)(\d+)(\/?)>|([^<]+)/g, m;
    /* a tag that was empty, or held only a number, is one the page fills in */
    bag.forEach(function (b, i) { if (worded(text, i)) while (b.firstChild) b.removeChild(b.firstChild); });
    while (el.firstChild) el.removeChild(el.firstChild);
    while ((m = re.exec(text))) {
      var top = stack[stack.length - 1];
      if (m[4]) { if (!top.firstChild || top === el || !/^\s*\d+\s*$/.test(m[4])) top.appendChild(document.createTextNode(m[4])); }
      else if (m[1]) stack.pop();
      else { top.appendChild(bag[+m[2]]); if (!m[3]) stack.push(bag[+m[2]]); }
    }
  }
  /* the words we put there ourselves, to tell whether the page has since changed them */
  function ours(d) {
    return [d.el].concat(d.bag.filter(function (b, i) { return worded(d.en, i); })).map(function (e) {
      return [].map.call(e.childNodes, function (n) { return n.nodeType === 3 ? n.nodeValue : ''; }).join('');
    }).join('|');
  }
  function phrase(el) {
    var r = read(el), t = look(r.key);
    if (t === null) return false;
    rebuild(el, t, r.bag);
    var d = { el: el, en: r.key, bag: r.bag };
    r.bag.forEach(function (b) { if (b.classList.contains('step-state')) walk(b); });
    d.now = ours(d);
    done.push(d);
    return true;
  }
  function loose(node) {
    var raw = node.nodeValue, key = clean(raw);
    if (!lettered(key)) return;
    var t = look(key);
    if (t === null) return;
    node.nodeValue = raw.match(/^\s*/)[0] + t + raw.match(/\s*$/)[0];
    done.push({ text: node, en: raw, now: node.nodeValue });
  }
  function attrs(el) {
    ATTRS.forEach(function (a) {
      var v = el.getAttribute(a);
      if (!v || !lettered(v)) return;
      var t = look(clean(v));
      if (t === null) return;
      el.setAttribute(a, t);
      done.push({ el: el, attr: a, en: v, now: t });
    });
  }
  function walk(el) {
    if (SKIP.test(el.tagName)) { if (el.tagName === 'TEXTAREA') attrs(el); return; }
    if (el.getAttribute('translate') === 'no' || el.hasAttribute('data-own')) return;
    attrs(el);
    if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', clean(el.text));
    if (isUnit(el)) {
      if (el.firstElementChild) [].forEach.call(el.querySelectorAll('[aria-label],[alt],[title]'), attrs);
      if (phrase(el) || collecting) return;
    }
    [].slice.call(el.childNodes).forEach(function (n) {
      if (n.nodeType === 1) walk(n); else if (n.nodeType === 3) loose(n);
    });
  }

  /* ------------------------------------------- what the page adds later on */
  function listen() {
    if (!watcher) watcher = new MutationObserver(function (list) {
      var tops = [];
      list.forEach(function (m) {
        var el = m.target.nodeType === 1 ? m.target : m.target.parentNode;
        if (!el || !el.isConnected || !lettered(el.textContent)) return;
        while (el.parentElement && el.parentElement !== document.body && isUnit(el.parentElement)) el = el.parentElement;
        if (tops.indexOf(el) < 0) tops.push(el);
      });
      quiet(function () { tops.forEach(function (el) { if (!el.closest('[translate=no],[data-own]')) walk(el); }); });
    });
    watcher.observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  function quiet(fn) {
    if (watcher) watcher.disconnect();
    try { fn(); } finally { if (lang !== 'en') listen(); }
  }
  function undo() {
    done.reverse().forEach(function (d) {
      if (d.attr) { if (d.el.getAttribute(d.attr) === d.now) d.el.setAttribute(d.attr, d.en); }
      else if (d.text) { if (d.text.nodeValue === d.now) d.text.nodeValue = d.en; }
      else if (ours(d) === d.now) rebuild(d.el, d.en, d.bag);
    });
    done = [];
  }

  /* ------------------------------------------------------------- the switch */
  var box = document.querySelector('.lang');
  var btn = box && box.querySelector('.lang-btn'), menu = box && box.querySelector('.lang-menu');
  function paint() {
    root.lang = LANGS[lang].html;
    root.dir = LANGS[lang].rtl ? 'rtl' : 'ltr';
    root.classList.remove('i18n-wait');
    if (!box) return;
    box.querySelector('.lang-now').textContent = LANGS[lang].short;
    [].forEach.call(menu.querySelectorAll('[data-lang]'), function (b) {
      b.setAttribute('aria-current', b.dataset.lang === lang ? 'true' : 'false');
    });
  }
  function shut() { if (menu) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } }
  function load(to) {
    var base = (document.querySelector('script[src*="js/lang.js"]') || {}).src || '';
    return fetch(new URL('../i18n/' + to + '.json?v=' + V, base || location.href)).then(function (r) {
      if (!r.ok) throw new Error('no words');
      return r.json();
    });
  }
  var asked = 0;
  function go(to, remember) {
    if (!LANGS[to]) return Promise.resolve();
    var mine = ++asked;
    if (remember) try { localStorage.setItem('tm_lang', to); } catch (e) { /* private mode */ }
    return (to === 'en' ? Promise.resolve(null) : load(to)).then(function (w) {
      if (mine !== asked) return;
      document.dispatchEvent(new Event('tm:lang'));       /* motion.js puts split words back */
      if (watcher) watcher.disconnect();
      undo();
      lang = to; words = w;
      if (w) quiet(function () {
        walk(document.body);
        var t = look(clean(document.title));
        if (t) { done.push({ text: document.querySelector('title').firstChild, en: document.title, now: t }); document.title = t; }
      });
      paint();
    }, function () { paint(); });
  }
  if (box) {
    btn.addEventListener('click', function () {
      menu.hidden = !menu.hidden;
      btn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
    });
    menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lang]');
      if (b) { shut(); btn.focus(); go(b.dataset.lang, true); }
    });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) shut(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { shut(); btn.focus(); }
    });
  }
  /* for tools/build_i18n.py: collect() lists every phrase a page shows, for translating */
  window.TMLang = {
    go: go, hash: hash,
    general: function (t) { return general(t, []); },
    missing: function () { return Object.keys(missing); },
    collect: function () {
      collecting = true; words = {}; lang = 'zh';
      walk(document.body); look(clean(document.title)); listen();
    }
  };

  /* zh.html, hi.html and ar.html are written in their own language for search
     engines to find: tools/build_lang_pages.py. Only the header and footer need
     swapping there, and choosing another language goes to that language's page. */
  var own = root.getAttribute('data-page-lang');
  if (own) {
    try { localStorage.setItem('tm_lang', own); } catch (e) { /* private mode */ }
    var swap = go;
    go = function (to, remember) {
      if (to === own || !LANGS[to]) return swap(to, remember);
      if (remember) try { localStorage.setItem('tm_lang', to); } catch (e) { /* private mode */ }
      location.href = to === 'en' ? 'index.html?lang=en' : to + '.html';
    };
    swap(own);
    return;
  }

  var want = (/[?&]lang=(en|zh|hi|ar)\b/.exec(location.search) || [])[1];
  if (want) try { localStorage.setItem('tm_lang', want); } catch (e) { /* private mode */ }
  if (!want) try { want = localStorage.getItem('tm_lang'); } catch (e) { /* private mode */ }
  if (want && want !== 'en' && LANGS[want]) go(want); else paint();
})();
