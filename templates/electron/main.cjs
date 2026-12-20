// Electron starter on dkit. Same page and routes as templates/wails, backend in JS.
//   npm install && npm start
"use strict";
const path = require("node:path");
const { app, BrowserWindow, ipcMain, protocol, net } = require("electron");
const dkit = require("../../hosts/electron/main.cjs"); // copied app: require("@quansaritasa/dkit-electron")

// ---------- Config ----------
const APP_DIR = path.join(__dirname, "web");
const DKIT_DIR = dkit.dkitWebDir(); // copied app: path.dirname(require.resolve("@quansaritasa/dkit/kit.css"))
const PRELOAD = path.join(__dirname, "../../hosts/electron/preload.cjs"); // copied app: require.resolve("@quansaritasa/dkit-electron/preload.cjs")

dkit.registerScheme(protocol);

const items = [{ text: "Read the README", status: "done" }, { text: "Replace these routes", status: "new" }];
let emit = () => {};
const router = new dkit.Router()
  .handle("items", () => items)
  .handle("items/add", ({ text } = {}) => {
    text = String(text || "").trim();
    if (!text) throw new Error("text is empty"); // the page shows this message
    items.push({ text, status: "new" });
    emit("items:changed", items.length);
    return items;
  });

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e, target) => {
    if (!target.startsWith("app://local/")) e.preventDefault();
  });
  emit = dkit.emitter(win.webContents);
  win.loadURL(dkit.url("/"));
}

app.whenReady().then(() => {
  dkit.serve(protocol, net, { appDir: APP_DIR, dkitDir: DKIT_DIR });
  dkit.attach(router, ipcMain);
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
