const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');

const book = (over) => Object.assign({ title: 'Kitap', author: 'Yazar', pageCount: 300 }, over);

test('seviye sınırları 250 ile başlar, her seviyede +50, +75, +100 ... artar', () => {
  assert.equal(Core.xpForLevel(1), 250);
  assert.equal(Core.xpForLevel(2), 300);
  assert.equal(Core.xpForLevel(3), 375);
  assert.equal(Core.xpForLevel(4), 475);
  assert.equal(Core.xpForLevel(5), 600);
});

test('toplam XP seviyeye doğru çevrilir', () => {
  assert.deepEqual(Core.levelInfo(0), { level: 1, totalXp: 0, xpIntoLevel: 0, xpForNext: 250, progress: 0 });
  assert.equal(Core.levelInfo(249).level, 1);
  const l2 = Core.levelInfo(250);
  assert.equal(l2.level, 2);
  assert.equal(l2.xpIntoLevel, 0);
  assert.equal(l2.xpForNext, 300);
  assert.equal(Core.levelInfo(549).level, 2);
  assert.equal(Core.levelInfo(550).level, 3);
  assert.equal(Core.levelInfo(925).level, 4);
  assert.equal(Core.levelInfo(925).xpForNext, 475);
});

test('her sayfa 1 XP, kitap bitince +50 XP', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book({ pageCount: 120 }), 'shelf');
  Core.startReading(s, b.id);
  Core.setCurrentPage(s, 40);
  assert.equal(Core.totalXp(s), 40);
  const r = Core.setCurrentPage(s, 120);
  assert.equal(r.completed, true);
  assert.equal(r.firstTime, true);
  assert.equal(Core.totalXp(s), 120 + 50);
  assert.equal(s.currentId, null, 'biten kitap berjerden kalkar');
  assert.equal(s.shelf[0], b.id);
  assert.equal(s.books[b.id].finished, true);
});

test('sayfa sayısı dışına çıkılamaz, geri düzeltme XP\'yi de düzeltir', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book({ pageCount: 100 }), 'shelf');
  Core.startReading(s, b.id);
  Core.setCurrentPage(s, 60);
  Core.setCurrentPage(s, 30);
  assert.equal(Core.totalXp(s), 30);
  Core.setCurrentPage(s, -5);
  assert.equal(s.books[b.id].currentPage, 0);
});

test('berjere yeni kitap konunca eskisi ilerlemesiyle kitaplığa "okunmadı" döner', () => {
  const s = Core.createState();
  const a = Core.addBook(s, book({ title: 'A', pageCount: 200 }), 'shelf');
  const b = Core.addBook(s, book({ title: 'B', pageCount: 200 }), 'shelf');
  Core.startReading(s, a.id);
  Core.setCurrentPage(s, 84);
  assert.ok(!s.shelf.includes(a.id), 'okunan kitap rafta görünmez');
  const r = Core.startReading(s, b.id);
  assert.equal(r.previousId, a.id);
  assert.equal(s.currentId, b.id);
  assert.equal(s.shelf[0], a.id);
  assert.equal(s.books[a.id].finished, false);
  assert.equal(s.books[a.id].currentPage, 84);
  assert.equal(Core.progressOf(s.books[a.id]), 42);
  assert.ok(!s.shelf.includes(b.id));
});

test('BUY kitabı istek listesinden kitaplığa taşır', () => {
  const s = Core.createState();
  const w = Core.addBook(s, book({ price: 185 }), 'wishlist');
  assert.deepEqual(w.price, { amount: 185, currency: 'TRY' });
  assert.equal(Core.locationOf(s, w.id), 'wishlist');
  assert.throws(() => Core.startReading(s, w.id));
  Core.buyBook(s, w.id);
  assert.equal(Core.locationOf(s, w.id), 'shelf');
  assert.deepEqual(s.wishlist, []);
  assert.throws(() => Core.buyBook(s, w.id), 'iki kez satın alınamaz');
});

test('okundu işareti geri alınabilir ve XP iki kez verilmez', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book({ pageCount: 250 }), 'shelf');
  Core.setRead(s, b.id, true);
  assert.equal(Core.totalXp(s), 300);
  Core.setRead(s, b.id, true);
  assert.equal(Core.totalXp(s), 300);
  Core.setRead(s, b.id, false);
  assert.equal(Core.totalXp(s), 0);
});

