// Checks that each version renders and responds to drag and click.
import { launchChrome, newPage } from "./cdp.mjs";
import fs from "node:fs";
const port = 9335;
const base = process.argv[2] || "http://127.0.0.1:8088";
const outDir = process.argv[3] || "../screenshots";
fs.mkdirSync(outDir, { recursive: true });
const c = await launchChrome(port);
const results = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const v of ["blood", "js", "python"]) {
  const p = await newPage(port);
  await p.send("Page.enable");
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
  await p.send("Page.navigate", { url: `${base}/${v}/index.html` });
  for (let i = 0; i < 300; i++) { if (await p.evaluate("!!(window.__nye && window.__nye.ready)")) break; await sleep(100); }
  await sleep(1500);
  const shot = async (name) => { const s = await p.send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(`${outDir}/${name}.png`, Buffer.from(s.data, "base64")); };
  const snap = () => p.evaluate("JSON.stringify(window.__nye.snapshot())").then(JSON.parse);
  const rect = await p.evaluate("JSON.stringify(document.getElementById('scene').getBoundingClientRect())").then(JSON.parse);
  const before = await snap();
  await shot(`${v}-1-initial`);
  // drag: press, move right by 200 px in steps, release
  const x0 = rect.left + 300, y0 = rect.top + 420;
  await p.send("Input.dispatchMouseEvent", { type: "mousePressed", x: x0, y: y0, button: "left", clickCount: 1 });
  for (let i = 1; i <= 10; i++) await p.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0 + i * 20, y: y0 + i * 3, button: "left" });
  await sleep(200);
  const during = await snap();
  await shot(`${v}-2-dragged`);
  await p.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x0 + 200, y: y0 + 30, button: "left", clickCount: 1 });
  await sleep(300);
  const afterDrag = await snap();
  // click (press and release without moving) to launch a firework
  const cx = rect.left + 700, cy = rect.top + 150;
  await p.send("Input.dispatchMouseEvent", { type: "mousePressed", x: cx, y: cy, button: "left", clickCount: 1 });
  await p.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: cx, y: cy, button: "left", clickCount: 1 });
  await sleep(350);
  const afterClick = await snap();
  await shot(`${v}-3-firework`);
  await sleep(1500);
  await shot(`${v}-4-firework-later`);
  const errors = await p.evaluate("JSON.stringify(window.__nye.errors)").then(JSON.parse);
  results[v] = { before, duringDrag: during, afterDrag, afterClick, errors,
    dragChangedYaw: Math.abs(during.yaw - before.yaw) > 0.5,
    dragChangedPixels: during.hash !== before.hash,
    dragWasNotClick: afterDrag.bursts === before.bursts,
    clickLaunchedFirework: afterClick.bursts === before.bursts + 1,
    clickAddedParticles: afterClick.particles > afterDrag.particles };
  await p.close();
}
console.log(JSON.stringify(results, null, 1));
fs.writeFileSync(`${outDir}/interaction-check.json`, JSON.stringify(results, null, 1));
c.proc.kill();
