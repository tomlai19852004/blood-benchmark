#!/usr/bin/env bash
# Build Blood-side drivers (Blood 0.0.28, BLOOD_CPU=x86-64-v3) and rival drivers for the
# blood-lang.org #bench rows. Mirrors the staging in anomalyco/blood-benchmarks benches/*/run.sh.
set -euo pipefail
E=/workspace/ai-content-loop/experiments/2026-12-30-blood-website-bench
BLOOD=/home/box/.local/blood-0.0.28/blood
SRC=$E/src/blood
BB=$E/src/blood-benchmarks/benches
OUT=$E/bin
W=$E/build
export LC_ALL=C BLOOD_CPU=x86-64-v3 BLOOD_STD_STORE=0 BLOOD_OBJ_CACHE=0
mkdir -p "$OUT" "$W"

# --- JSON (benches/json) ---
WS=$W/json; rm -rf "$WS" "$W/db-json"; mkdir -p "$WS/jsonbench" "$WS/bench_json"
cp -a "$SRC/std" "$WS/std"
cp "$SRC/bench/jsonbench/schema.blood" "$SRC/bench/jsonbench/codecs.blood" "$WS/jsonbench/"
printf 'Package {\n    name: "jsonbench"\n    src: "."\n}\n' > "$WS/jsonbench/package.blood"
cp "$BB/json/blood/package.blood" "$BB/json/blood/main.blood" "$WS/bench_json/"
printf 'Workspace {\n    members: ["std", "jsonbench", "bench_json"]\n}\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-json" load . >/dev/null && "$BLOOD" --db "$W/db-json" build bench_json.main --release -o "$OUT/blood-json-rel" && "$BLOOD" --db "$W/db-json" build bench_json.main --release --lto=thin -o "$OUT/blood-json-thin")
clang++ -O3 -march=x86-64-v3 -mpclmul -flto=thin -std=c++17 -DSIMDJSON_EXCEPTIONS=0 -I"$E/vendor" "$BB/json/cpp/simdjson_bench.cpp" "$E/vendor/simdjson.cpp" -o "$OUT/simdjson-bench"

# --- zlib (benches/zlib) ---
WS=$W/zlib; rm -rf "$WS" "$W/db-zlib"; mkdir -p "$WS/bench"
cp -al "$SRC/std" "$WS/std"
cp "$BB/zlib/blood/package.blood" "$BB/zlib/blood/main.blood" "$WS/bench/"
printf 'Workspace { members: ["std", "bench"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-zlib" load --stage-only . >/dev/null && "$BLOOD" --db "$W/db-zlib" --frozen build --release zdriver.main -o "$OUT/zlib-blood")
LD=$E/vendor/libdeflate-1.27
mkdir -p "$LD/build/obj"
(cd "$LD" && for f in lib/*.c lib/x86/*.c; do clang -O3 -march=x86-64-v3 -DNDEBUG -DLIBDEFLATE_ASSEMBLER_DOES_NOT_SUPPORT_AVX512VNNI -DLIBDEFLATE_ASSEMBLER_DOES_NOT_SUPPORT_AVX_VNNI -DLIBDEFLATE_ASSEMBLER_DOES_NOT_SUPPORT_VPCLMULQDQ -I. -Ilib -Icommon -c "$f" -o "build/obj/$(echo "$f" | tr / _).o"; done && ar rcs build/libdeflate.a build/obj/*.o)
clang -O3 -march=x86-64-v3 -DNDEBUG -I"$LD" "$BB/zlib/c/main.c" "$LD/build/libdeflate.a" -o "$OUT/zlib-libdeflate"

# --- floats (benches/float-url/float) ---
WS=$W/float; rm -rf "$WS" "$W/db-float"; mkdir -p "$WS/bench"
cp -al "$SRC/std" "$WS/std"
cp "$BB/float-url/float/blood/package.blood" "$BB/float-url/float/blood/main.blood" "$WS/bench/"
printf 'Workspace { members: ["std", "bench"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-float" load --stage-only . >/dev/null && "$BLOOD" --db "$W/db-float" --frozen build float_bench.main --release -o "$OUT/float_blood_rel" && "$BLOOD" --db "$W/db-float" --frozen build float_bench.main --release --lto=thin -o "$OUT/float_blood_thin")
rg -n 'ifdef|STREAM|define' "$BB/float-url/float/cpp/main.cpp" | head -20

# --- image (benches/image) ---
WS=$W/image; rm -rf "$WS" "$W/db-image"; mkdir -p "$WS/pkg" "$WS/bench"
cp -al "$SRC/std" "$WS/std"
cp -al "$SRC/pkg/image" "$WS/pkg/image"
for dep in color abi verify; do [ -d "$SRC/pkg/$dep" ] && cp -al "$SRC/pkg/$dep" "$WS/pkg/$dep" || true; done
cp "$BB/image/blood/package.blood" "$BB/image/blood/main.blood" "$WS/bench/"
printf 'Workspace { members: ["std", "pkg/**", "bench"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-image" load --stage-only . >/dev/null && "$BLOOD" --db "$W/db-image" --frozen build --release imgbench.main -o "$OUT/img-blood")
clang -O3 -march=x86-64-v3 -DNDEBUG "$BB/image/c/main.c" -lpng -ljpeg -lwebp -lm -o "$OUT/img-c"
ls -la "$OUT"