test('okunan kitap okundu işaretlenirse berjerden kitaplığa kalkar', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book(), 'shelf');
  Core.startReading(s, b.id);
  Core.setRead(s, b.id, true);
  assert.equal(s.currentId, null);
  assert.equal(s.shelf[0], b.id);
});

test('bitmiş kitap yeniden berjere konursa baştan başlar, bonus tekrar verilmez', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book({ pageCount: 100 }), 'shelf');
  Core.startReading(s, b.id);
  Core.setCurrentPage(s, 100);
  assert.equal(Core.totalXp(s), 150);
  const r = Core.startReading(s, b.id);
  assert.equal(r.restarted, true);
  assert.equal(s.books[b.id].currentPage, 0);
  assert.equal(Core.totalXp(s), 150);
  const done = Core.setCurrentPage(s, 100);
  assert.equal(done.firstTime, false);
  assert.equal(Core.totalXp(s), 150);
});

test('silinen kitabın XP\'si korunur; istek listesinden silmek XP etkilemez', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book({ pageCount: 100 }), 'shelf');
  Core.setRead(s, b.id, true);
  const w = Core.addBook(s, book(), 'wishlist');
  Core.deleteBook(s, b.id);
  Core.deleteBook(s, w.id);
  assert.equal(Core.totalXp(s), 150);
  assert.equal(Object.keys(s.books).length, 0);
});

test('sayfa sayısı bilinmeden ilerleme girilemez', () => {
  const s = Core.createState();
  const b = Core.addBook(s, book({ pageCount: 0 }), 'shelf');
  Core.startReading(s, b.id);
  assert.throws(() => Core.setCurrentPage(s, 5));
  Core.updateBook(s, b.id, { pageCount: 50 });
  Core.setCurrentPage(s, 5);
  assert.equal(Core.totalXp(s), 5);
});

test('kayıt dışa aktarılıp geri yüklenebilir', () => {
  const s = Core.createState();
  s.profile.name = 'Yağmur';
  const a = Core.addBook(s, book({ title: 'A' }), 'shelf');
  Core.addBook(s, book({ title: 'W', price: 99.5 }), 'wishlist');
  Core.startReading(s, a.id);
  Core.setCurrentPage(s, 12);
  const back = Core.importSave(Core.exportSave(s));
  assert.equal(back.profile.name, 'Yağmur');
  assert.equal(back.currentId, a.id);
  assert.equal(back.books[a.id].currentPage, 12);
  assert.equal(back.wishlist.length, 1);
  assert.equal(Core.totalXp(back), 12);
  assert.throws(() => Core.importSave('{"foo":1}'));
  assert.throws(() => Core.importSave('bozuk'));
});

test('bozuk veri düzeltilir: yetim kitaplar kitaplığa, tekrarlar ve geçersiz adresler atılır', () => {
  const s = Core.normalizeState({
    books: {
      x: { id: 'x', title: 'X', pageCount: 10, currentPage: 99, covers: ['javascript:alert(1)', 'https://ok/c.jpg'] },
      y: { id: 'y', title: 'Y' },
    },
    shelf: ['x', 'x', 'nope'],
    wishlist: ['x'],
    currentId: 'zzz',
  });
  assert.deepEqual(s.shelf, ['x', 'y']);
  assert.deepEqual(s.wishlist, []);
  assert.equal(s.currentId, null);
  assert.equal(s.books.x.currentPage, 10);
  assert.deepEqual(s.books.x.covers, ['https://ok/c.jpg']);
});

test('kitaplık durumu: okundu, devam ediyor, okunmadı', () => {
  assert.equal(Core.shelfStatus(Core.makeBook({ title: 'A', pageCount: 100 })), 'unread');
  assert.equal(Core.shelfStatus(Core.makeBook({ title: 'A', pageCount: 100, currentPage: 30 })), 'ongoing');
  assert.equal(Core.shelfStatus(Core.makeBook({ title: 'A', pageCount: 100, currentPage: 30, finished: true })), 'read');
});
