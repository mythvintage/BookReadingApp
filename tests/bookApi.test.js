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
