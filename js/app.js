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

  var heroGeneration = 0;
  function initHero() {
    var generation = ++heroGeneration;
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
      var delta = dayDiff(today, official);
      if (countLabel) countLabel.textContent = delta > 0 ? ((SITE.countdown || {}).before || '距离正式表白') : '在一起的第';
      if (countNum) countNum.textContent = String(Math.abs(delta));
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
      if (settled || generation !== heroGeneration) return;
      settled = true;
      daysEl.textContent = String(known);
    }
    function tick(ts) {
      if (settled || generation !== heroGeneration) return;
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
    var photo = Object.assign({},p);
    if (!local && photo.src) photo.src += '?v=story0101';
    return photo;
  });
  // 时间线点开后，实拍照的下一张可以保留同一天的插画。
  var days = (SITE.milestones || []).flatMap(function (m) {
    return [m.picture, m.illustration].filter(Boolean);
  }).map(function (id) {
    return photos.find(function (p) { return p.id === id; });
  }).filter(Boolean);
  var lbGroup = [];
  var lbIndex = 0;
  var lbTrigger = null;

  function inGallery(p) {
    return (p.frame && !p.timelineOnly) || p.temporary;
  }

  function galleryGroup(photo) {
    return photos.filter(function (p) {
      return photo.extra ? p.extra : inGallery(p);
    });
  }

  // 主页面、里程碑和日记共用同一个图片地址，出错时就地重试。
  function picture(photo, timeline) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = timeline ? 'moment-photo' : 'polaroid';
    btn.dataset.kind = photo.id || 'personal';
    var frame = document.createElement('span');
    frame.className = 'polaroid__frame';
    var img = document.createElement('img');
    img.alt = photo.alt || photo.caption || '照片';
    img.decoding = 'async';
    if (photo.extra) img.loading = 'lazy';
    var status = document.createElement('span');
    status.className = 'photo-status';
    status.hidden = true;
    var label = '查看大图，' + photo.caption;
    btn.setAttribute('aria-label',label);

    if (!timeline) {
      var copy = document.createElement('span');
      copy.className = 'polaroid__copy';
      var cap = document.createElement('span');
      cap.className = 'polaroid__cap';
      cap.textContent = photo.caption || '';
      copy.appendChild(cap);
      if (photo.key || photo.id === 'campus') {
        var stamp = document.createElement(photo.key ? 'time' : 'span');
        stamp.className = 'polaroid__date';
        if (photo.key) {
          stamp.dateTime = SITE.us[photo.key];
          stamp.textContent = stamp.dateTime.replace(/-/g,'.');
        } else stamp.textContent = photo.line;
        copy.appendChild(stamp);
      }
      if (photo.line && photo.id !== 'campus') {
        var note = document.createElement('span');
        note.className = 'polaroid__line';
        note.textContent = photo.line;
        copy.appendChild(note);
      }
      btn.appendChild(copy);
    }
    frame.append(img,status);
    btn.appendChild(frame);

    function failed() {
      btn.classList.remove('loading');
      btn.classList.add('is-broken');
      btn.setAttribute('aria-label','重新加载，' + photo.caption);
      status.textContent = '轻点，重新加载';
      status.hidden = false;
    }
    function setImage(src) {
      photo.src = src;
      img.src = src;
      btn.classList.remove('loading','is-broken');
      btn.setAttribute('aria-label',label);
      status.hidden = true;
    }
    function loadImage() {
      if (btn.classList.contains('loading')) return;
      if (!photo.frame || photo.src) { setImage(photo.src); return; }
      btn.classList.add('loading');
      btn.classList.remove('is-broken');
      status.textContent = '照片加载中…';
      status.hidden = false;
      window.letterFrames.load(photo.frame).then(setImage,failed);
    }
    img.addEventListener('error',failed);
    btn.addEventListener('click', function () {
      if (!photo.src || btn.classList.contains('is-broken')) { loadImage(); return; }
      lbGroup = timeline ? days : galleryGroup(photo);
      openLightbox(lbGroup.indexOf(photo),btn);
    });
    loadImage();
    return btn;
  }

  function renderGallery() {
    var grid = $('#galleryGrid');
    var extras = $('#smallCards');
    grid.replaceChildren();
    extras.replaceChildren();
    photos.forEach(function (p) {
      if (inGallery(p)) grid.appendChild(picture(p,false));
      if (p.extra) extras.appendChild(picture(p,false));
    });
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
        hint.textContent = '已经把 ' + files.length + ' 张照片加进来了（只在这次打开时有效）。';
      }
      input.value = '';
    });
  }

  function showCard(index) {
    lbIndex = (index + lbGroup.length) % lbGroup.length;
    var item = lbGroup[lbIndex], image = $('#lbImg');
    var box = $('#lightbox');
    box.classList.toggle('is-wide',['view','campus','luggage','road','grill','maple','year'].includes(item.id));
    box.classList.toggle('is-photo',!!item.frame);
    box.classList.toggle('is-fish',item.id === 'year');
    image.classList.remove('is-loaded');
    image.onload = function () { image.classList.add('is-loaded'); };
    image.alt = item.alt || item.caption || '';
    if (item.src) {
      image.src = item.src;
      if (image.complete) image.classList.add('is-loaded');
    } else {
      image.removeAttribute('src');
      image.alt = '照片加载中…';
      window.letterFrames.load(item.frame).then(function (url) {
        item.src = url;
        if (item === lbGroup[lbIndex]) {
          image.alt = item.alt || item.caption;
          image.src = url;
        }
      },function () {
        if (item === lbGroup[lbIndex]) image.alt = '照片暂时没有打开，请稍后重试。';
      });
    }
    $('#lbCap').textContent = item.caption || '';
    $('#memory').textContent = item.note || '';
    $('#lbCount').textContent = pad(lbIndex + 1) + ' / ' + pad(lbGroup.length);
    $('#lightbox').scrollTop = 0;
  }

  function openLightbox(index, trigger) {
    if (!lbGroup.length || index < 0) return;
    var box = $('#lightbox');
    lbTrigger = trigger;
    showCard(index);
    box.hidden = false;
    box.showModal();
  }

  function initLightbox() {
    var box = $('#lightbox');
    function step(dir) { showCard(lbIndex + dir); }
    $('#lbNext').onclick = function () { step(1); };
    $('#lbPrev').onclick = function () { step(-1); };
    $('#lbClose').onclick = function () { box.close(); };
    box.addEventListener('close', function () {
      if (box.open) return;
      box.hidden = true;
      if (lbTrigger && lbTrigger.isConnected) lbTrigger.focus({preventScroll:true});
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    swipe(box, step);
    box.addEventListener('click', function (e) {
      if (e.target === box) box.close();
    });
  }

  /* 目录复用各段原有入口，相册仍经独立验证。 */
  function initChapters() {
    var key = $('#chapterKey'), list = $('#chapters');
    key.hidden = false;
    key.onclick = function () { list.showModal(); };
    $('#chapterClose').onclick = function () { list.close(); };
    list.addEventListener('click', function (e) {
      if (e.target !== list) return;
      var bounds = list.getBoundingClientRect();
      if(e.clientY < bounds.top || e.clientY > bounds.bottom ||
         e.clientX < bounds.left || e.clientX > bounds.right) list.close();
    });
    function jump(target) {
      if (!target || target.hidden) return;
      if (list.open) list.close();
      if (target.id === 'postscript') target.open = true;
      if (target.id === 'album' && $('#albumPanel').hidden && !local) {
        document.dispatchEvent(new Event('letter-open-album'));
      }
      target.classList.add('is-visible');
      var focus = target.querySelector('summary, h2, h3') || target;
      if (!focus.hasAttribute('tabindex') && focus.tagName !== 'SUMMARY') focus.tabIndex = -1;
      focus.focus({preventScroll:true});
      target.scrollIntoView({
        behavior: prefersReduced ? 'instant' : 'smooth',
        block: target.id === 'postscript' && target.offsetHeight < innerHeight - 72 ? 'center' : 'start'
      });
    }
    $$('[data-jump]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        jump(document.getElementById(link.dataset.jump));
      });
    });
    var prev = scrollY, revealKey;
    function track() {
      var y = Math.max(0, scrollY);
      var away = y > 140;
      key.classList.toggle('chapter-key--small',away);
      if (!away || y < prev - 3 || y+innerHeight >= document.documentElement.scrollHeight-4) {
        key.classList.remove('chapter-key--quiet');
      } else if(y > prev + 5) {
        key.classList.add('chapter-key--quiet');
        clearTimeout(revealKey);
        revealKey = setTimeout(function () { key.classList.remove('chapter-key--quiet'); }, 500);
      }
      prev = y;
    }
    window.addEventListener('scroll', track, {passive:true});
    track();
  }

  /* ---------------------------------------------- 语录 */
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
    $('#quoteCount').textContent = pad(quoteIndex + 1) + ' / ' + pad(quotes.length);
    dots.forEach(function (d, i) {
      d.setAttribute('aria-pressed', i === quoteIndex ? 'true' : 'false');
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
        dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 句');
        dot.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        dot.addEventListener('click', function () { showQuote(i, i > quoteIndex ? 1 : -1); });
        dotsWrap.appendChild(dot);
      });
    }

    textEl.textContent = quotes[0];
    $('#quoteCount').textContent = '01 / ' + pad(quotes.length);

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
      if (entry.key) article.id = 'entry-' + entry.key;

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
      var photo = entry.key && days.find(function (item) { return item.key === entry.key; });
      if (photo) inner.appendChild(picture(photo,true));
      wrap.appendChild(inner);

      body.appendChild(h3);
      body.appendChild(wrap);
      article.appendChild(aside);
      article.appendChild(body);
      list.appendChild(article);

      function setOpen(open) {
        article.classList.toggle('is-open', open);
        wrap.inert = !open;
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        chev.textContent = open ? '－' : '＋';
      }

      toggle.addEventListener('click', function () {
        setOpen(!article.classList.contains('is-open'));
      });

      setOpen(i === 0);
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
      line.scrollIntoView({block:'nearest',behavior:prefersReduced?'instant':'smooth'});
      heart.setAttribute('aria-label', '送给你的话');
    }

    heart.addEventListener('click', function () {
      taps += 1;
      heart.classList.add('is-tapped');
      window.setTimeout(function () { heart.classList.remove('is-tapped'); }, 260);
      if (taps >= 3) reveal();
      $('.footer__note').textContent = taps === 1 ? '再点两下。' : taps === 2 ? '还有一下。' : '写到这里，又想你了。';
    });

  }

  /* ---------------------------------------------- 口令门 */
  function initGate(onPass) {
    var gate = $('#gate');
    if (!gate) { onPass(); return; }

    var riddle = SITE.riddle || null;
    var frames = window.letterFrames;
    if (!frames || !window.crypto || !window.crypto.subtle) {
      $('#gateError').textContent = '请刷新，或在手机自带浏览器里打开这封信。';
      $('#gateForm').hidden = true;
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
      if (askSub) askSub.textContent = '写下另一句，就能拆信。';
    }

    var hint = $('#gateHint');
    if (hint && SITE.gateHint) hint.textContent = SITE.gateHint;

    var rehearsal = local && (location.search === '?edit' || preview === 'official');
    if (rehearsal) $('.gallery__foot').hidden = preview === 'official';

    document.body.classList.add('is-gated');
    document.querySelectorAll('header,main,footer').forEach(function(n){ n.inert = true; });

    var form = $('#gateForm');
    var input = $('#gateInput');
    var error = $('#gateError');

    function unlock() {
      if (gate.classList.contains('is-open')) return;
      input.value = '';
      input.blur();
      document.body.classList.remove('is-gated');
      window.scrollTo({top:0,behavior:'instant'});
      document.querySelectorAll('header,main,footer').forEach(function(n){ n.inert = false; });
      gate.classList.add('is-open');
      window.setTimeout(function () {
        if (gate.parentNode) gate.parentNode.removeChild(gate);
      }, 380);
      onPass();
    }

    frames.restore(rehearsal).then(function (ok) { if (ok) unlock(); });

    if (form) {
      var submit = $('button',form);
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var value = input ? String(input.value || '').trim() : '';

        if (!value) {
          if(error) error.textContent = '先写下我们的下一句吧。';
          if (input) input.focus();
          return;
        }

        if (submit.disabled || gate.classList.contains('is-open')) return;
        submit.disabled = true;
        var matched;
        try {
          matched = await frames.unlock(normalizePass(value));
        } catch (err) {
          error.textContent = '信没能打开，请刷新后重试。';
          return;
        } finally {
          submit.disabled = false;
        }
        if (matched) {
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
      var photo = days.find(function (item) { return item.id === m.picture; });
      if (photo) li.appendChild(picture(photo,true));
      if (m.key === 'letter') {
        var read = document.createElement('button');
        read.type = 'button';
        read.className = 'read-letter';
        read.textContent = '读读我收信那天的日记  →';
        read.addEventListener('click',function () {
          var entry = $('#entry-letter');
          var toggle = $('.entry__toggle',entry);
          if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
          entry.classList.add('is-visible');
          toggle.focus({preventScroll:true});
          entry.scrollIntoView({block:'start',behavior:prefersReduced ? 'instant' : 'smooth'});
        });
        li.appendChild(read);
      }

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
    node.addEventListener('touchcancel',function(){start=null;},{passive:true});
    node.addEventListener('touchend',function(e){
      if(!start || e.touches.length) return;
      if (window.visualViewport && window.visualViewport.scale > 1.05) {start=null; return;}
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
      var shownDays = String(Math.abs(delta));
      var label = delta > 0 ? cfg.before : cfg.after;
      if ($('#cdDays').textContent !== shownDays) $('#cdDays').textContent = shownDays;
      if ($('#cdLabel').textContent !== label) $('#cdLabel').textContent = label;
      $('#cdTime').textContent = delta > 0 ? '今天还剩 ' + hms :
        (delta === 0 ? '在一起 ' : '今天已过 ') + hms;
      if(box && SITE.extra && box.hidden !== (delta > 0)) {
        box.hidden = delta > 0;
        if (!box.hidden) {
          $('summary',box).textContent=SITE.extra.title;
          $('p',box).textContent=SITE.extra.text;
          $('#letterDate').dateTime=SITE.us.official;
          $('#letterDate').textContent=fmtDate(official);
        } else {
          box.open=false;
          $('summary',box).textContent='';
          $('p',box).textContent='';
        }
        $$('[data-jump="postscript"]').forEach(function(a){a.hidden=box.hidden;});
        $('#heroTicket').hidden=!box.hidden;
      }
    }
    var ticker;
    function active() {
      window.clearInterval(ticker);
      frame();
      if(!document.hidden) ticker=window.setInterval(frame,1000);
    }
    active();
    document.addEventListener('visibilitychange',active);
    window.addEventListener('pageshow',active);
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
    var grid = $('#scratchGrid'), cards = SITE.scratch || [];
    if (!grid || !cards.length) {
      if (grid) grid.remove();
      return;
    }
    var store = 'letter-tickets-v1';
    var progress = $('#ticketProgress');
    var opened = new Set();
    try {
      JSON.parse(localStorage.getItem(store) || '[]').forEach(function (i) {
        if (Number.isInteger(i) && i >= 0 && i < cards.length) opened.add(i);
      });
    } catch (err) { /* 浏览器禁用存储时，仍可在本页刮开。 */ }

    function update() {
      progress.textContent = '已刮开 ' + opened.size + ' / ' + cards.length;
      progress.parentElement.hidden = !opened.size;
      try { localStorage.setItem(store, JSON.stringify(Array.from(opened))); } catch (err) {}
    }

    var tickets = cards.map(function (text, i) {
      var figure = document.createElement('figure');
      figure.className = 'scratch-card';
      var stub = document.createElement('div');
      stub.className = 'ticket-stub';
      stub.setAttribute('aria-hidden', 'true');
      stub.textContent = '№ ' + pad(i + 1);
      var paper = document.createElement('div');
      paper.className = 'scratch-card__paper';
      paper.textContent = text;
      var canvas = document.createElement('canvas');
      canvas.className = 'scratch-card__cover';
      canvas.setAttribute('aria-hidden','true');
      var cap = document.createElement('figcaption');
      cap.className = 'scratch-card__cap';
      var key = document.createElement('button');
      key.type = 'button';
      key.textContent = '直接打开';
      key.setAttribute('aria-label', '直接打开第 ' + (i + 1) + ' 张券');
      var note = document.createElement('span');
      note.textContent = '随时有效';
      cap.append(key, note);
      figure.append(stub, paper, canvas, cap);
      grid.appendChild(figure);

      var paint = mountScratch(canvas, i, function () { show(true); });
      function show(done, initial) {
        figure.classList.toggle('is-done', done);
        if (done) {
          opened.add(i);
          paper.removeAttribute('aria-hidden');
          if (key === document.activeElement) {
            paper.tabIndex = -1;
            paper.focus({preventScroll:true});
          }
        } else {
          opened.delete(i);
          paper.setAttribute('aria-hidden','true');
          paint();
        }
        key.hidden = done;
        note.hidden = !done;
        if (!initial) update();
      }
      key.onclick = function () { show(true); };
      show(opened.has(i), true);
      return show;
    });
    update();
    $('#coverTickets').onclick = function () {
      tickets.forEach(function (show) { show(false, true); });
      update();
      $('button', grid).focus({preventScroll:true});
      grid.scrollIntoView({behavior:prefersReduced ? 'instant' : 'smooth',block:'nearest'});
    };
  }

  function mountScratch(canvas, index, reveal) {
    var ctx = canvas.getContext('2d', {willReadFrequently:true});
    var card = canvas.parentElement;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var last, pointer, lastCheck = 0;
    var colors = [
      ['#fae6e0', '#ebbac0', '#743444'],
      ['#e6eee2', '#b5d1bf', '#345a4b'],
      ['#ffedcc', '#f1d09b', '#6d4829']
    ][index % 3];

    function paint() {
      last = null;
      if (!ctx) return;
      var rect = canvas.getBoundingClientRect();
      var w = rect.width, h = rect.height;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, colors[0]);
      g.addColorStop(1, colors[1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.34)';
      for (var x = -h; x < w + h; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
      ctx.fillStyle = colors[2];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 18px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('✧  刮开看看  ✧', w / 2, h / 2 - 11);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = '#000';
      ctx.lineCap = 'round';
      ctx.lineWidth = 42;
    }
    if (!ctx) return paint;
    function erase(e) {
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left, y = e.clientY - rect.top;
      ctx.beginPath();
      ctx.moveTo(last ? last.x : x - .1, last ? last.y : y);
      ctx.lineTo(x,y);
      ctx.stroke();
      last = {x:x,y:y};
    }
    function check() {
      lastCheck = Date.now();
      var data;
      try { data = ctx.getImageData(0, 0, canvas.width, canvas.height).data; }
      catch (err) { return; }
      var clear = 0, total = 0;
      for (var i = 3; i < data.length; i += 4 * 17) {
        total++;
        if (data[i] < 32) clear++;
      }
      if (clear > total * .4) {
        last = null;
        reveal();
      }
    }
    canvas.addEventListener('pointerdown', function (e) {
      if (!e.isPrimary || e.button !== 0 || card.classList.contains('is-done')) return;
      pointer = e.pointerId;
      if (canvas.setPointerCapture) canvas.setPointerCapture(pointer);
      last = null;
      erase(e);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!last || e.pointerId !== pointer) return;
      erase(e);
      if (Date.now() - lastCheck > 160) check();
    });
    function stop(e) {
      if (!last || e.pointerId !== pointer) return;
      last = null;
      check();
    }
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('lostpointercapture', stop);
    if (window.ResizeObserver) new ResizeObserver(function () {
      var r = canvas.getBoundingClientRect();
      if (!last && !card.classList.contains('is-done') &&
         (canvas.width !== Math.round(r.width*dpr) || canvas.height !== Math.round(r.height*dpr))) paint();
    }).observe(canvas);
    return paint;
  }

  /* ---------------------------------------------- 启动 */
  function boot() {
    initHero();
    renderGallery();
    initPhotoPick();
    initLightbox();
    initChapters();
    initQuotes();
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
      $('#gateName').textContent = SITE.her.name;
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
