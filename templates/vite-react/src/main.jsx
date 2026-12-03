import { createRoot } from "react-dom/client";
import "@quansaritasa/dkit/kit.css";
import "./app.css";
import { transport } from "./transport.js";
import App from "./App.jsx";

transport(); // dev server in a plain browser: in-memory backend. Electron and Tauri bring their own.
createRoot(document.getElementById("root")).render(<App />);
