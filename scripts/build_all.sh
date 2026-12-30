#!/usr/bin/env bash
# Build the Blood-side drivers and rival drivers for the blood-lang.org #bench rows.
# Mirrors the staging in anomalyco/blood-benchmarks benches/*/run.sh, as run on 2026-12-30.
#
# Usage (from anywhere):  BLOOD=/path/to/blood scripts/build_all.sh [json|image|zlib|float|cli|all]
# Default target is "all". BLOOD defaults to "blood" on PATH. Blood 0.0.28 was used.
#
# Needs: Blood 0.0.28, clang/clang++, and the development headers of libjpeg-turbo, libpng and
# libwebp (only for the image rival driver).
set -euo pipefail
E="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
BLOOD="${BLOOD:-blood}"
SRC=$E/src/blood
BB=$E/src/blood-benchmarks/benches
OUT=$E/bin
W=$E/build
WHAT="${1:-all}"
export LC_ALL=C BLOOD_CPU=x86-64-v3 BLOOD_STD_STORE=0 BLOOD_OBJ_CACHE=0
mkdir -p "$OUT" "$W"
want() { [ "$WHAT" = all ] || [ "$WHAT" = "$1" ]; }

if want json; then
# --- JSON (benches/json): citm_catalog, canada, gsoc ---
WS=$W/json; rm -rf "$WS" "$W/db-json"; mkdir -p "$WS/jsonbench" "$WS/bench_json"
cp -a "$SRC/std" "$WS/std"
cp "$SRC/bench/jsonbench/schema.blood" "$SRC/bench/jsonbench/codecs.blood" "$WS/jsonbench/"
printf 'Package {\n    name: "jsonbench"\n    src: "."\n}\n' > "$WS/jsonbench/package.blood"
cp "$BB/json/blood/package.blood" "$BB/json/blood/main.blood" "$WS/bench_json/"
printf 'Workspace {\n    members: ["std", "jsonbench", "bench_json"]\n}\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-json" load . >/dev/null \
  && "$BLOOD" --db "$W/db-json" build bench_json.main --release -o "$OUT/blood-json-rel" \
  && "$BLOOD" --db "$W/db-json" build bench_json.main --release --lto=thin -o "$OUT/blood-json-thin")
clang++ -O3 -march=x86-64-v3 -mpclmul -flto=thin -std=c++17 -DSIMDJSON_EXCEPTIONS=0 \
  -I"$E/vendor/simdjson" "$BB/json/cpp/simdjson_bench.cpp" "$E/vendor/simdjson/simdjson.cpp" -o "$OUT/simdjson-bench"
fi

if want image; then
# --- image (benches/image): 4K JPEG, lossless WebP ---
WS=$W/image; rm -rf "$WS" "$W/db-image"; mkdir -p "$WS/pkg" "$WS/bench"
cp -al "$SRC/std" "$WS/std"
cp -al "$SRC/pkg/image" "$WS/pkg/image"
for dep in color abi verify; do [ -d "$SRC/pkg/$dep" ] && cp -al "$SRC/pkg/$dep" "$WS/pkg/$dep" || true; done
cp "$BB/image/blood/package.blood" "$BB/image/blood/main.blood" "$WS/bench/"
# Blood 0.0.28 needs the dependency declared; the upstream package.blood does not list it.
printf 'Package {\n    name: "imgbench"\n    src: "."\n    deps: [Dep { name: "image" }]\n}\n' > "$WS/bench/package.blood"
printf 'Workspace { members: ["std", "pkg/**", "bench"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-image" load --stage-only . >/dev/null \
  && "$BLOOD" --db "$W/db-image" --frozen build --release imgbench.main -o "$OUT/img-blood")
clang -O3 -march=x86-64-v3 -DNDEBUG "$BB/image/c/main.c" -lpng -ljpeg -lwebp -lm -o "$OUT/img-c"
fi

