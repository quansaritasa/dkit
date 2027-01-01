"""Put dkit into a page's own source: classes on its widgets, the kit's links, and one sheet that lets the kit's look win. Used by dkit.py.

Only opening tags in markup change. Ids, handlers, names, text and the app's own classes stay, so its scripts keep working.
"""
import re
import shutil
from collections import Counter
from pathlib import Path

from markup import CLASS, INPUT, ROLE, SKIP, TAG, WHOLE, restyle

WEB = Path(__file__).resolve().parents[2] / "web"
SHEET = "dkit-app.css"  # one per folder, so the app's colours are mapped once


def look():
    """The sheet that lets the kit win on its own controls and nowhere else. The app's CSS is not touched or moved: a layer would also
    lose the app its `display: none`, its positions, the look of what has no kit class yet, and a theme <link> its scripts swap."""
    given = {c for table in (INPUT, TAG, CLASS, ROLE) for c in table.values() if c} | {"k-switch", "k-menu-item"}
    line = {"k-btn", "k-input", "k-select", "k-check", "k-radio", "k-switch", "k-range", "k-file", "k-progress", "k-kbd", "k-badge", "k-tab", "k-menu-item"}
    pick = lambda names: ", ".join("." + c for c in sorted(names))  # noqa: E731
    return f"""/* {SHEET}: written by dkit's use-dkit skill, loaded after the app's own CSS.
   On a kit control the look comes from the kit, so skins and themes work. Layout (display, position, margin, width) stays the app's. */
:is({pick(given)}, .k-table :is(th, td), .k-accordion > summary):not(#_#_#_) {{
  background: revert-layer; border: revert-layer; border-radius: revert-layer; box-shadow: revert-layer; outline: revert-layer; color: revert-layer;
  font: revert-layer; letter-spacing: revert-layer; text-transform: revert-layer; padding: revert-layer; appearance: revert-layer;
}}
:is({pick(line)}):not(#_#_#_) {{ height: revert-layer; min-height: revert-layer }}
:is(.k-check, .k-radio, .k-switch):not(#_#_#_) {{ width: revert-layer; min-width: revert-layer }}
.k-menu-item:not(#_#_#_) {{ width: revert-layer; margin: revert-layer }}

/* The app's own "this one is on" classes, drawn the kit's way. In the kit's layer, so a skin can still change them. */
@layer dkit.kit {{
  :is(.k-btn, .k-menu-item):is(.active, .on, .selected, .is-active) {{ background: var(--k-accent-soft); border-color: var(--k-accent); color: var(--k-accent-text) }}
}}

/* The app's scripts measure a menu as it opens, to keep it inside the window: fade only, a scaled menu measures too small. */
@layer dkit.custom {{
  .k-menu {{ animation-name: k-fade }}
}}

/* Colours: point the app's own variables at the kit's here (dkit.py colours lists them). */
"""


def link(text, kit):
    """Head of a whole page: the kit first, the app's CSS as it is, then SHEET. A page that links the kit already keeps its address."""
    end = re.search(r"</head>", text, re.I)
    if SHEET in text or not end:
        return text, None
    has = re.search(r"""<link\b[^>]*href=["']([^"']*?)/?kit\.css["']""", text, re.I)
    kit = (has.group(1) or ".") if has else kit
    foot = f'  <link rel="stylesheet" href="{SHEET}">\n'
    if not re.search(r"""<script\b[^>]*src=["'][^"']*\bkit\.js["']""", text, re.I):
        foot += f'  <script type="module" src="{kit}/kit.js"></script>\n'
    text = text[:end.start()] + foot + text[end.start():]
    if not has:
        spots = [m.start() for m in re.finditer(r"<link\b[^>]*stylesheet|<style\b|</head>", text, re.I)]
        hidden = [m.span() for m in SKIP.finditer(text) if not m.group(0).lower().startswith("<style")]
        at = next(s for s in spots if not any(a <= s < b for a, b in hidden))
        text = text[:at] + f'<link rel="stylesheet" href="{kit}/kit.css">\n  ' + text[at:]
    return text, kit


def copy_kit(folder):
    """The kit as plain files, for an app with no host or package manager that serves it."""
    folder.mkdir(parents=True, exist_ok=True)
    for name in ("kit.css", "kit.js", "kit.d.ts", "LICENSE"):
        shutil.copy2(WEB / name, folder / name)
    for name in ("css", "js", "reply", "qr"):
        shutil.copytree(WEB / name, folder / name, dirs_exist_ok=True)


def inject(path, kit="/kit", dry=False):
    """Change one file in place. Returns (Counter, notes)."""
    raw = path.read_bytes().decode("utf-8")
    text, done, notes = restyle(raw, path.suffix.lower())
    linked = None
    if path.suffix.lower() in WHOLE:
        text, linked = link(text, kit)
        if linked:
            done[f"linked {linked}/kit.css, and {SHEET} after the app's CSS"] += 1
    if not dry and text != raw:
        path.write_bytes(text.encode("utf-8"))
        if linked:
            sheet(path.parent)
    return done, notes


def sheet(folder):
    """Writes SHEET unless it is there: it may hold the app's colours by now."""
    if not (folder / SHEET).exists():
        (folder / SHEET).write_text(look(), encoding="utf-8", newline="\n")


def colours(files):
    """The app's own colour variables, most used first, and how many colours are written out in rules."""
    css = "\n".join(re.sub(r"/\*.*?\*/", "", f.read_text(encoding="utf-8", errors="replace"), flags=re.S) for f in files)
    value = r"(#[0-9a-fA-F]{3,8}\b|(?:rgb|hsl|oklch)a?\([^)]*\)|white\b|black\b)"
    names = {}
    for name, v in re.findall(rf"(--[\w-]+)\s*:\s*{value}", css):
        names.setdefault(name, v)
    used = {n: Counter(re.findall(rf"([\w-]+)\s*:[^;{{}}]*var\({re.escape(n)}\b", css)) for n in names if not n.startswith("--k-")}
    rows = [f"{n}: {names[n]}  used {sum(u.values())}x: {', '.join(k for k, _ in u.most_common(3))}" for n, u in sorted(used.items(), key=lambda x: -sum(x[1].values())) if u]
    raw = Counter(v.lower() for v in re.findall(rf"(?<![\w-])(?!--)[a-z-]+\s*:[^;{{}}]*?{value}", css))
    return rows + [f"written out in rules: {', '.join(f'{v} {n}x' for v, n in raw.most_common(12)) or 'none'}"]
