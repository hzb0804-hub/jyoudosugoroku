/* 净土双六独立站前端 —— 移植自 Muse 空间《净土双六联机版》client/src/App.tsx
 * （原生 JS 版）：盘面（整幅曼荼羅底画＋格位签条，美术全出自 art.js）、飞往表、单人/CPU
 * 本地对局（与空间版同一结算口径，结果在掷骰开始时即定、3D 骰只演动画）、
 * 联机对战（短轮询同步，服务器定结果）、3D 文字骰与 3D 行者棋子（失败静默
 * 回退平面显示）。跳格一律查 window.JodoBoard 的飞跳表，本地不另设规则。
 */
(function () {
  'use strict';
  var B = window.JodoBoard;
  var A = window.JodoArt; // 美术模块（public/art.js，可整体替换；此处只经其接口取图）
  var FACES = B.FACES, CELLS = B.CELLS, TIERS = B.TIERS, KEYSET = B.KEY, SUBMAP = B.SUB;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[<>&"']/g, function (c) {
      return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* ================= 双语（public/i18n.js，字典与格名对译都在那边） ================= */
  var I = window.JodoI18n || null;
  function t(key, vars) { return I ? I.t(key, vars) : key; }
  function cellName(id) { return I ? I.cellName(id) : (CELLS[id] ? CELLS[id].name : id); }
  function tierLabelOf(tier) { return I ? I.tierLabel(tier) : (TIERS[tier] ? TIERS[tier].label : ''); }
  /* 本地玩家名是数据（中文原名），显示时按当前语言对译；联机玩家名是用户自填，不译 */
  var NAME_KEYS = { '你': 'you', '电脑·甲': 'cpu.a', '电脑·乙': 'cpu.b', '电脑·丙': 'cpu.c' };
  function dispName(name) { var k = NAME_KEYS[name]; return k ? t(k) : name; }

  function tierName(cellId) {
    var c = CELLS[cellId];
    if (!c) return '';
    return c.tier === 0 ? t('startpoint') : tierLabelOf(c.tier);
  }
  function jumpKind(src, dst) {
    if (!dst) return 'stay';
    var s = CELLS[src], d = CELLS[dst];
    if (!s || !d) return 'same';
    if (dst === 'agari' || d.tier > s.tier) return 'up';
    if (d.tier < s.tier) return 'down';
    return 'same';
  }
  function faceOf(ch) { return B.faceOf(ch); }

  /* ================= 音效（public/sound.js，缺失/无音频环境时静默） =================
   * 结果一律由逻辑先定，音效只伴随既有动画时序，不反过来影响任何判定。 */
  function sfx(name, arg) {
    var s = window.JodoSound;
    if (s && typeof s[name] === 'function') {
      try { s[name](arg); } catch (e) { /* 静默 */ }
    }
  }
  /* 本地：棋子即时落位（renderTokens 以 snap 呈现），落格音随结算同时响 */
  function sfxLocalMove(src, dst) {
    if (dst === 'agari') { sfx('win'); return; }
    if (dst === 'eichin') {
      sfx('sink');
      // CPU 局若因此独存结算，稍后补一记简短收束（over 在后续分支才定，这里延时回看）
      if (mode === 'cpu') window.setTimeout(function () { if (over && over.kind === 'last') sfx('endShort'); }, 700);
      return;
    }
    sfx('land');
    var kind = jumpKind(src, dst);
    if (kind === 'up') sfx('rise');
    else if (kind === 'down') sfx('fall');
  }
  /* 联机：棋子走 tokens3d 的 560ms 跃起弧线，途中三记轻点、落点响落格/升坠/终局音 */
  function sfxOnlineMove(lr) {
    var animated = tokens3dOk && tokensApi;
    if (animated) {
      [110, 270, 420].forEach(function (ms, i) {
        window.setTimeout(function () { sfx('step', i); }, ms);
      });
    }
    window.setTimeout(function () {
      if (lr.kind === 'win') { sfx('win'); return; }
      if (lr.kind === 'sink') {
        sfx('sink');
        if (room && room.phase === 'finished' && room.endKind !== 'agari') {
          window.setTimeout(function () { sfx('endShort'); }, 750);
        }
        return;
      }
      sfx('land');
      var kind = jumpKind(lr.from, lr.to);
      if (kind === 'up') sfx('rise');
      else if (kind === 'down') sfx('fall');
    }, animated ? 560 : 0);
  }

  /* ================= 盘面（只建一次） =================
   * 定案呈现：整幅十界曼荼羅底画（art.js backdropSVG）＋格位签条。
   * 格位坐标只从 art.js 的 cellLayout()/tierTags() 读，本文件不写死坐标、
   * 不内嵌图元；最终大画与格位数据交付后只换 art.js。 */
  var cellEls = {}; // id -> {root, tokensEl}
  function pct(x, total) { return (x / total * 100).toFixed(3) + '%'; }
  function buildBoard() {
    var board = $('board');
    board.classList.add('mandala');
    var layout = A.cellLayout();
    var frag = document.createDocumentFragment();
    var bg = document.createElement('div');
    bg.className = 'mandala-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = A.backdropSVG();
    frag.appendChild(bg);
    A.tierTags().forEach(function (tg) {
      var d = document.createElement('div');
      d.className = 'tiertag tl' + tg.tier;
      d.style.left = pct(tg.x, A.BOARD_W);
      d.style.top = pct(tg.y, A.BOARD_H);
      d.textContent = tg.label;
      frag.appendChild(d);
    });
    Object.keys(CELLS).forEach(function (id) {
      var cell = CELLS[id];
      var pos = layout[id];
      if (!pos) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-cell', id);
      if (id === 'start') {
        btn.className = 'cellchip startchip key';
        btn.setAttribute('aria-label', '南阎浮州 出发点');
        btn.innerHTML = '<span class="nm">南阎浮州</span><span class="sub">出发点 · 六字皆有飞往</span><div class="tokens"></div>';
      } else {
        btn.className = 'cellchip' + (KEYSET[id] ? ' key' : '') + (id === 'agari' ? ' agaricell' : '') + (id === 'eichin' ? ' eichin' : '');
        btn.setAttribute('aria-label', cell.name);
        btn.innerHTML = '<span class="nm">' + esc(cell.name) + '</span><div class="tokens"></div>';
      }
      btn.style.left = pct(pos.x, A.BOARD_W);
      btn.style.top = pct(pos.y, A.BOARD_H);
      btn.addEventListener('click', function () { setInspected(id); });
      frag.appendChild(btn);
      cellEls[id] = { root: btn, tokensEl: btn.querySelector('.tokens') };
    });
    board.appendChild(frag);
    /* 界名签文本初始为中文，建盘后按当前语言校正一次（其后语言切换
     * 由 i18n.applyStatic 内的 applyTierTags 负责） */
    if (I && I.applyTierTags) I.applyTierTags();
  }

  /* ================= 状态 ================= */
  var SESSION_KEY = 'jt-sugoroku-online-session';
  function loadSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      return s.code && s.playerId ? s : null;
    } catch (e) { return null; }
  }
  var session = loadSession();
  var mode = session ? 'online' : 'solo';
  var inspected = 'start';

  /* 本地对局 */
  /* 对战电脑总人数（含我），可选 2/3/4；电脑按甲乙丙命名（参照选官图站多人电脑局） */
  var cpuCount = 2;
  var CPU_DEFS = [
    { name: '电脑·甲', short: '甲' },
    { name: '电脑·乙', short: '乙' },
    { name: '电脑·丙', short: '丙' }
  ];
  function freshLocalPlayers() {
    var ps = [{ name: '你', short: '莲', pos: 'start', rolls: 0, alive: true }];
    if (mode === 'cpu') {
      for (var i = 0; i < cpuCount - 1; i++) {
        ps.push({ name: CPU_DEFS[i].name, short: CPU_DEFS[i].short, pos: 'start', rolls: 0, alive: true });
      }
    }
    return ps;
  }
  /* 下一位未出局者（出局跳过，与联机服务器 applyRoll 的轮转同一口径） */
  function nextAliveLocal(from) {
    for (var step = 1; step <= players.length; step++) {
      var i = (from + step) % players.length;
      if (players[i].alive) return i;
    }
    return from;
  }
  var players = freshLocalPlayers();
  var turn = 0;
  var over = null; // {kind:'agari'|'eichin', winner:idx}
  /* 本地日志存结构化条目（key＋格 id＋骰面＋玩家序号），渲染时按当前语言成句，
   * 切换语言后旧记录一并变语言；diceState 同理。 */
  var localLog = [{ k: 'log.newGame', cls: 'gold' }];
  var diceFace = FACES[5];
  var diceState = { k: 'diceInfo.notRolled' }; // {k, face, srcId, dstId}
  function diceInfoText() {
    var d = diceState;
    if (!d || d.k === 'diceInfo.notRolled') return t('diceInfo.notRolled');
    var kana = I ? I.kana(d.face) : faceOf(d.face).kana;
    if (d.k === 'diceInfo.stay') return t('diceInfo.stay', { face: d.face, kana: kana, src: cellName(d.srcId) });
    return t('diceInfo.move', { face: d.face, kana: kana, src: cellName(d.srcId), dst: cellName(d.dstId), tier: tierName(d.dstId) });
  }
  var rolling = false;
  var hopId = null;
  var lastFace = null;
  var busy = false;
  var pendingLocal = null; // {faceCh, players, turn, id}
  var rollSeqLocal = 0;
  var localGen = 0; // 本地局代次：重开局时递增，令上一局排队的电脑自动回合失效

  /* 联机 */
  var room = null;
  var formError = '';
  var onlineFace = FACES[5];
  var onlineRolling = false;
  var onlineHop = null;
  var lastSeq = 0;
  var onlinePending = null;
  var dismissedEnd = null;
  var pollTimer = null;
  var acting = false; // start/roll/restart 请求中

  /* 3D 可用性 */
  var dice3dOk = true;
  var diceApi = null;
  var tokens3dOk = false;
  var tokensApi = null;

  /* ================= 棋子呈现 ================= */
  function currentTokens() {
    var list = [];
    if (mode === 'online') {
      if (room) {
        room.players.forEach(function (p) {
          list.push({ cellId: p.pos, key: 's' + p.seat, label: (p.name || '？').slice(0, 1), cls: 'c' + p.seat, colorIdx: p.seat });
        });
      }
    } else {
      var ps = mode === 'solo' ? players.slice(0, 1) : players;
      ps.forEach(function (p, i) {
        list.push({ cellId: p.pos, key: 'l' + i, label: p.short, cls: 'c' + i, colorIdx: i });
      });
    }
    return list;
  }
  function renderTokens(snap) {
    var list = currentTokens();
    if (tokens3dOk && tokensApi) {
      tokensApi.sync(list.map(function (t) { return { key: t.key, cellId: t.cellId, colorIdx: t.colorIdx }; }), snap);
      // 3D 模式下平面标记清空
      Object.keys(cellEls).forEach(function (id) { cellEls[id].tokensEl.innerHTML = ''; });
    } else {
      var byCell = {};
      list.forEach(function (t) { (byCell[t.cellId] = byCell[t.cellId] || []).push(t); });
      Object.keys(cellEls).forEach(function (id) {
        var el = cellEls[id].tokensEl;
        var ts = byCell[id] || [];
        el.innerHTML = ts.map(function (tk) {
          return '<span class="token ' + tk.cls + '">' + esc(tk.label) + '</span>';
        }).join('');
      });
    }
  }

  /* ================= 飞往表 ================= */
  function highlightFace() {
    if (mode === 'online') {
      var lr = room && room.lastRoll;
      return lr && (inspected === lr.from || inspected === lr.to) ? lr.face : null;
    }
    return lastFace;
  }
  function renderJumpTable() {
    var c = CELLS[inspected];
    if (!c) return;
    var hf = highlightFace();
    var rows = FACES.map(function (f) {
      var dst = B.jumpDest(inspected, f.ch);
      var kind = jumpKind(inspected, dst);
      var cellHtml;
      if (dst) {
        var dc = CELLS[dst];
        cellHtml = esc(cellName(dst)) + (dc.tier ? ' <span style="color:var(--ink2);font-weight:400">' + esc(tierLabelOf(dc.tier)) + '</span>' : '');
      } else {
        cellHtml = esc(t('jump.stay'));
      }
      return '<tr' + (hf === f.ch ? ' class="hit"' : '') + '><td class="face">' + f.ch + '</td><td class="' + (dst ? kind : 'stay') + '">' + cellHtml + '</td></tr>';
    }).join('');
    $('jump-card').innerHTML =
      '<h3>' + esc(t('jump.title')) + '</h3>' +
      '<div class="inspectname">' + esc(cellName(inspected)) + (c.tier ? '——' + esc(tierLabelOf(c.tier)) : esc(t('jump.startSuffix'))) + '</div>' +
      '<div class="inspectsub">' + esc(I ? I.subText(inspected) : (SUBMAP[inspected] || '')) + '</div>' +
      '<table class="jumptable" aria-label="' + esc(t('jump.aria')) + '"><thead><tr><th>' + esc(t('jump.colFace')) + '</th><th>' + esc(t('jump.colDest')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function setInspected(id) {
    inspected = id;
    Object.keys(cellEls).forEach(function (k) { cellEls[k].root.classList.toggle('sel', k === id); });
    renderJumpTable();
  }
  function setHop(id) {
    if (hopId && cellEls[hopId]) cellEls[hopId].root.classList.remove('hop');
    hopId = id;
    if (id && cellEls[id]) {
      cellEls[id].root.classList.add('hop');
      cellEls[id].root.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  /* ================= 记录 ================= */
  function localLogText(ev) {
    if (ev.k === 'log.newGame') return t('log.newGame');
    var who = (ev.whoIdx != null && players[ev.whoIdx]) ? dispName(players[ev.whoIdx].name) : '';
    if (ev.k === 'roll.stay') return t('roll.stay', { who: who, src: cellName(ev.srcId), face: ev.face });
    if (ev.k === 'roll.move') return t('roll.move', { who: who, src: cellName(ev.srcId), face: ev.face, dst: cellName(ev.dstId) });
    if (ev.k === 'log.sink') return t('log.sink', { who: who });
    if (ev.k === 'log.lastSurvivor') return t('log.lastSurvivor', { name: who });
    return ev.text || '';
  }
  function renderLog() {
    var el = $('log');
    if (mode === 'online') {
      if (!room) { el.innerHTML = '<div class="ev">' + esc(t('log.notInRoom')) + '</div>'; return; }
      el.innerHTML = room.log.map(function (line) {
        var cls = (line.indexOf('登顶成佛') >= 0 || line.indexOf('开局') >= 0) ? 'gold' : (line.indexOf('永沉') >= 0 ? 'bad' : '');
        var shown = I ? I.translateServerLog(line) : line;
        return '<div class="ev ' + cls + '">' + esc(shown) + '</div>';
      }).join('');
    } else {
      el.innerHTML = localLog.length
        ? localLog.map(function (ev) { return '<div class="ev ' + ev.cls + '">' + esc(localLogText(ev)) + '</div>'; }).join('')
        : '<div class="ev">' + esc(t('log.empty')) + '</div>';
    }
  }

  /* ================= 对局卡（模式与玩家/房间） ================= */
  function renderGameCard() {
    var el = $('game-card');
    var html = '<h3>' + esc(t('game.title')) + '</h3>' +
      '<div class="modebar" role="group" aria-label="mode">' +
      '<button type="button" data-mode="solo" class="' + (mode === 'solo' ? 'on' : '') + '">' + esc(t('mode.solo')) + '</button>' +
      '<button type="button" data-mode="cpu" class="' + (mode === 'cpu' ? 'on' : '') + '">' + esc(t('mode.cpu')) + '</button>' +
      '<button type="button" data-mode="online" class="' + (mode === 'online' ? 'on' : '') + '">' + esc(t('mode.online')) + '</button>' +
      '</div>';
    if (mode === 'cpu') {
      html += '<div class="cpubar" role="group" aria-label="players">' +
        '<span class="cpubar-label">' + esc(t('cpu.total')) + '</span>' +
        [2, 3, 4].map(function (n) {
          return '<button type="button" data-count="' + n + '"' + (cpuCount === n ? ' class="on"' : '') + '>' + esc(t('cpu.count', { n: n })) + '</button>';
        }).join('') + '</div>';
    }
    if (mode !== 'online') {
      var rows = '';
      players.forEach(function (p, i) { rows += prowLocal(i); });
      html += '<div class="players" style="margin-top:10px">' + rows + '</div>';
    } else if (!session) {
      html += onlineEntryHtml();
    } else if (!room) {
      html += '<p class="waitnote">' + esc(t('connecting', { code: session.code })) + '</p>' +
        '<button type="button" class="subbtn" style="margin-top:8px" id="btn-leave">' + esc(t('leave')) + '</button>';
    } else {
      html += roomHtml();
    }
    el.innerHTML = html;
    // 绑定
    el.querySelectorAll('.modebar button').forEach(function (b) {
      b.addEventListener('click', function () { switchMode(b.getAttribute('data-mode')); });
    });
    el.querySelectorAll('.cpubar button').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = parseInt(b.getAttribute('data-count'), 10);
        if (n === cpuCount) return; // 点当前人数不重开
        cpuCount = n;
        if (mode === 'cpu') resetLocal();
      });
    });
    if (mode === 'online') bindOnline(el);
  }
  function prowLocal(i) {
    var p = players[i];
    var isTurn = turn === i && !over && p.alive;
    return '<div class="prow' + (isTurn ? ' turn' : '') + (!p.alive ? ' dead' : '') + '">' +
      '<div class="ava c' + i + '">' + p.short + '</div>' +
      '<div class="who"><div class="n">' + (i === 0 ? esc(t('youDisplay')) : esc(dispName(p.name)) + esc(t('cpuSuffix'))) + (!p.alive ? esc(t('sunkSuffix')) : '') + '</div>' +
      '<div class="pos">' + esc(cellName(p.pos)) + '（' + esc(tierName(p.pos)) + '）</div></div>' +
      '<div class="rolls">' + esc(t('rollsTop')) + '<br>' + p.rolls + ' ' + esc(t('rollsUnit')) + '</div></div>';
  }
  function onlineEntryHtml() {
    return '<div style="margin-top:10px">' +
      '<div class="field"><label for="jt-name">' + esc(t('form.nameLabel')) + '</label>' +
      '<input id="jt-name" maxlength="12" placeholder="' + esc(t('form.namePh')) + '" autocomplete="off"></div>' +
      '<button type="button" class="rollbtn" style="margin-top:0" id="btn-create">' + esc(t('form.create')) + '</button>' +
      '<div class="field" style="margin-top:14px"><label for="jt-code">' + esc(t('form.codeLabel')) + '</label>' +
      '<input id="jt-code" maxlength="6" placeholder="' + esc(t('form.codePh')) + '" autocomplete="off"></div>' +
      '<div class="field"><label for="jt-pin">' + esc(t('form.pinLabel')) + '</label>' +
      '<input id="jt-pin" maxlength="4" placeholder="' + esc(t('form.pinPh')) + '" autocomplete="off" inputmode="numeric"></div>' +
      '<button type="button" class="subbtn" id="btn-join">' + esc(t('form.join')) + '</button>' +
      (formError ? '<p class="formerr" role="alert">' + esc(formError) + '</p>' : '') +
      '<p class="waitnote">' + esc(t('form.note')) + '</p></div>';
  }
  function roomHtml() {
    var mySeat = room.youSeat;
    var me = room.players.find(function (p) { return p.seat === mySeat; });
    var isHost = !!(me && me.isHost);
    var html = '<div style="margin-top:10px">' +
      '<div class="roomcode" aria-label="' + esc(t('room.codeAria', { code: room.code })) + '">' + esc(room.code) + '</div>' +
      '<p class="waitnote">' + t('room.pinNote', { pin: esc(session.pin) }) + '</p>' +
      '<div class="players" style="margin-top:10px">';
    room.players.forEach(function (p) {
      html += '<div class="prow' + (room.phase === 'playing' && room.turnSeat === p.seat ? ' turn' : '') + (!p.alive ? ' dead' : '') + '">' +
        '<div class="ava c' + p.seat + '">' + esc((p.name || '？').slice(0, 1)) + '</div>' +
        '<div class="who"><div class="n">' + esc(p.name) + (p.isHost ? esc(t('room.host')) : '') + (p.seat === mySeat ? esc(t('room.you')) : '') + (!p.alive ? esc(t('sunkSuffix')) : '') + '</div>' +
        '<div class="pos">' + esc(cellName(p.pos)) + '（' + esc(tierName(p.pos)) + '）</div></div>' +
        '<div class="rolls">' + esc(t('rollsTop')) + '<br>' + p.rolls + ' ' + esc(t('rollsUnit')) + '</div></div>';
    });
    if (room.phase === 'lobby') {
      for (var i = room.players.length; i < 4; i++) {
        html += '<div class="seatempty">' + esc(t('room.emptySeat', { i: i + 1 })) + '</div>';
      }
    }
    html += '</div>';
    if (room.phase === 'lobby') {
      if (isHost) {
        html += '<button type="button" class="rollbtn" id="btn-start"' + (room.players.length < 2 || acting ? ' disabled' : '') + '>' + esc(t('room.start')) + '</button>';
      } else {
        html += '<p class="waitnote">' + esc(t('room.waitHost')) + '</p>';
      }
      if (room.players.length < 2) html += '<p class="waitnote">' + esc(t('room.need2')) + '</p>';
    }
    if (room.phase === 'finished' && isHost) {
      html += '<button type="button" class="rollbtn" id="btn-restart"' + (acting ? ' disabled' : '') + '>' + esc(t('room.restart')) + '</button>';
    }
    html += '<button type="button" class="subbtn" style="margin-top:8px" id="btn-leave">' + esc(t('leave')) + '</button>';
    if (formError) html += '<p class="formerr" role="alert">' + esc(formError) + '</p>';
    html += '</div>';
    return html;
  }
  function bindOnline(el) {
    var create = el.querySelector('#btn-create');
    if (create) create.addEventListener('click', function () {
      var name = el.querySelector('#jt-name').value.trim();
      if (!name) { formError = t('err.nameCreate'); renderGameCard(); return; }
      createRoom(name);
    });
    var join = el.querySelector('#btn-join');
    if (join) join.addEventListener('click', function () {
      var name = el.querySelector('#jt-name').value.trim();
      var code = el.querySelector('#jt-code').value.trim().toUpperCase();
      var pin = el.querySelector('#jt-pin').value.trim();
      if (!name) { formError = t('err.nameJoin'); renderGameCard(); return; }
      if (!code) { formError = t('err.code'); renderGameCard(); return; }
      joinRoom(code, name, pin);
    });
    var start = el.querySelector('#btn-start');
    if (start) start.addEventListener('click', roomAction.bind(null, 'start'));
    var restart = el.querySelector('#btn-restart');
    if (restart) restart.addEventListener('click', roomAction.bind(null, 'restart'));
    var leave = el.querySelector('#btn-leave');
    if (leave) leave.addEventListener('click', leaveRoom);
  }

  /* ================= 骰子卡 ================= */
  function renderDiceCard() {
    var el = $('dice-card');
    if (diceApi) { diceApi.dispose(); diceApi = null; }
    var face = mode === 'online' ? onlineFace : diceFace;
    var isRolling = mode === 'online' ? onlineRolling : rolling;
    var info = mode === 'online' ? onlineDiceInfo() : diceInfoText();
    var kana = I ? I.kana(face.ch) : face.kana;
    var html = '<h3>' + esc(t('dice.title')) + '</h3><div class="dicezone">' +
      (dice3dOk
        ? '<div class="dice3d" id="dice3d-host" role="img" aria-label="' + esc(t('dice.aria3d', { face: face.ch })) + '"></div>'
        : '<div class="dice' + (isRolling ? ' rolling' : '') + '" id="flat-dice" aria-label="' + esc(t('dice.aria', { face: face.ch })) + '"><div class="ch">' + face.ch + '</div><div class="kana">' + esc(kana) + '</div></div>') +
      '<div class="diceinfo" id="diceinfo">' + info + '</div></div>';
    if (mode !== 'online') {
      var cpuTurn = mode === 'cpu' && turn !== 0 && !over;
      html += '<button type="button" class="rollbtn" id="btn-roll"' + (rolling || over || cpuTurn ? ' disabled' : '') + '>' +
        (cpuTurn ? esc(t('dice.cpuRolling', { name: dispName(players[turn].name) })) : esc(t('dice.roll'))) + '</button>' +
        '<button type="button" class="subbtn" style="margin-top:8px" id="btn-reset">' + esc(t('dice.reset')) + '</button>';
      if (mode === 'cpu' && !players[0].alive && !over) {
        html += '<p class="waitnote">' + esc(t('dice.spectate')) + '</p>';
      }
    } else if (session && room) {
      if (room.phase === 'playing') {
        var myTurn = isMyTurn();
        html += '<button type="button" class="rollbtn" id="btn-roll"' + (!myTurn || acting || onlineRolling ? ' disabled' : '') + '>' +
          (myTurn ? esc(t('dice.roll')) : esc(t('dice.waitTurn', { name: turnPlayerName() }))) + '</button>';
        var me = room.players.find(function (p) { return p.seat === room.youSeat; });
        if (me && !me.alive) html += '<p class="waitnote">' + esc(t('dice.spectate')) + '</p>';
      } else if (room.phase === 'lobby') {
        html += '<p class="waitnote">' + esc(t('dice.lobbyNote')) + '</p>';
      } else if (room.phase === 'finished') {
        html += '<p class="waitnote">' + esc(t('dice.finishedNote')) + '</p>';
      }
    }
    el.innerHTML = html;
    if (dice3dOk) {
      var host = $('dice3d-host');
      diceApi = window.JodoDice3D.create(host, {
        face: face.ch,
        onRest: onDiceRest,
        onUnavailable: function () { dice3dOk = false; renderDiceCard(); renderTokens(true); }
      });
      if (!diceApi.ok) { dice3dOk = false; renderDiceCard(); return; }
    }
    var rollBtn = $('btn-roll');
    if (rollBtn) rollBtn.addEventListener('click', function () {
      if (mode === 'online') roomAction('roll');
      else doLocalRoll();
    });
    var resetBtn = $('btn-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetLocal);
  }
  function updateDiceInfo() {
    var el = $('diceinfo');
    if (el) el.innerHTML = mode === 'online' ? onlineDiceInfo() : diceInfoText();
    var fd = $('flat-dice');
    if (fd) {
      var face = mode === 'online' ? onlineFace : diceFace;
      fd.querySelector('.ch').textContent = face.ch;
      fd.querySelector('.kana').textContent = I ? I.kana(face.ch) : face.kana;
      fd.classList.toggle('rolling', mode === 'online' ? onlineRolling : rolling);
      fd.setAttribute('aria-label', t('dice.aria', { face: face.ch }));
    }
  }
  function onDiceRest() {
    if (mode === 'online') {
      if (onlinePending) applyOnlineRoll(onlinePending);
    } else if (pendingLocal) {
      finishPendingLocal(pendingLocal.id);
    }
  }

  /* ================= 本地对局逻辑（移植空间版） ================= */
  function resetLocal() {
    localGen++;
    players = freshLocalPlayers();
    turn = 0;
    over = null;
    diceFace = FACES[5];
    diceState = { k: 'diceInfo.notRolled' };
    localLog = [{ k: 'log.newGame', cls: 'gold' }];
    hopId = null;
    lastFace = null;
    pendingLocal = null;
    busy = false;
    rolling = false;
    setInspected('start');
    setHop(null);
    renderAll();
  }
  function finishLocalRoll(faceCh, curPlayers, curTurn) {
    var p = curPlayers[curTurn];
    var src = p.pos;
    var srcCell = CELLS[src];
    var next = curPlayers.map(function (x) { return Object.assign({}, x); });
    var me = next[curTurn];
    me.rolls += 1;
    var dst = B.jumpDest(src, faceCh);
    if (!dst) {
      localLog = [{ k: 'roll.stay', whoIdx: curTurn, srcId: src, face: faceCh, cls: '' }].concat(localLog).slice(0, 30);
      diceState = { k: 'diceInfo.stay', face: faceCh, srcId: src };
      setInspected(src);
    } else {
      var dstCell = CELLS[dst];
      me.pos = dst;
      sfxLocalMove(src, dst);
      var kind = jumpKind(src, dst);
      var cls = dst === 'agari' ? 'gold' : dst === 'eichin' ? 'bad' : kind === 'up' ? 'good' : kind === 'down' ? 'bad' : '';
      localLog = [{ k: 'roll.move', whoIdx: curTurn, srcId: src, dstId: dst, face: faceCh, cls: cls }].concat(localLog).slice(0, 30);
      diceState = { k: 'diceInfo.move', face: faceCh, srcId: src, dstId: dst };
      setInspected(dst);
      if (dst === 'agari') {
        players = next;
        over = { kind: 'agari', winner: curTurn };
        busy = false;
        rolling = false;
        setHop(dst);
        renderAll();
        renderOverlay();
        return;
      }
      if (dst === 'eichin') {
        me.alive = false;
        players = next;
        busy = false;
        rolling = false;
        setHop(dst);
        if (mode === 'cpu') {
          /* 对战电脑：永沉只淘汰本人，余者继续；只剩一人未沉时那人独存胜
           * ——与联机服务器 applyRoll 同一口径，不整局作废。 */
          localLog = [{ k: 'log.sink', whoIdx: curTurn, cls: 'bad' }].concat(localLog).slice(0, 30);
          var aliveIdx = [];
          next.forEach(function (x, xi) { if (x.alive) aliveIdx.push(xi); });
          if (aliveIdx.length === 1) {
            over = { kind: 'last', winner: aliveIdx[0] };
            localLog = [{ k: 'log.lastSurvivor', whoIdx: aliveIdx[0], cls: 'gold' }].concat(localLog).slice(0, 30);
            renderAll();
            renderOverlay();
            return;
          }
          turn = nextAliveLocal(curTurn);
          renderAll();
          maybeCpuTurn();
          return;
        }
        /* 独自旅行：本人堕永沉即终局（原行为不变） */
        over = { kind: 'eichin', winner: curTurn };
        renderAll();
        renderOverlay();
        return;
      }
      setHop(dst);
    }
    players = next;
    busy = false;
    rolling = false;
    if (mode === 'cpu') turn = nextAliveLocal(curTurn);
    renderAll();
    maybeCpuTurn();
  }
  function finishPendingLocal(id) {
    var p = pendingLocal;
    if (!p || p.id !== id) return;
    pendingLocal = null;
    lastFace = p.faceCh;
    finishLocalRoll(p.faceCh, p.players, p.turn);
  }
  function doLocalRoll() {
    if (busy || over) return;
    var p = players[turn];
    if (!p || !p.alive) return;
    // 结果在掷骰开始时即定下：3D 骰只负责把动画停在这张面上。
    var face = FACES[Math.floor(Math.random() * 6)];
    var id = ++rollSeqLocal;
    pendingLocal = { faceCh: face.ch, players: players, turn: turn, id: id };
    busy = true;
    rolling = true;
    renderDiceCard();
    if (dice3dOk && diceApi) {
      diceFace = face;
      sfx('dice', 950);
      diceApi.spinTo(face.ch, 950);
      window.setTimeout(function () { finishPendingLocal(id); }, 1900);
    } else {
      sfx('dice', 900);
      var n = 0;
      var iv = window.setInterval(function () {
        diceFace = FACES[Math.floor(Math.random() * 6)];
        updateDiceInfo();
        n += 1;
        if (n > 11) {
          window.clearInterval(iv);
          diceFace = face;
          updateDiceInfo();
          finishPendingLocal(id);
        }
      }, 75);
    }
  }
  function maybeCpuTurn() {
    if (mode !== 'cpu' || over || turn === 0) return;
    var gen = localGen;
    window.setTimeout(function () {
      if (gen === localGen && mode === 'cpu' && !over && turn !== 0 && players[turn] && players[turn].alive && !busy) doLocalRoll();
    }, 950);
  }

  /* ================= 联机 ================= */
  function api(path, body) {
    var opt = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) { return { status: r.status, data: data }; });
    });
  }
  function saveSession() {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }
  function createRoom(name) {
    acting = true;
    api('/api/rooms', { name: name }).then(function (r) {
      acting = false;
      if (r.status !== 200) { formError = t('err.create'); renderGameCard(); return; }
      session = { code: r.data.code, playerId: r.data.playerId, pin: r.data.pin };
      saveSession();
      formError = '';
      lastSeq = 0;
      applyRoom(r.data.state);
    }).catch(function () { acting = false; formError = t('err.create'); renderGameCard(); });
  }
  function joinRoom(code, name, pin) {
    acting = true;
    api('/api/rooms/' + encodeURIComponent(code) + '/join', { name: name, pin: pin || undefined }).then(function (r) {
      acting = false;
      if (r.status !== 200) {
        formError = r.data.error || t('err.join');
        if (r.data.state) applyRoom(r.data.state);
        renderGameCard();
        return;
      }
      session = { code: r.data.code, playerId: r.data.playerId, pin: r.data.pin };
      saveSession();
      formError = '';
      applyRoom(r.data.state);
    }).catch(function () { acting = false; formError = t('err.join'); renderGameCard(); });
  }
  function roomAction(action) {
    if (!session || acting) return;
    acting = true;
    renderGameCard();
    renderDiceCard();
    api('/api/rooms/' + encodeURIComponent(session.code) + '/' + action, { playerId: session.playerId, token: session.pin }).then(function (r) {
      acting = false;
      if (r.data.state) applyRoom(r.data.state);
      if (r.status !== 200) formError = r.data.error || t('err.action');
      else formError = '';
      renderGameCard();
      renderDiceCard();
    }).catch(function () {
      acting = false;
      formError = t('err.action');
      renderGameCard();
      renderDiceCard();
    });
  }
  function pollRoom() {
    if (mode !== 'online' || !session) return;
    api('/api/rooms/' + encodeURIComponent(session.code) + '/state?playerId=' + encodeURIComponent(session.playerId) + '&token=' + encodeURIComponent(session.pin)).then(function (r) {
      if (r.status === 200 && r.data.state) applyRoom(r.data.state);
      else if (r.status === 404) { room = null; renderGameCard(); renderDiceCard(); renderLog(); }
    }).catch(function () {});
  }
  function startPolling() {
    if (pollTimer) window.clearInterval(pollTimer);
    pollTimer = window.setInterval(pollRoom, 1500);
  }
  function leaveRoom() {
    session = null;
    saveSession();
    room = null;
    lastSeq = 0;
    dismissedEnd = null;
    formError = '';
    renderAll();
    renderOverlay();
  }
  function isMyTurn() {
    if (!room || room.phase !== 'playing' || room.youSeat === null) return false;
    var me = room.players.find(function (p) { return p.seat === room.youSeat; });
    return room.turnSeat === room.youSeat && !!(me && me.alive);
  }
  function turnPlayerName() {
    if (!room) return '';
    var p = room.players.find(function (x) { return x.seat === room.turnSeat; });
    return p ? p.name : '';
  }
  function onlineDiceInfo() {
    if (!room) return t('onlineInfo.needRoom');
    if (room.phase === 'lobby') return t('onlineInfo.lobby', { n: room.players.length });
    var lr = room.lastRoll;
    if (!lr) return t('onlineInfo.start');
    var who = '';
    room.players.forEach(function (p) { if (p.seat === lr.seat) who = p.name; });
    var vars = { who: esc(who), src: esc(cellName(lr.from)), face: lr.face };
    if (lr.kind === 'stay') return t('roll.stay', vars);
    if (lr.kind === 'win') return t('roll.win', vars);
    if (lr.kind === 'sink') return t('roll.sinkOnline', vars);
    vars.dst = esc(cellName(lr.to));
    return t('roll.move', vars);
  }
  function applyRoom(state) {
    var prevPhase = room ? room.phase : null;
    room = state;
    renderGameCard();
    renderLog();
    renderTokens(false);
    updateDiceInfo();
    renderJumpTable();
    var lr = room.lastRoll;
    if (lr && lr.seq !== lastSeq) {
      lastSeq = lr.seq;
      // 棋子在本次 renderTokens(false) 时已起跳：飞跳/落格音效从这一刻起贴合 560ms 弧线
      if (lr.to && lr.to !== lr.from) sfxOnlineMove(lr);
      onlineFace = faceOf(lr.face);
      onlineRolling = true;
      renderDiceCard();
      if (dice3dOk && diceApi) {
        // 服务器已定结果：3D 骰转到该面，停稳后棋子才跳格。
        onlinePending = lr;
        sfx('dice', 850);
        diceApi.spinTo(lr.face, 850);
        window.setTimeout(function () { applyOnlineRoll(lr); }, 1600);
      } else {
        sfx('dice', 560);
        var n = 0;
        var iv = window.setInterval(function () {
          onlineFace = FACES[Math.floor(Math.random() * 6)];
          updateDiceInfo();
          n += 1;
          if (n > 7) {
            window.clearInterval(iv);
            onlineFace = faceOf(lr.face);
            onlineRolling = false;
            applyOnlineRoll(lr);
          }
        }, 70);
      }
    } else {
      renderDiceCard();
    }
    if (room.phase === 'finished' && prevPhase !== 'finished') renderOverlay();
    if (room.phase !== 'finished') renderOverlay();
  }
  function applyOnlineRoll(lr) {
    if (!onlinePending || onlinePending.seq !== lr.seq) return;
    onlinePending = null;
    onlineRolling = false;
    setHop(lr.to || lr.from);
    setInspected(lr.to || lr.from);
    renderTokens(false);
    renderDiceCard();
  }

  /* ================= 结算弹层 ================= */
  /* 本地结算名次：胜者第一；其余未沉者按所在界高低、已沉者按坚持掷数排，列全所有人 */
  function localStandings() {
    var winner = over.winner;
    return players.map(function (p, i) { return { p: p, seat: i }; }).sort(function (a, b) {
      if (a.seat === winner) return -1;
      if (b.seat === winner) return 1;
      if (a.p.alive !== b.p.alive) return a.p.alive ? -1 : 1;
      if (a.p.alive) {
        var dt = CELLS[b.p.pos].tier - CELLS[a.p.pos].tier;
        if (dt) return dt;
      }
      return b.p.rolls - a.p.rolls || a.seat - b.seat;
    });
  }
  function localStandingsHtml() {
    var rows = localStandings().map(function (s, idx) {
      var fate = s.p.alive ? esc(cellName(s.p.pos)) : esc(t('standings.sunk'));
      return '<div class="srow"><span class="srank">' + esc(t('standings.rank', { n: idx + 1 })) + '</span>' +
        '<span class="sname">' + esc(dispName(s.p.name)) + '</span>' +
        '<span class="sfate">' + esc(t('standings.fate', { fate: fate, n: s.p.rolls })) + '</span></div>';
    }).join('');
    return '<div class="standings" aria-label="' + esc(t('standings.aria')) + '">' + rows + '</div>';
  }
  function renderOverlay() {
    var root = $('overlay-root');
    if (mode !== 'online' && over) {
      var winnerName = dispName(players[over.winner].name);
      var ovTitle, ovBody;
      if (over.kind === 'agari') {
        ovTitle = t('overlay.winTitle');
        ovBody = t('overlay.winBody', { winner: winnerName, n: players[over.winner].rolls });
      } else if (over.kind === 'last') {
        ovTitle = t('overlay.lastTitle');
        ovBody = t('overlay.lastBody', { winner: winnerName });
      } else {
        ovTitle = t('overlay.sinkTitle');
        ovBody = t('overlay.sinkBody', { winner: winnerName });
      }
      root.innerHTML =
        '<div class="overlay" role="dialog" aria-modal="true" aria-label="' + esc(t('overlay.aria')) + '"><div class="sheet">' +
        '<img src="assets/' + (over.kind === 'agari' ? 'pureland-mural.webp' : 'yama-court.webp') + '" alt="">' +
        '<div class="in"><h2>' + esc(ovTitle) + '</h2><p>' + esc(ovBody) + '</p>' +
        (mode === 'cpu' ? localStandingsHtml() : '') +
        '<button type="button" id="ov-reset">' + esc(over.kind === 'eichin' ? t('overlay.fromStart') : t('overlay.again')) + '</button></div></div></div>';
      $('ov-reset').addEventListener('click', function () { root.innerHTML = ''; resetLocal(); });
      return;
    }
    if (mode === 'online' && room && room.phase === 'finished') {
      var endKey = room.code + ':' + room.winnerSeat + ':' + room.endKind + ':' + (room.lastRoll ? room.lastRoll.seq : 0);
      if (dismissedEnd === endKey) { root.innerHTML = ''; return; }
      var winner = room.players.find(function (p) { return p.seat === room.winnerSeat; });
      var isHost = false;
      var me = room.players.find(function (p) { return p.seat === room.youSeat; });
      if (me && me.isHost) isHost = true;
      root.innerHTML =
        '<div class="overlay" role="dialog" aria-modal="true" aria-label="' + esc(t('overlay.aria')) + '"><div class="sheet">' +
        '<img src="assets/' + (room.endKind === 'agari' ? 'pureland-mural.webp' : 'yama-court.webp') + '" alt="">' +
        '<div class="in"><h2>' + esc(room.endKind === 'agari' ? t('overlay.winTitle') : t('overlay.lastTitle')) + '</h2><p>' +
        (room.endKind === 'agari'
          ? esc(t('overlay.winBody', { winner: winner ? winner.name : '', n: winner ? winner.rolls : 0 }))
          : esc(t('overlay.lastBody', { winner: winner ? winner.name : '' }))) +
        '</p>' +
        (isHost ? '<button type="button" id="ov-restart">' + esc(t('overlay.restart')) + '</button>' : '') +
        '<button type="button" class="ghost" id="ov-dismiss">' + esc(t('overlay.viewBoard')) + '</button></div></div></div>';
      if (isHost) $('ov-restart').addEventListener('click', function () { dismissedEnd = null; root.innerHTML = ''; roomAction('restart'); });
      $('ov-dismiss').addEventListener('click', function () { dismissedEnd = endKey; root.innerHTML = ''; });
      return;
    }
    root.innerHTML = '';
  }

  /* ================= 模式切换与总渲染 ================= */
  function switchMode(m) {
    mode = m;
    formError = '';
    if (m !== 'online') resetLocal();
    else { renderAll(); pollRoom(); }
    renderOverlay();
  }
  function renderAll() {
    renderGameCard();
    renderDiceCard();
    renderJumpTable();
    renderLog();
    renderTokens(true);
    Object.keys(cellEls).forEach(function (k) { cellEls[k].root.classList.toggle('sel', k === inspected); });
  }

  /* ================= 启动 ================= */
  buildBoard();
  setInspected('start');
  // 语言切换：静态文本由 i18n.js 自行刷新，这里重渲染全部动态区
  if (I) I.onChange(function () { renderAll(); renderOverlay(); });
  // 3D 棋子层（失败静默回退平面标记）
  if (window.JodoTokens3D) {
    tokensApi = window.JodoTokens3D.create($('tokens3d'), {
      onReady: function () { tokens3dOk = true; renderTokens(true); },
      onUnavailable: function () { tokens3dOk = false; renderTokens(true); }
    });
    if (!tokensApi.ok) tokens3dOk = false;
  }
  renderAll();
  if (mode === 'online') { startPolling(); pollRoom(); }
  else startPolling();
})();
