// 腸管アトラス：L3 腸壁の層（前面＝輪切りの面、側面＝縦切りの面）
(function () {
  const K = window.GutKit;
  const L = (window.GutLevels = window.GutLevels || []);

  L[2] = function buildL3(sp, site, cut) {
    const B = new K.Builder();
    K.seed(31);
    const human = sp === "human";
    const P = K.wallParams(site, sp);
    const R0 = 1.3, rRef = R0 - P.hTop;
    const a0 = THREE.MathUtils.degToRad(208), a1 = THREE.MathUtils.degToRad(332);
    const len = (a1 - a0) * rRef;          // 周方向の長さ（帯の座標）
    const Lz = 1.45;                       // 長軸方向の長さ
    const root = new THREE.Group(); B.group.add(root);
    const SC = 2.25; root.scale.setScalar(SC);
    root.position.set(0, R0 * SC * 0.62, -Lz * SC / 2);
    const add = (obj, sid) => { root.add(obj); if (sid) obj.traverse((o) => { if (o.isMesh) { o.userData.sid = sid; B.pick.push(o); } }); return obj; };

    const mapF = K.mapPolar(R0, rRef, a0);
    const E = K.wallElements(P, len, { peyerCount: P.peyer ? 1 : 0, peyerAt: [0.5] });
    // ---- 層の帯：扇形の筒 ----
    const bandShapes = K.elementsToShapes(E.filter((e) => e.type === "band"), mapF, len, { samples: 160 });
    bandShapes.forEach((s) => {
      const geo = new THREE.ExtrudeGeometry(s.shape, { depth: Lz, bevelEnabled: false, curveSegments: 8 });
      const m = new THREE.Mesh(geo, K.mat(s.tissue, "wet")); m.castShadow = true; m.receiveShadow = true;
      add(m, s.sid);
    });
    // ---- 前面（輪切りの面）の模様 ----
    const decal = (shapes, mtx) => {
      shapes.forEach((s) => {
        const geo = new THREE.ExtrudeGeometry(s.shape, { depth: 0.004 + s.z * 0.0015, bevelEnabled: false, curveSegments: 4 });
        const m = new THREE.Mesh(geo, K.mat(s.tissue, "clay")); m.receiveShadow = true; m.castShadow = false;
        m.applyMatrix4(mtx);
        add(m, s.sid);
      });
    };
    const polyE = E.filter((e) => e.type === "poly");
    decal(K.elementsToShapes(polyE, mapF, len, {}), new THREE.Matrix4().makeTranslation(0, 0, Lz));
    // ---- 側面（縦切りの面）の模様：a1側の切り口 ----
    const Es = K.wallElements(P, Lz, { peyerCount: P.peyer ? 1 : 0, peyerAt: [0.62], fold: P.plicae ? (u) => 0 : undefined });
    const sideShapes = K.elementsToShapes(Es.filter((e) => e.type === "poly"), (u, h) => [Lz - u, R0 - h], Lz, {});
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const mSide = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(c1, s1, 0), new THREE.Vector3(-s1, c1, 0));
    // 形の x'=長軸位置, y'=半径 → 世界の z, 半径方向
    const mSide2 = new THREE.Matrix4().multiplyMatrices(mSide, new THREE.Matrix4());
    decal(sideShapes, mSide2);

    // ---- 絨毛（立体）：前列は半分に切れた指＋前面の模様と一致 ----
    const nearPP = [];
    if (P.peyer) nearPP.push({ u: len * 0.5, z: Lz }, { u: len * 0.5, z: Lz - 0.62 }, { u: len * 0.2, z: Lz - 1.05 });
    const isNearPP = (u, z) => nearPP.some((q) => Math.hypot(u - q.u, (z - q.z) * 1.0) < 0.24);
    if (P.villi) {
      const nV = Math.max(1, Math.round(len / P.vGap));
      const nZ = Math.round(Lz / P.vGap);
      const full = [], half = [];
      for (let i = 0; i < nV; i++) {
        const uu = i / nV * len;
        for (let j = 0; j < nZ; j++) {
          const z = Lz - j * P.vGap;
          const u = uu + (j % 2 ? 0.5 * P.vGap : 0) + (j ? (K.rand() - 0.5) * 0.03 : 0);
          if (u > len - P.vW || u < P.vW) continue;
          if (isNearPP(u, z)) continue;
          const a = a0 + u / rRef, r = rRef + 0.01;
          const Ls = j === 0 ? (0.92 + 0.12 * Math.sin(i * 2.3)) : (0.9 + 0.2 * K.rand());
          const m = K.Mdir([r * Math.cos(a), r * Math.sin(a), z], [-Math.cos(a), -Math.sin(a), 0], P.vLeaf ? [1.25 * 1, Ls, 0.75] : [1, Ls, 1], j === 0 ? 0 : K.rand() * 3);
          (j === 0 ? half : full).push(m);
        }
      }
      const vg = P.vLeaf ? K.finger(P.vL, P.vW / 1.25 * 1.25, 0.2, 14) : K.finger(P.vL, P.vW, 0.2, 14);
      B.inst(vg, "epi", "villus", full, "wet");
      root.add(B.group.children.pop()); // inst は B.group に入るので root へ移す
      const hg = K.finger(P.vL, P.vW, 0.2, 14, Math.PI / 2, Math.PI);
      B.inst(hg, "epi", "villus", half, "wet");
      root.add(B.group.children.pop());
    } else {
      // 結腸：絨毛はなく、陰窩の開口（小さなくぼみ）が並ぶ
      const mats = [];
      const nU = Math.round(len / P.cGap), nZ = Math.round(Lz / P.cGap);
      for (let i = 0; i < nU; i++) for (let j = 1; j < nZ; j++) {
        const u = (i + 0.5 + (j % 2) * 0.5) / nU * len; if (u > len) continue;
        const z = Lz - j * P.cGap;
        const off = E.offFn ? E.offFn(u) : 0;
        const a = a0 + u / rRef, r = R0 - P.hTop - off - 0.002;
        mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), z], [-Math.cos(a), -Math.sin(a), 0], [P.cW * 0.55, 0.006, P.cW * 0.55]));
      }
      B.inst(K.cache("cyl12", () => new THREE.CylinderGeometry(1, 1, 1, 12)), "crypt_lumen", "crypt", mats, "soft");
      root.add(B.group.children.pop());
    }
    // ---- パイエル板（回腸）：ドーム ----
    if (P.peyer) {
      nearPP.forEach((q, k) => {
        const a = a0 + q.u / rRef, r = rRef + 0.02;
        const isFront = q.z >= Lz - 1e-6;
        const geo = K.cache(isFront ? "domeH" : "domeF", () => new THREE.SphereGeometry(1, 22, 12, isFront ? Math.PI : 0, isFront ? Math.PI : Math.PI * 2, 0, Math.PI / 2));
        const m = new THREE.Mesh(geo, K.mat("fae", "wet"));
        m.applyMatrix4(K.Mdir([r * Math.cos(a), r * Math.sin(a), q.z], [-Math.cos(a), -Math.sin(a), 0], [0.17, 0.12, 0.17]));
        m.castShadow = true; m.receiveShadow = true;
        add(m, "peyers_patch");
      });
    }
    // ---- 輪状ひだ（ヒト小腸）：周方向の高まり ----
    if (P.plicae) {
      [Lz - 0.5, Lz - 1.12].forEach((zc) => {
        const hF = 0.2, dz = 0.16;
        const core = K.sectorShape(R0 - P.hMm0 - hF + 0.02, R0 - P.hMm0 + 0.005, a0, a1);
        const shell = K.sectorShape(R0 - P.hTop - hF, R0 - P.hMm0 - hF + 0.025, a0, a1);
        const g1 = K.extrude(core, dz * 0.62, 0.012, 48); g1.translate(0, 0, zc - dz * 0.31);
        const g2 = K.extrude(shell, dz, 0.02, 48); g2.translate(0, 0, zc - dz / 2);
        const m1 = new THREE.Mesh(g1, K.mat("sub", "wet")), m2 = new THREE.Mesh(g2, K.mat("lp", "wet"));
        [m1, m2].forEach((m) => { m.castShadow = true; m.receiveShadow = true; add(m, "plica"); });
        const mats = []; const n = Math.round(len / P.vGap);
        for (let i = 1; i < n; i++) for (const dzz of [-0.05, 0.05]) {
          const a = a0 + (i + (dzz > 0 ? 0.5 : 0)) / n * (a1 - a0), r = R0 - P.hTop - hF + 0.005;
          mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), zc + dzz], [-Math.cos(a), -Math.sin(a), 0], P.vLeaf ? [1.2, 0.8, 0.7] : [1, 0.8, 1], K.rand() * 3));
        }
        B.inst(K.finger(P.vL, P.vW, 0.2, 10), "epi", "plica", mats, "wet"); root.add(B.group.children.pop());
      });
    }
    // ---- 切り方に対応する面の枠 ----
    const frameMat = new THREE.LineBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.95, depthTest: false });
    const frontPts = [], sidePts = [];
    for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40; frontPts.push(new THREE.Vector3((R0 + 0.02) * Math.cos(a), (R0 + 0.02) * Math.sin(a), Lz + 0.01)); }
    for (let i = 40; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 40; frontPts.push(new THREE.Vector3((R0 - P.hMax - 0.03) * Math.cos(a), (R0 - P.hMax - 0.03) * Math.sin(a), Lz + 0.01)); }
    frontPts.push(frontPts[0].clone());
    const sR0 = R0 + 0.02, sR1 = R0 - P.hMax - 0.03, ep = 0.012;
    [[sR0, Lz], [sR0, 0], [sR1, 0], [sR1, Lz], [sR0, Lz]].forEach(([r, z]) => sidePts.push(new THREE.Vector3(r * c1 - s1 * ep, r * s1 + c1 * ep, z)));
    const isFrontCut = cut === "trans";
    const frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints(isFrontCut ? frontPts : sidePts), frameMat);
    frame.renderOrder = 9; root.add(frame);
    let tt = 0; B.onUpdate((t, dt) => { tt += dt; frameMat.opacity = 0.55 + 0.4 * Math.abs(Math.sin(tt * 2)); });

    // ---- ラベル（root の中の座標を B.group の座標へ）----
    const W = (a, r, z) => { const v = new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z); return () => { const w = v.clone(); root.updateMatrix(); w.applyMatrix4(root.matrix); return [w.x, w.y, w.z]; }; };
    const aMid = (a0 + a1) / 2, aL = a0 + 0.18, aR = a1 - 0.25;
    const hR = (h) => R0 - h;
    const fz = Lz + 0.01;
    // 輪切りは前面、それ以外は側面（縦切りの面）にラベルの根元を置く
    const lab = (sid, text, a, r, off) => B.label(sid, text,
      isFrontCut ? W(a < aMid - 0.3 ? a0 + (a1 - a0) * 0.22 + (a - a0) * 0.8 : a, r, fz) : W(a1 - 0.004, r, Lz * (0.1 + 0.8 * Math.min(1, Math.max(0, (a - a0) / (a1 - a0))))),
      isFrontCut ? off : [Math.abs(off[0]) * 0.9, off[1]]);
    lab("serosa", "漿膜", aL - 0.08, hR(0), [-150, 60]);
    lab("longitudinal_muscle", P.taenia ? "外縦筋（結腸ヒモ）" : "外縦筋", P.taenia ? a0 + (a1 - a0) * 0.33 : aL, hR(P.serosa + P.long * 0.5), [-170, 25]);
    lab("myenteric_plexus", "筋層間神経叢（アウエルバッハ）", aL + 0.12, hR(P.serosa + P.long), [-190, -5]);
    lab("circular_muscle", "内輪筋", aL + 0.05, hR(P.serosa + P.long + P.circ * 0.5), [-170, -35]);
    lab("submucosa", "粘膜下層", aL + 0.15, hR(P.hSub0 + P.sub * 0.5), [-170, -70]);
    lab("submucosal_plexus", "粘膜下神経叢（マイスナー）", a0 + 0.2 / rRef * 0 + 0.2, hR(P.hMm0 - 0.03), [-190, -100]);
    lab("muscularis_mucosae", "粘膜筋板", aL + 0.28, hR(P.hMuc0), [-170, -130]);
    lab("lamina_propria", "粘膜固有層", aL + 0.38, hR(P.hMuc0 + P.muc * 0.4), [-150, -165]);
    lab("crypt", P.villi ? "陰窩（リーベルキューン腺）" : "陰窩（杯細胞が多い）", aMid - 0.1, hR(P.hTop - P.cD * 0.5), [-60, -190]);
    if (P.villi) lab("villus", "絨毛", aMid + 0.15, hR(P.hTop + P.vL * 0.8), [40, -170]);
    lab("vessels", "血管（動脈・静脈）", aR - 0.05, hR(P.hSub0 + P.sub * 0.5), [170, -40]);
    if (P.brunner) lab("brunner_glands", "ブルンネル腺（粘膜下層の粘液腺）", aR - 0.2, hR(P.hSub0 + P.sub * 0.6), [170, 30]);
    if (P.peyer) lab("peyers_patch", "パイエル板（リンパ濾胞とドーム）", aMid, hR(P.hTop + 0.12), [160, -150]);
    if (P.plicae) B.label("plica", "輪状ひだ（ケルクリングひだ）", W(aMid - 0.2, hR(P.hTop + 0.25), Lz - 0.5), [-40, -150]);
    B.label("face_view", isFrontCut ? "輪切りで見える面（前面）" : cut === "roll" ? "スイスロールで見える面（縦の向き）" : cut === "biopsy" ? "生検で見える面（粘膜に垂直）" : "縦切りで見える面（側面）",
      isFrontCut ? W(a1 - 0.05, hR(0), fz) : W(a1, hR(P.hSub0), Lz * 0.45), isFrontCut ? [150, 90] : [150, 60]);

    const structures = ["villus", "crypt", "epithelium", "lamina_propria", "muscularis_mucosae", "submucosa", "submucosal_plexus", "circular_muscle", "myenteric_plexus", "longitudinal_muscle", "serosa", "vessels"]
      .concat(P.brunner ? ["brunner_glands"] : []).concat(P.peyer ? ["peyers_patch"] : []).concat(P.plicae ? ["plica"] : []).concat(P.taenia ? ["taenia_coli"] : []).concat(["face_view"])
      .filter((s) => P.villi || s !== "villus");
    return {
      B, cam: { target: [0, -0.35, 0.3], dist: 15.5, min: 9.5, max: 20, yaw: isFrontCut ? 0.62 : 1.2, pitch: isFrontCut ? 0.42 : 0.82 },
      structures, floorY: -1.75,
      zoomSpot: (() => { const a = aMid; const v = new THREE.Vector3((rRef + 0.05) * Math.cos(a), (rRef + 0.05) * Math.sin(a), Lz); root.updateMatrix(); v.applyMatrix4(root.matrix); return [v.x, v.y, v.z]; })(),
      zoomRingScale: 1.4
    };
  };
})();
