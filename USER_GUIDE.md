# Shree Vinayaka Medicals & General Store
## Complete Platform User Guide & Feature Manual

Welcome to the operating manual for **Shree Vinayaka Medicals & General Store**, a production-grade, multi-branch-ready pharmacy and general store management platform designed specifically for Indian medical stores complying with Indian pharmacy regulations (Drugs & Cosmetics Rules 1945, DPCO price control, and GST).

---

## 1. Quickstart: How to Run the Platform

The platform is designed to run locally using two simple commands without complex Docker or Redis requirements.

### Prerequisites
- **Python 3.11+** installed with virtual environment at `backend/venv`
- **Node.js 18+** with `npm` installed

### Starting the Servers

#### Terminal 1: Backend API (Flask)
```powershell
cd C:\PharmacyProject_EP
$env:PYTHONPATH="backend"
.\backend\venv\Scripts\python.exe backend/run.py
```
> The API server starts on **`http://localhost:5000`**.  
> Health check endpoint: `http://localhost:5000/health`.

#### Terminal 2: Frontend Web Application (React + Vite)
```powershell
cd C:\PharmacyProject_EP\frontend
npm run dev
```
> The web interface opens on **`http://localhost:5173`**.

---

## 2. How the Platform Works (Under the Hood)

The platform is engineered around three foundational pillars: **Zero Data Leaks**, **Automated Compliance**, and **Sub-30-Second Counter Billing**.

```
[ Frontend: React + TS + Tailwind ]
               │
               ▼  (JWT Authenticated JSON Requests)
[ Flask API: Blueprints & RBAC Guards ]
               │
               ▼  (Strict Business Logic: DPCO, FEFO, Taxes)
[ Business Services: POS, Inventory, Purchases ]
               │
               ▼  (Multi-Tenant Scoping: Org + Branch + Soft-Delete)
[ Base Repository Layer ]
               │
               ▼  (PAISE Precision: Numeric(12,2), No Floats)
[ PostgreSQL / SQLite Database ]
```

### A. The End-to-End Medicine & Inventory Lifecycle
1. **Catalog Definition**:
   - Products are categorized either as **Pharmaceutical Medicines** (carrying generic salt, schedule H/H1/X, and HSN code) or **General Store Goods** (soaps, cotton, sanitizers without mandatory batch/expiry requirements).
2. **Inward Wholesale Goods Receipt (GRN)**:
   - When a shipment arrives from a pharma distributor (e.g., MedPlus), a Goods Receipt Note is entered with supplier invoice details.
   - For every line item, the operator records the **Batch Number**, **MFG Date**, **Expiry Date**, **Purchase Rate (PTR)**, and **Printed MRP**.
   - Upon clicking **"Post to Stock"**, the system creates active `Batch` records and writes an immutable `StockMovement` entry (`type="purchase"`, positive delta).
3. **Automated FEFO (First-Expiry-First-Out) Auto-Allocation**:
   - When a cashier scans a barcode or types a medicine name at the counter, the billing engine automatically runs a FEFO query (`expiry_date ASC NULLS LAST`).
   - The batch closest to expiration is automatically chosen for dispatch so older stock is cleared first, dramatically cutting dead-stock losses.
4. **Strict Price Control (DPCO Compliance)**:
   - Under the Drug Price Control Order (DPCO), medical stores cannot sell medicines above printed MRP.
   - When a bill is submitted, the backend validates:
     $$\text{Selling Price} \le \text{Batch MRP}$$
   - If an operator accidentally or intentionally inputs a rate higher than MRP, the backend rejects the transaction with an HTTP 422 error.
5. **Statutory Controlled Drug Verification**:
   - When medicines under **Schedule H, H1, or X** are placed in the cart, the system alerts the operator and makes the **Attending Doctor Name** mandatory before allowing checkout.
6. **Atomic Stock Deduction & Immutable Movement Ledger**:
   - Each completed invoice deducts quantity directly from the specific batch and creates a signed `StockMovement` row (`type="sale"`, negative delta) capturing the exact before/after stock and cashier ID.
   - No floating-point math is ever used: all monetary values are calculated in `Decimal` and rounded cleanly to nearest paise/rupees.

