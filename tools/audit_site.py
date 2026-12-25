#!/usr/bin/env python3
"""Audit the whole site for the things that break quietly.

Not a style checker. Everything in here is something that either shows a
visitor a broken page, loses an enquiry, or sends a search engine the wrong
way. It reads the repository, which is what gets served, and reports in two
groups: BROKEN for things that are wrong now, and WATCH for things that are
not wrong but will bite if nobody knows about them.
"""
import json
import os
import re
import sys
from collections import Counter, defaultdict

REPO = '/home/claude/repo'
broken, watch = [], []


def pages():
    # google*.html only proves ownership to Search Console; it is not a page
    # forwarding pages have their own check, tools/build_redirects.py --check
    #
    # Walks subfolders too. It used to read the top level only, so the ten
    # pages under tutors/, programs/ and resources/ were never checked by
    # anything -- which is exactly where a new page goes.
    import glob
    found = [os.path.relpath(p, REPO)
             for p in glob.glob(os.path.join(REPO, '**', '*.html'), recursive=True)]
    return sorted(f for f in found
                  if not os.path.basename(f).startswith('google')
                  and '<!-- forwarding page' not in read(f))


def read(f):
    return open(os.path.join(REPO, f), encoding='utf-8').read()


# ------------------------------------------------------------------ links
def check_links():
    have = set(os.listdir(REPO))
    anchors = {}
    for p in pages():
        s = read(p)
        anchors[p] = set(re.findall(r'\sid="([^"]+)"', s))

    for p in pages():
        s = read(p)
        for href in re.findall(r'href="([^"]+)"', s):
            if href.startswith(('http', 'mailto:', 'tel:', 'data:', '//')):
                continue
            target, _, frag = href.partition('#')
            target = target.split('?')[0].lstrip('/')   # ?v= is cache-busting
            if not target:                      # same-page anchor
                if frag and frag not in anchors[p] and frag != 'main':
                    broken.append(f'{p}: #{frag} does not exist on the page')
                continue
            path = os.path.join(REPO, target)
            if not os.path.exists(path):
                broken.append(f'{p}: links to {target}, which is not in the repo')
            elif frag and target in anchors and frag not in anchors[target]:
                broken.append(f'{p}: links to {target}#{frag}, no such anchor')


def check_assets():
    for p in pages():
        s = read(p)
        for attr in ('src', 'href'):
            for u in re.findall(attr + r'="(assets/[^"]+|/assets/[^"]+)"', s):
                f = u.split('?')[0].lstrip('/')
                if not os.path.exists(os.path.join(REPO, f)):
                    broken.append(f'{p}: {attr}="{u}" is missing from the repo')


# ------------------------------------------------- the things HTML gets wrong
def check_duplicate_ids():
    for p in pages():
        s = read(p)
        ids = re.findall(r'\sid="([^"]+)"', s)
        dupes = [k for k, n in Counter(ids).items() if n > 1]
        for d in dupes:
            broken.append(f'{p}: id="{d}" appears {ids.count(d)} times '
                          f'(anchors and labels will pick the first)')


def check_alt_and_labels():
    for p in pages():
        s = read(p)
        for img in re.findall(r'<img\b[^>]*>', s):
            if 'alt=' not in img:
                src = (re.search(r'src="([^"]*)"', img) or [None, '?'])[1]
                broken.append(f'{p}: <img src="{src}"> has no alt attribute')
        # every input that takes typing should have a label or aria-label
        for inp in re.findall(r'<input\b[^>]*>', s):
            t = (re.search(r'type="([^"]*)"', inp) or [None, 'text'])[1]
            if t in ('hidden', 'radio', 'checkbox', 'submit'):
                continue
            ident = (re.search(r'\sid="([^"]*)"', inp) or [None, ''])[1]
            if 'aria-label' in inp:
                continue
            if not ident or f'for="{ident}"' not in s:
                name = (re.search(r'name="([^"]*)"', inp) or [None, '?'])[1]
                if name != 'website':          # the honeypot is meant to be hidden
                    broken.append(f'{p}: input name="{name}" has no label')


def check_meta():
    for p in pages():
        if p == '404.html':
            continue
        s = read(p)
        # a noindex page is not going into search, so a description and a
        # canonical buy it nothing; flagging them is noise
        indexed = 'noindex' not in s
        if '<title>' not in s:
            broken.append(f'{p}: no <title>')
        if indexed and 'name="description"' not in s:
            broken.append(f'{p}: no meta description')
        can = re.search(r'<link rel="canonical" href="([^"]+)"', s)
        if indexed and not can:
            broken.append(f'{p}: no canonical link')
        elif can and not can.group(1).endswith(p) and not (p == 'index.html'
                                                   and can.group(1).rstrip('/').endswith('.au')):
            broken.append(f'{p}: canonical points at {can.group(1)}')
        if 'noindex' in s:
            watch.append(f'{p}: carries a noindex, so it will not be in search')


