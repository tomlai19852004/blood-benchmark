# Run the two failing rows locally

This guide reruns the two blood-lang.org speed claims that did not hold on December 30, 2026:

| Row | Website claim | Measured Blood | Measured rival | Measured ratio |
|---|---:|---:|---:|---:|
| JSON `citm_catalog` vs simdjson | 1.21x faster | 0.867 ms | 0.783 ms | 0.904x (Blood slower) |
| 4K JPEG decode vs libjpeg-turbo | 1.23x faster | 29.917 ms | 29.112 ms | 0.973x (Blood slower) |

Times are per pass. Absolute times depend on your machine. Compare the ratio (rival time divided by
Blood time). Above 1 means Blood is faster. The website machine was an AMD EPYC 9554P. Our run was on
an Intel Xeon with 8 cores, Debian 13.

All commands are run from the root of this repository.

## 1. Prerequisites

Linux on x86-64 is what we used. You need:

- Blood 0.0.28
- clang and clang++ (we used Debian clang 19.1.7)
- development headers and libraries for libjpeg-turbo, libpng, and libwebp (the JPEG rival driver links all three)
- Python 3 (we used 3.13.5) and `taskset` (from util-linux)
- git, curl, tar

On Debian or Ubuntu:

```sh
sudo apt-get update
sudo apt-get install -y clang libjpeg-dev libpng-dev libwebp-dev python3 util-linux curl git
```

Install Blood 0.0.28 without replacing any other Blood version:

```sh
curl -fsSLO https://github.com/anomalyco/blood/releases/download/v0.0.28/blood-0.0.28-linux-x86_64.tar.gz
mkdir -p blood-0.0.28
tar -xzf blood-0.0.28-linux-x86_64.tar.gz -C blood-0.0.28
blood-0.0.28/blood --version
```

Expected: `blood 0.0.28 (#de7e0ab5, store vintage #b6a0044a)`.
On an Apple Silicon Mac, use `blood-0.0.28-macos-arm64.tar.gz` instead. The benchmark builds target
`x86-64-v3`, so results on ARM are not comparable with ours.

Check the inputs for the two rows:

```sh
sha256sum data/json/citm_catalog.json data/image/photo_4k_420_q85.jpg
```

Expected:

```
a73e7a883f6ea8de113dff59702975e60119b4b58d451d518a929f31c92e2059  data/json/citm_catalog.json
1fb41872b2b9bf8106d939411ee4801a2328f6ad4a78583a321737d3a73b3f2a  data/image/photo_4k_420_q85.jpg
```

## 2. Build

```sh
BLOOD=$PWD/blood-0.0.28/blood scripts/build_all.sh json
BLOOD=$PWD/blood-0.0.28/blood scripts/build_all.sh image
ls -la bin
```

This produces:

- `bin/blood-json-rel` and `bin/blood-json-thin`: the Blood JSON driver, release and thin LTO. The citm_catalog row uses `blood-json-rel`.
- `bin/simdjson-bench`: the simdjson v5.4.1 driver.
- `bin/img-blood`: the Blood image decoder.
- `bin/img-c`: the C driver that calls libjpeg-turbo (and libwebp for the WebP row).

The JSON build is the slow one. On our machine both builds took a few minutes.

The same commands, written out:

```sh
# JSON: Blood side
BLOOD=$PWD/blood-0.0.28/blood
rm -rf build/json && mkdir -p build/json/jsonbench build/json/bench_json bin
cp -a src/blood/std build/json/std
cp src/blood/bench/jsonbench/schema.blood src/blood/bench/jsonbench/codecs.blood build/json/jsonbench/
printf 'Package {\n    name: "jsonbench"\n    src: "."\n}\n' > build/json/jsonbench/package.blood
cp src/blood-benchmarks/benches/json/blood/package.blood src/blood-benchmarks/benches/json/blood/main.blood build/json/bench_json/
printf 'Workspace {\n    members: ["std", "jsonbench", "bench_json"]\n}\n' > build/json/workspace.blood
(cd build/json && export BLOOD_CPU=x86-64-v3 BLOOD_STD_STORE=0 BLOOD_OBJ_CACHE=0 && \
  "$BLOOD" --db ../db-json load . && \
  "$BLOOD" --db ../db-json build bench_json.main --release -o ../../bin/blood-json-rel && \
  "$BLOOD" --db ../db-json build bench_json.main --release --lto=thin -o ../../bin/blood-json-thin)

# JSON: simdjson side
clang++ -O3 -march=x86-64-v3 -mpclmul -flto=thin -std=c++17 -DSIMDJSON_EXCEPTIONS=0 \
  -Ivendor/simdjson src/blood-benchmarks/benches/json/cpp/simdjson_bench.cpp vendor/simdjson/simdjson.cpp \
  -o bin/simdjson-bench

# JPEG: Blood side
rm -rf build/image && mkdir -p build/image/pkg build/image/bench
cp -a src/blood/std build/image/std
cp -a src/blood/pkg/image src/blood/pkg/color src/blood/pkg/abi src/blood/pkg/verify build/image/pkg/
cp src/blood-benchmarks/benches/image/blood/main.blood build/image/bench/
printf 'Package {\n    name: "imgbench"\n    src: "."\n    deps: [Dep { name: "image" }]\n}\n' > build/image/bench/package.blood
printf 'Workspace { members: ["std", "pkg/**", "bench"] }\n' > build/image/workspace.blood
(cd build/image && export BLOOD_CPU=x86-64-v3 BLOOD_STD_STORE=0 BLOOD_OBJ_CACHE=0 && \
  "$BLOOD" --db ../db-image load --stage-only . && \
  "$BLOOD" --db ../db-image --frozen build --release imgbench.main -o ../../bin/img-blood)

# JPEG: libjpeg-turbo side
clang -O3 -march=x86-64-v3 -DNDEBUG src/blood-benchmarks/benches/image/c/main.c -lpng -ljpeg -lwebp -lm -o bin/img-c
```

