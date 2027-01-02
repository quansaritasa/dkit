// Gallery skin switch: classic (no attribute) or geo (data-skin="geo" on <html>). Saved in localStorage "kit-skin".
const KEY = "kit-skin";
const root = document.documentElement;
const select = document.getElementById("skin-select");

function apply(skin) {
  if (skin) root.dataset.skin = skin; else delete root.dataset.skin;
  if (select) select.value = skin;
}

let saved = "";
try { saved = localStorage.getItem(KEY) || ""; } catch { /* storage blocked: stay classic */ }
const asked = new URLSearchParams(location.search).get("skin"); // ?skin=geo or ?skin=classic: opens that skin for this load only
const known = ["geo", "soft", "dense", "ink", "wire", "terra", "arcade", "league", "pixel"];
const want = asked ?? saved;
apply(known.includes(want) ? want : "");

select?.addEventListener("change", () => {
  apply(select.value);
  try { localStorage.setItem(KEY, select.value); } catch { /* ignore */ }
});
