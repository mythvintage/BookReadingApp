/* Önden çizilmiş sahneleri üretir: chair/home/dockw/dockt/shop .png + meta.json */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
const SK = process.env.SAHNE_MOTORU; // cizim-projeksiyon-sahne becerisinin scripts/ klasörü (Art sınıfı ve renk yardımcıları)
if (!SK) { console.error('SAHNE_MOTORU ortam değişkenine çizim motorunun scripts/ klasörünü verin.'); process.exit(1); }
const [file, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const pw = createRequire('/opt/node-tools/')('playwright'), b = await pw.chromium.launch(), p = await b.newPage(); let bad = 0; p.on('pageerror', e => { bad = 1; console.error('HATA', e.message); });
await p.goto(pathToFileURL(path.join(SK, 'harness.html')).href); await p.addScriptTag({ path: path.resolve(file) });
const r = await p.evaluate(() => renderAll()), meta = {};
for (const [k, v] of Object.entries(r)) { fs.writeFileSync(path.join(out, k + '.png'), Buffer.from(v.png.split(',')[1], 'base64')); const { png, ...rest } = v; meta[k] = rest; }
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta, null, 1)); console.log(JSON.stringify(meta)); await b.close(); process.exit(bad);