The `deps: [Dep { name: "image" }]` line is needed for Blood 0.0.28. The upstream `package.blood` does not have it.

## 3. Check that the output is identical

JSON: both drivers print one checksum line. They should match exactly.

```sh
bin/blood-json-rel pull data/json/citm_catalog.json 30
bin/simdjson-bench ondemand-reuse data/json/citm_catalog.json 30
```

Our output, the same from both:

```
iters=30 objs=328110 arrs=313530 keys=776070 strs=22050 nums=431760 trues=0 falses=0 nulls=37890 key_bytes=6148860 str_bytes=492510 key_hash=1288ee3563fc9942 str_hash=d8668619600398ba num_bits_sum=ff32885ed9400000
```

JPEG: decode once with each driver, writing the pixels to a file, then compare.

```sh
mkdir -p /tmp/blood-jpeg
bin/img-blood dec_lossy 1 /tmp/blood-jpeg/blood.rgba data/image/photo_4k_420_q85.jpg
bin/img-c     dec_lossy 1 /tmp/blood-jpeg/c.rgba     data/image/photo_4k_420_q85.jpg
bin/img-c diff /tmp/blood-jpeg/blood.rgba /tmp/blood-jpeg/c.rgba
cmp /tmp/blood-jpeg/blood.rgba /tmp/blood-jpeg/c.rgba && echo "pixels identical"
```

Our output: `maxd=0 psnr=999.99 sse=0 n=33177600`, and `cmp` reported no difference.
So "identical pixels" holds even though Blood was not faster. Each pixel file is 33,177,600 bytes.
Delete them afterwards: `rm -rf /tmp/blood-jpeg`.

## 4. Time the two rows

Close other heavy programs first. Check the load with `uptime`.

```sh
python3 scripts/make_cases.py
python3 scripts/cases_fails.py
python3 scripts/bench.py scripts/cases-fails.json raw/local-fails.json 15 3
python3 scripts/report_fails.py raw/local-fails.json
```

How the timing works, the same as our run:

- `scripts/bench.py` runs 3 warmup rounds, then 15 measured rounds, for each candidate.
- Candidates alternate in ABBA order: forward on even rounds, reversed on odd rounds.
- Each candidate is pinned to core 2 with `taskset -c 2`. If your machine has no core 2, edit
  `"pin": 2` in `scripts/cases-fails.json` to another core, for example 0.
- The timer measures the wall time of the whole process. Standard output goes through a pipe and is hashed.
- Environment: `LC_ALL=C`.
- citm_catalog: each process parses the file 30 times, so the per-pass time is the process median divided by 30.
  Blood is `blood-json-rel` in `pull` mode. simdjson is `ondemand-reuse`.
- JPEG: each process decodes the image 10 times and writes no pixel file (dump path `-`), so the per-pass
  time is the process median divided by 10.
- Ratio = rival per-pass time / Blood per-pass time.

To time one row by hand instead, for example JPEG:

```sh
for i in $(seq 1 5); do
  /usr/bin/time -f "blood %e s" taskset -c 2 bin/img-blood dec_lossy 10 - data/image/photo_4k_420_q85.jpg
  /usr/bin/time -f "libjpeg-turbo %e s" taskset -c 2 bin/img-c dec_lossy 10 - data/image/photo_4k_420_q85.jpg
done
```

`time` prints seconds for all 10 decodes. Divide by 10 for the per-pass time. `scripts/bench.py` is the
measurement we report, because it interleaves the candidates and takes the median of 15 runs.

## 5. Our numbers, to compare

From `raw/timings-run2.json`, the final run, started at load average 0.26.

JSON citm_catalog, 30 iterations per process:

| Candidate | Process median | Per pass (median / 30) |
|---|---:|---:|
| Blood pull, release (`blood-json-rel`) | 25.996 ms | 0.867 ms |
| Blood pull, thin LTO (`blood-json-thin`) | 25.528 ms | 0.851 ms |
| simdjson ondemand-reuse | 23.499 ms | 0.783 ms |
| simdjson ondemand | 23.855 ms | 0.795 ms |

Ratio for the row: 0.783 / 0.867 = 0.904x. With Blood thin LTO it is 0.92x. Blood was slower either way.
The website shows Blood 0.98 ms and simdjson 1.19 ms, 1.21x.

4K JPEG decode, 10 iterations per process:

| Candidate | Process median | Per pass (median / 10) |
|---|---:|---:|
| Blood (`img-blood`) | 299.167 ms | 29.917 ms |
| libjpeg-turbo (`img-c`) | 291.115 ms | 29.112 ms |

Ratio: 29.112 / 29.917 = 0.973x. The website shows Blood 25.8 ms and libjpeg-turbo 31.6 ms, 1.23x.

All runs exited with code 0, and the output hashes were identical between Blood and the rival.

If your ratio is below 1 for both rows, your run agrees with ours: Blood was slower on these two rows.
If your ratio is near the website numbers, the difference is likely the machine, the compiler, or the
library versions. Note your CPU, OS, clang version, and libjpeg-turbo version when you compare.
