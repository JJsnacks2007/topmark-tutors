/* Homepage only: the class finder, and sections easing in on the way down. */
(function () {
  'use strict';
  var f = document.getElementById('finder');
  if (f) {
    /* prices match data/sace2027.json and the UCAT and private pages */
    var SACE = { 'Year 11': [79, 45], 'Year 12': [89, 49] };
    var out = f.querySelector('.find-out');
    var set = function (n, t) { f.querySelector('[data-f=' + n + ']').textContent = t; };
    var draw = function () {
      var y = f.querySelector('[name=find_year]:checked').value;
      var s = f.querySelector('[name=find_subject]:checked');
      var ucat = s.value === 'ucat', group = ucat || SACE[y];
      var when = window.tmFirstClass && group ? tmFirstClass(ucat ? 'UCAT Course' : 'SACE Course', Date.now()) : null;
      set('kind', ucat ? 'UCAT Course' : group ? 'SACE Course' : 'Private Tutoring');
      set('title', s.dataset.name);
      set('price', ucat ? '$75 a week for the lecture and workshop, or $35 for the lecture on its own'
        : group ? '$' + SACE[y][0] + ' a week for the lecture and workshop, or $' + SACE[y][1] + ' for the lecture on its own'
        : 'One on one, from $80 an hour');
      set('start', when ? 'Sign up now and you start ' + (when.sace ? '' : 'on ') + when.label
        : 'We find a time that suits you');
      set('free', group ? 'Your first week is free, no card needed' : 'The first consultation is free');
      var page = ucat ? 'ucat.html' : group ? 'sace-' + s.value + '.html' : 'private-tutoring.html';
      f.querySelector('.find-book').href = page + '#signup';
      f.querySelector('.find-more').href = page;
      set('go', group ? 'Book your free week' : 'Book a free consultation');
      out.classList.remove('is-new'); void out.offsetWidth; out.classList.add('is-new');
    };
    f.addEventListener('change', draw);
    draw();
  }

  /* Only what is still below the screen is held back, so nothing on show ever
     blinks, and a browser that asks for less motion gets none. */
  if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('in'); seen.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  [].forEach.call(document.querySelectorAll('main > section:not(.hero) > .wrap'), function (el) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('ease-in'); seen.observe(el); }
  });
})();
