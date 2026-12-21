const test = require('node:test');
const assert = require('node:assert/strict');
const BookApi = require('../js/bookApi.js');

test('açıklamalardaki HTML ve bağlantılar düz metne çevrilir', () => {
  assert.equal(BookApi.cleanText('<p>Bir <b>roman</b>.</p><p>İkinci paragraf &amp; son</p>'), 'Bir roman.\nİkinci paragraf & son');
  assert.equal(BookApi.cleanText('Satır<br/>alt satır'), 'Satır\nalt satır');
  assert.equal(BookApi.cleanText('Özet [burada](https://x.y) ----------\nbağlantılar'), 'Özet burada ----------\nbağlantılar');
  assert.equal(BookApi.cleanText('Özet\n----------\n[1]: https://x'), 'Özet');
});

test('türler Türkçeye çevrilir', () => {
  assert.equal(BookApi.mapGenre(['Fiction / Science Fiction / General']), 'Bilim Kurgu');
  assert.equal(BookApi.mapGenre(['Fiction']), 'Roman');
  assert.equal(BookApi.mapGenre(['Detective and mystery stories', 'Fiction']), 'Polisiye');
  assert.equal(BookApi.mapGenre([]), '');
});

test('Google Books sonucu kitaba çevrilir, kapak adresleri https olur', () => {
  const c = BookApi.fromGoogle({
    id: 'abc',
    volumeInfo: {
      title: 'Kürk Mantolu Madonna', authors: ['Sabahattin Ali'], pageCount: 160, categories: ['Fiction'],
      description: '<p>Raif Efendi...</p>', publishedDate: '2019-03-01',
      industryIdentifiers: [{ type: 'ISBN_13', identifier: '9789753638029' }],
      imageLinks: { thumbnail: 'http://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api' },
    },
    saleInfo: { retailPrice: { amount: 120, currencyCode: 'TRY' } },
  });
  assert.equal(c.title, 'Kürk Mantolu Madonna');
  assert.equal(c.author, 'Sabahattin Ali');
  assert.equal(c.genre, 'Roman');
  assert.equal(c.year, '2019');
  assert.equal(c.description, 'Raif Efendi...');
  assert.ok(c.covers.every((u) => u.startsWith('https://')));
  assert.ok(c.covers.some((u) => u.includes('covers.openlibrary.org/b/isbn/9789753638029')));
  assert.ok(!c.covers.some((u) => u.includes('edge=curl')));
  assert.deepEqual(c.price, { amount: 120, currency: 'TRY' });
});

/* ---------- Amazon linki ve ISBN ---------- */

test('ISBN-10 ve ISBN-13 doğrulanır, 13 haneye çevrilir', () => {
  assert.equal(BookApi.toIsbn13('9753638027'), '9789753638029');
  assert.equal(BookApi.toIsbn13('975-363-802-7'), '9789753638029');
  assert.equal(BookApi.toIsbn13('978-0-451-52493-5'), '9780451524935');
  assert.equal(BookApi.toIsbn13('9753638028'), ''); // kontrol hanesi yanlış
  assert.equal(BookApi.toIsbn13('B0CXYZ1234'), ''); // Kindle ürün kodu ISBN değil
  assert.equal(BookApi.isbn13to10('9789753638029'), '9753638027');
  assert.equal(BookApi.isbn13to10('9791234567896'), '');
});

