import io
import socket
from decimal import Decimal
from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required
from app.services.pos_service import POSService, CashRegisterService
from app.repositories.sales_repository import SalesInvoiceRepository
from app.models.sales import SalesInvoice
from app.models.organization import Setting
from app.utils.decorators import get_current_user, permission_required
from app.utils.errors import ValidationError

pos_bp = Blueprint("pos", __name__)

@pos_bp.route("/network-host", methods=["GET"])
def get_network_host():
    """Returns local LAN IP for customer QR code generation so phones can scan & connect."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('8.8.8.8', 1))
        ip = s.getsockname()[0]
    except Exception:
        ip = "127.0.0.1"
    finally:
        s.close()
    return jsonify({"lan_ip": ip, "default_port": 5173}), 200

@pos_bp.route("/checkout", methods=["POST"])
@jwt_required()
@permission_required("pos:bill:create")
def checkout():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = data.get("branch_id") or user.branch_id
    invoice = POSService.checkout(user.organization_id, branch_id, data, user=user)
    return jsonify({"invoice": invoice}), 201

@pos_bp.route("/invoices", methods=["GET"])
@jwt_required()
@permission_required("pos:read")
def list_invoices():
    user = get_current_user()
    branch_id = request.args.get("branch_id") or user.branch_id
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 50))
    query = request.args.get("query", "").strip()
    payment_mode = request.args.get("payment_mode")
    status = request.args.get("status")

    repo = SalesInvoiceRepository(organization_id=user.organization_id, branch_id=branch_id)
    items, total = repo.list_invoices(
        page=page,
        per_page=per_page,
        query=query,
        payment_mode=payment_mode,
        status=status,
    )
    return jsonify({
        "items": [inv.to_dict(include_items=False) for inv in items],
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": (total + per_page - 1) // per_page if per_page else 1,
    }), 200

@pos_bp.route("/invoices/<invoice_id>", methods=["GET"])
@jwt_required()
@permission_required("pos:read")
def get_invoice(invoice_id):
    user = get_current_user()
    repo = SalesInvoiceRepository(organization_id=user.organization_id)
    inv = repo.get_by_id_or_404(invoice_id)
    return jsonify({"invoice": inv.to_dict(include_items=True)}), 200

# --- Public Invoice View & PDF Download (Scan QR Code) ---

@pos_bp.route("/public/invoices/<invoice_id>", methods=["GET"])
def get_public_invoice(invoice_id):
    inv = SalesInvoice.query.filter_by(id=invoice_id).first()
    if not inv:
        return jsonify({"error": {"code": "NOT_FOUND", "message": "Invoice not found"}}), 404

    settings = {}
    if inv.organization_id:
        store_settings = Setting.query.filter_by(organization_id=inv.organization_id).all()
        settings = {s.key: s.value for s in store_settings}

    data = inv.to_dict(include_items=True)
    data["store"] = settings
    return jsonify({"invoice": data}), 200

@pos_bp.route("/public/invoices/<invoice_id>/pdf", methods=["GET"])
def download_public_invoice_pdf(invoice_id):
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib import colors

    inv = SalesInvoice.query.filter_by(id=invoice_id).first()
    if not inv:
        return jsonify({"error": {"code": "NOT_FOUND", "message": "Invoice not found"}}), 404

    settings = {}
    if inv.organization_id:
        store_settings = Setting.query.filter_by(organization_id=inv.organization_id).all()
        settings = {s.key: s.value for s in store_settings}

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    story = []

    store_name = settings.get("store_name", "Shree Vinayaka Medicals & General Store")
    store_addr = settings.get("store_address", "Main Road, Mandya, Karnataka - 571401")
    store_phone = settings.get("store_phone", "9876543210")
    store_gstin = settings.get("store_gstin", "29ABCDE1234F1Z5")
    store_dl = f"20B-{settings.get('store_dl_20b', 'KA-1234')} / 21B-{settings.get('store_dl_21b', 'KA-5678')}"

    title_style = ParagraphStyle(
        "StoreTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=19,
        alignment=1,
        textColor=colors.HexColor("#065f46")
    )
    center_sub = ParagraphStyle(
        "SubHeader",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        alignment=1,
        textColor=colors.HexColor("#334155")
    )

    story.append(Paragraph(store_name, title_style))
    story.append(Paragraph(f"{store_addr} | Phone: {store_phone}", center_sub))
    story.append(Paragraph(f"GSTIN: {store_gstin} | Drug Lic: {store_dl}", center_sub))
    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#059669"), spaceBefore=2, spaceAfter=8))

    inv_date_str = inv.invoice_date.strftime("%d-%m-%Y %H:%M") if inv.invoice_date else ""
    meta_data = [
        [
            Paragraph(f"<b>Invoice No:</b> {inv.invoice_number}<br/><b>Date:</b> {inv_date_str}", styles["Normal"]),
            Paragraph(f"<b>Customer:</b> {inv.customer_name}<br/><b>Phone:</b> {inv.customer_phone or 'Walk-in'}", styles["Normal"]),
            Paragraph(f"<b>Payment Mode:</b> {inv.payment_mode.upper()}<br/><b>Doctor:</b> {inv.doctor_name or 'N/A'}", styles["Normal"])
        ]
    ]
    meta_table = Table(meta_data, colWidths=[180, 180, 160])
    meta_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('TEXTCOLOR', (0,0), (-1,-1), colors.HexColor("#1e293b")),
        ('FONTSIZE', (0,0), (-1,-1), 8.5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 8))

    item_rows = [
        ["#", "Item Description", "Batch", "Expiry", "Qty", "MRP (Rs)", "Amount (Rs)"]
    ]
    for idx, it in enumerate(inv.items, 1):
        item_rows.append([
            str(idx),
            it.product_name,
            it.batch_number or "—",
            str(it.expiry_date) if it.expiry_date else "—",
            str(it.quantity),
            f"{it.unit_price:.2f}",
            f"{it.total_amount:.2f}"
        ])

    items_table = Table(item_rows, colWidths=[25, 200, 65, 65, 45, 60, 65])
    items_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#047857")),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 8),
        ('ALIGN', (0, 0), (0, -1), 'CENTER'),
        ('ALIGN', (4, 0), (-1, -1), 'RIGHT'),
        ('FONTSIZE', (0, 1), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.append(items_table)
    story.append(Spacer(1, 8))

    totals_data = [
        ["Subtotal:", f"Rs. {inv.subtotal:.2f}"],
        ["Discount:", f"- Rs. {inv.discount_amount:.2f}"],
        ["GST / Taxes:", f"Rs. {inv.total_tax:.2f}"],
        ["GRAND TOTAL:", f"Rs. {inv.total_amount:.2f}"]
    ]
    totals_table = Table(totals_data, colWidths=[420, 105])
    totals_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
        ('FONTNAME', (0, 3), (-1, 3), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8.5),
        ('FONTSIZE', (0, 3), (-1, 3), 10.5),
        ('TEXTCOLOR', (0, 3), (-1, 3), colors.HexColor("#065f46")),
        ('LINEABOVE', (0, 3), (-1, 3), 1, colors.HexColor("#047857")),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
    ]))
    story.append(totals_table)
    story.append(Spacer(1, 16))

    footer_style = ParagraphStyle(
        "FooterNote",
        parent=styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=7.5,
        leading=10,
        alignment=1,
        textColor=colors.HexColor("#64748b")
    )
    story.append(Paragraph("This is an official computer-generated tax invoice issued under Rule 65 of Drugs and Cosmetics Rules 1945.", footer_style))
    story.append(Paragraph("Thank you for visiting Shree Vinayaka Medicals & General Store!", footer_style))

    doc.build(story)
    buffer.seek(0)
    return send_file(
        buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"{inv.invoice_number}.pdf"
    )

@pos_bp.route("/invoices/<invoice_id>/return", methods=["POST"])
@jwt_required()
@permission_required("pos:return")
def process_return(invoice_id):
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = user.branch_id
    credit_note = POSService.process_return(invoice_id, user.organization_id, branch_id, data, user=user)
    return jsonify({"credit_note": credit_note}), 201

# --- Hold / Resume Bills ---

@pos_bp.route("/hold", methods=["POST"])
@jwt_required()
@permission_required("pos:bill:void")
def hold_bill():
    user = get_current_user()
    data = request.get_json() or {}
    branch_id = user.branch_id
    held = POSService.hold_bill(user.organization_id, branch_id, data, user=user)
    return jsonify({"held_invoice": held}), 201

@pos_bp.route("/held", methods=["GET"])
@jwt_required()
@permission_required("pos:read")
def list_held_bills():
    user = get_current_user()
    branch_id = user.branch_id
    held_bills = POSService.list_held_bills(user.organization_id, branch_id)
    return jsonify({"held_invoices": held_bills}), 200

@pos_bp.route("/held/<invoice_id>", methods=["DELETE"])
@jwt_required()
@permission_required("pos:bill:void")
def delete_held_bill(invoice_id):
    user = get_current_user()
    POSService.delete_held_bill(invoice_id, user.organization_id)
    return jsonify({"message": "Held bill discarded."}), 200

# --- Cash Register Session (Shift Reconciliation) ---

@pos_bp.route("/cash-register/current", methods=["GET"])
@jwt_required()
def get_current_cash_register():
    user = get_current_user()
    session = CashRegisterService.get_active_session(user.organization_id, user.branch_id, user)
    return jsonify({"session": session}), 200

@pos_bp.route("/cash-register/open", methods=["POST"])
@jwt_required()
def open_cash_register():
    user = get_current_user()
    data = request.get_json() or {}
    opening_val = data.get("opening_balance", "0.00")
    try:
        opening_balance = Decimal(str(opening_val))
    except Exception:
        raise ValidationError("Invalid opening_balance amount.")

    session = CashRegisterService.open_session(
        org_id=user.organization_id,
        branch_id=user.branch_id,
        user=user,
        opening_balance=opening_balance,
        notes=data.get("notes"),
    )
    return jsonify({"session": session}), 201

@pos_bp.route("/cash-register/close", methods=["POST"])
@jwt_required()
def close_cash_register():
    user = get_current_user()
    data = request.get_json() or {}
    session_id = data.get("session_id")
    if not session_id:
        active = CashRegisterService.get_active_session(user.organization_id, user.branch_id, user)
        if not active:
            raise ValidationError("No active session found to close.")
        session_id = active["id"]

    closing_val = data.get("closing_balance")
    if closing_val is None:
        raise ValidationError("closing_balance is required (physical cash count).")
    try:
        closing_balance = Decimal(str(closing_val))
    except Exception:
        raise ValidationError("Invalid closing_balance amount.")

    closed = CashRegisterService.close_session(
        session_id=session_id,
        org_id=user.organization_id,
        user=user,
        closing_balance=closing_balance,
        notes=data.get("notes"),
    )
    return jsonify({"session": closed}), 200


@pos_bp.route("/invoices/<invoice_id>/email", methods=["POST"])
@jwt_required()
@permission_required("pos:read")
def email_invoice_receipt(invoice_id):
    """Send digital GST receipt to a customer email via Resend."""
    from app.models.organization import Organization
    from app.services.email_service import send_invoice_email

    user = get_current_user()
    inv = SalesInvoice.query.filter_by(id=invoice_id, organization_id=user.organization_id).first()
    if not inv:
        raise NotFoundError("Invoice not found.")

    data = request.get_json() or {}
    to_email = data.get("email", "")
    invoice_url = data.get("invoice_url")
    org = Organization.query.filter_by(id=user.organization_id).first()
    org_name = org.name if org else "Shree Vinayaka Medicals & General Store"

    email_id = send_invoice_email(inv, to_email=to_email, org_name=org_name, invoice_url=invoice_url)
    return jsonify({
        "message": f"Digital receipt sent to {to_email.strip()}",
        "email_id": email_id,
        "to": to_email.strip(),
    }), 200
