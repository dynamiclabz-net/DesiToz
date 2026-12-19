/* Desitoz — WhatsApp OTP sign-in window, shared by checkout and the account page.
   DT.otp.start(mobile10, onDone) sends a code, lets the customer type it (or auto-fills it in development),
   verifies it on the server, adopts the merged cart and calls onDone(user). */
(function () {
  var $ = DT.$, reduce = DT.reduce, hasGsap = typeof gsap !== 'undefined', animate = hasGsap && !reduce;

  function build() {
    var el = document.createElement('div');
    el.className = 'otp'; el.id = 'otpModal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'otpTitle'); el.hidden = true;
    el.innerHTML = '<div class="otp-card" tabindex="-1">' +
      '<div id="otpAsk"><img class="otp-mas" src="' + DT_S + 'img/brand/mascot.webp" alt="" width="90" height="121">' +
      '<h2 id="otpTitle">Verify your WhatsApp</h2>' +
      '<p class="otp-sub">We are sending a 6-digit code to <b>+91 <span id="otpNum"></span></b></p>' +
      '<div class="otp-boxes" role="group" aria-label="6-digit one-time code">' +
      [1, 2, 3, 4, 5, 6].map(function (n) { return '<input class="otp-box" inputmode="numeric" autocomplete="' + (n === 1 ? 'one-time-code' : 'off') + '" maxlength="1" aria-label="Digit ' + n + '">'; }).join('') +
      '</div>' +
      '<p class="otp-hint" id="otpHint" role="status" aria-live="polite">Sending OTP on WhatsApp&hellip;</p>' +
      '<p class="otp-demo" id="otpDev" hidden>Development mode: the code fills in automatically.</p>' +
      '<div class="d-flex flex-wrap justify-content-center gap-3 mt-2"><button type="button" class="btn-dt btn-dt-sm" id="otpVerify">Verify</button><button type="button" class="co-link" id="otpResend" disabled>Resend code</button><button type="button" class="co-link" id="otpCancel">Cancel</button></div></div>' +
      '<div id="otpOk" class="otp-ok" hidden><img class="otp-mas otp-mas-big" id="otpMas" src="' + DT_S + 'img/brand/mascot.webp" alt="" width="150" height="201">' +
      '<h2>Verified! Shabaash!</h2><p class="otp-sub mb-0" id="otpOkMsg">Your WhatsApp number is confirmed.</p></div></div>';
    document.body.appendChild(el);
    return el;
  }

  var modal, card, boxes, hint, timers = [], tick = null, lastFocus = null, session = null;
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  var clearTimers = function () { timers.forEach(clearTimeout); timers = []; if (tick) { clearInterval(tick); tick = null; } };
  var code = function () { return boxes.map(function (b) { return b.value; }).join(''); };

  function mount() {
    if (modal) return;
    modal = $('#otpModal') || build();
    card = $('.otp-card', modal); boxes = DT.$$('.otp-box', modal); hint = $('#otpHint', modal);
    boxes.forEach(function (b, i) {
      b.addEventListener('input', function () {
        b.value = b.value.replace(/\D/g, '').slice(0, 1); b.classList.toggle('is-on', !!b.value);
        if (b.value && boxes[i + 1]) boxes[i + 1].focus();
        if (code().length === 6) verify();
      });
      b.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); });
      b.addEventListener('paste', function (e) {
        var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
        if (!t) return; e.preventDefault();
        boxes.forEach(function (x, k) { x.value = t[k] || ''; x.classList.toggle('is-on', !!x.value); });
        if (t.length === 6) verify();
      });
    });
    $('#otpCancel', modal).addEventListener('click', close);
    $('#otpVerify', modal).addEventListener('click', verify);
    $('#otpResend', modal).addEventListener('click', function () { if (session) send(session.mobile); });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#otpAsk', modal).hidden) close();
    });
  }

  function open(mobile) {
    lastFocus = document.activeElement;
    $('#otpNum', modal).textContent = mobile.slice(0, 5) + ' ' + mobile.slice(5);
    $('#otpAsk', modal).hidden = false; $('#otpOk', modal).hidden = true;
    boxes.forEach(function (b) { b.value = ''; b.classList.remove('is-on'); });
    modal.hidden = false; document.body.style.overflow = 'hidden';
    if (animate) { gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: .25 }); gsap.fromTo(card, { y: 60, scale: .85, rotation: -2 }, { y: 0, scale: 1, rotation: 0, duration: .6, ease: 'back.out(1.7)' }); }
    card.focus();
  }
  function close() {
    clearTimers(); session = null;
    modal.hidden = true; document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function countdown(seconds) {
    var btn = $('#otpResend', modal), left = seconds;
    btn.disabled = true; btn.textContent = 'Resend in ' + left + 's';
    if (tick) clearInterval(tick);
    tick = setInterval(function () {
      left--;
      if (left <= 0) { clearInterval(tick); tick = null; btn.disabled = false; btn.textContent = 'Resend code'; }
      else btn.textContent = 'Resend in ' + left + 's';
    }, 1000);
  }

  function send(mobile) {
    clearTimers();
    hint.textContent = 'Sending OTP on WhatsApp\u2026';
    boxes.forEach(function (b) { b.value = ''; b.classList.remove('is-on'); });
    DTApi.call('POST', 'otp', { mobile: mobile }).then(function (r) {
      if (!session) return;
      if (!r.ok) { hint.textContent = r.error; hint.style.color = 'var(--red)'; $('#otpResend', modal).disabled = false; return; }
      hint.style.color = ''; session.id = r.data.otp_id;
      countdown(r.data.resend_in || 30);
      if (r.data.dev_otp) {
        $('#otpDev', modal).hidden = false;
        var k = reduce ? .15 : 1, t = 900 * k;
        later(function () { hint.textContent = 'OTP received on WhatsApp. Filling it in\u2026'; }, t);
        r.data.dev_otp.split('').forEach(function (ch, i) {
          t += 300 * k;
          later(function () {
            boxes[i].value = ch; boxes[i].classList.add('is-on');
            if (animate) gsap.fromTo(boxes[i], { scale: .6, y: 8 }, { scale: 1, y: 0, duration: .35, ease: 'back.out(3)' });
          }, t);
        });
        later(verify, t + 500 * k);
      } else {
        $('#otpDev', modal).hidden = true;
        hint.textContent = 'Enter the 6-digit code we sent on WhatsApp.';
        boxes[0].focus();
      }
    });
  }

  var verifying = false;
  function verify() {
    if (!session || verifying || !session.id) return;
    var c = code();
    if (c.length !== 6) { hint.textContent = 'Enter all 6 digits.'; return; }
    verifying = true; hint.style.color = ''; hint.textContent = 'Verifying\u2026';
    DTApi.call('PUT', 'otpVerify', { otp: c }, session.id).then(function (r) {
      verifying = false;
      if (!session) return;
      if (!r.ok) { hint.textContent = r.error; hint.style.color = 'var(--red)'; return; }
      if (!r.data.otp_verified) {
        hint.textContent = r.data.message || 'That code is not right.'; hint.style.color = 'var(--red)';
        boxes.forEach(function (b) { b.value = ''; b.classList.remove('is-on'); }); boxes[0].focus();
        if (animate) gsap.fromTo(card, { x: -8 }, { x: 0, duration: .6, ease: 'elastic.out(1,.25)' });
        return;
      }
      DTApi.setCsrf(r.data.csrf_token);
      DTApi.setUser(r.data.user);
      if (r.data.cart) Cart.adopt(r.data.cart);
      success(r.data);
    });
  }

  function success(data) {
    clearTimers();
    var done = session.onDone; session = null;
    $('#otpAsk', modal).hidden = true; $('#otpOk', modal).hidden = false;
    $('#otpOkMsg', modal).textContent = data.new_user ? 'Welcome to Desitoz! Your account is ready.' : 'Welcome back' + (data.user.name ? ', ' + data.user.name.split(' ')[0] : '') + '!';
    if (animate) {
      gsap.fromTo('#otpMas', { y: 90, rotation: -35, scale: .3 }, { y: 0, rotation: 0, scale: 1, duration: 1, ease: 'elastic.out(1,.5)' });
      gsap.from('#otpOk h2, #otpOk p', { y: 24, opacity: 0, stagger: .12, duration: .5, ease: 'power3.out', delay: .3 });
    }
    later(function () { modal.hidden = true; document.body.style.overflow = ''; if (done) done(data.user, data); }, reduce ? 300 : 1700);
  }

  DT.otp = {
    start: function (mobile, onDone) {
      mount();
      session = { mobile: mobile, id: null, onDone: onDone };
      open(mobile); send(mobile);
    }
  };
})();
