# @quansaritasa/dkit-electron

Electron main-process host and preload for [dkit](https://github.com/quansaritasa/dkit): IPC method router, JSON-normalized event emitter, and hardened `app://local/` static file protocol.

## Install

```sh
npm i @quansaritasa/dkit @quansaritasa/dkit-electron
```

## Usage

```js
const path = require("node:path");
const { app, BrowserWindow, ipcMain, protocol, net } = require("electron");
const dkit = require("@quansaritasa/dkit-electron");

dkit.registerScheme(protocol);
const router = new dkit.Router().handle("ping", () => "pong");

app.whenReady().then(() => {
  dkit.serve(protocol, net, { appDir: path.join(__dirname, "web"), dkitDir: dkit.dkitWebDir() });
  dkit.attach(router, ipcMain);
  const win = new BrowserWindow({
    webPreferences: {
      preload: require.resolve("@quansaritasa/dkit-electron/preload.cjs"),
      contextIsolation: true,
      sandbox: true,
    },
  });
  win.loadURL(dkit.url("/"));
});
```

TypeScript declarations ship in `index.d.ts`.
