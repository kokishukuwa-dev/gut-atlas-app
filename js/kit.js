// 腸管アトラス：共通の部品（色の対応表・質感・形の作り方・粒子の流れ）
(function () {
  const K = {};
  const S = window.SDF;
  K.S = S;

  // ===== 組織ごとの色（イラスト / HE染色風）=====
  // HE風は実際のHE切片で見える色調に寄せた模式（核=青紫、細胞質・筋=桃、粘液=淡く抜ける）
  K.PALETTE = {
    illus: {
      epi: 0xf0a982, brush: 0xf7d26a, goblet: 0x7fc3e8, paneth: 0xe0533c, stem: 0x3bbf7a, ta: 0xf2bf8e, eec: 0xf2c230, tuft: 0xa77be0,
      lp: 0xf8dcbc, mm: 0xd7604f, sub: 0xf4e6bf, circ: 0xd9574a, long: 0xb8433a, serosa: 0xefcdb6, plexus: 0xf5b52e,
      artery: 0xe03a32, vein: 0x3b72cc, lacteal: 0x7fd0a8, plasma: 0xb83c98, immune: 0xe86e1a, iel: 0x4a63c8,
      follicle: 0x8a6fd0, gc: 0xc9b6f2, fae: 0xd9c8f6, mcell: 0x5ec4d8, brunner: 0x8fd0c4, crypt_lumen: 0xfff6ea,
      mucus: 0xbfe6f5, mucus_in: 0x86c6e6, bacteria: 0x6aa84f, nucleus: 0x5b4bb0, mito: 0xe06a5a, er: 0xf0c27a, bm: 0xb7a07c,
      stomach: 0xe7a191, si: 0xf0b39c, duo: 0xeaa58c, ileum: 0xe8a891, cecum: 0xd99070, colon_out: 0xd6987a, appendix: 0xd88a72,
      rectum: 0xcc8a70, mesentery: 0xf4e2bd, pellet: 0x8a6a4a, esoph: 0xe4b0a0, pp_spot: 0xf6efe2
    },
    he: {
      epi: 0xe2a0c0, brush: 0xd877aa, goblet: 0xf4eef6, paneth: 0xe23c5c, stem: 0xb889c4, ta: 0xd99bc0, eec: 0xeab4cc, tuft: 0xd6a0c6,
      lp: 0xc68ab6, mm: 0xe0709a, sub: 0xf3cadb, circ: 0xe0628e, long: 0xe67ca2, serosa: 0xf2d4e2, plexus: 0xcaa6cc,
      artery: 0xe15a7c, vein: 0xd56c8c, lacteal: 0xf6e6ef, plasma: 0x7a4aa2, immune: 0x9a6ab4, iel: 0x4a3488,
      follicle: 0x5a3c94, gc: 0x9c7cc0, fae: 0xc890bc, mcell: 0xd2a4ca, brunner: 0xf1d8e8, crypt_lumen: 0xfbf4f8,
      mucus: 0xe9def2, mucus_in: 0xdccbe8, bacteria: 0x6a4a9a, nucleus: 0x3d2c7c, mito: 0xd85a86, er: 0xc98ab8, bm: 0xe8a4c4
    }
  };
  // 臓器（肉眼像）の色はHE風でも変えない
  K.colorOf = (tissue, mode) => {
    const p = (mode === "he" && K.PALETTE.he[tissue] !== undefined) ? K.PALETTE.he : K.PALETTE.illus;
    const v = p[tissue];
    return v === undefined ? 0xcccccc : v;
  };
  K.hasHE = (tissue) => K.PALETTE.he[tissue] !== undefined;

  const MAT = {
    clay: { roughness: 0.55, clearcoat: 0.26, clearcoatRoughness: 0.45, envMapIntensity: 0.5 },
    wet: { roughness: 0.38, clearcoat: 0.72, clearcoatRoughness: 0.22, envMapIntensity: 0.56 },
    gloss: { roughness: 0.25, clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 0.66 },
    soft: { roughness: 0.78, clearcoat: 0.06, clearcoatRoughness: 0.7, envMapIntensity: 0.4 },
    glass: { roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 0.9, transparent: true, opacity: 0.28, depthWrite: false }
  };
  K.lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  // tissue に結びついた質感。main.js が色の切り替え時に userData.tissue を見て色を差し替える
  K.mat = (tissue, kind, extra) => {
    const o = Object.assign({ metalness: 0, vertexColors: false }, MAT[kind || "clay"], extra || {});
    o.color = K.lin(tissue ? K.colorOf(tissue, K.mode) : (o.color !== undefined ? o.color : 0xffffff));
    if (o.emissive !== undefined && !(o.emissive instanceof THREE.Color)) o.emissive = K.lin(o.emissive);
    const m = new THREE.MeshPhysicalMaterial(o);
    m.userData.tissue = tissue || null;
    return m;
  };
  K.matFixed = (hex, kind, extra) => {
    const o = Object.assign({ metalness: 0 }, MAT[kind || "clay"], extra || {});
    o.color = K.lin(hex);
    if (o.emissive !== undefined && !(o.emissive instanceof THREE.Color)) o.emissive = K.lin(o.emissive);
    return new THREE.MeshPhysicalMaterial(o);
  };
  K.matVC = (kind, extra) => new THREE.MeshPhysicalMaterial(Object.assign({ metalness: 0, vertexColors: true }, MAT[kind || "clay"], extra || {}));
  K.mode = "illus";

  // ===== 乱数（毎回同じ形になるよう種つき）=====
  let seed = 1;
  K.seed = (n) => { seed = (n | 0) || 1; };
  K.rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  K.rr = (a, b) => a + (b - a) * K.rand();

  // ===== 折れ線の経路 =====
  class Path {
    constructor(p) {
      this.p = p; this.c = [0];
      for (let i = 1; i < p.length; i++) this.c.push(this.c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
      this.len = this.c[this.c.length - 1] || 1e-6;
    }
    at(s, o) {
      const p = this.p;
      if (s <= 0) return o.set(p[0][0], p[0][1], p[0][2]);
      if (s >= this.len) { const q = p[p.length - 1]; return o.set(q[0], q[1], q[2]); }
      let i = 1; while (this.c[i] < s) i++;
      const t = (s - this.c[i - 1]) / ((this.c[i] - this.c[i - 1]) || 1);
      const a = p[i - 1], b = p[i];
      return o.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    }
    tangentAt(s, o) {
      const p = this.p; let i = 1;
      const sc = Math.max(0, Math.min(this.len, s));
      while (i < p.length - 1 && this.c[i] < sc) i++;
      const a = p[i - 1], b = p[i];
      o.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const l = o.length();
      return l > 1e-6 ? o.multiplyScalar(1 / l) : o.set(1, 0, 0);
    }
  }
  K.Path = Path;

  // ===== 組み立て役 =====
  class Builder {
    constructor() { this.group = new THREE.Group(); this.pick = []; this.labels = []; this.updaters = []; this.faces = []; }
    add(obj, sid) {
      if (!obj.parent) this.group.add(obj); // 既に親がある物（スライド上の切片など）は付け替えない
      obj.traverse((o) => { if (o.isMesh) { if (o.castShadow === false && o.userData.noShadow) return; } });
      if (sid) { obj.userData.sid = sid; obj.traverse((o) => { if (o.isMesh) { o.userData.sid = sid; this.pick.push(o); } }); }
      return obj;
    }
    mesh(geo, tissue, sid, kind, extra) {
      const m = new THREE.Mesh(geo, K.mat(tissue, kind, extra));
      m.castShadow = !(extra && extra.transparent); m.receiveShadow = true;
      return this.add(m, sid);
    }
    // space: ラベル座標と流れの基準にするグループ（未指定なら this.group）
    label(sid, text, pos, off) { this.labels.push({ sid, text, pos, off: off || [0, -70], space: this.space || null }); }
    onUpdate(fn) { this.updaters.push(fn); }
    // 粒子の流れ（InstancedMesh）
    flow(o) {
      const im = new THREE.InstancedMesh(o.geom, o.mat, o.n);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      const ps = [];
      for (let i = 0; i < o.n; i++) {
        const p = { i, s: 0, v: 0.3, off: [0, 0, 0], block: Infinity, rot: new THREE.Euler(K.rand() * 6, K.rand() * 6, K.rand() * 6), spin: (K.rand() - 0.5) * 2 };
        o.spawn(p, i, true); ps.push(p);
      }
      const dummy = new THREE.Object3D(), v = new THREE.Vector3(), tan = new THREE.Vector3(), xAxis = new THREE.Vector3(1, 0, 0);
      const sc = o.scale || 1;
      const step = (dt) => {
        for (const p of ps) {
          if (p.s < p.block) {
            p.s += p.v * dt;
            if (p.s >= p.block) p.s = p.block;
            else if (p.s > p.path.len) o.spawn(p, p.i, false);
          }
          p.path.at(p.s, v);
          dummy.position.set(v.x + p.off[0], v.y + p.off[1], v.z + p.off[2]);
          if (o.alignFlow) { p.path.tangentAt(p.s, tan); dummy.quaternion.setFromUnitVectors(xAxis, tan); }
          else { if (o.spin !== false) { p.rot.x += p.spin * dt; p.rot.y += p.spin * dt * 0.7; } dummy.rotation.copy(p.rot); }
          dummy.scale.setScalar(sc * (p.scale || 1));
          dummy.updateMatrix();
          im.setMatrixAt(p.i, dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      };
      step(0);
      this.onUpdate((t, dt) => step(dt));
      (o.parent || this.space || this.group).add(im);
      this.add(im, o.sid);
      return { im, ps };
    }
    // 同じ形を多数並べる（静止）。mats: 各インスタンスの行列の配列
    inst(geo, tissue, sid, matrices, kind, extra) {
      const im = new THREE.InstancedMesh(geo, K.mat(tissue, kind, extra), matrices.length);
      matrices.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true; im.receiveShadow = true;
      im.computeBoundingSphere && im.computeBoundingSphere();
      return this.add(im, sid);
    }
  }
  K.Builder = Builder;

  // ===== 形の部品 =====
  const GEO = {};
  K.shared = (g) => { g.userData.shared = true; return g; };
  K.cache = (key, fn) => GEO[key] || (GEO[key] = K.shared(fn()));
  K.cachePeek = (key) => GEO[key] || null;
  K.sphere = (r, seg) => K.cache("sph" + r + "_" + (seg || 16), () => new THREE.SphereGeometry(r, seg || 16, Math.max(8, Math.round((seg || 16) * 0.7))));

  // 半径が場所で変わる管。rFn(t) で t∈[0,1] の半径、bump(t,θ) で表面の凹凸
  K.varTube = (pts, rFn, segs, radSegs, opt) => {
    opt = opt || {};
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const n = segs || 120, m = radSegs || 18;
    const frames = curve.computeFrenetFrames(n, false);
    const pos = new Float32Array((n + 1) * (m + 1) * 3), uv = new Float32Array((n + 1) * (m + 1) * 2);
    const P = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      curve.getPointAt(t, P);
      const N = frames.normals[i], B = frames.binormals[i];
      const r0 = rFn(t);
      for (let j = 0; j <= m; j++) {
        const th = j / m * Math.PI * 2;
        const r = r0 * (opt.bump ? opt.bump(t, th) : 1);
        const c = Math.cos(th), s = Math.sin(th);
        const k = (i * (m + 1) + j) * 3;
        pos[k] = P.x + r * (c * N.x + s * B.x); pos[k + 1] = P.y + r * (c * N.y + s * B.y); pos[k + 2] = P.z + r * (c * N.z + s * B.z);
        uv[(i * (m + 1) + j) * 2] = t; uv[(i * (m + 1) + j) * 2 + 1] = j / m;
      }
    }
    const idx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j, b = a + m + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    // 両端をふさぐ
    if (opt.caps !== false) {
      const base = (n + 1) * (m + 1);
      const ends = [0, n];
      const capPos = [];
      ends.forEach((i, e) => {
        let cx = 0, cy = 0, cz = 0;
        for (let j = 0; j < m; j++) { const k = (i * (m + 1) + j) * 3; cx += pos[k]; cy += pos[k + 1]; cz += pos[k + 2]; }
        capPos.push(cx / m, cy / m, cz / m);
        const ci = base + e;
        for (let j = 0; j < m; j++) {
          const a = i * (m + 1) + j;
          if (e === 0) idx.push(ci, a + 1, a); else idx.push(ci, a, a + 1);
        }
      });
      const p2 = new Float32Array(pos.length + 6); p2.set(pos); p2.set(capPos, pos.length);
      const uv2 = new Float32Array(uv.length + 4); uv2.set(uv);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(p2, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(uv2, 2));
      g.setIndex(idx); g.computeVertexNormals();
      g.userData.curve = curve;
      return g;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    g.userData.curve = curve;
    return g;
  };

  // 指状の突起（絨毛など）：底面 y=0 から +y に高さ h、半径 r、先端は丸い
  K.fingerProfile = (h, r, flare) => {
    const pts = [];
    const f = flare === undefined ? 0.25 : flare;
    pts.push(new THREE.Vector2(0.0001, -0.02));
    pts.push(new THREE.Vector2(r * (1 + f), -0.02));
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector2(r * (1 + f * (1 - t) * (1 - t)), t * (h - r) * 0.35)); }
    const yTop = h - r;
    for (let i = 1; i <= 4; i++) { const t = i / 4; pts.push(new THREE.Vector2(r * (1 - 0.04 * t), (h - r) * (0.35 + 0.65 * t))); }
    for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(a)), yTop + r * Math.sin(a))); }
    return pts;
  };
  K.finger = (h, r, flare, seg, phiStart, phiLen) => {
    const key = ["fg", h, r, flare, seg, phiStart, phiLen].join("_");
    return K.cache(key, () => { const g = new THREE.LatheGeometry(K.fingerProfile(h, r, flare), seg || 14, phiStart || 0, phiLen || Math.PI * 2); g.computeVertexNormals(); return g; });
  };
  // 葉状（十二指腸の幅広い絨毛）：指を x 方向に広げ z 方向に薄くする
  K.leaf = (h, r, wx, wz) => K.cache(["lf", h, r, wx, wz].join("_"), () => { const g = new THREE.LatheGeometry(K.fingerProfile(h, r, 0.18), 16); g.scale(wx, 1, wz); g.computeVertexNormals(); return g; });

  // 2Dの形（Shape）を厚みをつけて立体にする（z: 0..depth）
  K.extrude = (shape, depth, bevel, curveSeg) => {
    const b = bevel || 0;
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: curveSeg || 24, steps: 1 });
    g.translate(0, 0, b);
    g.computeVertexNormals();
    return g;
  };
  // 輪の一部（扇形の帯）を z 方向に伸ばした立体
  K.sectorShape = (r0, r1, a0, a1) => {
    const s = new THREE.Shape();
    s.moveTo(r1 * Math.cos(a0), r1 * Math.sin(a0));
    s.absarc(0, 0, r1, a0, a1, false);
    s.lineTo(r0 * Math.cos(a1), r0 * Math.sin(a1));
    s.absarc(0, 0, r0, a1, a0, true);
    s.closePath();
    return s;
  };
  K.ringShape = (r0, r1) => {
    const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2, false);
    if (r0 > 0) { const h = new THREE.Path(); h.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes.push(h); }
    return s;
  };
  K.polyShape = (pts, holes) => {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    (holes || []).forEach((h) => s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1])))));
    return s;
  };
  K.ellipsePts = (cx, cy, rx, ry, n, rot) => {
    const out = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0);
    for (let i = 0; i < (n || 16); i++) { const a = i / (n || 16) * Math.PI * 2; const x = rx * Math.cos(a), y = ry * Math.sin(a); out.push([cx + x * c - y * s, cy + x * s + y * c]); }
    return out;
  };
  // 折れ線（開いた線）を左右にずらす（2D）。dist>0 で進行方向の左側
  K.offsetLine = (pts, dist) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      out.push([pts[i][0] - ty * dist, pts[i][1] + tx * dist]);
    }
    return out;
  };
  // 折れ線を等間隔に打ち直す
  K.resample = (pts, step) => {
    const out = [pts[0].slice()]; let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let d = step - carry;
      while (d <= L) { const t = d / L; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); d += step; }
      carry = L - (d - step);
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  };

  // 複数の形を1つにまとめる（行列つき）
  K.merge = (items) => {
    let nV = 0, nI = 0;
    items.forEach((it) => { const g = it.g; nV += g.attributes.position.count; nI += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3);
    const idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
    let vo = 0, io = 0;
    items.forEach((it) => {
      const g = it.g, M = it.m || new THREE.Matrix4(); nm.getNormalMatrix(M);
      const gp = g.attributes.position, gn = g.attributes.normal, c = gp.count;
      for (let i = 0; i < c; i++) {
        v.fromBufferAttribute(gp, i).applyMatrix4(M); pos.set([v.x, v.y, v.z], (vo + i) * 3);
        if (gn) { n.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize(); nor.set([n.x, n.y, n.z], (vo + i) * 3); }
      }
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo; io += a.length; }
      else { for (let i = 0; i < c; i++) idx[io + i] = vo + i; io += c; }
      vo += c;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  };
  K.M = (x, y, z, rx, ry, rz, sx, sy, sz) => {
    const o = new THREE.Object3D();
    o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0);
    o.scale.set(sx || 1, sy === undefined ? (sx || 1) : sy, sz === undefined ? (sx || 1) : sz);
    o.updateMatrix(); return o.matrix.clone();
  };
  // 法線 n の向きへ +y を向けた行列
  const UP = new THREE.Vector3(0, 1, 0);
  K.Mdir = (p, n, s, spin) => {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(n[0], n[1], n[2]).normalize());
    if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
    const sc = Array.isArray(s) ? new THREE.Vector3(s[0], s[1], s[2]) : new THREE.Vector3(s || 1, s || 1, s || 1);
    return new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), q, sc);
  };

  // 断面に半分だけ顔を出す粒（裏は半球、表は平らな切り口）。plane z=z0、+z 側が手前
  K.cutBlob = (B, c, r, tissue, sid, z0, ring) => {
    const g = new THREE.Group();
    const back = new THREE.Mesh(K.cache("hemi" + r, () => new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).rotateX(-Math.PI / 2)), K.mat(tissue, "wet"));
    back.position.set(c[0], c[1], z0);
    const cap = new THREE.Mesh(K.cache("cap" + r, () => new THREE.CircleGeometry(r, 22)), K.mat(tissue, "clay"));
    cap.position.set(c[0], c[1], z0 + 0.004);
    g.add(back, cap);
    if (ring) {
      const inner = new THREE.Mesh(K.cache("cap" + (r * ring[0]).toFixed(3), () => new THREE.CircleGeometry(r * ring[0], 20)), K.mat(ring[1], "clay"));
      inner.position.set(c[0] + r * 0.12, c[1] + r * 0.1, z0 + 0.008);
      g.add(inner);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    return B.add(g, sid);
  };

  // 矢印（流れの向き）
  K.arrowGeo = () => K.cache("arrow", () => {
    const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8); shaft.rotateZ(-Math.PI / 2); shaft.translate(-0.03, 0, 0);
    const head = new THREE.ConeGeometry(0.045, 0.09, 12); head.rotateZ(-Math.PI / 2); head.translate(0.07, 0, 0);
    return K.merge([{ g: shaft }, { g: head }]);
  });

  // IgA（Y字×2＋J鎖の二量体、分泌成分つき）
  function dimerFn() {
    const segs = [];
    for (const d of [-1, 1]) {
      segs.push(S.capsule([0.014 * d, 0, 0], [0.056 * d, 0, 0], 0.0145, 0.0155));
      segs.push(S.capsule([0.052 * d, 0, 0], [0.116 * d, 0.054, 0], 0.014, 0.016));
      segs.push(S.capsule([0.052 * d, 0, 0], [0.116 * d, -0.054, 0], 0.014, 0.016));
    }
    segs.push(S.capsule([-0.02, -0.006, 0], [0.02, -0.006, 0], 0.0165, 0.0165));
    return S.union(segs, 0.012);
  }
  const igaCol = (x, y) => (Math.abs(x) < 0.024 && y < 0.016) ? S.hex(0xf2be38) : (Math.abs(x) > 0.068 ? S.hex(0xd64cb2) : S.hex(0x9c3d8a));
  K.igaGeo = () => K.cache("dIga", () => S.mesh(dimerFn(), [-0.145, -0.085, -0.042], [0.145, 0.085, 0.042], 30, { color: igaCol }));
  K.sigaGeo = () => K.cache("sIga", () => {
    const base = dimerFn();
    const sc = S.union([
      S.capsule([-0.05, 0.02, 0.02], [0.05, -0.02, 0.02], 0.011, 0.011),
      S.capsule([-0.05, -0.02, -0.02], [0.05, 0.02, -0.02], 0.011, 0.011)
    ], 0.008);
    return S.mesh((x, y, z) => S.smin(base(x, y, z), sc(x, y, z), 0.006), [-0.145, -0.085, -0.05], [0.145, 0.085, 0.05], 30, {
      color: (x, y, z) => sc(x, y, z) < base(x, y, z) + 0.003 ? S.hex(0x2ce0b8) : igaCol(x, y)
    });
  });
  K.igaPigrGeo = () => K.cache("igaPigr", () => {
    const base = dimerFn();
    const pg = S.union([S.capsule([-0.042, -0.025, 0], [0.042, -0.025, 0], 0.012, 0.012), S.capsule([0, -0.025, 0], [0, -0.075, 0], 0.011, 0.013)], 0.01);
    return S.mesh((x, y, z) => S.smin(base(x, y, z), pg(x, y, z), 0.008), [-0.145, -0.1, -0.045], [0.145, 0.085, 0.045], 30, {
      color: (x, y, z) => pg(x, y, z) < base(x, y, z) + 0.003 ? S.hex(0x28b8a0) : igaCol(x, y)
    });
  });
  // 細菌（桿菌・SDFカプセル）
  K.bacGeo = () => K.cache("bac_sdf", () => {
    const f = S.capsule([0, -0.052, 0], [0, 0.052, 0], 0.036, 0.036);
    return S.mesh(f, [-0.06, -0.11, -0.06], [0.06, 0.11, 0.06], 18, {
      color: K.aoTint(12, 0.08), ao: f, aoDist: 0.05, aoMin: 0.65
    });
  });
  // 赤血球
  K.rbcGeo = () => K.cache("rbc", () => {
    const f = (x, y, z) => { const q = Math.hypot(x, z); const ring = Math.hypot(q - 0.11, y) - 0.06; const disc = Math.max(q - 0.15, Math.abs(y) - 0.028); return S.smin(ring, disc, 0.04); };
    return S.mesh(f, [-0.2, -0.1, -0.2], [0.2, 0.1, 0.2], 26, { color: [1, 1, 1] });
  });

  // ===== 距離関数（SDF）共通ユーティリティ =====
  // 材質色（K.mat + vertexColors:true）と掛け合わせて使う自然な濃淡（HE切替対応）
  K.aoTint = (freq, amp) => {
    const fq = freq || 3.2, am = amp || 0.09;
    return (x, y, z) => {
      const n = S.fbm(x * fq + 3.1, y * fq + 1.7, z * fq + 5.3);
      const v = Math.max(0.80, Math.min(1.0, 0.96 + (n - 0.5) * am));
      return [v, v, v];
    };
  };

  // SDFプリミティブ（基本立体の置き換え・キャッシュ付き）
  K.sdfSphere = (r, res) => K.cache("sdf_sph_" + r.toFixed(4) + "_" + (res || 16), () => {
    const pad = r * 1.25 + 0.01;
    const f = S.sphere([0, 0, 0], r);
    return S.mesh(f, [-pad, -pad, -pad], [pad, pad, pad], res || 16, {
      color: K.aoTint(6, 0.06), ao: f, aoDist: r * 0.9, aoMin: 0.62
    });
  });
  K.sdfEllipsoid = (rx, ry, rz, res) => K.cache("sdf_ell_" + [rx, ry, rz].map((v) => v.toFixed(4)).join("_") + "_" + (res || 18), () => {
    const px = rx * 1.22 + 0.01, py = ry * 1.22 + 0.01, pz = rz * 1.22 + 0.01;
    const f = S.ellipsoid([0, 0, 0], [rx, ry, rz]);
    return S.mesh(f, [-px, -py, -pz], [px, py, pz], res || 18, {
      color: K.aoTint(5, 0.07), ao: f, aoDist: Math.min(rx, ry, rz) * 0.9, aoMin: 0.62
    });
  });
  K.sdfRoundBox = (w, h, d, r, res) => K.cache("sdf_rb_" + [w, h, d, r].map((v) => v.toFixed(4)).join("_") + "_" + (res || 22), () => {
    const rr = Math.min(r || 0.01, w * 0.45, h * 0.45, d * 0.45);
    const maxDim = Math.max(w, h, d);
    // 薄い板でもSurface Netsの格子解像度が足りなくならないよう評価時のみ最小厚みを確保して戻す
    const minEval = maxDim * 0.28;
    const sx = w < minEval ? minEval / w : 1;
    const sy = h < minEval ? minEval / h : 1;
    const sz = d < minEval ? minEval / d : 1;
    const ew = w * sx, eh = h * sy, ed = d * sz;
    const er = Math.min(rr * Math.max(sx, sy, sz), ew * 0.42, eh * 0.42, ed * 0.42);
    const pad = maxDim * 0.08 + 0.02;
    const f = S.roundBox([0, 0, 0], [ew * 0.5, eh * 0.5, ed * 0.5], er);
    const g = S.mesh(f, [-ew * 0.5 - pad, -eh * 0.5 - pad, -ed * 0.5 - pad], [ew * 0.5 + pad, eh * 0.5 + pad, ed * 0.5 + pad], res || 22, {
      color: K.aoTint(2.5, 0.04), ao: f, aoDist: minEval * 0.6, aoMin: 0.82
    });
    if (sx !== 1 || sy !== 1 || sz !== 1) {
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      const isx = 1 / sx, isy = 1 / sy, isz = 1 / sz;
      for (let i = 0; i < p.length; i += 3) {
        p[i] *= isx; p[i + 1] *= isy; p[i + 2] *= isz;
        const nx = n[i] * sx, ny = n[i + 1] * sy, nz = n[i + 2] * sz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        n[i] = nx / nl; n[i + 1] = ny / nl; n[i + 2] = nz / nl;
      }
      g.computeBoundingSphere();
    }
    return g;
  });
  K.sdfCapsule = (r, halfH, res) => K.cache("sdf_cap_" + r.toFixed(4) + "_" + halfH.toFixed(4) + "_" + (res || 16), () => {
    const pr = r * 1.3 + 0.008, ph = halfH + r * 1.3 + 0.008;
    const f = S.capsule([0, -halfH, 0], [0, halfH, 0], r, r);
    return S.mesh(f, [-pr, -ph, -pr], [pr, ph, pr], res || 16, {
      color: K.aoTint(8, 0.07), ao: f, aoDist: r * 1.2, aoMin: 0.65
    });
  });
  K.sdfTorus = (R, r, axis, res) => K.cache("sdf_tor_" + R.toFixed(4) + "_" + r.toFixed(4) + "_" + (axis || "z") + "_" + (res || 22), () => {
    const p1 = R + r * 1.5 + 0.01, p2 = r * 1.8 + 0.01;
    const f = S.torus([0, 0, 0], R, r, axis || "z");
    const bmin = axis === "x" ? [-p2, -p1, -p1] : axis === "y" ? [-p1, -p2, -p1] : [-p1, -p1, -p2];
    const bmax = axis === "x" ? [p2, p1, p1] : axis === "y" ? [p1, p2, p1] : [p1, p1, p2];
    return S.mesh(f, bmin, bmax, res || 22, {
      color: K.aoTint(6, 0.06), ao: f, aoDist: r * 1.5, aoMin: 0.65
    });
  });
  // 有機的な絨毛（底面 y=0 から +y へ伸びる。leaf=葉状, half=前面半割）
  K.sdfVillus = (L, r, leaf, half, res) => {
    const key = ["sdf_vil", L.toFixed(3), r.toFixed(3), leaf ? 1 : 0, half ? 1 : 0, res || 22].join("_");
    return K.cache(key, () => {
      const sx = leaf ? 1.34 : 1.0, sz = leaf ? 0.72 : 1.0;
      const isx = 1 / sx, isz = 1 / sz;
      const cap = S.capsule([0, r * 0.45, 0], [0, Math.max(r * 0.55, L - r * 0.95), 0], r * 1.06, r * 0.86);
      const base = S.ellipsoid([0, -0.01, 0], [r * 1.32, r * 0.48, r * 1.32]);
      const f = (x, y, z) => {
        const lx = x * isx, lz = z * isz;
        let d = S.smin(cap(lx, y, lz), base(lx, y, lz), r * 0.45) * Math.min(sx, sz);
        d += (S.fbm(x * 7.5 + 1.3, y * 7.5 + 2.7, z * 7.5 + 4.1) - 0.5) * r * 0.08;
        d = S.smax(d, -(y + 0.02), r * 0.16);
        if (half) d = S.smax(d, z, r * 0.10);
        return d;
      };
      const px = r * 1.48 * sx + 0.02, pz = r * 1.48 * sz + 0.02;
      return S.mesh(f, [-px, -0.04, -pz], [px, L + 0.03, half ? 0.03 : pz], res || 22, {
        color: K.aoTint(6.0, 0.08), ao: f, aoDist: r * 1.3, aoMin: 0.56
      });
    });
  };
  // ドーム（パイエル板など：y>=0 のドーム、half=前面半割）
  K.sdfDome = (rx, ry, rz, half, res) => {
    const key = ["sdf_dome", rx.toFixed(3), ry.toFixed(3), rz.toFixed(3), half ? 1 : 0, res || 24].join("_");
    return K.cache(key, () => {
      const ell = S.ellipsoid([0, 0, 0], [rx, ry, rz]);
      const f = (x, y, z) => {
        let d = S.smax(ell(x, y, z), -(y + 0.015), Math.min(rx, ry, rz) * 0.14);
        d += (S.fbm(x * 8 + 2, y * 8 + 5, z * 8 + 1) - 0.5) * 0.008;
        if (half) d = S.smax(d, z, Math.min(rx, ry, rz) * 0.08);
        return d;
      };
      const px = rx + 0.03, py = ry + 0.03, pz = rz + 0.03;
      return S.mesh(f, [-px, -0.04, -pz], [px, py, half ? 0.03 : pz], res || 24, {
        color: K.aoTint(7.0, 0.08), ao: f, aoDist: Math.min(rx, ry, rz) * 0.8, aoMin: 0.58
      });
    });
  };

  // 一体SDFメッシュをスカラー場 valFn(x,y,z) のしきい値列で三角形レベルに厳密分割（継ぎ目・ギザギザゼロ）
  // bands: [{ max, key, tissue, sid }, ...]（昇順、末尾は max: Infinity）
  K.splitByBands = (geo, valFn, bands) => {
    const pArr = geo.attributes.position.array;
    const nArr = geo.attributes.normal.array;
    const cArr = geo.attributes.color.array;
    const iArr = geo.index.array;
    const nV0 = pArr.length / 3;
    const pos = Array.from(pArr);
    const nor = Array.from(nArr);
    const col = Array.from(cArr);
    const val = new Array(nV0);
    for (let i = 0; i < nV0; i++) {
      const i3 = i * 3;
      val[i] = valFn(pos[i3], pos[i3 + 1], pos[i3 + 2]);
    }
    const lerpV = (ia, ib, t, tv) => {
      const a3 = ia * 3, b3 = ib * 3;
      const idx = val.length;
      pos.push(pos[a3] + (pos[b3] - pos[a3]) * t, pos[a3 + 1] + (pos[b3 + 1] - pos[a3 + 1]) * t, pos[a3 + 2] + (pos[b3 + 2] - pos[a3 + 2]) * t);
      let nx = nor[a3] + (nor[b3] - nor[a3]) * t;
      let ny = nor[a3 + 1] + (nor[b3 + 1] - nor[a3 + 1]) * t;
      let nz = nor[a3 + 2] + (nor[b3 + 2] - nor[a3 + 2]) * t;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / nl, ny / nl, nz / nl);
      col.push(col[a3] + (col[b3] - col[a3]) * t, col[a3 + 1] + (col[b3 + 1] - col[a3 + 1]) * t, col[a3 + 2] + (col[b3 + 2] - col[a3 + 2]) * t);
      val.push(tv);
      return idx;
    };

    let tris = Array.from(iArr);
    const EPS = 1e-6;
    for (let b = 0; b < bands.length - 1; b++) {
      const T = bands[b].max;
      const edgeCache = new Map();
      const splitEdge = (ia, ib) => {
        const key = ia < ib ? ia * 4294967296 + ib : ib * 4294967296 + ia;
        let hit = edgeCache.get(key);
        if (hit !== undefined) return hit;
        const va = val[ia], vb = val[ib];
        const t = Math.max(0, Math.min(1, (T - va) / (vb - va)));
        hit = lerpV(ia, ib, t, T);
        edgeCache.set(key, hit);
        return hit;
      };
      const next = [];
      for (let i = 0; i < tris.length; i += 3) {
        let a = tris[i], bb = tris[i + 1], c = tris[i + 2];
        let va = val[a], vb = val[bb], vc = val[c];
        const sa = va < T - EPS ? -1 : (va > T + EPS ? 1 : 0);
        const sb = vb < T - EPS ? -1 : (vb > T + EPS ? 1 : 0);
        const sc = vc < T - EPS ? -1 : (vc > T + EPS ? 1 : 0);
        const hasNeg = sa < 0 || sb < 0 || sc < 0;
        const hasPos = sa > 0 || sb > 0 || sc > 0;
        if (!hasNeg || !hasPos) { next.push(a, bb, c); continue; }
        // 1頂点が T 上にある場合：残りの1辺だけ分割
        if (sa === 0 || sb === 0 || sc === 0) {
          if (sa === 0) { const t = a; a = c; c = bb; bb = t; }
          else if (sc === 0) { const t = c; c = a; a = bb; bb = t; }
          // 今 bb が T 上、a と c が反対側
          const p = splitEdge(a, c);
          next.push(a, bb, p, bb, c, p);
          continue;
        }
        // 1頂点が片側、2頂点が反対側：単独頂点を a に回転
        const loneNeg = (sa < 0 && sb > 0 && sc > 0) || (sb < 0 && sa > 0 && sc > 0) || (sc < 0 && sa > 0 && sb > 0);
        const targetSign = loneNeg ? -1 : 1;
        if (sb === targetSign) { const t = a; a = bb; bb = c; c = t; }
        else if (sc === targetSign) { const t = c; c = bb; bb = a; a = t; }
        const p1 = splitEdge(a, bb);
        const p2 = splitEdge(a, c);
        next.push(a, p1, p2, p1, bb, c, p1, c, p2);
      }
      tris = next;
    }

    const buckets = bands.map(() => []);
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i], bb = tris[i + 1], c = tris[i + 2];
      const avg = (val[a] + val[bb] + val[c]) / 3;
      let bi = bands.length - 1;
      for (let b = 0; b < bands.length - 1; b++) {
        if (avg < bands[b].max) { bi = b; break; }
      }
      buckets[bi].push(a, bb, c);
    }
    const out = [];
    const totalV = val.length;
    for (let b = 0; b < bands.length; b++) {
      const src = buckets[b];
      if (!src.length) continue;
      const map = new Int32Array(totalV).fill(-1);
      const nPos = [], nNor = [], nCol = [], nIdx = [];
      let nextV = 0;
      for (let i = 0; i < src.length; i++) {
        const ov = src[i];
        let nv = map[ov];
        if (nv < 0) {
          nv = nextV++;
          map[ov] = nv;
          const o3 = ov * 3;
          nPos.push(pos[o3], pos[o3 + 1], pos[o3 + 2]);
          nNor.push(nor[o3], nor[o3 + 1], nor[o3 + 2]);
          nCol.push(col[o3], col[o3 + 1], col[o3 + 2]);
        }
        nIdx.push(nv);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(nPos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nNor, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(nCol, 3));
      g.setIndex(nIdx);
      g.computeBoundingSphere();
      K.shared(g);
      out.push({ key: bands[b].key || bands[b].tissue, tissue: bands[b].tissue, sid: bands[b].sid, geo: g });
    }
    return out;
  };

  // 腸壁の厚みパラメータ P と深さ h（漿膜=0、内腔側が+）を 0..7 の連続層座標へ変換
  K.wallLayerCoord = (P, h, longT) => {
    const lT = longT !== undefined ? longT : P.long;
    const h1 = P.serosa;
    const h2 = h1 + lT;
    const h3 = h2 + P.circ;
    const h4 = h3 + P.sub;
    const h5 = h4 + P.mm;
    const h6 = h5 + Math.max(0.01, P.muc - P.epi);
    const h7 = h5 + P.muc;
    if (h < h1) return h / (h1 || 1e-4);
    if (h < h2) return 1 + (h - h1) / (lT || 1e-4);
    if (h < h3) return 2 + (h - h2) / (P.circ || 1e-4);
    if (h < h4) return 3 + (h - h3) / (P.sub || 1e-4);
    if (h < h5) return 4 + (h - h4) / (P.mm || 1e-4);
    if (h < h6) return 5 + (h - h5) / ((h6 - h5) || 1e-4);
    return 6 + (h - h6) / ((h7 - h6) || 1e-4);
  };
  K.WALL_BANDS = (serosaSid) => [
    { max: 1, key: "serosa", tissue: "serosa", sid: serosaSid || "serosa" },
    { max: 2, key: "long", tissue: "long", sid: "longitudinal_muscle" },
    { max: 3, key: "circ", tissue: "circ", sid: "circular_muscle" },
    { max: 4, key: "sub", tissue: "sub", sid: "submucosa" },
    { max: 5, key: "mm", tissue: "mm", sid: "muscularis_mucosae" },
    { max: 6, key: "lp", tissue: "lp", sid: "lamina_propria" },
    { max: Infinity, key: "epi", tissue: "epi", sid: "epithelium" }
  ];

  // 複数の頂点カラー付きSDFジオメトリを1つにまとめる
  K.mergeColorGeos = (geos) => {
    let totalV = 0, totalI = 0;
    for (const g of geos) { totalV += g.attributes.position.count; totalI += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(totalV * 3), nor = new Float32Array(totalV * 3), col = new Float32Array(totalV * 3);
    const idx = totalV > 65535 ? new Uint32Array(totalI) : new Uint16Array(totalI);
    let vo = 0, io = 0;
    for (const g of geos) {
      const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array;
      const nv = p.length / 3;
      pos.set(p, vo * 3); nor.set(n, vo * 3); col.set(c, vo * 3);
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo; io += a.length; }
      else { for (let i = 0; i < nv; i++) idx[io + i] = vo + i; io += nv; }
      vo += nv;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    out.setAttribute("color", new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return K.shared(out);
  };

  window.GutKit = K;
})();
