function AdminAbandonedInit(csrf, urls) {
  const A = AdminUI, $ = A.$;
  let page = 1;

  function load() {
    $('#rows').innerHTML = A.skeleton(6, 5);
    A.api('GET', urls.list + '?' + A.qs({ q: $('#fq').value.trim(), who: $('#fwho').value, hours: $('#fh').value, page })).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(6, r.error); return; }
      const d = r.data;
      $('#afterNote').textContent = `Showing carts idle for ${d.afterHours ? d.afterHours + ' hour' + (d.afterHours === 1 ? '' : 's') + ' or more' : 'any time'}.`;
      $('#rows').innerHTML = d.carts.length ? d.carts.map(c => `
        <tr>
          <td><b>${A.esc(c.customer || 'Customer')}</b>${c.isGuest ? ' <span class="chip">Guest</span>' : ''}</td>
          <td>${c.phone ? '+91 ' + A.esc(c.phone) : '<span class="text-secondary">Unknown</span>'}${c.email ? '<br><small>' + A.esc(c.email) + '</small>' : ''}</td>
          <td>${c.items.map(i => `<span class="chip me-1 mb-1">${i.qty} &times; ${A.esc(i.name)}</span>`).join('')}</td>
          <td>${c.coupon ? `<span class="chip">${A.esc(c.coupon)}</span>` : '-'}</td>
          <td>${A.ago(c.updatedAt)}<br><small class="text-secondary">${A.dateTime(c.updatedAt)}</small></td>
          <td class="text-end fw-bold">${A.money(c.value)}</td>
        </tr>`).join('') : A.emptyRow(6, 'bi-cart-check', 'No abandoned carts. Everyone who filled a cart checked out.');
      A.pager($('#pager'), d.meta, p => { page = p; load(); });
    });
  }
  const reload = A.debounce(() => { page = 1; load(); }, 350);
  $('#fq').addEventListener('input', reload);
  ['fwho', 'fh'].forEach(id => $('#' + id).addEventListener('change', reload));
  load();
}
