import sys
import os
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from app.models.base import db
from app.models.organization import Organization, Branch, Setting
from app.models.user import User, Role, Permission

def seed_database(app=None):
    if app is None:
        app = create_app("development")
    with app.app_context():
        print("Starting foundation database seeding...")
        db.create_all()

        # 1. Seed Permissions
        permissions_data = [
            # POS & Billing
            ("pos:read", "View POS Billing Interface", "pos", "Access to terminal and search"),
            ("pos:bill:create", "Create POS Bill", "pos", "Generate customer bills and sales"),
            ("pos:bill:discount", "Apply Custom Bill Discount", "pos", "Override line-item or invoice discount"),
            ("pos:bill:void", "Void or Hold Bill", "pos", "Cancel or hold pending sales invoice"),
            ("pos:return", "Process Sales Return", "pos", "Issue credit note or refund"),
            # Inventory & Products
            ("inventory:read", "View Catalog & Stock", "inventory", "Browse products, batches, stock levels"),
            ("inventory:create", "Add Catalog Products", "inventory", "Create medicine and general items"),
            ("inventory:adjust", "Adjust Stock Quantity", "inventory", "Write-off damage or manual stock correction"),
            ("inventory:stocktake", "Perform Stock-Take Audit", "inventory", "Physical vs system stock audit"),
            # Prescriptions & Controlled Drugs
            ("rx:read", "View Prescriptions", "prescriptions", "Inspect doctor prescriptions and refills"),
            ("rx:create", "Record Prescription", "prescriptions", "Upload and link prescription to patient"),
            ("controlled_drugs:read", "View Schedule H/H1/X Register", "compliance", "Inspect statutory controlled registers"),
            ("controlled_drugs:write", "Dispense Controlled Drugs", "compliance", "Pharmacist sign-off on schedule H/H1/X"),
            # Customers & Patients
            ("customers:read", "View Customer Profiles", "customers", "Browse customer details, credit, chronic notes"),
            ("customers:write", "Manage Customer Profiles", "customers", "Create and update patient profiles"),
            # Purchases & Suppliers
            ("purchases:read", "View Purchases & Suppliers", "purchases", "Browse purchase orders, GRN, suppliers"),
            ("purchases:create", "Create Purchase Orders & GRN", "purchases", "Receive vendor goods and record invoices"),
            # Ledgers & Accounts
            ("ledger:read", "View Financial Ledgers", "accounts", "Inspect customer udhaar, supplier payables"),
            ("ledger:write", "Record Ledger Payments", "accounts", "Collect payments, daybook entries, reconciliations"),
            # Reports & Analytics
            ("reports:read", "View Business Reports", "reports", "Inspect daily sales, GST, profit, top movers"),
            ("reports:export", "Export Statutory Reports", "reports", "Export GSTR-1, GSTR-3B, Excel data"),
            # Admin & Security
            ("users:manage", "Manage Staff Users & Roles", "admin", "Create, edit, toggle users and role assignments"),
            ("settings:manage", "Manage Store Settings", "admin", "Configure GSTIN, DL numbers, printers, invoice headers"),
            ("audit:read", "View Security Audit Log", "admin", "Inspect immutable audit trails"),
        ]

        existing_perms = {p.code: p for p in Permission.query.all()}
        for code, name, module, desc in permissions_data:
            if code not in existing_perms:
                perm = Permission(code=code, name=name, module=module, description=desc)
                db.session.add(perm)
        db.session.commit()
        all_perms = {p.code: p for p in Permission.query.all()}

        # 2. Seed Roles
        role_definitions = {
            "owner": {
                "display_name": "Store Owner / Administrator",
                "description": "Full access to all multi-branch operations, compliance, financial reports, settings and audit logs.",
                "is_system_role": True,
                "permissions": list(all_perms.keys()),
            },
            "branch_manager": {
                "display_name": "Branch Manager",
                "description": "Supervises branch sales, staff, stock-take, purchase orders, approvals and discounts.",
                "is_system_role": True,
                "permissions": [
                    "pos:read", "pos:bill:create", "pos:bill:discount", "pos:bill:void", "pos:return",
                    "inventory:read", "inventory:create", "inventory:adjust", "inventory:stocktake",
                    "rx:read", "rx:create", "controlled_drugs:read", "controlled_drugs:write",
                    "customers:read", "customers:write",
                    "purchases:read", "purchases:create",
                    "ledger:read", "ledger:write",
                    "reports:read", "reports:export",
                    "users:manage", "audit:read",
                ],
            },
            "pharmacist": {
                "display_name": "Registered Pharmacist",
                "description": "Dispenses medicines, reviews doctor prescriptions, verifies drug interactions, maintains Schedule H/H1/X registers.",
                "is_system_role": True,
                "permissions": [
                    "pos:read", "pos:bill:create", "pos:return",
                    "inventory:read",
                    "rx:read", "rx:create", "controlled_drugs:read", "controlled_drugs:write",
                    "customers:read", "customers:write",
                    "reports:read",
                ],
            },
            "cashier": {
                "display_name": "Billing Cashier",
                "description": "Fast counter billing, barcode scanning, collecting cash/UPI payments, receipt printing.",
                "is_system_role": True,
                "permissions": [
                    "pos:read", "pos:bill:create",
                    "inventory:read",
                    "rx:read",
                    "customers:read", "customers:write",
                    "ledger:read",
                ],
            },
            "inventory_clerk": {
                "display_name": "Inventory & Stock Clerk",
                "description": "Manages batch entries, goods receipt notes (GRN), supplier returns, barcode label printing, stock adjustments.",
                "is_system_role": True,
                "permissions": [
                    "inventory:read", "inventory:create", "inventory:adjust", "inventory:stocktake",
                    "purchases:read", "purchases:create",
                ],
            },
            "accountant": {
                "display_name": "Store Accountant",
                "description": "Monitors customer credit/udhaar, supplier payables, daybook reconciliation, GST summaries and accounting export.",
                "is_system_role": True,
                "permissions": [
                    "pos:read",
                    "customers:read",
                    "purchases:read",
                    "ledger:read", "ledger:write",
                    "reports:read", "reports:export",
                ],
            },
            "auditor": {
                "display_name": "Compliance Auditor (Read-Only)",
                "description": "Read-only inspection of sales records, controlled drug registers, tax invoices, and audit logs.",
                "is_system_role": True,
                "permissions": [
                    "pos:read",
                    "inventory:read",
                    "rx:read",
                    "controlled_drugs:read",
                    "purchases:read",
                    "ledger:read",
                    "reports:read",
                    "audit:read",
                ],
            },
        }

        roles_dict = {}
        for role_name, info in role_definitions.items():
            role = Role.query.filter_by(name=role_name).first()
            if not role:
                role = Role(
                    name=role_name,
                    display_name=info["display_name"],
                    description=info["description"],
                    is_system_role=info["is_system_role"],
                )
                db.session.add(role)
                db.session.commit()
            
            # Update permissions
            role.permissions = [all_perms[p] for p in info["permissions"] if p in all_perms]
            db.session.commit()
            roles_dict[role_name] = role

        # 3. Seed Organization
        org = Organization.query.first()
        if not org:
            org = Organization(
                name="Shree Vinayaka Medicals & General Store",
                legal_name="Shree Vinayaka Medicals & General Store Pvt Ltd",
                gstin="29AAAAA0000A1Z5",
                dl_number_20b="KA-B1-20B-128456",
                dl_number_21b="KA-B1-21B-128457",
                address_line1="Shop No. 4 & 5, Vinayaka Complex, Main Road",
                address_line2="Near Govt Hospital, Rajajinagar",
                city="Bengaluru",
                state="Karnataka",
                pincode="560010",
                phone="+91 98450 12345",
                email="contact@vinayakamedicals.com",
                currency="INR",
                is_active=True,
            )
            db.session.add(org)
            db.session.commit()
            print(f"Created Organization: {org.name}")

        # 4. Seed Branches
        branches_data = [
            {
                "name": "Main Store Counter",
                "code": "MAIN",
                "address_line": "Shop No. 4 & 5, Vinayaka Complex, Main Road",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560010",
                "phone": "+91 98450 12345",
                "email": "main@vinayakamedicals.com",
                "dl_number": "KA-B1-20B-128456 / KA-B1-21B-128457",
                "gstin": "29AAAAA0000A1Z5",
                "is_headquarters": True,
            },
            {
                "name": "West Branch Counter",
                "code": "WEST",
                "address_line": "12th Cross, Mahalakshmi Layout",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560086",
                "phone": "+91 98450 54321",
                "email": "west@vinayakamedicals.com",
                "dl_number": "KA-B2-20B-229101 / KA-B2-21B-229102",
                "gstin": "29AAAAA0000A1Z5",
                "is_headquarters": False,
            },
            {
                "name": "North Counter Extension",
                "code": "NORTH",
                "address_line": "Opp. Metro Station, Yeshwanthpur",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560022",
                "phone": "+91 98450 98765",
                "email": "north@vinayakamedicals.com",
                "dl_number": "KA-B3-20B-331201 / KA-B3-21B-331202",
                "gstin": "29AAAAA0000A1Z5",
                "is_headquarters": False,
            },
        ]

        seeded_branches = {}
        for b_info in branches_data:
            branch = Branch.query.filter_by(organization_id=org.id, code=b_info["code"]).first()
            if not branch:
                branch = Branch(
                    organization_id=org.id,
                    name=b_info["name"],
                    code=b_info["code"],
                    address_line=b_info["address_line"],
                    city=b_info["city"],
                    state=b_info["state"],
                    pincode=b_info["pincode"],
                    phone=b_info["phone"],
                    email=b_info["email"],
                    dl_number=b_info["dl_number"],
                    gstin=b_info["gstin"],
                    is_headquarters=b_info["is_headquarters"],
                    is_active=True,
                )
                db.session.add(branch)
                db.session.commit()
                print(f"Created Branch: {branch.name} ({branch.code})")
            seeded_branches[b_info["code"]] = branch

        main_branch = seeded_branches["MAIN"]

        # 5. Seed Store Settings
        settings_defaults = [
            ("store_name", "Shree Vinayaka Medicals & General Store", "general", "Display name on receipts and invoices"),
            ("invoice_prefix", "SVM", "billing", "Prefix for generated tax invoices"),
            ("gstin", "29AAAAA0000A1Z5", "compliance", "GST Identification Number"),
            ("dl_number_20b", "KA-B1-20B-128456", "compliance", "Drug Licence 20B (Allopathic)"),
            ("dl_number_21b", "KA-B1-21B-128457", "compliance", "Drug Licence 21B (Retail)"),
            ("address_line1", "Shop No. 4 & 5, Vinayaka Complex, Main Road", "general", "Store address line 1"),
            ("phone", "+91 98450 12345", "general", "Customer contact phone"),
            ("invoice_footer", "Thank you for trusting Shree Vinayaka Medicals! Get well soon.", "billing", "Footer text on printed receipts"),
            ("near_expiry_days_warning", "90", "inventory", "Threshold in days to flag near-expiry batches"),
            ("critical_expiry_days", "30", "inventory", "Days to strictly block sales without manager override"),
            ("allow_substitutes", "true", "billing", "Suggest salt-based generic substitutes at checkout"),
            ("fefo_auto_pick", "true", "billing", "Enforce first-expiry-first-out batch auto-selection"),
        ]

        for key, val, cat, desc in settings_defaults:
            existing_s = Setting.query.filter_by(organization_id=org.id, key=key).first()
            if not existing_s:
                s = Setting(
                    organization_id=org.id,
                    branch_id=main_branch.id,
                    key=key,
                    value=val,
                    category=cat,
                    description=desc,
                )
                db.session.add(s)
        db.session.commit()

        # 6. Seed Demo Users for each Role
        demo_users = [
            ("owner", "owner@vinayakamedicals.com", "Owner@123", "Shree Vinayaka Owner", "owner", main_branch.id),
            ("manager", "manager@vinayakamedicals.com", "Manager@123", "Ramesh Kumar (Manager)", "branch_manager", main_branch.id),
            ("pharmacist", "pharmacist@vinayakamedicals.com", "Pharmacist@123", "Priya Sharma (Reg. Pharmacist)", "pharmacist", main_branch.id),
            ("cashier", "cashier@vinayakamedicals.com", "Cashier@123", "Anand Gowda (Counter Cashier)", "cashier", main_branch.id),
            ("inventory", "inventory@vinayakamedicals.com", "Inventory@123", "Suresh Patil (Stock Clerk)", "inventory_clerk", main_branch.id),
            ("accountant", "accountant@vinayakamedicals.com", "Accountant@123", "Venkatesh Rao (Accountant)", "accountant", main_branch.id),
            ("auditor", "auditor@vinayakamedicals.com", "Auditor@123", "Deepak Verma (Compliance Auditor)", "auditor", main_branch.id),
        ]

        for username, email, pwd, full_name, role_name, b_id in demo_users:
            user = User.query.filter_by(username=username).first()
            if not user:
                user = User(
                    organization_id=org.id,
                    branch_id=b_id,
                    username=username,
                    email=email,
                    full_name=full_name,
                    role_id=roles_dict[role_name].id,
                    is_active=True,
                )
                user.set_password(pwd)
                db.session.add(user)
                db.session.commit()
                print(f"Created Demo User: {username} ({full_name}) -> Role: {role_name}")

        print("Foundation database seeding completed successfully.")

if __name__ == "__main__":
    seed_database()
