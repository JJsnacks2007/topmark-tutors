#!/usr/bin/env python3
"""Render the timetable block from data/timetable.json.

This is the shared renderer. Two pages use it and they want different things:
the timetable page lets a visitor pick their state, because UCAT runs
nationally; the SACE page does not, because SACE is a South Australian
certificate and every student sitting it is on Adelaide time. The difference
is one attribute and one paragraph, so it is a flag rather than a second
renderer that can drift from this one.

Nothing here stores a UTC offset per class. The `datetime` attribute carries
one, but only as a fixed reference instant for the first week of the course;
the conversion a visitor actually sees is worked out in the browser from the
real zone rules, so it stays right across daylight saving.

This file was rebuilt on 15 December 2026 after the original was lost with an
ephemeral working directory. It is not trusted because it looks right: run
tools/verify_timetable.py, which renders both blocks and diffs them against
the pages as published. If that says anything other than identical, this file
is wrong and the pages are right.
"""
import json
from datetime import date, timedelta

DATA = '/home/claude/repo/data/timetable.json'

DAY_NAMES = {1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday',
             5: 'Friday', 6: 'Saturday', 7: 'Sunday'}

# The instant the `datetime` attribute is anchored to: the Monday of Head
# Start Week, when South Australia is on ACDT.
WEEK_ONE = date(2027, 1, 18)
OFFSET = '+10:30'


def clock(hhmm):
    """17:00 -> 5:00pm, 09:15 -> 9:15am. Minutes always shown."""
    h, m = (int(x) for x in hhmm.split(':'))
    ampm = 'am' if h < 12 else 'pm'
    h12 = h % 12 or 12
    return f'{h12}:{m:02d}{ampm}'


def track(c):
    if c['course'] == 'UCAT':
        return 'ucat'
    return 'y11' if c['year'] == 'Year 11' else 'y12'


def label(c):
    """Year and lecture-or-workshop, or just the course for UCAT."""
    bits = [b for b in (c.get('year'), c.get('kind')) if b]
    return ' &middot; '.join(bits) if bits else c['course']


def row(c):
    d = (WEEK_ONE + timedelta(days=c['day'] - 1)).isoformat()
    stamp = f'{d}T{c["start"]}:00{OFFSET}'
    return (
        f'            <li class="tt-row" data-track="{track(c)}">\n'
        f'              <span class="tt-time"><time data-day="{c["day"]}" '
        f'data-start="{c["start"]}" data-end="{c["end"]}" '
        f'datetime="{stamp}">{clock(c["start"])} &ndash; {clock(c["end"])}'
        f'</time></span>\n'
        f'              <span class="tt-what"><b>{c["subject"]}</b>'
        f'<small>{label(c)}</small></span>\n'
        f'              <span class="tt-who">{c["tutor"] or ""}</span>\n'
        f'            </li>\n'
    )


def controls(zone_picker):
    """The filter chips, then either the state picker or a fixed note.

    The UCAT chip only appears where UCAT classes do. Offering a filter that
    can only ever empty the list is worse than not offering it.
    """
    chips = ['all', 'y11', 'y12'] + (['ucat'] if zone_picker else [])
    names = {'all': 'Everything', 'y11': 'Year 11', 'y12': 'Year 12', 'ucat': 'UCAT'}
    out = ['        <div class="tt-controls">\n',
           '        <div class="tt-filters" role="group" aria-label="Show">\n']
    for i, k in enumerate(chips):
        on = ' is-on' if i == 0 else ''
        out.append(f'          <button type="button" class="tt-chip{on}" '
                   f'data-tt-filter="{k}">{names[k]}</button>\n')
    out.append('        </div>\n')

    if zone_picker:
        out.append('        <div class="tt-zone">\n'
                   '          <label for="ttZone">Show these times for</label>\n'
                   '          <select id="ttZone" class="tt-select" data-tt-zone>\n'
                   '            <option value="auto" selected>Where I am</option>\n')
        for zone, name in (('Australia/Adelaide', 'South Australia'),
                           ('Australia/Sydney', 'New South Wales / ACT'),
                           ('Australia/Melbourne', 'Victoria'),
                           ('Australia/Brisbane', 'Queensland'),
                           ('Australia/Hobart', 'Tasmania'),
                           ('Australia/Darwin', 'Northern Territory'),
                           ('Australia/Perth', 'Western Australia')):
            out.append(f'            <option value="{zone}">{name}</option>\n')
        out.append('          </select>\n'
                   '          <p class="tt-zone-note" data-tt-note>'
                   'All times below are Adelaide time.</p>\n'
                   '        </div>\n')
    else:
        out.append('        <div class="tt-zone">\n'
                   '          <p class="tt-zone-note">All times are Adelaide time.</p>\n'
                   '        </div>\n')
    out.append('        </div>\n')
    return ''.join(out)


def block(classes, zone_picker=True):
    """The whole .tt element, as it appears in a page."""
    classes = sorted(classes, key=lambda c: (c['day'], c['start'], c['subject'],
                                             c.get('year') or ''))
    tag = 'data-timetable' if zone_picker else 'data-tt-fixed'
    out = [f'<div class="tt" {tag}>\n', controls(zone_picker)]
    for day in sorted({c['day'] for c in classes}):
        out.append(f'        <div class="tt-day" data-tt-day="{day}">\n'
                   f'          <h3 class="tt-dayname">{DAY_NAMES[day]}</h3>\n'
                   f'          <ul class="tt-list">\n')
        for c in [x for x in classes if x['day'] == day]:
            out.append(row(c))
        out.append('          </ul>\n        </div>\n')
    out.append('      </div>')
    return ''.join(out)


def load():
    return json.load(open(DATA, encoding='utf-8'))['classes']


if __name__ == '__main__':
    cs = load()
    print(f'{len(cs)} classes: '
          f'{len([c for c in cs if c["course"] == "SACE"])} SACE, '
          f'{len([c for c in cs if c["course"] == "UCAT"])} UCAT')
    print(f'everything block: {len(block(cs, True)):,} bytes')
    print(f'SACE-only block:  '
          f'{len(block([c for c in cs if c["course"] == "SACE"], False)):,} bytes')
