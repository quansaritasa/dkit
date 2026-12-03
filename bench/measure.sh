#!/bin/bash
# usage: measure.sh <app-name> <bundle-id> <path-to-.app> [runs=5]
# MODE=sim (default, booted simulator) or MODE=device (needs DEVICE=<devicectl id> and BENCH_HOST=<Mac LAN IP>).
# Per run: launch, wait for the app's /result ping, sample memory (sim only), kill. Events land in $RESULTS/raw.jsonl
# with the host clock (see collector/). Device cold start includes the devicectl launch round trip, the same for every app.
set -e
cd "$(dirname "$0")"
APP=$1 BUNDLE=$2 PATH_APP=$3 RUNS=${4:-5} MODE=${MODE:-sim}
RESULTS=results/$MODE RAW=results/$MODE/raw.jsonl
mkdir -p "$RESULTS"
if [ "$MODE" = device ]; then ADDR=$BENCH_HOST:8099; else ADDR=127.0.0.1:8099; fi
export ADDR
# one measurement at a time: the collector owns port 8099 and the simulator/phone is shared
mkdir results/.lock 2>/dev/null || { echo "another measure.sh holds results/.lock" >&2; exit 1; }
trap 'rmdir results/.lock; kill $(cat results/collector.pid) 2>/dev/null || true' EXIT
pkill -f results/collector 2>/dev/null || true  # holding the lock, so any collector left over is stale
(cd collector && go build -o ../results/collector . ) && (./results/collector "$RAW" >/dev/null 2>&1 & echo $! > results/collector.pid)
sleep 1
ping() { curl -s -X POST "$ADDR/$1" -d "$2" >/dev/null; }
count() { grep -c "\"app\":\"$APP\".*\"path\":\"/result\"" "$RAW" 2>/dev/null || true; }
# WebKit runs the page in helper processes the simulator parents next to the app, so dkit's memory is the app plus those.
rss() { ps -axo pid=,ppid=,rss=,command= | awk -v pid="$1" -v web="$2" '$1==pid {pp=$2} {r[$1]=$3; par[$1]=$2; c[$1]=$0} END {for (i in r) if (i==pid || (web=="1" && par[i]==pp && c[i] ~ /WebKit/)) s+=r[i]; print s+0}'; }
WEB=0; [ "$APP" = dkit ] && WEB=1
# The simulator keeps WebKit's shared GPU and Networking helpers alive between apps, so a stale one inflates dkit's sum.
# Kill every WebKit helper next to the given app pid so each run counts only the helpers it spawned itself.
reset_web() { pp=$(ps -o ppid= -p "$1" | tr -d ' '); ps -axo pid=,ppid=,command= | awk -v pp="$pp" '$2==pp && /WebKit/ {print $1}' | xargs kill 2>/dev/null || true; }
if [ "$MODE" = device ]; then
  xcrun devicectl device install app --device "$DEVICE" "$PATH_APP" >/dev/null
else
  xcrun simctl install booted "$PATH_APP"
fi
if [ "$WEB" = 1 ] && [ "$MODE" != device ]; then
  wp=$(xcrun simctl launch booted "$BUNDLE" | awk -F': ' '{print $2}'); sleep 3; reset_web "$wp"; xcrun simctl terminate booted "$BUNDLE"; sleep 1
fi
for i in $(seq "$RUNS"); do
  if [ "$MODE" = device ]; then
    :
  else
    xcrun simctl terminate booted "$BUNDLE" 2>/dev/null || true
  fi
  sleep 2
  before=$(count)
  ping launch "{\"app\":\"$APP\"}"
  if [ "$MODE" = device ]; then
    xcrun devicectl device process launch --device "$DEVICE" --terminate-existing "$BUNDLE" >/dev/null
  else
    pid=$(xcrun simctl launch booted "$BUNDLE" | awk -F': ' '{print $2}')
  fi
  for _ in $(seq 120); do [ "$(count)" -gt "${before:-0}" ] && break; sleep 0.5; done
  sleep 1
  if [ "$MODE" = device ]; then ping mem "{\"app\":\"$APP\"}"; else ping mem "{\"app\":\"$APP\",\"rssKb\":$(rss "$pid" $WEB)}"; fi
  [ "$WEB" = 1 ] && [ "$MODE" != device ] && reset_web "$pid"
  echo "$APP run $i done"
done
