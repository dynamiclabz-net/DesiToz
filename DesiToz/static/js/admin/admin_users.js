function AdminUsersInit(csrf, urls, meId) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let page = 1, users = [];

  function load() {
    $('#rows').innerHTML = A.skeleton(7, 5);
    A.api('GET', urls.list + '?' + A.qs({ q: $('#fq').value.trim(), role: $('#fr').value, active: $('#fa').value, page })).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(7, r.error); return; }
      users = r.data.users;
      $('#rows').innerHTML = users.length ? users.map(u => `
        <tr>
          <td><b>${esc(u.name || 'No name yet')}</b>${u.id === meId ? ' <span class="chip">You</span>' : ''}<br><small class="text-secondary">+91 ${esc(u.phone)}${u.email ? ' &middot; ' + esc(u.email) : ''}</small></td>
          <td>${u.role === 'admin' ? '<span class="pill s-confirmed">Admin</span>' : '<span class="pill s-skipped">Customer</span>'}</td>
          <td>${A.date(u.joined)}</td><td>${u.lastLogin ? A.ago(u.lastLogin) : '<span class="text-secondary">Never</span>'}</td>
          <td class="text-end">${A.money(u.ordersTotal)}</td>
          <td>${A.pill(u.isActive ? 'delivered' : 'cancelled', u.isActive ? 'Active' : 'Deactivated')}</td>
          <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary" data-edit="${u.id}"><i class="bi bi-pencil"></i> Edit</button></td>
        </tr>`).join('') : A.emptyRow(7, 'bi-people', 'No users found.');
      A.pager($('#pager'), r.data.meta, p => { page = p; load(); });
      A.$$('[data-edit]').forEach(b => b.addEventListener('click', () => edit(users.find(x => String(x.id) === b.dataset.edit))));
    });
  }

  async function edit(u) {
    const isNew = !u; u = u || { name: '', phone: '', email: '', role: 'admin', isActive: true };
    const m = await A.formModal({
      title: isNew ? 'New admin' : 'Edit ' + (u.name || u.phone),
      html: `<div class="row g-3">
        <div class="col-md-6"><label class="form-label" for="uPhone">Mobile number</label><div class="input-group"><span class="input-group-text">+91</span><input class="form-control" id="uPhone" inputmode="numeric" maxlength="10" value="${esc(u.phone)}" ${isNew ? '' : 'readonly'}></div></div>
        <div class="col-md-6"><label class="form-label" for="uName">Full name</label><input class="form-control" id="uName" value="${esc(u.name)}"></div>
        <div class="col-md-6"><label class="form-label" for="uEmail">Email</label><input class="form-control" id="uEmail" type="email" value="${esc(u.email)}"></div>
        <div class="col-md-6"><label class="form-label" for="uRole">Role</label><select class="form-select" id="uRole"><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin (full access)</option><option value="customer" ${u.role === 'customer' ? 'selected' : ''}>Customer</option></select></div>
        <div class="col-12"><label class="form-label" for="uPass">${isNew ? 'Password' : 'New password'} <small class="text-secondary fw-normal">${isNew ? '(min 8 characters)' : '(leave empty to keep the current one)'}</small></label><input class="form-control" id="uPass" type="password" autocomplete="new-password"></div>
        ${isNew ? '' : `<div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="uActive" ${u.isActive ? 'checked' : ''}><label class="form-check-label" for="uActive">Account is active</label></div></div>`}
      </div>`,
      validate: el => {
        const phone = el.querySelector('#uPhone').value.trim(), role = el.querySelector('#uRole').value, pw = el.querySelector('#uPass').value;
        if (isNew && !/^[6-9]\d{9}$/.test(phone)) return 'Enter a valid 10-digit mobile number.';
        if (role === 'admin' && (isNew ? pw.length < 8 : pw && pw.length < 8)) return 'Admins need a password of at least 8 characters.';
        return '';
      },
      read: el => ({ mobile: el.querySelector('#uPhone').value.trim(), name: el.querySelector('#uName').value.trim(), email: el.querySelector('#uEmail').value.trim(), role: el.querySelector('#uRole').value, password: el.querySelector('#uPass').value, is_active: isNew ? true : el.querySelector('#uActive').checked })
    });
    if (!m) return;
    m.done();
    const body = m.values; if (!body.password) delete body.password;
    const r = await A.api(isNew ? 'POST' : 'PUT', isNew ? urls.list : urls.item.replace('__ID__', u.id), body);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    A.toast(isNew ? 'Admin created' : 'User saved'); load();
  }

  $('#addUser').addEventListener('click', () => edit(null));
  const reload = A.debounce(() => { page = 1; load(); }, 350);
  $('#fq').addEventListener('input', reload); ['fr', 'fa'].forEach(id => $('#' + id).addEventListener('change', reload));
  load();
}
