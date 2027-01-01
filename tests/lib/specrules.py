"""Rule helpers for the spec checks: the schema walk, CSS facts a control owns, builder defaults, fixed English, and a draft.

Split from speclib.py (core: loading, layout, kit.d.ts) and used by speccheck.py.
"""
import json
import re

from speclib import APP_FILES, COMMON, CROSS, INTERNAL, ROOT, SCHEMA, WEB, classes, css_rules, exports, own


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



def fixed_words():
    """English written into a core control instead of js/base/text.js, where an app could not replace it."""
    pat = re.compile(r'(?:ariaLabel|"aria-label"|textContent|placeholder|title|label)(?::| =) "([A-Z][^"]*)"|(?:toast|tipAt)\([`"]([A-Z][^`"]*)|\? "([A-Z][a-z][^"]*)" : "')
    return [f"{p.name}: {''.join(m.groups(''))!r} is fixed English: put it in js/base/text.js" for p in sorted((WEB / "js").rglob("*.js"))
            if not {p.name, p.parent.name} & APP_FILES for line in p.read_text(encoding="utf-8").splitlines() if not line.lstrip().startswith("//")
            for m in pat.finditer(re.sub(r"\s//\s.*", "", line))]



def draft(name):
    rules, shared, dts = css_rules(), shared_tokens(), exports()
    pat = re.compile(rf"k-{re.escape(name)}(-|$)")
    mine = sorted({c for sel, _, _ in rules for c in classes(sel) if pat.match(c)})
    fake = {"control": name, "anatomy": [{"part": c} for c in mine]}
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


