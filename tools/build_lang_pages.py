#!/usr/bin/env python3
"""Build zh.html, hi.html and ar.html: one page per language for search engines.

The language button swaps words in the browser, which search engines do not see
as a separate page. These are real pages, each at its own address. The course,
how it works and comparison sections are taken from index.html and worded from
data/i18n/phrases.json, so a price changed on the homepage changes here too. The
opening and the questions are written below, in each language.

Run after changing those homepage sections, then run build_seo.py.

    python3 tools/build_lang_pages.py          write the pages
    python3 tools/build_lang_pages.py --check  fail if they are out of date
"""
import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://topmarktutors.com.au/'
WA = 'https://wa.me/61450113766?text=Hi%20TopMark%2C%20I%20would%20like%20to%20ask%20about%20tutoring.'
SEO = re.compile(r'<!-- structured data: tools/build_seo.py -->.*?<!-- /structured data -->\n', re.S)
PHRASES = json.loads((ROOT / 'data/i18n/phrases.json').read_text('utf-8'))
LANGS = {'zh': 'zh-Hans', 'hi': 'hi', 'ar': 'ar'}

OWN = {
    'zh': {
        'title': '阿德莱德补习：SACE、ATAR与UCAT辅导 | TopMark Tutors',
        'desc': '阿德莱德SACE和UCAT在线小班辅导。连续两年，34名12年级学生的ATAR全部超过90。Google评分5.0，首周免费，无需绑卡。',
        'h1': '阿德莱德SACE与UCAT辅导，导师都是<span class="mark">刚考过的人</span>',
        'lead': '面向11、12年级学生的在线直播课，由熟知这些考试的专业导师授课。先免费体验一周，再决定要不要继续。',
        'note': '课程以英语授课，与SACE和UCAT考试使用的语言一致。',
        'record': ['34 / 34', '名学生的ATAR超过90，连续两年如此', '2026年最高ATAR', '2025年最高ATAR', '查看全部成绩'],
        'faq_h': '家长常问的问题',
        'faq': [
            ('SACE和ATAR是什么？', 'SACE是南澳大利亚州的高中毕业证书，学生通常在11和12年级完成。ATAR是一个最高为99.95的排名分数，大学用它来录取学生。12年级的科目成绩对ATAR的影响最大。'),
            ('UCAT是什么？', 'UCAT是澳大利亚许多医学和牙医专业要求的入学考试。它考的是推理和判断，不是学校里的科目，因此需要单独准备。'),
            ('课程用什么语言？', '所有课程都用英语授课，因为SACE和UCAT都是英语考试。这个网站可以切换成中文，方便家长了解课程和价格。'),
            ('首周真的免费吗？', 'SACE和UCAT课程的首周免费，预约时无需绑卡。一对一辅导从第一节课起收费，但课前咨询是免费的。'),
            ('不住在阿德莱德也能参加吗？', '可以。所有课程都通过Google Meet在线直播，在哪里都能参加。课表使用阿德莱德时间。'),
        ],
    },
    'hi': {
        'title': 'एडिलेड में ट्यूशन: SACE, ATAR और UCAT | TopMark Tutors',
        'desc': 'एडिलेड में SACE और UCAT की लाइव ऑनलाइन ट्यूशन। लगातार दो साल, Year 12 के सभी 34 स्टूडेंट का ATAR 90 से ऊपर। Google पर 5.0 रेटिंग, पहला हफ़्ता मुफ़्त।',
        'h1': 'एडिलेड में SACE और UCAT ट्यूशन, उनसे जिन्होंने <span class="mark">अभी हाल में ये परीक्षाएँ दी हैं</span>',
        'lead': 'Year 11 और 12 के लिए लाइव ऑनलाइन क्लासें, ऐसे स्पेशलिस्ट ट्यूटर के साथ जो इन परीक्षाओं को अच्छी तरह जानते हैं। पहले एक हफ़्ता मुफ़्त आइए, फिर फ़ैसला कीजिए।',
        'note': 'क्लासें अंग्रेज़ी में होती हैं, उसी भाषा में जिसमें SACE और UCAT की परीक्षाएँ होती हैं।',
        'record': ['34 में से 34', 'स्टूडेंट का ATAR 90 से ऊपर रहा, लगातार दो साल', 'टॉप ATAR, 2026', 'टॉप ATAR, 2025', 'सारे नतीजे देखें'],
        'faq_h': 'माता-पिता के आम सवाल',
        'faq': [
            ('SACE और ATAR क्या हैं?', 'SACE साउथ ऑस्ट्रेलिया का हाई स्कूल सर्टिफ़िकेट है, जिसे स्टूडेंट आम तौर पर Year 11 और 12 में पूरा करते हैं। ATAR एक रैंक है, ज़्यादा से ज़्यादा 99.95, जिससे यूनिवर्सिटी दाख़िला तय करती हैं। इस पर सबसे ज़्यादा असर Year 12 के विषयों का होता है।'),
            ('UCAT क्या है?', 'UCAT ऑस्ट्रेलिया के कई मेडिसिन और डेंटिस्ट्री कोर्स के लिए ज़रूरी प्रवेश परीक्षा है। इसमें स्कूल के विषय नहीं, बल्कि सोचने और समझने की क्षमता जाँची जाती है, इसलिए इसकी तैयारी अलग से करनी पड़ती है।'),
            ('क्लासें किस भाषा में होती हैं?', 'सभी क्लासें अंग्रेज़ी में होती हैं, क्योंकि SACE और UCAT की परीक्षाएँ अंग्रेज़ी में ही होती हैं। यह वेबसाइट हिन्दी में भी है, ताकि परिवार कोर्स और फ़ीस आसानी से समझ सकें।'),
            ('क्या पहला हफ़्ता सच में मुफ़्त है?', 'हाँ, SACE और UCAT कोर्स का पहला हफ़्ता मुफ़्त है और बुक करने के लिए कार्ड नहीं चाहिए। प्राइवेट लेसन की फ़ीस पहले लेसन से लगती है, लेकिन उससे पहले की बातचीत मुफ़्त है।'),
            ('हम एडिलेड में नहीं रहते, क्या जुड़ सकते हैं?', 'हाँ। हर क्लास Google Meet पर लाइव होती है, इसलिए आप कहीं से भी जुड़ सकते हैं। टाइमटेबल में समय एडिलेड का है।'),
        ],
    },
    'ar': {
        'title': 'دروس في أديلايد: SACE وATAR وUCAT | TopMark Tutors',
        'desc': 'دروس مباشرة عبر الإنترنت في SACE وUCAT من أديلايد. جميع طلاب الصف 12 لدينا، وعددهم 34، تجاوزوا 90 في ATAR لعامين متتاليين. تقييم 5.0 على Google والأسبوع الأول مجاني.',
        'h1': 'دروس SACE وUCAT في أديلايد مع مدرّسين <span class="mark">خاضوا الامتحان قبل وقت قريب</span>',
        'lead': 'حصص مباشرة عبر الإنترنت لطلاب الصفين 11 و12، مع مدرّسين متخصصين يعرفون هذه الامتحانات جيدًا. جرّب أسبوعًا مجانًا ثم قرّر.',
        'note': 'الحصص باللغة الإنجليزية، وهي لغة امتحانات SACE وUCAT.',
        'record': ['34 من 34', 'طالبًا أنهوا الدراسة بمعدل ATAR فوق 90، لعامين على التوالي', 'أعلى ATAR، 2026', 'أعلى ATAR، 2025', 'اطّلع على كل النتائج'],
        'faq_h': 'أسئلة يطرحها أولياء الأمور',
        'faq': [
            ('ما هي شهادة SACE وما هو ATAR؟', 'SACE هي شهادة الثانوية في ولاية جنوب أستراليا، ويكملها الطلاب عادةً في الصفين 11 و12. أما ATAR فهو ترتيب أقصاه 99.95 تعتمد عليه الجامعات في القبول، ومواد الصف 12 هي الأكثر تأثيرًا فيه.'),
            ('ما هو UCAT؟', 'UCAT هو اختبار قبول تطلبه كثير من برامج الطب وطب الأسنان في أستراليا. يقيس التفكير والحكم على المواقف لا المواد المدرسية، ولذلك يحتاج إلى تحضير خاص.'),
            ('بأي لغة تُقدَّم الحصص؟', 'كل الحصص باللغة الإنجليزية، لأن امتحانات SACE وUCAT بالإنجليزية. ويمكن قراءة هذا الموقع بالعربية ليسهل على العائلة فهم الدورات والأسعار.'),
            ('هل الأسبوع الأول مجاني فعلًا؟', 'نعم، الأسبوع الأول مجاني في دورتي SACE وUCAT، ولا نطلب بطاقة للحجز. الدروس الفردية مدفوعة من الدرس الأول، لكن الاستشارة التي تسبقها مجانية.'),
            ('لا نسكن في أديلايد، هل يمكننا الانضمام؟', 'نعم. كل الحصص مباشرة على Google Meet، فيمكنك الانضمام من أي مكان. المواعيد في الجدول بتوقيت أديلايد.'),
        ],
    },
}


