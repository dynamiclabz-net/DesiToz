"""Branded PDF invoice (reportlab). Prices are GST inclusive; the invoice shows the tax break-up."""
from decimal import Decimal
from io import BytesIO
from pathlib import Path

from django.conf import settings
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from Config.models import StoreSetting

INK = HexColor("#4A0A07")
YELLOW = HexColor("#FFC72C")
RED = HexColor("#E5302A")
CREAM = HexColor("#FFF6E3")
SOFT = HexColor("#7A3E36")

W, H = A4
M = 16 * mm


def _inr(value):
    value = Decimal(value)
    text = f"{value:,.2f}"
    return "Rs. " + (text[:-3] if text.endswith(".00") else text)


def _wrap(c, text, font, size, width):
    words, lines, line = str(text).split(), [], ""
    for w in words:
        trial = f"{line} {w}".strip()
        if c.stringWidth(trial, font, size) <= width:
            line = trial
        else:
            if line:
                lines.append(line)
            line = w
    if line:
        lines.append(line)
    return lines or [""]


def tax_breakup(order, cfg):
    """[(rate, taxable, tax)] per GST rate, discounts spread across the lines."""
    items = list(order.items.all())
    gross = sum((i.line_total for i in items), Decimal("0"))
    discount = Decimal(order.coupon_discount) + Decimal(order.online_discount)
    groups = {}
    for i in items:
        share = i.line_total - (discount * i.line_total / gross if gross else Decimal("0"))
        rate = Decimal(i.gst_rate)
        tax = share - share / (Decimal("1") + rate / Decimal("100"))
        taxable, t = groups.get(rate, (Decimal("0"), Decimal("0")))
        groups[rate] = (taxable + share - tax, t + tax)
    return [(rate, taxable, tax) for rate, (taxable, tax) in sorted(groups.items())]


