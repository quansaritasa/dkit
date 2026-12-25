"""Control specs (web/spec/**/*.kit.json): loading, static checks and a draft from the code. Format: control-spec.md.

  python tests/speclib.py check [control...]   static checks (no browser); no name = all, plus kit-wide coverage
  python tests/speclib.py fmt [control...]     rewrite the files in the one layout: one entry per line, fields in order
  python tests/speclib.py draft <control>      facts from the CSS, JS and kit.d.ts to write a spec from
The browser half is spec_conformance_test.py.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB, SPEC = ROOT / "web", ROOT / "web" / "spec"
FIELDS = {"control": str, "source": str, "about": str, "functions": list, "types": list, "uses": list, "anatomy": list, "intents": str,
          "variants": dict, "props": dict, "methods": dict, "attrs": dict, "states": dict, "events": dict, "keys": dict,
          "tokens": dict, "examples": list, "checks": list, "testedBy": list, "gaps": list}
NEEDED = ("control", "source", "about", "anatomy", "examples")
PART = {"part", "with", "role", "in", "order", "required", "many", "when", "from", "portal", "doc"}
STEPS = {"press", "click", "dblclick", "hover", "fill", "focus", "wait", "drag", "resize", "eval"}
MAX_FILES = 15
INTERNAL = {"listbox", "nested"}  # kit.menu options only the kit itself passes
INTENTS = ("primary", "success", "warn", "danger", "info", "neutral")
# Variables every control shares: intent colours, a skin's or user's own, layout gaps.
COMMON = re.compile(r"--k-(c(-.+)?|u-.+|geo-.+|ink-.+|gap|pad-x)$")

# Classes that are not controls: layout and text helpers, effects, icons, the optional markdown pack's box.
HELPERS = re.compile(r"k-(fx-.+|gap-\d|cols-(\d|auto)|pad(-.+)?|h[123]|screen|stack|row|wrap|grow|fill|none|scroll|between|end|center|top|grid|"
                     r"shell|label|link|mono|muted|faint|strong|small|truncate|clamp-2|sr-only|num|tabular|enter|doc|icon(-glyph)?|"
                     r"caret(-closed)?|ripple(-clip)?)$")
# kit.d.ts exports that are not controls.
NOT_CONTROLS = set("""OS os Intent INTENTS Transport setTransport electronTransport tauriTransport wailsTransport httpTransport
transportName call on Child ElProps el mods iconNames icon caret fmtDur fmtNum store theme CustomValues customKeys custom
frontmatterBlock markdown BounceOptions bounce inspector""".split())


def load():
    return {p.name.removesuffix(".kit.json"): (p, json.loads(p.read_text(encoding="utf-8"))) for p in sorted(SPEC.rglob("*.kit.json"))}


def layout(s):
    """The file text: fields in FIELDS order, one entry per line, so diffs and reading stay easy."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    out = []
    for k in sorted(s, key=lambda k: list(FIELDS).index(k) if k in FIELDS else 99):
        v = s[k]
        if isinstance(v, dict) and v:
            out.append(f"  {j(k)}: {{\n" + ",\n".join(f"    {j(a)}: {j(b)}" for a, b in v.items()) + "\n  }")
        elif isinstance(v, list) and v and k not in ("uses", "testedBy"):
            out.append(f"  {j(k)}: [\n" + ",\n".join("    " + j(x) for x in v) + "\n  ]")
        else:
            out.append(f"  {j(k)}: {j(v)}")
    return "{\n" + ",\n".join(out) + "\n}\n"


def css_rules():
    """(selector, body) of every kit rule, skins and @keyframes left out."""
    out = []
    files = [p for p in sorted((WEB / "css").glob("*.css")) if not p.name.startswith("skin-")] + [WEB / "reply" / "reply.css"]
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


def top_names(ts):
    """Option names in the last `opts?: {...}` or an interface body, one level deep."""
    body, depth, cur, names = ts, 0, "", []
    for ch in body:
        if ch in "{([<":
            depth += 1
        elif ch in "})]>" and not cur.endswith("="):
            depth -= 1
        if depth == 0 and ch in ";\n":
            names.append(cur); cur = ""
        else:
            cur += ch
    names.append(cur)
    return {m.group(1) for n in names if (m := re.match(r"\s*(?:/\*\*.*?\*/\s*)?(?:readonly )?(\w+)\??\s*[:(]", n))}


