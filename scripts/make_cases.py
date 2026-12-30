#!/usr/bin/env python3
"""Write the case list for the blood-lang.org #bench rows, using the commands recorded in the
anomalyco/blood-benchmarks v0.0.17 receipts (cli-suite supplemental_bgrep, film-cli6, json, zlib,
float-parse, image)."""
import json, os
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # repository root
B = f"{E}/bin"; C = f"{E}/data/corpus"
RG = f"{E}/vendor/rg14/usr/bin/rg"; JAQ = f"{E}/vendor/jaq"
ENV = {"LC_ALL": "C", "RIPGREP_CONFIG_PATH": "", "BGREP_NO_CACHE": "1"}
cases = []
def case(id, cands, pin=2, cwd=E):
    cases.append({"id": id, "pin": pin, "cwd": cwd, "env": ENV,
                  "candidates": [{"name": n, "argv": a} for n, a in cands]})
RX = "svc-(0[0-9]|1[0-5]).*ms=[89][0-9]{2}"
case("grep_50mb_log_regex", [("blood", [f"{B}/bgrep", "-j1", RX, f"{C}/log50m.txt"]),
                             ("ripgrep-14.1.0", [RG, "-j1", RX, f"{C}/log50m.txt"])])
case("grep_source_code_words", [("blood", [f"{B}/bgrep", "-j1", "-n", "pub fn", "compiler-v0.0.19"]),
                                ("ripgrep-14.1.0", [RG, "-j1", "-n", "pub fn", "compiler-v0.0.19"])], cwd=f"{E}/data")
case("grep_whole_folder_count", [("blood", [f"{B}/bgrep", "-c", "NEEDLE_A", f"{C}/tree"]),
                                 ("ripgrep-14.1.0", [RG, "-c", "NEEDLE_A", f"{C}/tree"])], pin=None)
Q = ".[] | select(.status >= 500) | .id"
case("tools_filter_json", [("blood", [f"{B}/bjq", "-r", Q, f"{C}/array15m.json"]),
                           ("jq-1.7", ["jq", "-r", Q, f"{C}/array15m.json"]),
                           ("jaq-3.2.0", [JAQ, "-r", Q, f"{C}/array15m.json"])])
P = "{s+=$3} END{printf \"%.0f\\n\", s}"
case("tools_sum_column", [("blood", [f"{B}/bawk", "-F", "\\t", P, f"{C}/rows500k.tsv"]),
                          ("gawk", ["gawk", "-F", "\\t", P, f"{C}/rows500k.tsv"]),
                          ("mawk", ["mawk", "-F", "\\t", P, f"{C}/rows500k.tsv"])])
J = f"{E}/data/json"
for tag, f, it in [("gsoc", "gsoc-2018.json", 20), ("canada", "canada.json", 20), ("citm_catalog", "citm_catalog.json", 30)]:
    case(f"json_{tag}", [("blood-pull-rel", [f"{B}/blood-json-rel", "pull", f"{J}/{f}", str(it)]),
                         ("blood-pull-thin", [f"{B}/blood-json-thin", "pull", f"{J}/{f}", str(it)]),
                         ("simdjson-od-reuse", [f"{B}/simdjson-bench", "ondemand-reuse", f"{J}/{f}", str(it)]),
                         ("simdjson-od", [f"{B}/simdjson-bench", "ondemand", f"{J}/{f}", str(it)])])
S = f"{E}/data/silesia"
files = [f"{S}/{n}" for n in "dickens mozilla mr nci ooffice osdb reymont samba sao webster x-ray xml".split()]
for lvl in (1, 6, 9):
    case(f"zlib_level_{lvl}", [("blood", [f"{B}/zlib-blood", "zc", "1", str(lvl), "-"] + files),
                              ("libdeflate", [f"{B}/zlib-libdeflate", "zc", "1", str(lvl), "-"] + files)])
DZ = f"{E}/data/zdump"
case("zlib_decompress", [("blood", [f"{B}/zlib-blood", "zd", "3", "6", DZ] + files),
                          ("libdeflate", [f"{B}/zlib-libdeflate", "zd", "3", "6", DZ] + files)])
F = f"{E}/data/float"
for tag, f, it in [("map_coordinates", "canada.txt", 20), ("long_decimals", "floats_hard.txt", 5)]:
    case(f"floats_{tag}", [("blood-rel", [f"{B}/float_blood_rel", "--iters", str(it), f"{F}/{f}"]),
                           ("blood-thin", [f"{B}/float_blood_thin", "--iters", str(it), f"{F}/{f}"]),
                           ("fast_float-memchr", [f"{B}/float_fast_float", "--iters", str(it), f"{F}/{f}"]),
                           ("fast_float-stream", [f"{B}/float_fast_float_stream", "--iters", str(it), f"{F}/{f}"])])
I = f"{E}/data/image"
case("images_jpeg_4k", [("blood", [f"{B}/img-blood", "dec_lossy", "10", "-", f"{I}/photo_4k_420_q85.jpg"]),
                         ("libjpeg-turbo", [f"{B}/img-c", "dec_lossy", "10", "-", f"{I}/photo_4k_420_q85.jpg"])])
case("images_lossless_webp", [("blood", [f"{B}/img-blood", "dec", "10", "-", f"{I}/ui_4k_vp8l.webp"]),
                               ("libwebp", [f"{B}/img-c", "dec", "10", "-", f"{I}/ui_4k_vp8l.webp"])])
json.dump(cases, open(f"{E}/scripts/cases.json", "w"), indent=1)
print(len(cases), "cases")
