function AdminOrdersInit(csrf, urls) {
  const A = AdminUI, $ = A.$;
  const STATUS_TABS = [['', 'All'], ['pending_payment', 'Awaiting payment'], ['placed', 'Waiting approval'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
  const url = new URLSearchParams(location.search);
  const state = { status: url.get('status') || '', page: 1 };
  let selected = new Set(), statesLoaded = false;

  function filters() {
    return { status: state.status, q: $('#fq').value.trim(), payment_method: $('#fpm').value, payment_status: $('#fps').value, state: $('#fst').value, date_from: $('#fdf').value, date_to: $('#fdt').value, sort: $('#fsort').value, page: state.page };
  }

  function renderTabs(counts) {
    $('#statusTabs').innerHTML = STATUS_TABS.map(([k, label]) => {
      const n = counts ? (k ? counts[k] : counts.all) : '';
      return `<li class="nav-item"><button class="nav-link text-nowrap ${state.status === k ? 'active' : ''}" type="button" data-s="${k}">${label} <span class="chip ms-1">${n === '' ? '-' : n}</span></button></li>`;
    }).join('');
    A.$$('[data-s]').forEach(b => b.addEventListener('click', () => { state.status = b.dataset.s; state.page = 1; load(); }));
  }

  function load() {
    $('#rows').innerHTML = A.skeleton(7, 6);
    selected.clear(); syncBulk();
    A.api('GET', urls.list + '?' + A.qs(filters())).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(7, r.error); return; }
      const d = r.data;
      renderTabs(d.counts);
      if (!statesLoaded) { $('#fst').innerHTML += d.states.map(s => `<option>${A.esc(s)}</option>`).join(''); statesLoaded = true; }
      $('#autoNote').innerHTML = d.autoApprove ? '<i class="bi bi-lightning-charge-fill text-warning"></i> Auto-approve is <b>on</b>: new orders are confirmed automatically.' : 'Approve new orders, then choose how each one ships.';
      $('#rows').innerHTML = d.orders.length ? d.orders.map(o => `
        <tr>
          <td><input class="form-check-input row-check" type="checkbox" data-id="${o.id}" ${o.status === 'placed' ? '' : 'disabled'} aria-label="Select ${A.esc(o.number)}"></td>
          <td><a class="fw-bold" href="${urls.detail.replace('__ID__', o.id)}">${A.esc(o.number)}</a><br><small class="text-secondary">${A.dateTime(o.createdAt)} &middot; ${o.items} packet${o.items === 1 ? '' : 's'}</small></td>
          <td>${A.esc(o.customer)}<br><small class="text-secondary">+91 ${A.esc(o.phone)}</small></td>
          <td>${A.esc(o.city)}<br><small class="text-secondary">${A.esc(o.state)}</small></td>
          <td>${o.payMethod === 'cod' ? 'Cash on delivery' : 'Online'}<br>${A.pill(o.payStatus)}</td>
          <td>${A.pill(o.status, o.statusLabel)}</td>
          <td class="text-end fw-bold">${A.money(o.total)}</td>
        </tr>`).join('') : A.emptyRow(7, 'bi-box-seam', 'No orders match these filters.');
      A.pager($('#pager'), d.meta, p => { state.page = p; load(); });
      A.$$('.row-check').forEach(c => c.addEventListener('change', () => { c.checked ? selected.add(c.dataset.id) : selected.delete(c.dataset.id); syncBulk(); }));
      $('#approveAll').disabled = !(d.counts.placed > 0);
    });
  }

  function syncBulk() { $('#bulkApprove').disabled = selected.size === 0; $('#bulkApprove').innerHTML = `<i class="bi bi-check2-square me-1"></i> Approve selected${selected.size ? ' (' + selected.size + ')' : ''}`; }

  $('#checkAll').addEventListener('change', e => { A.$$('.row-check:not(:disabled)').forEach(c => { c.checked = e.target.checked; e.target.checked ? selected.add(c.dataset.id) : selected.delete(c.dataset.id); }); syncBulk(); });

  async function bulk(action, ids, btn, text) {
    if (!await A.confirm({ title: 'Approve orders?', body: text, confirmText: 'Approve' })) return;
    A.loading(btn, true, 'Approving');
    const r = await A.api('POST', urls.list, { action, ids });
    A.loading(btn, false);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast(`${r.data.approved} order(s) approved` + (r.data.skipped ? `, ${r.data.skipped} skipped` : ''));
    load();
  }
  $('#bulkApprove').addEventListener('click', () => bulk('bulk_approve', Array.from(selected), $('#bulkApprove'), `Approve ${selected.size} selected order(s)? Customers get the confirmation email with their invoice.`));
  $('#approveAll').addEventListener('click', () => bulk('approve_all_pending', [], $('#approveAll'), 'Approve every order that is waiting? Customers get the confirmation email with their invoice.'));

  const reload = A.debounce(() => { state.page = 1; load(); }, 350);
  ['fq'].forEach(id => $('#' + id).addEventListener('input', reload));
  ['fpm', 'fps', 'fst', 'fdf', 'fdt', 'fsort'].forEach(id => $('#' + id).addEventListener('change', reload));
  $('#reset').addEventListener('click', () => { ['fq', 'fpm', 'fps', 'fst', 'fdf', 'fdt', 'fsort'].forEach(id => { $('#' + id).value = ''; }); state.status = ''; state.page = 1; load(); });

  renderTabs(null);
  load();
}
