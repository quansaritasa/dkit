"""Control contracts for dkit.py: list and show them, and check a page or a rebuilt folder against them."""
import base64
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests" / "lib"))
import speclib  # noqa: E402
from serve import opened  # noqa: E402

SPECS = {n: s for n, (_, s) in speclib.load().items()}


def public(spec):
    return {p["part"] for p in spec["anatomy"] if p["part"].startswith("k-") and not p.get("internal")}


def controls(word=""):
    for name, s in SPECS.items():
        line = f"{name} ({s['source']}{', ' + s['api'] if 'api' in s else ''}): {s['about']} Parts: {' '.join(sorted(public(s)))}"
        if word.lower() in line.lower():
            print(line)


def spec(names):
    """What is needed to write a control's markup, without the types, checks and tokens."""
    for name in names:
        s = SPECS.get(name.removeprefix("k-"))
        if not s:
            print(f"## {name}: no such control, see: dkit.py controls {name}")
            continue
        print(f"## {s['control']}: {s['about']}")
        for p in s["anatomy"]:
            if not p.get("internal"):
                print("  " + p["part"] + "".join(f" {k}={p[k]}" for k in ("in", "role", "required", "when", "with", "doc") if k in p))
        if s.get("variants"):
            print("  variants: " + " ".join(s["variants"]) + (f" {s['intents']}-<{'|'.join(speclib.INTENTS)}>" if "intents" in s else ""))
        for key in ("attrs", "states"):
            for part, a in s.get(key, {}).items():
                print(f"  {key} {part}: " + ", ".join(a))
        for f in s.get("functions", []):
            print("  " + f["ts"].removeprefix("export function "))
        if s.get("props"):
            print("  options: " + ", ".join(s["props"]))
        if s.get("events"):
            print("  events: " + ", ".join(s["events"]))
        for ex in s["examples"][:2]:
            print("  e.g. " + (ex.get("html") or ex.get("js")))


def check_files(folder):
    """What can be read without a browser: the map, the classes, the skin and the routes."""
    bad, code = [], {p.name: p.read_text(encoding="utf-8") for p in folder.iterdir() if p.suffix in (".html", ".js", ".css")}
    page = "\n".join(t for n, t in code.items() if not n.endswith(".css"))
    known = set().union(*(speclib.own(s) for s in SPECS.values()))
    internal = {p["part"] for s in SPECS.values() for p in s["anatomy"] if p.get("internal")}
    used = set(re.findall(r"(?<![\w-])k-[a-z0-9]+(?:-[a-z0-9]+)*(?![\w-])", page))
    for c in sorted(used):
        if c in internal:
            bad.append(f"{c} is internal to the kit: do not use it")
        elif c not in known and not speclib.HELPERS.match(c) and not any(k.endswith("-") and c.startswith(k) for k in known):
            bad.append(f"{c} is in no contract")
    ui = json.loads((folder / "ui-map.json").read_text(encoding="utf-8"))
    for w in ui["widgets"]:
        spec = SPECS.get(w["control"])
        if not spec:
            bad.append(f"ui-map: {w['widget']}: there is no control {w['control']}")
            continue
        for c in w["uses"]:
            if c not in speclib.own(spec):
                bad.append(f"ui-map: {w['widget']}: {c} is not part of {w['control']}")
    for name, css in code.items():
        text = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
        if name.startswith("skin-") and name.endswith(".css"):
            skin = name[5:].split(".")[0].split("-")[0]
            for sel in re.findall(r"([^{}]+)\{", text):
                if not sel.strip().startswith(("@", f'[data-skin="{skin}"]')):
                    bad.append(f'{name}: {sel.strip()} must start with [data-skin="{skin}"]')
        elif name.endswith(".css"):
            for value in re.findall(r"#[0-9a-fA-F]{3,8}\b(?=[^{}]*\})|\brgba?\(", text):
                bad.append(f"{name}: raw colour {value}; it belongs in the skin")
    routes = set(json.loads((folder / "contract.json").read_text(encoding="utf-8"))["routes"])
    called = set(re.findall(r"kit\.call\(\s*[\"']([^\"']+)", page))
    bad += [f"contract.json lacks the route {r}" for r in sorted(called - routes)] + [f"contract.json has the route {r}, which no page calls" for r in sorted(routes - called)]
    return bad, ui


