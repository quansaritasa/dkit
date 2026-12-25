// dropzone.js — kit.dropzone(target, { accept, max, maxBytes, onChange }) attaches files to a composer.
// Drag-drop onto target (k-dropzone-over), paste from clipboard, dz.open() file picker; thumbnails in .k-dropzone.
// -> { files() -> File[], open(), clear(), destroy() }. Wrong type, size or count is rejected with kit.toast.
import { el, fire, iconBtn } from "../base/dom.js";
import { toast } from "../services/toast.js";
import { t } from "../base/text.js";

// accept: "image/*", ".pdf", "image/png,.txt" (comma list, same grammar as <input accept>).
function accepts(file, accept) {
  const rules = String(accept || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!rules.length) return true;
  const name = file.name.toLowerCase(), type = (file.type || "").toLowerCase();
  return rules.some((r) => r.startsWith(".") ? name.endsWith(r) : r.endsWith("/*") ? type.startsWith(r.slice(0, -1)) : type === r);
}

export function dropzone(target, { accept = "", max = Infinity, maxBytes = Infinity, onChange } = {}) {
  const items = [];                                   // { file, url, thumb }
  const strip = el("div", { className: "k-dropzone", hidden: true });
  const input = el("input", { type: "file", multiple: max > 1, accept, hidden: true });
  target.append(strip, input);

  const emit = () => { strip.hidden = !items.length; const files = items.map((i) => i.file); fire(strip, "change", files); if (onChange) onChange(files); };
  function drop(i) {
    if (i.url) URL.revokeObjectURL(i.url);
    i.thumb.remove();
  }
  function remove(i) { const idx = items.indexOf(i); if (idx < 0) return; items.splice(idx, 1); drop(i); emit(); }
  function add(list) {
    let changed = false;
    for (const file of list) {
      if (!accepts(file, accept)) { toast(t("fileType", { name: file.name }), "danger"); continue; }
      if (file.size > maxBytes) { toast(t("fileSize", { name: file.name, mb: Math.round(maxBytes / 1e6 * 10) / 10 }), "danger"); continue; }
      if (items.length >= max) { toast(t(max === 1 ? "fileCountOne" : "fileCount", { n: max }), "danger"); break; }
      const isImg = (file.type || "").startsWith("image/"), url = isImg ? URL.createObjectURL(file) : "";
      const rm = iconBtn("flat sm", "x", t("remove", { name: file.name }), { className: "k-dropzone-remove" });
      const thumb = el("div", { className: "k-dropzone-thumb", title: file.name },
        isImg ? el("img", { src: url, alt: file.name }) : el("span", { className: "k-dropzone-name", textContent: file.name }), rm);
      const item = { file, url, thumb };
      rm.onclick = () => remove(item);
      items.push(item); strip.append(thumb); changed = true;
    }
    if (changed) emit();
  }

  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types || []].includes("Files");
  let depth = 0;
  const on = {
    dragenter: (e) => { if (hasFiles(e)) { e.preventDefault(); depth++; target.classList.add("k-dropzone-over"); } },
    dragover: (e) => { if (hasFiles(e)) e.preventDefault(); },
    dragleave: (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; target.classList.remove("k-dropzone-over"); } },
    drop: (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; target.classList.remove("k-dropzone-over"); add(e.dataTransfer.files); },
    paste: (e) => { const f = [...e.clipboardData ? e.clipboardData.files : []]; if (f.length) { e.preventDefault(); add(f); } },
  };
  for (const k in on) target.addEventListener(k, on[k]);
  input.onchange = (e) => { e.stopPropagation(); add(input.files); input.value = ""; };

  return {
    files: () => items.map((i) => i.file),
    open: () => input.click(),
    clear() { if (!items.length) return; items.splice(0).forEach(drop); emit(); },
    destroy() {
      for (const k in on) target.removeEventListener(k, on[k]);
      items.splice(0).forEach(drop);
      target.classList.remove("k-dropzone-over");
      strip.remove(); input.remove();
    },
  };
}
