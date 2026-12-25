#!/usr/bin/env python3
"""Write each page's structured data, and llms.txt, from what the site already says.

Questions come from the page's own FAQ, prices from data/sace2027.json and tutors
from data/timetable.json, so nothing here can claim something a visitor cannot see.
Run it after changing an FAQ, a price or a tutor. Running it twice changes nothing.
With --check it writes nothing and fails if a page is out of date.
"""
import html
import json
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://topmarktutors.com.au/'
ORG = {'@id': SITE + '#organization'}
CHECK = '--check' in sys.argv
BLOCK = re.compile(r'<!-- structured data: tools/build_seo.py -->.*?<!-- /structured data -->\n', re.S)
stale = []


def read(f):
    return open(os.path.join(REPO, f), encoding='utf-8').read()


def write(f, new):
    path = os.path.join(REPO, f)
    old = read(f) if os.path.exists(path) else None
    if old == new:
        return
    stale.append(f)
    if not CHECK:
        open(path, 'w', encoding='utf-8').write(new)


def text(fragment):
    t = html.unescape(re.sub(r'<[^>]+>', ' ', fragment))
    return re.sub(r'\s+([.,;:?!])', r'\1', re.sub(r'\s+', ' ', t)).strip()


def meta(s, pattern):
    return html.unescape(re.search(pattern, s, re.S).group(1)).strip()


DATA = json.loads(read('data/sace2027.json'))
CLASSES = json.loads(read('data/timetable.json'))['classes']
TUTORS = {
    'Ahmed': {'@type': 'Person', '@id': SITE + '#ahmed-aly', 'name': 'Ahmed Aly', 'jobTitle': 'Co-founder and tutor',
              'description': 'Studies Medicine at Flinders. Teaches Biology, Physics, Maths and UCAT.'},
    'Ali': {'@type': 'Person', '@id': SITE + '#ali-alebadi', 'name': 'Ali Alebadi', 'jobTitle': 'Co-founder and tutor',
            'description': 'Studies Medicine at Flinders. Teaches Physics, Chemistry and Maths.'},
    'Haseef': {'@type': 'Person', '@id': SITE + '#haseef', 'name': 'Haseef', 'jobTitle': 'Tutor',
               'description': 'UCAT and Biology specialist, UCAT 3210 (sat in 2024). Teaches the UCAT course and SACE Biology.'},
}


# Articles first published after the original three.
PUBLISHED = {'blog-sace-exams-2027.html': '2026-12-21'}


def organisation():
    return {
        '@type': ['EducationalOrganization', 'LocalBusiness'], **ORG, 'name': 'TopMark Tutors', 'url': SITE,
        'logo': SITE + 'assets/images/favicon-512.png', 'image': SITE + 'assets/images/og-topmark.png',
        'description': 'Adelaide tutoring for SACE and UCAT, taught live online by medical students.',
        'telephone': '+61450113766', 'email': 'topmarktutors99@gmail.com', 'taxID': '22 496 847 034',
        'address': {'@type': 'PostalAddress', 'addressLocality': 'Adelaide', 'addressRegion': 'SA', 'addressCountry': 'AU'},
        'hasMap': 'https://www.google.com/maps?cid=11884785223726092843', 'sameAs': ['https://www.google.com/maps?cid=11884785223726092843'],
        'areaServed': [{'@type': 'City', 'name': 'Adelaide'}, {'@type': 'State', 'name': 'South Australia'}, {'@type': 'Country', 'name': 'Australia'}],
        'knowsAbout': ['SACE', 'ATAR', 'UCAT ANZ'] + [x['timetable_name'] for x in DATA['subjects']],
        'founder': [TUTORS['Ahmed'], TUTORS['Ali']], 'employee': [TUTORS['Haseef']],
    }


def course(url, name, desc, offers, start, tutors):
    instance = {'@type': 'CourseInstance', 'courseMode': 'Online', 'courseWorkload': 'PT2H', 'startDate': start}
    if tutors:
        instance['instructor'] = [{'@type': 'Person', 'name': TUTORS[t]['name'], '@id': TUTORS[t]['@id']} for t in tutors]
    return {'@type': 'Course', 'name': name, 'description': desc, 'url': url, 'provider': {**ORG, '@type': 'EducationalOrganization', 'name': 'TopMark Tutors', 'url': SITE},
            'offers': [{'@type': 'Offer', 'category': 'Subscription', 'name': n, 'price': p, 'priceCurrency': 'AUD', 'description': d, 'url': url} for n, p, d in offers],
            'hasCourseInstance': instance}


