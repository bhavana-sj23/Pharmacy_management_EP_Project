import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import inch, mm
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
            self.drawString(40, 805, "Shree Vinayaka Medicals & General Store — Platform & Feature Guide")
            self.setStrokeColor(colors.HexColor("#e2e8f0"))
            self.setLineWidth(0.5)
            self.line(40, 800, 555, 800)

        # Running footer
        page_str = f"Page {self._pageNumber} of {total_pages}"
        self.drawRightString(555, 30, page_str)
        self.drawString(40, 30, "Confidential • Complies with Drugs & Cosmetics Rules 1945 & GST Regulations")
        self.setStrokeColor(colors.HexColor("#e2e8f0"))
        self.setLineWidth(0.5)
        self.line(40, 40, 555, 40)
        self.restoreState()

def build_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=A4,
        leftMargin=40,
        rightMargin=40,
        topMargin=50,
        bottomMargin=50
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=colors.HexColor('#064e3b'),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor('#0284c7'),
        spaceAfter=14,
    )
    h1_style = ParagraphStyle(
        'SecH1',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=colors.HexColor('#0f172a'),
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True,
    )
    h2_style = ParagraphStyle(
        'SecH2',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=colors.HexColor('#047857'),
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True,
    )
    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor('#334155'),
        spaceAfter=6,
    )
    body_bold = ParagraphStyle(
        'BodyBold',
        parent=body_style,
        fontName='Helvetica-Bold',
    )
    bullet_style = ParagraphStyle(
        'Bullet',
        parent=body_style,
        leftIndent=15,
        bulletIndent=5,
        spaceAfter=3,
    )
    callout_style = ParagraphStyle(
        'Callout',
        parent=body_style,
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor('#065f46'),
    )
    table_cell = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#1e293b'),
    )
    table_cell_bold = ParagraphStyle(
        'TableCellBold',
        parent=table_cell,
        fontName='Helvetica-Bold',
        textColor=colors.HexColor('#0f172a'),
    )
    table_cell_header = ParagraphStyle(
        'TableCellHeader',
        parent=table_cell,
        fontName='Helvetica-Bold',
        textColor=colors.white,
    )

    story = []

    # Title Banner Block
    story.append(Paragraph("Shree Vinayaka Medicals & General Store", title_style))
    story.append(Paragraph("Complete Platform, Role-Based Access & End-to-End Workflow Guide", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#059669"), spaceAfter=12))

    # Section 1: Overview
    story.append(Paragraph("1. Platform Overview & Statutory Standards", h1_style))
    story.append(Paragraph(
        "<b>Shree Vinayaka Medicals & General Store</b> is an enterprise-grade retail pharmacy management platform designed specifically for Indian community pharmacies and hospital-attached counters. The system deterministically enforces statutory compliance under the <b>Drugs and Cosmetics Act (1945)</b>, the <b>Drug Price Control Order (DPCO)</b>, and <b>GST Regulations (HSN Chapter 30)</b>.",
        body_style
    ))
    story.append(Paragraph(
        "Key operational pillars include high-speed barcode checkout, automated First-Expiry-First-Out (FEFO) batch prioritization, doctor prescription recording with clinical drug-interaction checks, customer credit (Udhaar) ledgers, and dynamic customer e-invoice QR generation.",
        body_style
    ))

    # Section 2: Four Roles
    story.append(Paragraph("2. The Four User Roles & Permission Model", h1_style))
    story.append(Paragraph(
        "To ensure internal safety, fraud prevention, and strict regulatory adherence, access is divided into four clean, non-overlapping roles:",
        body_style
    ))

    # Role Table
    role_data = [
        [
            Paragraph("User Role", table_cell_header),
            Paragraph("Primary Responsibility", table_cell_header),
            Paragraph("Key Available Modules", table_cell_header),
            Paragraph("Access Restrictions", table_cell_header),
        ],
        [
            Paragraph("<b>Store Owner</b><br/><font color='#64748b'>owner</font>", table_cell),
            Paragraph("Full business administration, legal compliance, and multi-branch oversight.", table_cell),
            Paragraph("All modules, store settings (GSTIN, DL 20B/21B), staff management, forensic audit logs, financial reports.", table_cell),
            Paragraph("None (Unrestricted system super-administrator).", table_cell),
        ],
        [
            Paragraph("<b>Branch Manager</b><br/><font color='#64748b'>manager</font>", table_cell),
            Paragraph("Daily counter operations, vendor procurement, stock receiving, customer credit.", table_cell),
            Paragraph("POS billing, inventory catalog, batch adjustments, Goods Receipt Notes (GRN), suppliers, transfers, customer ledgers.", table_cell),
            Paragraph("Cannot alter legal store licensing or delete permanent audit logs.", table_cell),
        ],
        [
            Paragraph("<b>Registered Pharmacist</b><br/><font color='#64748b'>pharmacist</font>", table_cell),
            Paragraph("Clinical safety verification, prescription dispensing, and Schedule H statutory registers.", table_cell),
            Paragraph("POS billing, Doctor Prescriptions (Rx), Schedule H/H1/X Statutory Registers, allergy alerts, customer chronic profiles.", table_cell),
            Paragraph("Cannot manage staff accounts or edit system-wide billing settings.", table_cell),
        ],
        [
            Paragraph("<b>Billing Cashier</b><br/><font color='#64748b'>cashier</font>", table_cell),
            Paragraph("High-speed retail counter billing, payment collection, and daily cash drawer balance.", table_cell),
            Paragraph("POS Terminal, barcode scanning, cash register shifts (F10), customer lookup, prescription viewing at checkout.", table_cell),
            Paragraph("Blocked from modifying prices, voiding closed bills, or accessing staff settings.", table_cell),
        ],
    ]

    t_roles = Table(role_data, colWidths=[100, 125, 160, 130])
    t_roles.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#064e3b')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(t_roles)
    story.append(Spacer(1, 10))

    # Section 3: Detailed Features
    story.append(Paragraph("3. Detailed Feature Breakdown & Practical Real-World Scenarios", h1_style))

    features = [
        ("3.1 POS Billing Counter (/pos)", 
         "High-speed retail checkout with barcode scanning, instant generic salt substitution, and automated First-Expiry-First-Out (FEFO) batch deduction. System strictly enforces DPCO maximum retail prices.",
         "<b>Scenario:</b> A customer asks for <i>Paracetamol 650mg</i>. The cashier scans the barcode. The system automatically allocates Batch <code>PC-102</code> (expiring in 45 days) instead of Batch <code>PC-109</code> (expiring in 18 months), preventing shelf expiry waste."),
        
        ("3.2 Scannable Customer QR Code & E-Invoice (/invoice/:id)",
         "Upon bill confirmation, an on-screen QR code allows customers to scan using their smartphone camera (Google Lens / Camera App) and download an instant GST-compliant PDF invoice without paper waste.",
         "<b>Scenario:</b> A chronic patient buys ₹1,850 of medications. Instead of keeping a paper slip, they scan the QR on the counter screen, downloading a PDF receipt directly onto WhatsApp for health insurance claims."),
        
        ("3.3 Shift Management & Cash Drawer Reconciliation (/ledger)",
         "Opening float recording and end-of-day cash drawer balancing. Compares expected cash sales against counted physical currency and flags discrepancies.",
         "<b>Scenario:</b> Cashier Anand starts the morning shift with ₹2,000 float. At shift end, expected cash is ₹14,350. Anand physically counts ₹14,350. System logs ₹0.00 discrepancy and closes the shift."),

        ("3.4 Expiry Tracking & Color-Coded Batch Buckets (/batches)",
         "Batches are automatically categorized into 4 actionable buckets: Expired (Blocked from sale), Critical (≤30 Days), 31–60 Days, and 61–90 Days.",
         "<b>Scenario:</b> System flags 8 strips of an antibiotic expiring in 22 days. The manager initiates a return to the supplier for full credit note reimbursement before the stock lapses."),

        ("3.5 Wholesale Procurement & Goods Receipt Notes (/purchases)",
         "Inward stock entry from licensed distributors. Captures supplier invoice number, batch numbers, manufacturing/expiry dates, purchase rates, PTR/PTS, and GST.",
         "<b>Scenario:</b> A shipment of 50 bottles of cough syrup arrives from <i>Cipla Distributor</i>. Manager Ramesh inputs GRN #204; live stock instantly increases and supplier payables update in the ledger."),

        ("3.6 Doctor Prescriptions & Clinical Safety Alerts (/prescriptions)",
         "Mandatory prescription recording for Schedule drugs. Includes patient allergy checks, chronic condition tracking, and repeat refill limits.",
         "<b>Scenario:</b> Doctor prescribes a penicillin-derivative antibiotic. Pharmacist Priya selects patient file. System flashes an alert: <i>'Documented Penicillin Allergy'</i>, prompting a call to the doctor to switch antibiotics."),

        ("3.7 Statutory Controlled Drugs Register (/controlled-drugs)",
         "Maintains digital Form 20B/21B statutory registers for Schedule H, H1, and X medications. Tracks attending doctor registration, patient address, and quantity dispensed.",
         "<b>Scenario:</b> A state Drug Inspector visits for an audit. Pharmacist Priya clicks <i>'Print Statutory Register'</i>; a government-compliant report for Schedule H1 dispensing prints in seconds."),

        ("3.8 Customer Credit / Udhaar Directory (/customers)",
         "Maintains patient phone directories, credit limits, chronic illness tags, and outstanding Udhaar balances.",
         "<b>Scenario:</b> Trusted customer Mr. Murthy purchases monthly diabetes supplies on credit. The cashier selects 'Udhaar / Credit'. Murthy's balance updates to ₹850 with zero cash tendered."),

        ("3.9 Ledgers & Payment Recovery (/ledger)",
         "Double-entry ledger capturing customer debt settlements and vendor disbursements.",
         "<b>Scenario:</b> Mr. Murthy visits three days later to pay ₹850 in cash. Cashier records payment in Udhaar Ledger; debt balance resets to ₹0 and cash drawer balance increments."),

        ("3.10 Statutory Reports & GST Analytics (/reports)",
         "Real-time sales turnover, gross profit margins, and HSN Chapter 30 tax breakdown (0%, 5%, 12%, 18%) exportable to Excel/CSV for chartered accountants and GSTR-1/3B filing.",
         "<b>Scenario:</b> At month-end, Store Owner exports the GST summary spreadsheet showing taxable sales and IGST/CGST/SGST totals for hassle-free tax filing."),

        ("3.11 Immutable Security Audit Trail (/audit-logs)",
         "Forensic activity log recording every login, bill modification, stock write-off, and configuration update with immutable timestamps, staff usernames, and IP addresses.",
         "<b>Scenario:</b> If a bill is cancelled or an inventory count adjusted, the audit log immutably records who authorized the action, preventing internal shrinkage.")
    ]

    for title, desc, scenario in features:
        story.append(Paragraph(title, h2_style))
        story.append(Paragraph(desc, body_style))
        # Scenario box
        box_data = [[
            Paragraph(f"<b>Practical Real-World Example:</b><br/>{scenario}", callout_style)
        ]]
        t_box = Table(box_data, colWidths=[515])
        t_box.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#ecfdf5')),
            ('BORDER', (0, 0), (-1, -1), 0.5, colors.HexColor('#a7f3d0')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        story.append(t_box)
        story.append(Spacer(1, 4))

    # Page Break for Workflow
    story.append(PageBreak())

    # Section 4: End-to-End Daily Workflow
    story.append(Paragraph("4. Complete End-to-End Daily Pharmacy Workflow", h1_style))
    story.append(Paragraph(
        "Here is how the four roles interact and coordinate data seamlessly across a typical store operating day:",
        body_style
    ))

    workflow_steps = [
        ("Phase 1: Morning Store Opening (08:30 AM)", [
            "<b>Billing Cashier:</b> Signs in to counter terminal. Clicks <i>'Open Cash Drawer (F10)'</i>, counts physical change float (e.g. ₹2,000), and records opening balance.",
            "<b>Branch Manager:</b> Signs in, reviews the <i>Expiry Tracking</i> dashboard to ensure no batch has entered the critical ≤30 days bucket overnight, and inspects today's pending inward shipments."
        ]),
        ("Phase 2: Distributor Stock Inward & GRN (10:30 AM)", [
            "<b>Wholesale Delivery:</b> Pharma distributor van arrives with medicine cartons.",
            "<b>Branch Manager:</b> Opens <i>Purchases & GRN</i>, inputs supplier invoice, verifies physical batch numbers, manufacturing dates, and purchase rates against cartons.",
            "<b>Automatic Stock Injection:</b> Clicking <i>'Post GRN'</i> immediately updates catalog quantities and adds batches to live FEFO rotation."
        ]),
        ("Phase 3: Customer Retail Dispensing & Clinical Check (01:30 PM)", [
            "<b>Customer Arrival:</b> Patient presents a doctor's prescription for a Schedule H antibiotic and cardiac medication.",
            "<b>Registered Pharmacist:</b> Opens <i>Prescriptions (Rx)</i>, confirms the doctor's state medical council registration number, verifies dosage, and checks for allergy conflicts.",
            "<b>Fast POS Billing:</b> Cashier scans barcodes; system automatically allocates the earliest-expiring batch, applies price ceilings, and bills the order.",
            "<b>QR E-Invoice:</b> Customer scans the screen QR code and downloads the official GST tax invoice PDF on their phone. Schedule H medication is automatically logged into the <i>Statutory Register</i>."
        ]),
        ("Phase 4: Customer Udhaar Recovery (05:00 PM)", [
            "<b>Credit Settlement:</b> A regular patient arrives to clear their outstanding credit balance.",
            "<b>Cashier:</b> Opens <i>Customer Udhaar</i>, selects customer name, clicks <i>'Collect Payment'</i>, and inputs cash received. Balance drops to ₹0.00 and drawer cash updates."
        ]),
        ("Phase 5: Evening Shift Close & Owner Oversight (09:30 PM)", [
            "<b>Cashier Shift Close:</b> Cashier counts drawer notes and coins, enters closing balance in <i>Cash Register</i>, and signs off. Zero variance confirmed.",
            "<b>Manager Reconciliation:</b> Branch Manager inspects daybook summary, verifies cash vs digital sales, and archives daily transactions.",
            "<b>Store Owner Audit:</b> Store Owner logs in remotely from home or laptop, reviews overall store turnover, inspects GST liability tables, and verifies security audit logs."
        ])
    ]

    for phase_title, steps in workflow_steps:
        story.append(Paragraph(phase_title, h2_style))
        for s in steps:
            story.append(Paragraph(f"• {s}", bullet_style))
        story.append(Spacer(1, 4))

    # Section 5: Security & Architecture
    story.append(Paragraph("5. Reliability, Security & Architecture Guarantees", h1_style))
    guarantees = [
        "<b>Deterministic Precision:</b> All financial totals, GST distributions, and discounts are calculated using fixed-point Decimal arithmetic to eliminate round-off discrepancies.",
        "<b>Zero AI in Runtime:</b> Clinical schedules and DPCO pricing controls are hard-coded to government regulatory rules rather than probabilistic models.",
        "<b>Offline Resilient:</b> Terminal queues billing transactions in local IndexedDB during network outages and auto-synchronizes when connectivity restores.",
        "<b>Cross-Device Responsive:</b> Optimized layouts across Mobile Phones (compact swipe pills), Tablets, and Desktop POS workstations."
    ]
    for g in guarantees:
        story.append(Paragraph(f"✓ {g}", bullet_style))

    # Build document
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF successfully generated at: {filename}")

if __name__ == "__main__":
    out_path = r"C:\PharmacyProject_EP\Shree_Vinayaka_Medicals_Platform_Guide.pdf"
    build_pdf(out_path)

