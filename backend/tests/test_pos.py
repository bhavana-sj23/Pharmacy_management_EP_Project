import pytest
from decimal import Decimal
from app.models.base import db
from app.models.inventory import Product
from app.models.batch import Batch, StockMovement
from app.models.sales import SalesInvoice

def test_pos_checkout_fefo_stock_deduction(client, cashier_token):
    # 1. Fetch Dolo 650 product
    res = client.get("/api/v1/inventory/products?query=Dolo", headers={"Authorization": f"Bearer {cashier_token}"})
    assert res.status_code == 200
    prod = res.get_json()["items"][0]
    prod_id = prod["id"]

    # 2. Check initial batch stock
    batch_res = client.get(f"/api/v1/batches/products/{prod_id}/fefo", headers={"Authorization": f"Bearer {cashier_token}"})
    assert batch_res.status_code == 200
    initial_batch = batch_res.get_json()["batches"][0]
    initial_qty = initial_batch["quantity"]
    assert initial_qty >= 2

    # 3. Checkout 2 units without specifying batch (auto FEFO allocation)
    checkout_payload = {
        "customer_name": "Rajesh Kumar",
        "customer_phone": "9876543210",
        "payment_mode": "cash",
        "items": [
            {
                "product_id": prod_id,
                "quantity": 2
            }
        ]
    }
    co_res = client.post("/api/v1/pos/checkout", json=checkout_payload, headers={"Authorization": f"Bearer {cashier_token}"})
    assert co_res.status_code == 201
    inv = co_res.get_json()["invoice"]

    assert inv["invoice_number"].startswith("INV-")
    assert inv["customer_name"] == "Rajesh Kumar"
    assert inv["payment_mode"] == "cash"
    assert len(inv["items"]) == 1
    assert inv["items"][0]["quantity"] == 2
    assert Decimal(inv["total_amount"]) > Decimal("0.00")

    # 4. Verify batch quantity decreased by 2
    batch_res_after = client.get(f"/api/v1/batches/products/{prod_id}/fefo", headers={"Authorization": f"Bearer {cashier_token}"})
    updated_batch = batch_res_after.get_json()["batches"][0]
    assert updated_batch["quantity"] == initial_qty - 2

def test_pos_price_control_mrp_enforcement(client, cashier_token):
    # Fetch Dolo 650 product
    res = client.get("/api/v1/inventory/products?query=Dolo", headers={"Authorization": f"Bearer {cashier_token}"})
    prod = res.get_json()["items"][0]

    # Attempt to sell above MRP (Dolo MRP is ~33.60, attempt to sell at 100.00)
    checkout_payload = {
        "customer_name": "Test Customer",
        "items": [
            {
                "product_id": prod["id"],
                "quantity": 1,
                "unit_price": "100.00"
            }
        ]
    }
    res_fail = client.post("/api/v1/pos/checkout", json=checkout_payload, headers={"Authorization": f"Bearer {cashier_token}"})
    assert res_fail.status_code == 422
    assert "Selling price" in res_fail.get_json()["error"]["message"]
    assert "cannot exceed printed MRP" in res_fail.get_json()["error"]["message"]

def test_pos_hold_and_resume(client, owner_token):
    res = client.get("/api/v1/inventory/products?query=Ascoril", headers={"Authorization": f"Bearer {owner_token}"})
    prod = res.get_json()["items"][0]

    hold_payload = {
        "customer_name": "Held Customer A",
        "notes": "Customer went to ATM",
        "items": [
            {
                "product_id": prod["id"],
                "quantity": 1
            }
        ]
    }
    hold_res = client.post("/api/v1/pos/hold", json=hold_payload, headers={"Authorization": f"Bearer {owner_token}"})
    assert hold_res.status_code == 201
    held_id = hold_res.get_json()["held_invoice"]["id"]

    # List held bills
    list_res = client.get("/api/v1/pos/held", headers={"Authorization": f"Bearer {owner_token}"})
    assert list_res.status_code == 200
    held_invoices = list_res.get_json()["held_invoices"]
    assert any(h["id"] == held_id for h in held_invoices)

    # Discard held bill
    del_res = client.delete(f"/api/v1/pos/held/{held_id}", headers={"Authorization": f"Bearer {owner_token}"})
    assert del_res.status_code == 200

