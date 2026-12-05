// 起動時間・自動回転なし・色切り替え・コンソールエラーを確かめる
"use strict";
const path = require("path");
const { startServer, openBrowser, sleep } = require("./cdp");
(async () => {
  const srv = await startServer(path.join(__dirname, ".."));
  const b = await openBrowser({ width: 1600, height: 900 });
  let fail = 0;
  try {
    await b.navigate(`http://127.0.0.1:${srv.address().port}/index.html`);
    await b.waitFor("window.__gut && window.__gut.bootMs > 0", 30000);
    const t = await b.evaluate(`(() => { const n = performance.getEntriesByType("navigation")[0]; return { bootMs: window.__gut.bootMs, domContentLoaded: Math.round(n.domContentLoadedEventEnd), L1buildMs: window.__gut.buildMs[0] }; })()`);
    console.log("timing", JSON.stringify(t));
    // 全体（視点）が勝手に回らないこと
    await sleep(1500);
    const p0 = await b.evaluate("window.__gut.camera.position.toArray()");
    await sleep(6000);
    const p1 = await b.evaluate("window.__gut.camera.position.toArray()");
    const moved = Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]);
    const playing = await b.evaluate("window.__gut.state.playing");
    console.log("autorotate", JSON.stringify({ playing, cameraMoved: +moved.toFixed(6) }));
    if (!playing || moved > 1e-3) { fail++; console.log("NG: 視点が動いた"); }
    // 全階層が裏で組み上がること
    await b.waitFor("window.__gut.allBuiltMs > 0", 30000);
    console.log("allBuiltMs", await b.evaluate("window.__gut.allBuiltMs"));
    // 色の切り替えで材質の色が変わること
    const c0 = await b.evaluate(`(() => { let c = null; window.__gut.levels[2].group.traverse(o => { if (!c && o.material && o.material.userData.tissue === "circ") c = o.material.color.getHexString(); }); return c; })()`);
    await b.evaluate("window.__gut.toggleColor()");
    const c1 = await b.evaluate(`(() => { let c = null; window.__gut.levels[2].group.traverse(o => { if (!c && o.material && o.material.userData.tissue === "circ") c = o.material.color.getHexString(); }); return c; })()`);
    console.log("color", c0, "->", c1);
    if (!c0 || c0 === c1) { fail++; console.log("NG: 色が変わらない"); }
    await b.evaluate("window.__gut.toggleColor()");
    // ホイールで寄り続けると次の階層へ進むこと
    for (let k = 0; k < 40; k++) { await b.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 760, y: 450, deltaX: 0, deltaY: -160 }); await sleep(40); }
    await sleep(300); await b.waitFor("!window.__gut.isTransitioning()", 20000);
    const lvAfter = await b.evaluate("window.__gut.state.level");
    console.log("wheel level", lvAfter);
    if (lvAfter < 1) { fail++; console.log("NG: ホイールで階層が進まない"); }
    // ラベルを押すと構造の説明が出ること
    const picked = await b.evaluate(`(() => { const l = [...document.querySelectorAll(".lbl:not(.plain)")].find(e => e.style.display !== "none"); if (!l) return null; l.click(); return document.querySelector("#panelBody h2") ? document.querySelector("#panelBody h2").textContent : null; })()`);
    console.log("label click ->", picked);
    if (!picked) { fail++; console.log("NG: ラベルから説明が開かない"); }
    // ラベル座標にNaNが無いこと（幅0になったときも）
    const nan = await b.evaluate(`(() => [...document.querySelectorAll('.lbl')].filter(e => /NaN/.test(e.style.transform)).length)()`);
    if (nan) { fail++; console.log("NG: NaN labels", nan); }
  } catch (e) { fail++; console.log("FATAL", e.message); }
  if (b.errors.length) { fail++; console.log("console errors:", b.errors.slice(0, 5).join("\n")); }
  b.close(); srv.close();
  console.log(fail ? "FAIL" : "PASS"); process.exit(fail ? 1 : 0);
})();