def words(en, lang):
    t = PHRASES.get(en)
    if not t:                       # numbers are held as {0}, {1}
        nums = []
        t = PHRASES.get(re.sub(r'\d+(?:[.,]\d+)*', lambda m: nums.append(m[0]) or '{%d}' % (len(nums) - 1), en))
        if t:
            return re.sub(r'\{(\d+)\}', lambda m: nums[int(m[1])], t[lang])
    assert t, f'not translated in data/i18n/phrases.json: {en}'
    return t[lang]


def translated(fragment, lang):
    fragment = re.sub(r'<!--.*?-->', '', fragment, flags=re.S)

    def swap(m):
        en = re.sub(r'\s+', ' ', html.unescape(m[1])).strip()
        return '>' + (html.escape(words(en, lang), quote=False) if re.search('[A-Za-z]{2}', en) else m[1]) + '<'
    return re.sub(r'>([^<>]+)<', swap, fragment)


def section(page, start):
    i = page.index(start)
    return '  ' + page[i:page.index('</section>', i) + 10]


def build(lang):
    home = (ROOT / 'index.html').read_text('utf-8')
    shell = SEO.sub('', (ROOT / 'ucat.html').read_text('utf-8'))   # its menu links work from any page
    o, w = OWN[lang], lambda en: words(en, lang)
    title, desc, url = html.escape(o['title']), html.escape(o['desc']), f'{SITE}{lang}.html'

    head = shell[:shell.index('<main')]
    head = head.replace('<html lang="en-AU">', f'<html lang="{LANGS[lang]}" data-page-lang="{lang}"' + (' dir="rtl">' if lang == 'ar' else '>'), 1)
    head = re.sub(r'<title>.*?</title>', lambda m: f'<title>{title}</title>', head, flags=re.S)
    for name, value in (('name="description"', desc), ('property="og:title"', title), ('property="og:description"', desc), ('property="og:url"', url),
                        ('property="og:locale"', {'zh': 'zh_CN', 'hi': 'hi_IN', 'ar': 'ar_AR'}[lang]), ('name="twitter:title"', title), ('name="twitter:description"', desc)):
        head, n = re.subn(rf'<meta {name} content="[^"]*">', lambda m: f'<meta {name} content="{value}">', head)
        assert n == 1, name
    alternates = re.findall(r'<link rel="alternate" hreflang=.*?>\n', home)
    assert len(alternates) == 5
    head, n = re.subn(r'<link rel="canonical" href="[^"]*">\n', lambda m: f'<link rel="canonical" href="{url}">\n' + ''.join(alternates), head)
    assert n == 1
    head, n = re.subn(r"<script>document\.documentElement\.classList\.add\('js'\).*?</script>", "<script>document.documentElement.classList.add('js')</script>", head)
    assert n == 1

    r = o['record']
    faq = ''.join(f'        <details{" open" if i == 0 else ""}>\n          <summary>{q}</summary>\n          <p>{a}</p>\n        </details>\n' for i, (q, a) in enumerate(o['faq']))
    buttons = f'''<div class="btn-row">
          <a class="btn btn-accent btn-lg" href="free-trial.html">{w('Book your free week')}</a>
          <a class="btn STYLE btn-lg" href="{WA}" target="_blank" rel="noopener">{w('Message us on WhatsApp')}</a>
        </div>'''
    main = f'''<main id="main" data-own>

  <section class="hero hero-home">
    <div class="wrap hero-grid">
      <div>
        <h1 class="display">{o['h1']}</h1>
        <p class="lead">{o['lead']}</p>
        {buttons.replace('STYLE', 'btn-outline')}
        <p class="lang-note">{o['note']}</p>
      </div>
      <a class="record" href="index.html#results">
        <span class="record-big">{r[0]}</span>
        <span class="record-line">{r[1]}</span>
        <span class="record-rows">
          <span><b>99.95</b>{r[2]}</span>
          <span><b>99.80</b>{r[3]}</span>
          <span><b>6</b>SACE Merits</span>
        </span>
        <span class="record-go">{r[4]}</span>
      </a>
    </div>
  </section>

{translated(section(home, '<section id="programs">'), lang)}

{translated(section(home, '<section id="how">'), lang)}

{translated(section(home, '<section class="compare" id="compare">'), lang)}

  <section>
    <div class="wrap">
      <h2 class="h-section">{o['faq_h']}</h2>
      <div class="faq">
{faq}      </div>
    </div>
  </section>

  <section class="band-navy closer">
    <div class="wrap narrow">
      <h2 class="h-section">{w('Come for a week before you decide anything')}</h2>
      <p class="lead">{w('It takes about a minute to ask, we write back with a time, and you see exactly how it is taught before any money changes hands.')}</p>
      {buttons.replace('STYLE', 'btn-on-dark')}
    </div>
  </section>

</main>
'''
    foot = shell[shell.index('</main>') + 7:]
    foot = '\n' + foot[foot.index('<footer'):foot.index('</footer>') + 9] + '\n\n'
    scripts = ''.join(re.search(rf'<script src="assets/js/{s}\.js\?v=\d+"></script>\n', shell)[0] for s in ('app', 'motion', 'lang'))
    return head + main + foot + scripts + '</body>\n</html>\n'


stale = []
for lang in LANGS:
    path = ROOT / f'{lang}.html'
    old = path.read_text('utf-8') if path.exists() else ''
    new = build(lang)
    if SEO.sub('', old) != new:
        stale.append(path.name)
        if '--check' not in sys.argv:
            path.write_text(new, 'utf-8')
print(('out of date: ' if '--check' in sys.argv else 'written: ') + (', '.join(stale) or 'nothing'))
sys.exit(1 if stale and '--check' in sys.argv else 0)
