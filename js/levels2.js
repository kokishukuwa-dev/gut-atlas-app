// 腸管アトラス：L3 腸壁の層（前面＝輪切りの面、側面＝縦切りの面・すべてSDF）
(function () {
  const K = window.GutKit, S = K.S;
  const L = (window.GutLevels = window.GutLevels || []);

  // 輪状ひだ（ヒト小腸）の高さ分布
  function plicaH(P, Lz, z) {
    if (!P.plicae) return 0;
    const d1 = (z - (Lz - 0.50)) / 0.135;
    const d2 = (z - (Lz - 1.12)) / 0.135;
    return 0.19 * (Math.exp(-d1 * d1) + Math.exp(-d2 * d2));
  }
  // 結腸ヒモ（ヒト結腸）：a = a0 + 0.33*(a1-a0) 付近に外縦筋が厚く集まる
  function l3TaeniaLong(P, a, a0, a1) {
    if (!P.taenia) return P.long;
    const u = (a - a0) / (a1 - a0);
    const d = (u - 0.33) / 0.085;
    return P.long * (0.42 + 2.15 * Math.exp(-d * d));
  }
  function l3TaeniaBump(P, a, a0, a1) {
    if (!P.taenia) return 0;
    const u = (a - a0) / (a1 - a0);
    const d = (u - 0.33) / 0.085;
    return 0.036 * Math.exp(-d * d);
  }
  // 局所的な外縦筋厚 lT と輪状ひだ高 fold を考慮した連続層座標 0..7
  function l3LayerCoord(P, h, lT, fold) {
    const h1 = P.serosa;
    const h2 = h1 + lT;
    const h3 = h2 + P.circ;
    const h4 = h3 + P.sub + fold;
    const h5 = h4 + P.mm;
    const h6 = h5 + Math.max(0.01, P.muc - P.epi);
    const h7 = h5 + P.muc;
    if (h < h1) return h / (h1 || 1e-4);
    if (h < h2) return 1 + (h - h1) / (lT || 1e-4);
    if (h < h3) return 2 + (h - h2) / (P.circ || 1e-4);
    if (h < h4) return 3 + (h - h3) / ((P.sub + fold) || 1e-4);
    if (h < h5) return 4 + (h - h4) / (P.mm || 1e-4);
    if (h < h6) return 5 + (h - h5) / ((h6 - h5) || 1e-4);
    return 6 + (h - h6) / ((h7 - h6) || 1e-4);
  }

  const L3_WALL_CACHE = {};
  function getL3WallParts(sp, site) {
    const cKey = `${sp}_${site}`;
    if (L3_WALL_CACHE[cKey]) return L3_WALL_CACHE[cKey];
    const bands = K.WALL_BANDS("serosa");
    const prefix = `l3_wall_${sp}_${site}`;
    let allHit = true;
    const cached = [];
    for (const b of bands) {
      const g = K.cachePeek(prefix + "_" + b.key);
      if (g) cached.push({ key: b.key, tissue: b.tissue, sid: b.sid, geo: g });
      else { allHit = false; break; }
    }
    if (allHit && cached.length) {
      L3_WALL_CACHE[cKey] = cached;
      return cached;
    }

    const P = K.wallParams(site, sp);
    const R0 = 1.3, Lz = 1.45;
    const a0 = THREE.MathUtils.degToRad(208), a1 = THREE.MathUtils.degToRad(332);
    const n0x = Math.sin(a0), n0y = -Math.cos(a0);
    const n1x = -Math.sin(a1), n1y = Math.cos(a1);

    const f = (x, y, z) => {
      const r = Math.hypot(x, y);
      let a = Math.atan2(y, x);
      if (a < 0) a += Math.PI * 2;
      const lT = l3TaeniaLong(P, a, a0, a1);
      const bump = l3TaeniaBump(P, a, a0, a1);
      const off = lT - P.long;
      const fold = plicaH(P, Lz, z);
      const wob = (S.fbm(x * 3.0 + 1.7, y * 3.0 + 4.1, z * 3.0 + 2.3) - 0.5) * 0.008;
      const rOut = R0 + bump + wob;
      const rIn = R0 - (P.hTop + off + fold) + (P.villi ? 0 : 0.008 * Math.sin(a * 36) * Math.sin(z * 28));
      const dR = Math.max(r - rOut, rIn - r);
      const dZ = Math.abs(z - Lz * 0.5) - Lz * 0.5;
      const dAng = Math.max(x * n0x + y * n0y, x * n1x + y * n1y);
      return S.smax(S.smax(dR, dZ, 0.014), dAng, 0.014);
    };

    const rMax = R0 + 0.08;
    const bmin = [-rMax * Math.cos(Math.PI - a0) - 0.08, -rMax - 0.06, -0.06];
    const bmax = [rMax * Math.cos(a1 - Math.PI * 2) + 0.08, -0.10, Lz + 0.06];
    const raw = S.mesh(f, bmin, bmax, 92, {
      color: K.aoTint(3.2, 0.08), ao: f, aoDist: 0.22, aoMin: 0.54, skipInterior: true
    });
    const parts = K.splitByBands(raw, (x, y, z) => {
      let a = Math.atan2(y, x);
      if (a < 0) a += Math.PI * 2;
      const r = Math.hypot(x, y);
      const lT = l3TaeniaLong(P, a, a0, a1);
      const bump = l3TaeniaBump(P, a, a0, a1);
      const fold = plicaH(P, Lz, z);
      return l3LayerCoord(P, R0 + bump - r, lT, fold);
    }, bands);
    raw.dispose();
    const res = parts.map((p) => ({
      key: p.key, tissue: p.tissue, sid: p.sid,
      geo: K.cache(prefix + "_" + p.key, () => p.geo)
    }));
    L3_WALL_CACHE[cKey] = res;
    return res;
  }

  L[2] = function buildL3(sp, site, cut) {
    const B = new K.Builder();
    K.seed(31);
    const P = K.wallParams(site, sp);
    const R0 = 1.3, rRef = R0 - P.hTop;
    const a0 = THREE.MathUtils.degToRad(208), a1 = THREE.MathUtils.degToRad(332);
    const len = (a1 - a0) * rRef;
    const Lz = 1.45;
    const root = new THREE.Group(); B.group.add(root);
    const SC = 2.25; root.scale.setScalar(SC);
    root.position.set(0, R0 * SC * 0.62, -Lz * SC / 2);
    const add = (obj, sid) => { root.add(obj); if (sid) obj.traverse((o) => { if (o.isMesh) { o.userData.sid = sid; B.pick.push(o); } }); return obj; };

    // ---- 腸壁の7層（一体SDF＋層境界で厳密分割）----
    const wallParts = getL3WallParts(sp, site);
    for (const p of wallParts) {
      const m = new THREE.Mesh(p.geo, K.mat(p.tissue, "wet", { vertexColors: true }));
      m.castShadow = true; m.receiveShadow = true;
      add(m, p.sid);
    }

    // 任意の位置 (a, h, z) の局所オフセット（結腸ヒモ・輪状ひだ）
    const offAt = (a) => l3TaeniaLong(P, a, a0, a1) - P.long;
    const rAt = (a, h, z) => R0 + l3TaeniaBump(P, a, a0, a1) - h - (h > P.hSub0 ? plicaH(P, Lz, z) : 0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const sideOut = [-s1, c1, 0]; // a1側の外向き法線

    // 断面上（前面 z=Lz または側面 a=a1）に小さなSDF構造を配置する行列
    const matFront = (a, h, dz, sc) => {
      const r = rAt(a, h, Lz);
      return K.Mdir([r * Math.cos(a), r * Math.sin(a), Lz + (dz || 0.008)], [-Math.cos(a), -Math.sin(a), 0], sc || 1);
    };
    const matSide = (z, h, dn, sc) => {
      const r = rAt(a1, h, z);
      const off = dn || 0.008;
      // +y が内腔側 (-c1, -s1, 0)、+z が側面法線 (-s1, c1, 0) に向く基底
      const xAx = new THREE.Vector3(0, 0, -1);
      const yAx = new THREE.Vector3(-c1, -s1, 0);
      const zAx = new THREE.Vector3(-s1, c1, 0);
      const basis = new THREE.Matrix4().makeBasis(xAx, yAx, zAx);
      const s = Array.isArray(sc) ? sc : [sc || 1, sc || 1, sc || 1];
      basis.scale(new THREE.Vector3(s[0], s[1], s[2]));
      basis.setPosition(r * c1 + sideOut[0] * off, r * s1 + sideOut[1] * off, z);
      return basis;
    };
    const putInst = (geo, tissue, sid, mats, kind) => {
      if (!mats.length) return;
      const im = new THREE.InstancedMesh(geo, K.mat(tissue, kind || "clay", { vertexColors: true }), mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = kind === "wet"; im.receiveShadow = true;
      add(im, sid);
    };

    // ---- 神経叢（アウエルバッハ・マイスナー）と血管（動脈・静脈）----
    const auMats = [], meMats = [], artMats = [], veinMats = [];
    const nAuF = 5;
    for (let i = 0; i < nAuF; i++) {
      const a = a0 + (i + 0.5) / nAuF * (a1 - a0);
      auMats.push(matFront(a, P.serosa + l3TaeniaLong(P, a, a0, a1), 0.007, 1));
    }
    for (let i = 0; i < 4; i++) {
      const z = (i + 0.5) / 4 * Lz;
      auMats.push(matSide(z, P.serosa + l3TaeniaLong(P, a1, a0, a1), 0.007, 1));
    }
    const nMeF = 4;
    for (let i = 0; i < nMeF; i++) {
      const a = a0 + (i + 0.25) / nMeF * (a1 - a0);
      const o = offAt(a);
      meMats.push(matFront(a, P.hMm0 - 0.025 + o, 0.007, 1));
      const aV = a0 + (i + 0.52) / nMeF * (a1 - a0);
      const oV = offAt(aV);
      artMats.push(matFront(aV, P.hSub0 + P.sub * 0.44 + oV, 0.008, 1));
      veinMats.push(matFront(aV + 0.075, P.hSub0 + P.sub * 0.52 + oV, 0.008, 1));
    }
    for (let i = 0; i < 3; i++) {
      const z = (i + 0.25) / 3 * Lz;
      const o = offAt(a1);
      meMats.push(matSide(z, P.hMm0 - 0.025 + o, 0.007, 1));
      const zV = (i + 0.58) / 3 * Lz;
      artMats.push(matSide(zV, P.hSub0 + P.sub * 0.44 + o, 0.008, 1));
      veinMats.push(matSide(zV + 0.10, P.hSub0 + P.sub * 0.52 + o, 0.008, 1));
    }
    putInst(K.sdfEllipsoid(0.048, 0.021, 0.018, 14), "plexus", "myenteric_plexus", auMats, "clay");
    putInst(K.sdfEllipsoid(0.028, 0.017, 0.016, 12), "plexus", "submucosal_plexus", meMats, "clay");
    putInst(K.sdfEllipsoid(0.028, 0.024, 0.018, 14), "artery", "vessels", artMats, "gloss");
    putInst(K.sdfEllipsoid(0.036, 0.026, 0.018, 14), "vein", "vessels", veinMats, "gloss");

    // ---- ブルンネル腺（十二指腸の粘膜下層）----
    if (P.brunner) {
      const brMats = [];
      for (let i = 0; i < 16; i++) {
        const a = a0 + (i + 0.4 + K.rand() * 0.3) / 16 * (a1 - a0);
        const h = P.hSub0 + P.sub * (0.28 + 0.48 * K.rand());
        brMats.push(matFront(a, h, 0.007, [0.9 + 0.25 * K.rand(), 1, 1]));
      }
      for (let i = 0; i < 11; i++) {
        const z = (i + 0.4 + K.rand() * 0.3) / 11 * Lz;
        const h = P.hSub0 + P.sub * (0.28 + 0.48 * K.rand());
        brMats.push(matSide(z, h, 0.007, [0.9 + 0.25 * K.rand(), 1, 1]));
      }
      putInst(K.sdfEllipsoid(0.038, 0.024, 0.016, 12), "brunner", "brunner_glands", brMats, "clay");
    }

    // ---- パイエル板（回腸）：リンパ濾胞・胚中心・ドーム（すべてSDF）----
    const nearPP = [];
    if (P.peyer) nearPP.push({ u: len * 0.5, z: Lz }, { u: len * 0.99, z: Lz - 0.62 }, { u: len * 0.22, z: Lz - 1.02 });
    const isNearPP = (u, z) => nearPP.some((q) => Math.hypot(u - q.u, z - q.z) < 0.25);
    if (P.peyer) {
      const domeF = K.sdfDome(0.165, 0.115, 0.165, false, 20);
      const domeH = K.sdfDome(0.165, 0.115, 0.165, true, 20);
      const folG = K.sdfEllipsoid(0.145, 0.125, 0.024, 18);
      const gcG = K.sdfEllipsoid(0.072, 0.062, 0.028, 16);
      // 前面・内部・側面のパイエル板ドーム
      nearPP.forEach((q, idx) => {
        const a = a0 + q.u / rRef;
        const r = rAt(a, P.hTop, q.z) + 0.015;
        const isFront = q.z >= Lz - 1e-4;
        const isSide = q.u >= len * 0.95;
        const m = new THREE.Mesh(isFront ? domeH : domeF, K.mat("fae", "wet", { vertexColors: true }));
        if (isSide) {
          m.applyMatrix4(matSide(q.z, P.hTop - 0.01, -0.02, [0.85, 0.95, 0.65]));
        } else {
          m.applyMatrix4(K.Mdir([r * Math.cos(a), r * Math.sin(a), q.z], [-Math.cos(a), -Math.sin(a), 0], 1));
        }
        m.castShadow = true; m.receiveShadow = true;
        add(m, "peyers_patch");
        if (isFront) {
          const fl = new THREE.Mesh(folG, K.mat("follicle", "clay", { vertexColors: true }));
          fl.applyMatrix4(matFront(a, P.hMuc0 + 0.04, 0.009, 1)); add(fl, "peyers_patch");
          const gc = new THREE.Mesh(gcG, K.mat("gc", "clay", { vertexColors: true }));
          gc.applyMatrix4(matFront(a, P.hMuc0 + 0.05, 0.012, 1)); add(gc, "peyers_patch");
        } else if (isSide) {
          const fl = new THREE.Mesh(folG, K.mat("follicle", "clay", { vertexColors: true }));
          fl.applyMatrix4(matSide(q.z, P.hMuc0 + 0.04, 0.009, 1)); add(fl, "peyers_patch");
          const gc = new THREE.Mesh(gcG, K.mat("gc", "clay", { vertexColors: true }));
          gc.applyMatrix4(matSide(q.z, P.hMuc0 + 0.05, 0.012, 1)); add(gc, "peyers_patch");
        }
        void idx;
      });
    }

    // ---- 陰窩（前面・側面の断面プロフィール＋結腸の内腔側開口）----
    {
      const cryEpiMats = [], cryLumMats = [], panMats = [], gobMats = [];
      const nCF = Math.max(6, Math.round(len / P.cGap));
      for (let i = 0; i < nCF; i++) {
        const u = (i + 0.5) / nCF * len;
        if (isNearPP(u, Lz)) continue;
        const a = a0 + u / rRef;
        const top = P.hTop + offAt(a);
        cryEpiMats.push(matFront(a, top - P.cD * 0.52, 0.006, 1));
        cryLumMats.push(matFront(a, top - P.cD * 0.44, 0.010, 1));
        if (P.villi) panMats.push(matFront(a, top - P.cD + P.cW * 0.55, 0.011, 1));
        else {
          gobMats.push(matFront(a - 0.014, top - P.cD * 0.38, 0.011, 1));
          gobMats.push(matFront(a + 0.014, top - P.cD * 0.65, 0.011, 1));
        }
      }
      const nCS = Math.max(5, Math.round(Lz / P.cGap));
      for (let i = 0; i < nCS; i++) {
        const z = (i + 0.5) / nCS * Lz;
        if (isNearPP(len, z)) continue;
        const top = P.hTop + offAt(a1);
        cryEpiMats.push(matSide(z, top - P.cD * 0.52, 0.006, 1));
        cryLumMats.push(matSide(z, top - P.cD * 0.44, 0.010, 1));
        if (P.villi) panMats.push(matSide(z, top - P.cD + P.cW * 0.55, 0.011, 1));
        else {
          gobMats.push(matSide(z - 0.016, top - P.cD * 0.38, 0.011, 1));
          gobMats.push(matSide(z + 0.016, top - P.cD * 0.65, 0.011, 1));
        }
      }
      putInst(K.sdfCapsule(P.cW * 0.85, Math.max(0.015, P.cD * 0.46 - P.cW * 0.5), 14), "epi", "crypt", cryEpiMats, "clay");
      putInst(K.sdfCapsule(P.cLumen * 1.15, Math.max(0.012, P.cD * 0.40 - P.cLumen), 12), "crypt_lumen", "crypt", cryLumMats, "clay");
      if (panMats.length) putInst(K.sdfEllipsoid(P.cW * 0.72, P.cW * 0.46, 0.014, 12), "paneth", "crypt", panMats, "clay");
      if (gobMats.length) putInst(K.sdfEllipsoid(P.cW * 0.34, P.cW * 0.68, 0.014, 12), "goblet", "crypt", gobMats, "clay");
    }

    // ---- 絨毛（小腸：前列は半割SDF＋芯・乳び管、奥の列は丸ごとSDF）または結腸の陰窩開口 ----
    if (P.villi) {
      const nV = Math.max(6, Math.round(len / P.vGap));
      const nZ = Math.max(4, Math.round(Lz / P.vGap));
      const full = [], halfFront = [], coreFront = [], lacFront = [], plicaV = [];
      for (let i = 0; i < nV; i++) {
        const uu = (i + 0.4) / nV * len;
        for (let j = 0; j < nZ; j++) {
          const z = Lz - j * P.vGap;
          if (z < 0.06) continue;
          const u = uu + (j % 2 ? 0.5 * P.vGap : 0) + (j ? (K.rand() - 0.5) * 0.025 : 0);
          if (u > len - P.vW * 1.1 || u < P.vW * 1.1) continue;
          if (isNearPP(u, z)) continue;
          const a = a0 + u / rRef;
          const fH = plicaH(P, Lz, z);
          const r = rAt(a, P.hTop, z) + 0.018;
          const Ls = j === 0 ? (0.92 + 0.12 * Math.sin(i * 2.3)) : (0.90 + 0.18 * K.rand());
          const m = K.Mdir([r * Math.cos(a), r * Math.sin(a), z], [-Math.cos(a), -Math.sin(a), 0], [1, Ls, 1], j === 0 ? 0 : K.rand() * 3);
          if (j === 0) {
            halfFront.push(m);
            coreFront.push(matFront(a, P.hTop + P.vL * Ls * 0.42, 0.008, [1, Ls, 1]));
            lacFront.push(matFront(a, P.hTop + P.vL * Ls * 0.34, 0.012, [1, Ls, 1]));
          } else if (fH > 0.06) {
            plicaV.push(m);
          } else {
            full.push(m);
          }
        }
      }
      const vg = K.sdfVillus(P.vL, P.vW, P.vLeaf, false, 18);
      const hg = K.sdfVillus(P.vL, P.vW, P.vLeaf, true, 20);
      putInst(vg, "epi", "villus", full, "wet");
      if (plicaV.length) putInst(vg, "epi", "plica", plicaV, "wet");
      putInst(hg, "epi", "villus", halfFront, "wet");
      // 前面断面の絨毛の芯（粘膜固有層）と乳び管（SDF）
      putInst(K.sdfCapsule(Math.max(0.014, P.vW - P.epi * 0.9), Math.max(0.03, P.vL * 0.34), 12), "lp", "villus", coreFront, "clay");
      putInst(K.sdfCapsule(Math.max(0.008, P.vW * 0.22), Math.max(0.02, P.vL * 0.26), 10), "lacteal", "villus", lacFront, "clay");
    } else {
      // 結腸：陰窩の開口（丸いSDFくぼみ）が粘膜面に密に並ぶ
      const mats = [];
      const nU = Math.round(len / P.cGap), nZ = Math.round(Lz / P.cGap);
      for (let i = 0; i < nU; i++) for (let j = 1; j < nZ; j++) {
        const u = (i + 0.5 + (j % 2) * 0.5) / nU * len;
        if (u > len - 0.03 || u < 0.03) continue;
        const z = Lz - j * P.cGap;
        const a = a0 + u / rRef;
        const r = rAt(a, P.hTop + offAt(a), z) - 0.002;
        mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), z], [-Math.cos(a), -Math.sin(a), 0], 1));
      }
      putInst(K.sdfEllipsoid(P.cW * 0.56, 0.010, P.cW * 0.56, 12), "crypt_lumen", "crypt", mats, "soft");
    }

    // ---- 切り方に対応する面の枠（Line）----
    const frameMat = new THREE.LineBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.95, depthTest: false });
    const frontPts = [], sidePts = [];
    for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40; frontPts.push(new THREE.Vector3((R0 + 0.025) * Math.cos(a), (R0 + 0.025) * Math.sin(a), Lz + 0.015)); }
    for (let i = 40; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 40; frontPts.push(new THREE.Vector3((R0 - P.hMax - 0.03) * Math.cos(a), (R0 - P.hMax - 0.03) * Math.sin(a), Lz + 0.015)); }
    frontPts.push(frontPts[0].clone());
    const sR0 = R0 + 0.025, sR1 = R0 - P.hMax - 0.03, ep = 0.015;
    [[sR0, Lz], [sR0, 0], [sR1, 0], [sR1, Lz], [sR0, Lz]].forEach(([r, z]) => sidePts.push(new THREE.Vector3(r * c1 - s1 * ep, r * s1 + c1 * ep, z)));
    const isFrontCut = cut === "trans";
    const frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints(isFrontCut ? frontPts : sidePts), frameMat);
    frame.renderOrder = 9; root.add(frame);
    let tt = 0; B.onUpdate((t, dt) => { tt += dt; frameMat.opacity = 0.55 + 0.4 * Math.abs(Math.sin(tt * 2)); });

    // ---- ラベル ----
    const W = (a, r, z) => { const v = new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z); return () => { const w = v.clone(); root.updateMatrix(); w.applyMatrix4(root.matrix); return [w.x, w.y, w.z]; }; };
    const aMid = (a0 + a1) / 2, aL = a0 + 0.18, aR = a1 - 0.25;
    const hR = (h) => R0 - h;
    const fz = Lz + 0.01;
    const lab = (sid, text, a, r, off) => B.label(sid, text,
      isFrontCut ? W(a < aMid - 0.3 ? a0 + (a1 - a0) * 0.22 + (a - a0) * 0.8 : a, r, fz) : W(a1 - 0.004, r, Lz * (0.1 + 0.8 * Math.min(1, Math.max(0, (a - a0) / (a1 - a0))))),
      isFrontCut ? off : [Math.abs(off[0]) * 0.9, off[1]]);
    lab("serosa", "漿膜", aL - 0.08, hR(0), [-150, 60]);
    lab("longitudinal_muscle", P.taenia ? "外縦筋（結腸ヒモ）" : "外縦筋", P.taenia ? a0 + (a1 - a0) * 0.33 : aL, hR(P.serosa + P.long * 0.5), [-170, 25]);
    lab("myenteric_plexus", "筋層間神経叢（アウエルバッハ）", aL + 0.12, hR(P.serosa + P.long), [-190, -5]);
    lab("circular_muscle", "内輪筋", aL + 0.05, hR(P.serosa + P.long + P.circ * 0.5), [-170, -35]);
    lab("submucosa", "粘膜下層", aL + 0.15, hR(P.hSub0 + P.sub * 0.5), [-170, -70]);
    lab("submucosal_plexus", "粘膜下神経叢（マイスナー）", a0 + 0.2, hR(P.hMm0 - 0.03), [-190, -100]);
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
