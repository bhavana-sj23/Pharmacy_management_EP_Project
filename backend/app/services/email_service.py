"""
Email Service using Resend (https://resend.com) for sending digital GST receipts.
"""
import html
import os
import re
import logging
from typing import Optional

import resend

from app.utils.errors import ValidationError

logger = logging.getLogger(__name__)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _build_invoice_html(invoice, org_name: str, invoice_url: Optional[str] = None) -> str:
    inv_no = html.escape(str(invoice.invoice_number or ""))
    cust_name = html.escape(str(invoice.customer_name or "Walk-in Customer"))
    inv_date = invoice.invoice_date.strftime("%d %b %Y, %I:%M %p") if invoice.invoice_date else ""
    store = html.escape(org_name)

    rows_html = []
    for item in invoice.items or []:
        name = html.escape(str(item.product_name or "Medicine"))
        qty = int(item.quantity or 0)
        rate = html.escape(str(item.unit_price or "0.00"))
        gst = html.escape(str(item.gst_rate or "0.00"))
        total = html.escape(str(item.total_amount or "0.00"))
        rows_html.append(
            f"<tr>"
            f"<td style='padding:8px 6px;border-bottom:1px solid #e2e8f0;'>{name}</td>"
            f"<td style='padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:center;'>{qty}</td>"
            f"<td style='padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:right;'>&#8377;{rate}</td>"
            f"<td style='padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:right;'>{gst}%</td>"
            f"<td style='padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;'>&#8377;{total}</td>"
            f"</tr>"
        )

    cta_html = ""
    if invoice_url:
        safe_url = html.escape(invoice_url, quote=True)
        cta_html = (
            f"<div style='margin-top:20px;text-align:center;'>"
            f"<a href='{safe_url}' style='display:inline-block;padding:10px 20px;background:#059669;"
            f"color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;'>"
            f"View / Download Digital E-Bill</a>"
            f"</div>"
        )

    return f"""
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#047857;color:#ffffff;padding:20px 24px;">
        <h2 style="margin:0;font-size:18px;">{store}</h2>
        <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">Digital Tax Invoice &bull; Receipt #{inv_no}</p>
      </div>
      <div style="padding:20px 24px;background:#ffffff;">
        <p style="margin:0 0 12px;font-size:14px;">Hello <strong>{cust_name}</strong>,</p>
        <p style="margin:0 0 16px;font-size:13px;color:#475569;">
          Thank you for your visit{f' on {inv_date}' if inv_date else ''}. Here is your itemized pharmacy receipt:
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#f8fafc;color:#475569;text-align:left;">
              <th style="padding:8px 6px;border-bottom:1px solid #cbd5e1;">Item</th>
              <th style="padding:8px 6px;border-bottom:1px solid #cbd5e1;text-align:center;">Qty</th>
              <th style="padding:8px 6px;border-bottom:1px solid #cbd5e1;text-align:right;">Rate</th>
              <th style="padding:8px 6px;border-bottom:1px solid #cbd5e1;text-align:right;">GST</th>
              <th style="padding:8px 6px;border-bottom:1px solid #cbd5e1;text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            {''.join(rows_html)}
          </tbody>
        </table>
        <div style="margin-top:16px;padding:12px 14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;text-align:right;">
          <span style="font-size:13px;color:#166534;">Total Paid: </span>
          <strong style="font-size:18px;color:#065f46;">&#8377;{html.escape(str(invoice.total_amount or '0.00'))}</strong>
        </div>
        {cta_html}
        <p style="margin:20px 0 0;font-size:11px;color:#64748b;text-align:center;">
          Complies with Drugs &amp; Cosmetics Rules 1945 &bull; GST Ready
        </p>
      </div>
    </div>
    """


def send_invoice_email(invoice, to_email: str, org_name: str, invoice_url: Optional[str] = None) -> str:
    """Send a digital GST receipt email via Resend and return the Resend email ID."""
    recipient = (to_email or "").strip()
    if not recipient or not _EMAIL_RE.match(recipient):
        raise ValidationError("Please enter a valid customer email address.")

    api_key = os.environ.get("RESEND_API_KEY", "").strip()
    if not api_key:
        raise ValidationError("RESEND_API_KEY is not configured on the server.")

    from_email = os.environ.get(
        "RESEND_FROM_EMAIL",
        "Shree Vinayaka Medicals <onboarding@resend.dev>",
    ).strip()

    resend.api_key = api_key
    html_body = _build_invoice_html(invoice, org_name=org_name, invoice_url=invoice_url)

    params: resend.Emails.SendParams = {
        "from": from_email,
        "to": [recipient],
        "subject": f"Receipt #{invoice.invoice_number} — {org_name}",
        "html": html_body,
    }
    options: resend.Emails.SendOptions = {
        "idempotency_key": f"invoice-{invoice.id}-{recipient.lower()}",
    }

    try:
        response = resend.Emails.send(params, options)
        email_id = response.get("id") if isinstance(response, dict) else getattr(response, "id", "")
        logger.info("Sent invoice %s email via Resend: id=%s", invoice.invoice_number, email_id)
        return str(email_id or "")
    except Exception as exc:
        logger.error("Resend email send failed for invoice %s: %s", invoice.invoice_number, exc)
        raise ValidationError(f"Email could not be sent: {exc}")
