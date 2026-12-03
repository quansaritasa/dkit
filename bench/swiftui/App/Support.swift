import Foundation
import QuartzCore

let rows = 10000, sieveN = 5_000_000, scrollMs = 3000.0

func ping(_ path: String, _ body: [String: Any]) async {
    var req = URLRequest(url: URL(string: "http://\(benchHost):8099\(path)")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try? JSONSerialization.data(withJSONObject: body)
    _ = try? await URLSession.shared.data(for: req)
}

func sieve(_ n: Int) -> Int {
    var composite = [UInt8](repeating: 0, count: n + 1), count = 0
    for i in 2...n where composite[i] == 0 {
        count += 1
        var j = i * i
        while j <= n { composite[j] = 1; j += i }
    }
    return count
}

func stats(_ d: [Double]) -> [String: Any] {
    let s = d.sorted(), at = { (p: Double) in s[min(s.count - 1, Int(p * Double(s.count)))] }
    return ["n": d.count, "avg": d.reduce(0, +) / Double(d.count), "p95": at(0.95), "p99": at(0.99), "dropped": d.filter { $0 > 25 }.count]
}

/// One awaitable vsync: resumes with the display link timestamp in ms.
@MainActor final class Frames: NSObject {
    private var waiter: CheckedContinuation<Double, Never>?
    private var link: CADisplayLink?

    override init() {
        super.init()
        link = CADisplayLink(target: self, selector: #selector(tick(_:)))
        link?.add(to: .main, forMode: .common)
    }

    @objc private func tick(_ l: CADisplayLink) {
        waiter?.resume(returning: l.timestamp * 1000)
        waiter = nil
    }

    func next() async -> Double { await withCheckedContinuation { waiter = $0 } }
    func stop() { link?.invalidate() }
}
