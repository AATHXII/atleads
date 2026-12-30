/* at leads: форма заявки (Apps Script), UTM-метки, GA4, Meta Pixel, анимации появления.
   Заполните ID ниже — пустая строка = выключено. */
var SITE = {
  GA4_ID: 'G-ZRF220BEH6', // GA4: аккаунт «at leads», ресурс atleads.pro
  PIXEL_ID: '1711007687207002', // Meta Pixel главной «at leads site (atleads.pro)», бизнес Atai Project
  // 26.11.2026: у каждой нишевой страницы свой пиксель (решение Атая). Тот же список — в Apps Script (Conversions API).
  PIXELS: {
    '/nedvizhimost.html': '2412799329256930', // «at leads — Недвижимость»
    '/medicina.html': '1140470378908940',     // «at leads — Медицина»
    '/rf-target.html': '1190781723620946'     // «at leads — РФ-таргет»
  },
  TELEGRAM: 'atai_asanov', // ник без @: для старой спасибо-страницы, форма её больше не открывает (29.12.2026)
  WHATSAPP: '996555525572', // после формы сразу открываем этот чат с готовым сообщением (29.12.2026)
  LEADS_URL: 'https://script.google.com/macros/s/AKfycby7v8TAu1KKwP-l9yCbSn2w6aFMQ8oh3Zg4FeasAY5yVMRxGPu_FlqTe-gwi8e3IQMX/exec' // Apps Script «leads»: Google Таблица + Telegram
};

/* ---------- Аналитика ---------- */
var PAGE = (function (p) { p = p.replace(/\/+$/, '') || '/'; return p === '/' || /\.html$/.test(p) ? p : p + '.html'; })(location.pathname);
(function () {
  if (SITE.GA4_ID) {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + SITE.GA4_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', SITE.GA4_ID);
  }
  if (SITE.PIXEL_ID) {
    // 30.11.2026: Netlify отдаёт страницы без .html (/medicina). Приводим адрес к виду из SITE.PIXELS,
    // иначе нишевые страницы шлют события в пиксель главной.
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    // 30.11.2026: спасибо-страница шлёт события в пиксель той страницы, где оставили заявку.
    var PIXEL_PAGE = PAGE;
    if (PAGE === '/spasibo.html') { try { PIXEL_PAGE = (JSON.parse(sessionStorage.getItem('atl_lead') || '{}').page) || PAGE; } catch (e) {} }
    fbq('init', SITE.PIXELS[PIXEL_PAGE] || SITE.PIXEL_ID);
    fbq('track', 'PageView');
  }
})();

function track(ga, fb, params, eventId) {
  try { if (window.gtag) gtag('event', ga, params || {}); } catch (e) {}
  try { if (window.fbq) fbq(fb.std ? 'track' : 'trackCustom', fb.name, params || {}, eventId ? { eventID: eventId } : undefined); } catch (e) {}
}
// Готовое сообщение, с которым человек попадает в личку. Отправляет его он сам.
function leadText(lead) {
  var cut = function (v) { return String(v || '').trim().replace(/\s+/g, ' ').slice(0, 100); };
  var name = cut(lead && lead.name), sphere = cut(lead && lead.sphere);
  return 'Здравствуйте, Атай! Хочу записаться на разбор.' +
    (name ? '\nМеня зовут: ' + name : '') + (sphere ? '\nСфера бизнеса: ' + sphere : '');
}
function telegramUrl(lead) { return 'https://t.me/' + SITE.TELEGRAM + '?text=' + encodeURIComponent(leadText(lead)); }
function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }

/* ---------- UTM: запоминаем первый вход в сессии ---------- */
var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];
(function () {
  var p = new URLSearchParams(location.search), saved = {};
  try { saved = JSON.parse(sessionStorage.getItem('atl_attr') || '{}'); } catch (e) {}
  var hasNew = ATTR_KEYS.some(function (k) { return p.get(k); });
  if (hasNew || !saved.landing) {
    saved = { landing: location.pathname, referrer: document.referrer || '' };
    ATTR_KEYS.forEach(function (k) { if (p.get(k)) saved[k] = p.get(k); });
    try { sessionStorage.setItem('atl_attr', JSON.stringify(saved)); } catch (e) {}
  }
  window.ATL_ATTR = saved;
})();

