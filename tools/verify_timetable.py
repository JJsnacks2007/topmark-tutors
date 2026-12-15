#!/usr/bin/env python3
"""Prove that data/timetable.json plus tools/build_timetable.py still reproduce
the pages exactly as they are published.

Run this before trusting the renderer and again after changing either file. It
compares three things against the HTML in the repository:

  1. the timetable page's block, with the state picker
  2. the SACE page's block, fixed to Adelaide
  3. every "when" line: the seven summaries on the SACE page and the two
     columns on each subject page

A mismatch means the renderer and the published page disagree. Until you know
which one is wrong, the published page is right: it is what families are
reading. Nothing here writes to a page; it only reports.
"""
import json
import re
import sys
import difflib

sys.path.insert(0, '/home/claude/repo/tools')
import build_timetable as tt

REPO = '/home/claude/repo'
SHORT = {1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun'}

# The cards say "Maths Methods"; SACE, and so timetable.json, says
# "Mathematical Methods". data/sace2027.json carries both.
SACE_DATA = json.load(open(f'{REPO}/data/sace2027.json', encoding='utf-8'))
FORMAL = {s['name']: s['timetable_name'] for s in SACE_DATA['subjects']}
PAGE_OF = {s['name']: f'sace-{s["slug"]}.html' for s in SACE_DATA['subjects']}

problems = []
checked = 0


def live_block(page):
    s = open(f'{REPO}/{page}', encoding='utf-8').read()
    i = s.index('<div class="tt"')
    j = s.index('\n      </div>', i) + len('\n      </div>')
    return s[i:j]


def compare(what, live, made):
    global checked
    checked += 1
    if live == made:
        print(f'  ok   {what} ({len(live):,} bytes)')
        return
    problems.append(what)
    print(f'  FAIL {what}: live {len(live):,} bytes, rendered {len(made):,}')
    d = list(difflib.unified_diff(live.splitlines(), made.splitlines(),
                                  'published', 'rendered', lineterm='', n=1))
    print('\n'.join('       ' + x for x in d[:24]))


def main():
    classes = tt.load()
    sace = [c for c in classes if c['course'] == 'SACE']

    print('the blocks:')
    compare('timetable.html', live_block('timetable.html'), tt.block(classes, True))
    compare('sace.html', live_block('sace.html'), tt.block(sace, False))

    # --- the seven summaries on the SACE page
    print('the summaries on sace.html:')
    s = open(f'{REPO}/sace.html', encoding='utf-8').read()
    for m in re.finditer(r'<a class="subj" href="sace-[a-z-]+\.html">\s*<h3>(.*?)</h3>'
                         r'.*?<div class="subj-when">(.*?)</div>\s*</a>', s, re.S):
        subject, when = m.group(1).strip(), m.group(2)
        formal = FORMAL.get(subject, subject)
        made = []
        for yr in ('Year 11', 'Year 12'):
            mine = sorted([c for c in sace if c['subject'] == formal and c['year'] == yr],
                          key=lambda c: (c['day'], c['start']))
            times = ' &middot; '.join(f'{SHORT[c["day"]]} {tt.clock(c["start"])}'
                                      for c in mine)
            made.append(f'<div><b>{yr}</b><span>{times}</span></div>')
        for want, got in zip(made, re.findall(r'<div><b>Year \d+</b>.*?</div>', when)):
            compare(f'{subject} summary', got, want)

    # --- the two columns on each subject page
    print('the columns on each subject page:')
    for m in re.finditer(r'<a class="subj" href="(sace-[a-z-]+\.html)">\s*<h3>(.*?)</h3>',
                         s, re.S):
        page, subject = m.group(1), m.group(2).strip()
        formal = FORMAL.get(subject, subject)
        if PAGE_OF.get(subject, page) != page:
            problems.append(f'{subject}: card links to {page}, data says '
                            f'{PAGE_OF[subject]}')
            print(f'  FAIL {subject}: card links to {page}, '
                  f'data says {PAGE_OF[subject]}')
        p = open(f'{REPO}/{page}', encoding='utf-8').read()
        for yr in ('Year 11', 'Year 12'):
            col = re.search(r'<p class="yr">' + yr + r'</p>\s*<ul>(.*?)</ul>', p, re.S)
            if not col:
                problems.append(f'{page}: no {yr} column')
                print(f'  FAIL {page}: no {yr} column')
                continue
            mine = sorted([c for c in sace if c['subject'] == formal and c['year'] == yr],
                          key=lambda c: (c['day'], c['start']))
            # the published column opens with a newline and closes with the
            # indent before </ul>; render it the same way rather than
            # comparing something the page does not actually contain
            made = '\n' + ''.join(
                f'            <li>{tt.DAY_NAMES[c["day"]]} {tt.clock(c["start"])} '
                f'&ndash; {tt.clock(c["end"])}<small>{c["kind"]}</small></li>\n'
                for c in mine) + '          '
            compare(f'{page} {yr}', col.group(1), made)

    print()
    if problems:
        print(f'{len(problems)} of {checked} checks FAILED:')
        for p in problems:
            print(f'  - {p}')
        sys.exit(1)
    print(f'all {checked} checks pass: the data and the renderer reproduce every '
          f'published timetable exactly')


if __name__ == '__main__':
    main()
