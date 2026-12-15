# Source data

These two files are the source of truth for the numbers on the site. Change
them here first and rebuild the pages from them; do not retype a price or a
class time into an HTML file by hand.

- **`timetable.json`** — every class: course, day, start, end, subject, year
  level, whether it is the lecture or the workshop, and the tutor. A `tutor`
  of `null` means the class is real but not yet staffed, and the page leaves
  the name blank rather than inventing one. Times are Adelaide and nothing
  stores an offset: the page works the offset out per class so it stays right
  across daylight saving.
- **`sace2027.json`** — the 2027 SACE plans, the bundle prices, the full-year
  totals and the dates. The full-year figures are not typed in; they are
  `each_per_week x subjects x weeks_paid_full_year`, and the build checks they
  still reconcile before it writes a page. Twenty prices that have to agree
  with each other is exactly the situation where the one that gets retyped
  wrong is the one a parent screenshots.

## Why they live in the repository

They used to live only in the working directory of a Claude session. That
directory is ephemeral, and on 15 December 2026 it went away with them in it.
Both files were rebuilt from the published pages and checked back against
them — 31 classes round-trip exactly, and all eight bundle prices and ten
full-year totals reconcile at 37 paid weeks — but there was no reason for
them to have been somewhere that could disappear. They are here now so the
next person to pick this up starts from the data rather than from the HTML.

The build scripts that turn these into pages were lost at the same time and
have not been rebuilt, because a renderer written from memory that quietly
differs from what is live is worse than no renderer. When a page next needs
regenerating, write it against these files and diff its output against the
published page before deploying anything.

## Not secret

Everything in here is already on the public site: class times, subjects,
tutor first names, prices and the public booking link. No addresses, no keys,
no tokens. Keep it that way — nothing from the Apps Script (`SECRET`,
`SHEET_ID`, `PORTAL_TOKEN`, `PORTAL_SECRET`) belongs in this repository.