def opt_names(spec):
    """Option names of the first builder: its inline opts object plus any *Options/*Spec interface it names."""
    if not spec.get("functions"):
        return set()
    ts = spec["functions"][0]["ts"]
    names, m = set(), re.search(r"(?:opts|spec)\??: (.*)$", ts, re.S)
    if not m:
        return set()
    rest = m.group(1)
    depth = 0
    for i, ch in enumerate(rest):  # cut at the parameter list's end
        depth += (ch in "({[") - (ch in ")}]")
        if depth < 0:
            rest = rest[:i]; break
    dropped = set(re.findall(r'"(\w+)"', "".join(re.findall(r"Omit<\w+(?:<\w+>)?, ([^>]*)>", rest))))
    for name in re.findall(r"\b(\w+(?:Options|Spec))\b", rest):
        ts2 = exports()[name][0]
        names |= top_names(ts2[ts2.index("{") + 1:ts2.rindex("}")]) - dropped
    if "{" in rest:
        names |= top_names(rest[rest.index("{") + 1:rest.rindex("}")])
    return names


def own_tokens(spec, rules, shared):
    """Variables only this control's rules read or set: what an app may override."""
    mine, out = own(spec), set()
    for sel, body, f in rules:
        if classes(sel) & mine and f != "custom":  # custom.css holds the user's overrides, not the control
            out |= {t for t in re.findall(r"var\((--k-[a-z0-9-]+)", body) if t not in shared and not COMMON.match(t)}
    return out


def styled_states(spec, rules):
    """(class, state) pairs the CSS styles: `.k-x[aria-y]`, `.k-x:checked` and the like."""
    out = set()
    for sel, _, _ in rules:
        for c, tail in re.findall(r"\.(k-[a-z0-9-]+)((?:\[[^\]]*\]|:[a-z-]+(?:\((?:[^()]|\([^()]*\))*\))?)*)", sel):
            if c in own(spec):
                tail = re.sub(r":not\((?:[^()]|\([^()]*\))*\)", "", tail)
                out |= {(c, a) for a in re.findall(r"\[([a-z-]+)", re.sub(r":has\(.*", "", tail))}
                out |= {(c, a) for a in re.findall(r"(?<!\():(?:checked|disabled|indeterminate)", tail)}
    return {(c, a) for c, a in out if a not in ("class", "hidden", "type", "data-fx")}


def defaults(spec, code):
    """Option -> default as written in the builder's signature: `name = literal`."""
    m = re.search(rf"export (?:async )?function {spec['functions'][0]['name']}\((.*)\) \{{$", code, re.M) if spec.get("functions") else None
    return {k: json.loads(v) for k, v in re.findall(r'(\w+)(?:: \w+)? = ("[^"]*"|true|false|null|\[\]|\d+)(?=,| \})', m.group(1))} if m else {}


def read_opts(spec, code):
    """Options the main function's file reads as `opts.x`."""
    if not spec.get("functions"):
        return set()
    m = re.search(rf"^export (?:async )?function {spec['functions'][0]['name']}\(.*?(?=\0|\Z)", code, re.M | re.S)
    return set(re.findall(r"\bopts\??\.(\w+)", m.group())) - INTERNAL if m else set()


def shared_tokens():
    return set(re.findall(r"(--k-[a-z0-9-]+)\s*:", (WEB / "css" / "tokens.css").read_text(encoding="utf-8")))


