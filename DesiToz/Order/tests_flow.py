"""End-to-end API test against a running server (no test framework needed):

    python manage.py runserver 127.0.0.1:8001 --noreload        # in one terminal
    python Order/tests_flow.py http://127.0.0.1:8001             # in another

Walks the whole journey: guest cart -> OTP login (cart moves to the user) -> coupon -> checkout (COD and online)
-> payment callback -> admin approve / ship / deliver -> invoice PDF -> dashboard, marketing segment and logs."""
import re
import sys

import requests

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8001"
PHONE = sys.argv[2] if len(sys.argv) > 2 else "9876501234"
ADMIN = ("9999900001", "Desitoz@123")


class Client:
    def __init__(self):
        self.s = requests.Session()
        self.csrf = ""

    def boot(self, path="/cart/"):
        html = self.s.get(BASE + path).text
        self.csrf = self.s.cookies.get("csrftoken", "")
        return html

    def call(self, method, path, json=None, files=None, data=None, expect=None):
        headers = {"X-CSRFToken": self.csrf}
        r = self.s.request(method, BASE + path, json=json, files=files, data=data, headers=headers)
        if r.headers.get("content-type", "").startswith("application/json"):
            body = r.json()
        else:
            body = {"raw": r.content[:80]}
        if expect is not None and (body.get("success") is not expect):
            raise AssertionError(f"{method} {path} -> {r.status_code} {body}")
        return r, body


def step(msg):
    print(f"\n== {msg}")


