"""Control specs (web/spec/**/*.kit.json): loading, static checks and a draft from the code. Format: control-spec.md.

  python tests/lib/speclib.py check [control...]   static checks (no browser); no name = all, plus kit-wide coverage
  python tests/lib/speclib.py fmt [control...]     refill what comes from kit.d.ts (types, args, required) and rewrite the one layout
  python tests/lib/speclib.py draft <control>      facts from the CSS, JS and kit.d.ts to write a spec from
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


def refs(x):
    """Every type name a piece of a spec refers to."""
    if isinstance(x, dict):
        return {x["ref"]} if isinstance(x.get("ref"), str) else {r for v in x.values() for r in refs(v)}
    return {r for v in x for r in refs(v)} if isinstance(x, list) else set()


def invalid(v, rule, at=""):
    """Problems of a value against the part of JSON Schema that control.schema.json uses."""
    if "$ref" in rule:
        return invalid(v, SCHEMA["$defs"][rule["$ref"].rsplit("/", 1)[1]], at)
    if "anyOf" in rule:
        tries = [invalid(v, r, at) for r in rule["anyOf"]]
        return [] if [] in tries else min(tries, key=len)
    if ("const" in rule and v != rule["const"]) or ("enum" in rule and v not in rule["enum"]):
        return [f"{at}: {json.dumps(v)} is not {rule.get('const', rule.get('enum'))}"]
    kind = rule.get("type")
    if kind and not isinstance(v, {"object": dict, "array": list, "string": str, "boolean": bool, "integer": int, "null": type(None)}[kind]):
        return [f"{at}: must be {kind}"]
    bad = []
    if isinstance(v, (dict, list, str)) and len(v) < rule.get({dict: "minProperties", list: "minItems", str: "minLength"}[type(v)], 0):
        bad.append(f"{at} is empty: leave it out")
    if kind == "string" and not re.search(rule.get("pattern", ""), v):
        bad.append(f"{at}: {v!r} does not match {rule['pattern']}")
    if kind == "array":
        bad += [b for i, x in enumerate(v) for b in invalid(x, rule.get("items", {}), f"{at}[{i}]")]
    if kind == "object":
        bad += [f"{at} lacks {k}" for k in rule.get("required", []) if k not in v]
        for k, x in v.items():
            sub = rule.get("properties", {}).get(k, rule.get("additionalProperties", {}))
            bad += [f"{at} has unknown {k}"] if sub is False else invalid(x, sub, f"{at}.{k}")
    return bad


def own_tokens(spec, rules, shared):
    """Variables only this control's rules read or set: what an app may override."""
    mine, out = own(spec), set()
    for sel, body, f in rules:
        if classes(sel) & mine and (f not in CROSS or spec["control"] == f):  # custom.css and sel.css restyle many controls: not theirs
            out |= {t for t in re.findall(r"var\((--k-[a-z0-9-]+)", body) if t not in shared and not COMMON.match(t)}
    return out


