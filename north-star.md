# dkit north star

A UI kit for web and desktop apps in plain CSS and JavaScript. No framework, no build step. One page
runs unchanged in a browser and on any desktop host.

**Guiding star: speed.** Reading, changing, porting and shipping an app on dkit is faster than
without it.

## Goals

In this order.

1. **Any app can move onto dkit**, keeping its own look as the default skin.
2. **Any host, any backend language.** The page talks to the host through one small contract; the
   backend can be rewritten without touching the page.
3. **Every control has a readable contract** that drives its docs, types and tests.
4. **Used worldwide.** English-first, i18n, RTL and CJK, published where developers look.

**Success:** someone outside the owner's repos finds dkit, ports an app onto it, switches skins,
and moves its backend to another language without the UI breaking.

## Deciding alone

Stop at the first that answers.

1. A project rule settles it? Follow it.
2. Faster for an outside user to read, change or port? Prefer that.
3. Smaller, reversible, testable? Pick it.
4. Still tied? Keep hosts in sync and saved user settings working.

**Ask the owner only** when a choice is irreversible, breaks a public name or a pinned consumer,
or contradicts a hard decision. Everything else: decide, log, continue.
