from Order.services.fulfilment import shipment_to_dict
from Order.services.orders import STATUS_LABEL, order_to_frontend
from utils.responses import num


def coupon_payload(c):
    return {
        "id": c.pk, "code": c.code, "description": c.description, "type": c.discount_type, "value": num(c.value),
        "maxDiscount": num(c.max_discount), "minOrder": num(c.min_order_value), "usageLimit": c.usage_limit,
        "perUserLimit": c.per_user_limit, "firstOrderOnly": c.first_order_only, "used": c.used_count,
        "validFrom": c.valid_from.isoformat() if c.valid_from else None,
        "validTo": c.valid_to.isoformat() if c.valid_to else None,
        "active": c.active, "createdAt": c.created_at.isoformat(),
    }


def admin_order_row(o):
    return {
        "id": o.pk, "number": o.order_number, "status": o.status, "statusLabel": STATUS_LABEL.get(o.status, o.status),
        "customer": o.customer_name, "phone": o.customer_phone, "email": o.customer_email,
        "state": o.ship_state, "city": o.ship_city,
        "payMethod": o.payment_method, "payStatus": o.payment_status, "total": num(o.total),
        "items": sum(i.quantity for i in o.items.all()), "createdAt": o.created_at.isoformat(),
    }


def admin_order_detail(o):
    data = order_to_frontend(o, with_stages=False)
    shipments = [shipment_to_dict(s) for s in o.shipments.all()]
    data.update({
        "orderId": o.pk,
        "number": o.order_number,
        "createdAt": o.created_at.isoformat(),
        "placedAt": o.placed_at.isoformat() if o.placed_at else None,
        "adminNote": o.admin_note,
        "customerNote": o.customer_note,
        "invoiceNumber": o.invoice_number,
        "userId": o.user_id,
        "taxTotal": num(o.tax_total),
        "couponDiscount": num(o.coupon_discount),
        "items": [
            {"id": i.pk, "name": i.name, "slug": i.slug, "qty": i.quantity, "price": num(i.unit_price),
             "total": num(i.line_total), "gst": num(i.gst_rate), "hsn": i.hsn_code}
            for i in o.items.all()
        ],
        "history": [
            {"status": h.status, "label": STATUS_LABEL.get(h.status, h.status), "note": h.note, "at": h.created_at.isoformat(),
             "by": (h.changed_by.full_name or h.changed_by.contact_number) if h.changed_by else "System"}
            for h in o.history.select_related("changed_by").all()
        ],
        "payments": [
            {"ref": p.payment_ref, "gateway": p.gateway, "status": p.status, "amount": num(p.amount),
             "gatewayPaymentId": p.gateway_payment_id, "reason": p.failure_reason, "at": p.created_at.isoformat(),
             "paidAt": p.paid_at.isoformat() if p.paid_at else None}
            for p in o.payments.all()
        ],
        "shipments": shipments,
        "approvedBy": (o.approved_by.full_name or o.approved_by.contact_number) if o.approved_by else None,
        "approvedAt": o.approved_at.isoformat() if o.approved_at else None,
        "ship": {
            "name": o.ship_name, "phone": o.ship_phone, "line1": o.ship_line1, "line2": o.ship_line2,
            "city": o.ship_city, "state": o.ship_state, "pin": o.ship_pincode,
        },
    })
    return data