### B. Shift Cash Reconciliation (Preventing Till Theft)
- At the start of a shift, the cashier opens the cash drawer (**F10**) and enters the starting cash float (e.g., ₹500 in change).
- Every cash sale made throughout the day automatically increments the shift's `cash_sales` tally in real time.
- At shift close, the cashier physically counts the drawer notes and coins and inputs the counted total.
- The system automatically calculates:
  $$\text{Expected Closing Balance} = \text{Opening Float} + \text{Cash Sales} + \text{Cash In} - \text{Cash Out}$$
  $$\text{Discrepancy} = \text{Actual Counted Cash} - \text{Expected Closing Balance}$$
- Any discrepancy is permanently captured in the audit log for store owner review.

### C. Multi-Branch Isolation & Security
- Every counter transaction, inventory query, and user operation is partitioned by `organization_id` and `branch_id`.
- The `BaseRepository` automatically injects tenant and branch filters on every database query, ensuring counter cashiers cannot accidentally see or modify stock from another branch.

---

## 3. Roles, Permissions & Access Control

The platform implements strict Role-Based Access Control (RBAC) reflecting the operational hierarchy of Indian pharmacies. Every user account belongs to a specific role with distinct permissions.

### Quick Login Demo Accounts

| Role | Username | Password | Operational Purpose |
|---|---|---|---|
| **Store Owner** | `owner` | `Owner@123` | **Full Administrative Access**: All branches, staff creation, store settings (GSTIN/DL), audits, financial reports, inventory, and POS override. |
| **Branch Manager** | `manager` | `Manager@123` | **Branch Operations**: Staff oversight, stock adjustments, purchase orders, held bill voids, and shift reconciliations. |
| **Registered Pharmacist** | `pharmacist` | `Pharma@123` | **Dispensing & Compliance**: Schedule H/H1/X dispensing verification, doctor prescription reviews, drug interaction checks, sales returns. |
| **Billing Cashier** | `cashier` | `Cashier@123` | **Counter Billing**: Fast POS billing, barcode scanning, cash/UPI/card collection, receipt printing. |
| **Inventory Clerk / Stock Manager** | `stock_manager` | `Stock@123` | **Stock Management**: Inward GRN receipt, batch tracking, distributor delivery verification, stocktake counts. |
| **Store Accountant** | `accountant` | `Account@123` | **Financials & GST**: Customer Udhaar ledgers, supplier payables, daybook reconciliation, GST summaries. |
| **Compliance Auditor** | `auditor` | `Audit@123` | **Read-Only Audit**: Inspection of Schedule registers, immutable system audit logs, and tax filings. |

---

## 4. Features Breakdown & How Each Works

### Feature 1: Smart POS Counter Billing (`/pos`)
Designed to complete a retail counter bill in under **30 seconds**.
- **Keyboard-Driven Workflow**:
  - `F2`: Instantly focus search bar / barcode scanner from anywhere on the screen.
  - `F4`: Open checkout payment tender dialog.
  - `F8`: Put the current active cart on hold (e.g., if a customer steps out to an ATM).
  - `F9`: View and resume held bills.
  - `F10`: Open or close the cash drawer shift.
  - `Esc`: Clear the active cart or dismiss modals.
- **FEFO (First-Expiry-First-Out) Auto-Allocation**:
  - When an item is scanned or selected, the billing engine automatically selects the **earliest expiring in-stock batch** (`expiry_date ASC NULLS LAST`).
  - Cashiers can also manually override and choose an alternate batch from a dropdown if requested.
- **Price Control Enforcement (DPCO Compliance)**:
  - The system strictly enforces that a product cannot be billed above its printed batch MRP. Any attempt to input a higher rate is rejected with an HTTP 422 validation error.
- **Controlled Drugs Statutory Notice**:
  - If a medicine in the cart is categorized under **Schedule H, H1, or X**, the interface displays an alert badge and mandates entering the **Attending Doctor Name** before checkout is permitted.
- **Multi-Tender Payments**:
  - Supports **Cash** (with quick-tender buttons for ₹100, ₹200, ₹500, ₹2000 and auto change-return calculation).
  - Supports **UPI** (ready for instant QR scanning).
  - Supports **Card** and **Udhaar / Customer Credit** (requires phone number).
  - Supports **Split Payments** (e.g., paying ₹200 in Cash and ₹300 via UPI).
