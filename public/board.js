/* 净土双六盘面规则数据（只含数据，不含图）
 * —— 逐字移植自 Muse 空间《净土双六联机版》(jing-tu-shuang-liu-lian-ji-ban)
 * 的 server/src/gamedata.ts 数据段：文字骰六面、十界 92 格、飞跳表（计算
 * 式＋关键格显式表）、关键格注。仅剥去 TypeScript 的 export 语法并加
 * CommonJS/浏览器双用出口，数据一字未改。服务器与浏览器共用本文件，
 * 联机结算以服务器端的本表为准。
 * 格图/立绘图库不在本文件：在可整体替换的 public/art.js。
 */
'use strict';
// Board data ported verbatim from the single-player Chinese v3 build
// (jing-tu-shuang-liu): faces, tiers, cells, jump table computation,
// key-cell notes and the 92 gongbi/Dunhuang cell icons. Do not retype —
// regenerate from the v3 source if the board ever changes.

var FACES=[
 {ch:"南",kana:"nán"},
 {ch:"无",kana:"wú"},
 {ch:"分",kana:"fēn"},
 {ch:"身",kana:"shēn"},
 {ch:"诸",kana:"zhū"},
 {ch:"佛",kana:"fó"}
];
var FACE_CHARS=FACES.map(function(f){return f.ch;});

