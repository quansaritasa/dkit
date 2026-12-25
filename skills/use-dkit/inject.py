"""Put dkit into a page's own source: classes on its widgets, the kit's links, and one sheet that lets the kit's look win. Used by dkit.py.

Only opening tags in markup change. Ids, handlers, names, text and the app's own classes stay, so its scripts keep working.
"""
import re
import shutil
from collections import Counter
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "web"
MARKUP = {".html", ".htm", ".vue", ".svelte", ".jsx", ".tsx", ".astro", ".cshtml", ".erb", ".php", ".ejs", ".hbs", ".njk", ".jinja", ".j2", ".twig"}
WHOLE = {".html", ".htm", ".cshtml", ".erb", ".php", ".ejs", ".hbs", ".njk", ".jinja", ".j2", ".twig"}  # server pages: may hold a <head>
SKIP = re.compile(r"<!--.*?-->|<(script|style)\b.*?</\1\s*>|<%.*?%>|<\?.*?\?>|\{\{.*?\}\}|\{%.*?%\}|/\*.*?\*/", re.S | re.I)
TEMPLATE = re.compile(r"<%.*?%>|<\?.*?\?>|\{\{.*?\}\}|\{%.*?%\}", re.S)
OPEN = re.compile(r"<([a-z][a-z0-9]*)(?=[\s/>])")
INTENT = {"primary": "primary", "success": "success", "warning": "warn", "warn": "warn", "danger": "danger", "destructive": "danger", "info": "info"}
SIZE = {"sm": "sm", "small": "sm", "lg": "lg", "large": "lg"}
INPUT = {"checkbox": "k-check", "radio": "k-radio", "range": "k-range", "file": "k-file", "button": "k-btn", "submit": "k-btn", "reset": "k-btn",
         "hidden": None, "image": None, "color": None}
TAG = {"button": "k-btn", "select": "k-select", "textarea": "k-textarea", "table": "k-table", "progress": "k-progress", "fieldset": "k-fieldset",
       "kbd": "k-kbd", "details": "k-accordion"}
CLASS = {"btn": "k-btn", "button": "k-btn", "badge": "k-badge", "alert": "k-alert", "card": "k-card", "card-header": "k-card-head",
         "card-title": "k-card-title", "card-body": "k-card-body", "card-footer": "k-card-foot"}
ROLE = {"tablist": "k-tabs", "tab": "k-tab"}
MENU = re.compile(r"(?:^|[\s_-])(?:menu|dropdown)(?:$|\s)", re.I)  # the id or a class of a popup menu: "menu", "ctx-menu", not "menu-anchor"
VOID = {"input", "img", "br", "hr", "meta", "link", "source", "track", "wbr", "col", "area", "base", "embed", "param"}
SHEET = "dkit-app.css"  # one per folder, so the app's colours are mapped once
LATER = {"dialog": "kit.dialog", "menu": "kit.menu or kit.dropdown", "listbox": "select or kit.combobox", "combobox": "kit.combobox",
         "menuitem": "", "menuitemradio": "", "menuitemcheckbox": "", "option": "", "tree": "kit.tree", "grid": "kit.vtable", "tooltip": "data-tip", "switch": "k-switch on a checkbox"}


def tags(text, whole):
    """(name, start, end) of each opening tag. Quotes, {braces} and template tags inside a tag may hold a '>'."""
    skip = [m.span() for m in SKIP.finditer(text)] if whole else [m.span() for m in re.finditer(r"<!--.*?-->|<(script|style)\b.*?</\1\s*>|/\*.*?\*/", text, re.S)]
    at = 0
    for m in OPEN.finditer(text):
        while at < len(skip) and skip[at][1] <= m.start():
            at += 1
        if at < len(skip) and skip[at][0] <= m.start():
            continue
        i, quote, depth = m.end(), "", 0
        while i < len(text):
            t = TEMPLATE.match(text, i) if text[i] in "<{" else None
            c = text[i]
            if t:
                i = t.end()
                continue
            if quote:
                quote = "" if c == quote else quote
            elif c in "\"'`":
                quote = c
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
            elif c == ">" and depth <= 0:
                yield m.group(1), m.start(), i + 1
                break
            i += 1


def attr(tag, name):
    held = r"<%.*?%>|<\?.*?\?>|\{\{.*?\}\}|\{%.*?%\}"  # a template tag may hold the same quote
    m = re.search(rf"\s{name}\s*=\s*(?:\"((?:{held}|[^\"])*)\"|'((?:{held}|[^'])*)')", tag, re.S)
    return next((g for g in m.groups() if g is not None), "") if m else None


