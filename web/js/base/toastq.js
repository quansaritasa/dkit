// toastq.js — toast queue logic with no DOM and no clock: callers pass `now` (ms) in.
// push adds an item and returns the ids dropped to stay within max (oldest first);
// pause/resume freeze and restart an item's countdown with the time it had left; tick returns the ids that ran out.
export function createToastQueue({ max = 5 } = {}) {
  const items = [];
  const find = (id) => items.find((i) => i.id === id);
  const drop = (id) => { const n = items.findIndex((i) => i.id === id); if (n >= 0) items.splice(n, 1); return n >= 0; };
  return {
    get max() { return max; },
    setMax(n) { max = n > 0 ? n : max; return this.trim(); },
    trim() {
      const out = [];
      // oldest first, skipping items the user holds (hover/focus); never the newest, so a fresh toast is
      // not lost. The stack may run over max while items are held; call trim again on release.
      while (items.length > max) {
        const k = items.findIndex((i) => !i.holds);
        if (k < 0 || k === items.length - 1) break;
        out.push(items.splice(k, 1)[0].id);
      }
      return out;
    },
    // ms <= 0 or Infinity: never expires on its own.
    push(id, ms, now) {
      const timed = ms > 0 && Number.isFinite(ms);
      items.push({ id, left: timed ? ms : Infinity, since: timed ? now : null, holds: 0 });
      return this.trim();
    },
    dismiss: (id) => drop(id),
    pause(id, now) {
      const i = find(id);
      if (!i) return;
      if (i.holds++ === 0 && i.since != null) { i.left = Math.max(0, i.left - (now - i.since)); i.since = null; }
    },
    resume(id, now) {
      const i = find(id);
      if (!i || i.holds === 0) return;
      if (--i.holds === 0 && i.left !== Infinity) i.since = now;
    },
    // ms until the next expiry among running items, or null when none is running.
    next(now) {
      let best = null;
      for (const i of items) if (i.since != null) { const r = Math.max(0, i.left - (now - i.since)); if (best == null || r < best) best = r; }
      return best;
    },
    tick(now) {
      const out = items.filter((i) => i.since != null && now - i.since >= i.left).map((i) => i.id);
      out.forEach(drop);
      return out;
    },
    remaining(id, now) {
      const i = find(id);
      if (!i) return null;
      return i.since == null ? i.left : Math.max(0, i.left - (now - i.since));
    },
    ids: () => items.map((i) => i.id),
  };
}
