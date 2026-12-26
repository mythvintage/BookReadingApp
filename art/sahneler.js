/* Kitap Köşesi — önden (tam karşıdan) çizilmiş sahneler. 3D model yok: düz tuvale mürekkep + boya.
   Çizim motorunun Art sınıfını (titrek mürekkep, lekeli boya, palet) düz bir eşleyiciyle kullanır. */
'use strict';
const SU = 190;                       // birim başına piksel
const RED = '#b23a30', RED_L = '#d65a45', RED_D = '#7a2630', WOOD = '#a9683f', WOOD_L = '#c98e5a', WOOD_D = '#6e3f2a';
const BOOKC = ['#c4583d', '#5e5487', '#3f9a93', '#e2a53c', '#82a63f', '#a8363a', '#e6c892', '#2f6473'];

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function surface(Wu, Hu, seed) { const c = canvas(Math.round(Wu * SU), Math.round(Hu * SU)), g = new Art(c.getContext('2d'), SU, 0, 0, seed); const m = (u, v) => [u * SU, c.height - v * SU]; return { c, g, m, W: Wu, H: Hu }; }
const off = (m, u0, v0) => (u, v) => m(u0 + u, v0 + v);

/* ---------- oda parçaları ---------- */
function wall(g, m, W, H, fl, ws = 1.35) {
  const base = '#2f6b5e'; g.face(g.rect(m, 0, fl, W, H - fl), base, { sp: .25, fall: .14 });
  g.clip(g.rect(m, 0, fl, W, H - fl), () => {
    for (let u = .1; u < W; u += .62) { g.fill(g.rect(m, u, fl, .3, H), rgba('#5fa58f', .22)); for (let v = fl + 1.9 + (Math.round(u / .62) % 2) * .45; v < H - .3; v += .9) { const c = m(u + .46, v), k = g.k; g.ink([[c[0], c[1] + 6 * k], [c[0], c[1] - 6 * k]], { w: 1.7, c: dark(base, .42) }); g.ink([[c[0] - 5 * k, c[1] - 2 * k], [c[0], c[1] + 3 * k], [c[0] + 5 * k, c[1] - 3 * k]], { w: 1.7, c: dark(base, .42) }); } }
    g.planks((a, b) => m(b, fl + a), ws, W, Math.round(W / .5), '#6e4030', { grain: 1, vary: .16 });
    g.fill(g.rect(m, 0, fl + ws - .02, W, .18), '#a8724a'); g.ink([m(0, fl + ws - .02), m(W, fl + ws - .02)], { w: 2.6 }); g.ink([m(0, fl + ws + .16), m(W, fl + ws + .16)], { w: 2.8 });
    g.fill(g.rect(m, 0, H - .3, W, .3), '#a8724a'); g.ink([m(0, H - .3), m(W, H - .3)], { w: 2.8 }); g.fill(g.rect(m, 0, H - .46, W, .16), rgba(SHADE, .22));
    for (let i = 0; i < 6; i++) { const p = m(g.r() * W, fl + 1.7 + g.r() * (H - fl - 2.2)); g.crack(p[0], p[1], 16, g.r() * 6, dark(base, .45), 1.6); } });
}
function floor(g, m, W, fl) {
  g.face(g.rect(m, 0, 0, W, fl), '#9c6440', { sp: .2, fall: 0 });
  g.clip(g.rect(m, 0, 0, W, fl), () => { g.planks(m, W, fl, Math.max(3, Math.round(fl / .34)), '#9c6440', { joints: 1.7, grain: 3, vary: .22, w: 2.2, ink: '#4a2420' }); const gr = g.c.createLinearGradient(0, m(0, fl)[1], 0, m(0, 0)[1]); gr.addColorStop(0, rgba(SHADE, .35)); gr.addColorStop(.5, rgba(SHADE, 0)); g.c.fillStyle = gr; g.c.fillRect(0, m(0, fl)[1], m(W, 0)[0], fl * SU); });
  const b = g.rect(m, 0, fl, W, .2); g.fill(b, '#5a3329'); g.ink([m(0, fl), m(W, fl)], { w: 3.4 }); g.ink([m(0, fl + .2), m(W, fl + .2)], { w: 2.4 });
}
function windowNight(g, m, u0, v0, w, h) {
  const fr = g.arch(m, u0 - .18, v0 - .18, w + .36, h + .36); g.fill(fr.map(q => [q[0] + 8, q[1] + 10]), rgba(SHADE, .4)); g.face(fr, '#7a4a2c', { sp: .2, fall: .1 }); g.ink(fr, { w: 4, close: true });
  const gl = g.arch(m, u0, v0, w, h); g.fill(gl, '#1a2a52');
  g.clip(gl, () => { g.fill(g.rect(m, u0, v0, w, h * .45), '#2c3f6e'); g.fill(g.blob([m(u0 - .1, v0 + .45), m(u0 + w * .35, v0 + .7), m(u0 + w * .6, v0 + .5), m(u0 + w + .1, v0 + .8), m(u0 + w + .1, v0 - .1), m(u0 - .1, v0 - .1)]), '#16233f');
    const mc = [u0 + w * .68, v0 + h - w * .42]; g.fill(g.oval(m, mc[0], mc[1], .48), 'rgba(255,240,190,.16)'); const mo = g.oval(m, mc[0], mc[1], .27); g.fill(mo, '#fbefc0'); g.fill(g.oval(m, mc[0] + .07, mc[1] - .05, .07), '#e8d79c'); g.ink(mo, { w: 2, close: true, c: '#8a6a3a' });
    for (let i = 0; i < 16; i++) { const s = m(u0 + g.r() * w, v0 + .9 + g.r() * (h - 1.2)); g.dot(s[0], s[1], (1.4 + g.r() * 1.8) * g.k, '#fff4cc'); } });
  g.ink(gl, { w: 2.6, close: true });
  for (const q of [g.rect(m, u0 + w / 2 - .06, v0, .12, h - .05), g.rect(m, u0, v0 + h * .45, w, .12)]) { g.fill(q, '#a06a40'); g.ink(q, { w: 2.2, close: true }); }
  const sill = g.rect(m, u0 - .32, v0 - .34, w + .64, .2); g.face(sill, '#c48a58', { sp: 0, fall: 0 }); g.ink(sill, { w: 3, close: true });
}
function picture(g, m, u, v, w, h) {
  const q = g.rect(m, u - .14, v - .14, w + .28, h + .28); g.fill(q.map(p => [p[0] + 8, p[1] + 10]), rgba(SHADE, .38)); g.face(q, '#c99a3e', { sp: 0, fall: .1 }); g.ink(q, { w: 3.2, close: true }); const i = g.rect(m, u, v, w, h); g.fill(i, '#f0d9a4');
  g.clip(i, () => { g.fill(g.rect(m, u, v, w, h * .5), '#4f7f6a'); g.fill(g.blob([m(u, v + h * .45), m(u + w * .3, v + h * .62), m(u + w * .6, v + h * .5), m(u + w, v + h * .66), m(u + w, v), m(u, v)]), '#6d9a62'); g.fill(g.oval(m, u + w * .32, v + h * .74, .17), '#e2763c'); }); g.ink(i, { w: 2.2, close: true });
}
function clock(g, m, u, v, r) { g.fill(g.oval(m, u + .05, v - .06, r + .02), rgba(SHADE, .3)); const c = g.oval(m, u, v, r); g.fill(c, '#f6e7c1'); g.ink(c, { w: 3, close: true }); g.ink(g.oval(m, u, v, r * .78), { w: 1.6, close: true, br: 1 }); g.ink([m(u, v + r * .65), m(u, v), m(u + r * .45, v - r * .18)], { w: 2.4 }); }
function bookcase(g, m, u0, v0, w, h, n = 4) {
  const mb = off(m, u0, v0), e = .14, R = g.r; g.fill(g.rect(mb, -.08, -.02, w + .16, h + .1).map(p => [p[0] + 9, p[1] + 6]), rgba(SHADE, .35));
  g.fill(g.rect(mb, 0, 0, w, h), '#3a2024');
  for (let i = 0; i < n; i++) { const y = e + (h - e) * i / n, sh = (h - e) / n - e; let u = e + .04; g.fill(g.rect(mb, e, y + sh * .72, w - 2 * e, sh * .28), 'rgba(25,8,28,.4)');
    while (u < w - e - .1) { if (R() < .1 && i !== 1) { u += .18 + R() * .2; continue; } const bw = .1 + R() * .09, bh = sh * (.6 + R() * .32), c = BOOKC[Math.floor(R() * BOOKC.length)]; if (u + bw > w - e) break; const lean = R() < .08 && u > .5;
      const q = lean ? [mb(u, y), mb(u + bw, y), mb(u + bw + .12, y + bh), mb(u + .12, y + bh)] : g.rect(mb, u, y, bw, bh); g.fill(q, c); g.fill(g.rect(mb, u, y + bh * .62, bw, bh * .08), lite(c, .35)); g.ink(q, { w: 1.9, close: true }); u += bw + (lean ? .14 : .005); } }
  for (let i = 0; i <= n; i++) { const y = (h - e) * i / n, q = g.rect(mb, 0, y, w, e); g.fill(q, WOOD_L); g.ink([q[0], q[1]], { w: 2.2 }); g.ink([q[3], q[2]], { w: 2.4 }); }
  for (const uu of [0, w - e]) { const q = g.rect(mb, uu, 0, e, h); g.fill(q, WOOD_L); g.ink(q, { w: 2.4, close: true }); }
  const top = g.rect(mb, -.1, h, w + .2, .16); g.face(top, '#d9a262', { sp: 0, fall: 0 }); g.ink(top, { w: 3, close: true }); g.ink(g.rect(mb, 0, 0, w, h), { w: 4.6, close: true });
}
function lampGlow(g, m, u, v, r, a = .5) { const [x, y] = m(u, v), c = g.c, gr = c.createRadialGradient(x, y, 0, x, y, r * SU); gr.addColorStop(0, `rgba(255,214,130,${a})`); gr.addColorStop(.45, `rgba(255,190,100,${a * .35})`); gr.addColorStop(1, 'rgba(255,190,100,0)'); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = gr; c.fillRect(x - r * SU, y - r * SU, 2 * r * SU, 2 * r * SU); c.restore(); }
function floorLamp(g, m, u, v0, H) {
  const b = g.oval(m, u, v0 + .06, .42, .1); g.fill(g.oval(m, u + .12, v0 + .02, .5, .1), rgba(SHADE, .35)); g.face(b, '#4a3436', { sp: 0, fall: 0 }); g.ink(b, { w: 3, close: true });
  g.limb([m(u, v0 + .1), m(u, v0 + H - .55)], 7, '#c99a3e');
  const top = v0 + H, sh = [m(u - .3, top), m(u + .3, top), m(u + .58, top - .78), m(u - .58, top - .78)]; g.face(sh, '#ffd98a', { sp: 0, fall: .05 }); g.fill([sh[0], sh[1], m(u + .12, top - .78), m(u - .2, top - .78)], rgba(GLOW, .55)); g.ink([m(u - .56, top - .7), m(u + .56, top - .7)], { w: 2.6, c: '#c99a3e' }); g.ink(sh, { w: 4, close: true });
  g.fill([m(u - .58, top - .78), m(u + .58, top - .78), m(u + .42, top - .86), m(u - .42, top - .86)], '#fff3c4');
}
function sideTable(g, m, u, v0, top) {
  g.fill(g.oval(m, u + .1, v0 + .02, .62, .1), rgba(SHADE, .35)); for (const d of [-.42, .42]) g.limb([m(u, v0 + .25), m(u + d, v0)], 8, WOOD_D); g.limb([m(u, v0 + .2), m(u, v0 + top)], 9, WOOD_D);
  const t = [m(u - .62, v0 + top), m(u + .62, v0 + top), m(u + .62, v0 + top + .13), m(u - .62, v0 + top + .13)]; g.face(t, WOOD_L, { sp: 0, fall: 0 }); g.fill([m(u - .62, v0 + top), m(u + .62, v0 + top), m(u + .5, v0 + top - .06), m(u - .5, v0 + top - .06)], '#8a5236'); g.ink(t, { w: 3.6, close: true });
  const T = v0 + top + .13, bk = g.rect(m, u - .5, T, .62, .12); g.face(bk, '#e2a53c', { sp: 0, fall: 0 }); g.fill(g.rect(m, u - .48, T + .02, .58, .04), '#f6ecd4'); g.ink(bk, { w: 2.6, close: true });
  const sa = g.oval(m, u + .3, T + .02, .2, .045); g.fill(sa, '#f0e2c0'); g.ink(sa, { w: 2, close: true }); const cup = [m(u + .17, T + .04), m(u + .43, T + .04), m(u + .47, T + .28), m(u + .13, T + .28)]; g.face(cup, '#f6ecd4', { sp: 0, fall: .1 }); g.fill(g.rect(m, u + .15, T + .13, .3, .05), '#c4583d'); g.ink(cup, { w: 2.4, close: true });
  const hd = []; for (let i = 0; i <= 10; i++) { const a = -1.4 + 2.8 * i / 10; hd.push(m(u + .48 + Math.cos(a) * .07, T + .16 + Math.sin(a) * .07)); } g.ink(hd, { w: 2.2 });
  for (const o of [-.05, .07]) { const pts = []; for (let i = 0; i < 9; i++) pts.push(m(u + .3 + o + Math.sin(i * .9 + o * 20) * .04, T + .34 + i * .045)); g.ink(pts, { w: 2.2, c: 'rgba(255,244,214,.7)', br: .3 }); }
}
function rug(g, m, u, v, rx, ry) {
  g.fill(g.oval(m, u + .06, v - .04, rx + .04, ry + .02), rgba(SHADE, .35)); const o1 = g.oval(m, u, v, rx, ry, 48); g.fill(o1, '#8e2b2b'); g.fill(g.oval(m, u, v, rx * .87, ry * .84, 48), '#e2b45c'); g.fill(g.oval(m, u, v, rx * .8, ry * .76, 48), '#a8363a'); g.fill(g.oval(m, u, v, rx * .5, ry * .45, 48), '#5e5487'); g.fill(g.oval(m, u, v, rx * .42, ry * .36, 48), '#e9cf9c');
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, cu = u + Math.cos(a) * rx * .65, cv = v + Math.sin(a) * ry * .6, s = .09, d = [m(cu - s, cv), m(cu, cv - s * .45), m(cu + s, cv), m(cu, cv + s * .45)]; g.fill(d, '#e2a53c'); g.ink(d, { w: 1.4, close: true }); }
  for (let i = 0; i < 56; i++) { const a = i / 56 * 6.283; if (Math.sin(a) > .2) continue; g.ink([m(u + Math.cos(a) * rx, v + Math.sin(a) * ry), m(u + Math.cos(a) * (rx + .1), v + Math.sin(a) * (ry + .05) - .02)], { w: 1.4, c: '#6e2424' }); }
  g.ink(g.oval(m, u, v, rx * .87, ry * .84, 48), { w: 1.8, close: true, br: .6 }); g.ink(o1, { w: 3.4, close: true });
}
function basket(g, m, u, v) { g.fill(g.oval(m, u + .08, v, .5, .08), rgba(SHADE, .35)); for (const [du, dv, c] of [[-.13, .52, '#3f9a93'], [.15, .5, '#c4583d']]) { const b = g.oval(m, u + du, v + dv, .2); g.face(b, c, { sp: 0, fall: .2 }); for (const k of [-.1, 0, .1]) g.ink([m(u + du - .17, v + dv + k), m(u + du + .17, v + dv + k + .05)], { w: 1.4, c: dark(c, .45) }); g.ink(b, { w: 2.6, close: true }); }
  const q = [m(u - .38, v + .5), m(u + .38, v + .5), m(u + .3, v), m(u - .3, v)]; g.face(q, '#c99a5a', { sp: 0, fall: .15 }); g.clip(q, () => { for (let k = .08; k < .5; k += .1) g.ink([m(u - .4, v + k), m(u + .4, v + k)], { w: 1.6, c: '#7a5232', br: .8 }); }); g.ink(q, { w: 3, close: true }); }
