// Small JavaScript loader/adapter for the Blood scene (scene.wasm, compiled from
// ../../blood/ws/app/main.blood to wasm32-unknown-unknown).
// It instantiates the wasm module, forwards pointer input to Blood, and exposes
// the model matrix and particle buffer that Blood writes in wasm memory.
// Blood itself computes the rotation, the particle simulation and both buffers.
(function () {
  async function boot() {
    const resp = await fetch("scene.wasm");
    const bytes = await resp.arrayBuffer();
    let memory = null;
    let modelPtr = 0, outPtr = 0, modelLen = 0, outLen = 0;
    const env = {
      register_buffers(mp, ml, op, ol) {
        modelPtr = mp >>> 0; modelLen = ml >>> 0;
        outPtr = op >>> 0; outLen = ol >>> 0;
      },
      host_now_ms() { return performance.now(); },
    };
    const { instance } = await WebAssembly.instantiate(bytes, { env });
    const e = instance.exports;
    memory = e.memory;
    if (e.__wasm_call_ctors) e.__wasm_call_ctors();
    const h = e.scene_new();
    if (h === 0n || e.scene_register(h) !== 1) throw new Error("Blood scene failed to initialise");
    let model = new Float32Array(memory.buffer, modelPtr, modelLen);
    let out = new Float32Array(memory.buffer, outPtr, outLen);
    return {
      name: "Blood",
      pointerDown: (x, y) => e.scene_pointer_down(h, x, y),
      pointerMove: (x, y) => e.scene_pointer_move(h, x, y),
      pointerUp: (x, y) => e.scene_pointer_up(h, x, y),
      update: (dt) => e.scene_update(h, dt),
      sync: () => {
        if (model.buffer !== memory.buffer) {
          model = new Float32Array(memory.buffer, modelPtr, modelLen);
          out = new Float32Array(memory.buffer, outPtr, outLen);
        }
      },
      model: () => model,
      particles: () => out,
      bench: (n, dt) => e.scene_bench(h, n, dt),
      bursts: () => e.scene_bursts(h),
      yaw: () => e.scene_yaw(h),
    };
  }
  window.NYE_BOOT = boot;
})();
