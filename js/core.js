/*
 * Kitap Köşesi — çekirdek mantık.
 * Durum (state) üzerinde çalışan saf fonksiyonlar: kitap ekleme, okuma, XP ve seviye hesabı,
 * kayıt dosyasının doğrulanması. DOM'a dokunmaz; tarayıcıda window.Core, Node'da require ile kullanılır.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Core = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SAVE_VERSION = 1;
  const APP_ID = 'kitap-kosesi';

  // Seviye kuralları: 1. seviyenin sınırı 250 XP; her seviyede sınıra +50, +75, +100 ... eklenir.
  const FIRST_LEVEL_XP = 250;
  const FIRST_STEP = 50;
  const STEP_GROWTH = 25;
  const XP_PER_PAGE = 1;
  const FINISH_BONUS = 50;

  const MAX_PAGES = 20000;

  /* ---------- küçük yardımcılar ---------- */

  function now() { return Date.now(); }

  function newId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return 'b_' + crypto.randomUUID().slice(0, 13);
    return 'b_' + now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function str(v, max) {
    if (v == null) return '';
    const s = String(v).trim();
    return max ? s.slice(0, max) : s;
  }

  function int(v, min, max, fallback) {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function timeOrNull(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function isSafeImageUrl(u) {
    return typeof u === 'string' && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u));
  }

  function normalizePrice(p) {
    if (p == null || p === '') return null;
    if (typeof p === 'number' || typeof p === 'string') {
      const amount = Number(String(p).replace(',', '.'));
      return Number.isFinite(amount) && amount >= 0 ? { amount: Math.round(amount * 100) / 100, currency: 'TRY' } : null;
    }
    if (typeof p === 'object') {
      const amount = Number(p.amount);
      if (!Number.isFinite(amount) || amount < 0) return null;
      const currency = /^[A-Z]{3}$/.test(p.currency) ? p.currency : 'TRY';
      return { amount: Math.round(amount * 100) / 100, currency };
    }
    return null;
  }

  function removeFrom(list, id) {
    const i = list.indexOf(id);
    if (i !== -1) list.splice(i, 1);
    return i !== -1;
  }

  /* ---------- seviye ---------- */

  /** Verilen seviyeden bir sonrakine geçmek için gereken XP. */
  function xpForLevel(level) {
    let need = FIRST_LEVEL_XP;
    let step = FIRST_STEP;
    for (let l = 1; l < level; l++) {
      need += step;
      step += STEP_GROWTH;
    }
    return need;
  }

  /** Toplam XP'den seviye bilgisi: seviye, seviye içindeki XP, sonraki seviye için gereken XP. */
  function levelInfo(totalXp) {
    const total = Math.max(0, Math.floor(Number(totalXp) || 0));
    let level = 1;
    let need = FIRST_LEVEL_XP;
    let step = FIRST_STEP;
    let rest = total;
    while (rest >= need) {
      rest -= need;
      level += 1;
      need += step;
      step += STEP_GROWTH;
    }
    return { level, totalXp: total, xpIntoLevel: rest, xpForNext: need, progress: rest / need };
  }

  /* ---------- kitap ---------- */

  function makeBook(data) {
    const d = data || {};
    const pageCount = int(d.pageCount, 0, MAX_PAGES, 0);
    const covers = Array.isArray(d.covers) ? d.covers.filter(isSafeImageUrl).slice(0, 8) : [];
    const book = {
      id: typeof d.id === 'string' && d.id ? d.id.slice(0, 64) : newId(),
      title: str(d.title, 300) || 'İsimsiz kitap',
      author: str(d.author, 200),
      genre: str(d.genre, 80),
      description: str(d.description, 8000),
      // özetin nereden geldiği: 'wikipedia' (kaynak gösterilir), 'translation' (makine çevirisi), 'google', 'original' ya da boş
      descriptionSource: str(d.descriptionSource, 20),
      pageCount,
      currentPage: int(d.currentPage, 0, pageCount || MAX_PAGES, 0),
      finished: !!d.finished,
      finishedAt: timeOrNull(d.finishedAt),
      covers: Array.from(new Set(covers)),
      price: normalizePrice(d.price),
      isbn: str(d.isbn, 20),
      year: str(d.year, 10),
      source: d.source && typeof d.source === 'object'
        ? { type: str(d.source.type, 20), id: str(d.source.id, 120) }
        : null,
      addedAt: timeOrNull(d.addedAt) || now(),
      startedAt: timeOrNull(d.startedAt),
      boughtAt: timeOrNull(d.boughtAt),
    };
    if (book.finished && !book.finishedAt) book.finishedAt = now();
    return book;
  }

  /** Bir kitabın kazandırdığı XP: okunan her sayfa 1 XP, biten kitap ayrıca +50 XP. */
  function bookXp(b) {
    if (!b) return 0;
    if (b.finished) return b.pageCount * XP_PER_PAGE + FINISH_BONUS;
    const pages = b.pageCount ? Math.min(b.currentPage, b.pageCount) : b.currentPage;
    return Math.max(0, pages) * XP_PER_PAGE;
  }

  /** Kalınan sayfaya göre okuma yüzdesi (0-100). */
  function progressOf(b) {
    if (!b || !b.pageCount) return 0;
    return Math.min(100, Math.round((Math.min(b.currentPage, b.pageCount) / b.pageCount) * 100));
  }

  /* ---------- durum ---------- */

  function createState() {
    const t = now();
    return {
      app: APP_ID,
      version: SAVE_VERSION,
      profile: { name: '', color: '#c0573e', avatar: null },
      settings: { googleApiKey: '' },
      archivedXp: 0,
      books: {},
      shelf: [],
      wishlist: [],
      currentId: null,
      createdAt: t,
      updatedAt: t,
      onboarded: false,
    };
  }

  /** Dışarıdan gelen (kayıt/yedek) veriyi doğrular ve tutarlı bir duruma çevirir. */
  function normalizeState(raw) {
    const s = createState();
    if (!raw || typeof raw !== 'object') return s;

    // ileride sürüm geçişleri burada yapılır (raw.version < SAVE_VERSION)

    const p = raw.profile || {};
    s.profile.name = str(p.name, 40);
    s.profile.color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : s.profile.color;
    s.profile.avatar = isSafeImageUrl(p.avatar) && p.avatar.startsWith('data:') ? p.avatar : null;
    s.settings.googleApiKey = str(raw.settings && raw.settings.googleApiKey, 100);
    s.archivedXp = int(raw.archivedXp, 0, 1e9, 0);
    s.createdAt = timeOrNull(raw.createdAt) || s.createdAt;
    s.updatedAt = timeOrNull(raw.updatedAt) || s.updatedAt;
    s.onboarded = !!raw.onboarded;

    const books = raw.books && typeof raw.books === 'object' ? raw.books : {};
    for (const key of Object.keys(books)) {
      const b = makeBook(Object.assign({}, books[key], { id: books[key] && books[key].id ? books[key].id : key }));
      s.books[b.id] = b;
    }

    const seen = new Set();
    const take = (list) => (Array.isArray(list) ? list : []).filter((id) => {
      if (typeof id !== 'string' || !s.books[id] || seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    if (typeof raw.currentId === 'string' && s.books[raw.currentId]) {
      s.currentId = raw.currentId;
      seen.add(raw.currentId);
    }
    s.shelf = take(raw.shelf);
    s.wishlist = take(raw.wishlist);

    // hiçbir yerde olmayan kitaplar kaybolmasın: kitaplığa koy
    for (const id of Object.keys(s.books)) {
      if (!seen.has(id)) s.shelf.push(id);
    }
    return s;
  }

  function locationOf(state, id) {
    if (state.currentId === id) return 'reading';
    if (state.wishlist.includes(id)) return 'wishlist';
    if (state.shelf.includes(id)) return 'shelf';
    return null;
  }

  function totalXp(state) {
    let xp = state.archivedXp || 0;
    for (const id of Object.keys(state.books)) {
      if (state.wishlist.includes(id)) continue;
      xp += bookXp(state.books[id]);
    }
    return xp;
  }

  function stats(state) {
    let booksRead = 0;
    let pagesRead = 0;
    let wishTotal = 0;
    for (const id of Object.keys(state.books)) {
      const b = state.books[id];
      if (state.wishlist.includes(id)) {
        if (b.price && b.price.currency === 'TRY') wishTotal += b.price.amount;
        continue;
      }
      if (b.finished) { booksRead += 1; pagesRead += b.pageCount; }
      else pagesRead += b.pageCount ? Math.min(b.currentPage, b.pageCount) : b.currentPage;
    }
    return {
      booksRead,
      pagesRead,
      shelfCount: state.shelf.length + (state.currentId ? 1 : 0),
      wishCount: state.wishlist.length,
      wishTotal: Math.round(wishTotal * 100) / 100,
    };
  }

  /* ---------- işlemler ---------- */

  function getBook(state, id) {
    const b = state.books[id];
    if (!b) throw new Error('Kitap bulunamadı');
    return b;
  }

  /** Yeni kitap ekler. where: 'shelf' (kitaplık) veya 'wishlist' (okumak istediklerim). */
  function addBook(state, data, where) {
    const b = makeBook(Object.assign({}, data, {
      id: undefined, currentPage: 0, finished: false, finishedAt: null, addedAt: now(), startedAt: null,
    }));
    if (where === 'wishlist') {
      state.wishlist.unshift(b.id);
    } else {
      b.price = null;
      state.shelf.unshift(b.id);
    }
    state.books[b.id] = b;
    return b;
  }

  /** BUY: kitap istek listesinden kaldırılıp kitaplığa taşınır. */
  function buyBook(state, id) {
    const b = getBook(state, id);
    if (!removeFrom(state.wishlist, id)) throw new Error('Kitap istek listesinde değil');
    b.boughtAt = now();
    b.addedAt = now();
    state.shelf.unshift(id);
    return b;
  }

  /**
   * Kitabı berjere koyar (şu an okunan kitap yapar).
   * Önceki kitap ilerlemesiyle birlikte kitaplığa döner.
   */
  function startReading(state, id) {
    const b = getBook(state, id);
    if (state.currentId === id) return { previousId: null, restarted: false };
    if (state.wishlist.includes(id)) throw new Error('Önce kitabı satın almalısın');
    removeFrom(state.shelf, id);

    const previousId = state.currentId;
    if (previousId && state.books[previousId]) state.shelf.unshift(previousId);

    let restarted = false;
    if (b.pageCount && b.currentPage >= b.pageCount) {
      b.currentPage = 0; // bitmiş bir kitabı baştan okuma
      restarted = true;
    }
    state.currentId = id;
    b.startedAt = now();
    return { previousId, restarted };
  }

  /** Okunan kitabı berjerden kaldırıp kitaplığa geri koyar. */
  function returnCurrentToShelf(state) {
    const id = state.currentId;
    if (!id) return null;
    state.currentId = null;
    state.shelf.unshift(id);
    return id;
  }

  /**
   * Okunan kitapta kalınan sayfayı günceller.
   * Son sayfaya gelinirse kitap biter, "okundu" olarak kitaplığa geçer.
   */
  function setCurrentPage(state, page) {
    const id = state.currentId;
    if (!id) throw new Error('Şu an okunan kitap yok');
    const b = getBook(state, id);
    if (!b.pageCount) throw new Error('Önce kitabın sayfa sayısını gir');
    const p = int(page, 0, b.pageCount, b.currentPage);
    b.currentPage = p;
    if (p >= b.pageCount) {
      const firstTime = !b.finished;
      b.finished = true;
      b.finishedAt = now();
      state.currentId = null;
      state.shelf.unshift(id);
      return { completed: true, firstTime, book: b };
    }
    return { completed: false, firstTime: false, book: b };
  }

  /** Kitaplıktaki durum: 'read' (bitti), 'ongoing' (yarıda: ilerlemesi var), 'unread' (hiç başlanmadı). */
  function shelfStatus(b) {
    if (!b) return 'unread';
    if (b.finished) return 'read';
    return b.currentPage > 0 ? 'ongoing' : 'unread';
  }

  /** Kitaplıkta okundu / okunmadı işareti. Okundu işaretlenen kitap berjerdeyse kitaplığa kalkar. */
  function setRead(state, id, read) {
    const b = getBook(state, id);
    if (state.wishlist.includes(id)) throw new Error('İstek listesindeki kitap işaretlenemez');
    b.finished = !!read;
    b.finishedAt = read ? now() : null;
    if (read && state.currentId === id) returnCurrentToShelf(state);
    return b;
  }

  const EDITABLE = ['title', 'author', 'genre', 'description', 'descriptionSource', 'pageCount', 'currentPage', 'covers', 'price', 'isbn', 'year', 'source'];

  function updateBook(state, id, patch) {
    const b = getBook(state, id);
    const merged = Object.assign({}, b);
    for (const k of EDITABLE) if (patch && Object.prototype.hasOwnProperty.call(patch, k)) merged[k] = patch[k];
    const clean = makeBook(merged);
    for (const k of EDITABLE) b[k] = clean[k];
    if (b.pageCount && b.currentPage > b.pageCount) b.currentPage = b.pageCount;
    return b;
  }

  /** Kitabı siler. Kazanılmış XP kaybolmaz (archivedXp'ye aktarılır). */
  function deleteBook(state, id) {
    const b = getBook(state, id);
    if (!state.wishlist.includes(id)) state.archivedXp += bookXp(b);
    removeFrom(state.shelf, id);
    removeFrom(state.wishlist, id);
    if (state.currentId === id) state.currentId = null;
    delete state.books[id];
    return b;
  }

  /* ---------- yedek ---------- */

  function exportSave(state) {
    return JSON.stringify({ app: APP_ID, version: SAVE_VERSION, exportedAt: new Date().toISOString(), state }, null, 2);
  }

  function importSave(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('Dosya okunamadı (geçerli bir JSON değil)'); }
    const raw = data && data.state ? data.state : data;
    if (!raw || typeof raw !== 'object' || (raw.app && raw.app !== APP_ID) || !raw.books) {
      throw new Error('Bu dosya bir Kitap Köşesi yedeği değil');
    }
    return normalizeState(raw);
  }

  return {
    SAVE_VERSION, APP_ID, FIRST_LEVEL_XP, FIRST_STEP, STEP_GROWTH, XP_PER_PAGE, FINISH_BONUS, MAX_PAGES,
    xpForLevel, levelInfo, makeBook, bookXp, progressOf, createState, normalizeState, locationOf,
    totalXp, stats, addBook, buyBook, startReading, returnCurrentToShelf, setCurrentPage, setRead,
    updateBook, deleteBook, exportSave, importSave, normalizePrice, isSafeImageUrl, shelfStatus,
  };
});
