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
