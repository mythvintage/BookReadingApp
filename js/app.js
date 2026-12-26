/*
 * Kitap Köşesi — arayüz.
 * Sekmeler: Bookshelf (sol), Ana Sayfa (orta), Wishlist (sağ). Profil ve seviye sol üstte.
 */
(function () {
  'use strict';

  const { Core, Store, BookApi, Art, Drag } = window;
  const store = Store.createStore(Core);
  const S = () => store.state;

  /* =========================================================
   * Yardımcılar
   * ======================================================= */

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /** Güvenli eleman üretici: metinler her zaman textContent olarak eklenir. */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style') el.style.cssText = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false || c === '') continue;
      el.append(c instanceof Node ? c : String(c));
    }
    return el;
  }

  /** Sabit SVG metnini elemana çevirir (yalnızca art.js içeriği için). */
  function svgEl(markup) {
    const t = document.createElement('template');
    t.innerHTML = markup.trim();
    return t.content.firstElementChild;
  }
  const icon = (name, cls) => svgEl(Art.icon(name, cls));

  const nfmt = new Intl.NumberFormat('tr-TR');
  const nf = (n) => nfmt.format(n);
  const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  const timeFmt = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const fmtDate = (t) => (t ? dateFmt.format(new Date(t)) : '');

  function fmtPrice(p) {
    if (!p) return '';
    try {
      return new Intl.NumberFormat('tr-TR', {
        style: 'currency', currency: p.currency || 'TRY',
        minimumFractionDigits: p.amount % 1 ? 2 : 0, maximumFractionDigits: 2,
      }).format(p.amount);
    } catch (e) {
      return `${p.amount} ${p.currency}`;
    }
  }

  function hashNum(s) {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
    return Math.abs(x);
  }

  function localDateStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  /** Açık (ve kapanmakta olmayan) diyalog. */
  const openDialog = () => document.querySelector('dialog[open]:not(.is-closing)');

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* =========================================================
   * Kapaklar
   * ======================================================= */

  function generatedCover(book) {
    const hue = hashNum(book.title + '|' + book.author) % 360;
    return h('div', { class: 'gen-cover', style: `--h:${hue}` },
      h('span', { class: 'gen-title' }, book.title),
      book.author ? h('span', { class: 'gen-author' }, book.author) : null);
  }

  /** Kapak resmi: sırayla adayları dener, hiçbiri olmazsa kitabın adıyla bir kapak çizer. */
  function coverEl(book, extraClass) {
    const wrap = h('div', { class: 'cover' + (extraClass ? ' ' + extraClass : '') });
    const urls = (book.covers || []).filter(Boolean);
    const fallback = () => {
      wrap.classList.add('is-generated');
      wrap.replaceChildren(generatedCover(book));
    };
    if (!urls.length) { fallback(); return wrap; }
    let i = 0;
    const img = h('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    img.addEventListener('error', () => {
      i += 1;
      if (i < urls.length) img.src = urls[i];
      else fallback();
    });
    img.addEventListener('load', () => {
      if (img.naturalWidth < 30 || img.naturalHeight < 30) {
        img.dispatchEvent(new Event('error'));
        return;
      }
      wrap.classList.add('is-loaded');
      if (i > 0 && book.id && S().books[book.id]) rememberCover(book.id, urls[i]);
    });
    img.src = urls[0];
    wrap.append(img);
    return wrap;
  }

  // çalışan kapak adresini başa al (bir dahaki açılışta doğrudan o yüklensin)
  function rememberCover(id, url) {
    store.commit((s) => {
      const b = s.books[id];
      if (b && b.covers[0] !== url) b.covers = [url].concat(b.covers.filter((u) => u !== url));
    }, { quiet: true });
  }

  const coverSig = (b) => [b.id, b.title, b.author, (b.covers || [])[0] || ''].join('|');

  /** Kapak değişmediyse eski elemanı koru (resim tekrar yüklenip titremesin). */
  function setCover(container, book, extraClass) {
    const sig = book ? coverSig(book) : '';
    if (container.dataset.sig === sig) return;
    container.dataset.sig = sig;
    container.replaceChildren(book ? coverEl(book, extraClass) : '');
  }

  /* =========================================================
   * Bildirimler, efektler
   * ======================================================= */

  const toastsEl = $('#toasts');
  const fxLayer = $('#fxLayer');

  let dismissUndoToast = null;

  function toast(message, opts) {
    const o = opts || {};
    // aynı anda tek bir "Geri al" olsun: eskisine basmak sonraki işlemleri de geri alırdı
    if (o.action && dismissUndoToast) { dismissUndoToast(); dismissUndoToast = null; }
    const el = h('div', { class: 'toast' + (o.kind ? ' toast-' + o.kind : ''), role: o.kind === 'error' ? 'alert' : 'status' },
      h('span', { class: 'toast-msg' }, message));
    let timer;
    const dismiss = () => {
      clearTimeout(timer);
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 250);
    };
    if (o.action) {
      el.append(h('button', {
        type: 'button', class: 'toast-act',
        onclick: () => { dismiss(); o.onAction(); },
      }, o.action === 'Geri al' ? icon('undo') : null, o.action));
    }
    el.append(h('button', { type: 'button', class: 'toast-x', 'aria-label': 'Kapat', onclick: dismiss }, icon('x')));
    const host = openDialog() || toastsEl;
    if (host !== toastsEl) {
      let local = host.querySelector('.toasts-local');
      if (!local) { local = h('div', { class: 'toasts toasts-local' }); host.append(local); }
      local.append(el);
    } else {
      toastsEl.append(el);
      while (toastsEl.children.length > 3) toastsEl.firstElementChild.remove();
    }
    timer = setTimeout(dismiss, o.timeout || (o.action ? 6000 : 3600));
    if (o.action) dismissUndoToast = dismiss;
    return dismiss;
  }

  function floatXp(amount) {
    if (!amount) return;
    const chip = $('#profileBtn');
    const r = chip.getBoundingClientRect();
    const el = h('div', { class: 'xp-float' + (amount < 0 ? ' is-neg' : ''), style: `left:${Math.round(r.right - 70)}px;top:${Math.round(r.bottom - 4)}px` },
      `${amount > 0 ? '+' : '−'}${nf(Math.abs(amount))} XP`);
    fxLayer.append(el);
    chip.classList.remove('is-pop');
    void chip.offsetWidth;
    chip.classList.add('is-pop');
    setTimeout(() => el.remove(), 1700);
  }

  function confetti(host) {
    if (reduceMotion) return;
    const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    const colors = ['#f0b53c', '#c0473d', '#3c8d6a', '#f6efe4', '#5d8fd6', '#e98a5f'];
    for (let i = 0; i < 70; i++) {
      const c = colors[i % colors.length];
      layer.append(h('i', {
        style: `--x:${Math.random() * 100}vw;--d:${(Math.random() * 1.4 + 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--delay:${(Math.random() * 0.4).toFixed(2)}s;background:${c}`,
      }));
    }
    (host || openDialog() || fxLayer).append(layer);
    setTimeout(() => layer.remove(), 3600);
  }

  /** Bir elemanın kopyasını hedefe uçurur (BUY animasyonu). */
  function flyTo(sourceEl, targetEl) {
    if (reduceMotion || !sourceEl || !targetEl) return Promise.resolve();
    const a = sourceEl.getBoundingClientRect();
    const b = targetEl.getBoundingClientRect();
    const ghost = sourceEl.cloneNode(true);
    ghost.classList.add('fly-ghost');
    Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    fxLayer.append(ghost);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        ghost.style.transform = `translate(${dx}px, ${dy}px) scale(.18) rotate(-20deg)`;
        ghost.style.opacity = '.3';
      });
      setTimeout(() => { ghost.remove(); resolve(); }, 620);
    });
  }

  /* =========================================================
   * Diyaloglar
   * ======================================================= */

  let modalSeq = 0;

  function openModal(opts) {
    const id = 'm' + (++modalSeq);
    const dlg = h('dialog', { class: 'sheet' + (opts.className ? ' ' + opts.className : ''), 'aria-labelledby': id + 't' });
    const inner = h('div', { class: 'sheet-inner' });
    const head = h('div', { class: 'sheet-head' },
      h('h2', { id: id + 't' }, opts.title),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Kapat', onclick: () => close() }, icon('x')));
    const body = h('div', { class: 'sheet-body' });
    if (opts.body) body.append(opts.body);
    inner.append(head, body);
    let foot = null;
    if (opts.footer) { foot = h('div', { class: 'sheet-foot' }, opts.footer); inner.append(foot); }
    dlg.append(inner);
    document.body.append(dlg);

    let closed = false;
    function close(value) {
      if (closed) return;
      closed = true;
      dlg.classList.add('is-closing');
      setTimeout(() => { if (dlg.open) dlg.close(); dlg.remove(); if (opts.onClose) opts.onClose(value); }, reduceMotion ? 0 : 180);
    }
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    dlg.showModal();
    if (opts.focus) {
      const f = typeof opts.focus === 'string' ? $(opts.focus, dlg) : opts.focus;
      if (f) setTimeout(() => f.focus(), 30);
    }
    return { dlg, body, foot, close };
  }

  function confirmBox(o) {
    return new Promise((resolve) => {
      let answer = false;
      const m = openModal({
        title: o.title,
        className: 'sheet-small',
        body: h('p', { class: 'confirm-text' }, o.text),
        footer: [
          h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => m.close() }, o.cancel || 'Vazgeç'),
          h('button', { type: 'button', class: 'btn ' + (o.danger ? 'btn-danger' : 'btn-primary'), onclick: () => { answer = true; m.close(); } }, o.ok || 'Tamam'),
        ],
        onClose: () => resolve(answer),
      });
    });
  }

  /** Sayı sorar. Sonuç: sayı ya da '' (Kaydet), null (ikinci düğme), undefined (pencere kapatıldı). */
  function askNumber(o) {
    return new Promise((resolve) => {
      let value;
      const input = h('input', {
        type: 'number', inputmode: o.decimal ? 'decimal' : 'numeric', min: '0', step: o.decimal ? '0.01' : '1',
        id: 'askNumberInput', value: o.value != null ? o.value : '', placeholder: o.placeholder || '',
      });
      const form = h('form', {
        class: 'ask-form',
        onsubmit: (e) => {
          e.preventDefault();
          value = input.value === '' ? '' : Number(input.value);
          m.close();
        },
      }, o.text ? h('p', { class: 'confirm-text' }, o.text) : null,
      h('div', { class: 'field' }, h('label', { for: 'askNumberInput' }, o.label), input));
      const m = openModal({
        title: o.title,
        className: 'sheet-small',
        body: form,
        footer: [
          h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => { value = null; m.close(); } }, o.skip || 'Vazgeç'),
          h('button', { type: 'button', class: 'btn btn-primary', onclick: () => form.requestSubmit() }, o.ok || 'Kaydet'),
        ],
        focus: input,
        onClose: () => resolve(value),
      });
    });
  }

  /* =========================================================
   * İşlem sarmalayıcı: XP kazancı ve seviye atlama geri bildirimi
   * ======================================================= */

  let pendingLevel = 0;

  function act(mutator, opts) {
    const o = opts || {};
    const beforeXp = Core.totalXp(S());
    const beforeLevel = Core.levelInfo(beforeXp).level;
    const snap = store.snapshot();
    let result;
    try {
      result = store.commit(mutator);
    } catch (e) {
      store.restore(snap);
      toast(e.message || 'Bir şeyler ters gitti', { kind: 'error' });
      return { error: e };
    }
    const afterXp = Core.totalXp(S());
    const gained = afterXp - beforeXp;
    if (gained && !o.silentXp) floatXp(gained);
    const afterLevel = Core.levelInfo(afterXp).level;
    if (afterLevel > beforeLevel) {
      pendingLevel = Math.max(pendingLevel, afterLevel);
      if (!o.deferLevelUp) setTimeout(flushLevelUp, 650);
    }
    return { result, snap, gained };
  }

  function flushLevelUp() {
    if (!pendingLevel) return;
    const open = openDialog();
    if (open) {
      open.addEventListener('close', () => setTimeout(flushLevelUp, 200), { once: true });
      return;
    }
    const level = pendingLevel;
    pendingLevel = 0;
    showLevelUp(level);
  }

  function showLevelUp(level) {
    const need = Core.xpForLevel(level);
    const m = openModal({
      title: 'Seviye atladın!',
      className: 'sheet-small sheet-level',
      body: h('div', { class: 'levelup' },
        h('div', { class: 'levelup-badge' }, h('span', {}, 'Seviye'), h('strong', {}, String(level))),
        h('p', {}, `Tebrikler ${S().profile.name || 'okur'}! Artık Seviye ${level} okursun.`),
        h('p', { class: 'muted' }, `Bir sonraki seviye için ${nf(need)} XP topla.`)),
      footer: h('button', { type: 'button', class: 'btn btn-primary', onclick: () => m.close() }, 'Devam'),
    });
    confetti(m.dlg);
  }

  /* =========================================================
   * Sekmeler
   * ======================================================= */

  const TABS = ['bookshelf', 'home', 'wishlist'];
  let currentTab = 'home';
  const track = $('#track');

  function setTab(name) {
    if (!TABS.includes(name)) name = 'home';
    currentTab = name;
    const i = TABS.indexOf(name);
    track.style.setProperty('--i', i);
    for (const t of TABS) {
      const btn = $('#tab-' + t);
      const on = t === name;
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
      const view = $('#view-' + t);
      view.inert = !on;
      view.classList.toggle('is-active', on);
    }
    document.body.dataset.tab = name;
    if (location.hash !== '#' + name) {
      try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// vb. */ }
    }
  }

  /* =========================================================
   * Profil ve seviye (sol üst)
   * ======================================================= */

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'K';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase('tr');
  }

  function avatarContent(profile) {
    if (profile.avatar) return h('img', { src: profile.avatar, alt: '' });
    return h('span', {}, initials(profile.name));
  }

  function renderProfile() {
    const s = S();
    const L = Core.levelInfo(Core.totalXp(s));
    const av = $('#avatar');
    av.style.background = s.profile.color;
    av.replaceChildren(avatarContent(s.profile));
    $('#profileName').textContent = s.profile.name || 'Okur';
    $('#levelBadge').textContent = `Seviye ${L.level}`;
    $('#xpFill').style.width = `${(L.progress * 100).toFixed(1)}%`;
    $('#xpText').textContent = `${nf(L.xpIntoLevel)} / ${nf(L.xpForNext)} XP`;
    $('#profileBtn').setAttribute('aria-label', `Profil: ${s.profile.name || 'Okur'}, Seviye ${L.level}, ${L.xpIntoLevel} / ${L.xpForNext} XP`);
  }

  /* =========================================================
   * Bookshelf (sol sekme)
   * ======================================================= */

  let shelfFilter = 'all';
  const shelfCache = new Map();

  /** Sırt görünümü: kalınlık sayfa sayısından, boy ve süs kitaptan kitaba biraz değişir. */
  function spineLook(b) {
    const n = hashNum(b.title + '|' + b.author);
    const pages = b.pageCount > 0 ? b.pageCount : 220;
    const t = Math.min(0.44, 0.1 + pages * 0.00036);   // kalınlık / boy (100 sayfa ≈ ince, 900+ sayfa ≈ kalın)
    const hf = 0.86 + (n % 15) / 100;                     // boy: rafın %86–100'ü
    // yazı boyutu (raf yüksekliğine oranla): başlık sırta sığsın; kalın kitapta iki-üç satıra bölünebilir,
    // yazar sığmıyorsa hiç yazılmaz (yarım kesik yazı yerine)
    const title = String(b.title).trim();
    const words = title.split(/\s+/).length;
    const maxLines = Math.min(words, t > 0.34 ? 3 : t > 0.19 ? 2 : 1);
    const H = hf * 0.74;
    const name = shortAuthor(b.author);
    let pick = null;
    for (const withAuthor of name ? [true, false] : [false]) {
      const afs = withAuthor ? Math.min(t * 0.26, H * 0.36 / (name.length * 0.76)) : 0;
      if (withAuthor && afs < 0.05) continue;
      for (let lines = 1; lines <= maxLines; lines += 1) {
        const fs = Math.min(t * 0.44 / lines, H * (withAuthor ? 0.62 : 1) / (longestLine(title, lines) * 0.64));
        const c = { fs, afs, lines, author: withAuthor ? name : '' };
        if (fs >= 0.072) { pick = c; break; }
        if (!pick || fs > pick.fs + 0.004) pick = c;
      }
      if (pick && pick.fs >= 0.072) break;
    }
    const { fs, afs, lines, author } = pick;
    return { t: t.toFixed(3), hf: hf.toFixed(2), hue: n % 360, deco: (n >> 5) % 3, fs: fs.toFixed(4), afs: afs.toFixed(4), lines, author };
  }

  function longestLine(title, lines) {
    if (lines <= 1) return title.length;
    const target = title.length / lines;
    const out = [];
    let cur = '';
    for (const w of title.split(/\s+/)) {
      if (cur && cur.length + 1 + w.length > target * 1.15 && out.length < lines - 1) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    out.push(cur);
    return Math.max(...out.map((x) => x.length));
  }

  function shortAuthor(a) {
    const parts = String(a || '').split(',')[0].trim().split(/\s+/);
    return parts[parts.length - 1] || '';
  }

  function shelfSlot(b) {
    const pct = Core.progressOf(b);
    const sig = [coverSig(b), b.finished, b.currentPage, b.pageCount, b.title, b.author].join('|');
    const cached = shelfCache.get(b.id);
    if (cached && cached.sig === sig) return cached.el;

    const status = Core.shelfStatus(b);
    const look = spineLook(b);
    const label = status === 'read' ? 'okundu' : status === 'ongoing' ? `devam ediyor, yüzde ${pct} okundu` : 'okunmadı';
    const pagesText = b.pageCount > 0 ? `, ${b.pageCount} sayfa` : '';
    const bookBtn = h('button', {
      type: 'button', class: `shelf-book spine deco-${look.deco} is-${status}${look.lines > 1 ? ' is-2line' : ''}`, 'data-id': b.id,
      style: `--t:${look.t};--hf:${look.hf};--h:${look.hue};--fs:${look.fs};--afs:${look.afs}`,
      title: b.title + (b.author ? ' — ' + b.author : '') + (b.pageCount > 0 ? ` (${b.pageCount} sayfa)` : ''),
      'aria-label': `${b.title}${b.author ? ', ' + b.author : ''}${pagesText}, ${label}. Ayrıntılar için dokun; okumak için basılı tutup berjere sürükle.`,
      onclick: () => openBook(b.id),
    },
    coverEl(b, 'spine-cover'),
    h('span', { class: 'spine-text', 'aria-hidden': 'true' },
      h('span', { class: 'spine-title' }, b.title),
      look.author ? h('span', { class: 'spine-author' }, look.author) : null),
    status === 'read' ? h('span', { class: 'spine-mark is-read', 'aria-hidden': 'true' }, icon('check')) : null,
    status === 'ongoing' ? h('span', { class: 'spine-mark is-ongoing', 'aria-hidden': 'true' }) : null,
    status === 'ongoing' && pct > 0 ? h('span', { class: 'spine-progress', 'aria-hidden': 'true' }, h('span', { style: `height:${pct}%` })) : null);

    const el = h('div', { class: 'shelf-slot', 'data-id': b.id }, bookBtn);
    shelfCache.set(b.id, { sig, el });
    return el;
  }

  /** Raftan alınan kitap: sırtı görünürken önüne döner, kalınlığı yandan görünür. */
  function bookGhost(item) {
    const r = item.getBoundingClientRect();
    const H = r.height, W = Math.round(H * 2 / 3), D = r.width;
    const front = item.querySelector('.cover').cloneNode(true);
    front.classList.remove('spine-cover');
    const spine = item.cloneNode(true);
    spine.removeAttribute('id');
    spine.className = item.className.replace(/\bis-(lifted|pressing)\b/g, '') + ' b3-spine';
    for (const x of spine.querySelectorAll('.spine-mark, .spine-progress')) x.remove();
    const el = h('div', { class: 'book3d-wrap', style: `--bw:${W}px;--bh:${H}px;--bd:${D}px` },
      h('div', { class: 'book3d' },
        h('div', { class: 'b3-face b3-front' }, front),
        spine,
        h('div', { class: 'b3-face b3-pages b3-right' }),
        h('div', { class: 'b3-face b3-pages b3-top' }),
        h('div', { class: 'b3-face b3-pages b3-bottom' })));
    return { el, rect: { left: r.left + r.width / 2 - W / 2, top: r.top, width: W, height: H } };
  }

  function renderShelf() {
    const s = S();
    const all = s.shelf.map((id) => s.books[id]).filter(Boolean);
    const count = { read: 0, ongoing: 0, unread: 0 };
    for (const b of all) count[Core.shelfStatus(b)] += 1;
    const list = all.filter((b) => shelfFilter === 'all' || Core.shelfStatus(b) === shelfFilter);
    const current = s.currentId ? s.books[s.currentId] : null;

    const parts = [`${all.length + (current ? 1 : 0)} kitap`, `${count.read} okundu`];
    if (count.ongoing) parts.push(`${count.ongoing} devam ediyor`);
    parts.push(`${count.unread} okunmadı`);
    $('#shelfStats').textContent = parts.join(' · ') + (current ? ' · 1 berjerde' : '');

    const slots = list.map(shelfSlot);
    if (shelfFilter === 'all') {
      slots.push(h('div', { class: 'shelf-slot shelf-slot-add' },
        h('button', { type: 'button', class: 'add-book-btn', onclick: () => openSearch({ target: 'shelf' }) },
          icon('plus'), h('span', {}, 'Kitap ekle'))));
    }
    const grid = $('#shelfGrid');
    grid.replaceChildren(...slots);
    for (const id of Array.from(shelfCache.keys())) if (!s.books[id] || !s.shelf.includes(id)) shelfCache.delete(id);

    let hint = '';
    if (!all.length && !current) hint = 'Kitaplığın şimdilik boş. "Kitap ekle" ile sahip olduğun kitapları ekleyebilir ya da Wishlist\'teki kitapları BUY ile buraya taşıyabilirsin.';
    else if (!list.length) {
      hint = {
        read: 'Henüz okundu olarak işaretlenmiş kitap yok.',
        ongoing: 'Yarım bıraktığın kitap yok. Berjerdeki kitap Ana Sayfa\'da.',
        unread: 'Hiç başlanmamış kitap kalmadı. Harika!',
      }[shelfFilter];
    } else hint = 'İpucu: Kitapların kalınlığı sayfa sayısını gösterir. Yeşil işaret okunanları, sarı kurdele yarım kalanları gösterir. Bir kitaba dokunup okundu / okunmadı yapabilir, basılı tutup berjere sürükleyebilirsin.';
    $('#shelfHint').textContent = hint;

    setCover($('#dockSeatBook'), current);
    $('#dropChair').classList.toggle('is-occupied', !!current);
    $('#dockHint').replaceChildren(
      current ? h('span', {}, 'Şu an okunuyor: ', h('strong', {}, current.title)) : h('span', {}, 'Berjer boş.'),
      h('br'),
      matchMedia('(pointer: coarse)').matches
        ? 'Kitaba basılı tut ve berjere sürükle.'
        : 'Bir kitabı tutup berjere sürükle.');
  }

  /* =========================================================
   * Ana Sayfa (orta sekme)
   * ======================================================= */

  function renderMiniBookcase() {
    const s = S();
    const ids = s.shelf.slice(0, 30);
    const shelves = [[], [], []];
    // gerçek kitaplar önce; raf az doluysa sönük "dolgu" sırtlarla tamamla
    const source = ids.slice();
    for (let i = 0; source.length < 21; i++) source.push('~' + i);
    source.forEach((id, i) => shelves[i % 3].push(id));
    const el = $('#miniBookcase');
    if (!el) return; // oda artık çizim; mini kitaplık resmin içinde
    const sig = source.join(',');
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;
    el.replaceChildren(...shelves.map((row) => h('div', { class: 'mini-shelf' }, row.map((id) => {
      const b = s.books[id];
      const n = hashNum(b ? b.title : 'dolgu' + id);
      const hue = b ? n % 360 : [18, 32, 140, 200, 350][n % 5];
      const sat = b ? (b.finished ? 38 : 48) : 22;
      return h('i', { style: `--h:${hue};--sat:${sat}%;--w:${7 + (n % 6)}px;--ht:${72 + (n % 26)}%` });
    }))));
  }

  function renderHome() {
    const s = S();
    const b = s.currentId ? s.books[s.currentId] : null;
    setCover($('#homeSeatBook'), b);
    $('#homeChair').classList.toggle('is-occupied', !!b);
    renderMiniBookcase();
    const card = $('#readingCard');
    const sig = b ? JSON.stringify([b.id, b.title, b.author, b.genre, b.description, b.descriptionSource, b.pageCount, b.currentPage, b.finished, b.covers[0], b.year]) : 'empty:' + s.shelf.length;
    if (card.dataset.sig === sig) return;
    card.dataset.sig = sig;
    card.replaceChildren(...(b ? readingCard(b) : emptyCard()));
  }

  function emptyCard() {
    const s = S();
    return [
      h('div', { class: 'empty' },
        h('h1', { class: 'rc-title' }, 'Berjer seni bekliyor'),
        h('p', {}, 'Şu an okuduğun bir kitap yok. Bookshelf\'ten bir kitabı tutup arkadaki berjere sürükle; kitap burada "okunuyor" olarak görünsün.'),
        s.shelf.length ? null : h('p', { class: 'muted' }, 'Kitaplığın da boş: Wishlist\'e okumak istediğin kitapları ekleyip BUY\'a basabilir ya da Bookshelf\'ten doğrudan kitap ekleyebilirsin.'),
        h('div', { class: 'rc-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: () => setTab('bookshelf') }, icon('shelf'), 'Bookshelf\'e git'),
          s.shelf.length ? null : h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => setTab('wishlist') }, icon('store'), 'Wishlist\'e git'))),
    ];
  }

  function readingCard(b) {
    const out = [];
    out.push(h('div', { class: 'rc-tags' },
      h('span', { class: 'pill pill-reading' }, h('span', { class: 'pulse' }), 'Okunuyor'),
      b.genre ? h('span', { class: 'pill pill-genre' }, b.genre) : null,
      b.finished ? h('span', { class: 'pill pill-muted' }, 'Daha önce bitirdin') : null));
    out.push(h('h1', { class: 'rc-title' }, b.title));
    if (b.author) out.push(h('p', { class: 'rc-author' }, b.author));

    if (b.pageCount) {
      const pct = Core.progressOf(b);
      const left = b.pageCount - b.currentPage;
      out.push(h('div', { class: 'rc-progress' },
        h('div', { class: 'rc-progress-top' },
          h('span', { class: 'rc-pct' }, `%${pct}`),
          h('span', { class: 'rc-pages' }, `${nf(b.currentPage)} / ${nf(b.pageCount)} sayfa`)),
        h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Okuma ilerlemesi', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
          h('span', { class: 'bar-fill', style: `width:${pct}%` })),
        h('p', { class: 'rc-left' }, left > 0 ? `Bitirmene ${nf(left)} sayfa kaldı · her sayfa 1 XP, bitirince +${Core.FINISH_BONUS} XP` : '')));
      out.push(pageForm(b));
    } else {
      out.push(pageCountForm(b));
    }

    const meta = [];
    if (b.pageCount) meta.push(`${nf(b.pageCount)} sayfa`);
    if (b.year) meta.push(`${b.year} basımı`);
    if (b.startedAt) meta.push(`Başlangıç: ${fmtDate(b.startedAt)}`);

    out.push(h('section', { class: 'rc-desc' },
      h('h3', {}, 'Arka kapak'),
      descriptionEl(b.description, 'Bu kitap için özet yok. "Düzenle"den ekleyebilir ya da internetten bulabilirsin.', b),
      meta.length ? h('p', { class: 'rc-meta' }, meta.join(' · ')) : null));

    out.push(h('div', { class: 'rc-actions' },
      b.pageCount ? h('button', { type: 'button', class: 'btn btn-gold', onclick: () => finishCurrent() }, icon('flag'), 'Bitirdim') : null,
      h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => putBackCurrent() }, icon('shelf'), 'Kitaplığa geri koy'),
      h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => openEdit(b.id) }, icon('edit'), 'Düzenle')));
    return out;
  }

  const DESC_NOTE = {
    wikipedia: 'Kaynak: Vikipedi',
    translation: 'Bu özet İngilizceden otomatik çevrildi.',
  };

  /** Özet metni. book verilirse özet Türkçe değilken "Türkçe özet bul" düğmesi de çıkar. */
  function descriptionEl(text, emptyText, book) {
    const wrap = h('div', { class: 'desc-wrap' });
    if (!text) {
      wrap.append(h('p', { class: 'desc muted' }, emptyText));
    } else {
      const p = h('p', { class: 'desc is-clamped' }, text);
      wrap.append(p);
      if (text.length > 280) {
        const more = h('button', {
          type: 'button', class: 'link-btn', 'aria-expanded': 'false',
          onclick: () => {
            const open = p.classList.toggle('is-clamped') === false;
            more.textContent = open ? 'Daha az göster' : 'Devamını oku';
            more.setAttribute('aria-expanded', String(open));
          },
        }, 'Devamını oku');
        wrap.append(more);
      } else {
        p.classList.remove('is-clamped');
      }
      const note = book && DESC_NOTE[book.descriptionSource];
      if (note) wrap.append(h('p', { class: 'desc-note' }, note));
    }
    if (book && book.id && (!text || !BookApi.isTurkish(text))) wrap.append(turkishButton(book.id, wrap, emptyText, !!text));
    return wrap;
  }

  /** Kitaptaki yabancı dildeki (ya da boş) özeti Türkçesiyle değiştirir; türü de Türkçe yapar. */
  function turkishButton(id, wrap, emptyText, hasText) {
    const label = hasText ? 'Türkçe özet bul' : 'İnternetten Türkçe özet bul';
    const btn = h('button', { type: 'button', class: 'btn btn-ghost-dark btn-small tr-btn' }, icon('search'), label);
    btn.addEventListener('click', async () => {
      const b = S().books[id];
      if (!b) return;
      btn.disabled = true;
      btn.replaceChildren(h('span', { class: 'spinner spinner-small' }), 'Türkçe özet aranıyor…');
      let r = null;
      try { r = await BookApi.turkish(b, { googleApiKey: googleKey() }); } catch (e) { r = null; }
      const cur = S().books[id];
      if (!cur) return;
      const patch = {};
      if (r && r.description) { patch.description = r.description; patch.descriptionSource = r.descriptionSource; }
      if (r && r.genre !== cur.genre && (!BookApi.isTurkishGenre(cur.genre) || (cur.genre === 'Roman' && r.genre))) patch.genre = r.genre;
      if (!Object.keys(patch).length) {
        btn.disabled = false;
        btn.replaceChildren(icon('search'), label);
        toast('Bu kitap için Türkçe özet bulunamadı. "Düzenle"den kendin yazabilirsin.');
        return;
      }
      const { snap, error } = act((s) => Core.updateBook(s, id, patch), { silentXp: true });
      if (error) return;
      if (wrap.isConnected) wrap.replaceWith(descriptionEl(patch.description || cur.description, emptyText, S().books[id]));
      const msg = !patch.description ? 'Türkçe özet bulunamadı; türü Türkçeleştirildi.'
        : patch.descriptionSource === 'translation' ? 'Özet Türkçeye çevrildi.' : 'Türkçe özet eklendi.';
      toast(msg, { action: 'Geri al', onAction: () => store.restore(snap) });
    });
    return btn;
  }

  function pageForm(b) {
    const input = h('input', {
      type: 'number', id: 'pageInput', inputmode: 'numeric', min: '0', max: String(b.pageCount),
      value: String(b.currentPage), 'aria-describedby': 'pageHelp',
    });
    const save = h('button', { type: 'submit', class: 'btn btn-primary', disabled: true }, icon('check'), 'Kaydet');
    const sync = () => {
      const v = Number(input.value);
      const changed = input.value !== '' && Number.isFinite(v) && Math.round(v) !== b.currentPage;
      save.disabled = !changed;
      save.classList.toggle('is-ready', changed);
    };
    const bump = (n) => {
      const base = input.value === '' ? b.currentPage : Number(input.value);
      input.value = String(Math.min(b.pageCount, Math.max(0, Math.round(base + n))));
      sync();
    };
    input.addEventListener('input', sync);
    const form = h('form', {
      class: 'page-form',
      onsubmit: (e) => {
        e.preventDefault();
        if (save.disabled) return;
        commitPage(Number(input.value));
      },
    },
    h('label', { for: 'pageInput' }, 'Kaldığın sayfa'),
    h('div', { class: 'page-row' },
      h('div', { class: 'stepper' },
        h('button', { type: 'button', class: 'step', 'aria-label': 'Bir sayfa geri', onclick: () => bump(-1) }, icon('minus')),
        input,
        h('button', { type: 'button', class: 'step', 'aria-label': 'Bir sayfa ileri', onclick: () => bump(1) }, icon('plus'))),
      save),
    h('div', { class: 'quick' },
      [5, 10, 25, 50].map((n) => h('button', { type: 'button', class: 'chip chip-quick', onclick: () => bump(n) }, `+${n}`))),
    h('p', { class: 'help', id: 'pageHelp' }, `0 ile ${nf(b.pageCount)} arasında bir sayfa gir.`));
    return form;
  }

  function pageCountForm(b) {
    const input = h('input', { type: 'number', id: 'pageCountInput', inputmode: 'numeric', min: '1', max: String(Core.MAX_PAGES), placeholder: 'ör. 320' });
    return h('form', {
      class: 'page-form page-form-count',
      onsubmit: (e) => {
        e.preventDefault();
        const n = Math.round(Number(input.value));
        if (!n || n < 1) { input.focus(); return; }
        act((s) => Core.updateBook(s, b.id, { pageCount: n }));
      },
    },
    h('label', { for: 'pageCountInput' }, 'Bu kitap kaç sayfa?'),
    h('p', { class: 'help' }, 'İlerlemeyi hesaplayabilmek için kitabın sayfa sayısını gir.'),
    h('div', { class: 'page-row' }, input, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Kaydet')));
  }

  function commitPage(page) {
    const s = S();
    const b = s.books[s.currentId];
    if (!b) return;
    const p = Math.min(b.pageCount, Math.max(0, Math.round(page)));
    if (!Number.isFinite(p) || p === b.currentPage) return;
    const { result, error } = act((st) => Core.setCurrentPage(st, p), { deferLevelUp: true });
    if (error) return;
    if (result.completed) {
      celebrateFinish(result.book, result.firstTime);
    } else {
      setTimeout(flushLevelUp, 650);
      if (p < b.currentPage) toast(`Kaldığın sayfa ${nf(p)} olarak düzeltildi.`);
    }
  }

  async function finishCurrent() {
    const s = S();
    const b = s.books[s.currentId];
    if (!b || !b.pageCount) return;
    const ok = await confirmBox({
      title: 'Kitabı bitirdin mi?',
      text: `“${b.title}” son sayfasına kadar okundu olarak işaretlenecek ve kitaplığına “Okundu” olarak kalkacak.`,
      ok: 'Evet, bitirdim',
    });
    if (ok) commitPage(b.pageCount);
  }

  function celebrateFinish(book, firstTime) {
    const m = openModal({
      title: 'Kitabı bitirdin!',
      className: 'sheet-small sheet-finish',
      body: h('div', { class: 'finish' },
        h('div', { class: 'finish-cover' }, coverEl(book)),
        h('p', { class: 'finish-title' }, book.title),
        firstTime
          ? h('p', { class: 'finish-bonus' }, icon('star'), `+${Core.FINISH_BONUS} XP bitirme bonusu`)
          : h('p', { class: 'finish-bonus is-muted' }, 'Yeniden okumayı tamamladın. (Bonus her kitap için bir kez verilir.)'),
        h('p', { class: 'muted' }, 'Kitap kitaplığına “Okundu” olarak yerleşti. Sıradaki kitabını berjere sürükle!')),
      footer: [
        h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => m.close() }, 'Kapat'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => { m.close(); setTab('bookshelf'); } }, 'Bookshelf\'e git'),
      ],
      onClose: () => setTimeout(flushLevelUp, 250),
    });
    confetti(m.dlg);
  }

  function putBackCurrent() {
    const s = S();
    const b = s.books[s.currentId];
    if (!b) return;
    const { snap, error } = act((st) => Core.returnCurrentToShelf(st));
    if (error) return;
    toast(`“${b.title}” kitaplığa döndü${Core.progressOf(b) ? ` (%${Core.progressOf(b)})` : ''}.`, { action: 'Geri al', onAction: () => store.restore(snap) });
  }

  /* =========================================================
   * Okumaya başlama (berjere bırakma)
   * ======================================================= */

  function startReading(id) {
    const s = S();
    const b = s.books[id];
    if (!b) return;
    const prev = s.currentId ? s.books[s.currentId] : null;
    if (prev && prev.id === id) { setTab('home'); return; }
    const { result, snap, error } = act((st) => Core.startReading(st, id));
    if (error) return;

    for (const c of [$('#dropChair'), $('#homeChair')]) {
      c.classList.remove('is-bounce');
      void c.offsetWidth;
      c.classList.add('is-bounce');
    }
    let msg = `“${b.title}” berjere yerleşti, artık okunuyor.`;
    if (result.restarted) msg += ' Baştan başlıyorsun.';
    if (prev) msg += ` “${prev.title}” kitaplığa döndü${Core.progressOf(prev) ? ` (%${Core.progressOf(prev)})` : ''}.`;
    toast(msg, { action: 'Geri al', onAction: () => store.restore(snap) });
    if (currentTab === 'bookshelf') setTimeout(() => setTab('home'), reduceMotion ? 0 : 750);
  }

  async function toggleRead(id) {
    const b = S().books[id];
    if (!b) return;
    const toRead = !b.finished;
    if (toRead && !b.pageCount) {
      const n = await askNumber({
        title: 'Kaç sayfaydı?',
        text: `“${b.title}” için sayfa sayısını girersen okuduğun sayfaların XP'sini de kazanırsın.`,
        label: 'Sayfa sayısı', ok: 'Kaydet ve işaretle', skip: 'Sayfasız işaretle', placeholder: 'ör. 280',
      });
      if (n === undefined) return; // pencere kapatıldı: vazgeç
      if (typeof n === 'number' && n > 0) act((s) => Core.updateBook(s, id, { pageCount: n }), { silentXp: true });
    }
    const { snap, error } = act((s) => Core.setRead(s, id, toRead));
    if (error) return;
    if (toRead) {
      toast(`“${b.title}” okundu olarak işaretlendi.`, { action: 'Geri al', onAction: () => store.restore(snap) });
      const slot = $(`.shelf-slot[data-id="${CSS.escape(id)}"]`);
      if (slot) slot.classList.add('is-celebrate');
    } else {
      toast(`“${b.title}” okunmadı olarak işaretlendi.`, { action: 'Geri al', onAction: () => store.restore(snap) });
    }
  }

  /* =========================================================
   * Wishlist / Kitapçı (sağ sekme)
   * ======================================================= */

  const wishCache = new Map();

  function wishItem(b) {
    const sig = [coverSig(b), JSON.stringify(b.price)].join('|');
    const cached = wishCache.get(b.id);
    if (cached && cached.sig === sig) return cached.el;
    const price = fmtPrice(b.price);
    const cover = h('button', {
      type: 'button', class: 'store-book', 'aria-label': `${b.title} ayrıntıları`, onclick: () => openBook(b.id),
    }, coverEl(b));
    const el = h('article', { class: 'store-item', 'data-id': b.id },
      h('div', { class: 'store-stand' },
        cover,
        h('button', {
          type: 'button', class: 'price-tag' + (price ? '' : ' is-empty'),
          'aria-label': price ? `Fiyat ${price}. Değiştirmek için dokun` : 'Fiyat ekle',
          onclick: () => editPrice(b.id),
        }, h('span', { class: 'tag-hole' }), h('span', { class: 'tag-text' }, price || 'Fiyat?')),
        h('button', {
          type: 'button', class: 'store-remove', title: 'Listeden kaldır', 'aria-label': `${b.title}: listeden kaldır`,
          onclick: () => removeWish(b.id),
        }, icon('x'))),
      h('div', { class: 'store-under' },
        h('div', { class: 'store-caption' },
          h('strong', {}, b.title),
          b.author ? h('span', {}, b.author) : null),
        h('button', {
          type: 'button', class: 'btn-buy', 'aria-label': `${b.title} satın al (BUY)`,
          onclick: () => buy(b.id, cover),
        }, icon('cart'), 'BUY')));
    wishCache.set(b.id, { sig, el });
    return el;
  }

  function renderWishlist() {
    const s = S();
    const items = s.wishlist.map((id) => s.books[id]).filter(Boolean);
    const st = Core.stats(s);
    const grid = $('#wishGrid');
    if (!items.length) {
      grid.replaceChildren(h('div', { class: 'store-empty' },
        icon('tag'),
        h('p', {}, 'Raflar boş. Okumak istediğin bir kitabın adını ve yazarını yukarıya yaz; kapağı ve bilgileri bulup fiyat etiketiyle rafa koyalım.')));
    } else {
      grid.replaceChildren(...items.map(wishItem));
    }
    for (const id of Array.from(wishCache.keys())) if (!s.wishlist.includes(id)) wishCache.delete(id);
    $('#wishStats').textContent = items.length
      ? `Rafta ${items.length} kitap` + (st.wishTotal ? ` · Toplam ${fmtPrice({ amount: st.wishTotal, currency: 'TRY' })}` : '')
      : '';
  }

  async function buy(id, coverBtn) {
    const b = S().books[id];
    if (!b) return;
    const item = coverBtn.closest('.store-item');
    if (item) item.classList.add('is-buying');
    await flyTo(coverBtn.querySelector('.cover'), $('#tab-bookshelf'));
    const { snap, error } = act((s) => Core.buyBook(s, id));
    if (error) { if (item) item.classList.remove('is-buying'); return; }
    const tab = $('#tab-bookshelf');
    tab.classList.remove('is-bump'); void tab.offsetWidth; tab.classList.add('is-bump');
    toast(`“${b.title}” satın alındı ve kitaplığına kondu.`, { action: 'Geri al', onAction: () => store.restore(snap) });
  }

  function removeWish(id) {
    const b = S().books[id];
    if (!b) return;
    const { snap, error } = act((s) => Core.deleteBook(s, id));
    if (error) return;
    toast(`“${b.title}” raftan kaldırıldı.`, { action: 'Geri al', onAction: () => store.restore(snap) });
  }

  async function editPrice(id) {
    const b = S().books[id];
    if (!b) return;
    const v = await askNumber({
      title: 'Fiyat etiketi', label: 'Fiyat (₺)', decimal: true, value: b.price ? b.price.amount : '',
      placeholder: 'ör. 185', text: `“${b.title}” için fiyat. Boş bırakırsan etiket “Fiyat?” olur.`,
    });
    if (v == null) return;
    act((s) => Core.updateBook(s, id, { price: v === '' ? null : { amount: v, currency: 'TRY' } }));
  }

  /* =========================================================
   * Kitap ayrıntıları
   * ======================================================= */

  function openBook(id) {
    const s = S();
    const b = s.books[id];
    if (!b) return;
    const where = Core.locationOf(s, id);
    const pct = Core.progressOf(b);
    const shelfSt = Core.shelfStatus(b);
    const status = where === 'reading' ? 'Okunuyor' : where === 'wishlist' ? 'Okumak istiyorum' : shelfSt === 'read' ? 'Okundu' : shelfSt === 'ongoing' ? 'Devam ediyor' : 'Okunmadı';

    const body = h('div', { class: 'detail' },
      h('div', { class: 'detail-top' },
        h('div', { class: 'detail-cover' }, coverEl(b)),
        h('div', { class: 'detail-info' },
          h('p', { class: 'detail-title' }, b.title),
          b.author ? h('p', { class: 'detail-author' }, b.author) : null,
          h('div', { class: 'rc-tags' },
            h('span', { class: 'pill ' + (where === 'reading' ? 'pill-reading' : b.finished ? 'pill-read' : where === 'wishlist' ? 'pill-wish' : 'pill-muted') }, status),
            b.genre ? h('span', { class: 'pill pill-genre' }, b.genre) : null),
          h('p', { class: 'rc-meta' }, [
            b.pageCount ? `${nf(b.pageCount)} sayfa` : 'Sayfa sayısı yok',
            b.year ? `${b.year}` : '',
            where === 'wishlist' && b.price ? fmtPrice(b.price) : '',
          ].filter(Boolean).join(' · ')),
          where !== 'wishlist' && b.pageCount && !b.finished && pct > 0
            ? h('div', { class: 'detail-progress' },
              h('div', { class: 'bar bar-small' }, h('span', { class: 'bar-fill', style: `width:${pct}%` })),
              h('span', {}, `%${pct} · ${nf(b.currentPage)}/${nf(b.pageCount)}`))
            : null)),
      h('h3', { class: 'detail-h' }, 'Arka kapak'),
      descriptionEl(b.description, 'Özet eklenmemiş.', b));

    const actions = [];
    let m;
    if (where === 'shelf') {
      actions.push(h('button', { type: 'button', class: 'btn btn-primary', onclick: () => { m.close(); startReading(id); } }, icon('chair'), 'Berjere koy (okumaya başla)'));
      actions.push(h('button', { type: 'button', class: 'btn ' + (b.finished ? 'btn-ghost-dark' : 'btn-gold'), onclick: () => { m.close(); toggleRead(id); } },
        icon('check'), b.finished ? 'Okunmadı olarak işaretle' : 'Okundu olarak işaretle'));
    } else if (where === 'reading') {
      actions.push(h('button', { type: 'button', class: 'btn btn-primary', onclick: () => { m.close(); setTab('home'); } }, icon('chair'), 'Ana Sayfa\'ya git'));
    } else if (where === 'wishlist') {
      actions.push(h('button', { type: 'button', class: 'btn btn-buy-lg', onclick: () => { m.close(); const c = $(`.store-item[data-id="${CSS.escape(id)}"] .store-book`); if (c) buy(id, c); } }, icon('cart'), 'BUY'));
      actions.push(h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => { m.close(); editPrice(id); } }, icon('tag'), 'Fiyat'));
    }
    actions.push(h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => { m.close(); openEdit(id); } }, icon('edit'), 'Düzenle'));
    actions.push(h('button', { type: 'button', class: 'btn btn-ghost-danger', onclick: () => { m.close(); deleteBook(id); } }, icon('trash'), 'Sil'));

    m = openModal({ title: 'Kitap', body, footer: h('div', { class: 'action-grid' }, actions), className: 'sheet-detail' });
  }

  async function deleteBook(id) {
    const b = S().books[id];
    if (!b) return;
    const ok = await confirmBox({
      title: 'Kitap silinsin mi?',
      text: `“${b.title}” uygulamadan silinecek. Bu kitaptan kazandığın XP korunur.`,
      ok: 'Sil', danger: true,
    });
    if (!ok) return;
    const { snap, error } = act((s) => Core.deleteBook(s, id), { silentXp: true });
    if (error) return;
    toast(`“${b.title}” silindi.`, { action: 'Geri al', onAction: () => store.restore(snap) });
  }

  /* =========================================================
   * Kitap arama ve ekleme
   * ======================================================= */

  // Uygulamanın Google Books anahtarı (herkes bunu kullanır; kullanıcıya anahtar sorulmaz).
  // Tarayıcıda çalışan her anahtar gibi görünür durumdadır; Google Cloud'da yalnızca bu siteye ve Books API'ye kısıtlıdır.
  const GOOGLE_BOOKS_KEY = 'AIzaSyBjJNK2oyeDK1HadYvizY2nX3YhIyAGkGM';
  function googleKey() { return GOOGLE_BOOKS_KEY; }

  function sourceLabel(c) {
    if (c.fromLink) {
      if (c.partial) return 'Linkteki baskı · bilgileri sen tamamla';
      return c.approx ? 'Linkteki baskının kapağı · bilgiler başka baskıdan' : 'Linkteki baskı (ISBN ile bulundu)';
    }
    return c.source && c.source.type === 'google' ? 'Google Books' : 'Open Library';
  }

  function candidateRow(c, onPick) {
    const meta = [c.year, c.pageCount ? `${c.pageCount} sayfa` : '', c.genre].filter(Boolean).join(' · ');
    return h('li', {},
      h('button', { type: 'button', class: 'result' + (c.fromLink ? ' result-link' : ''), onclick: (e) => onPick(c, e.currentTarget) },
        h('div', { class: 'result-cover' }, coverEl(c)),
        h('div', { class: 'result-info' },
          h('strong', {}, c.title || 'Adı bilinmiyor'),
          c.author ? h('span', {}, c.author) : null,
          meta ? h('span', { class: 'muted' }, meta) : null,
          h('span', { class: 'result-src' }, sourceLabel(c))),
        h('span', { class: 'result-add' }, icon('plus'))));
  }

  /** Arama penceresi. target: 'wishlist' | 'shelf' */
  function openSearch(o) {
    const target = o.target;
    let ctrl = null;
    const titleIn = h('input', { id: 'sTitle', type: 'text', value: o.title || '', placeholder: 'Kitap adı, ISBN ya da Amazon linki', maxlength: '2000', required: true });
    const authorIn = h('input', { id: 'sAuthor', type: 'text', value: o.author || '', placeholder: 'Yazar', maxlength: '120' });
    const priceIn = target === 'wishlist'
      ? h('input', { id: 'sPrice', type: 'number', inputmode: 'decimal', min: '0', step: '0.01', value: o.price != null ? o.price : '', placeholder: '₺' })
      : null;
    const results = h('div', { class: 'results', 'aria-live': 'polite' });

    const form = h('form', { class: 'search-form', autocomplete: 'off', onsubmit: (e) => { e.preventDefault(); run(); } },
      h('div', { class: 'field' }, h('label', { for: 'sTitle' }, 'Kitap adı ya da Amazon linki'), titleIn),
      h('div', { class: 'field' }, h('label', { for: 'sAuthor' }, 'Yazar'), authorIn),
      priceIn ? h('div', { class: 'field field-price' }, h('label', { for: 'sPrice' }, 'Fiyat (₺)'), priceIn) : null,
      h('button', { type: 'submit', class: 'btn btn-primary' }, icon('search'), 'Ara'));

    const manual = (from) => {
      const typed = titleIn.value.trim();
      const link = BookApi.parseBookLink(typed);
      // link yapıştırıldıysa kitap adı alanına linkin kendisini değil, linkten çıkan adı koy
      const pre = Object.assign({ title: link ? (link.title || link.slug) : typed, author: authorIn.value.trim() || (link ? link.author : '') },
        from && from.title !== undefined ? from : {});
      if (priceIn && priceIn.value !== '') pre.price = Number(priceIn.value);
      m.close();
      openEdit(null, { target, prefill: pre, onSaved: o.onAdded });
    };
    const manualBtn = () => h('button', { type: 'button', class: 'btn btn-primary', onclick: () => manual() }, icon('edit'), 'Elle ekle');

    const m = openModal({
      title: target === 'wishlist' ? 'Rafa kitap koy' : 'Kitaplığa kitap ekle',
      className: 'sheet-search',
      body: h('div', {}, form, results),
      footer: h('button', { type: 'button', class: 'link-btn', onclick: () => manual() }, 'Aradığın kitap yok mu? Bilgileri elle gir'),
      focus: o.title ? null : titleIn,
      onClose: () => { if (ctrl) ctrl.abort(); },
    });

    async function run() {
      const t = titleIn.value.trim();
      const a = authorIn.value.trim();
      if (!t) { titleIn.focus(); return; }
      if (ctrl) ctrl.abort();
      ctrl = new AbortController();
      const my = ctrl;
      const typedLink = BookApi.parseBookLink(t);
      const loadingText = typedLink ? (typedLink.url ? 'Amazon linkindeki kitap bulunuyor…' : 'ISBN ile aranıyor…') : 'Kitap aranıyor…';
      results.replaceChildren(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), loadingText));
      try {
        const res = await BookApi.search(t, a, { googleApiKey: googleKey(), signal: my.signal });
        if (my.signal.aborted) return;
        const items = res.items;
        if (res.exact && items.length === 1) {
          // linkteki/ISBN'deki baskı kesin bulundu: seçtirmeden doğrudan ekle (geri alınabilir)
          const c = items[0];
          results.replaceChildren(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), `Bulundu: “${c.title}”. Türkçe özeti hazırlanıyor…`));
          await pick(c, null, { auto: true, via: res.link && res.link.url ? 'Amazon linkinden' : 'ISBN ile' });
          return;
        }
        if (!items.length) {
          results.replaceChildren(h('div', { class: 'no-results' },
            h('p', {}, res.link
              ? 'Bu linkteki kitabı bulamadık. Bilgileri elle girebilirsin.'
              : 'Bu isimle bir kitap bulamadık. Yazımı kontrol edebilir, sadece kitap adıyla arayabilir ya da bilgileri elle girebilirsin.'),
            manualBtn()));
          return;
        }
        let head = 'Hangisi? Doğru baskıyı seç:';
        if (res.link) {
          head = res.link.isbn
            ? `Bu baskı (ISBN ${res.link.isbn}) kitap kayıtlarında yok. Linkteki ada göre bulduklarımız; ilki linkteki kapakla gelir:`
            : 'Linkteki ada göre bulduklarımız; ilki linkteki kapakla gelir:';
        }
        results.replaceChildren(
          h('p', { class: 'results-head' }, head),
          h('ul', { class: 'result-list' }, items.map((c) => candidateRow(c, pick))));
      } catch (e) {
        if (my.signal.aborted) return;
        results.replaceChildren(h('div', { class: 'no-results' },
          h('p', {}, e.message || 'Arama yapılamadı.'),
          manualBtn()));
      }
    }

    async function pick(c, btn, how) {
      if (c.partial) {
        // linkten yalnızca kapak ve ISBN çıktı: kalanını kullanıcı tamamlasın
        manual({ title: c.title, author: c.author, covers: c.covers, isbn: c.isbn, source: c.source });
        return;
      }
      $$('.result', results).forEach((r) => { r.disabled = true; });
      if (btn) btn.classList.add('is-loading');
      const full = await BookApi.details(c, { googleApiKey: googleKey() });
      const data = Object.assign({}, full);
      if (priceIn) {
        data.price = priceIn.value !== '' ? { amount: Number(priceIn.value), currency: 'TRY' } : (full.price && full.price.currency === 'TRY' ? full.price : null);
      }
      const { snap, error } = act((s) => Core.addBook(s, data, target));
      if (error) {
        $$('.result', results).forEach((r) => { r.disabled = false; });
        if (btn) btn.classList.remove('is-loading');
        if (how && how.auto) results.replaceChildren();
        return;
      }
      m.close();
      if (o.onAdded) o.onAdded();
      const where = target === 'wishlist' ? 'fiyat etiketiyle rafa kondu' : 'kitaplığına eklendi';
      const descNote = data.descriptionSource === 'translation' ? ' Özet Türkçeye çevrildi.'
        : !data.description ? ' Türkçe özet bulunamadı.' : '';
      if (how && how.auto) {
        toast(`“${data.title}” ${how.via} bulundu ve ${where}.${descNote}`, { action: 'Geri al', onAction: () => store.restore(snap), timeout: 7000 });
      } else {
        toast(`“${data.title}” ${where}.${descNote}`);
      }
    }

    // link yapıştırılınca beklemeden ara
    titleIn.addEventListener('paste', () => setTimeout(() => {
      const l = BookApi.parseBookLink(titleIn.value);
      if (l && (l.url || l.isbn)) run();
    }, 0));

    if (o.autorun && titleIn.value.trim()) run();
  }

  /* =========================================================
   * Düzenleme / elle ekleme
   * ======================================================= */

  const GENRE_LIST = ['Roman', 'Klasik', 'Bilim Kurgu', 'Fantastik', 'Distopya', 'Polisiye', 'Gerilim', 'Korku', 'Romantik', 'Tarihî Roman', 'Öykü', 'Şiir', 'Tiyatro', 'Deneme', 'Biyografi', 'Tarih', 'Felsefe', 'Psikoloji', 'Bilim', 'Kişisel Gelişim', 'İş & Ekonomi', 'Çocuk', 'Gençlik', 'Çizgi Roman', 'Mizah', 'Seyahat'];

  async function fileToDataUrl(file, maxW, maxH, square) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('Resim açılamadı'));
        i.src = url;
      });
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (square) {
        const side = Math.min(sw, sh);
        sx = (sw - side) / 2; sy = (sh - side) / 2; sw = sh = side;
      }
      const scale = Math.min(1, maxW / sw, maxH / sh);
      const w = Math.max(1, Math.round(sw * scale));
      const hgt = Math.max(1, Math.round(sh * scale));
      const c = document.createElement('canvas');
      c.width = w; c.height = hgt;
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, hgt);
      return c.toDataURL('image/jpeg', 0.82);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** id verilirse kitabı düzenler; verilmezse o.target ('shelf'|'wishlist') için yeni kitap oluşturur. */
  function openEdit(id, o) {
    const opts = o || {};
    const s = S();
    const existing = id ? s.books[id] : null;
    if (id && !existing) return;
    const where = existing ? Core.locationOf(s, id) : opts.target;
    const base = existing || Object.assign({ title: '', author: '', genre: '', description: '', pageCount: 0, covers: [], price: null }, opts.prefill || {});
    let covers = (base.covers || []).slice();
    let source = base.source || null;
    let isbn = base.isbn || '';
    let year = base.year || '';
    let descSource = base.descriptionSource || '';
    let autoDesc = base.description || '';

    const f = {
      title: h('input', { id: 'eTitle', type: 'text', value: base.title, maxlength: '2000', required: true, placeholder: 'Kitap adı ya da Amazon linki' }),
      author: h('input', { id: 'eAuthor', type: 'text', value: base.author, maxlength: '200' }),
      genre: h('input', { id: 'eGenre', type: 'text', value: base.genre, maxlength: '80', list: 'genreList' }),
      pageCount: h('input', { id: 'ePages', type: 'number', inputmode: 'numeric', min: '0', max: String(Core.MAX_PAGES), value: base.pageCount || '' }),
      currentPage: existing && where !== 'wishlist'
        ? h('input', { id: 'eCurrent', type: 'number', inputmode: 'numeric', min: '0', value: existing.currentPage })
        : null,
      price: where === 'wishlist'
        ? h('input', { id: 'ePrice', type: 'number', inputmode: 'decimal', min: '0', step: '0.01', value: base.price ? (typeof base.price === 'object' ? base.price.amount : base.price) : '' })
        : null,
      description: h('textarea', { id: 'eDesc', rows: '6', maxlength: '8000' }),
      coverUrl: h('input', { id: 'eCoverUrl', type: 'url', placeholder: 'https://…', inputmode: 'url' }),
      coverFile: h('input', { id: 'eCoverFile', type: 'file', accept: 'image/*', class: 'visually-hidden' }),
    };
    f.description.value = base.description || '';

    const preview = h('div', { class: 'edit-cover' });
    const drawPreview = () => preview.replaceChildren(coverEl({ title: f.title.value || 'Kitap', author: f.author.value, covers }));
    drawPreview();
    f.title.addEventListener('change', () => { if (!covers.length) drawPreview(); });

    const found = h('div', { class: 'edit-found', 'aria-live': 'polite' });

    // bulunan bir sonucu forma uygula: boş alanlar doldurulur, kapak değişir
    async function applyCandidate(cand, btn, linkMode) {
      if (btn) btn.classList.add('is-loading');
      const full = cand.partial ? cand : await BookApi.details(cand, { googleApiKey: googleKey() });
      if (linkMode || !f.title.value.trim()) f.title.value = full.title || (linkMode ? '' : f.title.value);
      if (!f.author.value.trim()) f.author.value = full.author || '';
      // boş ya da Türkçe olmayan tür/özet, bulunan Türkçesiyle değişir
      if (full.genre && (!f.genre.value.trim() || !BookApi.isTurkishGenre(f.genre.value))) f.genre.value = full.genre;
      if (full.pageCount && !Number(f.pageCount.value)) f.pageCount.value = full.pageCount;
      if (full.description && (!f.description.value.trim() || !BookApi.isTurkish(f.description.value))) {
        f.description.value = full.description;
        autoDesc = full.description;
        descSource = full.descriptionSource || '';
      }
      if (full.covers.length) covers = full.covers.slice();
      if (full.isbn) isbn = full.isbn;
      if (full.year) year = full.year;
      source = full.source;
      drawPreview();
      found.replaceChildren(h('p', { class: 'ok-note' }, icon('check'),
        cand.partial ? 'Linkten kapak alındı. Kitap adını ve diğer bilgileri kontrol edip tamamla.' : 'Bilgiler dolduruldu. Kontrol edip kaydet.'));
      if (cand.partial || !f.title.value.trim()) f.title.focus();
    }

    async function findOnline() {
      const t = f.title.value.trim();
      if (!t) { f.title.focus(); return; }
      const linkMode = !!BookApi.parseBookLink(t);
      found.replaceChildren(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), linkMode ? 'Linkteki kitap bulunuyor…' : 'İnternette aranıyor…'));
      try {
        const res = await BookApi.search(t, f.author.value.trim(), { googleApiKey: googleKey() });
        const items = res.items;
        if (res.exact && items.length === 1) { await applyCandidate(items[0], null, true); return; }
        if (!items.length) { found.replaceChildren(h('p', { class: 'muted' }, 'Sonuç bulunamadı.')); return; }
        found.replaceChildren(
          h('p', { class: 'results-head' }, 'Bir sonuç seç; boş alanlar ve kapak onunla doldurulur:'),
          h('ul', { class: 'result-list result-list-compact' }, items.map((c) => candidateRow(c, (cand, btn) => applyCandidate(cand, btn, linkMode)))));
      } catch (e) {
        found.replaceChildren(h('p', { class: 'muted' }, e.message));
      }
    }

    f.title.addEventListener('paste', () => setTimeout(() => {
      const l = BookApi.parseBookLink(f.title.value);
      if (l && (l.url || l.isbn)) findOnline();
    }, 0));

    f.coverFile.addEventListener('change', async () => {
      const file = f.coverFile.files && f.coverFile.files[0];
      if (!file) return;
      try {
        covers = [await fileToDataUrl(file, 360, 540)];
        drawPreview();
      } catch (e) { toast(e.message, { kind: 'error' }); }
      f.coverFile.value = '';
    });
    const applyUrl = () => {
      const u = f.coverUrl.value.trim().replace(/^http:\/\//i, 'https://');
      if (!u) return;
      if (!/^https:\/\//i.test(u)) { toast('Kapak bağlantısı https:// ile başlamalı.', { kind: 'error' }); return; }
      covers = [u].concat(covers.filter((x) => x !== u));
      f.coverUrl.value = '';
      drawPreview();
    };

    const field = (label, input, extra, cls) => h('div', { class: 'field' + (cls ? ' ' + cls : '') }, h('label', { for: input.id }, label), input, extra || null);

    const form = h('form', { class: 'edit-form', autocomplete: 'off', onsubmit: (e) => { e.preventDefault(); save(); } },
      h('div', { class: 'edit-cover-row' },
        preview,
        h('div', { class: 'edit-cover-tools' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: findOnline }, icon('search'), 'İnternetten bul'),
          h('label', { class: 'btn btn-ghost-dark', for: 'eCoverFile' }, icon('image'), 'Kapak fotoğrafı yükle'),
          f.coverFile,
          h('div', { class: 'url-row' }, f.coverUrl, h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: applyUrl }, 'Kullan')),
          h('button', { type: 'button', class: 'link-btn', onclick: () => { covers = []; drawPreview(); } }, 'Kapağı kaldır'))),
      found,
      field('Kitap adı', f.title),
      field('Yazar', f.author),
      h('div', { class: 'field-row' },
        field('Tür', f.genre),
        field('Sayfa sayısı', f.pageCount),
        f.currentPage ? field('Kalınan sayfa', f.currentPage) : null,
        f.price ? field('Fiyat (₺)', f.price) : null),
      field('Arka kapak özeti', f.description),
      h('datalist', { id: 'genreList' }, GENRE_LIST.map((g) => h('option', { value: g }))));

    const m = openModal({
      title: existing ? 'Kitabı düzenle' : (where === 'wishlist' ? 'Rafa elle ekle' : 'Kitaplığa elle ekle'),
      className: 'sheet-edit',
      body: form,
      footer: [
        h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => m.close() }, 'Vazgeç'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => form.requestSubmit() }, icon('check'), existing ? 'Kaydet' : 'Ekle'),
      ],
      focus: existing ? null : f.title,
    });

    function save() {
      const title = f.title.value.trim();
      if (!title) { f.title.focus(); return; }
      const asLink = BookApi.parseBookLink(title);
      if (asLink && asLink.url) {
        // kitap adı yerine link kaldıysa önce linkteki kitabı bul
        toast('Kitap adı alanında link var; önce linkteki kitabı buluyorum.');
        findOnline();
        return;
      }
      const data = {
        title,
        author: f.author.value.trim(),
        genre: f.genre.value.trim(),
        pageCount: Number(f.pageCount.value) || 0,
        description: f.description.value.trim(),
        // özet elle değiştirildiyse artık çeviri/Vikipedi değil
        descriptionSource: f.description.value.trim() === autoDesc.trim() ? descSource : '',
        covers,
        source,
        isbn,
        year,
      };
      if (f.price) data.price = f.price.value === '' ? null : { amount: Number(f.price.value), currency: 'TRY' };
      if (f.currentPage) data.currentPage = Number(f.currentPage.value) || 0;
      let res;
      if (existing) res = act((st) => Core.updateBook(st, id, data));
      else res = act((st) => Core.addBook(st, data, where));
      if (res.error) return;
      m.close();
      if (opts.onSaved) opts.onSaved();
      toast(existing ? 'Kitap bilgileri güncellendi.' : (where === 'wishlist' ? `“${title}” rafa kondu.` : `“${title}” kitaplığına eklendi.`));
    }
  }

  /* =========================================================
   * Profil penceresi ve kayıt yönetimi
   * ======================================================= */

  const AVATAR_COLORS = ['#c0573e', '#b8862b', '#3c8d6a', '#2f7f8f', '#4d6cc2', '#8a55b5', '#c24d82', '#5b5146'];

  function downloadBackup() {
    store.flush();
    const name = `kitap-kosesi-yedek-${localDateStamp()}.json`;
    // Android uygulamasında (WebView) tarayıcı indirmesi çalışmaz; dosyayı uygulama kaydeder
    // iOS uygulamasında dosya paylaş menüsüyle verilir ("Dosyalar'a Kaydet")
    if (window.IOSBridge && typeof window.IOSBridge.saveFile === 'function') {
      window.IOSBridge.saveFile(name, Core.exportSave(S()));
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      const ok = window.AndroidBridge.saveFile(name, Core.exportSave(S()));
      toast(ok ? 'Yedek dosyası telefonun İndirilenler klasörüne kaydedildi.' : 'Yedek dosyası kaydedilemedi.', ok ? {} : { kind: 'error' });
      return;
    }
    const blob = new Blob([Core.exportSave(S())], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Yedek dosyası indirildi. Güvenli bir yerde sakla.');
  }

  function openProfile() {
    const s = S();
    const L = Core.levelInfo(Core.totalXp(s));
    const st = Core.stats(s);
    let color = s.profile.color;
    let avatar = s.profile.avatar;

    const nameIn = h('input', { id: 'pName', type: 'text', value: s.profile.name, maxlength: '40', placeholder: 'Adın' });
    const avatarFile = h('input', { id: 'pAvatarFile', type: 'file', accept: 'image/*', class: 'visually-hidden' });
    const importFile = h('input', { id: 'pImport', type: 'file', accept: 'application/json,.json', class: 'visually-hidden' });
    const av = h('div', { class: 'avatar avatar-lg' });
    const drawAvatar = () => {
      av.style.background = color;
      av.replaceChildren(avatarContent({ name: nameIn.value, avatar }));
    };
    drawAvatar();
    nameIn.addEventListener('input', drawAvatar);
    avatarFile.addEventListener('change', async () => {
      const file = avatarFile.files && avatarFile.files[0];
      if (!file) return;
      try { avatar = await fileToDataUrl(file, 160, 160, true); drawAvatar(); } catch (e) { toast(e.message, { kind: 'error' }); }
      avatarFile.value = '';
    });

    const swatches = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Profil rengi' }, AVATAR_COLORS.map((c) => {
      const b = h('button', {
        type: 'button', class: 'swatch' + (c === color ? ' is-on' : ''), style: `background:${c}`, role: 'radio',
        'aria-checked': String(c === color), 'aria-label': 'Renk ' + c,
        onclick: () => {
          color = c;
          $$('.swatch', swatches).forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-checked', String(x === b)); });
          drawAvatar();
        },
      });
      return b;
    }));

    const nextLevels = [];
    for (let l = L.level; l < L.level + 4; l++) nextLevels.push(h('li', {}, h('span', {}, `Seviye ${l} → ${l + 1}`), h('strong', {}, `${nf(Core.xpForLevel(l))} XP`)));

    const saveInfo = h('p', { class: 'muted' }, store.persistent
      ? `Otomatik kayıt açık. Her değişiklik bu cihazdaki tarayıcıya anında kaydedilir${store.lastSavedAt ? ` (son kayıt: ${timeFmt.format(new Date(store.lastSavedAt))})` : ''}.`
      : 'Dikkat: tarayıcın yerel kayda izin vermiyor (gizli sekme olabilir). Verilerini korumak için yedek indir.');

    importFile.addEventListener('change', async () => {
      const file = importFile.files && importFile.files[0];
      importFile.value = '';
      if (!file) return;
      try {
        const next = Core.importSave(await file.text());
        const n = Object.keys(next.books).length;
        const ok = await confirmBox({
          title: 'Yedek geri yüklensin mi?',
          text: `Yedekte ${n} kitap var. Şu anki verilerin bu yedekle değiştirilecek.`,
          ok: 'Geri yükle', danger: true,
        });
        if (!ok) return;
        const snap = store.snapshot();
        store.replace(next);
        m.close();
        toast('Yedek geri yüklendi.', { action: 'Geri al', onAction: () => store.restore(snap) });
      } catch (e) { toast(e.message, { kind: 'error' }); }
    });

    const body = h('div', { class: 'profile' },
      h('div', { class: 'profile-top' },
        av,
        h('div', { class: 'profile-fields' },
          h('div', { class: 'field' }, h('label', { for: 'pName' }, 'Adın'), nameIn),
          swatches,
          h('div', { class: 'avatar-actions' },
            h('label', { class: 'link-btn', for: 'pAvatarFile' }, 'Fotoğraf yükle'), avatarFile,
            h('button', { type: 'button', class: 'link-btn', onclick: () => { avatar = null; drawAvatar(); } }, 'Fotoğrafı kaldır')))),

      h('section', { class: 'level-card' },
        h('div', { class: 'level-card-top' },
          h('div', { class: 'level-big' }, h('span', {}, 'Seviye'), h('strong', {}, String(L.level))),
          h('div', { class: 'level-nums' },
            h('p', {}, h('strong', {}, `${nf(L.xpIntoLevel)} / ${nf(L.xpForNext)} XP`)),
            h('p', { class: 'muted' }, `Sonraki seviyeye ${nf(L.xpForNext - L.xpIntoLevel)} XP · Toplam ${nf(L.totalXp)} XP`))),
        h('div', { class: 'bar' }, h('span', { class: 'bar-fill', style: `width:${(L.progress * 100).toFixed(1)}%` })),
        h('ul', { class: 'rules' },
          h('li', {}, h('span', {}, 'Okunan her sayfa'), h('strong', {}, `${Core.XP_PER_PAGE} XP`)),
          h('li', {}, h('span', {}, 'Biten her kitap'), h('strong', {}, `+${Core.FINISH_BONUS} XP`))),
        h('p', { class: 'small-h' }, 'Seviye yolu'),
        h('ul', { class: 'rules' }, nextLevels)),

      h('section', { class: 'stat-grid' },
        h('div', {}, h('strong', {}, nf(st.booksRead)), h('span', {}, 'okunan kitap')),
        h('div', {}, h('strong', {}, nf(st.pagesRead)), h('span', {}, 'okunan sayfa')),
        h('div', {}, h('strong', {}, nf(st.shelfCount)), h('span', {}, 'kitaplıkta')),
        h('div', {}, h('strong', {}, nf(st.wishCount)), h('span', {}, 'okumak istediğin'))),

      h('section', { class: 'save-card' },
        h('h3', {}, icon('cloud'), 'Kayıt'),
        saveInfo,
        h('p', { class: 'muted' }, 'Tarayıcı verilerini silersen ya da başka bir cihaza geçersen ilerlemen için yedek dosyası kullan.'),
        h('div', { class: 'save-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: downloadBackup }, icon('download'), 'Yedeği indir'),
          h('label', { class: 'btn btn-ghost-dark', for: 'pImport' }, icon('upload'), 'Yedekten yükle'), importFile)),

      h('details', { class: 'advanced' },
        h('summary', {}, 'Gelişmiş'),
        h('button', { type: 'button', class: 'btn btn-ghost-danger', onclick: resetAll }, icon('reset'), 'Tüm verileri sıfırla')));

    const m = openModal({
      title: 'Profil',
      className: 'sheet-profile',
      body,
      footer: [
        h('button', { type: 'button', class: 'btn btn-ghost-dark', onclick: () => m.close() }, 'Kapat'),
        h('button', {
          type: 'button', class: 'btn btn-primary',
          onclick: () => {
            act((st) => {
              st.profile.name = nameIn.value.trim().slice(0, 40);
              st.profile.color = color;
              st.profile.avatar = avatar;
            });
            m.close();
            toast('Profil kaydedildi.');
          },
        }, icon('check'), 'Kaydet'),
      ],
    });

    async function resetAll() {
      const ok = await confirmBox({
        title: 'Her şey silinsin mi?',
        text: 'Tüm kitapların, ilerlemen ve XP\'n silinecek. Önce yedek indirmeni öneririz.',
        ok: 'Evet, sıfırla', danger: true,
      });
      if (!ok) return;
      const snap = store.snapshot();
      const fresh = Core.createState();
      fresh.onboarded = true;
      store.replace(fresh);
      m.close();
      toast('Tüm veriler sıfırlandı.', { action: 'Geri al', onAction: () => store.restore(snap) });
    }
  }

  function openWelcome() {
    const nameIn = h('input', { id: 'wName', type: 'text', maxlength: '40', placeholder: 'Adın', autocomplete: 'given-name' });
    const form = h('form', {
      class: 'welcome',
      onsubmit: (e) => { e.preventDefault(); m.close(); },
    },
    h('p', {}, 'Okuduğun kitabı, ilerlemeni ve okumak istediklerini takip et; okudukça seviye atla.'),
    h('ol', { class: 'steps' },
      h('li', {}, h('strong', {}, 'Wishlist'), ' — okumak istediğin kitabın adını ve yazarını yaz; kapağı ve bilgileri bulunur, fiyat etiketiyle rafa konur. BUY ile kitaplığına taşı.'),
      h('li', {}, h('strong', {}, 'Bookshelf'), ' — kitaplarını gör, okunduysa işaretle. Okumak istediğini berjere sürükle.'),
      h('li', {}, h('strong', {}, 'Ana Sayfa'), ' — kaldığın sayfayı gir. Her sayfa 1 XP, biten kitap +50 XP.')),
    h('div', { class: 'field' }, h('label', { for: 'wName' }, 'Sana nasıl seslenelim?'), nameIn));
    const m = openModal({
      title: 'Kitap Köşesi\'ne hoş geldin',
      className: 'sheet-welcome',
      body: form,
      footer: h('button', { type: 'button', class: 'btn btn-primary', onclick: () => form.requestSubmit() }, 'Başlayalım'),
      focus: nameIn,
      onClose: () => {
        const name = nameIn.value.trim().slice(0, 40);
        store.commit((s) => { s.onboarded = true; if (name) s.profile.name = name; });
      },
    });
  }

  /* =========================================================
   * Kayıt göstergesi
   * ======================================================= */

  let saveErrorShown = false;

  function setSaveState(kind, text) {
    const el = $('#saveState');
    el.className = 'save-state is-' + kind;
    el.replaceChildren(icon(kind === 'error' ? 'cloudOff' : 'cloud'), h('span', {}, text));
  }

  store.onSave((ev) => {
    if (ev.pending) { setSaveState('pending', 'Kaydediliyor…'); return; }
    if (ev.ok) {
      setSaveState('ok', 'Kaydedildi');
      $('#saveState').title = 'Son kayıt: ' + timeFmt.format(new Date(ev.at));
      saveErrorShown = false;
      return;
    }
    setSaveState('error', 'Kaydedilemedi');
    if (!saveErrorShown) {
      saveErrorShown = true;
      toast('Kayıt yapılamadı: cihaz depolaması dolu olabilir. Profil > Yedeği indir ile verilerini koru.', { kind: 'error', timeout: 9000 });
    }
  });

  /* =========================================================
   * Başlangıç
   * ======================================================= */

  function renderAll() {
    renderProfile();
    renderShelf();
    renderHome();
    renderWishlist();
    const st = Core.stats(S());
    $('#countShelf').textContent = st.shelfCount ? String(st.shelfCount) : '';
    $('#countWish').textContent = st.wishCount ? String(st.wishCount) : '';
  }

  function init() {
    // statik çizimler
    $$('[data-icon]').forEach((el) => el.append(icon(el.dataset.icon)));
    $('#shelfAddBtn').append(icon('plus'), 'Kitap ekle');
    $('#wishSubmit').append(icon('search'), 'Ara ve rafa koy');

    // sekmeler
    $$('.tab').forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
    window.addEventListener('hashchange', () => setTab(location.hash.slice(1)));
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (openDialog()) return;
      if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
      const i = TABS.indexOf(currentTab);
      if (e.key === 'ArrowLeft' && i > 0) setTab(TABS[i - 1]);
      if (e.key === 'ArrowRight' && i < TABS.length - 1) setTab(TABS[i + 1]);
    });

    $('#profileBtn').addEventListener('click', openProfile);
    $('#shelfAddBtn').addEventListener('click', () => openSearch({ target: 'shelf' }));

    $$('#shelfFilters .chip').forEach((c) => c.addEventListener('click', () => {
      shelfFilter = c.dataset.filter;
      $$('#shelfFilters .chip').forEach((x) => {
        const on = x === c;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', String(on));
      });
      renderShelf();
    }));

    const wishForm = $('#wishForm');
    wishForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(wishForm);
      const title = String(fd.get('title') || '').trim();
      if (!title) return;
      openSearch({
        target: 'wishlist', title, author: String(fd.get('author') || '').trim(),
        price: fd.get('price') === '' ? null : fd.get('price'), autorun: true,
        onAdded: () => wishForm.reset(),
      });
    });
    // Amazon linki ya da ISBN yapıştırılınca formu beklemeden gönder
    $('#wishTitleInput').addEventListener('paste', () => setTimeout(() => {
      const l = BookApi.parseBookLink($('#wishTitleInput').value);
      if (!l || !(l.url || l.isbn)) return;
      if (wishForm.requestSubmit) wishForm.requestSubmit();
      else wishForm.dispatchEvent(new Event('submit', { cancelable: true }));
    }, 0));

    // berjere sürükle-bırak
    Drag.createDrag({
      container: $('#shelfGrid'),
      itemSelector: '.shelf-book',
      makeGhost: bookGhost,
      getZones: () => [$('#dropChair')],
      // telefonda berjer şeridi listenin üstünde sabit durur; kaydırma bölgesi onun altından başlar
      getScrollInsetTop: () => Math.max(0, $('#armchairDock').getBoundingClientRect().bottom - $('#view-bookshelf .view-scroll').getBoundingClientRect().top),
      onDrop: (id) => startReading(id),
    });

    // kayıt güvenliği
    const flush = () => { if (store.hasPendingSave()) store.flush(); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    window.addEventListener('storage', (e) => { if (e.key === Store.KEY && e.newValue) store.syncFromText(e.newValue); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

    store.subscribe(renderAll);
    renderAll();
    setTab(location.hash.slice(1) || 'home');
    requestAnimationFrame(() => document.body.classList.add('is-ready'));

    if (store.persistent) setSaveState('ok', store.lastSavedAt ? 'Kaydedildi' : 'Otomatik kayıt');
    else setSaveState('error', 'Kayıt kapalı');
    if (store.loadInfo.recovered) toast('Son kayıt okunamadı; bir önceki kayıttan geri dönüldü.', { kind: 'error', timeout: 8000 });

    if (!S().onboarded) setTimeout(openWelcome, 300);

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  init();
})();
