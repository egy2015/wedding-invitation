// Archives invitations 30 days after their last event (cron on the server host, after the daily
// backup). For each due invitation: full-page screenshot with headless Chrome, then the app saves
// it as arsip.jpg and deletes the photos/music. Plain Node 22+ (built-in fetch/WebSocket), no deps.
//
//   node scripts/archive-due.mjs <container> <env-file> [--dry-run]
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [container = "wedding_invitation_app", envFile, flag] = process.argv.slice(2);
if (!envFile) throw new Error("Pakai: node scripts/archive-due.mjs <container> <env-file> [--dry-run]");
const token = readFileSync(envFile, "utf8").match(/^SNAPSHOT_TOKEN=(.+)$/m)?.[1]?.trim().replace(/^"|"$/g, "");
if (!token) throw new Error("SNAPSHOT_TOKEN tidak ada di env file.");
const ip = execFileSync("docker", ["inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}", container], { encoding: "utf8" }).trim().split(" ")[0];
const app = `http://${ip}:3000`;
const headers = { "x-snapshot-token": token };
const log = (...a) => console.log(new Date().toISOString(), ...a);

const { due } = await fetch(`${app}/internal/archive`, { headers }).then((r) => r.json());
log(`jatuh tempo: ${due.length}`, due.map((d) => d.slug).join(", "));
if (!due.length || flag === "--dry-run") process.exit(0);

const profile = mkdtempSync(join(tmpdir(), "archive-chrome-"));
const chrome = spawn("google-chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--mute-audio", "about:blank"], { stdio: "ignore" });
try {
  let port;
  for (let i = 0; i < 50 && !port; i++) {
    await sleep(200);
    try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch {}
  }
  if (!port) throw new Error("Chrome headless tidak mau start.");
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map(), waiters = [];
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else for (const w of waiters.splice(0)) w(msg);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, (msg) => msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const event = (name, ms) => Promise.race([
    new Promise((resolve) => { const check = (m) => m.method === name ? resolve(m) : waiters.push(check); waiters.push(check); }),
    sleep(ms),
  ]);
  const evaluate = (expression) => send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }).then((r) => r.result.value);

  await send("Page.enable");
  await send("Network.enable");
  await send("Network.setExtraHTTPHeaders", { headers });
  for (const { id, slug } of due) {
    try {
      await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      const loaded = event("Page.loadEventFired", 30000);
      await send("Page.navigate", { url: `${app}/internal/render/${id}` });
      await loaded;
      // Scroll through the page so lazy images load, then back to the top.
      await evaluate(`(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 250)); } window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 1500)); })()`);
      const height = Math.min(16000, await evaluate("document.documentElement.scrollHeight"));
      await send("Emulation.setDeviceMetricsOverride", { width: 390, height, deviceScaleFactor: 2, mobile: true });
      await sleep(1500);
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 80, captureBeyondViewport: true });
      const response = await fetch(`${app}/internal/archive?id=${encodeURIComponent(id)}`, {
        method: "POST", headers: { ...headers, "content-type": "image/jpeg" }, body: Buffer.from(data, "base64"),
      });
      log(slug, response.status, await response.text());
    } catch (error) {
      log(slug, "GAGAL", error.message);
    }
  }
  ws.close();
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
