/* 净土双六联机版 — 零依赖 Node 服务器
 * 原生 http 提供静态页面 + 联机 API（短轮询同步），一个进程搞定。
 * 房间状态存在内存中：进程重启/休眠唤醒后房间会消失，这是免费档的固有限制。
 * 端口：process.env.PORT（托管平台注入）或默认 3000。
 *
 * 规则结算逐字移植自 Muse 空间《净土双六联机版》的 server/src/game.ts
 * （applyRoll/resetPlayers）与 actions.ts（建房/入座/回座/开局/掷骰校验）：
 * 文字骰由服务器出字、按 public/board.js 的飞跳表飞跳、结算登佛/永沉并
 * 轮转回合；客户端只做呈现，不能改结果。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const B = require('./public/board.js');

const FACES = B.FACES;
const MAX_PLAYERS = 4;
const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon'
};

const rooms = new Map(); // code -> room

/* ---------- 房间状态（对应空间版 RoomState） ---------- */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function makeCode() {
  let code;
  do {
    code = '';
    for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  } while (rooms.has(code));
  return code;
}
function makePin() { return String(Math.floor(1000 + Math.random() * 9000)); }
function cleanName(raw) {
  return String(raw == null ? '' : raw).replace(/[<>&"']/g, '').trim().slice(0, 12) || '无名';
}
function newPlayer(name) {
  return {
    id: crypto.randomBytes(8).toString('hex'),
    pin: makePin(), // 回座口令（4位）
    name: cleanName(name),
    pos: 'start',
    rolls: 0,
    alive: true,
    online: true
  };
}
function newRoom(code) {
  return {
    code, phase: 'lobby', hostSeat: 0, players: [], turnSeat: 0,
    winnerSeat: null, endKind: null, log: [], lastRoll: null, rollSeq: 0,
    createdAt: Date.now()
  };
}
function resetPlayers(room) {
  room.players.forEach((p) => { p.pos = 'start'; p.rolls = 0; p.alive = true; });
  room.phase = 'playing';
  room.turnSeat = room.players[0].seat;
  room.winnerSeat = null;
  room.endKind = null;
  room.lastRoll = null;
}
/* 掷一骰并结算（移植空间版 applyRoll，日志文案一字不改） */
function applyRoll(room, player, face) {
  const from = player.pos;
  const fromName = B.cellName(from);
  player.rolls += 1;
  room.rollSeq += 1;
  const to = B.jumpDest(from, face);
  const lines = [];
  if (!to) {
    lines.push(`${player.name}：${fromName} 掷「${face}」——未写飞往，留原地。`);
    room.lastRoll = { seq: room.rollSeq, seat: player.seat, face, from, to: null, kind: 'stay' };
  } else if (to === 'agari') {
    player.pos = to;
    lines.push(`${player.name}：${fromName} 掷「${face}」→ 佛——登顶成佛！`);
    room.lastRoll = { seq: room.rollSeq, seat: player.seat, face, from, to, kind: 'win' };
    room.phase = 'finished';
    room.winnerSeat = player.seat;
    room.endKind = 'agari';
  } else if (to === 'eichin') {
    player.pos = to;
    player.alive = false;
    lines.push(`${player.name}：${fromName} 掷「${face}」→ 永沉——堕入无出口之境，出局。`);
    room.lastRoll = { seq: room.rollSeq, seat: player.seat, face, from, to, kind: 'sink' };
    const alive = room.players.filter((p) => p.alive);
    if (alive.length === 1) {
      room.phase = 'finished';
      room.winnerSeat = alive[0].seat;
      room.endKind = 'last';
      lines.push(`只剩 ${alive[0].name} 未沉，全房结算。`);
    }
  } else {
    player.pos = to;
    lines.push(`${player.name}：${fromName} 掷「${face}」→ ${B.cellName(to)}。`);
    room.lastRoll = { seq: room.rollSeq, seat: player.seat, face, from, to, kind: 'move' };
  }
  if (room.phase === 'playing') {
    const idx = room.players.findIndex((p) => p.seat === player.seat);
    for (let step = 1; step <= room.players.length; step++) {
      const next = room.players[(idx + step) % room.players.length];
      if (next.alive) { room.turnSeat = next.seat; break; }
    }
  }
  return lines;
}
function publicState(room, youSeat) {
  return {
    code: room.code,
    phase: room.phase,
    players: room.players.map((p) => ({
      seat: p.seat, name: p.name, pos: p.pos, posName: B.cellName(p.pos),
      rolls: p.rolls, alive: p.alive, online: p.online,
      isHost: p.seat === room.hostSeat,
      isTurn: room.phase === 'playing' && room.turnSeat === p.seat
    })),
    turnSeat: room.turnSeat,
    winnerSeat: room.winnerSeat,
    endKind: room.endKind,
    log: room.log.slice(0, 60),
    lastRoll: room.lastRoll,
    youSeat: (youSeat === undefined ? null : youSeat)
  };
}
function pushLog(room, lines) {
  room.log = [...lines.slice().reverse(), ...room.log].slice(0, 60);
}

/* ---------- HTTP ---------- */
function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (ch) => { data += ch; if (data.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
  });
}
function authPlayer(room, playerId, pin) {
  const p = room.players.find((x) => x.id === playerId);
  if (!p || p.pin !== String(pin)) return null;
  return p;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const parts = url.pathname.split('/').filter(Boolean);

  if (parts[0] === 'api' && parts[1] === 'rooms') {
    const body = req.method === 'POST' ? await readBody(req) : {};
    const code = parts[2] ? parts[2].toUpperCase() : null;

    /* 建房 POST /api/rooms */
    if (req.method === 'POST' && !code) {
      const roomCode = makeCode();
      const room = newRoom(roomCode);
      const host = newPlayer(body.name);
      host.seat = 0;
      room.players.push(host);
      room.hostSeat = 0;
      room.log = [`${host.name} 建房，房号 ${roomCode}。等齐 2–4 人，房主点「开始游戏」。`];
      rooms.set(roomCode, room);
      return sendJson(res, 200, { code: roomCode, playerId: host.id, token: host.pin, pin: host.pin, seat: 0, state: publicState(room, 0) });
    }

    const room = rooms.get(code);
    if (!room) return sendJson(res, 404, { error: '没有这个房号的房间。（房号错误，或服务器重启后房间已消失）' });
    const action = parts[3];

    /* 加入 / 同名回座 POST /api/rooms/:code/join {name, pin?}
     * 语义与空间版 joinRoom 一致：房内已有同名者，须出示其回座口令才发还
     * 原座位；口令不对拒绝。新玩家只能在大厅阶段入座，满 4 人拒绝。 */
    if (req.method === 'POST' && action === 'join') {
      const name = cleanName(body.name);
      const existing = room.players.find((p) => p.name === name);
      if (existing) {
        if (!body.pin || String(body.pin) !== existing.pin) {
          return sendJson(res, 403, {
            error: '这个名字已在座。回原座位请输入入座时领到的四位回座口令；换个名字可另入新座。',
            state: publicState(room, null)
          });
        }
        existing.online = true;
        return sendJson(res, 200, { code, playerId: existing.id, token: existing.pin, pin: existing.pin, seat: existing.seat, rejoined: true, state: publicState(room, existing.seat) });
      }
      if (room.phase !== 'lobby') return sendJson(res, 409, { error: '这局已经开始，新玩家不能中途加入。' });
      if (room.players.length >= MAX_PLAYERS) return sendJson(res, 409, { error: '房间已满（最多 4 人）。' });
      const p = newPlayer(name);
      p.seat = room.players.length;
      room.players.push(p);
      pushLog(room, [`${name} 入座（第 ${p.seat + 1} 位）。`]);
      return sendJson(res, 200, { code, playerId: p.id, token: p.pin, pin: p.pin, seat: p.seat, rejoined: false, state: publicState(room, p.seat) });
    }

    /* 回座别名 POST /api/rooms/:code/rejoin {name, token} —— 与 join 的回座分支同义 */
    if (req.method === 'POST' && action === 'rejoin') {
      const name = cleanName(body.name);
      const p = room.players.find((x) => x.name === name && x.pin === String(body.token || body.pin || ''));
      if (!p) return sendJson(res, 403, { error: '回座失败：名字或回座口令不对' });
      p.online = true;
      pushLog(room, [`${p.name} 回到座位`]);
      return sendJson(res, 200, { code, playerId: p.id, token: p.pin, pin: p.pin, seat: p.seat, rejoined: true, state: publicState(room, p.seat) });
    }

    /* 以下动作需 playerId + 回座口令鉴权 */
    const player = authPlayer(room, body.playerId || url.searchParams.get('playerId'), body.token || body.pin || url.searchParams.get('token') || url.searchParams.get('pin'));
    if (!player) return sendJson(res, 403, { error: '身份验证失败（playerId/回座口令不符）' });

    if (req.method === 'GET' && action === 'state') {
      return sendJson(res, 200, { state: publicState(room, player.seat), you: player.seat });
    }
    if (req.method === 'POST' && action === 'start') {
      if (player.seat !== room.hostSeat) return sendJson(res, 403, { error: '只有房主能开始游戏。', state: publicState(room, player.seat) });
      if (room.phase === 'playing') return sendJson(res, 409, { error: '已经开始了。', state: publicState(room, player.seat) });
      if (room.players.length < 2) return sendJson(res, 409, { error: '至少 2 人才能开始，把房号发给朋友加入。', state: publicState(room, player.seat) });
      resetPlayers(room);
      room.log = [`开局：${room.players.map((p) => p.name).join('、')} 皆自南阎浮州出发。先由 ${room.players[0].name} 掷骰。`];
      return sendJson(res, 200, { state: publicState(room, player.seat) });
    }
    if (req.method === 'POST' && action === 'roll') {
      if (room.phase !== 'playing') return sendJson(res, 409, { error: '还没开始或已经结束。', state: publicState(room, player.seat) });
      if (room.turnSeat !== player.seat) {
        const turnName = (room.players.find((p) => p.seat === room.turnSeat) || {}).name || '';
        return sendJson(res, 403, { error: `还没轮到你——现在是 ${turnName} 的回合。`, state: publicState(room, player.seat) });
      }
      if (!player.alive) return sendJson(res, 403, { error: '你已堕永沉出局，只能观战。', state: publicState(room, player.seat) });
      const face = FACES[Math.floor(Math.random() * FACES.length)].ch;
      const lines = applyRoll(room, player, face);
      pushLog(room, lines);
      return sendJson(res, 200, { result: { face, kind: room.lastRoll.kind, to: room.lastRoll.to }, state: publicState(room, player.seat) });
    }
    if (req.method === 'POST' && action === 'restart') {
      if (player.seat !== room.hostSeat) return sendJson(res, 403, { error: '只有房主能重开。', state: publicState(room, player.seat) });
      if (room.players.length < 2) return sendJson(res, 409, { error: '至少 2 人才能开始。', state: publicState(room, player.seat) });
      resetPlayers(room);
      room.log = [`新局：全员回南阎浮州。先由 ${room.players[0].name} 掷骰。`];
      return sendJson(res, 200, { state: publicState(room, player.seat) });
    }
    return sendJson(res, 404, { error: '未知接口' });
  }

  /* 静态文件 */
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  const full = path.join(PUBLIC_DIR, path.normalize(file));
  if (!full.startsWith(PUBLIC_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('404 Not Found');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`净土双六联机版已启动: http://localhost:${PORT}`));