def build_invoice_pdf(order):
    cfg = StoreSetting.get()
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setTitle(f"Invoice {order.order_number}")

    # ---- header band
    c.setFillColor(YELLOW)
    c.rect(0, H - 40 * mm, W, 40 * mm, stroke=0, fill=1)
    c.setFillColor(INK)
    c.rect(0, H - 41.5 * mm, W, 1.5 * mm, stroke=0, fill=1)
    logo = Path(settings.BASE_DIR) / "static" / "img" / "email" / "wordmark.png"
    if logo.exists():
        c.drawImage(str(logo), M, H - 33 * mm, width=48 * mm, preserveAspectRatio=True, mask="auto", anchor="sw")
    else:
        c.setFont("Helvetica-Bold", 26)
        c.drawString(M, H - 24 * mm, cfg.brand_name.upper())
    c.setFont("Helvetica-Bold", 20)
    c.drawRightString(W - M, H - 20 * mm, "TAX INVOICE")
    c.setFont("Helvetica", 9.5)
    c.drawRightString(W - M, H - 27 * mm, f"Invoice no: {order.invoice_number or order.order_number}")
    c.drawRightString(W - M, H - 32 * mm, f"Order no: {order.order_number}  |  {order.created_at:%d %b %Y}")

    # ---- seller / buyer
    y = H - 54 * mm
    col2 = W / 2 + 4 * mm
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(M, y, "SOLD BY")
    c.drawString(col2, y, "BILLED & SHIPPED TO")
    c.setFillColor(INK)
    seller = [cfg.legal_name or cfg.company_name]
    seller += _wrap(c, cfg.business_address, "Helvetica", 9.5, 80 * mm) if cfg.business_address else []
    seller += [f"State: {cfg.business_state}"]
    if cfg.gstin:
        seller.append(f"GSTIN: {cfg.gstin}")
    if cfg.fssai_number:
        seller.append(f"FSSAI: {cfg.fssai_number}")
    buyer = [order.ship_name]
    buyer += _wrap(c, ", ".join(p for p in [order.ship_line1, order.ship_line2] if p), "Helvetica", 9.5, 80 * mm)
    buyer += [f"{order.ship_city}, {order.ship_state} {order.ship_pincode}", f"Phone: +91 {order.ship_phone}"]
    if order.customer_email:
        buyer.append(order.customer_email)
    for lines, x in ((seller, M), (buyer, col2)):
        yy = y - 5.5 * mm
        for i, line in enumerate(lines):
            c.setFont("Helvetica-Bold" if i == 0 else "Helvetica", 10.5 if i == 0 else 9.5)
            c.drawString(x, yy, line)
            yy -= 4.8 * mm
    y -= 5.5 * mm + 4.8 * mm * max(len(seller), len(buyer)) + 4 * mm

    # ---- items table
    cols = {"item": M + 3 * mm, "hsn": 98 * mm, "qty": 120 * mm, "rate": 146 * mm, "amt": W - M - 3 * mm}
    c.setFillColor(INK)
    c.roundRect(M, y - 7.5 * mm, W - 2 * M, 8.5 * mm, 2 * mm, stroke=0, fill=1)
    c.setFillColor(CREAM)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(cols["item"], y - 4.7 * mm, "Item")
    c.drawString(cols["hsn"], y - 4.7 * mm, "HSN")
    c.drawRightString(cols["qty"], y - 4.7 * mm, "Qty")
    c.drawRightString(cols["rate"], y - 4.7 * mm, "Rate (incl. GST)")
    c.drawRightString(cols["amt"], y - 4.7 * mm, "Amount")
    y -= 7.5 * mm
    c.setFillColor(INK)
    for item in order.items.all():
        y -= 8 * mm
        c.setFont("Helvetica-Bold", 9.5)
        c.drawString(cols["item"], y + 1.5 * mm, f"{item.name}")
        c.setFont("Helvetica", 8)
        c.setFillColor(SOFT)
        c.drawString(cols["item"], y - 2.2 * mm, f"{item.net_weight or ''}  |  GST {item.gst_rate.normalize():f}%")
        c.setFillColor(INK)
        c.setFont("Helvetica", 9.5)
        c.drawString(cols["hsn"], y + 1.5 * mm, item.hsn_code or "-")
        c.drawRightString(cols["qty"], y + 1.5 * mm, str(item.quantity))
        c.drawRightString(cols["rate"], y + 1.5 * mm, _inr(item.unit_price))
        c.drawRightString(cols["amt"], y + 1.5 * mm, _inr(item.line_total))
        c.setStrokeColor(HexColor("#E8C98E"))
        c.setDash(1.5, 2)
        c.line(M, y - 4.5 * mm, W - M, y - 4.5 * mm)
        c.setDash()
        y -= 2 * mm

    # ---- totals
    y -= 8 * mm
    tx = 118 * mm
    rows = [("Subtotal", _inr(order.subtotal))]
    if order.coupon_discount:
        rows.append((f"Discount ({order.coupon_code})" if order.coupon_code else "Discount", "- " + _inr(order.coupon_discount)))
    if order.online_discount:
        rows.append(("Online payment discount", "- " + _inr(order.online_discount)))
    rows.append(("Delivery", _inr(order.shipping_fee) if order.shipping_fee else "FREE"))
    c.setFont("Helvetica", 10)
    for label, value in rows:
        c.drawString(tx, y, label)
        c.drawRightString(W - M - 3 * mm, y, value)
        y -= 6 * mm
    c.setFillColor(YELLOW)
    c.roundRect(tx - 3 * mm, y - 4 * mm, W - M - tx + 3 * mm, 10 * mm, 2.5 * mm, stroke=0, fill=1)
    c.setStrokeColor(INK)
    c.setLineWidth(1.2)
    c.roundRect(tx - 3 * mm, y - 4 * mm, W - M - tx + 3 * mm, 10 * mm, 2.5 * mm, stroke=1, fill=0)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(tx, y - 0.6 * mm, "Grand total")
    c.drawRightString(W - M - 3 * mm, y - 0.6 * mm, _inr(order.total))
    y -= 12 * mm

    # ---- GST break-up (left side, level with the totals)
    same_state = (order.ship_state or "").strip().lower() == (cfg.business_state or "").strip().lower()
    gy = y + 12 * mm + 6 * mm * len(rows)
    c.setFont("Helvetica-Bold", 8.5)
    c.setFillColor(RED)
    c.drawString(M, gy, "GST BREAK-UP (already included in the prices)")
    c.setFillColor(INK)
    c.setFont("Helvetica", 9)
    gy -= 5.5 * mm
    for rate, taxable, tax in tax_breakup(order, cfg):
        if same_state:
            half = (tax / 2)
            line = f"{rate.normalize():f}%  taxable {_inr(taxable)}  |  CGST {_inr(half)}  SGST {_inr(half)}"
        else:
            line = f"{rate.normalize():f}%  taxable {_inr(taxable)}  |  IGST {_inr(tax)}"
        for part in _wrap(c, line, "Helvetica", 9, tx - M - 6 * mm):
            c.drawString(M, gy, part)
            gy -= 4.6 * mm

    # ---- payment + footer
    y -= 4 * mm
    c.setFont("Helvetica", 9.5)
    paid = order.payment_status == "paid"
    method = "Online payment" if order.payment_method == "online" else "Cash on delivery"
    c.drawString(M, y, f"Payment: {method}  |  Status: {'Paid' if paid else 'To be paid on delivery' if order.payment_method == 'cod' else order.payment_status.title()}")
    c.setFillColor(SOFT)
    c.setFont("Helvetica", 9)
    c.drawString(M, 28 * mm, f"Thank you for choosing {cfg.brand_name}. Questions? Write to {cfg.support_email}.")
    c.drawString(M, 23.5 * mm, "This is a computer generated invoice and needs no signature.")
    c.setStrokeColor(RED)
    c.setLineWidth(2)
    c.line(M, 17 * mm, W - M, 17 * mm)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawCentredString(W / 2, 11.5 * mm, f"{cfg.brand_name.upper()}  |  ROASTED, NOT FRIED  |  {cfg.hashtag}")
    c.showPage()
    c.save()
    return buf.getvalue()
