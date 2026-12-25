/*! Rime 1.5.3 - frosted liquid glass for the web. (c) 2026 Comma-off, Apache License 2.0.
    https://github.com/Comma-off/Rime */
(function (global) {
  'use strict';
  if (global.Rime || typeof document === 'undefined') return;

  var root = document.documentElement;
  var NS = 'http://www.w3.org/2000/svg';
  var STORE = 'rime-settings';
  var mq = function (q) { return global.matchMedia ? matchMedia(q) : { matches: false }; };
  var calm = mq('(prefers-reduced-motion: reduce)');
  var solid = mq('(prefers-reduced-transparency: reduce)');

  // Only Chromium renders SVG filters inside backdrop-filter. Safari and Firefox claim
  // support in CSS.supports() but draw nothing, so this has to look at the engine.
  var chromium = (function () {
    var d = navigator.userAgentData;
    if (d && d.brands && d.brands.length) return d.brands.some(function (b) { return b.brand === 'Chromium'; });
    return /Chrome\/\d/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
  })();

  var webkit = !chromium && /AppleWebKit/.test(navigator.userAgent);

  var cfg = { refraction: 1, dispersion: 0, bezel: 26 };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var qsa = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function emit(el, name, detail) { el.dispatchEvent(new CustomEvent('rime:' + name, { bubbles: true, detail: detail })); }
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ===== Springs: one shared animation loop ===== */
  var live = new Set(), looping = false, last = 0;
  function loop(t) {
    var raw = t - last, dt = Math.min(.032, raw / 1000 || .016); last = t; pace(raw);
    live.forEach(function (fn) { if (fn(dt) === false) live.delete(fn); });
    if (live.size) requestAnimationFrame(loop); else looping = false;
  }
  function run(fn) {
    live.add(fn);
    if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(loop); }
  }
  function Spring(v, k, c) { this.v = this.to = v; this.s = 0; this.k = k || 320; this.c = c || 24; }
  Spring.prototype.step = function (dt) {
    if (calm.matches) { this.v = this.to; this.s = 0; return false; }
    for (var i = 0, h = dt / 4; i < 4; i++) { this.s += (this.k * (this.to - this.v) - this.c * this.s) * h; this.v += this.s * h; }
    if (Math.abs(this.to - this.v) < .002 && Math.abs(this.s) < .02) { this.v = this.to; this.s = 0; return false; }
    return true;
  };

  // Quality. "light" is plain frost: no bending, no copies, nothing prepared in the background. Phones and
  // tablets start there, and any device that can't keep up while glass moves is switched to it.
  var touch = mq('(hover: none) and (pointer: coarse)').matches, slow = 0, lite = touch, quality = 'auto';
  function setLite(on) {
    if (on === lite && root.hasAttribute('data-rime-lite') === on) return;
    lite = on; root.toggleAttribute('data-rime-lite', on); if (ready) setTimeout(function () { refreshAll(); bindSync(); }, 0);
  }
  function pace(ms) {
    if (lite || quality !== 'auto' || ms > 250) return;
    slow = ms > 38 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 20) setLite(true);
  }

  /* ===== Refraction: real lens maths baked into a displacement map ===== */
  // Snell's law through a convex bezel (index 1.5). lut[0] is the rim, lut[127] the flat centre.
  var lut = (function () {
    var out = [], max = 0, i;
    var h = function (t) { return Math.pow(1 - Math.pow(1 - t, 4), .25); };
    for (i = 0; i < 128; i++) {
      var t = (i + .5) / 128, e = .002;
      var slope = (h(Math.min(1, t + e)) - h(Math.max(0, t - e))) / (2 * e);
      var a = Math.atan(slope), b = Math.asin(Math.sin(a) / 1.5);
      out[i] = Math.tan(a - b) * (1.2 + h(t)); max = Math.max(max, out[i]);
    }
    return out.map(function (v) { return v / max; });
  })();

  function sdRect(px, py, cx, cy, w, h, r) {
    var qx = Math.abs(px - cx) - w / 2 + r, qy = Math.abs(py - cy) - h / 2 + r;
    var ax = qx > 0 ? qx : 0, ay = qy > 0 ? qy : 0;
    return Math.min(Math.max(qx, qy), 0) + Math.sqrt(ax * ax + ay * ay) - r;
  }
  function buildMap(w, h, bezel, sd) {
    var q = Math.min(1, Math.sqrt(90000 / (w * h)));
    var W = Math.max(2, Math.round(w * q)), H = Math.max(2, Math.round(h * q));
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), img = g.createImageData(W, H), p = img.data, i = 0;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++, i += 4) {
      var X = (x + .5) / q, Y = (y + .5) / q, depth = -sd(X, Y), r = 128, gr = 128;
      if (depth < bezel) {
        var m = lut[clamp(depth / bezel * 128 | 0, 0, 127)];
        var gx = sd(X + 1, Y) - sd(X - 1, Y), gy = sd(X, Y + 1) - sd(X, Y - 1), l = Math.hypot(gx, gy) || 1;
        r = 128 - gx / l * m * 127; gr = 128 - gy / l * m * 127;
      }
      p[i] = r; p[i + 1] = gr; p[i + 2] = 128; p[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  var defs, filters = new Map(), uid = 0;
  function level() { return clamp(parseFloat(getComputedStyle(root).getPropertyValue('--rime-level')) || 0, 0, 1); }
  function amount(f) { return f.base * cfg.refraction * (1.25 - .5 * level()); }
  function rescale() { var seen = new Set(); filters.forEach(function (f) { if (!seen.has(f)) { seen.add(f); f.nodes.forEach(function (n) { n[0].setAttribute('scale', amount(f) * n[1]); }); } }); }

  // WebKit draws no feImage in CSS filters and won't use page content as a map. So its map is a coloured
  // band along each side, blurred into a ramp: one pass for left and right, one for top and bottom.
  // Bands are full floods slid inwards, because WebKit also misplaces primitive subregions.
  function bandMap(el, axis, len, bezel) {
    var x = axis === 'x', hue = function (v) { return x ? 'rgb(' + v + ',128,128)' : 'rgb(128,' + v + ',128)'; }, slide = len - bezel * .42;
    svgEl('feFlood', { 'flood-color': hue(128), result: axis + '0' }, el);
    [[255, -slide], [1, slide]].forEach(function (b, i) {
      svgEl('feFlood', { 'flood-color': hue(b[0]), result: axis + 'f' }, el);
      svgEl('feOffset', { 'in': axis + 'f', dx: x ? b[1] : 0, dy: x ? 0 : b[1], result: axis + (i + 1) }, el);
    });
    var m = svgEl('feMerge', { result: axis + 'm' }, el);
    [0, 1, 2].forEach(function (n) { svgEl('feMergeNode', { 'in': axis + n }, m); });
    svgEl('feGaussianBlur', { 'in': axis + 'm', stdDeviation: x ? bezel * .24 + ' 0' : '0 ' + bezel * .24, result: 'm' + axis }, el);
  }

  // Returns a filter; f.ready resolves once the map is decoded, so nothing flashes.
  function makeFilter(w, h, bezel, sd) {
    if (!defs) {
      var s = svgEl('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' }, document.body);
      defs = svgEl('defs', {}, s);
    }
    var url = webkit ? null : buildMap(w, h, bezel, sd), id = 'rime-lens-' + (++uid), el;
    if (webkit) {
      el = svgEl('filter', { id: id, x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' }, defs);
      bandMap(el, 'x', w, bezel); bandMap(el, 'y', h, bezel);
    } else {
      el = svgEl('filter', { id: id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs);
      svgEl('feImage', { href: url, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'm' }, el);
    }
    var f = { id: id, el: el, base: bezel * 1.9, users: 0, nodes: [] };
    var d = cfg.dispersion;
    var disp = function (k, result) {
      (webkit ? [['SourceGraphic', 'mx', result + 'x'], [result + 'x', 'my', result]] : [['SourceGraphic', 'm', result]]).forEach(function (p) {
        f.nodes.push([svgEl('feDisplacementMap', { 'in': p[0], in2: p[1], xChannelSelector: 'R', yChannelSelector: 'G', result: p[2] }, el), k]);
      });
    };
    if (d > 0) {
      ['1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0'].forEach(function (mx, i) {
        disp(1 + d * (1 - i), 'd' + i);
        svgEl('feColorMatrix', { 'in': 'd' + i, values: mx, result: 'c' + i }, el);
      });
      svgEl('feBlend', { 'in': 'c0', in2: 'c1', mode: 'screen', result: 'c01' }, el);
      svgEl('feBlend', { 'in': 'c01', in2: 'c2', mode: 'screen' }, el);
    } else disp(1, 'd');
    f.nodes.forEach(function (n) { n[0].setAttribute('scale', amount(f) * n[1]); });
    var img = new Image(); if (url) img.src = url;
    f.ready = url && img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    return f;
  }
  function release(state) {
    if (state.key && filters.has(state.key)) {
      var f = filters.get(state.key);
      if (--f.users <= 0) { f.el.remove(); filters.delete(state.key); }
    }
    state.key = null;
  }
  function canRefract() { return cfg.refraction > 0 && !lite && !solid.matches && (chromium || !!document.querySelector('[data-rime-scene]')); }

  /* ===== Bending in Firefox and Safari =====
     They can't filter what is behind an element, only the element's own content. So glass over a
     [data-rime-scene] gets a copy of that scene inside it, lined up exactly, and the lens bends the copy. */
  var mirrors = new Map();            // glass element -> { box, lens, hold, wrap, scene, filter }
  var INHERIT = ['color', 'colorScheme', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'textAlign', 'textTransform', 'textShadow', 'whiteSpace', 'direction'];
  function centre(el) {               // unscaled box, so a pressed or stretched lens stays aligned
    var b = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    return { x: b.left + b.width / 2 - w / 2, y: b.top + b.height / 2 - h / 2, w: w, h: h };
  }
  function sceneUnder(b) {
    var hit = null;
    qsa('[data-rime-scene]').forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (b.x >= r.left - 1 && b.y >= r.top - 1 && b.x + b.w <= r.right + 1 && b.y + b.h <= r.bottom + 1) hit = s;
    });
    return hit;
  }
  function copyScene(scene, el) {
    if (scene.querySelector('video, iframe') || scene.getElementsByTagName('*').length > 4000) return null;
    var over = !scene.contains(el) || el.classList.contains('rime-menu');
    el.setAttribute('data-rime-self', ''); var c = scene.cloneNode(true); el.removeAttribute('data-rime-self');
    qsa('script, .rime-mirror, [data-rime-self], ' + (over ? 'nothing' : '.rime-group__layer'), c).forEach(function (n) { n.remove(); });
    // Glass ignores other glass, except menus and floating bars, which lie on top of it.
    if (!over) qsa('.rime, .rime-group, .rime-edge', c).forEach(function (n) { n.style.setProperty('visibility', 'hidden', 'important'); });
    [c].concat(qsa('*', c)).forEach(function (n) {
      ['autofocus', 'data-rime-scene', 'data-rime-mirrored'].forEach(function (a) { n.removeAttribute(a); });
    });
    var from = scene.querySelectorAll('canvas'), to = c.querySelectorAll('canvas');
    if (from.length === to.length) Array.prototype.forEach.call(from, function (k, i) { try { to[i].getContext('2d').drawImage(k, 0, 0); } catch (e) {} });
    c.style.cssText += ';box-sizing:border-box;margin:0;position:relative;inset:auto;transform:none;max-width:none;max-height:none;min-width:0;min-height:0;width:' + scene.offsetWidth + 'px;height:' + scene.offsetHeight + 'px';
    return c;
  }
  // The copy lives in shadow DOM, so page scripts, ids and forms never meet it. To be styled the same it
  // gets the page's stylesheets and an empty shell of each ancestor (html, body, ...) for selectors to match.
  function seal(m, copy) {
    var sh = m.wrap.attachShadow({ mode: 'open' }), waits = [];
    qsa('link[rel~="stylesheet"], style').forEach(function (n) {
      var c = n.cloneNode(true);
      if (n.tagName === 'STYLE' && !n.textContent.trim() && n.sheet) c.textContent = Array.prototype.map.call(n.sheet.cssRules, function (r) { return r.cssText; }).join('\n');
      if (n.tagName === 'LINK') { if (n.disabled) return; waits.push(new Promise(function (ok) { c.onload = c.onerror = ok; })); }
      sh.appendChild(c);
    });
    if (document.adoptedStyleSheets && document.adoptedStyleSheets.length) sh.adoptedStyleSheets = Array.prototype.slice.call(document.adoptedStyleSheets);
    var fix = document.createElement('style');
    // any backdrop blur left in the copy would push WebKit onto a path that drops the lens
    fix.textContent = '*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;will-change:auto!important}[data-rime-shell]::before,[data-rime-shell]::after{display:none!important}';
    sh.appendChild(fix);
    var top = copy; m.shells = [];
    for (var p = m.scene.parentElement; p; p = p.parentElement) { var e = p.cloneNode(false); e.appendChild(top); m.shells.push([p, e]); top = e; }
    m.base = document.createElement('div'); m.base.appendChild(top); sh.appendChild(m.base);
    restyle(m);
    return Promise.all(waits);
  }
  function restyle(m) {
    var cs = getComputedStyle(root); INHERIT.forEach(function (p) { m.base.style[p] = cs[p]; });
    m.shells.forEach(function (s) {
      Array.prototype.forEach.call(s[0].attributes, function (a) { if (s[1].getAttribute(a.name) !== a.value) s[1].setAttribute(a.name, a.value); });
      Array.prototype.slice.call(s[1].attributes).forEach(function (a) { if (!s[0].hasAttribute(a.name)) s[1].removeAttribute(a.name); });
      s[1].setAttribute('data-rime-shell', ''); s[1].style.setProperty('display', 'contents', 'important');
    });
  }
  function unmirror(el) {
    var m = mirrors.get(el); if (!m) return;
    m.box.remove(); mirrors.delete(el); el.removeAttribute('data-rime-mirrored');
  }
  // want: filter to use. Kept in `wanted` so fixed glass can find a scene again after scrolling.
  var wanted = new Map();
  function mirror(el) {
    var f = wanted.get(el), m = mirrors.get(el);
    if (!f || !el.isConnected || !el.offsetWidth || el.closest('[data-rime-away]') || el.closest('dialog')) return unmirror(el);
    if (joined(el)) return pause(el);
    var b = centre(el), scene = sceneUnder(b);
    if (!scene) return unmirror(el);
    if (m && m.scene !== scene) { unmirror(el); m = null; }
    if (!m) {
      var copy = copyScene(scene, el); if (!copy) return;
      m = { scene: scene, box: document.createElement('div') };
      m.box.className = 'rime-mirror'; m.box.setAttribute('aria-hidden', 'true'); m.box.inert = true;
      m.box.innerHTML = '<div class="rime-mirror__lens"><div class="rime-mirror__view"><div class="rime-mirror__frost"><div class="rime-mirror__scene"></div></div></div></div>';
      m.lens = m.box.firstChild; m.view = m.lens.firstChild; m.wrap = m.view.firstChild.firstChild; mirrors.set(el, m);
      m.box.style.visibility = 'hidden'; el.appendChild(m.box);
      seal(m, copy).then(function () { if (mirrors.get(el) === m) { m.box.style.visibility = ''; if (!m.off) el.setAttribute('data-rime-mirrored', ''); } });
    }
    if (m.off) { m.off = false; m.box.style.display = ''; if (!m.box.style.visibility) el.setAttribute('data-rime-mirrored', ''); }
    if (m.f !== f) { m.f = f; m.lens.style.filter = 'url(#' + f.id + ') blur(.6px)'; }
    var r = scene.getBoundingClientRect(), x = (r.left - b.x).toFixed(1), y = (r.top - b.y).toFixed(1);
    if (m.x !== x || m.y !== y) { m.x = x; m.y = y; m.wrap.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  }
  function bend(el, f) {              // f: ready filter, or null for plain frost
    if (chromium) { if (f) el.style.setProperty('--rime-refract', 'url(#' + f.id + ') blur(.7px)'); else el.style.removeProperty('--rime-refract'); return; }
    if (f) { wanted.set(el, f); placeAll(); } else { wanted.delete(el); unmirror(el); }
  }
  // Realigning a bent copy on every frame is too slow. While glass moves over its scene it shows plain
  // frost, which the browser does by itself; the bend comes back once it rests.
  function pause(el) { var m = mirrors.get(el); if (m && !m.off) { m.off = true; m.box.style.display = 'none'; el.removeAttribute('data-rime-mirrored'); } }
  var restTimer;
  function placeAll() {
    if (chromium || !wanted.size) return;
    clearTimeout(restTimer);
    restTimer = setTimeout(function () {       // one at a time, and any new movement stops the queue
      var queue = Array.from(wanted.keys());
      (function next() {
        var t0 = performance.now(); while (queue.length && performance.now() - t0 < 5) mirror(queue.shift());
        if (queue.length) restTimer = setTimeout(next, 30);
      })();
    }, 260);
  }
  function scrolled() { if (chromium || !wanted.size) return; mirrors.forEach(function (m, el) { if (isPinned(el)) pause(el); }); placeAll(); }
  var sceneTimer, sceneWatch = !chromium && new MutationObserver(function (list) {
    if (!list.some(function (m) { var t = m.target.nodeType === 1 ? m.target : m.target.parentElement; return t && !t.closest('.rime, .rime-group, .rime-tabs, .rime-mirror'); })) return;
    clearTimeout(sceneTimer);
    sceneTimer = setTimeout(function () { mirrors.forEach(function (m, el) { unmirror(el); }); placeAll(); }, 120);
  });
  function watchScene(e) { if (sceneWatch) sceneWatch.observe(e, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'src', 'hidden'] }); }
  function restyleAll() { mirrors.forEach(restyle); }

  var glass = new Map();              // element -> { key, timer }
  var sizes = global.ResizeObserver && new ResizeObserver(function (list) {
    list.forEach(function (e) { refract(e.target); });
  });
  // Glass far off screen costs nothing: no blur, no copy. It wakes a little before it scrolls into view.
  var sight = global.IntersectionObserver && new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      e.target.toggleAttribute('data-rime-away', !e.isIntersecting && !!e.boundingClientRect.width);
      if (!chromium && !e.isIntersecting) unmirror(e.target);
    });
    placeAll();
  }, { rootMargin: '200px' });
  function refract(el) {
    var st = glass.get(el); if (!st) return;
    queueStack();
    clearTimeout(st.timer);
    var w = el.offsetWidth, h = el.offsetHeight;
    var off = !canRefract() || el.dataset.rimeRefract === 'off' || !w || !h;
    if (off) { bend(el, null); release(st); return; }
    var r = getComputedStyle(el).borderTopLeftRadius;
    r = Math.min(/%/.test(r) ? parseFloat(r) / 100 * w : parseFloat(r) || 0, w / 2, h / 2);
    var bezel = Math.max(6, Math.min(+el.dataset.rimeBezel || cfg.bezel, Math.min(w, h) / 2 * .85));
    var key = [w, h, Math.round(r), Math.round(bezel)].join();
    if (key === st.key) return;
    bend(el, null);
    st.timer = setTimeout(function () {                       // wait until resizing has stopped
      release(st);
      var f = filters.get(key);
      if (!f) { f = makeFilter(w, h, bezel, function (x, y) { return sdRect(x, y, w / 2, h / 2, w, h, r); }); filters.set(key, f); }
      f.users++; st.key = key;
      f.ready.then(function () { if (st.key === key) bend(el, f); });
    }, 70);
  }
  function refreshAll() {
    glass.forEach(function (st, el) { release(st); refract(el); });
    groups.forEach(function (g) { g.dirty(); });
  }

  /* ===== Never glass on glass: whatever lies underneath goes flat ===== */
  var pinned = new WeakMap(), stackQueued = false;
  function isPinned(el) {             // fixed or sticky, itself or through an ancestor
    if (!pinned.has(el)) { var p = el, hit = false; while (p && p !== root && !hit) { hit = /fixed|sticky/.test(getComputedStyle(p).position); p = p.parentElement; } pinned.set(el, hit); }
    return pinned.get(el);
  }
  function rank(el, g) {
    var pop = el.closest('[popover]');
    if (el.closest('dialog[open]') || (pop && pop.matches(':popover-open'))) return 3;
    if (isPinned(el)) return 2;
    var moved = false; if (g) g.shapes.forEach(function (s) { moved = moved || !!(s.ox || s.oy); });
    return moved ? 1 : 0;
  }
  function stack() {
    stackQueued = false;
    var all = [], flat = [];
    var add = function (el, box, g) { var b = box.getBoundingClientRect(); if (b.width && b.bottom > 0 && b.top < innerHeight) all.push({ el: el, b: b, r: rank(el, g) }); else el.removeAttribute('data-rime-flat'); };
    glass.forEach(function (st, el) { if (!groupOf(el)) add(el, el); });
    groups.forEach(function (g, el) { add(el, g.layer, g); });
    all.forEach(function (lo) {
      var slack = lo.el.hasAttribute('data-rime-flat') ? 5 : 0;         // no flicker on the boundary
      if (all.some(function (hi) {
        return hi.r > lo.r && !hi.el.contains(lo.el) && !lo.el.contains(hi.el) &&
          hi.b.left < lo.b.right + slack && hi.b.right > lo.b.left - slack && hi.b.top < lo.b.bottom + slack && hi.b.bottom > lo.b.top - slack;
      })) flat.push(lo.el);
      lo.el.toggleAttribute('data-rime-flat', flat.indexOf(lo.el) > -1);
    });
  }
  function queueStack() { if (!stackQueued) { stackQueued = true; requestAnimationFrame(stack); } }

  /* ===== Press: glass swells, stretches toward the finger and lights up under it ===== */
  var pressing = new WeakMap();
  function press(el, ev) {
    var p = pressing.get(el);
    if (!p) {
      p = { s: new Spring(0, 380, 19), x: new Spring(0, 300, 20), y: new Spring(0, 300, 20), g: new Spring(0, 200, 28) };
      p.tick = function (dt) {
        var on = [p.s, p.x, p.y, p.g].map(function (s) { return s.step(dt); }).some(Boolean);
        var w = el.offsetWidth || 1, h = el.offsetHeight || 1, grow = 7 * p.s.v;
        var sx = 1 + grow / w + Math.abs(p.x.v) / w - Math.abs(p.y.v) / w * .4;
        var sy = 1 + grow / h + Math.abs(p.y.v) / h - Math.abs(p.x.v) / h * .15;
        if (p.spot) { p.spot.style.opacity = clamp(p.g.v, 0, 1).toFixed(3); p.spot.style.transform = 'translate(' + p.gx + 'px,' + p.gy + 'px)'; }
        var g = groupOf(el), sh = g && g.shapes.get(el);
        if (sh) { sh.px = p.x.v; sh.py = p.y.v; sh.sx = sx; sh.sy = sy; g.wake(); }
        else {
          el.style.scale = (sx * p.scale[0]).toFixed(4) + ' ' + (sy * p.scale[1]).toFixed(4);
          el.style.translate = 'calc(' + p.at[0] + ' + ' + p.x.v.toFixed(2) + 'px) calc(' + p.at[1] + ' + ' + p.y.v.toFixed(2) + 'px)';
        }
        if (!on && !p.held) { if (p.glow) { p.glow.remove(); p.glow = p.spot = null; } el.style.willChange = ''; if (!sh) { el.style.scale = el.style.translate = ''; } return false; }
      };
      pressing.set(el, p);
    }
    if (!el.style.translate && !el.style.scale) {      // keep the page's own translate and scale, such as a centring -50%
      var cs = getComputedStyle(el), at = cs.translate === 'none' || !cs.translate ? [] : cs.translate.split(' '), sc = cs.scale === 'none' || !cs.scale ? [] : cs.scale.split(' ');
      p.at = [at[0] || '0px', at[1] || '0px']; p.scale = [+sc[0] || 1, +(sc[1] || sc[0]) || 1];
    }
    var box = el.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, drag = el.hasAttribute('data-rime-drag');
    var soft = function (d) { return Math.sign(d) * 14 * (1 - 1 / (Math.abs(d) / 90 + 1)); };
    var move = function (e) {
      if (!drag) { p.gx = e.clientX - box.left; p.gy = e.clientY - box.top; }
      if (!drag) { p.x.to = soft(e.clientX - x0); p.y.to = soft(e.clientY - y0); }
      run(p.tick);
    };
    var end = function () {
      p.held = false; p.s.to = p.x.to = p.y.to = p.g.to = 0; run(p.tick);
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    };
    if (!p.glow) {                    // a separate layer that only moves and fades, so the glass itself isn't repainted
      p.glow = document.createElement('span'); p.glow.className = 'rime-glow'; p.glow.setAttribute('aria-hidden', 'true');
      p.spot = document.createElement('i'); p.glow.appendChild(p.spot); el.appendChild(p.glow);
    }
    p.gx = ev.clientX - box.left; p.gy = ev.clientY - box.top; el.style.willChange = 'translate, scale';
    p.held = true; p.s.to = 1; p.g.to = 1; move(ev);
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.button || !e.target.closest) return;
    var el = e.target.closest('.rime-interactive');
    if (el && !el.disabled) press(el, e);
  }, { passive: true });

  // While any control is held, the pointer must not select text on the page
  document.addEventListener('pointerdown', function (e) {
    var t = e.target; if (e.button || !t.closest || t.closest('input:not([type="range"]):not([type="checkbox"]), textarea, [contenteditable]')) return;
    if (!t.closest('.rime-interactive, .rime-tabs, .rime-slider, .rime-switch, .rime-menu, [data-rime-drag], .rime-sheet__grabber')) return;
    root.setAttribute('data-rime-holding', '');
    var end = function () { root.removeAttribute('data-rime-holding'); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); removeEventListener('blur', end); };
    addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); addEventListener('blur', end);
  }, { capture: true, passive: true });
  document.addEventListener('selectstart', function (e) { if (root.hasAttribute('data-rime-holding')) e.preventDefault(); });

  /* ===== Tab bar / segmented control ===== */
  var tabsets = new Map();
  function Tabs(el) {
    var self = this;
    this.el = el; this.x = new Spring(0, 420, 32); this.w = new Spring(0, 420, 34);
    this.lens = document.createElement('div'); this.lens.className = 'rime-lens'; this.lens.setAttribute('aria-hidden', 'true');
    el.appendChild(this.lens);
    this.isBar = el.classList.contains('rime-tabbar');
    var items = this.items(), links = items.some(function (i) { return i.tagName === 'A'; });
    this.links = links;
    if (!links) {
      if (!el.hasAttribute('role')) el.setAttribute('role', this.isBar ? 'tablist' : 'radiogroup');
      items.forEach(function (i) { if (!i.type || i.type === 'submit') i.type = 'button'; if (!i.hasAttribute('role')) i.setAttribute('role', self.isBar ? 'tab' : 'radio'); });
    }
    var first = items.filter(function (i) { return i.matches('[data-selected],[aria-current]:not([aria-current="false"]),[aria-selected="true"],[aria-checked="true"]'); })[0] || items[0];
    this.select(first, { silent: true, jump: true });

    el.addEventListener('click', function (e) {
      var it = self.itemFrom(e.target); if (!it) return;
      if (self.swallow) { self.swallow = false; if (links) e.preventDefault(); return; }
      if (el.hasAttribute('data-min')) { el.removeAttribute('data-min'); }
      self.hush = true; self.settle();       // the scroll that follows is ours, not the visitor's
      self.select(it);
    });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('keydown', function (e) {
      var all = self.items(), i = all.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (i < 0 || (!d && e.key !== 'Home' && e.key !== 'End') || links) return;
      e.preventDefault();
      if (d && /Left|Right/.test(e.key) && getComputedStyle(el).direction === 'rtl') d = -d;
      var n = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + d + all.length) % all.length;
      all[n].focus(); self.select(all[n]);
    });
    el.addEventListener('pointerdown', function (e) {
      if (e.button || el.hasAttribute('data-min')) return;
      self.swallow = false;
      var x0 = e.clientX, dragging = false, hit;
      var at = function (ev) {
        var b = el.getBoundingClientRect(), x = (ev.clientX - b.left) * (el.offsetWidth / b.width), all = self.items();
        self.x.to = clamp(x - self.w.v / 2, 2, el.offsetWidth - self.w.v - 2);
        hit = all.reduce(function (a, i) { var d = Math.abs(i.offsetLeft + i.offsetWidth / 2 - x); return !a || d < a[1] ? [i, d] : a; }, null)[0];
        self.mark(hit); self.go();
      };
      var move = function (ev) {
        if (!dragging && Math.abs(ev.clientX - x0) > 6) { dragging = true; self.held = true; self.lift(true); }
        if (dragging) at(ev);
      };
      var end = function (ev) {
        removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        if (!dragging) return;
        self.held = false; 
        self.swallow = ev.type === 'pointerup' && el.contains(document.elementFromPoint(ev.clientX, ev.clientY));
        setTimeout(function () { self.swallow = false; }, 60);
        self.select(hit || self.current);
        if (links && hit && ev.type === 'pointerup' && hit.href) { self.swallow = false; hit.click(); }
      };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
    if (sizes) { this.ro = new ResizeObserver(function () { self.place(true); }); this.ro.observe(el); items.forEach(function (i) { self.ro.observe(i); }); }
    if (el.hasAttribute('data-rime-minimize')) {
      var y = scrollY;
      addEventListener('scroll', function () {
        if (self.hush) { y = scrollY; return; }
        var d = scrollY - y; if (Math.abs(d) < 12) return; y = scrollY;
        el.toggleAttribute('data-min', d > 0 && scrollY > 80);
      }, { passive: true });
    }
    // data-rime-spy: follow the page's sections, once scrolling has come to rest
    addEventListener('scroll', function () { self.settle(); }, { passive: true });
    this.tick = function (dt) {
      var a = self.x.step(dt), b = self.w.step(dt), v = clamp(Math.abs(self.x.s) / 5200, 0, .22);
      var wide = self.w.v.toFixed(1) + 'px'; if (wide !== self.wide) { self.wide = wide; self.lens.style.width = wide; }   // width means layout, so only when it changes
      self.lens.style.transform = 'translateX(' + self.x.v.toFixed(2) + 'px) scale(' + (1 + v) + ',' + (1 - v * .55) + ')';
      if (!a && !b) { if (!self.held) self.lift(false); return false; }
      if (!self.held && Math.abs(self.x.to - self.x.v) < 1.5 && Math.abs(self.x.s) < 60) self.lift(false);
    };
    this.go();
  }
  Tabs.prototype = {
    items: function () { return Array.prototype.filter.call(this.el.children, function (c) { return /^(A|BUTTON)$/.test(c.tagName); }); },
    itemFrom: function (t) { while (t && t.parentNode !== this.el) t = t.parentNode; return t && /^(A|BUTTON)$/.test(t.tagName) ? t : null; },
    go: function () { if (this.tick) run(this.tick); },
    settle: function () {
      var self = this; clearTimeout(this.rest);
      this.rest = setTimeout(function () {
        var ours = self.hush; self.hush = false;
        if (ours || self.held || !self.el.isConnected || !self.el.hasAttribute('data-rime-spy')) return;
        var best = null, end = scrollY + innerHeight >= root.scrollHeight - 4;
        self.items().forEach(function (i) {
          var s = i.hash && document.getElementById(decodeURIComponent(i.hash.slice(1)));
          if (s && (end || !best || s.getBoundingClientRect().top < innerHeight * .4)) best = i;
        });
        if (best && best !== self.current) self.select(best, { calm: true });
      }, 160);
    },
    lift: function (on) { if (on === this.lens.hasAttribute('data-active')) return; this.lens.toggleAttribute('data-active', on); },
    mark: function (it) { this.items().forEach(function (i) { i.toggleAttribute('data-selected', i === it); }); },
    place: function (jump) {
      if (!this.current || this.held) return;
      this.x.to = this.current.offsetLeft; this.w.to = this.current.offsetWidth;
      if (jump && !this.lens.hasAttribute('data-active')) { this.x.v = this.x.to; this.w.v = this.w.to; this.x.s = this.w.s = 0; }
      this.go();
    },
    select: function (it, o) {
      o = o || {}; if (!it) return;
      var changed = it !== this.current, links = this.links, bar = this.isBar; this.current = it; this.mark(it);
      this.items().forEach(function (i) {
        var on = i === it;
        if (links) { on ? i.setAttribute('aria-current', 'page') : i.removeAttribute('aria-current'); return; }
        i.setAttribute(i.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked', on); i.tabIndex = on ? 0 : -1;
        var panel = i.getAttribute('aria-controls'); panel = panel && document.getElementById(panel);
        if (panel) panel.hidden = !on;
      });
      if (!o.jump && !o.calm && changed && !calm.matches) this.lift(true);
      this.place(o.jump);
      if (changed && !o.silent) emit(this.el, 'change', { value: valueOf(it), item: it });
    }
  };
  function valueOf(i) { return i.dataset.value != null ? i.dataset.value : i.textContent.trim(); }

  /* ===== Merging groups: smooth union of rounded shapes, traced to one outline ===== */
  var groups = new Map();
  function joined(el) { var g = groupOf(el); return !!g && g.joined; }
  function groupOf(el) { return el.parentNode && groups.get(el.parentNode); }
  function Group(el) {
    var self = this; this.el = el; this.shapes = new Map();
    this.k = el.dataset.spacing != null ? Math.max(1, +el.dataset.spacing) : 26;
    var L = this.layer = document.createElement('div'); L.className = 'rime-group__layer'; L.setAttribute('aria-hidden', 'true');
    this.glass = document.createElement('div'); this.glass.className = 'rime-group__glass'; L.appendChild(this.glass);
    var id = 'rime-g' + (++uid), svg = svgEl('svg', {}, L), d = svgEl('defs', {}, svg);
    var gr = svgEl('linearGradient', { id: id + 'r', x1: 0, y1: 0, x2: 1, y2: 1, gradientUnits: 'objectBoundingBox' }, d);
    [['0', '--_hi'], ['.3', '--_lo'], ['.7', '--_lo'], ['1', '--_hi']].forEach(function (s) { svgEl('stop', { offset: s[0], style: 'stop-color:var(' + s[1] + ')' }, gr); });
    svgEl('path', {}, svgEl('clipPath', { id: id + 'c' }, d));
    // outer dark edge, inner shading, bright rim
    svgEl('path', { fill: 'none', 'stroke-width': 1, style: 'stroke:var(--_edge)' }, svg);
    // soft inner shading from stacked strokes: WebKit has no CSS blur inside SVG
    var inner = svgEl('g', { 'clip-path': 'url(#' + id + 'c)' }, svg);
    [14, 11, 8, 5.5, 3].forEach(function (w) { svgEl('path', { fill: 'none', 'stroke-width': w, 'stroke-opacity': .24, style: 'stroke:var(--_edge-in)' }, inner); });
    svgEl('path', { fill: 'none', 'stroke-width': 2.4, stroke: 'url(#' + id + 'r)', 'clip-path': 'url(#' + id + 'c)' }, svg);
    svg.classList.add('rime-group__glass'); svg.style.cssText = 'background:none;backdrop-filter:none;-webkit-backdrop-filter:none';
    this.paths = Array.prototype.slice.call(svg.querySelectorAll('path'));
    el.appendChild(L); el.setAttribute('data-rime-live', '');
    this.sync(true);
    this.tick = function (dt) { return self.step(dt); };
    if (sizes) {
      this.ro = new ResizeObserver(function () { self.sync(); self.wake(); });
      this.ro.observe(el); this.members().forEach(function (m) { self.ro.observe(m); });
    }
    el.addEventListener('pointerdown', function (e) {
      var m = e.target.closest && e.target.closest('[data-rime-drag]'); if (!m || e.button) return;
      var sh = self.shapes.get(m); if (!sh) return;
      var x0 = e.clientX - sh.ox, y0 = e.clientY - sh.oy, back = m.dataset.rimeDrag === 'return';
      self.held = true;
      var move = function (v) { sh.ox = v.clientX - x0; sh.oy = v.clientY - y0; sh.x.to = sh.lx + sh.ox; sh.y.to = sh.ly + sh.oy; self.wake(); };   // no measuring here
      var end = function () {
        self.held = false; self.wake();
        removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        if (back) { sh.ox = sh.oy = 0; self.sync(); self.wake(); }
      };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
    this.wake();
  }
  Group.prototype = {
    members: function () { return Array.prototype.filter.call(this.el.children, function (c) { return c.classList.contains('rime'); }); },
    wake: function () { clearTimeout(this.rest); if (!chromium) this.shapes.forEach(function (s, m) { pause(m); }); if (this.refracting) { bend(this.glass, null); this.refracting = false; } if (this.tick) run(this.tick); },
    dirty: function () { this.wake(); },
    sync: function (jump) {
      var self = this, seen = [], old = [];
      this.shapes.forEach(function (s, e) { if (!s.gone) old.push(s); });
      var near = function (cx, cy, list) { return list.reduce(function (a, s) { var d = Math.hypot(s.lx - cx, s.ly - cy); return !a || d < a[1] ? [s, d] : a; }, null); };
      this.members().forEach(function (m) {
        if (!m.offsetWidth) return;
        seen.push(m);
        var w = m.offsetWidth, h = m.offsetHeight, cx = m.offsetLeft + w / 2, cy = m.offsetTop + h / 2, s = self.shapes.get(m);
        var r = getComputedStyle(m).borderTopLeftRadius; r = /%/.test(r) ? parseFloat(r) / 100 * w : parseFloat(r) || 0;
        if (!s || s.gone) {
          var from = !jump && near(cx, cy, old);
          s = { x: new Spring(from ? from[0].x.v : cx, 230, 21), y: new Spring(from ? from[0].y.v : cy, 230, 21), w: new Spring(from ? h * .6 : w, 230, 22), h: new Spring(from ? h * .6 : h, 230, 22), a: new Spring(from ? 0 : 1, 160, 24), ox: 0, oy: 0, px: 0, py: 0, sx: 1, sy: 1 };
          self.shapes.set(m, s);
          if (self.ro) self.ro.observe(m);
        }
        s.gone = false; s.lx = cx; s.ly = cy; s.r = r; s.a.to = 1; s.w.to = w; s.h.to = h;
        s.x.to = cx + s.ox; s.y.to = cy + s.oy;
      });
      this.shapes.forEach(function (s, m) {
        if (seen.indexOf(m) > -1 || s.gone) return;
        var stay = []; seen.forEach(function (x) { stay.push(self.shapes.get(x)); });
        var to = near(s.lx, s.ly, stay); s.gone = true; s.a.to = 0;
        if (to) { s.x.to = to[0].x.to; s.y.to = to[0].y.to; } s.w.to = s.h.to = 8; s.ox = s.oy = 0;
      });
    },
    step: function (dt) {
      var self = this, busy = false, k = this.k, list = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      if (!this.el.isConnected) return false;
      this.shapes.forEach(function (s, m) {
        var on = [s.x, s.y, s.w, s.h, s.a].map(function (q) { return q.step(dt); }).some(Boolean);
        if (s.gone && !on) { self.shapes.delete(m); m.style.translate = m.style.scale = m.style.opacity = ''; return; }
        busy = busy || on;
        var w = Math.max(4, s.w.v * s.sx), h = Math.max(4, s.h.v * s.sy), cx = s.x.v + s.px, cy = s.y.v + s.py;
        list.push([cx, cy, w, h, Math.min(s.r, w / 2, h / 2)]);
        x0 = Math.min(x0, cx - w / 2); y0 = Math.min(y0, cy - h / 2); x1 = Math.max(x1, cx + w / 2); y1 = Math.max(y1, cy + h / 2);
        if (!s.gone) {
          m.style.translate = (cx - s.lx).toFixed(2) + 'px ' + (cy - s.ly).toFixed(2) + 'px';
          m.style.scale = s.sx.toFixed(4) + ' ' + s.sy.toFixed(4); m.style.opacity = s.a.v > .995 ? '' : clamp(s.a.v, 0, 1);
        }
      });
      if (!list.length) { this.layer.style.display = 'none'; return false; }
      this.layer.style.display = '';
      // Shapes too far apart to touch are ordinary glass and just get moved. Only close ones need the traced outline.
      var near = false, i, j;
      for (i = 0; i < list.length; i++) for (j = 0; j < i; j++) {
        var A = list[i], B = list[j], gx = Math.max(0, Math.abs(A[0] - B[0]) - (A[2] + B[2]) / 2), gy = Math.max(0, Math.abs(A[1] - B[1]) - (A[3] + B[3]) / 2);
        if (gx * gx + gy * gy < k * k) near = true;
      }
      if (near !== this.joined) { this.joined = near; this.el.toggleAttribute('data-rime-joined', near); }
      // the layer grows in coarse steps, so most frames don't resize it
      var pad = k / 4 + 5, q = 32; x0 = Math.floor((x0 - pad) / q) * q; y0 = Math.floor((y0 - pad) / q) * q; var W = Math.ceil((x1 + pad - x0) / q) * q, H = Math.ceil((y1 + pad - y0) / q) * q;
      var sd = function (x, y) {
        var d = 1e9;
        for (var i = 0; i < list.length; i++) {
          var s = list[i], e = sdRect(x + x0, y + y0, s[0], s[1], s[2], s[3], s[4]);
          var t = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - t * t * k * .25;   // smooth minimum
        }
        return d;
      };
      var st = this.layer.style, still = !busy && !this.held, box = [x0, y0, W, H].join();
      if (still === !!this.moving) { this.moving = !still; this.el.toggleAttribute('data-rime-moving', !still); }
      if (box !== this.box) { this.box = box; st.left = x0 + 'px'; st.top = y0 + 'px'; st.width = W + 'px'; st.height = H + 'px'; }
      if (near) {
        var path = contour(W, H, sd, W * H > 400000 ? 8 : still ? 4 : 6);
        this.glass.style.clipPath = 'path("' + path + '")';
        this.paths.forEach(function (p) { p.setAttribute('d', path); });
      }
      queueStack();
      if (busy) return;
      clearTimeout(this.rest);
      if (!this.held) this.rest = setTimeout(function () { self.settled(W, H, sd, list); }, 140);
      return false;
    },
    settled: function (W, H, sd, list) {          // at rest: now the lens can be worked out
      var self = this;
      if (!this.joined) { if (!chromium) this.shapes.forEach(function (s, m) { mirror(m); }); return; }
      if (canRefract() && !webkit && !this.refracting) {     // bands can't follow a merged outline
        this.refracting = true;
        if (this.f) this.f.el.remove(), filters.delete(this.f.id);
        var f = this.f = makeFilter(W, H, Math.min(cfg.bezel, Math.min.apply(0, list.map(function (s) { return Math.min(s[2], s[3]); })) * .42), sd);
        filters.set(f.id, f);
        f.ready.then(function () { if (self.refracting && self.f === f) bend(self.glass, f); });
      }
    }
  };
  // Marching squares, then the crossing points are joined into smooth closed curves.
  function contour(W, H, sd, g) {
    var nx = Math.ceil(W / g) + 1, ny = Math.ceil(H / g) + 1, F = new Float32Array(nx * ny), x, y;
    for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) F[y * nx + x] = sd(x * g, y * g) || 1e-6;
    var next = new Map(), pt = new Map();
    var edge = function (a, b) {          // a, b: grid indexes
      var key = a < b ? a * 2 + (b - a === 1 ? 0 : 1) : b * 2 + (a - b === 1 ? 0 : 1);
      if (!pt.has(key)) {
        var t = F[a] / (F[a] - F[b]), ax = a % nx, ay = (a / nx) | 0, bx = b % nx, by = (b / nx) | 0;
        pt.set(key, [(ax + (bx - ax) * t) * g, (ay + (by - ay) * t) * g]);
      }
      return key;
    };
    for (y = 0; y < ny - 1; y++) for (x = 0; x < nx - 1; x++) {
      var a = y * nx + x, c = [a, a + 1, a + nx + 1, a + nx], outE = [], inE = [];
      for (var i = 0; i < 4; i++) {
        var p = c[i], q = c[(i + 1) % 4], pi = F[p] < 0, qi = F[q] < 0;
        if (pi && !qi) outE.push([edge(p, q), i]); else if (!pi && qi) inE.push([edge(p, q), i]);
      }
      outE.forEach(function (o) {
        var best = inE.length > 1 ? inE.filter(function (n) { return (n[1] + 1) % 4 === o[1]; })[0] : inE[0];
        next.set(o[0], (best || inE[0])[0]);
      });
    }
    var s = '';
    while (next.size) {
      var start = next.keys().next().value, cur = start, poly = [];
      while (next.has(cur)) { poly.push(pt.get(cur)); var n = next.get(cur); next.delete(cur); cur = n; }
      if (poly.length < 3) continue;
      var mid = function (a, b) { return ((a[0] + b[0]) / 2).toFixed(1) + ' ' + ((a[1] + b[1]) / 2).toFixed(1); };
      s += 'M' + mid(poly[poly.length - 1], poly[0]);
      for (var j = 0; j < poly.length; j++) s += 'Q' + poly[j][0].toFixed(1) + ' ' + poly[j][1].toFixed(1) + ' ' + mid(poly[j], poly[(j + 1) % poly.length]);
      s += 'Z';
    }
    return s || 'M0 0Z';
  }

  /* ===== Menus: grow out of the button that opened them ===== */
  var SPRING = 'cubic-bezier(.25,1.25,.45,1)';
  function openMenu(btn, menu) {
    if (menu._open) return closeMenu(menu);
    menu._open = btn; menu.setAttribute('role', 'menu'); menu.setAttribute('popover', 'manual');
    qsa('.rime-menu__item', menu).forEach(function (i) { i.setAttribute('role', 'menuitem'); i.tabIndex = -1; });
    if (menu.showPopover) menu.showPopover(); else menu.style.display = 'block';
    var b = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight, vw = root.clientWidth, vh = innerHeight;
    var right = b.left + w > vw - 8, up = b.bottom + h > vh - 8 && b.top > vh / 2;
    var left = clamp(right ? b.right - w : b.left, 8, Math.max(8, vw - w - 8)), top = clamp(up ? b.bottom - h : b.top, 8, Math.max(8, vh - h - 8));
    menu.style.left = left + 'px'; menu.style.top = top + 'px';
    menu._from = { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', borderRadius: Math.min(b.height, b.width) / 2 + 'px', minWidth: 0, padding: 0, boxSizing: 'border-box' };
    menu._to = { left: left + 'px', top: top + 'px', width: w + 'px', height: h + 'px', borderRadius: getComputedStyle(menu).borderRadius, minWidth: 0, padding: getComputedStyle(menu).padding, boxSizing: 'border-box' };
    btn.setAttribute('aria-expanded', 'true');
    morph(menu, menu._from, menu._to, 420); btn.style.visibility = 'hidden';
    var first = menu.querySelector('.rime-menu__item'); if (first) first.focus({ preventScroll: true });
  }
  function morph(menu, from, to, ms, closing) {
    var kids = Array.prototype.slice.call(menu.children);
    if (calm.matches || !menu.animate) return Promise.resolve();
    kids.forEach(function (k) { k.animate(closing ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, filter: 'blur(6px)' }, { opacity: 0, filter: 'blur(6px)', offset: .15 }, { opacity: 1, filter: 'blur(0)' }], { duration: closing ? ms * .5 : ms * .8, fill: closing ? 'forwards' : 'none', easing: 'ease-out' }); });
    menu.style.overflow = 'clip'; menu.style.overflowClipMargin = '40px';
    return menu.animate([from, to], { duration: ms, easing: closing ? 'cubic-bezier(.4,0,.3,1)' : SPRING }).finished.catch(function () {}).then(function () { menu.style.overflow = ''; });
  }
  function closeMenu(menu, refocus) {
    var btn = menu._open; if (!btn) return; menu._open = null;
    morph(menu, menu._to, menu._from, 240, true).then(function () {
      if (menu.hidePopover) menu.hidePopover(); else menu.style.display = '';
      menu.getAnimations && Array.prototype.forEach.call(menu.children, function (k) { k.getAnimations().forEach(function (a) { a.cancel(); }); });
      btn.style.visibility = ''; btn.setAttribute('aria-expanded', 'false'); if (refocus !== false) btn.focus({ preventScroll: true });
    });
  }
  function openMenus() { return qsa('.rime-menu').filter(function (m) { return m._open; }); }

  /* ===== Sheets and alerts ===== */
  function detents(d) { return (d.dataset.detents || 'medium').split(/\s+/); }
  function sheetTo(d, name) {
    d.dataset.detent = name;
    d.style.setProperty('--rime-sheet-h', name === 'large' ? 'calc(100dvh - 28px)' : name === 'medium' ? '50dvh' : name);
  }
  function openDialog(d) {
    if (d.open) return;
    if (d.classList.contains('rime-sheet')) {
      if (!d.querySelector('.rime-sheet__grabber')) { var g = document.createElement('div'); g.className = 'rime-sheet__grabber'; d.prepend(g); }
      if (!d._sheet) { d._sheet = true; sheetDrag(d); }
      sheetTo(d, detents(d)[0]);
    }
    d.showModal();
    if (d.animate && !calm.matches) d.animate(d.classList.contains('rime-sheet') ? [{ translate: '0 110%' }, { translate: '0 0' }] : [{ scale: 1.18 }, { scale: 1 }], { duration: 440, easing: 'cubic-bezier(.2,1.1,.35,1)' });
    if (!d._bg) { d._bg = true;
      d.addEventListener('cancel', function (e) { e.preventDefault(); closeDialog(d, ''); });
      d.addEventListener('pointerdown', function (e) { if (e.target !== d || !d.classList.contains('rime-sheet')) return; var b = d.getBoundingClientRect(); if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right || e.clientY > b.bottom) closeDialog(d, ''); }); }
  }
  function closeDialog(d, value) {
    if (!d.open || d._closing) return; d._closing = true;
    var done = function () { d._closing = false; d.style.translate = ''; d.close(value); };
    if (!d.animate || calm.matches) return done();
    var y = d.style.translate || '0 0';
    d.animate(d.classList.contains('rime-sheet') ? [{ translate: y }, { translate: '0 110%' }] : [{ scale: 1 }, { scale: .92 }], { duration: d.classList.contains('rime-sheet') ? 260 : 110, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' }).finished.then(function (a) { done(); a.cancel(); }, done);
  }
  function sheetDrag(d) {
    d.querySelector('.rime-sheet__grabber').addEventListener('pointerdown', function (e) {
      var y0 = e.clientY, h0 = d.offsetHeight, dy = 0, t0 = performance.now(), many = detents(d).length > 1; e.preventDefault();
      var move = function (v) {
        dy = v.clientY - y0;
        if (dy < 0) { d.style.translate = ''; d.style.setProperty('--rime-sheet-h', Math.min(innerHeight - 28, h0 - dy * (many ? 1 : .15)) + 'px'); }
        else { d.style.setProperty('--rime-sheet-h', h0 + 'px'); d.style.translate = '0 ' + dy + 'px'; }
      };
      var end = function () {
        removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        var v = dy / Math.max(1, performance.now() - t0), list = detents(d), i = list.indexOf(d.dataset.detent), from = d.offsetHeight, ty = Math.max(0, dy);
        if (dy < 0 && (dy < -60 || v < -.4)) i = Math.min(list.length - 1, i + 1);
        else if (dy > 0 && (dy > 90 || v > .5)) i--;
        if (i < 0) return closeDialog(d, '');
        d.style.translate = ''; sheetTo(d, list[i]);
        if (d.animate && !calm.matches) d.animate([{ height: from + 'px', translate: '0 ' + ty + 'px' }, { height: d.offsetHeight + 'px', translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2,1.1,.35,1)' });
      };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
  }
  function alertBox(o) {
    if (typeof o === 'string') o = { title: o };
    var d = document.createElement('dialog'), row = document.createElement('div'), h = document.createElement('h2'), id = 'rime-a' + (++uid);
    d.className = 'rime rime-alert'; h.id = id; h.textContent = o.title || ''; d.setAttribute('aria-labelledby', id); d.setAttribute('role', 'alertdialog'); d.appendChild(h);
    if (o.message) { var p = document.createElement('p'); p.textContent = o.message; d.appendChild(p); }
    row.className = 'rime-alert__actions'; d.appendChild(row);
    (o.actions || [{ label: 'OK', value: 'ok', primary: true }]).forEach(function (a) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = a.label;
      b.className = 'rime-button rime-interactive ' + (a.primary ? 'rime-button--solid' : 'rime-button--quiet') + (a.danger ? ' rime-button--danger' : '');
      b.onclick = function () { closeDialog(d, a.value != null ? a.value : a.label); };
      row.appendChild(b);
    });
    document.body.appendChild(d); openDialog(d);
    return new Promise(function (ok) { d.addEventListener('close', function () { var v = d.returnValue; d.remove(); ok(v || null); }); });
  }
  function toast(text, ms) {
    var t = document.createElement('div'); t.className = 'rime rime-toast'; t.setAttribute('role', 'status'); t.setAttribute('popover', 'manual'); t.textContent = text;
    document.body.appendChild(t); if (t.showPopover) t.showPopover();
    if (t.animate && !calm.matches) t.animate([{ translate: '0 -90px', scale: .7 }, { translate: '0 0', scale: 1 }], { duration: 480, easing: SPRING });
    setTimeout(function () {
      var end = function () { t.remove(); };
      if (t.animate && !calm.matches) t.animate([{ translate: '0 0' }, { translate: '0 -120px' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished.then(end, end); else end();
    }, ms || 2600);
  }

  /* ===== Adaptive glass: turns light or dark to suit what is behind it ===== */
  var lumaCache = new WeakMap(), adaptQueued = false;
  function luma(r, g, b) { return (.2126 * r + .7152 * g + .0722 * b) / 255; }
  function imgLuma(img) {
    if (lumaCache.has(img)) return lumaCache.get(img);
    var v = null;
    try { var c = document.createElement('canvas'); c.width = c.height = 4; var g = c.getContext('2d'); g.drawImage(img, 0, 0, 4, 4); var p = g.getImageData(0, 0, 4, 4).data; v = 0; for (var i = 0; i < 64; i += 4) v += luma(p[i], p[i + 1], p[i + 2]) / 16; } catch (e) { v = null; }
    if (img.complete) lumaCache.set(img, v); return v;
  }
  function behind(el, x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      var n = stack[i]; if (el.contains(n) || n.closest('.rime')) continue;
      var hint = n.closest('[data-rime-backdrop]');
      if (hint) { var hv = hint.dataset.rimeBackdrop; if (hv === 'light' || hv === 'dark') return hv === 'dark' ? 0 : 1; }
      if (n.tagName === 'IMG' && n.complete) { var l = imgLuma(n); if (l != null) return l; }
      var c = getComputedStyle(n).backgroundColor.match(/[\d.]+/g);
      if (c && c.length >= 3 && (c.length < 4 || +c[3] > .5) && /^rgb/.test(getComputedStyle(n).backgroundColor)) return luma(+c[0], +c[1], +c[2]);
    }
    return getComputedStyle(root).colorScheme === 'dark' || (getComputedStyle(root).colorScheme !== 'light' && mq('(prefers-color-scheme: dark)').matches) ? 0 : 1;
  }
  function adapt() {
    adaptQueued = false;
    qsa('[data-rime-adaptive]').forEach(function (el) {
      var b = el.getBoundingClientRect(), n = 0, sum = 0; if (!b.width) return;
      [.15, .5, .85].forEach(function (f) { var x = b.left + b.width * f, y = b.top + b.height / 2; if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) { sum += behind(el, x, y); n++; } });
      if (!n) return; var v = sum / n, now = el.dataset.rimeOn;
      if (!now || (now === 'light' && v < .4) || (now === 'dark' && v > .55)) el.dataset.rimeOn = v < .5 ? 'dark' : 'light';
    });
  }
  function queueAdapt() { if (!adaptQueued) { adaptQueued = true; setTimeout(adapt, 90); } }

  /* ===== Settings ===== */
  var current = {};
  // Who picks the iOS 26 / 27 style?
  //   <html data-rime-version="26">                           the site: fixed, toggles disappear
  //   <html data-rime-version="26" data-rime-version-choice>  the visitor: 26 is only the default
  //   no attribute                                            the visitor: 27 is the default
  var fixed = /^2[67]$/.test(root.getAttribute('data-rime-version') || '') && !root.hasAttribute('data-rime-version-choice');
  function set(o, opts) {
    o = Object.assign({}, o); opts = opts || {};
    if (o.version != null) {
      o.version = String(o.version);
      if (!/^2[67]$/.test(o.version)) { console.warn('Rime: version must be "26" or "27"'); delete o.version; }
      else if (opts.force) fixed = true;
      else if (fixed) delete o.version;
    }
    root.toggleAttribute('data-rime-version-fixed', fixed);
    for (var k in o) if (k !== 'version' || !opts.force) current[k] = o[k];   // current is what gets saved
    if (o.theme) root.setAttribute('data-rime-theme', o.theme);
    if (o.version) root.setAttribute('data-rime-version', o.version);
    if (o.level != null) root.style.setProperty('--rime-level', clamp(+o.level, 0, 1));
    if (o.frost != null) root.style.setProperty('--rime-frost', typeof o.frost === 'number' ? o.frost + 'px' : o.frost);
    if (o.accent) root.style.setProperty('--rime-accent', o.accent);
    if (o.quality) { quality = o.quality; setLite(quality === 'light' || (quality === 'auto' && (touch || lite))); }
    var was = [cfg.refraction, cfg.dispersion, cfg.bezel].join();
    ['refraction', 'dispersion', 'bezel'].forEach(function (k) { if (o[k] != null) cfg[k] = +o[k]; });
    if (ready) { if (was !== [cfg.refraction, cfg.dispersion, cfg.bezel].join()) refreshAll(); else rescale(); bindSync(); queueAdapt(); }
    if (opts.save) try { localStorage.setItem(STORE, JSON.stringify(current)); } catch (e) {}
    emit(root, 'settings', get());
  }
  function get() { return { theme: root.getAttribute('data-rime-theme') || 'auto', version: root.getAttribute('data-rime-version') || '27', level: level(), quality: quality, lite: lite, refraction: lite ? 0 : cfg.refraction, dispersion: cfg.dispersion, bezel: cfg.bezel, versionFixed: fixed }; }
  function fillSlider(i) { var a = +i.min || 0, b = i.max === '' ? 100 : +i.max; i.style.setProperty('--rime-value', (i.value - a) / (b - a) * 100); }
  function buildToggle(el) {           // <div data-rime-version-toggle></div>
    if (el.children.length) return;
    el.classList.add('rime-tabs'); el.dataset.rimeBind = 'version';
    if (!el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) el.setAttribute('aria-label', 'Glass style');
    ['26', '27'].forEach(function (v) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.value = v; b.textContent = 'iOS ' + v;
      if (v === get().version) b.setAttribute('data-selected', '');
      el.appendChild(b);
    });
  }
  // Touch on sliders. Browsers differ: iPhones only react when the thumb itself is hit, and a slanted swipe
  // can turn into scrolling, and Firefox puts the slider back to where it began if a touch is interrupted. So the finger is followed here instead, from anywhere on the slider.
  var setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;     // also seen by React
  function touchSlider(el) {
    if (el._rimeTouch) return; el._rimeTouch = true;
    el.addEventListener('touchstart', function (e) { if (!el.disabled && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || el.disabled || !e.isPrimary) return;
      var b = el.getBoundingClientRect(), thumb = 39 * b.width / el.offsetWidth, run = b.width - thumb, rtl = getComputedStyle(el).direction === 'rtl';
      var min = el.min === '' ? 0 : +el.min, max = el.max === '' ? 100 : +el.max, start = el.value, id = e.pointerId;
      var at = function (x) { var p = (x - b.left - thumb / 2) / run; return clamp(rtl ? 1 - p : p, 0, 1); };
      var now = (el.value - min) / (max - min), off = Math.abs(at(e.clientX) - now) * run < thumb * .8 ? now - at(e.clientX) : 0;     // grabbed by the thumb: no jump
      var ours = el.value;
      var move = function (v) {
        if (v.pointerId !== id) return;
        var old = el.value; setValue.call(el, min + clamp(at(v.clientX) + off, 0, 1) * (max - min)); ours = el.value;
        if (el.value !== old) el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      var end = function (v) {
        if (v.pointerId !== id) return;
        el.removeAttribute('data-held'); removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        if (el.value !== start) el.dispatchEvent(new Event('change', { bubbles: true }));
        setTimeout(function () { if (el.value !== ours) { setValue.call(el, ours); el.dispatchEvent(new Event('input', { bubbles: true })); } }, 0);     // undo a late jump back
      };
      el.setAttribute('data-held', ''); addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
      move(e);
    });
  }
  function bindSync() {               // controls carrying data-rime-bind mirror the setting
    var s = get();
    qsa('[data-rime-bind]').forEach(function (el) {
      var k = el.dataset.rimeBind, t = tabsets.get(el);
      if (t) { var it = t.items().filter(function (i) { return valueOf(i) === String(s[k]); })[0]; if (it && it !== t.current) t.select(it, { silent: true }); }
      else if (el.type === 'range') { var v = Math.round(s[k] * (+el.max || 1) * 1000) / 1000; if (+el.value !== v) el.value = v; fillSlider(el); }
      else if (el.type === 'checkbox') el.checked = !!s[k];
    });
  }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t.matches) return;
    if (t.matches('.rime-slider')) fillSlider(t);
    var k = t.dataset.rimeBind; if (!k) return;
    var o = {}; o[k] = t.type === 'checkbox' ? +t.checked : t.value / (+t.max || 1);
    if (k === 'refraction' && touch) o = o[k] ? { quality: 'full', refraction: 1 } : { quality: 'auto', refraction: 1 };     // on phones the switch means full or automatic
    set(o, { save: true });
  });
  document.addEventListener('rime:change', function (e) { var k = e.target.dataset.rimeBind; if (k) { var o = {}; o[k] = e.detail.value; set(o, { save: true }); } });

  /* ===== Declarative triggers ===== */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var m = t.closest('[data-rime-menu]'), o = t.closest('[data-rime-open]'), c = t.closest('[data-rime-close]'), x = t.closest('[data-rime-toggle]');
    if (m) { var menu = document.querySelector(m.dataset.rimeMenu); if (menu) openMenu(m, menu); return; }
    var inMenu = t.closest('.rime-menu__item');
    openMenus().forEach(function (q) { if (!q.contains(t) || inMenu) closeMenu(q, !!inMenu); });
    if (inMenu) emit(inMenu, 'select', { value: valueOf(inMenu) });
    if (o) { var d = document.querySelector(o.dataset.rimeOpen); if (d) openDialog(d); }
    if (c) { var dl = c.closest('dialog'); if (dl) closeDialog(dl, c.value || ''); }
    if (x) toggle(document.querySelector(x.dataset.rimeToggle) || x.parentNode, x);
  });
  document.addEventListener('keydown', function (e) {
    var m = openMenus()[0]; if (!m) return;
    var all = qsa('.rime-menu__item', m), i = all.indexOf(document.activeElement);
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(m); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); }
  });
  function toggle(group, btn) {       // shows or hides members marked data-rime-extra
    var on = false;
    morphGroup(group, function () { qsa('[data-rime-extra]', group).forEach(function (x) { x.hidden = !x.hidden; on = !x.hidden; }); });
    if (btn) btn.setAttribute('aria-expanded', on); emit(group, 'toggle', { open: on });
  }
  function morphGroup(el, fn) { fn(); var g = groups.get(el); if (g) { g.sync(); g.wake(); } }

  /* ===== Start-up and dynamic content ===== */
  var ready = false;
  function track(el) { if (!glass.has(el)) { glass.set(el, {}); if (sight) sight.observe(el); if (sizes) sizes.observe(el); else refract(el); } }
  function scan(n) {
    if (n.closest && n.closest('.rime-mirror')) return;
    var each = function (sel, fn) { [n].concat(qsa(sel, n)).forEach(function (e) { if (e.matches && e.matches(sel) && !e.closest('.rime-mirror')) fn(e); }); };
    each('[data-rime-scene]', watchScene);
    each('[data-rime-version-toggle]', buildToggle);
    each('.rime-group', function (e) { if (!groups.has(e)) { groups.set(e, new Group(e)); if (sight) sight.observe(e); } });
    each('.rime', track);
    each('.rime-tabs', function (e) { if (!tabsets.has(e)) tabsets.set(e, new Tabs(e)); });
    each('.rime-slider', function (e) { fillSlider(e); touchSlider(e); });
    each('[data-rime-menu]', function (e) { e.setAttribute('aria-haspopup', 'menu'); e.setAttribute('aria-expanded', 'false'); });
    each('.rime-menu:not([popover])', function (e) { e.setAttribute('popover', 'manual'); });
    each('[data-rime-toggle]', function (e) { if (!e.hasAttribute('aria-expanded')) e.setAttribute('aria-expanded', 'false'); });
  }
  function unscan(n) {
    if (n.isConnected) return;
    [n].concat(qsa('*', n)).forEach(function (e) {
      var st = glass.get(e); if (st) { clearTimeout(st.timer); bend(e, null); release(st); if (sizes) sizes.unobserve(e); if (sight) sight.unobserve(e); glass.delete(e); }
      var g = groups.get(e); if (g) { if (g.f) { g.f.el.remove(); filters.delete(g.f.id); } bend(g.glass, null); if (g.ro) g.ro.disconnect(); g.layer.remove(); groups.delete(e); }
      var t = tabsets.get(e); if (t) { if (t.ro) t.ro.disconnect(); t.lens.remove(); tabsets.delete(e); }
    });
  }
  function start() {
    if (ready) return; ready = true;
    root.setAttribute('data-rime-ready', ''); root.toggleAttribute('data-rime-refracts', chromium); root.toggleAttribute('data-rime-lite', lite);
    scan(document.body); bindSync(); adapt();
    new MutationObserver(function (list) {
      var kids = false;
      list.forEach(function (m) {
        if (m.target.closest('.rime-mirror')) return;
        m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && n.namespaceURI !== NS && !n.classList.contains('rime-mirror')) { scan(n); kids = true; } });
        m.removedNodes.forEach(function (n) { if (n.nodeType === 1 && n.namespaceURI !== NS && !n.classList.contains('rime-mirror')) { unscan(n); kids = true; } });
        var g = groups.get(m.target); if (g) { g.sync(); g.wake(); }
      });
      if (kids) { queueAdapt(); queueStack(); }
    }).observe(document.body, { childList: true, subtree: true });
    addEventListener('scroll', queueAdapt, { passive: true, capture: true }); addEventListener('resize', queueAdapt);
    addEventListener('scroll', queueStack, { passive: true, capture: true });
    addEventListener('resize', function () { pinned = new WeakMap(); queueStack(); }); queueStack(); addEventListener('load', queueAdapt);
    if (!chromium) {
      addEventListener('scroll', scrolled, { passive: true, capture: true }); addEventListener('resize', placeAll);
      new MutationObserver(function () { requestAnimationFrame(restyleAll); }).observe(root, { attributes: true, attributeFilter: ['class', 'style', 'data-rime-theme', 'data-rime-version', 'data-theme'] });
      if (mq('(prefers-color-scheme: dark)').addEventListener) mq('(prefers-color-scheme: dark)').addEventListener('change', restyleAll);
      if (global.ResizeObserver) { var sr = new ResizeObserver(function () { mirrors.forEach(function (m, el) { unmirror(el); }); placeAll(); }); qsa('[data-rime-scene]').forEach(function (e) { sr.observe(e); }); }
    }
    if (solid.addEventListener) solid.addEventListener('change', refreshAll);
    emit(root, 'ready');
  }
  try { var saved = JSON.parse(localStorage.getItem(STORE)); if (saved) { set(saved); if (saved.version) current.version = saved.version; } } catch (e) {}
  root.toggleAttribute('data-rime-version-fixed', fixed);

  global.Rime = {
    version: '1.5.3', refracts: chromium, set: set, get: get,
    reset: function () { try { localStorage.removeItem(STORE); } catch (e) {} },
    refresh: function (el) { scan(el || document.body); refreshAll(); },
    open: function (el) { openDialog(typeof el === 'string' ? document.querySelector(el) : el); },
    close: function (el, v) { closeDialog(typeof el === 'string' ? document.querySelector(el) : el, v || ''); },
    alert: alertBox, toast: toast, morph: morphGroup, toggle: toggle,
    select: function (tabs, value) { var t = tabsets.get(typeof tabs === 'string' ? document.querySelector(tabs) : tabs); if (t) t.select(t.items().filter(function (i) { return valueOf(i) === String(value); })[0]); },
    // Highlights follow the pointer, or the tilt of a phone where the browser allows it
    trackLight: function () {
      addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') root.style.setProperty('--rime-light-angle', (110 + e.clientX / innerWidth * 70).toFixed(1) + 'deg'); }, { passive: true });
      var tilt = function () { addEventListener('deviceorientation', function (e) { if (e.gamma != null) root.style.setProperty('--rime-light-angle', (145 + clamp(e.gamma, -45, 45)).toFixed(1) + 'deg'); }); };
      var D = global.DeviceOrientationEvent;
      if (D && D.requestPermission) return D.requestPermission().then(function (s) { if (s === 'granted') tilt(); return s; });
      tilt(); return Promise.resolve('granted');
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