/* ---------- Вопросы квиза (29.12.2026). Ответы попадают в сообщение WhatsApp, Таблицу и Telegram ---------- */
var BUDGET_USD = ['До 5 000 $', 'От 5 000 до 10 000 $', 'От 10 000 до 20 000 $', 'От 20 000 $', 'Пока не знаю'];
var BUDGET_RUB = ['До 400 000 ₽', 'От 400 000 до 800 000 ₽', 'От 800 000 до 1,6 млн ₽', 'От 1,6 млн ₽', 'Пока не знаю'];
var OTHER = 'Другое, расскажу в переписке';
function quizSteps(spheres, requests, budgets) {
  return [
    { key: 'sphere', label: 'Проект', q: 'Какой у вас проект?', opts: spheres },
    { key: 'request', label: 'Запрос', q: 'Что сейчас нужно решить?', opts: requests },
    { key: 'budget', label: 'Рекламный бюджет в месяц', q: 'Какой рекламный бюджет в месяц?', opts: budgets }
  ];
}
var SPHERES = ['Онлайн-школа', 'Эксперт или наставник', 'Консалтинг или услуги', 'IT, SaaS или AI-проект', 'Другое'];
var QUIZ = {
  '/': quizSteps(SPHERES,
    ['Нужно больше заявок', 'Заявки есть, продаж мало', 'Реклама не окупается', 'Запустить рекламу с нуля', OTHER], BUDGET_USD),
  '/rf-target.html': quizSteps(SPHERES,
    ['Запустить рекламу на Россию', 'Нужно больше заявок из России', 'Заявки есть, продаж мало', 'Реклама не окупается', OTHER], BUDGET_RUB),
  '/medicina.html': quizSteps(['Стоматология', 'Хирургия', 'Эстетическая клиника', 'Восстановительная клиника', 'Многопрофильная клиника', 'Другое'],
    ['Нужно больше пациентов', 'Заявки есть, пациентов мало', 'Реклама не окупается', 'Запустить рекламу с нуля', OTHER], BUDGET_USD),
  '/nedvizhimost.html': quizSteps(['Застройщик', 'Строительная компания', 'Недвижимость в Дубае', 'Другое'],
    ['Нужно больше заявок', 'Заявки есть, сделок мало', 'Реклама не окупается', 'Запустить рекламу с нуля', OTHER], BUDGET_USD)
};
QUIZ['/target-na-rossiyu.html'] = QUIZ['/rf-target.html']; // гайд о таргете на Россию: те же вопросы, бюджет в рублях (30.12.2026)

