/* Desitoz — cart store (localStorage, shared across pages) */
(function () {
  var D = window.DT_DATA;
  var KEY = 'desitoz_cart_v1';
  var PROMO_KEY = 'desitoz_promo_v1';

  function read() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return raw.filter(function (l) { return D.bySlug[l.slug] && l.qty > 0; });
    } catch (e) { return []; }
  }
  function write(lines) {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* storage blocked */ }
    document.dispatchEvent(new CustomEvent('cart:change', { detail: { lines: lines } }));
  }

  var Cart = {
    lines: read,
    count: function () { return read().reduce(function (n, l) { return n + l.qty; }, 0); },
    qtyOf: function (slug) {
      var l = read().filter(function (x) { return x.slug === slug; })[0];
      return l ? l.qty : 0;
    },
    add: function (slug, qty) {
      qty = Math.max(1, Math.min(20, qty || 1));
      var lines = read();
      var l = lines.filter(function (x) { return x.slug === slug; })[0];
      if (l) l.qty = Math.min(20, l.qty + qty); else lines.push({ slug: slug, qty: qty });
      write(lines);
    },
    set: function (slug, qty) {
      var lines = read();
      lines.forEach(function (l) { if (l.slug === slug) l.qty = Math.max(0, Math.min(20, qty)); });
      write(lines.filter(function (l) { return l.qty > 0; }));
    },
    remove: function (slug) { write(read().filter(function (l) { return l.slug !== slug; })); },
    clear: function () { write([]); },
    subtotal: function () {
      return read().reduce(function (s, l) { return s + D.bySlug[l.slug].price * l.qty; }, 0);
    },
    promo: function () {
      try {
        var code = (localStorage.getItem(PROMO_KEY) || '').toUpperCase();
        return D.brand.promos[code] ? code : '';
      } catch (e) { return ''; }
    },
    applyPromo: function (code) {
      code = (code || '').trim().toUpperCase();
      if (code && !D.brand.promos[code]) return false;
      try { localStorage.setItem(PROMO_KEY, code); } catch (e) { /* ignore */ }
      document.dispatchEvent(new CustomEvent('cart:change', { detail: {} }));
      return true;
    },
    discount: function () {
      var code = Cart.promo();
      return code ? Math.round(Cart.subtotal() * D.brand.promos[code] / 100) : 0;
    },
    shipping: function () {
      var sub = Cart.subtotal();
      if (sub === 0) return 0;
      return sub - Cart.discount() >= D.brand.freeShipAt ? 0 : D.brand.shipFee;
    },
    total: function () { return Cart.subtotal() - Cart.discount() + Cart.shipping(); },
    toFree: function () { return Math.max(0, D.brand.freeShipAt - (Cart.subtotal() - Cart.discount())); }
  };

  window.addEventListener('storage', function (e) {
    if (e.key === KEY || e.key === PROMO_KEY) document.dispatchEvent(new CustomEvent('cart:change', { detail: {} }));
  });

  window.Cart = Cart;
})();
