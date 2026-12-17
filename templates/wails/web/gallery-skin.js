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
apply(saved === "geo" ? "geo" : "");

select?.addEventListener("change", () => {
  apply(select.value);
  try { localStorage.setItem(KEY, select.value); } catch { /* ignore */ }
});
