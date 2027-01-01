"""Tokenizer and recursive parser from kit.d.ts text to the JSON types spectypes.py describes."""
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


