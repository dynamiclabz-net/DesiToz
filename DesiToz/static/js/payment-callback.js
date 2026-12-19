/* Desitoz — payment processing page.
   Two ways in:
     ?order=DT-XXXXXX              finish (or retry) paying for an order that is waiting for payment
     ?ref=PAY-...&status=success   the customer is returning from a payment gateway page
   Either way the server verifies the payment; this page only shows progress and then sends the customer
   to the order tracking screen. */
window.PaymentCallbackInit = function (csrf, urls) {
  var $ = DT.$, reduce = DT.reduce, q = new URLSearchParams(location.search);
  var busy = $('#pcBusy'), fail = $('#pcFail'), ok = $('#pcOk'), hint = $('#pcHint');
  DTApi.init(csrf);

  function view(name) { busy.hidden = name !== 'busy'; fail.hidden = name !== 'fail'; ok.hidden = name !== 'ok'; }
  function success(order) {
    view('ok');
    var go = DT_U.account + '?track=' + encodeURIComponent(order.id) + '#orders';
    $('#pcTrack').href = go;
    setTimeout(function () { window.location.href = go; }, reduce ? 400 : 2200);
  }
  function failed(msg, order) {
    view('fail'); $('#pcFailMsg').textContent = msg || 'The payment did not go through.';
    $('#pcRetry').hidden = !order; $('#pcRetry').onclick = function () { window.location.href = DT_U.paymentCallback + '?order=' + encodeURIComponent(order); };
  }

  function confirm(ref, status, reason) {
    DTApi.call('PUT', 'paymentItem', { status: status, reason: reason }, ref).then(function (r) {
      if (!r.ok) { if (r.loggedOut) { window.location.href = DT_U.account; return; } failed(r.error); return; }
      if (r.data.paid) { success(r.data.order); return; }
      failed(r.data.reason, r.data.order && r.data.order.id);
    });
  }

  var ref = q.get('ref'), order = q.get('order');
  if (ref) { confirm(ref, (q.get('status') || '').toLowerCase(), q.get('reason') || ''); return; }
  if (!order) { failed('Nothing to process here.'); return; }

  view('busy');
  DTApi.call('POST', 'payment', { order_number: order }).then(function (r) {
    if (!r.ok) {
      if (r.loggedOut) { window.location.href = DT_U.account; return; }
      failed(r.error); return;
    }
    var info = r.data.payment;
    if (info.redirectUrl) { window.location.href = info.redirectUrl; return; }
    var k = reduce ? .15 : 1;
    setTimeout(function () { hint.textContent = 'Confirming with your bank\u2026'; }, 1300 * k);
    setTimeout(function () { confirm(info.paymentRef, q.get('payfail') ? 'failed' : 'success', 'Declined in test mode'); }, 2800 * k);
  });
};
