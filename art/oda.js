/* Kitap Köşesi — okuma odası (Ana Sayfa ve berjer köşesi). Tek kamera açısı: varsayılan izometrik. */
'use strict';
function sceneOda() {
  const N = 8, H = 5.2;
  const sc = new Scene('oda', { S: 96, light: [-.66, .7, .3], lit: [1.12, 1.06, .96], bg: ['#0f211c', '#1d3a32'], shadow: '#7e5a6e', haze: [-1, 7, .22], hazeCol: '#6d5a8a', vignette: .45, grade: [1.03, 1, .96], radius: 9, center: [4, 2, 4], cam: { view: 11.5, target: [3.9, 1.9, 3.9] },
    lights: [{ pos: [6.55, 3.35, 1.25], r: 4.6, col: '#ffbe62', k: .85 }, { pos: [.4, 3.4, 2.6], r: 2.4, col: '#b9c8ff', k: .25 }] });
  const wood = '#a9683f', ic = INK;

  /* ---------- zemin: tahta döşeme + halı ---------- */
  const fl = sc.part('döşeme', 92); fl.flags.bias = 0; fl.flags.noShadow = 1; fl.mesh.poly([[-.3, 0, -.3], [-.3, 0, N], [N, 0, N], [N, 0, -.3]], [0, 1, 0]);
  fl.draw(g => { const m = g.onY(0), R = g.r; g.face(g.rect(m, -.3, -.3, N + .3, N + .3), '#9c6440', { fall: 0, sp: 0 });
    g.clip(g.rect(m, -.3, -.3, N + .3, N + .3), () => { g.planks(m, N, N, 12, '#9c6440', { joints: 2.6, grain: 4, vary: .2, w: 2.3, ink: '#4a2420' });
      for (let i = 0; i < 14; i++) { const p = m(R() * N, R() * N), e = []; for (let j = 0; j < 12; j++) e.push([p[0] + Math.cos(j / 12 * 6.283) * 6 * g.k, p[1] + Math.sin(j / 12 * 6.283) * 3 * g.k]); g.ink(e, { w: 1.6, close: true, c: '#4a2420' }); }
      /* halı: oval, bordür ve motif */
      const cx = 4.1, cz = 4.6, ov = (r1, r2) => { const q = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; q.push(m(cx + Math.cos(a) * r1 + (R() - .5) * .03, cz + Math.sin(a) * r2)); } return q; };
      g.fill(ov(2.55, 2.05).map(p => [p[0] + 6, p[1] + 8]), rgba(SHADE, .35));
      const o1 = ov(2.5, 2.0); g.fill(o1, '#8e2b2b'); g.fill(ov(2.18, 1.72), '#e2b45c'); g.fill(ov(2.0, 1.56), '#a8363a'); g.fill(ov(1.25, .95), '#5e5487'); g.fill(ov(1.05, .78), '#e9cf9c');
      g.ink(ov(2.18, 1.72), { w: 2, close: true, br: .6 }); g.ink(ov(1.25, .95), { w: 2, close: true, br: .6 });
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, u = cx + Math.cos(a) * 1.62, v = cz + Math.sin(a) * 1.26, s = .13, d = [m(u - s, v), m(u, v - s), m(u + s, v), m(u, v + s)]; g.fill(d, '#e2a53c'); g.ink(d, { w: 1.6, close: true }); }
      for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, p = m(cx + Math.cos(a) * 2.5, cz + Math.sin(a) * 2.0), q = m(cx + Math.cos(a) * 2.68, cz + Math.sin(a) * 2.15); g.ink([p, q], { w: 1.4, c: '#6e2424' }); }
      g.ink(o1, { w: 3.4, close: true });
      /* duvar dibindeki gölge */ g.fill(g.rect(m, -.3, -.3, N + .3, .45), rgba(SHADE, .32)); g.fill(g.rect(m, -.3, -.3, .45, N + .3), rgba(SHADE, .32)); }); }); sc.put(fl);
  for (const isX of [false, true]) sc.add('taban ' + isX, p => { p.flags.noShadow = 1; p.flags.bias = 0; const D = .6; p.mesh.poly(isX ? [[N, .02, N], [N, .02, -.3], [N, -D - .06, -.3], [N, -D - .06, N]] : [[-.3, .02, N], [N, .02, N], [N, -D - .06, N], [-.3, -D - .06, N]], isX ? [1, 0, 0] : [0, 0, 1]);
    p.draw(g => { const L = N + .3, m = isX ? g.onX(N, N, -D) : g.onZ(N, -.3, -D); g.planks((u, v) => m(v, u), D, L, 3, isX ? '#5a3324' : '#8a5236', { grain: 2 }); const b = g.rect(m, 0, D - .16, L, .16); g.fill(b, isX ? '#6e3f2a' : '#b07548'); g.ink(g.rect(m, 0, 0, L, D), { w: 4.4, close: true }); }); });

  /* ---------- duvarlar ---------- */
  const paper = (g, m, w, h, base, isR) => { g.face(g.rect(m, 0, 0, w, h), base, { sp: .3, fall: .14 });
    g.clip(g.rect(m, 0, 0, w, h), () => {
      for (let u = .4; u < w; u += .8) { g.fill(g.rect(m, u, 1.5, .32, h), rgba(GLOW, .08)); for (let v = 1.95 + (Math.round(u / .8) % 2) * .45; v < h - .5; v += .9) { const c = m(u + .56, v), k = g.k; g.ink([[c[0], c[1] + 6 * k], [c[0], c[1] - 6 * k]], { w: 1.7, c: dark(base, .42) }); g.ink([[c[0] - 5 * k, c[1] - 2 * k], [c[0], c[1] + 3 * k], [c[0] + 5 * k, c[1] - 3 * k]], { w: 1.7, c: dark(base, .42) }); } }
      g.planks((u, v) => m(v, u), 1.4, w, Math.round(w / .5), isR ? '#7a4a33' : '#5a3329', { grain: 1, vary: .16 });
      g.fill(g.rect(m, 0, 1.36, w, .2), isR ? '#b47b4e' : '#86553f'); g.ink([m(0, 1.36), m(w, 1.36)], { w: 2.6 }); g.ink([m(0, 1.56), m(w, 1.56)], { w: 2.8 });
      g.fill(g.rect(m, 0, 0, w, .24), isR ? '#5e3524' : '#47271f'); g.ink([m(0, .24), m(w, .24)], { w: 2.4 });
      g.fill(g.rect(m, 0, h - .36, w, .36), isR ? '#b47b4e' : '#86553f'); g.ink([m(0, h - .36), m(w, h - .36)], { w: 2.8 }); g.fill(g.rect(m, 0, h - .52, w, .16), rgba(SHADE, .25)); }); };
  /* sol duvar (x=0): gece penceresi */
  const wz0 = 4.3, wz1 = 6.5, wy0 = 2.0, wy1 = 4.3;
  sc.add('sol duvar', p => { p.flags.bias = .02;
    p.mesh.poly([[0, 0, N + .06], [0, 0, -.05], [0, H, -.05], [0, H, N + .06]], [1, 0, 0]); p.mesh.poly([[-.3, H, -.3], [-.3, H, N + .06], [.03, H, N + .06], [.03, H, -.3]], [0, 1, 0]); p.mesh.poly([[-.3, -.05, N + .02], [.03, -.05, N + .02], [.03, H, N + .02], [-.3, H, N + .02]], [0, 0, 1]);
    p.draw(g => { const m = g.onX(0, N); paper(g, m, N, H, '#2d6355', false);
      /* kemerli pencere: dış gece, ay, yıldızlar */
      const u0 = N - wz1, w = wz1 - wz0, fr = g.arch(m, u0 - .2, wy0 - .2, w + .4, wy1 - wy0 + .4); g.fill(fr.map(q => [q[0] + 7, q[1] + 9]), rgba(SHADE, .4)); g.fill(fr, '#7a4a2c'); g.ink(fr, { w: 3.8, close: true });
      const gl = g.arch(m, u0, wy0, w, wy1 - wy0); g.fill(gl, '#1a2a52');
      g.clip(gl, () => { g.fill(g.rect(m, u0, wy0, w, (wy1 - wy0) * .45), '#2c3f6e'); g.fill(g.blob([m(u0 - .1, wy0 + .35), m(u0 + .6, wy0 + .6), m(u0 + 1.1, wy0 + .45), m(u0 + 1.7, wy0 + .75), m(u0 + w + .1, wy0 + .5), m(u0 + w + .1, wy0 - .1), m(u0 - .1, wy0 - .1)]), '#16233f');
        const mo = g.oval(m, u0 + w * .68, wy1 - .55, .3); g.fill(g.oval(m, u0 + w * .68, wy1 - .55, .5), 'rgba(255,240,190,.18)'); g.fill(mo, '#fbefc0'); g.ink(mo, { w: 2, close: true, c: '#8a6a3a' });
        for (let i = 0; i < 14; i++) { const s = m(u0 + g.r() * w, wy0 + .9 + g.r() * 1.5); g.dot(s[0], s[1], (1.4 + g.r() * 1.6) * g.k, '#fff4cc'); } });
      g.ink(gl, { w: 2.6, close: true });
      for (const uu of [u0 + w / 2 - .06]) { const q = g.rect(m, uu, wy0, .12, wy1 - wy0 + .3); g.fill(q, '#a06a40'); g.ink(q, { w: 2.2, close: true }); }
      { const q = g.rect(m, u0, wy0 + 1.05, w, .12); g.fill(q, '#a06a40'); g.ink(q, { w: 2.2, close: true }); }
      const sill = g.rect(m, u0 - .32, wy0 - .34, w + .64, .2); g.fill(sill, '#c48a58'); g.ink(sill, { w: 3, close: true });
      const T = [[-.3, H, -.3], [-.3, H, N], [0, H, N], [0, H, 0]]; g.face(T, '#c9a476', { sp: .2, fall: 0 }); g.ink(T, { w: 4, close: true });
      const E = [[-.3, 0, N], [0, 0, N], [0, H, N], [-.3, H, N]]; g.face(E, '#a8724a', { sp: .5 }); g.ink(E, { w: 4.4, close: true }); g.ink([m(N, 0), m(N, H)], { w: 3.4 }); }); });
  /* sağ duvar (z=0): tablo */
  sc.add('sağ duvar', p => { p.flags.bias = .02;
    p.mesh.poly([[-.03, 0, 0], [N + .06, 0, 0], [N + .06, H, 0], [-.03, H, 0]], [0, 0, 1]); p.mesh.poly([[-.3, H, -.3], [-.3, H, .03], [N + .06, H, .03], [N + .06, H, -.3]], [0, 1, 0]); p.mesh.poly([[N + .02, -.05, .03], [N + .02, -.05, -.3], [N + .02, H, -.3], [N + .02, H, .03]], [1, 0, 0]);
    p.draw(g => { const m = g.onZ(0); paper(g, m, N, H, '#3f8574', true);
      const pic = (u, v, w, h) => { const q = g.rect(m, u - .14, v - .14, w + .28, h + .28); g.fill(q.map(p => [p[0] + 7, p[1] + 9]), rgba(SHADE, .38)); g.fill(q, '#c99a3e'); g.ink(q, { w: 3, close: true }); const i = g.rect(m, u, v, w, h); g.fill(i, '#f0d9a4');
        g.clip(i, () => { g.fill(g.rect(m, u, v, w, h * .5), '#4f7f6a'); g.fill(g.blob([m(u, v + h * .45), m(u + w * .3, v + h * .62), m(u + w * .6, v + h * .5), m(u + w, v + h * .66), m(u + w, v), m(u, v)]), '#6d9a62'); g.fill(g.oval(m, u + w * .3, v + h * .72, .2), '#e2763c'); }); g.ink(i, { w: 2.2, close: true }); };
      pic(3.05, 2.55, 1.1, 1.35);
      /* duvar saati */ const c = g.oval(m, 1.4, 3.55, .38); g.fill(g.oval(m, 1.46, 3.49, .4), rgba(SHADE, .3)); g.fill(c, '#f6e7c1'); g.ink(c, { w: 3, close: true }); g.ink(g.oval(m, 1.4, 3.55, .3), { w: 1.6, close: true, br: 1 }); g.ink([m(1.4, 3.8), m(1.4, 3.55), m(1.58, 3.48)], { w: 2.4 });
      const T = [[-.3, H, -.3], [0, H, 0], [N, H, 0], [N, H, -.3]]; g.face(T, '#dcb887', { sp: .2, fall: 0 }); g.ink(T, { w: 4, close: true });
      const E = [[N, 0, 0], [N, 0, -.3], [N, H, -.3], [N, H, 0]]; g.face(E, '#7a4a33', { sp: .5 }); g.ink(E, { w: 4.4, close: true }); g.ink([m(0, 0), m(0, H)], { w: 3.4 }); }); });

  /* ---------- kitaplık (sol duvara dayalı) ---------- */
  const shelfFront = (m, W, HH) => { const g = g0, R = g.r, e = .13, n = 4; g.fill(g.rect(m, 0, 0, W, HH), '#3a2024');
    const cols = ['#c4583d', '#5e5487', '#3f9a93', '#e2a53c', '#82a63f', '#a8363a', '#e6c892', '#2f6473'];
    for (let i = 0; i < n; i++) { const y = e + (HH - e) * i / n, sh = (HH - e) / n - e; let u = e + .04; g.fill(g.rect(m, e, y + sh * .72, W - 2 * e, sh * .28), 'rgba(25,8,28,.4)');
      while (u < W - e - .1) { if (R() < .1 && i !== 1) { u += .2 + R() * .2; continue; } const bw = .1 + R() * .09, bh = sh * (.62 + R() * .3), c = cols[Math.floor(R() * cols.length)]; if (u + bw > W - e) break; const lean = R() < .08 && u > .5;
        const q = lean ? [m(u, y), m(u + bw, y), m(u + bw + .12, y + bh), m(u + .12, y + bh)] : g.rect(m, u, y, bw, bh); g.fill(q, c); g.fill(g.rect(m, u, y + bh * .62, bw, bh * .08), lite(c, .35)); g.ink(q, { w: 1.9, close: true }); u += bw + (lean ? .14 : .005); } }
    for (let i = 0; i <= n; i++) { const y = (HH - e) * i / n, q = g.rect(m, 0, y, W, e); g.fill(q, '#b97a48'); g.ink([q[0], q[1]], { w: 2.2 }); g.ink([q[3], q[2]], { w: 2.4 }); }
    for (const u of [0, W - e]) { const q = g.rect(m, u, 0, e, HH); g.fill(q, '#b97a48'); g.ink(q, { w: 2.4, close: true }); } };
  sc.add('kitaplık', p => fixG(p.box({ x: .02, y: 0, z: .9, w: .8, h: 3.3, d: 2.5 }, { col: wood, top: '#c98e5a', onRight: (m, W, HH) => { shelfFront(m, W, HH); g0.fill(g0.rect(m, 0, 0, W, HH), rgba(SHADE, .12)); }, onLeft: (m, W, HH) => g0.planks((u, v) => m(v, u), HH, W, 2, '#c4875a', { grain: 5 }), cw: 4.8 })));
  /* kitaplık üstü: saksı ve kitap yığını */
  const pot = (nm, r, h, c) => fixG(sc.part(nm).cyl({ x: 0, y: 0, z: 0, r: r * .75, r2: r, h }, { col: c, top: '#4a2a24', cw: 3.8, onSide: S => { const A = []; for (let i = 0; i <= 14; i++) A.push(S(-.785 + Math.PI * i / 14, h * .62)); g0.ink(A, { w: 4, c: '#f0d9a4' }); } }));
  const sarm = plantCard(sc, 'sarmaşık', 1.6, 1.8, (g, [x, y], S) => { for (let i = 0; i < 4; i++) { const pts = []; let px = x + (i - 1.5) * 7 * g.k, py = y; for (let j = 0; j < 9; j++) { pts.push([px, py]); px += (i < 2 ? -1 : 1) * (6 + g.r() * 4) * g.k; py += (j < 2 ? -6 : 10 + g.r() * 6) * g.k; } g.ink(pts, { w: 2.6, c: '#24391d' }); for (const [a, b] of pts.slice(1)) { const l = g.blob([[a, b], [a - 7 * g.k, b + 4 * g.k], [a - 2 * g.k, b + 11 * g.k], [a + 6 * g.k, b + 5 * g.k]]); g.fill(l, mix('#82a63f', g.r() < .5 ? GLOW : SHADE, .2)); g.ink(l, { w: 1.8, c: '#24391d', close: true }); } } }, 96);
  sc.put(pot('saksı', .26, .4, '#c4583d'), .45, 3.3, 1.4); sc.put(sarm, .45, 3.62, 1.4);
  const bk = (nm, c, w, d) => fixG(sc.part(nm).box({ x: 0, y: 0, z: 0, w, h: .13, d }, { col: '#f0e2c0', right: '#cdb48f', top: c, cw: 3.4, iw: 2, sp: 0, rim: 0 }));
  const b1 = bk('kitap', '#5e5487', .55, .7), b2 = bk('kitap 2', '#3f9a93', .5, .62); sc.put(b1, .15, 3.3, 2.6); sc.put(b2, .18, 3.43, 2.62);

  /* ---------- berjer: sırt, kollar, oturak ayrı ---------- */
  /* yuvarlak döşeme rulosu (kol ve sırt tepesi) */
  const roll = (p, x, y, z, len, r, axis, col) => { axis === 'x' ? p.mesh.box(x, y, z - r, len, 2 * r, 2 * r, .07) : p.mesh.box(x - r, y, z, 2 * r, 2 * r, len, .07); p.flags.cut = 1;
    p.draw(g => { const E = (t, k) => { const q = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, c = Math.cos(a) * r * k, sn = Math.sin(a) * r * k; q.push(axis === 'x' ? g.P(x + t, y + r + c, z + sn) : g.P(x + sn, y + r + c, z + t)); } return q; }, n = Math.ceil(len * 10);
      for (let i = 0; i <= n; i++) g.fill(E(len * i / n, 1 + .06 / r), INK); for (let i = 0; i <= n; i++) g.fill(E(len * i / n, 1), col);
      for (let i = 0; i <= n; i++) { const q = E(len * i / n, 1); g.fill([q[7], q[8], q[9], q[10], q[11], q[12], q[13]], dark(col, .32)); g.fill([q[0], q[1], q[2], q[25], q[24]], lite(col, .2)); }
      const e = E(len, 1); g.fill(e, lite(col, .06)); g.ink(e, { w: 3.6, close: true }); const sw = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283 * 1.6, k = .78 - i / 40 * .6; sw.push(axis === 'x' ? g.P(x + len, y + r + Math.cos(a) * r * k, z + Math.sin(a) * r * k) : g.P(x + Math.sin(a) * r * k, y + r + Math.cos(a) * r * k, z + len)); } g.ink(sw, { w: 2, c: '#5a1a22' }); }); };
  const AC = '#b23a30', box = { col: AC, top: '#d65a45', right: '#6e2030', cw: 4.8, iw: 2.6, sp: .35 }, ac = (nm, b, o = {}) => sc.add(nm, p => fixG(p.box(b, Object.assign({}, box, o))));
  const capit = (m, w, h) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { if (j && i === 2) continue; const q = m(w * (i + 1) / 4 + (j ? w / 8 : 0), h * (.5 + j * .22)); g0.dot(q[0], q[1], 3.2 * g0.k, '#4a1520'); g0.ink([[q[0] - 12 * g0.k, q[1] - 6 * g0.k], q, [q[0] + 12 * g0.k, q[1] - 6 * g0.k]], { w: 1.6, c: '#5a1a22' }); } };
  sc.add('berjer ayak', p => { p.flags.cut = 1; p.mesh.box(3.15, 0, 3.0, 2.3, .32, 2.25); p.draw(g => { for (const [x, z] of [[3.3, 3.15], [5.3, 3.15], [3.3, 5.1], [5.3, 5.1]]) g.limb([g.P(x, 0, z), g.P(x, .34, z)], 11, '#4a2a1c'); }); });
  ac('berjer sırt', { x: 3.15, y: .3, z: 3.0, w: 2.3, h: 2.1, d: .56 }, { onLeft: (m, w, h) => { const g = g0, q = g.blob([m(.22, .55), m(.16, h * .8), m(.4, h - .06), m(w / 2, h - .02), m(w - .4, h - .06), m(w - .16, h * .8), m(w - .22, .55)]); g.fill(q, '#c44a3a'); g.ink(q, { w: 2.2, close: true, br: 1, c: '#5a1a22' }); capit(m, w, h); } });
  sc.add('berjer sırt rulo', p => roll(p, 3.1, 2.08, 3.28, 2.4, .34, 'x', '#c23f33'));
  ac('berjer oturak', { x: 3.66, y: .3, z: 3.56, w: 1.28, h: .82, d: 1.66 }, { top: '#d8684f', onTop: (m, w, d) => { g0.ink(g0.rect(m, .08, .1, w - .16, d - .2), { w: 2, close: true, br: 1.1, c: '#7a2a2c' }); }, onLeft: (m, w, h) => { g0.fill(g0.rect(m, 0, h * .5, w, h * .5), '#c44a3a'); g0.ink([m(0, h * .5), m(w, h * .5)], { w: 2.6 }); for (let i = 1; i < 9; i++) { const q = m(w * i / 9, h * .25); g0.ink([q, m(w * i / 9 + .03, h * .08)], { w: 1.4, c: '#5a1a22' }); } } });
  for (const [nm, x] of [['berjer kol sol', 3.1], ['berjer kol sağ', 4.9]]) { ac(nm, { x, y: .3, z: 3.45, w: .6, h: 1.12, d: 1.85 }); sc.add(nm + ' rulo', p => roll(p, x + .3, 1.12, 3.4, 1.95, .34, 'z', '#c23f33')); }

  /* ---------- ayaklı lamba ---------- */
  sc.add('lamba', p => { p.cyl({ x: 0, y: 0, z: 0, r: .38, h: .1 }, { col: '#3a2a2a', top: '#7a5a4a', cw: 3.4, sp: 0 }); p.mesh.box(-.08, 0, -.08, .16, 3.3, .16); p.draw(g => g.limb([g.P(0, .1, 0), g.P(0, 3.15, 0)], 6, '#c99a3e'));
    p.cyl({ x: 0, y: 3.0, z: 0, r: .62, r2: .34, h: .75 }, { col: '#ffd98a', top: '#fff0c0', cw: 4.2, sp: 0, onSide: S => { const A = []; for (let i = 0; i <= 14; i++) A.push(S(-.785 + Math.PI * i / 14, .08)); g0.ink(A, { w: 3, c: '#c99a3e' }); } }); fixG(p); p.flags.lit = 0; }, 6.55, 0, 1.25);
  /* ---------- yan sehpa + çay ---------- */
  sc.add('sehpa ayak', p => { p.flags.cut = 1; p.mesh.box(-.5, 0, -.5, 1, 1.0, 1); p.draw(g => { g.limb([g.P(0, .05, 0), g.P(0, .95, 0)], 9, '#6e3f2a'); for (const a of [0, 2.09, 4.19]) g.limb([g.P(0, .1, 0), g.P(Math.cos(a) * .42, 0, Math.sin(a) * .42)], 7, '#6e3f2a'); }); }, 1.55, 0, 5.75);
  sc.add('sehpa', p => fixG(p.cyl({ x: 0, y: .95, z: 0, r: .58, h: .12 }, { col: '#8a5236', top: '#c98e5a', cw: 4, onTop: m => { g0.ink(g0.oval(m, 0, 0, .44), { w: 1.6, close: true, br: 1, c: '#6e3f2a' }); } })), 1.55, 0, 5.75);
  const cup = sc.part('fincan'); cup.cyl({ x: 0, y: 0, z: 0, r: .2, r2: .24, h: .05 }, { col: '#f0e2c0', cw: 2.8, sp: 0 }); cup.cyl({ x: 0, y: .05, z: 0, r: .12, r2: .16, h: .2 }, { col: '#f6ecd4', top: '#7a3a22', cw: 3, sp: 0, onSide: S => { const A = []; for (let i = 0; i <= 10; i++) A.push(S(-.785 + Math.PI * i / 10, .12)); g0.ink(A, { w: 3, c: '#c4583d' }); } }); fixG(cup); sc.put(cup, 1.45, 1.07, 5.65);
  sc.add('buhar', p => { Object.assign(p.flags, { cut: 1, lit: 1, noShadow: 1, bias: .3 }); p.mesh.card(0, 0, 0, .6, .8); p.draw(g => { const [x, y] = g.P(0, 0, 0), k = g.k; for (const o of [-6, 7]) { const pts = []; for (let i = 0; i < 9; i++) pts.push([x + o * k + Math.sin(i * .9 + o) * 6 * k, y - i * 7 * k]); g.ink(pts, { w: 2.4, c: 'rgba(255,244,214,.75)', br: .3 }); } }); }, 1.45, 1.36, 5.65);
  const kb = bk('sehpa kitabı', '#e2a53c', .45, .6); sc.put(kb, 1.55, 1.07, 5.85);

  /* ---------- küçük dolgu ---------- */
  const PT = pot('büyük saksı', .45, .7, '#5e5487'), big = plantCard(sc, 'büyük bitki', 2.6, 2.6, (g, [x, y], S) => { for (const [a, l, w] of [[-2.5, 1.2, 20], [-.62, 1.2, 20], [-2.15, 1.7, 23], [-.95, 1.8, 23], [-1.85, 2.1, 24], [-1.25, 2.2, 24], [-1.56, 1.9, 22]]) blade(g, x + Math.cos(a) * 7, y, a, l * S * .62, w * g.k, mix('#5f9450', a < -1.6 ? GLOW : SHADE, .1 + .07 * Math.abs(a + 1.57)), '#1f3a2c', .75); }, 96);
  sc.put(PT, 7.1, 0, 3.6); sc.put(big, 7.1, .68, 3.6);
  const sepet = sc.part('sepet'); sepet.cyl({ x: 0, y: 0, z: 0, r: .42, r2: .5, h: .5 }, { col: '#c99a5a', top: '#5a3a2a', cw: 3.6, onSide: S => { for (let v = .1; v < .5; v += .12) { const A = []; for (let i = 0; i <= 12; i++) A.push(S(-.785 + Math.PI * i / 12, v)); g0.ink(A, { w: 1.6, c: '#7a5232', br: .8 }); } } }); fixG(sepet); sc.put(sepet, 6.6, 0, 6.6);
  const yn = sc.part('yumak'); yn.ball(0, .2, 0, .2, '#3f9a93', { sp: 0, cw: 3.2 }); sc.put(yn, 6.45, .45, 6.55); sc.put(yn, 6.75, .42, 6.75);
  return sc;
}