/* ---- cell definitions: [id, name, col] per tier (bottom tier=1) ---- */
var TIERS={
 1:{label:"地狱界",cells:[["enma","阎魔",1],["tokkatsu","等活地狱",2],["kokujo","黑绳地狱",3],["shugo","众合地狱",4],["kyokan","叫唤地狱",5],["daikyokan","大叫唤地狱",6],["shonetsu","焦热地狱",7],["daishonetsu","大焦热地狱",8],["muken","无间地狱",9],["eichin","永沉",10]]},
 2:{label:"饿鬼界",cells:[["usaikaki","有财饿鬼",1],["shosai","少财饿鬼",2],["musai","无财饿鬼",3],["kokko","炬口饿鬼",4],["harinodo","针喉饿鬼",7],["shokuda","食唾饿鬼",8],["koya","旷野饿鬼",9],["juzuka","住冢饿鬼",10]]},
 3:{label:"畜生界",cells:[["chikusho","畜生",1],["sakana","鱼·水族",2],["uma","马",3],["tori","鸟",4],["ryu","龙",7],["hebi","蛇",8],["kitsune","狐",9],["saru","猿",10]]},
 4:{label:"阿修罗界",cells:[["shura","修罗",1],["rako","罗睺阿修罗",2],["bimashitsu","毗摩质多罗",3],["senshura","战修罗",4],["fun'nu","忿怒修罗",5],["kaishura","海修罗",6],["sanshura","山修罗",7],["toshura","斗争修罗",8],["kijun","归顺修罗",9],["shuragu","修罗宫",10]]},
 5:{label:"人间界",cells:[["nannin","南阎浮之人",1],["sennin","仙人",2],["hyakusho","百姓",3],["shonin","商人",4],["shokunin","工匠",5],["gakusha","学者",6],["bushi","武士",7],["so","僧",8],["ni","尼",9],["choja","长者",10]]},
 6:{label:"天上界",cells:[["shitenno","四天王天",1],["toriten","忉利天",2],["yamaten","夜摩天",3],["tosotsu","兜率天",4],["naitosotsu","内兜率",5],["kerakuten","化乐天",6],["takejizai","他化自在天",7],["shikukyu","色究竟天",8],["shikumuhen","空无边处天",9],["mushikiten","非想非非想天",10]]},
 7:{label:"声闻界",cells:[["sudako","须陀洹向",1],["sudaka","须陀洹果",2],["shidako","斯陀含向",3],["shidaka","斯陀含果",4],["anako","阿那含向",5],["anaka","阿那含果",6],["arako","阿罗汉向",7],["araka","阿罗汉果",8],["kendo","见道",9],["shudo","修道",10]]},
 8:{label:"缘觉界",cells:[["shiryo","资粮位",1],["kagyo","加行位",2],["kendoe","见道位",3],["shudoe","修道位",4],["mugaku","无学道",5],["dokkaku","独觉",6],["hekishi","辟支佛",7],["rinsei","林栖独觉",8],["bukyo","部行独觉",9],["rin'yu","鳞喻独觉",10]]},
 9:{label:"菩萨界",cells:[["ji1","初地",1],["ji2","二地",2],["ji3","三地",3],["ji4","四地",4],["ji5","五地",5],["ji6","六地",6],["ji7","七地",7],["ji8","八地",8],["ji9","九地",9],["ji10","十地",10]]},
 10:{label:"佛界",cells:[["sahosho","左补处",1],["tokaku","等觉",3],["agari","佛（终点）",5],["myokaku","妙觉",7],["uhosho","右补处",9]]}
};
var CELLS={}, ORDER=[];
Object.keys(TIERS).forEach(function(t){
  TIERS[t].cells.forEach(function(c){
    CELLS[c[0]]={id:c[0],name:c[1],tier:+t,col:c[2]};
    ORDER.push(c[0]);
  });
});
CELLS["start"]={id:"start",name:"南阎浮州",tier:0,col:5};
var KEY={"start":1,"enma":1,"muken":1,"eichin":1,"tosotsu":1,"naitosotsu":1,"sahosho":1,"uhosho":1,"tokaku":1,"myokaku":1,"agari":1,"ji1":1,"ji10":1,"mushikiten":1};
var SUB={
 start:"六字皆有飞往。",
 enma:"掷南、无，直飞补处——捷径之格。",
 muken:"掷南，堕永沉。慎之。",
 eichin:"无出口。堕入即终局。",
 tosotsu:"掷身、诸、佛，入内兜率。",
 naitosotsu:"可直飞补处。",
 sahosho:"上通等觉、妙觉。",
 uhosho:"上通等觉、妙觉。",
 tokaku:"掷诸、佛，登佛。",
 myokaku:"掷诸、佛，登佛。",
 agari:"终点。",
 ji1:"诸→二地，佛→三地。",
 ji10:"诸→左补处，佛→右补处。"
};
function cellAt(tier,col){
  if(tier<1)return null; if(tier>10)return null;
  if((tier===2||tier===3)&&(col===5||col===6))return CELLS["start"];
  var list=TIERS[tier].cells, best=null,bd=99;
  list.forEach(function(c){var d=Math.abs(c[2]-col); if(d<bd){bd=d;best=c;}});
  return best?CELLS[best[0]]:null;
}
function tierList(tier){return TIERS[tier].cells.map(function(c){return CELLS[c[0]];});}
function idxInTier(cell){var l=tierList(cell.tier);for(var i=0;i<l.length;i++)if(l[i].id===cell.id)return i;return 0;}
function guard(dest,src){
  if(!dest)return null;
  if(dest.id==="eichin")return CELLS["muken"];
  if(dest.id==="agari")return src.col<=5?CELLS["tokaku"]:CELLS["myokaku"];
  return dest;
}
function defaultJumps(cell){
  var t=cell.tier, idx=idxInTier(cell), list=tierList(t), j={};
  var next=list[idx+1]||null, prev=list[idx-1]||null;
  if(t===7){
    j["南"]=next; j["诸"]=next||tierList(8)[0];
    j["佛"]=cellAt(8,cell.col);
    return clean(j,cell);
  }
  if(t===8){
    j["南"]=next; j["诸"]=next||CELLS["ji1"];
    j["佛"]=cellAt(9,cell.col);
    return clean(j,cell);
  }
  j["南"]=next; j["无"]=prev;
  j["分"]=t>1?cellAt(t-1,cell.col):null;
  j["诸"]=t<10?cellAt(t+1,Math.min(10,cell.col+1)):null;
  j["佛"]=t<10?cellAt(t+1,cell.col):null;
  return clean(j,cell);
}
function clean(j,src){
  var out={};
  FACE_CHARS.forEach(function(f){
    var d=j[f];
    if(d&&d.id!==src.id){d=guard(d,src); if(d&&d.id!==src.id)out[f]=d.id;}
  });
  return out;
}
var EXPLICIT={
 start:{"南":"tokkatsu","无":"usaikaki","分":"chikusho","身":"shura","诸":"sennin","佛":"tosotsu"},
 enma:{"南":"sahosho","无":"uhosho","分":"tokkatsu","身":"shugo","诸":"sennin","佛":"tosotsu"},
 muken:{"南":"eichin","无":"enma","分":"daishonetsu","身":"shonetsu","诸":"usaikaki"},
 tosotsu:{"南":"toriten","无":"yamaten","分":"kerakuten","身":"naitosotsu","诸":"naitosotsu","佛":"naitosotsu"},
 naitosotsu:{"南":"sahosho","无":"tosotsu","分":"tosotsu","身":"sahosho","诸":"sahosho","佛":"uhosho"},
 ji1:{"诸":"ji2","佛":"ji3"},
 ji2:{"诸":"ji3","佛":"ji4"},
 ji3:{"诸":"ji4","佛":"ji5"},
 ji4:{"诸":"ji5","佛":"ji6"},
 ji5:{"诸":"ji6","佛":"ji7"},
 ji6:{"诸":"ji7","佛":"ji8"},
 ji7:{"诸":"ji8","佛":"ji9"},
 ji8:{"诸":"ji9","佛":"ji10"},
 ji9:{"诸":"ji10","佛":"uhosho"},
 ji10:{"诸":"sahosho","佛":"uhosho"},
 sahosho:{"南":"tokaku","无":"tokaku","分":"ji10","身":"ji10","诸":"tokaku","佛":"myokaku"},
 uhosho:{"南":"myokaku","无":"myokaku","分":"ji10","身":"ji9","诸":"myokaku","佛":"tokaku"},
 tokaku:{"南":"sahosho","无":"sahosho","分":"sahosho","身":"uhosho","诸":"agari","佛":"agari"},
 myokaku:{"南":"uhosho","无":"uhosho","分":"uhosho","身":"sahosho","诸":"agari","佛":"agari"},
 eichin:{}, agari:{},
 mushikiten:{"南":"kerakuten","无":"eichin","分":"choja","身":"yamaten","诸":"shikumuhen","佛":"naitosotsu"}
};
var JUMPS={};
Object.keys(CELLS).forEach(function(id){
  var c=CELLS[id];
  JUMPS[id]=EXPLICIT[id]||(c.tier===0?{}:defaultJumps(c));
});

/* ---- 双用出口：Node（服务器/测试）与浏览器（window.JodoBoard） ----
 * 本文件只含规则数据：文字骰、十界 92 格、飞跳表。格图/立绘图库在
 * public/art.js，是可整体替换的独立模块，与本文件互不依赖。 */
var JodoBoard = {
  FACES: FACES, FACE_CHARS: FACE_CHARS, TIERS: TIERS, CELLS: CELLS, ORDER: ORDER,
  KEY: KEY, SUB: SUB, JUMPS: JUMPS,
  cellAt: cellAt, tierList: tierList,
  cellName: function (id) { var c = CELLS[id]; return c ? c.name : id; },
  jumpDest: function (from, face) { var j = JUMPS[from]; return (j && j[face]) || null; },
  faceOf: function (ch) { for (var i = 0; i < FACES.length; i++) if (FACES[i].ch === ch) return FACES[i]; return FACES[0]; }
};
if (typeof module !== 'undefined' && module.exports) module.exports = JodoBoard;
if (typeof window !== 'undefined') window.JodoBoard = JodoBoard;
