"""
POS Billing Service: Counter checkout, FEFO auto-allocation, price control (DPCO <= MRP),
GST calculation (CGST/SGST/IGST), stock deduction, hold/resume, returns, and cash register shifts.
All monetary calculations use Decimal and Numeric(12, 2) paise precision. Never floats.
"""
from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, date, timezone
from typing import Dict, Any, List, Optional, Tuple

from app.models.base import db, generate_uuid, utc_now
from app.models.sales import SalesInvoice, SalesInvoiceItem, Payment, CashRegisterSession
from app.models.inventory import Product
from app.models.batch import Batch, StockMovement
from app.repositories.sales_repository import SalesInvoiceRepository, CashRegisterRepository
from app.repositories.inventory_repository import ProductRepository, BatchRepository
from app.services.audit_service import AuditService
from app.utils.errors import NotFoundError, ValidationError, ConflictError


class POSService:
    @classmethod
    def checkout(
        cls,
        org_id: str,
        branch_id: Optional[str],
        data: Dict[str, Any],
        user=None,
    ) -> Dict[str, Any]:
        """
        Process a POS counter checkout:
        1. Validate cart items and price control (selling price <= MRP).
        2. Auto-allocate batches using FEFO if not explicitly selected.
        3. Check stock availability.
        4. Calculate item discounts and CGST/SGST/IGST.
        5. Deduct on-hand batch stock and write immutable StockMovement.
        6. Record payments (single mode or split).
        7. Update active cash register shift session.
        """
        raw_items = data.get("items", [])
        if not raw_items:
            raise ValidationError("Cart is empty. At least one item is required for checkout.")

        sales_repo = SalesInvoiceRepository(organization_id=org_id, branch_id=branch_id)
        batch_repo = BatchRepository(organization_id=org_id, branch_id=branch_id)
        prod_repo = ProductRepository(organization_id=org_id, branch_id=branch_id)
        cash_repo = CashRegisterRepository(organization_id=org_id, branch_id=branch_id)

        active_register = cash_repo.get_active_session(user_id=user.id if user else None)

        invoice_number = sales_repo.generate_invoice_number(branch_id=branch_id)

        customer_name = (data.get("customer_name") or "Walk-in Customer").strip()
        customer_phone = (data.get("customer_phone") or "").strip() or None
        doctor_name = (data.get("doctor_name") or "").strip() or None

        total_subtotal = Decimal("0.00")
        total_taxable = Decimal("0.00")
        total_cgst = Decimal("0.00")
        total_sgst = Decimal("0.00")
        total_igst = Decimal("0.00")
        total_discount_items = Decimal("0.00")

        invoice = SalesInvoice(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id,
            invoice_number=invoice_number,
            user_id=user.id if user else None,
            customer_name=customer_name,
            customer_phone=customer_phone,
            doctor_name=doctor_name,
            invoice_date=utc_now(),
            status="completed",
            payment_mode=data.get("payment_mode", "cash").lower(),
            cash_register_session_id=active_register.id if active_register else None,
            notes=data.get("notes"),
        )
        db.session.add(invoice)
        db.session.flush()

        # Process each cart item
        for item_data in raw_items:
            product_id = item_data.get("product_id")
            if not product_id:
                raise ValidationError("product_id is required for every cart item.")

            product = prod_repo.get_by_id_or_404(product_id)
            req_qty = int(item_data.get("quantity", 1))
            if req_qty <= 0:
                raise ValidationError(f"Quantity for {product.name} must be greater than zero.")

            # Batch selection: use provided batch_id or auto-pick earliest expiring batch via FEFO
            batch = None
            if item_data.get("batch_id"):
                batch = batch_repo.get_by_id(item_data["batch_id"])
                if not batch or batch.product_id != product.id:
                    raise ValidationError(f"Invalid batch selected for product '{product.name}'.")
            else:
                # FEFO auto-allocation
                fefo_batches = batch_repo.get_fefo_batches(product.id)
                if not fefo_batches:
                    raise ValidationError(f"No in-stock, non-expired batch available for '{product.name}'.")
                batch = fefo_batches[0]

            # Verify stock
            if batch.quantity < req_qty:
                raise ValidationError(
                    f"Insufficient stock for '{product.name}' in batch '{batch.batch_number}'. "
                    f"Available: {batch.quantity}, Requested: {req_qty}."
                )

            # Price control: selling rate cannot exceed printed MRP
            mrp = batch.mrp
            if item_data.get("unit_price"):
                unit_price = Decimal(str(item_data["unit_price"]))
            else:
                unit_price = mrp

            if unit_price > mrp:
                raise ValidationError(
                    f"Price control violation for '{product.name}': Selling price (₹{unit_price}) "
                    f"cannot exceed printed MRP (₹{mrp})."
                )

            item_discount_pct = Decimal(str(item_data.get("discount_pct", "0.00")))
            gross_line = (unit_price * req_qty).quantize(Decimal("0.01"))
            item_discount_amt = (gross_line * item_discount_pct / Decimal("100.00")).quantize(Decimal("0.01"))
            net_line = gross_line - item_discount_amt

            gst_rate = product.gst_rate
            # Standard pharma retail in India: MRP is inclusive of GST
            if product.includes_gst and gst_rate > Decimal("0.00"):
                taxable_line = (net_line / (Decimal("1.00") + (gst_rate / Decimal("100.00")))).quantize(Decimal("0.01"))
                tax_line = net_line - taxable_line
            else:
                taxable_line = net_line
                tax_line = (taxable_line * gst_rate / Decimal("100.00")).quantize(Decimal("0.01"))

            # Intra-state GST: 50% CGST + 50% SGST
            cgst_rate = (gst_rate / Decimal("2.00")).quantize(Decimal("0.01"))
            sgst_rate = (gst_rate / Decimal("2.00")).quantize(Decimal("0.01"))
            cgst_amt = (tax_line / Decimal("2.00")).quantize(Decimal("0.01"))
            sgst_amt = (tax_line - cgst_amt).quantize(Decimal("0.01"))
            igst_amt = Decimal("0.00")

            line_total = taxable_line + cgst_amt + sgst_amt

            total_subtotal += gross_line
            total_discount_items += item_discount_amt
            total_taxable += taxable_line
            total_cgst += cgst_amt
            total_sgst += sgst_amt
            total_igst += igst_amt

            # Create line item
            invoice_item = SalesInvoiceItem(
                id=generate_uuid(),
                invoice_id=invoice.id,
                product_id=product.id,
                batch_id=batch.id,
                product_name=product.name,
                batch_number=batch.batch_number,
                expiry_date=batch.expiry_date,
                quantity=req_qty,
                free_quantity=int(item_data.get("free_quantity", 0)),
                unit=product.unit,
                unit_price=unit_price,
                mrp=mrp,
                purchase_rate=batch.purchase_rate,
                discount_pct=item_discount_pct,
                discount_amount=item_discount_amt,
                taxable_amount=taxable_line,
                hsn_code=product.hsn_code,
                gst_rate=gst_rate,
                cgst_rate=cgst_rate,
                cgst_amount=cgst_amt,
                sgst_rate=sgst_rate,
                sgst_amount=sgst_amt,
                igst_rate=Decimal("0.00"),
                igst_amount=Decimal("0.00"),
                total_amount=line_total,
            )
            db.session.add(invoice_item)

            # Deduct on-hand stock from batch
            qty_before = batch.quantity
            batch.quantity -= req_qty
            batch.version += 1

            # Immutable StockMovement ledger
            movement = StockMovement(
                id=generate_uuid(),
                organization_id=org_id,
                branch_id=branch_id,
                product_id=product.id,
                batch_id=batch.id,
                user_id=user.id if user else None,
                movement_type="sale",
                quantity_delta=-req_qty,
                quantity_before=qty_before,
                quantity_after=batch.quantity,
                reference_type="sale",
                reference_id=invoice.id,
                reason=f"POS Sale Invoice #{invoice.invoice_number}",
                unit_cost=batch.purchase_rate,
            )
            db.session.add(movement)

            # Statutory Controlled Drug Register (Schedule H, H1 & X)
            if product.schedule and product.schedule.upper() in ["H", "H1", "X"]:
                from app.models.customer_rx import ControlledDrugRegister
                controlled_entry = ControlledDrugRegister(
                    id=generate_uuid(),
                    organization_id=org_id,
                    branch_id=branch_id,
                    schedule_type=product.schedule.upper(),
                    invoice_id=invoice.id,
                    product_id=product.id,
                    batch_id=batch.id,
                    pharmacist_user_id=user.id if user else None,
                    patient_name=customer_name,
                    patient_phone=customer_phone,
                    doctor_name=doctor_name or "Consulting Doctor",
                    medicine_name=product.name,
                    batch_number=batch.batch_number,
                    quantity=req_qty,
                    dispensed_at=utc_now(),
                    notes=f"POS Sale Invoice #{invoice.invoice_number}",
                )
                db.session.add(controlled_entry)

        # Invoice-level discounts & Rounding
        overall_discount = Decimal(str(data.get("discount_amount", "0.00")))
        calculated_total = (total_taxable + total_cgst + total_sgst + total_igst - overall_discount).quantize(Decimal("0.01"))

        # Round to nearest integer rupee for cash/retail convenience
        rounded_total = calculated_total.quantize(Decimal("1.00"), rounding=ROUND_HALF_UP)
        rounding_adjustment = rounded_total - calculated_total

        invoice.subtotal = total_subtotal
        invoice.discount_amount = total_discount_items + overall_discount
        invoice.taxable_amount = total_taxable
        invoice.cgst_amount = total_cgst
        invoice.sgst_amount = total_sgst
        invoice.igst_amount = total_igst
        invoice.total_tax = total_cgst + total_sgst + total_igst
        invoice.rounding_adjustment = rounding_adjustment
        invoice.total_amount = rounded_total

        # Process payment record(s)
        payments_data = data.get("payments")
        if payments_data and isinstance(payments_data, list):
            # Split payment
            paid_sum = Decimal("0.00")
            for p in payments_data:
                p_amt = Decimal(str(p.get("amount", "0.00")))
                p_mode = p.get("payment_mode", "cash").lower()
                paid_sum += p_amt
                pay = Payment(
                    id=generate_uuid(),
                    invoice_id=invoice.id,
                    payment_mode=p_mode,
                    amount=p_amt,
                    reference_number=p.get("reference_number"),
                    notes=p.get("notes"),
                )
                db.session.add(pay)

                # Update active cash register if session open
                if active_register:
                    if p_mode == "cash":
                        active_register.cash_sales += p_amt
                    elif p_mode == "upi":
                        active_register.upi_sales += p_amt
                    elif p_mode == "card":
                        active_register.card_sales += p_amt
                    elif p_mode == "credit":
                        active_register.credit_sales += p_amt

            invoice.paid_amount = paid_sum
            invoice.balance_amount = max(Decimal("0.00"), rounded_total - paid_sum)
            invoice.payment_mode = "split"
        else:
            # Single payment
            mode = invoice.payment_mode
            pay = Payment(
                id=generate_uuid(),
                invoice_id=invoice.id,
                payment_mode=mode,
                amount=rounded_total,
                reference_number=data.get("payment_reference"),
                notes=data.get("payment_notes"),
            )
            db.session.add(pay)
            invoice.paid_amount = rounded_total
            invoice.balance_amount = Decimal("0.00")

            if active_register:
                if mode == "cash":
                    active_register.cash_sales += rounded_total
                elif mode == "upi":
                    active_register.upi_sales += rounded_total
                elif mode == "card":
                    active_register.card_sales += rounded_total
                elif mode == "credit":
                    active_register.credit_sales += rounded_total

            # Update customer ledger if credit / udhaar
            if mode == "credit" and customer_phone:
                from app.models.customer_rx import Customer, CustomerLedger
                cust = Customer.query.filter_by(organization_id=org_id, phone=customer_phone, deleted_at=None).first()
                if cust:
                    cust.current_balance += rounded_total
                    cust_ledger = CustomerLedger(
                        id=generate_uuid(),
                        organization_id=org_id,
                        branch_id=branch_id,
                        customer_id=cust.id,
                        invoice_id=invoice.id,
                        user_id=user.id if user else None,
                        entry_type="credit_sale",
                        amount=rounded_total,
                        balance_after=cust.current_balance,
                        payment_mode="credit",
                        notes=f"Credit sale on Invoice #{invoice.invoice_number}",
                    )
                    db.session.add(cust_ledger)

        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="pos:checkout",
                resource_type="sales_invoice",
                resource_id=invoice.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"invoice_number": invoice.invoice_number, "total": str(invoice.total_amount)},
                details=f"Billed Invoice #{invoice.invoice_number} for ₹{invoice.total_amount} ({invoice.payment_mode}).",
            )

        return invoice.to_dict()

    @classmethod
    def hold_bill(cls, org_id: str, branch_id: Optional[str], data: Dict[str, Any], user=None) -> Dict[str, Any]:
        """Save a pending cart bill to held state without deducting live stock."""
        raw_items = data.get("items", [])
        if not raw_items:
            raise ValidationError("Cannot hold an empty cart.")

        sales_repo = SalesInvoiceRepository(organization_id=org_id, branch_id=branch_id)
        invoice_number = sales_repo.generate_invoice_number(branch_id=branch_id)

        invoice = SalesInvoice(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id,
            invoice_number=f"HELD-{invoice_number}",
            user_id=user.id if user else None,
            customer_name=(data.get("customer_name") or "Held Bill").strip(),
            customer_phone=(data.get("customer_phone") or "").strip() or None,
            status="held",
            notes=data.get("notes"),
        )
        db.session.add(invoice)

        for item in raw_items:
            p = db.session.get(Product, item["product_id"])
            if not p:
                continue
            line = SalesInvoiceItem(
                id=generate_uuid(),
                invoice_id=invoice.id,
                product_id=p.id,
                batch_id=item.get("batch_id"),
                product_name=p.name,
                batch_number=item.get("batch_number", "HELD"),
                quantity=int(item.get("quantity", 1)),
                unit=p.unit,
                unit_price=Decimal(str(item.get("unit_price", p.mrp or "0.00"))),
                mrp=Decimal(str(p.mrp or "0.00")),
                taxable_amount=Decimal("0.00"),
                total_amount=Decimal(str(item.get("unit_price", p.mrp or "0.00"))) * int(item.get("quantity", 1)),
            )
            db.session.add(line)

        db.session.commit()
        return invoice.to_dict()

    @classmethod
    def list_held_bills(cls, org_id: str, branch_id: Optional[str] = None) -> List[Dict[str, Any]]:
        sales_repo = SalesInvoiceRepository(organization_id=org_id, branch_id=branch_id)
        held = sales_repo.get_held_invoices()
        return [h.to_dict(include_items=True) for h in held]

    @classmethod
    def delete_held_bill(cls, invoice_id: str, org_id: str) -> None:
        sales_repo = SalesInvoiceRepository(organization_id=org_id)
        inv = sales_repo.get_by_id_or_404(invoice_id)
        if inv.status != "held":
            raise ConflictError("Only held bills can be discarded.")
        db.session.delete(inv)
        db.session.commit()

    @classmethod
    def process_return(
        cls,
        invoice_id: str,
        org_id: str,
        branch_id: Optional[str],
        data: Dict[str, Any],
        user=None
    ) -> Dict[str, Any]:
        """
        Process a sales return / credit note:
        - Reverses stock back to respective Batch records.
        - Records positive StockMovement delta.
        - Generates a credit note SalesInvoice (is_return=True).
        """
        sales_repo = SalesInvoiceRepository(organization_id=org_id, branch_id=branch_id)
        orig_invoice = sales_repo.get_by_id_or_404(invoice_id)

        if orig_invoice.status == "returned":
            raise ConflictError("This invoice has already been fully returned.")

        return_number = f"CN-{orig_invoice.invoice_number}"
        return_items = data.get("items", []) # [{item_id, return_qty, reason}]

        if not return_items:
            # Return all items
            return_items = [
                {"item_id": item.id, "return_qty": item.quantity, "reason": "Full customer return"}
                for item in orig_invoice.items
            ]

        credit_invoice = SalesInvoice(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id or orig_invoice.branch_id,
            invoice_number=return_number,
            user_id=user.id if user else None,
            customer_name=orig_invoice.customer_name,
            customer_phone=orig_invoice.customer_phone,
            is_return=True,
            original_invoice_id=orig_invoice.id,
            status="completed",
            payment_mode=orig_invoice.payment_mode,
            notes=data.get("reason", "Customer return / Credit note"),
        )
        db.session.add(credit_invoice)
        db.session.flush()

        refund_total = Decimal("0.00")

        for r_spec in return_items:
            orig_item = next((it for it in orig_invoice.items if it.id == r_spec["item_id"]), None)
            if not orig_item:
                continue
            ret_qty = int(r_spec["return_qty"])
            if ret_qty <= 0 or ret_qty > orig_item.quantity:
                raise ValidationError(f"Invalid return quantity for {orig_item.product_name}.")

            line_refund = (orig_item.unit_price * ret_qty).quantize(Decimal("0.01"))
            refund_total += line_refund

            # Reverse stock in batch
            if orig_item.batch_id:
                batch = db.session.get(Batch, orig_item.batch_id)
                if batch:
                    q_before = batch.quantity
                    batch.quantity += ret_qty
                    batch.version += 1

                    mov = StockMovement(
                        id=generate_uuid(),
                        organization_id=org_id,
                        branch_id=branch_id or orig_invoice.branch_id,
                        product_id=orig_item.product_id,
                        batch_id=batch.id,
                        user_id=user.id if user else None,
                        movement_type="return",
                        quantity_delta=ret_qty,
                        quantity_before=q_before,
                        quantity_after=batch.quantity,
                        reference_type="return",
                        reference_id=credit_invoice.id,
                        reason=f"Sales Return on #{orig_invoice.invoice_number}",
                        unit_cost=batch.purchase_rate,
                    )
                    db.session.add(mov)

        credit_invoice.total_amount = refund_total
        credit_invoice.paid_amount = refund_total
        orig_invoice.status = "returned"
        db.session.commit()

        if user:
            AuditService.record_action(
                organization_id=org_id,
                branch_id=branch_id,
                action="pos:return",
                resource_type="sales_invoice",
                resource_id=credit_invoice.id,
                user_id=user.id,
                user_name=user.full_name,
                new_values={"credit_note": return_number, "refund": str(refund_total)},
                details=f"Processed Sales Return #{return_number} for ₹{refund_total}.",
            )

        return credit_invoice.to_dict()


