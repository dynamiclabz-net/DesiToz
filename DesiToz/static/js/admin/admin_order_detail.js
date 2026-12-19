function AdminOrderDetailInit(csrf, urls, ref) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let order = null, providers = [], statuses = [];
  const FLOW = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

  function api(method, body) { return A.api(method, urls.detail.replace('__ID__', encodeURIComponent(method === 'GET' ? ref : order.orderId)), body); }

  function load() {
    api('GET').then(r => {
      if (!r.ok) { $('#oBody').innerHTML = `<div class="alert alert-danger">${esc(r.error)}</div>`; return; }
      order = r.data.order; providers = r.data.providers; statuses = r.data.statuses;
      render();
    });
  }

  function act(body, okMsg, btn) {
    A.loading(btn, true, 'Saving');
    return api('PUT', body).then(r => {
      A.loading(btn, false);
      if (!r.ok) { A.toast(r.error, 'error'); return false; }
      order = r.data.order; A.toast(okMsg || 'Done'); render(); return true;
    });
  }

  function render() {
    const o = order, terminal = o.status === 'cancelled' || o.status === 'delivered';
    document.title = o.number + ' | Desitoz admin';
    $('#oTitle').textContent = o.number;
    $('#oSub').innerHTML = `${A.pill(o.status, o.statusLabel)} &nbsp; ${A.pill(o.paymentStatus)} &nbsp; <span class="text-secondary">Placed ${A.dateTime(o.createdAt)} &middot; ${o.pay === 'cod' ? 'Cash on delivery' : 'Online payment'}</span>`;
    $('#oQuick').innerHTML =
      (o.status === 'placed' ? '<button class="btn btn-dt" id="qApprove"><i class="bi bi-check2-circle me-1"></i> Approve order</button>' : '') +
      (['confirmed', 'packed'].includes(o.status) ? '<button class="btn btn-dt" id="qShip"><i class="bi bi-truck me-1"></i> Ship order</button>' : '') +
      (o.hasInvoice ? `<a class="btn btn-dt btn-dt-yellow" href="${urls.invoice.replace('__ID__', o.number)}"><i class="bi bi-file-earmark-pdf me-1"></i> Invoice</a>` : '');

    const items = o.items.map(i => `<tr><td><b>${esc(i.name)}</b><br><small class="text-secondary">HSN ${esc(i.hsn || '-')} &middot; GST ${i.gst}%</small></td><td class="text-center">${i.qty}</td><td class="text-end">${A.money(i.price)}</td><td class="text-end fw-bold">${A.money(i.total)}</td></tr>`).join('');
    const totals = `
      <div class="d-flex justify-content-between"><span>Subtotal</span><span>${A.money(o.subtotal)}</span></div>
      ${o.discount ? `<div class="d-flex justify-content-between text-success"><span>Coupon ${esc(o.promo)}</span><span>&minus;${A.money(o.discount)}</span></div>` : ''}
      ${o.onlineSaving ? `<div class="d-flex justify-content-between text-success"><span>Online payment discount</span><span>&minus;${A.money(o.onlineSaving)}</span></div>` : ''}
      <div class="d-flex justify-content-between"><span>Delivery</span><span>${o.shipping ? A.money(o.shipping) : 'FREE'}</span></div>
      <div class="d-flex justify-content-between fs-5 fw-bold border-top pt-2 mt-2"><span>Total</span><span>${A.money(o.total)}</span></div>
      <small class="text-secondary">Includes GST of ${A.money(o.taxTotal)}</small>`;

    const shipments = o.shipments.length ? o.shipments.map(s => `
      <div class="border rounded-3 p-3 mb-2 ${s.active ? '' : 'opacity-50'}">
        <div class="d-flex justify-content-between"><b>${esc(s.courier || s.provider)}</b>${A.pill(s.active ? 'shipped' : 'cancelled', s.active ? 'Active' : 'Replaced')}</div>
        <div class="small">${s.awb ? 'Tracking: <b>' + esc(s.awb) + '</b><br>' : ''}${s.trackingUrl ? `<a href="${esc(s.trackingUrl)}" target="_blank" rel="noopener">Open tracking page</a><br>` : ''}${s.eta ? 'ETA ' + A.date(s.eta) + '<br>' : ''}${s.notes ? esc(s.notes) : ''}</div>
        <small class="text-secondary">${A.dateTime(s.createdAt)} &middot; ${esc(s.provider)}</small>
      </div>`).join('') : '<p class="text-secondary mb-0">Not shipped yet.</p>';

    const history = o.history.slice().reverse().map(h => `<li><b>${esc(h.label)}</b> <small>${A.dateTime(h.at)} &middot; ${esc(h.by)}</small>${h.note ? `<div class="small">${esc(h.note)}</div>` : ''}</li>`).join('');
    const payments = o.payments.map(p => `<div class="d-flex justify-content-between align-items-start py-2 border-bottom"><div><b>${esc(p.ref)}</b><br><small class="text-secondary">${esc(p.gateway)} &middot; ${A.dateTime(p.at)}${p.reason ? ' &middot; ' + esc(p.reason) : ''}</small></div><div class="text-end">${A.pill(p.status)}<br><b>${A.money(p.amount)}</b></div></div>`).join('');

    const nextStatuses = FLOW.slice(FLOW.indexOf(o.status) + 1);
    const canCancel = ['pending_payment', 'placed', 'confirmed', 'packed'].includes(o.status);
    const activeShipment = o.shipments.find(s => s.active);

    $('#oBody').innerHTML = `
    <div class="row g-3">
      <div class="col-xl-8">
        <section class="ad-card mb-3"><div class="hd">Items</div>
          <div class="table-responsive"><table class="table"><thead><tr><th>Item</th><th class="text-center">Qty</th><th class="text-end">Price</th><th class="text-end">Total</th></tr></thead><tbody>${items}</tbody></table></div>
          <div class="bd border-top">${totals}</div></section>
        <section class="ad-card mb-3"><div class="hd">Shipping</div><div class="bd">${shipments}
          ${activeShipment && activeShipment.provider !== 'manual' ? '<button class="btn btn-outline-secondary btn-sm" id="syncTrack"><i class="bi bi-arrow-repeat me-1"></i> Refresh tracking from courier</button>' : ''}
          ${activeShipment && activeShipment.provider === 'manual' && !terminal ? '<button class="btn btn-outline-secondary btn-sm" id="editShip"><i class="bi bi-pencil me-1"></i> Edit shipment details</button>' : ''}
        </div></section>
        <section class="ad-card"><div class="hd">Timeline</div><div class="bd"><ul class="ad-timeline">${history}</ul></div></section>
      </div>
      <div class="col-xl-4">
        <section class="ad-card mb-3"><div class="hd">Actions</div><div class="bd d-grid gap-2">
          ${o.status === 'placed' ? '<button class="btn btn-dt" id="aApprove">Approve order</button>' : ''}
          ${['confirmed', 'packed'].includes(o.status) ? '<button class="btn btn-dt" id="aShip">Choose shipping &amp; ship</button>' : ''}
          ${nextStatuses.length && o.status !== 'pending_payment' ? `<div class="input-group"><select class="form-select" id="aStatus">${nextStatuses.map(s => `<option value="${s}">${esc((statuses.find(x => x.key === s) || {}).label || s)}</option>`).join('')}</select><button class="btn btn-outline-secondary" id="aSetStatus">Update status</button></div>` : ''}
          ${o.paymentStatus !== 'paid' && o.status !== 'cancelled' ? '<button class="btn btn-outline-secondary" id="aPaid"><i class="bi bi-cash-coin me-1"></i> Mark payment received</button>' : ''}
          ${canCancel ? '<button class="btn btn-outline-danger" id="aCancel"><i class="bi bi-x-circle me-1"></i> Cancel order</button>' : ''}
          ${terminal && o.status === 'delivered' ? '<p class="text-secondary mb-0">This order is complete.</p>' : ''}
          ${o.status === 'cancelled' ? `<p class="text-secondary mb-0">Cancelled.${o.paymentStatus === 'refund_pending' ? ' <b>A refund is pending</b>: pay it back and mark it from your payment gateway.' : ''}</p>` : ''}
        </div></section>
        <section class="ad-card mb-3"><div class="hd">Customer</div><div class="bd">
          <b>${esc(o.customer.name)}</b><br>+91 ${esc(o.customer.phone)}<br>${o.customer.email ? `<a href="mailto:${esc(o.customer.email)}">${esc(o.customer.email)}</a>` : '<span class="text-secondary">No email</span>'}
          ${o.customerNote ? `<hr><small class="text-secondary">Customer note</small><br>${esc(o.customerNote)}` : ''}</div></section>
        <section class="ad-card mb-3"><div class="hd">Delivery address</div><div class="bd">
          <b>${esc(o.ship.name)}</b> &middot; +91 ${esc(o.ship.phone)}<br>${esc(o.ship.line1)}${o.ship.line2 ? ', ' + esc(o.ship.line2) : ''}<br>${esc(o.ship.city)}, ${esc(o.ship.state)} ${esc(o.ship.pin)}</div></section>
        <section class="ad-card mb-3"><div class="hd">Payments</div><div class="bd py-0">${payments || '<p class="py-3 mb-0 text-secondary">No payment attempts.</p>'}</div></section>
        <section class="ad-card"><div class="hd">Internal note</div><div class="bd"><textarea class="form-control mb-2" id="aNote" rows="3" maxlength="2000" placeholder="Only admins see this">${esc(o.adminNote)}</textarea><button class="btn btn-outline-secondary btn-sm" id="aSaveNote">Save note</button></div></section>
      </div>
    </div>`;
    bind();
  }

  function bind() {
    const on = (id, fn) => { const el = $('#' + id); if (el) el.addEventListener('click', fn); };
    const approve = e => act({ action: 'approve' }, 'Order approved. The customer has been emailed.', e.currentTarget);
    on('qApprove', approve); on('aApprove', approve);
    on('qShip', shipDialog); on('aShip', shipDialog); on('editShip', editShipment);
    on('syncTrack', e => act({ action: 'sync_tracking' }, 'Tracking refreshed', e.currentTarget));
    on('aSetStatus', async e => {
      const s = $('#aStatus').value;
      if (!await A.confirm({ title: 'Update status?', body: `Move this order to "${(statuses.find(x => x.key === s) || {}).label}"? The customer is emailed for out-for-delivery and delivered.`, confirmText: 'Update' })) return;
      act({ action: 'set_status', status: s }, 'Status updated', e.currentTarget);
    });
    on('aPaid', async e => {
      const m = await A.formModal({ title: 'Mark payment received', html: '<label class="form-label" for="mRef">Payment reference (optional)</label><input class="form-control" id="mRef" maxlength="80" placeholder="UPI / bank reference">', confirmText: 'Mark as paid', read: el => el.querySelector('#mRef').value });
      if (m) { m.done(); act({ action: 'mark_paid', reference: m.values }, 'Payment recorded', e.currentTarget); }
    });
    on('aCancel', async e => {
      const m = await A.formModal({ title: 'Cancel this order?', html: '<p>Stock and the coupon are released.' + (order.paymentStatus === 'paid' ? ' The payment is flagged for refund.' : '') + '</p><label class="form-label" for="mReason">Reason</label><input class="form-control" id="mReason" maxlength="200" value="Cancelled by admin">', confirmText: 'Cancel order', read: el => el.querySelector('#mReason').value });
      if (m) { m.done(); act({ action: 'cancel', reason: m.values }, 'Order cancelled', e.currentTarget); }
    });
    on('aSaveNote', e => act({ action: 'note', admin_note: $('#aNote').value }, 'Note saved', e.currentTarget));
  }

  async function shipDialog() {
    const opts = providers.map((p, i) => `<label class="list-group-item d-flex gap-2 align-items-start ${p.available ? '' : 'opacity-50'}"><input class="form-check-input mt-1" type="radio" name="provider" value="${p.key}" ${i === 0 && p.available ? 'checked' : ''} ${p.available ? '' : 'disabled'}><span><b>${esc(p.label)}</b>${p.api_based ? ' <span class="chip">API</span>' : ''}<br><small class="text-secondary">${p.available ? (p.api_based ? 'Books the pickup and gets the tracking number automatically.' : 'You enter the courier and tracking details yourself.') : esc(p.reason)}</small></span></label>`).join('');
    const m = await A.formModal({
      title: 'Ship ' + order.number, size: 'modal-lg',
      html: `<div class="list-group mb-3" id="provList">${opts}</div>
        <div id="manualFields"><div class="row g-2">
          <div class="col-md-6"><label class="form-label" for="mCourier">Courier / delivery person</label><input class="form-control" id="mCourier" maxlength="80" placeholder="e.g. Delhivery, Porter, Ravi (own rider)"></div>
          <div class="col-md-6"><label class="form-label" for="mAwb">Tracking / AWB number</label><input class="form-control" id="mAwb" maxlength="60"></div>
          <div class="col-md-8"><label class="form-label" for="mUrl">Tracking link (optional)</label><input class="form-control" id="mUrl" type="url" placeholder="https://"></div>
          <div class="col-md-4"><label class="form-label" for="mEta">Expected delivery</label><input class="form-control" id="mEta" type="date"></div>
        </div></div>
        <div class="row g-2 mt-1"><div class="col-md-4"><label class="form-label" for="mWeight">Parcel weight (g)</label><input class="form-control" id="mWeight" type="number" min="0" placeholder="auto"></div>
        <div class="col-md-8"><label class="form-label" for="mNotes">Notes</label><input class="form-control" id="mNotes" maxlength="300"></div></div>`,
      confirmText: 'Ship order',
      validate: el => { const p = el.querySelector('[name=provider]:checked'); if (!p) return 'Choose a shipping option.'; if (p.value === 'manual' && !el.querySelector('#mCourier').value.trim()) return 'Enter the courier or delivery person.'; return ''; },
      read: el => ({ provider: el.querySelector('[name=provider]:checked').value, courier_name: el.querySelector('#mCourier').value, awb: el.querySelector('#mAwb').value, tracking_url: el.querySelector('#mUrl').value, estimated_delivery: el.querySelector('#mEta').value, weight_grams: el.querySelector('#mWeight').value, notes: el.querySelector('#mNotes').value })
    });
    if (!m) return;
    m.done();
    act({ action: 'ship', ...m.values }, 'Order shipped');
  }

  async function editShipment() {
    const s = order.shipments.find(x => x.active);
    const m = await A.formModal({
      title: 'Edit shipment',
      html: `<div class="mb-2"><label class="form-label">Courier</label><input class="form-control" id="eC" value="${esc(s.courier)}"></div><div class="mb-2"><label class="form-label">Tracking number</label><input class="form-control" id="eA" value="${esc(s.awb)}"></div><div class="mb-2"><label class="form-label">Tracking link</label><input class="form-control" id="eU" value="${esc(s.trackingUrl)}"></div><div><label class="form-label">Notes</label><input class="form-control" id="eN" value="${esc(s.notes)}"></div>`,
      read: el => ({ courier_name: el.querySelector('#eC').value, awb: el.querySelector('#eA').value, tracking_url: el.querySelector('#eU').value, notes: el.querySelector('#eN').value })
    });
    if (m) { m.done(); act({ action: 'update_shipment', ...m.values }, 'Shipment updated'); }
  }

  load();
}
