function AdminCouponsInit(csrf, urls) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let page = 1, items = [];

  const isoLocal = s => s ? new Date(s).toISOString().slice(0, 16) : '';
  function status(c) {
    const now = Date.now();
    if (!c.active) return A.pill('cancelled', 'Off');
    if (c.validTo && new Date(c.validTo) < now) return A.pill('cancelled', 'Expired');
    if (c.validFrom && new Date(c.validFrom) > now) return A.pill('pending', 'Scheduled');
    if (c.usageLimit && c.used >= c.usageLimit) return A.pill('cancelled', 'Used up');
    return A.pill('delivered', 'Live');
  }

  function load() {
    $('#rows').innerHTML = A.skeleton(7, 5);
    A.api('GET', urls.list + '?' + A.qs({ q: $('#fq').value.trim(), state: $('#fs').value, page })).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(7, r.error); return; }
      items = r.data.coupons;
      $('#rows').innerHTML = items.length ? items.map(c => `
        <tr>
          <td><b class="font-monospace">${esc(c.code)}</b><br><small class="text-secondary">${esc(c.description)}</small></td>
          <td><b>${c.type === 'percent' ? c.value + '% off' : A.money(c.value) + ' off'}</b>${c.maxDiscount ? `<br><small class="text-secondary">up to ${A.money(c.maxDiscount)}</small>` : ''}</td>
          <td class="small">${c.minOrder ? 'Min order ' + A.money(c.minOrder) + '<br>' : ''}${c.perUserLimit ? c.perUserLimit + ' per customer<br>' : ''}${c.firstOrderOnly ? 'First order only' : ''}${!c.minOrder && !c.perUserLimit && !c.firstOrderOnly ? '<span class="text-secondary">No conditions</span>' : ''}</td>
          <td>${c.used}${c.usageLimit ? ' / ' + c.usageLimit : ''}</td>
          <td class="small">${c.validFrom ? 'From ' + A.date(c.validFrom) + '<br>' : ''}${c.validTo ? 'Until ' + A.date(c.validTo) : (c.validFrom ? '' : '<span class="text-secondary">Always</span>')}</td>
          <td>${status(c)}</td>
          <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary me-1" data-hist="${c.id}" aria-label="Usage"><i class="bi bi-clock-history"></i></button><button class="btn btn-sm btn-outline-secondary me-1" data-edit="${c.id}"><i class="bi bi-pencil"></i> Edit</button><button class="btn btn-sm btn-outline-danger" data-del="${c.id}" aria-label="Delete"><i class="bi bi-trash"></i></button></td>
        </tr>`).join('') : A.emptyRow(7, 'bi-ticket-perforated', 'No coupons yet.');
      A.pager($('#pager'), r.data.meta, p => { page = p; load(); });
      A.$$('[data-edit]').forEach(b => b.addEventListener('click', () => edit(items.find(x => String(x.id) === b.dataset.edit))));
      A.$$('[data-del]').forEach(b => b.addEventListener('click', () => remove(items.find(x => String(x.id) === b.dataset.del))));
      A.$$('[data-hist]').forEach(b => b.addEventListener('click', () => history(items.find(x => String(x.id) === b.dataset.hist))));
    });
  }

  async function edit(c) {
    const isNew = !c; c = c || { code: '', type: 'percent', value: '', description: '', active: true };
    const m = await A.formModal({
      title: isNew ? 'New coupon' : 'Edit ' + c.code, size: 'modal-lg',
      html: `<div class="row g-3">
        <div class="col-md-4"><label class="form-label" for="cCode">Code</label><input class="form-control text-uppercase font-monospace" id="cCode" value="${esc(c.code)}" maxlength="30" ${isNew ? '' : ''}></div>
        <div class="col-md-4"><label class="form-label" for="cType">Type</label><select class="form-select" id="cType"><option value="percent" ${c.type === 'percent' ? 'selected' : ''}>Percent off</option><option value="flat" ${c.type === 'flat' ? 'selected' : ''}>Flat amount off</option></select></div>
        <div class="col-md-4"><label class="form-label" for="cVal">Value</label><input class="form-control" id="cVal" type="number" min="1" step="0.01" value="${c.value}"></div>
        <div class="col-12"><label class="form-label" for="cDesc">Description (internal)</label><input class="form-control" id="cDesc" maxlength="200" value="${esc(c.description)}"></div>
        <div class="col-md-4"><label class="form-label" for="cMax">Max discount (&#8377;)</label><input class="form-control" id="cMax" type="number" min="0" value="${c.maxDiscount || ''}" placeholder="No cap"><div class="form-text">Only for percent coupons.</div></div>
        <div class="col-md-4"><label class="form-label" for="cMin">Min order (&#8377;)</label><input class="form-control" id="cMin" type="number" min="0" value="${c.minOrder || ''}" placeholder="None"></div>
        <div class="col-md-4"><label class="form-label" for="cLim">Total uses allowed</label><input class="form-control" id="cLim" type="number" min="1" value="${c.usageLimit || ''}" placeholder="Unlimited"></div>
        <div class="col-md-4"><label class="form-label" for="cUser">Uses per customer</label><input class="form-control" id="cUser" type="number" min="1" value="${c.perUserLimit || ''}" placeholder="Unlimited"></div>
        <div class="col-md-4"><label class="form-label" for="cFrom">Starts</label><input class="form-control" id="cFrom" type="datetime-local" value="${isoLocal(c.validFrom)}"></div>
        <div class="col-md-4"><label class="form-label" for="cTo">Ends</label><input class="form-control" id="cTo" type="datetime-local" value="${isoLocal(c.validTo)}"></div>
        <div class="col-md-6"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="cFirst" ${c.firstOrderOnly ? 'checked' : ''}><label class="form-check-label" for="cFirst">First order only</label></div></div>
        <div class="col-md-6"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="cActive" ${c.active ? 'checked' : ''}><label class="form-check-label" for="cActive">Active</label></div></div>
      </div>`,
      validate: el => !el.querySelector('#cCode').value.trim() ? 'Enter a code.' : (!(Number(el.querySelector('#cVal').value) > 0) ? 'Enter the discount value.' : ''),
      read: el => ({
        code: el.querySelector('#cCode').value.trim().toUpperCase(), type: el.querySelector('#cType').value, value: el.querySelector('#cVal').value,
        description: el.querySelector('#cDesc').value, maxDiscount: el.querySelector('#cMax').value, minOrder: el.querySelector('#cMin').value,
        usageLimit: el.querySelector('#cLim').value, perUserLimit: el.querySelector('#cUser').value,
        validFrom: el.querySelector('#cFrom').value ? new Date(el.querySelector('#cFrom').value).toISOString() : '', validTo: el.querySelector('#cTo').value ? new Date(el.querySelector('#cTo').value).toISOString() : '',
        firstOrderOnly: el.querySelector('#cFirst').checked, active: el.querySelector('#cActive').checked
      })
    });
    if (!m) return;
    m.done();
    const r = await A.api(isNew ? 'POST' : 'PUT', isNew ? urls.list : urls.item.replace('__ID__', c.id), m.values);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast(isNew ? 'Coupon created' : 'Coupon saved'); load();
  }

  async function history(c) {
    const r = await A.api('GET', urls.item.replace('__ID__', c.id));
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    const rows = r.data.redemptions;
    await A.confirm({ title: c.code + ' usage', cancelText: 'Close', confirmText: 'OK', html: rows.length ? `<div class="table-responsive"><table class="table table-sm"><thead><tr><th>Order</th><th>Customer</th><th class="text-end">Saved</th></tr></thead><tbody>${rows.map(x => `<tr><td>${esc(x.order)}<br><small class="text-secondary">${A.dateTime(x.at)}</small></td><td>${esc(x.customer)}<br><small>+91 ${esc(x.phone)}</small></td><td class="text-end">${A.money(x.amount)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mb-0 text-secondary">Nobody has used this coupon yet.</p>' });
  }

  async function remove(c) {
    if (!await A.confirm({ title: 'Delete ' + c.code + '?', body: 'A coupon that was already used is switched off instead of deleted, so order history stays correct.', confirmText: 'Delete', danger: true })) return;
    const r = await A.api('DELETE', urls.item.replace('__ID__', c.id));
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast(r.data.deactivated ? 'Coupon switched off (it has been used)' : 'Coupon deleted'); load();
  }

  $('#addCoupon').addEventListener('click', () => edit(null));
  const reload = A.debounce(() => { page = 1; load(); }, 350);
  $('#fq').addEventListener('input', reload); $('#fs').addEventListener('change', reload);
  load();
}
