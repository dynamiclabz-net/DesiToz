function AdminCategoriesInit(csrf, urls) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let cats = [];

  function load() {
    $('#rows').innerHTML = A.skeleton(5, 3);
    A.api('GET', urls.list).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(5, r.error); return; }
      cats = r.data.categories;
      $('#rows').innerHTML = cats.length ? cats.map(c => `
        <tr>
          <td><div class="d-flex align-items-center gap-3">${c.image ? `<img class="ad-img-sm" src="${esc(c.image)}" alt="">` : '<span class="ad-img-sm d-grid place-items-center text-secondary"><i class="bi bi-image"></i></span>'}<div><b>${esc(c.name)}</b>${c.isDefault ? ' <span class="chip">Default</span>' : ''}<br><small class="text-secondary">${esc(c.slug)}</small></div></div></td>
          <td>${c.productCount}</td><td>${c.sortOrder}</td><td>${A.pill(c.active ? 'delivered' : 'cancelled', c.active ? 'Active' : 'Hidden')}</td>
          <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary me-1" data-edit="${c.id}"><i class="bi bi-pencil"></i> Edit</button><button class="btn btn-sm btn-outline-danger" data-del="${c.id}" ${c.isDefault ? 'disabled' : ''}><i class="bi bi-trash"></i></button></td>
        </tr>`).join('') : A.emptyRow(5, 'bi-tags', 'No categories yet.');
      A.$$('[data-edit]').forEach(b => b.addEventListener('click', () => edit(cats.find(c => String(c.id) === b.dataset.edit))));
      A.$$('[data-del]').forEach(b => b.addEventListener('click', () => remove(cats.find(c => String(c.id) === b.dataset.del))));
    });
  }

  async function edit(c) {
    const isNew = !c; c = c || { name: '', description: '', sortOrder: 0, active: true, isDefault: !cats.length };
    const m = await A.formModal({
      title: isNew ? 'New category' : 'Edit ' + c.name,
      html: `<div class="mb-3"><label class="form-label" for="cName">Name</label><input class="form-control" id="cName" value="${esc(c.name)}" maxlength="120" required></div>
        <div class="mb-3"><label class="form-label" for="cDesc">Description</label><textarea class="form-control" id="cDesc" rows="2">${esc(c.description)}</textarea></div>
        <div class="mb-3"><label class="form-label" for="cImg">Image (optional)</label><input class="form-control" id="cImg" type="file" accept="image/*"></div>
        <div class="row g-2"><div class="col-4"><label class="form-label" for="cSort">Sort order</label><input class="form-control" id="cSort" type="number" min="0" value="${c.sortOrder}"></div>
        <div class="col-8 pt-4"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="cActive" ${c.active ? 'checked' : ''}><label class="form-check-label" for="cActive">Active</label></div>
        <div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="cDefault" ${c.isDefault ? 'checked' : ''}><label class="form-check-label" for="cDefault">Default for new products</label></div></div></div>`,
      validate: el => (el.querySelector('#cName').value.trim() ? '' : 'Enter a name.'),
      read: el => el
    });
    if (!m) return;
    const el = m.values, fd = new FormData();
    fd.append('name', el.querySelector('#cName').value.trim()); fd.append('description', el.querySelector('#cDesc').value);
    fd.append('sort_order', el.querySelector('#cSort').value || 0); fd.append('active', el.querySelector('#cActive').checked);
    fd.append('is_default', el.querySelector('#cDefault').checked);
    const file = el.querySelector('#cImg').files[0]; if (file) fd.append('image', file);
    m.done();
    const r = await A.api(isNew ? 'POST' : 'PUT', isNew ? urls.list : urls.item.replace('__ID__', c.id), fd, true);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast(isNew ? 'Category created' : 'Category saved'); load();
  }

  async function remove(c) {
    if (!await A.confirm({ title: 'Delete ' + c.name + '?', body: 'This can not be undone. A category with products can not be deleted.', confirmText: 'Delete', danger: true })) return;
    const r = await A.api('DELETE', urls.item.replace('__ID__', c.id));
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast('Category deleted'); load();
  }

  $('#addCat').addEventListener('click', () => edit(null));
  load();
}
