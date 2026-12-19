/* Koppelt de functies die de pagina in Claude gebruikt aan de Android-app. */
window.MF_APK = true;
(function () {
  var A = window.Android;
  var MIME = { csv: 'text/csv', json: 'application/json', ics: 'text/calendar', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', txt: 'text/plain' };
  function mimeOf(name) { var e = String(name).split('.').pop().toLowerCase(); return MIME[e] || 'application/octet-stream'; }
  function toB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(',')[1] || ''); };
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)/.test(file.type || '')) return file;
    var bmp = null;
    try { bmp = await createImageBitmap(file); } catch (e) { return file; }
    var s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (s >= 1 && file.size < 1.5e6) return file;
    var c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(function (r) { c.toBlob(function (b) { r(b || file); }, 'image/jpeg', 0.85); });
  }
  var downloads = {
    save: async function (o) {
      var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: mimeOf(o.filename) });
      var ok = A && A.saveFile(o.filename, blob.type || mimeOf(o.filename), await toB64(blob));
      if (!ok) throw { code: 'failed', message: 'Opslaan mislukt' };
      return {};
    }
  };
  var assets = {
    upload: async function (f) {
      var b = await shrink(f);
      var id = A ? A.saveBlob(await toB64(b), b.type || f.type || 'application/octet-stream') : '';
      if (!id) throw { code: 'failed', message: 'Opslaan mislukt' };
      return { id: id, url: '/_blob/' + id, sizeBytes: b.size, contentType: b.type };
    },
    list: async function () { return { assets: [], usage: {} }; },
    delete: async function () {}
  };
  function key() { try { return localStorage.getItem('mf-api-key') || ''; } catch (e) { return ''; } }
  function gkey() { try { return localStorage.getItem('mf-gemini-key') || ''; } catch (e) { return ''; } }
  function prov() { var p = ''; try { p = localStorage.getItem('mf-ai') || ''; } catch (e) {} if (p === 'gemini' && gkey()) return 'gemini'; if (key()) return 'claude'; if (gkey()) return 'gemini'; return ''; }
  window.MF_PROV = prov;
  async function callGemini(input, opts, model) {
    opts = opts || {};
    var k = gkey();
    var parts = [];
    var imgs = opts.images ? [].concat(Array.from(opts.images.length != null && !(opts.images instanceof Blob) ? opts.images : [opts.images])) : [];
    for (var i = 0; i < imgs.length; i++) {
      var b = await shrink(imgs[i]);
      parts.push({ inline_data: { mime_type: b.type || 'image/jpeg', data: await toB64(b) } });
    }
    parts.push({ text: typeof input === 'string' ? input : input.map(function (m) { return m.content; }).join('\n\n') });
    var m = model || localStorage.getItem('mf-gmodel') || 'gemini-flash-latest';
    var r;
    try {
      r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: { temperature: 0.2, maxOutputTokens: 8192 } })
      });
    } catch (e) { throw { code: 'upstream_error', message: 'Geen verbinding met Gemini' }; }
    if (r.status === 404 && !model) return callGemini(input, opts, 'gemini-3.5-flash');
    if (r.status === 401 || r.status === 403) throw { code: 'not_granted', message: 'Ongeldige Gemini-sleutel' };
    if (r.status === 400) { var t = await r.text(); if (/API_KEY|api key/i.test(t)) throw { code: 'not_granted', message: 'Ongeldige Gemini-sleutel' }; throw { code: 'upstream_error', message: 'Gemini: fout 400' }; }
    if (r.status === 429) throw { code: 'rate_limited', message: 'Te veel aanvragen bij Gemini' };
    if (!r.ok) throw { code: 'upstream_error', message: 'Gemini: fout ' + r.status };
    var j = await r.json();
    var c = (j.candidates || [])[0];
    return ((c && c.content && c.content.parts) || []).map(function (p) { return p.text || ''; }).join('');
  }
  async function call(input, opts) {
    opts = opts || {};
    if (prov() === 'gemini') return callGemini(input, opts);
    var k = key();
    if (!k) throw { code: 'not_granted', message: 'Geen API-sleutel' };
    var content = [];
    var imgs = opts.images ? [].concat(Array.from(opts.images.length != null && !(opts.images instanceof Blob) ? opts.images : [opts.images])) : [];
    for (var i = 0; i < imgs.length; i++) {
      var b = await shrink(imgs[i]);
      content.push({ type: 'image', source: { type: 'base64', media_type: b.type || 'image/jpeg', data: await toB64(b) } });
    }
    content.push({ type: 'text', text: typeof input === 'string' ? input : input.map(function (m) { return m.content; }).join('\n\n') });
    var r;
    try {
      r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: localStorage.getItem('mf-model') || 'claude-sonnet-5-5', max_tokens: 4000, messages: [{ role: 'user', content: content }] })
      });
    } catch (e) { throw { code: 'upstream_error', message: 'Geen verbinding' }; }
    if (r.status === 401 || r.status === 403) throw { code: 'not_granted', message: 'Ongeldige API-sleutel' };
    if (r.status === 429) throw { code: 'rate_limited', message: 'Te veel aanvragen' };
    if (!r.ok) throw { code: 'upstream_error', message: 'Fout ' + r.status };
    var j = await r.json();
    return (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
  }
  function makeSample() {
    var f = async function (input, opts) { return { text: await call(input, opts), truncated: false }; };
    f.json = async function (input, opts) {
      var t = await call(input, opts);
      var m = t.match(/[\[{][\s\S]*[\]}]/);
      if (!m) throw { code: 'invalid_json', text: t };
      try { return JSON.parse(m[0]); } catch (e) { throw { code: 'invalid_json', text: t }; }
    };
    f.limits = async function () {
      return prov() ? { maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 20e6, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } } : { maxPromptBytes: 262144 };
    };
    return f;
  }
  var httpQ = {}, httpN = 0;
  window.__http = function (id, code, body) { var p = httpQ[id]; if (!p) return; delete httpQ[id]; if (code >= 200 && code < 300) p.res(body); else p.rej({ code: code }); };
  window.MF_HTTP = function (url) {
    return new Promise(function (res, rej) {
      if (!A || !A.httpGet) return rej({ code: 0 });
      var id = 'h' + (++httpN); httpQ[id] = { res: res, rej: rej };
      setTimeout(function () { if (httpQ[id]) { delete httpQ[id]; rej({ code: 0 }); } }, 20000);
      A.httpGet(id, url);
    });
  };
  window.claude = {
    use: async function (n) {
      if (n === 'downloads') return downloads;
      if (n === 'assets') return assets;
      if (n === 'sample') return makeSample();
      return null;
    }
  };
})();
