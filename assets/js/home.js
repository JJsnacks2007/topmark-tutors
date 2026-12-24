/* Homepage only: the week planner, the three question challenge, and sections easing in on the way down. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ------------------------------------------------------- the week planner */
  var f = document.getElementById('finder');
  var W = document.querySelector('[data-week]');
  try { W = f && W && JSON.parse(W.textContent); } catch (e) { W = null; }
  if (W) {
    var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var part = function (n) { return f.querySelector('[data-f=' + n + ']'); };
    var mins = function (t) { t = t.split(':'); return t[0] * 60 + +t[1]; };
    var clock = function (t) { t = t.split(':'); return (t[0] % 12 || 12) + ':' + t[1] + (t[0] < 12 ? ' am' : ' pm'); };
    var over = function (a, b) { return a !== b && a[2] === b[2] && mins(a[3]) < mins(b[4]) && mins(b[3]) < mins(a[4]); };
    var shown = 0, seenKeys = {}, ticking;

    var count = function (to) {
      var node = part('total'), from = shown, t0 = performance.now();
      cancelAnimationFrame(ticking);
      shown = to;
      if (calm || !from || document.hidden) { node.textContent = '$' + to; return; }
      (function step(t) {
        var k = Math.min(1, Math.max(0, (t - t0) / 380));
        node.textContent = '$' + Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) ticking = requestAnimationFrame(step);
      })(t0);
    };

    var draw = function () {
      var y = f.querySelector('[name=find_year]:checked').value;
      var plan = f.querySelector('[name=find_plan]:checked').value, full = plan === 'full';
      var picks = [].map.call(f.querySelectorAll('[name=find_subject]:checked'), function (i) { return i.value; });
      var ucat = picks.indexOf('ucat') > -1;
      var sace = y === '10' ? [] : picks.filter(function (p) { return p !== 'ucat'; });
      var alone = y === '10' && !ucat;                 /* one on one is what we have for them */

      var on = W.classes.filter(function (c) {
        return (full || c[5] === 'Lecture') && (c[0] === 'ucat' ? ucat : c[1] === y && sace.indexOf(c[0]) > -1);
      });
      /* the UCAT workshop runs twice: show the group that fits round the rest */
      var groups = on.filter(function (c) { return c[6]; });
      if (groups.length > 1) {
        var fits = groups.filter(function (g) { return !on.some(function (c) { return !c[6] && over(g, c); }); });
        var keep = fits[0] || groups[0];
        on = on.filter(function (c) { return !c[6] || c === keep; });
      }

      var week = f.querySelector('.week'), keys = {}, clash = false;
      week.textContent = '';
      week.hidden = alone || !on.length;
      DAYS.forEach(function (d, i) {
        var today = on.filter(function (c) { return c[2] === i + 1; }).sort(function (a, b) { return mins(a[3]) - mins(b[3]); });
        var col = el('div', 'week-day' + (today.length ? '' : ' is-free'));
        col.appendChild(el('b', 'week-d', d));
        today.forEach(function (c) {
          var hit = today.some(function (o) { return over(c, o); });
          var key = c.join();
          var card = el('div', 'week-c' + (c[5] === 'Workshop' ? ' is-work' : '') + (hit ? ' is-clash' : '') + (seenKeys[key] ? '' : ' is-new'));
          card.appendChild(el('strong', '', f.querySelector('[name=find_subject][value=' + c[0] + ']').dataset.name));
          card.appendChild(el('span', '', c[5]));
          card.appendChild(el('time', '', clock(c[3])));
          col.appendChild(card);
          keys[key] = 1; clash = clash || hit;
        });
        week.appendChild(col);
      });
      seenKeys = keys;
      f.querySelector('.week-clash').hidden = !clash;

      var n = sace.length, total = 0, lines = [];
      if (n) {
        var each = full ? W.full[y][Math.min(n, W.full[y].length) - 1] : W.lecture[y];
        total += each * n;
        if (n > 1) lines.push(n + ' SACE subjects at $' + each + ' each');
        if (full && n > 1) lines.push('You save $' + (W.full[y][0] - each) * n + ' a week by taking more than one');
      }
      if (ucat) { total += W.ucat[plan]; if (n) lines.push('UCAT at $' + W.ucat[plan]); }
      var none = !alone && !total;
      var when = total && window.tmFirstClass ? tmFirstClass(n ? 'SACE Course' : 'UCAT Course', Date.now()) : null;
      if (when) lines.push('Sign up now and you start ' + (when.sace ? '' : 'on ') + when.label);
      if (n && ucat) lines.push('UCAT is already running, join any Saturday');
      lines.push(alone ? 'Group classes start in Year 11, so we teach younger students one on one'
        : none ? 'Pick a subject and your week appears here' : 'Your first week is free, no card needed');
      if (alone) lines.push('The first consultation is free');

      f.querySelector('.week-price').hidden = none;
      if (alone) { cancelAnimationFrame(ticking); shown = 0; part('total').textContent = '$80'; } else count(total);
      part('per').textContent = alone ? 'an hour, and up' : 'a week';
      part('lines').textContent = '';
      lines.forEach(function (t) { part('lines').appendChild(el('li', '', t)); });
      part('note').hidden = alone || none;
      part('go').textContent = alone ? 'Book a free consultation' : 'Try this week free';
      /* app.js reads these on the other side and fills in the form */
      part('go').href = alone ? 'private-tutoring.html#signup'
        : n ? 'sace.html?year=' + y + '&plan=' + plan + '&subjects=' + sace.join('.') + (ucat ? '.ucat' : '') + '#signup'
        : ucat ? 'ucat.html?plan=' + plan + '#signup' : 'free-trial.html';
    };
    f.addEventListener('change', draw);
    draw();
  }

  /* -------------------------------------------------------- try a question */
  /* [question, [options], which is right, why] */
  var QUIZ = {
    'Chemistry': ['sace-chemistry.html', [
      ['What is the pH of 0.010 mol/L hydrochloric acid at 25 °C?', ['1.0', '2.0', '4.6', '12.0'], 1,
        'HCl is a strong acid, so it ionises completely and [H⁺] is 0.010 mol/L. pH = −log(0.010) = 2.0.'],
      ['N₂O₄(g) ⇌ 2NO₂(g) is endothermic in the forward direction. The temperature is raised. What happens?', ['Shifts right, and Kc increases', 'Shifts right, and Kc stays the same', 'Shifts left, and Kc decreases', 'No shift, it only gets there faster'], 0,
        'Raising the temperature favours the endothermic direction, which is forward. Temperature is the one change that alters Kc itself.'],
      ['How many moles of oxygen does it take to burn 0.50 mol of propane, C₃H₈, completely?', ['0.50 mol', '1.5 mol', '2.5 mol', '5.0 mol'], 2,
        'C₃H₈ + 5O₂ → 3CO₂ + 4H₂O. Each mole of propane needs 5 moles of oxygen, so 0.50 × 5 = 2.5 mol.']]],
    'Physics': ['sace-physics.html', [
      ['One ball is dropped. Another is thrown horizontally from the same height at the same moment. Ignoring air resistance, which lands first?', ['The dropped ball', 'The thrown ball', 'They land together', 'It depends on their masses'], 2,
        'Horizontal motion does not affect vertical motion. Both start with zero vertical velocity and accelerate down at the same rate.'],
      ['A satellite is moved to a circular orbit with four times the radius. Its orbital speed becomes:', ['One quarter as fast', 'Half as fast', 'Unchanged', 'Twice as fast'], 1,
        'v = √(GM/r). Four times the radius means the speed is divided by √4, which is 2.'],
      ['A proton moves parallel to a uniform magnetic field. The magnetic force on it is:', ['Zero', 'At its maximum', 'Along the field', 'Opposite to its motion'], 0,
        'F = qvB sin θ. Moving parallel to the field makes θ zero, so sin θ is zero and there is no force.']]],
    'Biology': ['sace-biology.html', [
      ['In a piece of double stranded DNA, 30% of the bases are adenine. What percentage are guanine?', ['20%', '30%', '40%', '70%'], 0,
        'Adenine pairs with thymine, so together they are 60%. The other 40% is split evenly between guanine and cytosine.'],
      ['Which stage of aerobic respiration makes the most ATP?', ['Glycolysis', 'The Krebs cycle', 'The electron transport chain', 'Fermentation'], 2,
        'Glycolysis and the Krebs cycle make a little ATP directly. Most comes from the electron transport chain, which needs oxygen.'],
      ['An mRNA codon reads AUG. What is the matching tRNA anticodon?', ['TAC', 'UAC', 'AUG', 'ATG'], 1,
        'A pairs with U, U with A and G with C, giving UAC. TAC would be right in DNA, but RNA has uracil and no thymine.']]],
    'Maths Methods': ['sace-maths-methods.html', [
      ['What is the derivative of x²eˣ?', ['2xeˣ', 'xeˣ(x + 2)', 'x²eˣ', '2x + eˣ'], 1,
        'Use the product rule: 2x·eˣ + x²·eˣ. Take out the common factor xeˣ and you have xeˣ(x + 2).'],
      ['What is the area under y = 3x² from x = 0 to x = 2?', ['4', '6', '8', '12'], 2,
        'The integral of 3x² is x³. From 0 to 2 that is 2³ − 0³ = 8.'],
      ['A fair coin is tossed 10 times. What are the mean and standard deviation of the number of heads?', ['5 and 2.5', '5 and 1.58', '5 and 0.5', '10 and 5'], 1,
        'The mean is np = 5. The variance is np(1 − p) = 2.5, and the standard deviation is its square root, 1.58. Stopping at 2.5 is the usual slip.']]],
    'UCAT': ['ucat.html', [
      ['A jacket is reduced by 20%, then by a further 10% at the till. What is the total reduction?', ['28%', '30%', '32%', '18%'], 0,
        'You pay 0.8 × 0.9 = 0.72 of the price, so it is 28% off. The second cut comes off the smaller price.'],
      ['All surgeons are doctors. Some doctors are researchers. Which must be true?', ['Some surgeons are researchers', 'All doctors are surgeons', 'Some researchers are doctors', 'No surgeon is a researcher'], 2,
        'If some doctors are researchers, those same people are researchers who are doctors. Nothing links the surgeons to the researchers either way.'],
      ['A car covers 150 km in 1 hour 40 minutes. What is its average speed?', ['84 km/h', '90 km/h', '94 km/h', '107 km/h'], 1,
        '1 hour 40 minutes is 5/3 of an hour. 150 ÷ 5 × 3 = 90 km/h. Treating it as 1.4 hours gives 107, the trap answer.']]]
  };
  var box = document.getElementById('try');
  if (box) {
    var card = box.querySelector('[data-q=card]'), tabs = box.querySelector('[data-q=tabs]');
    var subject = 'Chemistry', at = 0, marks = [], spent = 0, asked = 0, begun = false;

    var english = function (e) { e.lang = 'en'; e.dir = 'ltr'; e.setAttribute('translate', 'no'); return e; };
    var top = function () {
      var bar = el('div', 'quiz-top');
      bar.appendChild(el('p', '', at < 3 ? 'Question ' + (at + 1) + ' of 3' : 'Your score'));
      var dots = el('span', 'quiz-dots');
      dots.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) dots.appendChild(el('i', marks[i] === undefined ? (i === at ? 'is-now' : '') : marks[i] ? 'is-right' : 'is-wrong'));
      bar.appendChild(dots);
      return bar;
    };
    var fresh = function () {
      card.textContent = '';
      card.appendChild(top());
      card.classList.remove('is-new'); void card.offsetWidth; card.classList.add('is-new');
    };
    var ask = function () {
      var q = QUIZ[subject][1][at];
      fresh();
      var h = english(el('h3', 'quiz-q', q[0]));
      h.tabIndex = -1;
      card.appendChild(h);
      var list = english(el('div', 'quiz-opts'));
      q[1].forEach(function (t, i) {
        var b = el('button', 'quiz-opt');
        b.type = 'button';
        b.appendChild(el('i', '', 'ABCD'.charAt(i)));
        b.appendChild(el('span', '', t));
        b.addEventListener('click', function () { answer(i, list); });
        list.appendChild(b);
      });
      card.appendChild(list);
      asked = performance.now();
      if (begun) h.focus({ preventScroll: true });
    };
    var answer = function (i, list) {
      var q = QUIZ[subject][1][at], right = i === q[2];
      begun = true;
      spent += performance.now() - asked;
      marks[at] = right;
      [].forEach.call(list.children, function (b, k) {
        b.disabled = true;
        b.classList.add(k === q[2] ? 'is-right' : k === i ? 'is-wrong' : 'is-dim');
      });
      card.replaceChild(top(), card.firstChild);
      var why = el('div', 'quiz-why');
      why.setAttribute('role', 'status');
      why.appendChild(el('b', right ? 'is-right' : 'is-wrong', right ? 'Correct' : 'Not this time'));
      why.appendChild(english(el('p', '', q[3])));
      card.appendChild(why);
      var next = el('button', 'btn btn-navy', at < 2 ? 'Next question' : 'See your score');
      next.type = 'button';
      next.addEventListener('click', function () { at++; if (at < 3) ask(); else finish(); });
      card.appendChild(next);
      next.focus({ preventScroll: true });
    };
    var finish = function () {
      var got = marks.filter(Boolean).length, secs = Math.max(1, Math.round(spent / 1000));
      fresh();
      var big = el('h3', 'quiz-score', got + ' of 3');
      big.tabIndex = -1;
      card.appendChild(big);
      if (secs < 600) card.appendChild(el('p', 'quiz-time', secs === 1 ? 'in 1 second' : 'in ' + secs + ' seconds'));
      card.appendChild(el('p', 'quiz-say', got === 3 ? 'Full marks. The free week is a good way to find out what comes next.'
        : got ? 'A solid start. The ones that got away are what our classes are for.'
        : 'Everyone starts somewhere. These are exactly the questions we work through in class.'));
      var row = el('div', 'btn-row');
      var go = el('a', 'btn btn-accent', 'Book your free week');
      go.href = QUIZ[subject][0] + '#signup';
      row.appendChild(go);
      var again = el('button', 'btn btn-outline', 'Try another subject');
      again.type = 'button';
      again.addEventListener('click', function () { var all = Object.keys(QUIZ); start(all[(all.indexOf(subject) + 1) % all.length]); });
      row.appendChild(again);
      card.appendChild(row);
      big.focus({ preventScroll: true });
    };
    var start = function (s) {
      subject = s; at = 0; marks = []; spent = 0;
      [].forEach.call(tabs.querySelectorAll('input'), function (i) { i.checked = i.value === s; });
      ask();
    };
    Object.keys(QUIZ).forEach(function (s) {
      var l = el('label'), i = el('input');
      i.type = 'radio'; i.name = 'quiz_subject'; i.value = s;
      l.appendChild(i); l.appendChild(el('span', '', s));
      tabs.appendChild(l);
    });
    tabs.addEventListener('change', function (e) { begun = false; start(e.target.value); });
    start(subject);
  }

  /* Only what is still below the screen is held back, so nothing on show ever
     blinks, and a browser that asks for less motion gets none. */
  if (!window.IntersectionObserver || calm) return;
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('in'); seen.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  [].forEach.call(document.querySelectorAll('main > section:not(.hero) > .wrap'), function (el) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('ease-in'); seen.observe(el); }
  });
})();
