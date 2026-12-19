/* Desitoz — cart store + API helper, backed by the Django backend.
   The cart lives on the server (per session while logged out, per user once logged in). This file keeps a
   local copy so the UI stays instant: changes are applied at once, sent to the server, then replaced by
   the server's numbers. The page's HTML already contains the first copy (DT_BOOT.cart). */
(function () {
  var D = window.DT_DATA, B = window.DT_BOOT;
  var urls = (B.urls && B.urls.api) || {};
  var csrfToken = '';

  /* ---------- API helper (all calls go through callApi from api_caller.js) ---------- */
  var DTApi = {
    init: function (csrf) { csrfToken = csrf || ''; },
    setCsrf: function (t) { if (t) csrfToken = t; },
    csrf: function () { return csrfToken; },
    url: function (key, id) {
      var u = urls[key] || '';
      return id == null ? u : u.replace('__ID__', encodeURIComponent(id));
    },
    /* resolves to { ok, data, error } so callers never touch the [ok, payload] tuple */
    call: function (method, key, body, id) {
      return callApi(method, DTApi.url(key, id), body || null, csrfToken).then(function (r) {
        if (!r[0]) return { ok: false, data: null, error: 'Could not reach the server. Please check your connection.' };
        var p = r[1] || {};
        if (p.success) return { ok: true, data: p.data, error: null };
        return { ok: false, data: p.data || null, error: p.error || p.detail || 'Something went wrong. Please try again.', loggedOut: !!p.user_not_logged_in };
      });
    },
    user: B.user || null,
    setUser: function (u) { DTApi.user = u; document.dispatchEvent(new CustomEvent('user:change', { detail: { user: u } })); }
  };
  window.DTApi = DTApi;

  /* ---------- cart ---------- */
  var state = normalize(B.cart || {});
  var brand = D.brand;

  function normalize(c) {
    return {
      lines: (c.lines || []).map(function (l) { return { slug: l.slug, qty: l.qty }; }),
      subtotal: c.subtotal || 0, discount: c.discount || 0, shipping: c.shipping || 0,
      toFree: c.toFree != null ? c.toFree : brand.freeShipAt, freeShipAt: c.freeShipAt || brand.freeShipAt,
      onlinePct: c.onlinePct != null ? c.onlinePct : brand.onlinePct, onlineDiscount: c.onlineDiscount || 0,
      totalCod: c.totalCod || 0, totalOnline: c.totalOnline || 0,
      coupon: c.coupon || null, couponError: c.couponError || null
    };
  }

  /* local maths, identical to the server's rules; the server's answer always wins */
  function recalc(s) {
    var sub = s.lines.reduce(function (n, l) { var f = D.bySlug[l.slug]; return n + (f ? f.price * l.qty : 0); }, 0), disc = 0, c = s.coupon;
    if (c && sub > 0 && sub >= (c.minOrder || 0)) {
      disc = c.type === 'percent' ? Math.round(sub * c.value / 100) : c.value;
      if (c.type === 'percent' && c.maxDiscount) disc = Math.min(disc, c.maxDiscount);
      disc = Math.max(0, Math.min(disc, sub));
    }
    var after = sub - disc, fee = brand.shipFee;
    s.subtotal = sub; s.discount = disc;
    s.shipping = sub === 0 || after >= s.freeShipAt ? 0 : fee;
    s.toFree = sub === 0 ? s.freeShipAt : Math.max(0, s.freeShipAt - after);
    s.onlineDiscount = sub ? Math.round(after * s.onlinePct / 100) : 0;
    s.totalCod = after + s.shipping; s.totalOnline = s.totalCod - s.onlineDiscount;
    return s;
  }

  function emit() { document.dispatchEvent(new CustomEvent('cart:change', { detail: { lines: state.lines } })); }
  function fingerprint(s) { return JSON.stringify([s.lines, s.subtotal, s.discount, s.shipping, s.coupon && s.coupon.code]); }

  /* server cart replaces local copy; only repaint when something actually differs */
  function adopt(serverCart) {
    var next = normalize(serverCart), changed = fingerprint(next) !== fingerprint(state);
    state = next;
    if (changed) emit();
  }

  var queue = Promise.resolve();
  function send(method, key, body, id) {
    queue = queue.then(function () {
      return DTApi.call(method, key, body, id).then(function (r) {
        if (r.ok && r.data && r.data.cart) { adopt(r.data.cart); return r; }
        if (!r.ok) {
          if (window.DT && DT.toast) DT.toast({ title: 'Oye, ek minute!', msg: r.error });
          return DTApi.call('GET', 'cart').then(function (g) { if (g.ok) { state = normalize(g.data.cart); emit(); } return r; });
        }
        return r;
      });
    });
    return queue;
  }

  var Cart = {
    lines: function () { return state.lines.filter(function (l) { return D.bySlug[l.slug] && l.qty > 0; }); },
    count: function () { return Cart.lines().reduce(function (n, l) { return n + l.qty; }, 0); },
    qtyOf: function (slug) { var l = state.lines.filter(function (x) { return x.slug === slug; })[0]; return l ? l.qty : 0; },
    add: function (slug, qty) {
      qty = Math.max(1, Math.min(20, qty || 1));
      var l = state.lines.filter(function (x) { return x.slug === slug; })[0];
      if (l) l.qty = Math.min(20, l.qty + qty); else state.lines.push({ slug: slug, qty: qty });
      recalc(state); emit();
      return send('POST', 'cart', { slug: slug, qty: qty });
    },
    set: function (slug, qty) {
      qty = Math.max(0, Math.min(20, qty));
      state.lines.forEach(function (l) { if (l.slug === slug) l.qty = qty; });
      state.lines = state.lines.filter(function (l) { return l.qty > 0; });
      recalc(state); emit();
      return send('PUT', 'cartItem', { qty: qty }, slug);
    },
    remove: function (slug) {
      state.lines = state.lines.filter(function (l) { return l.slug !== slug; });
      recalc(state); emit();
      return send('DELETE', 'cartItem', null, slug);
    },
    clear: function () { state.lines = []; state.coupon = null; recalc(state); emit(); return send('DELETE', 'cartItem', null, 'all'); },
    refresh: function () { return DTApi.call('GET', 'cart').then(function (r) { if (r.ok) adopt(r.data.cart); return r; }); },
    adopt: adopt,
    subtotal: function () { return state.subtotal; },
    discount: function () { return state.discount; },
    shipping: function () { return state.shipping; },
    total: function () { return state.totalCod; },
    toFree: function () { return state.toFree; },
    freeShipAt: function () { return state.freeShipAt; },
    onlinePct: function () { return state.onlinePct; },
    onlineSaving: function () { return state.onlineDiscount; },
    coupon: function () { return state.coupon; },
    promo: function () { return state.coupon ? state.coupon.code : ''; },
    /* resolves to { ok, error } */
    applyPromo: function (code) {
      code = (code || '').trim();
      var req = code
        ? DTApi.call('POST', 'coupon', { code: code })
        : DTApi.call('DELETE', 'coupon');
      return req.then(function (r) {
        if (r.ok && r.data && r.data.cart) adopt(r.data.cart);
        if (r.ok) emit();
        return { ok: r.ok, error: r.error };
      });
    }
  };
  window.Cart = Cart;

  /* the page may have been opened with a stale cached copy: refresh once quietly */
  window.addEventListener('pageshow', function (e) { if (e.persisted) Cart.refresh(); });
})();