- **Thermal & Standard Print Layout**:
  - Formats bills in standard 80mm thermal receipt format containing store name, address, GSTIN, DL numbers (20B/21B), invoice number, itemized batch, expiry, HSN, and GST split.

---

### Feature 2: Inventory & Catalog Management (`/inventory`)
Unified catalog handling both medicine items and general store merchandise.
- **Dual-Category Support**:
  - **Medicines**: Require batch numbers, expiry dates, schedules (H, H1, X or OTC), and generic salt composition.
  - **General Store Merchandise** (Bandages, Cotton, Soaps, Sanitizers): No mandatory batch or expiry dates required; standard GST rates apply.
- **Live Search & Filter**:
  - Search across product name, generic INN name, composition, manufacturer, or barcode.
  - One-click filter between **All Items**, **Medicines**, and **General Goods**.
- **Low-Stock Alerting**:
  - Items whose consolidated on-hand stock falls below their configured `reorder_level` automatically receive amber warning badges.
- **Add Product Slide-In**:
  - Add new medicines or general items with custom HSN codes, GST rates (0%, 5%, 12%, 18%, 28%), dosage forms (Tablets, Syrups, Injections), and packaging units.

---

### Feature 3: Expiry Tracking & Batch Management (`/batches`)
Eliminates dead stock and avoids dispensing expired drugs.
- **4 Interactive Expiry Buckets**:
  1. **Expired Stock**: Batches whose expiry date has passed. Blocked from counter billing; queued for return to supplier.
  2. **Expiring in <= 30 Days**: Near-expiry bucket requiring priority FEFO clearance or distributor return.
  3. **Expiring in 31–60 Days**: Short-term monitoring bucket.
  4. **Expiring in 61–90 Days**: Healthy short-term shelf life.
- **Physical Stock Adjustments**:
  - Direct counter stock adjustment modal (`+` or `-` units) with a mandatory audit reason (e.g., "Damaged vial", "Physical stock count match").
  - Every adjustment writes an immutable `StockMovement` entry and updates the system audit log.

---

### Feature 4: Suppliers & Wholesale Purchasing (`/suppliers` & `/purchases`)
Manages relationships with pharmaceutical distributors and inward stock arrival.
- **Distributor Directory (`/suppliers`)**:
  - Track distributor names, internal codes, contact persons, phone, email, GSTIN, and wholesale Drug License numbers.
  - Configure payment terms (credit days, e.g. 30 days) and credit limits.
  - Real-time tracking of `outstanding_balance` owed to each supplier.
- **Goods Receipt Notes (GRN) Inward Entry (`/purchases`)**:
  - When a medicine shipment arrives from a distributor, record the GRN with the supplier's tax invoice number and receipt date.
  - Multi-line item entry: Product, Batch Number, Manufacturing Date, Expiry Date, Received Qty, Bonus/Free Qty (e.g. 10+1 scheme), Purchase Rate, Printed MRP, and GST%.
  - **One-Click Post to Stock**: Clicking "Post to Stock" atomically creates the `Batch` records, writes positive `StockMovement` entries, updates the product's latest purchase rate, and credits the supplier's balance.

---

### Feature 5: Cash Register Shift Reconciliation
Prevents till theft and reconciles expected cash vs actual cash at the end of each shift.
- **Starting a Shift**: Cashier or manager clicks **Open Cash Drawer (F10)**, declares the starting float (e.g., ₹500 in small change), and begins billing.
- **During Shift**: Counter cash sales automatically increment the shift's `cash_sales` tally in real time. UPI, Card, and Credit sales are tracked in parallel.
- **Closing a Shift**: At shift end, the operator enters the physical counted cash.
  - The system computes:  
    $$\text{Expected Cash} = \text{Opening Float} + \text{Cash Sales} + \text{Cash In} - \text{Cash Out}$$
  - Any variance is permanently recorded as `discrepancy` in the audit log for owner review.

---

### Feature 6: Sales Returns & Credit Notes
- Customers returning unused medicines (with doctor prescription change) can be refunded via **Sales Return**.
- Cashier enters the original invoice number (e.g., `INV-MAIN-2526-0001`).
- The system reverses the items back into their original batches, updates the `StockMovement` ledger (`type="return"`), marks the original invoice as returned, and generates a Credit Note (`CN-INV-...`).

