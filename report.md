# Blood website speed claims, checked on Blood 0.0.28

Date: 2026-12-30, timings finished 19:14 HKT. Nothing was published or posted.

This checks the rows on https://blood-lang.org/#bench ("really fast") against the same workloads and rivals, run on this machine. It does not rerun blood-probe vs ffprobe, and it does not measure compile or check time.

## Setup

- Blood: `blood 0.0.28 (#de7e0ab5, store vintage #b6a0044a)`, the current release. Tools built from anomalyco/blood commit `c3cd745a2c40dc82b1cc707afff402ad93d68f4f` (2026-12-30): bgrep 0.1.9, bjq 0.1.2, bawk 0.2.0. Library drivers built from anomalyco/blood-benchmarks commit `510e46f8465c8fdc10e6c19ef990510a5fadd637`, with `BLOOD_CPU=x86-64-v3`.
- Rivals: ripgrep 14.1.0 (Ubuntu package, the version named on the site), jq 1.7, jaq 3.2.0, GNU awk 5.2.1, mawk 1.3.4, simdjson v5.4.1, libdeflate 1.27, fast_float v9.0.1, libjpeg-turbo 2.1.5, libwebp 1.5.0, Rust 1.100.1 for the WebAssembly size rows. C/C++ built with Debian clang 19.1.7. The site receipts used clang 23.
- Machine: Intel Xeon, 8 cores, 1 thread per core, 15 GiB RAM, Debian 13, kernel 6.12.115, KVM guest. The site receipts were measured on an AMD EPYC 9554P shared VM, so absolute times are not expected to match; the ratios are the comparison.
- Timing: `scripts/bench.py`, 3 warmups and 15 measured runs per candidate, ABBA order, stdout drained through a pipe, `LC_ALL=C`. Pinned to core 2 with `taskset`, except "whole folder, count", which the receipt ran unpinned with default threads. Median wall time of the whole process. Where the site shows a per-pass time, the process median is divided by the iteration count in the receipt command: JSON gsoc and canada 20, citm_catalog 30, floats map coordinates 20, long decimals 5, both image rows 10, zlib decompress 3.
- Load: a headless Chrome left open on blood-lang.org was using about 560% CPU (load average about 8.8). It was stopped, and the machine was left to settle. The final run (`raw/timings-run2.json`) started at load average 0.26; per-case load stayed between 0.26 and 1.11. The earlier partial run under load is kept as `raw/timings-run1-under-load.log` and is not used.

## Which workload each label refers to

The site links to blood-benchmarks but does not print commands. Each label was matched to the receipt row whose published Blood and rival times equal the label, and that receipt's command was used.

| Label | Receipt row and command |
|---|---|
| 50 MB log, regex | cli-suite supplemental `corpus_log_regex_1t_pipe`: `bgrep -j1 'svc-(0[0-9]\|1[0-5]).*ms=[89][0-9]{2}' log50m.txt` vs `rg -j1` |
| source code, words | `compiler_pub_fn_1t_pipe`: `bgrep -j1 -n 'pub fn' compiler` vs `rg -j1 -n` |
| whole folder, count | `corpus_tree_count_mt_nosort`: `bgrep -c NEEDLE_A tree` vs `rg -c NEEDLE_A tree`, default threads |
| filter JSON, jq / jaq | film-cli6 `bjq_array_select`: `bjq -r '.[] \| select(.status >= 500) \| .id' array15m.json` |
| sum a column, gawk / mawk | film-cli6 `bawk_tsv_sum`: `bawk -F '\t' '{s+=$3} END{printf "%.0f\n", s}' rows500k.tsv` |
| JSON gsoc, canada, citm_catalog | json receipt `stream_*`: Blood `pull`, simdjson `ondemand-reuse` |
| zlib levels and decompress | zlib receipt: Silesia-12, `zc 1 LEVEL`, `zd 3 6` |
| floats map coordinates / long decimals | float-parse receipt `direct_canada_it20` and `direct_hard_it5`: Blood thin, fast_float memchr |
| images JPEG / lossless WebP | image receipt `dec_photo_4k_jpg420` and `dec_ui_4k_vp8l` |
| size | blood `bench/wasm/README.md#size` |

The generated CLI corpus matches the receipt SHA-256 values (log50m.txt, array15m.json, rows500k.tsv; tree has 10,000 files). JSON, float, and Silesia inputs match the pinned hashes, and Silesia totals 211,938,580 B as in the receipt.

