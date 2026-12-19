function AdminProductFormInit(csrf, urls, productId) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let ingredients = [], floating = [], inside = [], nutrition = [], gallery = [], removeGallery = [], product = null, saving = false;

  const field = n => $('#' + n);

  function floatPicker() {
    $('#floatPicker').innerHTML = ingredients.map(i => {
      const pos = floating.indexOf(i.slug);
      return `<button type="button" class="btn p-1 position-relative border ${pos >= 0 ? 'border-danger border-2' : ''}" data-f="${esc(i.slug)}" title="${esc(i.name)}" aria-pressed="${pos >= 0}"><img class="ad-img-sm" src="${esc(i.image)}" alt="${esc(i.name)}">${pos >= 0 ? `<span class="badge bg-danger position-absolute top-0 start-100 translate-middle">${pos + 1}</span>` : ''}</button>`;
    }).join('') || '<span class="text-secondary">Add pictures on the Ingredient art page first.</span>';
    A.$$('[data-f]').forEach(b => b.addEventListener('click', () => {
      const s = b.dataset.f, k = floating.indexOf(s);
      if (k >= 0) floating.splice(k, 1); else floating.push(s);
      floatPicker();
    }));
  }

  function insideRows() {
    $('#insideRows').innerHTML = inside.length ? inside.map((r, i) => `
      <div class="row g-2 align-items-center mb-2"><div class="col-5"><input class="form-control" data-il="${i}" value="${esc(r.label)}" placeholder="Label, e.g. Achar masala" aria-label="Label"></div>
      <div class="col-5"><select class="form-select" data-is="${i}" aria-label="Picture">${ingredients.map(g => `<option value="${esc(g.slug)}" ${g.slug === r.ingredient ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
      <div class="col-2 text-end"><button class="btn btn-sm btn-outline-danger" type="button" data-ir="${i}" aria-label="Remove"><i class="bi bi-x-lg"></i></button></div></div>`).join('')
      : '<span class="text-secondary">Nothing added. The "what is inside" circles are hidden when empty.</span>';
    A.$$('[data-il]').forEach(el => el.addEventListener('input', () => { inside[el.dataset.il].label = el.value; }));
    A.$$('[data-is]').forEach(el => el.addEventListener('change', () => { inside[el.dataset.is].ingredient = el.value; }));
    A.$$('[data-ir]').forEach(el => el.addEventListener('click', () => { inside.splice(Number(el.dataset.ir), 1); insideRows(); }));
  }

  function nutriRows() {
    $('#nutriRows').innerHTML = nutrition.length ? nutrition.map((r, i) => `
      <div class="row g-2 mb-2"><div class="col-6"><input class="form-control" data-nl="${i}" value="${esc(r.label)}" placeholder="e.g. Energy" aria-label="Nutrient"></div><div class="col-4"><input class="form-control" data-nv="${i}" value="${esc(r.value)}" placeholder="e.g. 410 kcal" aria-label="Amount"></div>
      <div class="col-2 text-end"><button class="btn btn-sm btn-outline-danger" type="button" data-nr="${i}" aria-label="Remove"><i class="bi bi-x-lg"></i></button></div></div>`).join('')
      : '<span class="text-secondary">No rows. Add the values from your pack label.</span>';
    A.$$('[data-nl]').forEach(el => el.addEventListener('input', () => { nutrition[el.dataset.nl].label = el.value; }));
    A.$$('[data-nv]').forEach(el => el.addEventListener('input', () => { nutrition[el.dataset.nv].value = el.value; }));
    A.$$('[data-nr]').forEach(el => el.addEventListener('click', () => { nutrition.splice(Number(el.dataset.nr), 1); nutriRows(); }));
  }

  function galleryList() {
    $('#galleryList').innerHTML = gallery.map(g => `<span class="position-relative"><img class="ad-img-sm" src="${esc(g.url)}" alt=""><button type="button" class="btn btn-sm btn-danger position-absolute top-0 start-100 translate-middle rounded-circle p-0" style="width:22px;height:22px;line-height:1" data-g="${g.id}" aria-label="Remove picture">&times;</button></span>`).join('');
    A.$$('[data-g]').forEach(b => b.addEventListener('click', () => { removeGallery.push(Number(b.dataset.g)); gallery = gallery.filter(g => g.id !== Number(b.dataset.g)); galleryList(); }));
  }

  function themePrev() {
    const p = $('#themePrev'), dark = field('theme_tone').value === 'dark';
    p.style.background = `linear-gradient(135deg, ${field('theme_bg').value}, ${field('theme_bg2').value})`;
    p.style.color = field('theme_on').value; p.style.borderColor = field('theme_ink').value;
    p.innerHTML = (dark ? 'Dark pack' : 'Light pack') + ` <span style="background:${field('theme_accent').value};display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:middle"></span>`;
  }
  ['theme_bg', 'theme_bg2', 'theme_ink', 'theme_on', 'theme_accent', 'theme_tone'].forEach(n => field(n).addEventListener('input', themePrev));

  function fill(p) {
    ['name', 'price', 'mrp', 'net_weight', 'slug', 'sku', 'tagline', 'description', 'hint', 'game_name', 'game_en', 'game_line', 'sort_order', 'stock_qty', 'hsn_code', 'theme_bg', 'theme_bg2', 'theme_ink', 'theme_on', 'theme_accent', 'theme_tone'].forEach(n => {
      const map = { net_weight: p.netWt, hsn_code: p.hsn, game_name: p.game.name, game_en: p.game.en, game_line: p.game.line, sort_order: p.sortOrder, stock_qty: p.stockQty, theme_bg: p.theme.bg, theme_bg2: p.theme.bg2, theme_ink: p.theme.ink, theme_on: p.theme.on, theme_accent: p.theme.accent, theme_tone: p.theme.tone, description: p.desc };
      const v = n in map ? map[n] : p[n];
      field(n).value = v == null ? '' : v;
    });
    field('category_id').value = p.categoryId; field('gst_rate').value = p.gstRate;
    field('tags').value = (p.tags || []).join(', ');
    field('track_stock').checked = p.trackStock; field('active').checked = p.active;
    if (p.packet) { $('#packetPrev').src = p.packet; $('#packetPrev').classList.remove('d-none'); }
    if (p.game.image) { $('#gamePrev').src = p.game.image; $('#gamePrev').classList.remove('d-none'); }
    floating = p.ing.slice(); inside = p.insideItems.map(x => ({ ...x })); nutrition = p.nutritionRows.map(x => ({ ...x })); gallery = p.galleryItems.slice();
  }

  function preview(input, img) {
    input.addEventListener('change', () => { const f = input.files[0]; if (f) { img.src = URL.createObjectURL(f); img.classList.remove('d-none'); } });
  }
  preview(field('packet_image'), $('#packetPrev')); preview(field('game_image'), $('#gamePrev'));
  $('#addInside').addEventListener('click', () => { inside.push({ ingredient: (ingredients[0] || {}).slug || '', label: '' }); insideRows(); });
  $('#addNutri').addEventListener('click', () => { nutrition.push({ label: '', value: '' }); nutriRows(); });

  function error(msg) { const e = $('#pfErr'); e.textContent = msg; e.classList.toggle('d-none', !msg); if (msg) A.toast(msg, 'error'); }

  $('#pf').addEventListener('submit', async e => {
    e.preventDefault(); if (saving) return; error('');
    if (!field('name').value.trim()) { error('Enter the flavour name.'); field('name').focus(); return; }
    if (!(Number(field('price').value) > 0)) { error('Enter a price above zero.'); field('price').focus(); return; }
    if (!product && !field('packet_image').files[0]) { error('Upload the packet image.'); return; }
    const fd = new FormData();
    ['name', 'category_id', 'price', 'mrp', 'net_weight', 'slug', 'sku', 'gst_rate', 'hsn_code', 'tagline', 'description', 'hint', 'tags', 'game_name', 'game_en', 'game_line', 'theme_bg', 'theme_bg2', 'theme_ink', 'theme_on', 'theme_accent', 'theme_tone', 'stock_qty', 'sort_order'].forEach(n => fd.append(n, field(n).value));
    fd.append('track_stock', field('track_stock').checked); fd.append('active', field('active').checked);
    fd.append('floating', JSON.stringify(floating));
    fd.append('inside', JSON.stringify(inside.filter(r => r.label.trim())));
    fd.append('nutrition', JSON.stringify(nutrition.filter(r => r.label.trim())));
    fd.append('remove_gallery', JSON.stringify(removeGallery));
    ['packet_image', 'game_image'].forEach(n => { const f = field(n).files[0]; if (f) fd.append(n, f); });
    Array.from(field('gallery').files).forEach(f => fd.append('gallery_files', f));
    saving = true; A.loading($('#save'), true, 'Saving');
    const r = await A.api(product ? 'PUT' : 'POST', product ? urls.product.replace('__ID__', product.id) : urls.products, fd, true);
    saving = false; A.loading($('#save'), false);
    if (!r.ok) { error(r.error); return; }
    A.toast('Product saved');
    setTimeout(() => { window.location.href = urls.next; }, 500);
  });

  Promise.all([
    A.api('GET', urls.categories), A.api('GET', urls.ingredients),
    productId ? A.api('GET', urls.product.replace('__ID__', productId) + '?admin=1') : Promise.resolve(null)
  ]).then(([c, i, p]) => {
    if (!c.ok || !i.ok) { error((c.error || i.error)); return; }
    field('category_id').innerHTML = c.data.categories.filter(x => x.active).map(x => `<option value="${x.id}" ${x.isDefault ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    ingredients = i.data.ingredients.filter(x => x.active);
    if (p) {
      if (!p.ok) { error(p.error); return; }
      product = p.data.product; $('#pfTitle').textContent = 'Edit ' + product.name; fill(product);
    }
    floatPicker(); insideRows(); nutriRows(); galleryList(); themePrev();
  });
}
