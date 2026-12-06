// 腸管アトラス：L1 消化管全体（採取部位）／L2 切り方（輪切り・縦切り・スイスロール・生検）
(function () {
  const K = window.GutKit, S = K.S;
  const L = (window.GutLevels = window.GutLevels || []);

  // 蛇行する小腸の経路（行ったり来たり・L2以降互換）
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
  // 折り返しに丸みを持たせた自然な小腸コイル経路（startDir: +1=左→右, -1=右→左）
  function organicCoil(x0, x1, yTop, yBot, rows, zAmp, ph, startDir) {
    const pts = [];
    const dy = (yTop - yBot) / (rows - 1);
    const turnOut = dy * 0.34;
    for (let r = 0; r < rows; r++) {
      const y = yTop - r * dy;
      const dir = ((r % 2 === 0) ? 1 : -1) * (startDir || 1);
      const shrink = (r === 0 || r === rows - 1) ? 0.08 : 0;
      const xa = x0 + (x1 - x0) * shrink, xb = x1 - (x1 - x0) * shrink;
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = dir > 0 ? xa + (xb - xa) * t : xb - (xb - xa) * t;
        const wob = Math.sin(t * Math.PI * 1.6 + r * 1.9 + ph) * dy * 0.12;
        const z = Math.sin(t * Math.PI * 2.4 + r * 1.5 + ph) * zAmp;
        pts.push([x, y + wob, z]);
      }
      if (r < rows - 1) {
        const yMid = y - dy * 0.5;
        const endX = dir > 0 ? xb + turnOut : xa - turnOut;
        const zTurn = Math.sin((r + 0.5) * 1.7 + ph) * zAmp * 0.6;
        pts.push([endX, yMid, zTurn]);
      }
    }
    return pts;
  }
  // 経路の t 範囲 [a,b] を取り出す
  function subPts(curve, a, b, n) { const out = []; const v = new THREE.Vector3(); for (let i = 0; i <= n; i++) { curve.getPointAt(a + (b - a) * i / n, v); out.push([v.x, v.y, v.z]); } return out; }

  // ===== L1用 SDF 管・メッシュ分割ユーティリティ =====
  // Catmull-Rom曲線から高速評価用の平板配列カプセル列を作る
  function buildTubeData(pts, rFn, nSeg, padExtra) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const n = nSeg || 48;
    const ax = new Float32Array(n), ay = new Float32Array(n), az = new Float32Array(n);
    const bx = new Float32Array(n), by = new Float32Array(n), bz = new Float32Array(n);
    const inv = new Float32Array(n), invL = new Float32Array(n);
    const ra = new Float32Array(n), dr = new Float32Array(n), t0 = new Float32Array(n);
    const mnx = new Float32Array(n), mxx = new Float32Array(n);
    const mny = new Float32Array(n), mxy = new Float32Array(n);
    const mnz = new Float32Array(n), mxz = new Float32Array(n);
    const pad = padExtra || 0;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    const pA = new THREE.Vector3(), pB = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const ta = i / n, tb = (i + 1) / n;
      curve.getPointAt(ta, pA); curve.getPointAt(tb, pB);
      const rA = typeof rFn === "function" ? rFn(ta) : rFn;
      const rB = typeof rFn === "function" ? rFn(tb) : rFn;
      const rM = Math.max(rA, rB) + pad;
      ax[i] = pA.x; ay[i] = pA.y; az[i] = pA.z;
      const dx = pB.x - pA.x, dy = pB.y - pA.y, dz = pB.z - pA.z;
      bx[i] = dx; by[i] = dy; bz[i] = dz;
      const l2 = dx * dx + dy * dy + dz * dz || 1e-9;
      inv[i] = 1 / l2; invL[i] = 1 / Math.sqrt(l2);
      ra[i] = rA; dr[i] = rB - rA; t0[i] = ta;
      mnx[i] = Math.min(pA.x, pB.x) - rM; mxx[i] = Math.max(pA.x, pB.x) + rM;
      mny[i] = Math.min(pA.y, pB.y) - rM; mxy[i] = Math.max(pA.y, pB.y) + rM;
      mnz[i] = Math.min(pA.z, pB.z) - rM; mxz[i] = Math.max(pA.z, pB.z) + rM;
      if (mnx[i] < x0) x0 = mnx[i]; if (mxx[i] > x1) x1 = mxx[i];
      if (mny[i] < y0) y0 = mny[i]; if (mxy[i] > y1) y1 = mxy[i];
      if (mnz[i] < z0) z0 = mnz[i]; if (mxz[i] > z1) z1 = mxz[i];
    }
    // XY平面の粗い空間格子（管の近傍0.42以内のカプセルだけを引く高速化）
    const gPad = 0.42, gxN = 14, gyN = 16;
    const gx0 = x0 - gPad, gy0 = y0 - gPad;
    const gxW = Math.max(1e-4, (x1 + gPad) - gx0), gyH = Math.max(1e-4, (y1 + gPad) - gy0);
    const invGx = gxN / gxW, invGy = gyN / gyH;
    const cells = new Array(gxN * gyN);
    for (let c = 0; c < cells.length; c++) cells[c] = [];
    for (let i = 0; i < n; i++) {
      const ix0 = Math.max(0, Math.floor((mnx[i] - gPad - gx0) * invGx));
      const ix1 = Math.min(gxN - 1, Math.floor((mxx[i] + gPad - gx0) * invGx));
      const iy0 = Math.max(0, Math.floor((mny[i] - gPad - gy0) * invGy));
      const iy1 = Math.min(gyN - 1, Math.floor((mxy[i] + gPad - gy0) * invGy));
      for (let iy = iy0; iy <= iy1; iy++) {
        const row = iy * gxN;
        for (let ix = ix0; ix <= ix1; ix++) cells[row + ix].push(i);
      }
    }
    const grid = cells.map((a) => new Int16Array(a));
    return {
      curve, n, dt: 1 / n, ax, ay, az, bx, by, bz, inv, invL, ra, dr, t0,
      mnx, mxx, mny, mxy, mnz, mxz, x0, y0, z0, x1, y1, z1,
      gPad, gxN, gyN, gx0, gy0, invGx, invGy, grid
    };
  }
  function evalTube(tb, x, y, z) {
    const ox = x < tb.x0 ? tb.x0 - x : (x > tb.x1 ? x - tb.x1 : 0);
    const oy = y < tb.y0 ? tb.y0 - y : (y > tb.y1 ? y - tb.y1 : 0);
    const oz = z < tb.z0 ? tb.z0 - z : (z > tb.z1 ? z - tb.z1 : 0);
    const od2 = ox * ox + oy * oy + oz * oz;
    if (od2 > tb.gPad * tb.gPad) return Math.sqrt(od2);
    const ix = ((x - tb.gx0) * tb.invGx) | 0;
    const iy = ((y - tb.gy0) * tb.invGy) | 0;
    if (ix < 0 || ix >= tb.gxN || iy < 0 || iy >= tb.gyN) return tb.gPad;
    const list = tb.grid[iy * tb.gxN + ix];
    const len = list.length;
    if (len === 0) return tb.gPad;
    let best = tb.gPad;
    const ax = tb.ax, ay = tb.ay, az = tb.az, bx = tb.bx, by = tb.by, bz = tb.bz;
    const inv = tb.inv, ra = tb.ra, dr = tb.dr;
    const mnx = tb.mnx, mxx = tb.mxx, mny = tb.mny, mxy = tb.mxy, mnz = tb.mnz, mxz = tb.mxz;
    for (let k = 0; k < len; k++) {
      const i = list[k];
      const lim = best > 0 ? best : 0;
      const ex = x < mnx[i] ? mnx[i] - x : (x > mxx[i] ? x - mxx[i] : 0);
      if (ex > lim) continue;
      const ey = y < mny[i] ? mny[i] - y : (y > mxy[i] ? y - mxy[i] : 0);
      if (ey > lim) continue;
      const ez = z < mnz[i] ? mnz[i] - z : (z > mxz[i] ? z - mxz[i] : 0);
      if (ez > lim || ex * ex + ey * ey + ez * ez > lim * lim) continue;
      const pax = x - ax[i], pay = y - ay[i], paz = z - az[i];
      let u = (pax * bx[i] + pay * by[i] + paz * bz[i]) * inv[i];
      if (u < 0) u = 0; else if (u > 1) u = 1;
      const dx = pax - bx[i] * u, dy = pay - by[i] * u, dz = paz - bz[i] * u;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra[i] + dr[i] * u);
      if (d < best) best = d;
    }
    return best;
  }
  // 表面の色付け・部位判定用：最近接点の距離・曲線パラメータ t・周方向角情報を返す
  function evalTubeInfo(tb, x, y, z) {
    const ox = x < tb.x0 ? tb.x0 - x : (x > tb.x1 ? x - tb.x1 : 0);
    const oy = y < tb.y0 ? tb.y0 - y : (y > tb.y1 ? y - tb.y1 : 0);
    const oz = z < tb.z0 ? tb.z0 - z : (z > tb.z1 ? z - tb.z1 : 0);
    const od2 = ox * ox + oy * oy + oz * oz;
    if (od2 > tb.gPad * tb.gPad) return { d: Math.sqrt(od2), t: 0, dx: 0, dy: 0, dz: 1, idx: 0 };
    const ix = ((x - tb.gx0) * tb.invGx) | 0;
    const iy = ((y - tb.gy0) * tb.invGy) | 0;
    if (ix < 0 || ix >= tb.gxN || iy < 0 || iy >= tb.gyN) return { d: tb.gPad, t: 0, dx: 0, dy: 0, dz: 1, idx: 0 };
    const list = tb.grid[iy * tb.gxN + ix];
    const len = list.length;
    if (len === 0) return { d: tb.gPad, t: 0, dx: 0, dy: 0, dz: 1, idx: 0 };
    let best = tb.gPad, bestT = 0, bdx = 0, bdy = 0, bdz = 1, bIdx = 0;
    const ax = tb.ax, ay = tb.ay, az = tb.az, bx = tb.bx, by = tb.by, bz = tb.bz;
    const inv = tb.inv, ra = tb.ra, dr = tb.dr, t0 = tb.t0, dt = tb.dt;
    const mnx = tb.mnx, mxx = tb.mxx, mny = tb.mny, mxy = tb.mxy, mnz = tb.mnz, mxz = tb.mxz;
    for (let k = 0; k < len; k++) {
      const i = list[k];
      const lim = best > 0 ? best : 0;
      const ex = x < mnx[i] ? mnx[i] - x : (x > mxx[i] ? x - mxx[i] : 0);
      if (ex > lim) continue;
      const ey = y < mny[i] ? mny[i] - y : (y > mxy[i] ? y - mxy[i] : 0);
      if (ey > lim) continue;
      const ez = z < mnz[i] ? mnz[i] - z : (z > mxz[i] ? z - mxz[i] : 0);
      if (ez > lim || ex * ex + ey * ey + ez * ez > lim * lim) continue;
      const pax = x - ax[i], pay = y - ay[i], paz = z - az[i];
      let u = (pax * bx[i] + pay * by[i] + paz * bz[i]) * inv[i];
      if (u < 0) u = 0; else if (u > 1) u = 1;
      const dx = pax - bx[i] * u, dy = pay - by[i] * u, dz = paz - bz[i] * u;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra[i] + dr[i] * u);
      if (d < best) { best = d; bestT = t0[i] + u * dt; bdx = dx; bdy = dy; bdz = dz; bIdx = i; }
    }
    return { d: best, t: bestT, dx: bdx, dy: bdy, dz: bdz, idx: bIdx };
  }
  // ヒト結腸の結腸ヒモ（3本の縦走筋帯）のねじれない周方向角 cos(3θ)
  function colonTaeniaCos3(tb, info) {
    const i = info.idx, il = tb.invL[i];
    const tx = tb.bx[i] * il, ty = tb.by[i] * il, tz = tb.bz[i] * il;
    // 前面(+Z)を接線に直交投影して安定した基準軸を作る
    let fx = -tx * tz, fy = -ty * tz, fz = 1 - tz * tz;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    const sx = ty * fz - tz * fy, sy = tz * fx - tx * fz, sz = tx * fy - ty * fx;
    const c = info.dx * fx + info.dy * fy + info.dz * fz;
    const s = info.dx * sx + info.dy * sy + info.dz * sz;
    const rl = Math.hypot(c, s) || 1;
    const ca = c / rl, sa = s / rl;
    // cos(3θ) = 4 cos^3(θ) - 3 cos(θ)
    return 4 * ca * ca * ca - 3 * ca;
  }
  // 1つの一体SDFメッシュを三角形重心で臓器別に分割（境界の頂点位置・法線・色は完全一致で継ぎ目ゼロ）
  function splitGeometryBySid(geo, classifyFn) {
    const pos = geo.attributes.position.array;
    const nor = geo.attributes.normal.array;
    const col = geo.attributes.color.array;
    const idx = geo.index.array;
    const buckets = {};
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
      const cy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
      const cz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
      const sid = classifyFn(cx, cy, cz);
      (buckets[sid] || (buckets[sid] = [])).push(a, b, c);
    }
    const out = {};
    for (const sid of Object.keys(buckets)) {
      const src = buckets[sid];
      const map = new Int32Array(pos.length / 3).fill(-1);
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
      out[sid] = g;
    }
    return out;
  }
  // 複数の頂点カラー付きSDFジオメトリを1つにまとめる
  function mergeColorGeos(geos) {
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
  }
  // 肝臓アトラス風の柔らかい有機色むら（sRGB 0..1）
  function organicTint(hexA, hexB, x, y, z, freq) {
    const fq = freq || 2.4;
    const n = S.fbm(x * fq + 3.1, y * fq + 1.7, z * fq + 5.3);
    return S.mix(S.hex(hexA), S.hex(hexB), n);
  }

  // L1 臓器データ（動物種ごとにSDFメッシュを1回生成してキャッシュ）
  const L1_CACHE = {};
  function getL1Organs(sp) {
    if (L1_CACHE[sp]) return L1_CACHE[sp];
    const human = sp === "human";
    let esophPts, esophR, stomachSDF, siPts, siR, duoFrac, jejEndFrac;
    let cecumPts, cecumRFn, appendixPts, colonPts, colonR, colonRFn, icPos, bmin, bmax, res;

    if (!human) {
      // ---- マウス ----
      esophPts = [[0.62, 3.56, -0.06], [0.68, 3.06, -0.02], [0.78, 2.62, 0.02]];
      esophR = 0.095;
      const foreSt = S.ellipsoid([1.28, 2.38, 0.0], [0.60, 0.48, 0.44]);   // 前胃（腺のない部分）
      const glandSt = S.ellipsoid([0.56, 2.16, 0.02], [0.58, 0.45, 0.42]); // 腺胃
      const pylorus = S.capsule([0.28, 2.08, 0.04], [-0.04, 2.02, 0.08], 0.27, 0.145);
      const stBase = S.union([foreSt, glandSt, pylorus], 0.28);
      stomachSDF = (x, y, z) => {
        let d = stBase(x, y, z);
        // 前胃と腺胃の境目（限界隆起）にわずかな有機的くびれ
        if (x > 0.72 && x < 1.12 && y > 1.72 && y < 2.90) {
          const rx = (x - 0.92) / 0.085;
          const ridge = Math.exp(-rx * rx);
          d += 0.018 * ridge;
        }
        return d + (S.fbm(x * 2.2 + 5, y * 2.2 + 3, z * 2.2 + 7) - 0.5) * 0.012;
      };
      const duo = [
        [-0.04, 2.02, 0.08], [-0.46, 1.94, 0.14], [-0.88, 1.66, 0.18],
        [-1.06, 1.24, 0.16], [-1.02, 0.88, 0.12], [-1.22, 0.66, 0.08]
      ];
      // 5段の柔らかなコイル（左→右で始まり、5段目も左→右でそのまま盲腸へ自然に接続）
      const loops = organicCoil(-1.32, 1.12, 0.56, -1.24, 5, 0.14, 0.5, 1);
      siPts = duo.concat(loops, [[1.32, -1.25, 0.06], [1.54, -1.25, 0.06]]);
      siR = 0.132;
      duoFrac = 0.12;
      jejEndFrac = 0.55;
      cecumPts = [
        [1.42, -1.22, 0.06], [1.80, -1.24, 0.08], [2.16, -1.48, 0.06],
        [2.28, -1.90, 0.04], [2.04, -2.30, 0.02], [1.66, -2.38, 0.02]
      ];
      cecumRFn = (t) => 0.34 + 0.09 * Math.sin(t * Math.PI * 0.85) - 0.12 * t * t;
      colonPts = [
        [1.52, -1.04, 0.04], [1.96, -0.68, 0.02], [2.16, 0.12, -0.06], [2.02, 0.96, -0.16],
        [1.50, 1.38, -0.24], [0.42, 1.46, -0.26], [-0.85, 1.44, -0.26], [-1.72, 1.06, -0.16],
        [-2.02, 0.20, -0.04], [-1.96, -0.88, 0.04], [-1.56, -1.82, 0.05], [-0.82, -2.48, 0.04],
        [-0.36, -2.88, 0.02], [-0.25, -3.28, 0.0]
      ];
      colonR = 0.155;
      colonRFn = (t) => {
        const base = colonR * (t < 0.08 ? 1.42 - 5.25 * t : 1);
        if (t > 0.60 && t < 0.93) {
          const u = (t - 0.60) / 0.33;
          const env = S.smooth(0, 0.08, u) * (1 - S.smooth(0.90, 1.0, u));
          const pel = Math.pow(Math.max(0, Math.sin(u * Math.PI * 5.5)), 2);
          return base * (1 + 0.34 * env * pel);
        }
        return base;
      };
      icPos = [1.46, -1.24, 0.06];
      bmin = [-2.32, -3.52, -0.62]; bmax = [2.68, 3.74, 0.62]; res = 176;
    } else {
      // ---- ヒト ----
      esophPts = [[0.74, 4.34, -0.08], [0.80, 3.74, -0.04], [0.94, 3.26, 0.0]];
      esophR = 0.125;
      const stBase = S.union([
        S.ellipsoid([1.38, 3.16, 0.0], [0.54, 0.48, 0.44]),
        S.capsule([1.36, 3.07, 0.0], [1.42, 2.38, 0.02], 0.52, 0.47),
        S.capsule([1.42, 2.38, 0.02], [0.82, 1.96, 0.04], 0.47, 0.34),
        S.capsule([0.82, 1.96, 0.04], [0.06, 2.08, -0.06], 0.34, 0.18)
      ], 0.28);
      stomachSDF = (x, y, z) => stBase(x, y, z) + (S.fbm(x * 2.0 + 3, y * 2.0 + 7, z * 2.0 + 2) - 0.5) * 0.014;
      const duo = [
        [0.06, 2.08, -0.06], [-0.46, 2.04, -0.14], [-0.94, 1.78, -0.20],
        [-1.04, 1.24, -0.22], [-0.64, 0.84, -0.16], [0.05, 0.82, -0.08], [0.64, 0.92, 0.02]
      ];
      // 5段コイル（右→左で始まり、下段も右→左で左下の盲腸へ自然につながる）
      const loops = organicCoil(-1.30, 1.30, 0.54, -1.44, 5, 0.16, 1.1, -1);
      siPts = duo.concat(loops, [[-1.62, -1.56, 0.02], [-2.02, -1.58, 0.02]]);
      siR = 0.165;
      duoFrac = 0.135;
      jejEndFrac = 0.56;
      cecumPts = [[-2.24, -1.48, 0.02], [-2.24, -1.78, 0.02], [-2.22, -2.02, 0.02]];
      cecumRFn = (t) => 0.42 - 0.04 * t;
      appendixPts = [[-2.14, -2.06, 0.03], [-2.02, -2.52, 0.10], [-1.74, -2.82, 0.16], [-1.48, -2.72, 0.18]];
      colonPts = [
        [-2.24, -1.48, 0.02], [-2.34, -0.52, 0.02], [-2.36, 0.64, 0.02], [-2.12, 1.44, 0.08],
        [-1.34, 1.42, 0.24], [-0.18, 1.12, 0.34], [0.98, 1.14, 0.34], [1.96, 1.54, 0.14],
        [2.36, 1.32, 0.02], [2.42, 0.16, 0.02], [2.32, -1.16, 0.06], [1.92, -1.94, 0.12],
        [1.06, -1.90, 0.18], [0.50, -2.28, 0.12], [0.14, -2.76, 0.04], [0.06, -3.32, 0.0]
      ];
      colonR = 0.265;
      colonRFn = (t) => {
        const base = colonR * (t > 0.92 ? 1.16 : 1);
        if (t > 0.02 && t < 0.87) {
          const u = (t - 0.02) / 0.85;
          const env = S.smooth(0, 0.04, u) * (1 - S.smooth(0.92, 1.0, u));
          const hau = -0.13 + 0.19 * Math.pow(Math.abs(Math.sin(u * Math.PI * 25)), 0.62);
          return base * (1 + env * hau);
        }
        return base;
      };
      icPos = [-2.00, -1.58, 0.02];
      bmin = [-2.82, -3.56, -0.70]; bmax = [2.86, 4.52, 0.72]; res = 188;
    }

    const esophTB = buildTubeData(esophPts, esophR, 14);
    const siTB = buildTubeData(siPts, (t) => t < duoFrac ? siR * (1.08 - 0.08 * S.smooth(duoFrac - 0.03, duoFrac, t)) : siR, 108);
    const cecumTB = buildTubeData(cecumPts, cecumRFn, 22);
    const appendixTB = appendixPts ? buildTubeData(appendixPts, (t) => 0.088 - 0.014 * t, 14) : null;
    const colonTB = buildTubeData(colonPts, colonRFn, human ? 112 : 76, human ? 0.04 : 0.01);

    // サブ曲線とパイエル板ラベル位置（軽量なので常に計算）
    const duoCurve = new THREE.CatmullRomCurve3(subPts(siTB.curve, 0, duoFrac, 40).map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const jejCurve = new THREE.CatmullRomCurve3(subPts(siTB.curve, duoFrac, jejEndFrac, 90).map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const ileCurve = new THREE.CatmullRomCurve3(subPts(siTB.curve, jejEndFrac, 1, 90).map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const ppSpots = [];
    const npp = human ? 11 : 8;
    const vTmp = new THREE.Vector3(), tgTmp = new THREE.Vector3(), upTmp = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < npp; i++) {
      const t = human ? 0.52 + 0.43 * i / (npp - 1) : 0.22 + 0.72 * i / (npp - 1);
      siTB.curve.getPointAt(t, vTmp); siTB.curve.getTangentAt(t, tgTmp);
      const nrm = upTmp.clone().addScaledVector(tgTmp, -tgTmp.z).normalize();
      ppSpots.push([vTmp.x + nrm.x * (siR + 0.02), vTmp.y + nrm.y * (siR + 0.02), vTmp.z + nrm.z * (siR + 0.02)]);
    }

    // 事前ベイク済みジオメトリが揃っていれば S.mesh をスキップして即返す
    const sids = human ? ["esophagus", "stomach", "duodenum", "jejunum", "ileum", "cecum", "colon", "appendix"]
                       : ["esophagus", "stomach", "duodenum", "jejunum", "ileum", "cecum", "colon"];
    const bakedOrgans = {};
    let allBaked = true;
    for (const sid of sids) {
      const hit = K.cachePeek(`l1_org_${sp}_${sid}`);
      if (hit) bakedOrgans[sid] = hit; else { allBaked = false; break; }
    }
    const bakedPP = allBaked ? K.cachePeek(`l1_pp_${sp}`) : null;
    const bakedCP = (allBaked && !human) ? K.cachePeek(`l1_cp_${sp}`) : null;
    if (allBaked && bakedPP && (human || bakedCP)) {
      const entry = {
        organGeos: bakedOrgans, ppGeo: bakedPP, ppSpots, cecalPatchGeo: bakedCP,
        siCurve: siTB.curve, duoCurve, jejCurve, ileCurve, colonCurve: colonTB.curve,
        siR, colonR
      };
      L1_CACHE[sp] = entry;
      return entry;
    }

    const fEsoph = (x, y, z) => evalTube(esophTB, x, y, z);
    const fStomach = S.bounded(stomachSDF, human ? [-0.35, 1.25, -0.68] : [-0.28, 1.55, -0.62], human ? [2.15, 3.72, 0.68] : [2.05, 3.05, 0.62], 0.45);
    const fSI = (x, y, z) => evalTube(siTB, x, y, z);
    const fCecum = (x, y, z) => evalTube(cecumTB, x, y, z);
    const fAppendix = appendixTB ? (x, y, z) => evalTube(appendixTB, x, y, z) : null;
    const fColon = human ? (x, y, z) => {
      const ox = x < colonTB.x0 ? colonTB.x0 - x : (x > colonTB.x1 ? x - colonTB.x1 : 0);
      const oy = y < colonTB.y0 ? colonTB.y0 - y : (y > colonTB.y1 ? y - colonTB.y1 : 0);
      const oz = z < colonTB.z0 ? colonTB.z0 - z : (z > colonTB.z1 ? z - colonTB.z1 : 0);
      const od2 = ox * ox + oy * oy + oz * oz;
      if (od2 > 0.36) return Math.sqrt(od2);
      const info = evalTubeInfo(colonTB, x, y, z);
      let d = info.d;
      if (d < 0.22 && info.t > 0.02 && info.t < 0.87) {
        const u = (info.t - 0.02) / 0.85;
        const env = S.smooth(0, 0.05, u) * (1 - S.smooth(0.92, 1.0, u));
        const c3 = colonTaeniaCos3(colonTB, info);
        if (c3 > 0.2) d += 0.024 * env * Math.pow(c3, 3);
      }
      return d;
    } : (x, y, z) => evalTube(colonTB, x, y, z);

    // 上部消化管（食道↔胃↔小腸をsminで滑らかに接続）
    const fUpper = (x, y, z) => {
      const ds = fStomach(x, y, z);
      const de = fEsoph(x, y, z);
      const di = fSI(x, y, z);
      const es = S.smin(ds, de, 0.13);
      return S.smin(es, di, 0.10);
    };
    // 大腸（盲腸↔結腸、ヒトはさらに盲腸↔虫垂をsminで滑らかに接続）
    const fLower = (x, y, z) => {
      const dc = fCecum(x, y, z);
      const dl = fColon(x, y, z);
      let d = S.smin(dc, dl, 0.15);
      if (fAppendix) d = S.smin(d, fAppendix(x, y, z), 0.09);
      return d;
    };
    // 全体（回盲部付近だけ局所sminで滑らかに融合し、横行結腸と十二指腸など別経路の誤癒合は防ぐ）
    const icX = icPos[0], icY = icPos[1], icZ = icPos[2];
    const fTotal = (x, y, z) => {
      const a = fUpper(x, y, z);
      const b = fLower(x, y, z);
      const dx = x - icX, dy = y - icY, dz = z - icZ;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.49) {
        const w = 1 - S.smooth(0.14, 0.49, d2);
        return w > 0.002 ? S.smin(a, b, 0.11 * w) : (a < b ? a : b);
      }
      return a < b ? a : b;
    };

    // 頂点カラー（各臓器の自然な色むら＋継ぎ目での滑らかな色移行）
    const colorFn = (x, y, z) => {
      const de = fEsoph(x, y, z);
      const ds = fStomach(x, y, z);
      const siInfo = evalTubeInfo(siTB, x, y, z);
      const di = siInfo.d;
      const dc = fCecum(x, y, z);
      const da = fAppendix ? fAppendix(x, y, z) : 1e9;
      const colInfo = evalTubeInfo(colonTB, x, y, z);
      const dl = colInfo.d;

      const cEsoph = organicTint(0xdba290, 0xedc0b0, x, y, z, 2.5);
      let cStom;
      if (!human) {
        const fore = organicTint(0xedd3c4, 0xf9eee6, x, y, z, 2.2);
        const gland = organicTint(0xdf9280, 0xf1b2a1, x, y, z, 2.2);
        cStom = S.mix(gland, fore, S.smooth(0.84, 1.00, x));
      } else {
        cStom = organicTint(0xde9180, 0xf1b5a4, x, y, z, 2.0);
      }
      // 小腸：十二指腸→空腸→回腸を連続的に色移りさせる
      const cDuo = organicTint(0xe1997f, 0xf2b59d, x, y, z, 2.6);
      const cJej = organicTint(0xe8a58c, 0xf6c2ae, x, y, z, 2.6);
      const cIle = organicTint(0xdf9b83, 0xf0b6a0, x, y, z, 2.6);
      let cSI = S.mix(cDuo, cJej, S.smooth(duoFrac - 0.03, duoFrac + 0.03, siInfo.t));
      cSI = S.mix(cSI, cIle, S.smooth(jejEndFrac - 0.04, jejEndFrac + 0.04, siInfo.t));

      const cCec = organicTint(0xce8363, 0xe4a082, x, y, z, 2.4);
      const cApp = organicTint(0xcc7e66, 0xe49c85, x, y, z, 3.0);
      let cCol = organicTint(0xcc8b6d, 0xe2a88c, x, y, z, 2.2);
      if (human && colInfo.t > 0.02 && colInfo.t < 0.87) {
        // 結腸ヒモの筋帯をわずかに淡く浮かせる
        const c3 = colonTaeniaCos3(colonTB, colInfo);
        if (c3 > 0.55) cCol = S.mix(cCol, S.hex(0xf0d6c4), S.smooth(0.55, 0.95, c3) * 0.42);
      } else if (!human && colInfo.t > 0.60 && colInfo.t < 0.93) {
        // マウス遠位結腸の便の粒のふくらみをわずかに陰影づけ
        const u = (colInfo.t - 0.60) / 0.33;
        const pel = Math.pow(Math.max(0, Math.sin(u * Math.PI * 5.5)), 2);
        cCol = S.mix(cCol, S.hex(0xc48266), pel * 0.16);
      }

      // 距離に応じたソフトブレンド（smin継ぎ目でも色が滑らかに溶け合う）
      const items = [
        [de, cEsoph], [ds, cStom], [di, cSI], [dc, cCec], [dl, cCol]
      ];
      if (fAppendix) items.push([da, cApp]);
      let minD = 1e9;
      for (let i = 0; i < items.length; i++) if (items[i][0] < minD) minD = items[i][0];
      let r = 0, g = 0, b = 0, wSum = 0;
      const bw = 0.075;
      for (let i = 0; i < items.length; i++) {
        const diff = items[i][0] - minD;
        if (diff > bw * 3) continue;
        const w = Math.exp(-diff / bw);
        r += items[i][1][0] * w; g += items[i][1][1] * w; b += items[i][1][2] * w; wSum += w;
      }
      return wSum > 0 ? [r / wSum, g / wSum, b / wSum] : cSI;
    };

    const fullGeo = S.mesh(fTotal, bmin, bmax, res, {
      color: colorFn, ao: fTotal, aoDist: 0.34, aoMin: 0.46, skipInterior: true
    });

    // 三角形ごとに最寄りの臓器IDへ振り分け（継ぎ目ゼロのままクリック・ハイライト可能）
    const classify = (x, y, z) => {
      const de = fEsoph(x, y, z);
      const ds = fStomach(x, y, z);
      const siInfo = evalTubeInfo(siTB, x, y, z);
      const di = siInfo.d;
      const dc = fCecum(x, y, z);
      const da = fAppendix ? fAppendix(x, y, z) : 1e9;
      const dl = fColon(x, y, z);
      let bestD = ds, sid = "stomach";
      if (de < bestD) { bestD = de; sid = "esophagus"; }
      if (di < bestD) { bestD = di; sid = siInfo.t < duoFrac ? "duodenum" : (siInfo.t < jejEndFrac ? "jejunum" : "ileum"); }
      if (dc < bestD) { bestD = dc; sid = "cecum"; }
      if (da < bestD) { bestD = da; sid = "appendix"; }
      if (dl < bestD) { bestD = dl; sid = "colon"; }
      return sid;
    };
    const rawOrganGeos = splitGeometryBySid(fullGeo, classify);
    fullGeo.dispose();
    const organGeos = {};
    for (const sid of Object.keys(rawOrganGeos)) {
      organGeos[sid] = K.cache(`l1_org_${sp}_${sid}`, () => rawOrganGeos[sid]);
    }

    // ---- パイエル板（小腸壁の曲面に沿って少しだけ盛り上がる白い斑：SDF交差）----
    const ppGeos = [];
    for (let i = 0; i < npp; i++) {
      const t = human ? 0.52 + 0.43 * i / (npp - 1) : 0.22 + 0.72 * i / (npp - 1);
      siTB.curve.getPointAt(t, vTmp); siTB.curve.getTangentAt(t, tgTmp);
      // 前面寄りの反腸間膜側法線
      const nrm = upTmp.clone().addScaledVector(tgTmp, -tgTmp.z).normalize();
      const side = new THREE.Vector3().crossVectors(tgTmp, nrm).normalize();
      const cx = vTmp.x + nrm.x * siR * 0.72, cy = vTmp.y + nrm.y * siR * 0.72, cz = vTmp.z + nrm.z * siR * 0.72;
      const rx = siR * (human ? 0.92 : 0.88), ry = siR * 0.56, rz = siR * 0.58;
      const tX = tgTmp.x, tY = tgTmp.y, tZ = tgTmp.z;
      const sX = side.x, sY = side.y, sZ = side.z;
      const nX = nrm.x, nY = nrm.y, nZ = nrm.z;
      const irx = 1 / rx, iry = 1 / ry, irz = 1 / rz;
      const patchF = (x, y, z) => {
        const dx = x - cx, dy = y - cy, dz = z - cz;
        const lx = (dx * tX + dy * tY + dz * tZ) * irx;
        const ly = (dx * sX + dy * sY + dz * sZ) * iry;
        const lz = (dx * nX + dy * nY + dz * nZ) * irz;
        const k0 = Math.sqrt(lx * lx + ly * ly + lz * lz);
        const eD = (k0 - 1) * Math.min(rx, ry, rz);
        // 小腸の外壁から0.022だけ盛り上がった層との滑らかな交差
        return S.smax(fSI(x, y, z) - 0.022, eD, 0.020);
      };
      const pad = Math.max(rx, ry, rz) + 0.06;
      const pg = S.mesh(patchF, [cx - pad, cy - pad, cz - pad], [cx + pad, cy + pad, cz + pad], 22, {
        color: (x, y, z) => {
          const fol = S.cellPattern(x * 18, y * 18, z * 18);
          return S.mix(S.hex(0xf8f3e8), S.hex(0xe8ddcc), S.smooth(0.12, 0.42, fol) * 0.45);
        },
        ao: fTotal, aoDist: 0.16, aoMin: 0.62
      });
      ppGeos.push(pg);
    }
    const ppGeo = K.cache(`l1_pp_${sp}`, () => {
      const m = mergeColorGeos(ppGeos);
      ppGeos.forEach((g) => g.dispose());
      return m;
    });

    // ---- マウス盲腸のリンパ組織（盲腸先端に沿う白い斑：SDF交差）----
    let cecalPatchGeo = null;
    if (!human) {
      cecalPatchGeo = K.cache(`l1_cp_${sp}`, () => {
        const cpC = [1.86, -2.32, 0.24];
        const cpEll = S.ellipsoid(cpC, [0.23, 0.16, 0.24]);
        const cpF = (x, y, z) => S.smax(fCecum(x, y, z) - 0.024, cpEll(x, y, z), 0.022);
        return S.mesh(cpF, [cpC[0] - 0.30, cpC[1] - 0.24, cpC[2] - 0.30], [cpC[0] + 0.30, cpC[1] + 0.24, cpC[2] + 0.30], 26, {
          color: (x, y, z) => {
            const fol = S.cellPattern(x * 16, y * 16, z * 16);
            return S.mix(S.hex(0xf8f3e8), S.hex(0xe5d8c4), S.smooth(0.12, 0.42, fol) * 0.45);
          },
          ao: fTotal, aoDist: 0.18, aoMin: 0.60
        });
      });
    }

    const entry = {
      organGeos, ppGeo, ppSpots, cecalPatchGeo,
      siCurve: siTB.curve, duoCurve, jejCurve, ileCurve, colonCurve: colonTB.curve,
      siR, colonR
    };
    L1_CACHE[sp] = entry;
    return entry;
  }

  // ===================== L1 =====================
  L[0] = function buildL1(sp, site, cut) {
    const B = new K.Builder();
    K.seed(11);
    const human = sp === "human";
    const D = getL1Organs(sp);

    // 距離関数で一体生成し臓器別に分けたメッシュを配置
    const order = ["esophagus", "stomach", "duodenum", "jejunum", "ileum", "cecum", "colon"];
    if (human) order.push("appendix");
    for (const sid of order) {
      const g = D.organGeos[sid];
      if (!g) continue;
      const m = new THREE.Mesh(g, K.matVC("wet"));
      m.castShadow = true; m.receiveShadow = true;
      B.add(m, sid);
    }
    // パイエル板（SDF）
    const ppMesh = new THREE.Mesh(D.ppGeo, K.matVC("soft"));
    ppMesh.castShadow = true; ppMesh.receiveShadow = true;
    B.add(ppMesh, "peyers_patch_l1");
    // 盲腸のリンパ組織（マウス・SDF）
    if (D.cecalPatchGeo) {
      const cpMesh = new THREE.Mesh(D.cecalPatchGeo, K.matVC("soft"));
      cpMesh.castShadow = true; cpMesh.receiveShadow = true;
      B.add(cpMesh, "cecal_patch");
    }

    // ---- 採取部位の印（すべてSDFで生成）----
    const siteCurve = site === "duo" ? D.duoCurve : site === "ileum" ? D.ileCurve : D.colonCurve;
    const siteR = site === "colon" ? D.colonR : D.siR;
    const tSite = site === "duo" ? 0.52 : site === "ileum" ? 0.78 : (human ? 0.72 : 0.55);
    const pSite = new THREE.Vector3(), tgS = new THREE.Vector3();
    siteCurve.getPointAt(tSite, pSite); siteCurve.getTangentAt(tSite, tgS);
    const glow = K.matFixed(0xffa21a, "gloss", { emissive: 0xff8a00, emissiveIntensity: 0.72, transparent: true, opacity: 0.62, depthWrite: false });
    if (cut === "roll") {
      // スイスロール：その区間全体を包む半透明の帯（SDF）
      const rollGeo = K.cache(`l1_roll_${sp}_${site}`, () => {
        const range = site === "colon" ? [0.10, 0.94] : [0, 1];
        const pts = subPts(siteCurve, range[0], range[1], 72);
        const tb = buildTubeData(pts, siteR * 1.28, 64);
        const pad = 0.08;
        return S.mesh((x, y, z) => evalTube(tb, x, y, z), [tb.x0 - pad, tb.y0 - pad, tb.z0 - pad], [tb.x1 + pad, tb.y1 + pad, tb.z1 + pad], 76, { color: [1, 1, 1] });
      });
      const ov = new THREE.Mesh(rollGeo, glow);
      ov.renderOrder = 5; B.add(ov, "sample_site");
    } else {
      const ringR = siteR * 1.65;
      const ringGeo = K.cache(`l1_ring_${ringR.toFixed(3)}`, () => {
        const pad = ringR + 0.10;
        return S.mesh(S.torus([0, 0, 0], ringR, 0.050, "z"), [-pad, -pad, -0.10], [pad, pad, 0.10], 34, { color: [1, 1, 1] });
      });
      const rm = new THREE.Mesh(ringGeo, glow);
      rm.position.copy(pSite);
      rm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tgS);
      rm.renderOrder = 5;
      B.add(rm, "sample_site");
      if (cut === "trans") {
        // 輪切り：ひと切れの断面円盤（SDF）
        const discR = siteR * 1.28;
        const discGeo = K.cache(`l1_disc_${discR.toFixed(3)}`, () => {
          const pad = discR + 0.06;
          return S.mesh(S.cylY([0, 0, 0], discR, 0.036, 0.015), [-pad, -0.07, -pad], [pad, 0.07, pad], 28, { color: [1, 1, 1] });
        });
        const sl = new THREE.Mesh(discGeo, glow);
        sl.position.copy(pSite);
        sl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tgS);
        sl.renderOrder = 5;
        B.add(sl, "sample_site");
      }
    }
    let pulse = 0;
    B.onUpdate((t, dt) => { pulse += dt; glow.opacity = 0.52 + 0.2 * Math.sin(pulse * 3); });

    // ---- ラベル ----
    const P = (c, t) => { const v = new THREE.Vector3(); c.getPointAt(t, v); return [v.x, v.y, v.z]; };
    B.label("stomach", "胃", human ? [1.42, 2.74, 0.48] : [1.02, 2.48, 0.44], [70, -40]);
    B.label("duodenum", "十二指腸", P(D.duoCurve, human ? 0.24 : 0.34), [-120, -35]);
    B.label("jejunum", "空腸", P(D.jejCurve, human ? 0.30 : 0.36), [-40, -65]);
    B.label("ileum", "回腸", P(D.ileCurve, 0.72), [-60, 70]);
    B.label("cecum", "盲腸", human ? [-2.24, -1.86, 0.40] : [2.18, -1.72, 0.40], human ? [-90, 30] : [90, 20]);
    B.label("colon", human ? "結腸（上行→横行→下行→S状）" : "結腸（近位→遠位）", P(D.colonCurve, human ? 0.62 : 0.58), human ? [110, 30] : [-120, -10]);
    if (human) B.label("appendix", "虫垂", [-1.62, -2.78, 0.22], [-60, 50]);
    else B.label("cecal_patch", "盲腸のリンパ組織", [1.86, -2.32, 0.28], [90, 60]);
    B.label("peyers_patch_l1", "パイエル板（白い斑）", D.ppSpots[human ? D.ppSpots.length - 3 : D.ppSpots.length - 2], [120, 75]);
    B.label("sample_site", cut === "roll" ? "採取：区間をまるごと" : "採取部位", [pSite.x, pSite.y, pSite.z + siteR], [-30, -95]);
    B.label(null, "直腸→肛門", human ? [0.06, -3.28, 0.22] : [-0.25, -3.26, 0.16], [70, 10]);

    return {
      B, cam: { target: [0.1, 0.35, 0], dist: human ? 21 : 19.5, min: 13, max: 26, yaw: 0.0, pitch: 0.12 },
      structures: ["stomach", "duodenum", "jejunum", "ileum", "cecum", human ? "appendix" : "cecal_patch", "colon", "peyers_patch_l1", "sample_site"],
      floorY: human ? -3.8 : -3.6,
      zoomSpot: [pSite.x, pSite.y, pSite.z], zoomRingScale: 1.4
    };
  };

  // ===================== L2 切り方（すべてSDF）=====================
  function l2TaeniaLong(P, a) {
    return P.taenia ? P.long * (0.38 + 2.15 * Math.pow(Math.max(0, Math.cos(3 * a)), 6)) : P.long;
  }
  function l2TaeniaBump(P, a) {
    return P.taenia ? 0.036 * Math.pow(Math.max(0, Math.cos(3 * a)), 6) : 0;
  }
  // 2D点(x,y)からアルキメデス渦巻きの帯 r∈[R(θ), R(θ)+hTop], θ∈[0, thetaMax] への連続符号付き距離と層深さ h
  function evalSpiralRibbon(x, y, rho0, pitch, thetaMax, hTop) {
    const r = Math.hypot(x, y);
    let phi = Math.atan2(y, x);
    if (phi < 0) phi += Math.PI * 2;
    const inv2Pi = 1 / (Math.PI * 2);
    const k0 = Math.round((r - rho0) / pitch - phi * inv2Pi);
    let bestD = 1e9, bestH = 0;
    const segDist = (thEnd) => {
      const Re = rho0 + pitch * thEnd * inv2Pi;
      const cs = Math.cos(thEnd), sn = Math.sin(thEnd);
      const proj = x * cs + y * sn;
      const perp = -x * sn + y * cs;
      const cl = Math.max(Re, Math.min(Re + hTop, proj));
      return { d: Math.hypot(proj - cl, perp), h: proj - Re };
    };
    for (let k = k0 - 1; k <= k0 + 1; k++) {
      const th = k * Math.PI * 2 + phi;
      let d, h;
      if (th < 0) {
        const s = segDist(0); d = s.d; h = s.h;
      } else if (th > thetaMax) {
        const s = segDist(thetaMax); d = s.d; h = s.h;
      } else {
        const Rk = rho0 + pitch * th * inv2Pi;
        h = r - Rk;
        const dBand = Math.abs(h - hTop * 0.5) - hTop * 0.5;
        const dEnd = Math.max(-th * Rk, (th - thetaMax) * Rk);
        d = Math.max(dBand, dEnd);
      }
      if (d < bestD) { bestD = d; bestH = h; }
    }
    return { d: bestD, h: bestH };
  }
  // 渦巻き上のパラメータ点・法線
  function spiralPt(rho0, pitch, th, h) {
    const inv2Pi = 1 / (Math.PI * 2);
    const R = rho0 + pitch * th * inv2Pi;
    const cs = Math.cos(th), sn = Math.sin(th);
    return { x: (R + h) * cs, y: (R + h) * sn, nx: cs, ny: sn, R };
  }

  // 薄い切片メッシュ用に Z を十分な厚みでSDF生成してから目標厚みへ圧縮するヘルパー
  function scaleGeoZ(geo, factor) {
    if (Math.abs(factor - 1) < 1e-4) return geo;
    const p = geo.attributes.position.array, n = geo.attributes.normal.array;
    const invF = 1 / factor;
    for (let i = 0; i < p.length; i += 3) {
      p[i + 2] *= factor;
      const nx = n[i], ny = n[i + 1], nz = n[i + 2] * invF;
      const nl = Math.hypot(nx, ny, nz) || 1;
      n[i] = nx / nl; n[i + 1] = ny / nl; n[i + 2] = nz / nl;
    }
    geo.computeBoundingSphere();
    return geo;
  }

  // L2用 SDF 腸管壁の筒（full / half / biopsy）を層ごとに厳密分割してキャッシュ
  function getL2TubeLayers(sp, site, kind, len) {
    const P = K.wallParams(site, sp);
    const R0 = 1.15, rRef = R0 - P.hTop;
    const bands = K.WALL_BANDS("specimen");
    const prefix = `l2_tube_${sp}_${site}_${kind}_${len.toFixed(2)}`;
    let allHit = true;
    const cached = [];
    for (const b of bands) {
      const g = K.cachePeek ? K.cachePeek(prefix + "_" + b.key) : null;
      if (g) cached.push({ key: b.key, tissue: b.tissue, sid: b.sid, geo: g });
      else { allHit = false; break; }
    }
    if (allHit && cached.length) return cached;

    const evalLen = Math.max(len, 0.30);
    const zScale = len / evalLen;
    const halfL = evalLen * 0.5;
    const s1 = Math.sin(0.1 * Math.PI), c1 = Math.cos(0.1 * Math.PI);
    const f = (x, y, z) => {
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const lT = l2TaeniaLong(P, a);
      const bump = l2TaeniaBump(P, a);
      const off = lT - P.long;
      const wob = len > 0.15 ? (S.fbm(x * 2.8 + 2.1, y * 2.8 + 4.3, z * 2.8 + 1.5) - 0.5) * 0.010 : 0;
      const rOut = R0 + bump + wob;
      const rIn = rRef - off + (P.villi || len < 0.15 ? 0 : 0.010 * Math.sin(a * 24) * Math.sin(z * 22));
      const dR = Math.max(r - rOut, rIn - r);
      const dZ = Math.abs(z) - halfL;
      let d = S.smax(dR, dZ, 0.018);
      if (kind === "half") d = S.smax(d, -y, 0.016);
      else if (kind === "biopsy") {
        const dCut = Math.min(-x * s1 + y * c1, x * s1 + y * c1);
        d = S.smax(d, dCut, 0.018);
      }
      return d;
    };
    const rMax = R0 + (P.taenia ? 0.06 : 0.03) + 0.06;
    const bmin = kind === "half" ? [-rMax, -0.06, -halfL - 0.06] : [-rMax, -rMax, -halfL - 0.06];
    const bmax = [rMax, rMax, halfL + 0.06];
    const res = len < 0.15 ? 48 : (kind === "full" ? 56 : 60);
    const raw = S.mesh(f, bmin, bmax, res, {
      color: K.aoTint(3.2, 0.08), ao: f, aoDist: 0.24, aoMin: 0.54, skipInterior: true
    });
    scaleGeoZ(raw, zScale);
    const parts = K.splitByBands(raw, (x, y) => {
      const a = Math.atan2(y, x);
      const r = Math.hypot(x, y);
      return K.wallLayerCoord(P, R0 + l2TaeniaBump(P, a) - r, l2TaeniaLong(P, a));
    }, bands);
    raw.dispose();
    return parts.map((p) => ({
      key: p.key, tissue: p.tissue, sid: p.sid,
      geo: K.cache(prefix + "_" + p.key, () => p.geo)
    }));
  }

  // L2用 SDF スイスロール本体・切片
  function getL2SpiralLayers(sp, site, depth, res, serosaSid, tag) {
    const P = K.wallParams(site, sp);
    const rho0 = 0.20;
    const pitch = (P.hMax + 0.07) * 1.24;
    const thetaMax = Math.PI * 2 * 2.20;
    const bands = K.WALL_BANDS(serosaSid);
    const prefix = `l2_spiral_${sp}_${site}_${tag}`;
    let allHit = true;
    const cached = [];
    for (const b of bands) {
      const g = K.cachePeek(prefix + "_" + b.key);
      if (g) cached.push({ key: b.key, tissue: b.tissue, sid: b.sid, geo: g });
      else { allHit = false; break; }
    }
    if (allHit && cached.length) return { rho0, pitch, thetaMax, parts: cached };

    const evalDepth = Math.max(depth, 0.42);
    const zScale = depth / evalDepth;
    const halfD = evalDepth * 0.5;
    const rMax = rho0 + pitch * (thetaMax / (Math.PI * 2)) + P.hTop + 0.14;
    const f = (x, y, z) => {
      const spR = evalSpiralRibbon(x, y, rho0, pitch, thetaMax, P.hTop);
      const wob = depth > 0.1 ? (S.fbm(x * 3.5 + 1.2, y * 3.5 + 3.4, z * 3.5 + 2.1) - 0.5) * 0.008 : 0;
      return S.smax(spR.d + wob, Math.abs(z) - halfD, 0.022);
    };
    const raw = S.mesh(f, [-rMax, -rMax, -halfD - 0.08], [rMax, rMax, halfD + 0.08], res, {
      color: K.aoTint(3.4, 0.07), ao: f, aoDist: 0.24, aoMin: 0.58
    });
    scaleGeoZ(raw, zScale);
    const parts = K.splitByBands(raw, (x, y) => {
      const spR = evalSpiralRibbon(x, y, rho0, pitch, thetaMax, P.hTop);
      return K.wallLayerCoord(P, spR.h, P.long);
    }, bands);
    raw.dispose();
    return {
      rho0, pitch, thetaMax,
      parts: parts.map((p) => ({
        key: p.key, tissue: p.tissue, sid: p.sid,
        geo: K.cache(prefix + "_" + p.key, () => p.geo)
      }))
    };
  }

  // L2用 SDF 直線帯（縦切り切片・開いた腸・生検小片）
  function getL2StripLayers(sp, site, len, hStart, hEnd, depth, res, serosaSid, tag) {
    const P = K.wallParams(site, sp);
    const hH = hEnd - hStart;
    const allBands = K.WALL_BANDS(serosaSid);
    const prefix = `l2_strip_${sp}_${site}_${tag}`;
    const cMin = K.wallLayerCoord(P, hStart + 1e-4, P.long);
    const cMax = K.wallLayerCoord(P, hEnd - 1e-4, P.long);
    const expected = allBands.filter((b, i) => (i === 0 ? 0 : allBands[i - 1].max) < cMax && b.max > cMin);
    let allHit = true;
    const cached = [];
    for (const b of expected) {
      const g = K.cachePeek(prefix + "_" + b.key);
      if (g) cached.push({ key: b.key, tissue: b.tissue, sid: b.sid, geo: g });
      else { allHit = false; break; }
    }
    if (allHit && cached.length) return cached;

    const evalDepth = Math.max(depth, 0.28);
    const zScale = depth / evalDepth;
    const halfL = len * 0.5, halfD = evalDepth * 0.5;
    const f = (x, y, z) => {
      const wob = depth > 0.1 ? (S.fbm(x * 4.2 + 2, y * 4.2 + 1, z * 4.2 + 5) - 0.5) * 0.008 : 0;
      const b = S.roundBox([0, hH * 0.5, 0], [halfL, hH * 0.5, halfD], Math.min(0.018, halfD * 0.35, hH * 0.25));
      return b(x, y, z) + wob;
    };
    const pad = 0.06;
    const raw = S.mesh(f, [-halfL - pad, -pad, -halfD - pad], [halfL + pad, hH + pad, halfD + pad], res, {
      color: K.aoTint(3.6, 0.07), ao: f, aoDist: 0.20, aoMin: 0.60
    });
    scaleGeoZ(raw, zScale);
    const parts = K.splitByBands(raw, (x, y) => K.wallLayerCoord(P, hStart + y, P.long), allBands);
    raw.dispose();
    return parts.map((p) => ({
      key: p.key, tissue: p.tissue, sid: p.sid,
      geo: K.cache(prefix + "_" + p.key, () => p.geo)
    }));
  }

  const L2_META_CACHE = {};

  L[1] = function buildL2(sp, site, cut) {
    const B = new K.Builder();
    K.seed(21);
    const human = sp === "human";
    const P = K.wallParams(site, sp);
    if (cut === "roll" && human) cut = "biopsy";
    const R0 = 1.15;
    const rRef = R0 - P.hTop;
    const tubeLen = 2.6;
    const groupSpec = new THREE.Group(); B.group.add(groupSpec);
    const slideG = new THREE.Group(); B.group.add(slideG);

    const addBandParts = (parts, parent, kind, sidOverride) => {
      for (const p of parts) {
        const m = new THREE.Mesh(p.geo, K.mat(p.tissue, kind || "wet", { vertexColors: true }));
        m.castShadow = true; m.receiveShadow = true;
        const sid = sidOverride !== undefined ? sidOverride : p.sid;
        if (sid) { m.userData.sid = sid; B.pick.push(m); }
        parent.add(m);
      }
    };

    // 内腔の絨毛または陰窩開口を並べる（すべてSDF）
    function addTubeInnerDetail(a0, a1, z0, z1, parent) {
      if (P.villi) {
        const mats = [];
        const nA = Math.max(4, Math.round((a1 - a0) * rRef / P.vGap));
        const nZ = Math.max(2, Math.round((z1 - z0) / P.vGap));
        for (let i = 0; i < nA; i++) for (let j = 0; j < nZ; j++) {
          const a = a0 + (i + 0.5) / nA * (a1 - a0);
          const z = z0 + (j + 0.5) / nZ * (z1 - z0);
          const r = rRef + 0.02;
          const n = [-Math.cos(a), -Math.sin(a), 0];
          mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), z], n, 1, K.rand() * 3));
        }
        const vg = K.sdfVillus(P.vL, P.vW, P.vLeaf, false, 18);
        const im = new THREE.InstancedMesh(vg, K.mat("epi", "wet", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = true; im.receiveShadow = true; im.userData.sid = "villus"; B.pick.push(im);
        parent.add(im);
      } else {
        const mats = [];
        const nA = Math.max(6, Math.round((a1 - a0) * rRef / (P.cGap * 1.35)));
        const nZ = Math.max(3, Math.round((z1 - z0) / (P.cGap * 1.35)));
        for (let i = 0; i < nA; i++) for (let j = 0; j < nZ; j++) {
          const a = a0 + (i + 0.5 + (j % 2) * 0.4) / nA * (a1 - a0);
          if (a >= a1 - 0.05) continue;
          const z = z0 + (j + 0.5) / nZ * (z1 - z0);
          const off = l2TaeniaLong(P, a) - P.long;
          const r = rRef - off + 0.004;
          mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), z], [-Math.cos(a), -Math.sin(a), 0], 1));
        }
        const cg = K.sdfEllipsoid(P.cW * 0.58, 0.012, P.cW * 0.58, 12);
        const im = new THREE.InstancedMesh(cg, K.mat("crypt_lumen", "soft", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.receiveShadow = true; im.userData.sid = "crypt"; B.pick.push(im);
        parent.add(im);
      }
    }

    function addTubePiece(kind, a0, a1, len, zCenter, parent, rotZ) {
      const g = new THREE.Group();
      const parts = getL2TubeLayers(sp, site, kind, len);
      addBandParts(parts, g, "wet");
      addTubeInnerDetail(a0, a1, -len * 0.5 + 0.04, len * 0.5 - 0.04, g);
      g.position.z = zCenter;
      if (rotZ) g.rotation.z = rotZ;
      parent.add(g);
      return g;
    }

    // ---- スライドガラス（SDF丸角ガラス板）----
    const slide = new THREE.Mesh(K.sdfRoundBox(2.9, 0.048, 1.5, 0.014, 26), K.matFixed(0xdfeff2, "glass", { opacity: 0.42 }));
    slide.position.set(0, -0.024, 0); slideG.add(slide);
    const frost = new THREE.Mesh(K.sdfRoundBox(0.75, 0.054, 1.5, 0.014, 22), K.matFixed(0xf7f4ee, "soft", { vertexColors: true }));
    frost.position.set(-1.07, -0.021, 0); slideG.add(frost);
    slideG.position.set(2.55, -0.9, 0.35); slideG.rotation.set(0.18, -0.35, 0);

    const putOnSlide = (sec) => {
      const holder = new THREE.Group(); holder.add(sec);
      sec.rotation.x = -Math.PI / 2;
      holder.position.set(0.32, 0.016, 0);
      slideG.add(holder);
      B.add(holder, "section_view");
      return holder;
    };

    // 切断面を示す半透明の板（設計書例外のPlane）
    const bladeMat = K.matFixed(0x9fc7e6, "glass", { opacity: 0.32, side: THREE.DoubleSide });
    const blade = (w, h, pos, rot) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bladeMat);
      m.position.set(pos[0], pos[1], pos[2]); m.rotation.set(rot[0], rot[1], rot[2]);
      m.renderOrder = 4; B.add(m, "cut_plane"); return m;
    };

    // スライド上の切片を装飾する小さなSDF絨毛・陰窩・パイエル板・ブルンネル腺
    const flatVilGeo = P.villi ? K.sdfVillus(P.vL, P.vW, false, false, 16) : null;
    const flatCryptGeo = !P.villi ? K.sdfCapsule(P.cW * 0.48, P.cD * 0.42, 12) : null;
    const flatFolGeo = P.peyer ? K.sdfEllipsoid(0.14, 0.11, 0.024, 16) : null;
    const flatGcGeo = P.peyer ? K.sdfEllipsoid(0.068, 0.055, 0.027, 14) : null;
    const flatFaeGeo = P.peyer ? K.sdfDome(0.17, 0.11, 0.024, false, 16) : null;
    const flatBrunGeo = P.brunner ? K.sdfEllipsoid(0.042, 0.026, 0.022, 12) : null;

    let labelSec = [0, 0, 0], labelSpec = [0, 0, 0], labelBlade = [0, 0, 0];
    const specimenRoot = new THREE.Group(); groupSpec.add(specimenRoot);
    specimenRoot.position.set(-1.7, 0.1, 0);

    if (cut === "trans") {
      const halfLen = tubeLen * 0.5 - 0.12;
      const axis = new THREE.Group(); axis.rotation.y = Math.PI / 2; specimenRoot.add(axis);
      addTubePiece("full", 0, Math.PI * 2, halfLen, -(0.12 + halfLen * 0.5), axis, 0);
      addTubePiece("full", 0, Math.PI * 2, halfLen, (0.12 + halfLen * 0.5), axis, 0);
      const bl = blade(2.9, 2.9, [0, 0, 0], [0, 0, 0]); axis.add(bl);

      // 輪切り切片（スライド上：薄いSDF輪＋放射状SDF絨毛・陰窩・パイエル板）
      const sec = new THREE.Group();
      const ringKey = `l2_sec_trans_${sp}_${site}`;
      const ringParts = L2_META_CACHE[ringKey] || (L2_META_CACHE[ringKey] = getL2TubeLayers(sp, site, "full", 0.042));
      addBandParts(ringParts, sec, "clay", "section_view");
      const ppA = -Math.PI * 0.25;
      if (P.villi) {
        const nV = Math.round(2 * Math.PI * rRef / P.vGap);
        const mats = [];
        for (let i = 0; i < nV; i++) {
          const a = (i / nV) * Math.PI * 2;
          if (P.peyer && Math.abs(Math.atan2(Math.sin(a - ppA), Math.cos(a - ppA))) < 0.36) continue;
          const r = rRef + 0.015;
          mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), 0], [-Math.cos(a), -Math.sin(a), 0], [1, 0.92 + 0.10 * Math.sin(i * 2.3), 0.26]));
        }
        const im = new THREE.InstancedMesh(flatVilGeo, K.mat("epi", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      } else {
        const nC = Math.round(2 * Math.PI * rRef / (P.cGap * 1.15));
        const mats = [];
        for (let i = 0; i < nC; i++) {
          const a = (i / nC) * Math.PI * 2;
          const off = l2TaeniaLong(P, a) - P.long;
          const r = rRef - off + P.cD * 0.45;
          mats.push(K.Mdir([r * Math.cos(a), r * Math.sin(a), 0.008], [-Math.cos(a), -Math.sin(a), 0], [1, 1, 0.32]));
        }
        const im = new THREE.InstancedMesh(flatCryptGeo, K.mat("crypt_lumen", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      }
      if (P.peyer) {
        const rFol = R0 - (P.hMuc0 + 0.04);
        const nrm = [-Math.cos(ppA), -Math.sin(ppA), 0];
        const mFol = new THREE.Mesh(flatFolGeo, K.mat("follicle", "clay", { vertexColors: true }));
        mFol.applyMatrix4(K.Mdir([rFol * Math.cos(ppA), rFol * Math.sin(ppA), 0.006], nrm, 1)); sec.add(mFol);
        const mGc = new THREE.Mesh(flatGcGeo, K.mat("gc", "clay", { vertexColors: true }));
        mGc.applyMatrix4(K.Mdir([(rFol - 0.01) * Math.cos(ppA), (rFol - 0.01) * Math.sin(ppA), 0.009], nrm, 1)); sec.add(mGc);
        const mFae = new THREE.Mesh(flatFaeGeo, K.mat("fae", "clay", { vertexColors: true }));
        mFae.applyMatrix4(K.Mdir([(rRef + 0.01) * Math.cos(ppA), (rRef + 0.01) * Math.sin(ppA), 0.006], nrm, 1)); sec.add(mFae);
      }
      if (P.brunner) {
        const rBr = R0 - (P.hSub0 + P.sub * 0.5);
        const mats = [];
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          mats.push(K.Mdir([rBr * Math.cos(a), rBr * Math.sin(a), 0.007], [-Math.cos(a), -Math.sin(a), 0], 1));
        }
        const im = new THREE.InstancedMesh(flatBrunGeo, K.mat("brunner", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      }
      sec.scale.setScalar(0.55);
      putOnSlide(sec);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-1.7, 1.25, 0]; labelBlade = [-1.7, 1.55, 0.0];
      let tt = 0; B.onUpdate((t, dt) => { tt += dt; bl.position.y = Math.sin(tt * 1.2) * 0.12; });
    } else if (cut === "long") {
      // 縦切り：半割チューブを2つ使い、上半分をヒンジで開く
      const axis = new THREE.Group(); axis.rotation.y = Math.PI / 2; specimenRoot.add(axis);
      addTubePiece("half", 0, Math.PI, tubeLen, 0, axis, Math.PI); // 下半分（π..2π）
      const upper = new THREE.Group();
      addTubePiece("half", 0, Math.PI, tubeLen, 0, upper, 0);       // 上半分（0..π）
      const hinge = new THREE.Group(); axis.add(hinge);
      hinge.position.set(-R0, 0, 0); hinge.add(upper); upper.position.set(R0, 0, 0);
      hinge.rotation.z = 0.95;
      let tt = 0;
      B.onUpdate((t, dt) => { tt += dt; hinge.rotation.z = 0.95 + 0.08 * Math.sin(tt * 1.1); });
      const bl = blade(3.2, 2.9, [0, 0, 0], [-Math.PI / 2, 0, 0]); specimenRoot.add(bl);

      // 縦切り切片（上下2本のSDF帯が内腔を向いて対向）
      const len = 2.4;
      const stripKey = `l2_sec_long_${sp}_${site}`;
      const stripParts = L2_META_CACHE[stripKey] || (L2_META_CACHE[stripKey] = getL2StripLayers(sp, site, len, 0, P.hTop, 0.040, 44, "section_view", "sec_long"));
      const buildWallStrip = (dir, hasPP) => {
        const g = new THREE.Group();
        addBandParts(stripParts, g, "clay", "section_view");
        if (P.villi) {
          const nV = Math.round(len / P.vGap);
          const mats = [];
          for (let i = 0; i < nV; i++) {
            const u = -len * 0.5 + (i + 0.5) / nV * len;
            if (hasPP && Math.abs(u - len * 0.2) < 0.24) continue;
            mats.push(K.Mdir([u, P.hTop - 0.015, 0], [0, 1, 0], [1, 0.92 + 0.10 * Math.sin(i * 2.1), 0.26]));
          }
          const im = new THREE.InstancedMesh(flatVilGeo, K.mat("epi", "clay", { vertexColors: true }), mats.length);
          mats.forEach((m, i) => im.setMatrixAt(i, m)); g.add(im);
        } else {
          const nC = Math.round(len / (P.cGap * 1.15));
          const mats = [];
          for (let i = 0; i < nC; i++) {
            const u = -len * 0.5 + (i + 0.5) / nC * len;
            mats.push(K.Mdir([u, P.hTop - P.cD * 0.48, 0.008], [0, 1, 0], [1, 1, 0.32]));
          }
          const im = new THREE.InstancedMesh(flatCryptGeo, K.mat("crypt_lumen", "clay", { vertexColors: true }), mats.length);
          mats.forEach((m, i) => im.setMatrixAt(i, m)); g.add(im);
        }
        if (hasPP) {
          const uPP = len * 0.2;
          const mFol = new THREE.Mesh(flatFolGeo, K.mat("follicle", "clay", { vertexColors: true }));
          mFol.position.set(uPP, P.hMuc0 + 0.04, 0.006); g.add(mFol);
          const mGc = new THREE.Mesh(flatGcGeo, K.mat("gc", "clay", { vertexColors: true }));
          mGc.position.set(uPP, P.hMuc0 + 0.05, 0.009); g.add(mGc);
          const mFae = new THREE.Mesh(flatFaeGeo, K.mat("fae", "clay", { vertexColors: true }));
          mFae.position.set(uPP, P.hTop - 0.01, 0.006); g.add(mFae);
        }
        if (P.brunner) {
          const mats = [];
          for (let i = 0; i < 12; i++) mats.push(K.M(-len * 0.45 + i * (len * 0.9 / 11), P.hSub0 + P.sub * 0.5, 0.007, 0, 0, 0, 1, 1, 1));
          const im = new THREE.InstancedMesh(flatBrunGeo, K.mat("brunner", "clay", { vertexColors: true }), mats.length);
          mats.forEach((m, i) => im.setMatrixAt(i, m)); g.add(im);
        }
        // dir > 0: 上の壁（漿膜が +R0、粘膜が下向き）; dir < 0: 下の壁（漿膜が -R0、粘膜が上向き）
        if (dir > 0) { g.rotation.z = Math.PI; g.position.y = R0; }
        else { g.position.y = -R0; }
        return g;
      };
      const both = new THREE.Group();
      both.add(buildWallStrip(1, P.peyer), buildWallStrip(-1, false));
      both.scale.setScalar(0.60);
      putOnSlide(both);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-1.7, 1.2, -0.6]; labelBlade = [-0.6, 0.02, 0.9];
    } else if (cut === "roll") {
      // スイスロール（マウス）：SDFの渦巻き本体＋外端から自然につながる開いた腸＋SDF切片
      const width = 1.2;
      const rollKey = `l2_roll_3d_${sp}_${site}`;
      const rollData = L2_META_CACHE[rollKey] || (L2_META_CACHE[rollKey] = getL2SpiralLayers(sp, site, width, 72, "swiss_roll", "3d"));
      const { rho0, pitch, thetaMax, parts: rollParts } = rollData;
      const roll = new THREE.Group();
      addBandParts(rollParts, roll, "wet");

      const ppThetas = P.peyer ? [thetaMax * 0.28, thetaMax * 0.58, thetaMax * 0.85] : [];
      const nearPPTh = (th) => ppThetas.some((t) => Math.abs(th - t) < 0.36);

      // 渦巻き外側の粘膜面にSDF絨毛・パイエル板を並べる
      if (P.villi) {
        const vg = K.sdfVillus(P.vL * 0.85, P.vW, P.vLeaf, false, 16);
        const mats = [];
        const nZ = Math.max(3, Math.round(width / (P.vGap * 1.15)));
        let th = 0.25;
        while (th < thetaMax - 0.12) {
          const R = rho0 + pitch * th / (Math.PI * 2) + P.hTop;
          const dth = P.vGap / Math.max(0.35, R);
          if (!nearPPTh(th)) {
            const pt = spiralPt(rho0, pitch, th, P.hTop - 0.015);
            for (let j = 0; j < nZ; j++) {
              const z = -width * 0.44 + (j + 0.5) / nZ * (width * 0.88);
              mats.push(K.Mdir([pt.x, pt.y, z], [pt.nx, pt.ny, 0], 1, K.rand() * 3));
            }
          }
          th += dth;
        }
        const im = new THREE.InstancedMesh(vg, K.mat("epi", "wet", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = true; im.receiveShadow = true; im.userData.sid = "villus"; B.pick.push(im);
        roll.add(im);
      }
      if (P.peyer) {
        const domeG = K.sdfDome(0.15, 0.10, 0.14, false, 18);
        for (const th of ppThetas) {
          const pt = spiralPt(rho0, pitch, th, P.hTop - 0.01);
          const dm = new THREE.Mesh(domeG, K.mat("fae", "wet", { vertexColors: true }));
          dm.applyMatrix4(K.Mdir([pt.x, pt.y, width * 0.12], [pt.nx, pt.ny, 0], 1));
          dm.castShadow = true; dm.userData.sid = "swiss_roll"; B.pick.push(dm); roll.add(dm);
          const pf = spiralPt(rho0, pitch, th, P.hMuc0 + 0.03);
          const fl = new THREE.Mesh(flatFolGeo, K.mat("follicle", "clay", { vertexColors: true }));
          fl.applyMatrix4(K.Mdir([pf.x, pf.y, width * 0.5 + 0.008], [pf.nx, pf.ny, 0], 1));
          roll.add(fl);
        }
      }
      roll.scale.setScalar(0.56);
      roll.position.set(-0.55, 0.02, 0);
      specimenRoot.add(roll);

      // 巻く前の帯（開いた腸）：渦巻きの外端から接線方向へ自然につなぐ
      const tailLen = 1.95;
      const tailKey = `l2_tail_${sp}_${site}`;
      const tailParts = L2_META_CACHE[tailKey] || (L2_META_CACHE[tailKey] = getL2StripLayers(sp, site, tailLen, 0, P.hTop, width, 38, "opened_strip", "tail"));
      const strip = new THREE.Group();
      addBandParts(tailParts, strip, "wet", "opened_strip");
      if (P.villi) {
        const vg = K.sdfVillus(P.vL * 0.85, P.vW, P.vLeaf, false, 16);
        const mats = [];
        const nX = Math.round(tailLen / P.vGap), nZ = Math.round(width / P.vGap);
        for (let i = 0; i < nX; i++) for (let j = 0; j < nZ; j++) {
          mats.push(K.Mdir([-tailLen * 0.5 + (i + 0.5) / nX * tailLen, P.hTop - 0.015, -width * 0.5 + (j + 0.5) / nZ * width], [0, 1, 0], 1, K.rand() * 3));
        }
        const im = new THREE.InstancedMesh(vg, K.mat("epi", "wet", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = true; im.userData.sid = "opened_strip"; B.pick.push(im); strip.add(im);
      }
      // 外端 (thetaMax) の接線角に合わせて滑らかに接続
      const endPt = spiralPt(rho0, pitch, thetaMax, 0);
      const tanAng = thetaMax + Math.PI * 0.5;
      const stripHolder = new THREE.Group();
      strip.position.set(tailLen * 0.46, 0, 0);
      stripHolder.add(strip);
      stripHolder.position.set(endPt.x, endPt.y, 0);
      stripHolder.rotation.z = tanAng - Math.PI; // 帯の +y（粘膜）が渦巻きの外側法線と一致
      roll.add(stripHolder);

      const bl = blade(2.8, 2.8, [-0.55, 0.02, 0.40], [0, 0, 0]); specimenRoot.add(bl);

      // スイスロール切片（スライド上：薄いSDF渦巻き切片）
      const secKey = `l2_sec_roll_${sp}_${site}`;
      const secData = L2_META_CACHE[secKey] || (L2_META_CACHE[secKey] = getL2SpiralLayers(sp, site, 0.040, 64, "section_view", "sec"));
      const sec = new THREE.Group();
      addBandParts(secData.parts, sec, "clay", "section_view");
      if (P.villi) {
        const mats = [];
        let th = 0.25;
        while (th < thetaMax - 0.12) {
          const R = rho0 + pitch * th / (Math.PI * 2) + P.hTop;
          const dth = (P.vGap * 1.05) / Math.max(0.35, R);
          if (!nearPPTh(th)) {
            const pt = spiralPt(rho0, pitch, th, P.hTop - 0.015);
            mats.push(K.Mdir([pt.x, pt.y, 0], [pt.nx, pt.ny, 0], [1, 0.86, 0.25]));
          }
          th += dth;
        }
        const im = new THREE.InstancedMesh(flatVilGeo, K.mat("epi", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      } else {
        const mats = [];
        let th = 0.25;
        while (th < thetaMax - 0.12) {
          const R = rho0 + pitch * th / (Math.PI * 2) + P.hTop;
          const dth = (P.cGap * 1.2) / Math.max(0.35, R);
          const pt = spiralPt(rho0, pitch, th, P.hTop - P.cD * 0.45);
          mats.push(K.Mdir([pt.x, pt.y, 0.008], [pt.nx, pt.ny, 0], [1, 1, 0.30]));
          th += dth;
        }
        const im = new THREE.InstancedMesh(flatCryptGeo, K.mat("crypt_lumen", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      }
      if (P.peyer) {
        for (const th of ppThetas) {
          const pf = spiralPt(rho0, pitch, th, P.hMuc0 + 0.03);
          const fl = new THREE.Mesh(flatFolGeo, K.mat("follicle", "clay", { vertexColors: true }));
          fl.applyMatrix4(K.Mdir([pf.x, pf.y, 0.006], [pf.nx, pf.ny, 0], 1)); sec.add(fl);
          const gc = new THREE.Mesh(flatGcGeo, K.mat("gc", "clay", { vertexColors: true }));
          gc.applyMatrix4(K.Mdir([pf.x, pf.y, 0.009], [pf.nx, pf.ny, 0], 1)); sec.add(gc);
        }
      }
      sec.scale.setScalar(0.34);
      putOnSlide(sec);
      labelSec = [2.9, -0.82, 0.4]; labelSpec = [-2.2, 1.38, 0]; labelBlade = [-1.15, 0.85, 0.45];
      let tt = 0; B.onUpdate((t, dt) => { tt += dt; bl.position.z = 0.40 + Math.sin(tt * 1.2) * 0.06; });
    } else {
      // 生検（ヒト）：開いた腸管＋ろ紙の上の粘膜小片（SDF）＋生検切片（SDF）
      const axis = new THREE.Group(); axis.rotation.y = Math.PI / 2; specimenRoot.add(axis);
      addTubePiece("biopsy", Math.PI * 0.9, Math.PI * 2.1, tubeLen, 0, axis, 0);

      // ろ紙（SDF丸角パッド）
      const paper = new THREE.Mesh(K.sdfRoundBox(1.12, 0.036, 0.92, 0.012, 22), K.matFixed(0xfbf9f4, "soft", { vertexColors: true }));
      paper.position.set(-1.7, -1.25, 1.1); paper.receiveShadow = true; groupSpec.add(paper);
      B.add(paper, "biopsy_paper");

      const len = 0.9;
      const lift = P.hSub0 + P.sub * 0.4;
      const bioKey = `l2_bio_3d_${sp}_${site}`;
      const bioParts = L2_META_CACHE[bioKey] || (L2_META_CACHE[bioKey] = getL2StripLayers(sp, site, len, lift, P.hTop, 0.46, 34, "biopsy_piece", "bio3d"));
      const piece = new THREE.Group();
      addBandParts(bioParts, piece, "wet", "biopsy_piece");
      const bioH = P.hTop - lift;
      if (P.villi) {
        const vg = K.sdfVillus(P.vL, P.vW, P.vLeaf, false, 16);
        const mats = [];
        const nX = Math.max(3, Math.round(len / P.vGap)), nZ = Math.max(2, Math.round(0.46 / P.vGap));
        for (let i = 0; i < nX; i++) for (let j = 0; j < nZ; j++) {
          mats.push(K.Mdir([-len * 0.5 + (i + 0.5) / nX * len, bioH - 0.012, -0.23 + (j + 0.5) / nZ * 0.46], [0, 1, 0], 1, K.rand() * 3));
        }
        const im = new THREE.InstancedMesh(vg, K.mat("epi", "wet", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = true; im.userData.sid = "villus"; B.pick.push(im); piece.add(im);
      } else {
        const cg = K.sdfEllipsoid(P.cW * 0.55, 0.012, P.cW * 0.55, 12);
        const mats = [];
        for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
          mats.push(K.Mdir([-len * 0.42 + i * (len * 0.84 / 7), bioH + 0.002, -0.17 + j * 0.11], [0, 1, 0], 1));
        }
        const im = new THREE.InstancedMesh(cg, K.mat("crypt_lumen", "soft", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.userData.sid = "crypt"; B.pick.push(im); piece.add(im);
      }
      piece.scale.setScalar(0.85); piece.position.set(-1.7, -1.23, 1.1); groupSpec.add(piece);

      const bl = blade(1.4, 1.2, [-1.7, -0.9, 1.32], [0, 0, 0]); groupSpec.add(bl);

      // 生検切片（スライド上）
      const secBioKey = `l2_sec_bio_${sp}_${site}`;
      const secBioParts = L2_META_CACHE[secBioKey] || (L2_META_CACHE[secBioKey] = getL2StripLayers(sp, site, len, lift, P.hTop, 0.040, 32, "section_view", "secbio"));
      const sec = new THREE.Group();
      addBandParts(secBioParts, sec, "clay", "section_view");
      if (P.villi) {
        const nV = Math.max(3, Math.round(len / P.vGap));
        const mats = [];
        for (let i = 0; i < nV; i++) mats.push(K.Mdir([-len * 0.5 + (i + 0.5) / nV * len, bioH - 0.012, 0], [0, 1, 0], [1, 0.92 + 0.08 * Math.sin(i * 2.1), 0.28]));
        const im = new THREE.InstancedMesh(flatVilGeo, K.mat("epi", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      } else {
        const nC = Math.max(4, Math.round(len / (P.cGap * 1.15)));
        const mats = [];
        for (let i = 0; i < nC; i++) mats.push(K.Mdir([-len * 0.5 + (i + 0.5) / nC * len, bioH - P.cD * 0.45, 0.008], [0, 1, 0], [1, 1, 0.32]));
        const im = new THREE.InstancedMesh(flatCryptGeo, K.mat("crypt_lumen", "clay", { vertexColors: true }), mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m)); sec.add(im);
      }
      sec.position.y = -bioH * 0.45;
      sec.scale.setScalar(1.05);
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
