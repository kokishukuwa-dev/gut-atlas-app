// 試験用の小さな道具：静的サーバー＋Edge/Chrome（ヘッドレス）をCDPで操作する
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

const EDGE = path.join("C:\\", "Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe");
const CHROME = path.join("C:\\", "Program Files", "Google", "Chrome", "Application", "chrome.exe");
const BROWSER = process.env.BROWSER_BIN || (fs.existsSync(CHROME) ? CHROME : EDGE); // Edgeのヘッドレスは常駐中のEdgeへ引き渡されてすぐ終わるため、Chromeを先に使う
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".ico": "image/x-icon", ".bin": "application/octet-stream", ".svg": "image/svg+xml", ".md": "text/plain; charset=utf-8" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer(root) {
  return new Promise((resolve) => {
    const rootAbs = path.resolve(root);
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(req.url.split("?")[0]);
      const fp = path.resolve(rootAbs, "." + (u === "/" ? "/index.html" : u));
      if (!fp.startsWith(rootAbs) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream", "Cache-Control": "no-store" });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

async function openBrowser(opts) {
  opts = opts || {};
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-prof-"));
  const w = opts.width || 1600, h = opts.height || 900;
  const proc = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check", "--user-data-dir=" + prof, "--window-size=" + w + "," + h, "--ignore-gpu-blocklist", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const port = await new Promise((resolve, reject) => {
    let buf = "";
    const to = setTimeout(() => reject(new Error("browser start timeout")), 20000);
    proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//); if (m) { clearTimeout(to); resolve(+m[1]); } });
  });
  let page;
  for (let i = 0; i < 50 && !page; i++) {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    page = list.find((p) => p.type === "page");
    if (!page) await sleep(100);
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const wait = new Map(); const errors = [];
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value || a.description).join(" "));
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text + " " + ((m.params.exceptionDetails.exception || {}).description || ""));
  });
  const send = (method, params) => new Promise((r) => { const k = ++id; wait.set(k, r); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!opts.mobile });
  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) throw new Error("eval failed: " + expr + " :: " + JSON.stringify(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const waitFor = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 30000)) { if (await evaluate(expr).catch(() => false)) return true; await sleep(100); } throw new Error("timeout waiting for " + expr); };
  const shot = async (file) => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(file, Buffer.from(r.result.data, "base64")); };
  const close = () => { try { ws.close(); } catch (e) {} try { proc.kill(); } catch (e) {} setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }, 1500); };
  return { send, evaluate, waitFor, shot, close, errors, navigate: (url) => send("Page.navigate", { url }) };
}

module.exports = { startServer, openBrowser, sleep };
