import pytest
from decimal import Decimal
from datetime import date
from app.models.base import db
from app.models.organization import Branch
from app.models.inventory import Product
from app.models.batch import Batch

def test_customer_creation_and_repayment(client, cashier_token, owner_token):
    # 1. Create a customer
    payload = {
        "name": "Suresh Raina",
        "phone": "9845112233",
        "email": "suresh@example.com",
        "address": "12, Gandhi Nagar, Bengaluru",
        "allergies": "Sulfa, Aspirin",
        "chronic_conditions": "Hypertension",
        "credit_limit": 10000.0,
    }
    res = client.post("/api/v1/customers", json=payload, headers={"Authorization": f"Bearer {cashier_token}"})
    assert res.status_code == 201
    cust = res.get_json()["customer"]
    cust_id = cust["id"]
    assert cust["name"] == "Suresh Raina"
    assert cust["allergies"] == "Sulfa, Aspirin"

    # 2. Get customer
    res_get = client.get(f"/api/v1/customers/{cust_id}", headers={"Authorization": f"Bearer {cashier_token}"})
    assert res_get.status_code == 200
    assert res_get.get_json()["customer"]["phone"] == "9845112233"

    # 3. Simulate credit sale to this customer
    prod_res = client.get("/api/v1/inventory/products?query=Dolo", headers={"Authorization": f"Bearer {cashier_token}"})
    prod_id = prod_res.get_json()["items"][0]["id"]

    sale_payload = {
        "customer_id": cust_id,
        "customer_name": "Suresh Raina",
        "customer_phone": "9845112233",
        "payment_mode": "credit",
        "items": [{"product_id": prod_id, "quantity": 1}],
    }
    co_res = client.post("/api/v1/pos/checkout", json=sale_payload, headers={"Authorization": f"Bearer {cashier_token}"})
    assert co_res.status_code == 201
    inv = co_res.get_json()["invoice"]
    inv_amount = Decimal(inv["total_amount"])

    # 4. Check customer balance increased
    res_cust_after = client.get(f"/api/v1/customers/{cust_id}", headers={"Authorization": f"Bearer {cashier_token}"})
    cust_data = res_cust_after.get_json()["customer"]
    assert Decimal(cust_data["current_balance"]) == inv_amount
    assert len(cust_data["recent_ledger"]) >= 1

    # 5. Record full repayment
    repay_res = client.post(f"/api/v1/customers/{cust_id}/repay", json={
        "amount": str(inv_amount),
        "payment_mode": "cash",
        "notes": "Full settlement of bill"
    }, headers={"Authorization": f"Bearer {owner_token}"})
    assert repay_res.status_code == 200
    assert Decimal(repay_res.get_json()["new_balance"]) == Decimal("0.00")

def test_doctor_and_prescription_management(client, cashier_token, owner_token):
    # 1. Register a Doctor
    doc_res = client.post("/api/v1/customers/doctors", json={
        "name": "Dr. V. K. Sharma",
        "reg_number": "KMC-45892",
        "qualification": "MBBS, MD (Medicine)",
        "hospital_name": "Apollo Clinic",
        "phone": "9812345678",
    }, headers={"Authorization": f"Bearer {owner_token}"})
    assert doc_res.status_code == 201
    doc = doc_res.get_json()["doctor"]
    doc_id = doc["id"]

    # 2. List doctors
    list_docs = client.get("/api/v1/customers/doctors", headers={"Authorization": f"Bearer {cashier_token}"})
    assert list_docs.status_code == 200
    assert any(d["id"] == doc_id for d in list_docs.get_json()["doctors"])

    # 3. Create patient
    cust_res = client.post("/api/v1/customers", json={
        "name": "Ananya Roy",
        "phone": "9123456780",
        "allergies": "Amoxicillin, Penicillin",
    }, headers={"Authorization": f"Bearer {cashier_token}"})
    cust_id = cust_res.get_json()["customer"]["id"]

    # 4. Upload Prescription
    rx_res = client.post("/api/v1/prescriptions", json={
        "customer_id": cust_id,
        "doctor_id": doc_id,
        "diagnosis": "Bacterial respiratory infection",
        "is_repeatable": True,
        "total_refills": 3,
        "items": [
            {
                "medicine_name": "Augmentin 625 Duo",
                "dosage": "625mg",
                "frequency": "Twice daily after food",
                "duration": "5 days",
            }
        ]
    }, headers={"Authorization": f"Bearer {owner_token}"})
    assert rx_res.status_code == 201
    rx = rx_res.get_json()["prescription"]
    assert rx["rx_number"].startswith("RX-")
    assert len(rx["items"]) == 1

def test_drug_allergy_safety_check(client, cashier_token, owner_token):
    # Create customer with known allergy
    cust_res = client.post("/api/v1/customers", json={
        "name": "Pooja Hegde",
        "phone": "9988776655",
        "allergies": "Paracetamol, Acetaminophen",
    }, headers={"Authorization": f"Bearer {cashier_token}"})
    cust_id = cust_res.get_json()["customer"]["id"]

    # Find Dolo 650 (contains Paracetamol)
    prod_res = client.get("/api/v1/inventory/products?query=Dolo", headers={"Authorization": f"Bearer {cashier_token}"})
    prod = prod_res.get_json()["items"][0]

    # Perform safety check
    safety_res = client.post("/api/v1/prescriptions/check-safety", json={
        "customer_id": cust_id,
        "product_ids": [prod["id"]],
    }, headers={"Authorization": f"Bearer {cashier_token}"})
    assert safety_res.status_code == 200
    warnings = safety_res.get_json()["warnings"]
    assert len(warnings) > 0
    assert warnings[0]["severity"] == "CRITICAL"
    assert "paracetamol" in warnings[0]["allergy_detected"].lower()

