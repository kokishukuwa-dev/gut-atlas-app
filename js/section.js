// 腸管アトラス：腸壁の層の断面（2D）を作る。
// 壁を「帯の座標」(u=周・長さ方向, h=漿膜からの高さ、内腔側が+) で一度だけ定義し、
// 輪切り（極座標）・縦切り（直線）・スイスロール（渦巻き）・生検（短い直線）へ写して使う。
(function () {
  const K = window.GutKit;

  // 部位×種ごとの寸法（模式。相対的な厚みの違いを見せるための値）
  K.wallParams = function (site, sp) {
    const human = sp === "human";
    const P = {
      site, sp,
      serosa: 0.025, long: 0.07, circ: 0.13, sub: 0.12, mm: 0.025, muc: 0.17, epi: 0.028,
      villi: true, vL: 0.42, vW: 0.055, vGap: 0.17, vLeaf: false,
      cW: 0.042, cD: 0.15, cLumen: 0.012, cGap: 0.17,
      brunner: false, peyer: false, plicae: false, taenia: false, goblets: 0.18
    };
    if (site === "duo") { P.vL = human ? 0.34 : 0.42; P.vW = human ? 0.085 : 0.07; P.vLeaf = true; P.brunner = true; P.sub = 0.2; P.plicae = human; }
    if (site === "ileum") { P.vL = human ? 0.3 : 0.3; P.vW = 0.05; P.peyer = true; P.plicae = human; P.goblets = 0.25; }
    if (site === "colon") {
      P.villi = false; P.muc = human ? 0.3 : 0.24; P.cD = P.muc - 0.03; P.cW = 0.036; P.cGap = 0.085; P.cLumen = 0.01;
      P.sub = 0.09; P.taenia = human; P.goblets = 0.5;
    }
    if (human) { P.circ *= 1.15; P.sub *= 1.1; }
    P.hSub0 = P.serosa + P.long + P.circ;
    P.hMm0 = P.hSub0 + P.sub;
    P.hMuc0 = P.hMm0 + P.mm;
    P.hTop = P.hMuc0 + P.muc; // 陰窩の帯の上面＝表面上皮の上面（絨毛の根元）
    P.hMax = P.hTop + (P.villi ? P.vL : 0);
    return P;
  };

  // 指（絨毛）の輪郭点：根元中心(0,0)から+hへ、半幅w・高さL
  function fingerOutline(L, w, n) {
    const prof = K.fingerProfile(L, w, 0.22);
    const right = prof.slice(1).map((v) => [v.x, Math.max(0, v.y)]);
    const left = right.slice().reverse().map((p) => [-p[0], p[1]]);
    return right.concat(left.slice(1));
  }
  // U字の陰窩：上端 h=0 から下へ深さ D、半幅 W
  function uOutline(D, W, n) {
    const pts = [[W, 0]];
    const m = n || 8;
    pts.push([W, -(D - W)]);
    for (let i = 1; i < m; i++) { const a = i / m * Math.PI; pts.push([W * Math.cos(a), -(D - W) - W * Math.sin(a)]); }
    pts.push([-W, -(D - W)]);
    pts.push([-W, 0]);
    return pts;
  }

  // 帯の座標で要素を並べる。len: 帯の長さ、opt.fold(u): ひだの高さ、opt.period: 輪切りなら周期的に並べる
  K.wallElements = function (P, len, opt) {
    opt = opt || {};
    const fold = opt.fold || (() => 0);
    const E = [];
    const band = (tissue, h0, h1, sid) => E.push({ type: "band", tissue, h0, h1, sid });
    const F = (h) => (u) => h + fold(u);
    band("serosa", () => 0, () => P.serosa, "serosa");
    if (P.taenia) {
      // ヒト結腸：外縦筋が3本の結腸ヒモに集まる
      const T = (u) => { const ph = ((u / len) * 3) % 1; const d = Math.min(ph, 1 - ph); return d < 0.07 ? P.long * 2.6 : P.long * 0.35; };
      band("long", () => P.serosa, (u) => P.serosa + T(u), "longitudinal_muscle");
      band("circ", (u) => P.serosa + T(u), (u) => P.serosa + T(u) + P.circ, "circular_muscle");
      const off = (u) => T(u) - P.long;
      band("sub", (u) => P.hSub0 + off(u), (u) => P.hMm0 + off(u), "submucosa");
      band("mm", (u) => P.hMm0 + off(u), (u) => P.hMuc0 + off(u), "muscularis_mucosae");
      band("lp", (u) => P.hMuc0 + off(u), (u) => P.hTop + off(u), "lamina_propria");
      band("epi", (u) => P.hTop + off(u) - P.epi, (u) => P.hTop + off(u), "epithelium");
      E.offFn = off;
    } else {
      band("long", () => P.serosa, () => P.serosa + P.long, "longitudinal_muscle");
      band("circ", () => P.serosa + P.long, () => P.hSub0, "circular_muscle");
      band("sub", () => P.hSub0, F(P.hMm0), "submucosa");
      band("mm", F(P.hMm0), F(P.hMuc0), "muscularis_mucosae");
      band("lp", F(P.hMuc0), F(P.hTop), "lamina_propria");
      band("epi", F(P.hTop - P.epi), F(P.hTop), "epithelium");
      E.offFn = fold;
    }
    const off = E.offFn;
    // 神経叢（筋層間＝アウエルバッハ、粘膜下＝マイスナー）と血管
    const nAu = Math.max(3, Math.round(len / 0.55));
    for (let i = 0; i < nAu; i++) {
      const u = (i + 0.5) / nAu * len;
      const hAu = P.taenia ? P.serosa + (P.long * 0.35) : P.serosa + P.long;
      E.push({ type: "poly", tissue: "plexus", sid: "myenteric_plexus", pts: K.ellipsePts(u, hAu + (P.taenia ? 0.0 : 0), 0.05, 0.022, 12) });
    }
    const nMe = Math.max(2, Math.round(len / 0.8));
    for (let i = 0; i < nMe; i++) {
      const u = (i + 0.2) / nMe * len;
      E.push({ type: "poly", tissue: "plexus", sid: "submucosal_plexus", pts: K.ellipsePts(u, P.hMm0 - 0.03 + off(u), 0.026, 0.016, 10) });
      E.push({ type: "poly", tissue: "artery", sid: "vessels", pts: K.ellipsePts(u + 0.18, P.hSub0 + P.sub * 0.45 + off(u + 0.18), 0.028, 0.024, 12) });
      E.push({ type: "poly", tissue: "vein", sid: "vessels", pts: K.ellipsePts(u + 0.27, P.hSub0 + P.sub * 0.5 + off(u + 0.27), 0.036, 0.026, 12) });
    }
    // ブルンネル腺（十二指腸の粘膜下層の粘液腺）
    if (P.brunner) {
      K.seed(71);
      const n = Math.round(len / 0.1);
      for (let i = 0; i < n; i++) {
        const u = (i + K.rand() * 0.6) / n * len;
        const h = P.hSub0 + P.sub * (0.3 + 0.5 * K.rand()) + off(u);
        E.push({ type: "poly", tissue: "brunner", sid: "brunner_glands", pts: K.ellipsePts(u, h, 0.034 + 0.012 * K.rand(), 0.024, 10, K.rand() * 3) });
      }
    }
    // パイエル板（回腸）：リンパ濾胞がドーム状に盛り上がり、その上には絨毛がない
    const pp = [];
    if (P.peyer && opt.peyer !== false) {
      const nF = opt.peyerCount || 1;
      for (let k = 0; k < nF; k++) {
        const uc = len * (opt.peyerAt ? opt.peyerAt[k] : (k + 0.5) / nF);
        pp.push(uc);
        const r = 0.13;
        const hc = P.hMuc0 + 0.03 + off(uc);
        E.push({ type: "poly", tissue: "follicle", sid: "peyers_patch", pts: K.ellipsePts(uc, hc, r * 1.15, r, 22) });
        E.push({ type: "poly", tissue: "gc", sid: "peyers_patch", pts: K.ellipsePts(uc, hc + 0.01, r * 0.55, r * 0.5, 18) });
        // ドーム（濾胞関連上皮 FAE）
        const dome = [];
        for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; dome.push([uc + Math.cos(a) * r * 1.35, P.hTop - 0.01 + off(uc) + Math.sin(a) * r * 0.9]); }
        E.push({ type: "poly", tissue: "fae", sid: "peyers_patch", pts: dome });
      }
    }
    const nearPP = (u) => pp.some((c) => Math.abs(u - c) < 0.23);
    // 陰窩
    const nC = Math.max(1, Math.round(len / P.cGap));
    for (let i = 0; i < nC; i++) {
      const u = (i + 0.5) / nC * len;
      if (nearPP(u)) continue;
      const top = P.hTop + off(u);
      const o = uOutline(P.cD, P.cW, 8).map((p) => [u + p[0], top + p[1]]);
      const lum = uOutline(P.cD - P.cW * 0.6, P.cLumen, 6).map((p) => [u + p[0], top + 0.002 + p[1]]);
      E.push({ type: "poly", tissue: "epi", sid: "crypt", pts: o, holes: [lum] });
      if (P.site !== "colon") {
        // 陰窩の底のパネート細胞（赤い顆粒）
        E.push({ type: "poly", tissue: "paneth", sid: "crypt", pts: K.ellipsePts(u, top - P.cD + P.cW * 0.55, P.cW * 0.75, P.cW * 0.45, 10) });
      } else {
        E.push({ type: "poly", tissue: "goblet", sid: "goblet_cell", pts: K.ellipsePts(u - P.cW * 0.55, top - P.cD * 0.4, P.cW * 0.32, P.cW * 0.7, 8) });
        E.push({ type: "poly", tissue: "goblet", sid: "goblet_cell", pts: K.ellipsePts(u + P.cW * 0.55, top - P.cD * 0.65, P.cW * 0.32, P.cW * 0.7, 8) });
      }
    }
    // 絨毛（上皮の縁＋粘膜固有層の芯）
    if (P.villi) {
      const nV = Math.max(1, Math.round(len / P.vGap));
      for (let i = 0; i < nV; i++) {
        const u = i / nV * len + (opt.vPhase || 0) * P.vGap;
        if (nearPP(u)) continue;
        const base = P.hTop - 0.01 + off(u);
        const L = P.vL * (0.92 + 0.12 * Math.sin(i * 2.3)), w = P.vW;
        const outer = fingerOutline(L, w).map((p) => [u + p[0], base + p[1]]);
        const core = fingerOutline(L - P.epi * 1.2, w - P.epi).map((p) => [u + p[0], base + p[1]]);
        E.push({ type: "poly", tissue: "epi", sid: "villus", pts: outer, holes: [core] });
        E.push({ type: "poly", tissue: "lp", sid: "villus", pts: core, z: 0.5 });
        E.push({ type: "poly", tissue: "lacteal", sid: "villus", pts: fingerOutline(L * 0.62, w * 0.18).map((p) => [u + p[0], base + 0.03 + p[1]]), z: 1 });
        // 杯細胞（絨毛の上皮に散らばる）
        for (let g = 0; g < 2; g++) {
          const side = g ? 1 : -1, hh = L * (0.3 + 0.35 * ((i + g) % 3) / 2);
          E.push({ type: "poly", tissue: "goblet", sid: "goblet_cell", pts: K.ellipsePts(u + side * (w - P.epi * 0.55), base + hh, P.epi * 0.42, P.epi * 1.1, 8), z: 1 });
        }
      }
    }
    return E;
  };

  // ===== 写し方 =====
  // 極座標：u→角度、h→半径（R0から内腔へ）。rRef: 絨毛の根元で長さが保たれる半径
  K.mapPolar = (R0, rRef, a0) => (u, h) => { const th = (a0 || 0) + u / rRef; const r = R0 - h; return [r * Math.cos(th), r * Math.sin(th)]; };
  K.mapLinear = (flip) => (u, h) => [u, flip ? -h : h];
  // 渦巻き：中心から外へ。pitch: 1周で増える半径
  K.mapSpiral = (rho0, pitch, len, hMax) => {
    const pts = []; const cum = [0];
    const stepA = 0.02;
    let a = 0;
    const R = (a) => rho0 + pitch * a / (Math.PI * 2);
    pts.push([R(0), 0]);
    while (cum[cum.length - 1] < len + 0.5) {
      a += stepA; const r = R(a);
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
      const p = pts[pts.length - 2], q = pts[pts.length - 1];
      cum.push(cum[cum.length - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
    }
    return (u, h) => {
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < u) lo = m; else hi = m; }
      const t = (u - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
      const p = pts[lo], q = pts[hi];
      const x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
      let tx = q[0] - p[0], ty = q[1] - p[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      // 外向きの法線（進行方向の右側）へ h だけずらす：漿膜が内、粘膜が外を向く
      return [x + ty * h, y - tx * h];
    };
  };

  // 要素を写して Shape にする。full: 輪切りで1周つながる帯は穴あきの輪にする
  K.elementsToShapes = (E, map, len, opt) => {
    opt = opt || {};
    const N = opt.samples || Math.max(80, Math.round(len / 0.012));
    const out = [];
    const densify = (pts) => {
      const d = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.max(1, Math.ceil(L / 0.015));
        for (let j = 0; j < k; j++) d.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
      }
      return d;
    };
    for (const e of E) {
      if (e.type === "band") {
        const top = [], bot = [];
        for (let i = 0; i <= N; i++) {
          const u = i / N * len;
          bot.push(map(u, e.h0(u))); top.push(map(u, e.h1(u)));
        }
        let shape;
        if (opt.full) {
          // 輪：外周（h0側, 半径大）を外枠、内周（h1側）を穴に
          bot.pop(); top.pop();
          const outer = bot.slice(); const inner = top.slice();
          if (area(outer) < 0) outer.reverse();
          if (area(inner) > 0) inner.reverse();
          shape = K.polyShape(outer, [inner]);
        } else {
          const ring = bot.concat(top.reverse());
          if (area(ring) < 0) ring.reverse();
          shape = K.polyShape(ring);
        }
        out.push({ tissue: e.tissue, sid: e.sid, shape, z: 0 });
      } else {
        let pts = densify(e.pts).map((p) => map(p[0], p[1]));
        if (area(pts) < 0) pts.reverse();
        const holes = (e.holes || []).map((h) => { let q = densify(h).map((p) => map(p[0], p[1])); if (area(q) > 0) q.reverse(); return q; });
        out.push({ tissue: e.tissue, sid: e.sid, shape: K.polyShape(pts, holes), z: 1 + (e.z || 0) });
      }
    }
    return out;
  };
  function area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; }

  // Shape の一覧を薄い板（切片）にして Group に入れる。depth: 厚み、dz: 重なり順のずらし
  K.shapesToGroup = (B, shapes, depth, dz) => {
    const g = new THREE.Group();
    for (const s of shapes) {
      const geo = new THREE.ExtrudeGeometry(s.shape, { depth: depth + s.z * (dz || 0.002), bevelEnabled: false, curveSegments: 6 });
      const m = new THREE.Mesh(geo, K.mat(s.tissue, "clay"));
      m.castShadow = true; m.receiveShadow = true;
      m.userData.sid = s.sid;
      g.add(m);
      if (s.sid) B.pick.push(m);
    }
    return g;
  };
})();
