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

  /* ---------- account: profile, saved addresses, orders (demo: kept in this browser) ---------- */
  var ACC_KEY = 'desitoz_account_v1';
  var STAGES = [
    { k: 'placed', t: 'Order placed', d: 'We have your order and the kitchen has been told.', h: 0 },
    { k: 'confirmed', t: 'Confirmed', d: 'Order confirmed. Time to pack your crunch.', h: 0.05 },
    { k: 'packed', t: 'Packed', d: 'Sealed, boxed and ready for pickup.', h: 3 },
    { k: 'shipped', t: 'Shipped', d: 'Handed to the courier and on the move.', h: 24 },
    { k: 'out', t: 'Out for delivery', d: 'Your delivery partner is heading to you.', h: 72 },
    { k: 'delivered', t: 'Delivered', d: 'Delivered. Enjoy the crunch!', h: 96 }
  ];
  function accRead() {
    try {
      var a = JSON.parse(localStorage.getItem(ACC_KEY) || '{}');
      return { profile: a.profile || { name: '', email: '', phone: '' }, addresses: a.addresses || [], orders: a.orders || [] };
    } catch (e) { return { profile: { name: '', email: '', phone: '' }, addresses: [], orders: [] }; }
  }
  function accWrite(a) {
    try { localStorage.setItem(ACC_KEY, JSON.stringify(a)); } catch (e) { /* storage blocked */ }
    document.dispatchEvent(new CustomEvent('account:change'));
  }
  var uid = function (p) { return p + Math.random().toString(36).slice(2, 8); };

  var Account = {
    stages: STAGES,
    profile: function () { return accRead().profile; },
    setProfile: function (p) { var a = accRead(); a.profile = Object.assign(a.profile, p); accWrite(a); },
    addresses: function () { return accRead().addresses; },
    defaultAddress: function () { var l = accRead().addresses; return l.filter(function (x) { return x.isDefault; })[0] || l[0] || null; },
    saveAddress: function (ad) {
      var a = accRead(), list = a.addresses;
      if (ad.id) { list = list.map(function (x) { return x.id === ad.id ? Object.assign({}, x, ad) : x; }); }
      else { ad.id = uid('a_'); list.push(ad); }
      if (ad.isDefault || list.length === 1) list.forEach(function (x) { x.isDefault = x.id === ad.id || (list.length === 1); });
      a.addresses = list; accWrite(a); return ad.id;
    },
    findSame: function (ad) {
      return accRead().addresses.filter(function (x) { return x.line1.toLowerCase() === ad.line1.toLowerCase() && x.pin === ad.pin; })[0] || null;
    },
    removeAddress: function (id) {
      var a = accRead(); a.addresses = a.addresses.filter(function (x) { return x.id !== id; });
      if (a.addresses.length && !a.addresses.some(function (x) { return x.isDefault; })) a.addresses[0].isDefault = true;
      accWrite(a);
    },
    setDefault: function (id) { var a = accRead(); a.addresses.forEach(function (x) { x.isDefault = x.id === id; }); accWrite(a); },
    orders: function () { return accRead().orders.slice().sort(function (x, y) { return new Date(y.at) - new Date(x.at); }); },
    order: function (id) { return accRead().orders.filter(function (o) { return o.id === id; })[0] || null; },
    addOrder: function (o) { var a = accRead(); a.orders.push(o); accWrite(a); },
    stageIndex: function (o) {
      var hrs = (Date.now() - new Date(o.at).getTime()) / 36e5 + (o.boost || 0), idx = 0;
      STAGES.forEach(function (s, i) { if (hrs >= s.h) idx = i; });
      return idx;
    },
    stageTime: function (o, i) { return new Date(new Date(o.at).getTime() + Math.max(0, STAGES[i].h - (o.boost || 0)) * 36e5); },
    advance: function (id) {
      var a = accRead();
      a.orders.forEach(function (o) {
        if (o.id !== id) return;
        var next = Math.min(STAGES.length - 1, Account.stageIndex(o) + 1), hrs = (Date.now() - new Date(o.at).getTime()) / 36e5;
        o.boost = STAGES[next].h - hrs + 0.01;
      });
      accWrite(a);
    },
    clear: function () { try { localStorage.removeItem(ACC_KEY); } catch (e) { /* ignore */ } document.dispatchEvent(new CustomEvent('account:change')); }
  };
  window.Account = Account;
})();
