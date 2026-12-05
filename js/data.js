// 腸管アトラス：階層・切り方・構造の解説（出典番号は refs.js）
window.GutApp = window.GutApp || {};
const GA = window.GutApp;

GA.SITES = { duo: "十二指腸", ileum: "回腸", colon: "結腸" };

GA.LEVELS = [
  { code: "L1", name: "消化管全体", subtitle: "部位と採取する場所", scale: { mouse: "臓器（模式）", human: "臓器（模式）" },
    summary: "胃から直腸までの並びと、組織を取る部位を示します。光っている所が選んだ部位です。スイスロールでは区間をまるごと使います。", refs: [19, 20, 21, 22, 30, 31] },
  { code: "L2", name: "切り方", subtitle: "刃の向きと切片の見え方", scale: { mouse: "腸管の一区間（模式）", human: "腸管の一区間（模式）" },
    summary: "同じ腸でも、刃を入れる向きで切片の見え方が変わります。左が腸と刃、右のスライドガラスの上が切片の見え方です。", refs: [25, 26, 27, 28, 29] },
  { code: "L3", name: "腸壁の層", subtitle: "粘膜・粘膜下層・筋層・漿膜", scale: { mouse: "壁の一部（模式）", human: "壁の一部（模式）" },
    summary: "腸壁を内腔側から粘膜・粘膜下層・筋層（内輪・外縦）・漿膜の順に見せます。前面は輪切り、側面は縦切りで見える面です。", refs: [33, 34, 18, 13, 19, 30] },
  { code: "L4", name: "絨毛と陰窩", subtitle: "上皮の細胞の種類と固有層", scale: { mouse: "陰窩–絨毛（模式）", human: "陰窩–絨毛（模式）" },
    summary: "陰窩の底の幹細胞から上皮が作られ、絨毛の先端へ移って剥がれます。パネート細胞・杯細胞・腸内分泌細胞と、固有層の血管・乳び管・免疫細胞の位置を示します。", refs: [1, 2, 3, 4, 5, 6, 7, 11] },
  { code: "L5", name: "上皮細胞", subtitle: "刷子縁・タイト結合・IgA輸送・粘液", scale: { mouse: "細胞（模式）", human: "細胞（模式）" },
    summary: "吸収上皮細胞と杯細胞の中身、細胞のすき間をふさぐタイト結合、形質細胞のIgAがpIgRで上皮を横切り分泌型IgAになる流れ、粘液層と細菌の位置を示します。", refs: [8, 9, 10, 11, 7] }
];

GA.CUTS = {
  trans: { name: "輪切り", en: "横断（transverse）",
    good: "全周の層構造を1枚で見られる。壁の厚さや、病変が周のどこにあるかを比べやすい。",
    note: "絨毛は中心へ向かって放射状に並ぶ。腸管に対して刃が斜めだと絨毛や陰窩が斜めに切れ、長さを測れない。",
    refs: [27] },
  long: { name: "縦切り", en: "縦断（longitudinal）",
    good: "長軸に沿って絨毛と陰窩が横から並んで見える。絨毛の高さ・陰窩の深さは、向きのよい全長の絨毛–陰窩で測る。",
    note: "腸管を開いて平らにしてから切ると、長い範囲を1枚に並べやすい。",
    refs: [28, 29] },
  roll: { name: "スイスロール", en: "Swiss roll（げっ歯類）",
    good: "開いて洗った腸を端から巻き、腸の長い範囲（区間の全長）を1枚の切片で見られる。",
    note: "切片で見える壁の向きは縦切りと同じ。巻く向き（粘膜を内・外のどちらにするか）は手順によって違う。",
    refs: [25, 26] },
  biopsy: { name: "生検（小片）", en: "endoscopic biopsy（ヒト）",
    good: "内視鏡で取った粘膜の小片を、粘膜面に垂直に切る。",
    note: "向きが悪い小片では絨毛の高さと陰窩の深さの比（Vh:Cd）を評価できない。",
    refs: [28, 29] }
};

