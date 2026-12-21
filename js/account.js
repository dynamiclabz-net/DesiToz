/* Desitoz — account page: orders, tracking, invoices, saved addresses, profile (front-end demo, data kept in this browser) */
(function () {
  var D = window.DT_DATA, Cart = window.Cart, Account = window.Account;
  var $ = DT.$, $$ = DT.$$, reduce = DT.reduce, hasGsap = typeof gsap !== 'undefined', animate = hasGsap && !reduce;
  var params = new URLSearchParams(location.search);

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var digits = function (s) { return s.replace(/\D+/g, ''); };
  var fmtDate = function (d) { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
  var fmtDT = function (d) { return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
  var itemCount = function (o) { return o.lines.reduce(function (n, l) { return n + l.qty; }, 0); };

  var STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
  $('#aState').innerHTML += STATES.map(function (s) { return '<option>' + s + '</option>'; }).join('');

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
    var p = Account.profile(), first = (p.name || '').trim().split(/\s+/)[0];
    $('#acTitle').textContent = first ? 'Namaste, ' + first + '!' : 'My account';
    $('#acSub').textContent = first ? 'Your orders, addresses and details, all in one place.' : 'Place your first order and it will show up here.';
  }

  /* ---------- orders ---------- */
  function stageOf(o) { return Account.stages[Account.stageIndex(o)]; }
  function payLabel(o) { return o.pay === 'online' ? 'Paid online' : 'Pay on delivery'; }
  function renderOrders() {
    var list = Account.orders(), wrap = $('#orderList');
    if (!list.length) {
      wrap.innerHTML = '<div class="empty"><img src="img/brand/mascot.webp" alt="" width="140" height="188"><h2>No orders yet</h2><p class="mb-4">Your crunchy history starts with the first packet.</p><a class="btn-dt btn-dt-lg" href="product.html" data-wipe>Pick a flavour</a></div>';
      return;
    }
    wrap.innerHTML = list.map(function (o) {
      var st = stageOf(o), done = st.k === 'delivered';
      var items = o.lines.map(function (l) {
        var f = D.bySlug[l.slug], inner = f
          ? '<span class="ord-it" style="background:' + f.theme.bg + '"><img src="' + f.packet + '" alt=""></span>'
          : '<span class="ord-it"></span>';
        var info = '<span class="ord-ln-t"><b>' + esc(l.name) + '</b><small>80 g &middot; ' + l.qty + ' &times; ' + D.money(l.price) + '</small></span><strong>' + D.money(l.price * l.qty) + '</strong>';
        return f
          ? '<a class="ord-ln" href="product.html?f=' + f.slug + '" data-wipe data-wipe-color="' + f.theme.bg + '" aria-label="View ' + esc(l.name) + '">' + inner + info + '<i class="bi bi-chevron-right" aria-hidden="true"></i></a>'
          : '<div class="ord-ln">' + inner + info + '</div>';
      }).join('');
      return '<article class="ord" data-id="' + esc(o.id) + '" aria-label="Order ' + esc(o.id) + '">' +
        '<header class="ord-h"><div><h3 class="ord-id">' + esc(o.id) + '</h3><small>Placed ' + fmtDate(o.at) + ' &middot; ' + itemCount(o) + (itemCount(o) === 1 ? ' packet' : ' packets') + '</small></div><span class="ord-st st-' + st.k + '">' + (done ? '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> ' : '') + esc(st.t) + '</span></header>' +
        '<div class="ord-body"><div class="ord-items">' + items + '</div><div class="ord-sum"><small>Order total</small><strong>' + D.money(o.total) + '</strong><small>' + payLabel(o) + '</small></div></div>' +
        '<footer class="ord-f"><button type="button" class="btn-dt btn-dt-sm" data-act="track"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i> Track order</button><button type="button" class="btn-dt btn-dt-sm btn-dt-yellow" data-act="invoice"><i class="bi bi-file-earmark-arrow-down-fill" aria-hidden="true"></i> Invoice</button><button type="button" class="co-link" data-act="reorder">Order again</button></footer>' +
        '</article>';
    }).join('');
  }
  $('#orderList').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]'); if (!btn) return;
    var id = btn.closest('.ord').getAttribute('data-id'), o = Account.order(id); if (!o) return;
    var act = btn.getAttribute('data-act');
    if (act === 'track') openTrack(id, btn);
    if (act === 'invoice') downloadInvoice(o);
    if (act === 'reorder') {
      o.lines.forEach(function (l) { if (D.bySlug[l.slug]) Cart.add(l.slug, l.qty); });
      DT.toast({ title: 'Back in your stash', msg: 'Those packets are in your cart again.' });
    }
  });

  /* ---------- tracking modal ---------- */
  var modal = $('#trackModal'), mCard = $('.trk-card', modal), lastFocus = null, openId = null;
  function trackHTML(o) {
    var idx = Account.stageIndex(o), st = Account.stages[idx], a = o.address, last = idx === Account.stages.length - 1;
    var eta = new Date(new Date(o.at).getTime() + Account.stages[Account.stages.length - 1].h * 36e5);
    var tl = Account.stages.map(function (s, i) {
      var cls = i < idx ? 'is-done' : i === idx ? 'is-now' : '';
      var when = i <= idx ? fmtDT(Account.stageTime(o, i)) : 'Expected ' + fmtDate(Account.stageTime(o, i));
      return '<li class="' + cls + '"' + (i === idx ? ' aria-current="step"' : '') + '><i class="tl-dot" aria-hidden="true"></i><div><b>' + esc(s.t) + '</b><small>' + when + '</small>' + (i === idx ? '<p>' + esc(s.d) + '</p>' : '') + '</div></li>';
    }).join('');
    return '<h2 id="trkTitle" class="trk-t">Track order</h2>' +
      '<p class="trk-meta"><b>' + esc(o.id) + '</b> &middot; <span class="ord-st st-' + st.k + '">' + esc(st.t) + '</span></p>' +
      '<div class="trk-row"><div><small>Tracking ID</small><b>' + esc(o.tracking) + '</b></div><div><small>' + (last ? 'Delivered' : 'Expected by') + '</small><b>' + fmtDate(eta) + '</b></div></div>' +
      '<ol class="tl" aria-label="Delivery progress">' + tl + '</ol>' +
      '<div class="trk-addr"><small>Delivering to</small><b>' + esc(a.name) + '</b><span>' + esc(a.line1) + (a.line2 ? ', ' + esc(a.line2) : '') + '<br>' + esc(a.city) + ', ' + esc(a.state) + ' ' + esc(a.pin) + '</span></div>' +
      '<div class="d-flex flex-wrap align-items-center gap-3 mt-3"><button type="button" class="btn-dt btn-dt-sm btn-dt-yellow" id="trkInvoice"><i class="bi bi-file-earmark-arrow-down-fill" aria-hidden="true"></i> Invoice</button>' + (last ? '' : '<button type="button" class="co-link" id="trkAdvance" title="Demo only">Demo: move to next stage</button>') + '</div>';
  }
  function openTrack(id, from) {
    var o = Account.order(id); if (!o) return;
    openId = id; lastFocus = from || document.activeElement;
    $('#trkBody').innerHTML = trackHTML(o);
    $('.trk-scroll', modal).scrollTop = 0;
    modal.hidden = false; document.body.style.overflow = 'hidden';
    if (animate) { gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: .25 }); gsap.fromTo(mCard, { y: 50, scale: .92 }, { y: 0, scale: 1, duration: .5, ease: 'back.out(1.5)' }); gsap.from('.tl li', { x: -16, opacity: 0, stagger: .07, duration: .4, delay: .2, ease: 'power2.out' }); }
    mCard.focus();
  }
  function closeTrack() { modal.hidden = true; openId = null; document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $('#trkClose').addEventListener('click', closeTrack);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeTrack(); });
  modal.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeTrack();
    if (e.key === 'Tab') {
      var f = $$('button', modal).filter(function (b) { return b.offsetParent !== null; }); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === mCard)) { e.preventDefault(); first.focus(); }
    }
  });
  modal.addEventListener('click', function (e) {
    var o = openId && Account.order(openId); if (!o) return;
    if (e.target.closest('#trkInvoice')) downloadInvoice(o);
    if (e.target.closest('#trkAdvance')) { Account.advance(openId); }
  });
  document.addEventListener('account:change', function () {
    renderHead(); renderOrders(); renderAddresses(); fillProfile();
    var o = openId && Account.order(openId); if (o) { $('#trkBody').innerHTML = trackHTML(o); }
  });

  /* ---------- invoice (PDF) ---------- */
  var rs = function (n) { return 'Rs. ' + Number(n).toLocaleString('en-IN'); };
  function downloadInvoice(o) {
    var lib = window.jspdf && window.jspdf.jsPDF;
    if (!lib) { DT.toast({ title: 'One moment', msg: 'The invoice tool is still loading. Please try again.' }); return; }
    var doc = new lib({ unit: 'mm', format: 'a4' }), W = 210, M = 16, y = 0;
    var ink = [74, 10, 7], yellow = [255, 199, 44], red = [229, 48, 42];
    doc.setFillColor.apply(doc, yellow); doc.rect(0, 0, W, 38, 'F');
    doc.setTextColor.apply(doc, ink); doc.setFont('helvetica', 'bold'); doc.setFontSize(26); doc.text('DESITOZ', M, 21);
    doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text('Makhana & multigrain crunchies. Roasted, not fried.', M, 28);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('INVOICE', W - M, 21, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('No. INV-' + o.id, W - M, 28, { align: 'right' });
    y = 52;
    doc.setFontSize(9); doc.setTextColor(120, 60, 50); doc.text('BILLED TO / SHIP TO', M, y); doc.text('ORDER DETAILS', 120, y);
    doc.setTextColor.apply(doc, ink); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
    var a = o.address; doc.text(a.name, M, y + 6); doc.text('Order ' + o.id, 120, y + 6);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    var addrLines = doc.splitTextToSize(a.line1 + (a.line2 ? ', ' + a.line2 : ''), 90).concat([a.city + ', ' + a.state + ' ' + a.pin, 'Phone: +91 ' + a.phone, o.customer.email]);
    addrLines.forEach(function (t, i) { doc.text(t, M, y + 12 + i * 5); });
    [['Date', fmtDate(o.at)], ['Payment', o.pay === 'online' ? 'Paid online' : 'Cash on delivery'], ['Tracking ID', o.tracking]].concat(o.paymentId ? [['Payment ID', o.paymentId]] : []).forEach(function (r, i) {
      doc.text(r[0] + ': ' + r[1], 120, y + 12 + i * 5);
    });
    y += 12 + Math.max(addrLines.length, 4) * 5 + 8;
    doc.setFillColor.apply(doc, ink); doc.rect(M, y, W - 2 * M, 9, 'F');
    doc.setTextColor(255, 246, 227); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('Item', M + 3, y + 6); doc.text('Qty', 118, y + 6, { align: 'right' }); doc.text('Rate', 152, y + 6, { align: 'right' }); doc.text('Amount', W - M - 3, y + 6, { align: 'right' });
    y += 9; doc.setTextColor.apply(doc, ink); doc.setFont('helvetica', 'normal');
    o.lines.forEach(function (l) {
      y += 8; doc.text(l.name + ' (80 g)', M + 3, y - 2); doc.text(String(l.qty), 118, y - 2, { align: 'right' }); doc.text(rs(l.price), 152, y - 2, { align: 'right' }); doc.text(rs(l.price * l.qty), W - M - 3, y - 2, { align: 'right' });
      doc.setDrawColor(230, 210, 190); doc.line(M, y, W - M, y);
    });
    y += 6;
    var rows = [['Subtotal', rs(o.subtotal)]];
    if (o.discount) rows.push(['Discount' + (o.promo ? ' (' + o.promo + ')' : ''), '- ' + rs(o.discount)]);
    if (o.onlineSaving) rows.push(['Online payment discount (5%)', '- ' + rs(o.onlineSaving)]);
    rows.push(['Delivery', o.shipping ? rs(o.shipping) : 'FREE']);
    rows.forEach(function (r) { y += 7; doc.text(r[0], 130, y, { align: 'left' }); doc.text(r[1], W - M - 3, y, { align: 'right' }); });
    y += 5; doc.setFillColor.apply(doc, yellow); doc.rect(124, y, W - M - 124, 11, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('Total', 128, y + 7.5); doc.text(rs(o.total), W - M - 3, y + 7.5, { align: 'right' });
    y += 24; doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(120, 60, 50);
    doc.text('Thank you for choosing Desitoz. Questions? Message us on WhatsApp.', M, y);
    doc.text('This is a demo invoice generated for a front-end prototype.', M, y + 5);
    doc.setDrawColor.apply(doc, red); doc.setLineWidth(.8); doc.line(M, 285, W - M, 285);
    doc.save('Desitoz-Invoice-' + o.id + '.pdf');
    DT.toast({ title: 'Invoice downloaded', msg: 'Saved as Desitoz-Invoice-' + o.id + '.pdf' });
  }

  /* ---------- addresses ---------- */
  var addrForm = $('#addrForm');
  function renderAddresses() {
    var list = Account.addresses(), wrap = $('#addrList');
    if (!list.length) { wrap.innerHTML = '<div class="col-12"><div class="empty"><img src="img/brand/mascot.webp" alt="" width="120" height="161"><h2>No saved addresses</h2><p class="mb-0">Add one now, or it will be saved automatically with your first order.</p></div></div>'; return; }
    wrap.innerHTML = list.map(function (a) {
      return '<div class="col-md-6"><article class="addr" data-id="' + esc(a.id) + '"><header><b>' + esc(a.label) + '</b>' + (a.isDefault ? '<span class="addr-def">Default</span>' : '') + '</header>' +
        '<p class="addr-n">' + esc(a.name) + '</p><p class="addr-l">' + esc(a.line1) + (a.line2 ? ', ' + esc(a.line2) : '') + '<br>' + esc(a.city) + ', ' + esc(a.state) + ' ' + esc(a.pin) + '<br>+91 ' + esc(a.phone) + '</p>' +
        '<footer><button type="button" class="co-link" data-act="edit">Edit</button>' + (a.isDefault ? '' : '<button type="button" class="co-link" data-act="default">Make default</button>') + '<button type="button" class="co-link addr-del" data-act="delete">Delete</button></footer></article></div>';
    }).join('');
  }
  function openAddrForm(a) {
    addrForm.classList.remove('was-validated'); addrForm.hidden = false;
    $('#addrFormTitle').textContent = a ? 'Edit address' : 'New address';
    var p = Account.profile();
    $('#aId').value = a ? a.id : ''; $('#aLabel').value = a ? a.label : 'Home';
    $('#aName').value = a ? a.name : p.name || ''; $('#aPhone').value = a ? a.phone : p.phone || '';
    $('#aLine1').value = a ? a.line1 : ''; $('#aLine2').value = a ? a.line2 || '' : ''; $('#aPin').value = a ? a.pin : '';
    $('#aCity').value = a ? a.city : ''; $('#aState').value = a ? a.state : ''; $('#aDefault').checked = a ? !!a.isDefault : !Account.addresses().length;
    if (animate) gsap.fromTo(addrForm, { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out' });
    addrForm.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); $('#aName').focus({ preventScroll: true });
  }
  $('#addAddr').addEventListener('click', function () { openAddrForm(null); });
  $('#addrCancel').addEventListener('click', function () { addrForm.hidden = true; $('#addAddr').focus(); });
  ['aPhone', 'aPin'].forEach(function (id) { $('#' + id).addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, id === 'aPin' ? 6 : 10); }); });
  addrForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!addrForm.checkValidity()) { addrForm.classList.add('was-validated'); var bad = addrForm.querySelector(':invalid'); if (bad) bad.focus(); return; }
    Account.saveAddress({ id: $('#aId').value || undefined, label: $('#aLabel').value, name: $('#aName').value.trim(), phone: $('#aPhone').value, line1: $('#aLine1').value.trim(), line2: $('#aLine2').value.trim(), pin: $('#aPin').value, city: $('#aCity').value.trim(), state: $('#aState').value, isDefault: $('#aDefault').checked });
    addrForm.hidden = true; DT.toast({ title: 'Address saved', msg: 'It will be ready for your next checkout.' });
  });
  var armed = null;
  $('#addrList').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]'); if (!btn) return;
    var id = btn.closest('.addr').getAttribute('data-id'), act = btn.getAttribute('data-act');
    if (act === 'edit') openAddrForm(Account.addresses().filter(function (a) { return a.id === id; })[0]);
    if (act === 'default') Account.setDefault(id);
    if (act === 'delete') {
      if (armed === btn) { Account.removeAddress(id); armed = null; return; }
      armed = btn; btn.textContent = 'Tap again to delete';
      setTimeout(function () { if (armed === btn) { armed = null; btn.textContent = 'Delete'; } }, 3000);
    }
  });

  /* ---------- profile ---------- */
  function fillProfile() {
    var p = Account.profile(), active = document.activeElement;
    [['pName', p.name], ['pEmail', p.email], ['pPhone', p.phone]].forEach(function (r) { var el = $('#' + r[0]); if (el !== active) el.value = r[1] || ''; });
  }
  $('#pPhone').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 10); $('#pPhoneErr').hidden = true; });
  $('#profForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, phoneOk = /^[6-9]\d{9}$/.test($('#pPhone').value);
    $('#pPhoneErr').hidden = phoneOk;
    if (!f.checkValidity() || !phoneOk) { f.classList.add('was-validated'); var bad = f.querySelector(':invalid'); if (bad) bad.focus(); return; }
    Account.setProfile({ name: $('#pName').value.trim(), email: $('#pEmail').value.trim(), phone: $('#pPhone').value });
    DT.toast({ title: 'Details saved', msg: 'We will pre-fill these at checkout.' });
  });
  var clearArmed = false;
  $('#clearData').addEventListener('click', function (e) {
    var b = e.currentTarget;
    if (clearArmed) { Account.clear(); clearArmed = false; b.textContent = 'Clear all saved data'; DT.toast({ title: 'All clear', msg: 'Your saved details, addresses and orders were removed from this browser.' }); return; }
    clearArmed = true; b.textContent = 'Tap again to erase everything';
    setTimeout(function () { clearArmed = false; b.textContent = 'Clear all saved data'; }, 3500);
  });

  /* ---------- init ---------- */
  renderHead(); renderOrders(); renderAddresses(); fillProfile();
  var startTab = location.hash.replace('#', '');
  setTab(TAB_IDS.indexOf(startTab) >= 0 ? startTab : 'orders');
  var trackId = params.get('track');
  if (trackId && Account.order(trackId)) setTimeout(function () { openTrack(trackId); }, animate ? 700 : 0);
  if (animate) gsap.from('.page-title, .page-sub, .ac-tabs', { y: 30, opacity: 0, stagger: .08, duration: .6, ease: 'power3.out', clearProps: 'opacity,transform' });
})();
