/*
 * Kitap Köşesi — kitap bilgisi ve kapak arama.
 * Open Library (anahtarsız) ve Google Books (isteğe bağlı API anahtarı ile) birlikte aranır.
 * Gelen metinler her zaman düz metin olarak kullanılır; HTML olarak sayfaya basılmaz.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BookApi = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const GOOGLE = 'https://www.googleapis.com/books/v1/volumes';
  const OL = 'https://openlibrary.org';
  const OL_COVERS = 'https://covers.openlibrary.org/b';
  const TIMEOUT_MS = 10000;

  // İngilizce tür/konu adlarını Türkçeye çevir. Sıra önemli: özelden genele.
  const GENRES = [
    [/science fiction|sci-fi|bilim kurgu/i, 'Bilim Kurgu'],
    [/dystopia/i, 'Distopya'],
    [/fantasy|fantastik/i, 'Fantastik'],
    [/horror|korku/i, 'Korku'],
    [/detective|mystery|crime|polisiye/i, 'Polisiye'],
    [/thriller|suspense|gerilim/i, 'Gerilim'],
    [/romance|love stories|romantik/i, 'Romantik'],
    [/historical fiction/i, 'Tarihî Roman'],
    [/comics|graphic novel|manga|çizgi roman/i, 'Çizgi Roman'],
    [/juvenile|children|çocuk/i, 'Çocuk'],
    [/young adult|gençlik/i, 'Gençlik'],
    [/poetry|poems|şiir/i, 'Şiir'],
    [/drama|plays|tiyatro/i, 'Tiyatro'],
    [/short stories|öykü|hikaye/i, 'Öykü'],
    [/humou?r|mizah/i, 'Mizah'],
    [/biography|autobiography|memoir|biyografi/i, 'Biyografi'],
    [/philosophy|felsefe/i, 'Felsefe'],
    [/psychology|psikoloji/i, 'Psikoloji'],
    [/self-help|personal development|kişisel gelişim/i, 'Kişisel Gelişim'],
    [/business|management|economics|ekonomi/i, 'İş & Ekonomi'],
    [/religion|spirituality|\bdin\b/i, 'Din & Maneviyat'],
    [/history|tarih/i, 'Tarih'],
    [/politic|siyaset/i, 'Siyaset'],
    [/travel|seyahat/i, 'Seyahat'],
    [/cooking|yemek/i, 'Yemek'],
    [/\bart\b|sanat/i, 'Sanat'],
    [/science|bilim/i, 'Bilim'],
    [/classic|klasik/i, 'Klasik'],
    [/fiction|novel|roman|kurgu|edebiyat|literature/i, 'Roman'],
  ];

  function mapGenre(list) {
    const items = (Array.isArray(list) ? list : [list]).filter(Boolean).map(String).slice(0, 40);
    for (const [re, name] of GENRES) {
      if (items.some((s) => re.test(s))) return name;
    }
    const first = items[0] || '';
    return first.length <= 30 ? first : '';
  }

  function decodeEntities(s) {
    if (root.document) {
      const t = root.document.createElement('textarea');
      t.innerHTML = s;
      return t.value;
    }
    return s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }

  /** HTML/Markdown kalıntılarını temizleyip düz metin yapar. */
  function cleanText(input) {
    if (!input) return '';
    let s = String(input);
    s = s.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<[^>]*>/g, '');
    s = decodeEntities(s);
    s = s.split(/\n-{4,}\s*\n/)[0]; // Open Library: "----------" sonrası genelde bağlantı listesi
    s = s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1').replace(/\[([^\]]+)\]\[\d+\]/g, '$1');
    s = s.replace(/^\s*\[\d+\]:\s*\S+\s*$/gm, '');
    s = s.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return s;
  }

  function https(u) { return u ? String(u).replace(/^http:\/\//i, 'https://') : ''; }

  function googleCover(u, opts) {
    let url = https(u).replace(/&edge=curl/g, '');
    if (opts && opts.big) url += '&fife=w800';
    return url;
  }

  function norm(s) {
    return String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  async function getJSON(url, signal) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const onAbort = () => ctrl.abort();
    if (signal) signal.addEventListener('abort', onAbort);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) {
        const err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }

  /* ---------- Google Books ---------- */

  function fromGoogle(item) {
    const v = item.volumeInfo || {};
    const ids = v.industryIdentifiers || [];
    const isbn = (ids.find((x) => x.type === 'ISBN_13') || ids.find((x) => x.type === 'ISBN_10') || {}).identifier || '';
    const links = v.imageLinks || {};
    const covers = [];
    for (const k of ['extraLarge', 'large', 'medium']) if (links[k]) covers.push(googleCover(links[k]));
    if (links.thumbnail) covers.push(googleCover(links.thumbnail, { big: true }));
    if (isbn) covers.push(`${OL_COVERS}/isbn/${isbn}-L.jpg?default=false`);
    if (links.thumbnail) covers.push(googleCover(links.thumbnail));
    const sale = item.saleInfo || {};
    const priceInfo = sale.retailPrice || sale.listPrice;
    return {
      source: { type: 'google', id: item.id },
      title: v.title || '',
      author: (v.authors || []).join(', '),
      year: (v.publishedDate || '').slice(0, 4),
      pageCount: v.pageCount || v.printedPageCount || 0,
      genre: mapGenre(v.categories || []),
      description: cleanText(v.description || ''),
      covers: Array.from(new Set(covers)),
      isbn,
      price: priceInfo && priceInfo.amount != null ? { amount: priceInfo.amount, currency: priceInfo.currencyCode || 'TRY' } : null,
    };
  }

  function googleUrl(q, key, extra) {
    const p = new URLSearchParams(Object.assign({ q, maxResults: '8', printType: 'books', country: 'TR' }, extra || {}));
    if (key) p.set('key', key);
    return `${GOOGLE}?${p}`;
  }

  // Anahtarsız Google Books istekleri sık sık kota hatası (429) verir; o zaman bir süre Google'ı atla.
  let googleBlockedUntil = 0;

  async function searchGoogle(title, author, key, signal) {
    if (!key && Date.now() < googleBlockedUntil) return [];
    try {
      return await searchGoogleRaw(title, author, key, signal);
    } catch (e) {
      if (!key && (e.status === 429 || e.status === 403)) googleBlockedUntil = Date.now() + 15 * 60 * 1000;
      throw e;
    }
  }

  async function searchGoogleRaw(title, author, key, signal) {
    const queries = [];
    if (title && author) queries.push(`intitle:${title} inauthor:${author}`);
    queries.push([title, author].filter(Boolean).join(' '));
    for (const q of queries) {
      const data = await getJSON(googleUrl(q, key), signal);
      if (data.items && data.items.length) return data.items.map(fromGoogle);
    }
    return [];
  }

  async function googleDetails(c, key, signal) {
    if (!key && Date.now() < googleBlockedUntil) return c;
    const url = `${GOOGLE}/${encodeURIComponent(c.source.id)}${key ? `?key=${encodeURIComponent(key)}` : ''}`;
    const full = fromGoogle(await getJSON(url, signal));
    return Object.assign({}, c, {
      description: full.description || c.description,
      pageCount: full.pageCount || c.pageCount,
      genre: full.genre || c.genre,
      covers: Array.from(new Set(full.covers.concat(c.covers))),
      price: c.price || full.price,
    });
  }

  /* ---------- Open Library ---------- */

  const OL_FIELDS = 'key,title,subtitle,author_name,first_publish_year,number_of_pages_median,cover_i,subject';

  function fromOpenLibrary(doc) {
    return {
      source: { type: 'openlibrary', id: doc.key },
      title: doc.title || '',
      author: (doc.author_name || []).slice(0, 3).join(', '),
      year: doc.first_publish_year ? String(doc.first_publish_year) : '',
      pageCount: doc.number_of_pages_median || 0,
      genre: mapGenre(doc.subject || []),
      description: '',
      covers: doc.cover_i ? [`${OL_COVERS}/id/${doc.cover_i}-L.jpg`] : [],
      isbn: '',
      price: null,
    };
  }

  async function searchOpenLibrary(title, author, signal) {
    const attempts = [];
    const base = { limit: '8', fields: OL_FIELDS };
    if (title || author) {
      const p = Object.assign({}, base);
      if (title) p.title = title;
      if (author) p.author = author;
      attempts.push(p);
    }
    attempts.push(Object.assign({}, base, { q: [title, author].filter(Boolean).join(' ') }));
    for (const p of attempts) {
      const data = await getJSON(`${OL}/search.json?${new URLSearchParams(p)}`, signal);
      if (data.docs && data.docs.length) return data.docs.map(fromOpenLibrary);
    }
    return [];
  }

  async function openLibraryDetails(c, signal) {
    const key = c.source && c.source.type === 'openlibrary' ? c.source.id : c.olKey;
    if (!key || !/^\/works\/OL\w+$/.test(key)) return c;
    const w = await getJSON(`${OL}${key}.json`, signal);
    const d = w.description;
    const description = cleanText(typeof d === 'string' ? d : d && d.value);
    const covers = (w.covers || []).filter((n) => n > 0).slice(0, 2).map((n) => `${OL_COVERS}/id/${n}-L.jpg`);
    return Object.assign({}, c, {
      description: c.description || description,
      genre: c.genre || mapGenre(w.subjects || []),
      covers: Array.from(new Set(c.covers.concat(covers))),
    });
  }

  /* ---------- birleşik ---------- */

  function dedupeKey(c) {
    const author = norm(c.author).split(' ').pop() || '';
    return norm(c.title) + '|' + author;
  }

  /**
   * Başlık ve yazara göre arar. Sonuç: { items, errors }.
   * İki kaynak da başarısız olursa hata fırlatır.
   */
  async function search(title, author, opts) {
    const o = opts || {};
    const t = String(title || '').trim();
    const a = String(author || '').trim();
    if (!t && !a) return { items: [], errors: [] };
    const errors = [];
    const [g, ol] = await Promise.all([
      searchGoogle(t, a, o.googleApiKey, o.signal).catch((e) => { errors.push({ source: 'google', error: e }); return []; }),
      searchOpenLibrary(t, a, o.signal).catch((e) => { errors.push({ source: 'openlibrary', error: e }); return []; }),
    ]);
    if (errors.length === 2) {
      const err = new Error('Kitap araması yapılamadı. İnternet bağlantını kontrol et.');
      err.causes = errors;
      throw err;
    }
    const byKey = new Map();
    const items = [];
    for (const c of g) {
      const k = dedupeKey(c);
      if (byKey.has(k)) continue;
      byKey.set(k, c);
      items.push(c);
    }
    for (const c of ol) {
      const k = dedupeKey(c);
      const same = byKey.get(k);
      if (same) {
        // aynı kitap iki kaynakta da var: Google sonucuna Open Library kapağını ve özetini yedek olarak ekle
        same.covers = Array.from(new Set(same.covers.concat(c.covers)));
        same.olKey = c.source.id;
        if (!same.pageCount) same.pageCount = c.pageCount;
        if (!same.genre) same.genre = c.genre;
        continue;
      }
      byKey.set(k, c);
      items.push(c);
    }
    // kapağı olanlar önce gelsin (kendi kaynak sırasını koruyarak)
    const ranked = items.filter((c) => c.covers.length).concat(items.filter((c) => !c.covers.length));
    return { items: ranked.slice(0, 12), errors };
  }

  /** Seçilen sonucun ayrıntılarını (tam özet, büyük kapak) getirir. Hata olursa eldekini döndürür. */
  async function details(candidate, opts) {
    const o = opts || {};
    let c = Object.assign({}, candidate, { covers: (candidate.covers || []).slice() });
    if (c.source && c.source.type === 'google') {
      try { c = await googleDetails(c, o.googleApiKey, o.signal); } catch (e) { /* liste sonucuyla devam */ }
    }
    if (!c.description || !c.genre || (c.source && c.source.type === 'openlibrary')) {
      try { c = await openLibraryDetails(c, o.signal); } catch (e) { /* özet olmadan devam */ }
    }
    return c;
  }

  return { search, details, cleanText, mapGenre, fromGoogle, fromOpenLibrary };
});