def sace_offers():
    return [(f"{pl['name']}, {yr}", price, 'Per subject, per week') for pl in DATA['plans'] for yr, price in pl['per_week'].items()]


def subject_tutors(name):
    return sorted({c['tutor'] for c in CLASSES if c['subject'] == name and c['tutor']})


def faq(s):
    pairs = [(text(q), text(a)) for q, a in re.findall(r'<details[^>]*>\s*<summary[^>]*>(.*?)</summary>(.*?)</details>', s, re.S)]
    if not pairs:
        return []
    return [{'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in pairs]}]


def course_list(urls):
    """The carousel Google draws from a page that lists courses.

    Every subject page already carries its own Course block, but Google only
    draws the course list rich result from a summary page that points at three
    or more of them with an ItemList. Without this the markup is valid and
    invisible. The SACE page is that summary page: it is the one that links to
    all seven subjects.

    Each ListItem carries only a position and a url, which is the documented
    shape: Google follows the url and reads the Course block on the page it
    lands on, so the names and prices live in one place instead of two that
    can disagree.
    """
    assert len(urls) >= 3, f'a course list needs three or more courses, got {len(urls)}'
    return {'@type': 'ItemList', 'itemListElement':
            [{'@type': 'ListItem', 'position': i + 1, 'url': u} for i, u in enumerate(urls)]}


def crumbs(*items):
    items = [('Home', SITE)] + list(items)
    return {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(items)]}


def graph(f, s):
    url = SITE if f == 'index.html' else SITE + f
    desc = meta(s, r'<meta name="description" content="(.*?)"')
    h1 = text(re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S).group(1))
    if f == 'index.html':
        return [organisation(), {'@type': 'WebSite', '@id': SITE + '#website', 'name': 'TopMark Tutors', 'url': SITE, 'inLanguage': 'en-AU', 'publisher': ORG}] + faq(s)
    if f == 'sace.html':
        subjects = [SITE + f"sace-{x['slug']}.html" for x in DATA['subjects']]
        for u in subjects:
            assert os.path.exists(os.path.join(REPO, u[len(SITE):])), f'course list points at a missing page: {u}'
        return [course(url, 'SACE Course 2027, Year 11 and Year 12', desc, sace_offers(), DATA['dates']['head_start_from'], []),
                course_list(subjects), crumbs(('SACE Course', url))] + faq(s)
    for x in DATA['subjects']:
        if f == f"sace-{x['slug']}.html":
            n = x['timetable_name']
            return [course(url, f'SACE {n}, Year 11 and Year 12', desc, sace_offers(), DATA['dates']['head_start_from'], subject_tutors(n)),
                    crumbs(('SACE Course', SITE + 'sace.html'), (n, url))] + faq(s)
    if f == 'ucat.html':
        offers = [('Lecture class', 35, 'Per class'), ('Lecture and workshop', 75, 'Per week')]
        for _, p, _ in offers:
            assert f'${p}' in s, f'ucat.html no longer shows ${p}'
        return [course(url, 'UCAT Online Course', desc, offers, '2026-12-05', subject_tutors('UCAT') or ['Haseef']), crumbs(('UCAT Course', url))] + faq(s)
    if f == 'private-tutoring.html':
        return [{'@type': 'Service', 'name': 'Private one on one tutoring', 'serviceType': 'Tutoring', 'description': desc, 'url': url, 'provider': ORG,
                 'areaServed': {'@type': 'City', 'name': 'Adelaide'}, 'offers': {'@type': 'Offer', 'priceCurrency': 'AUD',
                 'priceSpecification': {'@type': 'UnitPriceSpecification', 'minPrice': 80, 'priceCurrency': 'AUD', 'unitText': 'hour'}}}, crumbs(('Private Tutoring', url))] + faq(s)
    if f == 'maths-tutoring-adelaide.html':
        assert f"${DATA['plans'][0]['per_week']['Year 11']} a week" in s, 'maths page price is out of date'
        return [{'@type': 'Service', 'name': 'Maths tutoring in Adelaide', 'serviceType': 'Maths tutoring', 'description': desc, 'url': url, 'provider': ORG,
                 'areaServed': {'@type': 'City', 'name': 'Adelaide'}}, crumbs(('Maths Tutoring', url))] + faq(s)
    if f == 'contact.html':
        return [{'@type': 'ContactPage', 'name': h1, 'url': url, 'about': ORG}, crumbs(('Contact', url))]
    if f in ('zh.html', 'hi.html', 'ar.html'):  # tools/build_lang_pages.py
        return [{'@type': 'WebPage', 'name': meta(s, r'<title>(.*?)</title>'), 'description': desc, 'url': url, 'about': ORG,
                 'inLanguage': re.search(r'<html lang="([^"]+)"', s).group(1)}] + faq(s)
    if f == 'reviews.html':  # no star markup: Google ignores ratings a business marks up about itself
        return [crumbs(('Reviews', url))]
    if f == 'blog.html':
        return [crumbs(('Guides', url))]
    if f.startswith('blog-'):
        return [{'@type': 'Article', 'headline': h1, 'description': desc, 'url': url, 'mainEntityOfPage': url, 'image': meta(s, r'<meta property="og:image" content="(.*?)"'),
                 'datePublished': PUBLISHED.get(f, '2026-07-28'), 'dateModified': meta(s, r'<time datetime="(.*?)"'), 'inLanguage': 'en-AU',
                 'author': {'@type': 'Organization', 'name': 'TopMark Tutors', 'url': SITE}, 'publisher': {'@type': 'Organization', 'name': 'TopMark Tutors', 'url': SITE}},
                crumbs(('Guides', SITE + 'blog.html'), (h1, url))] + faq(s)
    return None


