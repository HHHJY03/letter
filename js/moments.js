/* 主页面和日记的实拍配图只用拆信下句打开。双人相册另行验证。 */
(function () {
  'use strict';
  const cfg = window.SITE.riddle;
  const local = location.protocol === 'file:';
  const store = 'letter-frames:' + cfg.salt;
  const encode = value => new TextEncoder().encode(value);
  const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const frames = new Map();
  let key;

  // 让同一份文件既能在线使用，也能在本机双击预演。
  function packet(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src;
      const timer = setTimeout(() => finish(false), 26000);
      function finish(ok) {
        clearTimeout(timer);
        tag.onload = tag.onerror = null;
        tag.remove();
        if (ok && tag.dataset.packet) resolve(tag.dataset.packet);
        else reject(new Error('图像未加载'));
      }
      tag.onload = () => finish(true);
      tag.onerror = () => finish(false);
      document.head.appendChild(tag);
    });
  }

  function open(item, name, secret) {
    const data = decode(item);
    return crypto.subtle.decrypt({
      name:'AES-GCM', iv:data.subarray(0,12), additionalData:encode('letter:frame:'+name)
    }, secret, data.subarray(12));
  }

  async function accept(bytes) {
    const candidate = await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
    let line;
    try {
      line = await open(cfg.check,'answer',candidate);
    } catch (e) {
      if (e.name === 'OperationError') return false;
      throw e;
    }
    key = candidate;
    window.SITE.cover.line2 = new TextDecoder().decode(line);
    if (!local) {
      try { sessionStorage.setItem(store,btoa(String.fromCharCode(...bytes))); } catch {}
    }
    return true;
  }

  async function unlock(value) {
    const base = await crypto.subtle.importKey('raw',encode(value),'PBKDF2',false,['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
      name:'PBKDF2',hash:'SHA-256',salt:decode(cfg.salt),iterations:cfg.iterations
    },base,256);
    return accept(new Uint8Array(bits));
  }

  async function restore(preview) {
    try {
      const encoded = local ? (preview && await packet('本地预览/试映.js')) : sessionStorage.getItem(store);
      return encoded ? await accept(decode(encoded)) : false;
    } catch { return false; }
  }

  async function load(name) {
    if (!key || !/^(view|cake|campus|portrait|luggage)$/.test(name)) throw Error('图片未打开');
    if (!frames.has(name)) {
      const job = packet('assets/photos/' + name + '.js?v=story0101')
        .then(data => open(data,name,key))
        .then(bytes => URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})))
        .catch(err => {frames.delete(name);throw err;});
      frames.set(name,job);
    }
    return frames.get(name);
  }

  window.letterFrames = {unlock,restore,load};
})();