function plant(g, m, u, v, s = 1) { const pot = [m(u - .32 * s, v + .55 * s), m(u + .32 * s, v + .55 * s), m(u + .24 * s, v), m(u - .24 * s, v)]; g.fill(g.oval(m, u + .08, v, .42 * s, .07), rgba(SHADE, .35));
  for (const [a, l, w] of [[-2.5, 1.0, 20], [-.62, 1.0, 20], [-2.1, 1.35, 23], [-1.0, 1.4, 23], [-1.8, 1.6, 24], [-1.3, 1.65, 24], [-1.57, 1.45, 22]]) { const [x, y] = m(u, v + .5 * s); blade(g, x + Math.cos(a) * 6, y, a, l * s * SU * .55, w * g.k, mix('#5f9450', a < -1.6 ? GLOW : SHADE, .1 + .07 * Math.abs(a + 1.57)), '#1f3a2c', .75); }
  g.face(pot, '#5e5487', { sp: 0, fall: .2 }); g.ink([m(u - .29 * s, v + .36 * s), m(u + .29 * s, v + .36 * s)], { w: 4, c: '#f0d9a4' }); g.ink(pot, { w: 3.2, close: true }); }

/* ---------- berjer (ayrı katman, saydam) ---------- */
function drawChair() {
  const Wu = 3.1, Hu = 3.62, s = surface(Wu, Hu, 21), { g, m } = s;
  g.fill(g.oval(m, 1.6, .1, 1.45, .12), rgba(SHADE, .35));
  for (const u of [.5, 2.6]) { const q = [m(u - .1, .38), m(u + .1, .38), m(u + .06, .02), m(u - .06, .02)]; g.fill(q, '#4a2a1c'); g.ink(q, { w: 2.4, close: true }); }
  /* sırt + kulaklar */
  const back = g.blob([m(.5, 1.2), m(.2, 2.0), m(.12, 2.75), m(.3, 3.22), m(.75, 3.45), m(1.55, 3.55), m(2.35, 3.45), m(2.8, 3.22), m(2.98, 2.75), m(2.9, 2.0), m(2.6, 1.2)]);
  g.face(back, RED, { sp: .3, fall: .18 }); const inner = g.blob([m(.85, 1.3), m(.62, 2.2), m(.75, 2.95), m(1.55, 3.18), m(2.35, 2.95), m(2.48, 2.2), m(2.25, 1.3)]); g.face(inner, '#c44a3a', { sp: .2, fall: .2 }); g.ink(inner, { w: 2.2, close: true, br: 1, c: '#5a1a22' });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r % 2); i++) { const u = .95 + i * .42 + (r % 2) * .21, v = 1.95 + r * .34, q = m(u, v), k = g.k; g.dot(q[0], q[1], 3.4 * k, '#4a1520'); g.ink([[q[0] - 14 * k, q[1] - 7 * k], q, [q[0] + 14 * k, q[1] - 7 * k]], { w: 1.5, c: '#5a1a22' }); }
  g.fill(g.blob([m(.35, 2.9), m(.55, 3.3), m(1.1, 3.45), m(.7, 3.1)]), rgba(GLOW, .25)); g.ink(back, { w: 4.8, close: true });
  /* etek ve oturak */
  const sk = [m(.4, .32), m(2.8, .32), m(2.8, 1.02), m(.4, 1.02)]; g.face(sk, RED_D, { sp: .2, fall: .1 }); for (let u = .55; u < 2.75; u += .22) g.ink([m(u, .34), m(u + .02, .62)], { w: 1.4, c: '#4a1520' }); g.ink([m(.4, .7), m(2.8, .7)], { w: 2.4 }); g.ink(sk, { w: 4.4, close: true });
  const cu = g.blob([m(.6, 1.0), m(.6, 1.42), m(1.6, 1.5), m(2.6, 1.42), m(2.6, 1.0), m(1.6, .96)]); g.face(cu, '#d8684f', { sp: .2, fall: .2 }); g.ink([m(.8, 1.33), m(2.4, 1.33)], { w: 1.8, c: lite('#d8684f', .45), br: 1.2 }); g.ink(cu, { w: 3.8, close: true });
  /* rulo kollar */
  for (const [a, dir] of [[.02, 1], [3.08, -1]]) { const u0 = a, u1 = a + .68 * dir, arm = g.blob([m(u0, .35), m(u0 - .02 * dir, 1.5), m(u0 + .02 * dir, 1.95), m(u0 + .34 * dir, 2.1), m(u1, 1.95), m(u1 + .02 * dir, 1.5), m(u1, .35)]);
    g.face(arm, RED, { sp: .25, fall: .15 }); g.fill(g.blob([m(u0 + .08 * dir, 1.6), m(u0 + .3 * dir, 1.98), m(u0 + .55 * dir, 1.9), m(u0 + .2 * dir, 1.5)]), rgba(GLOW, .22)); if (dir < 0) g.fill(arm, rgba(SHADE, .12));
    const cx = a + .34 * dir, sc = g.oval(m, cx, 1.72, .26, .27); g.face(sc, RED_L, { sp: 0, fall: .1 }); g.ink(sc, { w: 3, close: true }); const sw = []; for (let i = 0; i < 40; i++) { const t = i / 40 * 6.283 * 1.6, kk = .8 - i / 40 * .62; sw.push(m(cx + Math.cos(t) * .26 * kk * dir, 1.72 + Math.sin(t) * .27 * kk)); } g.ink(sw, { w: 2, c: '#5a1a22' });
    g.ink([m(cx - .2 * dir, 1.42), m(cx - .18 * dir, .5)], { w: 1.6, c: '#5a1a22', br: 1 }); g.ink(arm, { w: 4.8, close: true }); }
  /* kitabın oturacağı yer: oturağın üstü, ortası */
  return { c: s.c, W: Wu, H: Hu, seat: { u: 1.58, v: 1.38 } };
}

