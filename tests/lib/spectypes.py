"""TypeScript declarations as plain JSON types, so a port, a linter or a docs page needs no TypeScript parser.

A type is a name ("string", "number", "boolean", "null", "none", "any", "element", "node", "content", "event", "file")
or one of: {"enum": [...]}, {"list": T}, {"tuple": [T]}, {"map": T}, {"union": [T]}, {"all": [T]}, {"promise": T}, {"partial": T},
{"function": {"args": [...], "returns": T}}, {"object": {field: {"type": T, "optional": true}}}, {"ref": "Name"}, {"param": "T"}.
The words are explained in control-spec.md, Types.
"""
import re

TOKEN = re.compile(r'\s+|/\*.*?\*/|//[^\n]*|("(?:[^"\\]|\\.)*"|=>|\.\.\.|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*|\d+(?:\.\d+)?|[^\s])', re.S)
NAMES = {"string": "string", "number": "number", "boolean": "boolean", "unknown": "any", "any": "any", "null": "null", "undefined": "none",
         "void": "none", "Node": "node", "Child": "content", "File": "file", "Element": "element", "object": {"map": "any"},
         "ElProps": {"map": "any"}}


class Parser:
    def __init__(self, text, known=(), params=()):
        self.t = [m for m in TOKEN.findall(text) if m]
        self.i, self.known, self.params = 0, set(known), dict(params)

    def peek(self, n=0):
        return self.t[self.i + n] if self.i + n < len(self.t) else ""

    def next(self, want=None):
        tok = self.peek()
        if want and tok != want:
            raise ValueError(f"expected {want!r}, got {tok!r} near {' '.join(self.t[max(0, self.i - 8):self.i + 4])}")
        self.i += 1
        return tok

    def eat(self, tok):
        if self.peek() == tok:
            self.i += 1
            return True
        return False

    def type(self):
        self.eat("|")
        parts = [self.both()]
        while self.eat("|"):
            parts.append(self.both())
        return union(parts)

    def both(self):
        parts = [self.postfix()]
        while self.eat("&"):
            parts.append(self.postfix())
        return parts[0] if len(parts) == 1 else {"all": parts}

    def postfix(self):
        t = self.primary()
        while self.peek() == "[" and self.peek(1) == "]":
            self.i += 2
            t = {"list": t}
        return t

    def is_function(self):
        depth = 0
        for k in range(self.i, len(self.t)):
            depth += (self.t[k] in "([{") - (self.t[k] in ")]}")
            if not depth:
                return self.t[k + 1:k + 2] == ["=>"]
        return False

    def primary(self):
        tok = self.peek()
        if tok == "(":
            if self.is_function():
                args = self.args()
                self.next("=>")
                return {"function": {"args": args, "returns": self.type()}}
            self.next()
            t = self.type()
            self.next(")")
            return t
        if tok == "{":
            return self.object()
        if tok == "[":
            self.next()
            items = []
            while not self.eat("]"):
                items.append(self.type())
                self.eat(",")
            return {"tuple": items}
        self.next()
        if tok[0] == '"':
            return {"enum": [tok[1:-1]]}
        if tok in ("true", "false"):
            return {"enum": [tok == "true"]}
        if tok in ("readonly", "typeof", "keyof"):
            return self.type()
        args = []
        if self.eat("<"):
            while not self.eat(">"):
                args.append(self.type())
                self.eat(",")
        return self.named(tok, args)

    def named(self, name, args):
        if name in self.params:
            return self.params[name] or {"param": name}
        if name in self.known:
            return {"ref": name}
        if name in NAMES:
            return NAMES[name]
        if name in ("Array", "Promise", "Partial"):
            return {{"Array": "list", "Promise": "promise", "Partial": "partial"}[name]: args[0]}
        if name == "Record":
            return {"map": args[1]}
        if name == "Readonly":
            return args[0]
        if name == "Omit":
            return {"omit": args[0], "keys": args[1]["enum"]}
        if name.endswith("Element"):
            return "element"
        if name.endswith("Event"):
            return "event"
        raise ValueError(f"unknown type {name}")

    def args(self):
        self.next("(")
        out = []
        while not self.eat(")"):
            a = {"name": None, "type": None}
            if self.eat("..."):
                a["rest"] = True
            a["name"] = self.next()
            if self.eat("?"):
                a["optional"] = True
            self.next(":")
            a["type"] = self.type()
            out.append(a)
            self.eat(",")
        return out

    def object(self):
        self.next("{")
        fields, extra = {}, {}
        while not self.eat("}"):
            self.eat("readonly")
            if self.peek() == "(":  # the object can be called
                extra["call"] = self.signature()
            elif self.eat("["):  # [key: string]: T
                while not self.eat("]"):
                    self.next()
                self.next(":")
                extra["others"] = self.type()
            else:
                name, f = self.next(), {}
                optional = self.eat("?")
                f["type"] = {"function": self.signature()} if self.peek() == "(" else (self.next(":"), self.type())[1]
                if optional:
                    f["optional"] = True
                fields[name] = f
            self.eat(";") or self.eat(",")
        return {"object": fields, **extra}

    def signature(self):
        args = self.args()
        self.next(":")
        return {"args": args, "returns": self.type()}

    def generics(self):
        """<T = unknown, E extends HTMLElement = HTMLElement>: E stands for an element, T for whatever the app uses."""
        if not self.eat("<"):
            return
        while not self.eat(">"):
            name, bound = self.next(), None
            self.params[name] = None
            if self.eat("extends"):
                bound = self.type()
            if self.eat("="):
                self.type()
            self.params[name] = bound if bound == "element" else None
            self.eat(",")


def union(parts):
    flat = []
    for p in parts:
        flat += p["union"] if isinstance(p, dict) and "union" in p else [p]
    words = [w for p in flat if isinstance(p, dict) and "enum" in p for w in p["enum"]]
    out = []
    for p in flat:
        p = {"enum": words} if isinstance(p, dict) and "enum" in p else p
        if p not in out:
            out.append(p)
    return out[0] if len(out) == 1 else {"union": out}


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
