/*
 * Kitap Köşesi — kitap bilgisi ve kapak arama.
 * Open Library (anahtarsız) ve Google Books (isteğe bağlı API anahtarı ile) birlikte aranır.
 * Amazon ürün linki (ya da ISBN) yapıştırılırsa o baskı ISBN'iyle doğrudan bulunur.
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

  /* ---------- ISBN ve Amazon linki ---------- */

  function isbn10Valid(s) {
    if (!/^\d{9}[\dX]$/.test(s)) return false;
    let sum = 0;
    for (let i = 0; i < 10; i++) sum += (s[i] === 'X' ? 10 : Number(s[i])) * (10 - i);
    return sum % 11 === 0;
  }

  function isbn13Valid(s) {
    if (!/^97[89]\d{10}$/.test(s)) return false;
    let sum = 0;
    for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
    return sum % 10 === 0;
  }

  /** Geçerli 10 ya da 13 haneli ISBN'i 13 haneli biçime çevirir; geçersizse ''. */
  function toIsbn13(raw) {
    const s = String(raw || '').replace(/[\s-]/g, '').toUpperCase();
    if (isbn13Valid(s)) return s;
    if (!isbn10Valid(s)) return '';
    const core = '978' + s.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 ? 3 : 1);
    return core + ((10 - (sum % 10)) % 10);
  }

  /** 978 ile başlayan ISBN-13'ün 10 haneli karşılığı (Amazon'da basılı kitabın ürün kodu genelde budur). */
  function isbn13to10(s) {
    if (!/^978\d{10}$/.test(s)) return '';
    const core = s.slice(3, 12);
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += Number(core[i]) * (10 - i);
    const c = (11 - (sum % 11)) % 11;
    return core + (c === 10 ? 'X' : String(c));
  }

  function isbnInText(text) {
    const t = String(text || '');
    for (const m of t.matchAll(/(?:^|[^\d])(97[89](?:[\s-]?\d){10})(?!\d)/g)) {
      const v = toIsbn13(m[1]);
      if (v) return v;
    }
    // yalnızca ISBN-10 yazılmışsa (ör. "ISBN 975-363-802-7")
    const only = t.trim().replace(/^isbn(?:-1[03])?\s*:?\s*/i, '');
    return /^(?:\d[\s-]?){9}[\dXx]$/.test(only) ? toIsbn13(only) : '';
  }

  const AMAZON_HOST = /(^|\.)amazon\.[a-z]{2,3}(\.[a-z]{2})?$/i;
  const SHORT_HOST = /^(www\.)?(amzn\.(eu|to|asia|com|in)|a\.co)$/i;
  const ASIN_PATH = /\/(?:dp|gp\/product|gp\/aw\/d|o\/ASIN|exec\/obidos\/ASIN|gp\/offer-listing|product-reviews)\/([A-Z0-9]{10})(?=[/?#;]|$)/i;

  function findAmazonUrl(text) {
    for (const token of String(text || '').split(/\s+/)) {
      let t = token.replace(/^[(<[«"'“‘]+/, '').replace(/[)>\]»"'”’.,;:!?]+$/, '');
      if (!t) continue;
      if (!/^https?:\/\//i.test(t)) {
        if (!/^((www|m|smile)\.)?(amazon\.[a-z.]{2,7}\/|amzn\.[a-z]{2,5}\/|a\.co\/)/i.test(t)) continue;
        t = 'https://' + t;
      }
      let url;
      try { url = new URL(t); } catch (e) { continue; }
      if (AMAZON_HOST.test(url.hostname) || SHORT_HOST.test(url.hostname)) return { url, token };
    }
    return null;
  }

  function slugText(seg) {
    let s = String(seg || '');
    try { s = decodeURIComponent(s); } catch (e) { /* olduğu gibi kullan */ }
    s = s.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    // sondaki baskı türü kelimeleri ("…-ebook", "…-Kindle-Edition") ada dahil değil
    s = s.replace(/(?:\s(?:ebook|e kitap|kindle|edition|paperback|hardcover|ciltsiz|ciltli|karton|kapak))+$/i, '').trim();
    return /\p{L}{2,}/u.test(s) && s.length >= 3 ? s : '';
  }

  // Amazon sayfa başlığı / paylaşım metninden gelen gereksiz kısımlar
  // (Türkçe harflerde \b çalışmadığı için kelime sınırları boşlukla yazıldı.)
  const SHARE_NOISE = [
    /amazon(?:\.[a-z]{2,3}){1,2}(?:['’]?(?:da|de|ta|te|dan|den))?/gi,
    /amazon['’]?(?:da|de)(?=\s|$)/gi,
    /(?:^|\s)(?:bu|şu)\s+ürün[eü]?\s+(?:bir\s+)?göz\s+at(?:ın)?!?/gi,
    /(?:^|\s)göz\s+at(?:ın)?!?(?=\s|$)/gi,
    /(?:^|\s)check\s+(?:this\s+)?out(?:\s+this\s+(?:product|item|deal))?(?:\s+on)?(?=\s|$)/gi,
    /(?:^|\s)(?:on|at)\s+amazon(?=\s|$)/gi,
  ];
  const GENERIC_PART = /^(?:kitap|kitaplar|books?|kindle(?:\s+(?:edition|sürümü|store|e-?kitap))?|e-?kitap|ebook|ciltsiz|ciltli|karton kapak|paperback|hardcover|mass market paperback|taschenbuch|gebundene ausgabe|broché|poche|tapa blanda)$/i;

  /** "Ali, Sabahattin" → "Sabahattin Ali" */
  function fixName(s) {
    const m = String(s || '').match(/^([^,;]+),\s*([^,;]+)$/);
    if (m && m[1].trim().split(/\s+/).length <= 3 && m[2].trim().split(/\s+/).length <= 3) return `${m[2].trim()} ${m[1].trim()}`;
    return String(s || '').trim();
  }

  function shareTextGuess(text) {
    let s = String(text || '');
    for (const re of SHARE_NOISE) s = s.replace(re, ' ');
    const parts = s.split(/\s*[:|\n]\s*|\s+[-–—]\s+/)
      .map((x) => x.replace(/^[\s"'“”‘’()[\].,;!?]+|[\s"'“”‘’()[\].,;!?]+$/g, '').replace(/\s+/g, ' '))
      .filter((x) => x && !GENERIC_PART.test(x) && !/^(?:isbn\s*)?[\dXx\s-]{10,17}$/i.test(x) && /[\p{L}\p{N}]/u.test(x));
    if (!parts.length) return { title: '', author: '' };
    if (parts.length === 1) return { title: parts[0], author: '' };
    return { title: parts.slice(0, -1).join(': '), author: fixName(parts[parts.length - 1]) };
  }

  /**
   * Metindeki Amazon linkini ve/veya ISBN'i çözer. İkisi de yoksa null döner.
   * Amazon sayfasının kendisi okunmaz (tarayıcı izin vermez); her şey linkin ve metnin içinden çıkarılır.
   * Sonuç: { url, host, short, asin, isbn, slug, title, author }
   */
  function parseBookLink(text) {
    const src = String(text || '');
    const found = findAmazonUrl(src);
    const rest = found ? src.replace(found.token, ' ') : src;
    const out = { url: '', host: '', short: false, asin: '', isbn: '', slug: '', title: '', author: '' };
    if (found) {
      const u = found.url;
      out.url = u.href;
      out.host = u.hostname.replace(/^(www|m|smile)\./i, '');
      out.short = SHORT_HOST.test(u.hostname);
      const m = u.pathname.match(ASIN_PATH);
      if (m) {
        out.asin = m[1].toUpperCase();
        // ürün kodundan önceki okunur ad: /Kurk-Mantolu-Madonna-Sabahattin-Ali/dp/9753638027
        const segs = u.pathname.slice(0, m.index).split('/').filter(Boolean);
        out.slug = slugText(segs[segs.length - 1]);
      } else {
        const q = u.searchParams.get('asin') || u.searchParams.get('ASIN');
        if (q && /^[A-Z0-9]{10}$/i.test(q)) out.asin = q.toUpperCase();
      }
      if (!out.slug) out.slug = slugText(u.searchParams.get('k') || u.searchParams.get('field-keywords') || '');
      if (out.asin) out.isbn = toIsbn13(out.asin);
    }
    if (!out.isbn) out.isbn = isbnInText(rest);
    if (!found && !out.isbn) return null;
    const guess = shareTextGuess(rest);
    // ISBN'in kendisi kitap adı sayılmaz
    if (!found && guess.title && isbnInText(guess.title)) guess.title = '';
    out.title = guess.title;
    out.author = guess.author;
    return out;
  }

  /** Amazon'un ürün koduna göre kapak resmi adresleri (sayfadaki kapağın aynısı). */
  function amazonCovers(asin) {
    if (!/^[A-Z0-9]{10}$/.test(asin || '')) return [];
    return [
      `https://images-na.ssl-images-amazon.com/images/P/${asin}.01.LZZZZZZZ.jpg`,
      `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_.jpg`,
    ];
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

  async function withGoogle(key, fn, skipped) {
    if (!key && Date.now() < googleBlockedUntil) return skipped;
    try {
      return await fn();
    } catch (e) {
      if (!key && (e.status === 429 || e.status === 403)) googleBlockedUntil = Date.now() + 15 * 60 * 1000;
      throw e;
    }
  }

  function searchGoogle(title, author, key, signal) {
    return withGoogle(key, () => searchGoogleRaw(title, author, key, signal), []);
  }

  /** ISBN ile tek baskı: yalnızca ISBN'i gerçekten tutan sonuç kabul edilir. */
  function googleByIsbn(isbn13, key, signal) {
    return withGoogle(key, async () => {
      const data = await getJSON(googleUrl(`isbn:${isbn13}`, key, { maxResults: '5' }), signal);
      const items = data.items || [];
      const wanted = [isbn13, isbn13to10(isbn13)].filter(Boolean);
      const hit = items.find((it) => ((it.volumeInfo || {}).industryIdentifiers || [])
        .some((x) => wanted.includes(String(x.identifier || '').replace(/-/g, '').toUpperCase())));
      const item = hit || (items.length === 1 ? items[0] : null);
      return item ? fromGoogle(item) : null;
    }, null);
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
    const key = c.source && c.source.type === 'openlibrary' && c.source.id ? c.source.id : c.olKey;
    if (!key || !/^\/works\/OL\w+$/.test(key)) return c;
    const w = await getJSON(`${OL}${key}.json`, signal);
    const d = w.description;
    const description = cleanText(typeof d === 'string' ? d : d && d.value);
    const covers = (w.covers || []).filter((n) => n > 0).slice(0, 2).map((n) => `${OL_COVERS}/id/${n}-L.jpg`);
    let author = c.author;
    if (!author) {
      // baskı kaydında yazar adı yoksa eserin ilk yazarını getir
      const ak = ((w.authors || [])[0] || {}).author;
      const akey = ak && ak.key;
      if (akey && /^\/authors\/OL\w+$/.test(akey)) {
        try { author = String((await getJSON(`${OL}${akey}.json`, signal)).name || ''); } catch (e) { /* yazarsız devam */ }
      }
    }
    return Object.assign({}, c, {
      author,
      description: c.description || description,
      genre: c.genre || mapGenre(w.subjects || []),
      covers: Array.from(new Set(c.covers.concat(covers))),
    });
  }

  /**
   * ISBN ile Open Library'deki baskı kaydı. Baskı kaydında eksik kalan yazar/sayfa/tür,
   * aynı ISBN'le yapılan arama sonucundan (eserin genel bilgisi) tamamlanır.
   */
  async function openLibraryByIsbn(isbn13, signal) {
    const keys = ['ISBN:' + isbn13];
    const i10 = isbn13to10(isbn13);
    if (i10) keys.push('ISBN:' + i10);
    const p = new URLSearchParams({ bibkeys: keys.join(','), format: 'json', jscmd: 'details' });
    const q = new URLSearchParams({ isbn: isbn13, fields: OL_FIELDS, limit: '1' });
    const [data, found] = await Promise.all([
      getJSON(`${OL}/api/books?${p}`, signal),
      getJSON(`${OL}/search.json?${q}`, signal).catch(() => null),
    ]);
    const doc = found && found.docs && found.docs[0] ? fromOpenLibrary(found.docs[0]) : null;
    const hit = keys.map((k) => data && data[k]).find((x) => x && x.details);
    if (!hit) return doc ? Object.assign(doc, { isbn: isbn13, olKey: doc.source.id }) : null;
    const d = hit.details;
    const works = ((d.works || []).map((w) => w && w.key).find((k) => /^\/works\/OL\w+$/.test(k || ''))) || (doc ? doc.source.id : '');
    let author = (d.authors || []).map((a) => a && a.name).filter(Boolean).slice(0, 3).join(', ');
    if (!author && doc) author = doc.author;
    if (!author && d.by_statement) author = cleanText(d.by_statement).replace(/^by\s+/i, '').replace(/[.;,\s]+$/, '');
    const desc = d.description;
    const pages = d.number_of_pages || Number((String(d.pagination || '').match(/(\d{2,5})\s*(?:p|s|sayfa)/i) || [])[1]) || (doc ? doc.pageCount : 0);
    return {
      source: { type: 'openlibrary', id: works },
      olKey: works,
      title: d.title || (doc ? doc.title : ''),
      author,
      year: (String(d.publish_date || '').match(/\d{4}/) || [''])[0],
      pageCount: pages,
      genre: mapGenre((d.subjects || []).map((x) => (typeof x === 'string' ? x : x && x.name))) || (doc ? doc.genre : ''),
      description: cleanText(typeof desc === 'string' ? desc : desc && desc.value),
      covers: (d.covers || []).filter((n) => n > 0).slice(0, 2).map((n) => `${OL_COVERS}/id/${n}-L.jpg`),
      isbn: isbn13,
      price: null,
    };
  }

  /* ---------- birleşik ---------- */

  function dedupeKey(c) {
    const author = norm(c.author).split(' ').pop() || '';
    return norm(c.title) + '|' + author;
  }

  function uniq(list) { return Array.from(new Set(list.filter(Boolean))); }

  function searchFailed(causes) {
    const err = new Error('Kitap araması yapılamadı. İnternet bağlantını kontrol et.');
    err.causes = causes;
    return err;
  }

  /**
   * Başlık ve yazara göre arar. Sonuç: { items, errors, link?, exact? }.
   * Başlık alanında Amazon linki ya da ISBN varsa önce o baskı aranır (searchByLink).
   * İki kaynak da başarısız olursa hata fırlatır.
   */
  async function search(title, author, opts) {
    const o = opts || {};
    const t = String(title || '').trim();
    const a = String(author || '').trim();
    if (!t && !a) return { items: [], errors: [] };
    const link = t ? parseBookLink(t) : null;
    if (link) return searchByLink(link, a, o);
    return textSearch(t, a, o);
  }

  async function textSearch(t, a, o) {
    const errors = [];
    const [g, ol] = await Promise.all([
      searchGoogle(t, a, o.googleApiKey, o.signal).catch((e) => { errors.push({ source: 'google', error: e }); return []; }),
      searchOpenLibrary(t, a, o.signal).catch((e) => { errors.push({ source: 'openlibrary', error: e }); return []; }),
    ]);
    if (errors.length === 2) throw searchFailed(errors);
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

  /* ---------- Amazon linki / ISBN ile arama ---------- */

  const SHORT_LINK_MSG = 'Kısa Amazon linkleri (amzn.eu/…, amzn.to/…) tarayıcıdan açılamıyor. '
    + 'Linki tarayıcında aç, adres çubuğundaki uzun adresi (…/dp/… içeren) kopyalayıp buraya yapıştır.';

  /** Aynı kitap mı? Sonucun adındaki tüm kelimeler ve yazarın soyadı linkteki metinde geçiyorsa evet. */
  function matchesWords(c, words) {
    const tw = norm(c.title).split(' ').filter(Boolean);
    if (!tw.length || !tw.every((w) => words.has(w))) return false;
    const last = norm(c.author).split(' ').filter(Boolean).pop();
    return !last || words.has(last);
  }

  /**
   * Linkten ya da ISBN'den kitap bulur.
   * - ISBN biliniyorsa (Amazon'da basılı kitabın ürün kodu ISBN-10'dur) Google Books + Open Library'de o baskı aranır:
   *   bulunursa tek ve kesin sonuç döner (exact: true).
   * - Bulunamazsa linkteki/metindeki ada göre normal arama yapılır; en üste linkteki baskının kapağını taşıyan bir aday konur.
   */
  async function searchByLink(link, authorHint, o) {
    const lead = amazonCovers(link.asin);
    const meta = { url: link.url, host: link.host, asin: link.asin, isbn: link.isbn, short: link.short };
    const errors = [];
    if (link.isbn) {
      const [g, ol] = await Promise.all([
        googleByIsbn(link.isbn, o.googleApiKey, o.signal).catch((e) => { errors.push({ source: 'google', error: e }); return null; }),
        openLibraryByIsbn(link.isbn, o.signal).catch((e) => { errors.push({ source: 'openlibrary', error: e }); return null; }),
      ]);
      if (g || ol) {
        const c = Object.assign({}, g || ol);
        if (g && ol) {
          for (const k of ['title', 'author', 'year', 'pageCount', 'genre', 'description']) c[k] = g[k] || ol[k];
          c.olKey = ol.olKey;
        }
        c.isbn = link.isbn;
        c.covers = uniq(lead.concat(g ? g.covers : [], ol ? ol.covers : [], [`${OL_COVERS}/isbn/${link.isbn}-L.jpg?default=false`]));
        c.leadCovers = lead;
        c.fromLink = true;
        return { items: [c], errors, link: meta, exact: true };
      }
    }

    const qTitle = link.title || link.slug;
    const qAuthor = authorHint || link.author;
    if (!qTitle && !qAuthor) {
      if (link.short) { const e = new Error(SHORT_LINK_MSG); e.code = 'SHORT_LINK'; throw e; }
      if (link.isbn && errors.length === 2) throw searchFailed(errors);
      if (!link.isbn && !link.asin) {
        const e = new Error('Bu linkte kitap bilgisi bulamadık. Amazon\'da kitabın kendi sayfasının linkini yapıştır.');
        e.code = 'NO_PRODUCT';
        throw e;
      }
    }

    let res = { items: [], errors: [] };
    if (qTitle || qAuthor) {
      try { res = await textSearch(qTitle, qAuthor, o); } catch (e) {
        if (!lead.length && !link.isbn) throw e;
        res = { items: [], errors: e.causes || [] };
      }
    }
    const items = res.items.slice();
    if (lead.length || link.isbn) {
      // linkteki baskı için bir aday: aynı kitap aramada çıktıysa bilgiler ondan, kapak linkteki baskıdan
      const words = new Set(norm([qTitle, qAuthor, link.slug].join(' ')).split(' ').filter(Boolean));
      const idx = items.findIndex((c) => matchesWords(c, words));
      const match = idx >= 0 ? items.splice(idx, 1)[0] : null;
      const c = match ? Object.assign({}, match) : {
        source: { type: 'amazon', id: link.asin || link.isbn },
        title: qTitle || '', author: qAuthor || '', year: '', pageCount: 0, genre: '', description: '', covers: [], price: null,
        partial: true,
      };
      c.isbn = link.isbn || c.isbn || '';
      c.covers = uniq(lead.concat(link.isbn ? [`${OL_COVERS}/isbn/${link.isbn}-L.jpg?default=false`] : [], c.covers));
      c.leadCovers = lead;
      c.fromLink = true;
      c.approx = !!match;
      items.unshift(c);
    }
    return { items: items.slice(0, 12), errors: errors.concat(res.errors), link: meta, exact: false };
  }

  /** Seçilen sonucun ayrıntılarını (tam özet, büyük kapak) getirir. Hata olursa eldekini döndürür. */
  async function details(candidate, opts) {
    const o = opts || {};
    let c = Object.assign({}, candidate, { covers: (candidate.covers || []).slice() });
    if (c.source && c.source.type === 'google') {
      try { c = await googleDetails(c, o.googleApiKey, o.signal); } catch (e) { /* liste sonucuyla devam */ }
    }
    if (!c.description || !c.genre || !c.author || (c.source && c.source.type === 'openlibrary')) {
      try { c = await openLibraryDetails(c, o.signal); } catch (e) { /* özet olmadan devam */ }
    }
    // linkteki baskının kapağı her zaman önde kalsın
    if (candidate.leadCovers && candidate.leadCovers.length) c.covers = uniq(candidate.leadCovers.concat(c.covers));
    return c;
  }

  return {
    search, details, cleanText, mapGenre, fromGoogle, fromOpenLibrary,
    parseBookLink, toIsbn13, isbn13to10, amazonCovers, SHORT_LINK_MSG,
  };
});
