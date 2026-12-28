/* =====================================================================
 * 净土双六盘面呈现层 —— public/art.js
 * ---------------------------------------------------------------------
 * 盘面是一幅十界曼荼羅大画（assets/mandala-board.webp，1408×1568），
 * 92 格是画中的位置：格名签条压格顶、落点印在画中人物身上，3D 棋子
 * 按落点在画中移动。
 *
 * 本文件是全站唯一的盘面美术来源，接口如下：
 *   BOARD_W / BOARD_H      盘面坐标系（1446×1568：左 38 为界名签带，
 *                          其余 1408 与大画同宽同高，1:1 对应）
 *   backdropSVG()          整幅盘面底画 -> '<svg …>…</svg>' 字符串
 *                          （viewBox = 0 0 BOARD_W BOARD_H，铺满盘面；
 *                          大画以 <image> 引用 assets/mandala-board.webp）
 *   cellLayout()           { 格id: {x, y} } 92 格＋'start' 的落点坐标
 *                          （坐标系同上；签条以该点为中心呈现，棋子
 *                          落点亦以此为准）
 *   tierTags()             [{tier, label, x, y}] 十界界名签位置
 * board.js 只有规则数据（格名/界别/列位/飞跳表），不含任何图；
 * app.js 只经上述接口取底画与格位，不内嵌图元、不写死坐标。
 *
 * 格位配比与空间版《净土双六联机版》最终版同源实测：十界带高（自上
 * 而下，单位为大画像素，总和 1568）佛 330、菩萨 190、缘觉 155、
 * 声闻 145、天上 175、人间 120、修罗 130、畜生 110、饿鬼 105、
 * 地狱 108；落点在每带高度的 52% 处（画中人物身位）。横向：常格按
 * 列心取位；佛界五格各跨两列，取跨幅中心（佛居正中）；出发格跨
 * 畜生、饿鬼两带中央，横居中、纵取两带合并高度的 52%。
 * ===================================================================== */
'use strict';

/* ---- 盘面坐标系 ---- */
var BOARD_W = 1446, BOARD_H = 1568;
var LABEL_W = 38;                 /* 界名签带宽（其右即大画左缘） */
var IMG_X = LABEL_W, IMG_W = 1408, IMG_H = 1568;
var PIN_FRAC = 0.52;              /* 落点在带高中的比例（人物身位） */

/* 十界带：tier -> [带顶 y, 带高]（自盘顶向下，与大画十带实测配比） */
var TIER_BAND = {
  10: [0, 330],    /* 佛界 */
  9:  [330, 190],  /* 菩萨界 */
  8:  [520, 155],  /* 缘觉界 */
  7:  [675, 145],  /* 声闻界 */
  6:  [820, 175],  /* 天上界 */
  5:  [995, 120],  /* 人间界 */
  4:  [1115, 130], /* 阿修罗界 */
  3:  [1245, 110], /* 畜生界 */
  2:  [1355, 105], /* 饿鬼界 */
  1:  [1460, 108]  /* 地狱界 */
};

function backdropSVG() {
  var s = '<svg viewBox="0 0 ' + BOARD_W + ' ' + BOARD_H + '" preserveAspectRatio="none" fill="none" aria-hidden="true">';
  s += '<defs><linearGradient id="mandala-silk" x1="0" y1="0" x2="0" y2="1">'
     + '<stop offset="0" stop-color="#f2e3b2"/><stop offset="0.55" stop-color="#ecdca6"/><stop offset="1" stop-color="#e2cd8e"/>'
     + '</linearGradient></defs>';
  /* 旧绢底（界名签带与画外缘） */
  s += '<rect x="0" y="0" width="' + BOARD_W + '" height="' + BOARD_H + '" fill="url(#mandala-silk)" stroke="none"/>';
  /* 十界曼荼羅大画：左接界名签带，满幅铺盘 */
  s += '<image href="assets/mandala-board.webp" x="' + IMG_X + '" y="0" width="' + IMG_W + '" height="' + IMG_H + '" preserveAspectRatio="none"/>';
  s += '</svg>';
  return s;
}

function cellLayout() {
  var B = (typeof window !== 'undefined' && window.JodoBoard) ||
          (typeof module !== 'undefined' ? require('./board.js') : null);
  var out = {};
  if (!B) return out;
  Object.keys(B.CELLS).forEach(function (id) {
    var c = B.CELLS[id];
    if (id === 'start') {
      /* 出发格跨畜生（带顶 1245）、饿鬼两带（合并高 215），横居中 */
      var sBand = TIER_BAND[3], gBand = TIER_BAND[2];
      out[id] = {
        x: Math.round(IMG_X + 0.5 * IMG_W),
        y: Math.round(sBand[0] + PIN_FRAC * (gBand[0] + gBand[1] - sBand[0]))
      };
      return;
    }
    var band = TIER_BAND[c.tier];
    var fx = c.tier === 10 ? c.col / 10 : (c.col - 0.5) / 10;
    out[id] = {
      x: Math.round(IMG_X + fx * IMG_W),
      y: Math.round(band[0] + PIN_FRAC * band[1])
    };
  });
  return out;
}

function tierTags() {
  var B = (typeof window !== 'undefined' && window.JodoBoard) ||
          (typeof module !== 'undefined' ? require('./board.js') : null);
  var out = [];
  if (!B) return out;
  Object.keys(TIER_BAND).forEach(function (t) {
    var band = TIER_BAND[t];
    out.push({ tier: +t, label: B.TIERS[t].label, x: LABEL_W / 2, y: Math.round(band[0] + band[1] / 2) });
  });
  return out;
}

/* ---- 双用出口：Node（测试校验）与浏览器（window.JodoArt） ---- */
var JodoArt = {
  BOARD_W: BOARD_W, BOARD_H: BOARD_H,
  backdropSVG: backdropSVG, cellLayout: cellLayout, tierTags: tierTags
};
if (typeof module !== 'undefined' && module.exports) module.exports = JodoArt;
if (typeof window !== 'undefined') window.JodoArt = JodoArt;
