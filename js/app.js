/* 王思婷 · 恋爱网页 交互逻辑
   纯原生 JS，不需要构建，双击 index.html 就能跑。 */
(function () {
  'use strict';

  var SITE = window.SITE;
  if (!SITE || !SITE.us) {
    document.getElementById('gateError').textContent = '信还没加载好，请刷新一下。';
    document.getElementById('gateForm').hidden = true;
    return;
  }
  // 仅本地文件允许预演元旦，线上始终使用实际的北京时间。
  var local = location.protocol === 'file:';
  var preview = local ? new URLSearchParams(location.search).get('preview') : null;
  var previewTime = preview === 'official' ? Date.parse(SITE.us.official + 'T17:00:00+08:00') : NaN;
  var previewShift = Number.isFinite(previewTime) ? previewTime - Date.now() : 0;
  function cardTime() { return Date.now() + previewShift; }
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pad = function (n) { return String(n).padStart(2, '0'); };

  /* ---------------------------------------------- 顶部：天数与倒数 */
  // 日期按北京时间更新，年月日直接用于日历计算。
  function localDay(ms) {
    var date = new Date((ms == null ? cardTime() : ms) + 28800000);
    return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  }
  function parseDate(str) {
    if (/^\d\d-\d\d$/.test(str)) str = '2000-' + str;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }

  function fmtDate(d) {
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  }

  function dayDiff(a, b) {
    return Math.round((b - a) / 86400000);
  }

  function midnight(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /* 口令比较：忽略所有空格、不区分大小写 */
  function normalizePass(s) {
    return String(s == null ? '' : s).normalize('NFKC').replace(/[\s，。,.！!？?、~～]+/g,'').toLowerCase();
  }

  function initHero() {
    var us = SITE.us || {};
    var met = parseDate(us.met);
    var official = parseDate(us.official);
    var now = localDay();
    var today = midnight(now);

    var sinceEl = $('#sinceDate');
    var todayEl = $('#todayDate');
    var daysEl = $('#daysCount');
    var countLabel = $('#heroCountLabel');
    var countNum = $('#heroCountNum');

    /* 首屏封面：两行规矩 */
    var cover = SITE.cover || {};
    var line1 = $('#coverLine1');
    var line2 = $('#coverLine2');
    var note = $('#coverNote');
    if (line1 && cover.line1) line1.textContent = cover.line1;
    if (line2 && cover.line2) line2.textContent = cover.line2;
    if (note && cover.note) note.textContent = cover.note;

    if (sinceEl && met) sinceEl.textContent = fmtDate(met);

    if (todayEl) {
      var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
      todayEl.textContent = fmtDate(now) + ' ' + week;
    }

    if (!met || !daysEl) return;

    var known = Math.max(0, dayDiff(met, today) + 1);

    if (official) {
      var left = dayDiff(today, official);
      if (left > 0) {
        if (countLabel) countLabel.textContent = '距离正式在一起';
        if (countNum) countNum.textContent = String(left);
      } else {
        var together = dayDiff(official, today) + 1;
        if (countLabel) countLabel.textContent = '在一起的第';
        if (countNum) countNum.textContent = String(together);
      }
    }

    if (prefersReduced || known === 0 || daysEl.textContent !== "—") {
      daysEl.textContent = String(known);
      return;
    }

    /* 数字滚上去，像在数日子；同时留一个兜底，避免动画不跑时停在 0 */
    var duration = Math.min(1200, 300 + Math.log10(known + 1) * 400);
    var t0 = null;
    var settled = false;
    function settle() {
      if (settled) return;
      settled = true;
      daysEl.textContent = String(known);
    }
    function tick(ts) {
      if (settled) return;
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      daysEl.textContent = String(Math.round(known * eased));
      if (p < 1) requestAnimationFrame(tick);
      else settle();
    }
    requestAnimationFrame(tick);
    window.setTimeout(settle, duration + 600);
  }

  /* ---------------------------------------------- 照片墙 + 灯箱 */
  var photos = (SITE.photos || []).map(function (p) {
    if (!local && /^assets\/photos\/photo-[1-6]\.svg$/.test(p.src)) {
      return Object.assign({}, p, {src: p.src + '?v=classic1229'});
    }
    return p;
  });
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

    $('#memory').textContent = photo.note || '';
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
    if (lbTrigger && document.contains(lbTrigger)) lbTrigger.focus({preventScroll:true});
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
    $('#memory').textContent = photo.note || '';
    if (cap) cap.textContent = (photo.caption || '') + (photos.length > 1 ? '　' + (lbIndex + 1) + ' / ' + photos.length : '');
  }

  function initLightbox() {
    var box = $('#lightbox');
    if (!box) return;
    swipe(box,stepLightbox);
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
      swipe(card,function(dir){showQuote(quoteIndex+dir,dir);});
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
    if (speaking && speaking.reset) speaking.reset();
    if (speaking && speaking.audioEl) {
      speaking.audioEl.pause();
      speaking.audioEl.currentTime = 0;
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
      len.textContent = item.audio ? (item.length || '录音') : '设备朗读';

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
    var entries = (SITE.diary || []).map(function(d){return Object.assign({},d,{ date:d.date || SITE.us[d.key] });}).sort(function (a, b) {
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
      $('.footer__note').textContent = taps === 1 ? '再点两下。' : taps === 2 ? '还有一下。' : '写到这里，又想你了。';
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

    var riddle = SITE.riddle || null;
    var raw = (riddle && riddle.answer) ? riddle.answer : SITE.passcode;
    if (typeof raw === 'string') raw = raw ? [raw] : [];
    var passes = (Array.isArray(raw) ? raw : [])
      .map(function (p) { return normalizePass(p); })
      .filter(Boolean);

    if (!passes.length) {
      gate.remove();
      onPass();
      return;
    }

    /* 门上是上句，她要对下句 */
    if (riddle && riddle.ask) {
      var askEl = $('#gateAsk');
      var askLabel = $('#gateLabel');
      var askSub = $('#gateSub');
      if (askEl) {
        askEl.textContent = riddle.ask;
        askEl.hidden = false;
      }
      if (askLabel) askLabel.textContent = '对下句';
      if (askSub) askSub.textContent = '对上下句，才打得开。';
    }

    var hint = $('#gateHint');
    if (hint && SITE.gateHint) hint.textContent = SITE.gateHint;

    /* 预演入口只在本机使用。 */
    if (local && (location.search === '?edit' || preview === 'official')) {
      $('.gallery__foot').hidden = preview === 'official';
      gate.remove();
      onPass();
      return;
    }

    var STORE_KEY = 'letter-classic-once';
    var remembered = false;
    try { remembered = sessionStorage.getItem(STORE_KEY) === '1'; } catch (e) { remembered = false; }

    if (!local && remembered) {
      gate.remove();
      onPass();
      return;
    }

    document.body.classList.add('is-gated');
    document.querySelectorAll('header,main,footer').forEach(function(n){ n.inert = true; });

    var form = $('#gateForm');
    var input = $('#gateInput');
    var error = $('#gateError');

    function unlock() {
      if (gate.classList.contains('is-open')) return;
      try { if (!local) sessionStorage.setItem(STORE_KEY, '1'); } catch (e) { /* 无痕模式下可能被拒 */ }
      if (input) input.blur();
      document.body.classList.remove('is-gated');
      window.scrollTo({top:0,behavior:'instant'});
      document.querySelectorAll('header,main,footer').forEach(function(n){ n.inert = false; });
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
          if(error) error.textContent = '先写下我们的下一句吧。';
          if (input) input.focus();
          return;
        }

        if (passes.indexOf(normalizePass(value)) !== -1) {
          unlock();
          return;
        }

        if (error) error.textContent = (riddle && riddle.ask) ? '对不上，再想想。' : '口令不对，再想想？';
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
      if (matchMedia('(pointer:fine)').matches) input.focus({preventScroll:true});
    }
  }

  /* ---------------------------------------------- 我们的日子 */
  function initMilestones() {
    var list = $('#milestoneList');
    if (!list) return;
    list.replaceChildren();
    var items = SITE.milestones || [];
    if (!items.length) {
      list.remove();
      return;
    }

    var today = localDay();

    items.forEach(function (m) {
      var d = parseDate(m.date || SITE.us[m.key]);
      if (!d) return;

      var past = d <= today;
      var li = document.createElement('li');
      li.className = 'milestone' + (past ? '' : ' milestone--future');

      var date = document.createElement('p');
      date.className = 'milestone__date';
      date.textContent = fmtDate(d);

      var title = document.createElement('h3');
      title.className = 'milestone__title';
      title.textContent = m.title || '';

      var text = document.createElement('p');
      text.className = 'milestone__text';
      text.textContent = m.text || '';

      li.appendChild(date);
      li.appendChild(title);
      li.appendChild(text);

      if (!past) {
        var tag = document.createElement('span');
        tag.className = 'milestone__tag';
        tag.textContent = '还有 ' + dayDiff(today, d) + ' 天';
        li.appendChild(tag);
      }

      list.appendChild(li);
    });
  }

  /* 实时倒数，跨过目标日自动变成"已经在一起" */
  function swipe(node,run) {
    var start;
    node.addEventListener('touchstart',function(e){start = e.touches.length===1 ? e.touches[0] : null;},{passive:true});
    node.addEventListener('touchend',function(e){
      if(!start || e.touches.length) return;
      var dx=e.changedTouches[0].clientX-start.clientX;
      var dy=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.6) run(dx>0 ? -1 : 1);
    },{passive:true});
  }

  function initCountdown(){
    var day = localDay().getTime();
    var official = parseDate(SITE.us.official);
    var box = $('#postscript');
    var cfg = SITE.countdown || {};
    function frame() {
      var now = cardTime();
      var today = localDay(now);
      if (day !== today.getTime()) {
        day = today.getTime();
        initHero();
        initMilestones();
        initFacts();
      }
      if(!official) return;
      var delta = dayDiff(today,official);
      var seconds = Math.floor(((now+28800000)%86400000)/1000);
      var s = delta > 0 ? 86400 - seconds : seconds;
      var hms = [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':');
      $('#cdDays').textContent = delta > 0 ? delta : 1-delta;
      $('#cdLabel').textContent = delta > 0 ? cfg.before : cfg.after;
      $('#cdTime').textContent = delta > 0 ? '今天还剩 ' + hms : (delta===0 ? '从今天开始，' : '今天已经过了 ') + hms;
      if(box && SITE.extra) {
        var open = delta<=0;
        if (open && box.hidden) {
          $('summary',box).textContent=SITE.extra.title;
          $('p',box).textContent=SITE.extra.text;
        }
        box.hidden=!open;
      }
    }
    frame();
    window.setInterval(frame,1000);
    document.addEventListener('visibilitychange',function(){ if(!document.hidden)frame(); });
  }


  function birthdayInfo(birthStr) {
    var b = parseDate(birthStr);
    if (!b) return null;
    var today = localDay();
    var next = new Date(today.getFullYear(), b.getMonth(), b.getDate());
    if (next < today) next = new Date(today.getFullYear() + 1, b.getMonth(), b.getDate());
    return { days: dayDiff(today, next) };
  }

  function initFacts() {
    var list = $('#factList');
    if (!list) return;

    list.replaceChildren();
    var items = SITE.facts || [];
    if (!items.length) {
      list.remove();
      return;
    }

    items.forEach(function (f) {
      var card = document.createElement('div');
      card.className = 'fact';

      var value = document.createElement('p');
      value.className = 'fact__value';

      if(f.kind === 'birthDate'){ value.textContent = SITE.us.herBirthday.slice(-5).replace('-','.'); } else if (f.kind === 'birthday') {
        var info = birthdayInfo((SITE.us || {}).herBirthday);
        if (!info) return;
        value.textContent = info.days === 0 ? '今天' : String(info.days);
        if (info.days > 0) {
          var unit = document.createElement('span');
          unit.className = 'fact__unit';
          unit.textContent = '天';
          value.appendChild(unit);
        }
      } else {
        value.textContent = f.value || '';
        if (f.unit) {
          var u = document.createElement('span');
          u.className = 'fact__unit';
          u.textContent = f.unit;
          value.appendChild(u);
        }
      }

      var label = document.createElement('p');
      label.className = 'fact__label';
      label.textContent = f.label || '';

      card.appendChild(value);
      card.appendChild(label);

      if (f.note) {
        var note = document.createElement('p');
        note.className = 'fact__note';
        note.textContent = f.note;
        card.appendChild(note);
      }

      list.appendChild(card);
    });
  }

  /* ---------------------------------------------- 关于你 */
  function initStats() {
    var list = $('#statList');
    if (!list) return;
    var items = SITE.stats || [];

    items.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'stat';

      var left = document.createElement('div');
      left.className = 'stat__main';

      var label = document.createElement('p');
      label.className = 'stat__label';
      label.textContent = s.label || '';
      left.appendChild(label);

      if (s.note) {
        var note = document.createElement('p');
        note.className = 'stat__note';
        note.textContent = s.note;
        left.appendChild(note);
      }

      var value = document.createElement('span');
      value.className = 'stat__value';
      value.textContent = s.value || '';

      row.appendChild(left);
      row.appendChild(value);
      list.appendChild(row);
    });
  }

  /* ---------------------------------------------- 刮刮卡 */
  function initScratch() {
    var grid = $('#scratchGrid');
    if (!grid) return;
    var cards = SITE.scratch || [];
    if (!cards.length) {
      grid.remove();
      return;
    }

    cards.forEach(function (text, i) {
      var figure = document.createElement('figure');
      figure.className = 'scratch-card';

      var paper = document.createElement('div');
      paper.className = 'scratch-card__paper';
      paper.textContent = text;

      var canvas = document.createElement('canvas');
      canvas.className = 'scratch-card__cover';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-hidden','true'); paper.setAttribute('aria-hidden','true');

      var cap = document.createElement('figcaption');
      cap.className = 'scratch-card__cap';
      var key = document.createElement('button'); key.textContent='点开第 '+(i+1)+' 张'; key.type='button'; cap.append(key);

      figure.appendChild(paper);
      figure.appendChild(canvas);
      figure.appendChild(cap);
      grid.appendChild(figure);

      mountScratch(figure, canvas);
    });
  }

  function mountScratch(card, canvas) {
    var ctx = canvas.getContext('2d');

    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var drawing = false;
    var lastCheck = 0;
    var done = false;

    function paint() {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var w = rect.width;
      var h = rect.height;

      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#dbc9c4');
      g.addColorStop(0.5, '#c8b2ac');
      g.addColorStop(1, '#ac928c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      for (var x = -h; x < w + h; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var fs = Math.max(13, Math.min(22, w * 0.052));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = '500 ' + fs + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('刮开我', w / 2, h / 2 - fs * 0.75);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.font = Math.round(fs * 0.7) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('S C R A T C H', w / 2, h / 2 + fs * 0.95);
    }

    function erase(x, y) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    function point(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function cleared() {
      try {
        var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        var total = 0;
        var clear = 0;
        for (var i = 3; i < data.length; i += 4 * 16) {
          total += 1;
          if (data[i] < 32) clear += 1;
        }
        return total ? clear / total : 0;
      } catch (err) {
        return 0;
      }
    }

    function finish() {
      if (done) return;
      done = true;
      card.classList.add('is-done');
      $('.scratch-card__paper',card).removeAttribute('aria-hidden');
      $('.scratch-card__cap',card).textContent='随时有效';
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (done) return;
      drawing = true;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      }
      var p = point(e);
      erase(p.x, p.y);
      e.preventDefault();
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!drawing || done) return;
      var p = point(e);
      erase(p.x, p.y);
      var now = Date.now();
      if (now - lastCheck > 180) {
        lastCheck = now;
        if (cleared() > 0.5) finish();
      }
      e.preventDefault();
    });

    function stop() { drawing = false; }

    canvas.addEventListener('pointerup', function () {
      stop();
      if (!done && cleared() > 0.45) finish();
    });
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', stop);

    $('.scratch-card__cap button',card).onclick=finish;
    if(!ctx){finish();return;}
    paint();
    if (window.ResizeObserver) new ResizeObserver(function(){ if (!done && !drawing && canvas.offsetWidth && (canvas.width !== Math.round(canvas.offsetWidth*dpr) || canvas.height !== Math.round(canvas.offsetHeight*dpr))) paint(); }).observe(canvas);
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
    initMilestones();
    initCountdown();
    initFacts();
    initStats();
    initScratch();
    initReveal();
    initEasterEgg();
    document.dispatchEvent(new Event('letter-opened'));
  }

  function start() {
    if (SITE.her && SITE.her.name) {
      $('.hero__eyebrow').textContent = 'For ' + SITE.her.name;
      $('.footer__line').textContent = '写给我的女孩 · ' + SITE.her.name;
    }
    initGate(boot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