def main():
    c = Client()
    html = c.boot("/")
    assert 'id="dt-boot"' in html, "boot JSON missing"
    assert "Achari" in html and "/media/products/packets/" in html, "products not rendered from the database"
    print("home renders with products from the database")

    step("guest cart")
    _, b = c.call("POST", "/order-api/cart-api/", {"slug": "achari", "qty": 2}, expect=True)
    _, b = c.call("POST", "/order-api/cart-api/", {"slug": "masala", "qty": 1}, expect=True)
    cart = b["data"]["cart"]
    print("subtotal", cart["subtotal"], "shipping", cart["shipping"], "count", cart["count"])
    assert cart["subtotal"] == 177 and cart["shipping"] == 49
    _, b = c.call("POST", "/order-api/cart-coupon-api/", {"code": "nope"}, expect=False)
    _, b = c.call("POST", "/order-api/cart-coupon-api/", {"code": "desi10"}, expect=True)
    assert b["data"]["cart"]["discount"] == 18, b
    _, b = c.call("PUT", "/order-api/cart-api/achari/", {"qty": 5}, expect=True)
    assert b["data"]["cart"]["shipping"] == 0, "free shipping above threshold"

    step("checkout requires login")
    r, b = c.call("POST", "/order-api/checkout-api/", {"name": "x"}, expect=False)
    assert b["user_not_logged_in"] is True

    step("OTP login")
    _, b = c.call("POST", "/user-api/otp-api/", {"mobile": PHONE}, expect=True)
    otp_id, otp = b["data"]["otp_id"], b["data"]["dev_otp"]
    _, b = c.call("PUT", f"/user-api/otp-api/{otp_id}/", {"otp": "000000"}, expect=True)
    assert b["data"]["otp_verified"] is False
    _, b = c.call("PUT", f"/user-api/otp-api/{otp_id}/", {"otp": otp}, expect=True)
    assert b["data"]["otp_verified"] is True
    c.csrf = b["data"]["csrf_token"]
    cart = b["data"]["cart"]
    print("cart after login:", cart["count"], "packets, coupon", cart["coupon"] and cart["coupon"]["code"])
    assert cart["count"] == 6, "guest cart should have moved to the user"

    step("checkout data")
    _, b = c.call("GET", "/order-api/checkout-api/", expect=True)
    assert b["data"]["logged_in"] is True

    address = {"name": "Test Buyer", "phone": PHONE, "line1": "12 Crunch Lane", "line2": "", "pin": "380001", "city": "Ahmedabad", "state": "Gujarat"}
    _, b = c.call("POST", "/order-api/checkout-api/", {"name": "Test Buyer", "email": "buyer@example.com", "payment_method": "cod", "address": {**address, "pin": "12"}}, expect=False)
    print("invalid pin ->", b["error"])

    step("COD order")
    _, b = c.call("POST", "/order-api/checkout-api/", {"name": "Test Buyer", "email": "buyer@example.com", "payment_method": "cod", "address": address}, expect=True)
    cod = b["data"]["order"]
    print(cod["id"], cod["status"], "total", cod["total"])
    assert cod["status"] == "placed" and not b["data"]["needsPayment"] and b["data"]["cart"]["count"] == 0

    step("online order + payment")
    c.call("POST", "/order-api/cart-api/", {"slug": "dahipapdi", "qty": 3}, expect=True)
    _, b = c.call("POST", "/order-api/checkout-api/", {"name": "Test Buyer", "email": "buyer@example.com", "payment_method": "online", "address": address}, expect=True)
    online = b["data"]["order"]
    assert b["data"]["needsPayment"] and online["status"] == "pending_payment"
    print(online["id"], "online discount", online["onlineSaving"], "total", online["total"])
    _, b = c.call("POST", "/order-api/payment-api/", {"order_number": online["id"]}, expect=True)
    ref = b["data"]["payment"]["paymentRef"]
    _, b = c.call("PUT", f"/order-api/payment-api/{ref}/", {"status": "failed", "reason": "declined"}, expect=True)
    assert b["data"]["paid"] is False
    _, b = c.call("POST", "/order-api/payment-api/", {"order_number": online["id"]}, expect=True)
    ref = b["data"]["payment"]["paymentRef"]
    _, b = c.call("PUT", f"/order-api/payment-api/{ref}/", {"status": "success"}, expect=True)
    assert b["data"]["paid"] is True and b["data"]["order"]["status"] == "placed"
    _, b = c.call("PUT", f"/order-api/payment-api/{ref}/", {"status": "success"}, expect=True)  # idempotent
    assert b["data"]["paid"] is True

    step("my orders + invoice")
    _, b = c.call("GET", "/order-api/order-api/", expect=True)
    assert len(b["data"]["orders"]) >= 2
    r = c.s.get(BASE + f"/order-api/invoice-api/{online['id']}/")
    assert r.headers["content-type"] == "application/pdf" and r.content[:4] == b"%PDF", "invoice is not a PDF"
    print("invoice bytes", len(r.content))

    step("profile + addresses")
    _, b = c.call("PUT", "/user-api/profile-api/me/", {"name": "Test Buyer", "email": "buyer@example.com"}, expect=True)
    _, b = c.call("GET", "/user-api/address-api/", expect=True)
    assert len(b["data"]["addresses"]) == 1, "same address must not be duplicated"

    step("customer can not use admin APIs")
    _, b = c.call("GET", "/order-api/admin-order-api/", expect=False)
    assert b["user_unauthorized"] is True

    step("admin")
    a = Client()
    a.boot("/admin-login/")
    _, b = a.call("POST", "/user-api/admin-auth-api/", {"mobile": "1111111111", "password": "bad"}, expect=False)
    _, b = a.call("POST", "/user-api/admin-auth-api/", {"mobile": ADMIN[0], "password": ADMIN[1]}, expect=True)
    a.csrf = b["data"]["csrf_token"]
    _, b = a.call("GET", "/order-api/admin-dashboard-api/", expect=True)
    print("dashboard awaiting approval:", b["data"]["awaitingApproval"])
    _, b = a.call("GET", "/order-api/admin-order-api/?status=placed", expect=True)
    assert b["data"]["meta"]["total"] >= 2
    oid = next(o["id"] for o in b["data"]["orders"] if o["number"] == cod["id"])
    _, b = a.call("PUT", f"/order-api/admin-order-api/{oid}/", {"action": "ship", "provider": "manual", "courier_name": "Own rider", "awb": "RIDER1"}, expect=False)
    print("ship before approve ->", b["error"])
    _, b = a.call("PUT", f"/order-api/admin-order-api/{oid}/", {"action": "approve"}, expect=True)
    assert b["data"]["order"]["status"] == "confirmed"
    _, b = a.call("PUT", f"/order-api/admin-order-api/{oid}/", {"action": "ship", "provider": "manual", "courier_name": "Own rider", "awb": "RIDER1", "tracking_url": "https://example.com/t/RIDER1"}, expect=True)
    assert b["data"]["order"]["status"] == "shipped"
    _, b = a.call("PUT", f"/order-api/admin-order-api/{oid}/", {"action": "set_status", "status": "out_for_delivery"}, expect=True)
    _, b = a.call("PUT", f"/order-api/admin-order-api/{oid}/", {"action": "set_status", "status": "delivered"}, expect=True)
    assert b["data"]["order"]["paid"] is True, "COD is settled on delivery"
    _, b = c.call("GET", f"/order-api/order-api/{cod['id']}/", expect=True)
    print("customer sees:", b["data"]["order"]["statusLabel"], b["data"]["order"]["tracking"])

    step("bulk approve + coupons + products + marketing + logs")
    _, b = a.call("POST", "/order-api/admin-order-api/", {"action": "approve_all_pending"}, expect=True)
    print("approved", b["data"]["approved"])
    _, b = a.call("POST", "/order-api/admin-coupon-api/", {"code": "TEST50", "type": "flat", "value": "50", "minOrder": "200"}, expect=True)
    _, b = a.call("GET", "/product-api/product-api/?admin=1", expect=True)
    assert len(b["data"]["products"]) == 5
    _, b = a.call("GET", '/mailer-api/admin-segment-api/?filters={"orders_min":1,"orders_max":1}', expect=True)
    print("segment 'first order only':", b["data"]["total"])
    _, b = a.call("GET", "/log-api/admin-activity-api/", expect=True)
    print("log entries:", b["data"]["meta"]["total"])
    _, b = a.call("GET", "/order-api/admin-abandoned-cart-api/?hours=0", expect=True)
    print("abandoned carts listed:", b["data"]["meta"]["total"])
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
