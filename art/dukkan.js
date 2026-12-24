/* Kitap Köşesi — kitapçı dükkânı (Wishlist başlığı). Tek kamera açısı: varsayılan izometrik. */
'use strict';
function sceneDukkan() {
  const X = 7.6, Z = 6.6;
  const sc = new Scene('dukkan', { S: 96, light: [-.6, .85, .45], lit: [1.08, 1.04, .98], bg: ['#27344b', '#27344b'], shadow: '#6a5a80', haze: [-2, 8, 0], vignette: 0, radius: 9, center: [3.8, 1.5, 3.3], cam: { view: 7.2, target: [3.6, 1.75, 3.6] },
    lights: [{ pos: [6.6, 2.9, 5.7], r: 3.2, col: '#ffc070', k: .7 }, { pos: [2.6, 1.4, 4.6], r: 2.6, col: '#ffcf80', k: .45 }] });

  /* ---------- kaldırım ---------- */
  const fl = sc.part('kaldırım', 92); fl.flags.bias = 0; fl.flags.noShadow = 1; fl.mesh.poly([[0, 0, 0], [0, 0, Z], [X, 0, Z], [X, 0, 0]], [0, 1, 0]);
  fl.draw(g => { const m = g.onY(0), R = g.r; g.face(g.rect(m, 0, 0, X, Z), '#b9a58c', { fall: 0, sp: .3 });
    g.clip(g.rect(m, 0, 0, X, Z), () => { for (let j = 0; j < Z / .55; j++) for (let i = -1; i < X / .7 + 1; i++) { const u = i * .7 + (j % 2) * .35 + (R() - .5) * .06, v = j * .55 + (R() - .5) * .05, q = g.blob([m(u + .05, v + .05), m(u + .62, v + .04), m(u + .65, v + .5), m(u + .06, v + .5)]); g.fill(q, mix('#c9b597', R() < .5 ? '#9d8a7a' : '#e6d4b0', R() * .5)); g.ink(q, { w: 1.8, c: '#5a3a3a', close: true, br: .7 }); }
      g.fill(g.rect(m, 0, Z - .5, X, .5), '#8f7e74'); g.ink([m(0, Z - .5), m(X, Z - .5)], { w: 2.6 }); }); });
  sc.put(fl);
  for (const isX of [false, true]) sc.add('kaldırım kenar ' + isX, p => { p.flags.noShadow = 1; p.flags.bias = 0; const D = .45, L = isX ? Z : X; p.mesh.poly(isX ? [[X, .02, Z], [X, .02, 0], [X, -D, 0], [X, -D, Z]] : [[0, .02, Z], [X, .02, Z], [X, -D, Z], [0, -D, Z]], isX ? [1, 0, 0] : [0, 0, 1]);
    p.draw(g => { const m = isX ? g.onX(X, Z, -D) : g.onZ(Z, 0, -D); g.bricks(m, L, D, .22, .7, isX ? '#6e5a5e' : '#9a8478', { dens: .4 }); g.ink(g.rect(m, 0, 0, L, D), { w: 4.4, close: true }); }); });

  /* ---------- dükkân binası ---------- */
  const bx = .2, bz = .2, BW = 5.2, BD = 3.6, BH = 4.1, wall = '#e6c892', trim = '#5e5487';
  const vitrin = (g, m, u, v, w, h) => { const q = g.rect(m, u, v, w, h); g.fill(q, '#3a2234');
    g.clip(q, () => { g.fill(g.rect(m, u, v + h * .55, w, h * .45), 'rgba(255,200,120,.16)'); const rows = 3;
      for (let r = 0; r < rows; r++) { const y = v + .12 + r * (h - .2) / rows; g.fill(g.rect(m, u, y, w, .08), '#b97a48'); let x = u + .08;
        while (x < u + w - .14) { const bw = .1 + g.r() * .07, bh = .26 + g.r() * .16, c = ['#c4583d', '#e2a53c', '#3f9a93', '#82a63f', '#f0d9a4', '#5e5487', '#a8363a'][Math.floor(g.r() * 7)]; if (g.r() < .12) { /* yüzü dönük kitap */ const f = g.rect(m, x + .02, y + .08, .3, .4); g.fill(f, c); g.ink(f, { w: 1.6, close: true }); g.fill(g.rect(m, x + .07, y + .3, .2, .05), '#f6ecd4'); x += .36; continue; } const b = g.rect(m, x, y + .08, bw, bh); g.fill(b, c); g.ink(b, { w: 1.5, close: true }); x += bw + .01; } }
      g.ink([m(u + w * .1, v + h), m(u + w * .35, v)], { w: 5, c: 'rgba(255,255,255,.12)' }); g.ink([m(u + w * .2, v + h), m(u + w * .45, v)], { w: 2.5, c: 'rgba(255,255,255,.1)' }); });
    g.ink(q, { w: 3, close: true }); const fr = g.rect(m, u - .1, v - .14, w + .2, .14); g.fill(fr, '#c98a52'); g.ink(fr, { w: 2.6, close: true }); };
  const facade = (m, w, h, front) => { const g = g0; g.face(g.rect(m, 0, 0, w, h), front ? wall : '#c9a47a', { sp: .4, fall: .12 });
    g.clip(g.rect(m, 0, 0, w, h), () => { for (let v = 0; v < .55; v += .18) for (let u = (v * 10 % 2) ? -.2 : 0; u < w; u += .5) { const q = g.rect(m, u + .02, v + .02, .46, .14); g.fill(q, front ? '#b5644a' : '#8a4a40'); g.ink(q, { w: 1.4, close: true, br: .6 }); }
      g.fill(g.rect(m, 0, h - .35, w, .35), trim); g.ink([m(0, h - .35), m(w, h - .35)], { w: 2.6 });
      for (let i = 0; i < 9; i++) { const p = m(g.r() * w, .8 + g.r() * (h - 1.6)); g.crack(p[0], p[1], 14 * g.k, g.r() * 6); } });
    if (front) { vitrin(g, m, .35, .75, 2.55, 1.85); /* kapı */ const d = g.rect(m, 3.25, 0, 1.15, 2.45); g.fill(d, '#3f9a93'); g.ink(d, { w: 3, close: true }); const gl = g.rect(m, 3.42, 1.2, .8, 1.0); g.fill(gl, '#3a2234'); g.fill(g.rect(m, 3.42, 1.7, .8, .5), 'rgba(255,200,120,.22)'); g.ink(gl, { w: 2.2, close: true }); g.ink(g.rect(m, 3.42, .2, .8, .8), { w: 2, close: true }); g.dot(...m(4.25, 1.15), 4.5 * g.k, '#e2a53c');
      /* kapıdaki "AÇIK" levhası */ const t = g.rect(m, 3.55, 1.45, .55, .26); g.fill(t, '#f6ecd4'); g.ink(t, { w: 1.8, close: true }); g.text(m, 3.825, 1.58, 'AÇIK', .15, '#a8363a', { ink: 0 }); }
    else { vitrin(g, m, .5, .9, 2.3, 1.6); } };
  sc.add('dükkân', p => fixG(p.box({ x: bx, y: 0, z: bz, w: BW, h: BH, d: BD }, { col: wall, top: '#8a5a4a', right: '#b48a6a', cw: 5.2, onLeft: (m, w, h) => facade(m, w, h, true), onRight: (m, w, h) => { facade(m, w, h, false); g0.fill(g0.rect(m, 0, 0, w, h), rgba(SHADE, .18)); },
    sp: .2 })));
  /* çatı saçağı */
  sc.add('saçak', p => fixG(p.box({ x: bx - .15, y: BH, z: bz - .15, w: BW + .3, h: .32, d: BD + .3 }, { col: '#c98a52', top: '#d9a262', right: '#8a5236', cw: 4.6, iw: 2.2, onTop: (m, w, d) => { const g = g0; g.fill(g.rect(m, 0, 0, w, d), '#6e5a6a'); for (let v = .1; v < d; v += .42) for (let u = (Math.round(v / .42) % 2) * .3; u < w; u += .6) { const q = g.rect(m, u + .03, v + .03, .54, .36); g.fill(q, mix('#7d6a7a', g.r() < .5 ? '#5e4c5e' : '#9a8496', g.r() * .5)); g.ink(q, { w: 1.5, close: true, br: .7, c: '#35151a' }); } const sk = g.rect(m, 3.3, 1.3, 1.1, .8); g.fill(sk, '#3f9a93'); g.fill(g.rect(m, 3.0, 1.6, 1.1, .4), 'rgba(255,240,190,.35)'); g.ink(sk, { w: 2.8, close: true }); g.ink([m(3.85, 1.3), m(3.85, 2.1)], { w: 2 }); }, onLeft: (m, w, h) => { for (let u = .2; u < w; u += .45) g0.ink([m(u, 0), m(u, h)], { w: 1.6, br: .8 }); } })));
  sc.add('baca', p => fixG(p.box({ x: 1.0, y: BH + .3, z: 1.6, w: .7, h: 1.0, d: .6 }, { col: '#b5644a', top: '#3a2234', cw: 4, onLeft: (m, w, h) => g0.bricks(m, w, h, .2, .35, '#b5644a', { dens: .5 }) })));

  /* ---------- tabela (ayrı parça, öne doğru) ---------- */
  sc.add('tabela', p => fixG(p.box({ x: .55, y: 3.05, z: bz + BD, w: 4.3, h: .78, d: .14 }, { col: '#4a2a20', top: '#7a4a2c', right: '#3a2018', cw: 4.6, iw: 2.2,
    onLeft: (m, w, h) => { const g = g0, i = g.rect(m, .1, .08, w - .2, h - .16); g.fill(i, '#5a3424'); g.ink(i, { w: 2, close: true, c: '#c99a3e' }); g.text(m, w / 2, h / 2 + .02, 'KİTAPÇI', .52, '#f0b53c', { lw: 7 }); for (const u of [.32, w - .32]) { const s = []; for (let k = 0; k < 10; k++) { const a = Math.PI * k / 5 + .3, r = k % 2 ? .06 : .13; s.push(m(u + Math.cos(a) * r, h / 2 + Math.sin(a) * r)); } g.fill(s, '#f0b53c'); g.ink(s, { w: 1.6, close: true }); } } })));
  /* ---------- tenteler ---------- */
  sc.add('tente', p => awning(p, { x: .25, y: 2.98, z: bz + BD, w: 5.1, d: .8, drop: .42 }, '#c4453a', '#f4ead6', 'z', { n: 8 }));
  sc.add('tente yan', p => awning(p, { x: bx + BW, y: 2.85, z: .5, w: .75, d: 3.0, drop: .4 }, '#c4453a', '#f4ead6', 'x', { n: 5 }));

  /* ---------- kitap arabası ---------- */
  sc.add('araba', p => { fixG(p.box({ x: 0, y: .35, z: 0, w: 1.5, h: .55, d: .85 }, { col: '#a9683f', top: '#3a2234', cw: 4.2, onLeft: (m, w, h) => g0.planks((u, v) => m(v, u), h, w, 3, '#b97a48', { grain: 3 }), onRight: (m, w, h) => g0.planks((u, v) => m(v, u), h, w, 3, '#8a5236', { grain: 3 }) }));
    p.mesh.box(-.05, 0, -.05, 1.6, .4, .95); p.draw(g => { for (const [x, z] of [[.15, .85], [1.35, .85]]) { const c = g.P(x, .2, z), q = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; q.push([c[0] + Math.cos(a) * 16 * g.k, c[1] + Math.sin(a) * 16 * g.k]); } g.fill(q, '#3a2234'); g.ink(q, { w: 3, close: true }); g.dot(c[0], c[1], 4 * g.k, '#e2a53c'); } g.limb([g.P(1.5, .85, .4), g.P(1.95, 1.2, .4)], 7, '#6e3f2a'); }); }, 4.35, 0, 4.55);
  const cols = ['#c4583d', '#e2a53c', '#3f9a93', '#82a63f', '#5e5487', '#f0d9a4'];
  sc.add('araba kitapları', p => { p.flags.cut = 1; p.mesh.box(0, 0, 0, 1.4, .6, .75); p.draw(g => { for (let i = 0; i < 11; i++) { const m = g.onX(.1 + i * .12, .72, 0), h = .3 + g.r() * .22, q = g.rect(m, 0, 0, .66, h); g.fill(q, cols[i % 6]); g.fill(g.rect(m, 0, h - .07, .66, .04), '#f6ecd4'); g.ink(q, { w: 2, close: true }); } }); }, 4.4, .88, 4.6);
  /* fiyat etiketi: arabanın önünde sallanan kart */
  sc.add('etiket', p => { Object.assign(p.flags, { cut: 1, bias: .3 }); p.mesh.card(0, 0, 0, .8, .7); p.draw(g => { const [x, y] = g.P(0, .3, 0), k = g.k, q = [[x - 30 * k, y - 18 * k], [x + 18 * k, y - 18 * k], [x + 34 * k, y], [x + 18 * k, y + 18 * k], [x - 30 * k, y + 18 * k]]; g.ink([[x + 22 * k, y], [x + 30 * k, y - 34 * k]], { w: 2, c: '#5a3a3a' }); g.fill(q, '#f0b53c'); g.ink(q, { w: 3, close: true }); g.dot(x + 22 * k, y, 4 * k, '#3a2234'); g.c.save(); g.c.font = `900 ${16 * k}px Verdana,sans-serif`; g.c.fillStyle = '#4a1f1a'; g.c.textAlign = 'center'; g.c.textBaseline = 'middle'; g.c.fillText('₺', x - 6 * k, y + 1 * k); g.c.restore(); }); }, 5.4, .55, 5.5);

  /* ---------- kara tahta ---------- */
  sc.add('kara tahta', p => { p.flags.cut = 1; p.mesh.box(-.1, 0, -.45, .5, 1.25, .9); p.draw(g => { const m = g.onX(.2, .4, 0), a = [m(.05, 0), m(.4, 1.2), m(.75, 0)]; g.ink([a[0], a[1]], { w: 6, c: '#6e3f2a' }); g.ink([a[1], a[2]], { w: 6, c: '#6e3f2a' }); const q = g.rect(m, .06, .3, .7, .8); g.fill(q, '#24302a'); g.ink(q, { w: 3, close: true }); g.text(m, .41, .85, 'YENİ', .14, '#f6ecd4', { ink: 0 }); g.text(m, .41, .62, 'GELENLER', .11, '#f0b53c', { ink: 0 }); g.ink([m(.15, .45), m(.67, .45)], { w: 1.6, c: '#f6ecd4', br: 1 }); }); }, 1.0, 0, 5.4);

  /* ---------- sokak lambası ---------- */
  sc.add('sokak lambası', p => { p.cyl({ x: 0, y: 0, z: 0, r: .22, h: .3 }, { col: '#3a2a3a', top: '#5a4a5a', cw: 3.6, sp: 0 }); p.mesh.box(-.08, 0, -.08, .16, 3.3, .16); p.draw(g => g.limb([g.P(0, .3, 0), g.P(0, 2.75, 0)], 7, '#3a2a3a'));
    p.box({ x: -.24, y: 2.75, z: -.24, w: .48, h: .55, d: .48 }, { col: '#ffd98a', top: '#3a2a3a', right: '#f0b860', cw: 3.6, iw: 2, sp: 0 }); p.cyl({ x: 0, y: 3.3, z: 0, r: .34, r2: .05, h: .3 }, { col: '#3a2a3a', top: '#3a2a3a', cw: 3.4, sp: 0 }); fixG(p); p.flags.lit = 0; }, 6.75, 0, 5.75);

  /* ---------- bitkiler, kedi ---------- */
  const pot = (nm, r, h, c) => fixG(sc.part(nm).cyl({ x: 0, y: 0, z: 0, r: r * .75, r2: r, h }, { col: c, top: '#4a2a24', cw: 3.8, onSide: S => { const A = []; for (let i = 0; i <= 14; i++) A.push(S(-.785 + Math.PI * i / 14, h * .62)); g0.ink(A, { w: 4, c: '#f0d9a4' }); } }));
  const bush = plantCard(sc, 'çalı', 1.8, 1.6, (g, [x, y], S) => { for (const [a, l, w] of [[-2.4, .9, 20], [-.7, .9, 20], [-2.0, 1.25, 22], [-1.1, 1.3, 22], [-1.6, 1.45, 22]]) blade(g, x + Math.cos(a) * 6, y, a, l * S * .55, w * g.k, mix('#6f9a48', a < -1.6 ? GLOW : SHADE, .12), '#1f3a2c', .7); }, 96);
  sc.put(pot('saksı', .36, .55, '#5e5487'), .55, 0, 4.4); sc.put(bush, .55, .52, 4.4);
  sc.put(pot('saksı 2', .3, .45, '#c4583d'), 5.95, 0, 4.05); sc.put(bush, 5.95, .42, 4.05);
  const cat = plantCard(sc, 'kedi', 1.4, .8, (g, [x, y], S) => { const u = S / 140, P = (a, b) => [x + a * u, y - b * u], f = (q, col) => { const b = g.blob(q.map(p => P(...p))); g.fill(b, col); g.ink(b, { w: 3, close: true, wob: .4 }); return b; };
    f([[-40, 4], [-30, 30], [0, 38], [30, 30], [42, 10], [30, 0], [-20, 0]], '#3a2a3a'); f([[28, 2], [50, 0], [60, 12], [54, 18], [44, 8], [26, 10]], '#3a2a3a'); const h = f([[-52, 26], [-56, 50], [-48, 44], [-38, 52], [-30, 30], [-40, 18]], '#3a2a3a'); g.dot(...P(-46, 36), 3 * g.k, '#f0b53c'); g.dot(...P(-37, 37), 3 * g.k, '#f0b53c'); }, 96);
  sc.put(cat, 2.3, 0, 5.0, { bill: 1 });
  return sc;
}
