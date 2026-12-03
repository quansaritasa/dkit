import SwiftUI
import WebKit
import Kitmobile

/// Serves the bundled `www/` folder under app://host/ so ES modules load (file:// blocks them).
final class AssetHandler: NSObject, WKURLSchemeHandler {
    private let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "svg": "image/svg+xml"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let path = task.request.url?.path ?? "/"
        let file = Bundle.main.resourceURL!.appendingPathComponent("www" + (path == "/" ? "/index.html" : path))
        guard let data = try? Data(contentsOf: file) else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        let mime = types[file.pathExtension] ?? "application/octet-stream"
        let head = ["Content-Type": mime, "Content-Length": "\(data.count)"]
        task.didReceive(HTTPURLResponse(url: task.request.url!, statusCode: 200, httpVersion: nil, headerFields: head)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// The dkit contract on iOS: page posts {method, args}, Go answers with result JSON or an error.
final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard let d = m.body as? [String: String], let method = d["method"] else { return replyHandler(nil, "bad message") }
        DispatchQueue.global().async {
            var err: NSError?
            let out = KitmobileCall(method, d["args"] ?? "{}", &err)
            DispatchQueue.main.async { err == nil ? replyHandler(out, nil) : replyHandler(nil, err!.localizedDescription) }
        }
    }
}

struct WebView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(AssetHandler(), forURLScheme: "app")
        cfg.userContentController.addScriptMessageHandler(Bridge(), contentWorld: .page, name: "dkit")
        let view = WKWebView(frame: .zero, configuration: cfg)
        view.isInspectable = true
        view.load(URLRequest(url: URL(string: "app://host/index.html")!))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}