def test_pos_sales_return_stock_reversal(client, owner_token):
    # 1. First make a sale of 3 units
    prod_res = client.get("/api/v1/inventory/products?query=Azithral", headers={"Authorization": f"Bearer {owner_token}"})
    prod = prod_res.get_json()["items"][0]

    batch_res = client.get(f"/api/v1/batches/products/{prod['id']}/fefo", headers={"Authorization": f"Bearer {owner_token}"})
    b_before = batch_res.get_json()["batches"][0]
    qty_before_sale = b_before["quantity"]

    co_res = client.post("/api/v1/pos/checkout", json={
        "customer_name": "Return Test Customer",
        "payment_mode": "cash",
        "items": [{"product_id": prod["id"], "quantity": 3}]
    }, headers={"Authorization": f"Bearer {owner_token}"})
    assert co_res.status_code == 201
    inv = co_res.get_json()["invoice"]
    inv_id = inv["id"]

    # 2. Process return of the bill
    ret_res = client.post(f"/api/v1/pos/invoices/{inv_id}/return", json={
        "reason": "Doctor changed prescription"
    }, headers={"Authorization": f"Bearer {owner_token}"})
    assert ret_res.status_code == 201
    cn = ret_res.get_json()["credit_note"]
    assert cn["is_return"] is True
    assert cn["invoice_number"].startswith("CN-")

    # 3. Verify stock is reversed back
    batch_res_after = client.get(f"/api/v1/batches/products/{prod['id']}/fefo", headers={"Authorization": f"Bearer {owner_token}"})
    b_after = batch_res_after.get_json()["batches"][0]
    assert b_after["quantity"] == qty_before_sale

def test_pos_cash_register_shift(client, cashier_token):
    # 1. Open shift
    open_res = client.post("/api/v1/pos/cash-register/open", json={
        "opening_balance": "500.00",
        "notes": "Morning Shift"
    }, headers={"Authorization": f"Bearer {cashier_token}"})
    assert open_res.status_code in (201, 409)

    # 2. Check active session
    curr_res = client.get("/api/v1/pos/cash-register/current", headers={"Authorization": f"Bearer {cashier_token}"})
    assert curr_res.status_code == 200
    session = curr_res.get_json()["session"]
    assert session is not None
    assert session["status"] == "open"

    # 3. Close shift with physical cash count
    close_res = client.post("/api/v1/pos/cash-register/close", json={
        "session_id": session["id"],
        "closing_balance": "500.00",
        "notes": "Shift reconciled perfectly"
    }, headers={"Authorization": f"Bearer {cashier_token}"})
    assert close_res.status_code == 200
    closed = close_res.get_json()["session"]
    assert closed["status"] == "closed"
    assert "discrepancy" in closed

def test_pos_network_host_and_public_invoice_qr(client, cashier_token):
    # 1. Test LAN IP network-host endpoint
    net_res = client.get("/api/v1/pos/network-host")
    assert net_res.status_code == 200
    net_data = net_res.get_json()
    assert "lan_ip" in net_data
    assert net_data["default_port"] == 5173

    # 2. Fetch or create a test invoice
    inv_list_res = client.get("/api/v1/pos/invoices", headers={"Authorization": f"Bearer {cashier_token}"})
    assert inv_list_res.status_code == 200
    invoices = inv_list_res.get_json()["items"]
    assert len(invoices) > 0
    inv_id = invoices[0]["id"]

    # 3. Test public invoice JSON retrieval (no Authorization token needed!)
    pub_res = client.get(f"/api/v1/pos/public/invoices/{inv_id}")
    assert pub_res.status_code == 200
    pub_data = pub_res.get_json()["invoice"]
    assert pub_data["id"] == inv_id
    assert "invoice_number" in pub_data
    assert "items" in pub_data
    assert "store" in pub_data

    # 4. Test public invoice PDF generation (no Authorization token needed!)
    pdf_res = client.get(f"/api/v1/pos/public/invoices/{inv_id}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.mimetype == "application/pdf"
    assert len(pdf_res.data) > 1000
    # Valid PDF magic bytes
    assert pdf_res.data[:4] == b"%PDF"

    # 5. Test 404 for non-existent invoice
    not_found_res = client.get("/api/v1/pos/public/invoices/00000000-0000-0000-0000-000000000000")
    assert not_found_res.status_code == 404


def test_sms_invoice_receipt_endpoint(client, owner_token, monkeypatch):
    inv_res = client.get("/api/v1/pos/invoices", headers={"Authorization": f"Bearer {owner_token}"})
    assert inv_res.status_code == 200
    invoices = inv_res.get_json()["items"]
    assert len(invoices) > 0
    inv_id = invoices[0]["id"]

    # Validation: invalid phone number
    bad = client.post(
        f"/api/v1/pos/invoices/{inv_id}/sms",
        json={"phone": "123"},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert bad.status_code == 422

    # Mock Fast2SMS HTTP call
    import requests
    monkeypatch.setenv("FAST2SMS_API_KEY", "test_fast2sms_key")
    captured = {}

    class FakeResp:
        ok = True
        def json(self):
            return {"return": True, "request_id": "req_fast2sms_123"}

    def fake_post(url, json=None, headers=None, timeout=15):
        captured["url"] = url
        captured["json"] = json
        captured["headers"] = headers
        return FakeResp()

    monkeypatch.setattr(requests, "post", fake_post)

    ok = client.post(
        f"/api/v1/pos/invoices/{inv_id}/sms",
        json={"phone": "+91 98765 43210", "invoice_url": "https://example.com/invoice/1"},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert ok.status_code == 200
    data = ok.get_json()
    assert data["request_id"] == "req_fast2sms_123"
    assert captured["json"]["numbers"] == "9876543210"
    assert captured["headers"]["authorization"] == "test_fast2sms_key"
