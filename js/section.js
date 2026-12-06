// 腸管アトラス：部位×動物種ごとの腸壁の寸法パラメータ（SDFモデル共通）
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
})();
