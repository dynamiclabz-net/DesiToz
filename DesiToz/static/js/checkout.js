/* Desitoz — checkout.
   Logged out: WhatsApp number -> OTP -> details -> address -> payment.  Logged in: details and saved addresses are
   already filled, nothing to verify again.  Payment: online (discount from store settings) or cash on delivery.
   Orders, totals and payment are decided by the server; this file only drives the screens. */
window.CheckoutInit = function (csrf, urls) {
  var D = window.DT_DATA, Cart = window.Cart, F = D.flavours;
  var $ = DT.$, $$ = DT.$$, reduce = DT.reduce, rand = DT.rand, hasGsap = typeof gsap !== 'undefined';
  var form = $('#coForm'), placing = false, done = false, verified = false, detailsOk = false, payRevealed = false;
  var pVerify = $('#pVerify'), pDetails = $('#pDetails'), pPay = $('#pPay');
  var animate = hasGsap && !reduce;
  var settings = { onlineEnabled: true, codEnabled: true };
  var savedAddrs = [];
  var lastOrder = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  DTApi.init(csrf);
  DTApi.call('GET', 'checkout').then(function (r) {
    if (!r.ok) { return; }
    DTApi.setCsrf(r.data.csrf_token);
    settings = r.data.settings; savedAddrs = r.data.addresses || [];
    $('#state').innerHTML = '<option value="">Select</option>' + r.data.states.map(function (s) { return '<option>' + s + '</option>'; }).join('');
    Cart.adopt(r.data.cart);
    applyPayOptions();
    if (r.data.user) { DTApi.setUser(r.data.user); applyVerified(r.data.user, true); }
    renderSummary();
  });

  var setVal = function (id, v) { var el = $('#' + id); if (el && v != null) el.value = v; };
  var digits = function (s) { return s.replace(/\D+/g, ''); };
  var fmtPhone = function (v) { return v.slice(0, 5) + ' ' + v.slice(5); };
  var isOnline = function () { return form.pay.value === 'online'; };
  var onlineOff = function () { return isOnline() ? Cart.onlineSaving() : 0; };
  var grand = function () { return Cart.total() - onlineOff(); };

  /* ---------- payment options follow the store settings ---------- */
  function applyPayOptions() {
    var pct = Cart.onlinePct(), onlineRow = $('input[value="online"]').closest('.pay-opt'), codRow = $('input[value="cod"]').closest('.pay-opt');
    $$('.on-pct').forEach(function (el) { el.textContent = pct; });
    onlineRow.hidden = !settings.onlineEnabled;
    $('.pay-badge', onlineRow).hidden = pct <= 0;
    codRow.hidden = !settings.codEnabled;
    $('#switchOnline').hidden = !settings.onlineEnabled || pct <= 0;
    if (!settings.onlineEnabled && form.pay.value === 'online') form.pay.value = 'cod';
    if (!settings.codEnabled && form.pay.value === 'cod') form.pay.value = 'online';
    syncPay();
  }

  /* ---------- summary ---------- */
  function renderSummary() {
    var lines = Cart.lines(), disc = Cart.discount(), c = Cart.coupon(), off = onlineOff();
    $('#coLines').innerHTML = lines.map(function (l) {
      var f = D.bySlug[l.slug];
      return '<div class="co-line"><div class="t" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt=""><span>' + l.qty + '</span></div><div><b>' + esc(f.name) + '</b><small>' + esc(f.netWt || '80 g') + ' &middot; ' + D.money(f.price) + ' each</small></div><strong>' + D.money(f.price * l.qty) + '</strong></div>';
    }).join('');
    $('#sSub').textContent = D.money(Cart.subtotal());
    $('#sDiscRow').style.display = disc ? '' : 'none';
    $('#sDisc').textContent = '\u2212' + D.money(disc); $('#sCode').textContent = c ? '(' + c.code + ')' : '';
    $('#sOnRow').style.display = off ? '' : 'none';
    $('#sOn').textContent = '\u2212' + D.money(off);
    var s = Cart.shipping(); $('#sShip').innerHTML = s ? D.money(s) : '<span class="free">FREE</span>';
    $('#sTotal').textContent = D.money(grand());
    $$('.save-amt').forEach(function (el) { el.textContent = D.money(Cart.onlineSaving()); });
    $('#codAmt').textContent = D.money(Cart.total());
    var inp = $('#promoIn'); if (document.activeElement !== inp) inp.value = c ? c.code : '';
    var msg = $('#promoMsg'); if (c) { msg.className = 'promo-msg ok'; msg.textContent = c.code + ' applied. ' + c.label + '.'; }
    var empty = !lines.length && !done;
    form.classList.toggle('d-none', empty); $('#coEmpty').classList.toggle('d-none', !empty);
    renderPlace();
  }
  function renderPlace() {
    var btn = $('#placeBtn'), note = $('#placeNote');
    if (placing) return;
    btn.disabled = !(verified && detailsOk);
    $('#placeTxt').textContent = isOnline() ? 'Pay ' + D.money(grand()) + ' & place order' : 'Place order \u00B7 pay ' + D.money(grand()) + ' on delivery';
    note.hidden = verified && detailsOk;
    note.innerHTML = '<i class="bi bi-lock-fill" aria-hidden="true"></i> ' + (!verified ? 'Verify your WhatsApp number to begin.' : 'Add your delivery details to unlock payment.');
  }
  document.addEventListener('cart:change', function () { if (!done) renderSummary(); });
  $('#promoBtn').addEventListener('click', function () {
    var v = $('#promoIn').value.trim(), msg = $('#promoMsg'), btn = $('#promoBtn');
    btn.disabled = true;
    Cart.applyPromo(v).then(function (r) {
      btn.disabled = false;
      if (r.ok) { if (v) DT.pop(btn, DT.pick(F).slug, { count: 10 }); else { msg.className = 'promo-msg'; msg.textContent = ''; } renderSummary(); }
      else { msg.className = 'promo-msg err'; msg.textContent = r.error; }
    });
  });
  $('#promoIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#promoBtn').click(); } });

  /* ---------- step state ---------- */
  function setSteps() {
    var cur = !verified ? 1 : !detailsOk ? 2 : 3;
    $$('#coSteps li').forEach(function (li, i) {
      li.className = i < cur ? 'is-done' : i === cur ? 'is-on' : '';
      var b = $('b', li);
      if (i < cur) b.innerHTML = '<i class="bi bi-check-lg"></i>'; else b.textContent = i + 1;
    });
  }
  function lock(panel, on) {
    panel.classList.toggle('is-locked', on);
    if (on) panel.setAttribute('inert', ''); else panel.removeAttribute('inert');
  }
  function reveal(panel, quiet) {
    lock(panel, false);
    if (quiet) return;
    var y = panel.getBoundingClientRect().top + window.pageYOffset - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 80) - 14;
    if (animate) { gsap.to(window, { scrollTo: { y: y, autoKill: true }, duration: .8, ease: 'power3.inOut' }); gsap.fromTo(panel, { y: 24, scale: .985 }, { y: 0, scale: 1, duration: .7, ease: 'back.out(1.6)' }); }
    else window.scrollTo(0, y);
  }

  /* ---------- 1 · WhatsApp number + OTP ---------- */
  var phone = $('#phone'), phoneErr = $('#phoneErr');
  phone.addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 10); phoneErr.hidden = true; phone.classList.remove('is-invalid'); });
  phone.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#sendOtp').click(); } });

  $('#sendOtp').addEventListener('click', function () {
    if (!/^[6-9]\d{9}$/.test(phone.value)) {
      phoneErr.hidden = false; phone.classList.add('is-invalid'); phone.focus();
      if (animate) gsap.fromTo('#sendOtp', { x: -8 }, { x: 0, duration: .6, ease: 'elastic.out(1,.25)' });
      return;
    }
    DT.otp.start(phone.value, function (user) {
      DTApi.call('GET', 'checkout').then(function (r) {
        if (r.ok) { savedAddrs = r.data.addresses || []; settings = r.data.settings; Cart.adopt(r.data.cart); applyPayOptions(); }
        applyVerified(user, false); renderSummary();
      });
    });
  });

  function applyVerified(user, silent) {
    verified = true;
    phone.value = user.phone;
    $('#verifyIdle').hidden = true; $('#verifyDone').hidden = false;
    $('#vNum').textContent = '+91 ' + fmtPhone(user.phone);
    if (animate && !silent) gsap.from('#verifyDone', { scale: .85, opacity: 0, duration: .6, ease: 'back.out(2)' });
    setVal('name', user.name); setVal('email', user.email);
    renderSaved();
    lock(pDetails, false);
    setSteps(); renderPlace();
    if (silent && detailsValid()) {            // returning customer: details are complete, go straight to payment
      detailsOk = true; payRevealed = true; lock(pPay, false); setSteps(); renderPlace();
    } else if (!silent) {
      reveal(pDetails);
      setTimeout(function () { if (!$('#name').value) $('#name').focus({ preventScroll: true }); }, animate ? 850 : 0);
    }
  }
  $('#changeNum').textContent = 'Not you?';
  $('#changeNum').addEventListener('click', function () {
    DTApi.call('DELETE', 'session').then(function () { window.location.reload(); });
  });

  /* ---------- 2 · details + saved addresses ---------- */
  function fillAddress(a) {
    setVal('name', a.name); setVal('addr1', a.line1); setVal('addr2', a.line2 || ''); setVal('pin', a.pin); setVal('city', a.city); setVal('state', a.state);
  }
  function renderSaved() {
    var wrap = $('#savedAddrWrap'), sel = $('#savedAddr');
    if (!savedAddrs.length) { wrap.hidden = true; sel.innerHTML = ''; return; }
    sel.innerHTML = '<option value="">Enter a new address</option>' + savedAddrs.map(function (a) {
      return '<option value="' + a.id + '">' + esc(a.label) + ': ' + esc(a.line1) + ', ' + esc(a.city) + ' ' + esc(a.pin) + '</option>';
    }).join('');
    wrap.hidden = false;
    var def = savedAddrs.filter(function (a) { return a.isDefault; })[0] || savedAddrs[0];
    if (def) { sel.value = String(def.id); fillAddress(def); }
  }
  $('#savedAddr').addEventListener('change', function () {
    var a = savedAddrs.filter(function (x) { return String(x.id) === $('#savedAddr').value; })[0];
    if (a) fillAddress(a); else ['addr1', 'addr2', 'pin', 'city', 'state'].forEach(function (id) { $('#' + id).value = ''; });
    refreshDetails();
  });

  var detailIds = ['name', 'email', 'addr1', 'pin', 'city', 'state'];
  var detailsValid = function () { return detailIds.every(function (id) { return $('#' + id).checkValidity(); }); };
  $('#pin').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 6); });
  function showBad(panel, sel) {
    panel.classList.add('was-validated');
    var bad = panel.querySelector(sel || ':invalid'); if (bad) { bad.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); bad.focus({ preventScroll: true }); }
  }
  $('#contBtn').addEventListener('click', function () {
    if (!detailsValid()) {
      showBad(pDetails); DT.toast({ title: 'Oye, ek minute!', msg: 'Kuch details adhoori hain. Please check the highlighted fields.' });
      if (animate) gsap.fromTo('#contBtn', { x: -8 }, { x: 0, duration: .6, ease: 'elastic.out(1,.25)' });
      return;
    }
    detailsOk = true; payRevealed = true; setSteps(); renderPlace(); reveal(pPay);
  });
  function refreshDetails() {
    if (!payRevealed) return;
    var ok = detailsValid();
    if (ok !== detailsOk) { detailsOk = ok; setSteps(); renderPlace(); }
  }
  pDetails.addEventListener('input', refreshDetails);

  /* ---------- 3 · payment ---------- */
  function syncPay() {
    var m = form.pay.value;
    $$('.pay-panel').forEach(function (p) { var on = p.getAttribute('data-panel') === m; p.hidden = !on; if (on && animate) gsap.fromTo(p, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out' }); });
    renderSummary();
  }
  $$('input[name="pay"]').forEach(function (r) { r.addEventListener('change', syncPay); });
  $('#switchOnline').addEventListener('click', function () { form.pay.value = 'online'; syncPay(); });

  /* ---------- payment window ---------- */
  var payModal = $('#payModal'), payCard = $('.otp-card', payModal);
  function payView(name) {
    ['payBusy', 'payOk', 'payFail'].forEach(function (id) { $('#' + id).hidden = id !== name; });
  }
  function showPayModal() {
    payView('payBusy');
    $('#payAmt').textContent = D.money(lastOrder.total);
    $('#payHint').textContent = 'Opening secure payment window\u2026';
    payModal.hidden = false; document.body.style.overflow = 'hidden';
    if (animate) { gsap.fromTo(payModal, { opacity: 0 }, { opacity: 1, duration: .25 }); gsap.fromTo(payCard, { y: 60, scale: .88 }, { y: 0, scale: 1, duration: .55, ease: 'back.out(1.7)' }); }
    payCard.focus();
  }
  function hidePayModal() { payModal.hidden = true; document.body.style.overflow = ''; }
  payModal.addEventListener('keydown', function (e) { if (e.key === 'Tab' || e.key === 'Escape') e.preventDefault(); });

  /* The server creates the payment, the gateway page/window collects the money, then the server verifies it.
     With the built-in test gateway ("mock") the window is simulated here; a real gateway only needs the
     server side swapped (see Order/services/payments.py) and returns a redirectUrl we follow. */
  function startPayment() {
    var k = reduce ? .15 : 1;
    showPayModal();
    DTApi.call('POST', 'payment', { order_number: lastOrder.id }).then(function (r) {
      if (!r.ok) { payFailed(r.error); return; }
      var info = r.data.payment;
      if (info.redirectUrl) { window.location.href = info.redirectUrl; return; }
      setTimeout(function () { $('#payHint').textContent = 'Confirming with your bank\u2026'; }, 1300 * k);
      setTimeout(function () {
        var status = new URLSearchParams(location.search).get('payfail') ? 'failed' : 'success';   // ?payfail=1 tests a declined payment
        DTApi.call('PUT', 'paymentItem', { status: status, reason: 'Declined in test mode' }, info.paymentRef).then(function (c) {
          if (!c.ok) { payFailed(c.error); return; }
          if (!c.data.paid) { payFailed(c.data.reason); return; }
          Cart.adopt(c.data.cart);
          payView('payOk');
          if (animate) {
            gsap.fromTo('#payMas', { y: 80, rotation: -30, scale: .3 }, { y: 0, rotation: 0, scale: 1, duration: 1, ease: 'elastic.out(1,.5)' });
            gsap.from('#payOk h2, #payOk p', { y: 20, opacity: 0, stagger: .1, duration: .5, ease: 'power3.out', delay: .25 });
          }
          setTimeout(function () { hidePayModal(); finish(c.data.order); }, 1700 * k);
        });
      }, 2800 * k);
    });
  }
  function payFailed(reason) {
    payView('payFail');
    $('#payFailMsg').textContent = reason || 'The payment did not go through.';
  }
  $('#payRetry').addEventListener('click', startPayment);
  $('#payClose').addEventListener('click', function () {
    hidePayModal(); placing = false;
    var btn = $('#placeBtn'); btn.innerHTML = '<span id="placeTxt">Place order</span>';
    DT.toast({ title: 'Order saved', msg: 'Your order is waiting for payment. You can pay from your account page.', action: { label: 'My orders', href: DT_U.account + '#orders' } });
    renderPlace();
  });

  /* ---------- submit ---------- */
  function payload() {
    return {
      name: $('#name').value.trim(), email: $('#email').value.trim(),
      payment_method: isOnline() ? 'online' : 'cod',
      address_id: $('#savedAddr').value || null,
      address: { name: $('#name').value.trim(), phone: phone.value, line1: $('#addr1').value.trim(), line2: $('#addr2').value.trim(), pin: $('#pin').value, city: $('#city').value.trim(), state: $('#state').value }
    };
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (placing || !Cart.count()) return;
    if (!verified) { DT.toast({ title: 'Pehle verify karo', msg: 'Please verify your WhatsApp number first.' }); phone.focus(); return; }
    if (!detailsValid()) { showBad(pDetails); return; }
    placing = true;
    var btn = $('#placeBtn'); btn.disabled = true;
    btn.innerHTML = '<span class="spin" aria-hidden="true"></span> <span>' + (isOnline() ? 'Opening payment&hellip;' : 'Packing your crunch&hellip;') + '</span>';
    DTApi.call('POST', 'checkout', payload()).then(function (r) {
      if (!r.ok) {
        placing = false; btn.innerHTML = '<span id="placeTxt">Place order</span>'; renderPlace();
        if (r.loggedOut) { DT.toast({ title: 'Please sign in again', msg: 'Your session ended. Verify your number to continue.' }); window.location.reload(); return; }
        DT.toast({ title: 'Oye, ek minute!', msg: r.error });
        return;
      }
      lastOrder = r.data.order;
      DTApi.setUser(r.data.user);
      if (r.data.address) { savedAddrs = savedAddrs.filter(function (a) { return a.id !== r.data.address.id; }).concat([r.data.address]); }
      if (r.data.needsPayment) startPayment();
      else { Cart.adopt(r.data.cart); finish(r.data.order); }
    });
  });

  function finish(order) {
    lastOrder = order;
    var paid = order.pay === 'online';
    $('#doneId').textContent = order.id; $('#doneTrack').href = DT_U.account + '?track=' + order.id + '#orders';
    $('#doneList').innerHTML = order.lines.map(function (l) { return '<div class="sum-row"><span>' + l.qty + ' &times; ' + esc(l.name) + '</span><span>' + D.money(l.price * l.qty) + '</span></div>'; }).join('') +
      (order.onlineSaving ? '<div class="sum-row"><span>Online payment discount (' + Cart.onlinePct() + '%)</span><span class="free">\u2212' + D.money(order.onlineSaving) + '</span></div>' : '') +
      '<div class="sum-row total"><span>' + (paid ? 'Paid (' + order.method + ')' : 'To pay on delivery') + '</span><span>' + D.money(order.total) + '</span></div>' +
      '<p class="mt-2 mb-0 small fw-bold">Delivering to ' + esc(order.address.name) + ', ' + esc(order.address.city) + ' ' + esc(order.address.pin) + '. Updates on WhatsApp +91 ' + esc(order.customer.phone) + (order.customer.email ? ' and ' + esc(order.customer.email) : '') + '.</p>';
    done = true;
    var d = $('#coDone'); d.classList.add('is-on'); document.body.style.overflow = 'hidden';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', '#ffc72c');
    if (animate) {
      gsap.from('.done-card', { y: 160, rotation: 6, scale: .8, opacity: 0, duration: .9, ease: 'back.out(1.6)' });
      gsap.fromTo('#doneMas', { y: 80, rotation: -30, scale: .3 }, { y: 0, rotation: 0, scale: 1, duration: 1.1, ease: 'elastic.out(1,.45)', delay: .2 });
      gsap.to('#doneMas', { y: -14, duration: .5, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.4 });
      var burst = function (i) {
        var fl = F[i % F.length], c = $('.done-card').getBoundingClientRect();
        DT.pop({ x: c.left + rand(.15, .85) * c.width, y: c.top + rand(-.05, .3) * c.height, width: 0, height: 0 }, fl.slug, { count: 20 });
      };
      for (var i = 0; i < 7; i++) (function (i) { setTimeout(function () { burst(i); }, 300 + i * 420); })(i);
    }
    $('.done-card').setAttribute('tabindex', '-1');
    $('.done-card').focus();
  }

  $('#state').innerHTML = '<option value="">Select</option>' + (DT_BOOT.states || []).map(function (s) { return '<option>' + s + '</option>'; }).join('');
  applyPayOptions();
  setSteps(); renderSummary();
  if (animate) gsap.from('.panel, .steps, .page-title', { y: 40, opacity: 0, stagger: .08, duration: .7, ease: 'power3.out', clearProps: 'opacity,transform' });
};
