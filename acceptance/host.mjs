// The site as scripts/serve.mjs serves it, on a port of its own.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as rest } from "node:timers/promises";

const freePort = () => new Promise((done) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => done(port)); }); });

export async function open({ root }) {
  const port = await freePort(), url = `http://127.0.0.1:${port}`;
  const site = spawn(process.execPath, ["scripts/serve.mjs"], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  const close = async () => { if (site.exitCode === null) await new Promise((done) => { site.once("exit", done); site.kill(); }); };
  for (const end = Date.now() + 10_000; ;) {
    if (await fetch(url).then((r) => r.ok, () => false)) return { url, close };
    if (site.exitCode !== null || Date.now() > end) { await close(); throw new Error("網站沒開起來"); }
    await rest(100);
  }
}
