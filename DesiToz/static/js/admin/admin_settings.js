function AdminSettingsInit(csrf, urls) {
  const A = AdminUI, $ = A.$;
  const form = $('#sf');

  function fill(s) {
    A.$$('[name]', form).forEach(el => {
      const v = s[el.name];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v == null ? '' : v;
    });
  }

  A.api('GET', urls.list).then(r => {
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    fill(r.data.settings);
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const body = A.readForm(form);
    if (!body.onlinePaymentEnabled && !body.codEnabled) { A.toast('Keep at least one payment method turned on.', 'error'); return; }
    A.loading($('#save'), true, 'Saving');
    const r = await A.api('PUT', urls.settings, body);
    A.loading($('#save'), false);
    if (!r.ok) { A.toast(r.error, 'error'); return; }
    fill(r.data.settings); A.toast('Settings saved. The storefront is updated.');
  });
}
