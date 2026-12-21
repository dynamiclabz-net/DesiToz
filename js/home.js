/* Desitoz — home page: hero explosion, flavour selector, playground, mascot, why, spotlight, reactions, CTA */
(function () {
  var D = window.DT_DATA, F = D.flavours, N = F.length;
  var reduce = DT.reduce, $ = DT.$, $$ = DT.$$, rand = DT.rand, pick = DT.pick, ING = DT.ing;
  var hasGsap = typeof gsap !== 'undefined' && window.ScrollTrigger;
  var mobile = function () { return window.innerWidth < 768; };
  var lite = function () { return window.innerWidth < 1100 || window.matchMedia('(hover: none), (pointer: coarse)').matches; };
  var device = function () {
    var f = new URLSearchParams(location.search).get('device');
    if (f === 'mobile' || f === 'tablet' || f === 'desktop') return f;
    var w = window.innerWidth;
    return w < 768 ? 'mobile' : (w < 1100 ? 'tablet' : 'desktop');
  };
  var perDevice = function (key) {
    var v = CONF[key + (device() === 'mobile' ? 'Mobile' : device() === 'tablet' ? 'Tablet' : '')];
    return isFinite(v) && v > 0 ? v : CONF[key];
  };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var mk = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  var img = function (name, cls) { var i = new Image(); i.src = ING(name); i.alt = ''; i.decoding = 'async'; if (cls) i.className = cls; return i; };
  var floatCls = function () { return pick(['fl-a', 'fl-b', 'fl-c']); };
  var CONF = Object.assign({ heroScroll: 380, heroSpeed: 1, mascotScroll: 330, spotlightScroll: 190, spotlightSmooth: .5, pileTotal: 106, pileTotalMobile: 36, pileSize: 1, pileDropSpeed: 1, pileCrunchies: 30, pileMakhana: 38, pileMultigrain: 12, pileOther: 26 }, window.DT_CONFIG || {});
  var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /* shared: fan of packets (hero + CTA) */
  function buildFan(container, opts) {
    opts = opts || {};
    var items = F.map(function (f, i) {
      var a = mk('a', 'fan-p');
      a.href = 'product.html?f=' + f.slug; a.setAttribute('data-wipe', ''); a.setAttribute('data-wipe-color', f.theme.bg);
      a.setAttribute('data-hint', f.hint); a.setAttribute('aria-label', f.name + ' \u2014 view product');
      var im = new Image(); im.src = f.packet; im.alt = ''; im.width = 760; im.height = 1025; im.decoding = 'async';
      im.style.animationDelay = (-i * 1.3) + 's';
      if (opts.float) im.classList.add('fl-' + 'abc'.charAt(i % 3)), im.style.animationDuration = (5 + i * .7) + 's';
      a.appendChild(im); container.appendChild(a);
      var t = i - (N - 1) / 2; a.style.zIndex = Math.round(20 - Math.abs(t) * 3);
      return { el: a, t: t };
    });
    var mainIdx = Math.floor((N - 1) / 2);
    items[mainIdx].el.classList.add('is-main');
    return items;
  }
  function fanSpacing(container) {
    var p = $('.fan-p', container), fw = p ? p.offsetWidth : 200;
    return Math.min(fw * .66, Math.max(20, (window.innerWidth * .9 - fw) / Math.max(1, N - 1)));
  }

  /* ---------- strips ---------- */
  function strips() {
    $$('[data-strip]').forEach(function (s) {
      var parts = s.getAttribute('data-strip').split('|'), seq = '';
      parts.forEach(function (p) { seq += '<span>' + p + '</span><span class="dot">\u2726</span>'; });
      var half = ''; for (var i = 0; i < 4; i++) half += seq;
      s.innerHTML = half + half;
    });
  }

  /* ---------- 1 · HERO ---------- */
  function hero() {
    var hero = $('#hero'), els = $('.hero-els'), specks = $('.hero-specks'), pile = $('.hero-pile'), logo = $('.hero-logo'), logoImg = $('img', logo);
    var copy = $('.hero-copy'), fanBox = $('#heroFan'), mascot = $('.hero-mascot'), bubble = $('#heroBubble'), cue = $('.scroll-cue');
    var s1 = $('.hs-1'), s2 = $('.hs-2');
    logo.style.setProperty('--logo-w', Math.max(200, CONF.logoSize || 780) + 'px');

    // flying ingredients: [img, left%, top%, width vw, rot, from, front]
    var CFG = [
      ['makhana-1', 8, 20, 8.4, -18, 'tl', 1], ['red-chilli', 19, 7, 7.2, 24, 't', 0], ['chip', 31, 17, 7, -12, 't', 0],
      ['coriander-leaf', 3, 40, 8.2, 12, 'l', 1], ['mint', 13, 60, 8.4, -8, 'l', 0], ['garlic', 26, 71, 6.4, 18, 'bl', 0],
      ['makhana-2', 2, 78, 7.6, -22, 'bl', 1], ['cheese-wedge', 40, 4, 7.4, -16, 't', 0], ['green-chilli', 47, 15, 7, 35, 't', 0],
      ['chilli-flakes', 58, 5, 7, 8, 't', 0], ['makhana-1', 68, 15, 7.8, 22, 'tr', 1], ['tomato-half', 78, 5, 7.4, -14, 'tr', 0],
      ['coriander-leaf', 90, 22, 7.8, -24, 'r', 1], ['pomegranate', 84, 44, 7, 18, 'r', 0], ['chip', 93, 60, 6.4, 30, 'r', 0],
      ['makhana-2', 88, 76, 8, -10, 'br', 1], ['onion-rings', 75, 70, 7, 14, 'br', 0], ['red-chilli', 64, 79, 7.2, -40, 'b', 0],
      ['star-anise', 14, 33, 5.4, 20, 'l', 0], ['dried-chilli', 80, 28, 7.4, -30, 'r', 0], ['cheese-cubes', 24, 52, 5.8, 12, 'l', 0],
      ['basil', 71, 53, 6, 26, 'r', 0], ['garlic', 52, 3, 6, -10, 't', 0], ['sev', 36, 85, 6.4, 6, 'b', 0]
    ];
    var DIR = { l: [-1.25, 0], r: [1.25, 0], t: [0, -1.3], b: [0, 1.3], tl: [-1.1, -1.2], tr: [1.1, -1.2], bl: [-1.1, 1.2], br: [1.1, 1.2] };
    var parts = CFG.map(function (c, i) {
      var w = mk('div', 'hel' + (c[6] ? ' front' : '')), inn = mk('div', 'hel-in'), im = img(c[0], floatCls());
      im.style.animationDuration = rand(4.5, 8) + 's'; im.style.animationDelay = (-rand(0, 6)) + 's';
      w.style.cssText += 'left:' + c[1] + '%;top:' + c[2] + '%;width:clamp(44px,' + c[3] + 'vw,' + (c[3] * 15) + 'px)';
      inn.appendChild(im); w.appendChild(inn); els.appendChild(w);
      gsap.set(w, { rotation: c[4] });
      return { w: w, inn: inn, dir: DIR[c[5]], rot: c[4] };
    });

    // specks
    var speckCols = ['#e5302a', '#f7931e', '#7a2a22', '#c9211c', '#fff6e3', '#4a0a07'], sp = [];
    for (var i = 0, nSp = lite() ? 18 : 54; i < nSp; i++) {
      var s = mk('span', 'speck'), z = rand(3, 8);
      s.style.cssText = 'left:' + rand(2, 98) + '%;top:' + rand(4, 92) + '%;width:' + z + 'px;height:' + z * rand(.6, 1.6) + 'px;background:' + pick(speckCols) + ';opacity:' + rand(.6, 1);
      specks.appendChild(s); sp.push(s);
    }

    // mixed pile: lots of crunchies + makhana, then multigrain and every ingredient
    var pm = [], M = lite();
    var ING_POOL = ['red-chilli', 'garlic', 'coriander-leaf', 'cheese-cubes', 'tomato-half', 'onion-rings', 'green-chilli', 'sev', 'chilli-flakes', 'star-anise', 'mint', 'pomegranate', 'mustard', 'basil', 'dried-chilli', 'cardamom', 'peppercorn'];
    var plan = [];
    var addKind = function (n, names, lo, hi) { for (var q = 0; q < n; q++) plan.push({ name: Array.isArray(names) ? names[q % names.length] : names, lo: lo, hi: hi }); };
    var mixSum = (CONF.pileCrunchies + CONF.pileMakhana + CONF.pileMultigrain + CONF.pileOther) || 1, total = M ? CONF.pileTotalMobile : CONF.pileTotal;
    var share = function (w) { return Math.round(total * w / mixSum); };
    addKind(share(CONF.pileCrunchies), 'chip', 6.5, 10.5);
    addKind(share(CONF.pileMakhana), ['makhana-1', 'makhana-2'], 5, 9.5);
    addKind(share(CONF.pileMultigrain), ['multigrain-1', 'multigrain-4', 'multigrain-5', 'multigrain-2', 'multigrain-6'], 5.5, 9);
    addKind(share(CONF.pileOther), ING_POOL, 4.6, 7.6);
    shuffle(plan).forEach(function (p) {
      var m = img(p.name, 'pile-m'), z2 = rand(p.lo, p.hi) * CONF.pileSize;
      m.style.cssText = 'left:' + rand(-2, 98) + '%;bottom:' + rand(-5, 15) + 'vh;width:clamp(34px,' + z2 + 'vw,' + (z2 * 14) + 'px)';
      var r0 = rand(0, 360); m._r0 = r0;
      pile.appendChild(m); gsap.set(m, reduce ? { rotation: r0 } : { rotation: r0 + 240, y: -window.innerHeight * 1.3, opacity: 0 }); pm.push(m);
    });

    // fan
    var fan = buildFan(fanBox);
    fan.forEach(function (p) { gsap.set(p.el, { xPercent: -50 }); });

    // mascot + logo initial
    var G = function () { return mobile() ? 1.5 : 1.22; };
    gsap.set(logo, { xPercent: -50, yPercent: -50, scale: .5 / G() });
    gsap.set(mascot, { yPercent: 78, rotation: 8 });

    var grow = function () { return mobile() ? 1.5 : 1.22; };
    var settle = function () { return mobile() ? 1 : .6; };
    var lift = function () { return -window.innerHeight * (mobile() ? .27 : .245); };

    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: reduce ? null : {
        trigger: hero, start: 'top top', end: function () { return '+=' + (perDevice('heroScroll') / Math.max(.2, CONF.heroSpeed)) + '%'; }, scrub: lite() ? .3 : .9, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: function (self) {
          copy.classList.toggle('is-live', self.progress > .8);
          setLine(self.progress);
          gsap.to(mascot, { rotation: clamp(self.getVelocity() / -300, -14, 14) + 4, duration: .4, overwrite: 'auto' });
          if (self.progress > .03) cue.style.opacity = 0; else cue.style.opacity = 1;
        }
      }
    });

    tl.to(logo, { scale: 1, duration: 2.6, ease: 'power2.out' }, 0);
    parts.forEach(function (p, i) {
      var spin = p.rot + rand(-260, 260);
      tl.fromTo(p.w, {
        x: function () { return p.dir[0] * window.innerWidth; }, y: function () { return p.dir[1] * window.innerHeight; }, rotation: spin, scale: .35
      }, { x: 0, y: 0, rotation: p.rot, scale: 1, duration: rand(2.2, 3.2), ease: 'power3.out' }, .7 + i * .11);
    });
    sp.forEach(function (s) {
      var sx = rand(-1, 1), sy = rand(-1, 1), sr = rand(-360, 360);
      tl.fromTo(s, { x: function () { return sx * window.innerWidth * .8; }, y: function () { return sy * window.innerHeight * .8; }, rotation: sr, opacity: 0 }, { x: 0, y: 0, rotation: 0, opacity: 1, duration: rand(1.5, 3), ease: 'power2.out' }, rand(1, 4.2));
    });
    tl.to(logo, { scale: function () { return settle() / G(); }, y: lift, duration: 2.6, ease: 'power3.inOut' }, 5.2);
    tl.to(pile, { y: function () { return window.innerHeight * .14; }, duration: 3 }, 5);
    tl.to(mascot, { yPercent: 8, duration: 3, ease: 'power2.out' }, 1.6);
    fan.forEach(function (p) {
      var t = p.t;
      tl.fromTo(p.el, { y: function () { return window.innerHeight * .8; }, rotation: 0 }, {
        x: function () { return t * fanSpacing(fanBox); }, y: function () { return Math.pow(Math.abs(t), 1.6) * 16; }, rotation: t * 9,
        duration: 2.3, ease: 'back.out(1.25)', immediateRender: true
      }, 5.5 + Math.abs(t) * .28);
    });
    tl.fromTo(copy, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 7.6);
    tl.fromTo(s1, { scale: 0, rotation: -90, opacity: 0 }, { scale: 1, rotation: -12, opacity: 1, duration: 1, ease: 'back.out(2.2)' }, 7.8);
    tl.fromTo(s2, { scale: 0, rotation: 90, opacity: 0 }, { scale: 1, rotation: 10, opacity: 1, duration: 1, ease: 'back.out(2.2)' }, 8);
    tl.to({}, { duration: 1.2 }, 8.9);
    if (reduce) tl.progress(1);
    if (new URLSearchParams(location.search).get('logotest') && !reduce) logoTest(logo, logoImg, tl);

    // mascot speech by progress
    var LINES = [[0, 'Oye! Scroll karo!'], [.18, 'Dekho kya aa raha hai!'], [.5, 'Wah! Itna crunch!'], [.82, 'Flavour choose karo, boss!']], lineIdx = -1;
    function setLine(p) {
      var idx = 0; LINES.forEach(function (l, i) { if (p >= l[0]) idx = i; });
      if (idx === lineIdx) return; lineIdx = idx; bubble.textContent = LINES[idx][1];
      gsap.fromTo(bubble, { scale: .6, rotation: -6 }, { scale: 1, rotation: 0, duration: .5, ease: 'back.out(2.5)', overwrite: 'auto' });
    }

    // mouse parallax
    if (!reduce && window.matchMedia('(hover: hover)').matches) {
      var qs = parts.map(function (p, i) { var d = (i % 5 + 1) * 5 * (i % 2 ? 1 : -1); return { x: gsap.quickTo(p.inn, 'x', { duration: .9, ease: 'power3.out' }), y: gsap.quickTo(p.inn, 'y', { duration: .9, ease: 'power3.out' }), d: d }; });
      hero.addEventListener('pointermove', function (e) {
        var nx = e.clientX / window.innerWidth - .5, ny = e.clientY / window.innerHeight - .5;
        qs.forEach(function (q) { q.x(nx * q.d * 2); q.y(ny * q.d * 2); });
        gsap.to(logoImg, { x: nx * 14, y: ny * 10, rotation: nx * 2.5, duration: .8, ease: 'power3.out', overwrite: 'auto' });
      });
    }

    // intro (after loader)
    function intro() {
      if (reduce) return;
      gsap.from(logoImg, { scale: .2, rotation: -14, opacity: 0, duration: 1.1, ease: 'elastic.out(1,.55)' });
      gsap.to(pm, { y: 0, opacity: 1, rotation: function (i, t) { return t._r0; }, duration: 1.3 / Math.max(.2, CONF.pileDropSpeed), ease: 'bounce.out', stagger: { each: .012 / Math.max(.2, CONF.pileDropSpeed), from: 'random' }, delay: .2 });
      gsap.to(mascot, { yPercent: 34, duration: .9, ease: 'back.out(1.8)', delay: .9, overwrite: false });
      gsap.fromTo(bubble, { scale: 0 }, { scale: 1, duration: .6, ease: 'back.out(2.5)', delay: 1.4 });
    }
    DT.ready.then(intro);
  }


  /* ---------- hero logo test panel (open index.html?logotest=1) ---------- */
  function logoTest(logo, logoImg, tl) {
    var st = tl.scrollTrigger, box = mk('div', '');
    box.style.cssText = 'position:fixed;right:12px;top:110px;z-index:99999;width:250px;padding:12px;background:#fff6e3;color:#4a0a07;border:3px solid #4a0a07;border-radius:14px;box-shadow:4px 4px 0 #4a0a07;font:12px/1.5 ui-monospace,Menlo,monospace';
    box.innerHTML = '<b>LOGO TEST</b><pre id="ltOut" style="margin:6px 0;white-space:pre-wrap;font:inherit"></pre>' +
      '<label style="display:block">Max logo width: <b id="ltVal"></b>px<input id="ltSize" type="range" min="300" max="1100" step="10" style="width:100%"></label>' +
      '<div style="display:flex;gap:6px;margin-top:6px"><button id="ltBig" type="button" style="flex:1;padding:4px;border:2px solid #4a0a07;border-radius:8px;background:#ffc72c;font:inherit;cursor:pointer">Jump to biggest</button><button id="ltTop" type="button" style="flex:1;padding:4px;border:2px solid #4a0a07;border-radius:8px;background:#fff;font:inherit;cursor:pointer">Top</button></div>';
    document.body.appendChild(box);
    var out = box.querySelector('#ltOut'), size = box.querySelector('#ltSize'), val = box.querySelector('#ltVal');
    size.value = Math.max(200, CONF.logoSize || 780); val.textContent = size.value;
    size.addEventListener('input', function () { val.textContent = size.value; logo.style.setProperty('--logo-w', size.value + 'px'); });
    box.querySelector('#ltBig').addEventListener('click', function () { window.scrollTo({ top: st.start + (st.end - st.start) * (2.6 / tl.duration()), behavior: 'smooth' }); });
    box.querySelector('#ltTop').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    gsap.ticker.add(function () {
      var r = logoImg.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, need = Math.round(r.width * dpr), nat = logoImg.naturalWidth;
      out.textContent = 'scroll    ' + Math.round(st.progress * 100) + '%\n' +
        'scale     ' + (+gsap.getProperty(logo, 'scale')).toFixed(2) + '\n' +
        'on screen ' + Math.round(r.width) + ' x ' + Math.round(r.height) + ' px\n' +
        'opacity   ' + getComputedStyle(logoImg).opacity + '\n' +
        'pixels    ' + need + ' needed / ' + nat + ' in file\n' +
        (need <= nat * 1.05 ? 'sharp: yes' : 'sharp: NO (upscaled) - lower the max width');
    });
  }

  /* ---------- 2 · FLAVOURS ---------- */
  function flavours() {
    var sec = $('#flavours'), pillsBox = $('#flPills'), foods = $('.fl-foods'), base = $('.fl-bg-base'), nextBg = $('.fl-bg-next'), pk = $('#flPacket'), wrap = $('.fl-packet-wrap'), ghost = $('#flGhost'), ring = $('#flRing');
    var card = $('.fl-info-card'), tags = $('#flTags'), nameEl = $('#flName'), descEl = $('#flDesc'), priceEl = $('#flPrice'), shopEl = $('#flShop'), addEl = $('#flAdd');
    $('#flCount').textContent = D.word(N);
    F.forEach(function (f) { var i = new Image(); i.src = f.packet; });

    var R = Math.ceil(N / 2), L = N - R;
    var ang = function (i) { return i < R ? (R === 1 ? 0 : -52 + 104 * i / (R - 1)) : (L === 1 ? 180 : 128 + 104 * (i - R) / (L - 1)); };
    F.forEach(function (f, i) {
      var b = mk('button', 'fl-pill', '<span class="pill-thumb"><img src="' + f.packet + '" alt="" width="46" height="62"></span><span>' + f.name + '</span>');
      b.type = 'button'; b.style.setProperty('--a', ang(i) + 'deg'); b.style.setProperty('--pc', f.theme.bg);
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('data-i', i);
      pillsBox.appendChild(b);
    });
    var pills = $$('.fl-pill', pillsBox);

    var SLOTS = [[5, 14, 1.15, -18], [88, 9, 1, 22], [1, 46, 1.3, 10], [92, 44, 1.2, -12], [11, 79, 1, 30], [83, 81, 1.25, -25], [27, 5, .8, 12], [71, 4, .85, -8], [29, 91, .9, -20], [66, 92, 1, 16]];
    var cur = -1, nudgeOn = true;

    function grad(f) { return 'radial-gradient(circle at 50% 46%, color-mix(in srgb, ' + f.theme.bg + ' 72%, #fff) 0, ' + f.theme.bg + ' 42%, ' + f.theme.bg2 + ' 100%)'; }


    /* ---------- tap the pack: it tears open and the crunchies fly out ---------- */
    var stage = $('.fl-stage'), tap = $('#flTap'), lid = mk('img', 'fl-lid'), mouth = mk('span', 'fl-mouth'), burst = mk('div', 'fl-burst');
    lid.alt = ''; lid.setAttribute('aria-hidden', 'true');
    mouth.innerHTML = '<img src="' + ING('chip') + '" alt="" style="left:6%;--r:-18deg"><img src="' + ING('chip') + '" alt="" style="left:36%;--r:6deg;height:150%"><img src="' + ING('chip') + '" alt="" style="left:64%;--r:24deg">';
    wrap.insertBefore(mouth, pk); wrap.appendChild(lid); stage.appendChild(burst);
    wrap.setAttribute('role', 'button'); wrap.tabIndex = 0;
    var ZIG = [[-20, 11], [0, 11], [8, 14.5], [16, 10], [24, 14.5], [32, 10], [40, 14.5], [48, 10], [56, 14.5], [64, 10], [72, 14.5], [80, 10], [88, 14.5], [100, 11], [120, 11]];
    var poly = function (pts) { return 'polygon(' + pts.map(function (p) { return p[0] + '% ' + p[1] + '%'; }).join(',') + ')'; };
    var BODY_CLIP = poly(ZIG.concat([[120, 140], [-20, 140]]));
    var LID_CLIP = poly([[-20, -30], [120, -30]].concat(ZIG.slice().reverse()));
    var openTl = null, bits = [];

    function resetPack() {
      if (openTl) { openTl.kill(); openTl = null; }
      bits.forEach(function (b) { gsap.killTweensOf(b); b.remove(); }); bits = [];
      gsap.killTweensOf([wrap, lid, mouth]);
      gsap.set(lid, { display: 'none', clearProps: 'transform,opacity' });
      gsap.set(mouth, { opacity: 0, clearProps: 'transform' });
      gsap.set(pk, { clipPath: 'none' });
      gsap.set(wrap, { clearProps: 'transform' });
      pk.style.animation = '';
    }

    function openPack() {
      if (openTl || cur < 0) return;
      var f = F[cur], W = wrap.offsetWidth, mob = mobile();
      tap.classList.add('is-gone');
      if (reduce) { if (DT.assistant) DT.assistant.say('Crunch crunch!', 1800); return; }
      pk.style.animation = 'none';
      gsap.set(lid, { display: 'block', clipPath: LID_CLIP, x: 0, y: 0, rotation: 0, opacity: 1 });
      gsap.set(pk, { clipPath: BODY_CLIP });
      gsap.set(mouth, { opacity: 0, scaleY: .2, transformOrigin: '50% 50%' });

      function throwChips() {
        var sr = stage.getBoundingClientRect(), mr = mouth.getBoundingClientRect();
        var ox = mr.left - sr.left + mr.width / 2, oy = mr.top - sr.top + mr.height * .5;
        var n = mob ? 34 : 60, size = W * (mob ? .2 : .17);
        for (var k = 0; k < n; k++) {
          var el = mk('div', 'fl-bit'), wave = Math.floor(k / (n / 3));
          el.appendChild(img('chip')); burst.appendChild(el); bits.push(el);
          var s = size * rand(.7, 1.2), dx = rand(-1, 1) * W * (mob ? .85 : 1.1), up = rand(.5, 1.35) * W * (mob ? .8 : 1), down = rand(.9, 1.5) * W * 1.15, rr = rand(-500, 500), d = wave * .16 + (k % (n / 3)) * .012;
          el.style.width = s + 'px';
          gsap.set(el, { xPercent: -50, yPercent: -50, x: ox + rand(-W * .25, W * .25), y: oy, scale: .15, rotation: rand(-90, 90) });
          gsap.to(el, { keyframes: [
            { x: ox + dx * .6, y: oy - up, scale: 1, rotation: '+=' + rr * .5, duration: .6, ease: 'power2.out' },
            { x: ox + dx, y: oy + down, rotation: '+=' + rr * .5, duration: 1.2, ease: 'power2.in' }
          ], delay: d });
          gsap.to(el, { opacity: 0, duration: .35, delay: d + 1.45 });
        }
      }

      openTl = gsap.timeline({ onComplete: function () { bits.forEach(function (b) { b.remove(); }); bits = []; openTl = null; pk.style.animation = ''; } });
      openTl
        .to(wrap, { scale: 1.36, rotationY: -22, rotationZ: -8, y: -8, duration: .6, ease: 'back.out(1.3)' })
        .to(wrap, { keyframes: [{ rotationZ: -13, duration: .07 }, { rotationZ: 2, duration: .09 }, { rotationZ: -12, duration: .09 }, { rotationZ: 0, duration: .09 }, { rotationZ: -9, duration: .08 }], scale: 1.46, ease: 'sine.inOut' })
        .addLabel('pop')
        .to(wrap, { scaleX: 1.3, scaleY: 1.52, duration: .1, ease: 'power4.out' }, 'pop')
        .to(wrap, { scaleX: 1.38, scaleY: 1.38, rotationZ: -6, duration: .55, ease: 'elastic.out(1,.4)' }, 'pop+=.1')
        .to(lid, { x: W * .6, y: -W * .6, rotation: 40, duration: .75, ease: 'power2.out' }, 'pop')
        .to(lid, { opacity: 0, duration: .3, ease: 'none' }, 'pop+=.4')
        .to(mouth, { opacity: 1, scaleY: 1, duration: .14, ease: 'power2.out' }, 'pop')
        .add(throwChips, 'pop')
        .add(function () { if (DT.assistant) DT.assistant.say('Crunch time, boss!', 2400); }, 'pop+=.15')
        .to(mouth, { opacity: 0, duration: .5 }, 'pop+=1.7')
        .addLabel('settle', 'pop+=2')
        .add(function () { gsap.set(lid, { display: 'none', clearProps: 'transform,opacity' }); gsap.set(pk, { clipPath: 'none' }); DT.pop(wrap, f.slug, { count: 10 }); }, 'settle')
        .to(wrap, { scale: 1, scaleX: 1, scaleY: 1, rotationY: 0, rotationZ: 0, y: 0, duration: .8, ease: 'back.out(1.6)' }, 'settle');
    }
    wrap.addEventListener('click', openPack);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPack(); } });

    function buildFoods(f, first) {
      Array.prototype.slice.call(foods.children).forEach(function (el) {
        gsap.killTweensOf(el);
        if (first || reduce) el.remove();
        else gsap.to(el, { scale: 0, rotation: '+=140', opacity: 0, duration: .35, ease: 'back.in(2)', onComplete: function () { el.remove(); } });
      });
      var slots = mobile() ? SLOTS.slice(0, 6) : SLOTS;
      var names = f.ing.concat(['makhana-1', 'chip', 'makhana-2', 'chip']).slice(0, slots.length);
      var sr = sec.getBoundingClientRect(), rr = ring.getBoundingClientRect();
      var cx = sr.width / 2, cy = rr.top - sr.top + rr.height / 2;
      names.forEach(function (n, k) {
        var s = slots[k], el = mk('div', 'fl-food'), inn = mk('div', floatCls()), im = img(n);
        inn.style.animationDuration = rand(5, 8) + 's'; inn.style.animationDelay = (-rand(0, 5)) + 's';
        el.style.cssText = 'left:' + s[0] + '%;top:' + s[1] + '%;--s:' + (mobile() ? s[2] * .8 : s[2]);
        inn.appendChild(im); el.appendChild(inn); foods.appendChild(el);
        var fx = cx - sr.width * s[0] / 100, fy = cy - sr.height * s[1] / 100;
        if (first || reduce) gsap.set(el, { rotation: s[3] });
        else gsap.fromTo(el, { x: fx, y: fy, scale: 0, rotation: s[3] + rand(-200, 200), opacity: 1 }, { x: 0, y: 0, scale: 1, rotation: s[3], duration: 1, ease: 'back.out(1.5)', delay: .3 + k * .05 });
      });
    }

    function select(i, ev, silent) {
      if (i === cur) return;
      var f = F[i], first = cur < 0; cur = i;
      if (openTl) resetPack();
      lid.src = f.packet; wrap.setAttribute('aria-label', 'Open the ' + f.name + ' pack and see the crunchies');
      pills.forEach(function (p, k) { var on = k === i; p.classList.toggle('is-active', on); p.setAttribute('aria-pressed', on); });
      sec.style.setProperty('--fl-on', f.theme.on);
      var g = grad(f);
      if (first || reduce) base.style.background = g;
      else {
        var r = sec.getBoundingClientRect(), ox = r.width / 2, oy = r.height * .45;
        if (ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect) { var pr = ev.currentTarget.getBoundingClientRect(); ox = pr.left - r.left + pr.width / 2; oy = pr.top - r.top + pr.height / 2; }
        nextBg.style.background = g; gsap.killTweensOf(nextBg);
        gsap.fromTo(nextBg, { opacity: 1, clipPath: 'circle(0px at ' + ox + 'px ' + oy + 'px)' }, {
          clipPath: 'circle(' + Math.hypot(r.width, r.height) + 'px at ' + ox + 'px ' + oy + 'px)', duration: 1, ease: 'power3.inOut',
          onComplete: function () { base.style.background = g; gsap.set(nextBg, { opacity: 0, clipPath: 'none' }); }
        });
      }
      // packet
      if (first || reduce) { pk.src = f.packet; pk.alt = f.name + ' flavour pack'; }
      else {
        gsap.timeline().to(wrap, { rotationY: -90, scale: .7, x: -50, duration: .28, ease: 'power2.in', overwrite: true })
          .add(function () { pk.src = f.packet; pk.alt = f.name + ' flavour pack'; })
          .fromTo(wrap, { rotationY: 90, scale: .7, x: 50 }, { rotationY: 0, scale: 1, x: 0, duration: .8, ease: 'back.out(1.8)' });
        DT.pop(wrap, f.slug, { count: 12 });
      }
      // ghost + info
      ghost.textContent = f.name;
      if (!first && !reduce) gsap.fromTo(ghost, { yPercent: 40 - 50, opacity: 0, scale: .85 }, { yPercent: -50, opacity: 1, scale: 1, duration: .8, ease: 'power3.out' });
      tags.innerHTML = f.tags.map(function (t) { return '<span class="tag-chip">' + t + '</span>'; }).join('');
      nameEl.textContent = f.name; descEl.textContent = f.desc; priceEl.textContent = D.money(f.price) + ' / 80 g';
      shopEl.href = 'product.html?f=' + f.slug; shopEl.setAttribute('data-wipe-color', f.theme.bg);
      addEl.setAttribute('data-slug', f.slug);
      if (!first && !reduce) gsap.fromTo(card, { y: 24, opacity: .2, rotation: 1.5 }, { y: 0, opacity: 1, rotation: -.6, duration: .7, ease: 'back.out(1.6)' });
      buildFoods(f, first);
      if (mobile() && !first) pillsBox.scrollTo({ left: pills[i].offsetLeft - (pillsBox.clientWidth - pills[i].offsetWidth) / 2, behavior: 'smooth' }); // scroll only the pill row, never the page
      if (ev && nudgeOn) { nudgeOn = false; pills.forEach(function (p) { p.classList.remove('nudge'); }); }
      if (!silent && DT.assistant) DT.assistant.say(f.hint, 2800);
    }

    pills.forEach(function (p, i) { p.addEventListener('click', function (e) { select(i, e); }); });
    pillsBox.addEventListener('keydown', function (e) {
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) < 0) return;
      e.preventDefault(); var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1, n = (cur + d + N) % N; pills[n].focus(); select(n, { currentTarget: pills[n] });
    });
    addEl.addEventListener('click', function () { DT.addToCart(addEl.getAttribute('data-slug'), 1, addEl); });
    var DEF = D.bySlug.masala ? D.bySlug.masala.index : 0;
    select(DEF, null, true);
    if (N > 1) pills[(DEF + 1) % N].classList.add('nudge');

    if (!reduce) {
      gsap.from('.fl-head > *', { y: 50, opacity: 0, stagger: .12, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: sec, start: 'top 70%' } });
      gsap.from(['.fl-stage', pills], { scale: .6, opacity: 0, y: 60, duration: .9, stagger: .06, ease: 'back.out(1.6)', scrollTrigger: { trigger: '#flRing', start: 'top 80%' } });
    }
  }

  /* ---------- 3 · PLAYGROUND (Matter.js) ---------- */
  function playground() {
    var sec = $('#playground'), arena = $('#pgArena');
    if (!window.Matter) return;
    var M = Matter, Engine = M.Engine, Bodies = M.Bodies, Body = M.Body, Composite = M.Composite, Constraint = M.Constraint;
    var engine = Engine.create({ gravity: { x: 0, y: 0, scale: 0 } }), world = engine.world;
    var W = 0, H = 0, walls = [], items = [], drag = null, dragMoved = 0;

    function measure() { var r = arena.getBoundingClientRect(); W = r.width; H = r.height; }
    function buildWalls() {
      walls.forEach(function (w) { Composite.remove(world, w); });
      var t = 600, o = { isStatic: true, restitution: .95, friction: 0 };
      walls = [Bodies.rectangle(W / 2, -t / 2, W + t * 2, t, o), Bodies.rectangle(W / 2, H + t / 2, W + t * 2, t, o), Bodies.rectangle(-t / 2, H / 2, t, H + t * 2, o), Bodies.rectangle(W + t / 2, H / 2, t, H + t * 2, o)];
      Composite.add(world, walls);
    }
    measure(); buildWalls();

    var ph = mobile() ? clamp(H * .2, 110, 170) : clamp(H * .33, 150, 270), pw = ph * .742;
    var cx = W / 2, cy = H / 2;
    F.forEach(function (f, i) {
      var a = document.createElement('a');
      a.className = 'pg-item'; a.href = 'product.html?f=' + f.slug; a.setAttribute('data-wipe', ''); a.setAttribute('data-wipe-color', f.theme.bg);
      a.setAttribute('data-hint', f.hint); a.setAttribute('aria-label', f.name + ' \u2014 open product page'); a.draggable = false;
      a.style.width = pw + 'px';
      var im = new Image(); im.src = f.packet; im.alt = ''; im.width = 760; im.height = 1025; im.draggable = false; a.appendChild(im);
      arena.appendChild(a);
      var ang = (i / N) * Math.PI * 2 - Math.PI / 2;
      var body = Bodies.rectangle(cx + Math.cos(ang) * W * .3, cy + Math.sin(ang) * H * .24, pw * .84, ph * .9, { chamfer: { radius: pw * .1 }, restitution: .92, friction: .02, frictionAir: .014, density: .0016, angle: rand(-.7, .7) });
      Body.setVelocity(body, { x: rand(-2.6, 2.6), y: rand(-2.6, 2.6) }); Body.setAngularVelocity(body, rand(-.015, .015));
      Composite.add(world, body); items.push({ el: a, body: body, w: pw, h: ph, kind: 'pack' });
    });
    var mix = ['chip', 'chip', 'makhana-1', 'chip', 'multigrain-1', 'makhana-2', 'chip', 'red-chilli', 'chip', 'multigrain-4', 'makhana-1', 'chip', 'coriander-leaf', 'chip', 'makhana-2', 'garlic', 'chip', 'cheese-cubes', 'multigrain-5', 'chip', 'tomato-half', 'makhana-1', 'chip', 'sev', 'onion-rings', 'chip', 'green-chilli', 'makhana-2', 'chip', 'pomegranate', 'mint', 'chip', 'star-anise', 'multigrain-2', 'chip', 'mustard', 'chilli-flakes', 'chip', 'makhana-1'];
    var mc = lite() ? 14 : 40;
    for (var k = 0; k < mc; k++) {
      var nm = mix[k % mix.length], isChip = nm === 'chip';
      var d = document.createElement('div'); d.className = 'pg-item pg-mk'; d.setAttribute('aria-hidden', 'true');
      var sz = isChip ? rand(62, 100) : /^makhana/.test(nm) ? rand(46, 80) : /^multigrain/.test(nm) ? rand(52, 78) : rand(44, 72); if (mobile()) sz *= .78; d.style.width = sz + 'px';
      var im2 = img(nm); d.appendChild(im2); arena.appendChild(d);
      var side = k % 4, bx = side < 2 ? rand(.05, .95) * W : (side === 2 ? .06 * W : .94 * W), by = side < 2 ? (side ? .92 * H : .08 * H) : rand(.1, .9) * H;
      var b2 = Bodies.circle(bx, by, sz * .4, { restitution: .96, friction: .01, frictionAir: .008, density: .0007 });
      Body.setVelocity(b2, { x: rand(-3, 3), y: rand(-3, 3) }); Body.setAngularVelocity(b2, rand(-.03, .03));
      Composite.add(world, b2); items.push({ el: d, body: b2, w: sz, h: sz * .85, kind: 'mk', r: sz });
    }

    function sync() {
      for (var i = 0; i < items.length; i++) {
        var it = items[i], b = it.body, h = it.el.offsetHeight || it.h;
        it.el.style.transform = 'translate3d(' + (b.position.x - it.el.offsetWidth / 2) + 'px,' + (b.position.y - h / 2) + 'px,0) rotate(' + b.angle + 'rad)';
        if (it.kind === 'mk' && !it.fixed) { /* makhana body radius fixed at creation */ }
      }
    }
    function wander() {
      for (var i = 0; i < items.length; i++) {
        var b = items[i].body; if (drag && drag.item === items[i]) continue;
        var v = b.velocity, sp = Math.hypot(v.x, v.y);
        if (sp < .9) Body.setVelocity(b, { x: v.x + rand(-.35, .35), y: v.y + rand(-.35, .35) });
        else if (sp > 16) Body.setVelocity(b, { x: v.x * 16 / sp, y: v.y * 16 / sp });
        if (Math.abs(b.angularVelocity) > .06) Body.setAngularVelocity(b, b.angularVelocity > 0 ? .06 : -.06);
      }
    }
    var last = performance.now(), raf = 0, running = false;
    function tick(now) {
      raf = requestAnimationFrame(tick);
      var dt = Math.min(now - last, 32); last = now;
      if (!reduce || drag) wander();
      Engine.update(engine, dt || 16.6); sync();
    }
    function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(tick); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    sync();
    DT.playground = { start: start, stop: stop, pause: function () { stop(); paused = true; }, resume: function () { paused = false; start(); } };
    var paused = false;
    new IntersectionObserver(function (en) { if (paused) return; en[0].isIntersecting ? start() : stop(); }, { threshold: .05 }).observe(sec);

    // dragging
    items.forEach(function (it) {
      var el = it.el;
      el.addEventListener('pointerdown', function (e) {
        if (e.button > 0) return;
        el.setPointerCapture(e.pointerId);
        var r = arena.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, b = it.body;
        var dx = px - b.position.x, dy = py - b.position.y, c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        var con = Constraint.create({ pointA: { x: px, y: py }, bodyB: b, pointB: { x: dx * c - dy * s, y: dx * s + dy * c }, stiffness: .16, damping: .12, length: 0 });
        Composite.add(world, con); drag = { item: it, con: con, id: e.pointerId, sx: px, sy: py }; dragMoved = 0;
        el.classList.add('grabbing');
      });
      el.addEventListener('pointermove', function (e) {
        if (!drag || drag.item !== it || e.pointerId !== drag.id) return;
        var r = arena.getBoundingClientRect(), px = clamp(e.clientX - r.left, 0, W), py = clamp(e.clientY - r.top, 0, H);
        drag.con.pointA.x = px; drag.con.pointA.y = py; dragMoved = Math.max(dragMoved, Math.hypot(px - drag.sx, py - drag.sy));
      });
      var end = function (e) {
        if (!drag || drag.item !== it) return;
        Composite.remove(world, drag.con); drag = null; el.classList.remove('grabbing');
        try { el.releasePointerCapture(e.pointerId); } catch (x) { /* released */ }
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('click', function (e) { if (dragMoved > 6) { e.preventDefault(); } if (it.kind === 'mk') e.preventDefault(); }, true);
      el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    });

    var rt; window.addEventListener('resize', function () {
      clearTimeout(rt); rt = setTimeout(function () {
        measure(); buildWalls();
        items.forEach(function (it) { var p = it.body.position; Body.setPosition(it.body, { x: clamp(p.x, 40, W - 40), y: clamp(p.y, 40, H - 40) }); });
      }, 200);
    });

    if (!reduce) gsap.from('.pg-text > *', { y: 60, opacity: 0, stagger: .12, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: sec, start: 'top 65%' } });
  }

  /* ---------- 4 · MASCOT ---------- */
  function mascotSection() {
    var sec = $('#mascot'), pin = $('.ms-pin'), m = $('#msMascot'), enter = $('.ms-enter'), qs = $$('.ms-q'), mood = $('#msMood'), moodI = $('i', mood), packsBox = $('#msPacks'), arrow = $('#msArrow'), cta = $('#msCta'), dots = $$('#msDots li');
    var orbit = $('#msOrbit'); m.insertBefore(orbit, m.firstChild);
    var oi = ['makhana-1', 'chip', 'red-chilli', 'makhana-2', 'mint', 'coriander-leaf', 'cheese-cubes', 'chip'];
    oi.forEach(function (n, i) { var o = mk('div', 'ms-orb'); o.style.setProperty('--a', (i * 360 / oi.length) + 'deg'); o.appendChild(img(n)); orbit.appendChild(o); });
    var order = [1, 0, 2, 3, 4], stepOf = [1, 2, 2, 3, 3], xs = [72, 58, 84, 64, 92], rots = [8, -9, 6, -4, 10], packs = [];
    // phones: 3 packs on the top row (rows 1) and 2 on the bottom row (row 0), in flavour order
    var rowX = [27, 50, 73, 38.5, 61.5], rowTier = [1, 1, 1, 0, 0], rowRot = [-6, 0, 6, -4, 4];
    if (mobile()) rots = order.map(function (fi) { return rowRot[fi % rowRot.length]; });
    order.forEach(function (fi, k) {
      var f = F[fi % N], p = mk('div', 'ms-pack'); p.style.setProperty('--x', (mobile() ? rowX[fi % rowX.length] : xs[k]) + '%');
      if (mobile()) { p.style.setProperty('--row', rowTier[fi % rowTier.length]); p.style.zIndex = rowTier[fi % rowTier.length] ? 9 : 10; }
      var im = new Image(); im.src = f.packet; im.alt = ''; p.appendChild(im); packsBox.appendChild(p);
      gsap.set(p, { yPercent: 130, rotation: rots[k] }); packs.push({ el: p, step: stepOf[k], rot: rots[k] });
    });
    var MOODS = ['bi-emoji-laughing-fill', 'bi-emoji-heart-eyes-fill', 'bi-lightning-charge-fill', 'bi-hand-index-thumb-fill'];
    gsap.set(m, { xPercent: -50, transformOrigin: '50% 100%' });
    gsap.set(qs.slice(1), { opacity: 0 }); gsap.set(qs[0], { opacity: 1 });
    gsap.set(arrow, { xPercent: -50 });
    gsap.set(enter, { opacity: 0 });

    var shift = function (k) { var d = mobile() ? [0, -.06, -.08, 0] : [0, -.24, -.27, -.2]; return window.innerWidth * d[k]; };
    var setMood = function (k) { moodI.className = 'bi ' + MOODS[k]; gsap.fromTo(mood, { scale: 0, rotation: -60 }, { scale: 1, rotation: 0, duration: .5, ease: 'back.out(3)', overwrite: 'auto' }); dots.forEach(function (d, i) { d.classList.toggle('on', i === k); }); };
    setMood(0);

    var entered = false;
    function entry() {
      if (entered) return; entered = true;
      if (reduce) { gsap.set(enter, { opacity: 1 }); return; }
      gsap.timeline()
        .fromTo(enter, { yPercent: 130, rotation: 540, scale: .2, opacity: 1 }, { yPercent: 0, rotation: 0, scale: 1, duration: 1.3, ease: 'elastic.out(1,.5)' })
        .to(enter, { scaleY: .86, scaleX: 1.1, duration: .12, yoyo: true, repeat: 1 }, '-=.1')
        .fromTo(qs[0], { y: 24 }, { y: 0, duration: .6, ease: 'back.out(2)' }, '-=.9')
        .add(function () { DT.pop(m, 'creamonion', { count: 12 }); }, .3);
    }
    ScrollTrigger.create({ trigger: sec, start: 'top 65%', once: true, onEnter: entry });
    if (reduce) entry();

    var tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: reduce ? null : {
        trigger: sec, start: 'top top', end: function () { return '+=' + perDevice('mascotScroll') + '%'; }, scrub: lite() ? .3 : .8, pin: pin, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: function (self) { var s = clamp(Math.round(tl.time()), 0, 3); if (s !== curStep) { curStep = s; setMood(s); } }
      }
    });
    var curStep = 0;
    for (var k = 1; k <= 3; k++) {
      (function (k) {
        tl.to(qs[k - 1], { opacity: 0, scale: .6, y: -10, duration: .22, ease: 'power2.in' }, k - .28);
        tl.fromTo(qs[k], { opacity: 0, scale: .4, rotation: -8 }, { opacity: 1, scale: 1, rotation: -1.5, duration: .35, ease: 'back.out(2.4)', immediateRender: false }, k - .06);
        tl.to(m, { x: function () { return shift(k); }, rotation: [0, -5, 6, -3][k], scale: (mobile() ? [1, 1, 1, 1] : [1, 1, 1.07, .98])[k], duration: .55 }, k - .45);
        tl.to(m, { y: -46, duration: .18, yoyo: true, repeat: 1, ease: 'power2.out' }, k - .2);
        packs.forEach(function (p) { if (p.step === k) tl.to(p.el, { yPercent: 0, duration: .6, ease: 'back.out(1.6)' }, k - .2 + Math.random() * .18); });
      })(k);
    }
    tl.fromTo(arrow, { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .3, ease: 'back.out(2)' }, .75);
    tl.to(arrow, { opacity: 0, duration: .25 }, 2.7);
    tl.fromTo(cta, { opacity: 0, scale: .4, y: 40 }, { opacity: 1, scale: 1, y: 0, duration: .5, ease: 'back.out(2)' }, 2.75);
    tl.to({}, { duration: .6 }, 3.2);
    if (reduce) { tl.progress(1); gsap.set(qs, { opacity: 0 }); gsap.set(qs[3], { opacity: 1 }); }

    // assistant visibility
    var after = false, inMs = false, upd = function () { if (DT.assistant) DT.assistant.show(after && !inMs); };
    ScrollTrigger.create({ trigger: '#flavours', start: 'top 55%', onToggle: function (s) { after = s.isActive || s.progress === 1; upd(); } });
    ScrollTrigger.create({ trigger: sec, start: 'top 45%', end: 'bottom 55%', onToggle: function (s) { inMs = s.isActive; upd(); } });
  }

  /* ---------- 5 · WHY ---------- */
  function why() {
    $('#whyFlavourCount').setAttribute('data-count', N);
    $$('.why-row').forEach(function (row, idx) {
      var line = $('.why-line', row), fill = $('.wl-fill', row), dir = idx % 2 ? -1 : 1, num = $('[data-count]', row), ing = $('.why-ing', row);
      var target = parseInt(num.getAttribute('data-count'), 10);
      // scale each headline so the whole phrase fits on screen (phones wrap instead, via CSS)
      var fit = function () {
        line.style.fontSize = '';
        if (window.innerWidth < 768) return;
        var avail = window.innerWidth - 8, need = line.scrollWidth;
        if (need > avail) line.style.fontSize = (parseFloat(getComputedStyle(line).fontSize) * avail / need) + 'px';
      };
      fit();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(); ScrollTrigger.refresh(); });
      ScrollTrigger.addEventListener('refreshInit', fit);
      if (reduce) { gsap.set(fill, { clipPath: 'inset(0 0% 0 0)' }); num.textContent = target; return; }
      // gentle drift only: the full line always stays inside the screen
      var drift = function () { return window.innerWidth * .012; };
      gsap.fromTo(line, { x: function () { return -dir * drift(); } }, { x: function () { return dir * drift(); }, ease: 'none', scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: .6, invalidateOnRefresh: true } });
      // colour fill finishes early, while the row is still in the upper-middle of the screen
      gsap.to(fill, { clipPath: 'inset(0 0% 0 0)', ease: 'none', scrollTrigger: { trigger: row, start: 'top 95%', end: 'top 55%', scrub: .3 } });
      var o = { v: 0 };
      ScrollTrigger.create({
        trigger: row, start: 'top 70%', once: true, onEnter: function () {
          if (target === 0) { gsap.fromTo(num, { scale: 2.2, rotation: -10 }, { scale: 1, rotation: 0, duration: .9, ease: 'elastic.out(1,.4)' }); return; }
          gsap.to(o, { v: target, duration: 1.6, ease: 'power3.out', onUpdate: function () { num.textContent = Math.round(o.v); } });
        }
      });
      gsap.from($$('.why-meta > *', row), { y: 40, opacity: 0, stagger: .12, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 65%' } });
      if (ing) gsap.to(ing, { y: -60, rotation: dir * 40, ease: 'none', scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  /* ---------- 5b · HAR FLAVOUR EK KHEL ---------- */
  function games() {
    var board = $('#gmBoard'), sec = $('#games'); if (!board) return;
    var panels = [], cur = -1, timer = 0, userDriven = false, hoverT = 0;
    F.forEach(function (f, i) {
      var g = f.game, p = mk('article', 'gm-panel');
      p.setAttribute('role', 'listitem'); p.tabIndex = 0; p.setAttribute('data-i', i);
      p.setAttribute('aria-label', g.name + ' (' + g.en + ') \u2014 ' + f.name);
      p.style.cssText = '--c:' + f.theme.bg + ';--c2:' + f.theme.bg2;
      var floaters = f.ing.slice(0, 4).map(function (n, k) { return '<img class="gm-fl fl-' + 'abc'.charAt(k % 3) + '" style="--k:' + k + '" src="' + ING(n) + '" alt="">'; }).join('');
      p.innerHTML =
        '<img class="gm-scene" src="img/games/' + f.slug + '.webp" alt="" width="920" height="370" loading="lazy">' +
        '<div class="gm-shade"></div>' +
        '<div class="gm-rail" aria-hidden="true"><span class="gm-no">' + String(i + 1).padStart(2, '0') + '</span><span class="gm-rail-name">' + g.name + '</span></div>' +
        '<div class="gm-floaters" aria-hidden="true">' + floaters + '</div>' +
        '<img class="gm-pack" src="' + f.packet + '" alt="" width="760" height="1025">' +
        '<div class="gm-body"><span class="gm-chip">' + f.name + ' &middot; ' + g.en + '</span><h3 class="gm-name">' + g.name + '</h3><p class="gm-line">' + g.line + '</p>' +
        '<div class="gm-actions"><a class="btn-dt btn-dt-yellow" href="product.html?f=' + f.slug + '" data-wipe data-wipe-color="' + f.theme.bg + '">Shop ' + f.name + '</a></div></div>';
      board.appendChild(p); panels.push(p);
    });

    function set(i, silent) {
      if (i === cur) return; var first = cur < 0; cur = i;
      panels.forEach(function (p, k) { p.classList.toggle('is-active', k === i); });
      if (!first && !silent && !reduce) { var f = F[i]; DT.pop($('.gm-pack', panels[i]), f.slug, { count: 12 }); }
    }
    function stopAuto() { userDriven = true; clearInterval(timer); }
    function startAuto() { clearInterval(timer); if (userDriven || reduce) return; timer = setInterval(function () { set((cur + 1) % N, true); }, 3800); }
    panels.forEach(function (p, i) {
      p.addEventListener('click', function (e) { if (e.target.closest('a')) return; stopAuto(); set(i); });
      p.addEventListener('keydown', function (e) {
        if (e.target !== p) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopAuto(); set(i); }
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); stopAuto(); panels[(i + 1) % N].focus(); set((i + 1) % N); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); stopAuto(); panels[(i + N - 1) % N].focus(); set((i + N - 1) % N); }
      });
      p.addEventListener('focus', function () { stopAuto(); set(i, true); });
      if (window.matchMedia('(hover: hover)').matches) {
        p.addEventListener('mouseenter', function () { clearTimeout(hoverT); hoverT = setTimeout(function () { stopAuto(); set(i); }, 110); });
        p.addEventListener('mouseleave', function () { clearTimeout(hoverT); });
        p.addEventListener('pointermove', function (e) {
          if (!p.classList.contains('is-active') || reduce) return;
          var r = p.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
          gsap.to($('.gm-scene', p), { x: -nx * 12, y: -ny * 8, duration: .8, ease: 'power3.out', overwrite: 'auto' });
          gsap.to($('.gm-pack', p), { x: nx * 18, y: ny * 12, duration: .8, ease: 'power3.out', overwrite: 'auto' });
        });
      }
    });
    set(0, true);
    new IntersectionObserver(function (en) { if (en[0].isIntersecting) startAuto(); else clearInterval(timer); }, { threshold: .35 }).observe(board);
    if (!reduce) {
      gsap.from('.gm-head > *', { y: 50, opacity: 0, stagger: .12, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: sec, start: 'top 70%' } });
      gsap.from(panels, { y: 90, opacity: 0, rotation: function (i) { return i % 2 ? 2.5 : -2.5; }, stagger: .09, duration: .9, ease: 'back.out(1.4)', scrollTrigger: { trigger: board, start: 'top 85%', once: true } });
    }
  }

  /* ---------- 6 · SPOTLIGHT ---------- */
  function spotlight() {
    var sec = $('#spotlight'), grp = $('#spGroup'), L = $('.sp-l'), R = $('.sp-r'), crumbsBox = $('#spCrumbs'), ring = $('#spRing'), word = $('#spCrunch'), lines = $('.sp-lines'), copy = $('#spCopy'), packsBox = $('#spPacks'), pin = $('.sp-pin');
    $('#spPrice').textContent = D.money(F[0].price);
    var pool = []; F.forEach(function (f) { pool.push(f.ing[0], f.ing[1]); }); pool.push('makhana-1', 'makhana-2', 'chip');
    pool.forEach(function (n, i) { var o = mk('div', 'sp-orb'); o.style.setProperty('--a', (i * 360 / pool.length) + 'deg'); o.style.setProperty('--r', 'calc(min(60vh, 84vw) * .64)'); o.appendChild(img(n)); ring.appendChild(o); });
    var crumbs = [];
    for (var i = 0, nCr = lite() ? 12 : 26; i < nCr; i++) {
      var c = mk('div', 'sp-crumb'), z = rand(10, 30);
      c.style.cssText = 'width:' + z + 'px;height:' + z * rand(.6, 1.1) + 'px;margin:' + (-z / 2) + 'px 0 0 ' + (-z / 2) + 'px;background-position:' + rand(10, 90) + '% ' + rand(10, 90) + '%;border-radius:' + [30, 70, 50, 40].map(function () { return rand(25, 75) + '%'; }).join(' ');
      crumbsBox.appendChild(c); crumbs.push(c);
    }
    var order = [1, 0, 3 % N, 2 % N]; [order[0], order[1], order[2]].forEach(function (fi, k) {
      var f = F[fi % N], p = mk('div', 'sp-pack'); p.style.cssText = 'right:' + [4, 28, 52][k] + '%;z-index:' + (3 - k) + ';height:calc(clamp(210px,46vh,430px) * ' + [1, .86, .74][k] + ')';
      var im = new Image(); im.src = f.packet; im.alt = ''; im.className = 'fl-' + 'abc'.charAt(k); im.style.animationDuration = (5 + k) + 's'; p.appendChild(im); packsBox.appendChild(p);
    });
    var packs = $$('.sp-pack', packsBox);
    var tease = mk('p', 'sp-tease', 'Something crunchy is coming&hellip;'); pin.appendChild(tease);
    var desk = function () { return window.innerWidth >= 992; };
    gsap.set(grp, { scale: .06, rotation: -50, opacity: 0 });
    gsap.set(word, { xPercent: -50, yPercent: -50 });

    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: reduce ? null : { trigger: sec, start: 'top top', end: function () { return '+=' + perDevice('spotlightScroll') + '%'; }, scrub: lite() ? Math.min(.3, CONF.spotlightSmooth) : CONF.spotlightSmooth, pin: pin, anticipatePin: 1, invalidateOnRefresh: true }
    });
    tl.to(grp, { scale: 1.05, rotation: 10, opacity: 1, duration: 3, ease: 'power2.in' }, 0)
      .to(lines, { opacity: 1, duration: 2.5 }, .3)
      .to(tease, { opacity: 0, duration: .6 }, 1.6)
      .to(grp, { scale: 1.2, duration: .25, ease: 'power2.out' }, 3)
      .to(L, { xPercent: -36, yPercent: 6, rotation: -22, duration: 1.3, ease: 'power3.out' }, 3.25)
      .to(R, { xPercent: 36, yPercent: -4, rotation: 18, duration: 1.3, ease: 'power3.out' }, 3.25)
      .fromTo(word, { scale: .3, opacity: 0, rotation: -14 }, { scale: 1, opacity: 1, rotation: -4, duration: .4, ease: 'back.out(3)' }, 3.25)
      .to(word, { opacity: 0, scale: 1.5, duration: .6, ease: 'power2.in' }, 4.5)
      .to(lines, { opacity: .5, duration: 1 }, 4.5);
    var sh = [-16, 14, -10, 8, -4, 0]; sh.forEach(function (x, i) { tl.to(grp, { x: x, duration: .06, ease: 'none' }, 3.3 + i * .06); });
    crumbs.forEach(function (c) {
      var a = rand(0, Math.PI * 2), d = rand(.25, .7) * Math.min(window.innerWidth, window.innerHeight);
      tl.fromTo(c, { x: 0, y: 0, scale: 0, opacity: 1, rotation: 0 }, { x: Math.cos(a) * d, y: Math.sin(a) * d * .8 - 30, scale: 1, rotation: rand(-540, 540), duration: rand(1, 1.6), ease: 'power3.out' }, 3.25 + rand(0, .2));
      tl.to(c, { y: '+=' + rand(80, 200), opacity: 0, duration: rand(1, 1.6), ease: 'power1.in' }, 4.5 + rand(0, .6));
    });
    tl.to(grp, { scale: function () { return desk() ? .8 : .58; }, x: function () { return desk() ? window.innerWidth * .2 : 0; }, y: function () { return desk() ? 0 : -window.innerHeight * .17; }, rotation: 0, duration: 1.7, ease: 'power2.inOut' }, 5)
      .to(L, { xPercent: -12, yPercent: 0, rotation: -7, duration: 1.7, ease: 'power2.inOut' }, 5)
      .to(R, { xPercent: 12, yPercent: 0, rotation: 6, duration: 1.7, ease: 'power2.inOut' }, 5)
      .to(ring, { opacity: 1, duration: 1 }, 5.8)
      .fromTo(copy.children, { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: .18, duration: .8, ease: 'power3.out' }, 6.2)
      .fromTo(packs, { x: function () { return window.innerWidth * .45; }, rotation: 22, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, stagger: .25, duration: 1.1, ease: 'back.out(1.3)' }, 6.6)
      .to({}, { duration: 1.6 }, 8.6);
    if (reduce) { tl.progress(1); gsap.set(tease, { opacity: 0 }); }
  }

  /* ---------- 7 · REACTIONS ---------- */
  function reactions() {
    var board = $('#rxBoard'), sec = $('#reactions'), mas = $('#rxMascot'), say = $('#rxSay');
    var col = function (i) { return F[i % N]; };
    var wa = function (name, msgs, t, init, c) {
      return '<div class="wa"><div class="wa-head"><span class="avatar" style="background:' + c + '">' + init + '</span><div><b>' + name + '</b><small>online</small></div></div><div class="wa-body">' +
        msgs.map(function (m, i) { return '<div class="wa-msg">' + m + (i === msgs.length - 1 ? '<span class="wa-time">' + t + ' <i class="bi bi-check2-all"></i></span>' : '') + '</div>'; }).join('') + '</div></div>';
    };
    var ig = function (handle, init, c, f, cap, likes) {
      return '<div class="ig"><div class="ig-head"><span class="ig-ring"><span class="avatar" style="background:' + c + '">' + init + '</span></span>' + handle + '</div>' +
        '<div class="ig-photo" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt="" width="760" height="1025" loading="lazy"><img class="ig-chip" src="img/ing/chip.webp" alt="" loading="lazy"></div>' +
        '<div class="ig-foot"><div class="ig-acts"><i class="bi bi-heart-fill"></i><i class="bi bi-chat"></i><i class="bi bi-send"></i></div><b>' + likes + ' likes</b><br><b>' + handle + '</b> ' + cap + '</div></div>';
    };
    var reel = function (f, tag, cap) {
      return '<div class="reel" style="background:linear-gradient(160deg,' + f.theme.bg + ',' + f.theme.bg2 + ')"><span class="tag">' + tag + '</span><img class="reel-pk" src="' + f.packet + '" alt="" loading="lazy"><i class="play bi bi-play-circle-fill"></i><div class="cap">' + cap + '</div></div>';
    };
    var stars = '<div class="rx-stars"><div class="st"><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i><i class="bi bi-star-fill"></i></div><b>5/5</b><small>Snacker mood</small></div>';
    var cards = [
      { x: 1, y: 20, w: 300, r: -3, h: wa('Aarav S.', ['Bhai achari wala toh cheez hai!', 'Pehla packet 5 minute mein khatam'], '9:41 pm', 'A', '#FFC72C') },
      { x: 27, y: 0, w: 300, r: 2.5, h: ig('meera.eats', 'M', '#8DC63F', col(1), 'Cream &amp; onion + movie night = done', '2,431') },
      { x: 55, y: 40, w: 190, r: -6, h: stars },
      { x: 76, y: 110, w: 300, r: 3, h: wa('Rohan K.', ['Roasted, not fried \u2014 guilt-free crunch', 'Masala Magic is my gym-bag snack now'], '6:12 pm', 'R', '#F7931E') },
      { x: 3, y: 300, w: 200, r: -4, h: reel(col(0), '@simran.unboxes', 'Unboxing all the flavours in one go') },
      { x: 27, y: 470, w: 300, r: 3, h: ig('karan.bites', 'K', '#12A39A', col(4), 'Masala Magic = teekha + crunchy. Full marks.', '1,208') },
      { x: 52, y: 290, w: 300, r: -2, h: wa('Neha M.', ['Office mein sabne chheen liya', 'Ab main packet chhupa ke rakhti hoon'], '3:05 pm', 'N', '#E5302A') },
      { x: 76, y: 430, w: 290, r: -3, h: ig('dev.and.dosti', 'D', '#FFC72C', col(3), 'Kids ka favourite. Tiffin mein daala, khaali aaya!', '987') },
      { x: 4, y: 700, w: 200, r: 4, h: reel(col(2), '@pooja.chaat', 'Dahi papdi chaat, but in a bite!') },
      { x: 52, y: 620, w: 300, r: 2, h: wa('Ishita B.', ['Chaat flavour ne dil jeet liya', 'Aur packet bhejo please'], '11:20 am', 'I', '#8DC63F') }
    ];
    cards.forEach(function (c, i) {
      var el = mk('div', 'rx-card', '<div class="rx-in">' + c.h + '</div>');
      el.style.cssText = '--x:' + c.x + '%;--y:' + c.y + 'px;--w:' + c.w + 'px;--z:' + (i % 3 + 1);
      board.appendChild(el); c.el = el;
    });

    var SAY = ['Waah!', 'Mast hai!', 'Aur bhejo!', 'Dil khush!', 'Crunch!', 'Shabaash!'];
    function react(el) {
      if (reduce) return;
      say.textContent = pick(SAY);
      gsap.fromTo(mas, { y: 0 }, { y: -26, rotation: pick([-8, 8]), duration: .18, yoyo: true, repeat: 1, ease: 'power2.out', onComplete: function () { gsap.set(mas, { rotation: 0 }); } });
      gsap.fromTo(say, { scale: 0 }, { scale: 1, duration: .45, ease: 'back.out(3)', overwrite: 'auto' });
      gsap.to(say, { scale: 0, duration: .25, delay: 1.5, ease: 'power2.in' });
      var h = mk('i', 'rx-heart bi bi-heart-fill'); sec.appendChild(h);
      var r = el.getBoundingClientRect(), sr = sec.getBoundingClientRect();
      gsap.set(h, { left: r.left - sr.left + r.width * rand(.2, .8), top: r.top - sr.top + r.height * .5 });
      gsap.to(h, { y: -90, x: rand(-30, 30), opacity: 0, scale: 1.8, duration: 1.1, ease: 'power1.out', onComplete: function () { h.remove(); } });
    }
    gsap.set(say, { scale: 0 });
    cards.forEach(function (c, i) {
      var inn = $('.rx-in', c.el), rot = mobile() ? c.r / 2 : c.r;
      gsap.set(c.el, { rotation: rot });
      if (reduce) return;
      var dirs = [[-260, 0], [0, -200], [260, 0], [0, 220]], d = dirs[i % 4];
      gsap.from(c.el, { x: d[0], y: d[1], rotation: rot + rand(-25, 25), scale: .6, opacity: 0, duration: 1, ease: 'back.out(1.5)', scrollTrigger: { trigger: c.el, start: 'top 88%', once: true, onEnter: function () { setTimeout(function () { react(c.el); }, 700); } } });
      if (!lite()) {
        var drift = gsap.to(inn, { y: rand(-14, 14), x: rand(-6, 6), rotation: rand(-1.8, 1.8), duration: rand(3, 5), yoyo: true, repeat: -1, ease: 'sine.inOut', paused: true });
        ScrollTrigger.create({ trigger: c.el, start: 'top bottom', end: 'bottom top', onToggle: function (st) { if (st.isActive) drift.resume(); else drift.pause(); } });
      }
    });
    if (!reduce) gsap.to(mas, { rotation: 0, duration: 0 });
  }

  /* ---------- 8 · CTA ---------- */
  function cta() {
    var sec = $('#cta'), fanBox = $('#ctaFan'), els = $('#ctaEls'), mas = $('#ctaMascot');
    var fan = buildFan(fanBox, { float: true });
    fan.forEach(function (p) { gsap.set(p.el, { xPercent: -50 }); });
    var layout = function () {
      var sp = fanSpacing(fanBox);
      fan.forEach(function (p) { gsap.set(p.el, { x: p.t * sp, y: Math.pow(Math.abs(p.t), 1.6) * 14, rotation: p.t * 8 }); });
    };
    fanBox.style.setProperty('--fh', mobile() ? 'clamp(150px, 25vh, 240px)' : 'clamp(220px, 38vh, 420px)');
    layout(); window.addEventListener('resize', layout);

    var names = ['makhana-1', 'red-chilli', 'chip', 'coriander-leaf', 'mint', 'makhana-2', 'cheese-cubes', 'garlic', 'tomato-half', 'chilli-flakes', 'star-anise', 'pomegranate'];
    names.forEach(function (n, i) {
      var w = mk('div', 'hel'), inn = mk('div', 'hel-in'), im = img(n, floatCls());
      im.style.animationDuration = rand(5, 8) + 's'; im.style.animationDelay = (-rand(0, 6)) + 's';
      var left = i % 2 ? rand(78, 94) : rand(2, 18);
      w.style.cssText = 'left:' + left + '%;top:' + (8 + (i * 7.2) % 80) + '%;width:clamp(40px,' + rand(5, 8) + 'vw,110px)';
      inn.appendChild(im); w.appendChild(inn); els.appendChild(w); gsap.set(w, { rotation: rand(-30, 30) });
      if (!reduce && !lite()) gsap.to(w, { y: rand(-120, 120), ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    if (reduce) return;
    gsap.from(fan.map(function (p) { return p.el; }), { y: 320, opacity: 0, stagger: .1, duration: 1, ease: 'back.out(1.4)', scrollTrigger: { trigger: fanBox, start: 'top 90%' } });
    gsap.from(['.cta-logo', '.cta-title', '.cta-btn'], { y: 60, opacity: 0, stagger: .15, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: sec, start: 'top 70%' } });
    gsap.set(mas, { transformOrigin: '50% 100%' });
    gsap.from(mas, { xPercent: 120, rotation: 20, duration: 1, ease: 'back.out(1.6)', scrollTrigger: { trigger: sec, start: 'top 40%' } });
    gsap.to(mas, { rotation: -9, duration: .45, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1 });
    gsap.from('.cm-say', { scale: 0, duration: .6, ease: 'back.out(3)', transformOrigin: '100% 100%', scrollTrigger: { trigger: sec, start: 'top 30%' } });
  }

  /* ---------- boot ---------- */
  strips();
  if (!hasGsap) { return; }
  if (CONF.newMode) hero(); // the hero is hidden (and not started) unless newMode is on, see js/config.js
  flavours(); playground(); mascotSection(); why(); games(); spotlight(); reactions(); cta();
  window.addEventListener('load', function () { setTimeout(function () { ScrollTrigger.refresh(); }, 400); });
  DT.ready.then(function () { setTimeout(function () { ScrollTrigger.refresh(); }, 100); });
})();
