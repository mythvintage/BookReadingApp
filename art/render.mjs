/* Tek açılı render: still + çapa noktalarının ekran konumu (0..1). Kamera açısı hep varsayılan (az=0, el=0). */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
const SK = process.env.SAHNE_MOTORU; // cizim-projeksiyon-sahne becerisinin scripts/ klasörü
if (!SK) { console.error('SAHNE_MOTORU ortam değişkenine çizim motorunun scripts/ klasörünü verin.'); process.exit(1); }
const [file, fn, out, w, h, view, target, pts] = process.argv.slice(2);
const pw = createRequire('/opt/node-tools/')('playwright');
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] }), p = await b.newPage(); let bad = 0; p.on('pageerror', e => { bad = 1; console.error('HATA', e.message); });
await p.goto(pathToFileURL(path.join(SK, 'harness.html')).href); await p.addScriptTag({ path: path.resolve(file) }); await p.evaluate(f => { S = window[f](); S.build(); }, fn);
const cam = { view: +view, target: target.split(',').map(Number) };
const png = await p.evaluate(o => shot(o), { w: +w, h: +h, t: 1, cam });
fs.writeFileSync(out, Buffer.from(png.split(',')[1], 'base64'));
const anchors = await p.evaluate(({ w, h, pts }) => { const { VP } = R.matrices(w, h), r = {}; for (const [k, list] of Object.entries(pts)) r[k] = list.map(([x, y, z]) => { const v = [0, 1, 2, 3].map(i => VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i]); return [+((v[0] / v[3] + 1) / 2).toFixed(4), +((1 - v[1] / v[3]) / 2).toFixed(4)]; }); return r; }, { w: +w, h: +h, pts: JSON.parse(pts || '{}') });
fs.writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify(anchors)); console.log(out, JSON.stringify(anchors)); await b.close(); process.exit(bad);
