#!/usr/bin/env bash
# Recreate data/zdump, the input of the "zlib decompress" row. It is the Silesia-12 corpus
# compressed at level 9 (data/zdump was byte-identical to data/zdump-l9 in the original run).
# The compressed outputs themselves are not stored in this repository.
# Needs bin/zlib-blood and bin/zlib-libdeflate (scripts/build_all.sh zlib) and scripts/prepare_data.sh.
set -euo pipefail
E="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$E"
S=data/silesia
files=()
for n in dickens mozilla mr nci ooffice osdb reymont samba sao webster x-ray xml; do files+=("$S/$n"); done
mkdir -p data/zdump
bin/zlib-blood zc 1 9 data/zdump "${files[@]}" >/dev/null
bin/zlib-libdeflate zc 1 9 data/zdump "${files[@]}" >/dev/null
ls -la data/zdump
