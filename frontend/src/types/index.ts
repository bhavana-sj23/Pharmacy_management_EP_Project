export interface Permission {
  id: string;
  code: string;
  name: string;
  module: string;
  description?: string;
}

export interface Role {
  id: string;
  name: string;
  display_name: string;
  description?: string;
  is_system_role: boolean;
  permissions?: Permission[];
}

export interface User {
  id: string;
  username: string;
  email: string;
  phone?: string;
  full_name: string;
  organization_id: string;
  branch_id?: string;
  is_active: boolean;
  role: Role;
  permissions: string[];
}

export interface Branch {
  id: string;
  organization_id: string;
  name: string;
  code: string;
  address_line?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  dl_number?: string;
  gstin?: string;
  is_headquarters: boolean;
  is_active: boolean;
  version: number;
}

export interface Organization {
  id: string;
  name: string;
  legal_name?: string;
  gstin?: string;
  dl_number_20b?: string;
  dl_number_21b?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  currency: string;
  is_active: boolean;
  version: number;
}

export interface AuditLogItem {
  id: string;
  organization_id: string;
  branch_id?: string;
  user_id?: string;
  user_name?: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  ip_address?: string;
  user_agent?: string;
  details?: string;
  created_at: string;
  old_values?: Record<string, unknown>;
  new_values?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

// --- Phase 2: Catalog & Inventory Types ---

export interface Category {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description?: string;
  is_medicine: boolean;
  is_active: boolean;
}

export interface ProductBarcode {
  id: string;
  product_id: string;
  barcode: string;
  label?: string;
}

export interface Batch {
  id: string;
  organization_id: string;
  branch_id?: string;
  product_id: string;
  supplier_id?: string;
  batch_number: string;
  mfg_date?: string;
  expiry_date?: string;
  mrp: string;
  ptr?: string;
  pts?: string;
  purchase_rate?: string;
  quantity: number;
  quantity_received: number;
  quantity_reserved: number;
  available_qty: number;
  barcode?: string;
  location?: string;
  is_blocked: boolean;
  is_expired: boolean;
  days_to_expiry?: number;
}

export interface ProductStockSummary {
  total_qty: number;
  available_qty: number;
  near_expiry_qty: number;
  expired_qty: number;
  batches: Batch[];
}

export interface Product {
  id: string;
  organization_id: string;
  category_id?: string;
  name: string;
  generic_name?: string;
  composition?: string;
  strength?: string;
  form?: string;
  manufacturer?: string;
  barcode?: string;
  is_medicine: boolean;
  is_controlled: boolean;
  schedule?: string;
  hsn_code?: string;
  gst_rate: string;
  includes_gst: boolean;
  mrp?: string;
  ptr?: string;
  pts?: string;
  purchase_rate?: string;
  reorder_level: number;
  unit: string;
  is_active: boolean;
  requires_prescription: boolean;
  category?: Category;
  barcodes?: ProductBarcode[];
  stock?: ProductStockSummary;
  current_stock?: number;
}

export interface ExpiryBucket {
  count: number;
  batches: Batch[];
}

export interface ExpirySummary {
  expired: ExpiryBucket;
  expiring_30: ExpiryBucket;
  expiring_60: ExpiryBucket;
  expiring_90: ExpiryBucket;
}

export interface Supplier {
  id: string;
  organization_id: string;
  name: string;
  code?: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstin?: string;
  dl_number?: string;
  pan_number?: string;
  credit_days: number;
  credit_limit?: string;
  outstanding_balance: string;
  avg_delivery_days?: string;
  rejection_rate_pct: string;
  is_active: boolean;
}

export interface PurchaseOrderItem {
  id?: string;
  purchase_order_id?: string;
  product_id: string;
  quantity_ordered: number;
  quantity_received?: number;
  unit_rate: string;
  free_quantity: number;
  discount_pct: string;
  gst_rate: string;
  amount: string;
}

export interface PurchaseOrder {
  id: string;
  organization_id: string;
  branch_id?: string;
  po_number: string;
  supplier_id?: string;
  user_id?: string;
  order_date: string;
  expected_delivery_date?: string;
  status: "draft" | "confirmed" | "partial" | "received" | "cancelled";
  subtotal: string;
  gst_amount: string;
  total_amount: string;
  notes?: string;
  items?: PurchaseOrderItem[];
}

export interface GRNItem {
  id?: string;
  grn_id?: string;
  product_id: string;
  batch_id?: string;
  batch_number: string;
  mfg_date?: string;
  expiry_date?: string;
  quantity_received: number;
  free_quantity: number;
  unit_rate: string;
  mrp: string;
  discount_pct: string;
  gst_rate: string;
  amount: string;
}

export interface GRN {
  id: string;
  organization_id: string;
  branch_id?: string;
  grn_number: string;
  purchase_order_id?: string;
  supplier_id?: string;
  user_id?: string;
  receipt_date: string;
  invoice_number?: string;
  invoice_date?: string;
  subtotal: string;
  gst_amount: string;
  discount_amount: string;
  total_amount: string;
  status: "draft" | "confirmed" | "posted";
  notes?: string;
  items?: GRNItem[];
}

// --- Phase 3: Sales, POS & Cash Register ---

export interface SalesInvoiceItem {
  id?: string;
  invoice_id?: string;
  product_id: string;
  batch_id?: string;
  product_name: string;
  batch_number?: string;
  expiry_date?: string;
  quantity: number;
  free_quantity?: number;
  unit: string;
  unit_price: string;
  mrp: string;
  purchase_rate?: string;
  discount_pct?: string;
  discount_amount?: string;
  taxable_amount: string;
  hsn_code?: string;
  gst_rate: string;
  cgst_rate?: string;
  cgst_amount?: string;
  sgst_rate?: string;
  sgst_amount?: string;
  igst_rate?: string;
  igst_amount?: string;
  total_amount: string;
}

export interface PaymentItem {
  id?: string;
  invoice_id?: string;
  payment_mode: string;
  amount: string;
  reference_number?: string;
  notes?: string;
  created_at?: string;
}

export interface SalesInvoice {
  id: string;
  organization_id: string;
  branch_id?: string;
  invoice_number: string;
  user_id?: string;
  customer_id?: string;
  customer_name: string;
  customer_phone?: string;
  doctor_id?: string;
  doctor_name?: string;
  invoice_date: string;
  subtotal: string;
  discount_amount: string;
  discount_pct: string;
  taxable_amount: string;
  cgst_amount: string;
  sgst_amount: string;
  igst_amount: string;
  total_tax: string;
  rounding_adjustment: string;
  total_amount: string;
  payment_mode: string;
  payment_status: string;
  paid_amount: string;
  balance_amount: string;
  status: "completed" | "held" | "cancelled" | "returned";
  is_return: boolean;
  original_invoice_id?: string;
  notes?: string;
  cash_register_session_id?: string;
  items?: SalesInvoiceItem[];
  payments?: PaymentItem[];
}

export interface CashRegisterSession {
  id: string;
  organization_id: string;
  branch_id?: string;
  user_id?: string;
  opened_at: string;
  closed_at?: string;
  opening_balance: string;
  closing_balance?: string;
  expected_closing_balance?: string;
  cash_sales: string;
  upi_sales: string;
  card_sales: string;
  credit_sales: string;
  cash_in: string;
  cash_out: string;
  discrepancy: string;
  status: "open" | "closed";
  notes?: string;
}

// --- Phase 4 & 5 & 7: Customers, Prescriptions, Compliance, Reports, Transfers ---

export interface CustomerLedgerEntry {
  id: string;
  organization_id: string;
  branch_id?: string;
  customer_id: string;
  invoice_id?: string;
  entry_type: "credit_sale" | "payment" | "adjustment";
  amount: string;
  balance_after: string;
  payment_mode?: string;
  reference_number?: string;
  notes?: string;
  created_at: string;
}

export interface Customer {
  id: string;
  organization_id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  pincode?: string;
  allergies?: string;
  chronic_conditions?: string;
  notes?: string;
  primary_doctor_id?: string;
  credit_limit: string;
  current_balance: string;
  loyalty_points: number;
  is_active: boolean;
  recent_ledger?: CustomerLedgerEntry[];
}

export interface Doctor {
  id: string;
  organization_id: string;
  name: string;
  reg_number?: string;
  qualification?: string;
  specialization?: string;
  hospital_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  is_active: boolean;
}

export interface PrescriptionItem {
  id: string;
  prescription_id: string;
  product_id?: string;
  medicine_name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
}

export interface Prescription {
  id: string;
  organization_id: string;
  branch_id?: string;
  rx_number: string;
  customer_id: string;
  customer_name?: string;
  customer_phone?: string;
  doctor_id?: string;
  doctor_name?: string;
  doctor_reg?: string;
  rx_date: string;
  validity_date?: string;
  diagnosis?: string;
  attachment_url?: string;
  is_repeatable: boolean;
  total_refills: number;
  refills_used: number;
  is_active: boolean;
  notes?: string;
  items?: PrescriptionItem[];
}

export interface SafetyWarning {
  product_id: string;
  product_name: string;
  severity: "CRITICAL" | "MODERATE" | "LOW";
  allergy_detected: string;
  message: string;
}

export interface ControlledDrugRegisterEntry {
  id: string;
  organization_id: string;
  branch_id?: string;
  schedule_type: "H" | "H1" | "X";
  invoice_id?: string;
  product_id: string;
  batch_id?: string;
  pharmacist_user_id?: string;
  patient_name: string;
  patient_phone?: string;
  patient_address?: string;
  doctor_name: string;
  doctor_reg_number?: string;
  doctor_address?: string;
  rx_number?: string;
  rx_date?: string;
  medicine_name: string;
  batch_number?: string;
  quantity: number;
  dispensed_at: string;
  notes?: string;
}

export interface SalesAnalytics {
  from_date: string;
  to_date: string;
  invoice_count: number;
  total_sales: string;
  total_tax: string;
  total_discount: string;
  total_cogs: string;
  gross_profit: string;
  margin_pct: string;
  payment_modes: {
    cash: string;
    upi: string;
    card: string;
    credit: string;
    split: string;
  };
}

export interface HsnGstSummaryItem {
  hsn_code: string;
  gst_rate: string;
  total_qty: number;
  total_taxable: string;
  total_cgst: string;
  total_sgst: string;
  total_igst: string;
  total_tax: string;
  total_value: string;
}

export interface TopMover {
  product_name: string;
  total_sold: number;
  total_revenue: string;
}

export interface StockTransferItem {
  id: string;
  transfer_id: string;
  product_id: string;
  product_name?: string;
  source_batch_id: string;
  batch_number: string;
  expiry_date?: string;
  mrp: string;
  purchase_rate: string;
  quantity_dispatched: number;
  quantity_received: number;
}

export interface StockTransfer {
  id: string;
  organization_id: string;
  source_branch_id: string;
  source_branch_name?: string;
  destination_branch_id: string;
  destination_branch_name?: string;
  transfer_number: string;
  status: "draft" | "in_transit" | "received" | "cancelled";
  dispatched_at?: string;
  received_at?: string;
  notes?: string;
  items?: StockTransferItem[];
}

// ---------------------------------------------------------------------------
// AI Analytics Types
// ---------------------------------------------------------------------------

export interface DemandAlert {
  product_id: string;
  product_name: string;
  current_stock: number;
  daily_velocity: number;
  days_left: number;
  recommended_order_qty: number;
  supplier_id?: string;
  supplier_name: string;
  urgency: 'CRITICAL' | 'WARNING';
  risk_label: string;
}

export interface ExpiryRisk {
  batch_id: string;
  batch_number: string;
  product_id: string;
  product_name: string;
  current_batch_stock: number;
  days_to_expiry: number;
  expiry_date: string;
  daily_velocity: number;
  projected_unsold_units: number;
  estimated_loss_amount: number;
  recommended_action: string;
  risk_label: string;
}

export interface SeasonalSurgeItem {
  product_id: string;
  product_name: string;
  current_stock: number;
  baseline_velocity: number;
  seasonal_velocity: number;
  surge_pct: number;
  pre_season_order_qty: number;
  supplier_id?: string;
  supplier_name: string;
  target_season: 'monsoon' | 'winter';
}

export interface RebalanceRecommendation {
  source_branch_id: string;
  source_branch_name: string;
  destination_branch_id: string;
  destination_branch_name: string;
  batch_id: string;
  batch_number: string;
  expiry_date: string;
  days_to_expiry: number;
  product_id: string;
  product_name: string;
  donor_stock: number;
  donor_unsold_units: number;
  receiver_stock: number;
  receiver_velocity: number;
  receiver_days_left: number;
  recommended_transfer_qty: number;
  estimated_savings: number;
  risk_label: string;
}

export interface ChatAction {
  label: string;
  path: string;
}

export interface ChatResponse {
  reply: string;
  actions: ChatAction[];
  follow_up?: string;
  powered_by: string;
}

export interface ScanDocumentResponse {
  document_type: 'prescription' | 'bill';
  extracted: Record<string, any>;
  matched_count: number;
}

export interface SupplierRecommendation {
  supplier_id: string;
  supplier_name: string;
  supplier_code?: string;
  credit_days: number;
  rejection_rate_pct: number;
  grn_count: number;
  distinct_products_count: number;
  total_spend: number;
  avg_lead_days: number | null;
  lead_source: 'observed_grn' | 'supplier_profile' | 'untracked';
  avg_discount_pct: number;
  free_scheme_pct: number;
  avg_margin_pct: number;
  last_grn_date: string | null;
  has_supplied_product: boolean;
  avg_net_cost: number | null;
  min_net_cost: number | null;
  latest_net_cost: number | null;
  ai_score: number;
  badges: string[];
  reason: string;
}

export interface SupplierRecommendationsResponse {
  product: {
    id: string;
    name: string;
    generic_name?: string;
    mrp: number;
    purchase_rate: number;
    gst_rate: number;
  } | null;
  recommendations: SupplierRecommendation[];
  best_overall: SupplierRecommendation | null;
  lowest_cost_supplier: SupplierRecommendation | null;
  fastest_delivery_supplier: SupplierRecommendation | null;
  total_grns_analyzed: number;
  ai_summary: string;
}

export interface DeadStockItem {
  product_id: string;
  product_name: string;
  generic_name?: string;
  classification: 'dead_stock' | 'slow_mover';
  current_stock: number;
  batch_count: number;
  units_sold: number;
  last_sold_date: string | null;
  days_since_last_sale: number | null;
  earliest_expiry: string | null;
  days_to_expiry: number | null;
  stock_value: string;
  mrp_value: string;
  recommended_action: string;
}

export interface DeadStockReport {
  lookback_days: number;
  slow_threshold_units: number;
  summary: {
    dead_stock_count: number;
    slow_mover_count: number;
    dead_stock_value: string;
    slow_mover_value: string;
    total_tied_up_capital: string;
  };
  items: DeadStockItem[];
}
