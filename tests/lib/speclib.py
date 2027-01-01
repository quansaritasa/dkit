"""Control specs (web/spec/**/*.kit.json): loading, layout and kit.d.ts facts, plus the CLI. Format: control-spec.md.

  python tests/lib/speclib.py check [control...]   static checks (no browser); no name = all, plus kit-wide coverage
  python tests/lib/speclib.py fmt [control...]     refill what comes from kit.d.ts (types, args, required) and rewrite the one layout
  python tests/lib/speclib.py draft <control>      facts from the CSS, JS and kit.d.ts to write a spec from
Checks live in speccheck.py, rule helpers and the draft in specrules.py.
The browser half is spec_conformance_test.py and spec_proof_test.py. The shape is web/spec/control.schema.json.
"""
import json
import re
import sys
from pathlib import Path

import spectypes

ROOT = Path(__file__).resolve().parents[2]
WEB, SPEC = ROOT / "web", ROOT / "web" / "spec"
SCHEMA = json.loads((SPEC / "control.schema.json").read_text(encoding="utf-8"))
FIELDS = list(SCHEMA["properties"])
STEPS = {"press", "click", "dblclick", "hover", "fill", "focus", "wait", "drag", "resize", "eval"}
MAX_FILES = 15
INTERNAL = {"listbox", "nested"}  # kit.menu options only the kit itself passes
INTENTS = ("primary", "success", "warn", "danger", "info", "neutral")
# Variables every control shares: intent colours, a skin's or user's own, layout gaps.
# CSS files that restyle other controls (user overrides, selected styles): their rules do not define those controls.
CROSS = ("custom", "sel")
COMMON = re.compile(r"--k-(c(-.+)?|u-.+|geo-.+|ink-.+|gap|pad-x)$")

# Files of controls for one kind of app (level app): their words are not in kit.text.
APP_FILES = {"chatbox", "folderpicker.js", "remoteconnect.js", "pickpath.js"}

# Classes that are not controls: layout and text helpers, effects, icons, the optional markdown pack's box.
HELPERS = re.compile(r"k-(fx-.+|gap-\d|cols-(\d|auto)|pad(-.+)?|h[123]|screen|stack|row|wrap|reel|frame|grow|fill|none|scroll|between|end|center|top|grid|"
                     r"shell(-page)?|label|link|mono|muted|faint|strong|head-text|small|truncate|clamp-2|sr-only|num|tabular|enter|doc|icon(-glyph)?|"
                     r"caret(-closed)?|ripple(-clip)?)$")
# kit.d.ts exports that are not controls.
NOT_CONTROLS = set("""OS os Intent INTENTS Transport setTransport electronTransport tauriTransport wailsTransport httpTransport
transportName call on Child ElProps el mods iconNames icon caret fmtDur fmtNum store theme CustomValues customKeys custom
text TextKey frontmatterBlock markdown BounceOptions bounce inspector""".split())


def load():
    return {p.name.removesuffix(".kit.json"): (p, json.loads(p.read_text(encoding="utf-8"))) for p in sorted(SPEC.rglob("*.kit.json"))}


