/* Desitoz — storefront data.
   Products, ingredient art, brand copy, the cart and every URL now come from the Django backend:
   the page renders them into <script id="dt-boot" type="application/json">. Nothing is hard-coded here.
   To add a sixth flavour, add it in the admin panel (Products) and every section updates by itself. */
(function () {
  var el = document.getElementById('dt-boot');
  var B = el ? JSON.parse(el.textContent) : { flavours: [], brand: {}, urls: { pages: {}, api: {} }, ingredients: {}, generic: [] };

  window.DT_BOOT = B;
  window.DT_S = B.static || '/static/';        // static files prefix, used for brand images
  window.DT_U = B.urls.pages;                  // page URLs (home, product, cart, checkout, account)
  window.DT_ING = B.ingredients || {};         // ingredient slug -> picture URL

  var flavours = B.flavours;
  var bySlug = {};
  flavours.forEach(function (f, i) { f.index = i; bySlug[f.slug] = f; });

  var words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  var brand = Object.assign({ promos: {} }, B.brand);

  window.DT_DATA = {
    brand: brand,
    flavours: flavours,
    bySlug: bySlug,
    generic: B.generic && B.generic.length ? B.generic : ['makhana-1', 'makhana-2', 'chip'],
    word: function (n) { return words[n] || String(n); },
    money: function (n) { return '\u20B9' + Number(n).toLocaleString('en-IN'); },
    labelFacts: [
      { icon: 'bi-fire', title: 'Roasted, not fried', text: 'Crunch that comes from the oven.' },
      { icon: 'bi-droplet-half', title: 'No palm oil', text: 'Printed right on the pack.' },
      { icon: 'bi-ban', title: 'No maida', text: 'Makhana & millet do the heavy lifting.' },
      { icon: 'bi-box-seam', title: (brand.netWt || '80 g') + ' net weight', text: 'One handy pouch, zero sharing.' }
    ]
  };
})();
