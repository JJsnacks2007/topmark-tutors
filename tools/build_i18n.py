#!/usr/bin/env python3
"""Build assets/i18n/zh.json, hi.json and ar.json from data/i18n/phrases.json.

phrases.json holds every phrase the site shows, keyed by its English:
    {"Book a free class": {"zh": "...", "hi": "...", "ar": "..."}}
Inline tags are written <0>..</0> and must all survive in a translation.
{0}, {1} stand for numbers and dates the page fills in, {t} for a title.

To translate new or changed wording: open the page locally, run
    TMLang.collect(); TMLang.missing()
in the browser console, add those phrases here, run this, then raise V in
assets/js/lang.js so browsers fetch the new file.

    python3 tools/build_i18n.py          write the files
    python3 tools/build_i18n.py --check  fail if they are out of date
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
M = 0xFFFFFFFF


def key(s):
    """cyrb53, the same hash assets/js/lang.js uses."""
    a, b = 0xDEADBEEF, 0x41C6CE57
    units = s.encode('utf-16-le')
    for i in range(0, len(units), 2):
        c = units[i] | units[i + 1] << 8
        a = (a ^ c) * 2654435761 & M
        b = (b ^ c) * 1597334677 & M
    a = ((a ^ a >> 16) * 2246822507 & M) ^ ((b ^ b >> 13) * 3266489909 & M)
    b = ((b ^ b >> 16) * 2246822507 & M) ^ ((a ^ a >> 13) * 3266489909 & M)
    n = 4294967296 * (2097151 & b) + a
    out = ''
    while n:
        n, r = divmod(n, 36)
        out = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + out
    return out or '0'


def marks(s):
    return sorted(re.findall(r'</?\d+/?>', s)), sorted(set(re.findall(r'\{\w+\}', s)))


def main():
    phrases = json.loads((ROOT / 'data/i18n/phrases.json').read_text('utf-8'))
    stale = []
    assert len(phrases) > 1500, 'phrases.json looks cut short'
    for lang in ('zh', 'hi', 'ar'):
        out = {}
        for en, t in phrases.items():
            assert t.get(lang), f'no {lang} for: {en}'
            assert marks(en) == marks(t[lang]), f'{lang} tags or slots differ: {en}'
            out[key(en)] = t[lang]
        assert len(out) == len(phrases), 'two phrases share a key'
        text = json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n'
        f = ROOT / 'assets/i18n' / f'{lang}.json'
        if not f.exists() or f.read_text('utf-8') != text:
            stale.append(f.name)
            if '--check' not in sys.argv:
                f.parent.mkdir(exist_ok=True)
                f.write_text(text, 'utf-8')
    print(('out of date: ' if '--check' in sys.argv else 'written: ') + (', '.join(stale) or 'nothing'))
    return 1 if stale and '--check' in sys.argv else 0


if __name__ == '__main__':
    sys.exit(main())
