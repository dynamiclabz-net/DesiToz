/* Desitoz — cart page */
window.CartInit = function (csrf, urls) {
  var D = window.DT_DATA, Cart = window.Cart, F = D.flavours;
  var $ = DT.$, $$ = DT.$$, reduce = DT.reduce, hasGsap = typeof gsap !== 'undefined';
  var list = $('#cartList'), firstRender = true, wasFree = null, bump = null;

  function lineHTML(l) {
    var f = D.bySlug[l.slug];
    return '<article class="ci" data-slug="' + f.slug + '"><div class="ci-img" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt="" width="120" height="162"></div>' +
      '<div><h3>' + f.name + '</h3><small>Makhana &amp; millet chips &middot; 80 g &middot; ' + D.money(f.price) + ' each</small>' +
      '<div class="d-flex align-items-center flex-wrap"><div class="qty" role="group" aria-label="Quantity for ' + f.name + '"><button type="button" data-act="dec" aria-label="Decrease quantity">&minus;</button><output>' + l.qty + '</output><button type="button" data-act="inc" aria-label="Increase quantity">+</button></div>' +
      '<button type="button" class="ci-rm" data-act="rm">Remove</button></div></div>' +
      '<div class="ci-total"><span data-line>' + D.money(f.price * l.qty) + '</span><small>' + l.qty + ' &times; ' + D.money(f.price) + '</small></div></article>';
  }

  function upsell(lines) {
    var inCart = lines.map(function (l) { return l.slug; });
    var pool = F.filter(function (f) { return inCart.indexOf(f.slug) < 0; }).slice(0, 4);
    var box = $('#upsell');
    if (!pool.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<h2>Complete the set</h2><div class="row g-3">' + pool.map(function (f) {
      return '<div class="col-sm-6"><div class="up-card"><span class="u-img" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt=""></span><div><b>' + f.name + '</b><small>' + D.money(f.price) + ' &middot; 80 g</small></div><button class="btn-dt btn-dt-sm btn-dt-yellow" type="button" data-up="' + f.slug + '" aria-label="Add ' + f.name + ' to cart">Add</button></div></div>';
    }).join('') + '</div>';
  }

  function ship() {
    var left = Cart.toFree(), pct = Math.min(1, (Cart.subtotal() - Cart.discount()) / Cart.freeShipAt());
    var free = left <= 0 && Cart.subtotal() > 0;
    $('#shipMsg').textContent = free ? 'Free delivery unlocked! Bahut badhiya, boss.' : 'Add ' + D.money(left) + ' more and delivery is on us.';
    var fill = $('#shipFill'), mas = $('#shipMas'), p = Math.max(.04, Math.min(.97, pct)) * 100;
    if (hasGsap && !reduce) gsap.to(fill, { width: (pct * 100) + '%', duration: .8, ease: 'power3.out' }); else fill.style.width = (pct * 100) + '%';
    mas.style.left = p + '%';
    if (wasFree === false && free && hasGsap && !reduce) DT.pop($('.ship-track'), pickSlug(), { count: 18 });
    wasFree = free;
  }
  function pickSlug() { return DT.pick(F).slug; }

  function summary() {
    var disc = Cart.discount(), code = Cart.promo();
    $('#sSub').textContent = D.money(Cart.subtotal());
    $('#sDiscRow').style.display = disc ? '' : 'none';
    $('#sDisc').textContent = '\u2212' + D.money(disc); $('#sCode').textContent = code ? '(' + code + ')' : '';
    var s = Cart.shipping(); $('#sShip').innerHTML = s ? D.money(s) : '<span class="free">FREE</span>';
    $('#sTotal').textContent = D.money(Cart.total());
    $('#promoIn').value = code;
    var msg = $('#promoMsg'); if (code) { msg.className = 'promo-msg ok'; msg.textContent = code + ' applied. ' + Cart.coupon().label + ', nice!'; }
  }

  function render() {
    var lines = Cart.lines(), n = Cart.count();
    $('#cartWrap').classList.toggle('d-none', !lines.length); $('#cartEmpty').classList.toggle('d-none', !!lines.length);
    $('#cartSub').textContent = lines.length ? n + (n === 1 ? ' packet' : ' packets') + ' ready to crunch.' : '';
    list.innerHTML = lines.map(lineHTML).join('');
    upsell(lines); summary(); ship();
    if (hasGsap && !reduce) {
      if (firstRender) gsap.from('.ci, .ship, .sum', { y: 50, opacity: 0, stagger: .1, duration: .7, ease: 'back.out(1.4)', clearProps: 'opacity,transform' });
      if (bump) { var row = $('.ci[data-slug="' + bump + '"]'); if (row) gsap.fromTo($$('[data-line], output', row), { scale: 1.4 }, { scale: 1, duration: .5, ease: 'back.out(3)' }); bump = null; }
    }
    firstRender = false;
  }

  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var row = b.closest('.ci'), slug = row.getAttribute('data-slug'), act = b.getAttribute('data-act');
    if (act === 'inc') { bump = slug; Cart.set(slug, Cart.qtyOf(slug) + 1); }
    if (act === 'dec') { bump = slug; if (Cart.qtyOf(slug) <= 1) act = 'rm'; else Cart.set(slug, Cart.qtyOf(slug) - 1); }
    if (act === 'rm') {
      if (hasGsap && !reduce) {
        DT.pop($('.ci-img', row), slug, { count: 10 });
        gsap.to(row, { x: -90, rotation: -3, opacity: 0, scale: .92, duration: .45, ease: 'power2.in', onComplete: function () { Cart.remove(slug); } });
      } else Cart.remove(slug);
    }
  });
  $('#upsell').addEventListener('click', function (e) {
    var b = e.target.closest('[data-up]'); if (b) DT.addToCart(b.getAttribute('data-up'), 1, b);
  });
  function applyPromo() {
    var v = $('#promoIn').value.trim(), msg = $('#promoMsg'), btn = $('#promoBtn');
    btn.disabled = true;
    Cart.applyPromo(v).then(function (r) {
      btn.disabled = false;
      if (!v) { msg.className = 'promo-msg'; msg.textContent = 'Have a promo code? Pop it in above.'; return; }
      if (r.ok) { DT.pop(btn, pickSlug(), { count: 12 }); }
      else { msg.className = 'promo-msg err'; msg.textContent = r.error; if (hasGsap && !reduce) gsap.fromTo('#promoIn', { x: -8 }, { x: 0, duration: .6, ease: 'elastic.out(1,.2)' }); }
    });
  }
  $('#promoBtn').addEventListener('click', applyPromo);
  $('#promoIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } });

  document.addEventListener('cart:change', render);
  render();
};;
