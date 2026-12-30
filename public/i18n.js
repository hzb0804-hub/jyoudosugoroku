/* 净土双六界面双语（中文／日本語）—— 独立 i18n 模块
 * 做法：字典查表 t(key, vars)；静态文本在 index.html 上以 data-i18n /
 * data-i18n-html / data-i18n-alt / data-i18n-aria 标注，applyStatic() 统一
 * 刷新（中文为 HTML 原文快照，日文查字典）；动态文本由 app.js 全部经
 * t() 与 cellName()/tierLabel()/subText()/kana() 取词。联机日志为服务器
 * 生成的中文原句（server.js 不动），日文模式下由 translateServerLog()
 * 按服务器模板句逐条对译显示，判类仍用中文原句。
 * 语言存 localStorage（jt-lang），默认中文；切换即时生效并回调 app.js
 * 重渲染。音效按钮文案归 sound.js 所有，本模块只按其静音状态改写标签
 * 文字（不碰其逻辑）。盘面大画内的格名签条是画的一部分，不在此列；
 * 棋盘格位名（DOM 签条与飞往表）则随 CELLS 数据经 CELL_JA 对译。
 */
(function () {
  'use strict';

  /* ================= 界面字典 ================= */
  var DICT = {
    zh: {
      'sound.on': '音效：开', 'sound.off': '音效：关',
      'lang.label': '语言：中文',
      'startpoint': '出发点',
      'you': '你', 'youDisplay': '你（莲之旅人）',
      'cpu.a': '电脑·甲', 'cpu.b': '电脑·乙', 'cpu.c': '电脑·丙',
      'cpuSuffix': '（空之旅人）',
      'sunkSuffix': ' · 已永沉',
      'rollsTop': '已掷', 'rollsUnit': '次',
      'game.title': '对局',
      'mode.solo': '独自旅行', 'mode.cpu': '对战电脑（CPU）', 'mode.online': '联机对战',
      'cpu.total': '总人数', 'cpu.count': '{n}人',
      'connecting': '正在连接房间 {code}…若房间已不存在，可退出后重新建房。',
      'leave': '退出房间',
      'form.nameLabel': '你的名字', 'form.namePh': '如：莲友',
      'form.create': '创建房间（当房主）',
      'form.codeLabel': '房号（加入朋友的房间）', 'form.codePh': '6 位房号',
      'form.pinLabel': '回座口令（回原座位时填，新入座留空）', 'form.pinPh': '4 位数字',
      'form.join': '输入房号加入',
      'form.note': '联机 2–4 人：房主建房得房号，朋友在各自设备打开本页输号入座，轮流掷骰、全房同步。',
      'err.nameCreate': '先填你的名字，再建房。',
      'err.nameJoin': '先填你的名字，再入座。',
      'err.code': '先填房号。',
      'err.create': '建房失败，请再试一次。',
      'err.join': '加入失败，请再试一次。',
      'err.action': '操作失败，请再试一次。',
      'room.codeAria': '房号 {code}',
      'room.pinNote': '把房号告诉朋友，他们在各自设备上打开本页、选「联机对战」输号入座。你的回座口令是 <b>{pin}</b>——换设备或刷新后，凭房号＋名字＋口令回原座位。',
      'room.host': '（房主）', 'room.you': ' · 你',
      'room.emptySeat': '空座——等朋友入座（{i}/4）',
      'room.start': '开始游戏',
      'room.waitHost': '已入座，等房主开始游戏。',
      'room.need2': '至少 2 人才能开始。',
      'room.restart': '房主重开一局',
      'dice.title': '文字骰',
      'dice.aria3d': '文字骰（3D）：{face}', 'dice.aria': '文字骰：{face}',
      'dice.roll': '掷 骰',
      'dice.cpuRolling': '{name} 掷骰中…',
      'dice.reset': '从头再来',
      'dice.spectate': '你已堕永沉出局，余下旅程观战即可。',
      'dice.waitTurn': '等 {name} 掷骰…',
      'dice.lobbyNote': '游戏开始后，轮到谁谁掷骰，其他人看盘面同步。',
      'dice.finishedNote': '本局已结算。房主可重开一局。',
      'diceInfo.notRolled': '未掷。所在：南阎浮州——六字皆有飞往。',
      'diceInfo.stay': '掷「{face}」（{kana}）。{src} 未写此字飞往，留原地。',
      'diceInfo.move': '掷「{face}」（{kana}）。{src} → {dst}（{tier}）。',
      'onlineInfo.needRoom': '先建房或凭房号加入。',
      'onlineInfo.lobby': '已入座 {n} 人。等房主开始。',
      'onlineInfo.start': '开局——众人皆在南阎浮州，六字皆有飞往。',
      'roll.stay': '{who}：{src} 掷「{face}」——未写飞往，留原地。',
      'roll.move': '{who}：{src} 掷「{face}」→ {dst}。',
      'roll.win': '{who}：{src} 掷「{face}」→ 佛——登顶成佛！',
      'roll.sinkOnline': '{who}：{src} 掷「{face}」→ 永沉，出局。',
      'log.newGame': '新局开始。众人在南阎浮州，请掷骰。',
      'log.sink': '{who} 堕入永沉，出局。',
      'log.lastSurvivor': '只剩 {name} 未沉，本局结算。',
      'log.empty': '暂无记录。',
      'log.notInRoom': '尚未入房。',
      'jump.title': '飞往表',
      'jump.stay': '―（留原地）',
      'jump.colFace': '文字', 'jump.colDest': '飞往',
      'jump.aria': '所选格子的飞往表',
      'jump.startSuffix': '（出发点）',
      'overlay.aria': '本局结算',
      'overlay.winTitle': '登顶——往生极乐',
      'overlay.winBody': '{winner}自等觉、妙觉飞入佛格，登极乐。本局共掷 {n} 次。',
      'overlay.lastTitle': '结算——独存者胜',
      'overlay.lastBody': '余众皆堕永沉，只剩 {winner} 未沉，独存为胜。',
      'overlay.sinkTitle': '永沉——旅程终结',
      'overlay.sinkBody': '{winner}堕入无出口的永沉，本局终结。请自出发点重来。',
      'overlay.again': '再来一局',
      'overlay.fromStart': '自出发点重来',
      'overlay.restart': '重开一局',
      'overlay.viewBoard': '先看盘面',
      'standings.aria': '本局名次',
      'standings.rank': '第{n}名',
      'standings.sunk': '已永沉',
      'standings.fate': '{fate} · 已掷 {n} 次'
    },
    ja: {
      'sound.on': '効果音：オン', 'sound.off': '効果音：オフ',
      'lang.label': '言語：日本語',
      'startpoint': '出発点',
      'you': 'あなた', 'youDisplay': 'あなた（蓮の旅人）',
      'cpu.a': 'コンピュータ・甲', 'cpu.b': 'コンピュータ・乙', 'cpu.c': 'コンピュータ・丙',
      'cpuSuffix': '（空の旅人）',
      'sunkSuffix': ' ・ 永沈で脱落',
      'rollsTop': '振った', 'rollsUnit': '回',
      'game.title': '対局',
      'mode.solo': 'ひとり旅', 'mode.cpu': 'コンピュータ対戦', 'mode.online': 'オンライン対戦',
      'cpu.total': '総人数', 'cpu.count': '{n}人',
      'connecting': '部屋 {code} に接続中…部屋がもう存在しない場合は、出てから作り直してください。',
      'leave': '部屋を出る',
      'form.nameLabel': 'あなたの名前', 'form.namePh': '例：蓮友',
      'form.create': '部屋を作る（ホストになる）',
      'form.codeLabel': '部屋番号（友達の部屋に入る）', 'form.codePh': '6桁の部屋番号',
      'form.pinLabel': '復帰パスワード（元の席に戻る時だけ入力。新規参加は空欄）', 'form.pinPh': '4桁の数字',
      'form.join': '部屋番号で入る',
      'form.note': 'オンラインは2–4人：ホストが部屋を作ると部屋番号が発行され、友達は各自の端末でこのページを開き、番号を入力して参加します。順番に賽を振り、部屋全員に同期されます。',
      'err.nameCreate': 'まず名前を入力してから部屋を作ってください。',
      'err.nameJoin': 'まず名前を入力してから参加してください。',
      'err.code': 'まず部屋番号を入力してください。',
      'err.create': '部屋を作れませんでした。もう一度お試しください。',
      'err.join': '参加できませんでした。もう一度お試しください。',
      'err.action': '操作できませんでした。もう一度お試しください。',
      'room.codeAria': '部屋番号 {code}',
      'room.pinNote': '部屋番号を友達に伝えてください。友達は各自の端末でこのページを開き、「オンライン対戦」を選んで番号を入力すれば参加できます。あなたの復帰パスワードは <b>{pin}</b> です。端末を変えた時や再読み込みした後は、部屋番号＋名前＋パスワードで元の席に戻れます。',
      'room.host': '（ホスト）', 'room.you': ' ・ あなた',
      'room.emptySeat': '空席——友達の参加待ち（{i}/4）',
      'room.start': 'ゲーム開始',
      'room.waitHost': '参加済みです。ホストがゲームを開始するのをお待ちください。',
      'room.need2': '開始するには2人以上が必要です。',
      'room.restart': 'ホストがもう一局始める',
      'dice.title': '文字賽',
      'dice.aria3d': '文字賽（3D）：{face}', 'dice.aria': '文字賽：{face}',
      'dice.roll': '賽を振る',
      'dice.cpuRolling': '{name}が賽を振っています…',
      'dice.reset': '最初からやり直す',
      'dice.spectate': 'あなたは永沈に堕ちて脱落しました。残りの旅は観戦できます。',
      'dice.waitTurn': '{name}が賽を振るのを待っています…',
      'dice.lobbyNote': 'ゲームが始まったら、番の人が賽を振り、他の人は盤面の同期を見守ります。',
      'dice.finishedNote': '本局は終了しました。ホストがもう一局始められます。',
      'diceInfo.notRolled': 'まだ振っていません。現在地：南閻浮州——六字すべてに飛び先があります。',
      'diceInfo.stay': '「{face}」（{kana}）が出ました。{src}にはこの字の飛び先が書かれていないため、その場にとどまります。',
      'diceInfo.move': '「{face}」（{kana}）が出ました。{src} → {dst}（{tier}）。',
      'onlineInfo.needRoom': 'まず部屋を作るか、部屋番号で参加してください。',
      'onlineInfo.lobby': '{n}人が参加済み。ホストの開始を待っています。',
      'onlineInfo.start': '開局——全員が南閻浮州にいます。六字すべてに飛び先があります。',
      'roll.stay': '{who}：{src}で「{face}」——飛び先の指定なし、その場にとどまります。',
      'roll.move': '{who}：{src}「{face}」→ {dst}。',
      'roll.win': '{who}：{src}「{face}」→ 仏——成仏！',
      'roll.sinkOnline': '{who}：{src}「{face}」→ 永沈、脱落。',
      'log.newGame': '新しい局が始まりました。全員が南閻浮州にいます。賽を振ってください。',
      'log.sink': '{who}は永沈に堕ち、脱落しました。',
      'log.lastSurvivor': '残りは{name}だけになりました。本局終了。',
      'log.empty': '記録はまだありません。',
      'log.notInRoom': 'まだ部屋に入っていません。',
      'jump.title': '飛び先表',
      'jump.stay': '―（その場にとどまる）',
      'jump.colFace': '文字', 'jump.colDest': '飛び先',
      'jump.aria': '選択中のマスの飛び先表',
      'jump.startSuffix': '（出発点）',
      'overlay.aria': '本局の結果',
      'overlay.winTitle': '成仏——極楽往生',
      'overlay.winBody': '{winner}は等覚・妙覚から仏のマスへ飛び、極楽に登りました。本局で賽を振った回数は {n} 回です。',
      'overlay.lastTitle': '終了——最後の一人の勝利',
      'overlay.lastBody': '他の全員が永沈に堕ち、残ったのは {winner} だけでした。',
      'overlay.sinkTitle': '永沈——旅の終わり',
      'overlay.sinkBody': '{winner}は出口のない永沈に堕ち、本局は終わりました。出発点からやり直してください。',
      'overlay.again': 'もう一局',
      'overlay.fromStart': '出発点からやり直す',
      'overlay.restart': 'もう一局始める',
      'overlay.viewBoard': 'まず盤面を見る',
      'standings.aria': '本局の順位',
      'standings.rank': '{n}位',
      'standings.sunk': '永沈',
      'standings.fate': '{fate} ・ 賽 {n} 回'
    }
  };

  /* ================= 静态页文本（index.html 用 data-i18n 标注） =================
   * 中文以 HTML 原文为准（init 时快照，切换回中文时原样恢复），
   * 此处只备日文全译；规则区逐句对译，不漏段。 */
  var STATIC_JA = {
    'hero.sub': '文字賽「南無分身諸仏」を振り、六道から極楽へ ・ オンライン版',
    'hero.alt': '狩野派絹本着色の来迎図：阿弥陀仏と菩薩聖衆が金雲に乗って蓮池の上に降臨する',
    'intro.alt': '狩野派絹本着色：錫杖を持つ行脚僧が青緑山水と松と滝の間の山橋を渡る',
    'intro.h2': '飛び双六――歩かず、ただ飛ぶ',
    'intro.p': '各マスには六字それぞれの<b>飛び先</b>があらかじめ書かれ、書かれていない字が出ればその場にとどまります。下部中央の<b>南閻浮州</b>から出発し、頂上の<b>仏</b>に至れば勝ち。最下部には出口のない<b>永沈</b>もあります。任意のマスを押すと飛び先表が見られます。オンラインモードでは、友達が各自の端末で部屋番号を入力して同席し、同じ盤で対局できます。',
    'sj.1': '南→等活地獄', 'sj.2': '無→有財餓鬼', 'sj.3': '分→畜生',
    'sj.4': '身→修羅', 'sj.5': '諸→仙人', 'sj.6': '仏→兜率天',
    'rules.h2': 'ゲームルール',
    'rules.aria': 'ゲームルール',
    'rules.lead': '江戸に伝わる仏教双六：仏号の文字賽を振り、十界の間を飛び昇り飛び堕ちて、先に「仏」へ至った者の勝ち。「永沈」に堕ちれば脱落です。',
    'rule1.h': '文字賽',
    'rule1.p': '賽に点数はなく、六面は<b>南・無・分・身・諸・仏</b>――「南無分身諸仏」。1ターンに1回振ります。',
    'rule2.h': '飛び',
    'rule2.p': '歩数は数えません。出た字に応じて、そのマスに書かれた場所へ<b>直に飛びます</b>（上昇・下降・横移動のいずれもあり）。<b>書かれていない字が出れば、その場にとどまります</b>。',
    'rule3.h': '出発点・南閻浮州',
    'rule3.p': '全員がここから出発します。このマスだけは六字すべてに飛び先があります。',
    'rule4.h': '上がり',
    'rule4.p': '終点は頂上の<b>仏</b>。入れるのは<b>等覚</b>（「諸」「仏」が出た時）と<b>妙覚</b>（「諸」「仏」が出た時）だけです。まずこの二つのマスに至らなければなりません。',
    'rule5.h': '修行の道',
    'rule5.f1': '声聞', 'rule5.f2': '縁覚', 'rule5.f3': '菩薩十地', 'rule5.f4': '補処', 'rule5.f5': '等覚・妙覚', 'rule5.f6': '仏',
    'rule5.p': '声聞・縁覚は<b>進むのみで後退しません</b>。十地は順に進みます：初地は「諸」で二地、「仏」で三地。九地は「仏」で右補処。十地は「諸」で左補処、「仏」で右補処へ。',
    'rule6.h': '兜率の近道',
    'rule6.f1': '兜率天', 'rule6.f2': '内兜率', 'rule6.f3': '補処',
    'rule6.p': '内兜率からは補処へ直行でき、終点まであと二手。ただし天界にも堕ちるマスと、永沈へ通じる<b>非想非非想天</b>があります。',
    'rule7.h': '閻魔の近道・永沈',
    'rule7.f1': '閻魔', 'rule7.f2': '「南」「無」で補処へ直行', 'rule7.f3': '無間・非想非非想天', 'rule7.f4': '永沈',
    'rule7.p': '<b>永沈</b>には出口がなく、堕ちれば即終了。全盤で通じているのは<b>無間</b>（「南」）と<b>非想非非想天</b>（「無」）だけです。',
    'rule8.h': '対局',
    'rule8.p': '<b>ひとり旅</b>、<b>コンピュータ対戦</b>（総人数は2–4人から選べ、コンピュータは最大3人）、または<b>オンライン対戦</b>：ホストが部屋を作ると部屋番号が発行され、友達は各自の端末で番号を入力して参加します（2–4人）。順番に賽を振り、部屋全員に同期されます。先に成仏した者の勝ち。永沈に堕ちた者は脱落し、残りが1人になれば終了します。',
    'board.t': '盤面――十界は下から上へ',
    'board.s': 'マスを押すと飛び先表',
    'board.aria': '双六の盤面',
    'log.h': '旅の記録',
    'note': '<b>原版の根拠：</b>盤面構成・文字賽と飛びの形式・主要マスの飛び先は、岩城紀子氏による東京国立博物館本『浄土双六』の解説（<a href="https://note.com/sakaiwaki/n/n1159e0858e27" target="_blank" rel="noopener">note 原文</a>）によります。主要マス（南閻浮州、閻魔、無間、永沈、兜率天、内兜率、十地、補処、等覚、妙覚）は原版どおりです。その他のマスは十界の昇降の理に沿って補作しました（「諸」「仏」は主に上昇、「分」は主に下降、声聞・縁覚は後退なし）。原版に無い部分は補作であり、その旨をここに明記します。',
    'footer.foot': '浄土双六 ・ 南無分身諸仏',
    'footer.credit': '古典ゲーム復元 ・ 鷺白秋'
  };

  /* ================= 格名・界名・格注・骰面読み（board.js 数据不动，此处只对译） ================= */
  var TIER_JA = {
    0: '出発点', 1: '地獄界', 2: '餓鬼界', 3: '畜生界', 4: '阿修羅界', 5: '人間界',
    6: '天上界', 7: '声聞界', 8: '縁覚界', 9: '菩薩界', 10: '仏界'
  };
  var CELL_JA = {
    start: '南閻浮州',
    enma: '閻魔', tokkatsu: '等活地獄', kokujo: '黒縄地獄', shugo: '衆合地獄',
    kyokan: '叫喚地獄', daikyokan: '大叫喚地獄', shonetsu: '焦熱地獄', daishonetsu: '大焦熱地獄',
    muken: '無間地獄', eichin: '永沈',
    usaikaki: '有財餓鬼', shosai: '少財餓鬼', musai: '無財餓鬼', kokko: '炬口餓鬼',
    harinodo: '針喉餓鬼', shokuda: '食唾餓鬼', koya: '曠野餓鬼', juzuka: '住塚餓鬼',
    chikusho: '畜生', sakana: '魚・水族', uma: '馬', tori: '鳥', ryu: '龍',
    hebi: '蛇', kitsune: '狐', saru: '猿',
    shura: '修羅', rako: '羅睺阿修羅', bimashitsu: '毗摩質多羅', senshura: '戦修羅',
    funnu: '忿怒修羅', kaishura: '海修羅', sanshura: '山修羅', toshura: '闘争修羅',
    kijun: '帰順修羅', shuragu: '修羅宮',
    nannin: '南閻浮の人', sennin: '仙人', hyakusho: '百姓', shonin: '商人',
    shokunin: '工匠', gakusha: '学者', bushi: '武士', so: '僧', ni: '尼', choja: '長者',
    shitenno: '四天王天', toriten: '忉利天', yamaten: '夜摩天', tosotsu: '兜率天',
    naitosotsu: '内兜率', kerakuten: '化楽天', takejizai: '他化自在天', shikukyu: '色究竟天',
    shikumuhen: '空無辺処天', mushikiten: '非想非非想天',
    sudako: '須陀洹向', sudaka: '須陀洹果', shidako: '斯陀含向', shidaka: '斯陀含果',
    anako: '阿那含向', anaka: '阿那含果', arako: '阿羅漢向', araka: '阿羅漢果',
    kendo: '見道', shudo: '修道',
    shiryo: '資糧位', kagyo: '加行位', kendoe: '見道位', shudoe: '修道位',
    mugaku: '無学道', dokkaku: '独覚', hekishi: '辟支仏', rinsei: '林棲独覚',
    bukyo: '部行独覚', rinyu: '鱗喩独覚',
    ji1: '初地', ji2: '二地', ji3: '三地', ji4: '四地', ji5: '五地',
    ji6: '六地', ji7: '七地', ji8: '八地', ji9: '九地', ji10: '十地',
    sahosho: '左補処', tokaku: '等覚', agari: '仏（上がり）', myokaku: '妙覚', uhosho: '右補処'
  };
  var SUB_JA = {
    start: '六字すべてに飛び先がある。',
    enma: '「南」「無」で補処へ直行――近道のマス。',
    muken: '「南」で永沈に堕ちる。要注意。',
    eichin: '出口なし。堕ちれば即終了。',
    tosotsu: '「身」「諸」「仏」で内兜率へ。',
    naitosotsu: '補処へ直行できる。',
    sahosho: '等覚・妙覚へ通じる。',
    uhosho: '等覚・妙覚へ通じる。',
    tokaku: '「諸」「仏」で成仏。',
    myokaku: '「諸」「仏」で成仏。',
    agari: '上がり（終点）。',
    ji1: '「諸」で二地、「仏」で三地。',
    ji10: '「諸」で左補処、「仏」で右補処。'
  };
  var KANA_JA = { '南': 'なん', '無': 'む', '分': 'ぶん', '身': 'しん', '諸': 'しょ', '仏': 'ぶつ' };

  /* ================= 状态 ================= */
  var LANG_KEY = 'jt-lang';
  var lang = 'zh';
  try { if (localStorage.getItem(LANG_KEY) === 'ja') lang = 'ja'; } catch (e) { /* 忽略 */ }
  var changeCbs = [];

  function t(key, vars) {
    var s = (DICT[lang] && DICT[lang][key]) || DICT.zh[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(vars[k]));
      });
    }
    return s;
  }
  function board() { return window.JodoBoard || null; }
  function cellName(id) {
    if (lang === 'ja' && CELL_JA[id]) return CELL_JA[id];
    var B = board();
    var c = B && B.CELLS[id];
    return c ? c.name : id;
  }
  function tierLabel(tier) {
    if (lang === 'ja' && TIER_JA[tier]) return TIER_JA[tier];
    var B = board();
    return B && B.TIERS[tier] ? B.TIERS[tier].label : '';
  }
  function subText(id) {
    if (lang === 'ja' && SUB_JA[id]) return SUB_JA[id];
    var B = board();
    return (B && B.SUB[id]) || '';
  }
  function kana(ch) {
    if (lang === 'ja' && KANA_JA[ch]) return KANA_JA[ch];
    var B = board();
    return B ? B.faceOf(ch).kana : '';
  }

  /* ================= 联机日志（服务器中文原句）对译 =================
   * server.js 的日志模板共十种（建房/开局/新局/入座/回座/留置/登佛/
   * 永沉/独存结算/一般飞跳）。中文模式原样显示；日文模式逐条套模板，
   * 格名经 CELLS 中日对照替换，玩家名与房号原样保留；套不上的原样显示。 */
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var nameAlt = null, nameRe = null;
  function cellNameRe() {
    if (nameRe) return nameRe;
    var B = board();
    if (!B) return null;
    var names = Object.keys(B.CELLS).map(function (id) { return B.CELLS[id].name; });
    names.sort(function (a, b) { return b.length - a.length; });
    nameAlt = names.map(escRe).join('|');
    nameRe = new RegExp('^(' + nameAlt + ')$');
    return nameRe;
  }
  function jaCellByZhName(zhName) {
    var B = board();
    if (!B) return zhName;
    var ids = Object.keys(B.CELLS);
    for (var i = 0; i < ids.length; i++) {
      if (B.CELLS[ids[i]].name === zhName) return CELL_JA[ids[i]] || zhName;
    }
    return zhName;
  }
  function translateServerLog(line) {
    if (lang !== 'ja' || typeof line !== 'string') return line;
    var m;
    if ((m = line.match(/^(.+) 建房，房号 (\S+)。等齐 2–4 人，房主点「开始游戏」。$/))) {
      return m[1] + ' が部屋を作りました。部屋番号は ' + m[2] + '。2–4 人そろったら、ホストが「ゲーム開始」を押してください。';
    }
    if ((m = line.match(/^开局：(.+) 皆自南阎浮州出发。先由 (.+) 掷骰。$/))) {
      return '開局：' + m[1] + ' の全員が南閻浮州から出発します。まず ' + m[2] + ' が賽を振ります。';
    }
    if ((m = line.match(/^新局：全员回南阎浮州。先由 (.+) 掷骰。$/))) {
      return '新しい局：全員が南閻浮州に戻ります。まず ' + m[1] + ' が賽を振ります。';
    }
    if ((m = line.match(/^(.+) 入座（第 (\d+) 位）。$/))) {
      return m[1] + ' が参加しました（' + m[2] + '番目の席）。';
    }
    if ((m = line.match(/^(.+) 回到座位$/))) {
      return m[1] + ' が席に戻りました。';
    }
    if ((m = line.match(/^只剩 (.+) 未沉，全房结算。$/))) {
      return '残りは ' + m[1] + ' だけになりました。本局終了。';
    }
    var re = cellNameRe();
    if (re) {
      if ((m = line.match(new RegExp('^(.+?)：(' + nameAlt + ') 掷「(.)」——未写飞往，留原地。$')))) {
        return m[1] + '：' + jaCellByZhName(m[2]) + 'で「' + m[3] + '」——飛び先の指定なし、その場にとどまります。';
      }
      if ((m = line.match(new RegExp('^(.+?)：(' + nameAlt + ') 掷「(.)」→ 佛——登顶成佛！$')))) {
        return m[1] + '：' + jaCellByZhName(m[2]) + '「' + m[3] + '」→ 仏——成仏！';
      }
      if ((m = line.match(new RegExp('^(.+?)：(' + nameAlt + ') 掷「(.)」→ 永沉——堕入无出口之境，出局。$')))) {
        return m[1] + '：' + jaCellByZhName(m[2]) + '「' + m[3] + '」→ 永沈——出口のない境地に堕ち、脱落。';
      }
      if ((m = line.match(new RegExp('^(.+?)：(' + nameAlt + ') 掷「(.)」→ (' + nameAlt + ')。$')))) {
        return m[1] + '：' + jaCellByZhName(m[2]) + '「' + m[3] + '」→ ' + jaCellByZhName(m[4]) + '。';
      }
    }
    return line;
  }

  /* ================= 静态文本刷新 ================= */
  var snapshot = null; // [{el, kind, val}] 中文原文快照（首次刷新前采集）
  function collectStatic() {
    snapshot = [];
    document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-alt],[data-i18n-aria]').forEach(function (el) {
      if (el.hasAttribute('data-i18n')) snapshot.push({ el: el, kind: 'text', key: el.getAttribute('data-i18n'), val: el.textContent });
      if (el.hasAttribute('data-i18n-html')) snapshot.push({ el: el, kind: 'html', key: el.getAttribute('data-i18n-html'), val: el.innerHTML });
      if (el.hasAttribute('data-i18n-alt')) snapshot.push({ el: el, kind: 'alt', key: el.getAttribute('data-i18n-alt'), val: el.getAttribute('alt') || '' });
      if (el.hasAttribute('data-i18n-aria')) snapshot.push({ el: el, kind: 'aria', key: el.getAttribute('data-i18n-aria'), val: el.getAttribute('aria-label') || '' });
    });
  }
  function applyStatic() {
    if (!snapshot) collectStatic();
    snapshot.forEach(function (it) {
      var val = lang === 'ja' ? (STATIC_JA[it.key] != null ? STATIC_JA[it.key] : it.val) : it.val;
      if (it.kind === 'text') it.el.textContent = val;
      else if (it.kind === 'html') it.el.innerHTML = val;
      else if (it.kind === 'alt') it.el.setAttribute('alt', val);
      else if (it.kind === 'aria') it.el.setAttribute('aria-label', val);
    });
    document.documentElement.lang = lang === 'ja' ? 'ja' : 'zh-CN';
    applyTierTags();
    applySoundLabel();
    var lb = document.getElementById('btn-lang');
    if (lb) lb.textContent = t('lang.label');
  }
  /* 盘面左侧十界界名签：DOM 元素由 app.js 据 art.js tierTags() 生成，
   * 类名为 'tiertag tl<界号>'，文本初始为 board.js 的中文界名。此处按
   * 类名中的界号逐个改写为当前语言的 tierLabel()；盘面只建一次，
   * 故 applyStatic() 每次应用语言时顺带刷新，app.js 建盘后亦调用一次，
   * 保证初始语言为日文（localStorage 恢复）时同样正确。 */
  function applyTierTags() {
    document.querySelectorAll('.tiertag').forEach(function (el) {
      var m = /(?:^|\s)tl(\d+)(?:\s|$)/.exec(el.className || '');
      if (!m) return;
      var label = tierLabel(+m[1]);
      if (label) el.textContent = label;
    });
  }
  /* 音效按钮：sound.js 拥有其开关逻辑与文案，本模块仅按当前语言与
   * JodoSound.isMuted() 改写标签；sound.js 在点击时也会改写为中文，
   * 故另在按钮上挂一个后置监听，点击后把标签纠回当前语言。 */
  function applySoundLabel() {
    var btn = document.getElementById('btn-sound');
    if (!btn) return;
    var muted = false;
    var s = window.JodoSound;
    if (s && typeof s.isMuted === 'function') { try { muted = s.isMuted(); } catch (e) { /* 忽略 */ } }
    btn.textContent = t(muted ? 'sound.off' : 'sound.on');
  }

  function setLang(next) {
    if (next !== 'zh' && next !== 'ja') return;
    if (next === lang) { applyStatic(); return; }
    lang = next;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* 忽略 */ }
    applyStatic();
    changeCbs.forEach(function (fn) { try { fn(lang); } catch (e) { /* 忽略 */ } });
  }

  window.JodoI18n = {
    t: t,
    lang: function () { return lang; },
    setLang: setLang,
    cellName: cellName,
    tierLabel: tierLabel,
    subText: subText,
    kana: kana,
    translateServerLog: translateServerLog,
    applyStatic: applyStatic,
    applyTierTags: applyTierTags,
    applySoundLabel: applySoundLabel,
    onChange: function (fn) { changeCbs.push(fn); }
  };

  /* ================= 初始化 ================= */
  applyStatic();
  var langBtn = document.getElementById('btn-lang');
  if (langBtn) {
    langBtn.addEventListener('click', function () { setLang(lang === 'ja' ? 'zh' : 'ja'); });
  }
  var soundBtn = document.getElementById('btn-sound');
  if (soundBtn) {
    // sound.js 的监听先注册先行（其改写中文标签），本监听随后纠回当前语言
    soundBtn.addEventListener('click', function () {
      window.setTimeout(applySoundLabel, 0);
    });
  }
})();
