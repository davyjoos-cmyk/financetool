/* Koppelt de functies die de pagina in Claude gebruikt aan de Android-app. */
window.MF_APK = true;
/* API-sleutels niet in het geheugen van de webweergave (dat gaat mee in de Google-back-up) maar in de afgeschermde opslag van de app */
(function () {
  var A = window.Android, K = { 'mf-api-key': 1, 'mf-gemini-key': 1 };
  if (!A || !A.aiKeyGet) return;
  var P = Storage.prototype, g = P.getItem, st = P.setItem, rm = P.removeItem;
  P.getItem = function (k) { if (this === window.localStorage && K[k]) { var v = ''; try { v = A.aiKeyGet(k) || ''; } catch (e) {} return v || null; } return g.apply(this, arguments); };
  P.setItem = function (k, v) { if (this === window.localStorage && K[k]) { try { A.aiKeySet(k, String(v)); } catch (e) {} return; } return st.apply(this, arguments); };
  P.removeItem = function (k) { if (this === window.localStorage && K[k]) { try { A.aiKeySet(k, ''); } catch (e) {} } return rm.apply(this, arguments); };
  /* eenmalig overzetten wat er nog in de webweergave stond */
  for (var k in K) { try { var old = g.call(window.localStorage, k); if (old) { if (!A.aiKeyGet(k)) A.aiKeySet(k, old); rm.call(window.localStorage, k); } } catch (e) {} }
})();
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
    var s = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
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
  /* Claude waar het kan; Gemini alleen als er geen Claude-sleutel is of Claude niet lukt */
  function prov() { if (key()) return 'claude'; if (gkey()) return 'gemini'; return ''; }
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
  /* ---- Claude API: goedkoopste model dat volstaat, caching, websearch, nieuwe pogingen, verbruik bijhouden ---- */
  var PRICE = { 'claude-haiku-5-5': [0.10, 0.50, 0.125, 0.01], 'claude-sonnet-5-6': [2, 10, 2.5, 0.10], 'claude-sonnet-5-5': [2, 10, 2.5, 0.10], 'claude-opus-5-6': [4, 20, 5, 0.20], 'claude-opus-5-5': [4, 20, 5, 0.20] };
  var FALLBACK = { 'claude-haiku-5-5': 'claude-sonnet-5-5', 'claude-sonnet-5-6': 'claude-sonnet-5-5', 'claude-opus-5-6': 'claude-opus-5-5' };
  function pickModel(text, nImg, opts) {
    var m = ''; try { m = localStorage.getItem('mf-model') || ''; } catch (e) {}
    if (m && m !== 'auto') return m;
    if (opts && opts.model) return opts.model;
    /* foto's, opzoekwerk en lange documenten: Sonnet; korte vragen (namen, categorieën): Haiku */
    if (nImg || (opts && opts.webSearch) || text.length > 12000) return 'claude-sonnet-5-6';
    return 'claude-haiku-5-5';
  }
  function useAdd(model, u, searches) {
    var mon = new Date().toISOString().slice(0, 7), o = {};
    try { o = JSON.parse(localStorage.getItem('mf-ai-use') || '{}'); } catch (e) {}
    if (o.m !== mon) o = { m: mon, n: 0, i: 0, o: 0, cw: 0, cr: 0, ws: 0, usd: 0 };
    var p = PRICE[model] || PRICE['claude-sonnet-5-6'];
    var i = u.input_tokens || 0, out = u.output_tokens || 0, cw = u.cache_creation_input_tokens || 0, cr = u.cache_read_input_tokens || 0;
    o.n++; o.i += i; o.o += out; o.cw += cw; o.cr += cr; o.ws += searches || 0;
    o.usd += (i * p[0] + out * p[1] + cw * p[2] + cr * p[3]) / 1e6 + (searches || 0) * 0.01;
    try { localStorage.setItem('mf-ai-use', JSON.stringify(o)); } catch (e) {}
  }
  window.MF_AIUSE = function () { try { return JSON.parse(localStorage.getItem('mf-ai-use') || 'null'); } catch (e) { return null; } };
  var SYS = 'Je helpt de Belgische budgetapp "Mijn financiën". Bedragen zijn in euro, datums als JJJJ-MM-DD, teksten in het Nederlands (Vlaams). ' +
    'Vraagt men JSON, antwoord dan met alleen geldige JSON, zonder uitleg of codeblok. Verzin geen gegevens: laat een veld leeg als je het niet zeker weet. ' +
    'Privépersonen zoek je nooit op.';
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function callClaude(input, opts) {
    opts = opts || {};
    var k = key();
    if (!k) throw { code: 'not_granted', message: 'Geen API-sleutel' };
    var content = [];
    var imgs = opts.images ? [].concat(Array.from(opts.images.length != null && !(opts.images instanceof Blob) ? opts.images : [opts.images])) : [];
    for (var i = 0; i < imgs.length; i++) {
      var b = await shrink(imgs[i]);
      content.push({ type: 'image', source: { type: 'base64', media_type: b.type || 'image/jpeg', data: await toB64(b) } });
    }
    /* hele pdf's: Claude ziet dan ook de opmaak en gescande bladen */
    var docs = opts.docs ? [].concat(opts.docs) : [];
    for (var di = 0; di < docs.length; di++) content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await toB64(docs[di]) } });
    var text = typeof input === 'string' ? input : input.map(function (m) { return m.content; }).join('\n\n');
    content.push({ type: 'text', text: text });
    /* vaste context (categorieën) in een gecachet systeemblok: goedkoper bij elke volgende vraag */
    var ctx = ''; try { ctx = window.MF_CTX ? String(window.MF_CTX() || '') : ''; } catch (e) {}
    var system = [{ type: 'text', text: SYS }];
    if (ctx) system.push({ type: 'text', text: ctx, cache_control: { type: 'ephemeral' } });
    var model = pickModel(text, imgs.length + docs.length, opts);
    var body = { model: model, max_tokens: opts.maxTokens || (imgs.length ? 6000 : 4000), temperature: 0, system: system, messages: [{ role: 'user', content: content }], cache_control: { type: 'ephemeral' } };
    if (opts.webSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
    var r = null, tries = 0;
    while (true) {
      try {
        r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: JSON.stringify(body)
        });
      } catch (e) { if (tries++ < 2) { await sleep(1500 * tries); continue; } throw { code: 'upstream_error', message: 'Geen verbinding' }; }
      if (r.status === 404 && FALLBACK[body.model]) { body.model = FALLBACK[body.model]; continue; }
      if (r.status === 400 && body.temperature != null) { var t400 = await r.clone().text(); if (/temperature/i.test(t400)) { delete body.temperature; continue; } }
      if ((r.status === 429 || r.status === 529 || r.status >= 500) && tries++ < 3) {
        var ra = +(r.headers.get('retry-after') || 0);
        await sleep(Math.min(20000, ra ? ra * 1000 : 2000 * tries * tries));
        continue;
      }
      break;
    }
    if (r.status === 401 || r.status === 403) throw { code: 'not_granted', message: 'Ongeldige API-sleutel' };
    if (r.status === 429) throw { code: 'rate_limited', message: 'Te veel aanvragen' };
    if (!r.ok) throw { code: 'upstream_error', message: 'Fout ' + r.status };
    var j = await r.json();
    var n = 0; (j.content || []).forEach(function (c) { if (c.type === 'server_tool_use') n++; });
    if (j.usage) useAdd(body.model, j.usage, (j.usage.server_tool_use && j.usage.server_tool_use.web_search_requests) || n);
    var texts = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; });
    /* met websearch staat het eigenlijke antwoord in het laatste tekstblok */
    return opts.webSearch && texts.length ? texts[texts.length - 1] : texts.join('');
  }
  var lastVia = '';
  window.MF_AIVIA = function () { return lastVia; };
  async function call(input, opts) {
    opts = opts || {};
    var p = prov();
    if (p === 'gemini') { lastVia = 'gemini'; return callGemini(input, opts); }
    try { var t = await callClaude(input, opts); lastVia = 'claude'; return t; }
    catch (e) {
      /* reserve: alleen als Claude echt niet lukt en er een Gemini-sleutel is */
      /* waarvoor je alleen aan Claude toestemming gaf, gaat niet naar Gemini */
      if (!opts.onlyClaude && gkey() && e && /upstream_error|rate_limited|not_granted/.test(e.code || '')) { lastVia = 'gemini'; return callGemini(input, opts); }
      throw e;
    }
  }
  function makeSample() {
    var f = async function (input, opts) { return { text: await call(input, opts), truncated: false }; };
    f.json = async function (input, opts) {
      opts = opts || {};
      var parse = function (t) { var m = String(t).replace(/```(?:json)?/gi, '').match(/[\[{][\s\S]*[\]}]/); if (!m) return undefined; try { return JSON.parse(m[0]); } catch (e) { return undefined; } };
      var t = await call(input, opts), v = parse(t);
      if (v !== undefined) return v;
      /* één nieuwe poging met een sterker model als het antwoord geen geldige JSON was */
      if (prov() === 'claude') { var o2 = {}; for (var k2 in opts) o2[k2] = opts[k2]; o2.model = 'claude-sonnet-5-6'; t = await call(input + '\n\nAntwoord met alleen geldige JSON.', o2); v = parse(t); if (v !== undefined) return v; }
      throw { code: 'invalid_json', text: t };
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
