/*
 * Kitap Köşesi — kayıt sistemi.
 * Her değişiklik tarayıcının yerel deposuna (localStorage) otomatik yazılır.
 * Bir önceki sağlam kayıt ayrıca saklanır; ana kayıt bozulursa oradan geri dönülür.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Store = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const KEY = 'kitapKosesi.save.v1';
  const PREV_KEY = 'kitapKosesi.save.v1.prev';

  function memoryStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
    };
  }

  function defaultStorage() {
    try {
      const ls = root.localStorage;
      const probe = '__kk_probe__';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      return { storage: ls, persistent: true };
    } catch (e) {
      return { storage: memoryStorage(), persistent: false };
    }
  }

  /**
   * @param {object} Core  çekirdek modül
   * @param {object} [opts] { storage, debounceMs }
   */
  function createStore(Core, opts) {
    const o = opts || {};
    const picked = o.storage ? { storage: o.storage, persistent: true } : defaultStorage();
    const storage = picked.storage;
    const debounceMs = o.debounceMs == null ? 250 : o.debounceMs;

    let state;
    let loadInfo = { recovered: false, fresh: false, error: null };
    let saveTimer = null;
    let lastSavedAt = null;
    let lastError = null;
    let lastWritten = null; // en son yazılan (ya da yüklenen) sağlam kayıt metni
    const listeners = new Set();
    const saveListeners = new Set();

    function parse(text) {
      if (!text) return null;
      const data = JSON.parse(text);
      return data && data.state ? data.state : data;
    }

    function load() {
      let raw = null;
      try {
        const text = storage.getItem(KEY);
        raw = parse(text);
        if (raw) lastWritten = text;
      } catch (e) {
        loadInfo.error = e;
        try {
          const prevText = storage.getItem(PREV_KEY);
          raw = parse(prevText);
          loadInfo.recovered = !!raw;
          if (raw) lastWritten = prevText;
        } catch (e2) { raw = null; }
      }
      if (!raw) loadInfo.fresh = !loadInfo.recovered;
      state = Core.normalizeState(raw);
      lastSavedAt = raw ? state.updatedAt : null;
      return state;
    }

    function writeNow() {
      clearTimeout(saveTimer);
      saveTimer = null;
      try {
        const text = JSON.stringify(state);
        if (text === lastWritten) {
          lastSavedAt = Date.now();
          saveListeners.forEach((fn) => fn({ ok: true, at: lastSavedAt }));
          return true;
        }
        storage.setItem(KEY, text);
        if (lastWritten) {
          // bir önceki sağlam kaydı ayrıca tut (ana kayıt bozulursa buradan dönülür)
          try { storage.setItem(PREV_KEY, lastWritten); } catch (e) { /* yer yoksa ana kayıt yeterli */ }
        }
        lastWritten = text;
        lastSavedAt = Date.now();
        lastError = null;
        saveListeners.forEach((fn) => fn({ ok: true, at: lastSavedAt }));
        return true;
      } catch (e) {
        lastError = e;
        saveListeners.forEach((fn) => fn({ ok: false, error: e }));
        return false;
      }
    }

    function scheduleSave() {
      saveListeners.forEach((fn) => fn({ pending: true }));
      clearTimeout(saveTimer);
      if (debounceMs <= 0) writeNow();
      else saveTimer = setTimeout(writeNow, debounceMs);
    }

    function emit(meta) {
      listeners.forEach((fn) => fn(state, meta || {}));
    }

    /** Durumu değiştirir, kaydeder ve ekranı günceller. mutator'ın dönüşünü döndürür. */
    function commit(mutator, meta) {
      const result = mutator(state);
      state.updatedAt = Date.now();
      scheduleSave();
      if (!(meta && meta.quiet)) emit(meta);
      return result;
    }

    function snapshot() { return JSON.stringify(state); }

    function restore(snap) {
      state = Core.normalizeState(JSON.parse(snap));
      state.updatedAt = Date.now();
      scheduleSave();
      emit({ restored: true });
    }

    function replace(newState) {
      state = Core.normalizeState(newState);
      state.updatedAt = Date.now();
      writeNow();
      emit({ replaced: true });
    }

    /** Başka bir sekmede yapılan değişikliği al (storage olayı). */
    function syncFromText(text) {
      if (!text || text === lastWritten) return false;
      try {
        state = Core.normalizeState(parse(text));
        lastWritten = text;
        emit({ external: true });
        return true;
      } catch (e) { return false; }
    }

    load();

    return {
      KEY,
      get state() { return state; },
      get lastSavedAt() { return lastSavedAt; },
      get lastError() { return lastError; },
      get persistent() { return picked.persistent; },
      get loadInfo() { return loadInfo; },
      commit, snapshot, restore, replace, flush: writeNow, syncFromText,
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      onSave(fn) { saveListeners.add(fn); return () => saveListeners.delete(fn); },
      hasPendingSave: () => saveTimer !== null,
    };
  }

  return { createStore, KEY, PREV_KEY, memoryStorage };
});
