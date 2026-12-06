// 腸管アトラス：描画・カメラ・階層の切り替え・画面の部品
(function () {
  "use strict";
  const A = window.GutApp, K = window.GutKit, LV = window.GutLevels, BK = window.GutBaked;
  const canvas = document.getElementById("gl");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);

  // ===== 環境光（粘土〜樹脂の艶） =====
  (function makeEnv() {
    const es = new THREE.Scene();
    const g = new THREE.SphereGeometry(20, 16, 8);
    const pos = g.attributes.position, cols = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 20;
      const c = y > 0 ? [0.76 + 0.08 * y, 0.72 + 0.08 * y, 0.68 + 0.1 * y] : [0.58 - 0.18 * -y, 0.5 - 0.16 * -y, 0.44 - 0.14 * -y];
      cols.push(c[0], c[1], c[2]);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const sm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    es.add(new THREE.Mesh(g, sm));
    const tmp = [g, sm];
    const box = (w, h, p, k) => { const pg = new THREE.PlaneGeometry(w, h); const pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.97, k * 0.93), side: THREE.DoubleSide }); tmp.push(pg, pm); const m = new THREE.Mesh(pg, pm); m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); es.add(m); };
    box(8, 5, [7, 11, 8], 2.7); box(7, 7, [-11, 5, 5], 1.15); box(10, 4, [0, -3, -12], 0.95); box(5, 3, [0, 12, -2], 1.35);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(es, 0.035).texture;
    pm.dispose(); tmp.forEach((x) => x.dispose());
  })();
  scene.add(new THREE.HemisphereLight(0xfff5e8, 0xb59c84, 0.38));
  const key = new THREE.DirectionalLight(0xfff4e4, 1.2);
  key.position.set(5, 9, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.025;
  scene.add(key); scene.add(key.target);
  const fill = new THREE.DirectionalLight(0xdbe8ff, 0.3); fill.position.set(-6, 3, 5); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffe7cf, 0.34); rim.position.set(-4, 6, -8); scene.add(rim);
  const shadowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d"); const g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, "rgba(85,62,42,0.26)"); g.addColorStop(0.55, "rgba(85,62,42,0.1)"); g.addColorStop(1, "rgba(85,62,42,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.scale.set(12, 7, 1); scene.add(blob);

  // ===== 状態 =====
  const state = { species: "mouse", site: "ileum", cut: "trans", color: "illus", level: 0, labels: true, playing: true, drawerOpen: false, hudOpen: false, sel: null, tab: "s" };
  const levels = [null, null, null, null, null];
  const buildMs = [0, 0, 0, 0, 0];
  const cutEff = () => state.cut === "third" ? (state.species === "human" ? "biopsy" : "roll") : state.cut;
  const keyOf = (i) => state.species + "/" + state.site + (i < 4 ? "/" + cutEff() : "");
  const cam = { yaw: 0, pitch: 0.2, dist: 10, target: new THREE.Vector3(), tYaw: 0, tPitch: 0.2, tDist: 10, tTarget: new THREE.Vector3(), lastInput: -10 };
  let trans = null, time = 0, lastDistScale = 1;
  const focusRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 36), new THREE.MeshBasicMaterial({ color: 0xffb830, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
  focusRing.renderOrder = 20; focusRing.visible = false; scene.add(focusRing);

  function distScale() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w > 900) return 1;
    return Math.max(1.12, Math.min(2.15, 1.0 / Math.max(0.38, w / Math.max(1, h))));
  }
  function disposeLevel(L) {
    scene.remove(L.group);
    L.group.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
  function applyColors(L) {
    if (!L) return;
    K.mode = state.color;
    L.group.traverse((o) => {
      const m = o.material; if (!m || !m.userData || !m.userData.tissue) return;
      m.color.copy(K.lin(K.colorOf(m.userData.tissue, state.color)));
    });
  }
  function ensure(i) {
    let L = levels[i];
    if (L && L.key === keyOf(i)) return L;
    if (L) { disposeLevel(L); levels[i] = null; }
    K.mode = state.color;
    const t0 = performance.now();
    L = LV[i](state.species, state.site, cutEff());
    L.group = L.B.group; L.pick = L.B.pick; L.labels = L.B.labels; L.updaters = L.B.updaters;
    buildMs[i] = Math.round(performance.now() - t0);
    L.key = keyOf(i);
    L.group.visible = false;
    L.group.traverse((o) => {
      if (o.material) {
        o.material.userData.baseOpacity = o.material.opacity;
        o.material.userData.baseTransparent = o.material.transparent;
        o.material.userData.baseDepthWrite = o.material.depthWrite;
        o.material.userData.baseEmissive = o.material.emissive ? o.material.emissive.getHex() : 0;
      }
    });
    scene.add(L.group);
    levels[i] = L;
    return L;
  }
  function setOpacity(L, a) {
    L.group.traverse((o) => {
      const m = o.material; if (!m) return;
      if (a >= 1) { m.opacity = m.userData.baseOpacity; m.transparent = m.userData.baseTransparent; m.depthWrite = m.userData.baseDepthWrite; }
      else { m.transparent = true; m.opacity = m.userData.baseOpacity * a; m.depthWrite = false; }
      m.needsUpdate = true;
    });
  }
  function presetCam(L, instant, noScale) {
    const c = L.cam; const ds = noScale ? 1 : distScale();
    if (!noScale) lastDistScale = ds;
    cam.tYaw = c.yaw; cam.tPitch = c.pitch; cam.tDist = c.dist * ds; cam.tTarget.set(c.target[0], c.target[1], c.target[2]);
    if (instant) { cam.yaw = cam.tYaw; cam.pitch = cam.tPitch; cam.dist = cam.tDist; cam.target.copy(cam.tTarget); }
    blob.position.set(c.target[0], L.floorY, c.target[2]);
    key.target.position.set(c.target[0], c.target[1], c.target[2]);
    key.position.set(c.target[0] + 5, c.target[1] + 9, c.target[2] + 7);
  }

  // ===== 階層の移動 =====
  let pendingNav = 0, pendingLoad = 0;
  function goLevel(i) {
    i = Math.max(0, Math.min(4, i));
    if (trans || i === state.level) return;
    const from = levels[state.level];
    const run = () => {
      let to;
      try { to = ensure(i); } catch (err) { console.error(err); showLoader(true, "組み立てに失敗しました"); return; }
      const dir = i > state.level ? 1 : -1;
      state.level = i; state.sel = null;
      presetCam(to, true); to.group.visible = true; applyColors(to); setOpacity(to, 0);
      trans = { from, to, dir, t: 0 };
      if (dir > 0 && from && from.zoomSpot) { const sp = from.zoomSpot; focusRing.position.set(sp[0], sp[1], sp[2]); focusRing.visible = true; } else focusRing.visible = false;
      buildLabels(); renderPanel(); renderCutHud(); syncNav();
      const th = document.getElementById("th" + i); if (th && !th.classList.contains("ready")) thumb(i);
    };
    if (BK && !BK.isReadyFor(i, state.species, state.site, cutEff())) {
      const navSeq = ++pendingNav;
      pendingLoad++;
      showLoader(true, `L${i + 1} を読み込み中…`);
      BK.ensureFor(i, state.species, state.site, cutEff()).then(() => {
        pendingLoad = Math.max(0, pendingLoad - 1);
        if (navSeq !== pendingNav || trans) { showLoader(false); return; }
        run(); showLoader(false);
      });
    } else {
      run();
    }
  }
  function stepTransition(dt) {
    if (!trans) return;
    trans.t = Math.min(1, trans.t + dt / 0.85);
    const e = trans.t * trans.t * (3 - 2 * trans.t);
    const out = trans.dir > 0 ? 1 + 1.6 * e : 1 - 0.6 * e;
    const inn = trans.dir > 0 ? 0.4 + 0.6 * e : 2.4 - 1.4 * e;
    if (trans.from) { trans.from.group.scale.setScalar(out); setOpacity(trans.from, 1 - e); }
    trans.to.group.scale.setScalar(inn); setOpacity(trans.to, e);
    if (focusRing.visible && trans.from && trans.from.zoomSpot) {
      const sp = trans.from.zoomSpot;
      focusRing.position.set(sp[0] * out, sp[1] * out, sp[2] * out); focusRing.lookAt(camera.position);
      focusRing.scale.setScalar((1 + trans.t * 1.4) * (trans.from.zoomRingScale || 1));
      focusRing.material.opacity = Math.max(0, Math.sin(Math.min(1, trans.t * 1.6) * Math.PI) * 0.88);
    }
    labelsEl.style.opacity = trans.t > 0.85 ? (trans.t - 0.85) / 0.15 : 0;
    if (trans.t >= 1) {
      if (trans.from) { trans.from.group.visible = false; trans.from.group.scale.setScalar(1); setOpacity(trans.from, 1); }
      trans.to.group.scale.setScalar(1); setOpacity(trans.to, 1);
      focusRing.visible = false; labelsEl.style.opacity = 1; trans = null;
    }
  }

  // ===== 入力 =====
  let drag = null; const pointers = new Map(); let pinch0 = 0, wheelPush = 0;
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, moved: 0, pan: e.button === 2 || e.shiftKey }; if (pointers.size === 2) { const p = [...pointers.values()]; pinch0 = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); } });
  canvas.addEventListener("pointermove", (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const p = [...pointers.values()]; const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (pinch0 && d) zoomBy(pinch0 / d); pinch0 = d; return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.pan) { const s = cam.dist * 0.0012; const r = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), u = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1); cam.tTarget.addScaledVector(r, -dx * s).addScaledVector(u, dy * s); }
      else { cam.tYaw -= dx * 0.006; cam.tPitch = Math.max(-0.35, Math.min(1.35, cam.tPitch + dy * 0.005)); }
    } else hover(e);
  });
  const endPtr = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0; if (drag && drag.moved < 5 && e.type === "pointerup") click(e); drag = null; };
  canvas.addEventListener("pointerup", endPtr); canvas.addEventListener("pointercancel", endPtr);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  function zoomBy(f) {
    const L = levels[state.level]; if (!L || trans || !isFinite(f)) return;
    const ds = distScale(); const minD = L.cam.min * ds, maxD = L.cam.max * ds;
    cam.tDist *= f;
    if (cam.tDist < minD) { wheelPush += (minD - cam.tDist); cam.tDist = minD; if (wheelPush > 1.2 && state.level < 4) { wheelPush = 0; goLevel(state.level + 1); } }
    else if (cam.tDist > maxD) { wheelPush -= (cam.tDist - maxD); cam.tDist = maxD; if (wheelPush < -1.6 && state.level > 0) { wheelPush = 0; goLevel(state.level - 1); } }
    else wheelPush *= 0.6;
  }
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoomBy(Math.exp(Math.max(-200, Math.min(200, e.deltaY)) * 0.0012)); }, { passive: false });

  // ===== 当たり判定 =====
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickAt(e) {
    const L = levels[state.level]; if (!L || trans) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(L.pick, false);
    for (const h of hits) { const sid = h.object.userData.sid; if (sid && A.STRUCTURES[sid] && h.object.visible) return sid; }
    return null;
  }
  const tip = document.getElementById("tip");
  function hover(e) {
    const sid = pickAt(e);
    if (sid) { tip.textContent = A.STRUCTURES[sid].name; tip.style.left = e.clientX + 14 + "px"; tip.style.top = e.clientY + 14 + "px"; tip.classList.add("on"); canvas.style.cursor = "pointer"; }
    else { tip.classList.remove("on"); canvas.style.cursor = "grab"; }
  }
  function click(e) { select(pickAt(e)); }
  function select(sid) {
    state.sel = sid && A.STRUCTURES[sid] ? sid : null; renderPanel();
    if (state.sel && window.innerWidth <= 900) setDrawer(true);
    labelEls.forEach((l) => l.el.classList.toggle("sel", l.sid === state.sel));
  }

  // ===== ラベル =====
  const labelsEl = document.getElementById("labels"), linesEl = document.getElementById("lines");
  let labelEls = [];
  function measureLabels() { labelEls.forEach((l) => { if (l.el.style.display === "none") { l.w = 0; l.h = 0; } else { l.w = l.el.offsetWidth || 80; l.h = l.el.offsetHeight || 20; } }); }
  function buildLabels(skipMeasure) {
    labelEls.forEach((l) => { l.el.remove(); l.line.remove(); l.dot.remove(); });
    labelEls = [];
    const L = levels[state.level]; if (!L) return;
    L.labels.forEach((lb) => {
      const el = document.createElement("button");
      el.className = "lbl" + (lb.sid ? "" : " plain"); el.textContent = lb.text; el.type = "button";
      if (lb.sid) el.addEventListener("click", () => select(lb.sid));
      labelsEl.appendChild(el);
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line"); linesEl.appendChild(line);
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle"); dot.setAttribute("r", 3.2); linesEl.appendChild(dot);
      labelEls.push({ el, line, dot, sid: lb.sid, lb, w: 80, h: 20 });
    });
    if (!skipMeasure) measureLabels();
  }
  const tmpV = new THREE.Vector3();
  const safeBox = { x0: 270, x1: 1240, y0: 74, y1: 880 };
  const cutHud = document.getElementById("cutHud");
  const panel = document.getElementById("panel");
  function updateSafeBox() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const left = document.querySelector(".left").getBoundingClientRect(), hudR = cutHud.getBoundingClientRect(), right = panel.getBoundingClientRect();
    if (w > 900) { safeBox.x0 = Math.max(16, Math.max(left.right, hudR.right) + 14); safeBox.x1 = Math.min(w - 16, right.left - 14); safeBox.y0 = 72; safeBox.y1 = h - 78; }
    else {
      const topR = document.querySelector(".top").getBoundingClientRect(), zoomR = document.querySelector(".zoombar").getBoundingClientRect();
      safeBox.x0 = 8; safeBox.x1 = w - 8; safeBox.y0 = Math.max(64, Math.max(topR.bottom, hudR.bottom) + 8); safeBox.y1 = Math.max(safeBox.y0 + 120, Math.min(zoomR.top, left.top) - 8);
    }
  }
  function placeLabels() {
    const L = levels[state.level]; if (!L || !labelEls.length) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !isFinite(camera.aspect)) return;
    const wide = w > 900;
    const kx = wide ? Math.min(1, w / 1400) : Math.min(0.85, (safeBox.x1 - safeBox.x0) / 860);
    const ky = wide ? Math.min(1, w / 1400) : Math.min(0.85, (safeBox.y1 - safeBox.y0) / 720);
    const items = [];
    for (const l of labelEls) {
      const p = typeof l.lb.pos === "function" ? l.lb.pos() : l.lb.pos;
      tmpV.set(p[0], p[1], p[2]); (l.lb.space || L.group).localToWorld(tmpV); tmpV.project(camera);
      const show = state.labels && tmpV.z < 1 && isFinite(tmpV.x) && isFinite(tmpV.y);
      l.el.style.display = l.line.style.display = l.dot.style.display = show ? "" : "none";
      if (!show) continue;
      if (l.w < 10) { l.w = l.el.offsetWidth || 80; l.h = l.el.offsetHeight || 20; }
      const sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h;
      const hw = l.w * 0.5, hh = l.h * 0.5;
      let lx = sx + l.lb.off[0] * kx, ly = sy + l.lb.off[1] * ky;
      lx = Math.max(safeBox.x0 + hw, Math.min(safeBox.x1 - hw, lx));
      ly = Math.max(safeBox.y0 + hh, Math.min(safeBox.y1 - hh, ly));
      items.push({ l, sx, sy, lx, ly, hw, hh });
    }
    const padX = wide ? 8 : 4, padY = wide ? 6 : 4;
    for (let iter = 0; iter < (wide ? 16 : 22); iter++) {
      let moved = false;
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const dx = b.lx - a.lx, dy = b.ly - a.ly;
        const ox = (a.hw + b.hw + padX) - Math.abs(dx), oy = (a.hh + b.hh + padY) - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          moved = true;
          if (oy < ox * 1.15) { const s = dy >= 0 ? 1 : -1; a.ly -= s * oy * 0.55; b.ly += s * oy * 0.55; }
          else { const s = dx >= 0 ? 1 : -1; a.lx -= s * ox * 0.52; b.lx += s * ox * 0.52; }
        }
      }
      for (const a of items) { a.lx = Math.max(safeBox.x0 + a.hw, Math.min(safeBox.x1 - a.hw, a.lx)); a.ly = Math.max(safeBox.y0 + a.hh, Math.min(safeBox.y1 - a.hh, a.ly)); }
      if (!moved) break;
    }
    for (const a of items) {
      a.l.el.style.transform = `translate(${a.lx.toFixed(1)}px, ${a.ly.toFixed(1)}px) translate(-50%, -50%)`;
      a.l.line.setAttribute("x1", a.sx.toFixed(1)); a.l.line.setAttribute("y1", a.sy.toFixed(1));
      a.l.line.setAttribute("x2", a.lx.toFixed(1)); a.l.line.setAttribute("y2", a.ly.toFixed(1));
      a.l.dot.setAttribute("cx", a.sx.toFixed(1)); a.l.dot.setAttribute("cy", a.sy.toFixed(1));
    }
  }

  // ===== 画面の部品 =====
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => /^https:\/\//.test(u) ? u : "#";
  const SP = { mouse: "マウス", human: "ヒト" };
  const swatch = (sid) => {
    const T = { villus: "epi", crypt: "epi", epithelium: "epi", lamina_propria: "lp", muscularis_mucosae: "mm", submucosa: "sub", submucosal_plexus: "plexus", circular_muscle: "circ", myenteric_plexus: "plexus", longitudinal_muscle: "long", serosa: "serosa", vessels: "artery", brunner_glands: "brunner", peyers_patch: "follicle", plica: "sub", taenia_coli: "long",
      enterocyte: "epi", brush_border: "brush", goblet_cell: "goblet", paneth_cell: "paneth", stem_cell: "stem", ta_cell: "ta", eec: "eec", tuft_cell: "tuft", iel: "iel", capillary: "artery", lacteal: "lacteal", plasma_cell: "plasma", macrophage: "immune", cell_migration: "stem",
      mucin_granule: "goblet", nucleus: "nucleus", mitochondria: "mito", er: "er", basement_membrane: "bm", dimeric_iga: "plasma", pigr: "mcell", secretory_iga: "mcell", mucus_layer: "mucus", mucus_inner: "mucus_in", mucus_outer: "mucus", bacteria: "bacteria",
      stomach: "stomach", duodenum: "duo", jejunum: "si", ileum: "ileum", cecum: "cecum", appendix: "appendix", cecal_patch: "pp_spot", colon: "colon_out", peyers_patch_l1: "pp_spot", esophagus: "esoph" };
    const t = T[sid];
    if (sid === "tight_junction") return "#e07018";
    if (sid === "sample_site" || sid === "face_view" || sid === "cut_height" || sid === "cut_plane") return "#ffa21a";
    return t ? "#" + K.colorOf(t, state.color).toString(16).padStart(6, "0") : "#d9cfc3";
  };
  const panelBody = document.getElementById("panelBody"), drawerBar = document.getElementById("drawerBar"), drawerTitle = document.getElementById("drawerTitle"), drawerChev = document.getElementById("drawerChev");
  function setDrawer(open) { state.drawerOpen = !!open; panel.classList.toggle("open", state.drawerOpen); drawerBar.setAttribute("aria-expanded", String(state.drawerOpen)); drawerChev.textContent = state.drawerOpen ? "▼ 閉じる" : "▲ 開く"; updateSafeBox(); }
  drawerBar.addEventListener("click", () => setDrawer(!state.drawerOpen));
  const firstSentence = (s) => { const m = s.split("。")[0]; return m.length > 44 ? m.slice(0, 43) + "…" : m; };
  const refLinks = (ids) => ids.length ? ids.map((n) => { const r = A.REFERENCES[n]; return r ? `<a class="ref" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer"><span>[${n}]</span>${esc(r.short)}</a>` : ""; }).join("") : `<p class="scale-note">個別の出典は未照合です（教科書的な一般知識として書いています）。</p>`;

  function renderPanel() {
    const L = levels[state.level], LVd = A.LEVELS[state.level];
    if (!L) return;
    drawerTitle.textContent = state.sel ? A.STRUCTURES[state.sel].name : `${LVd.code} ${LVd.name}`;
    let body = "";
    if (state.sel) {
      const s = A.STRUCTURES[state.sel];
      const spN = s.species && s.species[state.species], stN = s.site && s.site[state.site];
      body = `<button class="back" id="back" type="button">‹ 一覧へ</button>
        <div class="d-head"><i style="background:${swatch(state.sel)}"></i><div><h2>${esc(s.name)}</h2><div class="en">${esc(s.en)}</div></div></div>
        <p class="d-desc">${esc(s.desc)}</p>
        ${spN ? `<div class="note sp"><b>${SP[state.species]}</b>${esc(spN)}</div>` : ""}
        ${stN ? `<div class="note st"><b>${A.SITES[state.site]}</b>${esc(stN)}</div>` : ""}
        <div class="sub">出典</div><div class="refs">${refLinks(s.refs || [])}</div>`;
    } else if (state.tab === "s") {
      body = `<div class="list">` + L.structures.filter((sid) => A.STRUCTURES[sid]).map((sid) => { const s = A.STRUCTURES[sid]; return `<button class="item" type="button" data-sid="${esc(sid)}"><i style="background:${swatch(sid)}"></i><span><b>${esc(s.name)}</b><em>${esc(firstSentence(s.desc))}</em></span><u>›</u></button>`; }).join("") + `</div>`;
    } else if (state.tab === "c") {
      const c = A.CUTS[cutEff()];
      body = `<div class="legend">` + ["trans", "long", state.species === "human" ? "biopsy" : "roll"].map((k) => { const x = A.CUTS[k]; return `<div style="display:block;padding:8px 0;border-bottom:1px solid var(--line)"><b style="font-size:13px">${esc(x.name)}</b> <span style="font-size:11px;color:var(--muted)">${esc(x.en)}</span><div style="font-size:12px;line-height:1.7;margin-top:4px">${esc(x.good)}</div><div style="font-size:11.5px;line-height:1.6;color:#6b5f54;margin-top:2px">${esc(x.note)}</div></div>`; }).join("") + `</div><div class="sub">出典</div><div class="refs">${refLinks([25, 26, 27, 28, 29])}</div>`;
      void c;
    } else {
      body = `<div class="refs">${refLinks(LVd.refs)}</div><p class="scale-note">全34件と各出典で確認した内容は references.md にあります。大きさ・本数は模式です。</p>`;
    }
    panelBody.innerHTML = `
      <div class="p-head"><span class="kicker">${LVd.code} · ${esc(LVd.subtitle)}</span><span class="count">0${state.level + 1} / 05</span></div>
      <h1>${esc(LVd.name)}</h1>
      <p class="sum">${esc(LVd.summary)}</p>
      <div class="meta">
        <div><span>大きさ</span><b>${esc(LVd.scale[state.species])}</b></div>
        <div><span>動物種</span><b>${SP[state.species]}</b></div>
        <div><span>部位</span><b>${A.SITES[state.site]}</b></div>
        <div><span>切り方</span><b>${esc(A.CUTS[cutEff()].name)}</b></div>
      </div>
      <div class="tabs">${[["s", "構造"], ["c", "切り方"], ["r", "出典"]].map((t) => `<button type="button" data-t="${t[0]}" class="${!state.sel && state.tab === t[0] ? "on" : ""}">${t[1]}</button>`).join("")}</div>
      <div class="p-body">${body}</div>`;
    panelBody.querySelectorAll(".item").forEach((b) => b.addEventListener("click", () => select(b.dataset.sid)));
    panelBody.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.t; state.sel = null; renderPanel(); labelEls.forEach((l) => l.el.classList.remove("sel")); }));
    const bk = document.getElementById("back"); if (bk) bk.addEventListener("click", () => select(null));
  }

  // 切り方ガイドの小さな図（切片の見え方の模式）
  function cutSvg(c) {
    const col = (t) => "#" + K.colorOf(t, state.color).toString(16).padStart(6, "0");
    const villi = state.site !== "colon";
    const W = 220, H = 92;
    let g = "";
    if (c === "trans") {
      const cx = 110, cy = 46, R = 40;
      g += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${col("long")}"/><circle cx="${cx}" cy="${cy}" r="${R - 5}" fill="${col("circ")}"/><circle cx="${cx}" cy="${cy}" r="${R - 11}" fill="${col("sub")}"/><circle cx="${cx}" cy="${cy}" r="${R - 15}" fill="${col("lp")}"/>`;
      const n = villi ? 22 : 34;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const r0 = R - 16, r1 = villi ? R - 30 : R - 19; g += `<line x1="${cx + r0 * Math.cos(a)}" y1="${cy + r0 * Math.sin(a)}" x2="${cx + r1 * Math.cos(a)}" y2="${cy + r1 * Math.sin(a)}" stroke="${col("epi")}" stroke-width="${villi ? 3.2 : 1.6}" stroke-linecap="round"/>`; }
      g += `<circle cx="${cx}" cy="${cy}" r="${villi ? 8 : 20}" fill="#fbf6ef"/>`;
    } else if (c === "long" || c === "biopsy") {
      const strip = (y0, dir, x0, x1) => {
        let s = `<rect x="${x0}" y="${dir > 0 ? y0 : y0 - 16}" width="${x1 - x0}" height="16" fill="${col("circ")}"/><rect x="${x0}" y="${dir > 0 ? y0 + 10 : y0 - 16}" width="${x1 - x0}" height="6" fill="${col("sub")}"/>`;
        const top = dir > 0 ? y0 + 16 : y0 - 16;
        s += `<rect x="${x0}" y="${dir > 0 ? top : top - 6}" width="${x1 - x0}" height="6" fill="${col("lp")}"/>`;
        for (let x = x0 + 5; x < x1 - 3; x += villi ? 10 : 5) s += villi ? `<rect x="${x - 2.4}" y="${dir > 0 ? top + 5 : top - 25}" width="4.8" height="20" rx="2.4" fill="${col("epi")}"/>` : `<line x1="${x}" y1="${dir > 0 ? top : top}" x2="${x}" y2="${dir > 0 ? top + 6 : top - 6}" stroke="${col("epi")}" stroke-width="1.5"/>`;
        return s;
      };
      if (c === "long") { g += strip(4, 1, 10, 210); g += strip(88, -1, 10, 210); }
      else { g += `<rect x="60" y="74" width="100" height="10" fill="#f4f1ea" stroke="#ddd3c4"/>` + strip(46, 1, 72, 148).replace(/y="(\d+(\.\d+)?)"/g, (m, v) => `y="${(+v) - 18}"`); }
    } else {
      // スイスロール：渦巻き
      let d = "", dv = "";
      for (let a = 0; a < Math.PI * 2 * 3.2; a += 0.08) { const r = 6 + 4.8 * a; const x = 110 + r * Math.cos(a) * 0.9, y = 46 + r * Math.sin(a) * 0.9; d += (d ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }
      g += `<path d="${d}" fill="none" stroke="${col("circ")}" stroke-width="5"/><path d="${d}" fill="none" stroke="${col("lp")}" stroke-width="2" transform="translate(1 1)"/>`;
      if (villi) for (let a = 0.6; a < Math.PI * 2 * 3.2; a += 0.45) { const r = 6 + 4.8 * a; const x = 110 + r * Math.cos(a) * 0.9, y = 46 + r * Math.sin(a) * 0.9; dv += `<circle cx="${(x + 3 * Math.cos(a)).toFixed(1)}" cy="${(y + 3 * Math.sin(a)).toFixed(1)}" r="1.6" fill="${col("epi")}"/>`; }
      g += dv;
    }
    return `<svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="切片の見え方の模式">${g}</svg>`;
  }
  function renderCutHud() {
    const c = cutEff(), C = A.CUTS[c];
    cutHud.classList.toggle("open", !!state.hudOpen);
    cutHud.innerHTML = `
      <button class="ch-toggle" id="chToggle" type="button" aria-expanded="${!!state.hudOpen}"><span>切り方：${esc(C.name)}</span><span>${state.hudOpen ? "▲ 閉じる" : "▼ 見え方"}</span></button>
      <div class="ch-body">
        <div class="ch-head"><b>切り方：${esc(C.name)}</b><span>${esc(C.en)}</span></div>
        ${cutSvg(c)}
        <div class="ch-row"><i>見えるもの</i>${esc(C.good)}</div>
        <div class="ch-row"><i>注意</i>${esc(C.note)}</div>
        <div class="ch-refs">${C.refs.map((n) => A.REFERENCES[n] ? `<a href="${esc(safeUrl(A.REFERENCES[n].url))}" target="_blank" rel="noopener noreferrer">[${n}]</a>` : "").join("")}</div>
      </div>`;
    document.getElementById("chToggle").addEventListener("click", () => { state.hudOpen = !state.hudOpen; renderCutHud(); updateSafeBox(); });
  }

  const cards = document.getElementById("cards");
  function renderCards() {
    cards.innerHTML = A.LEVELS.map((lv, i) => `<button class="card" type="button" data-i="${i}"><img alt="" id="th${i}"><span><b>${esc(lv.name)}</b><em>${esc(lv.subtitle)}</em></span><u>›</u></button>`).join("") + `<div class="cards-foot">5 階層 · 臓器から細胞まで</div>`;
    cards.querySelectorAll(".card").forEach((c) => c.addEventListener("click", () => goLevel(+c.dataset.i)));
  }
  function syncNav() {
    cards.querySelectorAll(".card").forEach((c) => c.classList.toggle("on", +c.dataset.i === state.level));
    if (window.innerWidth <= 900) { const act = cards.querySelector(".card.on"); if (act) cards.scrollLeft = Math.max(0, act.offsetLeft - (cards.clientWidth - act.offsetWidth) * 0.5); }
    document.querySelectorAll("#ticks button").forEach((b) => b.classList.toggle("on", +b.dataset.i === state.level));
    document.getElementById("zr").value = state.level;
    document.querySelectorAll("#species button").forEach((b) => b.classList.toggle("on", b.dataset.v === state.species));
    document.querySelectorAll("#site button").forEach((b) => b.classList.toggle("on", b.dataset.v === state.site));
    document.querySelectorAll("#cut button").forEach((b) => b.classList.toggle("on", b.dataset.v === state.cut));
    document.getElementById("cutThird").textContent = state.species === "human" ? "生検" : "スイスロール";
    document.getElementById("btnColor").textContent = state.color === "he" ? "色：HE染色風" : "色：イラスト";
    document.getElementById("btnColor").classList.toggle("on", state.color === "he");
    document.getElementById("btnLabels").classList.toggle("on", state.labels);
    document.getElementById("btnPlay").classList.toggle("on", state.playing);
    document.getElementById("btnPlay").textContent = state.playing ? "動き：再生中" : "動き：停止中";
  }
  function rebuildCurrent() {
    if (trans) return;
    const doRebuild = () => {
      try {
        const L = ensure(state.level);
        levels.forEach((o, i) => { if (o && i !== state.level) o.group.visible = false; });
        L.group.visible = true; applyColors(L); setOpacity(L, 1);
        state.sel = null; buildLabels(); renderPanel(); renderCutHud(); syncNav(); thumb(state.level);
        scheduleIdle(() => rebuildOthers(0));
      } catch (err) { console.error(err); showLoader(true, "組み立てに失敗しました"); }
    };
    if (BK && !BK.isReadyFor(state.level, state.species, state.site, cutEff())) {
      const navSeq = ++pendingNav;
      pendingLoad++;
      showLoader(true, "読み込み中…");
      BK.ensureFor(state.level, state.species, state.site, cutEff()).then(() => {
        pendingLoad = Math.max(0, pendingLoad - 1);
        if (navSeq !== pendingNav || trans) { showLoader(false); return; }
        doRebuild(); showLoader(false);
      });
    } else {
      doRebuild();
    }
  }
  function rebuildOthers(i) {
    if (i > 4) return;
    if (i === state.level || (levels[i] && levels[i].key === keyOf(i))) { rebuildOthers(i + 1); return; }
    scheduleIdle(() => {
      if (trans) { setTimeout(() => rebuildOthers(i), 150); return; }
      const snapId = keyOf(i);
      const loadP = BK ? BK.ensureFor(i, state.species, state.site, cutEff()) : Promise.resolve();
      loadP.then(() => {
        if (trans || keyOf(i) !== snapId) { setTimeout(() => rebuildOthers(i), 150); return; }
        try { ensure(i); applyColors(levels[i]); thumb(i); } catch (err) { console.error(err); }
        rebuildOthers(i + 1);
      });
    });
  }
  const segClick = (id, prop) => document.querySelectorAll(`#${id} button`).forEach((b) => b.addEventListener("click", () => { if (state[prop] === b.dataset.v || trans) return; state[prop] = b.dataset.v; rebuildCurrent(); }));
  segClick("species", "species"); segClick("site", "site"); segClick("cut", "cut");
  function toggleColor() { state.color = state.color === "he" ? "illus" : "he"; K.mode = state.color; levels.forEach(applyColors); renderPanel(); renderCutHud(); syncNav(); levels.forEach((o, i) => o && thumb(i)); }
  document.getElementById("btnColor").addEventListener("click", toggleColor);
  document.getElementById("btnLabels").addEventListener("click", () => { state.labels = !state.labels; syncNav(); });
  document.getElementById("btnPlay").addEventListener("click", () => { state.playing = !state.playing; syncNav(); });
  document.getElementById("zr").addEventListener("input", (e) => goLevel(+e.target.value));
  document.querySelectorAll("#ticks button").forEach((b) => b.addEventListener("click", () => goLevel(+b.dataset.i)));
  document.getElementById("zin").addEventListener("click", () => goLevel(state.level + 1));
  document.getElementById("zout").addEventListener("click", () => goLevel(state.level - 1));
  document.getElementById("reset").addEventListener("click", () => { const L = levels[state.level]; if (L) presetCam(L, false); });
  window.addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "range") return;
    if (e.key === "ArrowRight" || e.key === "+") goLevel(state.level + 1);
    if (e.key === "ArrowLeft" || e.key === "-") goLevel(state.level - 1);
    if (e.code === "KeyC") toggleColor();
    if (e.key === "Escape") { if (state.sel) select(null); else if (state.drawerOpen) setDrawer(false); }
  });
  const loader = document.getElementById("loader");
  function showLoader(on, text) { loader.classList.toggle("on", on); if (text) loader.querySelector("span").textContent = text; }

  // ===== 大きさ =====
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return; // 最小化などで0のときは待つ（ラベル座標のNaNを防ぐ）
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // 狭い画面では上の操作列が折り返して段数が変わるので、切り方ガイドをその下に置く
    cutHud.style.top = w > 900 ? "" : Math.round(document.querySelector(".top").getBoundingClientRect().bottom + 6) + "px";
    const left = document.querySelector(".left").getBoundingClientRect(), right = panel.getBoundingClientRect();
    const wide = w > 900, ds = distScale();
    if (Math.abs(ds - lastDistScale) > 0.001 && levels[state.level]) { const r = ds / lastDistScale; cam.tDist *= r; cam.dist *= r; lastDistScale = ds; }
    const cx = wide ? ((left.right + right.left) / 2 - w / 2) : 0;
    let cyOff = 0;
    if (!wide) { const topR = document.querySelector(".top").getBoundingClientRect(), zoomR = document.querySelector(".zoombar").getBoundingClientRect(); cyOff = h * 0.5 - (topR.bottom + Math.min(zoomR.top, left.top)) * 0.5; }
    camera.setViewOffset(w, h, -cx, cyOff, w, h); camera.updateProjectionMatrix();
    updateSafeBox(); measureLabels();
  }
  window.addEventListener("resize", resize);

  // ===== 描画ループ（「動き」は中の物質の流れだけ。全体は操作しない限り回さない）=====
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (state.playing) time += dt;
    const realT = now / 1000, L = levels[state.level];
    const k = 1 - Math.exp(-dt * 6);
    cam.yaw += (cam.tYaw - cam.yaw) * k; cam.pitch += (cam.tPitch - cam.pitch) * k; cam.dist += (cam.tDist - cam.dist) * k; cam.target.lerp(cam.tTarget, k);
    camera.position.set(cam.target.x + cam.dist * Math.sin(cam.yaw) * Math.cos(cam.pitch), cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * Math.cos(cam.yaw) * Math.cos(cam.pitch));
    camera.lookAt(cam.target);
    stepTransition(dt);
    const run = (LL) => { if (LL && LL.group.visible) LL.updaters.forEach((f) => f(time, state.playing ? dt : 0)); };
    run(L); if (trans && trans.from) run(trans.from);
    if (L) L.group.traverse((o) => {
      const m = o.material; if (!m || !m.emissive) return;
      if (state.sel && o.userData.sid === state.sel) m.emissive.setRGB(0.22 + 0.12 * Math.sin(realT * 4), 0.17 + 0.09 * Math.sin(realT * 4), 0.08);
      else m.emissive.setHex(m.userData.baseEmissive || 0);
    });
    renderer.render(scene, camera);
    placeLabels();
    requestAnimationFrame(frame);
  }

  // ===== サムネイル =====
  const TH = 160; let thRT = null, thBuf, thCanvas, thCtx, thImg, thCam;
  function thumb(i) {
    const L = levels[i]; if (!L) return;
    if (!thRT) { thRT = new THREE.WebGLRenderTarget(TH, TH, { encoding: THREE.sRGBEncoding }); thBuf = new Uint8Array(TH * TH * 4); thCanvas = document.createElement("canvas"); thCanvas.width = thCanvas.height = TH; thCtx = thCanvas.getContext("2d"); thImg = thCtx.createImageData(TH, TH); thCam = new THREE.PerspectiveCamera(30, 1, 0.1, 120); }
    const prevVis = levels.map((o) => (o ? o.group.visible : false)), prevBlob = blob.position.clone(), prevRing = focusRing.visible, pkT = key.target.position.clone(), pkP = key.position.clone();
    levels.forEach((o) => o && (o.group.visible = false)); L.group.visible = true; focusRing.visible = false;
    const c = L.cam, d = c.dist * 0.9;
    thCam.position.set(c.target[0] + d * Math.sin(c.yaw) * Math.cos(c.pitch), c.target[1] + d * Math.sin(c.pitch), c.target[2] + d * Math.cos(c.yaw) * Math.cos(c.pitch));
    thCam.lookAt(c.target[0], c.target[1], c.target[2]);
    blob.position.set(c.target[0], L.floorY, c.target[2]);
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(thRT); renderer.clear(); renderer.render(scene, thCam); renderer.readRenderTargetPixels(thRT, 0, 0, TH, TH, thBuf); renderer.setRenderTarget(prevRT);
    levels.forEach((o, k2) => o && (o.group.visible = prevVis[k2])); blob.position.copy(prevBlob); focusRing.visible = prevRing; key.target.position.copy(pkT); key.position.copy(pkP);
    const dst = thImg.data;
    for (let y = 0; y < TH; y++) { const sy = (TH - 1 - y) * TH * 4, dy = y * TH * 4; for (let x = 0; x < TH * 4; x += 4) { const a = thBuf[sy + x + 3] / 255, ia = 1 - a; dst[dy + x] = Math.round(thBuf[sy + x] * a + 244 * ia); dst[dy + x + 1] = Math.round(thBuf[sy + x + 1] * a + 237 * ia); dst[dy + x + 2] = Math.round(thBuf[sy + x + 2] * a + 228 * ia); dst[dy + x + 3] = 255; } }
    thCtx.putImageData(thImg, 0, 0);
    const el = document.getElementById("th" + i); if (el) { el.src = thCanvas.toDataURL("image/png"); el.classList.add("ready"); }
  }

  // ===== 起動：L1を先に出して操作可能に → 残りは裏で1つずつ =====
  const scheduleIdle = (fn) => { if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 150 }); else setTimeout(fn, 30); };
  function buildRemaining(i) {
    if (i >= 5) { window.__gut.allBuiltMs = Math.round(performance.now()); return; }
    scheduleIdle(() => {
      if (trans) { setTimeout(() => buildRemaining(i), 120); return; }
      const snapKey = keyOf(i);
      const loadP = BK ? BK.ensureFor(i, state.species, state.site, cutEff()) : Promise.resolve();
      loadP.then(() => {
        if (trans || keyOf(i) !== snapKey) { setTimeout(() => buildRemaining(i), 120); return; }
        try { ensure(i); applyColors(levels[i]); thumb(i); } catch (err) { console.error(err); }
        buildRemaining(i + 1);
      });
    });
  }
  function finishBoot(tBakedStart) {
    try {
      const tBakedDone = performance.now();
      const L = ensure(0);
      L.group.visible = true; presetCam(L, true); state.level = 0;
      renderCards(); renderPanel(); renderCutHud(); syncNav(); buildLabels(true); resize();
      camera.position.set(cam.target.x + cam.dist * Math.sin(cam.yaw) * Math.cos(cam.pitch), cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * Math.cos(cam.yaw) * Math.cos(cam.pitch));
      camera.lookAt(cam.target); renderer.render(scene, camera); placeLabels();
      showLoader(false);
      window.__gut.bakedMs = Math.round(tBakedDone - tBakedStart);
      window.__gut.bootMs = Math.round(performance.now());
      last = performance.now();
      requestAnimationFrame(frame);
      setTimeout(() => { try { thumb(0); } catch (err) { console.error(err); } buildRemaining(1); }, 60);
      setTimeout(() => { const okHost = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1"; if ("serviceWorker" in navigator && okHost) navigator.serviceWorker.register("sw.js").catch(() => {}); }, 1500);
    } catch (err) { console.error(err); showLoader(true, "組み立てに失敗しました：" + err.message); }
  }
  function boot() {
    const tBakedStart = performance.now();
    if (BK) {
      BK.loadChunk("l1_default").then(() => finishBoot(tBakedStart));
    } else {
      finishBoot(tBakedStart);
    }
  }
  window.__gut = { state, levels, goLevel, select, setDrawer, resize, camera, renderer, bootMs: 0, bakedMs: 0, allBuiltMs: 0, buildMs, toggleColor, rebuildCurrent, isTransitioning: () => !!trans || pendingLoad > 0 };
  boot();
})();
