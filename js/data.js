/* Desitoz — product catalogue & brand config.
   Add a sixth flavour by dropping its packet in /img/packets and pushing one more object below:
   every section (hero fan, flavour ring, playground, product page, cart) is data-driven. */
(function () {
  var flavours = [
    {
      slug: 'achari',
      game: { name: 'Patang Baazi', en: 'Kite flying', line: 'Rooftop, manjha and one big cry: wo kaata! Tangy, spicy and sky-high.' },
      name: 'Achari',
      price: 59,
      packet: 'img/packets/achari.webp',
      theme: { bg: '#F28A1E', bg2: '#D9610B', ink: '#3A0805', on: '#3A0805', accent: '#FFD23F', tone: 'light' },
      tags: ['Tangy', 'Spicy', 'Pickle-y'],
      tagline: "Dadi ke achar wali tang.",
      desc: "Tangy mango-pickle masala with a mustard and fennel kick \u2014 the taste of dadi's achar jar, crunched into a roasted makhana & millet chip.",
      ing: ['pickle-jar', 'raw-mango', 'red-chilli', 'green-chilli', 'mustard', 'fennel'],
      inside: [['Achar masala', 'pickle-jar'], ['Raw mango tang', 'raw-mango'], ['Red chilli', 'red-chilli'], ['Mustard seeds', 'mustard'], ['Fennel', 'fennel']],
      hint: 'Achari? Dadi ka pickle, chip ke andar!'
    },
    {
      slug: 'creamonion',
      game: { name: 'Pitthu', en: 'Seven stones', line: 'Stack the stones, dodge the ball, then cool down with something creamy.' },
      name: 'Cream & Onion',
      price: 59,
      packet: 'img/packets/creamonion.webp',
      theme: { bg: '#8DC63F', bg2: '#5FA52A', ink: '#1E3A08', on: '#1E3A08', accent: '#FFF6E3', tone: 'light' },
      tags: ['Creamy', 'Mellow', 'Classic'],
      tagline: 'Classic hai boss, kabhi fail nahi hota.',
      desc: 'Creamy, mellow and oniony \u2014 the all-time party favourite, rebuilt on a roasted makhana & millet crunch.',
      ing: ['onion-rings', 'onion-half', 'cream-swirl', 'cream-bowl', 'spring-onion', 'herb'],
      inside: [['Cream', 'cream-swirl'], ['Onion', 'onion-half'], ['Spring onion', 'spring-onion'], ['Fresh herbs', 'herb']],
      hint: 'Cream & Onion \u2014 classic hai, kabhi fail nahi hota!'
    },
    {
      slug: 'masala',
      game: { name: 'Rassa Kashi', en: 'Tug of war', line: 'Pull harder! Masala Magic brings all the heat to the rope.' },
      name: 'Masala Magic',
      price: 59,
      packet: 'img/packets/masala.webp',
      theme: { bg: '#1B4268', bg2: '#0C2542', ink: '#07182C', on: '#FFF6E3', accent: '#FFC72C', tone: 'dark' },
      tags: ['Bold', 'Teekha', 'Desi masala'],
      tagline: 'Teekha pasand hai? Yeh tumhara hai.',
      desc: 'A bold blast of Indian masala and chilli heat, for people who like their snack with swagger.',
      ing: ['chilli-powder', 'dried-chilli', 'star-anise', 'cardamom', 'peppercorn', 'cinnamon'],
      inside: [['Chilli', 'chilli-powder'], ['Whole spices', 'star-anise'], ['Pepper', 'peppercorn'], ['Elaichi', 'cardamom']],
      hint: 'Masala Magic \u2014 teekha pasand hai? Yeh tumhara hai!'
    },
    {
      slug: 'dahipapdi',
      game: { name: 'Daud', en: 'The sprint', line: 'On your marks! Chatpata, cool and quick off the line.' },
      name: 'Dahi Papdi Chaat',
      price: 59,
      packet: 'img/packets/dahipapdi.webp',
      theme: { bg: '#12877F', bg2: '#0A5F5A', ink: '#04302D', on: '#FFF6E3', accent: '#FFC72C', tone: 'dark' },
      tags: ['Chatpata', 'Cool & tangy', 'Sweet-spicy'],
      tagline: 'Chaat ki craving? Bina plate ke!',
      desc: 'All the joy of dahi papdi chaat \u2014 cool, tangy, sweet and spicy \u2014 in a crunchy chip you can eat straight from the pouch.',
      ing: ['dahi-bowl', 'sev', 'pomegranate', 'mint', 'papdi', 'coriander'],
      inside: [['Dahi', 'dahi-bowl'], ['Sev', 'sev'], ['Anaar', 'pomegranate'], ['Pudina', 'mint'], ['Papdi crunch', 'papdi']],
      hint: 'Chaat ki craving? Yeh lo, bina plate ke!'
    },
    {
      slug: 'cheesetomato',
      game: { name: 'Pakdam Pakdai', en: 'Chain tag', line: 'Big laughs, bigger chases. Cheesy fun that is hard to catch.' },
      name: 'Cheese & Tomato',
      price: 59,
      packet: 'img/packets/cheesetomato.webp',
      theme: { bg: '#FFC928', bg2: '#FFAA0B', ink: '#4B0A07', on: '#4B0A07', accent: '#E5302A', tone: 'light' },
      tags: ['Cheesy', 'Tangy', 'Kids-approved'],
      tagline: 'Cheesy aur tangy, double dhamaka!',
      desc: 'Sunny, cheesy and tangy \u2014 a cheese and tomato combo that disappears faster than you planned.',
      ing: ['cheese-wedge', 'tomato', 'tomato-half', 'cheese-cubes', 'basil', 'cheese-shred'],
      inside: [['Cheese', 'cheese-wedge'], ['Tomato', 'tomato'], ['Basil', 'basil'], ['Cheese shreds', 'cheese-shred']],
      hint: 'Cheesy aur tangy \u2014 double dhamaka!'
    }    
  ];

  var bySlug = {};
  flavours.forEach(function (f, i) { f.index = i; bySlug[f.slug] = f; });

  var words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

  window.DT_DATA = {
    brand: {
      name: 'Desitoz',
      company: 'Univora Foods Pvt. Ltd.',
      netWt: '80 g',
      email: 'hello@desitoz.com',
      freeShipAt: 289,
      shipFee: 49,
      promos: { DESI10: 10, CRUNCH5: 5 },
      idea: 'Loud, but still desi',
      packLine: 'Made for the love of crunch',
      hashtag: '#HarFlavourEkKhel',
      about: 'Desi Toz is a roasted makhana & millet chip with loud desi flavours, made for young Indians who want crunch without the fried-snack guilt.'
    },
    flavours: flavours,
    bySlug: bySlug,
    generic: ['makhana-1', 'makhana-2', 'chip', 'chilli-flakes', 'coriander-leaf', 'lemon', 'garlic', 'red-chilli'],
    word: function (n) { return words[n] || String(n); },
    money: function (n) { return '\u20B9' + Number(n).toLocaleString('en-IN'); },
    labelFacts: [
      { icon: 'bi-fire', title: 'Roasted, not fried', text: 'Crunch that comes from the oven.' },
      { icon: 'bi-droplet-half', title: 'No palm oil', text: 'Printed right on the pack.' },
      { icon: 'bi-ban', title: 'No maida', text: 'Makhana & millet do the heavy lifting.' },
      { icon: 'bi-box-seam', title: '80 g net weight', text: 'One handy pouch, zero sharing.' }
    ]
  };
})();