class CashRegisterService:
    @classmethod
    def open_session(
        cls,
        org_id: str,
        branch_id: Optional[str],
        user,
        opening_balance: Decimal,
        notes: Optional[str] = None
    ) -> Dict[str, Any]:
        cash_repo = CashRegisterRepository(organization_id=org_id, branch_id=branch_id)
        active = cash_repo.get_active_session(user_id=user.id)
        if active:
            raise ConflictError(f"A cash register session is already open for this user since {active.opened_at}.")

        session = CashRegisterSession(
            id=generate_uuid(),
            organization_id=org_id,
            branch_id=branch_id,
            user_id=user.id,
            opened_at=utc_now(),
            opening_balance=opening_balance,
            status="open",
            notes=notes,
        )
        db.session.add(session)
        db.session.commit()

        AuditService.record_action(
            organization_id=org_id,
            branch_id=branch_id,
            action="cash_register:open",
            resource_type="cash_register_session",
            resource_id=session.id,
            user_id=user.id,
            user_name=user.full_name,
            new_values={"opening_balance": str(opening_balance)},
            details=f"Opened cash register session with ₹{opening_balance}.",
        )
        return session.to_dict()

    @classmethod
    def get_active_session(cls, org_id: str, branch_id: Optional[str], user) -> Optional[Dict[str, Any]]:
        cash_repo = CashRegisterRepository(organization_id=org_id, branch_id=branch_id)
        session = cash_repo.get_active_session(user_id=user.id if user else None)
        return session.to_dict() if session else None

    @classmethod
    def close_session(
        cls,
        session_id: str,
        org_id: str,
        user,
        closing_balance: Decimal,
        notes: Optional[str] = None
    ) -> Dict[str, Any]:
        cash_repo = CashRegisterRepository(organization_id=org_id)
        session = cash_repo.get_by_id_or_404(session_id)
        if session.status != "open":
            raise ConflictError("Session is already closed.")

        expected = session.opening_balance + session.cash_sales + session.cash_in - session.cash_out
        discrepancy = closing_balance - expected

        session.closed_at = utc_now()
        session.closing_balance = closing_balance
        session.expected_closing_balance = expected
        session.discrepancy = discrepancy
        session.status = "closed"
        if notes:
            session.notes = (session.notes or "") + f" | Close note: {notes}"

        session.version += 1
        db.session.commit()

        AuditService.record_action(
            organization_id=org_id,
            branch_id=session.branch_id,
            action="cash_register:close",
            resource_type="cash_register_session",
            resource_id=session.id,
            user_id=user.id,
            user_name=user.full_name,
            new_values={
                "actual_closing": str(closing_balance),
                "expected": str(expected),
                "discrepancy": str(discrepancy),
            },
            details=f"Closed cash register shift. Expected: ₹{expected}, Actual: ₹{closing_balance}, Diff: ₹{discrepancy}.",
        )
        return session.to_dict()
