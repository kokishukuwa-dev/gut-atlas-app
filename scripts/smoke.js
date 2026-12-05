// 全階層×動物種×部位×切り方を組み立て、エラーと所要時間を記録する
"use strict";
const path = require("path");
const { startServer, openBrowser, sleep } = require("./cdp");
(async () => {
  const root = path.join(__dirname, "..");
  const srv = await startServer(root);
  const b = await openBrowser({ width: 1600, height: 900 });
  const out = process.env.SHOT_DIR;
  let fail = 0;
  try {
    await b.navigate(`http://127.0.0.1:${srv.address().port}/index.html`);
    await b.waitFor("window.__gut && window.__gut.bootMs > 0", 30000);
    const boot = await b.evaluate("window.__gut.bootMs");
    console.log("bootMs", boot);
    const res = await b.evaluate(`(() => {
      const r = [];
      for (const sp of ["mouse","human"]) for (const site of ["duo","ileum","colon"]) for (const cut of ["trans","long","roll","biopsy"]) for (let i = 0; i < 5; i++) {
        if (i === 4 && cut !== "trans") continue;
        const t0 = performance.now();
        try { const L = window.GutLevels[i](sp, site, cut); const ms = Math.round(performance.now() - t0);
          let tris = 0, nan = 0; L.B.group.traverse(o => { if (o.geometry && o.geometry.attributes.position) { const a = o.geometry.attributes.position.array; tris += (o.geometry.index ? o.geometry.index.count : a.length/3)/3 * (o.isInstancedMesh ? o.count : 1); for (let k = 0; k < a.length; k += 97) if (!isFinite(a[k])) { nan++; break; } } });
          const badLab = L.B.labels.filter(lb => !lb.sid ? false : !window.GutApp.STRUCTURES[lb.sid]).map(lb => lb.sid);
          const badStruct = L.structures.filter(s => !window.GutApp.STRUCTURES[s]);
          r.push({ k: sp+"/"+site+"/"+cut+"/L"+(i+1), ms, tris: Math.round(tris), nan, badLab, badStruct });
          L.B.group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
        } catch (e) { r.push({ k: sp+"/"+site+"/"+cut+"/L"+(i+1), err: String(e && e.stack || e).slice(0, 300) }); }
      }
      return r;
    })()`);
    for (const x of res) { if (x.err || x.nan || x.badLab.length || x.badStruct.length) { fail++; console.log("NG", JSON.stringify(x)); } }
    const ms = res.filter(x => !x.err).map(x => x.ms);
    console.log("builds", res.length, "max ms", Math.max(...ms), "avg", Math.round(ms.reduce((a, c) => a + c, 0) / ms.length));
    console.log("slowest", JSON.stringify(res.filter(x => !x.err).sort((a, c) => c.ms - a.ms).slice(0, 5).map(x => x.k + ":" + x.ms + "ms/" + x.tris)));
    if (out) {
      for (let i = 0; i < 5; i++) { await b.evaluate(`window.__gut.goLevel(${i})`); await sleep(1500); await b.shot(path.join(out, `L${i + 1}.png`)); }
    }
    if (b.errors.length) { fail++; console.log("console errors:", b.errors.slice(0, 8).join("\n")); }
  } catch (e) { fail++; console.log("FATAL", e.message, b.errors.slice(0, 5)); }
  b.close(); srv.close();
  console.log(fail ? "FAIL " + fail : "PASS");
  process.exit(fail ? 1 : 0);
})();
