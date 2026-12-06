// 腸管アトラス：L4 絨毛と陰窩（細胞の種類）／L5 上皮細胞（刷子縁・タイト結合・IgA輸送・粘液）
(function () {
  const K = window.GutKit;
  const L = (window.GutLevels = window.GutLevels || []);
  const S = K.S;

  // L4用：マクロファージ（偽足のある有機SDF）
  function sdfMacrophage() {
    return K.cache("l4_macrophage", () => {
      const f = S.union([
        S.ellipsoid([0, 0, 0], [0.068, 0.056, 0.024]),
        S.ellipsoid([0.058, 0.025, 0], [0.036, 0.020, 0.018]),
        S.ellipsoid([-0.054, 0.030, 0], [0.034, 0.022, 0.018]),
        S.ellipsoid([0.022, -0.052, 0], [0.026, 0.032, 0.018]),
        S.ellipsoid([-0.044, -0.038, 0], [0.030, 0.022, 0.018])
      ], 0.026);
      return S.mesh(f, [-0.12, -0.10, -0.04], [0.12, 0.10, 0.04], 18, {
        color: K.aoTint(10, 0.08), ao: f, aoDist: 0.04, aoMin: 0.60
      });
    });
  }
  // L4用：絨毛芯のアーチ状毛細血管ループ（SDF管）
  function sdfCapLoop(Hv, wv, t) {
    const key = `l4_cap_${Hv.toFixed(2)}_${wv.toFixed(2)}`;
    return K.cache(key, () => {
      const hC = Hv - t - 0.08, wC = Math.max(0.06, wv - t - 0.075);
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const a = Math.PI * (1 - u);
        const y = u < 0.25 ? (u / 0.25) * (hC * 0.65)
          : u > 0.75 ? ((1 - u) / 0.25) * (hC * 0.65)
          : hC * 0.65 + Math.sin(((u - 0.25) / 0.5) * Math.PI) * (hC * 0.35);
        const x = u < 0.25 ? -wC
          : u > 0.75 ? wC
          : -wC * Math.cos(((u - 0.25) / 0.5) * Math.PI);
        void a;
        pts.push([x, y, 0]);
      }
      const f = S.tube(pts, 0.022, 0.015);
      return S.mesh(f, [-wC - 0.06, -0.05, -0.05], [wC + 0.06, hC + 0.06, 0.05], 34, {
        color: K.aoTint(8, 0.07), ao: f, aoDist: 0.05, aoMin: 0.62
      });
    });
  }

  const L4_BLOCK_CACHE = {};
  function getL4BlockParts(sp, site) {
    const cKey = `${sp}_${site}`;
    if (L4_BLOCK_CACHE[cKey]) return L4_BLOCK_CACHE[cKey];
    const prefix = `l4_blk_${sp}_${site}`;
    const expected = [
      { key: "sub", tissue: "sub", sid: "submucosa" },
      { key: "mm", tissue: "mm", sid: "muscularis_mucosae" },
      { key: "brush", tissue: "brush", sid: "brush_border" },
      { key: "epi", tissue: "epi", sid: "enterocyte" },
      { key: "lp", tissue: "lp", sid: "lamina_propria" }
    ];
    let allHit = true;
    const cached = [];
    for (const e of expected) {
      const g = K.cachePeek(prefix + "_" + e.key);
      if (g) cached.push({ key: e.key, tissue: e.tissue, sid: e.sid, geo: g });
      else { allHit = false; break; }
    }
    if (allHit && cached.length) {
      L4_BLOCK_CACHE[cKey] = cached;
      return cached;
    }
    const human = sp === "human";
    const colon = site === "colon";
    const t = 0.13;
    const Hv = site === "duo" ? (human ? 1.45 : 1.75) : site === "ileum" ? (human ? 1.55 : 1.6) : 0;
    const wv = site === "duo" ? (human ? 0.5 : 0.4) : 0.3;
    const Dc = colon ? (human ? 2.1 : 1.75) : 0.95;
    const wc = colon ? 0.19 : 0.17;
    const yMm = -Dc - 0.12, mmT = 0.07, subT = 0.55;
    const yBot = yMm - mmT - subT;
    const X0 = -2.15, X1 = 2.15, D = 2.2;
    const seq = colon ? [["c", -1.65], ["c", -0.82], ["c", 0.0], ["c", 0.82], ["c", 1.65]] : [["c", -1.82], ["v", -1.2], ["c", -0.6], ["v", 0.0], ["c", 0.6], ["v", 1.2], ["c", 1.82]];
    const cryptXs = seq.filter((s) => s[0] === "c").map((s) => s[1]);
    const villusXs = seq.filter((s) => s[0] === "v").map((s) => s[1]);

    // 上面の陰窩開口（奥側の小さな穴）
    const topPits = [];
    for (let i = 0; i < 7; i++) for (let j = 1; j < 5; j++) {
      const x = X0 + 0.3 + i * 0.6 + (j % 2) * 0.3, z = -j * 0.48;
      if (x > X1 - 0.15) continue;
      topPits.push([x, z]);
    }

    // 陰窩の3D内腔（前面 z=0 を縦断する半円筒U字のくぼみ）
    const dCryptFront = (x, y, z) => {
      let best = 1e9;
      const yB = -(Dc - wc);
      for (let i = 0; i < cryptXs.length; i++) {
        const dx = x - cryptXs[i];
        const cy = y > 0.08 ? 0.08 : (y < yB ? yB : y);
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy + z * z) - wc;
        if (d < best) best = d;
      }
      return best;
    };
    // 前列の半割絨毛（z=0 に沿って粘膜から一体で立ち上がる）
    const dVillusFront = !colon ? (x, y, z) => {
      let best = 1e9;
      const yTop = Hv - wv * 0.92;
      const yLow = wv * 0.45;
      for (let i = 0; i < villusXs.length; i++) {
        const dx = x - villusXs[i];
        const cy = y < yLow ? yLow : (y > yTop ? yTop : y);
        const u = (cy - yLow) / Math.max(0.01, yTop - yLow);
        const r = wv * (1.02 - 0.14 * u);
        const d = Math.sqrt(dx * dx + (y - cy) * (y - cy) + z * z) - r;
        if (d < best) best = d;
      }
      return best;
    } : null;

    // 内腔表面からの符号付き距離（組織内が負、内腔側が正）
    const dLuminal = (x, y, z) => {
      let d = y;
      if (dVillusFront) d = S.smin(d, dVillusFront(x, y, z), 0.075);
      d = S.smax(d, -dCryptFront(x, y, z), 0.045);
      return d;
    };

    const slabBase = S.roundBox([0, yBot * 0.5, -D * 0.5], [(X1 - X0) * 0.5, -yBot * 0.5, D * 0.5], 0.025);
    const fBlock = (x, y, z) => {
      let d = slabBase(x, y, z);
      if (dVillusFront && y > -0.25 && z > -wv - 0.25) {
        d = S.smin(d, dVillusFront(x, y, z), 0.075);
      }
      // 前面の陰窩をくり抜く
      if (z > -wc - 0.15 && y < 0.18 && y > -Dc - 0.15) {
        d = S.smax(d, -dCryptFront(x, y, z), 0.042);
      }
      // 上面の奥の陰窩開口を軽くくぼませる
      if (y > -0.22 && z < -0.25) {
        let dp = 1e9;
        for (let i = 0; i < topPits.length; i++) {
          const dx = x - topPits[i][0], dz = z - topPits[i][1];
          const cy = y > 0.05 ? 0.05 : (y < -0.14 ? -0.14 : y);
          const dd = Math.sqrt(dx * dx + (y - cy) * (y - cy) + dz * dz) - wc * 0.72;
          if (dd < dp) dp = dd;
        }
        d = S.smax(d, -dp, 0.025);
      }
      // 前面 z=0 でスパッと切る（有機的なごく浅い面取り）
      d = S.smax(d, z, 0.012);
      return d;
    };

    const bmin = [X0 - 0.08, yBot - 0.08, -D - 0.08];
    const bmax = [X1 + 0.08, colon ? 0.12 : Hv + 0.08, 0.06];
    const raw = S.mesh(fBlock, bmin, bmax, 118, {
      color: K.aoTint(2.8, 0.06), ao: fBlock, aoDist: 0.22, aoMin: 0.52, skipInterior: true
    });

    // パス1: y で粘膜下層・粘膜筋板・粘膜に厳密分割
    const pass1 = K.splitByBands(raw, (x, y) => y, [
      { max: yMm - mmT, key: "sub", tissue: "sub", sid: "submucosa" },
      { max: yMm, key: "mm", tissue: "mm", sid: "muscularis_mucosae" },
      { max: Infinity, key: "muc", tissue: "lp", sid: "lamina_propria" }
    ]);
    raw.dispose();

    const out = [];
    for (const p of pass1) {
      if (p.key !== "muc") {
        out.push({ key: p.key, tissue: p.tissue, sid: p.sid, geo: K.cache(prefix + "_" + p.key, () => p.geo) });
      } else {
        // パス2: 粘膜を内腔面からの深さ (-dLuminal) で刷子縁（前面断面の縁のみ）・上皮・粘膜固有層に厳密分割
        const pass2 = K.splitByBands(p.geo, (x, y, z) => {
          const dIn = -dLuminal(x, y, z);
          const allowBrush = z > -0.045 && (!colon || y > -0.15);
          return (!allowBrush && dIn < 0.036) ? 0.036 : dIn;
        }, [
          { max: 0.028, key: "brush", tissue: "brush", sid: "brush_border" },
          { max: t, key: "epi", tissue: "epi", sid: "enterocyte" },
          { max: Infinity, key: "lp", tissue: "lp", sid: "lamina_propria" }
        ]);
        p.geo.dispose();
        for (const q of pass2) {
          out.push({ key: q.key, tissue: q.tissue, sid: q.sid, geo: K.cache(prefix + "_" + q.key, () => q.geo) });
        }
      }
    }
    L4_BLOCK_CACHE[cKey] = out;
    return out;
  }

  // ===================== L4（すべてSDF）=====================
  L[3] = function buildL4(sp, site, cut) {
    const B = new K.Builder();
    K.seed(41);
    const human = sp === "human";
    const colon = site === "colon";
    const G = new THREE.Group(); B.group.add(G); B.space = G;
    const t = 0.13;
    const Hv = site === "duo" ? (human ? 1.45 : 1.75) : site === "ileum" ? (human ? 1.55 : 1.6) : 0;
    const wv = site === "duo" ? (human ? 0.5 : 0.4) : 0.3;
    const Dc = colon ? (human ? 2.1 : 1.75) : 0.95;
    const wc = colon ? 0.19 : 0.17;
    const yMm = -Dc - 0.12, mmT = 0.07, subT = 0.55;
    const seq = colon ? [["c", -1.65], ["c", -0.82], ["c", 0.0], ["c", 0.82], ["c", 1.65]] : [["c", -1.82], ["v", -1.2], ["c", -0.6], ["v", 0.0], ["c", 0.6], ["v", 1.2], ["c", 1.82]];
    const X0 = -2.15, X1 = 2.15;

    // ---- 一体SDF組織ブロック（粘膜下層・粘膜筋板・固有層・上皮・刷子縁＋3D陰窩＋前列半割絨毛）----
    const blockParts = getL4BlockParts(sp, site);
    for (const p of blockParts) {
      const m = new THREE.Mesh(p.geo, K.mat(p.tissue, p.key === "brush" ? "clay" : "wet", { vertexColors: true }));
      m.castShadow = true; m.receiveShadow = true;
      G.add(m); m.userData.sid = p.sid; B.pick.push(m);
    }

    // ---- 上面の陰窩開口（奥側：暗いSDFくぼみリング）----
    {
      const mats = [];
      for (let i = 0; i < 7; i++) for (let j = 1; j < 5; j++) {
        const x = X0 + 0.3 + i * 0.6 + (j % 2) * 0.3, z = -j * 0.48;
        if (x > X1 - 0.15) continue;
        mats.push(K.M(x, -0.02, z, 0, 0, 0, 1, 1, 1));
      }
      const pitG = K.sdfEllipsoid(wc * 0.66, 0.025, wc * 0.66, 12);
      const im = new THREE.InstancedMesh(pitG, K.mat("crypt_lumen", "soft", { vertexColors: true }), mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m));
      im.receiveShadow = true; im.userData.sid = "crypt"; B.pick.push(im); G.add(im);
    }

    // ---- 後列の立体絨毛（SDF）----
    const villusPts = seq.filter((s) => s[0] === "v").map((s) => ({ x: s[1] }));
    if (!colon) {
      const full = [];
      for (let j = 1; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const x = i * 0.6 + (j % 2 ? 0.6 : 0);
        const z = -j * 0.85;
        if (Math.abs(x) > 1.95) continue;
        full.push(K.M(x, -0.02, z, 0, K.rand() * 3, 0, 1, 0.90 + 0.14 * K.rand(), 1));
      }
      const fg = K.sdfVillus(Hv, wv, site === "duo", false, 20);
      const imF = new THREE.InstancedMesh(fg, K.mat("epi", "wet", { vertexColors: true }), full.length);
      full.forEach((m, i) => imF.setMatrixAt(i, m));
      imF.castShadow = true; imF.receiveShadow = true; imF.userData.sid = "villus"; B.pick.push(imF); G.add(imF);
    }

    // ---- 粘膜下層の中身（ブルンネル腺／リンパ濾胞：SDF）----
    if (site === "duo") {
      const brG = K.sdfEllipsoid(0.17, 0.11, 0.026, 16);
      const mats = [];
      for (let i = 0; i < 9; i++) {
        const cx = X0 + 0.3 + i * 0.47, cy = yMm - mmT - 0.18 - 0.14 * (i % 2);
        mats.push(K.M(cx, cy, 0.008, 0, 0, (i % 3 - 1) * 0.25, 1, 1, 1));
      }
      const im = new THREE.InstancedMesh(brG, K.mat("brunner", "clay", { vertexColors: true }), mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.sid = "brunner_glands"; B.pick.push(im); G.add(im);
    }
    if (site === "ileum") {
      const fl = new THREE.Mesh(K.sdfEllipsoid(0.42, 0.24, 0.028, 20), K.mat("follicle", "clay", { vertexColors: true }));
      fl.position.set(1.55, yMm - 0.2, 0.008); G.add(fl); fl.userData.sid = "peyers_patch"; B.pick.push(fl);
      const gc = new THREE.Mesh(K.sdfEllipsoid(0.20, 0.12, 0.032, 16), K.mat("gc", "clay", { vertexColors: true }));
      gc.position.set(1.60, yMm - 0.17, 0.014); G.add(gc); gc.userData.sid = "peyers_patch"; B.pick.push(gc);
    }

    // ---- 前面断面の細胞配置用ガイド線（左→右）----
    let Pts = [[X0, 0]];
    const pushArc = (cx, cy, r, aS, aE, n) => { for (let i = 0; i <= n; i++) { const a = aS + (aE - aS) * i / n; Pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    seq.forEach(([kk, x]) => {
      if (kk === "c") {
        Pts.push([x - wc - 0.05, 0], [x - wc, -0.05], [x - wc, -(Dc - wc)]);
        pushArc(x, -(Dc - wc), wc, Math.PI, Math.PI * 2, 12);
        Pts.push([x + wc, -0.05], [x + wc + 0.05, 0]);
      } else {
        const yTop = Hv - wv * 0.92;
        Pts.push([x - wv * 1.04, 0], [x - wv * 0.96, yTop * 0.5], [x - wv * 0.88, yTop]);
        pushArc(x, yTop, wv * 0.88, Math.PI, 0, 12);
        Pts.push([x + wv * 0.96, yTop * 0.5], [x + wv * 1.04, 0]);
      }
    });
    Pts.push([X1, 0]);
    Pts = K.resample(Pts, 0.018);
    const basal = K.offsetLine(Pts, -t);

    // ---- 細胞（前面上皮帯の上にSDF楕円体・球を並べる）----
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
      nucMats[type].push(K.M(base[0], base[1], 0.015, 0, 0, ang, nucScale[0], nucScale[1], nucScale[2]));
      if (type === "paneth") for (let g = 0; g < 4; g++) extra.panethGran.push(K.M(p[0] - n[0] * t * (0.25 + 0.1 * (g % 2)) + (g - 1.5) * 0.012 * n[1], p[1] - n[1] * t * (0.25 + 0.1 * (g % 2)) - (g - 1.5) * 0.012 * n[0], 0.018, 0, 0, 0, 0.016, 0.016, 0.014));
      if (type === "goblet") extra.gobletCup.push(K.M(p[0] - n[0] * t * 0.36, p[1] - n[1] * t * 0.36, 0.017, 0, 0, ang, 0.038, 0.06, 0.015));
      if (type === "eec") extra.eecGran.push(K.M(p[0] - n[0] * t * 0.9, p[1] - n[1] * t * 0.9, 0.018, 0, 0, ang, 0.03, 0.016, 0.014));
      if (k % 13 === 6 && y > 0.2) nucMats.iel.push(K.M(p[0] - n[0] * t * 0.95, p[1] - n[1] * t * 0.95, 0.019, 0, 0, ang, 0.02, 0.02, 0.014));
    }
    const sph = K.sdfSphere(1, 14);
    const putInst = (list, tissue, sid) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(sph, K.mat(tissue, "clay", { vertexColors: true }), list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = false; im.receiveShadow = true; im.userData.sid = sid; B.pick.push(im); G.add(im);
    };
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

    // ---- 粘膜固有層の中：毛細血管ループ・乳び管・形質細胞・マクロファージ（すべてSDF）----
    const lpCells = { plasma: [], immune: [] };
    if (!colon) {
      const capGeo = sdfCapLoop(Hv, wv, t);
      const lacGeo = K.sdfCapsule(0.044, Math.max(0.12, Hv * 0.34), 16);
      villusPts.forEach((v) => {
        const capM = new THREE.Mesh(capGeo, K.mat("artery", "gloss", { vertexColors: true }));
        capM.position.set(v.x, 0.02, 0.008); G.add(capM); capM.userData.sid = "capillary"; B.pick.push(capM);
        const lacM = new THREE.Mesh(lacGeo, K.mat("lacteal", "wet", { vertexColors: true }));
        lacM.position.set(v.x, Hv * 0.36, 0.010); G.add(lacM); lacM.userData.sid = "lacteal"; B.pick.push(lacM);
        for (let j = 0; j < 4; j++) {
          const yy = 0.25 + j * (Hv - 0.6) / 4, xx = v.x + (j % 2 ? 1 : -1) * (wv - t - 0.12);
          (j % 2 ? lpCells.plasma : lpCells.immune).push([xx, yy]);
        }
      });
    }
    seq.filter((s) => s[0] === "c").forEach((s, i) => {
      if (i === 0) return;
      const xx = s[1] - (colon ? 0.41 : 0.3);
      lpCells.plasma.push([xx, -Dc * 0.45]); lpCells.immune.push([xx + 0.06, -Dc * 0.78]);
      if (colon) lpCells.plasma.push([xx - 0.05, -Dc * 0.2]);
    });
    const plasG = K.sdfEllipsoid(0.085, 0.065, 0.024, 16);
    const plasNG = K.sdfSphere(0.036, 12);
    const macG = sdfMacrophage();
    const plasMats = [], plasNMats = [], macMats = [];
    lpCells.plasma.forEach((c) => {
      plasMats.push(K.M(c[0], c[1], 0.012, 0, 0, 0, 1, 1, 1));
      plasNMats.push(K.M(c[0] - 0.024, c[1], 0.024, 0, 0, 0, 1, 1, 0.65));
    });
    lpCells.immune.forEach((c, i) => macMats.push(K.M(c[0], c[1], 0.014, 0, 0, i * 1.1, 1, 1, 1)));
    const addInstMesh = (geo, tissue, sid, mats) => {
      if (!mats.length) return;
      const im = new THREE.InstancedMesh(geo, K.mat(tissue, "clay", { vertexColors: true }), mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.sid = sid; B.pick.push(im); G.add(im);
    };
    addInstMesh(plasG, "plasma", "plasma_cell", plasMats);
    addInstMesh(plasNG, "nucleus", "plasma_cell", plasNMats);
    addInstMesh(macG, "immune", "macrophage", macMats);

    // ---- 動き：上皮の入れ替わり（SDF球）／血流（SDF赤血球）----
    const migr = [];
    if (!colon) {
      villusPts.forEach((v) => {
        const cX = v.x - 0.6;
        const path = [[cX + wc + 0.02, -Dc + 0.35], [cX + wc + 0.02, -0.15], [v.x - wv + 0.05, 0.15], [v.x - wv + 0.05, Hv * 0.75], [v.x, Hv - 0.06]];
        migr.push(new K.Path(path.map((p) => [p[0], p[1], 0.04])));
      });
    } else {
      seq.forEach(([kk, x]) => migr.push(new K.Path([[x + wc + 0.02, -Dc + 0.35, 0.04], [x + wc + 0.02, -0.1, 0.04], [x + wc + 0.2, -0.05, 0.04]])));
    }
    B.flow({
      geom: sph, mat: K.mat("stem", "gloss", { emissive: 0x0f5a32, emissiveIntensity: 0.4, vertexColors: true }), n: migr.length * 5, scale: 0.032, spin: false, sid: "cell_migration",
      spawn: (p, i, init) => { p.path = migr[i % migr.length]; p.v = 0.12; p.s = init ? ((Math.floor(i / migr.length) / 5) * p.path.len) : 0; }
    });
    if (!colon) {
      const hC = Hv - t - 0.08, wC = Math.max(0.06, wv - t - 0.075);
      const capPaths = villusPts.map((v) => {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          const y = u < 0.25 ? (u / 0.25) * (hC * 0.65)
            : u > 0.75 ? ((1 - u) / 0.25) * (hC * 0.65)
            : hC * 0.65 + Math.sin(((u - 0.25) / 0.5) * Math.PI) * (hC * 0.35);
          const x = u < 0.25 ? -wC
            : u > 0.75 ? wC
            : -wC * Math.cos(((u - 0.25) / 0.5) * Math.PI);
          pts.push([v.x + x, y + 0.02, 0.035]);
        }
        return new K.Path(pts);
      });
      B.flow({
        geom: K.rbcGeo(), mat: K.matFixed(0xc82220, "gloss"), n: capPaths.length * 8, scale: 0.16,
        spawn: (p, i, init) => { p.path = capPaths[i % capPaths.length]; p.v = 0.35; p.s = init ? K.rand() * p.path.len : 0; }
      });
    }

    // ---- 輪切りなら切れる高さを示す（設計書例外のPlane）----
    if (cut === "trans" && !colon) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6), K.matFixed(0x9fc7e6, "glass", { opacity: 0.35, side: THREE.DoubleSide }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(0, Hv * 0.55, -1.0); pl.renderOrder = 4; G.add(pl); pl.userData.sid = "cut_height"; B.pick.push(pl);
      B.label("cut_height", "輪切りではこの高さで切れる → 絨毛は丸い島に見える", [2.0, Hv * 0.55, 0.2], [120, -40]);
    } else if (cut === "trans" && colon) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6), K.matFixed(0x9fc7e6, "glass", { opacity: 0.35, side: THREE.DoubleSide }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(0, -Dc * 0.5, -1.0); pl.renderOrder = 4; G.add(pl); pl.userData.sid = "cut_height"; B.pick.push(pl);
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

  // ===== L5用 SDF 部品 =====
  function sdfEnterocyte(w, H, Dz) {
    const key = `l5_entero_${w.toFixed(2)}_${H.toFixed(2)}_${Dz.toFixed(2)}`;
    return K.cache(key, () => {
      const box = S.roundBox([0, H * 0.5, -Dz * 0.5], [w * 0.5, H * 0.5, Dz * 0.5], 0.10);
      const f = (x, y, z) => {
        const wob = (S.fbm(x * 3.5 + 1.1, y * 3.5 + 2.3, z * 3.5 + 4.7) - 0.5) * 0.016;
        return S.smax(box(x, y, z) + wob, z, 0.014);
      };
      return S.mesh(f, [-w * 0.5 - 0.06, -0.06, -Dz - 0.06], [w * 0.5 + 0.06, H + 0.06, 0.05], 36, {
        color: K.aoTint(3.4, 0.07), ao: f, aoDist: 0.22, aoMin: 0.58
      });
    });
  }
  function sdfGobletCell(w, H, Dz) {
    const key = `l5_goblet_${w.toFixed(2)}_${H.toFixed(2)}_${Dz.toFixed(2)}`;
    return K.cache(key, () => {
      // 下部は細い柄、上部は杯状に膨らみ、頂上はわずかにくぼんでムチン放出口を作る
      const stem = S.roundBox([0, H * 0.24, -Dz * 0.5], [w * 0.26, H * 0.24, Dz * 0.44], 0.07);
      const cup = S.ellipsoid([0, H * 0.72, -Dz * 0.5], [w * 0.51, H * 0.34, Dz * 0.51]);
      const topCut = S.plane([0, 1, 0], H);
      const botCut = S.plane([0, -1, 0], 0);
      const mouth = S.ellipsoid([0, H + 0.03, -Dz * 0.45], [w * 0.26, 0.12, Dz * 0.26]);
      const f = (x, y, z) => {
        const wob = (S.fbm(x * 3.6 + 5.2, y * 3.6 + 1.4, z * 3.6 + 2.8) - 0.5) * 0.014;
        let d = S.smin(stem(x, y, z), cup(x, y, z), 0.18) + wob;
        d = S.smax(d, topCut(x, y, z), 0.05);
        d = S.smax(d, botCut(x, y, z), 0.03);
        d = S.smax(d, -mouth(x, y, z), 0.04);
        d = S.smax(d, z, 0.014);
        return d;
      };
      return S.mesh(f, [-w * 0.58, -0.06, -Dz - 0.06], [w * 0.58, H + 0.06, 0.05], 38, {
        color: K.aoTint(3.4, 0.07), ao: f, aoDist: 0.22, aoMin: 0.56
      });
    });
  }
  function sdfERStack() {
    return K.cache("l5_er_stack", () => {
      const tubes = [];
      for (let k = 0; k < 3; k++) {
        const yy = k * 0.065;
        const pts = [];
        for (let q = 0; q <= 8; q++) {
          pts.push([-0.28 + q * 0.07, yy + 0.014 * Math.sin(q * 1.6 + k), 0]);
        }
        tubes.push(S.tube(pts, 0.013, 0.008));
      }
      const f = S.union(tubes, 0.006);
      return S.mesh(f, [-0.34, -0.04, -0.04], [0.34, 0.19, 0.04], 34, {
        color: K.aoTint(9, 0.07), ao: f, aoDist: 0.04, aoMin: 0.62
      });
    });
  }
  function sdfMucusGel(w, h, d, seedOff) {
    const key = `l5_muc_${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}_${seedOff}`;
    return K.cache(key, () => {
      const box = S.roundBox([0, 0, 0], [w * 0.5, h * 0.5, d * 0.5], Math.min(0.06, h * 0.22));
      const f = (x, y, z) => {
        const topW = S.smooth(0, h * 0.45, y);
        const wave = (S.fbm(x * 1.6 + seedOff, z * 1.6 + 2.1, 0.5) - 0.5) * 0.07 * topW;
        return box(x, y - wave, z);
      };
      return S.mesh(f, [-w * 0.5 - 0.08, -h * 0.5 - 0.08, -d * 0.5 - 0.08], [w * 0.5 + 0.08, h * 0.5 + 0.10, d * 0.5 + 0.08], 40, {
        color: [1, 1, 1]
      });
    });
  }
  const L5_BASE_CACHE = {};
  function getL5BaseParts(total, Dz) {
    const key = `l5_base_${total.toFixed(2)}_${Dz.toFixed(2)}`;
    if (L5_BASE_CACHE[key]) return L5_BASE_CACHE[key];
    const lpHit = K.cachePeek(key + "_lp");
    const bmHit = K.cachePeek(key + "_bm");
    if (lpHit && bmHit) {
      const res = [
        { key: "lp", tissue: "lp", sid: "lamina_propria", geo: lpHit },
        { key: "bm", tissue: "bm", sid: "basement_membrane", geo: bmHit }
      ];
      L5_BASE_CACHE[key] = res;
      return res;
    }
    const w = total + 0.6, d = Dz + 0.2, hTot = 0.96;
    const box = S.roundBox([0, -hTot * 0.5, -Dz * 0.5], [w * 0.5, hTot * 0.5, d * 0.5], 0.035);
    const f = (x, y, z) => box(x, y, z) + (S.fbm(x * 2.4 + 3, y * 2.4 + 1, z * 2.4 + 2) - 0.5) * 0.010;
    const raw = S.mesh(f, [-w * 0.5 - 0.08, -hTot - 0.08, -Dz * 0.5 - d * 0.5 - 0.08], [w * 0.5 + 0.08, 0.08, -Dz * 0.5 + d * 0.5 + 0.08], 54, {
      color: K.aoTint(2.6, 0.06), ao: f, aoDist: 0.22, aoMin: 0.60, skipInterior: true
    });
    const parts = K.splitByBands(raw, (x, y) => y, [
      { max: -0.055, key: "lp", tissue: "lp", sid: "lamina_propria" },
      { max: Infinity, key: "bm", tissue: "bm", sid: "basement_membrane" }
    ]);
    raw.dispose();
    const res = parts.map((p) => ({
      key: p.key, tissue: p.tissue, sid: p.sid,
      geo: K.cache(key + "_" + p.key, () => p.geo)
    }));
    L5_BASE_CACHE[key] = res;
    return res;
  }

  // ===================== L5（すべてSDF）=====================
  L[4] = function buildL5(sp, site, cut) {
    const B = new K.Builder();
    K.seed(51);
    const colon = site === "colon";
    const G = new THREE.Group(); B.group.add(G); B.space = G;
    const H = 2.3, Dz = 1.3, gap = 0.035;
    const types = colon ? ["entero", "goblet", "entero", "goblet"] : ["entero", "goblet", "entero", "entero"];
    const W = [0.95, 0.85, 0.95, 0.95];
    const total = W.reduce((a, b) => a + b, 0) + gap * 3;
    let x = -total / 2;
    const cells = [];

    // ---- 上皮細胞本体（吸収上皮・杯細胞：SDF）----
    types.forEach((ty, i) => {
      const w = W[i], cx = x + w * 0.5;
      const geo = ty === "goblet" ? sdfGobletCell(w, H, Dz) : sdfEnterocyte(w, H, Dz);
      const m = new THREE.Mesh(geo, K.mat("epi", "wet", { vertexColors: true }));
      m.position.set(cx, 0, 0);
      m.castShadow = true; m.receiveShadow = true;
      G.add(m); m.userData.sid = ty === "goblet" ? "goblet_cell" : "enterocyte"; B.pick.push(m);
      cells.push({ ty, x0: x, w, cx });
      x += w + gap;
    });

    // ---- 基底膜と粘膜固有層（一体SDF＋層分割）----
    for (const p of getL5BaseParts(total, Dz)) {
      const m = new THREE.Mesh(p.geo, K.mat(p.tissue, "soft", { vertexColors: true }));
      m.receiveShadow = true; m.castShadow = true;
      G.add(m); m.userData.sid = p.sid; B.pick.push(m);
    }

    // ---- 毛細血管（SDF管）----
    const capGeo = K.cache(`l5_cap_${total.toFixed(2)}`, () => {
      const pts = [[-total / 2 - 0.3, -0.45, -0.75], [-total * 0.2, -0.43, -0.62], [0, -0.42, -0.55], [total * 0.2, -0.45, -0.66], [total / 2 + 0.3, -0.48, -0.80]];
      const f = S.tube(pts, 0.12, 0.08);
      return S.mesh(f, [-total / 2 - 0.48, -0.66, -0.98], [total / 2 + 0.48, -0.24, -0.36], 44, {
        color: K.aoTint(4, 0.07), ao: f, aoDist: 0.16, aoMin: 0.56
      });
    });
    const cap = new THREE.Mesh(capGeo, K.mat("artery", "gloss", { vertexColors: true }));
    cap.castShadow = true; G.add(cap); cap.userData.sid = "capillary"; B.pick.push(cap);

    // ---- 細胞の中身（前面断面上の3D SDF細胞小器官）----
    const entNucG = K.sdfEllipsoid(0.20, 0.32, 0.052, 20);
    const entNclG = K.sdfSphere(0.052, 12);
    const mitoG = K.sdfEllipsoid(0.088, 0.038, 0.026, 14);
    const erG = sdfERStack();
    const gobNucG = K.sdfEllipsoid(0.13, 0.17, 0.044, 18);
    const granG = K.sdfSphere(0.076, 14);
    const mitoMats = [], granMats = [];

    cells.forEach((c) => {
      if (c.ty === "entero") {
        const nM = new THREE.Mesh(entNucG, K.mat("nucleus", "clay", { vertexColors: true }));
        nM.position.set(c.cx, 0.55, 0.012); G.add(nM); nM.userData.sid = "nucleus"; B.pick.push(nM);
        const nlM = new THREE.Mesh(entNclG, K.mat("plasma", "clay", { vertexColors: true }));
        nlM.position.set(c.cx + 0.05, 0.60, 0.044); G.add(nlM); nlM.userData.sid = "nucleus"; B.pick.push(nlM);
        for (let k = 0; k < 7; k++) {
          const mx = c.cx + (k % 3 - 1) * 0.24 + K.rr(-0.04, 0.04);
          const my = 1.05 + Math.floor(k / 3) * 0.32 + K.rr(-0.05, 0.05);
          mitoMats.push(K.M(mx, my, 0.014, 0, 0, K.rr(-0.6, 0.6), 1, 1, 1));
        }
        const erM = new THREE.Mesh(erG, K.mat("er", "clay", { vertexColors: true }));
        erM.position.set(c.cx, 0.98, 0.014); G.add(erM); erM.userData.sid = "er"; B.pick.push(erM);
      } else {
        const nM = new THREE.Mesh(gobNucG, K.mat("nucleus", "clay", { vertexColors: true }));
        nM.position.set(c.cx, 0.38, 0.012); G.add(nM); nM.userData.sid = "nucleus"; B.pick.push(nM);
        for (let k = 0; k < 16; k++) {
          const ang = k * 2.4, rad = 0.06 + 0.035 * Math.sqrt(k);
          const gx = c.cx + rad * Math.cos(ang) * 1.6, gy = H * 0.72 + rad * Math.sin(ang) * 2.2;
          if (Math.abs(gx - c.cx) > c.w * 0.38 || gy > H - 0.08 || gy < H * 0.42) continue;
          granMats.push(K.M(gx, gy, 0.016, 0, 0, 0, 1, 1, 0.62));
        }
      }
    });
    if (mitoMats.length) {
      const im = new THREE.InstancedMesh(mitoG, K.mat("mito", "clay", { vertexColors: true }), mitoMats.length);
      mitoMats.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.sid = "mitochondria"; B.pick.push(im); G.add(im);
    }
    if (granMats.length) {
      const im = new THREE.InstancedMesh(granG, K.mat("goblet", "gloss", { vertexColors: true }), granMats.length);
      granMats.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.sid = "mucin_granule"; B.pick.push(im); G.add(im);
    }

    // ---- 微絨毛（刷子縁：SDFカプセル）----
    const mvLen = colon ? 0.095 : 0.21;
    const mvG = K.sdfCapsule(0.018, Math.max(0.018, mvLen * 0.5 - 0.018), 10);
    const mv = [];
    cells.forEach((c) => {
      if (c.ty !== "entero") return;
      for (let ix = 0; ix < 12; ix++) for (let iz = 0; iz < 16; iz++) {
        const px = c.x0 + 0.07 + ix * (c.w - 0.14) / 11;
        const pz = -0.06 - iz * (Dz - 0.14) / 15;
        mv.push(K.M(px, H + mvLen * 0.5 - 0.018, pz, 0, 0, 0, 1, 1, 1));
      }
    });
    const mvIm = new THREE.InstancedMesh(mvG, K.mat("brush", "clay", { vertexColors: true }), mv.length);
    mv.forEach((m, i) => mvIm.setMatrixAt(i, m));
    mvIm.castShadow = true; mvIm.receiveShadow = true; mvIm.userData.sid = "brush_border"; B.pick.push(mvIm); G.add(mvIm);

    // ---- タイト結合（細胞のすき間をふさぐ帯：SDF丸角帯）----
    const tjGeo = K.sdfRoundBox(gap + 0.08, 0.11, Dz * 0.96, 0.025, 20);
    for (let i = 0; i < cells.length - 1; i++) {
      const xj = cells[i].x0 + cells[i].w + gap / 2;
      const tj = new THREE.Mesh(tjGeo, K.matFixed(0xe07018, "gloss", { vertexColors: true }));
      tj.position.set(xj, H - 0.12, -Dz / 2); G.add(tj); tj.userData.sid = "tight_junction"; B.pick.push(tj);
    }

    // ---- 粘液層（有機的にうねる半透明SDFゲル）----
    const muc1H = colon ? 0.55 : 0.75;
    const mIn = new THREE.Mesh(sdfMucusGel(total + 0.6, muc1H, Dz + 0.2, 1.3), K.mat(colon ? "mucus_in" : "mucus", "soft", { transparent: true, opacity: colon ? 0.55 : 0.38, depthWrite: false }));
    mIn.position.set(0, H + 0.08 + muc1H / 2, -Dz / 2); mIn.renderOrder = 3; G.add(mIn); mIn.userData.sid = colon ? "mucus_inner" : "mucus_layer"; B.pick.push(mIn);
    let mOutTop = H + 0.08 + muc1H;
    if (colon) {
      const mOut = new THREE.Mesh(sdfMucusGel(total + 0.6, 0.8, Dz + 0.2, 4.7), K.mat("mucus", "soft", { transparent: true, opacity: 0.28, depthWrite: false }));
      mOut.position.set(0, mOutTop + 0.4, -Dz / 2); mOut.renderOrder = 3; G.add(mOut); mOut.userData.sid = "mucus_outer"; B.pick.push(mOut);
      mOutTop += 0.8;
    }

    // ---- 細菌（内腔：SDF桿菌）----
    const bacZone = colon ? [H + 0.08 + muc1H + 0.05, mOutTop + 0.5] : [H + 0.5, mOutTop + 0.55];
    B.flow({
      geom: K.bacGeo(), mat: K.mat("bacteria", "gloss", { vertexColors: true }), n: 26, scale: 1.0, sid: "bacteria",
      spawn: (p, i, init) => {
        const x0 = K.rr(-total / 2, total / 2), y0 = K.rr(bacZone[0], bacZone[1]), z0 = K.rr(-Dz + 0.1, 0.25);
        p.path = new K.Path([[x0, y0, z0], [x0 + K.rr(-0.25, 0.25), y0 + K.rr(-0.08, 0.12), z0 + K.rr(-0.2, 0.2)], [x0 + K.rr(-0.3, 0.3), y0 + K.rr(-0.05, 0.15), z0]]);
        p.v = 0.05; p.s = init ? K.rand() * p.path.len : 0;
      }
    });

    // ---- IgAの経路：形質細胞（SDF）→ pIgR → 輸送小胞（SDFトーラス）→ 分泌型IgA（SDF）----
    const pc = new THREE.Mesh(K.sdfEllipsoid(0.25, 0.19, 0.21, 22), K.mat("plasma", "wet", { vertexColors: true }));
    pc.position.set(-total / 2 + 0.55, -0.5, 0.05); pc.castShadow = true; G.add(pc); pc.userData.sid = "plasma_cell"; B.pick.push(pc);
    const pcN = new THREE.Mesh(K.sdfSphere(0.10, 14), K.mat("nucleus", "clay", { vertexColors: true }));
    pcN.position.set(-total / 2 + 0.45, -0.5, 0.20); G.add(pcN); pcN.userData.sid = "plasma_cell"; B.pick.push(pcN);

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
    // 輸送小胞（SDFトーラス）
    B.flow({
      geom: K.sdfTorus(0.075, 0.013, "z", 20), mat: K.matFixed(0x28b8a0, "gloss", { transparent: true, opacity: 0.82, vertexColors: true }), n: target.length * 4, scale: 1, spin: false, sid: "pigr",
      spawn: (p, i, init) => { p.path = p2[i % p2.length]; p.v = 0.2; p.s = init ? (Math.floor(i / p2.length) / 4) * p.path.len : 0; }
    });
    // 杯細胞の粘液放出（SDF球）
    const gob = cells.filter((c) => c.ty === "goblet");
    B.flow({
      geom: K.sdfSphere(0.05, 12), mat: K.mat("goblet", "gloss", { transparent: true, opacity: 0.85, vertexColors: true }), n: gob.length * 6, scale: 1, spin: false, sid: "mucin_granule",
      spawn: (p, i, init) => { const c = gob[i % gob.length]; p.path = new K.Path([[c.cx + K.rr(-0.15, 0.15), H - 0.25, 0.08], [c.cx + K.rr(-0.25, 0.25), H + 0.35, 0.08], [c.cx + K.rr(-0.5, 0.5), H + muc1H * 0.9, 0.0]]); p.v = 0.18; p.s = init ? K.rand() * p.path.len : 0; }
    });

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
