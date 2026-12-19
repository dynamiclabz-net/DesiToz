function AdminActivityInit(csrf, urls) {
  const A = AdminUI, $ = A.$, esc = A.esc;
  let page = 1, modulesLoaded = false;

  function load() {
    $('#rows').innerHTML = A.skeleton(6, 8);
    A.api('GET', urls.list + '?' + A.qs({ q: $('#fq').value.trim(), module: $('#fm').value, role: $('#fr').value, date_from: $('#fdf').value, date_to: $('#fdt').value, page })).then(r => {
      if (!r.ok) { $('#rows').innerHTML = A.errorRow(6, r.error); return; }
      if (!modulesLoaded) { $('#fm').innerHTML += r.data.modules.map(m => `<option>${esc(m)}</option>`).join(''); modulesLoaded = true; }
      $('#rows').innerHTML = r.data.logs.length ? r.data.logs.map(l => `
        <tr><td class="text-nowrap">${A.dateTime(l.at)}</td><td><b>${esc(l.actor)}</b> ${l.role ? `<span class="chip">${esc(l.role)}</span>` : ''}</td><td><span class="chip">${esc(l.module)}</span></td><td>${esc(l.action.replace(/_/g, ' '))}</td><td>${esc(l.description)}${l.object ? `<br><small class="text-secondary">${esc(l.object)}</small>` : ''}</td><td class="text-secondary small">${esc(l.ip)}</td></tr>`).join('') : A.emptyRow(6, 'bi-clipboard-data', 'Nothing logged for these filters.');
      A.pager($('#pager'), r.data.meta, p => { page = p; load(); });
    });
  }
  const reload = A.debounce(() => { page = 1; load(); }, 350);
  $('#fq').addEventListener('input', reload); ['fm', 'fr', 'fdf', 'fdt'].forEach(id => $('#' + id).addEventListener('change', reload));
  load();
}
