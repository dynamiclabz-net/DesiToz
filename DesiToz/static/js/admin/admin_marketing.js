function AdminMarketingInit(csrf, urls) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let audience = 0, draftId = null, polling = null, statesLoaded = false;

  const STARTER = `<h2 style="margin:0 0 12px;font-size:22px;color:#4A0A07;">Hi {{first_name}}, new crunch just dropped!</h2>
<p>Write your message here. Keep it short, loud and desi.</p>
<p><a href="#" style="display:inline-block;background:#FFC72C;color:#4A0A07;border:3px solid #4A0A07;border-radius:99px;padding:12px 26px;font-weight:800;text-decoration:none;text-transform:uppercase;">Shop now</a></p>`;
  $('#editor').innerHTML = STARTER;

  /* ---------- audience filters ---------- */
  function filters() {
    const f = {
      orders_min: $('#oMin').value, orders_max: $('#oMax').value,
      states: Array.from($('#states').selectedOptions).map(o => o.value),
      ordered_from: $('#ordFrom').value, ordered_to: $('#ordTo').value, inactive_days: $('#inactive').value,
      coupon_used: $('#coupon').value, product_mode: $('#prodMode').value, products: Array.from($('#products').selectedOptions).map(o => o.value),
      spent_min: $('#spMin').value, spent_max: $('#spMax').value, joined_from: $('#joinFrom').value, joined_to: $('#joinTo').value
    };
    Object.keys(f).forEach(k => { if (f[k] === '' || (Array.isArray(f[k]) && !f[k].length)) delete f[k]; });
    return f;
  }
  function setFilters(f) {
    $('#oMin').value = f.orders_min ?? ''; $('#oMax').value = f.orders_max ?? ''; $('#inactive').value = f.inactive_days ?? '';
    $('#ordFrom').value = f.ordered_from || ''; $('#ordTo').value = f.ordered_to || ''; $('#coupon').value = f.coupon_used || '';
    $('#spMin').value = f.spent_min ?? ''; $('#spMax').value = f.spent_max ?? ''; $('#joinFrom').value = f.joined_from || ''; $('#joinTo').value = f.joined_to || '';
    $('#prodMode').value = f.product_mode || 'bought';
    Array.from($('#states').options).forEach(o => { o.selected = (f.states || []).includes(o.value); });
    Array.from($('#products').options).forEach(o => { o.selected = (f.products || []).map(String).includes(o.value); });
  }
  function loadAudience() {
    $('#audCount').textContent = '...';
    A.api('GET', urls.segment + '?' + A.qs({ filters: JSON.stringify(filters()), page_size: 15 })).then(r => {
      if (!r.ok) { $('#audRows').innerHTML = A.errorRow(3, r.error); return; }
      const d = r.data;
      if (!statesLoaded) {
        $('#states').innerHTML = d.states.map(s => `<option>${esc(s)}</option>`).join('');
        $('#products').innerHTML = d.products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
        statesLoaded = true;
      }
      audience = d.total;
      $('#audCount').textContent = d.total + (d.total === 1 ? ' person' : ' people'); $('#sendCount').textContent = d.total;
      $('#audRows').innerHTML = d.people.length ? d.people.map(p => `<tr><td><b>${esc(p.name)}</b><br><small class="text-secondary">${esc(p.email)}</small></td><td>${p.orders}</td><td class="text-end">${A.money(p.spent)}</td></tr>`).join('') + (d.total > d.people.length ? `<tr><td colspan="3" class="text-center text-secondary small">+ ${d.total - d.people.length} more</td></tr>` : '') : A.emptyRow(3, 'bi-people', 'Nobody matches these filters.');
    });
  }
  const reloadAud = A.debounce(loadAudience, 400);
  A.$$('#tabCompose .col-xl-5 input, #tabCompose .col-xl-5 select').forEach(el => el.addEventListener('input', reloadAud));
  $('#resetFilters').addEventListener('click', () => { setFilters({}); loadAudience(); });
  $('#presets').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const P = { all: {}, zero: { orders_min: 0, orders_max: 0 }, first: { orders_min: 1, orders_max: 1 }, repeat: { orders_min: 2 }, loyal: { orders_min: 6 }, lapsed: { orders_min: 1, inactive_days: 60 } };
    setFilters(P[b.dataset.p]); loadAudience();
  });

  /* ---------- editor ---------- */
  const ed = $('#editor');
  document.execCommand('styleWithCSS', false, true);
  A.$$('[data-cmd]').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); document.execCommand(b.dataset.cmd, false, null); }));
  A.$$('[data-block]').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); document.execCommand('formatBlock', false, b.dataset.block); }));
  A.$$('[data-color]').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); document.execCommand('foreColor', false, b.dataset.color); }));
  A.$$('[data-merge]').forEach(b => b.addEventListener('mousedown', e => { e.preventDefault(); ed.focus(); document.execCommand('insertText', false, b.dataset.merge); }));
  let saved = null;
  const keepSel = () => { const s = getSelection(); saved = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; };
  const restoreSel = () => { ed.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
  ['tbLink', 'tbButton', 'tbImage'].forEach(id => $('#' + id).addEventListener('mousedown', keepSel));
  $('#tbLink').addEventListener('click', async () => {
    const m = await A.formModal({ title: 'Add a link', html: '<label class="form-label" for="lk">Web address</label><input class="form-control" id="lk" type="url" placeholder="https://">', read: el => el.querySelector('#lk').value.trim(), validate: el => /^https?:\/\//.test(el.querySelector('#lk').value.trim()) ? '' : 'Start the address with https://' });
    if (m) { m.done(); restoreSel(); document.execCommand('createLink', false, m.values); }
  });
  $('#tbButton').addEventListener('click', async () => {
    const m = await A.formModal({ title: 'Add a button', html: '<label class="form-label" for="bl">Button text</label><input class="form-control mb-2" id="bl" value="Shop now"><label class="form-label" for="bu">Web address</label><input class="form-control" id="bu" type="url" placeholder="https://">', read: el => ({ t: el.querySelector('#bl').value.trim(), u: el.querySelector('#bu').value.trim() }), validate: el => /^https?:\/\//.test(el.querySelector('#bu').value.trim()) && el.querySelector('#bl').value.trim() ? '' : 'Enter the button text and a web address starting with https://' });
    if (m) { m.done(); restoreSel(); document.execCommand('insertHTML', false, `<p><a href="${esc(m.values.u)}" style="display:inline-block;background:#FFC72C;color:#4A0A07;border:3px solid #4A0A07;border-radius:99px;padding:12px 26px;font-weight:800;text-decoration:none;text-transform:uppercase;">${esc(m.values.t)}</a></p>`); }
  });
  $('#tbImage').addEventListener('click', async () => {
    const m = await A.formModal({ title: 'Add an image', html: '<label class="form-label" for="iu">Image web address</label><input class="form-control" id="iu" type="url" placeholder="https://.../picture.jpg"><div class="form-text">Host the picture somewhere public (your site, a CDN). Email apps can not show local files.</div>', read: el => el.querySelector('#iu').value.trim(), validate: el => /^https?:\/\//.test(el.querySelector('#iu').value.trim()) ? '' : 'Start the address with https://' });
    if (m) { m.done(); restoreSel(); document.execCommand('insertHTML', false, `<p><img src="${esc(m.values)}" alt="" style="max-width:100%;border-radius:16px;"></p>`); }
  });

  function payload(action) {
    return { action, name: $('#cName').value.trim() || $('#cSubject').value.trim(), subject: $('#cSubject').value.trim(), previewText: $('#cPreview').value.trim(), bodyHtml: ed.innerHTML, filters: filters(), testEmail: $('#testTo').value.trim() };
  }
  function precheck() {
    if (!$('#cSubject').value.trim()) { A.toast('Add a subject line first.', 'error'); $('#cSubject').focus(); return false; }
    if (!ed.textContent.trim()) { A.toast('Write something in the email first.', 'error'); return false; }
    return true;
  }

  function showPreview(html) {
    const el = document.createElement('div'); el.className = 'modal fade'; el.tabIndex = -1;
    el.innerHTML = '<div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content"><div class="modal-header"><h2 class="modal-title h5">Preview</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body p-2"><iframe class="preview-frame" title="Email preview"></iframe></div></div></div>';
    document.body.appendChild(el);
    el.querySelector('iframe').srcdoc = html;
    el.addEventListener('hidden.bs.modal', () => el.remove());
    new bootstrap.Modal(el).show();
  }
  $('#btnPreview').addEventListener('click', async e => {
    if (!precheck()) return;
    A.loading(e.currentTarget, true, 'Rendering');
    const r = await A.api('POST', urls.campaigns, payload('preview'));
    A.loading(e.currentTarget, false);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    showPreview(r.data.html);
  });

  $('#btnTest').addEventListener('click', async e => {
    if (!precheck()) return;
    const to = $('#testTo').value.trim() || urls.me;
    if (!to) { A.toast('Enter an email address to send the test to.', 'error'); $('#testTo').focus(); return; }
    $('#testTo').value = to;
    A.loading(e.currentTarget, true, 'Sending');
    const r = await A.api('POST', urls.campaigns, payload('test'));
    A.loading(e.currentTarget, false);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast('Test sent to ' + to);
  });

  async function save(action, btn) {
    A.loading(btn, true, action === 'send' ? 'Starting' : 'Saving');
    const body = payload(action);
    const r = draftId ? await A.api('PUT', urls.campaign.replace('__ID__', draftId), body) : await A.api('POST', urls.campaigns, body);
    A.loading(btn, false);
    if (!r.ok) { A.toast(r.error, 'error'); return null; }
    draftId = action === 'send' ? null : r.data.campaign.id;
    return r.data;
  }
  $('#btnDraft').addEventListener('click', async e => { if (!precheck()) return; if (await save('draft', e.currentTarget)) A.toast('Draft saved'); });
  $('#btnSend').addEventListener('click', async e => {
    if (!precheck()) return;
    if (!audience) { A.toast('No customers match these filters.', 'error'); return; }
    if (!await A.confirm({ title: `Send to ${audience} ${audience === 1 ? 'person' : 'people'}?`, body: 'Emails go out right away and can not be recalled. Send yourself a test first if you have not.', confirmText: 'Send now' })) return;
    const d = await save('send', e.currentTarget);
    if (d) { A.toast(`Sending to ${d.recipients} people...`); $('#histTab').click(); loadHistory(); }
  });

  /* ---------- history ---------- */
  function loadHistory() {
    A.api('GET', urls.campaigns).then(r => {
      if (!r.ok) { $('#histRows').innerHTML = A.errorRow(7, r.error); return; }
      const list = r.data.campaigns;
      $('#histRows').innerHTML = list.length ? list.map(c => `
        <tr><td><b>${esc(c.name)}</b><br><small class="text-secondary">${esc(c.subject)}</small></td><td>${A.pill(c.status)}</td><td>${c.recipients}</td><td>${c.sent}</td><td>${c.failed}</td><td>${A.dateTime(c.createdAt)}</td>
        <td class="text-end text-nowrap">${c.status === 'draft' ? `<button class="btn btn-sm btn-outline-secondary me-1" data-open="${c.id}">Open</button>` : ''}${c.status !== 'sending' ? `<button class="btn btn-sm btn-outline-danger" data-del="${c.id}" aria-label="Delete"><i class="bi bi-trash"></i></button>` : ''}</td></tr>`).join('') : A.emptyRow(7, 'bi-envelope', 'No campaigns yet.');
      A.$$('[data-open]').forEach(b => b.addEventListener('click', () => openDraft(b.dataset.open)));
      A.$$('[data-del]').forEach(b => b.addEventListener('click', async () => {
        if (!await A.confirm({ title: 'Delete this campaign?', confirmText: 'Delete', danger: true })) return;
        const res = await A.api('DELETE', urls.campaign.replace('__ID__', b.dataset.del)); if (!res.ok) { A.toast(res.error, 'error'); return; } loadHistory();
      }));
      clearTimeout(polling);
      if (list.some(c => c.status === 'sending')) polling = setTimeout(loadHistory, 3000);
    });
  }
  async function openDraft(id) {
    const r = await A.api('GET', urls.campaign.replace('__ID__', id));
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    const c = r.data.campaign; draftId = c.id;
    $('#cName').value = c.name; $('#cSubject').value = c.subject; $('#cPreview').value = c.previewText; ed.innerHTML = c.bodyHtml; setFilters(c.filters || {});
    document.querySelector('[data-bs-target="#tabCompose"]').click(); loadAudience();
  }
  $('#histTab').addEventListener('click', loadHistory);

  /* ---------- delivery log ---------- */
  let logPage = 1;
  function loadLog() {
    $('#logRows').innerHTML = A.skeleton(5, 5);
    A.api('GET', urls.emailLog + '?' + A.qs({ q: $('#lq').value.trim(), event: $('#le').value, status: $('#ls').value, page: logPage })).then(r => {
      if (!r.ok) { $('#logRows').innerHTML = A.errorRow(5, r.error); return; }
      $('#logRows').innerHTML = r.data.emails.length ? r.data.emails.map(l => `<tr><td>${A.dateTime(l.at)}</td><td><span class="chip">${esc(l.event)}</span></td><td>${esc(l.to)}</td><td>${esc(l.subject)}</td><td>${A.pill(l.status)}${l.error ? `<br><small class="text-danger">${esc(l.error)}</small>` : ''}</td></tr>`).join('') : A.emptyRow(5, 'bi-envelope', 'No emails yet.');
      A.pager($('#logPager'), r.data.meta, p => { logPage = p; loadLog(); });
    });
  }
  $('#logTab').addEventListener('click', loadLog);
  const rl = A.debounce(() => { logPage = 1; loadLog(); }, 350);
  $('#lq').addEventListener('input', rl); $('#le').addEventListener('change', rl); $('#ls').addEventListener('change', rl);

  loadAudience();
}
