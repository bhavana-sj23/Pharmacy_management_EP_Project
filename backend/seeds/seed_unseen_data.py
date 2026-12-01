"""
Seed UNSEEN test data to verify AI model generalisation.

Products here were NOT part of the original training inventory:
  - Different therapeutic categories (Antifungal, Paediatric, Cardiac, Vitamins, ORS)
  - Different price ranges (₹8 generic ↔ ₹450 branded)
  - Edge-case batch expiry windows: 10 days (critical), 40 days (warning), 180 days (healthy)
  - Zero-sales history batches (cold stock)
  - Monsoon-sensitive products (ORS, Rehydration, Antidiarrheal)
  - Winter-sensitive products (Vitamin C, Cough syrup, Multi-vitamin)

The model must produce sensible predictions for these – it has never
been trained on these exact product_code values.
"""
from decimal import Decimal
from datetime import date, timedelta

from app.models.base import db, generate_uuid
from app.models.batch import Batch, StockMovement
from app.models.inventory import Category, Product
from app.models.organization import Organization, Branch
from app.models.purchase import Supplier


def seed_unseen_data(app=None):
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
        print("No organisation found – run seed_data.py first.")
        return

    main_branch = Branch.query.filter_by(organization_id=org.id).first()
    branch_id = main_branch.id if main_branch else None

    # Guard: skip if unseen products already seeded
    if Product.query.filter_by(organization_id=org.id, barcode="UN-ORS-100ML").first():
        print("Unseen data already seeded.")
        return

    print("Seeding unseen AI-test data …")

    supplier = Supplier.query.filter_by(organization_id=org.id).first()
    today = date.today()

    # Reuse or create needed categories
    def get_or_create_category(slug, name, is_medicine):
        cat = Category.query.filter_by(organization_id=org.id, slug=slug).first()
        if not cat:
            cat = Category(
                id=generate_uuid(),
                organization_id=org.id,
                name=name,
                slug=slug,
                description=name,
                is_medicine=is_medicine,
                is_active=True,
            )
            db.session.add(cat)
            db.session.flush()
        return cat

    cat_gi     = get_or_create_category("gastrointestinal", "Gastrointestinal", True)
    cat_resp   = get_or_create_category("respiratory", "Respiratory & Anti-allergy", True)
    cat_card   = get_or_create_category("cardiac-diabetic", "Cardiac & Diabetic", True)
    cat_paed   = get_or_create_category("paediatric", "Paediatrics", True)
    cat_vit    = get_or_create_category("vitamins-supplements", "Vitamins & Supplements", True)
    cat_antif  = get_or_create_category("antifungal", "Antifungal", True)

    # -------------------------------------------------------------------
    # Product specs:  each tuple = (product_dict, [batch_dicts])
    # -------------------------------------------------------------------
    unseen_products = [

        # ── MONSOON-SENSITIVE ──────────────────────────────────────────
        {
            "cat": cat_gi,
            "name": "Electral ORS Powder (Lemon) 21.8g",
            "generic_name": "Oral Rehydration Salts",
            "composition": "Sodium Chloride 2.6g + Potassium Chloride 1.5g + Glucose 13.5g + Sodium Citrate 2.9g",
            "strength": "21.8g sachet", "form": "Sachet", "manufacturer": "FDC Limited",
            "barcode": "UN-ORS-100ML", "is_medicine": True, "schedule": None, "controlled": False,
            "hsn": "300460", "gst": "12.00", "mrp": "12.50", "purchase": "9.00",
            "reorder": 50, "unit": "Sachet",
            # Healthy stock – lots of it, fresh batch, monsoon season sells fast
            "batches": [
                {"no": "EL-MN-01", "mfg": today - timedelta(days=30), "exp": today + timedelta(days=180),
                 "qty": 120, "mrp": "12.50", "rate": "9.00"},
            ],
        },
        {
            "cat": cat_gi,
            "name": "Norflox-TZ 400mg Tablet",
            "generic_name": "Norfloxacin 400mg + Tinidazole 600mg",
            "composition": "Norfloxacin 400mg + Tinidazole 600mg",
            "strength": "400mg+600mg", "form": "Tablet", "manufacturer": "Cipla Ltd",
            "barcode": "UN-NFLX-TZ", "is_medicine": True, "schedule": "H", "controlled": True,
            "hsn": "300410", "gst": "12.00", "mrp": "78.50", "purchase": "58.00",
            "reorder": 15, "unit": "Strip (10 Tab)",
            # WARNING-class batch: expires in 40 days with decent stock
            "batches": [
                {"no": "NTZ-W01", "mfg": today - timedelta(days=320), "exp": today + timedelta(days=40),
                 "qty": 30, "mrp": "78.50", "rate": "58.00"},
            ],
        },

        # ── WINTER-SENSITIVE ──────────────────────────────────────────
        {
            "cat": cat_resp,
            "name": "Grilinctus BM Cough Syrup 100ml",
            "generic_name": "Bromhexine 4mg + Guaifenesin 100mg + Menthol 1mg",
            "composition": "Bromhexine HCl 4mg + Guaifenesin 100mg + Menthol 1mg per 5ml",
            "strength": "Per 5ml dose", "form": "Syrup", "manufacturer": "FDC Limited",
            "barcode": "UN-GRLNC-100", "is_medicine": True, "schedule": None, "controlled": False,
            "hsn": "300490", "gst": "12.00", "mrp": "89.00", "purchase": "65.00",
            "reorder": 20, "unit": "Bottle 100ml",
            # Fresh batch, good stock – winter demand expected
            "batches": [
                {"no": "GBM-W01", "mfg": today - timedelta(days=20), "exp": today + timedelta(days=365),
                 "qty": 48, "mrp": "89.00", "rate": "65.00"},
            ],
        },
        {
            "cat": cat_vit,
            "name": "Limcee Vitamin C 500mg Chewable",
            "generic_name": "Ascorbic Acid 500mg",
            "composition": "Ascorbic Acid 500mg",
            "strength": "500mg", "form": "Chewable Tablet", "manufacturer": "Abbott India",
            "barcode": "UN-LIMC-500", "is_medicine": True, "schedule": None, "controlled": False,
            "hsn": "300460", "gst": "12.00", "mrp": "16.00", "purchase": "11.50",
            "reorder": 30, "unit": "Strip (15 Tab)",
            # Two batches: one very near expiry (critical), one fresh
            "batches": [
                {"no": "LMC-C01", "mfg": today - timedelta(days=350), "exp": today + timedelta(days=10),
                 "qty": 8, "mrp": "16.00", "rate": "11.50"},   # ← CRITICAL (10 days left)
                {"no": "LMC-H01", "mfg": today - timedelta(days=10), "exp": today + timedelta(days=720),
                 "qty": 60, "mrp": "16.00", "rate": "11.50"},  # ← Healthy
            ],
        },

        # ── CARDIAC (high-price, slow-moving) ─────────────────────────
        {
            "cat": cat_card,
            "name": "Telma-H 40/12.5mg Tablet",
            "generic_name": "Telmisartan 40mg + Hydrochlorothiazide 12.5mg",
            "composition": "Telmisartan 40mg + Hydrochlorothiazide 12.5mg",
            "strength": "40mg+12.5mg", "form": "Tablet", "manufacturer": "Glenmark Pharmaceuticals",
            "barcode": "UN-TLMH-40", "is_medicine": True, "schedule": "H", "controlled": True,
            "hsn": "300490", "gst": "12.00", "mrp": "192.00", "purchase": "148.00",
            "reorder": 10, "unit": "Strip (10 Tab)",
            # WARNING batch – 45 days left, moderate stock
            "batches": [
                {"no": "TLM-W01", "mfg": today - timedelta(days=315), "exp": today + timedelta(days=45),
                 "qty": 20, "mrp": "192.00", "rate": "148.00"},
            ],
        },

        # ── PAEDIATRIC (low-price generic) ───────────────────────────
        {
            "cat": cat_paed,
            "name": "Calpol 250mg Suspension 60ml",
            "generic_name": "Paracetamol Oral Suspension IP",
            "composition": "Paracetamol 250mg per 5ml",
            "strength": "250mg/5ml", "form": "Suspension", "manufacturer": "GlaxoSmithKline",
            "barcode": "UN-CALP-60ML", "is_medicine": True, "schedule": None, "controlled": False,
            "hsn": "300490", "gst": "12.00", "mrp": "32.00", "purchase": "23.00",
            "reorder": 25, "unit": "Bottle 60ml",
            # Healthy, high-stock
            "batches": [
                {"no": "CPL-H01", "mfg": today - timedelta(days=45), "exp": today + timedelta(days=300),
                 "qty": 55, "mrp": "32.00", "rate": "23.00"},
            ],
        },

        # ── ANTIFUNGAL (high-price branded) ──────────────────────────
        {
            "cat": cat_antif,
            "name": "Canesten 1% Cream 20g",
            "generic_name": "Clotrimazole 1% w/w Cream",
            "composition": "Clotrimazole 1% w/w in cream base",
            "strength": "1%", "form": "Cream", "manufacturer": "Bayer Pharmaceuticals",
            "barcode": "UN-CNST-20G", "is_medicine": True, "schedule": None, "controlled": False,
            "hsn": "300490", "gst": "12.00", "mrp": "137.00", "purchase": "98.00",
            "reorder": 8, "unit": "Tube 20g",
            # Zero-velocity cold stock test – batch expiring in 90 days, no sales history
            "batches": [
                {"no": "CNS-C01", "mfg": today - timedelta(days=270), "exp": today + timedelta(days=90),
                 "qty": 15, "mrp": "137.00", "rate": "98.00"},
            ],
        },

        # ── HIGH-PRICED BRANDED (edge-case ₹450) ─────────────────────
        {
            "cat": cat_card,
            "name": "Ecosprin Gold 20 Capsule",
            "generic_name": "Aspirin 75mg + Atorvastatin 20mg + Ramipril 2.5mg",
            "composition": "Aspirin 75mg + Atorvastatin 20mg + Ramipril 2.5mg",
            "strength": "75+20+2.5mg", "form": "Capsule", "manufacturer": "USV Pvt Ltd",
            "barcode": "UN-ECGLD-20", "is_medicine": True, "schedule": "H", "controlled": True,
            "hsn": "300490", "gst": "12.00", "mrp": "450.00", "purchase": "340.00",
            "reorder": 5, "unit": "Strip (10 Cap)",
            # Healthy but low-stock
            "batches": [
                {"no": "EGD-H01", "mfg": today - timedelta(days=60), "exp": today + timedelta(days=240),
                 "qty": 12, "mrp": "450.00", "rate": "340.00"},
            ],
        },

        # ── ULTRA LOW-PRICE GENERIC (₹8) ─────────────────────────────
        {
            "cat": cat_gi,
            "name": "Pan 40mg Tablet (Generic)",
            "generic_name": "Pantoprazole Sodium 40mg",
            "composition": "Pantoprazole Sodium Sesquihydrate 40mg",
            "strength": "40mg", "form": "Tablet", "manufacturer": "Alkem Laboratories",
            "barcode": "UN-PAN40-GEN", "is_medicine": True, "schedule": "H", "controlled": False,
            "hsn": "300490", "gst": "12.00", "mrp": "8.50", "purchase": "5.80",
            "reorder": 60, "unit": "Strip (10 Tab)",
            # Very high stock – fast mover, fresh batch
            "batches": [
                {"no": "PAN-H01", "mfg": today - timedelta(days=5), "exp": today + timedelta(days=730),
                 "qty": 200, "mrp": "8.50", "rate": "5.80"},
            ],
        },
    ]

    for p_spec in unseen_products:
        prod = Product(
            id=generate_uuid(),
            organization_id=org.id,
            category_id=p_spec["cat"].id,
            name=p_spec["name"],
            generic_name=p_spec["generic_name"],
            composition=p_spec["composition"],
            strength=p_spec["strength"],
            form=p_spec["form"],
            manufacturer=p_spec["manufacturer"],
            barcode=p_spec["barcode"],
            is_medicine=p_spec["is_medicine"],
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

        for b_data in p_spec["batches"]:
            batch = Batch(
                id=generate_uuid(),
                organization_id=org.id,
                branch_id=branch_id,
                product_id=prod.id,
                supplier_id=supplier.id,
                batch_number=b_data["no"],
                mfg_date=b_data.get("mfg"),
                expiry_date=b_data.get("exp"),
                mrp=Decimal(b_data["mrp"]),
                purchase_rate=Decimal(b_data["rate"]),
                quantity=b_data["qty"],
                quantity_received=b_data["qty"],
                quantity_reserved=0,
                is_blocked=False,
            )
            db.session.add(batch)
            db.session.flush()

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
                reference_type="seed_unseen",
                reason="Unseen AI-test data opening stock",
                unit_cost=Decimal(b_data["rate"]),
            )
            db.session.add(mov)

    db.session.commit()
    print(f"Unseen AI-test data seeded: {len(unseen_products)} new products, varied expiry & price ranges.")