if want zlib; then
# --- zlib (benches/zlib): Silesia-12 ---
WS=$W/zlib; rm -rf "$WS" "$W/db-zlib"; mkdir -p "$WS/bench"
cp -al "$SRC/std" "$WS/std"
cp "$BB/zlib/blood/package.blood" "$BB/zlib/blood/main.blood" "$WS/bench/"
printf 'Workspace { members: ["std", "bench"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-zlib" load --stage-only . >/dev/null \
  && "$BLOOD" --db "$W/db-zlib" --frozen build --release zdriver.main -o "$OUT/zlib-blood")
LD=$W/libdeflate-1.27
rm -rf "$LD"; cp -a "$E/vendor/libdeflate-1.27" "$LD"
mkdir -p "$LD/build/obj"
(cd "$LD" && for f in lib/*.c lib/x86/*.c; do clang -O3 -march=x86-64-v3 -DNDEBUG -DLIBDEFLATE_ASSEMBLER_DOES_NOT_SUPPORT_AVX512VNNI -DLIBDEFLATE_ASSEMBLER_DOES_NOT_SUPPORT_AVX_VNNI -DLIBDEFLATE_ASSEMBLER_DOES_NOT_SUPPORT_VPCLMULQDQ -I. -Ilib -Icommon -c "$f" -o "build/obj/$(echo "$f" | tr / _).o"; done && ar rcs build/libdeflate.a build/obj/*.o)
clang -O3 -march=x86-64-v3 -DNDEBUG -I"$LD" "$BB/zlib/c/main.c" "$LD/build/libdeflate.a" -o "$OUT/zlib-libdeflate"
fi

if want float; then
# --- floats (benches/float-url/float) ---
WS=$W/float; rm -rf "$WS" "$W/db-float"; mkdir -p "$WS/bench"
cp -al "$SRC/std" "$WS/std"
cp "$BB/float-url/float/blood/package.blood" "$BB/float-url/float/blood/main.blood" "$WS/bench/"
printf 'Workspace { members: ["std", "bench"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-float" load --stage-only . >/dev/null \
  && "$BLOOD" --db "$W/db-float" --frozen build float_bench.main --release -o "$OUT/float_blood_rel" \
  && "$BLOOD" --db "$W/db-float" --frozen build float_bench.main --release --lto=thin -o "$OUT/float_blood_thin")
FF=$BB/float-url/float/cpp/main.cpp
clang++ -O3 -march=x86-64-v3 -std=c++17 -DUSE_FAST_FLOAT -I"$E/vendor/fast_float/include" "$FF" -o "$OUT/float_fast_float"
clang++ -O3 -march=x86-64-v3 -std=c++17 -DUSE_FAST_FLOAT -DFAST_FLOAT_STREAM -I"$E/vendor/fast_float/include" "$FF" -o "$OUT/float_fast_float_stream"
fi

if want cli; then
# --- CLI tools from the Blood source tree: bgrep, bjq, bawk (bawk2 package) ---
WS=$W/cli; rm -rf "$WS" "$W/db-cli"; mkdir -p "$WS/apps" "$WS/pkg/git"
cp -a "$SRC/std" "$WS/std"
cp -a "$SRC/apps/bgrep" "$SRC/apps/bjq" "$SRC/apps/bawk2" "$WS/apps/"
cp -a "$SRC/pkg/regex" "$SRC/pkg/walk" "$SRC/pkg/verify" "$WS/pkg/"
cp -a "$SRC/pkg/git/config" "$WS/pkg/git/"
printf 'Workspace { members: ["std", "pkg/**", "apps/*"] }\n' > "$WS/workspace.blood"
(cd "$WS" && "$BLOOD" --db "$W/db-cli" load . >/dev/null \
  && "$BLOOD" --db "$W/db-cli" build bgrep.main --release -o "$OUT/bgrep" \
  && "$BLOOD" --db "$W/db-cli" build bjq.main --release -o "$OUT/bjq" \
  && "$BLOOD" --db "$W/db-cli" build bawk2.main --release -o "$OUT/bawk")
fi

ls -la "$OUT"
