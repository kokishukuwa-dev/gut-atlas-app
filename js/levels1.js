// 腸管アトラス：L1 消化管全体（採取部位）／L2 切り方（輪切り・縦切り・スイスロール・生検）
(function () {
  const K = window.GutKit, S = K.S;
  const L = (window.GutLevels = window.GutLevels || []);

  // 蛇行する小腸の経路（行ったり来たり）
  function coil(x0, x1, yTop, yBot, rows, zAmp, ph) {
    const pts = [];
    const dy = (yTop - yBot) / (rows - 1);
    for (let r = 0; r < rows; r++) {
      const y = yTop - r * dy;
      const dir = r % 2 === 0 ? 1 : -1;
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = dir > 0 ? x0 + (x1 - x0) * t : x1 - (x1 - x0) * t;
        const wob = Math.sin(t * Math.PI * 2 + r * 1.7 + ph) * dy * 0.16;
        pts.push([x, y + wob, Math.sin(t * Math.PI * 3 + r * 1.3 + ph) * zAmp]);
      }
    }
    return pts;
  }
  // 経路の t 範囲 [a,b] を取り出す
  function subPts(curve, a, b, n) { const out = []; const v = new THREE.Vector3(); for (let i = 0; i <= n; i++) { curve.getPointAt(a + (b - a) * i / n, v); out.push([v.x, v.y, v.z]); } return out; }

  // ===================== L1 =====================
  L[0] = function buildL1(sp, site, cut) {
    const B = new K.Builder();
    K.seed(11);
    const human = sp === "human";
    const tube = (pts, r, tissue, sid, segs, opt) => {
      const rf = typeof r === "function" ? r : () => r;
      const g = K.varTube(pts, rf, segs || 140, 18, opt);
      const m = B.mesh(g, tissue, sid, "wet");
      return { m, curve: g.userData.curve };
    };
    const parts = {};
    let siPts, siR, colonPts, colonR, duoPts, stomachSDF, cecumPts;
    if (!human) {
      // ---- マウス ----
      tube([[0.55, 3.55, -0.1], [0.62, 3.0, 0], [0.72, 2.75, 0.05]], 0.09, "esoph", "esophagus", 30);
      stomachSDF = S.union([
        S.ellipsoid([1.25, 2.38, 0], [0.62, 0.5, 0.46]),   // 前胃（腺のない部分）
        S.ellipsoid([0.55, 2.18, 0], [0.6, 0.46, 0.44])    // 腺胃
      ], 0.35);
      const stCol = (x) => x > 0.95 ? S.hex(0xf1d6c8) : S.hex(0xe7a191);
      const g = S.mesh(stomachSDF, [-0.2, 1.6, -0.6], [1.95, 2.95, 0.6], 64, { color: stCol, ao: stomachSDF, aoDist: 0.25, aoMin: 0.55 });
      B.add(Object.assign(new THREE.Mesh(g, K.matVC("wet")), { castShadow: true, receiveShadow: true }), "stomach");
      duoPts = [[0.02, 2.05, 0], [-0.35, 1.95, 0.05], [-0.8, 1.7, 0.1], [-0.95, 1.25, 0.1], [-0.75, 0.95, 0.05], [-0.25, 0.92, 0], [0.2, 0.98, 0]];
      siPts = [[0.2, 0.98, 0]].concat(coil(-1.55, 1.25, 0.6, -1.25, 6, 0.32, 0.4));
      siR = 0.13;
      cecumPts = [[1.15, -1.25, 0.05], [1.65, -1.2, 0.1], [2.15, -1.45, 0.05], [2.3, -1.95, 0], [2.0, -2.35, -0.05], [1.62, -2.42, -0.05]];
      colonPts = [[1.45, -1.05, 0.1], [1.95, -0.7, 0.1], [2.15, 0.1, 0.05], [2.05, 0.95, 0], [1.55, 1.35, -0.05], [0.4, 1.42, -0.1], [-0.9, 1.4, -0.1], [-1.75, 1.05, -0.05], [-2.0, 0.2, 0], [-1.95, -0.9, 0.05], [-1.55, -1.85, 0.05], [-0.8, -2.5, 0.05], [-0.35, -2.9, 0], [-0.25, -3.3, 0]];
      colonR = 0.15;
    } else {
      // ---- ヒト ----
      tube([[0.75, 4.25, -0.1], [0.82, 3.6, 0], [1.0, 3.25, 0.05]], 0.12, "esoph", "esophagus", 30);
      stomachSDF = S.union([
        S.capsule([1.25, 3.0, 0], [1.45, 2.2, 0], 0.55, 0.5),
        S.capsule([1.45, 2.2, 0], [0.75, 1.75, 0], 0.5, 0.36),
        S.capsule([0.75, 1.75, 0], [0.05, 1.95, 0], 0.36, 0.22)
      ], 0.3);
      const g = S.mesh(stomachSDF, [-0.3, 1.2, -0.65], [2.1, 3.65, 0.65], 72, { color: S.hex(0xe7a191), ao: stomachSDF, aoDist: 0.25, aoMin: 0.55 });
      B.add(Object.assign(new THREE.Mesh(g, K.matVC("wet")), { castShadow: true, receiveShadow: true }), "stomach");
      duoPts = [[-0.1, 1.98, 0], [-0.55, 1.9, 0.05], [-0.95, 1.55, 0.1], [-1.0, 1.05, 0.1], [-0.6, 0.78, 0.05], [0.1, 0.82, 0], [0.65, 1.05, -0.05]];
      siPts = [[0.65, 1.05, -0.05]].concat(coil(-1.35, 1.35, 0.55, -1.75, 6, 0.38, 1.2)).concat([[-1.45, -1.95, 0.05], [-1.85, -1.85, 0.05]]);
      siR = 0.17;
      cecumPts = [[-1.9, -1.55, 0.05], [-2.2, -1.8, 0.05], [-2.25, -2.15, 0.0]];
      colonPts = [[-2.25, -1.75, 0.05], [-2.4, -0.6, 0.05], [-2.45, 0.8, 0], [-2.2, 1.6, -0.05], [-1.4, 1.65, -0.15], [-0.2, 1.3, 0.25], [1.0, 1.35, 0.25], [2.05, 1.75, -0.1], [2.45, 1.4, -0.1], [2.5, 0.2, 0], [2.4, -1.2, 0.05], [2.0, -2.0, 0.1], [1.1, -1.85, 0.2], [0.55, -2.25, 0.15], [0.15, -2.75, 0.05], [0.05, -3.35, 0]];
      colonR = 0.27;
    }
    parts.duo = tube(duoPts, siR * 1.08, "duo", "duodenum", 60);
    const siTube = K.varTube(siPts, () => siR, 520, 14);
    const siCurve = siTube.userData.curve;
    const jejPts = subPts(siCurve, 0, 0.48, 200), ilePts = subPts(siCurve, 0.47, 1, 220);
    parts.jej = tube(jejPts, siR, "si", "jejunum", 260);
    parts.ile = tube(ilePts, siR, "ileum", "ileum", 280);
    siTube.dispose();
    if (!human) {
      parts.cec = tube(cecumPts, (t) => 0.42 - 0.2 * t * t, "cecum", "cecum", 60);
      // 盲腸の先端のリンパ組織（cecal patch）
      const cp = new THREE.Mesh(K.sphere(0.13, 14), K.mat("pp_spot", "soft")); cp.scale.set(1, 0.6, 0.5); cp.position.set(1.95, -2.32, 0.2); B.add(cp, "cecal_patch");
      parts.col = tube(colonPts, (t) => colonR * (t < 0.08 ? 1.5 - 6 * t : 1), "colon_out", "colon", 260, {
        bump: (t, th) => 1 + (t > 0.62 && t < 0.95 ? 0.35 * Math.max(0, Math.sin(t * 95)) ** 3 : 0)
      });
    } else {
      parts.cec = tube(cecumPts, (t) => 0.48 - 0.1 * t, "cecum", "cecum", 30);
      tube([[-2.2, -2.2, 0.05], [-2.05, -2.6, 0.12], [-1.75, -2.85, 0.2], [-1.55, -2.75, 0.22]], 0.07, "appendix", "appendix", 30);
      parts.col = tube(colonPts, (t) => colonR * (t > 0.92 ? 1.2 : 1), "colon_out", "colon", 360, {
        bump: (t, th) => {
          const hau = t < 0.86 ? 0.86 + 0.16 * Math.abs(Math.sin(t * Math.PI * 34)) ** 0.6 : 1;
          const tae = (Math.cos(3 * th) > 0.93) ? 0.93 : 1;
          return hau * tae;
        }
      });
    }
    // 直腸・肛門
    // パイエル板（小腸の腸間膜付着側の反対に点在する白っぽい斑）
    const ppMats = [];
    const npp = human ? 12 : 8;
    for (let i = 0; i < npp; i++) {
      const t = human ? 0.55 + 0.42 * i / (npp - 1) : 0.12 + 0.85 * i / (npp - 1);
      const v = new THREE.Vector3(), tg = new THREE.Vector3();
      siCurve.getPointAt(t, v); siCurve.getTangentAt(t, tg);
      const n = new THREE.Vector3(0, 0, 1).addScaledVector(tg, -tg.z).normalize();
      ppMats.push(K.Mdir([v.x + n.x * siR * 0.93, v.y + n.y * siR * 0.93, v.z + n.z * siR * 0.93], [n.x, n.y, n.z], [siR * (human ? 1.05 : 0.95), 0.32 * siR, siR * 0.6]));
    }
    B.inst(K.sphere(1, 12), "pp_spot", "peyers_patch_l1", ppMats, "soft");

    // ---- 採取部位の印 ----
    const siteCurve = site === "duo" ? parts.duo.curve : site === "ileum" ? parts.ile.curve : parts.col.curve;
    const siteR = site === "colon" ? colonR : siR;
    const tSite = site === "duo" ? 0.55 : site === "ileum" ? 0.82 : (human ? 0.72 : 0.55);
    const pSite = new THREE.Vector3(), tgS = new THREE.Vector3();
    siteCurve.getPointAt(tSite, pSite); siteCurve.getTangentAt(tSite, tgS);
    const glow = K.matFixed(0xffa21a, "gloss", { emissive: 0xff8a00, emissiveIntensity: 0.55, transparent: true, opacity: 0.55, depthWrite: false });
    if (cut === "roll") {
      // スイスロール：その区間全体を使う
      const all = site === "duo" ? [0, 1] : site === "ileum" ? [0, 1] : [0.1, 0.95];
      const pts = subPts(siteCurve, all[0], all[1], 160);
      const ov = new THREE.Mesh(K.varTube(pts, () => siteR * 1.35, 300, 14, { caps: true }), glow);
      ov.renderOrder = 5; B.add(ov, "sample_site");
    } else {
      const ringG = new THREE.TorusGeometry(siteR * 1.75, 0.035, 10, 40);
      const rm = new THREE.Mesh(ringG, glow); rm.position.copy(pSite);
      rm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tgS);
      B.add(rm, "sample_site");
      if (cut === "trans") {
        // 輪切り：ひと切れ
        const sl = new THREE.Mesh(new THREE.CylinderGeometry(siteR * 1.3, siteR * 1.3, 0.05, 24), glow);
        sl.position.copy(pSite); sl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tgS); B.add(sl, "sample_site");
      }
    }
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.0, 0.0, 3), glow); ring2.visible = false; B.add(ring2);
    let pulse = 0;
    B.onUpdate((t, dt) => { pulse += dt; glow.opacity = 0.45 + 0.2 * Math.sin(pulse * 3); });

    // ---- ラベル ----
    const P = (c, t) => { const v = new THREE.Vector3(); c.getPointAt(t, v); return [v.x, v.y, v.z]; };
    B.label("stomach", "胃", human ? [1.45, 2.6, 0.5] : [1.0, 2.5, 0.45], [70, -40]);
    B.label("duodenum", "十二指腸", P(parts.duo.curve, 0.45), [-120, -30]);
    B.label("jejunum", "空腸", P(parts.jej.curve, 0.3), [-40, -70]);
    B.label("ileum", "回腸", P(parts.ile.curve, 0.75), [-60, 70]);
    B.label("cecum", "盲腸", human ? [-2.25, -1.9, 0.4] : [2.2, -1.7, 0.4], human ? [-90, 30] : [90, 20]);
    B.label("colon", human ? "結腸（上行→横行→下行→S状）" : "結腸（近位→遠位）", P(parts.col.curve, human ? 0.62 : 0.5), human ? [110, 30] : [-110, -20]);
    if (human) B.label("appendix", "虫垂", [-1.6, -2.8, 0.25], [-60, 50]);
    else B.label("cecal_patch", "盲腸のリンパ組織", [1.95, -2.32, 0.25], [90, 60]);
    B.label("peyers_patch_l1", "パイエル板（白い斑）", (() => { const v = new THREE.Vector3(); siCurve.getPointAt(human ? 0.86 : 0.7, v); return [v.x, v.y, v.z + siR]; })(), [120, 80]);
    B.label("sample_site", cut === "roll" ? "採取：区間をまるごと" : "採取部位", [pSite.x, pSite.y, pSite.z + siteR], [-30, -95]);
    B.label(null, "直腸→肛門", human ? [0.05, -3.3, 0.2] : [-0.25, -3.25, 0.15], [70, 10]);

    return {
      B, cam: { target: [0.1, 0.35, 0], dist: human ? 21 : 19.5, min: 13, max: 26, yaw: 0.0, pitch: 0.12 },
      structures: ["stomach", "duodenum", "jejunum", "ileum", "cecum", human ? "appendix" : "cecal_patch", "colon", "peyers_patch_l1", "sample_site"],
      floorY: human ? -3.8 : -3.6,
      zoomSpot: [pSite.x, pSite.y, pSite.z], zoomRingScale: 1.4
    };
  };

  // ===================== L2 切り方 =====================
  L[1] = function buildL2(sp, site, cut) {
    const B = new K.Builder();
    K.seed(21);
    const human = sp === "human";
    const P = K.wallParams(site, sp);
    if (cut === "roll" && human) cut = "biopsy";
    const R0 = 1.15;                      // 漿膜の半径
    const rRef = R0 - P.hTop;             // 絨毛の根元の半径
    const circ = 2 * Math.PI * rRef;
    const foldFn = P.plicae ? (u) => { const ph = (u / circ) * 6 % 1; const d = Math.min(ph, 1 - ph); return d < 0.12 ? 0.2 * Math.cos(d / 0.12 * Math.PI / 2) ** 2 : 0; } : null;
    const tubeLen = 2.6;
    const groupSpec = new THREE.Group(); B.group.add(groupSpec);
    const slideG = new THREE.Group(); B.group.add(slideG);

    // ---- 管の外側の層（帯）を扇形の筒にして伸ばす ----
    const layerRadii = () => {
      const r = (h) => R0 - h;
      return [
        ["serosa", r(0), r(P.serosa), "serosa"], ["long", r(P.serosa), r(P.serosa + P.long), "longitudinal_muscle"],
        ["circ", r(P.serosa + P.long), r(P.hSub0), "circular_muscle"], ["sub", r(P.hSub0), r(P.hMm0), "submucosa"],
        ["mm", r(P.hMm0), r(P.hMuc0), "muscularis_mucosae"], ["lp", r(P.hMuc0), r(P.hTop - P.epi), "lamina_propria"], ["epi", r(P.hTop - P.epi), r(P.hTop), "epithelium"]
      ];
    };
    function tubePiece(a0, a1, z0, z1, parent) {
      const g = new THREE.Group();
      layerRadii().forEach(([tis, ro, ri, sid]) => {
        const shape = (a1 - a0 >= Math.PI * 2 - 1e-6) ? K.ringShape(ri, ro) : K.sectorShape(ri, ro, a0, a1);
        const geo = K.extrude(shape, z1 - z0, 0, 48); geo.translate(0, 0, z0);
        const m = new THREE.Mesh(geo, K.mat(tis, "wet")); m.castShadow = true; m.receiveShadow = true; m.userData.sid = sid; B.pick.push(m);
        g.add(m);
      });
      // 内側の絨毛（指）を並べる
      if (P.villi) {
        const mats = [];
        const nA = Math.round((a1 - a0) * rRef / P.vGap), nZ = Math.max(2, Math.round((z1 - z0) / P.vGap));
        for (let i = 0; i < nA; i++) for (let j = 0; j < nZ; j++) {
          const a = a0 + (i + 0.5) / nA * (a1 - a0) + (j % 2) * 0.5 / nA * (a1 - a0) * 0.0;
          const z = z0 + (j + 0.5) / nZ * (z1 - z0);
          const n = [-Math.cos(a), -Math.sin(a), 0];
          mats.push(K.Mdir([rRef * Math.cos(a), rRef * Math.sin(a), z], n, P.vLeaf ? [1.25, 1, 0.75] : 1, K.rand() * 3));
        }
        const im = new THREE.InstancedMesh(K.finger(P.vL, P.vW, 0.2, 10), K.mat("epi", "wet"), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; im.userData.sid = "villus"; B.pick.push(im);
        g.add(im);
      }
      parent.add(g);
      return g;
    }
    // ---- 切片（2Dの断面を薄い板に）----
    function sectionFrom(E, map, len, full, scale) {
      const shapes = K.elementsToShapes(E, map, len, { full });
      const g = K.shapesToGroup(B, shapes, 0.03, 0.002);
      g.scale.setScalar(scale || 1);
      return g;
    }
    // スライドガラス
    const slide = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.05, 1.5), K.matFixed(0xdfeff2, "glass", { opacity: 0.42 }));
    slide.position.set(0, -0.025, 0); slideG.add(slide);
    const frost = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.052, 1.5), K.matFixed(0xf7f4ee, "soft"));
    frost.position.set(-1.07, -0.024, 0); slideG.add(frost);
    slideG.position.set(2.55, -0.9, 0.35); slideG.rotation.set(0.18, -0.35, 0);
    const putOnSlide = (sec, w, h) => {
      // 断面は xy 平面。スライドの上で上向きに寝かせる
      const holder = new THREE.Group(); holder.add(sec);
      sec.rotation.x = -Math.PI / 2;
      holder.position.set(0.32, 0.005, 0);
      slideG.add(holder);
      B.add(holder, "section_view");
      return holder;
    };
    const bladeMat = K.matFixed(0x9fc7e6, "glass", { opacity: 0.32, side: THREE.DoubleSide });
    const blade = (w, h, pos, rot) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), bladeMat); m.position.set(pos[0], pos[1], pos[2]); m.rotation.set(rot[0], rot[1], rot[2]); m.renderOrder = 4; B.add(m, "cut_plane"); return m; };

    let labelSec = [0, 0, 0], labelSpec = [0, 0, 0], labelBlade = [0, 0, 0];
    const specimenRoot = new THREE.Group(); groupSpec.add(specimenRoot);
    specimenRoot.position.set(-1.7, 0.1, 0);

    if (cut === "trans") {
      // 管を横に寝かせ、ひと切れ抜き取る
      const axis = new THREE.Group(); axis.rotation.y = Math.PI / 2; specimenRoot.add(axis);
      tubePiece(0, Math.PI * 2, -tubeLen / 2, -0.12, axis);
      tubePiece(0, Math.PI * 2, 0.12, tubeLen / 2, axis);
      const bl = blade(2.9, 2.9, [0, 0, 0], [0, 0, 0]); axis.add(bl);
      // 抜き取った切片は輪（絨毛は放射状）
      const E = K.wallElements(P, circ, { fold: foldFn || undefined, peyerCount: P.peyer ? 1 : 0, peyerAt: [0.12] });
      const sec = sectionFrom(E, K.mapPolar(R0, rRef, -Math.PI / 2), circ, true, 0.55);
      putOnSlide(sec);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-1.7, 1.25, 0]; labelBlade = [-1.7, 1.55, 0.0];
      let tt = 0; B.onUpdate((t, dt) => { tt += dt; bl.position.y = Math.sin(tt * 1.2) * 0.12; });
    } else if (cut === "long") {
      // 管を長軸に沿って半分に切り、上半分を開く
      const axis = new THREE.Group(); axis.rotation.y = Math.PI / 2; specimenRoot.add(axis);
      tubePiece(Math.PI, Math.PI * 2, -tubeLen / 2, tubeLen / 2, axis);           // 下半分
      const upper = new THREE.Group(); axis.add(upper);
      const up = tubePiece(0, Math.PI, -tubeLen / 2, tubeLen / 2, upper);
      upper.position.set(0, 0.0, 0);
      const hinge = new THREE.Group(); axis.add(hinge); hinge.position.set(-R0, 0, 0); hinge.add(upper); upper.position.set(R0, 0, 0);
      hinge.rotation.z = 0.0;
      let tt = 0;
      B.onUpdate((t, dt) => { tt += dt; hinge.rotation.z = 0.95 + 0.08 * Math.sin(tt * 1.1); });
      hinge.rotation.z = 0.95;
      const bl = blade(3.2, 2.9, [0, 0, 0], [Math.PI / 2, 0, 0]); bl.position.y = 0; specimenRoot.add(bl); bl.rotation.set(-Math.PI / 2, 0, 0);
      // 縦切りの切片：上下2本の帯（絨毛が横から全長で見える）
      const len = 2.4;
      const E = K.wallElements(P, len, { fold: foldFn ? (u) => { const ph = (u / len) * 3 % 1; const d = Math.min(ph, 1 - ph); return d < 0.1 ? 0.2 * Math.cos(d / 0.1 * Math.PI / 2) ** 2 : 0; } : undefined, peyerCount: P.peyer ? 1 : 0, peyerAt: [0.7] });
      const topSec = sectionFrom(E, (u, h) => [u - len / 2, R0 - h], len, false, 0.62);
      const E2 = K.wallElements(P, len, { peyer: false, vPhase: 0.5 });
      const botSec = sectionFrom(E2, (u, h) => [u - len / 2, -(R0 - h)], len, false, 0.62);
      const both = new THREE.Group(); both.add(topSec, botSec);
      putOnSlide(both);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-1.7, 1.2, -0.6]; labelBlade = [-0.6, 0.02, 0.9];
    } else if (cut === "roll") {
      // 開いて伸ばした帯を、端から巻いてロールにする（マウス）
      const len = 7.2, width = 1.2;
      const pitch = (P.hMax + 0.06) * 1.25;
      const map = K.mapSpiral(0.18, pitch, len, P.hMax);
      const E = K.wallElements(P, len, { peyerCount: P.peyer ? 3 : 0, peyerAt: [0.25, 0.55, 0.85] });
      const shapes = K.elementsToShapes(E, map, len, {});
      // ロール本体（渦巻きの断面を幅方向に伸ばした立体）
      const roll = new THREE.Group();
      shapes.forEach((s) => {
        const geo = new THREE.ExtrudeGeometry(s.shape, { depth: s.z ? 0.02 : width, bevelEnabled: false, curveSegments: 4 });
        if (s.z) geo.translate(0, 0, width);
        const m = new THREE.Mesh(geo, K.mat(s.tissue, s.z ? "clay" : "wet")); m.castShadow = true; m.receiveShadow = true; m.userData.sid = s.sid || "swiss_roll"; B.pick.push(m);
        roll.add(m);
      });
      roll.scale.setScalar(0.62); roll.position.set(-0.6, 0.0, -width * 0.62 / 2);
      specimenRoot.add(roll);
      // 巻く前の帯（開いた腸）：手前に伸びる
      const tailLen = 2.2;
      const strip = new THREE.Group();
      const mapStrip = (u, h) => [u, h];
      const Es = K.wallElements(P, tailLen, { peyer: false }).filter((e) => e.type === "band");
      K.elementsToShapes(Es, mapStrip, tailLen, {}).forEach((s) => {
        const geo = new THREE.ExtrudeGeometry(s.shape, { depth: width, bevelEnabled: false, curveSegments: 2 });
        const m = new THREE.Mesh(geo, K.mat(s.tissue, "wet")); m.castShadow = true; m.receiveShadow = true; m.userData.sid = "opened_strip"; B.pick.push(m); strip.add(m);
      });
      if (P.villi) {
        const mats = [];
        for (let i = 0; i < Math.round(tailLen / P.vGap); i++) for (let j = 0; j < Math.round(width / P.vGap); j++) mats.push(K.Mdir([(i + 0.5) * P.vGap, P.hTop - 0.01, (j + 0.5) * P.vGap], [0, 1, 0], P.vLeaf ? [1.25, 1, 0.75] : 1, K.rand() * 3));
        const im = new THREE.InstancedMesh(K.finger(P.vL, P.vW, 0.2, 10), K.mat("epi", "wet"), mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.userData.sid = "opened_strip"; B.pick.push(im); strip.add(im);
      }
      strip.scale.setScalar(0.62);
      // ロールの外端（渦巻きの終わり）から手前右へ伸ばす
      const endP = map(len, 0);
      strip.position.set(-0.6 + endP[0] * 0.62, endP[1] * 0.62 - 0.0, -width * 0.62 / 2);
      strip.rotation.z = -0.25;
      specimenRoot.add(strip);
      const bl = blade(2.6, 2.6, [-0.6, 0.0, 0.02], [0, 0, 0]); specimenRoot.add(bl);
      const sec = sectionFrom(E, map, len, false, 0.42);
      putOnSlide(sec);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-2.3, 1.0, 0]; labelBlade = [-2.3, 0.9, 0.0];
      let tt = 0; B.onUpdate((t, dt) => { tt += dt; bl.position.z = 0.02 + Math.sin(tt * 1.2) * 0.06; });
    } else {
      // 生検（ヒト）：内視鏡で粘膜の小片をつまみ、向きをそろえて置く
      const axis = new THREE.Group(); axis.rotation.y = Math.PI / 2; specimenRoot.add(axis);
      tubePiece(Math.PI * 0.9, Math.PI * 2.1, -tubeLen / 2, tubeLen / 2, axis);
      // ろ紙の上の小片
      const paper = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.9), K.matFixed(0xfbf9f4, "soft"));
      paper.position.set(-1.7, -1.25, 1.1); groupSpec.add(paper);
      B.add(paper, "biopsy_paper");
      const len = 0.9;
      const Eb = K.wallElements(P, len, { peyer: false }).filter((e) => !(e.type === "band" && (e.tissue === "serosa" || e.tissue === "long" || e.tissue === "circ")) && !(e.tissue === "plexus" && e.sid === "myenteric_plexus"));
      const lift = P.hSub0 + P.sub * 0.4;
      Eb.forEach((e) => { if (e.type === "band" && e.tissue === "sub") { e.h0 = () => lift; } });
      const piece = new THREE.Group();
      const shp = K.elementsToShapes(Eb, (u, h) => [u - len / 2, h - lift], len, {});
      shp.forEach((s) => { const geo = new THREE.ExtrudeGeometry(s.shape, { depth: s.z ? 0.02 : 0.45, bevelEnabled: false, curveSegments: 4 }); if (s.z) geo.translate(0, 0, 0.45); const m = new THREE.Mesh(geo, K.mat(s.tissue, s.z ? "clay" : "wet")); m.castShadow = true; m.userData.sid = s.sid || "biopsy_piece"; B.pick.push(m); piece.add(m); });
      piece.scale.setScalar(0.85); piece.position.set(-1.7, -1.235, 0.95); groupSpec.add(piece);
      const bl = blade(1.4, 1.2, [-1.7, -0.9, 1.35], [0, 0, 0]); groupSpec.add(bl);
      const sec = sectionFrom(Eb, (u, h) => [u - len / 2, h - lift], len, false, 1.05);
      putOnSlide(sec);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-1.7, 1.2, 0]; labelBlade = [-1.7, -0.5, 1.4];
      let tt = 0; B.onUpdate((t, dt) => { tt += dt; bl.position.x = -1.7 + Math.sin(tt * 1.2) * 0.05; });
    }
    B.add(specimenRoot, null);
    const cutName = { trans: "輪切り", long: "縦切り", roll: "スイスロール", biopsy: "生検（小片）" }[cut];
    B.label("cut_plane", `刃の向き（${cutName}）`, labelBlade, [-40, -110]);
    B.label("section_view", "切片：スライド上の見え方", labelSec, [40, 120]);
    B.label(cut === "roll" ? "opened_strip" : cut === "biopsy" ? "biopsy_paper" : "specimen", cut === "roll" ? "開いて洗った腸を端から巻く" : cut === "biopsy" ? "粘膜面を上にしてろ紙に置く" : "腸管（" + { duo: "十二指腸", ileum: "回腸", colon: "結腸" }[site] + "）", labelSpec, [-60, -80]);
    return {
      B, cam: { target: [0.45, -0.2, 0.2], dist: 15.5, min: 10, max: 20, yaw: 0.35, pitch: 0.62 },
      structures: ["cut_plane", "section_view", cut === "roll" ? "swiss_roll" : cut === "biopsy" ? "biopsy_piece" : "specimen", "villus", "crypt", "submucosa", "circular_muscle", "longitudinal_muscle"].filter((s, i, a) => a.indexOf(s) === i).filter((s) => P.villi || s !== "villus"),
      floorY: -1.4,
      zoomSpot: [2.7, -0.85, 0.4], zoomRingScale: 1.8
    };
  };
})();
