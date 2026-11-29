/* ─────────────────────────────────────────────────────────────────────────────
   Cinabrio — catalog-core.js
   Lógica compartida por index.html, diagnostic.html y scripts/build-catalog.js.
   Un solo lugar para: leer nombres "Personaje | Serie", detectar el modelo base,
   elegir miniatura, construir URLs de imagen y descargar el catálogo de Civitai.
   Funciona en el navegador (window.CatalogCore) y en Node (require).
───────────────────────────────────────────────────────────────────────────── */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CatalogCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const USER    = 'Cinabrio';
  const SCHEMA  = 1;
  const SEP     = ' | ';
  // Tras la separación de Civitai (abr 2026): .red sirve niveles maduros, .com solo SFW.
  // Se consultan ambos y se deduplica por id.
  const SOURCES = ['https://civitai.red', 'https://civitai.com'];
  const IMG_HOST_RE = /^https:\/\/image\.civitai\.com\/([^/]+)\/([^/]+)\/(?:([^/]*=[^/]*)\/)?([^/]+)$/;
  const IMG_KEY = 'xG1nkqKTMzGDvpLrqFT7WA';
  // Niveles de imagen de Civitai: 1 PG · 2 PG-13 · 4 R · 8 X · 16 XXX · 32 bloqueado
  const LEVEL_NAMES = { 1: 'PG', 2: 'PG-13', 4: 'R', 8: 'X', 16: 'XXX', 32: 'Blocked' };
  // Cadenas de baseModel (minúsculas) que cuentan como "Anima".
  const ANIMA_BASES = ['anima', 'animagine'];
  const KNOWN_BASES = ['illustrious', 'pony', 'anima'];

  // ── Nombres ────────────────────────────────────────────────────────────────
  function splitName(raw) {
    const name = String(raw || '').trim();
    const i = name.indexOf(SEP);
    if (i === -1) return { char: name, series: null };
    return { char: name.slice(0, i).trim(), series: name.slice(i + SEP.length).trim() || null };
  }
  // Clave para detectar variantes de una misma serie ("Genshin impact" ≈ "Genshin Impact")
  function normKey(s) {
    return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  }

  // ── Modelo base ────────────────────────────────────────────────────────────
  function baseKey(baseModel) {
    const bm = String(baseModel || '').toLowerCase();
    if (bm.includes('illustrious') || bm.includes('noob')) return 'illustrious';
    if (bm.includes('pony')) return 'pony';
    if (ANIMA_BASES.some(a => bm.includes(a))) return 'anima';
    if (bm.includes('flux')) return 'flux';
    if (bm.includes('sdxl')) return 'sdxl';
    if (bm.includes('sd 1')) return 'sd15';
    return 'other';
  }

  // ── Imágenes ───────────────────────────────────────────────────────────────
  // Guarda la URL en forma compacta "uuid/archivo" cuando es del CDN estándar.
  function compactImg(url) {
    const m = String(url || '').match(IMG_HOST_RE);
    if (m && m[1] === IMG_KEY) return `${m[2]}/${m[4]}`;
    return url || null;
  }
  // URL redimensionada por el CDN de Civitai (width=N). Evita descargar el original.
  function imgUrl(ref, width) {
    if (!ref) return null;
    const w = `width=${Math.round(width || 450)}`;
    if (!/^https?:/.test(ref)) {
      const [uuid, file] = ref.split('/');
      return `https://image.civitai.com/${IMG_KEY}/${uuid}/${w}/${file}`;
    }
    const m = ref.match(IMG_HOST_RE);
    if (m) return `https://image.civitai.com/${m[1]}/${m[2]}/${w}/${m[4]}`;
    return ref;
  }
  // Miniatura: primero PG, luego PG-13, si no, la de nivel más bajo.
  function pickThumb(images) {
    const imgs = (images || []).filter(i => i && i.url && (i.type || 'image') === 'image');
    if (!imgs.length) return null;
    const lv = i => Number(i.nsfwLevel) || 1;
    return imgs.find(i => lv(i) === 1) || imgs.find(i => lv(i) === 2) ||
           imgs.slice().sort((a, b) => lv(a) - lv(b))[0];
  }

  // ── Normalización ──────────────────────────────────────────────────────────
  function cleanWords(arr) {
    return (arr || []).map(w => String(w).trim()).filter(Boolean);
  }
  function normalize(m) {
    const v = (m.modelVersions || [])[0] || {};
    const { char, series } = splitName(m.name);
    const th = pickThumb(v.images);
    return {
      id:         m.id,
      vid:        v.id || null,
      char,
      series,
      base:       baseKey(v.baseModel),
      baseRaw:    v.baseModel || '',
      type:       m.type || '',
      nsfw:       !!m.nsfw,
      date:       v.publishedAt || m.publishedAt || m.createdAt || null,
      downloads:  (m.stats && m.stats.downloadCount) || 0,
      likes:      (m.stats && m.stats.thumbsUpCount) || 0,
      versions:   (m.modelVersions || []).length,
      words:      cleanWords(v.trainedWords),
      tags:       cleanWords(m.tags).map(t => t.toLowerCase()),
      thumb:      th ? compactImg(th.url) : null,
      thumbLevel: th ? (Number(th.nsfwLevel) || 1) : 0
    };
  }
  // Tokens de búsqueda por tags: tags generales + trained words separados por coma.
  function tagTokens(n) {
    const out = new Set();
    (n.tags || []).forEach(t => out.add(t));
    (n.words || []).forEach(w => String(w).split(',').forEach(t => {
      const c = t.toLowerCase().trim(); if (c) out.add(c);
    }));
    return out;
  }
  function triggerWord(n) {
    const w = (n.words || [])[0];
    return w ? String(w).split(',')[0].trim() : '';
  }
  function modelUrl(n) {
    return `https://${n.nsfw ? 'civitai.red' : 'civitai.com'}/models/${n.id}`;
  }
  function isNew(n, now, days) {
    if (!n.date) return false;
    const t = Date.parse(n.date);
    return !isNaN(t) && ((now || Date.now()) - t) < (days || 14) * 864e5;
  }

  // ── Descarga desde la API ──────────────────────────────────────────────────
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function getJSON(url, opts) {
    const f = (opts && opts.fetchImpl) || fetch;
    const tries = (opts && opts.retries) || 3;
    let last;
    for (let i = 0; i < tries; i++) {
      try {
        const res = await f(url, opts && opts.headers ? { headers: opts.headers } : undefined);
        if (res.ok) return await res.json();
        last = new Error(`HTTP ${res.status}`);
        if (res.status !== 429 && res.status < 500) break;   // 4xx: no reintentar
      } catch (e) { last = e; }
      await sleep(800 * Math.pow(2, i));
    }
    throw last;
  }

  function listUrl(base, opts) {
    const limit = (opts && opts.limit) || 100;
    let u = `${base}/api/v1/models?username=${encodeURIComponent(USER)}&limit=${limit}&sort=Newest&nsfw=true`;
    if (opts && opts.cursor) u += `&cursor=${encodeURIComponent(opts.cursor)}`;
    return u;
  }

  // Descarga todas las páginas de un dominio. onPage(items, meta) se llama por página.
  async function fetchSource(base, opts) {
    opts = opts || {};
    const items = [];
    let cursor = null, page = 0, total = 0;
    do {
      if (page) await sleep(opts.delayMs != null ? opts.delayMs : 200);
      const data = await getJSON(listUrl(base, { cursor }), opts);
      const batch = data.items || [];
      if (!page) total = (data.metadata && data.metadata.totalItems) || 0;
      items.push(...batch);
      if (opts.onPage) opts.onPage(batch, { base, page, total });
      cursor = (data.metadata && data.metadata.nextCursor) || null;
      page++;
    } while (cursor && page < (opts.maxPages || 60));
    return { items, total };
  }

  // Ambos dominios en paralelo, deduplicado por id.
  async function fetchAll(opts) {
    opts = opts || {};
    const byId = new Map();
    const sources = {};
    await Promise.all(SOURCES.map(async base => {
      try {
        const { items, total } = await fetchSource(base, opts);
        sources[base] = { ok: true, count: items.length, total, ids: items.map(m => m.id) };
        items.forEach(m => { if (m && m.id != null && !byId.has(m.id)) byId.set(m.id, m); });
      } catch (e) {
        sources[base] = { ok: false, count: 0, error: String(e && e.message || e), ids: [] };
        if (opts.log) opts.log(`Fuente falló: ${base} — ${e && e.message}`);
      }
    }));
    return { raw: [...byId.values()], sources };
  }

  // Detalle de un modelo (galería completa, versiones). Prueba el dominio adecuado primero.
  async function fetchModel(n, opts) {
    const order = n.nsfw ? SOURCES : SOURCES.slice().reverse();
    let last;
    for (const base of order) {
      try { return await getJSON(`${base}/api/v1/models/${n.id}`, Object.assign({ retries: 1 }, opts)); }
      catch (e) { last = e; }
    }
    throw last;
  }

  function buildCatalog(raw, sources) {
    const models = raw.map(normalize)
      .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    const src = {};
    Object.keys(sources || {}).forEach(k => {
      src[k] = { ok: sources[k].ok, count: sources[k].count };
      if (sources[k].error) src[k].error = sources[k].error;
    });
    return { schema: SCHEMA, user: USER, generatedAt: new Date().toISOString(), count: models.length, sources: src, models };
  }
  // JSON con un modelo por línea: legible y con diffs limpios en git.
  function stringifyCatalog(cat) {
    const head = Object.assign({}, cat); delete head.models;
    const h = JSON.stringify(head);
    return h.slice(0, -1) + ',"models":[\n' + cat.models.map(m => JSON.stringify(m)).join(',\n') + '\n]}\n';
  }

  return {
    USER, SCHEMA, SOURCES, LEVEL_NAMES, KNOWN_BASES,
    splitName, normKey, baseKey, compactImg, imgUrl, pickThumb,
    normalize, tagTokens, triggerWord, modelUrl, isNew,
    getJSON, listUrl, fetchSource, fetchAll, fetchModel, buildCatalog, stringifyCatalog
  };
});
