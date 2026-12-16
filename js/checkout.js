/* Desitoz — checkout page (front-end demo: validates, then confirms; no payment is processed) */
(function () {
  var D = window.DT_DATA, Cart = window.Cart, F = D.flavours;
  var $ = DT.$, $$ = DT.$$, reduce = DT.reduce, rand = DT.rand, hasGsap = typeof gsap !== 'undefined';
  var form = $('#coForm'), placing = false, done = false;

  var STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
  $('#state').innerHTML += STATES.map(function (s) { return '<option>' + s + '</option>'; }).join('');

  /* ---------- summary ---------- */
  function renderSummary() {
    var lines = Cart.lines(), disc = Cart.discount(), code = Cart.promo();
    $('#coLines').innerHTML = lines.map(function (l) {
      var f = D.bySlug[l.slug];
      return '<div class="co-line"><div class="t" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt=""><span>' + l.qty + '</span></div><div><b>' + f.name + '</b><small>80 g &middot; ' + D.money(f.price) + ' each</small></div><strong>' + D.money(f.price * l.qty) + '</strong></div>';
    }).join('');
    $('#sSub').textContent = D.money(Cart.subtotal());
    $('#sDiscRow').style.display = disc ? '' : 'none';
    $('#sDisc').textContent = '\u2212' + D.money(disc); $('#sCode').textContent = code ? '(' + code + ')' : '';
    var s = Cart.shipping(); $('#sShip').innerHTML = s ? D.money(s) : '<span class="free">FREE</span>';
    $('#sTotal').textContent = D.money(Cart.total());
    var inp = $('#promoIn'); if (document.activeElement !== inp) inp.value = code;
    var msg = $('#promoMsg'); if (code) { msg.className = 'promo-msg ok'; msg.textContent = code + ' applied.'; }
    var empty = !lines.length && !done;
    form.classList.toggle('d-none', empty); $('#coEmpty').classList.toggle('d-none', !empty);
  }
  document.addEventListener('cart:change', function () { if (!done) renderSummary(); });
  $('#promoBtn').addEventListener('click', function () {
    var v = $('#promoIn').value.trim(), msg = $('#promoMsg');
    if (Cart.applyPromo(v)) { if (v) DT.pop($('#promoBtn'), DT.pick(F).slug, { count: 10 }); if (!v) { msg.className = 'promo-msg'; msg.textContent = ''; } }
    else { msg.className = 'promo-msg err'; msg.textContent = 'That code is not valid.'; }
  });
  $('#promoIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#promoBtn').click(); } });

  /* ---------- payment panels ---------- */
  var payReq = { upi: ['upi'], card: ['cc', 'ccname', 'ccexp', 'cccvv'], cod: [] };
  function syncPay() {
    var m = form.pay.value;
    $$('.pay-panel').forEach(function (p) { var on = p.getAttribute('data-panel') === m; p.hidden = !on; if (on && hasGsap && !reduce) gsap.fromTo(p, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out' }); });
    Object.keys(payReq).forEach(function (k) { payReq[k].forEach(function (id) { $('#' + id).required = k === m; }); });
  }
  $$('input[name="pay"]').forEach(function (r) { r.addEventListener('change', syncPay); });
  syncPay();

  var digits = function (s) { return s.replace(/\D+/g, ''); };
  $('#phone').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 10); });
  $('#pin').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 6); });
  $('#cc').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 19).replace(/(.{4})/g, '$1 ').trim(); });
  $('#ccexp').addEventListener('input', function (e) { var v = digits(e.target.value).slice(0, 4); e.target.value = v.length > 2 ? v.slice(0, 2) + '/' + v.slice(2) : v; });
  $('#cccvv').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 4); });

  function luhn(n) { var s = 0, alt = false; for (var i = n.length - 1; i >= 0; i--) { var d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return n.length >= 13 && s % 10 === 0; }
  function custom(id, ok) { var el = $('#' + id); el.setCustomValidity(ok ? '' : 'invalid'); }
  function validateCustom() {
    var m = form.pay.value;
    custom('upi', m !== 'upi' || /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test($('#upi').value.trim()));
    custom('cc', m !== 'card' || luhn(digits($('#cc').value)));
    var ex = $('#ccexp').value.match(/^(\d{2})\/(\d{2})$/), okx = false;
    if (ex) { var mm = +ex[1], yy = 2000 + +ex[2], now = new Date(); okx = mm >= 1 && mm <= 12 && (yy > now.getFullYear() || (yy === now.getFullYear() && mm >= now.getMonth() + 1)); }
    custom('ccexp', m !== 'card' || okx);
    custom('cccvv', m !== 'card' || /^\d{3,4}$/.test($('#cccvv').value));
  }
  form.addEventListener('input', function () { if (form.classList.contains('was-validated')) validateCustom(); });

  /* ---------- submit ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (placing || !Cart.count()) return;
    validateCustom();
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      var bad = form.querySelector(':invalid'); if (bad) { bad.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); bad.focus({ preventScroll: true }); }
      DT.toast({ title: 'Oye, ek minute!', msg: 'Kuch details adhoori hain. Please check the highlighted fields.' });
      if (hasGsap && !reduce) gsap.fromTo('#placeBtn', { x: -8 }, { x: 0, duration: .6, ease: 'elastic.out(1,.25)' });
      return;
    }
    placing = true;
    var btn = $('#placeBtn'); btn.disabled = true; btn.innerHTML = '<span class="spin" aria-hidden="true"></span> <span>Packing your crunch&hellip;</span>';
    setTimeout(finish, 1800);
  });

  function finish() {
    var lines = Cart.lines(), f0 = D.bySlug[lines[0].slug];
    var order = {
      id: 'DT-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(),
      lines: lines, total: Cart.total(), pay: form.pay.value,
      name: $('#fname').value + ' ' + $('#lname').value, city: $('#city').value, pin: $('#pin').value, at: new Date().toISOString()
    };
    try { localStorage.setItem('desitoz_last_order', JSON.stringify(order)); } catch (e) { /* ignore */ }
    var payLabel = { upi: 'UPI', card: 'Card', cod: 'Cash on delivery' }[order.pay];
    $('#doneId').textContent = order.id;
    $('#doneList').innerHTML = lines.map(function (l) { var f = D.bySlug[l.slug]; return '<div class="sum-row"><span>' + l.qty + ' &times; ' + f.name + '</span><span>' + D.money(f.price * l.qty) + '</span></div>'; }).join('') +
      '<div class="sum-row total"><span>Total (' + payLabel + ')</span><span>' + D.money(order.total) + '</span></div>' +
      '<p class="mt-2 mb-0 small fw-bold">Delivering to ' + order.name + ', ' + order.city + ' ' + order.pin + '</p>';
    done = true; Cart.clear(); Cart.applyPromo('');
    var d = $('#coDone'); d.classList.add('is-on'); document.body.style.overflow = 'hidden';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', '#ffc72c');
    if (hasGsap && !reduce) {
      gsap.from('.done-card', { y: 160, rotation: 6, scale: .8, opacity: 0, duration: .9, ease: 'back.out(1.6)' });
      gsap.fromTo('#doneMas', { y: 80, rotation: -30, scale: .3 }, { y: 0, rotation: 0, scale: 1, duration: 1.1, ease: 'elastic.out(1,.45)', delay: .2 });
      gsap.to('#doneMas', { y: -14, duration: .5, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.4 });
      var burst = function (i) {
        var fl = F[i % F.length], card = $('.done-card').getBoundingClientRect();
        DT.pop({ x: card.left + rand(.15, .85) * card.width, y: card.top + rand(-.05, .3) * card.height, width: 0, height: 0 }, fl.slug, { count: 20 });
      };
      for (var i = 0; i < 7; i++) (function (i) { setTimeout(function () { burst(i); }, 300 + i * 420); })(i);
    }
    $('.done-card').focus && $('.done-card').setAttribute('tabindex', '-1');
    $('.done-card').focus();
    void f0;
  }

  renderSummary();
  if (hasGsap && !reduce) gsap.from('.panel, .steps, .page-title', { y: 40, opacity: 0, stagger: .08, duration: .7, ease: 'power3.out' });
})();
