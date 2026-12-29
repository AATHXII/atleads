# at leads — сайт

Статичный сайт at leads: https://atleads.pro. Хостинг Netlify, автодеплой из ветки `main`.

- Страницы: `index.html` (общая), `nedvizhimost.html`, `medicina.html`, `rf-target.html`, `privacy.html`.
- Заявки: Google Apps Script (apps-script/leads.gs) → Google Таблица «at leads — заявки с сайта» + Telegram. В заявку пишутся страница, UTM-метки, fbclid/gclid и источник перехода.
- Форма: квиз из 3 вопросов и контактов (вопросы в `assets/site.js`, QUIZ), затем сразу WhatsApp с готовым сообщением (номер в поле WHATSAPP). `spasibo.html` форма больше не открывает.
- ID GA4, Meta Pixel, URL приёма заявок, ник Telegram и номер WhatsApp задаются в начале `assets/site.js`.