def check(name, path, s, specs, rules, shared, dts):
    bad = []
    say = lambda t: bad.append(f"{name}: {t}")
    for k, v in s.items():
        if k not in FIELDS:
            say(f"unknown field {k!r}")
        elif not isinstance(v, FIELDS[k]):
            say(f"{k} must be a {FIELDS[k].__name__}")
        elif not v:
            say(f"{k} is empty: leave it out")
    missing = [k for k in NEEDED if k not in s]
    if bad or missing:
        return bad + [f"{name}: missing {k}" for k in missing]
    if path.read_text(encoding="utf-8") != layout(s):
        say("layout is off: run speclib.py fmt")
    if s["control"] != name:
        say(f"control is {s['control']!r}, file is {name}")
    if s["source"] not in ("html", "builder", "both"):
        say("source must be html, builder or both")
    if s["source"] != "html" and not s.get("functions"):
        say(f"source {s['source']} needs functions")
    kinds = {k for e in s["examples"] for k in ("html", "js") if k in e}
    if kinds != {"html": {"html"}, "builder": {"js"}, "both": {"html", "js"}}[s["source"]]:
        say(f"examples are {sorted(kinds)}, which does not fit source {s['source']}")
    known = {c for sel, _, _ in rules for c in classes(sel)}
    code = "\0".join(p.read_text(encoding="utf-8") for p in [*(WEB / "js").rglob("*.js"), *(WEB / "reply").glob("*.js")])
    parts = [p.get("part") for p in s["anatomy"]]
    for p in s["anatomy"]:
        if set(p) - PART:
            say(f"part {p.get('part')}: unknown key {set(p) - PART}")
        for parent in [p["in"]] if isinstance(p.get("in"), str) else p.get("in", []):
            if parent not in parts:
                say(f"part {p['part']}: parent {parent} is not in anatomy")
        if "from" in p and p["from"] not in s.get("uses", []):
            say(f"part {p['part']}: {p['from']} is not in uses")
        if "from" in p and p["from"] in specs and p["part"] not in {x["part"] for x in specs[p["from"]][1]["anatomy"]}:
            say(f"part {p['part']} is not a part of {p['from']}")
    if len(parts) != len(set(parts)):
        say("a part is listed twice")
    takes = {c for sel, _, _ in rules if '[class*="-primary"]' in sel for c in classes(sel)}
    if s.get("intents") not in (takes & own(s) or {None}):
        say(f"intents should be {sorted(takes & own(s))}")
    for c in own(s) - {f"{s.get('intents')}-{i}" for i in INTENTS}:
        if c.endswith("-"):  # k-dtree-f-<key>: the app picks the end
            c = c.rstrip("-")
        if c not in known and not re.search(r"\b" + re.escape(c) + r"\b", code):
            say(f"class {c} is in neither the CSS nor the JS")
    styled = {c for sel, _, f in rules if f != "custom" for c in classes(sel)}
    for c, doc in s.get("variants", {}).items():
        if not c.endswith("-") and not doc.startswith("marker: ") and c not in styled and not re.search(rf"\.{c}\b", code):
            say(f"variant {c} does nothing: no style, and no JS selects it")
    for o in sorted(read_opts(s, code) - set(s.get("props", {}))):
        say(f"option {o} is read by the code but is not in kit.d.ts")
    for u in s.get("uses", []):
        if u not in specs:
            say(f"uses {u}, which has no spec")
    for field in ("attrs", "states", "keys"):
        for part in s.get(field, {}):
            if part not in parts and part != "document":
                say(f"{field}: {part} is not in anatomy")
    for ev, e in s.get("events", {}).items():
        if e.get("on") not in parts:
            say(f"event {ev}: on {e.get('on')} is not in anatomy")
        if "detail" not in e or "bubbles" not in e:
            say(f"event {ev} needs detail and bubbles")
    for b in s.get("functions", []):
        if b["ts"] not in dts.get(b["name"], []):
            say(f"function {b['name']}: ts differs from kit.d.ts")
    for t in s.get("types", []):
        if not any(t in v for v in dts.values()):
            say(f"type not in kit.d.ts verbatim: {t[:60]}")
    want, have = opt_names(s), set(s.get("props", {}))
    if want != have:
        say(f"props differ from kit.d.ts: missing {sorted(want - have)}, extra {sorted(have - want)}")
    for t in sorted(own_tokens(s, rules, shared) - set(s.get("tokens", {}))):
        say(f"token {t} is read by its CSS but not listed")
    for t in s.get("tokens", {}):
        if not any(t in body or t in sel for sel, body, _ in rules) and t not in code:
            say(f"token {t} is not used anywhere")
    listed = {a for f in ("states", "attrs") for m in s.get(f, {}).values() for a in m} | set(re.findall(r"[a-z-]+", " ".join(k for m in s.get("attrs", {}).values() for k in m)))
    for c, a in sorted(styled_states(s, rules)):
        if a not in listed:
            say(f"{c} is styled by {a}, which is not in states or attrs")
    for k, v in defaults(s, code).items():
        if k in s.get("props", {}) and v != s["props"][k].get("default", v if v in ("", None, [], False) else "none given"):
            say(f"prop {k}: default is {v!r} in the code")
    for e in s["examples"]:
        if ("html" in e) == ("js" in e) or not e.get("title"):
            say("an example needs a title and one of html or js")
    for c in s.get("checks", []):
        if not c.get("title") or not (c.get("expect") or c.get("fires")):
            say("a check needs a title, and expect or fires")
        if c.get("example", 0) >= len(s["examples"]):
            say(f"check {c.get('title')}: no example {c['example']}")
        for st in c.get("steps", []):
            if st[0] not in STEPS:
                say(f"check {c.get('title')}: unknown step {st[0]}")
    for ev in s.get("events", {}):
        if not any(c.get("fires", {}).get("event") == ev for c in s.get("checks", [])):
            say(f"event {ev} has no check that fires it")
    for t in s.get("testedBy", []):
        if not (ROOT / t).is_file():
            say(f"testedBy {t} does not exist")
    return bad


