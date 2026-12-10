/* 王思婷 · 恋爱网页 交互逻辑
   纯原生 JS，不需要构建，双击 index.html 就能跑。 */
(function () {
  'use strict';

  var SITE = window.SITE || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pad = function (n) { return String(n).padStart(2, '0'); };

  /* ---------------------------------------------- 顶部：天数与日期 */
  function parseDate(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }

  function initHero() {
    var since = parseDate(SITE.since);
    var daysEl = $('#daysCount');
    var sinceEl = $('#sinceDate');
    var todayEl = $('#todayDate');
    var now = new Date();

    if (sinceEl && since) sinceEl.textContent = since.getFullYear() + '.' + pad(since.getMonth() + 1) + '.' + pad(since.getDate());

    if (todayEl) {
      var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
      todayEl.textContent = now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate()) + ' ' + week;
    }

    if (!daysEl) return;

    if (!since) {
      daysEl.textContent = '—';
      return;
    }

    var start = new Date(since.getFullYear(), since.getMonth(), since.getDate());
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.max(0, Math.round((today - start) / 86400000));

    if (prefersReduced || days === 0) {
      daysEl.textContent = String(days);
      return;
    }

    /* 数字滚上去，像在数日子；同时留一个兜底，避免动画不跑时停在 0 */
    var duration = Math.min(1200, 300 + Math.log10(days + 1) * 400);
    var t0 = null;
    var settled = false;
    function settle() {
      if (settled) return;
      settled = true;
      daysEl.textContent = String(days);
    }
    function tick(ts) {
      if (settled) return;
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      daysEl.textContent = String(Math.round(days * eased));
      if (p < 1) requestAnimationFrame(tick);
      else settle();
    }
    requestAnimationFrame(tick);
    window.setTimeout(settle, duration + 600);
  }

  /* ---------------------------------------------- 照片墙 + 灯箱 */
  var photos = (SITE.photos || []).slice();
  var lbIndex = 0;
  var lbTrigger = null;

  function makeCard(photo, index) {
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'polaroid';
    card.setAttribute('data-index', String(index));
    card.setAttribute('aria-label', '查看照片：' + (photo.caption || '第 ' + (index + 1) + ' 张'));

    var frame = document.createElement('span');
    frame.className = 'polaroid__frame';

    var img = document.createElement('img');
    img.src = photo.src;
    img.alt = photo.alt || photo.caption || ('照片 ' + (index + 1));
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', function () { card.classList.add('is-broken'); });
    frame.appendChild(img);

    var cap = document.createElement('span');
    cap.className = 'polaroid__cap';
    cap.textContent = photo.caption || '';

    card.appendChild(frame);
    card.appendChild(cap);

    card.addEventListener('click', function () { openLightbox(index, card); });
    return card;
  }

  function renderGallery() {
    var grid = $('#galleryGrid');
    if (!grid) return;
    grid.textContent = '';
    photos.forEach(function (photo, i) { grid.appendChild(makeCard(photo, i)); });
  }

  function initPhotoPick() {
    var input = $('#photoPick');
    var hint = $('#photoHint');
    if (!input) return;

    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      if (!files.length) return;

      files.forEach(function (file) {
        if (!/^image\//.test(file.type)) return;
        photos.push({
          src: URL.createObjectURL(file),
          caption: file.name.replace(/\.[^.]+$/, ''),
          alt: file.name,
          temporary: true,
        });
      });

      renderGallery();
      if (hint) {
        hint.textContent = '已经把 ' + files.length + ' 张照片加进来了（只在这次打开时有效）。要永久保存，把照片放进 assets/photos/ 再改 js/data.js。';
      }
      input.value = '';
    });
  }

  function openLightbox(index, trigger) {
    var box = $('#lightbox');
    if (!box || !photos.length) return;
    lbIndex = (index + photos.length) % photos.length;
    lbTrigger = trigger || null;

    var img = $('#lbImg');
    var cap = $('#lbCap');
    var photo = photos[lbIndex];
    if (!img) return;

    img.classList.remove('is-loaded');
    img.src = photo.src;
    img.alt = photo.alt || photo.caption || '';
    if (img.complete) img.classList.add('is-loaded');
    else img.onload = function () { img.classList.add('is-loaded'); };

    if (cap) cap.textContent = (photo.caption || '') + (photos.length > 1 ? '　' + (lbIndex + 1) + ' / ' + photos.length : '');

    box.hidden = false;
    document.body.classList.add('is-locked');
    var close = $('#lbClose');
    if (close) close.focus();
  }

  function closeLightbox() {
    var box = $('#lightbox');
    if (!box || box.hidden) return;
    box.hidden = true;
    document.body.classList.remove('is-locked');
    if (lbTrigger && document.contains(lbTrigger)) lbTrigger.focus();
  }

  function stepLightbox(dir) {
    if (!photos.length) return;
    lbIndex = (lbIndex + dir + photos.length) % photos.length;
    var img = $('#lbImg');
    var cap = $('#lbCap');
    var photo = photos[lbIndex];
    if (!img) return;
    img.classList.remove('is-loaded');
    img.src = photo.src;
    img.alt = photo.alt || photo.caption || '';
    if (img.complete) img.classList.add('is-loaded');
    else img.onload = function () { img.classList.add('is-loaded'); };
    if (cap) cap.textContent = (photo.caption || '') + (photos.length > 1 ? '　' + (lbIndex + 1) + ' / ' + photos.length : '');
  }

  function initLightbox() {
    var box = $('#lightbox');
    if (!box) return;
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target.classList.contains('lightbox__figure')) closeLightbox();
    });
    var close = $('#lbClose');
    if (close) close.addEventListener('click', closeLightbox);
    var prev = $('#lbPrev');
    var next = $('#lbNext');
    if (prev) prev.addEventListener('click', function () { stepLightbox(-1); });
    if (next) next.addEventListener('click', function () { stepLightbox(1); });

    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
    });
  }

  /* ---------------------------------------------- 语录 + 朗读 */
  var quotes = (SITE.quotes || []).slice();
  var quoteIndex = 0;
  var quoteAnimating = false;

  function showQuote(next, dir) {
    var textEl = $('#quoteText');
    var dots = $$('#quoteDots .dot-btn');
    if (!textEl || !quotes.length) return;
    if (quoteAnimating) return;

    next = (next + quotes.length) % quotes.length;
    if (next === quoteIndex && textEl.textContent === quotes[quoteIndex]) {
      /* 第一次进来时直接写 */
      textEl.textContent = quotes[quoteIndex];
      return;
    }

    quoteIndex = next;
    dots.forEach(function (d, i) {
      d.setAttribute('aria-selected', i === quoteIndex ? 'true' : 'false');
    });

    if (prefersReduced) {
      textEl.textContent = quotes[quoteIndex];
      return;
    }

    quoteAnimating = true;
    textEl.classList.add(dir < 0 ? 'is-out-left' : 'is-out-right');
    window.setTimeout(function () {
      textEl.textContent = quotes[quoteIndex];
      textEl.classList.remove('is-out-left', 'is-out-right');
      textEl.classList.add(dir < 0 ? 'is-in-left' : 'is-in-right');
      window.setTimeout(function () {
        textEl.classList.remove('is-in-left', 'is-in-right');
        quoteAnimating = false;
      }, 260);
    }, 220);
  }

  function initQuotes() {
    var textEl = $('#quoteText');
    var dotsWrap = $('#quoteDots');
    if (!textEl || !quotes.length) return;

    if (dotsWrap) {
      quotes.forEach(function (q, i) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'dot-btn';
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 句');
        dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        dot.addEventListener('click', function () { showQuote(i, i > quoteIndex ? 1 : -1); });
        dotsWrap.appendChild(dot);
      });
    }

    textEl.textContent = quotes[0];

    var prev = $('#quotePrev');
    var next = $('#quoteNext');
    if (prev) prev.addEventListener('click', function () { showQuote(quoteIndex - 1, -1); });
    if (next) next.addEventListener('click', function () { showQuote(quoteIndex + 1, 1); });

    var card = $('#quoteCard');
    if (card) {
      document.addEventListener('keydown', function (e) {
        if (document.activeElement !== card && !card.contains(document.activeElement)) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); showQuote(quoteIndex - 1, -1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); showQuote(quoteIndex + 1, 1); }
      });
    }

    var speakBtn = $('#quoteSpeak');
    if (speakBtn) {
      speakBtn.addEventListener('click', function () {
        var label = $('#quoteSpeakLabel');
        if (!('speechSynthesis' in window)) {
          if (label) label.textContent = '浏览器不支持朗读';
          return;
        }
        if (speechSynthesis.speaking) {
          speechSynthesis.cancel();
          if (label) label.textContent = '朗读';
          return;
        }
        speak(quotes[quoteIndex], {
          onStart: function () { if (label) label.textContent = '停下'; },
          onEnd: function () { if (label) label.textContent = '朗读'; },
        });
      });
    }
  }

  /* ---------------------------------------------- 语音信箱 */
  var speaking = null;

  var voiceCache = null;
  function pickZhVoice() {
    if (!('speechSynthesis' in window)) return null;
    if (!voiceCache) {
      var list = speechSynthesis.getVoices() || [];
      voiceCache = list.find(function (v) { return /^zh/i.test(v.lang); }) ||
        list.find(function (v) { return /Chinese|中文|普通话/i.test(v.name); }) || null;
    }
    return voiceCache;
  }
  if ('speechSynthesis' in window) {
    speechSynthesis.addEventListener('voiceschanged', function () { voiceCache = null; });
  }

  function speak(text, handlers) {
    handlers = handlers || {};
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.95;
    u.pitch = 1.02;
    var v = pickZhVoice();
    if (v) u.voice = v;
    u.onstart = function () { if (handlers.onStart) handlers.onStart(); };
    u.onend = function () { if (handlers.onEnd) handlers.onEnd(); };
    u.onerror = function () { if (handlers.onEnd) handlers.onEnd(); };
    speechSynthesis.speak(u);
    return u;
  }

  function stopAllVoice() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (speaking && speaking.audioEl) {
      speaking.audioEl.pause();
      speaking.audioEl.currentTime = 0;
      if (speaking.reset) speaking.reset();
    }
    speaking = null;
  }

  function initVoices() {
    var list = $('#voiceList');
    if (!list) return;
    var voices = SITE.voices || [];
    if (!voices.length) {
      list.innerHTML = '<p class="empty">还没有语音，去 js/data.js 里加几条吧。</p>';
      return;
    }

    voices.forEach(function (item, i) {
      var card = document.createElement('article');
      card.className = 'voice reveal';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'voice__play';
      btn.setAttribute('aria-label', '播放：' + (item.title || '语音 ' + (i + 1)));
      btn.innerHTML = '<span class="voice__icon" aria-hidden="true">▶</span>';

      var body = document.createElement('div');
      body.className = 'voice__body';

      var head = document.createElement('div');
      head.className = 'voice__head';

      var title = document.createElement('h3');
      title.className = 'voice__title';
      title.textContent = item.title || '语音 ' + (i + 1);

      var len = document.createElement('span');
      len.className = 'voice__len';
      len.textContent = item.length || '';

      head.appendChild(title);
      head.appendChild(len);

      var text = document.createElement('p');
      text.className = 'voice__text';
      text.textContent = item.text || '';

      var wave = document.createElement('div');
      wave.className = 'voice__wave';
      wave.setAttribute('aria-hidden', 'true');
      for (var b = 0; b < 26; b++) wave.appendChild(document.createElement('i'));

      body.appendChild(head);
      body.appendChild(text);
      body.appendChild(wave);

      card.appendChild(btn);
      card.appendChild(body);
      list.appendChild(card);

      var audioEl = null;
      function reset() {
        card.classList.remove('is-playing');
        btn.innerHTML = '<span class="voice__icon" aria-hidden="true">▶</span>';
        btn.setAttribute('aria-label', '播放：' + (item.title || '语音 ' + (i + 1)));
      }

      btn.addEventListener('click', function () {
        var wasPlaying = card.classList.contains('is-playing');
        stopAllVoice();
        if (wasPlaying) return;

        card.classList.add('is-playing');
        btn.innerHTML = '<span class="voice__icon" aria-hidden="true">❚❚</span>';
        btn.setAttribute('aria-label', '停止播放');

        if (item.audio) {
          if (!audioEl) {
            audioEl = new Audio(item.audio);
            audioEl.addEventListener('ended', reset);
          }
          audioEl.currentTime = 0;
          audioEl.play().catch(function () {
            reset();
            if (item.text) {
              card.classList.add('is-playing');
              btn.innerHTML = '<span class="voice__icon" aria-hidden="true">❚❚</span>';
              speak(item.text, { onEnd: reset });
            }
          });
          speaking = { audioEl: audioEl, reset: reset };
          return;
        }

        if (!('speechSynthesis' in window)) {
          reset();
          return;
        }
        speak(item.text, { onEnd: reset });
        speaking = { reset: reset };
      });
    });
  }

  /* ---------------------------------------------- 日记时间线 */
  function formatDate(str) {
    var d = parseDate(str);
    if (!d) return { day: '', ym: String(str || '') };
    return {
      day: pad(d.getDate()),
      ym: d.getFullYear() + '.' + pad(d.getMonth() + 1),
    };
  }

  function initDiary() {
    var list = $('#diaryList');
    if (!list) return;
    var entries = (SITE.diary || []).slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date));
    });

    if (!entries.length) {
      list.innerHTML = '<p class="empty">还没有日记，去 js/data.js 里写第一篇吧。</p>';
      return;
    }

    entries.forEach(function (entry, i) {
      var d = formatDate(entry.date);
      var article = document.createElement('article');
      article.className = 'entry reveal';

      var aside = document.createElement('div');
      aside.className = 'entry__date';
      aside.innerHTML = '<span class="entry__day">' + d.day + '</span><span class="entry__ym">' + d.ym + '</span>';

      var body = document.createElement('div');
      body.className = 'entry__body';

      var h3 = document.createElement('h3');
      h3.className = 'entry__heading';

      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'entry__toggle';
      toggle.setAttribute('aria-expanded', 'false');

      var label = document.createElement('span');
      label.className = 'entry__title';
      label.textContent = entry.title || '无题';

      var chev = document.createElement('span');
      chev.className = 'entry__chev';
      chev.setAttribute('aria-hidden', 'true');
      chev.textContent = '＋';

      toggle.appendChild(label);
      toggle.appendChild(chev);
      h3.appendChild(toggle);

      var wrap = document.createElement('div');
      wrap.className = 'entry__wrap';

      var inner = document.createElement('div');
      inner.className = 'entry__inner';

      var p = document.createElement('p');
      p.className = 'entry__text';
      p.textContent = entry.text || '';

      inner.appendChild(p);
      wrap.appendChild(inner);

      body.appendChild(h3);
      body.appendChild(wrap);
      article.appendChild(aside);
      article.appendChild(body);
      list.appendChild(article);

      function setOpen(open) {
        article.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        chev.textContent = open ? '－' : '＋';
      }

      toggle.addEventListener('click', function () {
        setOpen(!article.classList.contains('is-open'));
      });

      if (i === 0) setOpen(true);
    });
  }

  /* ---------------------------------------------- 滚动显现 */
  function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------- 页脚彩蛋：点三下心 */
  function initEasterEgg() {
    var heart = $('#footerHeart');
    var line = $('#hiddenLine');
    if (!heart || !line || !SITE.hiddenLine) return;

    line.textContent = SITE.hiddenLine;
    var taps = 0;
    var revealed = false;

    function reveal() {
      if (revealed) return;
      revealed = true;
      line.hidden = false;
      heart.setAttribute('aria-label', '送给你的话');
    }

    heart.addEventListener('click', function () {
      taps += 1;
      heart.classList.add('is-tapped');
      window.setTimeout(function () { heart.classList.remove('is-tapped'); }, 260);
      if (taps >= 3) reveal();
    });

    heart.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        heart.click();
      }
    });
  }

  /* ---------------------------------------------- 口令门 */
  function initGate(onPass) {
    var gate = $('#gate');
    if (!gate) { onPass(); return; }

    var pass = String(SITE.passcode || '').trim();
    if (!pass) {
      gate.remove();
      onPass();
      return;
    }

    /* 本地双击打开时不用输口令，方便自己改内容；只有放到网上才验证 */
    if (location.protocol === 'file:') {
      gate.remove();
      onPass();
      return;
    }

    var STORE_KEY = 'letter-unlocked-v1';
    var remembered = false;
    try { remembered = sessionStorage.getItem(STORE_KEY) === '1'; } catch (e) { remembered = false; }

    if (remembered) {
      gate.remove();
      onPass();
      return;
    }

    document.body.classList.add('is-gated');

    var form = $('#gateForm');
    var input = $('#gateInput');
    var error = $('#gateError');

    function unlock() {
      try { sessionStorage.setItem(STORE_KEY, '1'); } catch (e) { /* 无痕模式下可能被拒 */ }
      document.body.classList.remove('is-gated');
      gate.classList.add('is-open');
      window.setTimeout(function () {
        if (gate.parentNode) gate.parentNode.removeChild(gate);
      }, 380);
      onPass();
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var value = input ? String(input.value || '').trim() : '';

        if (!value) {
          if (input) input.focus();
          return;
        }

        if (value.toLowerCase() === pass.toLowerCase()) {
          unlock();
          return;
        }

        if (error) error.textContent = '口令不对，再想想？';
        gate.classList.remove('is-shake');
        void gate.offsetWidth;
        gate.classList.add('is-shake');
        if (input) input.select();
      });
    }

    if (input) {
      input.addEventListener('input', function () {
        if (error && error.textContent) error.textContent = '';
      });
      window.setTimeout(function () { input.focus(); }, 280);
    }
  }

  /* ---------------------------------------------- 启动 */
  function boot() {
    initHero();
    renderGallery();
    initPhotoPick();
    initLightbox();
    initQuotes();
    initVoices();
    initDiary();
    initReveal();
    initEasterEgg();
  }

  function start() {
    initGate(boot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
