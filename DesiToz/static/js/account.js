/* Desitoz — account page: sign in with OTP, past orders, tracking, invoices, saved addresses and personal details.
   Everything comes from the server (orders, addresses, profile); nothing is stored in the browser. */
window.AccountInit = function (csrf, urls) {
  var D = window.DT_DATA, Cart = window.Cart;
  var $ = DT.$, $$ = DT.$$, reduce = DT.reduce, hasGsap = typeof gsap !== 'undefined', animate = hasGsap && !reduce;
  var params = new URLSearchParams(location.search);

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var digits = function (s) { return s.replace(/\D+/g, ''); };
  var fmtDate = function (d) { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
  var fmtDT = function (d) { return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
  var itemCount = function (o) { return o.lines.reduce(function (n, l) { return n + l.qty; }, 0); };

  DTApi.init(csrf);
  var user = DTApi.user, orders = [], addresses = [];
  $('#aState').innerHTML += (DT_BOOT.states || []).map(function (s) { return '<option>' + s + '</option>'; }).join('');

  /* ---------- signed out: ask for the number right here ---------- */
  var loginBox = $('#acLogin'), tabsBox = $('#acTabs'), panels = $$('[data-panel-wrap]');
  function showSignedOut() {
    loginBox.hidden = false; tabsBox.hidden = true; panels.forEach(function (p) { p.hidden = true; });
    $('#acTitle').textContent = 'Sign in'; $('#acSub').textContent = 'Use your WhatsApp number to see your orders, addresses and details.';
  }
  var lphone = $('#loginPhone'), lerr = $('#loginPhoneErr');
  lphone.addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 10); lerr.hidden = true; });
  lphone.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#loginSend').click(); } });
  $('#loginSend').addEventListener('click', function () {
    if (!/^[6-9]\d{9}$/.test(lphone.value)) { lerr.hidden = false; lphone.focus(); return; }
    DT.otp.start(lphone.value, function () { window.location.reload(); });   // reload = fresh page with the new session + CSRF token
  });

  /* ---------- tabs ---------- */
  var tabs = $$('.ac-tabs [role="tab"]'), TAB_IDS = ['orders', 'addresses', 'profile'];
  function setTab(name, focus) {
    if (TAB_IDS.indexOf(name) < 0) name = 'orders';
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $('#sec-' + t.getAttribute('data-tab')).hidden = !on;
      if (on && focus) t.focus();
    });
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + name);
    var sec = $('#sec-' + name);
    if (animate) gsap.fromTo(sec, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: 'power3.out', clearProps: 'opacity,transform' });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { setTab(t.getAttribute('data-tab')); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
      if (n === null) return; e.preventDefault(); setTab(TAB_IDS[(n + tabs.length) % tabs.length], true);
    });
  });

  /* ---------- header ---------- */
  function renderHead() {
    var first = ((user && user.name) || '').trim().split(/\s+/)[0];
    $('#acTitle').textContent = first ? 'Namaste, ' + first + '!' : 'My account';
    $('#acSub').textContent = first ? 'Your orders, addresses and details, all in one place.' : 'Add your name in the Profile tab so we can greet you properly.';
  }

  /* ---------- orders ---------- */
  function stageOf(o) { return { k: o.stageKey, t: o.stageKey === 'pending' ? 'Awaiting payment' : o.stageKey === 'cancelled' ? 'Cancelled' : o.stages[o.stageIndex].t }; }
  function payLabel(o) { return o.pay === 'online' ? (o.paid ? 'Paid online' : o.paymentStatus === 'refund_pending' ? 'Refund pending' : 'Online payment') : 'Pay on delivery'; }
  function renderOrders() {
    var wrap = $('#orderList');
    if (!orders.length) {
      wrap.innerHTML = '<div class="empty"><img src="' + DT_S + 'img/brand/mascot.webp" alt="" width="140" height="188"><h2>No orders yet</h2><p class="mb-4">Your crunchy history starts with the first packet.</p><a class="btn-dt btn-dt-lg" href="' + DT_U.product + '" data-wipe>Pick a flavour</a></div>';
      return;
    }
    wrap.innerHTML = orders.map(function (o) {
      var st = stageOf(o), done = st.k === 'delivered';
      var items = o.lines.map(function (l) {
        var f = D.bySlug[l.slug], inner = f
          ? '<span class="ord-it" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt=""></span>'
          : '<span class="ord-it"></span>';
        var info = '<span class="ord-ln-t"><b>' + esc(l.name) + '</b><small>80 g &middot; ' + l.qty + ' &times; ' + D.money(l.price) + '</small></span><strong>' + D.money(l.price * l.qty) + '</strong>';
        return f
          ? '<a class="ord-ln" href="' + DT_U.product + '?f=' + f.slug + '" data-wipe data-wipe-color="' + f.theme.bg + '" aria-label="View ' + esc(l.name) + '">' + inner + info + '<i class="bi bi-chevron-right" aria-hidden="true"></i></a>'
          : '<div class="ord-ln">' + inner + info + '</div>';
      }).join('');
      var actions = '<button type="button" class="btn-dt btn-dt-sm" data-act="track"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i> Track order</button>' +
        (o.canPay ? '<button type="button" class="btn-dt btn-dt-sm" data-act="pay"><i class="bi bi-lightning-charge-fill" aria-hidden="true"></i> Pay now</button>' : '') +
        (o.hasInvoice ? '<button type="button" class="btn-dt btn-dt-sm btn-dt-yellow" data-act="invoice"><i class="bi bi-file-earmark-arrow-down-fill" aria-hidden="true"></i> Invoice</button>' : '') +
        '<button type="button" class="co-link" data-act="reorder">Order again</button>' +
        (o.canCancel ? '<button type="button" class="co-link addr-del" data-act="cancel">Cancel order</button>' : '');
      return '<article class="ord" data-id="' + esc(o.id) + '" aria-label="Order ' + esc(o.id) + '">' +
        '<header class="ord-h"><div><h3 class="ord-id">' + esc(o.id) + '</h3><small>Placed ' + fmtDate(o.at) + ' &middot; ' + itemCount(o) + (itemCount(o) === 1 ? ' packet' : ' packets') + '</small></div><span class="ord-st st-' + st.k + '">' + (done ? '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> ' : '') + esc(st.t) + '</span></header>' +
        '<div class="ord-body"><div class="ord-items">' + items + '</div><div class="ord-sum"><small>Order total</small><strong>' + D.money(o.total) + '</strong><small>' + payLabel(o) + '</small></div></div>' +
        '<footer class="ord-f">' + actions + '</footer></article>';
    }).join('');
  }
  var armedCancel = null;
  $('#orderList').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]'); if (!btn) return;
    var id = btn.closest('.ord').getAttribute('data-id'), o = orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    var act = btn.getAttribute('data-act');
    if (act === 'track') openTrack(id, btn);
    if (act === 'invoice') downloadInvoice(o);
    if (act === 'pay') window.location.href = DT_U.paymentCallback + '?order=' + encodeURIComponent(o.id);
    if (act === 'reorder') {
      o.lines.forEach(function (l) { if (D.bySlug[l.slug]) Cart.add(l.slug, l.qty); });
      DT.toast({ title: 'Back in your stash', msg: 'Those packets are in your cart again.', action: { label: 'View cart', href: DT_U.cart } });
    }
    if (act === 'cancel') {
      if (armedCancel === btn) {
        armedCancel = null;
        DTApi.call('PUT', 'orderItem', { action: 'cancel' }, id).then(function (r) {
          if (!r.ok) { DT.toast({ title: 'Could not cancel', msg: r.error }); return; }
          orders = orders.map(function (x) { return x.id === id ? r.data.order : x; }); renderOrders();
          DT.toast({ title: 'Order cancelled', msg: id + ' has been cancelled.' });
        });
        return;
      }
      armedCancel = btn; btn.textContent = 'Tap again to cancel';
      setTimeout(function () { if (armedCancel === btn) { armedCancel = null; btn.textContent = 'Cancel order'; } }, 3000);
    }
  });

  /* ---------- tracking modal ---------- */
  var modal = $('#trackModal'), mCard = $('.trk-card', modal), lastFocus = null, openId = null;
  function trackHTML(o) {
    var a = o.address, idx = o.stageIndex, st = stageOf(o), cancelled = o.stageKey === 'cancelled', pending = o.stageKey === 'pending', last = idx === o.stages.length - 1;
    var tl = o.stages.map(function (s, i) {
      var cls = cancelled || pending ? '' : i < idx ? 'is-done' : i === idx ? 'is-now' : '';
      var when = s.at && !cancelled && !pending ? fmtDT(s.at) : (cancelled ? '' : 'Expected soon');
      return '<li class="' + cls + '"' + (i === idx && !cancelled && !pending ? ' aria-current="step"' : '') + '><i class="tl-dot" aria-hidden="true"></i><div><b>' + esc(s.t) + '</b><small>' + when + '</small>' + (i === idx && !cancelled && !pending ? '<p>' + esc(s.d) + '</p>' : '') + '</div></li>';
    }).join('');
    var note = cancelled ? '<p class="trk-note">This order was cancelled.' + (o.paymentStatus === 'refund_pending' ? ' Your refund is being processed.' : '') + '</p>'
      : pending ? '<p class="trk-note">We are waiting for your payment before we start packing.</p>' : '';
    var tracking = o.tracking
      ? '<div><small>Tracking ID</small><b>' + esc(o.tracking) + '</b>' + (o.courier ? '<small>' + esc(o.courier) + '</small>' : '') + '</div>'
      : '<div><small>Tracking ID</small><b>Not yet shipped</b></div>';
    var when2 = o.eta ? '<div><small>' + (last ? 'Delivered' : 'Expected by') + '</small><b>' + fmtDate(o.eta) + '</b></div>' : '';
    return '<h2 id="trkTitle" class="trk-t">Track order</h2>' +
      '<p class="trk-meta"><b>' + esc(o.id) + '</b> &middot; <span class="ord-st st-' + st.k + '">' + esc(st.t) + '</span></p>' + note +
      '<div class="trk-row">' + tracking + when2 + '</div>' +
      (o.trackingUrl ? '<p class="mb-2"><a class="co-link" href="' + esc(o.trackingUrl) + '" target="_blank" rel="noopener">Track on the courier site <i class="bi bi-box-arrow-up-right"></i></a></p>' : '') +
      '<ol class="tl" aria-label="Delivery progress">' + tl + '</ol>' +
      '<div class="trk-addr"><small>Delivering to</small><b>' + esc(a.name) + '</b><span>' + esc(a.line1) + (a.line2 ? ', ' + esc(a.line2) : '') + '<br>' + esc(a.city) + ', ' + esc(a.state) + ' ' + esc(a.pin) + '</span></div>' +
      (o.hasInvoice ? '<div class="d-flex flex-wrap align-items-center gap-3 mt-3"><button type="button" class="btn-dt btn-dt-sm btn-dt-yellow" id="trkInvoice"><i class="bi bi-file-earmark-arrow-down-fill" aria-hidden="true"></i> Invoice</button></div>' : '');
  }
  function openTrack(id, from) {
    var o = orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    openId = id; lastFocus = from || document.activeElement;
    $('#trkBody').innerHTML = trackHTML(o);
    $('.trk-scroll', modal).scrollTop = 0;
    modal.hidden = false; document.body.style.overflow = 'hidden';
    if (animate) { gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: .25 }); gsap.fromTo(mCard, { y: 50, scale: .92 }, { y: 0, scale: 1, duration: .5, ease: 'back.out(1.5)' }); gsap.from('.tl li', { x: -16, opacity: 0, stagger: .07, duration: .4, delay: .2, ease: 'power2.out' }); }
    mCard.focus();
  }
  function closeTrack() { modal.hidden = true; openId = null; document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $('#trkClose').addEventListener('click', closeTrack);
  modal.addEventListener('click', function (e) {
    if (e.target === modal) closeTrack();
    var o = openId && orders.filter(function (x) { return x.id === openId; })[0];
    if (o && e.target.closest('#trkInvoice')) downloadInvoice(o);
  });
  modal.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeTrack();
    if (e.key === 'Tab') {
      var f = $$('button', modal).filter(function (b) { return b.offsetParent !== null; }); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === mCard)) { e.preventDefault(); first.focus(); }
    }
  });

  /* The invoice is a real PDF made by the server (logo, GST break-up, totals). */
  function downloadInvoice(o) {
    window.location.href = DTApi.url('invoice', o.id);
    DT.toast({ title: 'Invoice on its way', msg: 'Downloading Desitoz-Invoice-' + o.id + '.pdf' });
  }

  /* ---------- addresses ---------- */
  var addrForm = $('#addrForm');
  function renderAddresses() {
    var wrap = $('#addrList');
    if (!addresses.length) { wrap.innerHTML = '<div class="col-12"><div class="empty"><img src="' + DT_S + 'img/brand/mascot.webp" alt="" width="120" height="161"><h2>No saved addresses</h2><p class="mb-0">Add one now, or it will be saved automatically with your first order.</p></div></div>'; return; }
    wrap.innerHTML = addresses.map(function (a) {
      return '<div class="col-md-6"><article class="addr" data-id="' + esc(a.id) + '"><header><b>' + esc(a.label) + '</b>' + (a.isDefault ? '<span class="addr-def">Default</span>' : '') + '</header>' +
        '<p class="addr-n">' + esc(a.name) + '</p><p class="addr-l">' + esc(a.line1) + (a.line2 ? ', ' + esc(a.line2) : '') + '<br>' + esc(a.city) + ', ' + esc(a.state) + ' ' + esc(a.pin) + '<br>+91 ' + esc(a.phone) + '</p>' +
        '<footer><button type="button" class="co-link" data-act="edit">Edit</button>' + (a.isDefault ? '' : '<button type="button" class="co-link" data-act="default">Make default</button>') + '<button type="button" class="co-link addr-del" data-act="delete">Delete</button></footer></article></div>';
    }).join('');
  }
  function openAddrForm(a) {
    addrForm.classList.remove('was-validated'); addrForm.hidden = false;
    $('#addrFormTitle').textContent = a ? 'Edit address' : 'New address';
    $('#aId').value = a ? a.id : ''; $('#aLabel').value = a ? a.label : 'Home';
    $('#aName').value = a ? a.name : (user && user.name) || ''; $('#aPhone').value = a ? a.phone : (user && user.phone) || '';
    $('#aLine1').value = a ? a.line1 : ''; $('#aLine2').value = a ? a.line2 || '' : ''; $('#aPin').value = a ? a.pin : '';
    $('#aCity').value = a ? a.city : ''; $('#aState').value = a ? a.state : ''; $('#aDefault').checked = a ? !!a.isDefault : !addresses.length;
    if (animate) gsap.fromTo(addrForm, { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out' });
    addrForm.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); $('#aName').focus({ preventScroll: true });
  }
  function loadAddresses() { return DTApi.call('GET', 'address').then(function (r) { if (r.ok) { addresses = r.data.addresses; renderAddresses(); } }); }
  $('#addAddr').addEventListener('click', function () { openAddrForm(null); });
  $('#addrCancel').addEventListener('click', function () { addrForm.hidden = true; $('#addAddr').focus(); });
  ['aPhone', 'aPin'].forEach(function (id) { $('#' + id).addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, id === 'aPin' ? 6 : 10); }); });
  addrForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!addrForm.checkValidity()) { addrForm.classList.add('was-validated'); var bad = addrForm.querySelector(':invalid'); if (bad) bad.focus(); return; }
    var id = $('#aId').value, body = { label: $('#aLabel').value, name: $('#aName').value.trim(), phone: $('#aPhone').value, line1: $('#aLine1').value.trim(), line2: $('#aLine2').value.trim(), pin: $('#aPin').value, city: $('#aCity').value.trim(), state: $('#aState').value, isDefault: $('#aDefault').checked };
    var btn = $('button[type="submit"]', addrForm); btn.disabled = true;
    DTApi.call(id ? 'PUT' : 'POST', id ? 'addressItem' : 'address', body, id || null).then(function (r) {
      btn.disabled = false;
      if (!r.ok) { DT.toast({ title: 'Could not save', msg: r.error }); return; }
      addrForm.hidden = true; DT.toast({ title: 'Address saved', msg: 'It will be ready for your next checkout.' }); loadAddresses();
    });
  });
  var armed = null;
  $('#addrList').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]'); if (!btn) return;
    var id = btn.closest('.addr').getAttribute('data-id'), act = btn.getAttribute('data-act');
    if (act === 'edit') openAddrForm(addresses.filter(function (a) { return String(a.id) === id; })[0]);
    if (act === 'default') DTApi.call('PUT', 'addressItem', { isDefault: true }, id).then(loadAddresses);
    if (act === 'delete') {
      if (armed === btn) { armed = null; DTApi.call('DELETE', 'addressItem', null, id).then(loadAddresses); return; }
      armed = btn; btn.textContent = 'Tap again to delete';
      setTimeout(function () { if (armed === btn) { armed = null; btn.textContent = 'Delete'; } }, 3000);
    }
  });

  /* ---------- profile ---------- */
  function fillProfile() {
    [['pName', user && user.name], ['pEmail', user && user.email], ['pPhone', user && user.phone]].forEach(function (r) { var el = $('#' + r[0]); el.value = r[1] || ''; });
    $('#pMarketing').checked = !user || user.marketingOptIn !== false;
  }
  $('#profForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (!f.checkValidity()) { f.classList.add('was-validated'); var bad = f.querySelector(':invalid'); if (bad) bad.focus(); return; }
    var btn = $('button[type="submit"]', f); btn.disabled = true;
    DTApi.call('PUT', 'profileSave', { name: $('#pName').value.trim(), email: $('#pEmail').value.trim(), marketingOptIn: $('#pMarketing').checked }).then(function (r) {
      btn.disabled = false;
      if (!r.ok) { DT.toast({ title: 'Could not save', msg: r.error }); return; }
      user = r.data.user; DTApi.setUser(user); renderHead(); fillProfile();
      DT.toast({ title: 'Details saved', msg: 'We will pre-fill these at checkout.' });
    });
  });
  $('#signOut').addEventListener('click', function () {
    DTApi.call('DELETE', 'session').then(function () { window.location.href = DT_U.home; });
  });

  /* ---------- init ---------- */
  function boot() {
    if (!user) { showSignedOut(); if (animate) gsap.from('.page-title, .page-sub, #acLogin', { y: 30, opacity: 0, stagger: .08, duration: .6, ease: 'power3.out', clearProps: 'opacity,transform' }); return; }
    loginBox.hidden = true; tabsBox.hidden = false;
    renderHead(); fillProfile();
    var startTab = location.hash.replace('#', '');
    setTab(TAB_IDS.indexOf(startTab) >= 0 ? startTab : 'orders');
    $('#orderList').innerHTML = '<p class="co-note">Loading your orders&hellip;</p>';
    DTApi.call('GET', 'orders').then(function (r) {
      if (r.ok) orders = r.data.orders; else if (r.loggedOut) { window.location.reload(); return; }
      renderOrders();
      var trackId = params.get('track');
      if (trackId && orders.some(function (o) { return o.id === trackId; })) setTimeout(function () { openTrack(trackId); }, animate ? 600 : 0);
    });
    loadAddresses();
    if (animate) gsap.from('.page-title, .page-sub, .ac-tabs', { y: 30, opacity: 0, stagger: .08, duration: .6, ease: 'power3.out', clearProps: 'opacity,transform' });
  }
  boot();
};