---

### Feature 7: Store Settings & Branding (`/settings`)
Configures statutory and branding information printed across all invoices:
- **Store Name**: Shree Vinayaka Medicals & General Store
- **Store Address & Phone**: Configurable for invoice header.
- **Tax & Drug Licenses**:
  - GSTIN (15-character GST identification)
  - Form 20B License Number (Allopathic medicines retail)
  - Form 21B License Number (Specified Schedule C/C1 drugs)
  - Invoice Prefix (`INV-`)

---

### Feature 8: Immutable Audit Trail (`/audit-logs`)
- Records every critical action taken on the platform:
  - User logins & failed attempts
  - Product additions & price edits
  - Counter billings & invoice totals
  - Physical stock adjustments & reasons
  - Cash register opening and closing discrepancies
- Captures User ID, full name, IP address, timestamp, and JSON before/after value diffs.

---

### Feature 9: Patient Directory & Customer Udhaar Ledgers (`/customers`)
Manages patient medical history and neighborhood credit accounts:
- **Patient Health Profiles**:
  - Store patient name, mobile number, full address, and documented drug allergies (e.g., "Sulfa, Penicillin, Aspirin").
  - Chronic condition tags (e.g., "Hypertension, Type 2 Diabetes") for recurring refill reminders.
- **Customer Credit (Udhaar) System**:
  - Configure personalized credit limits (default ₹5,000.00).
  - Outstanding balances increase automatically when a sale is tendered as `credit`.
  - **Repayment Collection**: Cashier can accept partial or full settlements via Cash, UPI, or Card, with instant balance deduction and customer ledger recording.
- **Immutable Customer Ledger History**:
  - Complete chronological drawer showing every credit sale invoice, repayment receipt, timestamp, and running balance.
- **Doctor Registry**:
  - Directory of attending doctors with State Medical Council registration numbers, qualifications (MBBS, MD), and clinic/hospital affiliations.

---

### Feature 10: Prescriptions & Drug Allergy Safety Checker (`/prescriptions`)
- **Prescription Logging**:
  - Upload doctor prescription records linked to registered patients and prescribing doctors.
  - Record diagnosis, validity period, and repeatable refill count.
- **Clinical Allergy Safety Engine**:
  - Live verification button checks prescribed drugs against the patient's documented allergies.
  - Automatically flags **CRITICAL** warnings if an active drug composition or generic formula matches the patient's allergy profile (e.g., warning if Paracetamol is prescribed to an acetaminophen-allergic patient).
- **Refill Tracking**:
  - Tracks total allowed refills vs refills used, preventing unauthorized repeat dispensing of prescription-only drugs.

---

### Feature 11: Controlled Drugs Statutory Register (`/controlled-drugs`)
Enforces statutory compliance with Drugs & Cosmetics Rules 1945 for Schedule H, H1 & X medicines:
- **Automated Capture on POS Checkout**:
  - Any sale involving a Schedule H, H1, or X medication automatically inserts a statutory register record.
  - Requires patient name, contact, attending doctor name, and council registration number.
- **Statutory Audit Register**:
  - Schedule filter: All, Schedule H, Schedule H1, Schedule X.
  - Date range filters with one-click reset.
  - Displays Date/Time, Schedule Type, Patient Details, Prescribing Doctor & Council Reg Number, Medicine Dispensed, Batch Number, and Quantity.
- **Inspection-Ready Printable Format**:
  - One-click "Print Statutory Register" button formats the log into a clean inspection register ready for Drug Inspector audits.

---

### Feature 12: Inter-Branch Stock Transfers (`/transfers`)
Enables inventory balancing across multiple retail outlets:
- **Transfer Pipeline**:
  - `Draft`: Transfer initiated, batch and quantities staged.
  - `In-Transit`: Dispatched by source branch; stock immediately deducted from source batch.
  - `Received`: Destination branch confirms arrival; medicines restocked into destination inventory with batch numbers preserved.
- **Cross-Branch FEFO**:
  - Batches selected at source maintain their original manufacturing date, expiry date, purchase rate, and MRP when transferred.

---

