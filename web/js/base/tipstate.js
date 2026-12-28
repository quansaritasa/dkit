// tipstate.js — pure tooltip state machine, no DOM and no timers: the caller passes `now` (ms).
// Hidden -> HoverDelay -> Visible -> Cooldown -> Hidden. A tip entered during Cooldown shows at once.
export function createTipState({ delay = 250, cooldown = 300 } = {}) {
  let state = "hidden", since = 0;
  const set = (s, now) => { state = s; since = now; return state; };
  const settle = (now) => { if (state === "cooldown" && now - since >= cooldown) set("hidden", now); };
  return {
    state(now = since) { settle(now); return state; },
    // Pointer or focus entered a tip owner: "show" now, or "wait" `delay` ms and then call ready().
    enter(now) {
      settle(now);
      if (state === "visible" || state === "cooldown") { set("visible", now); return "show"; }
      set("hover", now);
      return "wait";
    },
    ready(now) { if (state !== "hover") return false; set("visible", now); return true; },
    // The tip owner was left: a visible tip starts the cooldown, a pending one is dropped.
    leave(now) { if (state === "visible") set("cooldown", now); else if (state === "hover") set("hidden", now); return state; },
    // pointerdown, scroll, Escape: hide and forget the cooldown.
    reset(now) { return set("hidden", now); },
    delay, cooldown,
  };
}
