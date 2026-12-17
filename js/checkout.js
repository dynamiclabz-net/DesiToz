/* Desitoz — checkout (front-end demo): WhatsApp verify (auto-filled OTP) -> details -> online (5% off) or COD.
   No real OTP is sent and no real payment is taken. */
(function () {
  var D = window.DT_DATA, Cart = window.Cart, F = D.flavours;
  var $ = DT.$, $$ = DT.$$, reduce = DT.reduce, rand = DT.rand, hasGsap = typeof gsap !== 'undefined';
  var ONLINE_OFF = 5; // percent off when paying online
  var form = $('#coForm'), placing = false, done = false, verified = false, detailsOk = false;
  var pVerify = $('#pVerify'), pDetails = $('#pDetails'), pPay = $('#pPay');
  var animate = hasGsap && !reduce;

  var STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
  $('#state').innerHTML += STATES.map(function (s) { return '<option>' + s + '</option>'; }).join('');

  /* ---------- saved account details ---------- */
  var setVal = function (id, v) { var el = $('#' + id); if (el && v) el.value = v; };
  function fillAddress(a) {
    setVal('name', a.name); setVal('addr1', a.line1); setVal('addr2', a.line2); setVal('pin', a.pin); setVal('city', a.city); setVal('state', a.state);
  }
  var saved = Account.profile(), savedAddrs = Account.addresses();
  if (saved.phone) $('#phone').value = saved.phone;
  setVal('name', saved.name); setVal('email', saved.email);
  if (savedAddrs.length) {
    var sel = $('#savedAddr');
    sel.innerHTML = '<option value="">Enter a new address</option>' + savedAddrs.map(function (a) { return '<option value="' + a.id + '">' + a.label + ': ' + a.line1 + ', ' + a.city + ' ' + a.pin + '</option>'; }).join('');
    $('#savedAddrWrap').hidden = false;
    var def = Account.defaultAddress(); if (def) { sel.value = def.id; fillAddress(def); }
    sel.addEventListener('change', function () {
      var a = savedAddrs.filter(function (x) { return x.id === sel.value; })[0];
      if (a) fillAddress(a); else ['addr1', 'addr2', 'pin', 'city', 'state'].forEach(function (id) { $('#' + id).value = ''; });
    });
  }

  var digits = function (s) { return s.replace(/\D+/g, ''); };
  var isOnline = function () { return form.pay.value === 'online'; };
  var baseAfterPromo = function () { return Cart.subtotal() - Cart.discount(); };
  var onlineSave = function () { return Math.round(baseAfterPromo() * ONLINE_OFF / 100); };
  var onlineOff = function () { return isOnline() ? onlineSave() : 0; };
  var grand = function () { return Cart.total() - onlineOff(); };

  /* ---------- summary ---------- */
  function renderSummary() {
    var lines = Cart.lines(), disc = Cart.discount(), code = Cart.promo(), off = onlineOff();
    $('#coLines').innerHTML = lines.map(function (l) {
      var f = D.bySlug[l.slug];
      return '<div class="co-line"><div class="t" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt=""><span>' + l.qty + '</span></div><div><b>' + f.name + '</b><small>80 g &middot; ' + D.money(f.price) + ' each</small></div><strong>' + D.money(f.price * l.qty) + '</strong></div>';
    }).join('');
    $('#sSub').textContent = D.money(Cart.subtotal());
    $('#sDiscRow').style.display = disc ? '' : 'none';
    $('#sDisc').textContent = '\u2212' + D.money(disc); $('#sCode').textContent = code ? '(' + code + ')' : '';
    $('#sOnRow').style.display = off ? '' : 'none';
    $('#sOn').textContent = '\u2212' + D.money(off);
    var s = Cart.shipping(); $('#sShip').innerHTML = s ? D.money(s) : '<span class="free">FREE</span>';
    $('#sTotal').textContent = D.money(grand());
    $$('.save-amt').forEach(function (el) { el.textContent = D.money(onlineSave()); });
    $('#codAmt').textContent = D.money(Cart.total());
    var inp = $('#promoIn'); if (document.activeElement !== inp) inp.value = code;
    var msg = $('#promoMsg'); if (code) { msg.className = 'promo-msg ok'; msg.textContent = code + ' applied.'; }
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
    var v = $('#promoIn').value.trim(), msg = $('#promoMsg');
    if (Cart.applyPromo(v)) { if (v) DT.pop($('#promoBtn'), DT.pick(F).slug, { count: 10 }); if (!v) { msg.className = 'promo-msg'; msg.textContent = ''; } }
    else { msg.className = 'promo-msg err'; msg.textContent = 'That code is not valid.'; }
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
  function reveal(panel) {
    lock(panel, false);
    var y = panel.getBoundingClientRect().top + window.pageYOffset - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 80) - 14;
    if (animate) { gsap.to(window, { scrollTo: { y: y, autoKill: true }, duration: .8, ease: 'power3.inOut' }); gsap.fromTo(panel, { y: 24, scale: .985 }, { y: 0, scale: 1, duration: .7, ease: 'back.out(1.6)' }); }
    else window.scrollTo(0, y);
  }

  /* ---------- 1 · WhatsApp number + OTP modal ---------- */
  var phone = $('#phone'), phoneErr = $('#phoneErr');
  phone.addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 10); phoneErr.hidden = true; phone.classList.remove('is-invalid'); });
  phone.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#sendOtp').click(); } });
  var fmtPhone = function (v) { return v.slice(0, 5) + ' ' + v.slice(5); };

  var modal = $('#otpModal'), card = $('.otp-card', modal), boxes = $$('.otp-box', modal), hint = $('#otpHint'), timers = [], lastFocus = null, otpBusy = false;
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  var clearTimers = function () { timers.forEach(clearTimeout); timers = []; };

  function openModal() {
    lastFocus = document.activeElement; otpBusy = true;
    $('#otpNum').textContent = fmtPhone(phone.value);
    $('#otpAsk').hidden = false; $('#otpOk').hidden = true;
    boxes.forEach(function (b) { b.value = ''; b.classList.remove('is-on'); });
    hint.textContent = 'Sending OTP on WhatsApp\u2026';
    modal.hidden = false; document.body.style.overflow = 'hidden';
    if (animate) { gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: .25 }); gsap.fromTo(card, { y: 60, scale: .85, rotation: -2 }, { y: 0, scale: 1, rotation: 0, duration: .6, ease: 'back.out(1.7)' }); }
    card.focus();
    runOtp();
  }
  function closeModal() {
    clearTimers(); otpBusy = false;
    modal.hidden = true; document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function runOtp() {
    var k = reduce ? .15 : 1, t = 0, code = String(100000 + Math.floor(Math.random() * 900000)).split('');
    t += 1000 * k; later(function () { hint.textContent = 'OTP received on WhatsApp. Filling it in\u2026'; }, t);
    code.forEach(function (ch, i) {
      t += 340 * k;
      later(function () {
        boxes[i].value = ch; boxes[i].classList.add('is-on');
        if (animate) gsap.fromTo(boxes[i], { scale: .6, y: 8 }, { scale: 1, y: 0, duration: .35, ease: 'back.out(3)' });
      }, t);
    });
    t += 600 * k; later(function () { hint.textContent = 'Verifying\u2026'; }, t);
    t += 1000 * k; later(showSuccess, t);
    t += 2300 * k; later(function () { closeModal(); applyVerified(); }, t);
  }
  function showSuccess() {
    $('#otpAsk').hidden = true; $('#otpOk').hidden = false;
    card.setAttribute('aria-live', 'polite');
    if (animate) {
      gsap.fromTo('#otpMas', { y: 90, rotation: -35, scale: .3 }, { y: 0, rotation: 0, scale: 1, duration: 1, ease: 'elastic.out(1,.5)' });
      gsap.to('#otpMas', { y: -12, duration: .45, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1 });
      gsap.from('#otpOk h2, #otpOk p', { y: 24, opacity: 0, stagger: .12, duration: .5, ease: 'power3.out', delay: .3 });
      var r = card.getBoundingClientRect();
      for (var i = 0; i < 4; i++) (function (i) { setTimeout(function () { DT.pop({ x: r.left + rand(.2, .8) * r.width, y: r.top + rand(.1, .5) * r.height, width: 0, height: 0 }, F[i % F.length].slug, { count: 18 }); }, 150 + i * 360); })(i);
    }
  }
  $('#sendOtp').addEventListener('click', function () {
    if (!/^[6-9]\d{9}$/.test(phone.value)) {
      phoneErr.hidden = false; phone.classList.add('is-invalid'); phone.focus();
      if (animate) gsap.fromTo('#sendOtp', { x: -8 }, { x: 0, duration: .6, ease: 'elastic.out(1,.25)' });
      return;
    }
    openModal();
  });
  $('#otpCancel').addEventListener('click', closeModal);
  modal.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('#otpAsk').hidden) closeModal();
    if (e.key === 'Tab') { e.preventDefault(); ($('#otpAsk').hidden ? card : $('#otpCancel')).focus(); }
  });

  function applyVerified() {
    verified = true;
    $('#verifyIdle').hidden = true; $('#verifyDone').hidden = false;
    $('#vNum').textContent = '+91 ' + fmtPhone(phone.value);
    if (animate) gsap.from('#verifyDone', { scale: .85, opacity: 0, duration: .6, ease: 'back.out(2)' });
    setSteps(); renderPlace();
    reveal(pDetails);
    setTimeout(function () { $('#name').focus({ preventScroll: true }); }, animate ? 850 : 0);
  }
  $('#changeNum').addEventListener('click', function () {
    verified = false; detailsOk = false;
    $('#verifyDone').hidden = true; $('#verifyIdle').hidden = false;
    lock(pDetails, true); lock(pPay, true);
    setSteps(); renderPlace(); phone.focus();
  });

  /* ---------- 2 · details ---------- */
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
    detailsOk = true; setSteps(); renderPlace(); reveal(pPay);
  });
  pDetails.addEventListener('input', function () { if (detailsOk && !detailsValid()) { detailsOk = false; setSteps(); renderPlace(); } });

  /* ---------- 3 · payment ---------- */
  function syncPay() {
    var m = form.pay.value;
    $$('.pay-panel').forEach(function (p) { var on = p.getAttribute('data-panel') === m; p.hidden = !on; if (on && animate) gsap.fromTo(p, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out' }); });
    renderSummary();
  }
  $$('input[name="pay"]').forEach(function (r) { r.addEventListener('change', syncPay); });
  $('#switchOnline').addEventListener('click', function () { form.pay.value = 'online'; syncPay(); });
  syncPay();

  /* ---------- online payment window ---------- */
  var payModal = $('#payModal'), payCard = $('.otp-card', payModal);
  function showPayModal() {
    $('#payBusy').hidden = false; $('#payOk').hidden = true;
    $('#payAmt').textContent = D.money(grand());
    $('#payHint').textContent = 'Opening secure payment window\u2026';
    payModal.hidden = false; document.body.style.overflow = 'hidden';
    if (animate) { gsap.fromTo(payModal, { opacity: 0 }, { opacity: 1, duration: .25 }); gsap.fromTo(payCard, { y: 60, scale: .88 }, { y: 0, scale: 1, duration: .55, ease: 'back.out(1.7)' }); }
    payCard.focus();
  }
  payModal.addEventListener('keydown', function (e) { if (e.key === 'Tab' || e.key === 'Escape') e.preventDefault(); });
  /* Simulated payment. To go live, replace the timers with Razorpay Checkout:
     create the order on the server, open new Razorpay({ key, order_id, handler }),
     and call onPaid(paymentId) only after the server has verified the payment signature. */
  function startOnlinePayment(onPaid) {
    var k = reduce ? .15 : 1;
    showPayModal();
    setTimeout(function () { $('#payHint').textContent = 'Confirming with your bank\u2026'; }, 1400 * k);
    setTimeout(function () {
      $('#payBusy').hidden = true; $('#payOk').hidden = false;
      if (animate) {
        gsap.fromTo('#payMas', { y: 80, rotation: -30, scale: .3 }, { y: 0, rotation: 0, scale: 1, duration: 1, ease: 'elastic.out(1,.5)' });
        gsap.from('#payOk h2, #payOk p', { y: 20, opacity: 0, stagger: .1, duration: .5, ease: 'power3.out', delay: .25 });
      }
    }, 3000 * k);
    setTimeout(function () {
      payModal.hidden = true; document.body.style.overflow = '';
      onPaid('pay_' + Math.random().toString(36).slice(2, 12).toUpperCase());
    }, 4700 * k);
  }

  /* ---------- submit ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (placing || !Cart.count()) return;
    if (!verified) { DT.toast({ title: 'Pehle verify karo', msg: 'Please verify your WhatsApp number first.' }); phone.focus(); return; }
    if (!detailsValid()) { showBad(pDetails); return; }
    placing = true;
    var btn = $('#placeBtn'); btn.disabled = true;
    if (isOnline()) {
      btn.innerHTML = '<span class="spin" aria-hidden="true"></span> <span>Opening payment&hellip;</span>';
      startOnlinePayment(finish);
    } else {
      btn.innerHTML = '<span class="spin" aria-hidden="true"></span> <span>Packing your crunch&hellip;</span>';
      setTimeout(function () { finish(''); }, 1500);
    }
  });

  function finish(paymentId) {
    var lines = Cart.lines(), off = onlineOff(), total = grand(), method = isOnline() ? 'Online payment' : 'Cash on delivery';
    var addr = { name: $('#name').value.trim(), phone: phone.value, line1: $('#addr1').value.trim(), line2: $('#addr2').value.trim(), pin: $('#pin').value, city: $('#city').value.trim(), state: $('#state').value };
    var order = {
      id: 'DT-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(),
      at: new Date().toISOString(),
      lines: lines.map(function (l) { var f = D.bySlug[l.slug]; return { slug: l.slug, name: f.name, qty: l.qty, price: f.price }; }),
      subtotal: Cart.subtotal(), discount: Cart.discount(), promo: Cart.promo(), shipping: Cart.shipping(), onlineSaving: off, total: total,
      pay: isOnline() ? 'online' : 'cod', method: method, paid: isOnline(), paymentId: paymentId || '',
      tracking: 'DTX' + String(Math.floor(1e9 + Math.random() * 9e9)),
      customer: { name: addr.name, email: $('#email').value.trim(), phone: '+91' + phone.value }, address: addr
    };
    Account.addOrder(order);
    Account.setProfile({ name: addr.name, email: order.customer.email, phone: phone.value });
    if (!Account.findSame(addr)) Account.saveAddress(Object.assign({ label: 'Home', isDefault: !Account.addresses().length }, addr));
    $('#doneId').textContent = order.id; $('#doneTrack').href = 'account.html?track=' + order.id + '#orders';
    $('#doneList').innerHTML = lines.map(function (l) { var f = D.bySlug[l.slug]; return '<div class="sum-row"><span>' + l.qty + ' &times; ' + f.name + '</span><span>' + D.money(f.price * l.qty) + '</span></div>'; }).join('') +
      (off ? '<div class="sum-row"><span>Online payment discount (5%)</span><span class="free">\u2212' + D.money(off) + '</span></div>' : '') +
      '<div class="sum-row total"><span>' + (isOnline() ? 'Paid (' + method + ')' : 'To pay on delivery') + '</span><span>' + D.money(total) + '</span></div>' +
      '<p class="mt-2 mb-0 small fw-bold">Delivering to ' + addr.name + ', ' + addr.city + ' ' + addr.pin + '. Updates on WhatsApp ' + order.customer.phone + '.</p>';
    done = true; Cart.clear(); Cart.applyPromo('');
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

  setSteps(); renderSummary();
  if (animate) gsap.from('.panel, .steps, .page-title', { y: 40, opacity: 0, stagger: .08, duration: .7, ease: 'power3.out', clearProps: 'opacity,transform' });
})();
