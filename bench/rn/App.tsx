// Bench screen for React Native: 10k-row FlatList + Hermes sieve + timed auto-scroll. Same schedule as the dkit and Flutter apps.
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, SafeAreaView, StyleSheet, Text, View } from 'react-native';

import { HOST } from './host';

const APP = 'rn', ROWS = 10000, SIEVE_N = 5_000_000, SCROLL_MS = 3000, ROW_H = 56;
const data = Array.from({ length: ROWS }, (_, i) => ({ id: i + 1, name: `Item #${i + 1}`, value: (i * 37) % 1000 }));

const ping = (path: string, body: object) =>
  fetch(`http://${HOST}:8099${path}`, { method: 'POST', body: JSON.stringify(body) }).catch(() => {});
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const frame = () => new Promise<number>(r => requestAnimationFrame(r));

function sieve(n: number) {
  const composite = new Uint8Array(n + 1);
  let count = 0;
  for (let i = 2; i <= n; i++) {
    if (composite[i]) continue;
    count++;
    for (let j = i * i; j <= n; j += i) composite[j] = 1;
  }
  return count;
}

function stats(d: number[]) {
  const s = [...d].sort((a, b) => a - b);
  const at = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: d.length, avg: d.reduce((a, b) => a + b, 0) / d.length, p95: at(0.95), p99: at(0.99), dropped: d.filter(x => x > 25).length };
}

const Row = React.memo(({ item }: { item: (typeof data)[number] }) => (
  <View style={styles.row}>
    <View style={[styles.avatar, { backgroundColor: `hsl(${(item.id * 47) % 360}, 60%, 55%)` }]} />
    <View style={styles.name}>
      <Text>{item.name}</Text>
      <Text style={styles.sub}>owner-{item.id % 97}</Text>
    </View>
    <View style={styles.value}>
      <Text>{item.value}</Text>
      <View style={[styles.meter, { width: item.value / 12.5 }]} />
    </View>
  </View>
));

const BARS = 48;
const Chart = ({ t }: { t: number }) => (
  <View style={styles.chart}>
    {Array.from({ length: BARS }, (_, i) => (
      <View key={i} style={[styles.bar, { height: 48 * (0.5 + 0.5 * Math.sin(t / 200 + i * 0.35)) }]} />
    ))}
  </View>
);

export default function App() {
  const list = useRef<FlatList>(null);
  const [out, setOut] = useState('starting…');
  const [t, setT] = useState(0);

  useEffect(() => {
    (async () => {
      await frame();
      await frame();
      await ping('/ready', { app: APP });
      await sleep(1000);
      const t0 = performance.now();
      const count = sieve(SIEVE_N);
      const computeMs = performance.now() - t0;
      await sleep(500);
      const max = ROWS * ROW_H, deltas: number[] = [];
      const start = await frame();
      let last = start, now = start;
      while ((now = await frame()) - start < SCROLL_MS) {
        deltas.push(now - last);
        last = now;
        list.current?.scrollToOffset({ offset: ((now - start) / SCROLL_MS) * max, animated: false });
        setT(now);
      }
      const frames = stats(deltas);
      setOut(`primes ${count} · compute ${computeMs.toFixed(1)} ms · frames avg ${frames.avg.toFixed(1)} ms · dropped ${frames.dropped}`);
      await ping('/result', { app: APP, count, computeMs, innerMs: computeMs, frames });
    })();
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <Text style={styles.title}>rn bench</Text>
      <Text style={styles.card}>{out}</Text>
      <Chart t={t} />
      <FlatList
        ref={list}
        data={data}
        keyExtractor={r => String(r.id)}
        getItemLayout={(_, i) => ({ length: ROW_H, offset: ROW_H * i, index: i })}
        renderItem={({ item }) => <Row item={item} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 12 },
  title: { fontSize: 24, fontWeight: 'bold' },
  card: { padding: 8, marginVertical: 4, borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 8 },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e0e0e0' },
  avatar: { width: 36, height: 36, borderRadius: 18, marginLeft: 8 },
  name: { flex: 1, paddingLeft: 12, justifyContent: 'center' },
  sub: { fontSize: 12, color: '#666' },
  value: { width: 80, justifyContent: 'center' },
  meter: { height: 6, borderRadius: 2, backgroundColor: '#2979ff', marginTop: 2 },
  chart: { height: 48, flexDirection: 'row', alignItems: 'flex-end' },
  bar: { flex: 1, marginRight: 2, borderRadius: 2, backgroundColor: '#2979ff' },
});
