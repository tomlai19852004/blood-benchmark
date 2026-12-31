// Shared WebGL2 renderer.
// Every version (Blood, JavaScript, Python) draws through this same code, with the
// same shaders, the same letter mesh and the same canvas size. Each language only
// computes the scene state: the 4x4 model matrix and the particle vertex buffer.
(function () {
  const CANVAS_W = 960;
  const CANVAS_H = 600;
  const PARTICLE_FLOATS = 8; // x y z size r g b a

  const TEXT_VS = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_normal;
layout(location=2) in vec3 a_color;
uniform mat4 u_mvp;
uniform mat4 u_model;
out vec3 v_n;
out vec3 v_c;
void main() {
  v_n = mat3(u_model) * a_normal;
  v_c = a_color;
  gl_Position = u_mvp * vec4(a_pos, 1.0);
}`;
  const TEXT_FS = `#version 300 es
precision highp float;
in vec3 v_n;
in vec3 v_c;
out vec4 o;
void main() {
  vec3 n = normalize(v_n);
  vec3 l = normalize(vec3(0.35, 0.75, 0.65));
  float d = max(dot(n, l), 0.0);
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float s = pow(max(dot(n, h), 0.0), 24.0) * 0.35;
  o = vec4(v_c * (0.28 + 0.72 * d) + vec3(s), 1.0);
}`;
  const PART_VS = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in float a_size;
layout(location=2) in vec4 a_color;
uniform mat4 u_vp;
uniform float u_scale;
out vec4 v_color;
void main() {
  vec4 p = u_vp * vec4(a_pos, 1.0);
  gl_Position = p;
  gl_PointSize = a_size * u_scale / max(p.w, 0.1);
  v_color = a_color;
}`;
  const PART_FS = `#version 300 es
precision highp float;
in vec4 v_color;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float glow = smoothstep(0.25, 0.0, r2);
  o = vec4(v_color.rgb * glow * v_color.a, 1.0);
}`;
  const BG_VS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 v_uv;
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); v_uv = P[gl_VertexID] * 0.5 + 0.5; }`;
  const BG_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 o;
void main() {
  vec3 top = vec3(0.02, 0.02, 0.07);
  vec3 bot = vec3(0.08, 0.03, 0.10);
  o = vec4(mix(bot, top, v_uv.y), 1.0);
}`;

  function perspective(fovyDeg, aspect, near, far) {
    const f = 1 / Math.tan((fovyDeg * Math.PI) / 360);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }
  function translation(x, y, z) {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    return o;
  }

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(p));
    return p;
  }

  function create(canvas) {
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const gl = canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true, alpha: false });
    if (!gl) throw new Error("WebGL2 not available");
    const bgProg = program(gl, BG_VS, BG_FS);
    const textProg = program(gl, TEXT_VS, TEXT_FS);
    const partProg = program(gl, PART_VS, PART_FS);

    const mesh = window.NYE_LETTERS.buildLetterMesh();
    const textVao = gl.createVertexArray();
    gl.bindVertexArray(textVao);
    const textBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, textBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    const textVerts = mesh.length / 9;

    const partVao = gl.createVertexArray();
    gl.bindVertexArray(partVao);
    const partBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
    const ps = PARTICLE_FLOATS * 4;
    gl.bufferData(gl.ARRAY_BUFFER, 4096 * ps, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ps, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, ps, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, ps, 16);
    gl.bindVertexArray(null);
    const bgVao = gl.createVertexArray();

    const uTextMvp = gl.getUniformLocation(textProg, "u_mvp");
    const uTextModel = gl.getUniformLocation(textProg, "u_model");
    const uPartVp = gl.getUniformLocation(partProg, "u_vp");
    const uPartScale = gl.getUniformLocation(partProg, "u_scale");

    const proj = perspective(45, CANVAS_W / CANVAS_H, 0.1, 100);
    const view = translation(0, 0, -17);
    const vp = mul(proj, view);

    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const info = {
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION),
      letterVoxels: mesh.voxels,
      letterVertices: textVerts,
    };

    // model: Float32Array(16); particles: Float32Array of count*8 floats
    function draw(model, particles, count) {
      gl.viewport(0, 0, CANVAS_W, CANVAS_H);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg);
      gl.bindVertexArray(bgVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(textProg);
      gl.uniformMatrix4fv(uTextMvp, false, mul(vp, model));
      gl.uniformMatrix4fv(uTextModel, false, model);
      gl.bindVertexArray(textVao);
      gl.drawArrays(gl.TRIANGLES, 0, textVerts);

      if (count > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.useProgram(partProg);
        gl.uniformMatrix4fv(uPartVp, false, vp);
        gl.uniform1f(uPartScale, 140.0);
        gl.bindVertexArray(partVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, particles, 0, count * PARTICLE_FLOATS);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    }

    function readPixels() {
      const px = new Uint8Array(CANVAS_W * CANVAS_H * 4);
      gl.readPixels(0, 0, CANVAS_W, CANVAS_H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    }

    return { gl, draw, readPixels, info, width: CANVAS_W, height: CANVAS_H };
  }

  window.NYE_RENDERER = { create, CANVAS_W, CANVAS_H, PARTICLE_FLOATS };
})();
