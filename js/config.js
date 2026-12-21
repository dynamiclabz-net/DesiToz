/* Desitoz — tuning knobs for the home page. Change a number, save, refresh.

   ---- PAGE ORDER: newMode ----
   newMode: false   (default) The big hero (logo + flying ingredients) is HIDDEN and the page opens with the
                    "Namaste, doston!" mascot section, followed by the flavours.
   newMode: true    The hero stays as it was, and "Namaste, doston!" is the second section.
   Try it without editing:  index.html?new_mode=true   (or ?new_mode=false)

   You can also try any value live without editing: add it to the URL, e.g.
   index.html?heroSpeed=2&trailSize=0.5&pileTotal=160&pileCrunchies=50

   ---- SCROLL LENGTH (percent of the screen height each pinned section needs) ----
   Every length has three versions so each device can be tuned on its own:
       name  = desktop (1100px and wider)      nameTablet = 768 to 1099px      nameMobile = under 768px
   A smaller number = less scrolling = a faster animation. On phones and tablets try 120 to 250.
   To preview a device on your computer add ?device=mobile or ?device=tablet to the URL,
   e.g.  index.html?device=mobile&heroScrollMobile=150

   heroScroll       hero base length: logo grows, ingredients fly in, packets fan up
   heroSpeed        hero speed multiplier. 1 = original. 2 = twice as fast (half the scrolling).
                    Final hero length = heroScroll / heroSpeed
   heroScrollTablet / heroScrollMobile      same, for tablets / phones
   mascotScroll     mascot section length            (also mascotScrollTablet / mascotScrollMobile)
   spotlightScroll  "Something crunchy is coming" length   (also spotlightScrollTablet / spotlightScrollMobile)
   spotlightSmooth  seconds of easing on that section (0 = locked to scrollbar, 1 = floaty)

   ---- HERO LOGO ----
   logoSize         widest the big hero logo ever gets, in pixels (it is also capped at 78% of the screen).
                    Lower it if the logo ever looks too big or soft. 780 = current.
   To test the logo while scrolling, open  index.html?logotest=1  (shows a live readout panel).

   ---- CURSOR TRAIL (the falling crunchies / makhana / multigrain behind the mouse) ----
   trailSize        size multiplier. 1 = big, 0.5 = half size, 0.3 = tiny
   trailSpacing     pixels the mouse must move before the next piece drops (higher = fewer pieces)
   trailPieces      how many pieces can be on screen at once
   trailCrunchies / trailMakhana / trailMultigrain / trailOther
                    ratio between the kinds of piece. Only the proportions matter:
                    crunchies 4 : makhana 3 : multigrain 1 : other 3 is the same as 8 : 6 : 2 : 6.
                    Set one to 0 to remove that kind. "other" = chilli, garlic, spices...

   ---- HERO PILE (the heap that drops in on first load) ----
   pileTotal        total pieces on desktop
   pileTotalMobile  total pieces on phones AND tablets (under 1100px wide or touch-only). Keep this under ~60:
                   every piece is a GPU layer and phones/tablets run out of memory long before desktops do.
                   Total pieces on phones/tablets
   pileSize         size multiplier for every piece. 1 = current, 0.7 = smaller, 1.3 = bigger
   pileDropSpeed    how fast the heap falls on load. 1 = current, 2 = twice as fast
   pileCrunchies / pileMakhana / pileMultigrain / pileOther
                    ratio between the kinds of piece (same rule as the trail ratio)        */
window.DT_CONFIG = {
  newMode: false,

  heroScroll: 180,
  heroScrollTablet: 170,
  heroScrollMobile: 140,
  heroSpeed: 1.5,
  mascotScroll: 330,
  mascotScrollTablet: 240,
  mascotScrollMobile: 180,
  spotlightScroll: 190,
  spotlightScrollTablet: 150,
  spotlightScrollMobile: 120,
  spotlightSmooth: 0.5,

  logoSize: 700,

  trailSize: 0.6,
  trailSpacing: 30,
  trailPieces: 42,
  trailCrunchies: 4,
  trailMakhana: 3,
  trailMultigrain: 1,
  trailOther: 3,

  pileTotal: 232,
  pileTotalMobile: 120,
  pileSize: 0.75,
  pileDropSpeed: 2,
  pileCrunchies: 100,
  pileMakhana: 56,
  pileMultigrain: 24,
  pileOther: 52
};

(function () {
  var q = new URLSearchParams(location.search);
  var mode = q.get('new_mode');
  if (mode === null) mode = q.get('newMode');
  if (mode !== null) window.DT_CONFIG.newMode = /^(true|1|yes|on)$/i.test(mode);
  Object.keys(window.DT_CONFIG).forEach(function (k) {
    if (k === 'newMode') return;
    var v = parseFloat(q.get(k));
    if (isFinite(v) && v >= 0) window.DT_CONFIG[k] = v;
  });
  var legacy = { hero: 'heroScroll', mascot: 'mascotScroll', spotlight: 'spotlightScroll', smooth: 'spotlightSmooth' };
  Object.keys(legacy).forEach(function (k) {
    var v = parseFloat(q.get(k));
    if (isFinite(v) && v >= 0) window.DT_CONFIG[legacy[k]] = v;
  });
})();
