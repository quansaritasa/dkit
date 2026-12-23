// store.js — sessionStorage wrapper that never throws (storage may be blocked).

export const store = {
  get(key, def) { try { const v = sessionStorage.getItem(key); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(key, val) { try { sessionStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ } },
  del(key) { try { sessionStorage.removeItem(key); } catch { /* ignore */ } },
};
