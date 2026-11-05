"""
Seed data for Phase 2: Categories, Suppliers, Products (Medicine + General Goods), Batches, and Stock Movements.
"""
from decimal import Decimal
from datetime import date, timedelta
from app.models.base import db, generate_uuid
from app.models.organization import Organization, Branch
from app.models.inventory import Category, Product, ProductBarcode
from app.models.batch import Batch, StockMovement
from app.models.purchase import Supplier, GRN, GRNItem

def seed_inventory_data(app=None):
    if app:
        with app.app_context():
            _do_seed()
    else:
        from app import create_app
        app = create_app()
        with app.app_context():
            _do_seed()

def _do_seed():
    org = Organization.query.first()
    if not org:
        print("No organization found. Please run seed_data.py first.")
        return

    main_branch = Branch.query.filter_by(organization_id=org.id).first()
    branch_id = main_branch.id if main_branch else None

    # Check if inventory already seeded
    if Product.query.filter_by(organization_id=org.id).first():
        print("Inventory data already seeded.")
        return

    print("Seeding Phase 2 inventory data...")

    # 1. Categories
    cat_defs = [
        ("Antibiotics", "antibiotics", "Antimicrobial & antibacterial medications", True),
        ("Analgesics & Antipyretics", "analgesics", "Pain relief and fever reduction", True),
        ("Cardiac & Diabetic", "cardiac-diabetic", "Hypertension, cardiac care & insulin/oral hypoglycemics", True),
        ("Gastrointestinal", "gastrointestinal", "Antacids, PPIs, anti-emetics and digestive health", True),
        ("Respiratory & Anti-allergy", "respiratory", "Cough syrups, antihistamines and inhalers", True),
        ("General Healthcare & First Aid", "first-aid", "Bandages, cotton, sanitizers, antiseptics", False),
        ("Personal Care & Hygiene", "personal-care", "Soaps, oral care, baby care, sanitization", False),
    ]

    cat_map = {}
    for name, slug, desc, is_med in cat_defs:
        cat = Category(
            id=generate_uuid(),
            organization_id=org.id,
            name=name,
            slug=slug,
            description=desc,
            is_medicine=is_med,
            is_active=True,
        )
        db.session.add(cat)
        cat_map[slug] = cat

    db.session.flush()

    # 2. Suppliers
    suppliers_data = [
        ("MedPlus Distributors", "MED-01", "Ramesh Kumar", "9876543210", "ramesh@medplus.example", "29ABCDE1234F1Z5", "KA-B1-12345"),
        ("Apollo Pharma Logistics", "APL-02", "Suresh Shenoy", "9845012345", "suresh@apollologistics.example", "29FGHIJ5678K1Z3", "KA-B2-67890"),
        ("Karnataka Surgicals & General", "KSG-03", "Anand Rao", "9880198801", "anand@ksurg.example", "29KLMNO9012P1Z1", None),
    ]

    supplier_map = {}
    for name, code, contact, phone, email, gstin, dl in suppliers_data:
        sup = Supplier(
            id=generate_uuid(),
            organization_id=org.id,
            name=name,
            code=code,
            contact_person=contact,
            phone=phone,
            email=email,
            address="Commercial Complex, Bangalore, Karnataka",
            city="Bangalore",
            state="Karnataka",
            pincode="560001",
            gstin=gstin,
            dl_number=dl,
            credit_days=30,
            credit_limit=Decimal("500000.00"),
            outstanding_balance=Decimal("0.00"),
            is_active=True,
        )
        db.session.add(sup)
        supplier_map[code] = sup

    db.session.flush()

    # 3. Products: Medicines (some Schedule H, H1) + General items
    today = date.today()
    sup1 = supplier_map["MED-01"]
    sup2 = supplier_map["APL-02"]
    sup3 = supplier_map["KSG-03"]

    products_spec = [
        # Medicines - Schedule H
        {
            "name": "Augmentin 625 Duo Tablet",
            "generic_name": "Amoxicillin and Potassium Clavulanate Tablets IP",
            "composition": "Amoxicillin 500mg + Potassium Clavulanate 125mg",
            "strength": "625mg", "form": "Tablet", "manufacturer": "GlaxoSmithKline Pharmaceuticals",
            "barcode": "8901030012345", "cat": "antibiotics", "is_med": True, "schedule": "H", "controlled": True,
            "hsn": "300410", "gst": "12.00", "mrp": "223.50", "purchase": "178.80", "reorder": 20, "unit": "Strip (10 Tab)",
            "batches": [
                {"no": "AG2401", "mfg": today - timedelta(days=90), "exp": today + timedelta(days=365), "qty": 45, "mrp": "223.50", "rate": "178.80"},
                {"no": "AG2311", "mfg": today - timedelta(days=300), "exp": today + timedelta(days=25), "qty": 10, "mrp": "220.00", "rate": "175.00"},  # near expiry!
            ]
        },
        {
            "name": "Azithral 500 Tablet",
            "generic_name": "Azithromycin Tablets IP",
            "composition": "Azithromycin 500mg",
            "strength": "500mg", "form": "Tablet", "manufacturer": "Alembic Pharmaceuticals",
            "barcode": "8901030056789", "cat": "antibiotics", "is_med": True, "schedule": "H", "controlled": True,
            "hsn": "300420", "gst": "12.00", "mrp": "132.00", "purchase": "105.60", "reorder": 15, "unit": "Strip (5 Tab)",
            "batches": [
                {"no": "AZT501", "mfg": today - timedelta(days=60), "exp": today + timedelta(days=500), "qty": 30, "mrp": "132.00", "rate": "105.60"},
            ]
        },
        # Medicines - Schedule H1
        {
            "name": "Alprax 0.5mg Tablet",
            "generic_name": "Alprazolam Tablets IP",
            "composition": "Alprazolam 0.5mg",
            "strength": "0.5mg", "form": "Tablet", "manufacturer": "Torrent Pharmaceuticals",
            "barcode": "8901030099991", "cat": "analgesics", "is_med": True, "schedule": "H1", "controlled": True,
            "hsn": "300490", "gst": "12.00", "mrp": "42.00", "purchase": "32.00", "reorder": 25, "unit": "Strip (15 Tab)",
            "batches": [
                {"no": "ALPX88", "mfg": today - timedelta(days=120), "exp": today + timedelta(days=400), "qty": 50, "mrp": "42.00", "rate": "32.00"},
            ]
        },
        # Medicines - OTC / Regular
        {
            "name": "Dolo 650 Tablet",
            "generic_name": "Paracetamol Tablets IP",
            "composition": "Paracetamol 650mg",
            "strength": "650mg", "form": "Tablet", "manufacturer": "Micro Labs Ltd",
            "barcode": "8901030033445", "cat": "analgesics", "is_med": True, "schedule": None, "controlled": False,
            "hsn": "300490", "gst": "12.00", "mrp": "33.60", "purchase": "25.00", "reorder": 50, "unit": "Strip (15 Tab)",
            "batches": [
                {"no": "DL6501", "mfg": today - timedelta(days=30), "exp": today + timedelta(days=700), "qty": 120, "mrp": "33.60", "rate": "25.00"},
                {"no": "DL6500", "mfg": today - timedelta(days=400), "exp": today - timedelta(days=5), "qty": 8, "mrp": "30.00", "rate": "22.00"},  # expired!
            ]
        },
        {
            "name": "Pan 40 Tablet",
            "generic_name": "Pantoprazole Gastro-resistant Tablets IP",
            "composition": "Pantoprazole 40mg",
            "strength": "40mg", "form": "Tablet", "manufacturer": "Alkem Laboratories",
            "barcode": "8901030077889", "cat": "gastrointestinal", "is_med": True, "schedule": "H", "controlled": True,
            "hsn": "300490", "gst": "12.00", "mrp": "155.00", "purchase": "120.00", "reorder": 30, "unit": "Strip (15 Tab)",
            "batches": [
                {"no": "PAN402", "mfg": today - timedelta(days=45), "exp": today + timedelta(days=550), "qty": 60, "mrp": "155.00", "rate": "120.00"},
                {"no": "PAN401", "mfg": today - timedelta(days=200), "exp": today + timedelta(days=50), "qty": 15, "mrp": "150.00", "rate": "115.00"},  # expiring in 50 days
            ]
        },
        {
            "name": "Telma 40 Tablet",
            "generic_name": "Telmisartan Tablets IP",
            "composition": "Telmisartan 40mg",
            "strength": "40mg", "form": "Tablet", "manufacturer": "Glenmark Pharmaceuticals",
            "barcode": "8901030066554", "cat": "cardiac-diabetic", "is_med": True, "schedule": "H", "controlled": True,
            "hsn": "300490", "gst": "12.00", "mrp": "220.00", "purchase": "170.00", "reorder": 20, "unit": "Strip (30 Tab)",
            "batches": [
                {"no": "TLM40A", "mfg": today - timedelta(days=80), "exp": today + timedelta(days=600), "qty": 40, "mrp": "220.00", "rate": "170.00"},
            ]
        },
        {
            "name": "Ascoril LS Syrup",
            "generic_name": "Levosalbutamol, Ambroxol HCl & Guaiphenesin Syrup",
            "composition": "Levosalbutamol 1mg + Ambroxol 30mg + Guaiphenesin 50mg / 5ml",
            "strength": "100ml", "form": "Syrup", "manufacturer": "Glenmark Pharmaceuticals",
            "barcode": "8901030011223", "cat": "respiratory", "is_med": True, "schedule": "H", "controlled": True,
            "hsn": "300490", "gst": "12.00", "mrp": "118.00", "purchase": "92.00", "reorder": 15, "unit": "Bottle 100ml",
            "batches": [
                {"no": "ASC901", "mfg": today - timedelta(days=60), "exp": today + timedelta(days=450), "qty": 25, "mrp": "118.00", "rate": "92.00"},
            ]
        },
        # General Store Items (No batch/expiry strictly required, normal GST)
        {
            "name": "Dettol Antiseptic Liquid 250ml",
            "generic_name": "Chloroxylenol Antiseptic Solution",
            "composition": "Chloroxylenol 4.8% w/v",
            "strength": "250ml", "form": "Liquid", "manufacturer": "Reckitt Benckiser",
            "barcode": "8901396112233", "cat": "first-aid", "is_med": False, "schedule": None, "controlled": False,
            "hsn": "300490", "gst": "18.00", "mrp": "165.00", "purchase": "135.00", "reorder": 10, "unit": "Bottle",
            "batches": [
                {"no": "DET250", "mfg": today - timedelta(days=100), "exp": today + timedelta(days=900), "qty": 35, "mrp": "165.00", "rate": "135.00"},
            ]
        },
        {
            "name": "Hansaplast Regular Bandage (Strip of 10)",
            "generic_name": "Medicated Adhesive Bandage",
            "composition": "Zinc oxide medicated adhesive pad",
            "strength": "Standard", "form": "Strips", "manufacturer": "Beiersdorf",
            "barcode": "8901396445566", "cat": "first-aid", "is_med": False, "schedule": None, "controlled": False,
            "hsn": "300510", "gst": "12.00", "mrp": "40.00", "purchase": "30.00", "reorder": 20, "unit": "Pack of 10",
            "batches": [
                {"no": "HANS10", "mfg": None, "exp": None, "qty": 60, "mrp": "40.00", "rate": "30.00"},
            ]
        },
        {
            "name": "Absorbent Cotton Wool 500g",
            "generic_name": "Absorbent Cotton Wool IP",
            "composition": "100% Pure Cotton",
            "strength": "500g", "form": "Roll", "manufacturer": "Karnataka Surgicals",
            "barcode": "8901396778899", "cat": "first-aid", "is_med": False, "schedule": None, "controlled": False,
            "hsn": "300590", "gst": "12.00", "mrp": "190.00", "purchase": "140.00", "reorder": 5, "unit": "Roll 500g",
            "batches": [
                {"no": "COT500", "mfg": None, "exp": None, "qty": 18, "mrp": "190.00", "rate": "140.00"},
            ]
        },
        {
            "name": "Himalaya Baby Soap 75g",
            "generic_name": "Herbal Baby Soap",
            "composition": "Olive oil, Almond oil",
            "strength": "75g", "form": "Soap Bar", "manufacturer": "The Himalaya Drug Company",
            "barcode": "8901396889900", "cat": "personal-care", "is_med": False, "schedule": None, "controlled": False,
            "hsn": "340111", "gst": "18.00", "mrp": "60.00", "purchase": "46.00", "reorder": 12, "unit": "Bar",
            "batches": [
                {"no": "HB75G1", "mfg": None, "exp": None, "qty": 24, "mrp": "60.00", "rate": "46.00"},
            ]
        },
    ]

    for p_spec in products_spec:
        cat = cat_map[p_spec["cat"]]
        prod = Product(
            id=generate_uuid(),
            organization_id=org.id,
            category_id=cat.id,
            name=p_spec["name"],
            generic_name=p_spec["generic_name"],
            composition=p_spec["composition"],
            strength=p_spec["strength"],
            form=p_spec["form"],
            manufacturer=p_spec["manufacturer"],
            barcode=p_spec["barcode"],
            is_medicine=p_spec["is_med"],
            is_controlled=p_spec["controlled"],
            schedule=p_spec["schedule"],
            hsn_code=p_spec["hsn"],
            gst_rate=Decimal(p_spec["gst"]),
            includes_gst=True,
            mrp=Decimal(p_spec["mrp"]),
            ptr=Decimal(p_spec["purchase"]),
            purchase_rate=Decimal(p_spec["purchase"]),
            reorder_level=p_spec["reorder"],
            unit=p_spec["unit"],
            is_active=True,
            requires_prescription=p_spec["controlled"],
        )
        db.session.add(prod)
        db.session.flush()

        # Add batches and stock movements
        for b_data in p_spec["batches"]:
            batch = Batch(
                id=generate_uuid(),
                organization_id=org.id,
                branch_id=branch_id,
                product_id=prod.id,
                supplier_id=sup1.id if p_spec["is_med"] else sup3.id,
                batch_number=b_data["no"],
                mfg_date=b_data["mfg"],
                expiry_date=b_data["exp"],
                mrp=Decimal(b_data["mrp"]),
                purchase_rate=Decimal(b_data["rate"]),
                quantity=b_data["qty"],
                quantity_received=b_data["qty"],
                quantity_reserved=0,
                is_blocked=False,
            )
            db.session.add(batch)
            db.session.flush()

            # Record opening stock movement
            mov = StockMovement(
                id=generate_uuid(),
                organization_id=org.id,
                branch_id=branch_id,
                product_id=prod.id,
                batch_id=batch.id,
                movement_type="opening_stock",
                quantity_delta=b_data["qty"],
                quantity_before=0,
                quantity_after=b_data["qty"],
                reference_type="seed",
                reason="Initial seed opening stock",
                unit_cost=Decimal(b_data["rate"]),
            )
            db.session.add(mov)

    db.session.commit()
    print("Phase 2 inventory data successfully seeded!")

if __name__ == "__main__":
    seed_inventory_data()
