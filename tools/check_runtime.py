#!/usr/bin/env python3
"""Load every page in a real browser and look for what only shows up at run
time: JavaScript that throws, layouts that scroll sideways on a phone, and
the enquiry form refusing to complete.

Static checks cannot see any of this. Run it after any change to app.js, the
stylesheet, or the form.
"""
import asyncio
import contextlib
import glob
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.async_api import async_playwright

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = [320, 360, 390, 414, 768, 1024, 1280, 1440, 1600]
problems = []
BASE = None          # set by serve(): the pages are loaded over HTTP, not file://


@contextlib.contextmanager
def serve():
    """Serve the site over HTTP for the length of the run.

    This used to open the pages as file:// URLs, which quietly broke the
    Chinese, Hindi and Arabic pages: fetch() cannot read a file:// URL, so
    their translations never loaded, the pages fell back to English and the
    Arabic one reported 189px of sideways scrolling that does not exist. Three
    real-looking failures, none of them real, on pages that are fine. A test
    that cries wolf gets ignored, so it now serves the site the way the site
    is actually served.
    """
    global BASE

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=REPO, **kw)

        def log_message(self, *a):
            pass          # one line per request would bury the findings

    with socketserver.TCPServer(('127.0.0.1', 0), Quiet) as srv:
        BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()
        try:
            yield BASE
        finally:
            srv.shutdown()


async def sweep(b, name):
    pg = await b.new_page(viewport={'width': 1280, 'height': 900})
    pg.on('pageerror', lambda e: problems.append(f'{name}: JS error {e}'))
    pg.on('console', lambda m: problems.append(f'{name}: console error {m.text}')
          if m.type == 'error' and 'net::ERR' not in m.text
          and 'Failed to load resource' not in m.text else None)
    await pg.goto(BASE + name, wait_until='load')
    await pg.wait_for_timeout(250)
    for w in WIDTHS:
        await pg.set_viewport_size({'width': w, 'height': 900})
        await pg.wait_for_timeout(60)
        over = await pg.evaluate(
            '() => {const d=document.documentElement;'
            'return d.scrollWidth-d.clientWidth>1 ? d.scrollWidth-d.clientWidth : 0}')
        if over:
            problems.append(f'{name} at {w}px: scrolls sideways by {over}px')
    await pg.close()


async def form_flow(b, name):
    """Drive the enquiry form to the end and make sure it would send."""
    pg = await b.new_page(viewport={'width': 1280, 'height': 1000})
    sent = []

    async def intercept(route):
        try:
            sent.append(json.loads(route.request.post_data or '{}'))
        except Exception:
            sent.append({'raw': route.request.post_data})
        await route.fulfill(status=200, content_type='application/json',
                            body='{"ok":true,"message":"test"}')

    await pg.route('**/script.google.com/**', intercept)
    pg.on('pageerror', lambda e: problems.append(f'{name} form: JS error {e}'))
    await pg.goto(BASE + name, wait_until='load')
    await pg.wait_for_timeout(300)

    async def pick(n, v):
        await pg.evaluate(
            f'''() => {{const e=document.querySelector('#enquiryForm [name="{n}"][value="{v}"]');
                if(e){{e.checked=true;e.dispatchEvent(new Event('change',{{bubbles:true}}));}}}}''')
        await pg.wait_for_timeout(140)

    await pick('product', 'UCAT Course')
    await pick('enquiry_type', 'Free first class')
    await pg.evaluate(
        """() => {const br=[...document.querySelectorAll('#enquiryForm .branch')]
             .filter(b=>!b.hidden).find(b=>b.querySelector('[name=classes]'));
           const e=br&&br.querySelector('[name=classes]');
           if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));}}""")
    await pg.wait_for_timeout(140)
    await pick('completed_by', 'Parent or guardian')
    for k, v in (('student_name', 'Check Student'),
                 ('student_email', 'check@example.com'),
                 ('year_level', 'Year 11')):
        await pg.evaluate(
            f'''() => {{const e=document.querySelector('#enquiryForm [name={k}]');
                if(e){{e.value={json.dumps(v)};
                e.dispatchEvent(new Event('input',{{bubbles:true}}));
                e.dispatchEvent(new Event('change',{{bubbles:true}}));}}}}''')
    await pg.wait_for_timeout(250)
    await pg.evaluate("() => document.querySelector('#enquiryForm').requestSubmit()")
    await pg.wait_for_timeout(600)

    if len(sent) != 1:
        problems.append(f'{name} form: expected one request, got {len(sent)}')
    else:
        p = sent[0]
        if p.get('studentEmail') != 'check@example.com':
            problems.append(f'{name} form: student email not sent '
                            f'({p.get("studentEmail")!r})')
        if not p.get('name'):
            problems.append(f'{name} form: the sheet would get a blank Name')
        if not p.get('eventId'):
            problems.append(f'{name} form: no Meta lead id, so the Pixel and '
                            f'the Conversions API will double-count')
    await pg.close()


async def main():
    names = sorted(os.path.relpath(p, REPO)
                   for p in glob.glob(f'{REPO}/**/*.html', recursive=True)
                   if '<!-- forwarding page' not in open(p, encoding='utf-8').read()
                   and not os.path.basename(p).startswith('google'))
    forms = [n for n in names
             if 'id="enquiryForm"' in open(f'{REPO}/{n}', encoding='utf-8').read()]
    with serve():
        async with async_playwright() as pw:
            b = await pw.chromium.launch()
            for n in names:
                await sweep(b, n)
            for n in forms:
                await form_flow(b, n)
            await b.close()

    print(f'{len(names)} pages swept at {len(WIDTHS)} widths; '
          f'the form driven to the end on {len(forms)} of them')
    if problems:
        print(f'\n{len(problems)} PROBLEMS:')
        for p in problems:
            print(f'  - {p}')
        sys.exit(1)
    print('  no JS errors, no sideways scrolling, every form completes and sends')


asyncio.run(main())
