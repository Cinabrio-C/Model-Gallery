#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────────────────────
   Genera catalog.json desde la API pública de Civitai.
   Lo ejecuta GitHub Actions (.github/workflows/update-catalog.yml) cada día,
   o a mano:  node scripts/build-catalog.js
   Requiere Node 18+ (usa fetch nativo). Sin dependencias.

   Variables opcionales:
     CIVITAI_TOKEN  clave de API de Civitai (secreto del repositorio)
     FORCE=1        escribe aunque el catálogo nuevo sea mucho más pequeño
───────────────────────────────────────────────────────────────────────────── */
'use strict';
const fs   = require('fs');
const path = require('path');
const Core = require('../catalog-core.js');

const OUT = path.join(__dirname, '..', 'catalog.json');
const headers = { 'User-Agent': 'cinabrio-catalog/1.0 (+github actions)' };
if (process.env.CIVITAI_TOKEN) headers.Authorization = `Bearer ${process.env.CIVITAI_TOKEN}`;

(async () => {
  const t0 = Date.now();
  const { raw, sources } = await Core.fetchAll({
    headers,
    delayMs: 250,
    onPage: (batch, info) => console.log(`${info.base}  página ${info.page + 1}: ${batch.length} modelos`),
    log: console.warn
  });

  for (const [base, s] of Object.entries(sources))
    console.log(`${base}: ${s.ok ? s.count + ' modelos' : 'ERROR ' + s.error}`);

  if (!raw.length) { console.error('No se obtuvo ningún modelo. No se modifica catalog.json.'); process.exit(1); }

  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (_) {}

  // Protección: si una fuente falla y el resultado se encoge mucho, no sobrescribir.
  if (prev && raw.length < prev.count * 0.8 && !process.env.FORCE) {
    console.error(`El catálogo nuevo (${raw.length}) es mucho menor que el anterior (${prev.count}). ` +
                  'Se conserva el anterior. Usa FORCE=1 para forzar.');
    process.exit(1);
  }

  const cat = Core.buildCatalog(raw, sources);
  if (prev && JSON.stringify(prev.models) === JSON.stringify(cat.models)) {
    console.log('Sin cambios en los modelos; catalog.json no se reescribe.');
    return;
  }
  fs.writeFileSync(OUT, Core.stringifyCatalog(cat));
  const kb = Math.round(fs.statSync(OUT).size / 1024);
  console.log(`catalog.json: ${cat.count} modelos, ${kb} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
})().catch(e => { console.error(e); process.exit(1); });
