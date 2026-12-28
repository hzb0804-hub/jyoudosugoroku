/* 3D 棋子覆盖层：在盘面之上以像素坐标定位的小型立体行者像
 * —— 移植自 Muse 空间《净土双六联机版》client/src/Tokens3D.tsx（原生 JS 版）：
 * 底座＋袍身＋金带＋头＋髻＋泥金圆光，矿物色按玩家区分（朱砂/石青/石绿/泥金）。
 * 位置永远以 sync() 传入的服务器/本地状态为准，本模块只做呈现：换格时走
 * 一段跃起弧线，同格多枚按序号错开。Three.js（CDN 全局 THREE）缺失或
 * WebGL 不可用时调用 onUnavailable，页面回退到平面圆形标记。
 */
(function () {
  'use strict';
  var ROBE_COLORS = [0xb63a24, 0x2f5d8a, 0x4e7d5b, 0xb98a1e];
  // 同格错开站位（相对格心，px）
  var OFFSETS = [[0, 0], [-12, -3], [12, -3], [0, -14]];

  function create(host, opts) {
    opts = opts || {};
    var api = { ok: false, sync: function () {}, dispose: function () {} };
    if (typeof THREE === 'undefined' || !host) {
      if (opts.onUnavailable) opts.onUnavailable();
      return api;
    }
    var wrap = host.parentElement;
    if (!wrap) { if (opts.onUnavailable) opts.onUnavailable(); return api; }
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      if (opts.onUnavailable) opts.onUnavailable();
      return api;
    }
    var disposed = false, raf = 0, loopRunning = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
    host.appendChild(renderer.domElement);
    var scene = new THREE.Scene();
    function makeCamera(w, h) {
      var c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -50, 100);
      c.position.set(0, 0, 10);
      return c;
    }
    var camera = makeCamera(wrap.clientWidth, wrap.clientHeight);
    scene.add(new THREE.AmbientLight(0xfff2d8, 1.1));
    var dir = new THREE.DirectionalLight(0xffffff, 1.2);
    dir.position.set(30, 60, 80);
    scene.add(dir);

    var toks = new Map();
    var currentTokens = [];

    function makeFigure(colorIdx) {
      var grp = new THREE.Group();
      var robe = new THREE.MeshStandardMaterial({ color: ROBE_COLORS[colorIdx % ROBE_COLORS.length], roughness: 0.8, metalness: 0.05 });
      var gold = new THREE.MeshStandardMaterial({ color: 0xb98a1e, roughness: 0.5, metalness: 0.35 });
      var skin = new THREE.MeshStandardMaterial({ color: 0xe8c9a0, roughness: 0.7 });
      var dark = new THREE.MeshStandardMaterial({ color: 0x3a352c, roughness: 0.8 });
      var base = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.6, 2.6, 24), gold);
      base.position.y = 1.3;
      grp.add(base);
      var body = new THREE.Mesh(new THREE.ConeGeometry(6.8, 15.5, 24), robe);
      body.position.y = 2.6 + 7.75;
      grp.add(body);
      var sash = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.9, 8, 24), gold);
      sash.position.y = 8.6;
      sash.rotation.x = Math.PI / 2.4;
      grp.add(sash);
      var head = new THREE.Mesh(new THREE.SphereGeometry(4.3, 20, 16), skin);
      head.position.y = 21.6;
      grp.add(head);
      var halo = new THREE.Mesh(
        new THREE.TorusGeometry(5.6, 0.75, 8, 28),
        new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.45, metalness: 0.3 })
      );
      halo.position.set(0, 21.6, -1.6);
      grp.add(halo);
      var bun = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 10), dark);
      bun.position.y = 25.6;
      grp.add(bun);
      return grp;
    }

    function measure(cellId, slot) {
      var el = wrap.querySelector('[data-cell="' + cellId + '"]');
      if (!el) return null;
      var wr = wrap.getBoundingClientRect();
      var r = el.getBoundingClientRect();
      var cx = r.left - wr.left + r.width / 2;
      var baseY = r.top - wr.top + r.height - 5;
      var o = OFFSETS[slot % OFFSETS.length];
      return { x: cx + o[0] - wr.width / 2, y: wr.height / 2 - (baseY + o[1]) };
    }

    function render() { renderer.render(scene, camera); }
    function ensureLoop() {
      if (loopRunning) return;
      loopRunning = true;
      var tick = function (now) {
        if (disposed) { loopRunning = false; return; }
        var any = false;
        toks.forEach(function (t) {
          if (!t.animating) return;
          any = true;
          var p = Math.min(1, (now - t.start) / 560);
          var e = 1 - Math.pow(1 - p, 2);
          var x = t.from.x + (t.to.x - t.from.x) * e;
          var y = t.from.y + (t.to.y - t.from.y) * e;
          var hop = Math.sin(p * Math.PI) * 24;
          t.group.position.set(x, y + hop, 0);
          var s = 1 + Math.sin(p * Math.PI) * 0.12;
          t.group.scale.set(s, s, 1);
          if (p >= 1) {
            t.animating = false;
            t.cur = { x: t.to.x, y: t.to.y };
            t.group.position.set(t.to.x, t.to.y, 0);
            t.group.scale.set(1, 1, 1);
          }
        });
        render();
        if (any) raf = requestAnimationFrame(tick);
        else loopRunning = false;
      };
      raf = requestAnimationFrame(tick);
    }

    function syncInternal(snap) {
      if (disposed) return;
      var perCell = new Map();
      var seen = new Set();
      currentTokens.forEach(function (item) {
        var slot = perCell.get(item.cellId) || 0;
        perCell.set(item.cellId, slot + 1);
        seen.add(item.key);
        var target = measure(item.cellId, slot);
        if (!target) return;
        var t = toks.get(item.key);
        if (!t) {
          var group = makeFigure(item.colorIdx);
          group.position.set(target.x, target.y, 0);
          scene.add(group);
          toks.set(item.key, {
            group: group, cellId: item.cellId,
            cur: { x: target.x, y: target.y }, from: { x: target.x, y: target.y }, to: { x: target.x, y: target.y },
            start: 0, animating: false
          });
        } else if (t.cellId !== item.cellId || snap) {
          var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (snap || reduced) {
            t.cellId = item.cellId;
            t.cur = { x: target.x, y: target.y };
            t.to = { x: target.x, y: target.y };
            t.animating = false;
            t.group.position.set(target.x, target.y, 0);
            t.group.scale.set(1, 1, 1);
          } else {
            t.from = { x: t.group.position.x, y: t.group.position.y };
            t.to = { x: target.x, y: target.y };
            t.cellId = item.cellId;
            t.start = performance.now();
            t.animating = true;
            ensureLoop();
          }
        } else {
          t.to = { x: target.x, y: target.y };
          if (!t.animating && (t.cur.x !== target.x || t.cur.y !== target.y)) {
            t.cur = { x: target.x, y: target.y };
            t.group.position.set(target.x, target.y, 0);
          }
        }
      });
      toks.forEach(function (t, k) {
        if (!seen.has(k)) { scene.remove(t.group); toks.delete(k); }
      });
      render();
    }

    api.ok = true;
    api.sync = function (tokens, snap) {
      currentTokens = tokens || [];
      syncInternal(!!snap);
    };
    var ro = new ResizeObserver(function () {
      var w = wrap.clientWidth, h = wrap.clientHeight;
      if (w === 0 || h === 0) return;
      renderer.setSize(w, h);
      camera = makeCamera(w, h);
      syncInternal(true);
    });
    ro.observe(wrap);
    api.dispose = function () {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(raf);
      toks.forEach(function (t) {
        t.group.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material.dispose) o.material.dispose();
        });
      });
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.remove();
    };
    if (opts.onReady) opts.onReady();
    return api;
  }

  window.JodoTokens3D = { create: create };
})();