GA.STRUCTURES = {
  // ---- L1 ----
  esophagus: { name: "食道", en: "Esophagus", desc: "口から胃へ食べ物を送る管。", refs: [] },
  stomach: { name: "胃", en: "Stomach", desc: "食道と十二指腸のあいだの袋。", species: { mouse: "マウスの胃は、腺のない前胃（白っぽい部分）と腺胃に分かれる形で描いている。", human: "ヒトの胃はJ字形で描いている。" }, refs: [30] },
  duodenum: { name: "十二指腸", en: "Duodenum", desc: "小腸の最初の部分。粘膜下層にブルンネル腺がある。", refs: [20, 18] },
  jejunum: { name: "空腸", en: "Jejunum", desc: "十二指腸に続く小腸の中ほど。", refs: [20] },
  ileum: { name: "回腸", en: "Ileum", desc: "小腸の最後の部分で、盲腸へつながる。パイエル板が多い。", refs: [20, 13] },
  cecum: { name: "盲腸", en: "Cecum", desc: "小腸と結腸のつなぎ目にある袋。", species: { mouse: "マウスの盲腸は大きく描いている。", human: "ヒトの盲腸から虫垂が伸びる。" }, refs: [19, 21] },
  appendix: { name: "虫垂", en: "Appendix", desc: "ヒトの盲腸から伸びる細い管。", refs: [19, 31] },
  cecal_patch: { name: "盲腸のリンパ組織（caecal patch）", en: "Caecal patch", desc: "虫垂を持たないマウスで、盲腸の先端にリンパ組織が集まる所。ここのIgA産生細胞は大腸・小腸へ移る。", refs: [31, 32] },
  colon: { name: "結腸", en: "Colon", desc: "盲腸から直腸までの大腸。", species: { human: "ヒトの結腸は結腸膨起（ふくらみ）と結腸ヒモで特徴づけられる。", mouse: "マウスの結腸は滑らかな管で描き、遠位に便の粒を描いている。" }, refs: [19] },
  peyers_patch_l1: { name: "パイエル板", en: "Peyer's patches", desc: "小腸の壁にあるリンパ組織の集まり（腸管関連リンパ組織 GALT の一部）。外から見ると白っぽい斑。", species: { human: "数は模式。ヒトの個数の出典（Cornes 1965）は数値を確認できていない。", mouse: "数は模式。" }, refs: [13, 14, 15, 16, 17] },
  sample_site: { name: "採取部位", en: "Sampling site", desc: "選んだ部位（上の「十二指腸／回腸／結腸」）の取る場所。スイスロールでは区間をまるごと使う。", refs: [26] },
  // ---- L2 ----
  cut_plane: { name: "刃の向き", en: "Plane of section", desc: "刃を入れる向き。輪切りは腸の長軸に垂直、縦切りは長軸に平行。", refs: [27] },
  section_view: { name: "切片の見え方", en: "Section on the slide", desc: "スライドガラスにのせた薄い切片の見え方（模式）。上の「色」をHE風にすると、HE染色に近い色で見られる。", refs: [] },
  specimen: { name: "腸管の一区間", en: "Intestinal segment", desc: "選んだ部位の腸管を短く切り出したもの。", refs: [] },
  swiss_roll: { name: "スイスロール", en: "Swiss roll", desc: "開いて洗った腸を端から巻いた塊。切ると渦巻きの切片になり、区間の全長を1枚で見られる。", refs: [25, 26] },
  opened_strip: { name: "開いた腸", en: "Opened intestine", desc: "腸管を開いて平らにし、内容物を洗った帯。粘膜（絨毛）が一面に並ぶ。", refs: [26] },
  biopsy_piece: { name: "生検の小片", en: "Biopsy fragment", desc: "内視鏡で取った粘膜の小片。向きをそろえて包埋する。", refs: [28, 29] },
  biopsy_paper: { name: "ろ紙", en: "Filter paper", desc: "小片の向きをそろえて置く台（模式）。", refs: [] },
  // ---- 層（L2・L3）----
  villus: { name: "絨毛", en: "Villus", desc: "小腸の粘膜から内腔へ突き出す指のような突起。表面は上皮、芯は粘膜固有層。結腸にはない。", site: { duo: "十二指腸では幅の広い葉のような形で描いている。", ileum: "回腸では細い指の形で描いている。" }, refs: [33] },
  crypt: { name: "陰窩", en: "Crypt of Lieberkühn", desc: "粘膜に落ち込んだ管状のくぼみ。底に幹細胞があり、上皮を作り続ける。", site: { colon: "結腸は絨毛がなく、杯細胞の多い陰窩が密に並ぶ。" }, refs: [2, 33] },
  epithelium: { name: "上皮", en: "Epithelium", desc: "内腔に面する一層の細胞。吸収上皮細胞・杯細胞などからなる。", refs: [2] },
  lamina_propria: { name: "粘膜固有層", en: "Lamina propria", desc: "上皮の下の結合組織。毛細血管・乳び管・形質細胞などの免疫細胞がいる。", refs: [11, 33] },
  muscularis_mucosae: { name: "粘膜筋板", en: "Muscularis mucosae", desc: "粘膜と粘膜下層の境にある薄い平滑筋の層。", refs: [33] },
  submucosa: { name: "粘膜下層", en: "Submucosa", desc: "粘膜の下の結合組織。血管と粘膜下神経叢（マイスナー）がある。", site: { duo: "十二指腸ではブルンネル腺がここにある。" }, refs: [34, 18] },
  submucosal_plexus: { name: "粘膜下神経叢（マイスナー）", en: "Submucosal (Meissner's) plexus", desc: "粘膜下層の神経の網。", refs: [34] },
  circular_muscle: { name: "内輪筋", en: "Inner circular muscle", desc: "筋層の内側。腸を輪状に取り巻く平滑筋。", refs: [34] },
  myenteric_plexus: { name: "筋層間神経叢（アウエルバッハ）", en: "Myenteric (Auerbach's) plexus", desc: "内輪筋と外縦筋のあいだの神経の網。", refs: [34] },
  longitudinal_muscle: { name: "外縦筋", en: "Outer longitudinal muscle", desc: "筋層の外側。腸の長軸に沿う平滑筋。", site: { colon: "ヒトの結腸では3本の結腸ヒモに集まる。" }, refs: [34, 19] },
  serosa: { name: "漿膜", en: "Serosa", desc: "腸の一番外側の薄い膜。", refs: [33] },
  vessels: { name: "血管", en: "Blood vessels", desc: "粘膜下層を走る動脈（赤）と静脈（青）。", refs: [34] },
  brunner_glands: { name: "ブルンネル腺", en: "Brunner's glands", desc: "主に近位十二指腸の粘膜下層にある腺。分泌物は粘液層を作り、酸から守り、十二指腸内容のpHを上げる。", refs: [18] },
  peyers_patch: { name: "パイエル板", en: "Peyer's patch", desc: "リンパ濾胞が集まり、内腔側へドーム状に盛り上がる。ドームの上皮（濾胞関連上皮）のM細胞が管腔の抗原を取り込む。ドームの上には絨毛がない。", refs: [12, 13, 14] },
  plica: { name: "輪状ひだ（ケルクリングひだ）", en: "Plicae circulares", desc: "粘膜下層を芯にした、周方向の大きなひだ。上にも絨毛が並ぶ。", species: { human: "ヒトでは十二指腸遠位・空腸・回腸近位にある。", mouse: "マウスの小腸にはない。" }, refs: [30] },
  taenia_coli: { name: "結腸ヒモ", en: "Taeniae coli", desc: "ヒトの結腸で外縦筋が3本の帯に集まったもの。", refs: [19] },
  face_view: { name: "切り方と見える面", en: "Which face each cut shows", desc: "前面は輪切り、側面は縦切りで見える面。スイスロールの切片は縦切りと同じ向きの壁を見ている。上の「切り方」で枠が移る。", refs: [26] },
  // ---- L4 ----
  enterocyte: { name: "吸収上皮細胞", en: "Enterocyte", desc: "絨毛の表面の大部分を占める細胞。内腔側に刷子縁（微絨毛）を持つ。", site: { colon: "結腸の表面の上皮細胞（コロノサイト）。" }, refs: [2] },
  brush_border: { name: "刷子縁（微絨毛）", en: "Brush border", desc: "吸収上皮細胞の内腔側に密に並ぶ微絨毛。", refs: [] },
  goblet_cell: { name: "杯細胞", en: "Goblet cell", desc: "杯（カップ）の形をした細胞で、ムチンを分泌して粘液層を作る。HE染色では粘液が淡く抜けて見える。", site: { colon: "結腸の陰窩に多い。" }, refs: [7] },
  paneth_cell: { name: "パネート細胞", en: "Paneth cell", desc: "小腸の陰窩の底にいて、抗菌ペプチドを大量に分泌する。隣の幹細胞を支える因子も出す。", refs: [4] },
  stem_cell: { name: "幹細胞（Lgr5陽性）", en: "Lgr5+ stem cell", desc: "陰窩の底でパネート細胞のあいだに並ぶ細胞。1個からすべての上皮の系列が生まれる（マウスの系譜追跡）。", refs: [1, 3] },
  ta_cell: { name: "増殖帯（TA細胞）", en: "Transit-amplifying cells", desc: "幹細胞から生まれ、分裂しながら上へ移る前駆細胞の帯。", refs: [2, 30] },
  eec: { name: "腸内分泌細胞", en: "Enteroendocrine cell", desc: "上皮に散らばり、ホルモンを出して消化・インスリン分泌・食欲を調節する。", refs: [6] },
  tuft_cell: { name: "タフト細胞", en: "Tuft cell", desc: "DCLK1を発現する、寿命の短い分泌系の細胞。", refs: [5] },
  iel: { name: "上皮内リンパ球", en: "Intraepithelial lymphocyte", desc: "上皮細胞のあいだにいるリンパ球（小さく濃い核）。", refs: [] },
  capillary: { name: "毛細血管", en: "Capillary", desc: "固有層の細い血管。", refs: [] },
  lacteal: { name: "乳び管", en: "Lacteal", desc: "絨毛の中心を通るリンパ管。", refs: [] },
  plasma_cell: { name: "IgA形質細胞", en: "IgA plasma cell", desc: "固有層の抗体産生細胞。腸粘膜には体内で最大の形質細胞の集団があり、二量体IgAを作る。", refs: [11, 10] },
  macrophage: { name: "マクロファージ", en: "Macrophage", desc: "固有層の貪食細胞。", refs: [] },
  cell_migration: { name: "上皮の入れ替わり", en: "Epithelial turnover", desc: "陰窩の底で生まれた上皮細胞は絨毛の先端へ移り、約3〜5日で内腔へ剥がれ落ちる（総説）。緑の粒がその動き。", refs: [2] },
  cut_height: { name: "輪切りで切れる高さ", en: "Transverse plane", desc: "輪切りでは絨毛を横に切るので、絨毛は丸い島、陰窩は丸い穴の並びに見える。", refs: [] },
  // ---- L5 ----
  tight_junction: { name: "タイト結合", en: "Tight junction", desc: "隣り合う上皮細胞の頂上付近で、細胞のすき間をふさぐ結合。", refs: [] },
  mucin_granule: { name: "ムチン顆粒", en: "Mucin granules", desc: "杯細胞の上部に詰まるムチン。放出されて粘液になる。", refs: [7, 9] },
  nucleus: { name: "核", en: "Nucleus", desc: "細胞の遺伝情報を収める。吸収上皮細胞では基底側にある。", refs: [] },
  mitochondria: { name: "ミトコンドリア", en: "Mitochondria", desc: "細胞のエネルギーを作る小器官。", refs: [] },
  er: { name: "小胞体", en: "Endoplasmic reticulum", desc: "タンパク質や脂質を作る膜の小器官。", refs: [] },
  basement_membrane: { name: "基底膜", en: "Basement membrane", desc: "上皮と固有層の境の薄い膜。", refs: [] },
  dimeric_iga: { name: "二量体IgA", en: "Dimeric IgA", desc: "形質細胞が出す、2つのIgAがJ鎖でつながった抗体。", refs: [10, 11] },
  pigr: { name: "pIgR と輸送小胞", en: "Polymeric Ig receptor", desc: "上皮の基底側で二量体IgAをつかみ、小胞に入れて頂端側へ運ぶ受容体。pIgRの一部は分泌成分（secretory component）になる。", refs: [10] },
  secretory_iga: { name: "分泌型IgA", en: "Secretory IgA", desc: "分泌成分のついたIgA。管腔の最初の防御として上皮を病原体や毒素から守る。", refs: [10, 11] },
  mucus_layer: { name: "粘液層（小腸）", en: "Small-intestinal mucus", desc: "小腸の粘液は1層。", refs: [9] },
  mucus_inner: { name: "粘液の内層（結腸）", en: "Inner mucus layer", desc: "結腸の粘液は2層。内層は緻密で上皮に付着し、細菌をほとんど含まない（マウス）。", refs: [8, 9] },
  mucus_outer: { name: "粘液の外層（結腸）", en: "Outer mucus layer", desc: "外層はゆるく動きやすく、細菌がすむ（マウス）。", refs: [8] },
  bacteria: { name: "腸内細菌", en: "Gut bacteria", desc: "内腔の細菌。結腸では粘液の外層にすみ、内層には入りにくい。", refs: [8, 22] }
};