def check_all(only=()):
    specs, rules, shared, dts = load(), css_rules(), shared_tokens(), exports()
    bad = []
    for name, (path, s) in specs.items():
        if not only or name in only:
            bad += check(name, path, s, specs, rules, shared, dts)
    if only:
        return bad + [f"{n}: no spec file" for n in only if n not in specs]
    owners = {}
    for name, (_, s) in specs.items():
        for c in own(s):
            owners.setdefault(c, []).append(name)
    bad += [f"class {c} is claimed by {o}" for c, o in owners.items() if len(o) > 1]
    for sel, _, f in rules:
        bad += [f"class {c} ({f}.css) is in no spec and is not a helper" for c in classes(sel) if c not in owners and not HELPERS.match(c)]
    claimed = {b["name"] for _, s in specs.values() for b in s.get("functions", [])}
    claimed |= {re.match(r"export \w+ (\w+)", t).group(1) for _, s in specs.values() for t in s.get("types", [])}
    bad += [f"kit.d.ts export {n} is in no spec" for n in dts if n not in claimed and n not in NOT_CONTROLS]
    for d in {p.parent for p, _ in specs.values()}:
        n = len(list(d.glob("*.kit.json")))
        if n > MAX_FILES:
            bad.append(f"{d.relative_to(ROOT)} holds {n} specs, over {MAX_FILES}")
    return sorted(set(bad))


def draft(name):
    rules, shared, dts = css_rules(), shared_tokens(), exports()
    pat = re.compile(rf"k-{re.escape(name)}(-|$)")
    mine = sorted({c for sel, _, _ in rules for c in classes(sel) if pat.match(c)})
    fake = {"anatomy": [{"part": c} for c in mine]}
    print("css files:", sorted({f for sel, _, f in rules if classes(sel) & set(mine)}))
    print("classes:", " ".join(mine))
    print("own tokens:", " ".join(sorted(own_tokens(fake, rules, shared))))
    print("attributes in css:", " ".join(sorted({a for sel, _, _ in rules if classes(sel) & set(mine) for a in re.findall(r"\[[a-z][^\]]*\]", sel)})))
    print("skins:", " ".join(p.stem for p in sorted((WEB / "css").glob("skin-*.css")) if re.search(rf"\.k-{re.escape(name)}\b", p.read_text(encoding="utf-8"))))
    for p in [*(WEB / "js").rglob("*.js"), *(WEB / "reply").glob("*.js")]:
        if re.search(rf"\bk-{re.escape(name)}\b", p.read_text(encoding="utf-8")):
            print("js:", p.relative_to(ROOT).as_posix())
    for t in sorted((ROOT / "tests").glob("*_test.py")):
        if re.search(rf"\bk-{re.escape(name)}\b|kit\.{re.escape(name)}\b", t.read_text(encoding="utf-8")):
            print("test:", t.relative_to(ROOT).as_posix())
    for n, v in dts.items():
        if n.lower().startswith(name):
            print("\n".join(v))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    cmd, *names = sys.argv[1:] or ["check"]
    if cmd == "draft":
        for n in names:
            print(f"== {n}"); draft(n)
    elif cmd == "fmt":
        for n, (p, s) in load().items():
            if not names or n in names:
                p.write_text(layout(s), encoding="utf-8", newline="\n")
    else:
        problems = check_all(names)
        print("\n".join(problems) or "specs ok")
        sys.exit(bool(problems))
