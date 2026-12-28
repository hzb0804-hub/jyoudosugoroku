/* 3D 文字骰：六面「南无分身诸佛」
 * —— 移植自 Muse 空间《净土双六联机版》client/src/Dice3D.tsx（原生 JS 版）：
 * 面位分配、canvas 贴图（旧绢底、矿物微尘、回纹边框、泥金双线框、书法字、
 * 朱砂小印）与停面欧拉角均照原实现。动画永远停在外部已定的 face 上——
 * 本模块不做任何随机决定。Three.js（CDN 全局 THREE）缺失或 WebGL 不可用时
 * 调用 onUnavailable，页面回退到平面骰显示。
 *
 * 面位分配（立方体外表面）：+z 南、-z 无、+x 诸、-x 身、+y 佛、-y 分。
 */
(function () {
  'use strict';
  var FACES = (typeof window !== 'undefined' && window.JodoBoard) ? window.JodoBoard.FACES : [
    { ch: '南', kana: 'nán' }, { ch: '无', kana: 'wú' }, { ch: '分', kana: 'fēn' },
    { ch: '身', kana: 'shēn' }, { ch: '诸', kana: 'zhū' }, { ch: '佛', kana: 'fó' }
  ];
  var FACE_ROT = {
    '南': { x: 0, y: 0 },
    '无': { x: 0, y: Math.PI },
    '诸': { x: 0, y: -Math.PI / 2 },
    '身': { x: 0, y: Math.PI / 2 },
    '佛': { x: Math.PI / 2, y: 0 },
    '分': { x: -Math.PI / 2, y: 0 }
  };
  // BoxGeometry 材质顺序：+x, -x, +y, -y, +z, -z
  var MAT_CHARS = ['诸', '身', '佛', '分', '南', '无'];

  function faceTexture(ch, kana) {
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    var g = cv.getContext('2d');
    g.fillStyle = '#eeddab';
    g.fillRect(0, 0, 256, 256);
    var seed = ch.charCodeAt(0) * 7919;
    function rnd() {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    }
    for (var i = 0; i < 46; i++) {
      g.strokeStyle = 'rgba(122,90,32,' + (0.04 + rnd() * 0.05) + ')';
      g.lineWidth = 1 + rnd() * 2;
      var y = rnd() * 256;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + rnd() * 8 - 4, 176, y + rnd() * 8 - 4, 256, y);
      g.stroke();
    }
    var grad = g.createRadialGradient(128, 128, 60, 128, 128, 190);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(94,72,32,0.20)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    var flecks = ['rgba(47,93,138,0.20)', 'rgba(78,125,91,0.20)', 'rgba(182,58,36,0.16)', 'rgba(185,138,30,0.25)'];
    for (var j = 0; j < 90; j++) {
      g.fillStyle = flecks[Math.floor(rnd() * flecks.length)];
      g.beginPath();
      g.arc(rnd() * 256, rnd() * 256, 0.7 + rnd() * 1.5, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    g.strokeStyle = '#a87f14';
    g.lineWidth = 2.4;
    var step = 21.33;
    for (var k = 0; k < 12; k++) {
      var p = 8 + k * step;
      [8, 248].forEach(function (yy) {
        g.beginPath();
        g.moveTo(p, yy);
        g.lineTo(p + 12, yy);
        g.lineTo(p + 12, yy + (yy === 8 ? 7 : -7));
        g.lineTo(p + 4, yy + (yy === 8 ? 7 : -7));
        g.stroke();
      });
      [8, 248].forEach(function (xx) {
        g.beginPath();
        g.moveTo(xx, p);
        g.lineTo(xx, p + 12);
        g.lineTo(xx + (xx === 8 ? 7 : -7), p + 12);
        g.lineTo(xx + (xx === 8 ? 7 : -7), p + 4);
        g.stroke();
      });
    }
    g.restore();
    g.strokeStyle = '#a87f14';
    g.lineWidth = 5;
    g.strokeRect(26, 26, 204, 204);
    g.lineWidth = 1.6;
    g.strokeRect(36, 36, 184, 184);
    g.fillStyle = '#2e2a24';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 138px "Noto Serif SC", "Songti SC", "SimSun", serif';
    g.fillText(ch, 128, 122);
    g.font = '700 25px "Noto Serif SC", serif';
    g.fillStyle = '#8a6a1c';
    g.fillText(kana, 128, 205);
    g.fillStyle = '#b63a24';
    g.fillRect(196, 188, 17, 17);
    g.fillStyle = '#f8f2df';
    g.font = '900 12px "Noto Serif SC", serif';
    g.fillText('浄', 204.5, 197);
    return cv;
  }

  function create(host, opts) {
    opts = opts || {};
    var api = { ok: false, spinTo: function () {}, setFace: function () {}, dispose: function () {} };
    if (typeof THREE === 'undefined' || !host) {
      if (opts.onUnavailable) opts.onUnavailable();
      return api;
    }
    var disposed = false, raf = 0, renderer, scene, camera, cube, cleanup = null;
    var face = opts.face || '佛';
    var cur = null, anim = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      if (opts.onUnavailable) opts.onUnavailable();
      return api;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    var w = host.clientWidth || 118, h = host.clientHeight || 118;
    renderer.setSize(w, h);
    host.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100);
    camera.position.set(0.55, 0.45, 4.6);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xfff2d8, 1.05));
    var dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(2.5, 3.5, 4);
    scene.add(dir);
    var dir2 = new THREE.DirectionalLight(0xd8e4f0, 0.35);
    dir2.position.set(-3, -1, 2);
    scene.add(dir2);
    var mats = MAT_CHARS.map(function (ch) {
      var f = FACES[0];
      for (var i = 0; i < FACES.length; i++) if (FACES[i].ch === ch) f = FACES[i];
      var tex = new THREE.CanvasTexture(faceTexture(f.ch, f.kana));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.06 });
    });
    var geo = new THREE.BoxGeometry(1.62, 1.62, 1.62);
    cube = new THREE.Mesh(geo, mats);
    scene.add(cube);
    var base0 = FACE_ROT[face] || FACE_ROT['佛'];
    cur = { x: base0.x, y: base0.y };
    cube.rotation.set(cur.x, cur.y, 0);
    renderer.render(scene, camera);
    api.ok = true;

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
    api.setFace = function (ch) {
      face = ch;
      var b = FACE_ROT[ch] || FACE_ROT['佛'];
      cur = { x: b.x, y: b.y };
      cube.rotation.set(cur.x, cur.y, 0);
      renderer.render(scene, camera);
    };
    api.spinTo = function (ch, durationMs) {
      face = ch;
      var base = FACE_ROT[ch] || FACE_ROT['佛'];
      var twoPi = Math.PI * 2;
      var tx = base.x + twoPi * Math.ceil((cur.x + Math.PI * 4 - base.x) / twoPi);
      var ty = base.y + twoPi * Math.ceil((cur.y + Math.PI * 2 - base.y) / twoPi);
      var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      anim = { from: { x: cur.x, y: cur.y }, to: { x: tx, y: ty }, start: performance.now(), dur: reduced ? 60 : (durationMs || 950) };
      cancelAnimationFrame(raf);
      var tick = function (now) {
        if (disposed || !anim) return;
        var t = Math.min(1, (now - anim.start) / anim.dur);
        var e = easeOut(t);
        cur = { x: anim.from.x + (anim.to.x - anim.from.x) * e, y: anim.from.y + (anim.to.y - anim.from.y) * e };
        cube.rotation.set(cur.x, cur.y, 0);
        renderer.render(scene, camera);
        if (t < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          var b = FACE_ROT[face] || FACE_ROT['佛'];
          cur = { x: b.x, y: b.y };
          cube.rotation.set(cur.x, cur.y, 0);
          renderer.render(scene, camera);
          anim = null;
          if (opts.onRest) opts.onRest();
        }
      };
      raf = requestAnimationFrame(tick);
    };
    api.dispose = function () {
      disposed = true;
      cancelAnimationFrame(raf);
      geo.dispose();
      mats.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.remove();
    };
    return api;
  }

  window.JodoDice3D = { create: create, FACE_ROT: FACE_ROT };
})();