# Native widgets on screen that dkit has a look for, and that still have none.
LEFT = """() => { const n = {};
  for (const e of document.querySelectorAll('button, select, textarea, table, progress, input:not([type=hidden], [type=color], [type=image])')) {
    if (!e.checkVisibility() || [...e.classList].some((c) => c.startsWith('k-')) || e.closest('[class*="k-"]:not(body, html, .k-card, .k-card *)')) continue;
    const k = e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : ''); n[k] = (n[k] || 0) + 1; }
  return Object.entries(n).map(([k, c]) => `${k} x${c}`); }"""


def check(target, out=None, before=None):
    """Returns (what is wrong, one line on what is left)."""
    from specpage import AUDIT
    folder = Path(str(target))
    bad, ui = check_files(folder) if (folder / "ui-map.json").is_file() else ([], None)
    with opened(target) as (page, errors):
        if not page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--k-accent')"):
            bad.append("kit.css is not loaded: is --kit the address the app serves dkit at?")
        live = set(page.evaluate("[...new Set([...document.querySelectorAll('body, body *')].flatMap((n) => [...n.classList]))]"))
        if ui is None:
            known = set().union(*(speclib.own(s) | {p["part"] for p in s["anatomy"]} for s in SPECS.values()))
            bad += [f"{c} is in no contract" for c in live if c.startswith("k-") and c not in known and not speclib.HELPERS.match(c)
                    and not any(k.endswith("-") and c.startswith(k) for k in known)]
        for name, s in SPECS.items():
            s = {**s, "anatomy": [p for p in s["anatomy"] if "from" not in p]}  # a chip in a filter is checked as a chip
            if public(s) & live:
                bad += [f"{name}: {x}" for x in page.evaluate(AUDIT, [s, False])["bad"]]
        left = page.evaluate(LEFT)
        if out:
            shots(page, out, before)
        bad += ["page error: " + e for e in errors]
    line = f"{len([c for c in live if c.startswith('k-')])} kit classes on the page; without one: {', '.join(left) or 'none'}"
    if ui:
        drawn = [w for w in ui["widgets"] if set(w["uses"]) & live]
        line += f"; {len(ui['widgets'])} widgets mapped, {len(drawn)} drawn, {len(ui['missing'])} without a control"
    return sorted(set(bad)), line


def shots(page, out, before):
    """One image: before (if given), light, dark."""
    images = [Path(before).read_bytes()] if before else []
    page.wait_for_timeout(500)  # entry animations
    kit = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--k-accent') !== ''")
    for theme in ("light", "dark") if kit else ("",):  # before inject there is one look: the app's own
        if theme:
            # An app may switch by a class instead (Tailwind and many others): set both.
            page.evaluate("(t) => { const r = document.documentElement; r.dataset.theme = t; r.classList.toggle('dark', t === 'dark'); }", theme)
        page.wait_for_timeout(400)  # colour transitions
        images.append(page.screenshot())
    sheet = page.context.browser.new_page(viewport={"width": 800 * len(images), "height": 100})
    sheet.set_content(f'<body style="margin:0;background:#888;display:grid;grid-template-columns:repeat({len(images)},1fr);gap:8px;align-items:start">'
                      + "".join(f'<img style="width:100%" src="data:image/png;base64,{base64.b64encode(x).decode()}">' for x in images))
    sheet.wait_for_function("[...document.images].every((i) => i.complete)")
    sheet.screenshot(path=out, full_page=True)
    sheet.close()