def in_menu(text, found):
    """Where each tag in a popup menu starts, and each menu that holds a button. Unclosed or templated markup only ends a menu early."""
    inside, holders, stack, opens = set(), set(), [], {a: (name, text[a:b]) for name, a, b in found}
    hidden = [m.span() for m in SKIP.finditer(text)]
    ends = [(m.start(), m.group(1)) for m in re.finditer(r"</([a-z][a-z0-9]*)\s*>", text) if not any(a <= m.start() < b for a, b in hidden)]
    for at, name in sorted([(a, None) for a in opens] + ends, key=lambda x: x[0]):
        if name is None:
            name, tag = opens[at]
            menus = [menu for _, menu in stack if menu is not None]
            if menus:
                inside.add(at)
                if name == "button":
                    holders.add(menus[-1])
            if name not in VOID and not tag.endswith("/>"):
                menu = name not in ("button", "a", "body", "html") and any(MENU.search(attr(tag, k) or "") for k in ("id", "class", "className"))
                stack.append((name, at if menu else None))
        elif name in [n for n, _ in stack]:
            while stack.pop()[0] != name:
                pass
    return inside, holders


def wanted(name, tag, classes, menu=False):
    """The kit classes for one tag, or []."""
    role, words = attr(tag, "role"), {w for c in classes for w in c.lower().split("-")}
    if name == "button" and menu and role in (None, "menuitem"):
        return ["k-menu-item"] + ["k-menu-item-danger"] * bool(words & {"danger", "destructive"})
    if role in ROLE:
        return [ROLE[role]]
    if role in LATER and not (name == "input" and role == "switch"):
        return []
    if name == "input":
        base = "k-switch" if role == "switch" else INPUT.get((attr(tag, "type") or "text").lower(), "k-input")
        if re.search(r"\stype=\{", tag):
            return []
    else:
        base = TAG.get(name) or next((CLASS[c] for c in classes if c in CLASS), None)
    if not base:
        return []
    out = [base]
    if base in ("k-btn", "k-badge", "k-alert"):
        out += [f"{base}-{INTENT[w]}" for w in INTENT if w in words][:1]
        if base == "k-btn" and "outline" in words:
            out.append("k-btn-outline")
        if base == "k-btn" and len(out) == 1 and (attr(tag, "type") or "").lower() == "submit":
            out.append("k-btn-primary")
    if base in ("k-btn", "k-badge", "k-input", "k-select"):
        out += [f"{base}-{SIZE[w]}" for w in SIZE if w in words][:1]
    return out


def restyle(text, suffix):
    """(new text, Counter of what was added, notes on what a person or an agent has to decide)."""
    key, out, last, done, notes = "className" if suffix in (".jsx", ".tsx") else "class", [], 0, Counter(), []
    found = list(tags(text, suffix in WHOLE))
    menus, holders = in_menu(text, found)
    for name, a, b in found:
        tag = text[a:b]
        line = text.count("\n", 0, a) + 1
        have = attr(tag, key)
        classes = re.sub(TEMPLATE, " ", have or "").split()
        if any(c.startswith("k-") for c in classes):
            continue
        role = attr(tag, "role")
        if name == "dialog" or (LATER.get(role) and name != "input"):
            notes.append(f"line {line}: <{name}{f' role={role}' if role else ''}> → {LATER.get(role) or LATER['dialog']}")
        add = wanted(name, tag, classes, a in menus) or ["k-menu"] * (a in holders and not role)
        if name == "th" and attr(tag, "aria-sort") is not None:
            notes.append(f"line {line}: a th[aria-sort] in a k-table is sorted by the kit on click: drop the app's own sort or the attribute")
        if not add:
            continue
        if add == ["k-menu"]:
            notes.append(f"line {line}: a popup menu: role=menu here and role=menuitem on its rows, with arrow keys, or kit.menu; rows that are not a list of commands are k-btn")
        if name == "button" and re.search(r"<(?:div|p|h[1-6]|ul|img\b[^>]*>\s*<span)\b|(?:<span\b[^>]*>[^<]*</span>\s*){2}", text[b:text.find("</button", b)]):
            notes.append(f"line {line}: <button{' .' + classes[0] if classes else ''}> holds a picture or several lines: left as it is, or make it a k-card")
            continue
        if have is None and re.search(rf"\s{key}\s*=", tag):
            notes.append(f"line {line}: <{name}> has a computed {key}: add {' '.join(add)}")
            continue
        if have is None:
            new = f'<{name} {key}="{" ".join(add)}"' + tag[len(name) + 1:]
        else:
            new = re.sub(rf"(\s{key}\s*=\s*[\"'])", lambda m: m.group(1) + " ".join(add) + (" " if have.strip() else ""), tag, count=1)
        if add == ["k-tabs"] and "data-manual" not in new:
            new = new.replace(f"<{name}", f"<{name} data-manual", 1)  # the app's script already switches them
        out += [text[last:a], new]
        last = b
        done[f"<{name}> → {' '.join(add)}"] += 1
    return "".join(out + [text[last:]]), done, notes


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