/* ---------- sahneler ---------- */
function drawHome() {
  const W = 7.4, H = 7.4, fl = 1.5, s = surface(W, H, 5), { g, m } = s;
  wall(g, m, W, H, fl); windowNight(g, m, .55, 4.75, 1.55, 2.0); picture(g, m, 4.75, 4.95, .95, 1.15); clock(g, m, 3.55, 6.2, .34);
  lampGlow(g, m, 6.35, 5.25, 3.0, .55); bookcase(g, m, .2, fl, 1.85, 2.95); floor(g, m, W, fl);
  rug(g, m, 3.75, .62, 2.45, .42); floorLamp(g, m, 6.35, .55, 5.0); lampGlow(g, m, 6.35, 1.0, 1.6, .25); sideTable(g, m, 1.15, .35, 1.12); basket(g, m, 5.95, .12);
  return { c: s.c, W, H, chair: { u: 2.25, v: .38, w: 3.0 } };
}
function drawDockWide() {
  const W = 8.8, H = 3.67, fl = .78, s = surface(W, H, 9), { g, m } = s;
  /* sol yarı sade duvar: üstüne "Şu an okunuyor" yazısı gelir */
  wall(g, m, W, H, fl, .72); lampGlow(g, m, 8.3, 3.0, 2.3, .55); floor(g, m, W, fl);
  rug(g, m, 6.35, .38, 2.0, .28); floorLamp(g, m, 8.3, .3, 3.0); plant(g, m, .7, .2, .9);
  return { c: s.c, W, H, chair: { u: 5.0, v: .24, w: 2.65 } };
}
function drawDockTall() {
  const W = 4.4, H = 8.2, fl = 1.75, s = surface(W, H, 13), { g, m } = s;
  wall(g, m, W, H, fl); windowNight(g, m, 1.45, 4.6, 1.5, 2.0); lampGlow(g, m, .65, 4.7, 2.6, .55); floor(g, m, W, fl);
  rug(g, m, 2.35, .85, 2.0, .38); floorLamp(g, m, .62, .9, 3.95); plant(g, m, 3.85, .3, .85);
  return { c: s.c, W, H, chair: { u: .85, v: .62, w: 3.0 } };
}

