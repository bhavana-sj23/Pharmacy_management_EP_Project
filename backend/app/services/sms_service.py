"""
SMS Service using Fast2SMS (https://www.fast2sms.com) for digital pharmacy receipts.
"""
import logging
import os
import re
from typing import Any, Dict, Optional

import requests

from app.utils.errors import ValidationError

logger = logging.getLogger(__name__)

_FAST2SMS_URL = "https://www.fast2sms.com/dev/bulkV2"


def normalize_indian_mobile(phone: str) -> str:
    """Normalize a phone string to a 10-digit Indian mobile number."""
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 10:
        raise ValidationError("Please enter a valid 10-digit Indian mobile number.")
    return digits


def send_invoice_sms(
    invoice: Any,
    to_phone: str,
    org_name: str,
    invoice_url: Optional[str] = None,
) -> str:
    """Send a digital receipt SMS via Fast2SMS and return the request_id."""
    mobile = normalize_indian_mobile(to_phone)

    api_key = os.environ.get("FAST2SMS_API_KEY", "").strip()
    if not api_key:
        raise ValidationError("FAST2SMS_API_KEY is not configured in backend/.env.")

    route = os.environ.get("FAST2SMS_ROUTE", "q").strip() or "q"
    inv_no = str(getattr(invoice, "invoice_number", "") or "")
    total = str(getattr(invoice, "total_amount", "0.00") or "0.00")

    msg = f"{org_name}: Receipt #{inv_no}, Total Paid Rs.{total}."
    if invoice_url:
        msg += f" E-Bill: {invoice_url}"
    else:
        msg += " Thank you for visiting!"

    payload: Dict[str, Any] = {
        "route": route,
        "numbers": mobile,
        "flash": 0,
    }
    if route == "dlt":
        sender_id = os.environ.get("FAST2SMS_SENDER_ID", "").strip()
        template_id = os.environ.get("FAST2SMS_TEMPLATE_ID", "").strip()
        if sender_id:
            payload["sender_id"] = sender_id
        if template_id:
            payload["message"] = template_id
            payload["variables_values"] = f"{inv_no}|{total}"
        else:
            payload["message"] = msg
    else:
        payload["message"] = msg

    try:
        resp = requests.post(
            _FAST2SMS_URL,
            json=payload,
            headers={
                "authorization": api_key,
                "Content-Type": "application/json",
            },
            timeout=15,
        )
        data = resp.json()
    except Exception as exc:
        logger.error("Fast2SMS request failed for invoice %s: %s", inv_no, exc)
        raise ValidationError("Could not reach Fast2SMS service. Please try again.")

    if not resp.ok or not data.get("return"):
        err_msg = data.get("message")
        if isinstance(err_msg, list):
            err_msg = ", ".join(str(m) for m in err_msg)
        raise ValidationError(str(err_msg or "Fast2SMS rejected the SMS request."))

    req_id = str(data.get("request_id") or "")
    logger.info("Sent invoice %s SMS via Fast2SMS: request_id=%s", inv_no, req_id)
    return req_id
