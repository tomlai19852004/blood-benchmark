// Shared 3D lettering geometry for "HAPPY NEW YEAR".
// Used unchanged by the Blood, JavaScript and Python pages: the mesh is built once
// in JavaScript at startup and uploaded by the shared renderer, so every version
// draws byte-identical letter geometry.
(function () {
  const FONT = {
    H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
    Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
    N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
    E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
    R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
    " ": ["...", "...", "...", "...", "...", "...", "..."],
  };
  const LINES = ["HAPPY", "NEW YEAR"];
  const CELL = 0.34;      // voxel size
  const DEPTH = 0.30;     // extrusion depth
  const GAP = 1;          // cells between glyphs

  function lineWidth(line) {
    let w = 0;
    for (let i = 0; i < line.length; i++) {
      w += FONT[line[i]][0].length;
      if (i < line.length - 1) w += GAP;
    }
    return w;
  }

  // Returns Float32Array of vertices: pos3, normal3, color3 (9 floats per vertex), 36 vertices per voxel.
  function buildLetterMesh() {
    const out = [];
    const faces = [
      // normal, 4 corners (unit cube 0..1)
      [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
      [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
      [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]],
      [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
      [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
      [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    ];
    let voxels = 0;
    for (let li = 0; li < LINES.length; li++) {
      const line = LINES[li];
      const w = lineWidth(line);
      let cx = -w / 2;
      const top = li === 0 ? 7.6 : -0.6; // top row y in cells
      for (let ci = 0; ci < line.length; ci++) {
        const g = FONT[line[ci]];
        const gw = g[0].length;
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < gw; c++) {
            if (g[r][c] !== "#") continue;
            voxels++;
            const x0 = (cx + c) * CELL;
            const y0 = (top - r - 1) * CELL;
            const z0 = -DEPTH / 2;
            // gold for HAPPY, warm red-gold for NEW YEAR; slight per-row tint
            const base = li === 0 ? [1.0, 0.78, 0.25] : [0.95, 0.32, 0.22];
            for (const [n, quad] of faces) {
              const shade = n[2] === 1 ? 1.0 : n[2] === -1 ? 0.45 : 0.7;
              const col = [base[0] * shade, base[1] * shade, base[2] * shade];
              const idx = [0, 1, 2, 0, 2, 3];
              for (const k of idx) {
                const q = quad[k];
                out.push(x0 + q[0] * CELL, y0 + q[1] * CELL, z0 + q[2] * DEPTH);
                out.push(n[0], n[1], n[2]);
                out.push(col[0], col[1], col[2]);
              }
            }
          }
        }
        cx += gw + GAP;
      }
    }
    const arr = new Float32Array(out);
    arr.voxels = voxels;
    return arr;
  }
  window.NYE_LETTERS = { buildLetterMesh };
})();
