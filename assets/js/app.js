/* TopMark redesign draft, behaviour only. Nothing here talks to a server
   except the trial form, which posts to the same Apps Script endpoint the
   live site already uses. */

/* ---------------------------------------------------------------------------
   The one place to paste the two values the Apps Script deployment gives you.

   gateEndpoint   Deploy > New deployment > Web app, Execute as Me, access
                  Anyone. Copy the /exec URL here.
   gateToken      the same string as CONFIG.TOKEN in Code.gs.

   The token sits in a file anyone can read, so it is a doorbell, not a lock.
   What actually protects the sheet is that this page cannot reach it: the
   sheet id, the Drive file ids and the ability to send mail are all inside
   the script, and the script checks every field before it writes anything.

   Until both are filled in, the gate still opens and still validates. It just
   says it cannot reach us rather than pretending something was sent.
--------------------------------------------------------------------------- */
window.TOPMARK = {
  gateEndpoint: 'https://script.google.com/macros/s/AKfycbwGetuZQGd6WNiqiOtxy08ke7BmSzQ1y6s2QFAPdVdfKmyiEEFJDCoeOiAleznt45XyYg/exec',
  gateToken: 'tm_k0dN3s1ZT34d8zG-m7hckwC_XBwEXMVu3EEDIdw6PDE',
  cookieName: 'tm_rid',
  cookieDays: 365
};
(function () {
  'use strict';

  /* --------------------------------------- the logo and Home go to the top.
     A browser puts you back where you were on a page you have already read,
     and treats a link to the page you are on as a reload, which restores the
     scroll position too. Both make Home look broken. */
  var smooth = !(window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var TOP_FLAG = 'tm-home-top';

  function toTop(animate) {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: animate && smooth ? 'smooth' : 'auto' });
    } catch (err) { window.scrollTo(0, 0); }
  }

  var here = location.pathname.split('/').pop() || 'index.html';
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-home]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    var target = a.getAttribute('href').split('#')[0].split('/').pop() || 'index.html';
    if (target === here) {
      /* already home: scroll rather than reload, and drop any #anchor so the
         address bar matches where the reader now is */
      e.preventDefault();
      toTop(true);
      if (location.hash && history.replaceState) {
        history.replaceState(null, '', location.pathname + location.search);
      }
      var h = document.querySelector('.site-head');
      if (h) h.classList.remove('nav-open');
      return;
    }
    try { sessionStorage.setItem(TOP_FLAG, '1'); } catch (err) { /* private mode */ }
  });

  /* arriving home after one of those presses. The browser restores its
     remembered position some time after the document is ready, so this asks
     twice and then once more on the next frame. */
  var wantTop = false;
  try {
    wantTop = sessionStorage.getItem(TOP_FLAG) === '1';
    if (wantTop) sessionStorage.removeItem(TOP_FLAG);
  } catch (err) { wantTop = false; }
  if (wantTop && !location.hash) {
    toTop(false);
    window.addEventListener('load', function () {
      toTop(false);
      requestAnimationFrame(function () { toTop(false); });
    });
  }

  /* ------------------------------------------------- header, menu, shadow */
  var head = document.querySelector('.site-head');
  if (head) {
    var onScroll = function () { head.classList.toggle('is-stuck', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  var burger = document.querySelector('.burger');
  if (burger && head) {
    burger.addEventListener('click', function () {
      var open = head.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------- the Tutoring menu.
     Tutoring is a link to the What we teach block AND the handle for the
     product panel. Hover and keyboard focus open it in CSS, which is where
     they belong. The only things left for script are closing it on Escape,
     and the one case CSS cannot cover: a touch device wide enough to still
     get the overlay panel, where the first tap should open rather than
     navigate. On a phone the panel is already expanded inside the burger, so
     that case does not arise and the link just works. */
  var navItem = document.querySelector('.nav-item');
  var navTrigger = navItem && navItem.querySelector('.nav-trigger');
  if (navItem && navTrigger) {
    var navMenu = navItem.querySelector('.nav-menu');
    var setMenu = function (open) {
      navItem.classList.toggle('is-open', open);
    };
    var isOverlay = function () {
      return navMenu && getComputedStyle(navMenu).position === 'absolute';
    };

    /* Hover, with a grace period. The pointer travelling from the word down
       to the third product card clips the next nav link for a frame or two,
       and a plain CSS :hover closes the menu the moment that happens, however
       much invisible padding the panel is given: hover can only be in one
       place at a time. Leaving starts a timer instead, and coming back inside
       the word or the panel cancels it, so a brief clip costs nothing while a
       genuine departure still closes the menu a quarter of a second later. */
    /* Only wire hover where there is a pointer that can hover. On a touch
       screen Chrome synthesises a mouseenter just before the click, which set
       the menu open and then let the click fall through to the link, so the
       first tap navigated instead of opening. */
    var canHover = !window.matchMedia || window.matchMedia('(hover: hover)').matches;
    var shutTimer = null;
    var holdOpen = function () {
      if (shutTimer) { clearTimeout(shutTimer); shutTimer = null; }
      if (isOverlay()) setMenu(true);
    };
    var letGo = function () {
      if (shutTimer) clearTimeout(shutTimer);
      shutTimer = setTimeout(function () { setMenu(false); shutTimer = null; }, 260);
    };
    if (canHover) {
      [navTrigger, navMenu].forEach(function (el) {
        if (!el) return;
        el.addEventListener('mouseenter', holdOpen);
        el.addEventListener('mouseleave', letGo);
      });
    }

    /* The corridor. Leaving on a timer is not enough on its own: a pointer
       travelling slowly to the far product card can rest on the neighbouring
       link for longer than the grace period and the menu still closes under
       it. So while the menu is open, any movement inside the rectangle that
       spans from the top of the word Tutoring down to the bottom of the panel,
       across the panel's full width, counts as still being in the menu. It is
       the extended invisible hit area, worked out geometrically rather than
       with an invisible element, because an invisible element sits in the
       stacking order and a sibling link will always win the hit test. */
    document.addEventListener('mousemove', function (e) {
      if (!canHover) return;
      if (!navItem.classList.contains('is-open') || !isOverlay()) return;
      var t = navTrigger.getBoundingClientRect();
      var m = navMenu.getBoundingClientRect();
      var inCorridor =
        e.clientX >= Math.min(t.left, m.left) && e.clientX <= Math.max(t.right, m.right) &&
        e.clientY >= t.top && e.clientY <= m.bottom;
      if (inCorridor) {
        if (shutTimer) { clearTimeout(shutTimer); shutTimer = null; }
      } else if (!shutTimer) {
        letGo();
      }
    }, { passive: true });
    /* following a link should not leave the menu hanging open behind it */
    navItem.addEventListener('click', function (e) {
      if (e.target.closest('.nav-menu a')) {
        if (shutTimer) clearTimeout(shutTimer);
        setMenu(false);
      }
    });

    navTrigger.addEventListener('click', function (e) {
      var touch = window.matchMedia && window.matchMedia('(hover: none)').matches;
      if (touch && isOverlay() && !navItem.classList.contains('is-open')) {
        e.preventDefault();
        setMenu(true);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      /* the menu can be open two ways: the is-open class, or :focus-within
         from a keyboard user tabbing onto it. Escape has to end both, and
         blurring is what ends the second one. */
      var open = navItem.classList.contains('is-open') || navItem.contains(document.activeElement);
      if (!open) return;
      if (shutTimer) { clearTimeout(shutTimer); shutTimer = null; }
      setMenu(false);
      if (navItem.contains(document.activeElement)) {
        document.activeElement.blur();
        navTrigger.focus({ preventScroll: true });
        navTrigger.blur();
      }
    });
    document.addEventListener('click', function (e) {
      if (!navItem.contains(e.target)) setMenu(false);
    });
  }

  /* ------------------------------------------------- photographs.
     The frames hold their shape and shimmer until the file actually arrives,
     so a slow connection sees a placeholder rather than a flash of empty box
     followed by the layout jumping. Marking an image ready is what stops the
     shimmer, so this is a real loading state and not a timed pretence. */
  [].forEach.call(document.querySelectorAll('.shot img, .prod-img img, .mosaic img, .faces img'),
    function (img) {
      var done = function () { img.classList.add('ready'); };
      if (img.complete && img.naturalWidth) { done(); }
      else { img.addEventListener('load', done); img.addEventListener('error', done); }
    });

  /* Safety net. The fade above is the only thing standing between a visitor
     and a photograph, so a missed load event would hide someone's face for
     good. Every few seconds, reveal anything that has decoded but somehow
     never got marked. Cheap, and it ends the whole class of bug. */
  (function sweep(n) {
    [].forEach.call(document.querySelectorAll('img:not(.ready)'), function (img) {
      if (img.complete || img.naturalWidth) img.classList.add('ready');
    });
    if (n < 6) setTimeout(function () { sweep(n + 1); }, 800);
  })(0);

  /* ------------------------------------------ the class of 2025 reveal.
     The markup ships with every student visible, so the page is complete with
     no JavaScript. Only once this runs does the tail fold away behind a button
     that names the count, which keeps a long list from burying the sections
     under it on a phone. */
  document.documentElement.classList.add('js');
  var moreResults = document.getElementById('allResults');
  var resultsToggle = document.querySelector('.results-toggle');
  if (moreResults && resultsToggle) {
    var hiddenCount = moreResults.querySelectorAll('[data-extra]').length;
    // the markup ships expanded, so collapsing is the script's first act
    moreResults.setAttribute('data-collapsed', 'yes');
    resultsToggle.addEventListener('click', function () {
      var collapsed = moreResults.getAttribute('data-collapsed') === 'yes';
      moreResults.setAttribute('data-collapsed', collapsed ? 'no' : 'yes');
      resultsToggle.setAttribute('aria-expanded', collapsed ? 'true' : 'false');
      resultsToggle.innerHTML = collapsed
        ? 'Show fewer'
        : 'Show all seventeen <span class="count">(' + hiddenCount + ' more)</span>';
      if (!collapsed) {
        moreResults.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  /* ================================================== the multi-step form */
  /* --------------------------------------------- the first page preview.
     Every cover, in the fan and in the library, is a button carrying the
     path to its own page-one image. One dialog is filled from whichever one
     was pressed. <dialog>.showModal() brings Escape, the backdrop and the
     focus trap with it, so none of that is reimplemented here. */
  var peek = document.getElementById('peek');
  if (peek) {
    var peekImg = document.getElementById('peekImg');
    var peekTitle = document.getElementById('peekTitle');
    var peekMeta = document.getElementById('peekMeta');
    var peekPdf = document.getElementById('peekPdf');
    var opener = null;

    var openPeek = function (btn) {
      opener = btn;
      peekTitle.textContent = btn.dataset.title || '';
      peekMeta.innerHTML = btn.dataset.meta || '';
      peekImg.src = btn.dataset.img;
      peekImg.alt = 'First page of ' + (btn.dataset.title || 'this resource');
      peekPdf.dataset.res = btn.dataset.res || '';
      if (peek.showModal) { peek.showModal(); } else { peek.setAttribute('open', ''); }
      document.getElementById('peekClose').focus();
    };

    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.js-peek');
      if (btn) { e.preventDefault(); openPeek(btn); return; }
      if (e.target.id === 'peekClose') { peek.close(); return; }
      /* clicking the backdrop means clicking the dialog element itself,
         because its children cover everything inside it */
      if (e.target === peek) peek.close();
    });

    /* send focus back where it came from, or the page loses its place */
    peek.addEventListener('close', function () {
      peekImg.removeAttribute('src');
      if (opener && opener.isConnected) opener.focus();
      opener = null;
    });
  }

  /* ------------------------------------------- the free resources form.
     One form, one post, same endpoint and same field names as the live site,
     so a submission from this draft lands in the same sheet. The SACE and
     UCAT boxes deliberately carry no name attribute: they are read here and
     joined into the single `interest` value the script expects, rather than
     posting as repeats. */
  /* One handler for every simple one-step form on the site. It used to name
     the forms by id, which meant adding a new page quietly left its form
     unwired: it fell back to a native POST, navigated the visitor away to a
     raw Apps Script response, and dropped the interest tick boxes entirely,
     because those carry no name attribute by design. A shared class cannot
     be forgotten. The done message comes off the form itself. */
  var resForm = document.querySelector('form.js-simple-form');
  if (resForm) {
    var resStatus = resForm.querySelector('.form-status');
    var say = function (msg, kind) {
      if (!resStatus) return;
      resStatus.textContent = msg;
      resStatus.className = 'form-status' + (kind ? ' ' + kind : '');
    };

    resForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var invalid = resForm.querySelector(':invalid');
      if (invalid) {
        if (invalid.reportValidity) invalid.reportValidity();
        say('Something above still needs filling in.', 'err');
        return;
      }
      var btn = resForm.querySelector('[type=submit]');
      var label = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
      say('', '');

      var picked = [].slice.call(resForm.querySelectorAll('.js-interest:checked'))
                     .map(function (x) { return x.value; });

      /* One request, to our own script. This form had the same fault as the
         enquiry form: it posted to its action attribute, an old deployment
         that no longer answers anything useful, and showed that answer to the
         person while the real sign-up went through a second, silent call. */
      var val = function (n) {
        var el = resForm.querySelector('[name=' + n + ']');
        return el ? el.value.trim() : '';
      };
      var fb = resForm.querySelector('[name=filled_by]:checked');
      try {
        var out = await askScript({
          action: 'signup',
          source: resForm.dataset.sheetSource || 'Portal free account',
          role: fb && fb.value.indexOf('Parent') === 0 ? 'Parent' : 'Student',
          name: val('name'),
          email: val('email'),
          phone: val('phone'),
          detail: picked.join(' and '),
          marketing: false,
          timezone: tmZone(),
          cookieId: cookieGet(CFG.cookieName)
        });

        if (!out || out.ok === false) {
          say((out && out.error) || 'Please check the form and try again.', 'err');
          if (btn) { btn.disabled = false; btn.textContent = label; }
          return;
        }

        try {
          if (window.fbq) {
            fbq('track', 'CompleteRegistration', { content_name: 'Portal account' },
                { eventID: 'portal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) });
          }
        } catch (px) {}

        var doneTitle = resForm.dataset.doneTitle || 'Thanks, that is in.';
        var doneBody = resForm.dataset.doneBody ||
          'We will write back within one working day.';
        var esc = function (s) {
          return String(s).replace(/[&<>"]/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
          });
        };
        resForm.innerHTML =
          '<div style="text-align:center;padding:44px 20px">' +
          '<h2 class="h-sub">' + esc(doneTitle) + '</h2>' +
          '<p class="lead" style="margin-top:12px">' + esc(doneBody) + '</p></div>';
      } catch (err) {
        say('We could not reach the server. Please try again, or email topmarktutors99@gmail.com.', 'err');
        if (btn) { btn.disabled = false; btn.textContent = label; }
      }
    });
  }


  /* ===================================================== the resource gate.

     Pressing Download never reveals a file. It either asks for the details
     once, or, on a browser that has already given them, asks the script to
     send the file again. The page holds no PDF address at all, so there is
     nothing to copy out of it and pass around.

     The cookie holds a random id and nothing else: no name, no email, no
     consent. It is a way of finding the row that holds the consent, and if it
     is missing or unknown the form simply appears again.
  */
  var CFG = window.TOPMARK || {};

  /* Where the person filling in a form is, as an IANA zone name. Used so the
   confirmation email can give class times in their own state rather than in
   ours. An empty string if the browser will not say, and the mail script
   falls back to Adelaide in that case rather than guessing. */
function tmZone() {
  try {
    return (Intl.DateTimeFormat().resolvedOptions().timeZone) || '';
  } catch (e) { return ''; }
}

function cookieGet(name) {
    var m = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
    return m ? decodeURIComponent(m.pop()) : '';
  }
  function cookieSet(name, value, days) {
    var d = new Date();
    d.setTime(d.getTime() + days * 864e5);
    document.cookie = name + '=' + encodeURIComponent(value) +
      ';expires=' + d.toUTCString() + ';path=/;SameSite=Lax' +
      (location.protocol === 'https:' ? ';Secure' : '');
  }
  function newId() {
    var a = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) { crypto.getRandomValues(a); }
    else { for (var i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256); }
    return [].map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  async function askScript(payload) {
    if (!CFG.gateEndpoint || !CFG.gateToken) {
      return { ok: false, offline: true,
               error: 'The download service is not connected yet. Email topmarktutors99@gmail.com and we will send it straight over.' };
    }
    payload.token = CFG.gateToken;
    /* text/plain on purpose: any other content type makes the browser send a
       CORS preflight, and an Apps Script web app cannot answer one. */
    var r = await fetch(CFG.gateEndpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    });
    if (!r.ok) throw new Error('bad status');
    return await r.json();
  }

  /* The script hands back an address only after it has checked who is
     asking. Nothing on the page knows it beforehand, so there is no link to
     copy out of the HTML. A same-origin anchor with download on it saves the
     file instead of navigating, which keeps the visitor on the page they were
     reading; a popup blocker cannot stop it, because the click is theirs. */
  function startDownload(url) {
    if (!url) return false;
    var a = document.createElement('a');
    a.href = url;
    a.download = '';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 0);
    return true;
  }

  var toast = document.getElementById('toast');
  var toastTimer = null;
  /* not called say(): the one step forms further down declare a var of that
     name, and a var is function scoped, so the two would be the same thing. */
  function toastSay(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    toast.classList.add('is-up');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-up');
      setTimeout(function () { toast.hidden = true; }, 300);
    }, 6000);
  }

  var gate = document.getElementById('gate');
  if (gate) {
    var gForm = document.getElementById('gateForm');
    var gStatus = document.getElementById('gateStatus');
    var gWhat = document.getElementById('gateWhat');
    var gConsent = document.getElementById('gateConsent');
    var parts = {
      role: gate.querySelector('[data-part="role"]'),
      fields: gate.querySelector('[data-part="fields"]')
    };
    var wanted = null;           /* the slug being asked for */
    var wantedTitle = '';

    var PRIVACY = 'https://topmarktutors.com.au/privacy.html';
    /* Version 1.0. If these words change, the version in Code.gs changes with
       them, and the old wording stays in the sheet against everyone who
       agreed to it. */
    var CONSENT_TEXT = {
      Student: 'Free resource in exchange for your details. By pressing Download, ' +
        'I agree that TopMark Tutors may contact me by email, SMS and phone call ' +
        'about tutoring services, programs, promotions and educational offers, ' +
        'until I withdraw consent. I can unsubscribe or ask TopMark Tutors to stop ' +
        'at any time. See our ',
      Parent: 'Free resource in exchange for your details. By pressing Download, ' +
        'I agree that TopMark Tutors may contact me by email, SMS and phone call ' +
        'about tutoring services for my child, programs, promotions and educational ' +
        'offers, until I withdraw consent. I can unsubscribe or ask TopMark Tutors ' +
        'to stop at any time. See our '
    };

    function role() {
      var r = gForm.querySelector('[name=role]:checked');
      return r ? r.value : '';
    }
    function showConsent() {
      var who = role() || 'Student';
      gConsent.textContent = '';
      gConsent.appendChild(document.createTextNode(CONSENT_TEXT[who]));
      var a = document.createElement('a');
      a.href = PRIVACY; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = 'Privacy Policy';
      gConsent.appendChild(a);
      gConsent.appendChild(document.createTextNode('.'));
    }
    function applyRole() {
      var who = role();
      parts.fields.hidden = !who;
      var student = who === 'Student';
      gate.querySelector('.js-age').hidden = !student;
      gate.querySelector('.js-holder').hidden = !student;
      gate.querySelector('.js-tutor-q').childNodes[0].nodeValue =
        student ? 'Do you have a tutor? ' : 'Does your child have a tutor? ';
      showConsent();
    }

    function openGate(slug, title) {
      wanted = slug;
      wantedTitle = title || '';
      gStatus.textContent = '';
      gStatus.className = 'form-status';
      gWhat.textContent = wantedTitle
        ? 'Tell us where to send ' + wantedTitle + '. We will not ask again on this browser.'
        : 'Tell us where to send it. We will not ask again on this browser.';
      if (gate.showModal) { gate.showModal(); } else { gate.setAttribute('open', ''); }
      var first = gate.querySelector('[name=role]');
      if (first) first.focus();
    }

    /* Someone following one of the old /assets/pdfs/ links is sent here by the
       404 page with the file's name attached. Take them to that card and
       light it up, rather than dropping them at the top of a page of 23 and
       leaving them to find the one they clicked. */
    (function () {
      var from = new URLSearchParams(location.search).get('from');
      if (!from) return;
      var card = document.querySelector('.res-card:has([data-res="' + from + '"])')
              || (document.querySelector('[data-res="' + from + '"]') || {}).closest
                 && document.querySelector('[data-res="' + from + '"]').closest('.res-card');
      if (!card) return;
      setTimeout(function () {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('is-sought');
        setTimeout(function () { card.classList.remove('is-sought'); }, 2600);
      }, 300);
    })();

    /* every Download button on the page, including the one in the preview */
    document.addEventListener('click', async function (e) {
      var btn = e.target.closest && e.target.closest('.res-get');
      if (!btn) return;
      e.preventDefault();
      var slug = btn.dataset.res;
      if (!slug) return;
      var card = btn.closest('.res-card');
      var title = (card && card.querySelector('h3')) ? card.querySelector('h3').textContent
                : (document.getElementById('peekTitle') || {}).textContent || '';

      /* pressed from inside the preview: close it so only one dialog is up */
      var inDialog = btn.closest('dialog');
      if (inDialog && inDialog !== gate && inDialog.close) inDialog.close();

      var id = cookieGet(CFG.cookieName);
      if (!id) { openGate(slug, title); return; }

      /* a browser we have seen before: no form, just ask for the file */
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = 'Sending...';
      try {
        var out = await askScript({ action: 'resend', cookieId: id, resource: slug });
        if (out && out.ok) {
          startDownload(out.url);
          toastSay(out.message || 'Downloading now.');
        } else if (out && out.unknown) {
          openGate(slug, title);           /* cookie we do not know: ask again */
        } else {
          toastSay((out && out.error) || 'We could not send that. Please try again.');
        }
      } catch (err) {
        toastSay('We could not reach us just then. Try again, or email topmarktutors99@gmail.com.');
      }
      btn.disabled = false; btn.textContent = label;
    });

    gate.addEventListener('change', function (e) {
      if (e.target.name === 'role') applyRole();
    });
    gate.addEventListener('click', function (e) {
      if (e.target.id === 'gateClose') { gate.close(); return; }
      if (e.target === gate) gate.close();      /* the darkened area */
    });

    gForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var who = role();
      var v = function (n) {
        var el = gForm.querySelector('[name=' + n + ']');
        return el ? el.value.trim() : '';
      };
      var tutor = gForm.querySelector('[name=hasTutor]:checked');
      var holder = gForm.querySelector('[name=accountHolder]');
      var problems = [];
      if (!who) problems.push('whether you are the student or the parent');
      if (v('name').length < 2) problems.push('a name');
      if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v('email'))) problems.push('a valid email');
      if (v('phone').replace(/\D+/g, '').length < 8) problems.push('a phone number');
      if (who === 'Student') {
        var age = Number(v('age'));
        if (!v('age') || !(age >= 5 && age <= 99)) problems.push('an age');
        if (!holder.checked) problems.push('the account-holder tick');
      }
      if (!tutor) problems.push('the tutor question');

      if (problems.length) {
        gStatus.textContent = 'Still missing: ' + problems.join(', ') + '.';
        gStatus.className = 'form-status err';
        var firstBad = gForm.querySelector('input:not([type=radio]):not([type=checkbox])[value=""]');
        if (firstBad) firstBad.focus();
        return;
      }

      var btn = gForm.querySelector('[type=submit]');
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = 'Sending...';
      gStatus.textContent = ''; gStatus.className = 'form-status';

      var id = cookieGet(CFG.cookieName) || newId();
      try {
        var out = await askScript({
          action: 'download',
          resource: wanted,
          role: who,
          name: v('name'),
          email: v('email'),
          phone: v('phone'),
          age: who === 'Student' ? v('age') : '',
          hasTutor: tutor.value,
          accountHolder: who === 'Student' ? !!holder.checked : false,
          cookieId: id,
          wording: 'v1.0'
        });
        if (!out || !out.ok) {
          gStatus.textContent = (out && out.error) || 'Please check the form and try again.';
          gStatus.className = 'form-status err';
          btn.disabled = false; btn.textContent = label;
          return;
        }
        /* only now, once a consent record exists, is the browser remembered */
        cookieSet(CFG.cookieName, id, CFG.cookieDays);
        /* Tell Meta a resource was downloaded. A separate event from Lead, so
           free downloads are never counted as sign-ups. */
        try {
          if (window.fbq) {
            fbq('track', 'CompleteRegistration', { content_name: 'Resource', content_category: wanted || '' },
                { eventID: 'res-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) });
          }
        } catch (px) {}
        gate.close();
        startDownload(out.url);
        toastSay(out.message || 'Downloading now, and we have emailed you a copy.');
      } catch (err) {
        gStatus.textContent = 'We could not reach us just then. Try again, or email topmarktutors99@gmail.com.';
        gStatus.className = 'form-status err';
        btn.disabled = false; btn.textContent = label;
      }
    });
  }

  /* --------------------------- the optional marketing tick on the enquiry */
  var mk = document.getElementById('enqMarketing');
  var mkHolder = document.querySelector('.js-enq-holder');
  if (mk && mkHolder) {
    var holderBox = mkHolder.querySelector('input');
    mk.addEventListener('change', function () {
      mkHolder.hidden = !mk.checked;
      if (!mk.checked) holderBox.checked = false;
    });
  }

  /* =================================================== the enquiry form.
     One form on several pages. Four steps, two of which depend on answers
     given earlier:

       step 2  the free first class option is removed outright when Private
               Tutoring is chosen, because a private lesson is paid from the
               first one. Removed rather than disabled: an option you can see
               but not choose is worse than one that was never offered.
       step 3  UCAT branches to the class columns, SACE and Private Tutoring
               branch to the subject list.
       step 4  either the student column or the parent column has to be
               filled. Both is fine. `required` on all six inputs would demand
               all six, so the rule lives here instead.
  */
  var enq = document.getElementById('enquiryForm');
  if (!enq) return;

  var steps = [].slice.call(enq.querySelectorAll('.step'));
  var railItems = [].slice.call(document.querySelectorAll('.rail li'));
  var statusEl = enq.querySelector('.form-status');

  function setStatus(msg, kind) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = 'form-status' + (kind ? ' ' + kind : '');
  }
  function product() {
    var p = enq.querySelector('[name=product]:checked');
    return p ? p.value : '';
  }
  function stepEl(n) { return steps[n - 1]; }
  function openStep(n) {
    steps.forEach(function (s) {
      s.setAttribute('data-open', Number(s.dataset.step) === n ? 'yes' : 'no');
    });
  }

  /* Bring a step into view by its top, not its middle.

     These used to call scrollIntoView with block:'center'. On a phone step 4
     is taller than the screen, so centring it left its own first question,
     the compulsory student-or-parent one, above the fold: the step opened and
     the first thing in front of you was "Who should we write back to?". People
     answered what they could see and missed the question above it.

     The header is sticky, so the step has to clear it or the heading hides
     behind it. Its height is measured rather than assumed. The measurement
     happens in a frame callback because opening one step collapses another,
     which moves the step we are aiming at. */
  function revealStep(n) {
    var t = stepEl(n);
    if (!t) return;
    var head = document.querySelector('.site-head');
    var stuck = head && getComputedStyle(head).position === 'sticky';
    var gap = (stuck ? head.offsetHeight : 0) + 12;
    var go = function () {
      var y = t.getBoundingClientRect().top + (window.pageYOffset || 0) - gap;
      if (window.scrollTo.length === 0 || 'scrollBehavior' in document.documentElement.style) {
        window.scrollTo({ top: y < 0 ? 0 : y, behavior: 'smooth' });
      } else {
        window.scrollTo(0, y < 0 ? 0 : y);
      }
    };
    if (window.requestAnimationFrame) requestAnimationFrame(go); else go();
  }

  /* ---------------------------------------------- what step 3 looks like */
  function applyBranches() {
    var p = product();
    var any = false;
    [].forEach.call(enq.querySelectorAll('.branch'), function (br) {
      var on = br.dataset.for === p;
      br.hidden = !on;
      if (on) any = true;
      /* a hidden branch must not hold a value, or a UCAT class choice would
         travel along with a later switch to SACE */
      if (!on) {
        [].forEach.call(br.querySelectorAll('input'), function (i) { i.checked = false; });
      }
    });
    var label = p === 'UCAT Course' ? 'Which classes?'
              : p ? 'Which subjects?' : 'The detail';
    [].forEach.call(enq.querySelectorAll('.js-step3-label'), function (e) { e.textContent = label; });
    var rail3 = document.querySelector('.js-rail3');
    if (rail3) rail3.textContent = p === 'UCAT Course' ? 'Which classes' : 'Which subjects';
    return any;
  }

  /* -------------------------- the free first class option, step 2 */
  function applyFreeOption() {
    var p = product();
    [].forEach.call(enq.querySelectorAll('[data-hide-for]'), function (el) {
      var hide = el.dataset.hideFor === p;
      el.hidden = hide;
      var input = el.querySelector('input');
      if (hide && input && input.checked) input.checked = false;
      if (input) input.disabled = hide;
    });
    var note = enq.querySelector('.js-free-note');
    if (note) note.hidden = p !== 'Private Tutoring';

    /* The grid is three columns because there are normally three options. With
       the free class option removed there are two, and the third track stayed
       behind as an empty gap on the right. Tell the grid how many it is
       actually laying out. */
    [].forEach.call(enq.querySelectorAll('.choices'), function (grid) {
      var shown = [].slice.call(grid.children).filter(function (c) { return !c.hidden; });
      grid.setAttribute('data-cols', shown.length);
    });
  }

  /* --------------------------------------------- is a step complete yet */
  function filler() {
    var f = enq.querySelector('[name=completed_by]:checked');
    return f ? f.value : '';
  }
  function fillerCol() {
    var f = filler();
    if (!f) return null;
    return enq.querySelector('.who-col[data-person="'
      + (f === 'Student' ? 'student' : 'parent') + '"]');
  }
  function personFilled(col) {
    var n = col.querySelector('[name$=_name]');
    var e = col.querySelector('[name$=_email]');
    return !!(n && e && n.value.trim() && e.value.trim());
  }
  function stepComplete(s) {
    var n = Number(s.dataset.step);
    if (n === 1) return !!product();
    if (n === 2) return !!enq.querySelector('[name=enquiry_type]:checked');
    if (n === 3) {
      var br = enq.querySelector('.branch[data-for="' + product() + '"]');
      if (!br) return false;
      return !!br.querySelector('input:checked');
    }
    /* whoever said they are filling it in is the person whose details we
       need. The other column stays optional. */
    var mine = fillerCol();
    var onePerson = !!mine && personFilled(mine);
    /* No box to tick any more: the notice that used to be a checkbox is a
       line under the button, and the only box left is the optional one. */
    var year = enq.querySelector('[name=year_level]');
    return onePerson && !!(year && year.value);
  }
  function refresh() {
    steps.forEach(function (s) {
      var n = Number(s.dataset.step);
      var done = stepComplete(s);
      s.setAttribute('data-done', done ? 'yes' : 'no');
      var state = s.querySelector('.step-state');
      if (state) state.textContent = done ? 'Done' : 'Pending';
      var r = railItems[n - 1];
      if (r) r.classList.toggle('done', done);
    });
    var yours = fillerCol();
    [].forEach.call(enq.querySelectorAll('.who-col'), function (c) {
      c.classList.toggle('is-filled', personFilled(c));
      c.classList.toggle('is-yours', c === yours);
      c.classList.toggle('is-other', !!yours && c !== yours);
    });
  }

  /* --------------------------------------------------------- interaction */
  enq.addEventListener('click', function (e) {
    var head = e.target.closest('.step-head');
    if (head) {
      var s = head.closest('.step');
      openStep(s.getAttribute('data-open') === 'yes' ? 0 : Number(s.dataset.step));
      return;
    }
    var next = e.target.closest('[data-next]');
    if (next) {
      e.preventDefault();
      var cur = next.closest('.step');
      if (!stepComplete(cur)) {
        setStatus(Number(cur.dataset.step) === 3
          ? (product() === 'UCAT Course' ? 'Pick which classes you want.'
                                         : 'Pick at least one subject.')
          : 'That section still needs an answer.', 'err');
        return;
      }
      setStatus('', '');
      openStep(Number(next.dataset.next));
      revealStep(Number(next.dataset.next));
    }
  });

  enq.addEventListener('change', function (e) {
    if (e.target.name === 'product') {
      applyFreeOption();
      applyBranches();
      refresh();
      openStep(2);
      revealStep(2);
      return;
    }
    if (e.target.name === 'enquiry_type') {
      refresh();
      openStep(3);
      revealStep(3);
      return;
    }
    if (e.target.name === 'completed_by') {
      refresh();
      var col = fillerCol();
      var first = col && col.querySelector('input');
      if (first) first.focus();
      return;
    }
    if (e.target.name === 'classes') {
      refresh();
      openStep(4);
      revealStep(4);
      return;
    }
    refresh();
  });
  enq.addEventListener('input', refresh);

  /* ------------------------------------------------------------- sending */
  enq.addEventListener('submit', async function (e) {
    e.preventDefault();
    var bad = steps.filter(function (s) { return !stepComplete(s); })[0];
    if (bad) {
      openStep(Number(bad.dataset.step));
      revealStep(Number(bad.dataset.step));
      setStatus(Number(bad.dataset.step) === 4
        ? 'Say who is filling this in, add that person\'s name and email and choose a year level.'
        : 'One section still needs an answer. It is open above.', 'err');
      return;
    }
    var btn = enq.querySelector('[type=submit]');
    var label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    setStatus('', '');

    /* the sheet expects one name, one email and one phone. Prefer whichever
       person was filled in, student first, and send both sets as well so
       nothing typed is thrown away. */
    var get = function (n) { var el = enq.querySelector('[name=' + n + ']'); return el ? el.value.trim() : ''; };
    /* asked outright in step 4. The old guess, kept only in case the form is
       ever submitted without the question answered, read the student column and
       called whoever was in it the enquirer, which was wrong whenever a parent
       filled in their child's name. */
    var who = filler() ? (filler() === 'Student' ? 'student' : 'parent')
            : (get('student_name') && get('student_email') ? 'student' : 'parent');
    var subjects = [].slice.call(enq.querySelectorAll('[name=subject_pick]:checked'))
                     .map(function (x) { return x.value; });
    var classes = enq.querySelector('[name=classes]:checked');
    var p = product();
    var detail = classes ? classes.value : subjects.join(', ');
    /* get() reads the first element with that name, and for a radio group that
       is the first button whether or not it is the chosen one, so this line used
       to label every enquiry 'Sign up'. Read the checked button. */
    var etype = (enq.querySelector('[name=enquiry_type]:checked') || {}).value || '';

    /* One request, to our own script, and the page reacts to its answer.
       It used to send two: this one, fire and forget, plus a post to the
       form's action attribute, which still pointed at a dead deployment of an
       older script. That one expected a resource request, so it answered every
       enquiry with "Please choose which resource you would like." The enquiry
       was reaching the sheet and failing in front of the person at the same
       time. Every enquiry is recorded whether or not the optional marketing
       box was ticked; only a Yes in the People tab means somebody agreed to
       marketing. */
    var mkBox = enq.querySelector('[name=marketing]');
    try {
      var out = await askScript({
        action: 'signup',
        source: 'Enquiry form',
        role: who === 'student' ? 'Student' : 'Parent',
        name: get(who + '_name'),
        email: get(who + '_email'),
        phone: get(who + '_phone') || get((who === 'student' ? 'parent' : 'student') + '_phone'),
        product: p,
        enquiryType: etype,
        detail: detail,
        yearLevel: get('year_level'),
        school: get('school'),
        message: get('message'),
        marketing: !!(mkBox && mkBox.checked),
        accountHolder: !!(enq.querySelector('[name=accountHolder]') || {}).checked,
        timezone: tmZone(),
        cookieId: cookieGet(CFG.cookieName)
      });

      if (!out || out.ok === false) {
        setStatus((out && out.error) || 'Please check the form and try again.', 'err');
        if (btn) { btn.disabled = false; btn.textContent = label; }
        return;
      }

      /* Tell Meta a real sign-up happened (pixel 1854738782571324), so the ad
         campaigns optimise for people who actually enquire. Fires once, only
         after the script has saved the enquiry. */
      try {
        if (window.fbq) {
          fbq('track', 'Lead', { content_name: p || 'Enquiry', content_category: etype || 'Sign up' },
              { eventID: 'enq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) });
        }
      } catch (px) {}

      enq.innerHTML =
        '<div class="step" data-open="yes" style="text-align:center;padding:52px 26px">' +
        '<h2 class="h-sub">Thanks, that is with us.</h2>' +
        '<p class="lead" style="margin-top:14px">We will write back within one ' +
        'working day with the detail for ' + (p || 'what you asked about') +
        '. Nothing to pay and nothing to cancel.</p></div>';
      if (window.scrollTo) window.scrollTo({ top: enq.offsetTop - 120, behavior: 'smooth' });
    } catch (err) {
      setStatus('We could not reach the server. Please try again, or email topmarktutors99@gmail.com.', 'err');
      if (btn) { btn.disabled = false; btn.textContent = label; }
    }
  });

  /* a page can preset the product, in which case step 1 is already answered
     and the form should open on step 2 */
  applyFreeOption();
  var hadPreset = applyBranches();
  refresh();
  openStep(enq.dataset.preset && hadPreset ? 2 : 1);
})();


/* ===================================================================== V65
   The timetable: one set of times, shown in whichever state you are in.
   See build_ttjs.py for why there is no table of offsets anywhere below. */
(function () {
  var blocks = document.querySelectorAll('[data-timetable]');
  if (!blocks.length) return;

  var HOME = 'Australia/Adelaide';
  var KEY = 'tm-tz';
  var DAYNAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var STATE = {
    'Australia/Adelaide': 'South Australia',
    'Australia/Sydney': 'New South Wales',
    'Australia/Melbourne': 'Victoria',
    'Australia/Brisbane': 'Queensland',
    'Australia/Hobart': 'Tasmania',
    'Australia/Darwin': 'Northern Territory',
    'Australia/Perth': 'Western Australia'
  };
  /* Only used if the browser will not give an abbreviation of its own. */
  var FALLBACK = {
    'Australia/Sydney': ['AEST', 'AEDT'],
    'Australia/Melbourne': ['AEST', 'AEDT'],
    'Australia/Hobart': ['AEST', 'AEDT'],
    'Australia/Brisbane': ['AEST', 'AEST'],
    'Australia/Adelaide': ['ACST', 'ACDT'],
    'Australia/Darwin': ['ACST', 'ACST'],
    'Australia/Perth': ['AWST', 'AWST']
  };

  /* Can this browser do named time zones at all? Everything since about 2015
     can. If it cannot, the Adelaide text already in the markup stays, which is
     correct, just not converted, and the picker is removed so nothing on the
     page offers something it cannot deliver. */
  var CAN = (function () {
    try {
      new Intl.DateTimeFormat('en-AU', { timeZone: HOME }).format(new Date());
      return !!Intl.DateTimeFormat.prototype.formatToParts;
    } catch (e) { return false; }
  })();

  /* How far ahead of UTC a zone is, in minutes, at one instant. */
  function offsetAt(ms, tz) {
    var f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour12: false, year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    var p = {};
    f.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    var asIfUTC = Date.UTC(+p.year, p.month - 1, +p.day,
      p.hour === '24' ? 0 : +p.hour, +p.minute, +p.second);
    return Math.round((asIfUTC - ms) / 60000);
  }

  /* A wall clock time in a named zone, as a real instant. Guess, then correct;
     twice, because the first correction can cross a daylight saving boundary
     and need correcting again. */
  function tmInstant(y, mo, d, hh, mm, tz) {
    var ms = Date.UTC(y, mo, d, hh, mm);
    for (var i = 0; i < 2; i++) ms = Date.UTC(y, mo, d, hh, mm) - offsetAt(ms, tz) * 60000;
    return new Date(ms);
  }

  /* Today's date in Adelaide, whatever the visitor's own clock says. */
  function homeToday() {
    var f = new Intl.DateTimeFormat('en-CA', {
      timeZone: HOME, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    var p = f.format(new Date()).split('-');
    return [+p[0], +p[1] - 1, +p[2]];
  }

  /* Which day of the week it is in Adelaide, 1 Monday to 7 Sunday. */
  function homeDow() {
    var s = new Intl.DateTimeFormat('en-US', { timeZone: HOME, weekday: 'short' })
      .format(new Date());
    var i = DAYNAME.indexOf(s);
    return i <= 0 ? 7 : i;
  }

  /* The next time this weekly class runs, as an instant. Recomputed on every
     visit, which is what keeps the conversion right across a daylight saving
     change rather than only in the week this page was written. */
  function nextRun(day, hhmm) {
    var t = homeToday();
    var ahead = (day - homeDow() + 7) % 7;
    var hm = hhmm.split(':');
    return tmInstant(t[0], t[1], t[2] + ahead, +hm[0], +hm[1], HOME);
  }

  function parts(date, tz) {
    var f = new Intl.DateTimeFormat('en-AU', {
      timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true
    });
    var o = {};
    f.formatToParts(date).forEach(function (x) { o[x.type] = x.value; });
    return {
      day: o.weekday,
      time: o.hour + ':' + o.minute + String(o.dayPeriod || '').toLowerCase().replace(/[^apm]/g, '')
    };
  }

  /* The abbreviation. Ask the browser; if it answers with something like
     GMT+10:30 rather than ACDT, fall back to naming it ourselves, choosing
     between standard and daylight by comparing against this zone's own
     midwinter offset. */
  function abbr(date, tz) {
    try {
      var f = new Intl.DateTimeFormat('en-AU', { timeZone: tz, timeZoneName: 'short' });
      var got = '';
      f.formatToParts(date).forEach(function (x) {
        if (x.type === 'timeZoneName') got = x.value;
      });
      if (/^[A-Z]{3,5}$/.test(got)) return got;
    } catch (e) { /* fall through */ }
    var pair = FALLBACK[tz];
    if (!pair) return '';
    var july = offsetAt(Date.UTC(date.getUTCFullYear(), 6, 1), tz);
    return offsetAt(date.getTime(), tz) > july ? pair[1] : pair[0];
  }

  function render(root, tz) {
    var sample = null;
    root.querySelectorAll('time[data-day]').forEach(function (el) {
      var day = +el.getAttribute('data-day');
      var a = nextRun(day, el.getAttribute('data-start'));
      var b = nextRun(day, el.getAttribute('data-end'));
      /* A class that ends after midnight would land on the following day, so
         the end is pulled from the start rather than computed on its own. */
      if (b < a) b = new Date(a.getTime() + 60 * 60000);
      var pa = parts(a, tz), pb = parts(b, tz);
      if (!sample) sample = a;
      var owner = root.querySelector('[data-tt-day="' + day + '"] .tt-dayname');
      var sameDay = owner && owner.textContent.trim().slice(0, 3) === pa.day;
      el.textContent = (sameDay ? '' : pa.day + ' ') + pa.time + ' – ' + pb.time;
    });

    var note = root.querySelector('[data-tt-note]');
    if (!note || !sample) return;
    var where = STATE[tz];
    var tag = abbr(sample, tz);
    if (tz === HOME) {
      note.textContent = 'Shown in Adelaide time' + (tag ? ' (' + tag + ')' : '') + '.';
      return;
    }
    var gap = offsetAt(sample.getTime(), tz) - offsetAt(sample.getTime(), HOME);
    var word;
    if (!gap) {
      word = 'the same as Adelaide right now';
    } else {
      var mins = Math.abs(gap), h = Math.floor(mins / 60), m = mins % 60, bits = [];
      if (h) bits.push(h + (h === 1 ? ' hour' : ' hours'));
      if (m) bits.push(m + ' minutes');
      word = bits.join(' and ') + (gap > 0 ? ' ahead of Adelaide' : ' behind Adelaide');
    }
    note.textContent = 'Shown in ' + (where || 'your') + ' time'
      + (tag ? ' (' + tag + ')' : '') + ', which is ' + word + '.';
  }

  function pick(sel) {
    var v = sel.value;
    if (v !== 'auto') return v;
    var guess = '';
    try { guess = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return guess || HOME;
  }

  blocks.forEach(function (root) {
    var sel = root.querySelector('[data-tt-zone]');

    /* No named time zones in this browser: leave the Adelaide times that are
       already in the markup, and take the picker away rather than offer a
       choice the page cannot honour. The filter below still works. */
    if (!CAN) {
      var zone = root.querySelector('.tt-zone');
      if (zone) zone.remove();
      sel = null;
    }

    if (sel) {
      /* A choice made on the SACE page should still hold on the UCAT page. */
      var saved = '';
      try { saved = window.localStorage.getItem(KEY) || ''; } catch (e) {}
      if (saved) {
        var ok = false;
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value === saved) ok = true;
        }
        if (ok) sel.value = saved;
      }
      /* If the browser puts the visitor in a state that is on the list, name
         that state in the first option rather than leaving it as "Where I am",
         so the label and the times agree. */
      var auto = sel.options[0];
      var guess = pick(sel);
      if (auto && auto.value === 'auto' && STATE[guess]) {
        auto.textContent = STATE[guess] + ' (where you are)';
      }
      sel.addEventListener('change', function () {
        try { window.localStorage.setItem(KEY, sel.value); } catch (e) {}
        document.querySelectorAll('[data-timetable]').forEach(function (other) {
          var s = other.querySelector('[data-tt-zone]');
          if (s && s !== sel) s.value = sel.value;
          render(other, pick(s || sel));
        });
      });
      render(root, pick(sel));
    }

    var chips = root.querySelectorAll('[data-tt-filter]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var want = chip.getAttribute('data-tt-filter');
        chips.forEach(function (c) { c.classList.toggle('is-on', c === chip); });
        root.querySelectorAll('.tt-row').forEach(function (row) {
          row.hidden = want !== 'all' && row.getAttribute('data-track') !== want;
        });
        /* A day with nothing left in it should go, not sit there empty. */
        root.querySelectorAll('.tt-day').forEach(function (dayEl) {
          var live = dayEl.querySelectorAll('.tt-row:not([hidden])').length;
          dayEl.hidden = !live;
        });
      });
    });
  });
})();
