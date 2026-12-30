#!/usr/bin/env bash
# Restore the two input files stored gzip-compressed because each is over 50 MB uncompressed,
# and check them against the SHA-256 recorded in the 2026-12-30 run.
set -euo pipefail
E="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$E"
[ -f data/corpus/log50m.txt ] || gzip -dk data/corpus/log50m.txt.gz
[ -f data/silesia/mozilla ] || gzip -dk data/silesia/mozilla.gz
echo "5cd8bb327d8124c941add4ff761722957628528ea7ac02b142b62b2ff62663a4  data/corpus/log50m.txt" | sha256sum -c -
echo "657fc3764b0c75ac9de9623125705831ebbfbe08fed248df73bc2dc66e2a963b  data/silesia/mozilla" | sha256sum -c -