### Feature 13: Financial Analytics, HSN GST Reports & Store Backup (`/reports`)
Provides financial intelligence and tax filing assistance:
- **KPI Metrics Dashboard**:
  - Gross Sales Revenue (₹)
  - Gross Profit (₹) & Margin %
  - Total Tax Collected (CGST + SGST)
  - Cost of Goods Sold (COGS) based on batch acquisition rate
  - Total Counter Discounts Given (₹)
- **Interactive Visualizations (Recharts)**:
  - Payment tender distribution pie chart (Cash vs UPI vs Card vs Udhaar)
  - Fast-moving products bar chart (volume and sales revenue)
- **Statutory GST Tax Summary**:
  - HSN-wise tax breakdown compliant with Form GSTR-1 Table 12 & GSTR-3B.
  - Displays HSN Code, GST Rate (%), Units Sold, Taxable Value, CGST, SGST, IGST, and Total Invoice Value.
- **One-Click Exports**:
  - **Export Sales CSV**: Downloadable CSV register of all counter bills with customer, doctor, tax, and discount details.
  - **Store Backup (Owner Only)**: Complete JSON backup containing all products, batches, customer ledgers, and sales invoices.

---

### Feature 14: Financial Daybook & Cash Register (`/ledger`)
- **Active Shift Status**: Live view of current cash register session, opening float, cash sales, and expected physical cash in the drawer.
- **Shift Handover & Reconciliation**: Operator enters counted cash to compute and log any discrepancy.
- **Outstanding Credit Monitor**: Real-time list of all neighborhood customers with unpaid Udhaar debt and total store exposure.

---

## 5. Daily Operational Workflows

### Workflow A: Morning Shift Opening
1. Cashier logs in at `http://localhost:5173/login`.
2. Press **F10** (or click "Open Cash Drawer").
3. Verify opening cash float (e.g., ₹500) and click **Start New Counter Shift**.
4. The terminal is now ready for billing.

### Workflow B: Fast 30-Second Counter Billing
1. Press **F2** to focus the search bar.
2. Scan the medicine barcode with a barcode scanner (or type `Dolo 650` and press Enter).
3. The item is added to the cart; the earliest expiring batch is selected automatically.
4. If a customer wants 3 strips, change quantity to `3`.
5. Press **F4** to open payment.
6. If the customer hands ₹200 cash, click `₹200` to see change return.
7. Click **Confirm Bill & Print** (or hit Enter).
8. The thermal receipt prints; press Esc or click "Next Bill" for the next customer.

### Workflow C: Inward Stock Arrival (Receiving a Distributor Order)
1. Navigate to **Purchases & GRN** (`/purchases`).
2. Click **New GRN Inward Entry**.
3. Select the distributor (e.g., `MedPlus Distributors`) and enter their invoice number.
4. Add line items: select the medicine, enter the batch number printed on the box, expiry date, received quantity, purchase rate, and printed MRP.
5. Click **Save & Confirm GRN**.
6. Review the summary and click **Post to Stock**.
7. The batches are immediately active in the catalog and available for POS billing.

### Workflow D: End of Day / Shift Close
1. Press **F10** (or click "Shift Open").
2. Physically count notes and coins in the cash drawer.
3. Enter the total counted amount in **Actual Counted Cash in Till**.
4. Click **End Shift & Reconcile Discrepancy**.
5. The session closes, reconciling counter collections.

---

## 6. Keyboard Shortcut Cheat-Sheet

| Key | Action |
|---|---|
| **`F2`** | Focus Product / Barcode Search Input |
| **`F4`** | Open Checkout Payment Modal |
| **`F8`** | Place Current Cart on Hold |
| **`F9`** | Open Held Bills Directory |
| **`F10`** | Open / Close Cash Register Shift Dialog |
| **`Esc`** | Dismiss Open Modal / Clear Active Cart |
| **`Ctrl + P`** | Trigger Browser Print Dialog for Active Receipt |

---

## 7. Architecture & Compliance Notes

- **Multi-Branch Ready**: Central catalog with branch-scoped batches and inventory.
- **No Floats**: Every monetary calculation is evaluated using `Decimal` / integer paise precision to eliminate rounding errors.
- **Statutory Notice**: Complies with Drugs & Cosmetics Rules 1945 by enforcing doctor details on Schedule H/H1/X items.
- **Zero AI in Core Build**: In accordance with project instructions, all AI features are deferred to a later module; core billing and inventory are 100% deterministic and standalone.