def layout(s):
    """The file text: fields in FIELDS order, one entry per line, so diffs and reading stay easy."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    out = []
    for k in sorted(s, key=lambda k: FIELDS.index(k) if k in FIELDS else 99):
        v = s[k]
        if isinstance(v, dict) and v:
            out.append(f"  {j(k)}: {{\n" + ",\n".join(f"    {j(a)}: {j(b)}" for a, b in v.items()) + "\n  }")
        elif isinstance(v, list) and v and k not in ("uses", "testedBy"):
            out.append(f"  {j(k)}: [\n" + ",\n".join("    " + j(x) for x in v) + "\n  ]")
        else:
            out.append(f"  {j(k)}: {j(v)}")
    return "{\n" + ",\n".join(out) + "\n}\n"


def shown(spec, check):
    """What a check mounts: its own js or html, else one of the examples."""
    return check if {"js", "html"} & set(check) else spec["examples"][check.get("example", 0)]


def css_rules():
    """(selector, body) of every kit rule, skins and @keyframes left out."""
    out = []
    files = [p for p in sorted((WEB / "css").rglob("*.css")) if "skins" not in p.parts] + [WEB / "reply" / "reply.css"]
    for p in files:
        text = re.sub(r"/\*.*?\*/", "", p.read_text(encoding="utf-8"), flags=re.S)
        out += [(sel.strip(), body, p.stem) for sel, body in re.findall(r"([^{};]+)\{([^{}]*)\}", text)]
    return out


def classes(text):
    return set(re.findall(r"\.(k-[a-z0-9]+(?:-[a-z0-9]+)*)", text))


def exports():
    """kit.d.ts exports: name -> [verbatim declaration]."""
    text, out = (WEB / "kit.d.ts").read_text(encoding="utf-8").replace("\r\n", "\n"), {}
    for m in re.finditer(r"^export (?:function|const|interface|type) (\w+)", text, re.M):
        line_end = text.index("\n", m.start())
        end = line_end
        if text[m.start():line_end].endswith(("{", "=")):  # multi-line body
            close = re.compile(r"^\};?$|;$", re.M) if text[line_end - 1] == "=" else re.compile(r"^\};?$", re.M)
            end = close.search(text, line_end + 1).end()
        out.setdefault(m.group(1), []).append(text[m.start():end])
    return out


def own(spec):
    """Every class this spec accounts for."""
    return ({p["part"] for p in spec["anatomy"] if p["part"].startswith("k-") and "from" not in p}
            | set(spec.get("variants", {}))
            | {f"{spec['intents']}-{i}" for i in INTENTS if "intents" in spec})


def known_types(dts):
    return {n for n, v in dts.items() if re.match(r"export (interface|type) ", v[0]) and n not in spectypes.NAMES}


def all_types(dts):
    known = known_types(dts)
    return {n: spectypes.declaration(dts[n][0], known)["type"] for n in known}


def options(spec, types):
    """The option fields of the main function: name -> {"type", "optional"}."""
    if not spec.get("functions"):
        return {}
    f = spec["functions"][0]
    sigs = [f] if "args" in f else [m["type"]["function"] for m in spectypes.fields(f["type"], types).values() if "function" in m["type"]]
    return next((spectypes.fields(a["type"], types) for sig in sigs for a in sig["args"] if a["name"] == "spec" or (a["name"] == "opts" and "args" in f)), {})


def derive(spec, dts):
    """The spec with everything kit.d.ts already says filled in: signatures, types, option types, methods, the public name."""
    s, known, types = json.loads(json.dumps(spec)), known_types(dts), all_types(dts)
    pick = lambda old, new, *keep: {**new, **{k: old[k] for k in keep if k in old}}
    for x in s.get("functions", []) + s.get("types", []):
        if x["ts"] not in dts[x["name"]]:
            x["ts"] = dts[x["name"]][0]
    if s.get("functions"):
        s["api"] = "kit." + s["functions"][0]["name"]
        s["functions"] = [pick(f, {"name": f["name"], "ts": f["ts"], **spectypes.declaration(f["ts"], known)}, "doc") for f in s["functions"]]
    if s.get("types"):
        s["types"] = [{"name": t["name"], "ts": t["ts"], **spectypes.declaration(t["ts"], known)} for t in s["types"]]
    opts, old = options(s, types), s.get("props", {})
    props = {k: {"type": opts[k]["type"], **({} if opts[k].get("optional") else {"required": True}), **{x: v[x] for x in ("default", "doc") if x in v}} for k, v in old.items() if k in opts}
    props |= {k: pick({}, {"type": v["type"], **({} if v.get("optional") else {"required": True})}) for k, v in opts.items() if k not in props}
    main = s["functions"][0] if s.get("functions") else {}
    made = spectypes.fields(main.get("returns") or main.get("type"), types)
    methods = {k: {**v["type"]["function"], **({"doc": s["methods"][k]["doc"]} if k in s.get("methods", {}) else {})}
               for k, v in made.items() if isinstance(v["type"], dict) and "function" in v["type"]}
    for field, v in (("props", props), ("methods", methods)):
        s.pop(field, None)
        if v:
            s[field] = v
    return s


if __name__ == "__main__":
    import speccheck
    import specrules

    sys.stdout.reconfigure(encoding="utf-8")
    cmd, *names = sys.argv[1:] or ["check"]
    if cmd == "draft":
        for n in names:
            print(f"== {n}"); specrules.draft(n)
    elif cmd == "fmt":
        for n, (p, s) in load().items():
            if not names or n in names:
                p.write_text(layout(derive(s, exports())), encoding="utf-8", newline="\n")
    else:
        problems = speccheck.check_all(names)
        print("\n".join(problems) or "specs ok")
        sys.exit(bool(problems))
