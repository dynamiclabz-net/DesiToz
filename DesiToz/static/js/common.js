/* Desitoz — shared UI: header, mini cart, footer, toasts, assistant, cursor trail, fx, page wipe */
(function () {
  var D = window.DT_DATA, Cart = window.Cart;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var page = document.body.getAttribute('data-page') || '';
  var isHome = page === 'home';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  var hasGsap = typeof window.gsap !== 'undefined';

  if (hasGsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);
    ScrollTrigger.config({ ignoreMobileResize: true, limitCallbacks: true });
  }

  var DT = (window.DT = { reduce: reduce, rand: rand, pick: pick, $: $, $$: $$, isHome: isHome });

  var ING = function (name) { return DT_ING[name] || (DT_S + 'img/ing/' + name + '.webp'); };
  DT.ing = ING;

  /* ---------------- header ---------------- */
  function headerHTML() {
    var base = isHome ? '' : DT_U.home;
    var strip = 'Loud, but still desi.|Desi taste. Crazy crunch. Protein power.|Makhana & millet chips|Roasted, not fried|No palm oil. No maida.|#HarFlavourEkKhel|Made for the love of crunch'.split('|');
    var track = '';
    for (var k = 0; k < 2; k++) strip.forEach(function (s) { track += '<span>' + s + '</span>'; });
    var drop = D.flavours.map(function (f) {
      return '<li><a class="dropdown-item" href="' + DT_U.product + '?f=' + f.slug + '" data-wipe data-wipe-color="' + f.theme.bg + '"><img src="' + f.packet + '" alt="" width="34" height="46"><span>' + f.name + '</span></a></li>';
    }).join('');
    return '' +
      '<div class="dt-strip" aria-hidden="true"><div class="dt-strip-track">' + track + track + '</div></div>' +
      '<nav class="navbar navbar-expand-lg dt-nav" aria-label="Main">' +
      '<div class="container-xl">' +
      '<a class="navbar-brand" href="' + DT_U.home + '" data-wipe aria-label="Desitoz home"><img class="nav-mascot" src="' + DT_S + 'img/brand/mascot.webp" width="40" height="54" alt=""><img class="nav-word" src="' + DT_S + 'img/brand/wordmark.webp" width="110" height="46" alt="Desitoz"></a>' +
      '<div class="collapse navbar-collapse justify-content-center" id="dtNav"><ul class="navbar-nav align-items-lg-center">' +
      '<li class="nav-item dropdown"><a class="nav-link dropdown-toggle" href="' + DT_U.product + '" role="button" data-bs-toggle="dropdown" aria-expanded="false">Shop now</a>' +
      '<ul class="dropdown-menu">' + drop + '<li><hr class="dropdown-divider"></li><li><a class="dropdown-item" href="' + DT_U.product + '" data-wipe><span>See all flavours</span></a></li></ul></li>' +
      '<li class="nav-item"><a class="nav-link" href="' + base + '#why">Why Desitoz</a></li>' +
      '<li class="nav-item"><a class="nav-link" href="' + base + '#mascot">Our mascot</a></li>' +
      '<li class="nav-item"><a class="nav-link" href="' + base + '#contact">Contact</a></li>' +
      '</ul></div>' +
      '<div class="d-flex align-items-center gap-2 order-lg-3">' +
      '<a class="btn-dt btn-dt-sm d-none d-sm-inline-flex" href="' + DT_U.product + '" data-wipe>Shop now</a>' +
      '<a class="dt-icon-btn d-none d-sm-grid" href="https://wa.me/" target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><i class="bi bi-whatsapp"></i></a>' +
      '<a class="dt-icon-btn" href="' + DT_U.account + '" data-wipe aria-label="My account"><i class="bi bi-person-fill"></i></a>' +
      '<button class="dt-icon-btn dt-cart-btn" type="button" data-bs-toggle="offcanvas" data-bs-target="#miniCart" aria-controls="miniCart" aria-label="Open cart"><i class="bi bi-bag-heart-fill"></i><span class="dt-badge" id="dtBadge">0</span></button>' +
      '<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#dtNav" aria-controls="dtNav" aria-expanded="false" aria-label="Toggle menu"><i class="bi bi-list fs-3 text-dark"></i></button>' +
      '</div></div></nav>';
  }

  function mountHeader() {
    var h = document.createElement('header');
    h.className = 'dt-header'; h.id = 'dtHeader'; h.innerHTML = headerHTML();
    document.body.insertBefore(h, document.body.firstChild);
    var onScroll = function () { h.classList.toggle('is-scrolled', window.scrollY > 40); };
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    var active = { product: 'Shop now' }[page];
    if (active) $$('.dt-nav .nav-link').forEach(function (a) { if (a.textContent.trim() === active) a.classList.add('active'); });
  }

  /* ---------------- mini cart ---------------- */
  function mountMiniCart() {
    var el = document.createElement('div');
    el.className = 'offcanvas offcanvas-end dt-offcanvas'; el.id = 'miniCart'; el.tabIndex = -1;
    el.setAttribute('aria-labelledby', 'miniCartTitle');
    el.innerHTML = '<div class="offcanvas-header"><h2 class="offcanvas-title" id="miniCartTitle">Your stash</h2><button type="button" class="dt-icon-btn" data-bs-dismiss="offcanvas" aria-label="Close cart"><i class="bi bi-x-lg"></i></button></div>' +
      '<div class="offcanvas-body d-flex flex-column"><div id="miniCartBody" class="flex-grow-1"></div><div id="miniCartFoot"></div></div>';
    document.body.appendChild(el);
  }
  function renderMiniCart() {
    var body = $('#miniCartBody'), foot = $('#miniCartFoot'); if (!body) return;
    var lines = Cart.lines();
    if (!lines.length) {
      body.innerHTML = '<div class="mini-empty"><img src="' + DT_S + 'img/brand/mascot.webp" alt="" width="120" height="161"><h3 class="h5 mt-3 text-uppercase">Stash khaali hai!</h3><p>Abhi tak koi packet nahi. Chalo, flavour choose karo.</p><a class="btn-dt btn-dt-yellow" href="' + DT_U.product + '" data-wipe>Pick a flavour</a></div>';
      foot.innerHTML = ''; return;
    }
    body.innerHTML = lines.map(function (l) {
      var f = D.bySlug[l.slug];
      return '<div class="mini-line" data-slug="' + f.slug + '"><div class="mini-thumb" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt="" width="60" height="80"></div>' +
        '<div><div class="mini-name">' + f.name + '</div><div class="mini-meta">80 g &middot; ' + D.money(f.price) + '</div>' +
        '<div class="qty mt-1" role="group" aria-label="Quantity for ' + f.name + '"><button type="button" data-mini="dec" aria-label="Decrease">&minus;</button><output>' + l.qty + '</output><button type="button" data-mini="inc" aria-label="Increase">+</button></div></div>' +
        '<div class="text-end"><strong>' + D.money(f.price * l.qty) + '</strong><br><button type="button" class="btn btn-link p-0 text-danger fw-bold" data-mini="rm">Remove</button></div></div>';
    }).join('');
    var left = Cart.toFree();
    foot.innerHTML = '<div class="pt-3">' +
      '<p class="small fw-bold mb-2">' + (left > 0 ? 'Add ' + D.money(left) + ' more for free delivery' : 'Free delivery unlocked!') + '</p>' +
      '<div class="d-flex justify-content-between fs-5 fw-bold mb-3"><span>Subtotal</span><span>' + D.money(Cart.subtotal()) + '</span></div>' +
      '<div class="d-grid gap-2"><a class="btn-dt btn-dt-block" href="' + DT_U.checkout + '" data-wipe>Checkout</a><a class="btn-dt btn-dt-cream btn-dt-block" href="' + DT_U.cart + '" data-wipe>View full cart</a></div></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mini]'); if (!b) return;
    var slug = b.closest('.mini-line').getAttribute('data-slug'), a = b.getAttribute('data-mini');
    if (a === 'inc') Cart.set(slug, Cart.qtyOf(slug) + 1);
    if (a === 'dec') Cart.set(slug, Cart.qtyOf(slug) - 1);
    if (a === 'rm') Cart.remove(slug);
  });

  function updateBadge(bump) {
    var n = Cart.count(), b = $('#dtBadge'); if (!b) return;
    b.textContent = n; b.style.display = n ? '' : 'none';
    if (bump && hasGsap && !reduce) gsap.fromTo(b, { scale: 2 }, { scale: 1, duration: .7, ease: 'elastic.out(1.2,.4)' });
  }
  var lastCount = null;
  document.addEventListener('cart:change', function () {
    var n = Cart.count(); updateBadge(lastCount !== null && n > lastCount); lastCount = n; renderMiniCart();
  });

  /* ---------------- footer ---------------- */
  function footerHTML() {
    var shop = D.flavours.map(function (f) { return '<li><a href="' + DT_U.product + '?f=' + f.slug + '" data-wipe data-wipe-color="' + f.theme.bg + '">' + f.name + '</a></li>'; }).join('');
    return '<footer class="dt-footer" id="contact"><div class="container-xl"><div class="row g-5">' +
      '<div class="col-lg-4"><img class="f-logo mb-3" src="' + DT_S + 'img/brand/logo.webp" width="90" height="70" alt="Desitoz"><p class="mb-2">' + D.brand.about.replace('&', '&amp;') + '</p><p class="mb-3 fw-bold" style="color:var(--yellow)">' + D.brand.hashtag + '</p>' +
      '<p class="small opacity-75 mb-3">A product of ' + D.brand.company + '</p>' +
      '<div class="dt-socials"><a href="#" aria-label="Instagram"><i class="bi bi-instagram"></i></a><a href="#" aria-label="Facebook"><i class="bi bi-facebook"></i></a><a href="#" aria-label="YouTube"><i class="bi bi-youtube"></i></a><a href="https://wa.me/" aria-label="WhatsApp"><i class="bi bi-whatsapp"></i></a></div></div>' +
      '<div class="col-6 col-lg-2"><h3>Shop</h3><ul>' + shop + '<li><a href="' + DT_U.cart + '" data-wipe>Your cart</a></li></ul></div>' +
      '<div class="col-6 col-lg-2"><h3>Help</h3><ul><li><a href="#">Shipping &amp; delivery</a></li><li><a href="#">Returns &amp; refunds</a></li><li><a href="#">Privacy policy</a></li><li><a href="#">Terms of service</a></li><li><a href="#">FAQs</a></li></ul></div>' +
      '<div class="col-lg-4"><h3>Join the crunch club</h3><p class="small">New flavours, offers and mascot gossip. No spam, only snacks.</p>' +
      '<form class="dt-news" id="newsForm" novalidate><label class="visually-hidden" for="newsEmail">Email address</label><input id="newsEmail" type="email" required placeholder="you@email.com" autocomplete="email"><button class="btn-dt btn-dt-yellow btn-dt-sm" type="submit">Subscribe</button></form>' +
      '<p class="small mt-2 mb-0" id="newsMsg" role="status"></p>' +
      '<h3 class="mt-4">Say hello</h3><p class="mb-0"><i class="bi bi-envelope-fill me-2"></i><a href="mailto:' + D.brand.email + '">' + D.brand.email + '</a></p></div>' +
      '</div><div class="f-bottom d-flex flex-wrap justify-content-between gap-2"><span>&copy; 2026 Desitoz. All rights reserved.</span><span>' + D.brand.packLine + '.</span><span class="f-credit">Designed by <a href="https://www.dynamiclabz.net/" target="_blank" rel="noopener">Dynamic Labz</a></span></div></div></footer>';
  }
  function mountFooter() {
    var m = $('#siteFooter'); if (!m) return;
    m.innerHTML = footerHTML();
    var f = $('#newsForm', m);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#newsEmail'), msg = $('#newsMsg');
      if (!inp.checkValidity() || !inp.value) { msg.textContent = 'Oye, valid email daalo!'; inp.focus(); return; }
      msg.textContent = 'Welcome to the crunch club!'; inp.value = '';
      DT.pop(f, pick(D.flavours).slug, { count: 14 });
    });
  }

  /* ---------------- toast ---------------- */
  DT.toast = function (o) {
    var box = $('#dtToasts');
    if (!box) { box = document.createElement('div'); box.id = 'dtToasts'; box.className = 'dt-toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var f = o.slug && D.bySlug[o.slug];
    var t = document.createElement('div'); t.className = 'dt-toast';
    t.innerHTML = '<img class="t-thumb" src="' + (f ? f.packet : DT_S + 'img/brand/mascot.webp') + '" alt="" width="56" height="70"><div><div class="t-title">' + o.title + '</div><div class="t-msg">' + (o.msg || '') + '</div></div>' +
      (o.action ? '<a class="btn-dt btn-dt-sm btn-dt-yellow" href="' + o.action.href + '" data-wipe>' + o.action.label + '</a>' : '');
    box.appendChild(t);
    if (hasGsap && !reduce) gsap.from(t, { x: 140, rotate: 6, opacity: 0, duration: .6, ease: 'back.out(1.6)' });
    setTimeout(function () {
      if (hasGsap && !reduce) gsap.to(t, { x: 140, opacity: 0, duration: .35, ease: 'power2.in', onComplete: function () { t.remove(); } }); else t.remove();
    }, o.ms || 4200);
  };

  /* ---------------- fx: ingredient pop + fly to cart ---------------- */
  function fxLayer() {
    var l = $('#dtFx'); if (l) return l;
    l = document.createElement('div'); l.id = 'dtFx'; l.className = 'dt-fx'; l.setAttribute('aria-hidden', 'true'); document.body.appendChild(l); return l;
  }
  DT.pop = function (origin, slug, opts) {
    if (!hasGsap || reduce) return;
    opts = opts || {};
    var f = D.bySlug[slug], names = (f ? f.ing.concat(['makhana-1', 'chip']) : D.generic);
    var r = origin.getBoundingClientRect ? origin.getBoundingClientRect() : { left: origin.x, top: origin.y, width: 0, height: 0 };
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2, layer = fxLayer(), n = opts.count || 14;
    var ring = document.createElement('div'); ring.className = 'pop-ring';
    ring.style.cssText = 'left:' + cx + 'px;top:' + cy + 'px;width:20px;height:20px;margin:-10px 0 0 -10px;' + (f ? 'border-color:' + f.theme.bg : '');
    layer.appendChild(ring);
    gsap.to(ring, { scale: 9, opacity: 0, duration: .65, ease: 'power2.out', onComplete: function () { ring.remove(); } });
    for (var i = 0; i < n; i++) {
      (function (i) {
        var img = new Image(), s = rand(30, 66);
        img.src = ING(names[i % names.length]); img.alt = ''; img.className = 'pop-bit';
        img.style.cssText = 'left:' + cx + 'px;top:' + cy + 'px;width:' + s + 'px;margin:' + (-s / 2) + 'px 0 0 ' + (-s / 2) + 'px';
        layer.appendChild(img);
        var a = (i / n) * Math.PI * 2 + rand(-.3, .3), d = rand(70, 190);
        gsap.fromTo(img, { x: 0, y: 0, scale: 0, rotation: 0 }, {
          x: Math.cos(a) * d, y: Math.sin(a) * d - 70, scale: 1, rotation: rand(-200, 200), duration: .55, ease: 'power3.out',
          onComplete: function () {
            gsap.to(img, { y: '+=' + rand(150, 260), x: '+=' + rand(-30, 30), rotation: '+=' + rand(-240, 240), opacity: 0, scale: .6, duration: rand(.7, 1.1), ease: 'power2.in', onComplete: function () { img.remove(); } });
          }
        });
      })(i);
    }
  };
  DT.flyToCart = function (src, fromEl) {
    var cart = $('.dt-cart-btn'); if (!cart || !hasGsap || reduce) return;
    var a = fromEl.getBoundingClientRect(), b = cart.getBoundingClientRect(), layer = fxLayer();
    var img = new Image(); img.src = src; img.alt = ''; img.className = 'pop-bit';
    var w = 64; img.style.cssText = 'left:' + (a.left + a.width / 2 - w / 2) + 'px;top:' + (a.top + a.height / 2 - w * .7) + 'px;width:' + w + 'px';
    layer.appendChild(img);
    var dx = b.left + b.width / 2 - (a.left + a.width / 2) - 0, dy = b.top + b.height / 2 - (a.top + a.height / 2) - w * .2;
    var tl = gsap.timeline({ delay: .25, onComplete: function () { img.remove(); gsap.fromTo(cart, { rotate: -14, scale: 1.15 }, { rotate: 0, scale: 1, duration: .6, ease: 'elastic.out(1.2,.4)' }); } });
    tl.to(img, { x: dx, duration: .85, ease: 'power1.inOut' }, 0)
      .to(img, { y: dy, duration: .85, ease: 'back.in(1.1)' }, 0)
      .to(img, { rotation: 360, scale: .3, duration: .85, ease: 'power1.in' }, 0);
  };
  DT.addToCart = function (slug, qty, originEl) {
    var f = D.bySlug[slug]; if (!f) return;
    qty = qty || 1;
    Cart.add(slug, qty);
    if (originEl) { DT.pop(originEl, slug, { count: 16 }); DT.flyToCart(f.packet, originEl); }
    DT.toast({ title: 'Added to cart', msg: qty + ' \u00D7 ' + f.name + '. ' + pick(['Achha choice!', 'Crunch loading\u2026', 'Boss, ek aur?', 'Mast pick!']), slug: slug, action: { label: 'View cart', href: DT_U.cart } });
    if (DT.assistant) DT.assistant.say(pick(['Wah! ' + f.name + ' \u2014 mast pick!', 'Cart mein gaya. Ek aur le lo?', 'Crunch loading\u2026']), 3000);
  };

  /* ---------------- assistant mascot ---------------- */
  function mountAssistant() {
    var el = document.createElement('div'); el.className = 'dt-assistant'; el.id = 'dtAssistant';
    el.innerHTML = '<button class="dt-assist-btn" type="button" aria-label="Chat with Desi, the Desitoz mascot"><img src="' + DT_S + 'img/brand/mascot.webp" alt="" width="74" height="99"></button><div class="dt-bubble" id="dtBubble" role="status"></div>';
    document.body.appendChild(el);
    var bubble = $('#dtBubble'), timer = null;
    var idle = ['Bhook lagi? Kuch Desi ho jaaye!', 'Protein bhi, crunch bhi!', 'Ek packet se kaam nahi chalega!', 'Flavour choose kar, boss!', 'Roasted hai, fried nahi!'];
    var api = DT.assistant = {
      visible: !isHome,
      say: function (t, ms) {
        if (!api.visible) return;
        bubble.textContent = t; bubble.classList.add('is-on'); clearTimeout(timer);
        timer = setTimeout(function () { bubble.classList.remove('is-on'); }, ms || 2800);
      },
      show: function (v) { api.visible = v; el.classList.toggle('is-on', v); if (!v) bubble.classList.remove('is-on'); }
    };
    api.show(!isHome);
    $('.dt-assist-btn', el).addEventListener('click', function () {
      api.say(pick(idle), 3200);
      if (hasGsap && !reduce) { gsap.fromTo($('.dt-assist-btn', el), { rotate: -14 }, { rotate: 0, duration: .8, ease: 'elastic.out(1,.3)' }); DT.pop($('.dt-assist-btn', el), pick(D.flavours).slug, { count: 8 }); }
    });
    document.addEventListener('pointerover', function (e) {
      var h = e.target.closest && e.target.closest('[data-hint]'); if (h) api.say(h.getAttribute('data-hint'), 2600);
    });
    setInterval(function () { if (api.visible && !document.hidden && !bubble.classList.contains('is-on') && Math.random() < .6) api.say(pick(idle), 3000); }, 16000);
  }

  /* ---------------- cursor trail ---------------- */
  function mountTrail() {
    if (reduce || !hasGsap || !(window.matchMedia('(hover: hover) and (pointer: fine)').matches || /[?&]trail=1/.test(location.search))) return;
    var layer = document.createElement('div'); layer.className = 'dt-trail'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);
    var T = Object.assign({ trailSize: .6, trailSpacing: 40, trailPieces: 42, trailChips: 4, trailMakhana: 3, trailMillet: 1, trailOther: 3 }, window.DT_CONFIG || {});
    var OTHER = ['red-chilli', 'lemon', 'coriander-leaf', 'garlic', 'cheese-cubes', 'tomato-half', 'sev', 'star-anise', 'onion-rings', 'pomegranate', 'green-chilli', 'mustard', 'chilli-flakes', 'peppercorn', 'fennel', 'mint'];
    var kinds = [['chip', ['chip'], T.trailChips], ['makhana', ['makhana-1', 'makhana-2'], T.trailMakhana], ['millet', ['millet-1', 'millet-4', 'millet-5', 'millet-2', 'millet-6'], T.trailMillet], ['other', OTHER, T.trailOther]];
    var wSum = kinds.reduce(function (n, k) { return n + k[2]; }, 0) || 1, pool = [], srcs = [];
    kinds.forEach(function (k) { var n = Math.round(T.trailPieces * k[2] / wSum); for (var j = 0; j < n; j++) srcs.push(k[1][j % k[1].length]); });
    for (var s2 = srcs.length - 1; s2 > 0; s2--) { var r2 = Math.floor(Math.random() * (s2 + 1)), tmp = srcs[s2]; srcs[s2] = srcs[r2]; srcs[r2] = tmp; }
    var baseW = function (n) { return (n === 'chip' ? 66 : /^makhana/.test(n) ? 54 : /^millet/.test(n) ? 54 : 46) * T.trailSize; };
    for (var i = 0; i < srcs.length; i++) { var im = new Image(); im.src = ING(srcs[i]); im.alt = ''; im.width = baseW(srcs[i]); im.style.width = baseW(srcs[i]) + 'px'; layer.appendChild(im); pool.push(im); }
    var last = { x: -999, y: -999 };
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var dx = e.clientX - last.x, dy = e.clientY - last.y;
      if (dx * dx + dy * dy < T.trailSpacing * T.trailSpacing || !pool.length) return;
      last.x = e.clientX; last.y = e.clientY;
      var el = pool.pop(), s = rand(.55, 1.1);
      gsap.killTweensOf(el);
      gsap.set(el, { x: e.clientX, y: e.clientY, scale: 0, opacity: 1, rotation: rand(-40, 40) });
      gsap.to(el, { scale: s, duration: .22, ease: 'back.out(2.5)' });
      gsap.to(el, {
        y: e.clientY + rand(90, 180), x: e.clientX + rand(-36, 36), rotation: '+=' + rand(-140, 140), opacity: 0, duration: rand(.9, 1.4), delay: .12, ease: 'power1.in',
        onComplete: function () { pool.push(el); }
      });
    }, { passive: true });
  }

  /* ---------------- crunch meter ---------------- */
  function mountMeter() {
    if (!isHome) return;
    var m = document.createElement('div'); m.className = 'crunch-meter'; m.setAttribute('aria-hidden', 'true');
    m.innerHTML = '<img class="cm-chip" src="' + ING('makhana-1') + '" alt="" width="34" height="34"><div class="cm-track"><div class="cm-fill"></div></div><span class="cm-label">CRUNCH METER</span>';
    document.body.appendChild(m);
    var fill = $('.cm-fill', m);
    var upd = function () {
      var max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, scrollY / max) : 0;
      fill.style.height = (p * 100) + '%'; m.classList.toggle('is-max', p > .985);
    };
    window.addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* ---------------- page wipe / transitions ---------------- */
  function mountWipe() {
    var w = document.createElement('div'); w.className = 'dt-wipe'; w.id = 'dtWipe'; w.innerHTML = '<img src="' + DT_S + 'img/brand/mascot.webp" alt="" width="110" height="148">'; document.body.appendChild(w);
    var pending = null;
    try { pending = JSON.parse(sessionStorage.getItem('dtWipe') || 'null'); sessionStorage.removeItem('dtWipe'); } catch (e) { /* ignore */ }
    if (pending && hasGsap && !reduce) {
      w.style.setProperty('--wipe', pending.color || '#4a0a07');
      gsap.set(w, { clipPath: 'circle(150% at 50% 50%)' });
      gsap.to(w, { clipPath: 'circle(0% at 50% 50%)', duration: .8, ease: 'power3.inOut', delay: .1 });
    }
    window.addEventListener('pageshow', function (e) { if (e.persisted && hasGsap) gsap.set(w, { clipPath: 'circle(0% at 50% 50%)' }); });
    DT.go = function (href, color, ev) {
      if (!hasGsap || reduce) { location.href = href; return; }
      var x = ev && ev.clientX != null ? ev.clientX : innerWidth / 2, y = ev && ev.clientY != null ? ev.clientY : innerHeight / 2;
      w.style.setProperty('--wipe', color || '#4a0a07');
      try { sessionStorage.setItem('dtWipe', JSON.stringify({ color: color })); } catch (e) { /* ignore */ }
      gsap.fromTo(w, { clipPath: 'circle(0% at ' + x + 'px ' + y + 'px)' }, { clipPath: 'circle(150% at ' + x + 'px ' + y + 'px)', duration: .7, ease: 'power3.in', onComplete: function () { location.href = href; } });
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-wipe]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#') return;
      e.preventDefault();
      DT.go(href, a.getAttribute('data-wipe-color') || '#4a0a07', e);
    });
  }

  /* ---------------- anchor scrolling ---------------- */
  function mountAnchors() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href*="#"]'); if (!a || e.defaultPrevented) return;
      var url = a.getAttribute('href'), hash = url.slice(url.indexOf('#'));
      var path = url.slice(0, url.indexOf('#'));
      if (hash.length < 2 || (path && path !== DT_U.home && path !== '/')) return;
      if (!isHome && path) return;
      var t = $(hash); if (!t) return;
      e.preventDefault();
      var nav = $('#dtNav'); if (nav && nav.classList.contains('show') && window.bootstrap) bootstrap.Collapse.getOrCreateInstance(nav).hide();
      if (window.ScrollToPlugin && hasGsap && !reduce) gsap.to(window, { scrollTo: { y: t, offsetY: 64 }, duration: 1.3, ease: 'power3.inOut' });
      else t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  /* ---------------- loader (first visit, home only) ---------------- */
  function mountLoader() {
    var seen = false; try { seen = sessionStorage.getItem('dtSeen') === '1'; sessionStorage.setItem('dtSeen', '1'); } catch (e) { /* ignore */ }
    if (!isHome || seen || reduce) { DT.ready = Promise.resolve(); return; }
    var l = document.createElement('div'); l.className = 'dt-loader'; l.setAttribute('role', 'status');
    l.innerHTML = '<div><img src="' + DT_S + 'img/brand/mascot.webp" alt="" width="130" height="174"><p>Crunching&hellip;</p><div class="bar"><i></i></div></div>';
    document.body.appendChild(l);
    DT.ready = new Promise(function (res) {
      var done = false, finish = function () {
        if (done) return; done = true;
        gsap.to(l, { yPercent: -100, duration: .8, ease: 'power3.inOut', onComplete: function () { l.remove(); res(); } });
      };
      var minWait = new Promise(function (r) { setTimeout(r, 1300); });
      var loaded = new Promise(function (r) { if (document.readyState === 'complete') r(); else window.addEventListener('load', r); });
      Promise.all([minWait, loaded]).then(finish);
      setTimeout(finish, 4500);
    });
  }

  /* ---------------- boot ---------------- */
  DT.boot = function () {
    mountHeader(); mountMiniCart(); mountFooter(); mountAssistant(); mountTrail(); mountMeter(); mountWipe(); mountAnchors();
    if (hasGsap) mountLoader(); else DT.ready = Promise.resolve();
    lastCount = Cart.count(); updateBadge(false); renderMiniCart();
    window.addEventListener('load', function () { if (window.ScrollTrigger) setTimeout(function () { ScrollTrigger.refresh(); }, 200); });
  };
  DT.boot();
})();
