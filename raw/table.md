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
