/* 广州来信 | 原生浏览器脚本，无需安装依赖。内容见 data.js */
(() => {
  'use strict';
  const site = window.SITE || {};
  const us = site.us || {}, cover = site.cover || {}, letter = site.letter || {};
  const $ = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const text = (id, str) => {
    const node = $(id), value = String(str ?? '');
    if (node.textContent !== value) node.textContent = value;
  };
  const el = (tag, cls, str) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (str != null) node.textContent = str;
    return node;
  };
  function button(cls, label) {
    const btn = el('button', cls, label);
    btn.type = 'button';
    return btn;
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  }
  const pad = n => String(n).padStart(2, '0');
  const local = location.protocol === 'file:';
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showSection(id, show) {
    $(id).hidden = !show;
    const link = document.querySelector('#catalog a[href="#' + id + '"]');
    if (link) link.hidden = !show;
  }
  function swipe(node, step) {
    let start;
    node.addEventListener('touchstart', e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    }, {passive: true});
    node.addEventListener('touchend', e => {
      if (!start || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.45) step(dx > 0 ? -1 : 1);
    }, {passive: true});
    node.addEventListener('touchcancel', () => { start = null; });
  }

  // 所有纪念日以广州当地的日历为准，跨时区也保持一致。
  const DAY = 86400000, OFFSET = 8 * 3600000;
  const chinaNow = () => Date.now() + OFFSET + previewShift;
  const dayOf = (ms = chinaNow()) => Math.floor(ms / DAY) * DAY;
  const dateString = ms => new Date(ms).toISOString().slice(0, 10);
  const dotDate = ms => dateString(ms).replace(/-/g, '.');
  function parseDate(str) {
    if (!/^\d{4}-\d\d-\d\d$/.test(str)) return null;
    const ms = Date.parse(str + 'T00:00:00Z');
    return Number.isFinite(ms) && dateString(ms) === str ? ms : null;
  }
  const resolveDate = item => parseDate(item.date || us[item.key]);
  const met = parseDate(us.met);
  const official = parseDate(us.official || site.countdown?.target);
  const birthday = parseDate(/^\d\d-\d\d$/.test(us.herBirthday) ? '2000-' + us.herBirthday : us.herBirthday);
  const localView = local ? new URLSearchParams(location.search).get('preview') : null;
  // 本地预演只改这次浏览器页面内的时钟，外网不读取该参数。
  const previewShift = localView === 'official' && official != null
    ? official + 17 * 3600000 - (Date.now() + OFFSET) : 0;
  function birthdayText(today) {
    const year = new Date(today).getUTCFullYear();
    const b = new Date(birthday);
    const calc = yy => Date.UTC(yy, b.getUTCMonth(), b.getUTCDate());
    const next = calc(year) < today ? calc(year+1) : calc(year);
    return (next - today) / DAY;
  }

  // 口令只负责拆信仪式。只记在本标签页，合上信时清除。
  const storeKey = 'letter-unlocked-v1';
  const normalize = str => String(str || '').normalize('NFKC').replace(/[\s，。,.！!？?、~～]+/g,'').toLowerCase();
  const raw = site.riddle?.answer ?? site.passcode ?? [];
  const passes = [raw].flat().map(normalize).filter(Boolean);
  let remembered = false, ready = false, clockTimer;
  try { remembered = sessionStorage.getItem(storeKey) === '1'; } catch {}
  function initGate() {
    const question = site.riddle?.ask;
    const name = site.her?.short || site.her?.name || '你';
    all('[data-city]').forEach(node => { node.textContent = (cover.city || '广州') + '来信'; });
    text('postDate', official == null ? dotDate(dayOf()) : dotDate(official));
    text('addressee', name + '，亲启');
    text('gateSub', question ? cover.prompt : '写下我们约好的暗号。');
    $('promptRow').hidden = !question;
    text('gateAsk', question);
    text('submitText', cover.submit || '拆开这封信');
    if (!question) {
      text('gateLabel','暗号');
      $('gateInput').placeholder = '输入暗号';
    }
    $('hintButton').hidden = !site.gateHint;
    $('hintButton').onclick = () => {
      $('gateHint').hidden = !$('gateHint').hidden;
      text('gateHint', site.gateHint);
      $('hintButton').setAttribute('aria-expanded', String(!$('gateHint').hidden));
      text('hintButton', $('gateHint').hidden ? '忘了暗号？看提示' : '收起提示');
    };
    $('gateInput').oninput = () => {
      text('gateError', '');
      $('gateInput').removeAttribute('aria-invalid');
    };
    $('gateForm').onsubmit = event => {
      event.preventDefault();
      const value = normalize($('gateInput').value);
      if (passes.includes(value)) {
        try { sessionStorage.setItem(storeKey, '1'); } catch {}
        openBook(true);
        return;
      }
      text('gateError', !value ? '先写下' + (question ? '下一句' : '暗号') + '吧。' : '差一点，再想想？');
      $('gateInput').setAttribute('aria-invalid', 'true');
      $('gateInput').focus();
      $('gateInput').select();
    };
    $('closeBook').hidden = !passes.length;
    $('closeBook').onclick = closeBook;
    if (!passes.length || (local ? localView !== 'cover' && location.hash !== '#gate' : remembered)) openBook(false);
  }
  function openBook(fromInput) {
    $('gateInput').blur();
    $('gate').hidden = true;
    $('book').hidden = false;
    $('themeColor').content = matchMedia('(prefers-color-scheme: dark)').matches ? '#172238' : '#fbf6ea';
    document.title = (site.her?.name || '给你') + ' · 见字如面';
    if (!ready) {
      initLetter();
      initMenu();
      initGallery();
      initDiary();
      initAbout();
      initQuotes();
      initVoices();
      initScratch();
      initHeart();
      ready = true;
    }
    runClock();
    if (fromInput) {
      $('salute').focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'instant'});
      if (!reduced()) $('book').animate?.([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}], {duration:510,easing:'ease-out'});
    } else if (location.hash && $(location.hash.slice(1))?.closest('#book')) {
      requestAnimationFrame(() => $(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));
    }
    updateProgress();
  }
  function closeBook() {
    try { sessionStorage.removeItem(storeKey); } catch {}
    stopPlaying();
    clearInterval(clockTimer);
    closeMenu();
    $('book').hidden = true;
    $('gate').hidden = false;
    $('gateInput').value = '';
    $('themeColor').content = '#192d48';
    document.title = '广州来信 · 见字如面';
    if (!$('gateHint').hidden) $('hintButton').click();
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch {}
    }
    window.scrollTo({top:0,behavior:'instant'});
  }
  function initLetter() {
    text('salute', (site.her?.short || site.her?.name || '你') + '，' + (letter.title || '见字如面。'));
    for (const paragraph of (letter.paragraphs || [])) $('paragraphs').append(el('p', '', paragraph));
    text('fullName', site.her?.name);
    text('signature', letter.signature);
    text('footerNote', letter.caption);
    text('coverLine1', cover.line1);
    text('coverLine2', cover.line2);
    text('coverNote', cover.note);
    $('wishButton').onclick = () => {
      const reveal = $('wish').hidden;
      $('wish').hidden = !reveal;
      $('wishButton').setAttribute('aria-expanded', String(reveal));
      text('wishCaption', reveal ? '收好这个心愿' : '点亮一盏心愿灯');
      text('wish', letter.wish);
      if (reveal && !reduced()) {
        for (let i = 0; i < 7; i++) {
          const spark = el('i', 'floating');
          spark.setAttribute('aria-hidden','true');
          spark.style.setProperty('--dx',(i-3)*14 + 'px');
          spark.style.animationDelay = (i*85) + 'ms';
          $('wishButton').append(spark);
          setTimeout(() => spark.remove(), 3000);
        }
      }
    };
  }
  function toggleMenu(open) {
    $('catalog').classList.toggle('open', open);
    $('menuButton').setAttribute('aria-expanded',String(open));
    $('menuButton').setAttribute('aria-label',open ? '关闭目录' : '打开目录');
    $('menuButton').replaceChildren(icon(open ? 'close' : 'menu'));
  }
  function closeMenu() { if ($('catalog').classList.contains('open')) toggleMenu(false); }
  function updateProgress() {
    const range = document.documentElement.scrollHeight - innerHeight;
    $('progress').style.transform = 'scaleX(' + Math.min(1, Math.max(0,scrollY / (range || 1))) + ')';
  }
  function initMenu() {
    $('menuButton').onclick = () => toggleMenu(!$('catalog').classList.contains('open'));
    document.addEventListener('click', e => { if (!e.composedPath().includes($('menuButton'))) closeMenu(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && $('catalog').classList.contains('open')) { closeMenu(); $('menuButton').focus(); }
    });
    $('mast').addEventListener('focusout',e => { if (e.relatedTarget && !$('mast').contains(e.relatedTarget)) closeMenu(); });
    window.addEventListener('scroll',updateProgress,{passive:true});
    window.addEventListener('resize',updateProgress);
  }

  // 约会明信片和相册共用原生弹窗，可滑动、按方向键或点按钮。
  const dates = (site.dates || []).filter(d => d.src);
  const photos = (site.photos || []).filter(p => p.src);
  let activeSet = [], activeIndex = 0, lastDraw = -1, returnTo;
  function renderCards(grid, items) {
    grid.replaceChildren();
    items.forEach((item, index) => {
      const btn = button('print');
      btn.setAttribute('aria-label', '打开' + (item.caption || item.alt || '第 ' + (index+1) + ' 张'));
      const frame = el('span','print-image');
      const img = el('img');
      img.loading = 'lazy';
      img.alt = item.alt || item.caption || '';
      img.src = item.src;
      img.onerror = () => frame.replaceChildren(el('span','missing','图片暂时没能加载'));
      const label = el('span','print-caption');
      label.append(el('span','',item.caption || '第 ' + (index+1) + ' 张'),icon('arrow'));
      frame.append(img);
      btn.append(frame, label);
      btn.onclick = () => openViewer(items,index,btn);
      grid.append(btn);
    });
  }
  function draw() {
    const previous = $('lightbox').open ? activeIndex : lastDraw;
    let n = Math.floor(Math.random() * dates.length);
    if (dates.length > 1 && previous >= 0) {
      n = (previous + 1 + Math.floor(Math.random()*(dates.length-1))) % dates.length;
    }
    lastDraw = n;
    openViewer(dates,n,$('pickDate'));
  }
  function openViewer(items,index,from) {
    activeSet = items;
    showFrame(index);
    if ($('lightbox').open) return;
    returnTo = from;
    $('lightbox').showModal();
    document.documentElement.classList.add('locked');
  }
  function showFrame(index) {
    const isDate = activeSet === dates;
    const length = activeSet.length;
    activeIndex = (index + length) % length;
    const item = activeSet[activeIndex];
    $('lbImg').alt = item.alt || item.caption || '';
    $('lbImg').src = item.src;
    $('lbImg').parentElement.classList.toggle('snapshot', !isDate);
    $('lbAgain').hidden = !isDate || length < 2;
    $('lbNumber').hidden = isDate;
    $('lbPrev').hidden = $('lbNext').hidden = length < 2;
    text('lbType',isDate ? '下次见面  /  NO. ' + pad(activeIndex+1) : '我们的相册');
    text('lbNumber', activeIndex+1 + ' / ' + length);
    text('lbCap',item.caption || item.alt || '我们的相册');
    text('lbNote',item.note);
    $('lbNote').hidden = !item.note;
    if ($('lightbox').open && !reduced()) $('lbImg').animate?.([{opacity:.3},{opacity:1}],{duration:220});
  }
  function initGallery() {
    showSection('dates',dates.length);
    renderCards($('dateGrid'),dates);
    $('pickDate').onclick = draw;
    $('pickDate').hidden = dates.length < 2;
    const canPreview = local && !localView;
    showSection('gallery',photos.length || canPreview);
    renderCards($('galleryGrid'),photos);
    $('previewPhoto').hidden = $('photoHint').hidden = !canPreview;
    $('previewPhoto').onclick = () => $('photoPick').click();
    $('photoPick').onchange = e => {
      for (const file of e.target.files) {
        if (file.type.startsWith('image/')) photos.push({src:URL.createObjectURL(file), caption:file.name.replace(/\.[^.]+$/, '')});
      }
      renderCards($('galleryGrid'),photos);
      e.target.value = '';
    };
    const box = $('lightbox');
    const step = dir => showFrame(activeIndex + dir);
    $('lbPrev').onclick = () => step(-1);
    $('lbNext').onclick = () => step(1);
    $('lbAgain').onclick = draw;
    $('lbClose').onclick = () => box.close();
    box.onclick = e => { if (e.target === box) box.close(); };
    box.onclose = () => {
      document.documentElement.classList.remove('locked');
      returnTo?.focus({preventScroll:true});
    };
    box.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    swipe(box,step);
  }

  function initDiary() {
    const diary = (site.diary || []).slice().sort((a,b) => resolveDate(b) - resolveDate(a));
    showSection('diary',diary.length);
    diary.forEach((entry,i) => {
      const d = resolveDate(entry);
      const item = el('details','entry');
      const head = el('summary');
      const time = el('time','',d != null ? dotDate(d) : '');
      if (d != null) time.dateTime = dateString(d);
      head.append(time,el('span','',entry.title));
      item.append(head,el('p','',entry.text));
      item.open = i === 0;
      $('diaryList').append(item);
    });
  }

  function initAbout() {
    const facts = site.facts || [], stats = site.stats || [];
    showSection('about',facts.length || stats.length);
    for (const s of stats) {
      const row = el('div','detail');
      const name = el('div');
      name.append(el('h3','',s.label), el('p','',s.note));
      row.append(name,el('strong','',s.value));
      $('statList').append(row);
    }
  }
  function renderFacts(today) {
    $('factList').replaceChildren();
    for (const f of site.facts || []) {
      let {value,unit,label,note} = f;
      if (f.kind === 'birthday' || f.kind === 'birthDate') {
        if (birthday == null) continue;
        if (f.kind === 'birthday') {
          const days = birthdayText(today);
          value = days || '今天';
          unit = days ? '天' : '';
          if (!days) { label = '生日快乐'; note = '许个心愿吧'; }
        } else { value = dotDate(birthday).slice(5); }
      }
      const fact = el('div','fact');
      const number = el('strong','',value);
      if (unit) number.append(el('small','',unit));
      fact.append(number,el('span','',label),el('p','',note));
      $('factList').append(fact);
    }
  }
  function renderDays(today) {
    text('todayDate', dotDate(today));
    text('daysCount', met == null ? '—' : Math.max(0,(today-met)/DAY+1));
    text('sinceDate',met == null ? '' : dotDate(met));
    $('milestoneList').replaceChildren();
    const countdown = site.countdown || {};
    $('countdown').hidden = official == null;
    if (official != null) {
      const diff = (official-today)/DAY;
      if (diff <= 0) {
        text('cdDays',1-diff);
        text('cdUnit','天');
      }
      $('extraLetter').hidden = diff > 0 || !site.extra?.body;
      if (!$('extraLetter').hidden) {
        text('extraTitle',site.extra.title || '还有几句想对你说');
        text('extraBody',site.extra.body);
      }
      text('cdLabel', diff > 0 ? countdown.before : countdown.after);
    }
    for (const item of site.milestones || []) {
      const d = resolveDate(item);
      if (d == null) continue;
      const node = el('li', d > today ? 'future' : '');
      const time = el('time','',dotDate(d));
      time.dateTime = dateString(d);
      if (d === today) time.append(el('span','','今天'));
      if (d > today) time.append(el('span','','约好了'));
      node.append(time,el('h3','',item.title),el('p','',item.text));
      $('milestoneList').append(node);
    }
    renderFacts(today);
  }
  let lastDay;
  function clockTick() {
    const now = chinaNow(), today = dayOf(now);
    if (today !== lastDay) {
      lastDay = today;
      renderDays(today);
      if (quotes.length) showQuote((today / DAY) % quotes.length);
    }
    if (official == null) return;
    const seconds = Math.floor((now - today) / 1000);
    const ahead = now < official;
    const remaining = Math.ceil((official-now)/1000);
    const t = ahead ? remaining % 86400 : seconds;
    const hours = Math.floor(t/3600), minutes = Math.floor(t/60)%60, secs = t%60;
    const hms = [hours,minutes,secs].map(pad).join(' : ');
    if (ahead) {
      const days = Math.floor(remaining/86400);
      text('cdDays', days || hours || minutes || secs);
      text('cdUnit', days ? '天' : hours ? '小时' : minutes ? '分钟' : '秒');
      text('cdTime',days ? hms : hours ? pad(minutes)+' 分 '+pad(secs)+' 秒' : minutes ? pad(secs)+' 秒' : '见字如面');
    } else {
      text('cdTime', (today === official ? '从今天开始' : '今天已过') + '  ·  ' + hms);
    }
  }
  function runClock() {
    clearInterval(clockTimer);
    clockTick();
    if (!document.hidden) clockTimer = setInterval(clockTick,1000);
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) clearInterval(clockTimer);
    else if (!$('book').hidden) runClock();
  });

  // 朗读与录音共用播放状态，切换时停掉上一个，不能朗读时保留文字。
  let playing = null;
  const quotes = site.quotes || [];
  let quoteIndex = 0;
  function stopPlaying() {
    if (!playing) return;
    const old = playing;
    playing = null;
    clearTimeout(old.timeout);
    old.btn.setAttribute('aria-pressed','false');
    old.btn.setAttribute('aria-label',old.label);
    if (old.btn === $('quoteSpeak')) text('quoteSpeakLabel','朗读');
    else old.btn.replaceChildren(icon('play'));
    if (old.audio) old.audio.pause();
    else if (old.speech) window.speechSynthesis?.cancel();
  }
  function play(btn,item) {
    const stop = playing?.btn === btn;
    stopPlaying();
    $('voiceStatus').hidden = true;
    if (stop) return;
    const token = {btn, label:btn.getAttribute('aria-label') || '朗读'};
    playing = token;
    btn.setAttribute('aria-pressed','true');
    btn.setAttribute('aria-label','停止播放');
    if (btn === $('quoteSpeak')) text('quoteSpeakLabel','停止');
    else btn.replaceChildren(icon('stop'));
    function end() { if (playing === token) stopPlaying(); }
    function fail() {
      if (playing !== token) return;
      end();
      text('voiceStatus',item.audio ? '暂时没能播放录音，先读读文字吧。' : '这台设备暂时无法朗读，先读读文字吧。');
      $('voiceStatus').hidden = false;
    }
    try {
      if (item.audio) {
        const a = token.audio = new Audio(item.audio);
        a.onended = end;
        a.onerror = fail;
        a.play().catch(fail);
      } else if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        const speech = token.speech = new SpeechSynthesisUtterance(item.text);
        speech.lang = 'zh-CN';
        speech.rate = .93;
        const chinese = window.speechSynthesis.getVoices().find(v => /^zh[-_]CN/i.test(v.lang));
        if (chinese) speech.voice = chinese;
        token.timeout = setTimeout(fail,6500);
        speech.onstart = () => clearTimeout(token.timeout);
        speech.onend = end;
        speech.onerror = fail;
        window.speechSynthesis.speak(speech);
      } else fail();
    } catch { fail(); }
  }
  function showQuote(index) {
    if (playing?.btn === $('quoteSpeak')) stopPlaying();
    quoteIndex = (index + quotes.length) % quotes.length;
    text('quoteText',quotes[quoteIndex]);
    text('quotePosition',pad(quoteIndex+1) + ' / ' + pad(quotes.length));
  }
  function initQuotes() {
    showSection('quotes',quotes.length);
    if (!quotes.length) return;
    const step = dir => showQuote(quoteIndex + dir);
    $('quotePrev').onclick = () => step(-1);
    $('quoteNext').onclick = () => step(1);
    $('quotePrev').hidden = $('quoteNext').hidden = quotes.length < 2;
    $('quoteSpeak').onclick = () => play($('quoteSpeak'),{text:quotes[quoteIndex]});
    $('quoteCard').onkeydown = e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    swipe($('quoteCard'),step);
  }
  function initVoices() {
    const voices = site.voices || [];
    showSection('voice',voices.length);
    document.querySelector('.voice-band').hidden = !voices.length && !quotes.length;
    for (const item of voices) {
      const row = el('article','voice');
      const btn = button('round');
      btn.append(icon('play'));
      btn.setAttribute('aria-label','播放' + item.title);
      btn.onclick = () => play(btn,item);
      const body = el('div');
      const heading = el('h3','',item.title);
      heading.append(el('small','',item.audio ? (item.length || '录音') : '设备朗读'));
      body.append(heading,el('p','',item.text));
      row.append(btn,body);
      $('voiceList').append(row);
    }
  }
  window.addEventListener('pagehide', stopPlaying);

  function initScratch() {
    showSection('scratch',site.scratch?.length);
    (site.scratch || []).forEach((message, i) => {
      const ticket = el('article','ticket');
      const head = el('div','ticket-head');
      const no = pad(i+1);
      head.append(el('span','','双人票'),icon('heart'),el('span','','Nº ' + no));
      const panel = el('div','scratch-area');
      const answer = el('p','', message);
      answer.setAttribute('aria-hidden','true');
      const canvas = el('canvas');
      canvas.setAttribute('aria-hidden','true');
      const reveal = button('reveal','揭开第 ' + (i+1) + ' 张');
      const label = el('span','redeem','随时有效');
      label.hidden = true;
      panel.append(answer,canvas);
      ticket.append(head,panel,reveal,label);
      $('scratchGrid').append(ticket);
      let down = false, finished = false, observer;
      const ctx = canvas.getContext('2d',{willReadFrequently:true});
      function finish() {
        if (finished) return;
        finished = true;
        observer?.disconnect();
        ticket.classList.add('revealed');
        answer.removeAttribute('aria-hidden');
        answer.setAttribute('role','status');
        answer.tabIndex = -1;
        if (document.activeElement === reveal) answer.focus({preventScroll:true});
        reveal.hidden = true;
        label.hidden = false;
      }
      reveal.onclick = finish;
      if (!ctx) { finish(); return; }
      function paint() {
        if (finished || !canvas.offsetWidth) return;
        const w = canvas.offsetWidth, h = canvas.offsetHeight;
        if (canvas.width === w*2 && canvas.height === h*2) return;
        canvas.width = w*2;
        canvas.height = h*2;
        ctx.scale(2,2);
        ctx.fillStyle = ['#9e4239','#2f5773','#457162'][i%3];
        ctx.fillRect(0,0,w,h);
        ctx.fillStyle = '#fff5e430';
        for (let x=0; x<w; x+=14) for (let y=0; y<h; y+=14) {
          ctx.beginPath(); ctx.arc(x+(y%28 ? 10 : 3),y+5,1.25,0,Math.PI*2); ctx.fill();
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '22px Ink, KaiTi, serif';
        ctx.fillStyle = '#fff5dc';
        ctx.fillText('刮 一 刮', w/2,h/2);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.lineWidth = Math.min(h*.46,52);
      }
      paint();
      document.fonts?.ready.then(() => {
        if (!down && !finished && !canvas.dataset.started) {canvas.width = 1; paint();}
      });
      if (window.ResizeObserver) {
        observer = new ResizeObserver(paint);
        observer.observe(canvas);
      }
      const pos = e => {
        const r = canvas.getBoundingClientRect();
        return [e.clientX-r.left,e.clientY-r.top];
      };
      let last, lastCheck = 0;
      function check() {
        const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let erased = 0;
        for (let j=3;j<pixels.length;j+=68) if (pixels[j] < 64) erased++;
        if (erased*68 > pixels.length*.35) finish();
      }
      function erase(e) {
        if (!down || finished) return;
        const point = pos(e);
        ctx.beginPath();
        ctx.moveTo(...last);
        ctx.lineTo(...point);
        ctx.stroke();
        last = point;
        if (e.timeStamp - lastCheck > 160) {check(); lastCheck = e.timeStamp;}
      }
      canvas.onpointerdown = e => {
        if (finished || !e.isPrimary) return;
        down = true;
        canvas.dataset.started = '1';
        canvas.setPointerCapture?.(e.pointerId);
        last=pos(e);
        erase(e);
      };
      canvas.onpointermove = erase;
      canvas.onpointercancel = canvas.onpointerup = canvas.onlostpointercapture = () => {
        if (down && !finished) check();
        down = false;
      };
    });
  }

  function initHeart() {
    text('hiddenLine',site.hiddenLine);
    $('footerHeart').hidden = $('tapHint').hidden = !site.hiddenLine;
    let taps = 0;
    $('footerHeart').onclick = () => {
      taps++;
      if (!reduced()) $('footerHeart').animate?.([{transform:'scale(1)'},{transform:'scale(1.3)'},{transform:'scale(1)'}],{duration:310});
      if (taps < 3) text('tapHint',taps === 1 ? '再点两下' : '还有一下');
      else {
        $('hiddenLine').hidden = false;
        $('tapHint').hidden = true;
        $('footerHeart').setAttribute('aria-label','最后一句已经拆开');
      }
    };
  }
  initGate();
})();
