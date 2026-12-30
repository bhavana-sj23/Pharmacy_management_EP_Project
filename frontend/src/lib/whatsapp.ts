export function normalizeWhatsAppPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export interface WhatsAppInvoiceItem {
  product_name?: string;
  quantity: number;
  total_amount: string | number;
}

function formatReadableDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatWhatsAppInvoiceMessage(params: {
  storeName?: string;
  invoiceNumber: string;
  invoiceDate?: string;
  customerName?: string;
  items?: WhatsAppInvoiceItem[];
  totalAmount: string | number;
  invoiceUrl?: string;
}): string {
  const store = params.storeName || 'AI-Powered Multi-Branch Pharmacy Management System';
  const lines: string[] = [
    `*${store}*`,
    `Receipt: *${params.invoiceNumber}*`,
  ];

  const formattedDate = formatReadableDate(params.invoiceDate);
  if (formattedDate) {
    lines.push(`Date: ${formattedDate}`);
  }
  if (params.customerName) {
    lines.push(`Customer: ${params.customerName}`);
  }

  if (params.items && params.items.length > 0) {
    lines.push('', '*Items:*');
    params.items.slice(0, 12).forEach((item) => {
      lines.push(`• ${item.product_name || 'Medicine'} x${item.quantity} — ₹${item.total_amount}`);
    });
    if (params.items.length > 12) {
      lines.push(`...and ${params.items.length - 12} more item(s)`);
    }
  }

  lines.push('', `*Total Paid: ₹${params.totalAmount}*`);

  if (params.invoiceUrl) {
    lines.push('', `View / Download E-Bill: ${params.invoiceUrl}`);
  }

  lines.push('', 'Thank you for choosing us! Wishing you good health.');
  return lines.join('\n');
}

export function formatWhatsAppRxReminderMessage(params: {
  storeName?: string;
  patientName?: string;
  rxNumber: string;
  medicines?: { medicine_name: string; dosage?: string; frequency?: string }[];
  validityDate?: string | null;
  refillsRemaining?: number;
}): string {
  const store = params.storeName || 'AI-Powered Multi-Branch Pharmacy Management System';
  const greeting = params.patientName ? `Hello ${params.patientName},` : 'Hello,';
  const lines: string[] = [
    greeting,
    `This is a friendly prescription refill reminder from *${store}*.`,
    `Rx No: *${params.rxNumber}*`,
  ];

  if (params.medicines && params.medicines.length > 0) {
    lines.push('', '*Prescribed Medicines:*');
    params.medicines.slice(0, 8).forEach((m) => {
      const details = [m.dosage, m.frequency].filter(Boolean).join(' • ');
      lines.push(`• ${m.medicine_name}${details ? ` (${details})` : ''}`);
    });
  }

  if (typeof params.refillsRemaining === 'number' && params.refillsRemaining > 0) {
    lines.push('', `Refills remaining: *${params.refillsRemaining}*`);
  }
  if (params.validityDate) {
    lines.push(`Valid until: ${params.validityDate}`);
  }

  lines.push('', 'Reply to this message if you would like us to prepare your refill for pickup.');
  return lines.join('\n');
}