document.addEventListener('DOMContentLoaded', function () {
  /* Клик «Записаться на разбор» */
  document.querySelectorAll('a[href="#form"]').forEach(function (a) {
    a.addEventListener('click', function () {
      track('cta_click', { name: 'ClickRazbor' }, { page: PAGE });
    });
  });

  var form = document.getElementById('lead');
  var send = form && form.querySelector('[data-wa-send]');
  if (!send) return;
  var field = function (n) { return form.querySelector('[name="' + n + '"]'); };
  var done = form.querySelector('.form__done');

  /* Квиз: вопросы с кнопками, последний шаг — контакты. Без JS видны только контакты. */
  var quiz = document.getElementById('quiz'), contacts = form.querySelector('.quiz__contacts');
  var steps = QUIZ[PAGE] || QUIZ['/'], answers = {}, step = 0, total = steps.length + 1;
  function el(tag, cls, text) { var n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; return n; }
  function render(focus) {
    var last = step === steps.length, s = steps[step];
    quiz.textContent = '';
    var bar = el('div', 'quiz__bar'), fill = document.createElement('i');
    fill.style.width = (step + 1) / total * 100 + '%';
    bar.appendChild(fill);
    var q = el('h3', 'quiz__q', last ? 'Куда вам написать?' : s.q);
    q.tabIndex = -1;
    quiz.append(bar, el('p', 'quiz__count', 'Шаг ' + (step + 1) + ' из ' + total), q);
    if (!last) {
      var opts = el('div', 'quiz__opts');
      s.opts.forEach(function (o) {
        var b = el('button', 'quiz__opt' + (answers[s.key] === o ? ' is-on' : ''), o);
        b.type = 'button';
        b.addEventListener('click', function () {
          answers[s.key] = o;
          try { if (window.gtag) gtag('event', 'quiz_step', { page: PAGE, step: step + 1, question: s.key, answer: o }); } catch (e) {}
          step++; render(true);
        });
        opts.appendChild(b);
      });
      quiz.appendChild(opts);
      if (step) {
        var prev = el('button', 'quiz__prev', '← Назад');
        prev.type = 'button';
        prev.addEventListener('click', back);
        quiz.appendChild(prev);
      }
    }
    contacts.hidden = !last;
    if (focus) { q.focus({ preventScroll: true }); var m = form.closest('dialog'); if (m) m.scrollTop = 0; }
  }
  function back() { step--; render(true); }
  form.querySelector('[data-prev]').hidden = false;
  form.querySelector('[data-prev]').addEventListener('click', back);
  quiz.hidden = false;
  render(false);

  /* Готовое сообщение: ответы квиза и контакты. Отправляет его сам человек. */
  function waUrl() {
    var cut = function (v) { return String(v || '').trim().replace(/\s+/g, ' ').slice(0, 200); };
    var lines = ['Здравствуйте, Атай! Хочу записаться на разбор.', ''];
    steps.forEach(function (s) { if (answers[s.key]) lines.push(s.label + ': ' + answers[s.key]); });
    var site = cut(form.querySelector('[data-site]').value), name = cut(field('name').value);
    if (site) lines.push('Сайт или соцсети: ' + site);
    if (name) lines.push('Меня зовут: ' + name);
    return 'https://wa.me/' + SITE.WHATSAPP + '?text=' + encodeURIComponent(lines.join('\n'));
  }
  var phone = field('contact');
  function check() {
    var digits = phone.value.replace(/\D/g, '').length;
    phone.setCustomValidity(phone.value.trim() && (digits < 10 || digits > 15) ? 'Введите номер WhatsApp с кодом страны' : '');
    field('name').setCustomValidity(field('name').value && !field('name').value.trim() ? 'Напишите имя' : '');
    return form.checkValidity();
  }
  phone.addEventListener('input', function () { phone.setCustomValidity(''); });
  // Чат открывает сама ссылка, без паузы и location.href: так телефон надёжнее открывает приложение WhatsApp.
  // На компьютере — в новой вкладке, чтобы сайт остался открытым.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) send.target = '_blank';

  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('.input')) { e.preventDefault(); send.click(); }
  });
  send.addEventListener('click', function (e) {
    if (!check()) { e.preventDefault(); form.reportValidity(); return; }
    if (form.dataset.sent) return;
    form.dataset.sent = '1';
    var url = waUrl(), a = window.ATL_ATTR || {};
    send.href = url;
    form.querySelector('[data-wa-link]').href = url;

    var set = function (n, v) { var i = field(n); if (i) i.value = v || ''; };
    ATTR_KEYS.forEach(function (k) { set(k, a[k]); });
    set('landing', a.landing);
    set('referrer', a.referrer);
    set('page', PAGE);
    // В Таблице нет столбца для сайта, поэтому дописываем его к запросу.
    var site = form.querySelector('[data-site]').value.trim();
    set('sphere', answers.sphere);
    set('budget', answers.budget);
    set('request', [answers.request, site && 'Сайт: ' + site].filter(Boolean).join('. '));

    // Conversions API: один ID события для браузера и сервера (без дублей), куки Meta и браузер посетителя
    var eventId = 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    var params = new URLSearchParams(new FormData(form));
    params.set('event_id', eventId); params.set('fbp', cookie('_fbp'));
    params.set('fbc', cookie('_fbc') || (a.fbclid ? 'fb.1.' + Date.now() + '.' + a.fbclid : ''));
    params.set('ua', navigator.userAgent); params.set('url', location.href.split('#')[0]);
    // keepalive: запрос дойдёт и после ухода в WhatsApp
    fetch(SITE.LEADS_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params.toString() }).catch(function () {});
    track('generate_lead', { name: 'Lead', std: true }, { page: PAGE }, eventId);

    // Прячем форму после того, как браузер начал переход по ссылке
    setTimeout(function () {
      form.querySelector('.form__body').hidden = true;
      done.hidden = false;
    }, 300);
  });
});