def check_sitemap():
    sm = os.path.join(REPO, 'sitemap.xml')
    if not os.path.exists(sm):
        broken.append('no sitemap.xml')
        return
    s = open(sm, encoding='utf-8').read()
    listed = set()
    for u in re.findall(r'<loc>([^<]+)</loc>', s):
        tail = u.rstrip('/').rsplit('/', 1)[-1]
        # https://topmarktutors.com.au/ is the home page, not a missing file
        listed.add('index.html' if not tail.endswith('.html') else tail)
    public = {p for p in pages()
              if p != '404.html' and 'noindex' not in read(p)}
    for p in sorted(public - listed):
        watch.append(f'sitemap.xml does not list {p}')
    for p in sorted(listed - public - {'index.html'}):
        if not os.path.exists(os.path.join(REPO, p)):
            broken.append(f'sitemap.xml lists {p}, which does not exist')


# -------------------------------------------------------- assets and caching
def check_versions():
    seen = defaultdict(set)
    for p in pages():
        s = read(p)
        for asset in ('topmark.css', 'app.js'):
            for v in re.findall(re.escape(asset) + r'\?v=(\d+)', s):
                seen[asset].add(v)
        if 'app.js' in s and 'app.js?v=' not in s:
            broken.append(f'{p}: loads app.js with no ?v=, so a stale copy '
                          f'can be cached for ever')
    for asset, versions in seen.items():
        if len(versions) > 1:
            broken.append(f'{asset} is requested at {len(versions)} different '
                          f'versions across the site: {sorted(versions)}')


# --------------------------------------------------- the money and the dates
def check_prices():
    d = json.load(open(f'{REPO}/data/sace2027.json', encoding='utf-8'))
    s = read('sace.html')
    weeks = d['weeks_paid_full_year']
    for b in d['bundles']:
        for yr, key in (('Year 11', '11'), ('Year 12', '12')):
            each = b['each_per_week'][yr]
            total = each * b['subjects'] * weeks
            if f'${total:,}' not in s and f'${total}' not in s:
                watch.append(f'sace.html: no full-year total ${total:,} for '
                             f'{b["subjects"]} subjects, {yr}')
    lec = {y: p for p in d['plans'] if p['key'] == 'lecture'
           for y, p2 in [(None, None)] for y in p['per_week']}
    for plan in d['plans']:
        for yr, amount in plan['per_week'].items():
            if f'${amount}' not in s:
                broken.append(f'sace.html: the {plan["name"]} price ${amount} '
                              f'for {yr} is not on the page')


def check_dates():
    d = json.load(open(f'{REPO}/data/sace2027.json', encoding='utf-8'))
    for p in ('sace.html', 'timetable.html', 'index.html'):
        s = read(p)
        if '30 January' in s:
            broken.append(f'{p}: still says 30 January, the old start date')
    if '18' not in read('timetable.html') or 'January' not in read('timetable.html'):
        watch.append('timetable.html: no January date in the banner')


# ------------------------------------------------------------- the form
def check_form():
    endpoints = set()
    for p in pages():
        s = read(p)
        if 'id="enquiryForm"' not in s:
            continue
        if s.count('id="enquiryForm"') > 1:
            broken.append(f'{p}: two elements with id="enquiryForm"')
        a = re.search(r'<form id="enquiryForm"[^>]*action="([^"]+)"', s)
        if not a:
            broken.append(f'{p}: the enquiry form has no action')
        else:
            endpoints.add(a.group(1))
        for field in ('student_name', 'student_email', 'parent_name',
                      'parent_email', 'year_level', 'completed_by'):
            if f'name="{field}"' not in s:
                broken.append(f'{p}: the form is missing {field}')
        preset = re.search(r'data-preset="([^"]+)"', s)
        if preset:
            want = preset.group(1)
            if f'value="{want}"' not in s:
                broken.append(f'{p}: data-preset="{want}" matches no product option')
    if len(endpoints) > 1:
        broken.append(f'the enquiry form posts to {len(endpoints)} different '
                      f'endpoints: {sorted(endpoints)}')


def check_calendly():
    links = set()
    for p in pages():
        links |= set(re.findall(r'https://calendly\.com/[^"\s]+', read(p)))
    dead = [l for l in links if l.rstrip('/').endswith('topmarktutors99')
            or '30min' in l or 'ucat-onboarding-call' in l]
    for l in dead:
        broken.append(f'a dead or generic Calendly link is still on the site: {l}')
    if len(links) > 1:
        watch.append(f'{len(links)} different Calendly links in use: {sorted(links)}')


# ------------------------------------------------------------------- report
def main():
    check_links()
    check_assets()
    check_duplicate_ids()
    check_alt_and_labels()
    check_meta()
    check_sitemap()
    check_versions()
    check_prices()
    check_dates()
    check_form()
    check_calendly()

    print(f'audited {len(pages())} pages\n')
    if broken:
        print(f'BROKEN ({len(broken)}):')
        for b in broken:
            print(f'  - {b}')
    else:
        print('BROKEN: none')
    print()
    if watch:
        print(f'WATCH ({len(watch)}):')
        for w in watch:
            print(f'  - {w}')
    else:
        print('WATCH: none')
    sys.exit(1 if broken else 0)


if __name__ == '__main__':
    main()