Not exactly reproducible: "source code, words" used Blood v0.0.17's `compiler/` tree (2,016 files, 68,272,324 B), which is not public. The closest public tree, v0.0.19 `compiler/` (2,113 files, 79,887,877 B), was used. The current checkout's `compiler/` has 2,439 files and 106,417,008 B.

## Results

Verdicts: **holds** means Blood was faster (or smaller) by at least the claimed ratio. **smaller** means Blood was faster or smaller, but by less than claimed. **fails** means Blood was not faster.

| Tab | Row | Website claim | Website Blood | Website rival | Measured Blood | Measured rival | Measured ratio | Verdict |
|---|---|---:|---:|---:|---:|---:|---:|---|
| grep | 50 MB log, regex | 2.37x | 36.3 ms | 86.2 ms | 19.83 ms | 52.604 ms | 2.653x | holds |
| grep | source code, words | 2.09x | 34.8 ms | 72.7 ms | 21.269 ms | 32.344 ms | 1.521x | smaller |
| grep | whole folder, count | 1.49x | 14.1 ms | 21.0 ms | 10.199 ms | 15.796 ms | 1.549x | holds |
| tools | filter JSON, jq | 15.0x | 27.0 ms | 415.2 ms | 24.233 ms | 367.126 ms | 15.15x | holds |
| tools | filter JSON, jaq | 18.0x | 27.0 ms | 497.9 ms | 24.233 ms | 310.145 ms | 12.798x | smaller |
| tools | sum a column, gawk | 4.45x | 30.4 ms | 135.3 ms | 7.85 ms | 150.83 ms | 19.215x | holds |
| tools | sum a column, mawk | 3.08x | 30.4 ms | 93.7 ms | 7.85 ms | 70.617 ms | 8.996x | holds |
| JSON | gsoc | 1.42x | 0.88 ms | 1.26 ms | 4.122 ms | 4.44 ms | 1.077x | smaller |
| JSON | canada | 1.2x | 3.31 ms | 3.96 ms | 2.112 ms | 2.927 ms | 1.386x | holds |
| JSON | citm_catalog | 1.21x | 0.98 ms | 1.19 ms | 0.867 ms | 0.783 ms | 0.904x | fails |
| zlib | level 1, +4.3% | 1.76x | 685.2 ms | 1210.0 ms | 769.062 ms | 1214.681 ms | 1.579x | smaller |
| zlib | level 6, -1.1% | 1.38x | 1830.0 ms | 2520.0 ms | 1764.447 ms | 2418.54 ms | 1.371x | smaller |
| zlib | level 9, -2.3% | 1.35x | 3990.0 ms | 5380.0 ms | 3611.516 ms | 4982.358 ms | 1.38x | holds |
| zlib | decompress | 1.27x | 315.3 ms | 401.4 ms | 327.06 ms | 396.772 ms | 1.213x | smaller |
| floats | map coordinates | 1.4x | 1.46 ms | 2.04 ms | 1.523 ms | 1.845 ms | 1.212x | smaller |
| floats | long decimals | 1.59x | 37.8 ms | 60.2 ms | 23.518 ms | 48.177 ms | 2.049x | holds |
| images | JPEG, libjpeg-turbo | 1.23x | 25.8 ms | 31.6 ms | 29.917 ms | 29.112 ms | 0.973x | fails |
| images | lossless WebP, libwebp | 1.34x | 18.4 ms | 24.6 ms | 12.316 ms | 17.278 ms | 1.403x | holds |
| size | built for speed | 1.36x smaller | 70 kB | 96 kB | 66,924 B | 95,483 B | 1.427x smaller | holds |
| size | built for size | 1.33x smaller | 56 kB | 75 kB | 48,253 B | 74,732 B | 1.549x smaller | holds |
| size | then wasm-opt | 1.37x smaller | 52 kB | 71 kB | 45,298 B | 71,967 B | 1.589x smaller | holds |

Speed rows: 9 hold, 7 are smaller, 2 fail. Size rows: all 3 hold.

- Holds: 50 MB log regex (2.65x vs 2.37x), whole folder count (1.55x vs 1.49x), filter JSON vs jq (15.15x vs 15x), sum a column vs gawk (19.21x vs 4.45x), sum a column vs mawk (9.00x vs 3.08x), JSON canada (1.39x vs 1.20x), zlib level 9 (1.38x vs 1.35x), long decimals (2.05x vs 1.59x), lossless WebP (1.40x vs 1.34x).
- Smaller: source code words (1.52x vs 2.09x), filter JSON vs jaq (12.80x vs 18x), JSON gsoc (1.08x vs 1.42x), zlib level 1 (1.58x vs 1.76x), zlib level 6 (1.37x vs 1.38x), zlib decompress (1.21x vs 1.27x), map coordinates (1.21x vs 1.40x).
- Fails: JSON citm_catalog, Blood 0.867 ms vs simdjson 0.783 ms (0.90x; site 1.21x). JPEG decode, Blood 29.917 ms vs libjpeg-turbo 29.112 ms (0.97x; site 1.23x).

