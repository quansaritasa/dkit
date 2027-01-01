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
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from contracts import check, controls, spec  # noqa: E402
from inject import SHEET, colours, copy_kit, inject, sheet  # noqa: E402
from markup import MARKUP, WHOLE  # noqa: E402
from serve import opened, server  # noqa: E402,F401  (opened: tests drive pages through dkit.opened)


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
