# Tools

Three checks and one renderer. Run all three checks before deploying anything;
between them they catch what has actually gone wrong on this site before.

```
python3 tools/verify_timetable.py   # the data still reproduces the pages
python3 tools/audit_site.py         # links, assets, meta, prices, the form
python3 tools/check_runtime.py      # JS errors, sideways scrolling, form flows
```

Each exits non-zero on failure, so they can be chained:

```
python3 tools/verify_timetable.py && python3 tools/audit_site.py && python3 tools/check_runtime.py
```

`check_runtime.py` needs Playwright and a Chromium build.

## build_timetable.py

Renders the timetable block from `data/timetable.json`. Two pages use it: the
timetable page, which lets a visitor pick their state because UCAT runs
nationally, and the SACE page, which is fixed to Adelaide because SACE is a
South Australian certificate. One flag, not two renderers.

It was rebuilt on 15 December 2026 after the original was lost with an
ephemeral working directory, and it is trusted only because
`verify_timetable.py` proves it reproduces both published blocks byte for
byte, along with all fourteen subject summaries and columns. **If you change
the renderer and the verifier starts failing, the published page is right
until you can show otherwise** — it is what families are reading.

## What the checks will not tell you

- Whether a price is the price you meant to charge. They check that the page
  and the data agree and that the full-year totals multiply out at 37 weeks;
  they cannot know you meant $89 rather than $79.
- Whether the Apps Script is deployed. The site posting to the right URL is
  checked here; what that URL does is not.
- Whether a tutor is actually free at that hour.

## Changing a class time

Edit `data/timetable.json`, then regenerate the block and paste it into the
page, then run `verify_timetable.py` — it should pass again with the new
times. Do not edit the time in the HTML: the same class appears in the
timetable page, the SACE page, the subject summary and the subject page, and
hand-editing reliably updates three of those four.

## build_i18n.py

Packs `data/i18n/phrases.json` into the Chinese, Hindi and Arabic files the language
button loads. Change English wording on a page and that line shows in English in
the other languages until it is translated there: the steps are at the top of the
script.

## build_lang_pages.py

Builds `zh.html`, `hi.html` and `ar.html`, the pages search engines find in those
languages. Run it after changing the homepage course, how it works or comparison
sections, or `ucat.html`'s menu or footer, then run `build_seo.py`.