/* ---------- Анимации: появление при прокрутке, счётчики цифр ----------
   Только opacity/transform, без библиотек. Без JS и при «уменьшить движение» всё видно сразу. */
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  if (q.has('shot') || q.has('capture')) return;
  if (!('IntersectionObserver' in window)) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style');
  css.textContent =
    '.rv{opacity:0;transform:translateY(24px);transition:opacity .7s cubic-bezier(.2,.7,.2,1),transform .7s cubic-bezier(.2,.7,.2,1);transition-delay:var(--rv-d,0ms)}' +
    '.rv.rv-in{opacity:1;transform:none}' +
    '.btn svg{transition:transform .25s ease}.btn:hover svg{transform:translateX(3px)}' +
    '.count{font-variant-numeric:tabular-nums}' +
    '@media (prefers-reduced-motion:reduce){.rv{opacity:1;transform:none;transition:none}.btn:hover svg{transform:none}}';
  document.head.appendChild(css);

  var REVEAL = 'section h2, .stat, .card, .sketch-card, .chart-card, .shift, .reels__viz, .sysx__card, .photo, .oa__bonus, details.qa';
  var COUNT = '.stat__v, .case__num';

  function init() {
    if (reduce) return;
    var vh = innerHeight;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('rv-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

    var seen = new Map();
    document.querySelectorAll(REVEAL).forEach(function (el) {
      if (el.closest('dialog, .hero, footer')) return;
      if (el.getBoundingClientRect().top < vh) return;      // первый экран не трогаем: без мигания
      var parent = el.parentElement, i = seen.get(parent) || 0;
      seen.set(parent, i + 1);
      el.style.setProperty('--rv-d', Math.min(i, 5) * 70 + 'ms');
      el.classList.add('rv');
      io.observe(el);
    });

    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        countUp(e.target);
      });
    }, { threshold: 0.5 });
    document.querySelectorAll(COUNT).forEach(function (el) {
      if (el.getBoundingClientRect().top < vh) return;
      if (numNode(el)) { el.classList.add('count'); cio.observe(el); }
    });
  }

  // Первое число в элементе: «553», «7,5», «3 108 000» (пробелы и неразрывные пробелы между разрядами).
  var NUM = /\d{1,3}(?:[  ]\d{3})+|\d+(?:,\d+)?/;
  function numNode(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) if (NUM.test(n.nodeValue)) return n;
    return null;
  }
  function countUp(el) {
    var node = numNode(el); if (!node) return;
    var src = node.nodeValue, m = src.match(NUM), raw = m[0];
    var sep = (raw.match(/[  ]/) || [''])[0];
    var dec = raw.indexOf(',') > -1 ? raw.split(',')[1].length : 0;
    var target = parseFloat(raw.replace(/[  ]/g, '').replace(',', '.'));
    var fmt = function (v) {
      var s = v.toFixed(dec).replace('.', ',');
      if (sep) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
      return src.slice(0, m.index) + s + src.slice(m.index + raw.length);
    };
    var t0 = performance.now(), dur = 1400;
    (function tick(now) {
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.nodeValue = k < 1 ? fmt(target * e) : src;
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
