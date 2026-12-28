#!/usr/bin/env python3
"""Write a small forwarding page for every old address that has moved.

GitHub Pages has no redirect rules, so each old address is a page that forwards
at once. Search engines treat an instant forward as a permanent redirect.
To add one, add a line to MOVED and run this. With --check it writes nothing
and fails if a forwarding page is out of date or its destination is missing.
"""
import html
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://topmarktutors.com.au'
MOVED = {
    'about.html': '/#about',
    'enquire.html': '/contact.html',
    'booking.html': '/free-trial.html',
    'mentorship.html': '/sace.html',
    'programs.html': '/#programs',
    'subject-mastery.html': '/sace.html',
    'subjects.html': '/#subjects',
    'programs/medicine-entry.html': '/ucat.html',
    'programs/year-11-12.html': '/sace.html',
    'resources/free-practice-papers.html': '/resources.html',
    'resources/study-tips.html': '/resources.html',
    'resources/ucat-guide.html': '/blog-what-is-ucat.html',
    'terms.html': '/privacy.html',
    'tutors/ahmed-aly.html': '/#about',
    'tutors/ali-alebadi.html': '/#about',
    'workshop.html': '/ucat.html',
    # Deleted 28 November 2026; Google still listed them as missing a month later.
    'downloads.html': '/resources.html',
    'starter-kit.html': '/resources.html',
    'ucat-pack.html': '/resources.html',
    'ucat-decision-making.html': '/blog-what-is-ucat.html',
    'ucat-quantitative-reasoning.html': '/blog-what-is-ucat.html',
    'ucat-situational-judgement.html': '/blog-what-is-ucat.html',
    'ucat-timing-blueprint.html': '/blog-what-is-ucat.html',
    'ucat-verbal-reasoning.html': '/blog-what-is-ucat.html',
    # These folders exist only for the pages above. Without an index, the bare
    # folder address could stop working, /resources in particular.
    'programs/index.html': '/#programs',
    'resources/index.html': '/resources.html',
    'tutors/index.html': '/#about',
}
PAGE = '''<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- forwarding page: tools/build_redirects.py -->
<title>This page has moved | TopMark Tutors</title>
<link rel="canonical" href="{full}">
<meta http-equiv="refresh" content="0; url={to}">
</head>
<body>
<p>This page has moved. <a href="{to}">Continue to TopMark Tutors</a>.</p>
</body>
</html>
'''


def read(f):
    path = os.path.join(REPO, f)
    return open(path, encoding='utf-8').read() if os.path.exists(path) else None


def main():
    check, problems = '--check' in sys.argv, []
    for old, to in MOVED.items():
        path, _, anchor = to.lstrip('/').partition('#')
        target = read(path or 'index.html')
        if (path or 'index.html') in MOVED or target is None:
            problems.append(f'{old}: {to} is not a page on the site')
        elif anchor and not re.search(rf'\sid="{re.escape(anchor)}"', target):
            problems.append(f'{old}: {to} has no such section')
        page = PAGE.format(full=html.escape(SITE + to.split('#')[0]), to=html.escape(to))
        if read(old) != page:
            if check:
                problems.append(f'{old}: out of date, run tools/build_redirects.py')
            else:
                os.makedirs(os.path.dirname(os.path.join(REPO, old)) or REPO, exist_ok=True)
                open(os.path.join(REPO, old), 'w', encoding='utf-8').write(page)
    print('\n'.join(problems) or f'{len(MOVED)} forwarding pages, all good')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
