// 腸管アトラス：L4 絨毛と陰窩（細胞の種類）／L5 上皮細胞（刷子縁・タイト結合・IgA輸送・粘液）
(function () {
  const K = window.GutKit;
  const L = (window.GutLevels = window.GutLevels || []);

  function fingerOutline(Lh, w) {
    const prof = K.fingerProfile(Lh, w, 0.18);
    const right = prof.slice(1).map((v) => [v.x, Math.max(0, v.y)]);
    const left = right.slice().reverse().map((p) => [-p[0], p[1]]);
    return right.concat(left.slice(1));
  }
  function decalShape(B, parent, pts, holes, tissue, sid, z, depth) {
    const geo = new THREE.ExtrudeGeometry(K.polyShape(pts, holes), { depth: depth || 0.01, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, z || 0);
    const m = new THREE.Mesh(geo, K.mat(tissue, "clay")); m.receiveShadow = true; m.castShadow = false;
    parent.add(m); if (sid) { m.userData.sid = sid; B.pick.push(m); }
    return m;
  }

  // ===================== L4 =====================
  L[3] = function buildL4(sp, site, cut) {
    const B = new K.Builder();
    K.seed(41);
    const human = sp === "human";
    const colon = site === "colon";
    const G = new THREE.Group(); B.group.add(G); B.space = G; // ラベルと流れはGの座標で書く
    const t = 0.13;                                   // 上皮の厚み
    const Hv = site === "duo" ? (human ? 1.45 : 1.75) : site === "ileum" ? (human ? 1.55 : 1.6) : 0;
    const wv = site === "duo" ? (human ? 0.5 : 0.4) : 0.3;
    const Dc = colon ? (human ? 2.1 : 1.75) : 0.95;
    const wc = colon ? 0.19 : 0.17;
    const yMm = -Dc - 0.12, mmT = 0.07, subT = 0.55;
    // 並び：陰窩と絨毛（結腸は陰窩だけ）
    const seq = colon ? [["c", -1.65], ["c", -0.82], ["c", 0.0], ["c", 0.82], ["c", 1.65]] : [["c", -1.82], ["v", -1.2], ["c", -0.6], ["v", 0.0], ["c", 0.6], ["v", 1.2], ["c", 1.82]];
    const X0 = -2.15, X1 = 2.15;
    // 内腔側の表面の線（左→右、組織は進行方向の右）
    let Pts = [[X0, 0]];
    const pushArc = (cx, cy, r, aS, aE, n) => { for (let i = 0; i <= n; i++) { const a = aS + (aE - aS) * i / n; Pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    const villusPts = [];
    seq.forEach(([k, x]) => {
      if (k === "c") {
        Pts.push([x - wc - 0.06, 0]); Pts.push([x - wc, -0.06]);
        Pts.push([x - wc, -(Dc - wc)]);
        pushArc(x, -(Dc - wc), wc, Math.PI, Math.PI * 2, 12);
        Pts.push([x + wc, -0.06]); Pts.push([x + wc + 0.06, 0]);
      } else {
        const o = fingerOutline(Hv, wv).map((p) => [x + p[0], p[1]]);
        // fingerOutline は右回り（右側→先端→左側）。左→右に進むので逆順
        const rev = o.slice().reverse();
        villusPts.push({ x, pts: o });
        Pts = Pts.concat(rev);
      }
    });
    Pts.push([X1, 0]);
    Pts = K.resample(Pts, 0.018);
    const basal = K.offsetLine(Pts, -t);
    const brushIn = K.offsetLine(Pts, -0.028);
    // ---- 断面（前面）----
    const FZ = 0.0;
    decalShape(B, G, Pts.concat(basal.slice().reverse()), null, "epi", "enterocyte", FZ, 0.03);
    decalShape(B, G, Pts.concat(brushIn.slice().reverse()), null, "brush", "brush_border", FZ, 0.036);
    // 粘膜固有層（上皮の基底側〜粘膜筋板）
    const lpPoly = basal.slice(); lpPoly.push([X1, yMm], [X0, yMm]);
    decalShape(B, G, lpPoly, null, "lp", "lamina_propria", FZ, 0.026);
    // ---- 奥行きのある土台（粘膜の下側・粘膜筋板・粘膜下層）----
    const D = 2.2;
    const box = (w, h, d, x, y, z, tissue, sid) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), K.mat(tissue, "wet")); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; G.add(m); if (sid) { m.userData.sid = sid; B.pick.push(m); } return m; };
    box(X1 - X0, -yMm - t, D, 0, (yMm - t) / 2, -D / 2, "lp", "lamina_propria");
    box(X1 - X0, t, D, 0, -t / 2, -D / 2, "epi", "enterocyte");
    box(X1 - X0, mmT, D + 0.03, 0, yMm - mmT / 2, -D / 2 + 0.015, "mm", "muscularis_mucosae");
    box(X1 - X0, subT, D + 0.02, 0, yMm - mmT - subT / 2, -D / 2 + 0.01, "sub", "submucosa");
    // 陰窩の開口（上面）
    {
      const mats = [];
      for (let i = 0; i < 7; i++) for (let j = 1; j < 5; j++) {
        const x = X0 + 0.3 + i * 0.6 + (j % 2) * 0.3, z = -j * 0.48;
        if (x > X1 - 0.15) continue;
        mats.push(K.M(x, 0.004, z, 0, 0, 0, wc * 0.75, 0.01, wc * 0.75));
      }
      B.inst(K.cache("cyl12", () => new THREE.CylinderGeometry(1, 1, 1, 12)), "crypt_lumen", "crypt", mats, "soft"); G.add(B.group.children.pop());
    }
    // ---- 立体の絨毛：前列は半分（断面と一致）、後ろの列は丸ごと ----
    if (!colon) {
      const half = [], full = [];
      villusPts.forEach((v) => half.push(K.M(v.x, 0, FZ)));
      for (let j = 1; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const x = i * 0.6 * (j % 2 ? 1 : 1) + (j % 2 ? 0.3 : 0) * 2 - 0.0, z = -j * 0.85;
        if (Math.abs(x) > 2.0) continue;
        full.push(K.M(x, 0, z, 0, K.rand() * 3, 0, 1, 0.9 + 0.15 * K.rand(), 1));
      }
      const sx = site === "duo" ? 1 : 1;
      const hg = new THREE.LatheGeometry(K.fingerProfile(Hv, wv, 0.18), 24, Math.PI / 2, Math.PI); hg.computeVertexNormals();
      const fg = K.finger(Hv, wv, 0.18, 20);
      B.inst(hg, "epi", "villus", half, "wet"); G.add(B.group.children.pop());
      const imF = B.inst(fg, "epi", "villus", full, "wet"); G.add(B.group.children.pop());
      if (site === "duo") { imF.scale.set(1, 1, 1); }
    }
    // ---- 粘膜下層の中身 ----
    if (site === "duo") {
      for (let i = 0; i < 9; i++) {
        const c = [X0 + 0.3 + i * 0.47, yMm - mmT - 0.18 - 0.14 * (i % 2)];
        decalShape(B, G, K.ellipsePts(c[0], c[1], 0.17, 0.11, 14, i * 0.4), null, "brunner", "brunner_glands", 0.0, 0.012);
      }
    }
    if (site === "ileum") {
      decalShape(B, G, K.ellipsePts(1.55, yMm - 0.2, 0.42, 0.24, 26), null, "follicle", "peyers_patch", 0.0, 0.014);
      decalShape(B, G, K.ellipsePts(1.6, yMm - 0.17, 0.2, 0.12, 20), null, "gc", "peyers_patch", 0.0, 0.018);
    }
    // ---- 細胞（断面の上に並べる）----
    const along = []; let acc = 0;
    for (let i = 1; i < Pts.length; i++) { acc += Math.hypot(Pts[i][0] - Pts[i - 1][0], Pts[i][1] - Pts[i - 1][1]); along.push(acc); }
    const nucMats = { enterocyte: [], ta: [], stem: [], paneth: [], goblet: [], eec: [], tuft: [], iel: [] };
    const extra = { panethGran: [], gobletCup: [], eecGran: [] };
    const step = 0.085;
    let k = 0;
    for (let s = 0.04; s < acc - 0.04; s += step, k++) {
      let i = along.findIndex((a) => a >= s); if (i < 0) i = along.length - 1;
      const p = Pts[i + 1] || Pts[i], b = basal[i + 1] || basal[i];
      const nx = p[0] - b[0], ny = p[1] - b[1]; const nl = Math.hypot(nx, ny) || 1;
      const n = [nx / nl, ny / nl];
      const y = p[1];
      const inCryptBase = y < -Dc + 0.32;
      const inCrypt = y < -0.12;
      let type;
      if (!colon && inCryptBase) type = k % 2 ? "paneth" : "stem";
      else if (colon && inCryptBase) type = k % 3 === 0 ? "goblet" : "stem";
      else if (inCrypt) type = colon ? (k % 2 ? "goblet" : "ta") : (k % 9 === 4 ? "eec" : k % 5 === 2 ? "goblet" : "ta");
      else type = colon ? (k % 3 === 0 ? "goblet" : "enterocyte") : (k % 23 === 11 ? "eec" : k % 29 === 7 ? "tuft" : k % 5 === 0 ? "goblet" : "enterocyte");
      const ang = Math.atan2(n[1], n[0]) - Math.PI / 2;
      const dBase = t * 0.68;
      const cx = p[0] - n[0] * dBase, cy = p[1] - n[1] * dBase;
      const nucScale = type === "stem" ? [0.022, 0.05, 0.02] : type === "paneth" ? [0.03, 0.03, 0.02] : [0.026, 0.045, 0.02];
      const base = type === "paneth" ? [p[0] - n[0] * t * 0.8, p[1] - n[1] * t * 0.8] : [cx, cy];
      nucMats[type].push(K.M(base[0], base[1], 0.042, 0, 0, ang, nucScale[0], nucScale[1], nucScale[2]));
      if (type === "paneth") for (let g = 0; g < 4; g++) extra.panethGran.push(K.M(p[0] - n[0] * t * (0.25 + 0.1 * (g % 2)) + (g - 1.5) * 0.012 * n[1], p[1] - n[1] * t * (0.25 + 0.1 * (g % 2)) - (g - 1.5) * 0.012 * n[0], 0.044, 0, 0, 0, 0.016, 0.016, 0.012));
      if (type === "goblet") extra.gobletCup.push(K.M(p[0] - n[0] * t * 0.36, p[1] - n[1] * t * 0.36, 0.043, 0, 0, ang, 0.038, 0.06, 0.012));
      if (type === "eec") extra.eecGran.push(K.M(p[0] - n[0] * t * 0.9, p[1] - n[1] * t * 0.9, 0.044, 0, 0, ang, 0.03, 0.016, 0.012));
      if (k % 13 === 6 && y > 0.2) nucMats.iel.push(K.M(p[0] - n[0] * t * 0.95, p[1] - n[1] * t * 0.95, 0.045, 0, 0, ang, 0.02, 0.02, 0.012));
    }
    const sph = K.sphere(1, 12);
    const putInst = (list, tissue, sid) => { if (!list.length) return; B.inst(sph, tissue, sid, list, "clay"); const im = B.group.children.pop(); im.castShadow = false; G.add(im); };
    putInst(nucMats.enterocyte, "nucleus", "enterocyte");
    putInst(nucMats.ta, "ta", "ta_cell");
    putInst(nucMats.stem, "stem", "stem_cell");
    putInst(nucMats.paneth, "nucleus", "paneth_cell");
    putInst(extra.panethGran, "paneth", "paneth_cell");
    putInst(nucMats.goblet, "nucleus", "goblet_cell");
    putInst(extra.gobletCup, "goblet", "goblet_cell");
    putInst(nucMats.eec, "nucleus", "eec");
    putInst(extra.eecGran, "eec", "eec");
    putInst(nucMats.tuft, "tuft", "tuft_cell");
    putInst(nucMats.iel, "iel", "iel");
    // ---- 粘膜固有層の中：毛細血管・乳び管・形質細胞・マクロファージ ----
    const lpCells = { plasma: [], immune: [] };
    villusPts.forEach((v) => {
      const core = fingerOutline(Hv - t - 0.06, wv - t - 0.06).map((p) => [v.x + p[0], p[1] + 0.02]);
      // 毛細血管の網（芯の縁に沿う細い帯）
      const cap = K.resample(core.slice(2, -2), 0.02);
      const capIn = K.offsetLine(cap, 0.035);
      decalShape(B, G, cap.concat(capIn.slice().reverse()), null, "artery", "capillary", 0.0, 0.03);
      // 乳び管（中心のリンパ管）
      decalShape(B, G, fingerOutline(Hv * 0.72, 0.06).map((p) => [v.x + p[0], p[1] - 0.05]), null, "lacteal", "lacteal", 0.0, 0.032);
      for (let j = 0; j < 4; j++) {
        const yy = 0.25 + j * (Hv - 0.6) / 4, xx = v.x + (j % 2 ? 1 : -1) * (wv - t - 0.13);
        (j % 2 ? lpCells.plasma : lpCells.immune).push([xx, yy]);
      }
    });
    // 陰窩のあいだの固有層
    seq.filter((s) => s[0] === "c").forEach((s, i) => {
      if (i === 0) return;
      const xx = s[1] - (colon ? 0.41 : 0.3);
      lpCells.plasma.push([xx, -Dc * 0.45]); lpCells.immune.push([xx + 0.06, -Dc * 0.78]);
      if (colon) lpCells.plasma.push([xx - 0.05, -Dc * 0.2]);
    });
    lpCells.plasma.forEach((c) => {
      decalShape(B, G, K.ellipsePts(c[0], c[1], 0.085, 0.065, 14), null, "plasma", "plasma_cell", 0.0, 0.034);
      decalShape(B, G, K.ellipsePts(c[0] - 0.025, c[1], 0.035, 0.035, 10), null, "nucleus", "plasma_cell", 0.0, 0.04);
    });
    lpCells.immune.forEach((c, i) => {
      const pts = []; for (let q = 0; q < 10; q++) { const a = q / 10 * Math.PI * 2; const r = 0.07 * (1 + 0.35 * Math.sin(a * 3 + i)); pts.push([c[0] + r * Math.cos(a), c[1] + r * 0.8 * Math.sin(a)]); }
      decalShape(B, G, pts, null, "immune", "macrophage", 0.0, 0.034);
    });
    // ---- 動き：上皮が陰窩から先端へ移動して剥がれ落ちる／血流 ----
    const migr = [];
    if (!colon) {
      villusPts.forEach((v) => {
        const cX = v.x - 0.6;
        const path = [[cX + wc - 0.06, -Dc + 0.35], [cX + wc - 0.06, -0.15], [v.x - wv + 0.06, 0.15], [v.x - wv + 0.05, Hv * 0.75], [v.x, Hv - 0.06]];
        migr.push(new K.Path(path.map((p) => [p[0], p[1], 0.05])));
      });
    } else {
      seq.forEach(([kk, x]) => migr.push(new K.Path([[x + wc - 0.07, -Dc + 0.35, 0.05], [x + wc - 0.07, -0.1, 0.05], [x + wc + 0.2, -0.06, 0.05]])));
    }
    B.flow({
      geom: sph, mat: K.mat("stem", "gloss", { emissive: 0x0f5a32, emissiveIntensity: 0.4 }), n: migr.length * 5, scale: 0.032, spin: false, sid: "cell_migration",
      spawn: (p, i, init) => { p.path = migr[i % migr.length]; p.v = 0.12; p.s = init ? ((Math.floor(i / migr.length) / 5) * p.path.len) : 0; }
    });
    if (!colon) {
      const capPaths = villusPts.map((v) => new K.Path(fingerOutline(Hv - t - 0.08, wv - t - 0.08).slice(2, -2).map((p) => [v.x + p[0], p[1] + 0.02, 0.06])));
      B.flow({
        geom: K.rbcGeo(), mat: K.matFixed(0xc82220, "gloss"), n: capPaths.length * 8, scale: 0.16,
        spawn: (p, i, init) => { p.path = capPaths[i % capPaths.length]; p.v = 0.35; p.s = init ? K.rand() * p.path.len : 0; }
      });
    }
    // ---- 輪切りなら切れる高さを示す ----
    if (cut === "trans" && !colon) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.012, 2.6), K.matFixed(0x9fc7e6, "glass", { opacity: 0.35 }));
      pl.position.set(0, Hv * 0.55, -1.0); pl.renderOrder = 4; G.add(pl); pl.userData.sid = "cut_height"; B.pick.push(pl);
      B.label("cut_height", "輪切りではこの高さで切れる → 絨毛は丸い島に見える", [2.0, Hv * 0.55, 0.2], [120, -40]);
    } else if (cut === "trans" && colon) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.012, 2.6), K.matFixed(0x9fc7e6, "glass", { opacity: 0.35 }));
      pl.position.set(0, -Dc * 0.5, -1.0); pl.renderOrder = 4; G.add(pl); pl.userData.sid = "cut_height"; B.pick.push(pl);
      B.label("cut_height", "輪切りではこの深さで切れる → 陰窩は丸い穴の並びに見える", [2.0, -Dc * 0.5, 0.2], [120, -40]);
    }
    // ---- ラベル ----
    const v0 = villusPts[1] || { x: 0 };
    if (!colon) {
      B.label("villus", "絨毛", [v0.x, Hv + 0.05, -0.3], [20, -80]);
      B.label("enterocyte", "吸収上皮細胞", [v0.x + wv, Hv * 0.55, 0.05], [150, -60]);
      B.label("brush_border", "刷子縁（微絨毛）", [v0.x - wv * 0.6, Hv - 0.12, 0.05], [-150, -70]);
      B.label("capillary", "毛細血管", [v0.x + wv - t - 0.1, Hv * 0.4, 0.05], [150, 10]);
      B.label("lacteal", "乳び管（リンパ管）", [v0.x, Hv * 0.45, 0.05], [-170, -20]);
      B.label("paneth_cell", "パネート細胞（赤い顆粒）", [0.6, -Dc + 0.08, 0.05], [150, 40]);
      B.label("eec", "腸内分泌細胞", [-1.2 + wv, Hv * 0.3, 0.05], [-150, 20]);
    } else {
      B.label("enterocyte", "表面の上皮（結腸上皮細胞）", [0.4, -0.02, 0.05], [130, -90]);
    }
    B.label("goblet_cell", "杯細胞（粘液）", colon ? [0.82 - wc, -Dc * 0.5, 0.05] : [v0.x - wv, Hv * 0.35, 0.05], [-160, 30]);
    B.label("crypt", "陰窩", [colon ? 0.82 : 0.6, -Dc * 0.55, 0.05], [colon ? 140 : 160, -10]);
    B.label("stem_cell", "幹細胞（Lgr5⁺）", [colon ? 0 : 0.6 - wc * 0.8, -Dc + 0.1, 0.05], [-170, 50]);
    B.label("ta_cell", "増殖帯（TA細胞）", [colon ? -0.82 + wc : 0.6 + wc, -Dc * 0.45, 0.05], [colon ? -150 : 150, 60]);
    B.label("plasma_cell", "IgA形質細胞", [lpCells.plasma[0][0], lpCells.plasma[0][1], 0.05], [-150, 80]);
    B.label("macrophage", "マクロファージ", [lpCells.immune[1][0], lpCells.immune[1][1], 0.05], [150, 90]);
    B.label("muscularis_mucosae", "粘膜筋板", [-1.6, yMm - mmT / 2, 0.02], [-140, 40]);
    B.label("lamina_propria", "粘膜固有層", [-1.2, -Dc * 0.7, 0.03], [-150, -10]);
    if (site === "duo") B.label("brunner_glands", "ブルンネル腺", [0.2, yMm - mmT - 0.2, 0.02], [140, 70]);
    if (site === "ileum") B.label("peyers_patch", "リンパ濾胞（パイエル板の端）", [1.55, yMm - 0.2, 0.02], [130, 80]);
    B.label("cell_migration", "上皮の入れ替わり（陰窩→先端→脱落）", migr[0] ? (() => { const v = new THREE.Vector3(); migr[0].at(migr[0].len * 0.5, v); return [v.x, v.y, v.z]; })() : [0, 0, 0], [-160, -110]);
    G.position.set(0, colon ? 0.9 : 0.15, 0);
    const structures = (colon ? ["crypt", "enterocyte", "goblet_cell", "stem_cell", "ta_cell"] : ["villus", "crypt", "enterocyte", "brush_border", "goblet_cell", "paneth_cell", "stem_cell", "ta_cell", "eec", "tuft_cell", "iel", "capillary", "lacteal"])
      .concat(["plasma_cell", "macrophage", "lamina_propria", "muscularis_mucosae", "cell_migration"]).concat(site === "duo" ? ["brunner_glands"] : site === "ileum" ? ["peyers_patch"] : []).concat(cut === "trans" ? ["cut_height"] : []);
    return {
      B, cam: { target: [0, colon ? -0.2 : 0.2, -0.4], dist: 14.5, min: 8.5, max: 19, yaw: 0.36, pitch: 0.22 },
      structures, floorY: colon ? -2.2 : -1.9,
      zoomSpot: colon ? [0.82 + wc, 0.8, 0.05] : [v0.x + wv * 0.6, Hv * 0.75 + 0.15, 0.05], zoomRingScale: 1.2
    };
  };

  // ===================== L5 =====================
  L[4] = function buildL5(sp, site, cut) {
    const B = new K.Builder();
    K.seed(51);
    const colon = site === "colon";
    const G = new THREE.Group(); B.group.add(G); B.space = G; // ラベルと流れはGの座標で書く
    const H = 2.3, Dz = 1.3, gap = 0.035;
    const types = colon ? ["entero", "goblet", "entero", "goblet"] : ["entero", "goblet", "entero", "entero"];
    const W = [0.95, 0.85, 0.95, 0.95];
    const total = W.reduce((a, b) => a + b, 0) + gap * 3;
    let x = -total / 2;
    const cells = [];
    const rr = (x0, y0, w, h, r) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
    types.forEach((ty, i) => {
      const w = W[i];
      let shape;
      if (ty === "goblet") {
        // 杯細胞：根元は細く、上部が杯のようにふくらむ
        const s = new THREE.Shape(); const cx = x + w / 2;
        s.moveTo(cx - w * 0.28, 0.04); s.lineTo(cx + w * 0.28, 0.04);
        s.bezierCurveTo(cx + w * 0.3, H * 0.4, cx + w * 0.52, H * 0.55, cx + w * 0.5, H - 0.08);
        s.quadraticCurveTo(cx + w * 0.5, H, cx + w * 0.4, H);
        s.lineTo(cx - w * 0.4, H); s.quadraticCurveTo(cx - w * 0.5, H, cx - w * 0.5, H - 0.08);
        s.bezierCurveTo(cx - w * 0.52, H * 0.55, cx - w * 0.3, H * 0.4, cx - w * 0.28, 0.04);
        shape = s;
      } else shape = rr(x, 0.0, w, H, 0.1);
      const geo = K.extrude(shape, Dz, 0.035, 10); geo.translate(0, 0, -Dz);
      const m = new THREE.Mesh(geo, K.mat(ty === "goblet" ? "goblet" : "epi", "wet", ty === "goblet" ? {} : {}));
      if (ty === "goblet") m.material = K.mat("epi", "wet");
      m.castShadow = true; m.receiveShadow = true;
      G.add(m); m.userData.sid = ty === "goblet" ? "goblet_cell" : "enterocyte"; B.pick.push(m);
      cells.push({ ty, x0: x, w, cx: x + w / 2 });
      x += w + gap;
    });
    // 基底膜と粘膜固有層
    const bm = new THREE.Mesh(new THREE.BoxGeometry(total + 0.6, 0.05, Dz + 0.2), K.mat("bm", "soft")); bm.position.set(0, -0.03, -Dz / 2); G.add(bm); bm.userData.sid = "basement_membrane"; B.pick.push(bm); bm.receiveShadow = true;
    const lp = new THREE.Mesh(new THREE.BoxGeometry(total + 0.6, 0.9, Dz + 0.2), K.mat("lp", "soft")); lp.position.set(0, -0.505, -Dz / 2); G.add(lp); lp.userData.sid = "lamina_propria"; B.pick.push(lp); lp.receiveShadow = true;
    // 毛細血管
    const capG = K.varTube([[-total / 2 - 0.3, -0.45, -0.75], [0, -0.42, -0.55], [total / 2 + 0.3, -0.48, -0.8]], () => 0.12, 40, 14);
    const cap = new THREE.Mesh(capG, K.mat("artery", "gloss")); G.add(cap); cap.userData.sid = "capillary"; B.pick.push(cap);
    // ---- 細胞の中身（断面＝前面）----
    const FZ = 0.0;
    cells.forEach((c, i) => {
      if (c.ty === "entero") {
        decalShape(B, G, K.ellipsePts(c.cx, 0.55, 0.2, 0.32, 22), null, "nucleus", "nucleus", FZ, 0.02);
        decalShape(B, G, K.ellipsePts(c.cx + 0.05, 0.6, 0.05, 0.05, 10), null, "plasma", "nucleus", FZ, 0.024);
        for (let k = 0; k < 7; k++) {
          const mx = c.cx + (k % 3 - 1) * 0.24 + K.rr(-0.04, 0.04), my = 1.05 + Math.floor(k / 3) * 0.32 + K.rr(-0.05, 0.05);
          decalShape(B, G, K.ellipsePts(mx, my, 0.085, 0.036, 12, K.rr(-0.6, 0.6)), null, "mito", "mitochondria", FZ, 0.018);
        }
        // 小胞体（核の上の細い帯）
        for (let k = 0; k < 3; k++) {
          const yy = 0.98 + k * 0.06; const pts = [];
          for (let q = 0; q <= 10; q++) pts.push([c.cx - 0.3 + q * 0.06, yy + 0.012 * Math.sin(q * 1.6 + k)]);
          decalShape(B, G, pts.concat(K.offsetLine(pts, -0.02).reverse()), null, "er", "er", FZ, 0.016);
        }
      } else {
        decalShape(B, G, K.ellipsePts(c.cx, 0.38, 0.13, 0.17, 18), null, "nucleus", "nucleus", FZ, 0.02);
        // ムチン顆粒（杯の中に詰まる）
        for (let k = 0; k < 16; k++) {
          const ang = k * 2.4, rad = 0.06 + 0.035 * Math.sqrt(k);
          const gx = c.cx + rad * Math.cos(ang) * 1.6, gy = H * 0.72 + rad * Math.sin(ang) * 2.2;
          if (Math.abs(gx - c.cx) > c.w * 0.4) continue;
          decalShape(B, G, K.ellipsePts(gx, gy, 0.075, 0.075, 12), null, "goblet", "mucin_granule", FZ, 0.022);
        }
      }
    });
    // 微絨毛（刷子縁）
    const mv = [];
    cells.forEach((c) => {
      if (c.ty !== "entero") return;
      const len = colon ? 0.09 : 0.2;
      for (let ix = 0; ix < 13; ix++) for (let iz = 0; iz < 18; iz++) {
        const px = c.x0 + 0.06 + ix * (c.w - 0.12) / 12, pz = -0.04 - iz * (Dz - 0.1) / 17;
        mv.push(K.M(px, H + len / 2 - 0.01, pz, 0, 0, 0, 1, len, 1));
      }
    });
    const mvG = K.cache("mv", () => { const g = new THREE.CylinderGeometry(0.018, 0.018, 1, 6, 1); return g; });
    B.inst(mvG, "brush", "brush_border", mv, "clay"); G.add(B.group.children.pop());
    // タイト結合（細胞の境目の頂上付近の帯）
    for (let i = 0; i < cells.length - 1; i++) {
      const xj = cells[i].x0 + cells[i].w + gap / 2;
      const tj = new THREE.Mesh(new THREE.BoxGeometry(gap + 0.07, 0.11, Dz), K.mat(null, "gloss", { color: 0xe07018 })); tj.material.userData.fixed = true;
      tj.position.set(xj, H - 0.12, -Dz / 2); G.add(tj); tj.userData.sid = "tight_junction"; B.pick.push(tj);
    }
    // ---- 粘液層 ----
    const muc1H = colon ? 0.55 : 0.75;
    const mIn = new THREE.Mesh(new THREE.BoxGeometry(total + 0.6, muc1H, Dz + 0.2), K.mat(colon ? "mucus_in" : "mucus", "soft", { transparent: true, opacity: colon ? 0.55 : 0.38, depthWrite: false }));
    mIn.position.set(0, H + 0.08 + muc1H / 2, -Dz / 2); mIn.renderOrder = 3; G.add(mIn); mIn.userData.sid = colon ? "mucus_inner" : "mucus_layer"; B.pick.push(mIn);
    let mOutTop = H + 0.08 + muc1H;
    if (colon) {
      const mOut = new THREE.Mesh(new THREE.BoxGeometry(total + 0.6, 0.8, Dz + 0.2), K.mat("mucus", "soft", { transparent: true, opacity: 0.28, depthWrite: false }));
      mOut.position.set(0, mOutTop + 0.4, -Dz / 2); mOut.renderOrder = 3; G.add(mOut); mOut.userData.sid = "mucus_outer"; B.pick.push(mOut);
      mOutTop += 0.8;
    }
    // ---- 細菌（内腔）----
    const bacZone = colon ? [H + 0.08 + muc1H + 0.05, mOutTop + 0.5] : [H + 0.5, mOutTop + 0.55];
    B.flow({
      geom: K.bacGeo(), mat: K.mat("bacteria", "gloss"), n: 26, scale: 1.0, sid: "bacteria",
      spawn: (p, i, init) => {
        const x0 = K.rr(-total / 2, total / 2), y0 = K.rr(bacZone[0], bacZone[1]), z0 = K.rr(-Dz + 0.1, 0.25);
        p.path = new K.Path([[x0, y0, z0], [x0 + K.rr(-0.25, 0.25), y0 + K.rr(-0.08, 0.12), z0 + K.rr(-0.2, 0.2)], [x0 + K.rr(-0.3, 0.3), y0 + K.rr(-0.05, 0.15), z0]]);
        p.v = 0.05; p.s = init ? K.rand() * p.path.len : 0;
      }
    });
    // ---- IgAの経路：形質細胞 → pIgR → 細胞を横切る小胞 → 分泌型IgA ----
    const pc = new THREE.Mesh(K.sphere(0.22, 20), K.mat("plasma", "wet")); pc.scale.set(1.15, 0.85, 1); pc.position.set(-total / 2 + 0.55, -0.5, 0.05); G.add(pc); pc.userData.sid = "plasma_cell"; B.pick.push(pc);
    const pcN = new THREE.Mesh(K.sphere(0.1, 14), K.mat("nucleus", "clay")); pcN.position.set(-total / 2 + 0.45, -0.5, 0.2); G.add(pcN);
    const target = cells.filter((c) => c.ty === "entero");
    const p1 = [], p2 = [], p3 = [];
    target.forEach((c, i) => {
      p1.push(new K.Path([[pc.position.x + 0.2, -0.45, 0.12], [c.cx - 0.1, -0.2, 0.12], [c.cx, 0.06, 0.12]]));
      p2.push(new K.Path([[c.cx + 0.12 * (i - 1), 0.08, 0.1], [c.cx + 0.22, 0.95, 0.1], [c.cx - 0.15, 1.75, 0.1], [c.cx, H + 0.02, 0.1]]));
      p3.push(new K.Path([[c.cx, H + 0.1, 0.12], [c.cx + 0.15, H + 0.55, 0.12], [c.cx - 0.1, bacZone[0] + 0.25, 0.12], [c.cx + 0.2, bacZone[1] - 0.2, 0.12]]));
    });
    B.flow({ geom: K.igaGeo(), mat: K.matVC("gloss"), n: target.length * 3, scale: 1.25, sid: "dimeric_iga", spawn: (p, i, init) => { p.path = p1[i % p1.length]; p.v = 0.22; p.s = init ? (Math.floor(i / p1.length) / 3) * p.path.len : 0; } });
    B.flow({ geom: K.igaPigrGeo(), mat: K.matVC("gloss"), n: target.length * 4, scale: 1.25, sid: "pigr", spawn: (p, i, init) => { p.path = p2[i % p2.length]; p.v = 0.2; p.s = init ? (Math.floor(i / p2.length) / 4) * p.path.len : 0; } });
    B.flow({ geom: K.sigaGeo(), mat: K.matVC("gloss"), n: target.length * 3, scale: 1.25, sid: "secretory_iga", spawn: (p, i, init) => { p.path = p3[i % p3.length]; p.v = 0.16; p.s = init ? (Math.floor(i / p3.length) / 3) * p.path.len : 0; } });
    // 小胞の輪（輸送小胞）
    B.flow({ geom: K.cache("ves", () => new THREE.TorusGeometry(0.075, 0.012, 8, 20)), mat: K.matFixed(0x28b8a0, "gloss", { transparent: true, opacity: 0.8 }), n: target.length * 4, scale: 1, spin: false, sid: "pigr",
      spawn: (p, i, init) => { p.path = p2[i % p2.length]; p.v = 0.2; p.s = init ? (Math.floor(i / p2.length) / 4) * p.path.len : 0; } });
    // 杯細胞の粘液放出
    const gob = cells.filter((c) => c.ty === "goblet");
    B.flow({ geom: K.sphere(0.05, 10), mat: K.mat("goblet", "gloss", { transparent: true, opacity: 0.85 }), n: gob.length * 6, scale: 1, spin: false, sid: "mucin_granule",
      spawn: (p, i, init) => { const c = gob[i % gob.length]; p.path = new K.Path([[c.cx + K.rr(-0.15, 0.15), H - 0.25, 0.08], [c.cx + K.rr(-0.25, 0.25), H + 0.35, 0.08], [c.cx + K.rr(-0.5, 0.5), H + muc1H * 0.9, 0.0]]); p.v = 0.18; p.s = init ? K.rand() * p.path.len : 0; } });

    // ---- ラベル ----
    const e0 = target[0], e1 = target[1] || target[0], g0 = gob[0];
    B.label("enterocyte", colon ? "結腸上皮細胞" : "吸収上皮細胞（腸細胞）", [e1.cx + 0.4, 1.4, 0.05], [170, -10]);
    B.label("brush_border", "刷子縁（微絨毛）", [e1.cx, H + 0.15, -0.2], [150, -80]);
    B.label("tight_junction", "タイト結合（細胞のすき間をふさぐ）", [g0.x0 + g0.w + gap / 2, H - 0.12, 0.02], [170, -150]);
    B.label("goblet_cell", "杯細胞", [g0.cx, H * 0.45, 0.05], [-30, 120]);
    B.label("mucin_granule", "ムチン顆粒 → 粘液", [g0.cx, H * 0.75, 0.05], [-150, -60]);
    B.label("nucleus", "核", [e0.cx, 0.55, 0.05], [-150, 40]);
    B.label("mitochondria", "ミトコンドリア", [e0.cx + 0.24, 1.37, 0.05], [-160, -40]);
    B.label("basement_membrane", "基底膜", [total / 2 - 0.2, -0.03, 0.08], [150, 40]);
    B.label("plasma_cell", "IgA形質細胞", [pc.position.x, -0.5, 0.2], [-150, 50]);
    B.label("dimeric_iga", "二量体IgA（J鎖つき）", [e0.cx - 0.3, -0.25, 0.12], [-150, 100]);
    B.label("pigr", "pIgRと結合 → 小胞で頂端へ", [e1.cx + 0.2, 1.0, 0.12], [160, 70]);
    B.label("secretory_iga", "分泌型IgA（分泌成分つき）", [e1.cx, H + 0.6, 0.12], [170, -40]);
    B.label(colon ? "mucus_inner" : "mucus_layer", colon ? "粘液の内層（緻密・菌が少ない）" : "粘液層（1層・ゆるい）", [-total / 2 - 0.25, H + 0.08 + muc1H / 2, 0.1], [-160, -20]);
    if (colon) B.label("mucus_outer", "粘液の外層（ゆるい・菌がすむ）", [-total / 2 - 0.25, H + 0.08 + muc1H + 0.4, 0.1], [-160, -70]);
    B.label("bacteria", "腸内細菌", [total / 2 - 0.3, bacZone[1] - 0.1, 0.1], [140, -60]);
    B.label("capillary", "毛細血管", [total / 2, -0.48, -0.6], [150, 60]);
    G.position.set(0, -1.15, 0.3);
    return {
      B, cam: { target: [0, 0.35, -0.2], dist: 13.8, min: 8, max: 18, yaw: 0.32, pitch: 0.18 },
      structures: ["enterocyte", "brush_border", "tight_junction", "goblet_cell", "mucin_granule", "nucleus", "mitochondria", "er", "basement_membrane", "plasma_cell", "dimeric_iga", "pigr", "secretory_iga", colon ? "mucus_inner" : "mucus_layer"].concat(colon ? ["mucus_outer"] : []).concat(["bacteria", "capillary", "lamina_propria"]),
      floorY: -2.2
    };
  };
})();
