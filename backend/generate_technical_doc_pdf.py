import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, total_pages):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748b"))

        # Running header (pages > 1)
        if self._pageNumber > 1:
            self.drawString(40, 808, "Shree Vinayaka Medicals & General Store — Technical Reference & Architecture")
            self.setStrokeColor(colors.HexColor("#cbd5e1"))
            self.setLineWidth(0.5)
            self.line(40, 802, 555, 802)

        # Running footer
        page_str = f"Page {self._pageNumber} of {total_pages}"
        self.drawRightString(555, 25, page_str)
        self.drawString(40, 25, "Confidential • Enterprise Technical Architecture Documentation")
        self.setStrokeColor(colors.HexColor("#cbd5e1"))
        self.setLineWidth(0.5)
        self.line(40, 35, 555, 35)
        self.restoreState()

def build_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=46,
        bottomMargin=46
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#064e3b'),
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=13,
        textColor=colors.HexColor('#0284c7'),
        spaceAfter=10,
    )
    h1_style = ParagraphStyle(
        'SecH1',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=colors.HexColor('#0f172a'),
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True,
    )
    h2_style = ParagraphStyle(
        'SecH2',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor('#047857'),
        spaceBefore=7,
        spaceAfter=3,
        keepWithNext=True,
    )
    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.2,
        leading=11.2,
        textColor=colors.HexColor('#1e293b'),
        spaceAfter=4,
    )
    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10.8,
        textColor=colors.HexColor('#334155'),
        leftIndent=10,
        spaceAfter=2,
    )
    code_box = ParagraphStyle(
        'CodeStyle',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=7.2,
        leading=9.5,
        textColor=colors.HexColor('#0f172a'),
    )
    table_cell = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=7.5,
        leading=9.5,
        textColor=colors.HexColor('#1e293b'),
    )
    table_head = ParagraphStyle(
        'TableHead',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=7.8,
        leading=10,
        textColor=colors.white,
    )

    story = []

    # Title Banner
    story.append(Paragraph("Shree Vinayaka Medicals & General Store", title_style))
    story.append(Paragraph("Comprehensive Technical Reference & System Architecture Documentation", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#059669'), spaceAfter=8))

    # Section 1: Project Overview
    story.append(Paragraph("1. Project Overview & Statutory Objectives", h1_style))
    story.append(Paragraph(
        "<b>Shree Vinayaka Medicals & General Store</b> is an enterprise-grade Pharmacy Management and Regulatory Compliance "
        "Platform designed for Indian retail and semi-wholesale pharmacies. It couples high-throughput Point of Sale (POS) checkout with strict statutory "
        "enforcement mandated under the <i>Drugs & Cosmetics Act 1940</i>, <i>Drugs & Cosmetics Rules 1945</i>, the <i>Drug Price Control Order (DPCO 2013)</i>, "
        "and the <i>Goods and Services Tax (GST) Act</i>.",
        body_style
    ))
    story.append(Paragraph(
        "<b>Core Strategic Objectives:</b>", h2_style
    ))
    objectives = [
        "<b>High-Velocity POS Billing:</b> Sub-second barcode/name search, keyboard hotkeys (F2, F9, F10), split payments, thermal receipts, and dynamic UPI QR.",
        "<b>Automated FEFO Inventory Governance:</b> Real-time batch sorting by earliest expiry, automated warning indicators (Critical <=30d, Warning <=90d), and zero expired-drug dispensing.",
        "<b>Statutory Healthcare Compliance:</b> Mandatory verification and digital archival of Registered Medical Practitioner (RMP) prescriptions for Schedule H, H1, and X drugs.",
        "<b>Pricing & Tax Integrity:</b> Hard-coded enforcement of NPPA DPCO ceiling caps to prevent illegal overcharging, alongside split CGST/SGST/IGST calculations across all HSN slabs.",
        "<b>Customer Udhaar & Credit Management:</b> Digital ledger (Khata) with enforceable credit limits, balance tracking, and partial cash settlements.",
        "<b>Four Standardized Pharmacy Roles:</b> Strict separation of duties between Store Owner, Branch Manager, Registered Pharmacist, and Billing Cashier.",
        "<b>Offline-Tolerant Availability:</b> Resilient local storage and outbox synchronization to ensure counter checkout continues uninterrupted during internet brownouts."
    ]
    for obj in objectives:
        story.append(Paragraph(f"• {obj}", bullet_style))

    story.append(Spacer(1, 6))

    # Section 2: Complete Technology Stack
    story.append(Paragraph("2. Complete Technology Stack & Communication Architecture", h1_style))
    story.append(Paragraph(
        "The system employs a decoupled, multi-tier client-server architecture communicating via secure RESTful JSON APIs and JSON Web Tokens (JWT).",
        body_style
    ))

    tech_stack = [
        ("Frontend: TypeScript 7.0 & JavaScript ES2023",
         "Statically typed superset of JavaScript. Stored across <code>frontend/src/types/index.ts</code>, defining strict data contracts for products, batches, categories, sales invoices, prescriptions, and user roles to eliminate runtime type mismatches in critical financial calculations."),
        ("Frontend UI: React 19.3",
         "Component-based declarative UI framework utilizing an in-memory Virtual DOM. Handles rapid state transitions during continuous barcode scanning without page reflows across 15 modular view controllers in <code>frontend/src/pages/</code>."),
        ("Build Tool: Vite 8.3",
         "Next-generation frontend bundler providing instant Hot Module Replacement (HMR < 50ms) and optimized production Rollup chunks, ensuring fast initial load on low-powered counter terminals."),
        ("Styling: Tailwind CSS 4.3",
         "Atomic utility-first stylesheet engine with responsive breakpoints (<code>sm:</code>, <code>md:</code>, <code>lg:</code>) and custom medical semantic palettes (Emerald for clinical success, Amber for Schedule H warnings, Crimson for expired blocks)."),
        ("Navigation: React Router v7.18",
         "Declarative client-side routing with role-based <code>ProtectedRoute</code> guards that inspect user claims before granting view access."),
        ("Visual Analytics: Recharts 3.10",
         "SVG charting library integrated into Dashboard and Reports pages to render reactive revenue curves, category distribution bars, and GST tax breakdowns."),
        ("Hardware & QR: @zxing/browser & qrcode",
         "ZXing processes camera barcode captures and prescription scans. The <code>qrcode</code> package dynamically generates counter UPI payment codes and invoice retrieval URLs."),
        ("Backend Runtime & Framework: Python 3.12 & Flask 3.0.3",
         "Lightweight WSGI framework utilizing modular Blueprints (<code>pos_routes.py</code>, <code>inventory_routes.py</code>, etc.). Employs Python's <code>decimal.Decimal</code> to prevent floating-point rounding errors in GST and ledger balances."),
        ("ORM & Migrations: SQLAlchemy 2.0 & Flask-Migrate 4.0.7",
         "Enterprise ORM handling atomic database transactions, unit-of-work patterns, and eager batch joins (<code>get_bulk_stock_for_products</code>) to eliminate N+1 query latency across the network. Alembic handles programmatic database schema versioning."),
        ("Authentication & Security: Flask-JWT-Extended 4.6 & Bcrypt 4.2",
         "Stateless HMAC-SHA256 access tokens carrying identity, role, and branch claims. Passwords are encrypted with salted <code>bcrypt</code> hashes."),
        ("CORS Middleware: Flask-CORS 4.0.1",
         "Manages browser preflight <code>OPTIONS</code> requests and allows cross-origin requests between Vercel (frontend) and Render (backend)."),
        ("Database Engine: PostgreSQL 15+ on Supabase",
         "Managed relational database hosted in Singapore with PgBouncer connection pooling on port 6543, ACID transaction guarantees, and indexed composite keys."),
        ("PDF Engine: ReportLab 5.1",
         "High-performance vector PDF rendering engine used to generate GST tax receipts, A4 invoices, and statutory regulatory registers.")
    ]

    for title, desc in tech_stack:
        story.append(Paragraph(f"<b>{title}:</b> {desc}", bullet_style))

    story.append(Spacer(1, 4))
    story.append(Paragraph("<b>End-to-End Inter-Component Communication Flow:</b>", h2_style))
    flow_steps = [
        "1. <b>Browser Request:</b> React SPA dispatches HTTP REST requests via <code>ApiClient</code> with an <code>Authorization: Bearer &lt;JWT&gt;</code> header.",
        "2. <b>Transport Layer:</b> Traffic travels over TLS 1.3 / HTTPS. Flask-CORS validates origin headers.",
        "3. <b>Routing & Authorization:</b> Flask Blueprints inspect JWT claims, verify permissions, and forward valid payloads to the Service Layer.",
        "4. <b>Service Business Logic:</b> Services enforce DPCO price ceilings, FEFO batch allocations, and CGST/SGST splits.",
        "5. <b>Persistence Layer:</b> SQLAlchemy executes parameterized queries via the <code>psycopg</code> driver to PostgreSQL on Supabase inside atomic transactions."
    ]
    for step in flow_steps:
        story.append(Paragraph(step, bullet_style))

    story.append(PageBreak())

    # Section 3: Four User Roles
    story.append(Paragraph("3. Four User Roles & Permission Hierarchy", h1_style))
    story.append(Paragraph(
        "To ensure internal accountability, protect financial balances, and comply with drug enforcement laws, access is divided across four standardized roles:",
        body_style
    ))

    # Roles Table
    roles_table_data = [
        [
            Paragraph("System Capability / Module", table_head),
            Paragraph("Store Owner<br/><code>owner</code>", table_head),
            Paragraph("Branch Manager<br/><code>branch_manager</code>", table_head),
            Paragraph("Pharmacist<br/><code>pharmacist</code>", table_head),
            Paragraph("Billing Cashier<br/><code>cashier</code>", table_head),
        ],
        [
            Paragraph("POS Counter Billing (F2)", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
        ],
        [
            Paragraph("Custom Bill Discounts", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Yes", table_cell),
            Paragraph("Limit Capped", table_cell),
            Paragraph("No", table_cell),
        ],
        [
            Paragraph("Void / Cancel Finalized Bills", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Yes", table_cell),
            Paragraph("No", table_cell),
            Paragraph("No", table_cell),
        ],
        [
            Paragraph("Cash Drawer (F10) & Shift Close", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("Full (Shift)", table_cell),
        ],
        [
            Paragraph("Product Master & Catalog", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Add / Edit", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("View Only", table_cell),
        ],
        [
            Paragraph("Batch Expiry & Discard Action", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("View Only", table_cell),
        ],
        [
            Paragraph("Distributor Purchases & GRN", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Create & Post", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("No Access", table_cell),
        ],
        [
            Paragraph("Inter-Branch Stock Transfers", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Dispatch/Receive", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("No Access", table_cell),
        ],
        [
            Paragraph("Prescription (Rx) Validation", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Primary Signer", table_cell),
            Paragraph("View Only", table_cell),
        ],
        [
            Paragraph("Schedule H/H1/X Dispensing Sign-off", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Mandatory Signer", table_cell),
            Paragraph("Blocked (Needs Rx)", table_cell),
        ],
        [
            Paragraph("Customer Udhaar Credit Ledger", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("Collect Payment", table_cell),
        ],
        [
            Paragraph("Business Reports & Profit Margins", table_cell),
            Paragraph("Full Enterprise", table_cell),
            Paragraph("Branch Only", table_cell),
            Paragraph("Limited", table_cell),
            Paragraph("No Access", table_cell),
        ],
        [
            Paragraph("Staff & User Management", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("Branch Staff", table_cell),
            Paragraph("No Access", table_cell),
            Paragraph("No Access", table_cell),
        ],
        [
            Paragraph("Store Settings, GSTIN, DL Numbers", table_cell),
            Paragraph("Full", table_cell),
            Paragraph("View Only", table_cell),
            Paragraph("No Access", table_cell),
            Paragraph("No Access", table_cell),
        ],
        [
            Paragraph("Security Audit Logs", table_cell),
            Paragraph("Full Enterprise", table_cell),
            Paragraph("Branch Logs", table_cell),
            Paragraph("No Access", table_cell),
            Paragraph("No Access", table_cell),
        ],
    ]

    t = Table(roles_table_data, colWidths=[150, 90, 100, 95, 85])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#064e3b')),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
    ]))
    story.append(t)
    story.append(Spacer(1, 8))

    # Role Narratives
    role_narratives = [
        ("Store Owner (owner)",
         "Highest administrative authority. Directs store policy, sets retail drug license credentials (DL-20B/21B), reviews gross profit margins, and inspects immutable audit logs to detect security anomalies or manual stock write-offs."),
        ("Branch Manager (branch_manager)",
         "Supervises daily branch logistics. Receives distributor inward cartons, inspects batch seals, posts Goods Received Notes (GRN) into live inventory, initiates inter-branch stock transfers, and balances counter daybooks."),
        ("Registered Pharmacist (pharmacist)",
         "Clinical gating authority holding a valid Pharmacy Council license. Verifies doctor credentials and dosages, validates prescriptions, and signs off on Schedule H/H1/X controlled substances in the digital register."),
        ("Billing Cashier (cashier)",
         "High-velocity counter sales operator. Operates barcode scanner and keyboard shortcuts (F2/F9/F10), bills walk-in patients, settles customer credit (Udhaar) balances, and performs cash drawer reconciliation.")
    ]
    for rtitle, rdesc in role_narratives:
        story.append(Paragraph(f"<b>{rtitle}:</b> {rdesc}", bullet_style))

    story.append(PageBreak())

    # Section 4: Detailed Feature Explanations
    story.append(Paragraph("4. Detailed Module & Feature Technical Reference", h1_style))
    story.append(Paragraph(
        "The application provides 15 integrated modules engineered for high operational speed and statutory compliance:",
        body_style
    ))

    modules = [
        ("4.1 Point of Sale (POS) Counter Billing",
         "High-speed retail counter interface. Supports sub-second trade name / salt / barcode search, held cart queues (F9), sales returns, and split payments (Cash, UPI QR, Udhaar, Card). Automatically allocates batches by FEFO and verifies unit rates against NPPA DPCO price ceiling caps. Generates thermal receipts and customer QR e-invoices.",
         "React 19, TypeScript, Flask pos_routes.py, SQLAlchemy pos_service.py",
         "Cashier scans Paracetamol 650mg. System auto-picks Batch P-24 expiring in 8 months, displays price ₹31.00 (under ₹33.50 DPCO cap), and bills the item."),

        ("4.2 Inventory & Product Catalog",
         "Master directory of pharmaceutical formulations, OTC items, and general merchandise. Tracks trade name, generic salts, manufacturer, HSN tax code, storage temperature, unit packaging, and schedule flags. Indexed for sub-50ms query latency.",
         "React 19, Flask inventory_routes.py, PostgreSQL composite indexing",
         "Store adds Augmentin 625 Duo. Enters HSN 3004 (12% GST), Schedule H classification, and generic salt Amoxicillin 500mg + Clavulanic Acid 125mg."),

        ("4.3 Expiry Tracking & Batches (FEFO Engine)",
         "Tracks physical drug lots by Batch Number, Manufacturing Date, Expiry Date, Purchase Rate, and MRP. Automatically classifies batches into color-coded urgency countdowns: Critical (<=30 days), Warning (31-90 days), and Healthy (>90 days).",
         "React 19, Flask batch_routes.py, SQL DATEDIFF computations",
         "10 strips of eye drops reach 22 days to expiry. System marks batch red, places a POS warning icon, and alerts manager to return stock to vendor."),

        ("4.4 Purchases & Goods Received Note (GRN)",
         "Manages wholesale procurement from pharmaceutical distributors. Records vendor invoices, checks received quantities against POs, inputs batch numbers, and posts GRN to increment inventory and update supplier payables.",
         "React 19, Flask purchase_routes.py, SQLAlchemy transactional session",
         "Wholesale distributor delivers 50 bottles of cough syrup. Manager enters invoice #MP-8921, records batch CS-991 exp 12/2027, and posts GRN."),

        ("4.5 Inter-Branch Stock Transfers",
         "Coordinates stock movements between central store and satellite branches or hospital counters through a multi-stage lifecycle: Draft -> Dispatched -> In-Transit -> Received.",
         "React 19, Flask transfer_routes.py, StockTransfer model",
         "North Counter requests 10 vials of Insulin. Main Store dispatches stock; items enter virtual transit until North Counter confirms physical receipt."),

        ("4.6 Suppliers Directory",
         "Maintains vendor profiles, wholesale Drug License numbers (Form 20B/21B), GSTIN, credit payment cycles (e.g. 21 days net), and running payable balances.",
         "React 19, Flask supplier_routes.py, Supplier repository",
         "Manager opens Balaji Pharma Agencies profile, checks running balance of ₹42,500, and verifies pending invoices."),

        ("4.7 Clinical Prescriptions (Rx) & Doctor Registry",
         "Verifies and archives doctor prescriptions. Captures patient details, doctor name, Medical Council registration number, and prescription images (via webcam or file upload).",
         "React 19, @zxing/browser, Flask prescription_routes.py",
         "Patient presents prescription for cardiac medication. Pharmacist verifies doctor registration #KMC-48291, takes tablet camera photo, and signs off."),

        ("4.8 Controlled Drugs Register (Schedule H / H1 / X)",
         "Statutory digital register tracking all transactions of habit-forming, psychotropic, and high-potency antibiotic drugs. Logs date, patient address, doctor registration, batch, and dispensing pharmacist.",
         "React 19, Flask prescription_routes.py, ControlledDrugRegister model",
         "Drug Inspector audits Schedule H1 register. Pharmacist exports a structured statutory report covering the past 30 days in one click."),

        ("4.9 Customer Profiles & Udhaar (Khata) Ledger",
         "Manages customer profiles, chronic illness tags (Diabetic, Cardiac), contact numbers, and credit balances. Enforces credit limits and records partial repayments.",
         "React 19, Flask customer_routes.py, CustomerLedger model",
         "Regular patient owes ₹1,850 on credit. Pays ₹1,000 cash; cashier collects payment and system updates balance to ₹850 with an instant receipt."),

        ("4.10 Cash Register & Daybook Operations",
         "Manages counter cash drawer sessions. Records morning float, cash sales inflow, store expenses, and enforces end-of-shift zero-variance reconciliation.",
         "React 19 (F10 shortcut), Flask pos_routes.py, CashRegisterSession model",
         "At shift end, cashier counts ₹18,450 physical cash. Matches expected ₹2,000 float + ₹16,450 sales (₹0.00 variance); session closes cleanly."),

        ("4.11 Financial Ledger & Accounts",
         "Double-entry overview tracking daily gross revenue, payment method distributions (Cash vs UPI vs Card vs Udhaar), customer receivables, and vendor payables.",
         "React 19, Flask reports_routes.py, LedgerPage component",
         "Owner checks daily net collections, reviews ₹35,000 UPI payments settled in bank, and tracks supplier payables due this week."),

        ("4.12 Business Reports & GST Analytics",
         "Generates sales curves, fast/slow mover rankings, dead stock analysis, and HSN/GST summary tables across 0%, 5%, 12%, 18%, 28% slabs with GSTR-1 CSV exports.",
         "React 19, Recharts, Flask reports_routes.py, SQL aggregations",
         "Store accountant exports monthly GSTR-1 summary CSV broken down by HSN code 3004 for direct portal upload."),

        ("4.13 Staff User Management",
         "Administrative user provisioning. Allows Store Owner and Manager to create staff credentials, assign roles, assign branches, and toggle account access.",
         "React 19, Flask user_routes.py, Bcrypt password hashing",
         "Owner recruits a new night-shift cashier. Creates account 'cashier_night', assigns to Main Counter, and issues temporary password."),

        ("4.14 Store Settings & Statutory Master Configuration",
         "Configures store trade name, address, GSTIN, Retail Drug License numbers (DL-20B/21B), thermal printer roll width (80mm vs 58mm), and UPI payment VPA.",
         "React 19, Flask organization_routes.py, Setting key-value store",
         "Owner updates pharmacy UPI address to 'vinayaka@icici'. Newly generated counter QR codes instantly reflect the new payment address."),

        ("4.15 Security Audit Logs",
         "Tamper-evident, immutable audit trail capturing timestamp, user ID, IP address, branch ID, event type, and before/after JSON diffs for all sensitive actions.",
         "React 19, Flask audit_routes.py, Write-only AuditLog repository",
         "Manager voids a wrongly billed invoice. System logs BILL_VOID event with reason, timestamp, and invoice ID into the permanent audit table.")
    ]

    for mtitle, mdesc, mtech, mex in modules:
        story.append(Paragraph(f"<b>{mtitle}</b>", h2_style))
        story.append(Paragraph(f"<b>Description:</b> {mdesc}", bullet_style))
        story.append(Paragraph(f"<b>Technology & Code:</b> <i>{mtech}</i>", bullet_style))
        story.append(Paragraph(f"<b>Practical Scenario:</b> {mex}", bullet_style))
        story.append(Spacer(1, 2))

    story.append(PageBreak())

    # Section 5: End-to-End System Architecture
    story.append(Paragraph("5. End-to-End System Architecture & Data Lifecycle", h1_style))
    story.append(Paragraph(
        "The system follows a strict layered architectural pattern ensuring separation of concerns, testability, and high data integrity:",
        body_style
    ))

    arch_layers = [
        ("Client Tier (React 19 SPA on Vercel Edge)",
         "Executes in the customer's browser. Dispatches asynchronous Fetch calls via ApiClient, manages local cart state, camera barcode scanning, and cached credentials in LocalStorage."),
        ("Transport Layer (HTTPS & CORS)",
         "Encrypted TLS 1.3 channel. Flask-CORS validates origin headers against configured domains, rejecting unauthorized cross-origin requests."),
        ("Presentation Layer (Flask Blueprints & Route Controllers)",
         "Exposes REST endpoints. Decodes JWT tokens, validates role permissions, serializes incoming JSON, and delegates requests to the Service Layer."),
        ("Business Service Layer (Domain Logic)",
         "Enforces pharmaceutical domain rules: FEFO batch selection, DPCO price ceiling validation, CGST/SGST tax distributions, and customer credit limits."),
        ("Repository Layer (SQLAlchemy 2.0 ORM)",
         "Abstracts SQL operations. Manages unit-of-work transactions, eager joins (get_bulk_stock_for_products), and database row locking during concurrent checkouts."),
        ("Persistence Tier (PostgreSQL 15 on Supabase)",
         "Relational database engine with PgBouncer connection pooling on port 6543, enforcing foreign key integrity, column constraints, and index scans.")
    ]

    for alayer, adesc in arch_layers:
        story.append(Paragraph(f"• <b>{alayer}:</b> {adesc}", bullet_style))

    story.append(Spacer(1, 4))
    story.append(Paragraph("<b>Trace of a POS Checkout Transaction:</b>", h2_style))
    tx_steps = [
        "1. Cashier scans barcode and taps <i>Complete Bill</i>. React client packages item list, customer ID, and payment breakdown into a JSON payload.",
        "2. Client dispatches <code>POST /api/v1/pos/checkout</code> with <code>Bearer &lt;JWT&gt;</code> token.",
        "3. Route handler validates JWT claims, confirming active user holds <code>pos:bill:create</code> permission.",
        "4. <code>pos_service.py</code> calculates line totals, item discounts, CGST, and SGST using Python <code>Decimal</code>.",
        "5. System locks matching batch records in PostgreSQL (<code>FOR UPDATE</code>) to verify available stock.",
        "6. FEFO algorithm verifies the earliest expiring batch is chosen and verifies price is under the DPCO ceiling cap.",
        "7. Atomic transaction writes <code>SalesInvoice</code>, <code>SalesInvoiceItem</code>, updates <code>Batch.current_stock</code>, and writes <code>StockMovement</code> audit row.",
        "8. Transaction commits. API responds with <code>201 Created</code> and invoice details. UI displays printed slip and UPI QR."
    ]
    for ts in tx_steps:
        story.append(Paragraph(ts, bullet_style))

    story.append(Spacer(1, 6))

    # Section 6: Complete Daily Operational Workflow
    story.append(Paragraph("6. Chronological Daily Operational Workflow", h1_style))
    workflow = [
        ("08:30 AM — Store Opening & Session Float",
         "Cashier opens Cash Drawer (F10), counts physical float (₹2,000), and records opening balance. Branch Manager inspects the Expiry Dashboard to quarantine batches entering the <=30d critical zone."),
        ("10:30 AM — Distributor Goods Receiving (GRN)",
         "Wholesale distributor delivers stock cartons. Manager opens Purchases & GRN, matches cartons to invoice, enters batch numbers and purchase rates, and posts GRN into live inventory."),
        ("01:30 PM — Peak Retail Dispensing & Clinical Verification",
         "Patient presents prescription for Schedule H antibiotic and cardiac drugs. Pharmacist validates doctor registration number and attaches prescription scan. Cashier scans items; system applies FEFO and prints QR tax invoice."),
        ("05:00 PM — Customer Credit (Udhaar) Recovery",
         "Regular patient clears outstanding credit balance. Cashier locates customer profile, collects cash payment, and system updates balance to ₹0.00."),
        ("09:30 PM — Shift Closure & Executive Audit",
         "Cashier counts drawer cash, enters closing count into F10 modal, and verifies zero discrepancy. Manager reconciles daybook. Store Owner reviews daily revenue, gross margins, and audit logs remotely.")
    ]
    for wtime, wdesc in workflow:
        story.append(Paragraph(f"• <b>{wtime}:</b> {wdesc}", bullet_style))

    story.append(Spacer(1, 6))

    # Section 7: Real-Time Business Use Cases
    story.append(Paragraph("7. Real-Time Business Use Cases", h1_style))
    use_cases = [
        ("Case 1: Blocking Dispensing of Controlled Drugs without Rx",
         "A customer attempts to purchase Alprazolam 0.5mg (Schedule H1) without a prescription. When the cashier adds the item, the system detects the Schedule H1 classification and locks the checkout with a mandatory clinical verification alert. The Pharmacist reviews the request, verifies no valid prescription exists, and safely refuses the sale in compliance with the Drugs & Cosmetics Act."),
        ("Case 2: Emergency Inter-Branch Medicine Transfer",
         "The North Counter runs out of Albumin Infusion 20%. The Main Store has 4 vials. Main Store Manager creates a Stock Transfer for 2 vials and clicks Dispatch. Main inventory immediately drops to 2 vials, preventing accidental counter sales. When the runner delivers the vials to North Counter, the receiving manager confirms receipt, and stock becomes instantly available for sale."),
        ("Case 3: Customer Exceeding Maximum Credit (Udhaar) Limit",
         "A regular customer with a ₹4,600 balance on a ₹5,000 limit attempts to bill ₹1,200 on credit. The system calculates ₹4,600 + ₹1,200 = ₹5,800 > ₹5,000 and halts the credit checkout. The customer pays ₹1,000 in cash, and the remaining ₹200 is placed on credit, keeping the new balance within limit.")
    ]
    for utitle, udesc in use_cases:
        story.append(Paragraph(f"<b>{utitle}:</b> {udesc}", bullet_style))

    # Build Document
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Technical Documentation PDF successfully generated at: {filename}")

if __name__ == "__main__":
    out_path = r"C:\PharmacyProject_EP\Shree_Vinayaka_Medicals_Technical_Documentation.pdf"
    build_pdf(out_path)