test('Amazon linkinden ürün kodu, ISBN ve okunur ad çıkarılır', () => {
  const a = BookApi.parseBookLink('https://www.amazon.com.tr/K%C3%BCrk-Mantolu-Madonna-Sabahattin-Ali/dp/9753638027/ref=sr_1_1?keywords=kurk');
  assert.equal(a.host, 'amazon.com.tr');
  assert.equal(a.asin, '9753638027');
  assert.equal(a.isbn, '9789753638029');
  assert.equal(a.slug, 'Kürk Mantolu Madonna Sabahattin Ali');
  assert.equal(a.short, false);

  assert.equal(BookApi.parseBookLink('amazon.com/gp/product/0451524934?psc=1').isbn, '9780451524935');
  assert.equal(BookApi.parseBookLink('https://www.amazon.com.tr/gp/aw/d/6053609188').isbn, '9786053609186');
  assert.equal(BookApi.parseBookLink('Şuna bak: https://www.amazon.de/-/en/dp/0451524934/.').asin, '0451524934');

  const kindle = BookApi.parseBookLink('https://www.amazon.com.tr/Sefiller-Victor-Hugo-ebook/dp/B0CXYZ1234');
  assert.equal(kindle.asin, 'B0CXYZ1234');
  assert.equal(kindle.isbn, '');
  assert.equal(kindle.slug, 'Sefiller Victor Hugo');
});

test('paylaşım metni ve kısa link: ad ve yazar metinden alınır', () => {
  const s = BookApi.parseBookLink('Kürk Mantolu Madonna : Ali, Sabahattin: Amazon.com.tr: Kitap https://amzn.eu/d/4xYz1Ab');
  assert.equal(s.short, true);
  assert.equal(s.title, 'Kürk Mantolu Madonna');
  assert.equal(s.author, 'Sabahattin Ali');
  const bare = BookApi.parseBookLink("Amazon'da bu ürüne göz atın https://amzn.eu/d/4xYz1Ab");
  assert.equal(bare.title, '');
  assert.equal(bare.author, '');
  const us = BookApi.parseBookLink('1984: George Orwell: 9780451524935: Amazon.com: Books');
  assert.equal(us.isbn, '9780451524935');
  assert.equal(us.title, '1984');
  assert.equal(us.author, 'George Orwell');
});

test('link ya da ISBN yoksa normal aramaya bırakılır', () => {
  assert.equal(BookApi.parseBookLink('Kürk Mantolu Madonna'), null);
  assert.equal(BookApi.parseBookLink('1984'), null);
  assert.equal(BookApi.parseBookLink('https://example.com/dp/9753638027'), null);
  assert.equal(BookApi.parseBookLink('ISBN 975-363-802-7').isbn, '9789753638029');
});

