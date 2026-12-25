"""Put dkit into an app's own pages. The steps are in SKILL.md next to this file.

  dkit.py inject <file or folder>... [--dry] [--kit /kit] [--copy]   add the kit and its classes to the app's markup, in place
  dkit.py colours <css file or folder>...            the app's own colour variables, to point at the kit's
  dkit.py spec <control>...                          the contracts, short, many at once
  dkit.py controls [word]                            every control in one line
  dkit.py check <page or URL> [out.png] [--before image]   contracts, leftovers and errors; out.png shows before, light and dark
  dkit.py serve <page> [port]                        open the page in a browser

--kit is where the app serves dkit's web/ folder; --copy puts a copy in kit/ next to the page and links that.
A page on disk is served from its own folder, with dkit at /kit. A folder with ui-map.json (a rebuild) is checked against its map too.
check looks at the page as it first opens; popups that are never opened are not inspected.
"""
import argparse
import base64
import contextlib
import functools
import http.server
import json
import re
import sys
import threading
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tests"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import speclib  # noqa: E402
from inject import MARKUP, SHEET, WHOLE, colours, copy_kit, inject, sheet  # noqa: E402

SPECS = {n: s for n, (_, s) in speclib.load().items()}


class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keep connections: a page with 200 scripts, opened a few dozen times, runs Windows out of ports

    def log_message(self, *args):
        pass

    def translate_path(self, path):
        """/kit/ is dkit's web/ folder, unless the app has a kit/ of its own."""
        clean = urllib.parse.unquote(urllib.parse.urlsplit(path).path)
        if clean.startswith("/kit/") and not (Path(self.directory) / "kit" / "kit.css").exists():
            file = (ROOT / "web" / clean[5:]).resolve()
            return str(file if file.is_relative_to(ROOT / "web") else ROOT / "web" / "none")
        return super().translate_path(path)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # kit.js loads many files at once


def server(page, port=0):
    """Serves a page on disk. Returns (server, address). A page inside this repo is served from the repo, so ../../web resolves."""
    page = Path(page).resolve()
    page = page / "index.html" if page.is_dir() else page
    root = ROOT if page.is_relative_to(ROOT) else page.parent
    srv = Server(("127.0.0.1", port), functools.partial(Quiet, directory=str(root)))
    return srv, f"http://127.0.0.1:{srv.server_port}/{urllib.parse.quote(page.relative_to(root).as_posix())}"


@contextlib.contextmanager
def opened(target, width=1600, height=1000):
    """A page on disk or a running one in a browser, drawn. Yields (page, errors)."""
    from playwright.sync_api import TimeoutError as Late, sync_playwright
    url, srv = str(target), None
    if not re.match(r"https?://", url):
        srv, url = server(target)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page, errors = browser.new_page(viewport={"width": width, "height": height}, color_scheme="light"), []
            page.on("pageerror", lambda e: errors.append(str(e)))
            if urllib.parse.urlsplit(url).hostname not in ("127.0.0.1", "localhost"):  # someone's live app: read only
                page.route("**/*", lambda r: r.continue_() if r.request.method == "GET" else r.abort())
            page.goto(url)
            try:
                page.wait_for_load_state("networkidle", timeout=5000)  # a page with a live event stream never gets there
            except Late:
                pass
            if (Path(str(target)) / "ui-map.json").is_file():
                page.wait_for_selector("body[data-ready]", state="attached", timeout=15000)
            yield page, errors
            browser.close()
    finally:
        if srv:
            srv.shutdown()
            srv.server_close()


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


def put(paths, kit, dry, copy):
    files = []
    for p in map(Path, paths):
        if not p.exists():
            sys.exit(f"{p} does not exist")
        files += [f for f in sorted(p.rglob("*")) if f.suffix.lower() in MARKUP and not {"node_modules", "dist", "build", "vendor", ".git", "kit"} & set(f.relative_to(p).parts)] if p.is_dir() else [p]
    for f in files:
        if f.suffix.lower() not in MARKUP:
            print(f"{f}: not markup, skipped. Markup built in scripts: add the classes by hand")
            continue
        if copy and not dry and not (f.parent / "kit" / "kit.css").exists() and "</head>" in f.read_text(encoding="utf-8"):
            copy_kit(f.parent / "kit")
        done, notes = inject(f, "kit" if copy else kit, dry)
        if done or notes:
            print(f"{f}")
            print("\n".join([f"  {n}x {what}" for what, n in done.most_common()] + ["  decide: " + n for n in notes]))
    if files and not any(f.suffix.lower() in WHOLE for f in files):
        home = Path(paths[0]) if Path(paths[0]).is_dir() else files[0].parent
        if not dry:
            sheet(home)
        print(f'Bundled app: import in this order, once: "@quansaritasa/dkit/kit.css", the app\'s own CSS, "{home / SHEET}", and "@quansaritasa/dkit"')


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="do", required=True)
    p = sub.add_parser("inject")
    p.add_argument("paths", nargs="+")
    p.add_argument("--kit", default="/kit")
    p.add_argument("--dry", action="store_true")
    p.add_argument("--copy", action="store_true")
    sub.add_parser("colours").add_argument("paths", nargs="+")
    sub.add_parser("spec").add_argument("names", nargs="+")
    sub.add_parser("controls").add_argument("word", nargs="?", default="")
    p = sub.add_parser("check")
    p.add_argument("page")
    p.add_argument("out", nargs="?")
    p.add_argument("--before")
    p = sub.add_parser("serve")
    p.add_argument("page")
    p.add_argument("port", nargs="?", type=int, default=47822)
    a = ap.parse_args(argv)
    if a.do == "inject":
        put(a.paths, a.kit.rstrip("/"), a.dry, a.copy)
    elif a.do == "colours":
        files = [f for p in map(Path, a.paths) for f in (sorted(p.rglob("*.css")) if p.is_dir() else [p]) if not {"node_modules", "vendor", "kit"} & set(f.parts)]
        print("\n".join(colours(files)))
    elif a.do == "spec":
        spec(a.names)
    elif a.do == "controls":
        controls(a.word)
    elif a.do == "check":
        bad, line = check(a.page, a.out, a.before)
        print("\n".join(bad + [line]))
        sys.exit(1 if bad else 0)
    else:
        srv, url = server(a.page, a.port)
        print(url, flush=True)
        srv.serve_forever()


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1:])
