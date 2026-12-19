function AdminDashboardInit(csrf, urls) {
  const A = AdminUI;
  const $ = A.$;

  function tile(label, value, sub, icon, alert, href) {
    const inner = `<div class="stat ${alert ? 'is-alert' : ''}"><i class="bi ${icon} ico"></i><small>${A.esc(label)}</small><b>${value}</b><span class="sub">${sub || ''}</span></div>`;
    return `<div class="col-6 col-xl-3">${href ? `<a href="${href}" class="text-reset">${inner}</a>` : inner}</div>`;
  }

  function render(d) {
    const aov = d.last30.orders ? d.last30.revenue / d.last30.orders : 0;
    $('#stats').innerHTML =
      tile('Revenue today', A.money(d.today.revenue), `${d.today.orders} order${d.today.orders === 1 ? '' : 's'}`, 'bi-currency-rupee') +
      tile('Last 30 days', A.money(d.last30.revenue), `${d.last30.orders} orders &middot; avg ${A.money(Math.round(aov))}`, 'bi-graph-up-arrow') +
      tile('Waiting for approval', d.awaitingApproval, d.autoApprove ? 'Auto-approve is ON' : 'Approve to start packing', 'bi-hourglass-split', d.awaitingApproval > 0, urls.orders + '?status=placed') +
      tile('Ready to ship', d.toShip, `${d.inTransit} in transit`, 'bi-truck', false, urls.orders + '?status=confirmed') +
      tile('Abandoned carts', d.abandonedCarts.count, `${A.money(d.abandonedCarts.value)} left behind`, 'bi-cart-x', false, urls.abandoned) +
      tile('Awaiting payment', d.awaitingPayment, 'Online orders not paid yet', 'bi-credit-card', false, urls.orders + '?status=pending_payment') +
      tile('Customers', d.customers.total, `${d.customers.new30} new in 30 days`, 'bi-people') +
      tile('All-time revenue', A.money(d.allTime.revenue), `${d.allTime.orders} orders`, 'bi-trophy');

    const max = Math.max(1, ...d.daily.map(x => x.revenue));
    $('#chart').innerHTML = d.daily.map(x => `<div class="b" style="height:${Math.max(2, x.revenue / max * 100)}%"><span>${A.money(x.revenue)} &middot; ${x.orders} order${x.orders === 1 ? '' : 's'}</span></div>`).join('');
    $('#chartLabels').innerHTML = d.daily.map(x => `<span>${new Date(x.date).getDate()}</span>`).join('');
    $('#chartTotal').textContent = A.money(d.daily.reduce((n, x) => n + x.revenue, 0)) + ' total';

    const total = d.statusBreakdown.reduce((n, s) => n + s.count, 0) || 1;
    $('#statusList').innerHTML = d.statusBreakdown.map(s =>
      `<a class="d-block text-reset mb-2" href="${urls.orders}?status=${s.key}"><div class="d-flex justify-content-between"><span>${A.pill(s.key, s.label)}</span><b>${s.count}</b></div><div class="progress progress-sm mt-1"><div class="progress-bar" style="width:${s.count / total * 100}%"></div></div></a>`).join('');

    $('#recent').innerHTML = d.recentOrders.length ? d.recentOrders.map(o =>
      `<tr><td><a class="fw-bold" href="${urls.orderDetail.replace('__ID__', o.id)}">${A.esc(o.number)}</a><br><small class="text-secondary">${A.ago(o.createdAt)}</small></td><td>${A.esc(o.customer)}<br><small class="text-secondary">${A.esc(o.state)}</small></td><td>${A.pill(o.status, o.statusLabel)}</td><td class="text-end fw-bold">${A.money(o.total)}</td></tr>`).join('')
      : A.emptyRow(4, 'bi-box-seam', 'No orders yet. They will show up here.');

    $('#top').innerHTML = d.topProducts.length ? d.topProducts.map((p, i) =>
      `<div class="d-flex justify-content-between align-items-center py-2 ${i ? 'border-top' : ''}"><span><b>${A.esc(p.name)}</b></span><span class="text-end"><b>${p.qty}</b> packets<br><small class="text-secondary">${A.money(p.revenue)}</small></span></div>`).join('')
      : '<div class="ad-empty">No sales yet</div>';
    $('#low').innerHTML = d.lowStock.length ? d.lowStock.map(p => `<div class="d-flex justify-content-between py-1"><a href="${urls.products}">${A.esc(p.name)}</a><span class="pill s-cancelled">${p.stock} left</span></div>`).join('')
      : '<span class="text-secondary">Stock tracking is off or every flavour has plenty left.</span>';
  }

  A.api('GET', urls.dashboard).then(r => {
    if (!r.ok) { $('#stats').innerHTML = `<div class="col-12"><div class="alert alert-danger">${A.esc(r.error)}</div></div>`; return; }
    render(r.data);
  });
}
