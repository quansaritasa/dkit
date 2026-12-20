# @quansaritasa/dkit

Zero-dependency desktop UI kit in plain CSS and JavaScript: themes, skins, controls, effects, SVG charts, and a unified host transport (`kit.call`, `kit.on`) for Wails (Go), Electron, Tauri (Rust), and browser dev servers.

## Install

```sh
npm i @quansaritasa/dkit
```

## Usage

```js
import "@quansaritasa/dkit/kit.css";
import * as kit from "@quansaritasa/dkit";

kit.toast("Saved", "success");
const items = await kit.call("items/add", { text: "hi" });
```

TypeScript declarations ship in `kit.d.ts`. Full documentation lives in the [dkit repository](https://github.com/quansaritasa/dkit).
