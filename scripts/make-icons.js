// アイコン（輪切りの断面）を描いてPNGに書き出す
"use strict";
const fs = require("fs"), path = require("path");
const { openBrowser } = require("./cdp");
(async () => {
  const b = await openBrowser({ width: 600, height: 600 });
  for (const n of [192, 512, 180]) {
    const data = await b.evaluate(`(() => {
      const n = ${n}, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d");
      x.fillStyle = "#f6f0e6"; x.fillRect(0, 0, n, n);
      const cx = n / 2, cy = n / 2, R = n * 0.4;
      const ring = (r, col) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = col; x.fill(); };
      ring(R, "#b8433a"); ring(R * 0.9, "#d9574a"); ring(R * 0.78, "#f4e6bf"); ring(R * 0.7, "#f8dcbc");
      x.lineCap = "round"; x.strokeStyle = "#ec9a78"; x.lineWidth = n * 0.04;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; x.beginPath(); x.moveTo(cx + R * 0.68 * Math.cos(a), cy + R * 0.68 * Math.sin(a)); x.lineTo(cx + R * 0.36 * Math.cos(a), cy + R * 0.36 * Math.sin(a)); x.stroke(); }
      ring(R * 0.2, "#f6f0e6");
      return c.toDataURL("image/png").split(",")[1];
    })()`);
    const name = n === 180 ? "apple-touch-icon.png" : "icon-" + n + ".png";
    fs.writeFileSync(path.join(__dirname, "..", name), Buffer.from(data, "base64"));
    console.log(name);
  }
  b.close();
})();