def styled_states(spec, rules):
    """(class, state) pairs the CSS styles: `.k-x[aria-y]`, `.k-x:checked` and the like."""
    out = set()
    for sel, _, f in rules:
        if f in CROSS:
            continue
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
    if wrong := invalid(s, SCHEMA):
        return [f"{name}{w}" for w in wrong]
    if path.read_text(encoding="utf-8") != layout(s):
        say("layout is off: run speclib.py fmt")
    if gone := [x["name"] for x in s.get("functions", []) + s.get("types", []) if x["name"] not in dts]:
        return bad + [f"{name}: {gone} not in kit.d.ts"]
    full = derive(s, dts)
    for field in ("api", "functions", "types", "props", "methods"):
        if s.get(field) != full.get(field):
            say(f"{field} is not what kit.d.ts says: run speclib.py fmt, then write any missing doc")
    near = {t["name"] for n in {name, *s.get("uses", [])} if n in specs for t in specs[n][1].get("types", [])}
    if missing := refs([s.get(k, {}) for k in ("functions", "types", "props", "methods", "events")]) - near:
        say(f"types {sorted(missing)} are neither here nor in a control it uses")
    if s["control"] != name:
        say(f"control is {s['control']!r}, file is {name}")
    if s["source"] != "html" and not s.get("functions"):
        say(f"source {s['source']} needs functions")
    kinds = {k for e in s["examples"] for k in ("html", "js") if k in e}
    if kinds != {"html": {"html"}, "builder": {"js"}, "both": {"html", "js"}}[s["source"]]:
        say(f"examples are {sorted(kinds)}, which does not fit source {s['source']}")
    known = {c for sel, _, _ in rules for c in classes(sel)}
    code = "\0".join(p.read_text(encoding="utf-8") for p in [*(WEB / "js").rglob("*.js"), *(WEB / "reply").glob("*.js")])
    parts = [p.get("part") for p in s["anatomy"]]
    for p in s["anatomy"]:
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
        elif s["level"] == "core" and specs[u][1]["level"] == "app":
            say(f"is core but uses {u}, which is for one kind of app")
    for field in ("attrs", "states", "keys"):
        for part in s.get(field, {}):
            if part not in parts and part != "document":
                say(f"{field}: {part} is not in anatomy")
    for ev, e in s.get("events", {}).items():
        if e.get("on") not in parts:
            say(f"event {ev}: on {e.get('on')} is not in anatomy")
        if e.get("native") and e["detail"] is not None:
            say(f"event {ev}: a native event has no detail")
    for opt in ("onChange", "onSelect"):  # one rule: a builder's callback has a change event that carries the same value
        if opt not in s.get("props", {}) or (opt == "onSelect" and name == "tree"):  # tree's callback also gets the row; its event carries the id
            continue
        want = s["props"][opt]["type"]["function"]["args"][0]["type"]
        if (e := s.get("events", {}).get("change", {})).get("native") or e.get("detail") != want:
            say(f"{opt} needs a change event with detail {json.dumps(want)}")
    change = s.get("events", {}).get("change", {})
    if change and not change.get("native") and change["detail"] is None:
        say("change carries nothing: give it the value in detail, with fire() from dom.js")
    if s.get("functions"):
        main = s["functions"][0]
        if "value" in spectypes.fields(main.get("returns") or main.get("type"), all_types(dts)):  # it holds a value: the whole rule applies
            if not change or change.get("native"):
                say("has .value but no change event of its own")
            if not {"onChange", "onSelect"} & set(s.get("props", {})):
                say("has .value but no onChange option")
    for t in sorted(own_tokens(s, rules, shared) - set(s.get("tokens", {}))):
        say(f"token {t} is read by its CSS but not listed")
    for t, v in s.get("tokens", {}).items():
        if not v.get("internal") and re.search(r"computed|set by (JS|kit|the CSS)", v["doc"]):
            say(f"token {t} is set by the kit: mark it internal")
        if not any(t in body or t in sel for sel, body, _ in rules) and t not in code:
            say(f"token {t} is not used anywhere")
    listed = {a for f in ("states", "attrs") for m in s.get(f, {}).values() for a in m} | set(re.findall(r"[a-z-]+", " ".join(k for m in s.get("attrs", {}).values() for k in m)))
    for c, a in sorted(styled_states(s, rules)):
        if a not in listed:
            say(f"{c} is styled by {a}, which is not in states or attrs")
    for field in ("states", "attrs"):
        for part, m in s.get(field, {}).items():
            for a, v in m.items():
                if a.startswith(":") == ("type" in v) or (v.get("type") == "enum") != ("values" in v):
                    say(f"{field} {part} {a}: an attribute needs a type, an enum its values, a pseudo-class neither")
    for k, v in defaults(s, code).items():
        if k in s.get("props", {}) and v != s["props"][k].get("default", v if v in ("", None, [], False) else "none given"):
            say(f"prop {k}: default is {v!r} in the code")
    for e in s["examples"]:
        if ("html" in e) == ("js" in e) or not e.get("title"):
            say("an example needs a title and one of html or js")
    for c in s.get("checks", []):
        if not c.get("title") or not (c.get("expect") or c.get("fires")):
            say("a check needs a title, and expect or fires")
        if len({"example", "js", "html"} & set(c)) > 1:
            say(f"check {c['title']}: use one of example, js or html")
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


def fixed_words():
    """English written into a core control instead of js/base/text.js, where an app could not replace it."""
    pat = re.compile(r'(?:ariaLabel|"aria-label"|textContent|placeholder|title|label)(?::| =) "([A-Z][^"]*)"|(?:toast|tipAt)\([`"]([A-Z][^`"]*)|\? "([A-Z][a-z][^"]*)" : "')
    return [f"{p.name}: {''.join(m.groups(''))!r} is fixed English: put it in js/base/text.js" for p in sorted((WEB / "js").rglob("*.js"))
            if not {p.name, p.parent.name} & APP_FILES for line in p.read_text(encoding="utf-8").splitlines() if not line.lstrip().startswith("//")
            for m in pat.finditer(re.sub(r"\s//\s.*", "", line))]


def check_all(only=()):
    specs, rules, shared, dts = load(), css_rules(), shared_tokens(), exports()
    bad = []
    for name, (path, s) in specs.items():
        if not only or name in only:
            bad += check(name, path, s, specs, rules, shared, dts)
    if only:
        return bad + [f"{n}: no spec file" for n in only if n not in specs]
    bad += fixed_words()
    owners = {}
    for name, (_, s) in specs.items():
        for c in own(s):
            owners.setdefault(c, []).append(name)
    bad += [f"class {c} is claimed by {o}" for c, o in owners.items() if len(o) > 1]
    for sel, _, f in rules:
        bad += [f"class {c} ({f}.css) is in no spec and is not a helper" for c in classes(sel) if c not in owners and not HELPERS.match(c)]
    claimed = {b["name"] for _, s in specs.values() for b in s.get("functions", [])}
    claimed |= {t["name"] for _, s in specs.values() for t in s.get("types", [])}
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
    print("skins:", " ".join(f"{p.parent.name}/{p.stem}" for p in sorted((WEB / "css" / "skins").glob("*/*.css")) if re.search(rf"\.k-{re.escape(name)}\b", p.read_text(encoding="utf-8"))))
    for p in [*(WEB / "js").rglob("*.js"), *(WEB / "reply").glob("*.js")]:
        if re.search(rf"\bk-{re.escape(name)}\b", p.read_text(encoding="utf-8")):
            print("js:", p.relative_to(ROOT).as_posix())
    for t in sorted((ROOT / "tests").rglob("*_test.py")):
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
                p.write_text(layout(derive(s, exports())), encoding="utf-8", newline="\n")
    else:
        problems = check_all(names)
        print("\n".join(problems) or "specs ok")
        sys.exit(bool(problems))
