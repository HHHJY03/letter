/* 双人相册。专属码只在这台设备上派生密钥，服务端接收独立的访问凭证。 */
(() => {
  'use strict';
  const WEB = 'https://hhhjy03.github.io/letter/';
  const API = 'https://two-keepsakes-7s2k9j.blushagave512.chatgpt.site/v1/';
  const $ = id => document.getElementById(id);
  const root = $('album');
  if (!root) return;
  const online = location.origin === new URL(WEB).origin && location.pathname.startsWith('/letter/');
  const invitation = /^#album=([0-9A-HJKMNP-TV-Z]{28})$/i;
  let invited = (location.hash.match(invitation) || [])[1] || '';
  const landing = location.hash === '#album' || !!invited;
  if (location.hash.startsWith('#album=')) {
    try { history.replaceState(null, '', location.pathname + location.search + '#album'); } catch {}
  }

  const enc = new TextEncoder(), dec = new TextDecoder();
  const S = window.crypto?.subtle;
  const sub = $('albumStatus');
  const compose = $('albumCompose'), viewer = $('albumViewer');
  const branch = 'letter-v1:';
  const codeRE = /^[0-9A-HJKMNP-TV-Z]{28}$/;
  let member = null, opening = false, unlockedOnce = false, tick, refreshJob = null;
  let entries = [], drafts = [], requests = new Set();
  let current = null, viewerURL = '', viewNo = 0, busy = false, removing = false;
  let pages = 1, hasMore = false, gridVersion = 0, authGeneration = 0;
  const urlPool = new Map();
  const wait = (node, text = '', error = false) => {
    node.textContent = text;
    node.classList.toggle('is-error',error);
  };
  const as64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unpack = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const digestKey = raw => S.importKey('raw',enc.encode(raw),'HKDF',false,['deriveKey','deriveBits']);
  const kdf = label => ({name:'HKDF',hash:'SHA-256',salt:enc.encode('letter-photo-album-v1'),info:enc.encode(label)});
  const aes = (iv, tag) => ({name:'AES-GCM',iv,additionalData:enc.encode(branch + tag)});
  async function seal(key,bytes,tag) {
    const iv = rnd(12);
    const out = new Uint8Array(await S.encrypt(aes(iv,tag),key,bytes));
    const all = new Uint8Array(out.length+12);
    all.set(iv); all.set(out,12);
    return all;
  }
  async function unseal(key,bytes,tag) {
    return S.decrypt(aes(bytes.subarray(0,12),tag),key,bytes.subarray(12));
  }
  function statusError(status) {
    const msg = {401:'专属码不对或已更换，请重新扫码。',403:'你只能删除自己上传的照片。',404:'这张照片已经不在相册里了。',409:'照片编号冲突，请重新选择照片。',413:'这张照片太大了，请换一张。',429:'操作有点快，稍后再试。'};
    return Object.assign(new Error(msg[status] || '暂时连不上相册，请稍后再试。'),{status});
  }
  function message(e) {
    return e?.user || (e?.status ? e.message : navigator.onLine === false ? '网络已断开，请联网后重试。' : '暂时连不上相册，请检查网络后重试。');
  }
  function userError(text) { return Object.assign(new Error(text),{user:text}); }
  async function request(path, {proof = member?.proof, method = 'GET', body, binary = false, limit = 25000} = {}) {
    if (!proof || !online) throw statusError(401);
    const controller = new AbortController();
    requests.add(controller);
    const timeout = setTimeout(()=>controller.abort(),body ? 65000 : limit);
    try {
      const headers = {'X-Album-Access':proof};
      if (body) headers['Content-Type'] = 'application/octet-stream';
      const res = await fetch(API+path,{method,body,headers,signal:controller.signal,cache:'no-store',
        referrerPolicy:'no-referrer',credentials:'omit',redirect:'error'});
      if (!res.ok) throw statusError(res.status);
      if(binary) return new Uint8Array(await res.arrayBuffer());
      return await res.json();
    } finally {clearTimeout(timeout); requests.delete(controller);}
  }

  // Only a non-exportable device key is remembered, and only by explicit choice.
  function device(action,key) {
    return new Promise((resolve,reject) => {
      const open = indexedDB.open('letter-photo-key-v1',1);
      open.onupgradeneeded = () => open.result.createObjectStore('member');
      open.onerror = open.onblocked = () => reject(new Error('storage'));
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('member',action==='read'?'readonly':'readwrite');
        const bucket = tx.objectStore('member');
        try {
          const q = action==='read' ? bucket.get('key') : action==='save' ? bucket.put(key,'key') : bucket.delete('key');
          tx.oncomplete = () => {db.close(); resolve(q.result);};
          tx.onabort = tx.onerror = () => {db.close(); reject(new Error('storage'));};
        } catch (e) {db.close();reject(e);}
      };
    });
  }

  async function enter(key, saved = false) {
    if(opening || member) return;
    opening = true;
    const turn = ++authGeneration;
    $('albumEnter').disabled = true;
    $('albumCode').disabled = true;
    $('albumSave').disabled = true;
    wait(sub,'正在打开相册…');
    try {
      const proof = as64(new Uint8Array(await S.deriveBits(kdf('access'),key,256)));
      const role = await request('member',{proof});
      const unwrap = await S.deriveKey(kdf('wrap'),key,{name:'AES-GCM',length:256},false,['unwrapKey']);
      const box = unpack(role.wrap);
      const photoKey = await S.unwrapKey('raw',box.slice(12),unwrap,aes(box.slice(0,12),role.id),
        {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      if (turn !== authGeneration) return;
      member = {proof,key:photoKey,id:role.id};
      $('albumCode').value = ''; invited = '';
      $('albumLogin').hidden = true;
      $('albumContent').hidden = false;
      $('albumAdd').disabled=true;
      $('albumHint').textContent = '两个人，一本相册。';
      $('albumOpen').textContent = '收起';
      $('albumCode').blur();
      let hint = '';
      if (!saved && $('albumSave').checked) {
        try {await device('save',key);} catch {hint = '设备无法记住专属码，下次请重新扫码。';}
      } else if (!saved) {
        try {await device('forget');} catch {}
      }
      if(turn !== authGeneration) return;
      wait(sub,'正在取回照片…');
      await refresh({notice:hint});
      if(turn===authGeneration) {
        $('albumAdd').disabled=false;
        if (!goToSong && document.activeElement !== $('songTitle') && !$('albumPanel').hidden) $('albumAdd').focus({preventScroll:true});
        schedule();
      }
    } catch(e) {
      if (turn !== authGeneration) return;
      if(saved && e.status===401) await device('forget').catch(()=>{});
      wait(sub,e.name==='OperationError' ? '无法解密相册，请用自己的二维码重新打开。' : message(e),true);
      if(!saved && e.status===401) $('albumCode').value='';
      if(!saved && e.status===401) $('albumGuide').textContent='请检查相册专属码，或重新扫码。';
    } finally {
      $('albumAdd').disabled = false;
      $('albumEnter').disabled = false;
      $('albumCode').disabled = false;
      $('albumSave').disabled = false;
      opening = false;
    }
  }

  async function openPanel() {
    if(!online){location.href = WEB+'#album';return;}
    $('albumPanel').hidden = false;
    $('albumOpen').setAttribute('aria-expanded','true');
    $('albumOpen').textContent = '收起';
    if(!S || !window.isSecureContext) {
      $('albumLogin').hidden = true;
      wait(sub,'请用系统浏览器通过 HTTPS 打开网页。',true);
      return;
    }
    if(member) {paintSong();refresh();schedule();return;}
    if(invited){
      $('albumCode').value = invited;
      $('albumGuide').textContent = '已从二维码填好专属码，点下方按钮就能进入。';
      invited='';
    } else if (!unlockedOnce && !opening) {
      unlockedOnce = true;
      let saved;
      try {saved = await device('read');} catch {}
      if(saved && !$('albumPanel').hidden && !$('albumCode').value) return enter(saved,true);
    }
  }

  function collapse() {
    if (opening || busy) return;
    $('albumPanel').hidden = true;
    goToSong = false;
    clearSong();
    $('albumOpen').setAttribute('aria-expanded','false');
    $('albumOpen').textContent = '打开相册';
    $('albumOpen').focus({preventScroll:true});
    clearTimeout(tick);
  }

  function forgetPictures() {
    gridVersion++;
    for (const url of urlPool.values()) URL.revokeObjectURL(url);
    urlPool.clear();
    $('albumGrid').replaceChildren();
    $('keepsakes').replaceChildren();
    $('keepsakes').hidden = true;
    clearSong();
    goToSong = false;
    entries = [];
    pages = 1;
    hasMore = false;
  }
  function stopAccess() {
    authGeneration++;
    member = null;
    clearTimeout(tick);
    requests.forEach(c=>c.abort());
    requests.clear();
    refreshJob = null;
    if(viewer.open) viewer.close();
    if(compose.open) compose.close();
    forgetPictures();
    $('albumContent').hidden = true;
    $('albumLogin').hidden = false;
    $('albumCode').value = '';
    $('albumSave').checked = false;
    $('albumHint').textContent = '山上的你，信里的歌。';
    $('albumGuide').textContent = '扫自己的相册二维码，或在这里粘贴专属码。';
    $('albumEmpty').hidden = true;
    $('albumMore').hidden = true;
    $('albumSync').disabled = false;
    $('albumSync').textContent = '刷新';
    wait(sub);
  }
  async function logout(reason) {
    stopAccess();
    unlockedOnce=true;
    try {
      await device('forget');
      wait(sub,reason || '已退出。这台设备下次需要重新输入专属码。');
    } catch { wait(sub,'已退出当前页面。如之前选择了记住我，请清除此网站的浏览数据。',true); }
  }

  // Poll only while the album is visible and open. A stalled request must not
  // hold up manual refresh or leave the other device waiting indefinitely.
  function schedule(retrying = false) {
    clearTimeout(tick);
    if(!member || document.hidden || $('albumPanel').hidden) return;
    const account=member;
    tick = setTimeout(async () => {
      if(account!==member || document.hidden || $('albumPanel').hidden) return;
      const ok = viewer.open || compose.open || await refresh({quiet:true});
      if(account===member) schedule(!ok && !retrying);
    },retrying ? 2500 : 10000);
  }

  // 只有相册的加密配文中有手写信的原链接。
  const slots = ['view','campus','cake','portrait','letter'];
  const order = item => item.keepsake ? slots.indexOf(item.keepsake.slot) : slots.length;
  function keepsakeFor(meta) {
    const k = meta.keepsake;
    if (!k || !slots.includes(k.slot) || typeof k.title !== 'string' || k.title.length>36) return null;
    const out = {slot:k.slot, title:k.title, undated:k.undated===true};
    if (k.slot==='letter' && Array.isArray(k.links) && k.links.length===2 &&
        k.links.every(h => typeof h==='string' && /^https?:\/\/hy\.xshi8\.cn\/m\?a=[a-zA-Z0-9_-]{1,80}$/.test(h))) {
      out.links = k.links;
      out.line = typeof k.line==='string' ? k.line.slice(0,60) : '';
    }
    return out;
  }
  function photoName(item) {
    if (item.keepsake) {
      const day = item.keepsake.undated ? '' : humanDay(item.date)+' · ';
      return day + item.keepsake.title;
    }
    return humanDay(item.date)+' · '+labelFor(item);
  }

  let goToSong = false;
  let displayedLetter = null;
  const songHint = $('songHint').textContent;
  const songUnlock = $('songUnlock').textContent;
  const getLetter = () => entries.find(item=>item.keepsake?.links);
  function visitSong() {
    if(viewer.open) viewer.close();
    const section = $('voice');
    const target = $('songTitle');
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  }
  function clearSong() {
    displayedLetter = null;
    $('songUnlocked').hidden = true;
    $('songLine').textContent = '';
    $('songChoices').replaceChildren();
    $('copyResult').textContent = '';
    $('albumSong').hidden = true;
    $('songHint').textContent = songHint;
    $('songUnlock').textContent = songUnlock;
    $('songLocked').hidden = false;
  }
  function choice(href, i) {
    const row = document.createElement('div');
    row.className = 'song__choice '+ (i ? 'green' : 'gold');
    const link = document.createElement('a');
    const letter = document.createElement('span');
    const arrow = document.createElement('span');
    const copy = document.createElement('button');
    const title = i ? '绿色那张' : '金色那张';
    letter.textContent = i ? 'B' : 'A';
    arrow.textContent = '↗';
    arrow.setAttribute('aria-hidden','true');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer nofollow';
    link.referrerPolicy = 'no-referrer';
    link.setAttribute('aria-label',title+'，打开原分享页');
    link.append(letter,title,arrow);
    copy.type = 'button';
    copy.textContent = '复制';
    copy.setAttribute('aria-label','复制'+title+'的链接');
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(href);
        if (!copy.isConnected) return;
        copy.textContent = '已复制';
        $('copyResult').textContent = title+'的链接已复制。';
        setTimeout(()=>copy.textContent='复制',1800);
      } catch {
        if (!copy.isConnected) return;
        copy.textContent='长按左侧';
        $('copyResult').textContent = '请长按左侧按钮复制链接。';
      }
    };
    row.append(link,copy);
    return row;
  }
  function paintSong() {
    const item = getLetter();
    if(!member || $('albumPanel').hidden || !item) {
      clearSong();
      if (member && !$('albumPanel').hidden) {
        $('songHint').textContent = hasMore ? '信还在相册的前几页。' : '这次没找到那封信，可以再刷新一次相册。';
        $('songUnlock').textContent = hasMore ? '在相册里找信' : '刷新相册';
      }
      return;
    }
    if (displayedLetter !== item) {
      displayedLetter = item;
      const {links,line} = item.keepsake;
      $('songChoices').replaceChildren(...links.map(choice));
      $('songLine').textContent = line;
      $('songLocked').hidden = true;
      $('songUnlocked').hidden = false;
      $('albumSong').hidden = false;
    }
    if (goToSong) {
      goToSong = false;
      visitSong();
    }
  }
  async function showSong() {
    if(!online) {location.href=WEB+'#album';return;}
    if (displayedLetter) return visitSong();
    goToSong = true;
    if ($('albumPanel').hidden) await openPanel();
    else if (member) {
      if(hasMore && !getLetter()) pages++;
      await refresh();
    }
    if (!goToSong) return;
    root.scrollIntoView({block:'start'});
    if (member && !getLetter() && hasMore) $('albumMore').focus({preventScroll:true});
    if (member && !getLetter() && !hasMore) goToSong = false;
  }
  $('songUnlock').onclick=showSong;
  $('albumSong').onclick=visitSong;
  $('viewerSong').onclick=visitSong;
  $('songLetter').onclick=()=>{if(displayedLetter) showPhoto(displayedLetter);};
  $('songHide').onclick=()=>{
    collapse();
    $('songUnlock').focus({preventScroll:true});
  };

  const pathFor = item => 'photos/'+item.id;
  const labelFor = item => item.by===member?.id ? '我' : '对方';
  const tagFor = (item,part) => item.id+':'+item.by+':'+part;
  const humanDay = value => value.replace(/-/g,'.');
  const images = (bytes) => URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
  async function photoURL(account, item, thumb=false) {
    const data = await request(pathFor(item)+(thumb?'/thumb':''),{proof:account.proof,binary:true});
    const contents = await unseal(account.key,data,tagFor(item,thumb?'thumb':'photo'));
    const v = new Uint8Array(contents);
    if(v[0]!==255 || v[1]!==216 || v[2]!==255) throw userError('这张照片暂时无法显示。');
    return images(contents);
  }

  async function readList(account,quiet) {
    const results = [];
    let cursor = null;
    for(let i=0;i<pages;i++) {
      const data = await request('photos'+(cursor?'?after='+encodeURIComponent(cursor):''),{proof:account.proof,limit:quiet?9500:18000});
      results.push(...data.items);
      cursor = data.next;
      if(!cursor || member!==account) break;
    }
    const seen = new Set();
    const unique = results.filter(x=>{
      if(!/^\d{13}-[0-9a-f]{32}$/.test(x.id) || !['a','b'].includes(x.by) || seen.has(x.id)) return false;
      seen.add(x.id);
      return true;
    });
    const items = await Promise.all(unique.map(async item=>{
      const known = entries.find(prev=>prev.id===item.id && prev.meta===item.meta && prev.by===item.by);
      if(known) return known;
      try {
        const bytes=await unseal(account.key,unpack(item.meta),tagFor(item,'meta'));
        const meta=JSON.parse(dec.decode(bytes));
        if(!/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || typeof meta.text!=='string' || meta.text.length>120) throw Error();
        return {...item,date:meta.date,text:meta.text,keepsake:keepsakeFor(meta)};
      } catch { return {...item,broken:true,date:'',text:''}; }
    }));
    items.sort((a,b)=>order(a)-order(b));
    return {items,more:!!cursor};
  }

  function refresh({quiet=false,notice=''}={}) {
    if(!member) return Promise.resolve(false);
    if(refreshJob) return refreshJob;
    const account = member;
    $('albumSync').disabled=true;
    if(!quiet) $('albumSync').textContent='同步中';
    refreshJob = (async()=>{
      try {
        const {items,more}=await readList(account,quiet);
        if(account!==member) return false;
        const changed = items.length!==entries.length || items.some((item,i)=>item!==entries[i]);
        const incoming = quiet && changed && items.some(item=>!entries.includes(item) && item.by!==account.id);
        entries=items;
        hasMore = more;
        $('albumMore').hidden=!more;
        $('albumEmpty').hidden=!!entries.length;
        $('albumHint').textContent=entries.length ? '已收藏 '+entries.length+(more?' 张以上':' 张照片') : '两个人，一本相册。';
        if(changed || !quiet) paintGrid(account);
        if (goToSong && getLetter()) paintSong();
        if (!hasMore && !getLetter()) goToSong = false;
        if(quiet && !changed && !sub.classList.contains('is-error')) return true;
        wait(sub,notice || (incoming?'收到对方的新照片了。':''));
        return true;
      } catch(e) {
        if(account!==member) return false;
        if(e.status===401) await logout(message(e));
        else wait(sub,(notice?notice+' ':'')+message(e)+(quiet?' 将自动重试。':''),true);
        return false;
      } finally {
        if(account===member){
          refreshJob = null;
          $('albumSync').disabled=false;
          $('albumSync').textContent='刷新';
        }
      }
    })();
    return refreshJob;
  }

  function paintGrid(account) {
    const turn = ++gridVersion;
    const grid = $('albumGrid'), book = $('keepsakes'), tasks = [];
    const moments = [], regular = [];
    for (const [id,url] of urlPool) if(!entries.some(x=>x.id===id)) {
      URL.revokeObjectURL(url); urlPool.delete(id);
    }
    entries.forEach(item=>{
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className='al-photo';
      if(item.keepsake) {
        btn.dataset.kind = item.keepsake.slot;
        moments.push(btn);
      } else regular.push(btn);
      const tile = document.createElement('span');tile.className='al-thumb';
      const caption = document.createElement('span');
      caption.className='al-caption';
      caption.textContent = item.broken ? '照片无法解密' : photoName(item);
      if (item.keepsake) {
        caption.textContent = item.keepsake.title;
        if (!item.keepsake.undated) {
          const date = document.createElement('time');
          date.dateTime = item.date;
          date.textContent = humanDay(item.date);
          caption.prepend(date);
        }
      }
      btn.append(tile,caption);
      if (item.broken) {tile.textContent='暂时无法查看';btn.disabled=true;return;}
      const img = document.createElement('img');
      img.alt='';img.decoding='async';
      btn.setAttribute('aria-label',caption.textContent+(item.text?'，'+item.text:'')+'，查看大图');
      if(item.text && (!item.keepsake || item.keepsake.slot==='view')) {
        const note=document.createElement('span');
        note.className='al-note';note.textContent=item.text;btn.appendChild(note);
      }
      tile.appendChild(img);
      btn.onclick=()=>showPhoto(item);
      if(urlPool.has(item.id)) img.src=urlPool.get(item.id);
      else tasks.push(async()=>{
        try {
          const url=await photoURL(account,item,true);
          if(gridVersion!==turn || member!==account) {URL.revokeObjectURL(url);return;}
          urlPool.set(item.id,url);img.src=url;
        } catch(e) {
          if(member!==account||gridVersion!==turn) return;
          if(e.status===401) return logout(message(e));
          tile.textContent='点开查看大图';
        }
      });
    });
    grid.replaceChildren(...regular);
    book.replaceChildren(...moments);
    book.hidden = !moments.length;
    paintSong();
    async function fill() {
      while(turn===gridVersion && account===member && tasks.length) await tasks.shift()();
    }
    for(let i=0;i<4;i++) fill();
  }

  const today = () => new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  function scale(img,edge,quality) {
    const ratio = Math.min(1,edge/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx) throw userError('处理照片的内存不足，请一次选一张。');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>{
        canvas.width=canvas.height=1;
        if(blob?.type==='image/jpeg') resolve(blob);
        else reject(userError('照片压缩失败，请换一张试试。'));
      },'image/jpeg',quality);
    });
  }
  async function prepare(file) {
    if(file.size>35*1024*1024) throw userError('单张照片请控制在 35 MB 内。');
    if(!/^(image\/(jpe?g|png|webp|heic|heif|avif|gif|bmp|pjpeg))$/i.test(file.type)
      && !(file.type==='' && /\.(jpe?g|png|webp|heic|heif|avif|gif|bmp)$/i.test(file.name))) {
      throw userError('请选择 JPG、PNG 等照片。');
    }
    const src=URL.createObjectURL(file);
    const img=new Image();
    try {
      img.src=src;
      try {await img.decode();} catch {throw userError('读不了这张照片。可以换成 JPG，或用系统相册导出后重试。');}
      if(!img.naturalWidth || img.naturalHeight*img.naturalWidth>65000000) throw userError('照片尺寸太大，请缩小后再试。');
      // Redrawing also keeps camera EXIF including GPS out of the shared copy.
      let photo=await scale(img,2048,.87);
      if(photo.size>2800000) photo=await scale(img,1600,.8);
      let thumb=await scale(img,480,.75);
      if(thumb.size>175000) thumb=await scale(img,360,.65);
      if(photo.size>2800000||thumb.size>175000) throw userError('压缩后的照片仍然太大，请换一张。');
      return {photo,thumb,preview:URL.createObjectURL(thumb)};
    } finally {URL.revokeObjectURL(src);img.removeAttribute('src');}
  }
  function releaseDrafts() {
    drafts.forEach(item=>URL.revokeObjectURL(item.preview));
    drafts = [];
    $('albumDrafts').replaceChildren();
    $('albumUpload').reset();
    wait($('composeStatus'));
  }
  function toggleBusy(state) {
    busy=state;
    for(const el of compose.querySelectorAll('button,input,textarea')) el.disabled=state;
    $('albumDate').disabled=$('albumText').disabled=state || drafts.some(item=>item.pack);
    $('composeSend').disabled=state || drafts.length===0;
    if(!state) $('composeSend').textContent=drafts.length ? '上传 '+drafts.length+' 张照片' : '上传';
  }
  function paintDrafts() {
    $('albumDrafts').replaceChildren(...drafts.map((draft,i)=>{
      const tile=document.createElement('div');
      const pic=document.createElement('img');pic.src=draft.preview;pic.alt='待上传照片 '+(i+1);
      const drop=document.createElement('button');drop.type='button';
      drop.textContent='×';drop.setAttribute('aria-label','移除第 '+(i+1)+' 张');
      drop.disabled=busy;
      drop.onclick=()=>{
        if(busy) return;
        URL.revokeObjectURL(draft.preview);
        drafts.splice(i,1);
        if(!drafts.length) compose.close();
        else {paintDrafts();toggleBusy(false);}
      };
      tile.append(pic,drop);return tile;
    }));
    $('composeHelp').textContent=(drafts.length>1?'本次照片共用同一日期和配文。':'')+'分享压缩副本，原图请留在手机里。';
  }
  async function selectFiles(files) {
    if(!member || !files.length || busy) return;
    if(files.length>9) {wait(sub,'一次最多选 9 张照片，请分次上传。',true);return;}
    const turn=authGeneration;
    releaseDrafts();
    $('albumDate').value=today();
    toggleBusy(true);
    compose.showModal();
    let count = 0, lastError='';
    try {
      for(const file of files){
        wait($('composeStatus'),'整理照片中 · '+(++count)+' / '+files.length);
        try {
          const draft=await prepare(file);
          if(turn!==authGeneration) {URL.revokeObjectURL(draft.preview);return;}
          drafts.push(draft);
          paintDrafts();
        } catch (e) {lastError=e.user||'无法读取这张照片。';}
        if(turn!==authGeneration) return;
      }
      if(!drafts.length){compose.close(); wait(sub,lastError,true);return;}
      const skipped=files.length-drafts.length;
      wait($('composeStatus'),skipped?'已跳过 '+skipped+' 张。'+lastError:'',!!skipped);
    } finally {toggleBusy(false);}
  }

  async function packFile(account,draft,meta) {
    const id=(9999999999999-Date.now()).toString().padStart(13,'0')+'-'+
      [...rnd(16)].map(n=>n.toString(16).padStart(2,'0')).join('');
    const item={id,by:account.id};
    const header=enc.encode(as64(await seal(account.key,enc.encode(JSON.stringify(meta)),tagFor(item,'meta'))));
    const thumb=await seal(account.key,await draft.thumb.arrayBuffer(),tagFor(item,'thumb'));
    const photo=await seal(account.key,await draft.photo.arrayBuffer(),tagFor(item,'photo'));
    const sizes=new DataView(new ArrayBuffer(8));
    sizes.setUint32(0,header.length);sizes.setUint32(4,thumb.length);
    return {id,body:new Blob([sizes.buffer,header,thumb,photo],{type:'application/octet-stream'})};
  }

  async function upload(event) {
    event.preventDefault();
    if(!member || busy || !drafts.length) return;
    const account=member;
    const meta={date:$('albumDate').value,text:$('albumText').value.trim().slice(0,120)};
    const total=drafts.length;
    toggleBusy(true);
    let done=0;
    try {
      while(drafts.length && account===member) {
        const draft=drafts[0];
        wait($('composeStatus'),'加密上传中 · '+(done+1)+' / '+total);
        $('composeSend').textContent='正在上传…';
        if(!draft.pack) draft.pack=await packFile(account,draft,meta);
        if(account!==member) return;
        await request(pathFor(draft.pack),{method:'POST',body:draft.pack.body,proof:account.proof});
        if(account!==member) return;
        URL.revokeObjectURL(draft.preview);
        drafts.shift();done++;
        paintDrafts();
      }
      if(account!==member) return;
      compose.close();
      wait(sub,'已上传 '+done+' 张，正在同步…');
      if(refreshJob) await refreshJob;
      if(account!==member) return;
      await refresh({notice:'已上传 '+done+' 张照片。'});
      schedule();
    } catch(e) {
      if(member!==account) return;
      if(e.status===401) {await logout(message(e));return;}
      if(done) refresh({notice:'已上传 '+done+' 张照片。'});
      wait($('composeStatus'),(done?'已传 '+done+' 张。':'')+message(e)+' 可重试剩下的照片。',true);
    } finally {
      toggleBusy(false);
      if(compose.open && drafts.length) $('composeSend').textContent='重试上传 · '+drafts.length+' 张';
    }
  }

  function clearViewer() {
    viewNo++;
    $('albumFull').removeAttribute('src');
    $('albumFull').alt='相册照片';
    $('viewerDownload').removeAttribute('href');
    $('viewerDownload').hidden=true;
    if(viewerURL) URL.revokeObjectURL(viewerURL);
    viewerURL='';
    $('viewerTitle').textContent='双人相册';
    $('viewerNote').textContent='';
    $('viewerSong').hidden=true;
    $('viewerCount').textContent='';
    $('viewerDelete').hidden=true;
    confirmMode(false);
    wait($('viewerStatus'));
    current=null;
  }
  function confirmMode(on) {
    $('viewerActions').hidden=on;
    $('viewerConfirm').hidden=!on;
    $('viewerPrev').disabled=$('viewerNext').disabled=on||entries.length<2;
    if(on) $('deleteCancel').focus();
  }
  async function showPhoto(item) {
    if(!member || removing || !item || item.broken) return;
    clearViewer();
    current=item;
    const turn=viewNo;
    const name=photoName(item);
    $('viewerSong').hidden=!item.keepsake?.links;
    $('viewerTitle').textContent=name;
    $('viewerNote').textContent=item.text;
    $('viewerCount').textContent=(entries.indexOf(item)+1)+' / '+entries.length;
    $('viewerDelete').hidden=member.id!==item.by;
    const img=$('albumFull');
    img.alt=item.text || name;
    if(urlPool.has(item.id)) img.src=urlPool.get(item.id);
    if(!viewer.open) viewer.showModal();
    viewer.scrollTop=0;
    wait($('viewerStatus'),'正在加载大图…');
    try {
      const url=await photoURL(member,item);
      if(turn!==viewNo) {URL.revokeObjectURL(url);return;}
      viewerURL=url;
      img.src=url;
      $('viewerDownload').href=url;
      $('viewerDownload').download='我们的日子-'+(item.keepsake?.undated ? item.keepsake.title : item.date)+'-'+item.id.slice(-5)+'.jpg';
      $('viewerDownload').hidden=false;
      wait($('viewerStatus'));
    } catch(e) {
      if(turn!==viewNo) return;
      if(e.status===401) return logout(message(e));
      wait($('viewerStatus'),message(e),true);
    }
  }
  function go(delta) {
    if(!viewer.open || !$('viewerConfirm').hidden || removing) return;
    const index=entries.indexOf(current);
    for(let i=1;i<entries.length;i++) {
      const next=entries[(index+delta*i+entries.length)%entries.length];
      if(!next.broken){showPhoto(next);return;}
    }
  }
  async function removeCurrent() {
    if(!member || removing || !current || current.by!==member.id || $('viewerConfirm').hidden) return;
    const target=current,account=member;
    removing=true;
    $('deleteCancel').disabled=$('deleteNow').disabled=$('viewerClose').disabled=true;
    wait($('viewerStatus'),'正在删除…');
    try {
      await request(pathFor(target),{method:'DELETE'});
    } catch(e) {
      if(member!==account) return;
      if(e.status===401) return logout(message(e));
      if(e.status!==404){wait($('viewerStatus'),message(e),true);return;}
    } finally {
      removing=false;
      $('deleteCancel').disabled=$('deleteNow').disabled=$('viewerClose').disabled=false;
    }
    if(member!==account) return;
    viewer.close();
    entries=entries.filter(item=>item!==target);
    paintGrid(account);
    if(refreshJob) await refreshJob;
    if(account===member) await refresh({notice:'照片已从双人相册删除。'});
  }

  function init() {
    root.hidden=false;
    $('albumOpen').onclick=()=> $('albumPanel').hidden ? openPanel() : collapse();
    if(!online) {
      $('albumHint').textContent='在原网页打开双人相册。';
      return;
    }
    document.addEventListener('letter-open-album',openPanel);
    $('albumLogin').onsubmit=async e=>{
      e.preventDefault();
      const raw=$('albumCode').value.toUpperCase().replace(/[\s-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
      if(!codeRE.test(raw)) {wait(sub,'请输入 28 位相册专属码，也可以直接扫相册二维码。',true);return;}
      try {await enter(await digestKey(raw));}
      catch {wait(sub,'当前浏览器不支持相册加密，请用 Safari 或 Chrome 打开。',true);}
    };
    $('albumAdd').onclick=()=>{if(!busy && member) $('albumInput').click();};
    $('albumInput').onchange=e=>{
      const batch=Array.from(e.target.files||[]);
      e.target.value='';
      selectFiles(batch).catch(()=>{if(compose.open) compose.close();wait(sub,'请重新选择照片。',true);});
    };
    $('albumSync').onclick=()=>refresh({notice:'相册已刷新。'});
    $('albumMore').onclick=async()=>{
      if(!hasMore || !member || refreshJob) return;
      $('albumMore').disabled=true;
      pages++;
      if(!(await refresh())) pages=Math.max(1,pages-1);
      $('albumMore').disabled=false;
    };
    $('albumLock').onclick=()=>logout();
    $('albumUpload').onsubmit=upload;
    compose.oncancel=e=>{if(busy) e.preventDefault();};
    compose.onclose=releaseDrafts;
    $('composeClose').onclick=()=>{if(!busy) compose.close();};
    viewer.oncancel=e=>{
      if(removing || !$('viewerConfirm').hidden) {e.preventDefault(); if(!removing) confirmMode(false);}
    };
    viewer.onclose=clearViewer;
    $('viewerClose').onclick=()=>{if(!removing) viewer.close();};
    $('viewerPrev').onclick=()=>go(-1);
    $('viewerNext').onclick=()=>go(1);
    viewer.onkeydown=e=>{
      if(e.key==='ArrowRight'||e.key==='ArrowLeft') {e.preventDefault();go(e.key==='ArrowRight'?1:-1);}
    };
    $('viewerDelete').onclick=()=>{
      $('viewerConfirm').querySelector('p').textContent=current?.keepsake?.links
        ? '删除这封信也会移除两个听歌入口。两个人都会看不到，确定删除吗？'
        : '确定删除这张照片？两个人的相册都会移除，无法恢复。';
      confirmMode(true);
    };
    $('deleteCancel').onclick=()=>confirmMode(false);
    $('deleteNow').onclick=removeCurrent;
    let start=null;
    const frame=$('albumFull').parentElement;
    frame.addEventListener('touchstart',e=>{start=e.touches.length===1 ? e.touches[0] : null;},{passive:true});
    frame.addEventListener('touchend',e=>{
      if(!start || e.touches.length || window.visualViewport?.scale>1.1) return;
      const x=e.changedTouches[0].clientX-start.clientX;
      const y=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(x)>50 && Math.abs(x)>Math.abs(y)*1.5) go(x<0?1:-1);
    },{passive:true});
    function resume() {
      if(!member || $('albumPanel').hidden || document.hidden || compose.open || viewer.open) return;
      refresh({quiet:true});schedule();
    }
    window.addEventListener('online',resume);
    document.addEventListener('visibilitychange',()=>document.hidden?clearTimeout(tick):resume());
    window.addEventListener('pagehide',()=>{
      if(!busy && !removing){stopAccess();collapse();unlockedOnce=false;}
    });
    window.addEventListener('beforeunload',e=>{
      if(busy && drafts.length){e.preventDefault();e.returnValue='';}
    });
    window.addEventListener('hashchange',()=>{
      const next = location.hash.match(invitation);
      if(!next && location.hash!=='#album') return;
      if(next) history.replaceState(null,'',location.pathname+location.search+'#album');
      if(next && !member) invited=next[1];
      openPanel();
      root.scrollIntoView({block:'start'});
    });
    if(landing) {
      openPanel();
      setTimeout(()=>root.scrollIntoView({behavior:'instant',block:'start'}),430);
    }
  }
  document.addEventListener('letter-opened',init,{once:true});
})();
