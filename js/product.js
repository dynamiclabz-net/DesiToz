/* Desitoz — product detail page: one layout, every flavour re-themes it */
(function () {
  var D = window.DT_DATA, F = D.flavours, N = F.length, Cart = window.Cart;
  var $ = DT.$, $$ = DT.$$, rand = DT.rand, reduce = DT.reduce, ING = DT.ing;
  var hasGsap = typeof gsap !== 'undefined';
  var DEF = { bg: '#FFC72C', bg2: '#F7A21B', on: '#4A0A07' };
  var main = $('#main'), hero = $('#pdHero'), bgA = $('#pdBgA'), bgB = $('#pdBgB'), ghost = $('#pdGhost'), floaters = $('#pdFloaters');
  var wrap = $('#pdPacketWrap'), packet = $('#pdPacket'), fan = $('#pdFan'), orbit = $('#pdOrbit');
  var buy = $('#pdBuy'), addBtn = $('#pdAdd'), nowBtn = $('#pdNow'), qVal = $('#qVal'), sticky = $('#pdSticky');
  var cur = null, qty = 1, first = true;

  var mk = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var imgEl = function (n) { var i = new Image(); i.src = ING(n); i.alt = ''; return i; };

  /* static content */
  $('#freeAt').textContent = D.money(D.brand.freeShipAt);
  $$('.free-at').forEach(function (e) { e.textContent = D.money(D.brand.freeShipAt); });
  $('#shipFee').textContent = D.money(D.brand.shipFee);
  $('#pdFacts').innerHTML = D.labelFacts.map(function (f) {
    return '<div class="col-6 col-lg"><div class="fact"><i class="bi ' + f.icon + '"></i><h3>' + f.title + '</h3><p>' + f.text + '</p></div></div>';
  }).join('');
  var flavBox = $('#pdFlav');
  F.forEach(function (f) {
    var b = mk('button', 'pf', '<img src="' + f.packet + '" alt="" width="46" height="62">');
    b.type = 'button'; b.setAttribute('data-slug', f.slug); b.setAttribute('aria-label', f.name); b.setAttribute('aria-pressed', 'false'); b.setAttribute('data-hint', f.hint);
    b.addEventListener('click', function (e) { show(f.slug, e); });
    flavBox.appendChild(b);
  });
  var fanItems = F.map(function (f, i) {
    var b = mk('button', 'fan-p', '<img src="' + f.packet + '" alt="" width="760" height="1025">');
    b.type = 'button'; b.style.cssText = 'background:none;border:0;padding:0'; b.setAttribute('aria-label', 'Choose ' + f.name); b.setAttribute('data-hint', f.hint);
    b.addEventListener('click', function (e) { show(f.slug, e); });
    fan.appendChild(b);
    var t = i - (N - 1) / 2; b.style.zIndex = Math.round(20 - Math.abs(t) * 3);
    return { el: b, t: t };
  });
  var layoutFan = function () {
    var vw = window.innerWidth, pw = vw < 992 ? Math.max(190, Math.min(300, vw * .52)) : Math.max(220, Math.min(420, vw * .3));
    fanItems.forEach(function (p) { gsap.set(p.el, { xPercent: -50, yPercent: -50, x: p.t * pw * .19, y: Math.pow(Math.abs(p.t), 1.5) * 14, rotation: p.t * 7 }); });
  };

  function gradient(t) { return 'radial-gradient(circle at 32% 46%, color-mix(in srgb, ' + t.bg + ' 70%, #fff) 0, ' + t.bg + ' 45%, ' + t.bg2 + ' 100%)'; }

  /* floating ingredients + orbit */
  var FPOS = [[3, 12, 1.1, -14], [12, 68, 1.3, 18], [27, 4, .8, 10], [40, 90, .9, -20], [56, 4, .9, 12], [66, 88, 1, -8], [90, 9, 1.2, 20], [95, 46, 1, -12], [84, 80, 1.3, 14], [5, 42, .9, 6], [75, 2, .8, -22], [48, 94, .8, 8]];
  function buildFloaters(f, animate) {
    $$('.pd-fl', floaters).forEach(function (el) {
      if (hasGsap && animate && !reduce) gsap.to(el, { scale: 0, rotation: '+=120', opacity: 0, duration: .3, ease: 'back.in(2)', onComplete: function () { el.remove(); } }); else el.remove();
    });
    var names = f ? f.ing.concat(['makhana-1', 'chip', 'makhana-2', 'makhana-1', 'chip', 'makhana-2']) : ['makhana-1', 'chip', 'red-chilli', 'coriander-leaf', 'mint', 'makhana-2', 'garlic', 'cheese-cubes', 'tomato-half', 'star-anise', 'makhana-1', 'chip'];
    var count = window.innerWidth < 768 ? 7 : FPOS.length;
    for (var i = 0; i < count; i++) {
      var p = FPOS[i], el = mk('div', 'pd-fl'), inn = mk('div', 'fl-' + 'abc'.charAt(i % 3)), im = imgEl(names[i % names.length]);
      inn.style.animationDuration = rand(5, 8) + 's'; inn.style.animationDelay = (-rand(0, 5)) + 's';
      el.style.cssText = 'left:' + p[0] + '%;top:' + p[1] + '%;--s:' + p[2];
      inn.appendChild(im); el.appendChild(inn); floaters.appendChild(el);
      if (hasGsap && !reduce) {
        if (animate) gsap.fromTo(el, { x: window.innerWidth * (.3 - p[0] / 100), y: window.innerHeight * (.4 - p[1] / 100), scale: 0, rotation: rand(-200, 200) }, { x: 0, y: 0, scale: 1, rotation: p[3], duration: 1, ease: 'back.out(1.5)', delay: .3 + i * .04 });
        else gsap.set(el, { rotation: p[3] });
      }
    }
  }
  function buildOrbit(f) {
    orbit.innerHTML = '';
    if (!f) return;
    var names = f.ing.concat(['makhana-1']);
    names.forEach(function (n, i) { var o = mk('div', 'pd-orb'); o.style.setProperty('--a', (i * 360 / names.length) + 'deg'); o.appendChild(imgEl(n)); orbit.appendChild(o); });
  }

  /* main re-theme */
  function show(slug, ev) {
    var f = D.bySlug[slug] || null;
    if (!first && f && cur === f.slug) return;
    var t = f ? f.theme : DEF, animate = !first && hasGsap && !reduce;
    cur = f ? f.slug : null; qty = 1; qVal.textContent = 1;

    [main, hero].forEach(function (el) { el.style.setProperty('--t-bg', t.bg); el.style.setProperty('--t-bg2', t.bg2); el.style.setProperty('--t-on', t.on); });
    main.classList.toggle('tone-dark', !!(f && f.theme.tone === 'dark'));
    var g = gradient(t);
    if (!animate) bgA.style.background = g;
    else {
      var r = hero.getBoundingClientRect(), ox = r.width * .35, oy = r.height * .5;
      if (ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect) { var pr = ev.currentTarget.getBoundingClientRect(); ox = pr.left - r.left + pr.width / 2; oy = pr.top - r.top + pr.height / 2; }
      bgB.style.background = g; gsap.killTweensOf(bgB);
      gsap.fromTo(bgB, { opacity: 1, clipPath: 'circle(0px at ' + ox + 'px ' + oy + 'px)' }, { clipPath: 'circle(' + Math.hypot(r.width, r.height) + 'px at ' + ox + 'px ' + oy + 'px)', duration: 1, ease: 'power3.inOut', onComplete: function () { bgA.style.background = g; gsap.set(bgB, { opacity: 0, clipPath: 'none' }); } });
    }
    document.querySelector('meta[name="theme-color"]').setAttribute('content', t.bg);
    ghost.textContent = f ? f.name : 'Desitoz';
    if (animate) gsap.fromTo(ghost, { yPercent: -50 + 30, opacity: 0 }, { yPercent: -50, opacity: 1, duration: .9, ease: 'power3.out' });

    // stage
    var has = !!f;
    wrap.style.display = has ? '' : 'none'; fan.style.display = has ? 'none' : ''; $('.pd-halo').style.opacity = 1;
    if (has) {
      if (!animate) { packet.src = f.packet; packet.alt = f.name + ' — Desitoz makhana & multigrain crunchies, 80 g'; }
      else {
        gsap.timeline().to(wrap, { rotationY: -90, scale: .7, x: -60, duration: .28, ease: 'power2.in', overwrite: true })
          .add(function () { packet.src = f.packet; packet.alt = f.name + ' — Desitoz makhana & multigrain crunchies, 80 g'; })
          .fromTo(wrap, { rotationY: 90, scale: .7, x: 60 }, { rotationY: 0, scale: 1, x: 0, duration: .85, ease: 'back.out(1.8)' });
        DT.pop(wrap, f.slug, { count: 14 });
      }
    } else layoutFan();
    buildOrbit(f); buildFloaters(f, animate);

    // info
    var tags = f ? f.tags : ['Roasted, not fried', 'No palm oil', 'No maida', 'Gluten free'];
    $('#pdTags').innerHTML = tags.map(function (x) { return '<span class="tag-chip">' + x + '</span>'; }).join('');
    $('#pdName').textContent = f ? f.name : 'Pick your flavour';
    $('#pdSub').textContent = f ? 'Makhana & multigrain crunchies \u00B7 80 g' : 'Desitoz makhana & multigrain crunchies';
    $('#pdPrice').textContent = (f ? '' : 'From ') + D.money(f ? f.price : F[0].price);
    $('#pdDesc').textContent = f ? f.desc : 'Five desi flavours of roasted makhana & multigrain crunchies. Tap a pack to see its story, what is inside and the price.';
    $('#pdTaste').className = 'pd-taste';
    $('#pdTaste').innerHTML = f ? f.inside.map(function (x) { return '<span><img src="' + ING(x[1]) + '" alt="">' + x[0] + '</span>'; }).join('') : '';
    $$('.pf', flavBox).forEach(function (b) { var on = f && b.getAttribute('data-slug') === f.slug; b.classList.toggle('is-active', !!on); b.setAttribute('aria-pressed', !!on); });
    buy.classList.toggle('is-locked', !f); addBtn.disabled = !f; nowBtn.disabled = !f;
    $('span', addBtn).textContent = f ? 'Add to cart' : 'Pick a flavour first';
    if (animate) gsap.fromTo('#pdInfo > *', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .6, stagger: .05, ease: 'power3.out', overwrite: true });

    // lower sections
    $('#insideSec').style.display = f ? '' : 'none';
    $('#pdInside').innerHTML = f ? f.inside.map(function (x) { return '<figure><div class="circ"><img src="' + ING(x[1]) + '" alt=""></div><figcaption>' + x[0] + '</figcaption></figure>'; }).join('') : '';
    $('#accFlav').textContent = f ? f.name : 'flavour';
    $('#pdNutri tbody').innerHTML = f && f.nutrition ? f.nutrition.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') : '';
    renderRelated();
    $('#bcName').textContent = f ? f.name : 'Pick a flavour';
    document.title = f ? f.name + ' Makhana & Multigrain Crunchies | Desitoz' : 'Shop Desitoz Makhana & Multigrain Crunchies';
    try { history.replaceState(null, '', f ? '?f=' + f.slug : location.pathname); } catch (e) { /* file:// */ }

    // sticky bar
    sticky.style.display = ''; $('#stName').textContent = f ? f.name : 'Pick a flavour'; $('#stPrice').textContent = f ? D.money(f.price) + ' \u00B7 80 g' : 'Tap a pack above';
    $('#stAdd').disabled = !f;
    first = false;
  }

  function renderRelated() {
    var items = F.filter(function (f) { return f.slug !== cur; });
    var cls = items.length > 4 ? 'col-6 col-md-4 col-lg' : 'col-6 col-lg-3';
    var box = $('#pdRelated');
    box.innerHTML = items.map(function (f) {
      return '<div class="' + cls + '"><a class="rel-card" href="product.html?f=' + f.slug + '" data-slug="' + f.slug + '" data-hint="' + f.hint + '"><div class="rel-img" style="--c:' + f.theme.bg + '"><img src="' + f.packet + '" alt="" width="260" height="350" loading="lazy"></div><div class="rel-body"><div><b>' + f.name + '</b><small>' + D.money(f.price) + ' &middot; 80 g</small></div><i class="bi bi-arrow-right-circle-fill fs-3"></i></div></a></div>';
    }).join('');
    $$('.rel-card', box).forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault(); show(a.getAttribute('data-slug'), e);
        if (window.ScrollToPlugin && hasGsap && !reduce) gsap.to(window, { scrollTo: 0, duration: 1, ease: 'power3.inOut' }); else window.scrollTo(0, 0);
      });
    });
    if (hasGsap && !reduce && window.ScrollTrigger) gsap.from($$('.rel-card', box), { y: 60, opacity: 0, stagger: .08, duration: .7, ease: 'back.out(1.4)', scrollTrigger: { trigger: box, start: 'top 90%', once: true } });
  }

  /* actions */
  var step = function (d) {
    qty = Math.max(1, Math.min(20, qty + d)); qVal.textContent = qty;
    if (hasGsap && !reduce) gsap.fromTo(qVal, { scale: 1.5 }, { scale: 1, duration: .45, ease: 'back.out(3)' });
  };
  $('#qMinus').addEventListener('click', function () { step(-1); });
  $('#qPlus').addEventListener('click', function () { step(1); });
  addBtn.addEventListener('click', function () { if (cur) DT.addToCart(cur, qty, addBtn); });
  $('#stAdd').addEventListener('click', function () { if (cur) DT.addToCart(cur, qty, $('#stAdd')); });
  nowBtn.addEventListener('click', function (e) { if (!cur) return; Cart.add(cur, qty); DT.go('checkout.html', D.bySlug[cur].theme.bg, e); });

  /* boot */
  var q = new URLSearchParams(location.search).get('f');
  show(D.bySlug[q] ? q : null);
  if (hasGsap && !reduce) {
    DT.ready.then(function () {
      if (cur) gsap.from(wrap, { y: -window.innerHeight * .7, rotation: -12, opacity: 0, duration: 1.3, ease: 'bounce.out' });
      else gsap.from(fanItems.map(function (p) { return p.el; }), { y: window.innerHeight * .6, opacity: 0, stagger: .1, duration: .9, ease: 'back.out(1.4)' });
      gsap.from('.pd-crumbs, #pdInfo > *', { y: 30, opacity: 0, stagger: .06, duration: .7, ease: 'power3.out', delay: .2 });
    });
    if (window.ScrollTrigger) {
      gsap.to(floaters, { yPercent: -14, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.from('.fact', { y: 50, opacity: 0, stagger: .1, duration: .7, ease: 'back.out(1.5)', scrollTrigger: { trigger: '#pdFacts', start: 'top 85%' } });
    }
  }
  window.addEventListener('resize', function () { if (!cur) layoutFan(); });
})();