/* ---------- kitapçı (önden, saydam zemin) ---------- */
function drawShop() {
  const W = 7.9, H = 5.1, s = surface(W, H, 17), { g, m } = s, bu0 = .4, bu1 = 7.5, bv0 = .45, bv1 = 4.45;
  /* kaldırım */ const sw = g.rect(m, .1, 0, 7.7, .45); g.face(sw, '#9a8478', { sp: .2, fall: 0 }); g.clip(sw, () => g.bricks(m, 7.9, .45, .22, .6, '#9a8478', { dens: .4 })); g.fill(g.rect(m, .1, .38, 7.7, .07), '#c9b597'); g.ink(sw, { w: 4.2, close: true });
  /* cephe */ const fc = g.rect(m, bu0, bv0, bu1 - bu0, bv1 - bv0); g.face(fc, '#e6c892', { sp: .4, fall: .14 });
  g.clip(fc, () => { g.bricks(off(m, bu0, bv0), bu1 - bu0, .6, .2, .5, '#b5644a', { dens: .5 }); g.ink([m(bu0, bv0 + .6), m(bu1, bv0 + .6)], { w: 2.6 }); for (let i = 0; i < 10; i++) { const p = m(bu0 + g.r() * (bu1 - bu0), 1.4 + g.r() * 2.6); g.crack(p[0], p[1], 14, g.r() * 6); } });
  g.ink(fc, { w: 5, close: true });
  /* saçak */ const cr = g.rect(m, bu0 - .2, bv1, bu1 - bu0 + .4, .32); g.face(cr, '#5e5487', { sp: .2, fall: .1 }); for (let u = bu0; u < bu1; u += .45) g.ink([m(u, bv1 + .02), m(u, bv1 + .12)], { w: 1.6 }); g.ink(cr, { w: 4.4, close: true }); const cr2 = g.rect(m, bu0 - .32, bv1 + .32, bu1 - bu0 + .64, .16); g.face(cr2, '#c98a52', { sp: 0, fall: 0 }); g.ink(cr2, { w: 3.6, close: true });
  /* tabela */ const sg = g.rect(m, 2.15, 3.62, 3.6, .7); g.fill(sg.map(p => [p[0] + 8, p[1] + 10]), rgba(SHADE, .35)); g.face(sg, '#4a2a20', { sp: 0, fall: .1 }); g.ink(g.rect(m, 2.25, 3.7, 3.4, .54), { w: 2, close: true, c: '#c99a3e' }); g.ink(sg, { w: 4, close: true });
  g.text(m, 3.95, 3.98, 'KİTAPÇI', .46, '#f0b53c', { lw: 7 }); for (const u of [2.48, 5.42]) { const st = []; for (let k = 0; k < 10; k++) { const a = Math.PI * k / 5 + .3, r = k % 2 ? .05 : .11; st.push(m(u + Math.cos(a) * r, 3.97 + Math.sin(a) * r)); } g.fill(st, '#f0b53c'); g.ink(st, { w: 1.6, close: true }); }
  /* vitrin */ const vu = .8, vv = 1.12, vw = 3.25, vh = 1.85, vt = g.rect(m, vu, vv, vw, vh); g.fill(vt, '#3a2234');
  g.clip(vt, () => { g.fill(g.rect(m, vu, vv + vh * .5, vw, vh * .5), 'rgba(255,200,120,.16)'); for (let r = 0; r < 3; r++) { const y = vv + .08 + r * (vh - .15) / 3; g.fill(g.rect(m, vu, y, vw, .07), WOOD_L); let x = vu + .1; while (x < vu + vw - .15) { if (g.r() < .12) { const f = g.rect(m, x + .02, y + .08, .3, .42), c = BOOKC[Math.floor(g.r() * 8)]; g.fill(f, c); g.fill(g.rect(m, x + .07, y + .3, .2, .05), '#f6ecd4'); g.ink(f, { w: 1.6, close: true }); x += .38; continue; } const bw = .09 + g.r() * .07, bh = .28 + g.r() * .18, b = g.rect(m, x, y + .07, bw, bh); g.fill(b, BOOKC[Math.floor(g.r() * 8)]); g.ink(b, { w: 1.5, close: true }); x += bw + .01; } }
    g.ink([m(vu + .4, vv), m(vu + 1.1, vv + vh)], { w: 9, c: 'rgba(255,255,255,.1)' }); g.ink([m(vu + .7, vv), m(vu + 1.4, vv + vh)], { w: 4, c: 'rgba(255,255,255,.08)' }); });
  g.ink(vt, { w: 3.4, close: true }); g.ink([m(vu + vw / 2, vv), m(vu + vw / 2, vv + vh)], { w: 3 }); const vs = g.rect(m, vu - .12, vv - .16, vw + .24, .16); g.face(vs, '#c98a52', { sp: 0, fall: 0 }); g.ink(vs, { w: 3, close: true });
  /* kapı */ const du = 4.55, dw = 1.15, d = g.rect(m, du, bv0, dw, 2.5); g.face(d, '#3f9a93', { sp: .2, fall: .15 }); g.ink(d, { w: 3.4, close: true }); const dg = g.rect(m, du + .17, 1.75, dw - .34, 1.0); g.fill(dg, '#3a2234'); g.fill(g.rect(m, du + .17, 2.25, dw - .34, .5), 'rgba(255,200,120,.22)'); g.ink(dg, { w: 2.2, close: true }); g.ink(g.rect(m, du + .17, .65, dw - .34, .85), { w: 2, close: true }); g.dot(...m(du + dw - .12, 1.6), 4.5 * g.k, '#e2a53c');
  const ac = g.rect(m, du + .25, 2.0, .65, .26); g.fill(ac, '#f6ecd4'); g.ink(ac, { w: 1.8, close: true }); g.text(m, du + .575, 2.13, 'AÇIK', .15, '#a8363a', { ink: 0 }); g.ink([m(du + .35, 2.26), m(du + .575, 2.45), m(du + .8, 2.26)], { w: 1.4 });
  /* yan pencere + kedi */ const pu = 6.05, pw = 1.05, pt = g.rect(m, pu, 1.45, pw, 1.3); g.fill(pt, '#3a2234'); g.fill(g.rect(m, pu, 2.1, pw, .65), 'rgba(255,200,120,.2)'); g.ink(pt, { w: 3, close: true }); g.ink([m(pu + pw / 2, 1.45), m(pu + pw / 2, 2.75)], { w: 2.4 }); g.ink([m(pu, 2.1), m(pu + pw, 2.1)], { w: 2.4 }); const ps = g.rect(m, pu - .12, 1.3, pw + .24, .15); g.face(ps, '#c98a52', { sp: 0, fall: 0 }); g.ink(ps, { w: 2.8, close: true });
  { const P = (a, b) => m(pu + .55 + a, 1.45 + b), cat = g.blob([P(-.25, 0), P(-.22, .22), P(-.05, .3), P(.05, .42), P(.02, .55), P(.08, .5), P(.14, .58), P(.2, .45), P(.2, .3), P(.25, 0)]); g.fill(cat, '#3a2a3a'); g.ink(cat, { w: 2.6, close: true }); g.dot(...P(.09, .44), 3 * g.k, '#f0b53c'); g.dot(...P(.16, .44), 3 * g.k, '#f0b53c'); g.ink([P(-.25, .02), P(-.42, .05), P(-.5, .18)], { w: 5, c: '#3a2a3a' }); }
  /* tente (fiston kenarlı) */ const au0 = .25, au1 = 7.65, av0 = 3.0, av1 = 3.5, n = 12, aw = (au1 - au0) / n;
  g.fill(g.rect(m, au0, av0 - .55, au1 - au0, .55), rgba(SHADE, .28));
  for (let i = 0; i < n; i++) { const u = au0 + i * aw, c = i % 2 ? '#f4ead6' : '#c4453a', q = [m(u, av1), m(u + aw, av1), m(u + aw, av0)]; for (let j = 0; j <= 10; j++) { const t = Math.PI * j / 10; q.push(m(u + aw - aw * j / 10, av0 - Math.sin(t) * .17)); } g.face(q, c, { sp: 0, fall: .18 }); g.ink(q.slice(2), { w: 2.6 }); }
  for (let i = 1; i < n; i++) g.ink([m(au0 + i * aw, av1), m(au0 + i * aw, av0)], { w: 2 }); const ab = g.rect(m, au0 - .05, av1, au1 - au0 + .1, .1); g.fill(ab, '#8a2a24'); g.ink(ab, { w: 3.2, close: true }); g.ink([m(au0, av1), m(au0, av0)], { w: 3.6 }); g.ink([m(au1, av1), m(au1, av0)], { w: 3.6 });
  /* kitap arabası */ const cu = 1.35, cv = .22; for (const x of [cu + .25, cu + 1.6]) { const wh = g.oval(m, x, cv + .12, .16); g.fill(wh, '#3a2234'); g.ink(wh, { w: 3, close: true }); g.dot(...m(x, cv + .12), 4 * g.k, '#e2a53c'); }
  for (let i = 0; i < 12; i++) { const x = cu + .12 + i * .14, h = .32 + g.r() * .2, b = [m(x, cv + .58), m(x + .12, cv + .58), m(x + .12 + (i % 3 === 2 ? .05 : 0), cv + .58 + h), m(x + (i % 3 === 2 ? .05 : 0), cv + .58 + h)], c = BOOKC[i % 8]; g.fill(b, c); g.fill(g.rect(m, x, cv + .58 + h * .7, .12, .04), '#f6ecd4'); g.ink(b, { w: 1.8, close: true }); }
  const bx = g.rect(m, cu, cv + .2, 1.85, .55); g.face(bx, WOOD, { sp: .2, fall: .1 }); g.clip(bx, () => g.planks(off(m, cu, cv + .2), 1.85, .55, 3, WOOD, { grain: 2 })); g.ink(bx, { w: 3.6, close: true }); g.limb([m(cu + 1.85, cv + .6), m(cu + 2.25, cv + .95)], 7, WOOD_D);
  { const [x, y] = m(cu + .95, cv + .42), k = g.k, q = [[x - 34 * k, y - 18 * k], [x + 20 * k, y - 18 * k], [x + 38 * k, y], [x + 20 * k, y + 18 * k], [x - 34 * k, y + 18 * k]]; g.fill(q, '#f0b53c'); g.ink(q, { w: 3, close: true }); g.dot(x + 24 * k, y, 4 * k, '#3a2234'); g.c.save(); g.c.font = `900 ${20 * k}px Verdana,sans-serif`; g.c.fillStyle = '#4a1f1a'; g.c.textAlign = 'center'; g.c.textBaseline = 'middle'; g.c.fillText('₺', x - 8 * k, y + 1 * k); g.c.restore(); }
  /* kara tahta */ { const u = 6.55, v = .2; g.ink([m(u - .3, v), m(u, v + 1.15)], { w: 6, c: WOOD_D }); g.ink([m(u + .3, v), m(u, v + 1.15)], { w: 6, c: WOOD_D }); const b = g.rect(m, u - .34, v + .35, .68, .68); g.face(b, '#24302a', { sp: .2, fall: 0 }); g.ink(b, { w: 3, close: true }); g.text(m, u, v + .82, 'YENİ', .14, '#f6ecd4', { ink: 0 }); g.text(m, u, v + .6, 'GELENLER', .1, '#f0b53c', { ink: 0 }); g.ink([m(u - .22, v + .46), m(u + .22, v + .46)], { w: 1.6, c: '#f6ecd4', br: 1 }); }
  plant(g, m, 4.2, .42, .62);
  return { c: s.c, W, H };
}

function renderAll() {
  const out = {}, png = c => c.toDataURL('image/png');
  const ch = drawChair(); out.chair = { png: png(ch.c), W: ch.W, H: ch.H, seat: ch.seat };
  for (const [k, fn] of [['home', drawHome], ['dockw', drawDockWide], ['dockt', drawDockTall]]) { const r = fn(); out[k] = { png: png(r.c), W: r.W, H: r.H, chair: r.chair }; }
  const sh = drawShop(); out.shop = { png: png(sh.c), W: sh.W, H: sh.H };
  return out;
}
