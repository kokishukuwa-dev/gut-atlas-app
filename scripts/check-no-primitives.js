// 完了した段階に Three.js の基本立体・kit.js の旧立体生成が残っていないかを検査する
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

// 完了済み段階（段階が進むごとに追加する: 1=L1, 2=L2, 3=L3, 4=L4, 5=L5, 6=section.js含む全体）
const COMPLETED_STAGES = [1, 2, 3, 4, 5, 6];

const FORBIDDEN_RE = [
  { name: "THREE.*Geometry", re: /new\s+THREE\.(?:Tube|Lathe|Extrude|Box|Cylinder|Sphere|Capsule|Torus)Geometry\b/g },
  { name: "K.oldShape", re: /\bK\.(?:varTube|finger|leaf|extrude|sectorShape|ringShape|sphere|cutBlob)\b/g }
];

// コメントを取り除きつつ行番号を保つ
function stripComments(src) {
  let out = "";
  let i = 0;
  let inStr = null;
  while (i < src.length) {
    const ch = src[i], nx = src[i + 1];
    if (inStr) {
      out += ch;
      if (ch === "\\" && i + 1 < src.length) { out += nx; i += 2; continue; }
      if (ch === inStr) inStr = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { inStr = ch; out += ch; i++; continue; }
    if (ch === "/" && nx === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && nx === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") out += "\n";
        i++;
      }
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

// ファイル内の指定関数範囲（または全体）を取り出す
function sliceFunction(src, startMarker, endMarker) {
  const lines = src.split(/\r?\n/);
  let s = 0;
  if (startMarker) {
    s = lines.findIndex((l) => l.includes(startMarker));
    if (s < 0) throw new Error("marker not found: " + startMarker);
  }
  let e = lines.length;
  if (endMarker) {
    const idx = lines.findIndex((l, i) => i > s && l.includes(endMarker));
    if (idx >= 0) e = idx;
  }
  return { text: lines.slice(s, e).join("\n"), baseLine: s + 1 };
}

function scan(label, relPath, startMarker, endMarker) {
  const full = path.join(ROOT, relPath);
  const raw = fs.readFileSync(full, "utf8");
  const { text, baseLine } = sliceFunction(raw, startMarker, endMarker);
  const clean = stripComments(text);
  const cleanLines = clean.split("\n");
  const rawLines = text.split("\n");
  const hits = [];
  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    // 例外注記のある行は除外
    if (/\/\/\s*sdf-exception\b/.test(rawLines[i] || "")) continue;
    for (const rule of FORBIDDEN_RE) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(line)) !== null) {
        hits.push({ file: relPath, line: baseLine + i, match: m[0], rule: rule.name });
      }
    }
  }
  return { label, relPath, hits };
}

const TARGETS = [
  { stage: 1, label: "L1 (buildL1)", file: "js/levels1.js", start: null, end: "function buildL2" },
  { stage: 2, label: "L2 (buildL2)", file: "js/levels1.js", start: "function buildL2", end: null },
  { stage: 3, label: "L3 (buildL3)", file: "js/levels2.js", start: null, end: null },
  { stage: 4, label: "L4 (buildL4)", file: "js/levels3.js", start: "function buildL4", end: "function buildL5" },
  { stage: 5, label: "L5 (buildL5)", file: "js/levels3.js", start: "function buildL5", end: null },
  { stage: 6, label: "section.js", file: "js/section.js", start: null, end: null },
  { stage: 6, label: "kit.js", file: "js/kit.js", start: null, end: null }
];

let fail = 0;
for (const t of TARGETS) {
  const res = scan(t.label, t.file, t.start, t.end);
  const active = COMPLETED_STAGES.includes(t.stage);
  const tag = active ? (res.hits.length === 0 ? "PASS" : "FAIL") : "PENDING";
  console.log(`[Stage ${t.stage} ${tag}] ${res.label} (${res.relPath}): ${res.hits.length} hits`);
  if (active && res.hits.length > 0) {
    fail += res.hits.length;
    for (const h of res.hits) console.log(`  NG ${h.file}:${h.line} ${h.match}`);
  }
}

console.log(fail === 0 ? "PASS" : `FAIL (${fail} hits in completed stages)`);
process.exit(fail === 0 ? 0 : 1);
