// Service Worker が登録され、必要なファイルが全部キャッシュに入ることを確かめる
"use strict";
const path = require("path");
const { startServer, openBrowser, sleep } = require("./cdp");
(async () => {
  const srv = await startServer(path.join(__dirname, ".."));
  const b = await openBrowser();
  let ok = false;
  try {
    await b.navigate(`http://127.0.0.1:${srv.address().port}/index.html`);
    await b.waitFor("window.__gut && window.__gut.bootMs > 0", 30000);
    await b.waitFor("navigator.serviceWorker.controller !== null || (async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); })()", 20000);
    await sleep(800);
    const n = await b.evaluate(`(async () => { const c = await caches.open("gut-atlas-v1"); return (await c.keys()).length; })()`);
    console.log("cached files", n); ok = n >= 16;
  } catch (e) { console.log("FATAL", e.message); }
  if (b.errors.length) { ok = false; console.log(b.errors.slice(0, 3).join("\n")); }
  b.close(); srv.close(); console.log(ok ? "PASS" : "FAIL"); process.exit(ok ? 0 : 1);
})();