def test_controlled_drugs_statutory_register(client, cashier_token, owner_token):
    # Fetch Augmentin (Schedule H medicine seeded in seed_inventory.py)
    prod_res = client.get("/api/v1/inventory/products?query=Augmentin", headers={"Authorization": f"Bearer {cashier_token}"})
    assert prod_res.status_code == 200
    prods = prod_res.get_json()["items"]
    assert len(prods) > 0
    prod = prods[0]
    prod_id = prod["id"]

    # Sell Schedule H drug with doctor prescription details
    checkout_payload = {
        "customer_name": "Rohan Mehra",
        "customer_phone": "9876501234",
        "doctor_name": "Dr. V. K. Sharma",
        "doctor_reg_number": "KMC-45892",
        "prescription_number": "RX-2026-091",
        "payment_mode": "cash",
        "items": [{"product_id": prod_id, "quantity": 1}],
    }
    co_res = client.post("/api/v1/pos/checkout", json=checkout_payload, headers={"Authorization": f"Bearer {cashier_token}"})
    assert co_res.status_code == 201

    # Verify Schedule H statutory register contains the entry
    reg_res = client.get("/api/v1/prescriptions/controlled-register?schedule_type=H", headers={"Authorization": f"Bearer {owner_token}"})
    assert reg_res.status_code == 200
    entries = reg_res.get_json()["entries"]
    assert len(entries) >= 1
    recent = entries[0]
    assert recent["doctor_name"] == "Dr. V. K. Sharma"
    assert recent["patient_name"] == "Rohan Mehra"
    assert recent["schedule_type"] == "H"

def test_reports_and_gst_analytics(client, owner_token):
    # 1. Sales analytics
    res = client.get("/api/v1/reports/sales", headers={"Authorization": f"Bearer {owner_token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert "total_sales" in data
    assert "gross_profit" in data
    assert "payment_modes" in data

    # 2. HSN GST summary
    gst_res = client.get("/api/v1/reports/gst-summary", headers={"Authorization": f"Bearer {owner_token}"})
    assert gst_res.status_code == 200
    gst_items = gst_res.get_json()["items"]
    assert isinstance(gst_items, list)

    # 3. Top movers
    top_res = client.get("/api/v1/reports/top-movers", headers={"Authorization": f"Bearer {owner_token}"})
    assert top_res.status_code == 200
    assert "items" in top_res.get_json()

    # 4. CSV export
    csv_res = client.get("/api/v1/reports/export/sales-csv", headers={"Authorization": f"Bearer {owner_token}"})
    assert csv_res.status_code == 200
    assert csv_res.mimetype == "text/csv"
    assert "Invoice Number,Date,Customer Name" in csv_res.data.decode("utf-8")

def test_inter_branch_stock_transfer(client, owner_token, app):
    with app.app_context():
        # Get branches
        branches = Branch.query.all()
        assert len(branches) >= 2
        src_branch = branches[0]
        dest_branch = branches[1]

        # Get a batch at source branch
        batch = Batch.query.filter_by(branch_id=src_branch.id).filter(Batch.quantity > 5).first()
        assert batch is not None
        batch_id = batch.id
        initial_src_qty = batch.quantity

    # 1. Create transfer draft
    draft_res = client.post("/api/v1/transfers", json={
        "source_branch_id": src_branch.id,
        "destination_branch_id": dest_branch.id,
        "notes": "Emergency restock transfer",
        "items": [
            {
                "batch_id": batch_id,
                "quantity": 3
            }
        ]
    }, headers={"Authorization": f"Bearer {owner_token}"})
    assert draft_res.status_code == 201
    trf = draft_res.get_json()["transfer"]
    trf_id = trf["id"]
    assert trf["status"] == "draft"

    # 2. Dispatch transfer
    disp_res = client.post(f"/api/v1/transfers/{trf_id}/dispatch", headers={"Authorization": f"Bearer {owner_token}"})
    assert disp_res.status_code == 200
    assert disp_res.get_json()["transfer"]["status"] == "in_transit"

    # Verify source batch quantity deducted
    with app.app_context():
        b = db.session.get(Batch, batch_id)
        assert b.quantity == initial_src_qty - 3

    # 3. Receive transfer at destination
    recv_res = client.post(f"/api/v1/transfers/{trf_id}/receive", headers={"Authorization": f"Bearer {owner_token}"})
    assert recv_res.status_code == 200
    assert recv_res.get_json()["transfer"]["status"] == "received"

    # Verify destination branch now has the stock
    with app.app_context():
        dest_batch = Batch.query.filter_by(branch_id=dest_branch.id, batch_number=batch.batch_number).first()
        assert dest_batch is not None
        assert dest_batch.quantity >= 3
