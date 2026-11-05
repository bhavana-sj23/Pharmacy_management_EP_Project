import pytest
from decimal import Decimal
from datetime import date, timedelta
from app.models.base import db
from app.models.inventory import Category, Product
from app.models.batch import Batch
from app.models.purchase import Supplier, GRN, GRNItem
from app.services.inventory_service import ProductService, BatchService
from app.services.purchase_service import SupplierService, GRNService

def test_product_search_and_barcode(client, owner_token):
    # Search for Dolo
    res = client.get("/api/v1/inventory/products?query=Dolo", headers={"Authorization": f"Bearer {owner_token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["items"]) >= 1
    dolo = data["items"][0]
    assert "Dolo" in dolo["name"]

    # Barcode lookup
    res_bc = client.get(f"/api/v1/inventory/products/barcode/{dolo['barcode']}", headers={"Authorization": f"Bearer {owner_token}"})
    assert res_bc.status_code == 200
    assert res_bc.get_json()["product"]["id"] == dolo["id"]

def test_fefo_batch_ordering(client, owner_token):
    # Fetch Augmentin product
    res = client.get("/api/v1/inventory/products?query=Augmentin", headers={"Authorization": f"Bearer {owner_token}"})
    assert res.status_code == 200
    prod = res.get_json()["items"][0]

    # Check FEFO batches
    res_fefo = client.get(f"/api/v1/batches/products/{prod['id']}/fefo", headers={"Authorization": f"Bearer {owner_token}"})
    assert res_fefo.status_code == 200
    batches = res_fefo.get_json()["batches"]
    assert len(batches) >= 2
    # Verify earliest expiry comes first
    assert batches[0]["expiry_date"] <= batches[1]["expiry_date"]

def test_stock_adjustment(client, owner_token):
    res = client.get("/api/v1/inventory/products?query=Dolo", headers={"Authorization": f"Bearer {owner_token}"})
    prod_id = res.get_json()["items"][0]["id"]

    res_fefo = client.get(f"/api/v1/batches/products/{prod_id}/fefo", headers={"Authorization": f"Bearer {owner_token}"})
    batch = res_fefo.get_json()["batches"][0]
    batch_id = batch["id"]
    initial_qty = batch["quantity"]

    # Adjust +5
    res_adj = client.post(
        f"/api/v1/batches/{batch_id}/adjust",
        json={"quantity_delta": 5, "reason": "Inventory count match"},
        headers={"Authorization": f"Bearer {owner_token}"}
    )
    assert res_adj.status_code == 200
    assert res_adj.get_json()["batch"]["quantity"] == initial_qty + 5

def test_expiry_summary(client, owner_token):
    res = client.get("/api/v1/batches/expiry-summary", headers={"Authorization": f"Bearer {owner_token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert "expired" in data
    assert "expiring_30" in data
    assert "expiring_60" in data
    assert "expiring_90" in data
    # We seeded Dolo with an expired batch
    assert data["expired"]["count"] >= 1

def test_grn_creation_and_posting(client, owner_token):
    # 1. Get supplier and product
    sup_res = client.get("/api/v1/suppliers", headers={"Authorization": f"Bearer {owner_token}"})
    assert sup_res.status_code == 200
    supplier = sup_res.get_json()["items"][0]

    prod_res = client.get("/api/v1/inventory/products?query=Azithral", headers={"Authorization": f"Bearer {owner_token}"})
    product = prod_res.get_json()["items"][0]

    # 2. Create GRN
    today = date.today()
    grn_payload = {
        "supplier_id": supplier["id"],
        "invoice_number": "INV-TEST-001",
        "invoice_date": today.isoformat(),
        "items": [
            {
                "product_id": product["id"],
                "batch_number": "TEST-AZ-99",
                "mfg_date": (today - timedelta(days=30)).isoformat(),
                "expiry_date": (today + timedelta(days=365)).isoformat(),
                "quantity_received": 50,
                "free_quantity": 5,
                "unit_rate": "100.00",
                "mrp": "130.00",
                "discount_pct": "0.00",
                "gst_rate": "12.00"
            }
        ]
    }
    grn_create_res = client.post("/api/v1/purchases/grn", json=grn_payload, headers={"Authorization": f"Bearer {owner_token}"})
    assert grn_create_res.status_code == 201
    grn_id = grn_create_res.get_json()["grn"]["id"]

    # 3. Confirm GRN
    conf_res = client.post(f"/api/v1/purchases/grn/{grn_id}/confirm", headers={"Authorization": f"Bearer {owner_token}"})
    assert conf_res.status_code == 200
    assert conf_res.get_json()["grn"]["status"] == "confirmed"

    # 4. Post GRN
    post_res = client.post(f"/api/v1/purchases/grn/{grn_id}/post", headers={"Authorization": f"Bearer {owner_token}"})
    assert post_res.status_code == 200
    assert post_res.get_json()["grn"]["status"] == "posted"

    # Verify that the new batch exists in FEFO
    fefo_res = client.get(f"/api/v1/batches/products/{product['id']}/fefo", headers={"Authorization": f"Bearer {owner_token}"})
    batch_numbers = [b["batch_number"] for b in fefo_res.get_json()["batches"]]
    assert "TEST-AZ-99" in batch_numbers
