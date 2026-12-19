function AdminProductsInit(csrf, urls) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let page = 1, items = [];

  function load() {
    $('#rows').innerHTML = A.skeleton(5, 5);
    A.api('GET', urls.list + '?' + A.qs({ admin: 1, q: $('#fq').value.trim(), active: $('#fa').value, page })).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(5, r.error); return; }
      items = r.data.products;
      $('#rows').innerHTML = items.length ? items.map(p => `
        <tr>
          <td><div class="d-flex align-items-center gap-3"><img class="ad-thumb" src="${esc(p.packet)}" alt=""><div><a class="fw-bold" href="${urls.form.replace('__ID__', p.id)}">${esc(p.name)}</a><br><small class="text-secondary">${esc(p.sku)} &middot; ${esc(p.categoryName)}</small><br>${(p.tags || []).map(t => `<span class="chip me-1">${esc(t)}</span>`).join('')}</div></div></td>
          <td><b>${A.money(p.price)}</b>${p.mrp ? `<br><small class="text-secondary text-decoration-line-through">${A.money(p.mrp)}</small>` : ''}</td>
          <td>${p.trackStock ? (p.stockQty > 10 ? p.stockQty : `<span class="pill s-cancelled">${p.stockQty} left</span>`) : '<span class="text-secondary">Not tracked</span>'}</td>
          <td><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" data-toggle="${p.id}" ${p.active ? 'checked' : ''} aria-label="Visible on the storefront"><label class="form-check-label small">${p.active ? 'Live' : 'Hidden'}</label></div></td>
          <td class="text-end text-nowrap"><a class="btn btn-sm btn-outline-secondary me-1" href="${urls.form.replace('__ID__', p.id)}"><i class="bi bi-pencil"></i> Edit</a><a class="btn btn-sm btn-outline-secondary me-1" href="${urls.storefront}?f=${esc(p.slug)}" target="_blank" rel="noopener" aria-label="View on storefront"><i class="bi bi-box-arrow-up-right"></i></a><button class="btn btn-sm btn-outline-danger" data-del="${p.id}" aria-label="Delete"><i class="bi bi-trash"></i></button></td>
        </tr>`).join('') : A.emptyRow(5, 'bi-bag', 'No products found.');
      A.pager($('#pager'), r.data.meta, p => { page = p; load(); });
      A.$$('[data-toggle]').forEach(c => c.addEventListener('change', async () => {
        const fd = new FormData(); fd.append('active', c.checked);
        const res = await A.api('PUT', urls.item.replace('__ID__', c.dataset.toggle), fd, true);
        if (!res.ok) { A.toast(res.error, 'error'); c.checked = !c.checked; return; }
        c.nextElementSibling.textContent = c.checked ? 'Live' : 'Hidden'; A.toast(c.checked ? 'Product is live' : 'Product hidden');
      }));
      A.$$('[data-del]').forEach(b => b.addEventListener('click', async () => {
        const p = items.find(x => String(x.id) === b.dataset.del);
        if (!await A.confirm({ title: 'Delete ' + p.name + '?', body: 'It disappears from the storefront. Past orders keep their details.', confirmText: 'Delete', danger: true })) return;
        const res = await A.api('DELETE', urls.item.replace('__ID__', p.id));
        if (!res.ok) { A.toast(res.error, 'error'); return; }
        A.toast('Product deleted'); load();
      }));
    });
  }
  const reload = A.debounce(() => { page = 1; load(); }, 350);
  $('#fq').addEventListener('input', reload); $('#fa').addEventListener('change', reload);
  load();
}
