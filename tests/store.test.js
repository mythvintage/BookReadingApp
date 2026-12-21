const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');
const Store = require('../js/store.js');

test('her değişiklik kaydedilir ve yeniden açılınca geri gelir', () => {
  const storage = Store.memoryStorage();
  const s1 = Store.createStore(Core, { storage, debounceMs: 0 });
  s1.commit((s) => {
    const b = Core.addBook(s, { title: 'Sefiller', pageCount: 500 }, 'shelf');
    Core.startReading(s, b.id);
    Core.setCurrentPage(s, 77);
  });
  const s2 = Store.createStore(Core, { storage });
  assert.equal(Core.totalXp(s2.state), 77);
  assert.equal(s2.state.books[s2.state.currentId].title, 'Sefiller');
});

test('ana kayıt bozulursa bir önceki sağlam kayda dönülür', () => {
  const storage = Store.memoryStorage();
  const st = Store.createStore(Core, { storage, debounceMs: 0 });
  st.commit((s) => { Core.addBook(s, { title: 'Bir' }, 'shelf'); });
  st.commit((s) => { Core.addBook(s, { title: 'İki' }, 'shelf'); });
  storage.setItem(Store.KEY, '{bozuk json');
  const again = Store.createStore(Core, { storage });
  assert.equal(again.loadInfo.recovered, true);
  assert.equal(Object.keys(again.state.books).length, 1);
});

test('geri al (snapshot/restore) çalışır', () => {
  const st = Store.createStore(Core, { storage: Store.memoryStorage(), debounceMs: 0 });
  st.commit((s) => { Core.addBook(s, { title: 'A' }, 'wishlist'); });
  const id = st.state.wishlist[0];
  const snap = st.snapshot();
  st.commit((s) => Core.buyBook(s, id));
  assert.equal(st.state.wishlist.length, 0);
  st.restore(snap);
  assert.deepEqual(st.state.wishlist, [id]);
});

test('kayıt yazılamazsa hata bildirilir, uygulama çökmez', () => {
  const storage = Store.memoryStorage();
  const st = Store.createStore(Core, { storage, debounceMs: 0 });
  const events = [];
  st.onSave((e) => events.push(e));
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  st.commit((s) => { Core.addBook(s, { title: 'A' }, 'shelf'); });
  assert.ok(events.some((e) => e.ok === false));
  assert.ok(st.lastError);
});
