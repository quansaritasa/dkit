// fileglyph.js — colour emoji for a folder/file browser row, one per file kind (the set Qview's tree uses).
// kit.tree draws them with icons: "emoji"; a page can also put them in its own rows or group headers.
import { os } from "../../base/os.js";

// data-os wins over the platform: an app can force it (see os.js).
const win = ((typeof document !== "undefined" && document.documentElement.dataset.os) || os) === "win";

// FILE_GLYPHS: kind -> emoji. Kinds: txt md code csv docx pdf epub image video audio zip other.
export const FILE_GLYPHS = Object.freeze({
  txt: "📄", md: "📝", code: "⌨", csv: "📊", docx: "🆆", pdf: "📕", epub: "📖",
  image: win ? "🖼️" : "🏞", video: "🎬", audio: "🎵", zip: "🗜", other: "▭",
});

const KINDS = [ // order matters: .svg is a picture before it is markup
  ["image", /\.(png|jpe?g|jfif|apng|gif|webp|svg|avif|heic|heif|bmp|ico)$/i],
  ["video", /\.(mp4|webm|mov|m4v|ogv|mkv|3gp)$/i],
  ["audio", /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus)$/i],
  ["pdf", /\.pdf$/i],
  ["epub", /\.(epub|mobi|prc|azw)$/i],
  ["docx", /\.docx$/i],
  ["zip", /\.zip$/i],
  ["csv", /\.(csv|tsv)$/i],
  ["md", /\.(md|markdown)$/i],
  ["txt", /\.txt$/i],
  ["code", /(\.(adoc|bash|bat|c|cc|cfg|cjs|cmd|conf|config|cpp|cs|csproj|css|dart|diff|editorconfig|env|ex|exs|fish|gitattributes|gitignore|go|gradle|h|hpp|htaccess|html?|ini|java|js|json|jsonc|jsonl|jsx|kt|kts|less|log|lua|mjs|nfo|npmrc|patch|php|pl|properties|props|ps1|psd1|psm1|py|r|rb|rs|rst|sass|scala|scss|sh|sln|sql|srt|svelte|swift|targets|temp|template|tex|tf|tmp|toml|tpl|ts|tsx|vb|vtt|vue|xml|yaml|yml|zsh)|(^|[\\/])(dockerfile|gemfile|jenkinsfile|license|makefile|procfile|rakefile|readme|vagrantfile|\.env\.[^\\/]+))$/i],
];

// fileGlyphKind("a.md") -> "md"; a name no kind claims is "other".
export function fileGlyphKind(name) {
  const k = KINDS.find(([, re]) => re.test(String(name)));
  return k ? k[0] : "other";
}

// kindGlyph("pdf") -> "📕". An unknown or "other" kind gets the plain page, as a file row should.
export const kindGlyph = (kind) => (kind !== "other" && FILE_GLYPHS[kind]) || FILE_GLYPHS.txt;

// fileGlyph("notes.md") -> "📝".
export const fileGlyph = (name) => kindGlyph(fileGlyphKind(name));

// folderGlyph(empty): 🗂 (📁 on Windows), or 📂 for a folder with no file anywhere under it.
export const folderGlyph = (empty) => (empty ? "📂" : win ? "📁" : "🗂");

// hasFiles(node): true when a leaf sits anywhere under a kit.tree node. An unloaded lazy branch may hold files, so it counts.
export const hasFiles = (n) => (n.children || []).some((c) => !c.children || hasFiles(c));
