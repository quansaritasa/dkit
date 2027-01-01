"""TypeScript declarations as plain JSON types, so a port, a linter or a docs page needs no TypeScript parser.

A type is a name ("string", "number", "boolean", "null", "none", "any", "element", "node", "content", "event", "file")
or one of: {"enum": [...]}, {"list": T}, {"tuple": [T]}, {"map": T}, {"union": [T]}, {"all": [T]}, {"promise": T}, {"partial": T},
{"function": {"args": [...], "returns": T}}, {"object": {field: {"type": T, "optional": true}}}, {"ref": "Name"}, {"param": "T"}.
The words are explained in control-spec.md, Types.
"""
from tsparse import NAMES, Parser  # noqa: F401  (speclib reads spectypes.NAMES)


def declaration(ts, known=()):
    """One `export ...` of kit.d.ts: {"args", "returns"} for a function, else {"type"}."""
    p = Parser(ts, known)
    p.next("export")
    kind = p.next()
    p.next()
    p.generics()
    if kind == "function":
        return p.signature()
    if kind == "interface":
        base = p.type() if p.eat("extends") else None
        body = p.object()
        return {"type": {"all": [base, body]} if base else body}
    p.next(":" if kind == "const" else "=")
    return {"type": p.type()}


def fields(t, types):
    """Every field of an object-like type, references followed: name -> {"type", "optional"}."""
    if not isinstance(t, dict):
        return {}
    if "ref" in t:
        return fields(types[t["ref"]], types)
    if "all" in t:
        return {k: v for x in t["all"] for k, v in fields(x, types).items()}
    if "omit" in t:
        return {k: v for k, v in fields(t["omit"], types).items() if k not in t["keys"]}
    return t.get("object", {})


def fits(value, t, types):
    """Whether a JSON value has the type; what JSON cannot hold (elements, functions) always fits."""
    if isinstance(t, str):
        return {"string": isinstance(value, str), "number": isinstance(value, (int, float)) and not isinstance(value, bool),
                "boolean": isinstance(value, bool), "null": value is None, "none": value is None}.get(t, True)
    (kind, x), *_ = t.items()
    if kind == "enum":
        return value in x
    if kind == "union":
        return any(fits(value, u, types) for u in x)
    if kind == "list":
        return isinstance(value, list) and all(fits(v, x, types) for v in value)
    if kind == "tuple":
        return isinstance(value, list) and len(value) == len(x) and all(fits(v, u, types) for v, u in zip(value, x))
    if kind == "map":
        return isinstance(value, dict) and all(fits(v, x, types) for v in value.values())
    if kind == "ref":
        return x not in types or fits(value, types[x], types)
    if kind == "object":
        return isinstance(value, dict) and all(fits(value[k], f["type"], types) if k in value else f.get("optional") for k, f in x.items()) \
            and ("others" in t or not set(value) - set(x))
    return True
