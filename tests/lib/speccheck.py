"""Static checks of every control spec against the code (no browser): `python tests/lib/speclib.py check` runs check_all."""
import json
import re

import spectypes
from speclib import (HELPERS, INTENTS, MAX_FILES, NOT_CONTROLS, ROOT, SCHEMA, STEPS, WEB, all_types, classes, css_rules, derive,
                     exports, layout, load, own)
from specrules import defaults, fixed_words, invalid, own_tokens, read_opts, refs, shared_tokens, styled_states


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


