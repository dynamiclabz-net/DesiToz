/* Desitoz admin — shared helpers: API calls, toasts, confirm dialog, pagination, formatting, theme. */
var AdminUI = (function () {
  var csrf = '', cfg = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function date(d) { return d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'; }
  function dateTime(d) { return d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-'; }
  function ago(d) {
    var s = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 1000));
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function qs(obj) {
    return Object.keys(obj).filter(function (k) { return obj[k] !== '' && obj[k] != null && obj[k] !== false; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]); }).join('&');
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms || 300); }; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* every call goes through callApi(); resolves to { ok, data, error } and handles an expired session */
  function api(method, url, body, multipart) {
    return callApi(method, url, body || null, csrf, !!multipart).then(function (r) {
      if (!r[0]) return { ok: false, data: null, error: 'Could not reach the server. Check your connection and try again.' };
      var p = r[1] || {};
      if (p.user_not_logged_in) { window.location.href = cfg.login; return { ok: false, data: null, error: 'Session expired' }; }
      if (p.success) return { ok: true, data: p.data, error: null };
      return { ok: false, data: p.data || null, error: p.error || p.detail || 'Something went wrong.' };
    });
  }

  function toast(msg, type) {
    var box = $('#adToasts'); if (!box) return;
    var t = document.createElement('div'); t.className = 'ad-toast' + (type === 'error' ? ' is-error' : ''); t.textContent = msg;
    box.appendChild(t); setTimeout(function () { t.remove(); }, type === 'error' ? 6000 : 3500);
  }

  /* confirmation dialog -> Promise<boolean> */
  function confirmBox(o) {
    return new Promise(function (resolve) {
      var el = document.createElement('div'); el.className = 'modal fade'; el.tabIndex = -1;
      el.innerHTML = '<div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-header border-0 pb-0"><h2 class="modal-title h5">' + esc(o.title || 'Are you sure?') + '</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
        '<div class="modal-body">' + (o.html || esc(o.body || '')) + '</div><div class="modal-footer border-0 pt-0"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">' + esc(o.cancelText || 'Cancel') + '</button><button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-dt') + '" data-ok>' + esc(o.confirmText || 'Confirm') + '</button></div></div></div>';
      document.body.appendChild(el);
      var m = new bootstrap.Modal(el), done = false;
      $('[data-ok]', el).addEventListener('click', function () { done = true; m.hide(); });
      el.addEventListener('hidden.bs.modal', function () { el.remove(); resolve(done); });
      m.show();
    });
  }

  /* modal with a form body: o.html, returns Promise<Element|null> (the modal element when confirmed, so the caller reads inputs) */
  function formModal(o) {
    return new Promise(function (resolve) {
      var el = document.createElement('div'); el.className = 'modal fade'; el.tabIndex = -1;
      el.innerHTML = '<div class="modal-dialog modal-dialog-centered ' + (o.size || '') + '"><form class="modal-content" novalidate><div class="modal-header border-0 pb-0"><h2 class="modal-title h5">' + esc(o.title) + '</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
        '<div class="modal-body">' + o.html + '<div class="alert alert-danger py-2 mt-3 mb-0 d-none" data-err></div></div><div class="modal-footer border-0 pt-0"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-dt">' + esc(o.confirmText || 'Save') + '</button></div></form></div>';
      document.body.appendChild(el);
      var m = new bootstrap.Modal(el), result = null;
      var form = $('form', el);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (o.validate) { var msg = o.validate(el); if (msg) { var er = $('[data-err]', el); er.textContent = msg; er.classList.remove('d-none'); return; } }
        result = el; m.hide();
      });
      el.addEventListener('hidden.bs.modal', function () { var r = result; if (r) { resolve({ values: o.read ? o.read(r) : r, done: function () { el.remove(); } }); } else { el.remove(); resolve(null); } });
      el.addEventListener('shown.bs.modal', function () { var f = $('input,select,textarea', el); if (f) f.focus(); });
      m.show();
    });
  }

  function pill(status, label) { return '<span class="pill s-' + esc(status) + '">' + esc(label || String(status).replace(/_/g, ' ')) + '</span>'; }

  function loading(btn, on, text) {
    if (!btn) return;
    if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>' + (text || 'Please wait'); }
    else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
  }

  function skeleton(cols, rows) {
    var tds = ''; for (var c = 0; c < cols; c++) tds += '<td><div class="ad-skel"></div></td>';
    var out = ''; for (var r = 0; r < (rows || 6); r++) out += '<tr>' + tds + '</tr>';
    return out;
  }
  function emptyRow(cols, icon, text) { return '<tr><td colspan="' + cols + '"><div class="ad-empty"><i class="bi ' + (icon || 'bi-inbox') + '"></i>' + esc(text || 'Nothing here yet') + '</div></td></tr>'; }
  function errorRow(cols, msg) { return '<tr><td colspan="' + cols + '"><div class="ad-empty text-danger"><i class="bi bi-exclamation-triangle"></i>' + esc(msg) + '</div></td></tr>'; }

  function pager(el, meta, onPage) {
    if (!el) return;
    if (!meta || meta.total_pages <= 1) { el.innerHTML = meta ? '<small class="text-secondary">' + meta.total + ' result' + (meta.total === 1 ? '' : 's') + '</small>' : ''; return; }
    var p = meta.page, last = meta.total_pages, pages = [];
    for (var i = Math.max(1, p - 2); i <= Math.min(last, p + 2); i++) pages.push(i);
    el.innerHTML = '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2"><small class="text-secondary">' + meta.total + ' results &middot; page ' + p + ' of ' + last + '</small><nav aria-label="Pages"><ul class="pagination pagination-sm mb-0">' +
      '<li class="page-item ' + (meta.has_previous ? '' : 'disabled') + '"><a class="page-link" href="#" data-p="' + (p - 1) + '">&laquo;</a></li>' +
      pages.map(function (n) { return '<li class="page-item ' + (n === p ? 'active' : '') + '"><a class="page-link" href="#" data-p="' + n + '">' + n + '</a></li>'; }).join('') +
      '<li class="page-item ' + (meta.has_next ? '' : 'disabled') + '"><a class="page-link" href="#" data-p="' + (p + 1) + '">&raquo;</a></li></ul></nav></div>';
    $$('[data-p]', el).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); if (!a.parentNode.classList.contains('disabled')) onPage(Number(a.dataset.p)); }); });
  }

  /* read every named control of a container into a plain object */
  function readForm(root) {
    var out = {};
    $$('[name]', root).forEach(function (el) {
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else if (el.type !== 'file') out[el.name] = el.value;
    });
    return out;
  }

  function init(csrfToken, config) {
    csrf = csrfToken; cfg = config || {};
    var side = $('#adSide');
    var menu = $('#adMenu'); if (menu) menu.addEventListener('click', function () { side.classList.toggle('is-open'); });
    document.addEventListener('click', function (e) { if (side && side.classList.contains('is-open') && !e.target.closest('#adSide') && !e.target.closest('#adMenu')) side.classList.remove('is-open'); });
    $$('#adTheme').forEach(function (b) {
      b.addEventListener('click', function () {
        var dark = document.documentElement.getAttribute('data-bs-theme') !== 'dark';
        document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
        try { localStorage.setItem('dt-admin-theme', dark ? 'dark' : 'light'); } catch (e) { /* ignore */ }
      });
    });
    var out = $('#adLogout');
    if (out && cfg.logout) out.addEventListener('click', function () { api('DELETE', cfg.logout).then(function () { window.location.href = cfg.login; }); });
    if (cfg.orders && $('#navPending')) {
      api('GET', cfg.orders + '?' + qs({ status: 'placed', page_size: 1 })).then(function (r) {
        if (r.ok && r.data.meta.total) { var b = $('#navPending'); b.textContent = r.data.meta.total; b.classList.remove('d-none'); }
      });
    }
  }

  return { init: init, api: api, esc: esc, money: money, date: date, dateTime: dateTime, ago: ago, qs: qs, debounce: debounce, $: $, $$: $$,
    toast: toast, confirm: confirmBox, formModal: formModal, pill: pill, loading: loading, skeleton: skeleton, emptyRow: emptyRow, errorRow: errorRow,
    pager: pager, readForm: readForm, csrf: function () { return csrf; } };
})();