## Output checks

- grep rows: bgrep and ripgrep 14.1.0 stdout is byte-identical for the regex row. For "source code, words" and "whole folder, count" the outputs are identical after sorting (`raw/parity-sorted.txt`); unsorted folder output order varies between runs because both tools walk in parallel.
- filter JSON: bjq, jq, and jaq stdout SHA-256 all `7456479437...`, equal to the receipt.
- sum a column: bawk, gawk, and mawk all print `25057727892`.
- JSON: Blood pull (rel and thin) and simdjson (ondemand and ondemand-reuse) print the same checksum line on gsoc, canada, and citm_catalog.
- floats: Blood rel/thin and fast_float memchr/stream print the same `count=... xor=... sum=...` line, matching the receipt's expected stdout for canada and floats_hard. So "identical results" holds.
- images: decoded pixels of Blood vs libjpeg-turbo on the 4K JPEG, and Blood vs libwebp on the lossless WebP, are identical: maxd=0, sse=0, 33,177,600 bytes each. So "identical pixels" holds.
- zlib compressed bytes, Silesia-12 (211,938,580 B input):

| Level | Blood | libdeflate | Blood vs libdeflate | Site label |
|---|---:|---:|---:|---|
| 1 | 73,420,052 | 73,503,064 | 0.113% smaller | +4.3% (larger) |
| 6 | 66,789,619 | 67,510,056 | 1.067% smaller | 1.1% smaller |
| 9 | 65,153,365 | 66,715,157 | 2.341% smaller | 2.3% smaller |

Level 6 and level 9 sizes match the receipt exactly. Level 1 does not: the receipt had Blood at 76,697,134 B (+4.35%), and Blood 0.0.28 writes 73,420,052 B, slightly smaller than libdeflate. All compressed files round-trip to the original bytes (libdeflate verify fails=0/12 at each level, and Python zlib found 0/24 mismatches). Decompress output checksums match between Blood and libdeflate.

## WebAssembly size

| Build | Blood raw | Rust raw | Blood gzip | Rust gzip | Measured | Site |
|---|---:|---:|---:|---:|---:|---:|
| built for speed | 194,986 | 256,518 | 66,924 | 95,483 | 1.427x smaller | 1.36x |
| built for size | 120,901 | 202,411 | 48,253 | 74,732 | 1.549x smaller | 1.33x |
| then wasm-opt -Oz | 109,245 | 178,814 | 45,298 | 71,967 | 1.589x smaller | 1.37x |

Built with the README commands. `bench/wasm/blood` was added to `workspace.blood` members, as the README requires. Both modules passed the `run.mjs` gates, including equal checksums on all six workloads. wasm-opt here is Binaryen version 120; the README used Binaryen 132. gzip is GNU gzip 1.13; the README used Apple gzip 487.

## Other notes

- JSON gsoc uses Blood thin in the site numbers, while canada and citm use Blood rel; the table follows that. With the other Blood build, gsoc is 1.05x, canada 1.52x, citm 0.92x (thin), so citm stays a loss either way.
- jaq's median was 310.1 ms, but its samples split: p25 305.4 ms, p75 392.5 ms.
- The image driver needed `deps: [Dep { name: "image" }]` added to its `package.blood` to build with Blood 0.0.28. Only the staged copy was changed.
- libwebp on this machine is 1.5.0; the receipt used 1.3.2.

## Files

- Scripts: `scripts/` (build_all.sh, make_cases.py, cases.json, bench.py, summarize.py, charts.py, corpus generators)
- Raw: `raw/timings-run2.json` (all samples), `raw/timings-run2.log`, `raw/timings-run1-under-load.log` (discarded run), `raw/summary.csv`, `raw/summary.json`, `raw/parity-sorted.txt`, `raw/zlib-sizes.txt`, `raw/wasm/`, `raw/environment.txt`
- Charts: `charts/speedup_website_vs_measured.png`, `charts/measured_times.png`, `charts/size_website_vs_measured.png` (SVG copies alongside)
