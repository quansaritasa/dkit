# Security Policy

## Threat Model

`dkit` is a UI kit for web and desktop apps, plus a local host framework. Routes bound to `kit.Router` (such as `BindFolderPicker`, `BindChat`, or `BindRemote`) execute with the privileges of the local desktop user:

- Always bind `kit.Serve` to loopback (`127.0.0.1`) or an authenticated private tunnel (e.g. Tailscale). Never expose the HTTP dev server directly on untrusted public networks without TLS.
- Never pass an empty token to `kit.HTTPHandler` (it panics to fail closed).
- In Electron apps, keep `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, set a Content-Security-Policy, and block untrusted `will-navigate` / `setWindowOpenHandler` transitions.
- In Tauri apps, scope `dkit_call` via Tauri 2 capabilities to trusted local windows.
- Markdown rendering uses `DOMPurify` via the optional `web/md` pack; never bypass sanitization for untrusted content.

## Reporting a Vulnerability

Please report security vulnerabilities privately via GitHub Security Advisories on `https://github.com/quansaritasa/dkit/security/advisories/new` rather than opening a public issue. Include reproduction steps, affected component/host, and impact.
