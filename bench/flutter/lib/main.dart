// Bench screen for Flutter: 10k-row list + Dart sieve + timed auto-scroll. Same schedule as the dkit and RN apps.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

const host = String.fromEnvironment('BENCH_HOST', defaultValue: '127.0.0.1');
const bars = 48;
const app = 'flutter', rows = 10000, sieveN = 5000000, scrollMs = 3000;

Future<void> ping(String path, Map<String, Object?> body) async {
  final c = HttpClient();
  final req = await c.postUrl(Uri.parse('http://$host:8099$path'));
  req.headers.contentType = ContentType.json;
  req.write(jsonEncode(body));
  await (await req.close()).drain();
  c.close();
}

int sieve(int n) {
  final composite = Uint8List(n + 1);
  var count = 0;
  for (var i = 2; i <= n; i++) {
    if (composite[i] != 0) continue;
    count++;
    for (var j = i * i; j <= n; j += i) {
      composite[j] = 1;
    }
  }
  return count;
}

Map<String, Object> stats(List<double> d) {
  final s = [...d]..sort();
  double at(double p) => s[(p * s.length).floor().clamp(0, s.length - 1)];
  return {
    'n': d.length,
    'avg': d.reduce((a, b) => a + b) / d.length,
    'p95': at(0.95),
    'p99': at(0.99),
    'dropped': d.where((x) => x > 25).length,
  };
}

void main() => runApp(const MaterialApp(debugShowCheckedModeBanner: false, home: Bench()));

class Bench extends StatefulWidget {
  const Bench({super.key});

  @override
  State<Bench> createState() => _BenchState();
}

class _BenchState extends State<Bench> {
  final scroll = ScrollController();
  final tick = ValueNotifier<double>(0);
  String out = 'starting…';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => run());
  }

  Future<Duration> frame() {
    final done = Completer<Duration>();
    SchedulerBinding.instance.scheduleFrameCallback(done.complete);
    return done.future;
  }

  Future<void> run() async {
    await frame();
    await ping('/ready', {'app': app});
    await Future<void>.delayed(const Duration(seconds: 1));
    final sw = Stopwatch()..start();
    final count = sieve(sieveN);
    final computeMs = sw.elapsedMicroseconds / 1000;
    await Future<void>.delayed(const Duration(milliseconds: 500));
    final max = scroll.position.maxScrollExtent, deltas = <double>[];
    final start = await frame();
    var last = start, now = start;
    while ((now = await frame()) - start < const Duration(milliseconds: scrollMs)) {
      deltas.add((now - last).inMicroseconds / 1000);
      last = now;
      scroll.jumpTo((now - start).inMicroseconds / 1000 / scrollMs * max);
      tick.value = now.inMicroseconds / 1000;
    }
    final frames = stats(deltas);
    setState(() => out = 'primes $count · compute ${computeMs.toStringAsFixed(1)} ms · frames avg ${(frames['avg'] as double).toStringAsFixed(1)} ms · dropped ${frames['dropped']}');
    await ping('/result', {'app': app, 'count': count, 'computeMs': computeMs, 'innerMs': computeMs, 'frames': frames});
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Column(children: [
            const Align(alignment: Alignment.centerLeft, child: Text('flutter bench', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold))),
            Card(child: Padding(padding: const EdgeInsets.all(8), child: SizedBox(width: double.infinity, child: Text(out)))),
            SizedBox(height: 48, width: double.infinity, child: CustomPaint(painter: ChartPainter(tick))),
            Expanded(
              child: ListView.builder(
                controller: scroll,
                itemCount: rows,
                itemExtent: 56,
                itemBuilder: (_, i) => Container(
                  decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: Color(0xFFE0E0E0)))),
                  child: Row(children: [
                    const SizedBox(width: 8),
                    Container(width: 36, height: 36, decoration: BoxDecoration(shape: BoxShape.circle, color: HSLColor.fromAHSL(1, ((i + 1) * 47) % 360.0, 0.6, 0.55).toColor())),
                    Expanded(child: Padding(padding: const EdgeInsets.only(left: 12), child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('Item #${i + 1}'),
                      Text('owner-${(i + 1) % 97}', style: const TextStyle(fontSize: 12, color: Colors.black54)),
                    ]))),
                    SizedBox(width: 80, child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${(i * 37) % 1000}'),
                      Container(height: 6, width: 0.08 * ((i * 37) % 1000), decoration: BoxDecoration(color: Colors.blue, borderRadius: BorderRadius.circular(2))),
                    ])),
                  ]),
                ),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class ChartPainter extends CustomPainter {
  ChartPainter(this.t) : super(repaint: t);
  final ValueNotifier<double> t;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width / bars;
    final paint = Paint()..color = Colors.blue;
    for (var i = 0; i < bars; i++) {
      final h = size.height * (0.5 + 0.5 * math.sin(t.value / 200 + i * 0.35));
      canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(i * w, size.height - h, w - 2, h), const Radius.circular(2)), paint);
    }
  }

  @override
  bool shouldRepaint(ChartPainter old) => false;
}
