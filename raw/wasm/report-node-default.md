# Blood vs Rust — wasm32-unknown-unknown (node (v8))

- runtime: node (v8) v24.24.0
- platform: linux/x64
- gzip: gzip 1.13 (`-9 -n`)
- fixtures: pinned SHA-256 in `bench/wasm/fixtures/SHA256SUMS`
- samples: 5 warmups + 21 ABBA samples, >= 25 ms each

| workload | impl | input MiB | iters | min ms | med ms | p25..p75 ms | MB/s (med) | MB/s (min) | 10x ratio | checksum |
|---|---|---:|---:|---:|---:|---|---:|---:|---:|---|
| csv_parse | blood | 0.84 | 50 | 50.014 | 50.445 | 50.236..50.566 | 873 | 881 | 10.11 | 13248063396657084256 |
| csv_parse | rust | 0.84 | 50 | 50.441 | 50.635 | 50.562..50.684 | 870 | 873 | 9.58 | 13248063396657084256 |
| csv_count | blood | 0.84 | 107 | 48.331 | 48.594 | 48.460..49.139 | 1940 | 1951 | 9.81 | 17577162451458092539 |
| csv_count | rust | 0.84 | 107 | 97.959 | 98.301 | 98.120..99.402 | 959 | 962 | 10.03 | 17577162451458092539 |
| regex_teddy | blood | 4.45 | 23 | 45.979 | 46.246 | 46.134..46.939 | 2323 | 2336 | 10.13 | 16875476589529824599 |
| regex_teddy | rust | 4.45 | 23 | 277.770 | 278.742 | 278.149..281.163 | 385 | 387 | 10.05 | 16875476589529824599 |
| json_ndjson | blood | 5.86 | 3 | 91.327 | 91.607 | 91.455..91.943 | 201 | 202 | 10.09 | 1914450096090144537 |
| json_ndjson | rust | 5.86 | 3 | 72.596 | 72.773 | 72.707..73.313 | 253 | 254 | 10.35 | 1914450096090144537 |
| blake3_4mb | blood | 4.00 | 16 | 72.702 | 72.999 | 72.822..74.424 | 919 | 923 | 9.43 | 10519852384278614064 |
| blake3_4mb | rust | 4.00 | 16 | 43.166 | 43.254 | 43.210..43.374 | 1551 | 1555 | 9.95 | 10519852384278614064 |
| sha256_4mb | blood | 4.00 | 3 | 43.147 | 43.371 | 43.203..43.431 | 290 | 292 | 9.91 | 4850105615561900680 |
| sha256_4mb | rust | 4.00 | 3 | 88.940 | 89.087 | 89.022..89.261 | 141 | 141 | 10.25 | 4850105615561900680 |

## speed ratio (median, blood vs rust)

| workload | blood ms | rust ms | rust / blood |
|---|---:|---:|---:|
| csv_parse | 50.445 | 50.635 | 1.00x |
| csv_count | 48.594 | 98.301 | 2.02x |
| json_ndjson | 91.607 | 72.773 | 0.79x |
| blake3_4mb | 72.999 | 43.254 | 0.59x |
| sha256_4mb | 43.371 | 89.087 | 2.05x |

## asymmetric rows (known different algorithms; excluded from win counts)

- regex_teddy: Blood v128 Teddy prefilter vs Rust scalar aho-corasick: ecosystem row, not algorithm parity

| workload | blood ms | rust ms | rust / blood |
|---|---:|---:|---:|
| regex_teddy | 46.246 | 278.742 | 6.03x |

## size ledger (exact bytes that executed; zero wasm-opt on either side)

| module | impl | raw B | gzip -9 -n B | allocator ABI |
|---|---|---:|---:|---|
| out/blood_z.wasm | blood | 120901 | 48253 | blood_alloc(len, 16) |
| out/rust_z.wasm | rust | 202411 | 74732 | bench_alloc(len) |