function mockFetch(routes) {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url) => {
    calls.push(String(url));
    for (const [re, body] of routes) {
      if (re.test(String(url))) {
        const value = typeof body === 'function' ? body(String(url)) : body;
        if (typeof value === 'number') return { ok: false, status: value, json: async () => ({}) };
        return { ok: true, status: 200, json: async () => value };
      }
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { calls, restore: () => { global.fetch = original; } };
}

const OL_EDITION = {
  'ISBN:9789753638029': {
    details: {
      title: 'Kürk Mantolu Madonna', authors: [{ key: '/authors/OL1A', name: 'Sabahattin Ali' }],
      number_of_pages: 160, publish_date: '2019', covers: [123], works: [{ key: '/works/OL9W' }], subjects: ['Fiction'],
    },
  },
};

test('Amazon linki: ISBN ile o baskı bulunur, Amazon kapağı önde gelir', async () => {
  const m = mockFetch([
    [/googleapis\.com\/books\/v1\/volumes\?/, (u) => {
      assert.match(decodeURIComponent(u), /q=isbn:9789753638029/);
      return { items: [{ id: 'g1', volumeInfo: {
        title: 'Kürk Mantolu Madonna', authors: ['Sabahattin Ali'], pageCount: 160, categories: ['Fiction'],
        description: 'Raif Efendi…', industryIdentifiers: [{ type: 'ISBN_13', identifier: '9789753638029' }],
      } }] };
    }],
    [/openlibrary\.org\/api\/books/, OL_EDITION],
  ]);
  try {
    const res = await BookApi.search('https://www.amazon.com.tr/K%C3%BCrk-Mantolu-Madonna-Sabahattin-Ali/dp/9753638027/ref=sr_1_1', '', {});
    assert.equal(res.exact, true);
    assert.equal(res.items.length, 1);
    const c = res.items[0];
    assert.equal(c.title, 'Kürk Mantolu Madonna');
    assert.equal(c.author, 'Sabahattin Ali');
    assert.equal(c.pageCount, 160);
    assert.equal(c.isbn, '9789753638029');
    assert.equal(c.description, 'Raif Efendi…');
    assert.match(c.covers[0], /images-na\.ssl-images-amazon\.com\/images\/P\/9753638027\./);
    assert.ok(c.covers.some((u) => u.includes('covers.openlibrary.org/b/id/123-L.jpg')));
    assert.ok(!m.calls.some((u) => /amazon\./.test(u)), 'Amazon sayfası istenmez');
  } finally { m.restore(); }
});

test('Amazon linki: Google yoksa Open Library baskısı yeter; ayrıntıda Amazon kapağı önde kalır', async () => {
  const m = mockFetch([
    [/googleapis\.com/, { totalItems: 0 }],
    [/openlibrary\.org\/api\/books/, OL_EDITION],
    [/openlibrary\.org\/search\.json\?isbn=9789753638029/, { docs: [{ key: '/works/OL9W', title: 'Kürk Mantolu Madonna', author_name: ['Sabahattin Ali'], number_of_pages_median: 176 }] }],
    [/openlibrary\.org\/works\/OL9W\.json/, { description: { value: 'Raif Efendi\'nin sessiz hayatını ve büyük aşkını anlatan bir roman.' }, covers: [456] }],
  ]);
  try {
    const res = await BookApi.search('https://www.amazon.com.tr/dp/9753638027', '', {});
    assert.equal(res.exact, true);
    const full = await BookApi.details(res.items[0], {});
    assert.equal(full.description, 'Raif Efendi\'nin sessiz hayatını ve büyük aşkını anlatan bir roman.');
    assert.equal(full.descriptionSource, 'original');
    assert.equal(full.genre, 'Roman');
    assert.match(full.covers[0], /amazon\.com\/images\/P\/9753638027\./);
  } finally { m.restore(); }
});

test('baskı kaydında yazar ve sayfa yoksa aynı ISBN araması tamamlar', async () => {
  const m = mockFetch([
    [/googleapis\.com/, 429],
    [/openlibrary\.org\/api\/books/, { 'ISBN:9780451524935': { details: { title: '1984', covers: [1], works: [{ key: '/works/OL1W' }], publish_date: '1961' } } }],
    [/openlibrary\.org\/search\.json\?isbn=9780451524935/, { docs: [{ key: '/works/OL1W', title: '1984', author_name: ['George Orwell'], number_of_pages_median: 314 }] }],
  ]);
  try {
    const res = await BookApi.search('https://www.amazon.com/dp/0451524934', '', {});
    assert.equal(res.exact, true);
    assert.equal(res.items[0].author, 'George Orwell');
    assert.equal(res.items[0].pageCount, 314);
    assert.equal(res.items[0].year, '1961');
  } finally { m.restore(); }
});

test('ISBN kayıtlarda yoksa linkteki ada göre aranır; ilk aday linkteki kapakla gelir', async () => {
  const m = mockFetch([
    [/googleapis\.com/, { totalItems: 0 }],
    [/openlibrary\.org\/api\/books/, {}],
    [/openlibrary\.org\/search\.json\?isbn=/, { docs: [] }],
    [/openlibrary\.org\/search\.json/, { docs: [
      { key: '/works/OL2W', title: 'Başka Bir Kitap', author_name: ['Biri'] },
      { key: '/works/OL9W', title: 'Kürk Mantolu Madonna', author_name: ['Sabahattin Ali'], number_of_pages_median: 160, cover_i: 9 },
    ] }],
  ]);
  try {
    const res = await BookApi.search('https://www.amazon.com.tr/K%C3%BCrk-Mantolu-Madonna-Sabahattin-Ali/dp/9753638027', '', {});
    assert.equal(res.exact, false);
    const first = res.items[0];
    assert.equal(first.fromLink, true);
    assert.equal(first.approx, true);
    assert.equal(first.title, 'Kürk Mantolu Madonna');
    assert.equal(first.isbn, '9789753638029');
    assert.match(first.covers[0], /images\/P\/9753638027\./);
    assert.equal(res.items.filter((c) => c.title === 'Kürk Mantolu Madonna').length, 1);
  } finally { m.restore(); }
});

test('kısa link ve metin yoksa anlaşılır hata verilir', async () => {
  const m = mockFetch([]);
  try {
    await assert.rejects(BookApi.search('https://amzn.eu/d/4xYz1Ab', '', {}), (e) => e.code === 'SHORT_LINK');
    assert.equal(m.calls.length, 0);
  } finally { m.restore(); }
});

/* ---------- Türkçe özet ve tür ---------- */

test('özetin dili anlaşılır', () => {
  assert.equal(BookApi.isTurkish('Raif Efendi, sessiz ve sıradan görünen bir memurdur.'), true);
  assert.equal(BookApi.isTurkish('Animal Farm is a brilliant political satire and a powerful story.'), false);
  assert.equal(BookApi.isTurkish('Una novela sobre la vida en el campo y la familia de un hombre.'), false);
  assert.equal(BookApi.isTurkish("Orhan Pamuk's novel is set in İstanbul and Kars, where the hero is a poet."), false);
});

test('türler her zaman Türkçe: tek etikete aldanmaz, yabancı etiket yazılmaz', () => {
  const animalFarm = ['British and Irish fiction', 'classic', 'animal drama', 'Fiction, political', 'Fiction, satire', 'English literature',
    'Fiction', 'Literature', 'Drama (dramatic works by one author)', 'Animals, fiction', 'Totalitarianism', 'Fiction, science fiction, general', 'Satire'];
  assert.equal(BookApi.mapGenre(animalFarm), 'Roman');
  const nineteen = ['futurology', 'censorship', 'Dystopias', 'Fiction', 'Science Fiction', 'Fiction, dystopian', 'Dystopias in literature', 'Classics'];
  assert.equal(BookApi.mapGenre(nineteen), 'Distopya');
  assert.equal(BookApi.mapGenre(['Totalitarianism']), '');
  assert.equal(BookApi.mapGenre(['Fiction / Science Fiction / General']), 'Bilim Kurgu');
});

// tr.wikipedia.org'un "1984 George Orwell" aramasına verdiği gerçek cevabın kısaltılmışı
const WIKI_SEARCH = { pages: [
  { key: 'George_Orwell', title: 'George Orwell', matched_title: null, description: 'İngiliz yazar ve gazeteci' },
  { key: 'Yenisöylem', title: 'Yenisöylem', matched_title: null, description: "George Orwell'in 1984 adlı romanında geçen kurgusal dil" },
  { key: '1984_(film,_1956)', title: '1984 (film, 1956)', matched_title: null, description: null },
  { key: 'Bin_Dokuz_Yüz_Seksen_Dört', title: 'Bin Dokuz Yüz Seksen Dört', matched_title: null, description: 'George Orwell romanı (1949)' },
] };
const WIKI_SUMMARY = { type: 'standard', title: 'Bin Dokuz Yüz Seksen Dört', description: "George Orwell'in 1949'da yayımlanan distopik romanı",
  extract: "Bin Dokuz Yüz Seksen Dört, George Orwell tarafından yazılan ve 1949 yılında yayımlanan distopik bir romandır. Roman, her şeyin gözetlendiği bir dünyayı anlatır." };

test('İngilizce özet yerine Türkçe Vikipedi maddesi gelir, tür de oradan', async () => {
  const m = mockFetch([
    [/tr\.wikipedia\.org\/w\/rest\.php\/v1\/search\/page/, WIKI_SEARCH],
    [/tr\.wikipedia\.org\/api\/rest_v1\/page\/summary\/Bin_Dokuz/, WIKI_SUMMARY],
  ]);
  try {
    const r = await BookApi.turkish({ title: '1984', author: 'George Orwell', genre: 'Roman', description: 'One of the most celebrated classics of the twentieth century, this is the story of a man in a state.' }, {});
    assert.equal(r.descriptionSource, 'wikipedia');
    assert.match(r.description, /^Bin Dokuz Yüz Seksen Dört, George Orwell tarafından/);
    assert.equal(r.genre, 'Distopya');
    assert.ok(!m.calls.some((u) => u.includes('mymemory')), 'Vikipedi varken çeviri yapılmaz');
  } finally { m.restore(); }
});

test('Türkçe kaynak yoksa İngilizce özet Türkçeye çevrilir', async () => {
  const m = mockFetch([
    [/tr\.wikipedia\.org\/w\/rest\.php/, { pages: [] }],
    [/api\.mymemory\.translated\.net/, (u) => {
      const q = new URL(u).searchParams.get('q');
      assert.equal(new URL(u).searchParams.get('langpair'), 'en|tr');
      const tr = q.startsWith('Animal') ? 'Hayvan Çiftliği, devrimler ve iktidar üzerine parlak bir siyasi hicivdir.' : 'Bütün hayvanlar eşittir ama bazıları daha eşittir.';
      return { responseStatus: 200, responseData: { translatedText: tr } };
    }],
  ]);
  try {
    const long = 'Animal Farm is a brilliant political satire and a powerful and affecting story of revolutions and idealism, power and corruption. '
      + "'All animals are equal. But some animals are more equal than others.' This is the famous line of the book and it has been quoted for many decades by readers.";
    const r = await BookApi.turkish({ title: 'Hayvan Çiftliği', author: 'George Orwell', genre: '', description: long }, {});
    assert.equal(r.descriptionSource, 'translation');
    assert.match(r.description, /^Hayvan Çiftliği, devrimler/);
    assert.ok(m.calls.filter((u) => u.includes('mymemory')).length >= 1);
  } finally { m.restore(); }
});

test('çeviri servisi sınırı dolmuşsa İngilizce özet gösterilmez', async () => {
  const m = mockFetch([
    [/tr\.wikipedia\.org/, 429],
    [/api\.mymemory\.translated\.net/, { responseStatus: 429, quotaFinished: true, responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY.' } }],
  ]);
  try {
    const r = await BookApi.turkish({ title: 'X', author: 'Y', genre: 'Science fiction', description: 'This is the story of a man and his dog who travel to the stars and find a new home.' }, {});
    assert.equal(r.description, '');
    assert.equal(r.descriptionSource, '');
    assert.equal(r.genre, 'Bilim Kurgu');
  } finally { m.restore(); }
});

test('özet zaten Türkçeyse ve tür belliyse hiçbir yere sorulmaz', async () => {
  const m = mockFetch([]);
  try {
    const r = await BookApi.turkish({ title: 'Dune', author: 'Frank Herbert', genre: 'Bilim Kurgu', description: 'Çöl gezegeni Arrakis, evrendeki en değerli maddenin tek kaynağıdır.' }, {});
    assert.equal(r.descriptionSource, 'original');
    assert.equal(r.genre, 'Bilim Kurgu');
    assert.equal(m.calls.length, 0);
  } finally { m.restore(); }
});

test('çeviri parçaları cümle sınırında ve sınırın altında', () => {
  const chunks = BookApi.chunkText('Birinci cümle burada. İkinci cümle de burada! Üçüncü mü? '.repeat(20), 120);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(Buffer.byteLength(c) <= 120, c);
  assert.ok(chunks.every((c) => /[.!?]$/.test(c)));
});
