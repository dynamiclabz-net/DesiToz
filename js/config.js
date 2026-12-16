/* Desitoz — scroll tuning. Edit these numbers to set the feel of the home page.

   Each value is how much scrolling a pinned section needs, as a PERCENT OF THE SCREEN HEIGHT.
   Lower number = faster, less scrolling.  Higher number = slower, more cinematic.

   heroScroll       the logo growing + ingredients flying in + packets fanning up
   mascotScroll     the mascot walking through his four poses and lines
   spotlightScroll  "Something crunchy is coming": the chip flying in, breaking, then the close-up
   spotlightSmooth  seconds of easing on that scrub (0 = locked to the scrollbar, 1 = floaty)

   You can also try values live without editing anything: add them to the URL, e.g.
   index.html?spotlight=120&hero=300&mascot=250                                                  */
window.DT_CONFIG = {
  heroScroll: 380,
  mascotScroll: 330,
  spotlightScroll: 190,
  spotlightSmooth: 0.5
};

(function () {
  var q = new URLSearchParams(location.search), map = { hero: 'heroScroll', mascot: 'mascotScroll', spotlight: 'spotlightScroll', smooth: 'spotlightSmooth' };
  Object.keys(map).forEach(function (k) {
    var v = parseFloat(q.get(k));
    if (isFinite(v) && v >= 0) window.DT_CONFIG[map[k]] = v;
  });
})();
