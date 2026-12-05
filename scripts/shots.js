// 指定の組み合わせで各階層の画面を撮る： node scripts/shots.js outDir mouse/ileum/trans:0,1,2 ...
"use strict";
const path = require("path");
const { startServer, openBrowser, sleep } = require("./cdp");
(async () => {
  const [out, ...specs] = process.argv.slice(2);
  const W = +(process.env.W || 1600), H = +(process.env.H || 900);
  const srv = await startServer(path.join(__dirname, ".."));
  const b = await openBrowser({ width: W, height: H, mobile: W < 900 });
  await b.navigate(`http://127.0.0.1:${srv.address().port}/index.html`);
  await b.waitFor("window.__gut && window.__gut.bootMs > 0", 30000);
  if (process.env.HE) await b.evaluate("window.__gut.toggleColor()");
  for (const s of specs) {
    const [combo, lv] = s.split(":"); const [sp, site, cut] = combo.split("/");
    await b.evaluate(`(() => { const g = window.__gut; Object.assign(g.state, { species: "${sp}", site: "${site}", cut: "${cut}" }); g.rebuildCurrent(); })()`);
    for (const i of (lv || "0").split(",")) {
      await b.evaluate(`window.__gut.goLevel(${i})`);
      await sleep(300); await b.waitFor("!window.__gut.isTransitioning()", 20000); await sleep(700);
      const f = path.join(out, `${sp}_${site}_${cut}_L${+i + 1}${W < 900 ? "_m" : ""}${process.env.HE ? "_he" : ""}.png`); await b.shot(f); console.log(f);
    }
  }
  if (b.errors.length) console.log("ERR", b.errors.slice(0, 5).join("\n"));
  b.close(); srv.close();
})();
