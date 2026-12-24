#!/usr/bin/env python3
"""Write the class times and prices the homepage week planner reads.

They come from data/timetable.json and data/sace2027.json, and go into the
<script data-week> block in index.html. Run after changing either file.

    python3 tools/build_week.py          write the block
    python3 tools/build_week.py --check  fail if it is out of date
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
read = lambda f: (ROOT / f).read_text('utf-8')
sace, times, ucat = json.loads(read('data/sace2027.json')), json.loads(read('data/timetable.json')), read('ucat.html')
slug = {s['timetable_name']: s['slug'] for s in sace['subjects']}
plans = {p['key']: p['per_week'] for p in sace['plans']}
UCAT = {'full': 75, 'lecture': 35}
for p in UCAT.values():
    assert f'${p}' in ucat, f'ucat.html no longer shows ${p}'


def row(c):
    kind = c['kind'] or ('Workshop' if 'Workshop' in c['subject'] else 'Lecture')
    group = re.search(r'group (\d)', c['subject'])
    return ['ucat' if c['course'] == 'UCAT' else slug[c['subject']], (c['year'] or '')[-2:], c['day'], c['start'], c['end'], kind, int(group[1]) if group else 0]


block = {
    'classes': [row(c) for c in times['classes']],
    'full': {y[-2:]: [b['each_per_week'][y] for b in sace['bundles']] for y in ('Year 11', 'Year 12')},
    'lecture': {y[-2:]: plans['lecture'][y] for y in ('Year 11', 'Year 12')},
    'ucat': UCAT,
}
page = read('index.html')
new, n = re.subn(r'(<script type="application/json" data-week>).*?(</script>)',
                 lambda m: m[1] + json.dumps(block, separators=(',', ':')) + m[2], page, flags=re.S)
assert n == 1, 'index.html has no data-week block'
stale = new != page
if stale and '--check' not in sys.argv:
    (ROOT / 'index.html').write_text(new, 'utf-8')
print(('out of date: ' if '--check' in sys.argv else 'written: ') + ('index.html' if stale else 'nothing'))
sys.exit(1 if stale and '--check' in sys.argv else 0)
