/* 净土双六音效 — Web Audio 程序化合成，无外部音频文件
 * 参照选官图站 sound.js 的已验证做法：现场合成、一个静音开关、
 * 首次用户手势后才解锁发声，浏览器策略拦下或无音频环境时静默失败。
 * 音单：掷骰木骰滚声（哒哒由快到慢＋收尾定音）、棋子飞跳途中轻点、
 * 落格定音、升界磬声上扬、坠落闷鼓下行、登佛钟声、永沉深音收尾、
 * 独存结算简短收束、按钮极轻点击。音量克制；结果由逻辑先定，音效只伴随。
 */
(function () {
  'use strict';
  var ctx = null, master = null, noiseBuf = null;
  var muted = false;
  try { muted = localStorage.getItem('jt-muted') === '1'; } catch (e) { /* 忽略 */ }

  function ensureCtx() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(function () {}); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : .85;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
    return ctx;
  }

  function ready() {
    if (muted) return false;
    return !!(ensureCtx() && ctx && master);
  }

  function noiseSrc() {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    return s;
  }

  // 单记哒哒：短促带通噪声（木骰相击）
  function tick(when, vol, freq) {
    var src = noiseSrc();
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 6;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + .006);
    g.gain.exponentialRampToValueAtTime(.0008, when + .05);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(when); src.stop(when + .08);
  }

  // 木质落定：低频三角衰减 + 低通噪声（落格定音的主体）
  function knock(when, vol) {
    var o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(300, when);
    o.frequency.exponentialRampToValueAtTime(105, when + .12);
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(.0008, when + .22);
    o.connect(g); g.connect(master); o.start(when); o.stop(when + .24);
    var src = noiseSrc();
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
    var g2 = ctx.createGain();
    g2.gain.setValueAtTime(vol * .65, when);
    g2.gain.exponentialRampToValueAtTime(.0008, when + .06);
    src.connect(lp); lp.connect(g2); g2.connect(master);
    src.start(when); src.stop(when + .09);
  }

  // 纯音一记（可滑音），磬/钟/收束音共用
  function tone(freq, t0, dur, vol, type, slideTo) {
    var o = ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + .012);
    g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .05);
  }

  /* 掷骰：木骰翻滚哒哒声，间隔由密到疏贴合翻滚时长，末尾一记定音 */
  function dice(durationMs) {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      var dur = Math.max(.2, (durationMs || 900) / 1000);
      var t = 0, interval = .048;
      while (t < dur - .05) {
        var p = t / dur;
        tick(t0 + t, .10 * (1 - p * .6), 1400 + Math.random() * 500);
        interval = .048 + (.27 - .048) * Math.pow(p, 1.6);
        t += interval;
      }
      knock(t0 + dur, .15);
    } catch (e) { /* 静默失败 */ }
  }

  /* 飞跳途中轻点：木鱼感短音，步序越高音越亮 */
  function step(i) {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      var f = 720 + (i || 0) * 70;
      tone(f, t0, .09, .038, 'triangle', f * .62);
      tone(f * 2.02, t0, .05, .012, 'sine');
    } catch (e) { /* 静默失败 */ }
  }

  /* 落格定音：一记稍重的木质定点音 + 一层磬片余韵 */
  function land() {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      knock(t0, .17);
      tone(1568, t0 + .01, .16, .014, 'sine');
    } catch (e) { /* 静默失败 */ }
  }

  /* 升界：清亮磬声三音上扬 */
  function rise() {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      tone(1318, t0, .34, .030);
      tone(1568, t0 + .08, .38, .028);
      tone(2093, t0 + .16, .46, .024);
    } catch (e) { /* 静默失败 */ }
  }

  /* 坠落：闷鼓 + 低音下行 */
  function fall() {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      // 闷鼓：低频正弦急衰 + 低通噪声一拍
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(120, t0);
      o.frequency.exponentialRampToValueAtTime(52, t0 + .22);
      var g = ctx.createGain();
      g.gain.setValueAtTime(.11, t0);
      g.gain.exponentialRampToValueAtTime(.0008, t0 + .3);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + .32);
      var src = noiseSrc();
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
      var g2 = ctx.createGain();
      g2.gain.setValueAtTime(.05, t0);
      g2.gain.exponentialRampToValueAtTime(.0008, t0 + .12);
      src.connect(lp); lp.connect(g2); g2.connect(master);
      src.start(t0); src.stop(t0 + .14);
      // 下行音
      tone(220, t0 + .03, .42, .040, 'triangle', 68);
      tone(146, t0 + .10, .4, .028, 'sine', 55);
    } catch (e) { /* 静默失败 */ }
  }

  /* 登佛：钟声（泛音列长衰）+ 简短升扬结尾 */
  function win() {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      var f = 659.25; // E5
      [[1, .055, 2.6], [2.0, .030, 1.9], [2.74, .020, 1.3], [3.76, .012, .8], [5.4, .006, .45]]
        .forEach(function (pt) { tone(f * pt[0], t0, pt[2], pt[1]); });
      // 升扬结尾
      tone(880, t0 + .38, .5, .026);
      tone(1108.7, t0 + .52, .55, .024);
      tone(1318.5, t0 + .66, .8, .026);
    } catch (e) { /* 静默失败 */ }
  }

  /* 永沉：深沉下坠音收尾，低通克制不刺耳 */
  function sink() {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      tone(196, t0, 1.15, .048, 'sine', 41);
      tone(98, t0 + .08, 1.1, .036, 'triangle', 36);
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(82, t0 + .05);
      o.frequency.exponentialRampToValueAtTime(38, t0 + .5);
      var g = ctx.createGain();
      g.gain.setValueAtTime(.07, t0 + .05);
      g.gain.exponentialRampToValueAtTime(.0008, t0 + .55);
      o.connect(g); g.connect(master); o.start(t0 + .05); o.stop(t0 + .6);
    } catch (e) { /* 静默失败 */ }
  }

  /* 对局结束（独存）：比登佛简短的两音收束 */
  function endShort() {
    if (!ready()) return;
    try {
      var t0 = ctx.currentTime + .01;
      tone(783.99, t0, .3, .032);
      tone(1046.5, t0 + .11, .5, .030);
    } catch (e) { /* 静默失败 */ }
  }

  /* 按钮：极轻一记点击 */
  function click() {
    if (!ready()) return;
    try { tick(ctx.currentTime + .005, .028, 2100); } catch (e) { /* 静默失败 */ }
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('jt-muted', m ? '1' : '0'); } catch (e) { /* 忽略 */ }
    if (master && ctx) master.gain.setTargetAtTime(m ? 0 : .85, ctx.currentTime, .02);
    var btn = document.getElementById('btn-sound');
    if (btn) btn.textContent = m ? '音效：关' : '音效：开';
  }

  window.JodoSound = {
    dice: dice,
    step: step,
    land: land,
    rise: rise,
    fall: fall,
    win: win,
    sink: sink,
    endShort: endShort,
    click: click,
    toggle: function () { ensureCtx(); setMuted(!muted); return muted; },
    isMuted: function () { return muted; }
  };

  var btn = document.getElementById('btn-sound');
  if (btn) {
    btn.textContent = muted ? '音效：关' : '音效：开';
    btn.addEventListener('click', function () { window.JodoSound.toggle(); });
  }

  // 首次用户手势解锁音频（移动端浏览器策略）
  function unlock() { ensureCtx(); }
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  // 按钮极轻点击音（委托绑定，重渲染不失效；开关按钮本身除外）
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('#btn-sound')) return;
    if (t.closest('.rollbtn, .subbtn, .modebar button, .cpubar button')) click();
  });
})();
