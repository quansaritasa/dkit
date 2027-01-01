# @quansaritasa/dkit

Zero-dependency UI kit for web and desktop apps in plain CSS and JavaScript: themes, skins, controls, layouts, effects, SVG charts, and a unified host transport (`kit.call`, `kit.on`) for browsers (Go server or wasm), Wails (Go), Electron and Tauri (Rust).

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
