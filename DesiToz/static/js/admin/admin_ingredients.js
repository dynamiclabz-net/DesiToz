function AdminIngredientsInit(csrf, urls) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let items = [];

  function load() {
    A.api('GET', urls.list + '?' + A.qs({ q: $('#fq').value.trim() })).then(r => {
      if (!r.ok) { $('#grid').innerHTML = `<div class="col-12"><div class="alert alert-danger">${esc(r.error)}</div></div>`; return; }
      items = r.data.ingredients;
      $('#grid').innerHTML = items.length ? items.map(i => `
        <div class="col-6 col-md-4 col-lg-3 col-xxl-2"><div class="ad-card h-100 text-center p-3 ${i.active ? '' : 'opacity-50'}">
          <img class="ad-img-sm mb-2" style="width:84px;height:84px" src="${esc(i.image)}" alt="${esc(i.name)}" loading="lazy">
          <div class="fw-bold text-truncate">${esc(i.name)}</div><small class="text-secondary d-block text-truncate">${esc(i.slug)}</small>
          ${i.isGeneric ? '<span class="chip mt-1">Homepage art</span>' : ''}
          <div class="mt-2 d-flex gap-1 justify-content-center"><button class="btn btn-sm btn-outline-secondary" data-edit="${i.id}" aria-label="Edit ${esc(i.name)}"><i class="bi bi-pencil"></i></button><button class="btn btn-sm btn-outline-danger" data-del="${i.id}" aria-label="Delete ${esc(i.name)}"><i class="bi bi-trash"></i></button></div>
        </div></div>`).join('') : '<div class="col-12"><div class="ad-card"><div class="ad-empty"><i class="bi bi-flower2"></i>No pictures yet</div></div></div>';
      A.$$('[data-edit]').forEach(b => b.addEventListener('click', () => edit(items.find(x => String(x.id) === b.dataset.edit))));
      A.$$('[data-del]').forEach(b => b.addEventListener('click', () => remove(items.find(x => String(x.id) === b.dataset.del))));
    });
  }

  async function edit(i) {
    const isNew = !i; i = i || { name: '', slug: '', isGeneric: false, active: true };
    const m = await A.formModal({
      title: isNew ? 'Upload ingredient picture' : 'Edit ' + i.name,
      html: `<div class="mb-3"><label class="form-label" for="iName">Name</label><input class="form-control" id="iName" value="${esc(i.name)}" maxlength="120"></div>
        ${isNew ? `<div class="mb-3"><label class="form-label" for="iSlug">URL name</label><input class="form-control" id="iSlug" placeholder="auto from name"><div class="form-text">Letters, numbers and dashes only.</div></div>` : ''}
        <div class="mb-3"><label class="form-label" for="iImg">Picture (transparent PNG or WebP looks best)</label><input class="form-control" id="iImg" type="file" accept="image/*"></div>
        <div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="iGen" ${i.isGeneric ? 'checked' : ''}><label class="form-check-label" for="iGen">Use as homepage / floating decoration</label></div>
        ${isNew ? '' : `<div class="form-check form-switch mt-2"><input class="form-check-input" type="checkbox" id="iActive" ${i.active ? 'checked' : ''}><label class="form-check-label" for="iActive">Available to pick</label></div>`}`,
      validate: el => !el.querySelector('#iName').value.trim() ? 'Enter a name.' : (isNew && !el.querySelector('#iImg').files[0] ? 'Choose a picture.' : ''),
      read: el => el
    });
    if (!m) return;
    const el = m.values, fd = new FormData();
    fd.append('name', el.querySelector('#iName').value.trim()); fd.append('is_generic', el.querySelector('#iGen').checked);
    if (isNew && el.querySelector('#iSlug').value.trim()) fd.append('slug', el.querySelector('#iSlug').value.trim());
    if (!isNew) fd.append('active', el.querySelector('#iActive').checked);
    const f = el.querySelector('#iImg').files[0]; if (f) fd.append('image', f);
    m.done();
    const r = await A.api(isNew ? 'POST' : 'PUT', isNew ? urls.list : urls.item.replace('__ID__', i.id), fd, true);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast('Saved'); load();
  }
  async function remove(i) {
    if (!await A.confirm({ title: 'Delete ' + i.name + '?', body: 'Pictures used by a product can not be deleted. Hide them instead.', confirmText: 'Delete', danger: true })) return;
    const r = await A.api('DELETE', urls.item.replace('__ID__', i.id));
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast('Deleted'); load();
  }
  $('#addIng').addEventListener('click', () => edit(null));
  $('#fq').addEventListener('input', A.debounce(load, 300));
  load();
}
