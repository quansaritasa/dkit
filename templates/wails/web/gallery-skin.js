// Gallery skin switch: classic (no attribute) or geo (data-skin="geo" on <html>). Saved in localStorage "kit-skin".
const KEY = "kit-skin";
const root = document.documentElement;
const select = document.getElementById("skin-select");

function apply(skin) {
  const old = skin === "geo-old"; // pre-audit geo colours, for comparison (rule in gallery.html)
  if (skin) root.dataset.skin = old ? "geo" : skin; else delete root.dataset.skin;
  if (old) root.dataset.geo = "old"; else delete root.dataset.geo;
  if (select) select.value = skin;
}

let saved = "";
try { saved = localStorage.getItem(KEY) || ""; } catch { /* storage blocked: stay classic */ }
const asked = new URLSearchParams(location.search).get("skin"); // ?skin=geo or ?skin=classic: opens that skin for this load only
const known = ["geo", "geo-old", "soft", "dense", "ink", "wire"];
const want = asked ?? saved;
apply(known.includes(want) ? want : "");

select?.addEventListener("change", () => {
  apply(select.value);
  try { localStorage.setItem(KEY, select.value); } catch { /* ignore */ }
});
