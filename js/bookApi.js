/*
 * Kitap Köşesi — kitap bilgisi ve kapak arama.
 * Open Library (anahtarsız) ve Google Books (isteğe bağlı API anahtarı ile) birlikte aranır.
 * Amazon ürün linki (ya da ISBN) yapıştırılırsa o baskı ISBN'iyle doğrudan bulunur.
 * Özet ve tür her zaman Türkçe verilir: Türkçe baskının yazısı, Türkçe Vikipedi ya da makine çevirisi (turkish()).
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
  const TRWIKI = 'https://tr.wikipedia.org';
  const MYMEMORY = 'https://api.mymemory.translated.net/get';
  const TIMEOUT_MS = 10000;

  // İngilizce tür/konu adlarını Türkçeye çevir. Sıra önemli: özelden genele.
  // Sonuç her zaman bu listedeki Türkçe adlardan biridir (ya da boş); yabancı dilde tür gösterilmez.
  const GENRES = [
    [/science[- ]?fiction|sci-fi|bilim ?kurgu/i, 'Bilim Kurgu'],
    [/dystop|distop/i, 'Distopya'],
    [/fantasy|fantastik/i, 'Fantastik'],
    [/horror|korku/i, 'Korku'],
    [/detective|mystery|crime fiction|crime stories|murder|polisiye|dedektif/i, 'Polisiye'],
    [/thriller|suspense|gerilim/i, 'Gerilim'],
    [/romance|love stories|romantik/i, 'Romantik'],
    [/historical fiction|fiction, historical|tarih[iî] roman|tarihsel roman/i, 'Tarihî Roman'],
    [/comics|graphic novel|manga|çizgi roman/i, 'Çizgi Roman'],
    [/juvenile|children|çocuk/i, 'Çocuk'],
    [/young adult|gençlik/i, 'Gençlik'],
    [/poetry|poems|şiir/i, 'Şiir'],
    [/\bplays\b|theat(?:er|re)|tiyatro/i, 'Tiyatro'],
    [/short stories|novella|öykü|hikâye|hikaye/i, 'Öykü'],
    [/humou?r|mizah/i, 'Mizah'],
    [/biography|autobiography|memoir|biyografi/i, 'Biyografi'],
    [/\bessays?\b|deneme/i, 'Deneme'],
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
  const GENRE_NAMES = new Set(GENRES.map((g) => g[1]));
  const FICTION_GENRES = new Set(['Bilim Kurgu', 'Distopya', 'Fantastik', 'Korku', 'Polisiye', 'Gerilim', 'Romantik', 'Tarihî Roman',
    'Çizgi Roman', 'Çocuk', 'Gençlik', 'Şiir', 'Tiyatro', 'Öykü', 'Mizah', 'Klasik']);

  /**
   * Kısa listelerde (Google kategorileri) en özel tür seçilir.
   * Uzun konu listelerinde (Open Library'de 100'e varan, karışık etiketler) en çok geçen tür seçilir;
   * tek bir etikete bakıp yanılmamak için özel bir roman türü en az iki etikette geçmelidir, yoksa "Roman" denir.
   */
  function mapGenre(list) {
    const items = (Array.isArray(list) ? list : [list]).filter(Boolean).map(String).slice(0, 120);
    if (!items.length) return '';
    if (items.length <= 6) {
      for (const [re, name] of GENRES) if (items.some((x) => re.test(x))) return name;
      return '';
    }
    const counts = new Map();
    for (const x of items) {
      const hit = GENRES.find(([re]) => re.test(x));
      if (hit) counts.set(hit[1], (counts.get(hit[1]) || 0) + 1);
    }
    if (!counts.size) return '';
    const order = (g) => GENRES.findIndex((r) => r[1] === g);
    const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0]));
    let fiction = 0;
    let other = 0;
    for (const [g, n] of counts) {
      if (g === 'Roman' || FICTION_GENRES.has(g)) fiction += n; else other += n;
    }
    if (fiction >= other) {
      const best = ranked.find(([g, n]) => FICTION_GENRES.has(g) && n >= 2);
      return best ? best[0] : 'Roman';
    }
    return (ranked.find(([g]) => g !== 'Roman' && !FICTION_GENRES.has(g)) || ranked[0])[0];
  }

  // Türkçe Vikipedi'nin kısa tanımından tür ("George Orwell'in distopik romanı")
  const TR_GENRE_TEXT = [
    [/bilim ?kurgu/i, 'Bilim Kurgu'],
    [/distop/i, 'Distopya'],
    [/fantastik|fantezi/i, 'Fantastik'],
    [/korku/i, 'Korku'],
    [/polisiye|dedektif/i, 'Polisiye'],
    [/gerilim/i, 'Gerilim'],
    [/aşk roman|romantik/i, 'Romantik'],
    [/tarih[iî] roman|tarihsel roman/i, 'Tarihî Roman'],
    [/çizgi roman|manga/i, 'Çizgi Roman'],
    [/çocuk (?:kitab|roman|edebiyat|öykü|masal)/i, 'Çocuk'],
    [/gençlik roman/i, 'Gençlik'],
    [/şiir/i, 'Şiir'],
    [/tiyatro/i, 'Tiyatro'],
    [/öykü|hikâye|hikaye|novella/i, 'Öykü'],
    [/mizah/i, 'Mizah'],
    [/otobiyografi|biyografi|anı kitab|anıları/i, 'Biyografi'],
    [/deneme/i, 'Deneme'],
    [/felsefe/i, 'Felsefe'],
    [/roman/i, 'Roman'],
  ];

  function genreFromTurkishText(texts) {
    for (const t of texts) {
      if (!t) continue;
      for (const [re, name] of TR_GENRE_TEXT) if (re.test(t)) return name;
    }
    return '';
  }

  /** Tür adı Türkçe listemizde mi? */
  function isTurkishGenre(g) { return GENRE_NAMES.has(String(g || '').trim()); }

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
    return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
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

  /* ---------- Türkçe özet ---------- */

  // yalnızca Türkçede geçen sık kelimeler ("de", "en", "o" gibi başka dillerde de olanlar yok)
  const TR_STOP = new Set(('ve bir bu ile için olarak gibi daha çok ama sonra kadar her şey kendi tarafından yılında '
    + 'olan olduğu onun ona adlı ise veya değil bile çünkü ancak şu onu bunu ilk büyük yeni artık hiç bunun').split(' '));
  // İngilizce ve diğer yaygın dillerin sık kelimeleri
  const FOREIGN_STOP = new Set(('the and of to in is that his her it with for as was he she on by an are from this which their '
    + 'who has have be at its into one when what about after they them been were will would can '
    + 'el la los las del que con por una une le les des du est der die das und ist mit von il di che').split(' '));
  const EN_ONLY = new Set('the and of to is that his her it with for was he she on by are from this which their who has have'.split(' '));

  function langScore(text) {
    const s = String(text || '').slice(0, 2000);
    const words = s.toLocaleLowerCase('tr').match(/\p{L}+/gu) || [];
    let tr = 0;
    let foreign = 0;
    let en = 0;
    for (const w of words) {
      if (TR_STOP.has(w)) tr += 1;
      else if (FOREIGN_STOP.has(w)) foreign += 1;
      if (EN_ONLY.has(w)) en += 1;
    }
    tr += (s.match(/[ğışĞİŞ]/g) || []).length; // bu harfler neredeyse yalnızca Türkçede var
    return { tr, foreign, en };
  }

  /** Metin Türkçe mi? (özetlerin dilini anlamak için kaba ama yeterli bir ölçü) */
  function isTurkish(text) {
    const { tr, foreign } = langScore(text);
    return tr >= 2 && tr > foreign * 1.5;
  }

  function isEnglish(text) {
    const { tr, en, foreign } = langScore(text);
    return en >= 3 && en * 2 >= foreign && en > tr;
  }

  /** Metni en fazla max karakterde, cümle sonunda keser. */
  function shortenText(text, max) {
    const s = String(text || '').trim();
    if (s.length <= max) return s;
    const cut = s.slice(0, max);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    return end > max * 0.5 ? cut.slice(0, end + 1).trim() : cut.replace(/\s+\S*$/, '').trim() + '…';
  }

  function byteLen(s) {
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : unescape(encodeURIComponent(s)).length;
  }

  /** Çeviri servisine gidecek parçalar: cümle sınırında, her biri en fazla max bayt. */
  function chunkText(text, max) {
    const sentences = String(text).replace(/\s+/g, ' ').match(/[^.!?]+(?:[.!?]+["'”’)]*|$)\s*/g) || [];
    const chunks = [];
    let cur = '';
    const push = () => { if (cur.trim()) chunks.push(cur.trim()); cur = ''; };
    for (const sentence of sentences) {
      if (cur && byteLen(cur + sentence) > max) push();
      if (byteLen(sentence) > max) {
        for (const word of sentence.split(' ')) {
          if (cur && byteLen(cur + ' ' + word) > max) push();
          cur += (cur ? ' ' : '') + word;
        }
        continue;
      }
      cur += sentence;
    }
    push();
    return chunks;
  }

  /**
   * İngilizce özeti Türkçeye çevirir (MyMemory ücretsiz çeviri servisi; anahtar istemez, IP başına günlük sınırı var).
   * Servis sınırı dolmuşsa ya da sonuç Türkçe değilse hata fırlatır.
   */
  async function translateToTurkish(text, signal) {
    const src = shortenText(cleanText(text), 1200);
    const out = [];
    for (const para of src.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean)) {
      const parts = [];
      for (const chunk of chunkText(para, 450)) {
        const d = await getJSON(`${MYMEMORY}?${new URLSearchParams({ q: chunk, langpair: 'en|tr' })}`, signal);
        const t = d && d.responseData && d.responseData.translatedText;
        if (Number(d && d.responseStatus) !== 200 || d.quotaFinished || !t || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(t)) {
          throw new Error('Çeviri servisi şu an çeviri yapmıyor.');
        }
        parts.push(cleanText(t));
      }
      out.push(parts.join(' '));
    }
    const result = out.join('\n\n').trim();
    if (!isTurkish(result)) throw new Error('Çeviri Türkçe gelmedi.');
    return result;
  }

  // kitap maddesi mi? (film, dizi, yazar maddesi değil)
  const WIKI_BOOK = /roman|kitab|kitap|öykü|hikâye|hikaye|novella|şiir|eser|yapıt|deneme|masal|anlatı|seri/i;
  const WIKI_NOT_BOOK = /film|dizi|albüm|şarkı|oyunu|opera|müzikal|anlam ayrımı|televizyon|karakter/i;

  /** 1984 → "bin dokuz yüz seksen dört" (Vikipedi'de sayı adlı kitaplar yazıyla geçer) */
  function numberToWords(n) {
    const ones = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
    const tens = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
    if (!(n > 0 && n < 10000)) return '';
    const th = Math.floor(n / 1000);
    const hu = Math.floor((n % 1000) / 100);
    return [
      th ? (th === 1 ? 'bin' : `${ones[th]} bin`) : '',
      hu ? (hu === 1 ? 'yüz' : `${ones[hu]} yüz`) : '',
      tens[Math.floor((n % 100) / 10)],
      ones[n % 10],
    ].filter(Boolean).join(' ');
  }

  /** Türkçe Vikipedi'de kitabın maddesi: Türkçe tanıtım paragrafı ve tür. Emin olunamazsa null. */
  async function wikiBook(title, author, signal) {
    const t = String(title || '').trim();
    if (!t) return null;
    const q = [t, author].filter(Boolean).join(' ');
    const data = await getJSON(`${TRWIKI}/w/rest.php/v1/search/page?${new URLSearchParams({ q, limit: '6' })}`, signal);
    const nt = norm(t);
    const tWords = nt.split(' ').filter(Boolean);
    const wanted = [nt];
    if (/^\d{1,4}$/.test(nt)) wanted.push(norm(numberToWords(Number(nt))));
    const last = norm(author).split(' ').filter(Boolean).pop() || '';
    const page = (data.pages || []).find((p) => {
      const d = String(p.description || '');
      if (!WIKI_BOOK.test(d) || WIKI_NOT_BOOK.test(d)) return false;
      const names = [p.title, p.matched_title].filter(Boolean).map((x) => norm(String(x).replace(/\s*\([^)]*\)\s*$/, '')));
      const titleOk = names.some((n) => wanted.includes(n) || (tWords.length >= 2 && n.split(' ').length >= 2 && (n.includes(nt) || nt.includes(n))));
      if (!titleOk) return false;
      const words = new Set(norm(d + ' ' + (p.excerpt || '')).split(' '));
      return !last || words.has(last) || tWords.length >= 2;
    });
    if (!page) return null;
    const sum = await getJSON(`${TRWIKI}/api/rest_v1/page/summary/${encodeURIComponent(page.key)}`, signal);
    const extract = cleanText(sum.extract || '');
    if (sum.type === 'disambiguation' || !extract || !isTurkish(extract)) return null;
    const first = (extract.match(/^[^.]*\./) || [extract])[0];
    return {
      description: shortenText(extract, 1000),
      genre: genreFromTurkishText([sum.description || page.description, first]),
    };
  }

  /** Google Books'ta aynı kitabın Türkçe bir baskısı varsa onun arka kapak yazısı. */
  function googleTurkish(title, author, key, signal) {
    return withGoogle(key, async () => {
      const q = [title ? `intitle:${title}` : '', author ? `inauthor:${author}` : ''].filter(Boolean).join(' ');
      if (!q) return null;
      const data = await getJSON(googleUrl(q, key, { langRestrict: 'tr', maxResults: '5' }), signal);
      const want = norm(title);
      const hit = (data.items || []).map(fromGoogle).find((c) => isTurkish(c.description) && (norm(c.title) === want || norm(c.title).startsWith(want + ' ')));
      return hit || null;
    }, null);
  }

  /**
   * Kitabın özetini ve türünü Türkçe yapar. Özet sırası:
   *   1) eldeki özet zaten Türkçeyse o,
   *   2) Google Books'taki Türkçe baskının arka kapak yazısı,
   *   3) Türkçe Vikipedi'deki maddenin tanıtım paragrafı,
   *   4) eldeki İngilizce özetin makine çevirisi.
   * Hiçbiri olmazsa özet boş kalır; yabancı dilde özet gösterilmez.
   * Sonuç: { description, genre, descriptionSource: 'original' | 'google' | 'wikipedia' | 'translation' | '' }
   */
  async function turkish(book, opts) {
    const o = opts || {};
    const c = book || {};
    let description = isTurkish(c.description) ? String(c.description) : '';
    let source = description ? 'original' : '';
    let genre = isTurkishGenre(c.genre) ? c.genre : mapGenre([c.genre]);
    if (!description || !genre || genre === 'Roman') {
      const [g, w] = await Promise.all([
        description ? null : googleTurkish(c.title, c.author, o.googleApiKey, o.signal).catch(() => null),
        wikiBook(c.title, c.author, o.signal).catch(() => null),
      ]);
      if (!description && g) { description = g.description; source = 'google'; }
      if (!description && w) { description = w.description; source = 'wikipedia'; }
      if (w && w.genre && (!genre || (genre === 'Roman' && w.genre !== 'Roman'))) genre = w.genre;
      if (!genre && g && g.genre) genre = g.genre;
    }
    if (!description && c.description && isEnglish(c.description)) {
      try {
        description = await translateToTurkish(c.description, o.signal);
        source = 'translation';
      } catch (e) { /* çeviri yoksa özet boş kalır */ }
    }
    return { description, genre: genre || '', descriptionSource: source };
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
    // özet ve tür Türkçe
    if (o.turkish !== false) {
      try {
        const tr = await turkish(c, o);
        c.description = tr.description;
        c.genre = tr.genre;
        c.descriptionSource = tr.descriptionSource;
      } catch (e) {
        if (!isTurkish(c.description)) c.description = '';
        if (!isTurkishGenre(c.genre)) c.genre = '';
      }
    }
    return c;
  }

  return {
    search, details, cleanText, mapGenre, fromGoogle, fromOpenLibrary,
    parseBookLink, toIsbn13, isbn13to10, amazonCovers, SHORT_LINK_MSG,
    turkish, isTurkish, isTurkishGenre, translateToTurkish, chunkText, shortenText,
    googleLimited: () => Date.now() < googleBlockedUntil,
  };
});
