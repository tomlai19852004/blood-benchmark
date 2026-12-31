#!/bin/sh
# Rebuilds site/blood/scene.wasm from blood/ws/app/main.blood.
# Needs Blood 0.0.28, clang and wasm-ld. The prebuilt scene.wasm is already included,
# so this is only needed if you change the Blood source.
#   BLOOD=/path/to/blood sh scripts/build_blood.sh
set -e
cd "$(dirname "$0")/.."
BLOOD="${BLOOD:-blood}"
if [ -z "$BLOOD_WASM_LD" ] && command -v wasm-ld >/dev/null 2>&1; then
  BLOOD_WASM_LD="$(command -v wasm-ld)"
  export BLOOD_WASM_LD
fi
"$BLOOD" --version
cd blood/ws
"$BLOOD" build app --cdylib --target wasm32-unknown-unknown -o ../../site/blood/scene.wasm
ls -l ../../site/blood/scene.wasm
