"""Shared helpers for the skin guards: find skins, strip comments, walk CSS blocks. Not a test module.

A skin is every `web/css/skins/<name>/*.css` folder: `tokens.css` first, then `ctl.css` and any extra parts.
"""
import re

from kitpage import WEB

CSS = WEB / "css"


def skins():
    """{name: [files, tokens.css first]} for every skin folder in web/css/skins."""
    return {d.name: sorted(d.glob("*.css"), key=lambda f: (f.name != "tokens.css", f.name))
            for d in sorted((CSS / "skins").iterdir()) if d.is_dir()}


def scope(name):
    return f'[data-skin="{name}"]'


def strip(css):
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def split_top(sel):
    """Split a selector list on commas outside (), []."""
    out, d, cur = [], 0, ""
    for c in sel:
        d += {"(": 1, "[": 1, ")": -1, "]": -1}.get(c, 0)
        if c == "," and not d:
            out.append(cur.strip())
            cur = ""
        else:
            cur += c
    return out + [cur.strip()]


def blocks(css, depth=0, kf=False):
    """Yield (prelude, body, depth, in_keyframes) for every block, descending into at-rules."""
    i, n = 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0:
            return
        prelude, d, k = css[i:j].strip(), 1, j + 1
        while d and k < n:
            d += {"{": 1, "}": -1}.get(css[k], 0)
            k += 1
        body = css[j + 1:k - 1]
        yield prelude, body, depth, kf
        if prelude.startswith("@"):
            yield from blocks(body, depth + 1, kf or prelude.startswith("@keyframes"))
        i = k


def token(name, tok):
    """Value a skin sets for a token in its bare block, or None."""
    css = strip("".join(f.read_text(encoding="utf-8") for f in skins()[name]))
    m = re.search(re.escape(scope(name)) + r" \{[^}]*?" + re.escape(tok) + r":\s*([^;}]+)", css)
    return m and m.group(1).strip()


def skin_tokens(name):
    """(stripped css, {token: value}) of a skin's bare tokens block."""
    css = strip("".join(f.read_text(encoding="utf-8") for f in skins()[name]))
    return css, dict(re.findall(r"(--k-[\w-]+):\s*((?:[^;()]|\((?:[^()]|\([^()]*\))*\))+);", css.split("}")[0]))


def split_args(s):
    out, d, cur = [], 0, ""
    for c in s:
        d += {"(": 1, ")": -1}.get(c, 0)
        if c == "," and not d:
            out.append(cur.strip())
            cur = ""
        else:
            cur += c
    return out + [cur.strip()]


def rgb(value, mode, tok):
    """Resolve a token value to (r, g, b, a) for mode 0 (light) or 1 (dark); tok maps token names to values."""
    v = value.strip()
    if m := re.fullmatch(r"var\((--[\w-]+)\)", v):
        return rgb(tok[m.group(1)], mode, tok)
    if m := re.fullmatch(r"light-dark\((.*)\)", v, re.S):
        return rgb(split_args(m.group(1))[mode], mode, tok)
    if m := re.fullmatch(r"color-mix\(in srgb, (.*)\)", v, re.S):
        (c1, *p1), (c2, *p2) = [a.rsplit(" ", 1) if a.endswith("%") else (a,) for a in split_args(m.group(1))]
        a, b = rgb(c1, mode, tok), (0, 0, 0, 0) if c2 == "transparent" else rgb(c2, mode, tok)
        w = float(p1[0][:-1]) / 100 if p1 else 1 - (float(p2[0][:-1]) / 100 if p2 else .5)
        al = a[3] * w + b[3] * (1 - w)
        return (*(round((a[i] * a[3] * w + b[i] * b[3] * (1 - w)) / al) if al else 0 for i in range(3)), al)
    if m := re.fullmatch(r"#([0-9a-f]{6})", v, re.I):
        return (*(int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4)), 1)
    raise ValueError(v)


def over(fg, bg):
    return tuple(round(fg[i] * fg[3] + bg[i] * (1 - fg[3])) for i in range(3))


def lum(c):
    f = lambda x: (x / 255 / 12.92) if x / 255 <= .03928 else ((x / 255 + .055) / 1.055) ** 2.4  # noqa: E731
    return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2])


def ratio(tok, fg, bg, mode):
    """WCAG contrast of token fg over token bg (both laid over --k-surface) in mode 0 (light) or 1 (dark)."""
    b = over(rgb(tok[bg], mode, tok), rgb(tok["--k-surface"], mode, tok)[:3])
    f = over(rgb(tok[fg], mode, tok), b)
    hi, lo = sorted((lum(f), lum(b)), reverse=True)
    return (hi + .05) / (lo + .05)