def llms():
    def line(f, label):
        return f"- [{label}]({SITE}{f}): {meta(read(f), r'<meta name=.description. content=.(.*?).>')}"
    subj = '\n'.join(line(f"sace-{x['slug']}.html", f"SACE {x['timetable_name']}") for x in DATA['subjects'])
    return f"""# TopMark Tutors

> TopMark Tutors is an Adelaide tutoring business for SACE (Year 11 and 12) and the UCAT. Classes are live online and taught by tutors who recently sat the same exams, including Flinders medical students.

The first week of SACE and UCAT classes is free, with no card needed. SACE classes cost from ${DATA['plans'][0]['per_week']['Year 11']} a week per subject, UCAT lectures are $35 a class, and one on one tutoring starts from $80 an hour. All 34 of TopMark's Year 12 students across 2025 and 2026 finished above a 90 ATAR, two years in a row; the highest was 99.95.

## Tutors
- Ahmed Aly, co-founder: {TUTORS['Ahmed']['description']}
- Ali Alebadi, co-founder: {TUTORS['Ali']['description']}
- Haseef: {TUTORS['Haseef']['description']}

## Courses
{line('sace.html', 'SACE Course')}
{line('ucat.html', 'UCAT Course')}
{line('private-tutoring.html', 'Private tutoring')}
{line('maths-tutoring-adelaide.html', 'Maths tutoring')}
{line('timetable.html', '2027 timetable')}
{line('reviews.html', 'Reviews')}

## SACE subjects
{subj}

## Guides and free resources
{line('blog-sace-exams-2027.html', 'SACE exams 2027')}
{line('blog-what-is-atar-and-sace.html', 'What is the ATAR and SACE?')}
{line('blog-what-is-ucat.html', 'What is the UCAT?')}
{line('blog-choose-tutor-adelaide.html', 'How to choose a tutor in Adelaide')}
{line('resources.html', 'Free SACE and UCAT resources')}

Contact: topmarktutors99@gmail.com, 0450 113 766. ABN 22 496 847 034.
"""


for f in sorted(x for x in os.listdir(REPO) if x.endswith('.html') and not x.startswith('google')
                and '<!-- forwarding page' not in read(x)):  # google*.html proves ownership to Search Console
    s = read(f)
    g = graph(f, s) if 'noindex' not in s[:s.index('</head>')] else None
    bare = BLOCK.sub('', s)
    if g:
        data = json.dumps({'@context': 'https://schema.org', '@graph': g}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
        bare = bare.replace('</head>', f'<!-- structured data: tools/build_seo.py -->\n<script type="application/ld+json">{data}</script>\n<!-- /structured data -->\n</head>', 1)
    write(f, bare)
write('llms.txt', llms())
print(('out of date: ' if CHECK else 'updated: ') + (', '.join(stale) or 'nothing'))
sys.exit(1 if CHECK and stale else 0)
