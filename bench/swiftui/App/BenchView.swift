import SwiftUI

/// Bench screen for native SwiftUI: 10k-row LazyVStack + Canvas chart + Swift sieve + timed auto-scroll. Same schedule as the dkit, Flutter and RN apps.
struct BenchView: View {
    @State private var out = "starting…"
    @State private var t = 0.0
    private let frames = Frames()

    var body: some View {
        ScrollViewReader { proxy in
            VStack(spacing: 0) {
                Text(out).font(.footnote).padding(8)
                Canvas { ctx, size in
                    let w = size.width / 48
                    for i in 0..<48 {
                        let h = size.height * (0.5 + 0.5 * sin(t / 200 + Double(i) * 0.35))
                        ctx.fill(Path(roundedRect: CGRect(x: Double(i) * w, y: size.height - h, width: w - 2, height: h), cornerRadius: 2), with: .color(.blue))
                    }
                }.frame(height: 48)
                ScrollView { LazyVStack(spacing: 0) { ForEach(1...rows, id: \.self) { i in
                    HStack(spacing: 12) {
                        Circle().fill(Color(hue: Double((i * 47) % 360) / 360, saturation: 0.6, brightness: 0.85)).frame(width: 36, height: 36)
                        VStack(alignment: .leading) {
                            Text("Item #\(i)")
                            Text("owner-\(i % 97)").font(.caption).foregroundColor(.secondary)
                        }
                        Spacer()
                        VStack(alignment: .leading, spacing: 2) {
                            Text("\(((i - 1) * 37) % 1000)")
                            RoundedRectangle(cornerRadius: 2).fill(.blue).frame(width: Double(((i - 1) * 37) % 1000) * 0.08, height: 6)
                        }.frame(width: 80, alignment: .leading)
                    }.padding(.horizontal, 8).frame(height: 56).id(i)
                } } }
            }
            .task { await run(proxy) }
        }
    }

    private func run(_ proxy: ScrollViewProxy) async {
        _ = await frames.next()
        _ = await frames.next()
        await ping("/ready", ["app": "swiftui"])
        try? await Task.sleep(nanoseconds: 1_000_000_000)
        let t0 = CACurrentMediaTime()
        let count = sieve(sieveN)
        let computeMs = (CACurrentMediaTime() - t0) * 1000
        try? await Task.sleep(nanoseconds: 500_000_000)
        var deltas: [Double] = []
        let start = await frames.next()
        var last = start, now = start
        while true {
            now = await frames.next()
            if now - start >= scrollMs { break }
            deltas.append(now - last)
            last = now
            t = now
            proxy.scrollTo(1 + Int((now - start) / scrollMs * Double(rows - 20)), anchor: .top)
        }
        let f = stats(deltas)
        out = "primes \(count) · compute \(String(format: "%.1f", computeMs)) ms · frames avg \(String(format: "%.1f", f["avg"] as! Double)) ms · dropped \(f["dropped"]!)"
        await ping("/result", ["app": "swiftui", "count": count, "computeMs": computeMs, "innerMs": computeMs, "frames": f])
    }
}
