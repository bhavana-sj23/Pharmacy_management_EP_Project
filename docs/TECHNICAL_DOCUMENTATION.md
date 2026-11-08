# Shree Vinayaka Medicals & General Store
## Comprehensive Technical Reference & System Architecture Documentation

---

## 1. Project Overview

### 1.1 Introduction
**Shree Vinayaka Medicals & General Store** is an enterprise-grade Pharmacy Management and Statutory Compliance Platform engineered for Indian retail and semi-wholesale pharmacies. It bridges high-velocity point-of-sale (POS) billing with strict compliance enforcement mandated under the **Drugs & Cosmetics Act 1940**, **Drugs & Cosmetics Rules 1945**, the **Drug Price Control Order (DPCO 2013)**, and the **Goods and Services Tax (GST) Act**.

In a traditional retail pharmacy, cashiers and pharmacists frequently face high customer turnaround pressure, manual error during fast dispensing, forgotten batch expiry dates resulting in dead inventory losses, non-compliant sales of restricted habit-forming drugs without prescriptions, and time-consuming manual ledger updates (*Udhaar* or customer credit). **Shree Vinayaka Medicals** automates these processes into a centralized, deterministic, real-time operating system.

### 1.2 System Purpose and Core Objectives
The primary purpose of the platform is to provide a multi-terminal, multi-branch pharmacy operating system that guarantees zero calculation errors, prevents illegal dispensing of prescription-only drugs, enforces First-Expiry-First-Out (FEFO) inventory rotation, and offers instant financial visibility.

Key Objectives:
1. **Accelerated POS Counter Billing:** Sub-second barcode/name search, hotkey-driven navigation (`F2`, `F9`, `F10`), held-cart queues, split payment methods, and instant thermal printing and dynamic UPI QR code generation.
2. **First-Expiry-First-Out (FEFO) Inventory Governance:** Automatic batch selection prioritizing earlier expiry dates, color-coded countdown indicators (Critical $\le 30$ days, Warning $\le 90$ days), and zero expired-drug dispensing.
3. **Statutory Healthcare Compliance:** Strict gating for Schedule H, H1, and X medicines requiring validated doctor registration numbers, prescription uploads/camera captures, and auto-generated digital statutory registers.
4. **Economic & Tax Compliance:** Enforcement of National Pharmaceutical Pricing Authority (NPPA) DPCO ceiling caps to prevent illegal overcharging, alongside split CGST, SGST, and IGST calculations across all HSN tax slabs ($0\%$, $5\%$, $12\%$, $18\%$, $28\%$).
5. **Customer Credit & Udhaar Ledger:** Structured credit accounts (*Khata*) with enforceable credit limits, customer debt balances, partial repayments, and transaction histories.
6. **Role-Based Access Control (RBAC):** Strict separation of duties between four standardized pharmacy roles: **Store Owner**, **Branch Manager**, **Registered Pharmacist**, and **Billing Cashier**.
7. **Offline-Tolerant High Availability:** Resilient local storage and outbox synchronization to ensure counter checkout continues uninterrupted during internet brownouts.

---

## 2. Technology Stack

The platform is designed as a decoupled, multi-tier client-server architecture. The user interface runs as a single-page application (SPA) on modern browser runtimes, communicating via secure RESTful JSON APIs to a Python WSGI backend connected to a managed PostgreSQL database.

```mermaid
graph TD
    subgraph Client Tier ["Client Tier (Vercel Edge CDN)"]
        Browser["React 19 + TypeScript SPA"]
        ViteBuild["Vite 8.3 Bundler"]
        TailwindStyles["Tailwind CSS v4 Engine"]
        IDBStore["IndexedDB / LocalStorage Client Cache"]
    end

    subgraph Network ["Transport Layer"]
        HTTPS["HTTPS / TLS 1.3"]
        CORSHeader["CORS Middleware (Allowed Origins)"]
        JWTAuth["Bearer Authorization: JWT"]
    end

    subgraph Server Tier ["Server Tier (Render Cloud)"]
        Gunicorn["Gunicorn WSGI Pre-Fork Server"]
        FlaskCore["Flask 3.0 Core Application"]
        BlueprintRoutes["Flask Blueprints / Routes"]
        ServiceLayer["Service Layer (Business Logic & DPCO / FEFO)"]
        RepoLayer["Repository Layer (SQLAlchemy ORM 2.0)"]
        Scheduler["APScheduler Background Engine"]
    end

    subgraph Persistence Tier ["Persistence Tier (Supabase Singapore)"]
        PgBouncer["PgBouncer Connection Pooler (Port 6543)"]
        PostgresDB[("PostgreSQL 15+ Relational Database")]
    end

    Browser -->|HTTP Requests| HTTPS
    HTTPS --> CORSHeader
    CORSHeader --> JWTAuth
    JWTAuth --> Gunicorn
    Gunicorn --> FlaskCore
    FlaskCore --> BlueprintRoutes
    BlueprintRoutes --> ServiceLayer
    ServiceLayer --> RepoLayer
    RepoLayer --> PgBouncer
    PgBouncer --> PostgresDB
    Scheduler -.->|Batch Expiry Audit| ServiceLayer
```

---

### 2.1 Frontend Technologies

#### 2.1.1 TypeScript (v7.0 / JavaScript ES2023)
- **Background & Introduction:** TypeScript is a statically typed superset of JavaScript developed by Microsoft. It introduces compile-time type validation, generics, and strict null checking while compiling down to standard JavaScript.
- **Why Selected & Purpose:** Retail pharmacies process critical financial transactions, drug dosages, expiry dates, and tax percentages. A runtime type mismatch (such as passing a string instead of a floating-point quantity) could corrupt bills or result in regulatory non-compliance. TypeScript eliminates entire classes of runtime exceptions before code reaches the browser.
- **Implementation in Project:** Located across `frontend/src/types/index.ts`. Defines strict contracts for products, batches, categories, sales invoices, prescriptions, customers, and user roles.
- **Real-Time Example:** When a cashier scans an antibiotic barcode, the response from the API is strongly typed as `Product` and `Batch[]`. If a component attempts to read `batch.expiryDate` instead of the typed `batch.expiry_date`, the TypeScript compiler halts the build immediately with an informative error.

#### 2.1.2 React (v19.3)
- **Background & Introduction:** React is an open-source, component-based front-end library created by Meta. It utilizes a declarative component model and an in-memory Virtual DOM to minimize costly browser reflows.
- **Why Selected & Purpose:** A busy pharmacy counter requires instantaneous UI feedback when typing search queries or scanning barcodes at 3 items per second. React's reactive state engine and functional hooks allow instantaneous UI updates without reloading the page.
- **Implementation in Project:** Modular component hierarchy in `frontend/src/pages/` (such as `POSPage.tsx`, `InventoryPage.tsx`, `PrescriptionsPage.tsx`) and `frontend/src/components/layout/` (`Sidebar.tsx`, `TopNavbar.tsx`). Custom hooks and React Context API handle state distribution.
- **Real-Time Example:** In `POSPage.tsx`, when a cashier presses `Enter` on a selected product, the `cart` state array appends the item, recalculates subtotal, CGST, SGST, and net grand total in real-time, instantly reflecting on the summary card.

#### 2.1.3 Vite (v8.3)
- **Background & Introduction:** Vite is a next-generation frontend build tool developed by Evan You. It leverages native ES Modules (ESM) in the browser during development and compiles production bundles with Rollup.
- **Why Selected & Purpose:** Traditional bundlers (such as Webpack) become slow as codebases grow. Vite delivers instant Hot Module Replacement (HMR < 50ms) and highly tree-shaken, compact production bundles, ensuring fast initial page loads on low-powered pharmacy POS terminals and tablets.
- **Implementation in Project:** Configured in `frontend/vite.config.ts` using `@vitejs/plugin-react` and `@tailwindcss/vite`.
- **Real-Time Example:** In local development or hot-patching counter layouts, changing a button padding in `POSPage.tsx` immediately updates the active browser window without losing the current in-memory cart items.

#### 2.1.4 Tailwind CSS (v4.3)
- **Background & Introduction:** Tailwind CSS is a utility-first CSS framework that compiles atomic CSS classes into a lightweight, highly optimized production stylesheet.
- **Why Selected & Purpose:** Traditional CSS stylesheets often suffer from selector collisions and bloat. Tailwind provides predictable styling with integrated dark/light color systems and responsive breakpoints (`sm:`, `md:`, `lg:`).
- **Implementation in Project:** Configured with `@tailwindcss/vite` in `frontend/src/index.css`. Uses custom medical palettes: Emerald/Teal for medical health indicators, Amber for regulatory warnings (Schedule H, Expiry alerts), Crimson for critical blocks (Schedule X, expired stock), and Slate for clean enterprise typography.
- **Real-Time Example:** On mobile devices, the class `hidden sm:block` suppresses lengthy explanatory paragraphs while keeping vital tabular columns visible, eliminating horizontal scroll clutter on smartphone displays.

#### 2.1.5 React Router (v7.18)
- **Background & Introduction:** React Router is the standard declarative routing library for React SPAs, managing URL state transitions without browser page reloads.
- **Why Selected & Purpose:** Provides client-side navigation between different functional zones of the pharmacy (POS, Inventory, Prescriptions, Reports) while maintaining session state and active branch context.
- **Implementation in Project:** Configured in `frontend/src/App.tsx`. Implements protected route wrappers (`ProtectedRoute`) that evaluate JWT authentication status and user roles before rendering sensitive views.
- **Real-Time Example:** If a Billing Cashier attempts to navigate directly to `/settings` or `/audit-logs`, the router blocks the route and redirects them to the POS counter.

#### 2.1.6 Recharts (v3.10)
- **Background & Introduction:** Recharts is a composable, SVG-based charting library built natively on React component primitives.
- **Why Selected & Purpose:** Pharmacy owners require real-time visual trend lines for hourly sales velocities, tax liability breakdowns, and high-margin product performance. Recharts renders lightweight, reactive SVGs that scale smoothly across displays.
- **Implementation in Project:** Integrated into `frontend/src/pages/DashboardPage.tsx` and `frontend/src/pages/ReportsPage.tsx` to display daily revenue curves, category share bar charts, and payment mode splits.

#### 2.1.7 Client-Side Scanning & QR Generation (`@zxing/browser` & `qrcode`)
- **Background & Introduction:** ZXing ("Zebra Crossing") is an open-source barcode image processing library. `qrcode` is a standards-compliant canvas/SVG matrix barcode generator.
- **Why Selected & Purpose:** Pharmacy cashiers need the ability to scan barcodes using integrated USB laser scanners or built-in tablet/laptop cameras. Customers also need to scan dynamic Bharat UPI QR codes on the counter screen to pay instantly via PhonePe, Google Pay, or Paytm.
- **Implementation in Project:** `@zxing/browser` enables camera barcode capture in `POSPage.tsx` and prescription document intake in `PrescriptionsPage.tsx`. `qrcode` dynamically generates UPI payment strings and customer invoice retrieval links in `PublicInvoicePage.tsx`.

---

### 2.2 Backend Technologies

#### 2.2.1 Python (v3.12)
- **Background & Introduction:** Python is a high-level, interpreted programming language known for readability, strict typing support, and comprehensive mathematical and data-processing libraries.
- **Why Selected & Purpose:** Pharmacy business logic involves exact decimal arithmetic, statutory date manipulation, database migrations, and PDF invoice generation. Python's `decimal.Decimal` library prevents binary floating-point round-off errors that could cause micro-penny discrepancies in GST and ledger balances.
- **Implementation in Project:** Core execution environment powering all modules in `backend/app/`.

#### 2.2.2 Flask (v3.0.3)
- **Background & Introduction:** Flask is a lightweight, extensible WSGI web microframework designed by Armin Ronacher. Unlike monolithic frameworks, Flask allows fine-grained architectural control over routing, middleware, and database lifecycles.
- **Why Selected & Purpose:** Monolithic frameworks like Django introduce heavy overhead unnecessary for a dedicated API server. Flask provides a clean blueprint structure, low memory footprint, and rapid startup time—essential for serverless or containerized cloud deployments.
- **Implementation in Project:** Initialized in `backend/app/__init__.py` using the Application Factory pattern (`create_app()`). Routes are registered as distinct Blueprints:
  - `auth_routes.py`: Login, token refresh, and user profile.
  - `pos_routes.py`: Checkout, holding bills, returns, and cash register sessions.
  - `inventory_routes.py`: Catalog, products, and categories.
  - `batch_routes.py`: Batch creation, FEFO expiry ordering, and stock adjustments.
  - `purchase_routes.py`: Supplier orders, GRN receipt, and invoice postings.
  - `prescription_routes.py`: Rx verification, doctor registry, and Schedule H dispensing.
  - `customer_routes.py`: Customer management, credit limits, and Udhaar repayment.
  - `reports_routes.py`: Sales analytics, GSTR-1 summaries, and fast/slow mover analytics.
  - `audit_routes.py`: Immutable audit logs and security monitoring.

#### 2.2.3 SQLAlchemy (v2.0) & Flask-SQLAlchemy (v3.1)
- **Background & Introduction:** SQLAlchemy is the premier Python Object Relational Mapper (ORM) and SQL toolkit. It provides an enterprise-level unit-of-work pattern, connection pooling, and cross-database abstraction.
- **Why Selected & Purpose:** Raw SQL strings invite SQL injection vulnerabilities and complicate schema evolution. SQLAlchemy maps database rows directly into Python objects, ensures database transactions commit or roll back atomically, and allows eager loading (`joinedload`) to eliminate N+1 query bottlenecks.
- **Implementation in Project:** Models reside in `backend/app/models/` inheriting from `BaseModel`. Queries are abstracted into the Repository Layer (`backend/app/repositories/`), isolating database queries from HTTP request handling.
- **Real-Time Example:** When posting a sales invoice, SQLAlchemy coordinates inserting the `SalesInvoice` row, multiple `SalesInvoiceItem` records, updating `Batch.current_stock`, inserting `StockMovement` audit rows, and logging to `CustomerLedger` within a single `db.session.commit()` transaction block. If any step fails, the entire transaction rolls back cleanly.

#### 2.2.4 Flask-Migrate (v4.0.7) & Alembic
- **Background & Introduction:** Alembic is a database migration tool written for SQLAlchemy. Flask-Migrate integrates Alembic with Flask's CLI.
- **Why Selected & Purpose:** Production systems cannot afford data loss or manual table edits when adding new statutory fields (such as HSN codes or doctor registration columns). Flask-Migrate tracks schema versions programmatically in code.
- **Implementation in Project:** Located in `backend/migrations/` and initialized via `Flask-Migrate`.

#### 2.2.5 Flask-JWT-Extended (v4.6.0) & Bcrypt (v4.2.0)
- **Background & Introduction:** JSON Web Tokens (JWT) are an open, industry-standard (RFC 7519) method for securely representing claims between two parties. Bcrypt is an adaptive, cryptographic key-derivation function based on the Blowfish cipher.
- **Why Selected & Purpose:** Session cookies require server-side state or sticky sessions, which hinder multi-terminal scalability. Stateless JWTs allow terminals to authenticate independently. Bcrypt provides salted password hashing, defending stored credentials against rainbow-table attacks.
- **Implementation in Project:** In `backend/app/routes/auth_routes.py`, successful authentication returns a signed HMAC-SHA256 access token containing `identity`, `role`, `branch_id`, and `permissions` claims.

#### 2.2.6 Flask-CORS (v4.0.1)
- **Background & Introduction:** Cross-Origin Resource Sharing (CORS) is a browser security mechanism that uses HTTP headers to determine whether resources can be requested by frontends hosted on different domains.
- **Why Selected & Purpose:** The frontend is hosted on Vercel (`pharmacy-management-ep-project.vercel.app`) while the backend operates on Render (`pharmacy-management-ep-project.onrender.com`). Flask-CORS intercepts browser `OPTIONS` preflight requests and injects the required headers:
  ```http
  Access-Control-Allow-Origin: https://pharmacy-management-ep-project.vercel.app
  Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
  Access-Control-Allow-Headers: Authorization, Content-Type, X-Branch-ID
  ```

#### 2.2.7 ReportLab (v5.1)
- **Background & Introduction:** ReportLab is a high-performance Python engine for generating professional PDF documents dynamically.
- **Why Selected & Purpose:** Retail pharmacies require legally compliant GST invoices and Schedule H registers that can be archived, emailed, or printed on physical thermal/laser printers. ReportLab generates exact, vector-rendered A4 and 80mm slip layouts directly from code.
- **Implementation in Project:** Utilized in `backend/generate_guide_pdf.py` and invoice generation utilities to generate dual-sided GST tax receipts and compliance documentation.

#### 2.2.8 APScheduler (v3.10)
- **Background & Introduction:** Advanced Python Scheduler (APScheduler) is a cross-platform in-process task scheduler.
- **Why Selected & Purpose:** Batch expiry statuses must update reliably every day at midnight without requiring manual user intervention. APScheduler runs background cron tasks to flag batches entering the 30-day critical zone and generate manager notifications.

---

### 2.3 Database Engine & Cloud Infrastructure

#### 2.3.1 PostgreSQL (v15+) on Supabase
- **Background & Introduction:** PostgreSQL is an advanced open-source object-relational database system renowned for reliability, feature robustness, and strict ACID compliance.
- **Why Selected & Purpose:** Pharmaceutical accounting demands absolute transactional consistency. Non-relational (NoSQL) databases lack the strict foreign-key integrity, multi-table transactions, and ACID durability necessary to prevent inventory discrepancies. Supabase hosts the PostgreSQL engine in Singapore with automated encrypted backups, point-in-time recovery, and PgBouncer connection pooling on port `6543`.
- **Implementation in Project:** Configured in `backend/app/config.py` using connection strings:
  `postgresql://postgres.[ref]:[pass]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`
  leveraging the `psycopg` binary driver.

#### 2.3.2 Vercel Edge Hosting (Frontend)
- Houses the compiled production React application. Automatically distributes static assets across a global Edge Content Delivery Network (CDN), guaranteeing fast Time-To-First-Byte (TTFB < 80ms) for pharmacy counter screens.

#### 2.3.3 Render Web Service (Backend)
- Houses the containerized Python WSGI backend running behind Gunicorn. Auto-scales memory and handles SSL/TLS termination, providing secure HTTPS endpoints for the frontend application.

---

## 3. Four User Roles & Permission Hierarchy

To maintain accountability, protect financial ledgers, and comply with drug enforcement laws, the system enforces strict separation of responsibilities across **four dedicated roles**.

```mermaid
flowchart TD
    subgraph OwnerRole ["Store Owner / Admin (Full Access)"]
        Owner["Owner (owner)"]
    end

    subgraph ManagerRole ["Branch Manager (Operational Control)"]
        Manager["Manager (branch_manager)"]
    end

    subgraph ClinicalRole ["Registered Pharmacist (Clinical Gating)"]
        Pharmacist["Pharmacist (pharmacist)"]
    end

    subgraph CounterRole ["Billing Cashier (Counter Checkout)"]
        Cashier["Cashier (cashier)"]
    end

    Owner -->|Supervises & Configures| Manager
    Manager -->|Approves GRN & Stock| Pharmacist
    Manager -->|Monitors Cash & Shifts| Cashier
    Pharmacist -->|Verifies Rx for Restricted Drugs| Cashier
    Cashier -->|Hands Over Reconciled Cash| Manager
    Manager -->|Submits Consolidated Daybook| Owner
```

---

### 3.1 Role Comparison Matrix

| Feature / Module | Store Owner (`owner`) | Branch Manager (`branch_manager`) | Registered Pharmacist (`pharmacist`) | Billing Cashier (`cashier`) |
| :--- | :---: | :---: | :---: | :---: |
| **POS Counter Billing (`F2`)** | Full | Full | Full | Full (Standard Checkout) |
| **Custom Bill Discounts** | Full | Yes | Yes (Up to limit) | No (Read-Only) |
| **Void / Cancel Finalized Bills** | Full | Yes | No | No |
| **Cash Drawer Open / Shift Close (`F10`)** | Full | Full | View Only | Full (Counter Shift) |
| **Catalog & Product Master** | Full | Full (Add/Edit) | View Only | View Only |
| **Batch Expiry & Discard Action** | Full | Full | View Only | View Only |
| **Distributor Purchases & GRN** | Full | Full (Create & Post) | View Only | No Access |
| **Inter-Branch Stock Transfers** | Full | Full (Dispatch/Receive) | View Only | No Access |
| **Prescription (Rx) Validation** | Full | Full | **Primary Authority** | View Only |
| **Schedule H/H1/X Dispensing Sign-off** | Full | Full | **Mandatory Signer** | Blocked without Rx |
| **Customer Udhaar Ledger** | Full | Full | View Only | Collect Payment Only |
| **Business Reports & Profit Margins** | Full | Branch Reports | Limited Analytics | No Access |
| **Staff & User Management** | Full | Branch Staff Only | No Access | No Access |
| **Settings, GSTIN, DL Numbers** | Full | View Only | No Access | No Access |
| **Immutable Audit Logs** | Full | Branch Audit View | No Access | No Access |

---

### 3.2 Deep Dive into Roles

#### 3.2.1 Store Owner (`owner`)
- **Profile:** Proprietary owner, managing partner, or enterprise pharmacy director.
- **Primary Responsibilities:** High-level strategic oversight, fiscal governance, tax filing approval, branch expansion, margin monitoring, and regulatory accountability under state drug control authorities.
- **Unique Capabilities:**
  - Configures store statutory metadata: Drug License numbers (`DL-20B`, `DL-21B`), GSTIN, thermal printer headers, and UPI VPAs.
  - Reviews gross profit margins, inventory dead-stock reports, and financial turnover across all branches.
  - Audits security logs to trace sensitive staff actions (such as invoice voiding, stock write-offs, or price overrides).
- **Daily Workflow Example:** Logs in remotely on a laptop in the evening. Inspects the consolidated GSTR-1 tax summary on the Reports page, reviews gross margins on chronic medicines, and inspects the audit log for any manual inventory adjustments.

#### 3.2.2 Branch Manager (`branch_manager`)
- **Profile:** Senior operational in-charge managing a physical store branch.
- **Primary Responsibilities:** Day-to-day store operations, supplier purchase orders, verifying distributor inward cartons (GRN), monitoring stock transfers, handling staff shifts, and balancing the daybook.
- **Unique Capabilities:**
  - Posts incoming distributor invoices into live inventory, verifying received batch numbers, manufacturing dates, and purchase rates.
  - Authorizes line-item discounts for loyal or bulk customers at the POS counter.
  - Initiates and receives stock transfers between the main counter and extension branch stores.
  - Reviews evening cash drawer reconciliations to verify physical cash notes against POS session totals.
- **Daily Workflow Example:** Receives an afternoon shipment of 20 cartons from a wholesale distributor. Opens **Purchases & GRN**, inputs invoice details, inspects physical pack seals, enters batch numbers, and clicks *Post GRN*. Stock is immediately updated and available for sale across all counters.

#### 3.2.3 Registered Pharmacist (`pharmacist`)
- **Profile:** State Pharmacy Council licensed professional (holding a B.Pharm / D.Pharm registration certificate).
- **Primary Responsibilities:** Clinical patient safety, verifying the authenticity of doctor prescriptions, screening for drug-drug interactions and dosage conflicts, and ensuring strict compliance with Schedule H, H1, and X regulations.
- **Unique Capabilities:**
  - Validates and signs off on doctor prescriptions, logging the doctor's name, council registration number, and clinic contact.
  - Primary authorized user who can approve Schedule H/H1 antibiotic dispensing and Schedule X psychotropic substances in the **Controlled Drugs Register**.
  - Provides patient counseling on drug administration, storage precautions, and chronic refill schedules.
- **Daily Workflow Example:** A patient presents a prescription for *Amoxicillin + Clavulanic Acid 625mg* (Schedule H) and *Alprazolam 0.5mg* (Schedule H1). The pharmacist inspects the physical slip, verifies the registered medical practitioner's (RMP) registration number, uploads the slip image into **Prescriptions (Rx)**, and approves the dispensing. The system logs the entry into the statutory compliance register.

#### 3.2.4 Billing Cashier (`cashier`)
- **Profile:** Front-counter sales and checkout operator.
- **Primary Responsibilities:** Rapid customer service, barcode scanning, item search, collecting cash/digital payments, generating receipts, handling held bills, and managing counter change floats.
- **Unique Capabilities:**
  - Fast-action keyboard billing (`F2` to search products, `Tab` to navigate quantities, `Enter` to add to cart).
  - Handles customer credit *Udhaar* settlements and issues instant printed thermal slips and QR invoices.
  - Manages counter cash session floats, performing opening drawer declarations (`F10`) and end-of-shift cash handovers.
- **Daily Workflow Example:** Operates the counter during peak evening rush. Scans 4 items in under 8 seconds. The system automatically selects the earliest-expiring batch for each product. The customer pays ₹340 via PhonePe QR code. The cashier taps *Print Bill*, hands the medicine bag and slip to the customer, and opens the next bill in seconds.

---

## 4. Detailed Feature Explanations

The platform contains 15 integrated modules accessible through the responsive sidebar and navigation bar:

```mermaid
graph LR
    subgraph CoreBilling ["1. Counter Operations"]
        POS["POS Billing (F2)"]
        Held["Held Bills (F9)"]
        Drawer["Cash Drawer (F10)"]
    end

    subgraph InventoryModules ["2. Inventory & Logistics"]
        Cat["Product Catalog"]
        Batches["Batches & FEFO"]
        Purchases["Purchases & GRN"]
        Transfers["Stock Transfers"]
        Vendors["Suppliers"]
    end

    subgraph ComplianceModules ["3. Clinical & Regulatory"]
        Rx["Prescriptions (Rx)"]
        SchedH["Controlled Drugs Register"]
    end

    subgraph FinanceModules ["4. Accounts & Analytics"]
        Udhaar["Customer Udhaar"]
        Daybook["Ledgers & Daybook"]
        Reports["GST & Reports"]
    end

    subgraph AdminModules ["5. Administration"]
        Staff["Staff & Roles"]
        Settings["Store Settings"]
        Audit["Audit Trails"]
    end

    POS --> Batches
    POS --> Rx
    POS --> SchedH
    POS --> Udhaar
    Purchases --> Batches
    Transfers --> Batches
    POS --> Daybook
    Daybook --> Reports
```

---

### 4.1 Fast POS Billing Counter
- **What it Does:** High-speed checkout interface facilitating real-time medicine search by trade name, generic salt, or barcode. Handles held orders, sales returns, and split payments (Cash, UPI QR, Udhaar, Card).
- **Why Required:** During morning and evening peak hours, pharmacy counters experience heavy footfall. Slow checkout creates long queues, increases wait times, and causes customer dissatisfaction.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/POSPage.tsx`
  - **Backend Route:** `backend/app/routes/pos_routes.py` (`POST /api/v1/pos/checkout`)
  - **Service:** `backend/app/services/pos_service.py`
  - Leverages local in-memory React state for instantaneous cart recalculations. Subtotal, item-level discounts, CGST, and SGST are computed on every keystroke using fixed-point precision. Automatically queries `get_bulk_stock_for_products` to display live stock availability without N+1 query latency.
- **User Interaction:**
  - Press `F2` to focus the search bar.
  - Type medicine name or scan a physical barcode.
  - Adjust quantity; click *Add to Cart*.
  - System automatically allocates the earliest-expiring batch.
  - Select payment mode (Cash, UPI, Udhaar); click *Complete Bill*.
- **Real-World Example:** A customer arrives asking for *Dolo 650*. The cashier types `dolo` or scans the blister pack. The system instantly selects Batch `DL-2024-08` expiring in 14 months, displays the price ₹31.00 (under the DPCO cap of ₹33.50), and formats a clean receipt for payment.

---

### 4.2 Inventory & Product Catalog
- **What it Does:** Centralized master directory of all pharmaceutical formulations, OTC products, and general consumer goods. Tracks generic composition salts, manufacturer, HSN code, tax slab, storage temperature, unit packaging (strip/bottle/vial), and DPCO price caps.
- **Why Required:** Drug laws require accurate classification of medicines vs cosmetics/general goods, while tax laws require assigning exact HSN codes (e.g., `3004` for medicaments at 12% GST).
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/InventoryPage.tsx`
  - **Backend Route:** `backend/app/routes/inventory_routes.py` (`GET /api/v1/inventory/products`)
  - **Model:** `backend/app/models/inventory.py` (`Product`, `Category`)
  - Utilizes PostgreSQL composite indexing on `(name, generic_composition, barcode)` to enable sub-50ms searches across thousands of SKUs.
- **User Interaction:**
  - Filter items by category tabs (*All Items*, *Medicines*, *General Goods*).
  - Search by chemical salt (e.g., *Metformin* to locate all anti-diabetic brands).
  - Click *Add Product* to define trade name, dosage form, packaging size, and drug schedule flag.
- **Real-World Example:** The store adds a new branded antibiotic *Augmentin 625 Duo*. The manager enters HSN code `3004`, marks it as Schedule H, sets the tax bracket to 12% GST, and enters the generic salt *Amoxicillin (500mg) + Clavulanic Acid (125mg)*.

---

### 4.3 Expiry Tracking & Batches (FEFO Engine)
- **What it Does:** Tracks physical inventory lots by Batch Number, Manufacturing Date, Expiry Date, Purchase Rate, and MRP. Automatically sorts batches using First-Expiry-First-Out (FEFO) logic and surfaces color-coded countdown indicators:
  - 🔴 **Critical:** $\le 30$ days to expiry (Quarantine / Vendor return)
  - 🟡 **Warning:** $31 - 90$ days to expiry (Promotional dispensing)
  - 🟢 **Healthy:** $> 90$ days to expiry
- **Why Required:** Dispensing an expired drug is a severe violation of the Drugs & Cosmetics Act that endangers patient safety and risks license cancellation. Manual stock checking inevitably leads to expired medicines remaining on shelves, resulting in total financial loss.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/BatchPage.tsx`
  - **Backend Route:** `backend/app/routes/batch_routes.py` (`GET /api/v1/batches/expiring`)
  - **Model:** `backend/app/models/batch.py` (`Batch`, `StockMovement`)
  - Computes `DATEDIFF` against current date in SQL to group batches into statutory urgency buckets.
- **User Interaction:**
  - Manager opens the **Expiry & Batches** page.
  - Filters by *Expiring in 30 Days*.
  - Inspects batch quantities and supplier details; exports a return list or writes off damaged stock.
- **Real-World Example:** 12 strips of an eye drop formulation will expire in 24 days. The system highlights the batch in red and places a warning icon next to it in the POS interface, preventing cashiers from dispensing it and alerting the manager to return it to the distributor for full credit.

---

### 4.4 Purchases & Goods Received Note (GRN)
- **What it Does:** Manages wholesale procurement from pharmaceutical distributors. Records supplier invoices, verifies physical stock against purchase orders, captures batch numbers and expiry dates, and generates a formal Goods Received Note (GRN) that increments live inventory.
- **Why Required:** Manual stock entry is vulnerable to typographical errors in batch numbers and purchase rates, leading to inventory discrepancies and corrupted tax ledgers.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/PurchasesPage.tsx`
  - **Backend Route:** `backend/app/routes/purchase_routes.py` (`POST /api/v1/purchases/grn`)
  - **Model:** `backend/app/models/purchase.py` (`PurchaseOrder`, `GRN`, `GRNItem`, `Supplier`)
  - Posting a GRN initiates a database transaction that creates batch rows, calculates landing costs, increments warehouse stock levels, and records a credit entry in the supplier's payable ledger.
- **User Interaction:**
  - Select distributor from the supplier dropdown.
  - Enter vendor invoice number and date.
  - Add received line items: SKU, pack size, received quantity, batch code, expiry date, purchase price, and tax rate.
  - Click *Post GRN*. Stock updates immediately.
- **Real-World Example:** A delivery van from *MedPlus Distributors* delivers 50 bottles of cough syrup. The manager inspects the cartons, opens Purchases, inputs invoice `#MP-8921`, inputs batch `CS-991` expiring `12/2027`, and posts the GRN. The 50 bottles become instantly available for sale at the checkout counter.

---

### 4.5 Inter-Branch Stock Transfers
- **What it Does:** Coordinates stock movements between the main central pharmacy store and satellite branches or hospital extension counters. Enforces a multi-stage workflow: **Draft $\rightarrow$ Dispatched $\rightarrow$ In-Transit $\rightarrow$ Received**.
- **Why Required:** When one branch runs out of a life-saving medication that another branch has in excess, transfers must be tracked accurately to prevent inventory duplication or unaccounted shrinkage.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/TransfersPage.tsx`
  - **Backend Route:** `backend/app/routes/transfer_routes.py`
  - **Model:** `backend/app/models/transfer.py` (`StockTransfer`, `StockTransferItem`)
  - Deducts stock from the source branch upon *Dispatch*, holds it in an intermediate virtual transit state, and adds it to the target branch only after physical verification and *Receive* confirmation.
- **User Interaction:**
  - Choose source counter (*Main Store*) and destination (*North Counter Extension*).
  - Select items and quantities.
  - Click *Dispatch Transfer*. The driver carries the printed transfer manifest.
  - Destination manager clicks *Acknowledge & Receive Stock*.
- **Real-World Example:** The North Counter runs out of *Human Insulin 40IU/ml*. The main store dispatches 10 vials. The system deducts 10 vials from the main store inventory. When the North Counter manager clicks *Receive*, their counter stock increments by 10 vials, and the audit log records the completed transfer.

---

### 4.6 Suppliers Directory
- **What it Does:** Maintains master profiles for wholesale distributors and pharmaceutical C&F agents. Tracks GSTIN, wholesale drug license numbers (Form 20B/21B), credit payment terms (e.g., 21 days net), contact personnel, and running payable balances.
- **Why Required:** Timely payment to suppliers ensures reliable credit lines and uninterrupted drug deliveries. Drug inspectors also require records of authorized distributors from whom medicines were purchased.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/SuppliersPage.tsx`
  - **Backend Route:** `backend/app/routes/supplier_routes.py`
  - **Model:** `backend/app/models/purchase.py` (`Supplier`)
- **User Interaction:**
  - View suppliers, credit terms, and outstanding balances.
  - Click *Add Supplier* to save business details, address, and license codes.
- **Real-World Example:** *Sri Balaji Pharma Agencies* is configured with a 30-day payment cycle. When GRNs are posted against their account, their outstanding balance increases. When payments are issued, their balance updates automatically.

---

### 4.7 Clinical Prescriptions (Rx) & Doctor Registry
- **What it Does:** Verifies and records medical prescriptions. Captures patient details, prescribing physician name, state medical council registration number, clinic address, and digital prescription scans (via camera or PDF upload).
- **Why Required:** The Drugs & Cosmetics Rules strictly prohibit dispensing Schedule H and H1 medications without a valid prescription from a Registered Medical Practitioner (RMP).
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/PrescriptionsPage.tsx`
  - **Backend Route:** `backend/app/routes/prescription_routes.py`
  - **Model:** `backend/app/models/customer_rx.py` (`Prescription`, `Doctor`, `PrescriptionItem`)
- **User Interaction:**
  - Pharmacist enters doctor registration number (e.g., `KMC-48291`).
  - Captures or uploads the physical prescription document.
  - Links prescribed items to catalog drugs and specifies authorized refills.
  - Clicks *Validate & Sign Rx*.
- **Real-World Example:** A customer arrives with a prescription for *Telmisartan 40mg* and *Clopidogrel 75mg*. The pharmacist enters the doctor's details, takes a photo of the prescription using the counter tablet camera, validates the dosage, and attaches the prescription to the customer's digital record.

---

### 4.8 Controlled Drugs Register (Schedule H / H1 / X)
- **What it Does:** Specialized statutory digital register tracking every transaction involving controlled, psychotropic, habit-forming, and high-potency antibiotic substances. Automatically records:
  - Date and time of dispensing
  - Patient name, age, and address
  - Prescribing doctor name and council registration number
  - Medicine name, batch number, and quantity dispensed
  - Signature / authorization of the dispensing Registered Pharmacist
- **Why Required:** State Drug Inspectors routinely audit retail pharmacies for Schedule H1 registers. Failure to produce a complete register can result in immediate suspension of the pharmacy's retail drug license.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/ControlledDrugsPage.tsx`
  - **Backend Route:** `backend/app/routes/prescription_routes.py` (`GET /api/v1/compliance/schedule-h-register`)
  - **Model:** `backend/app/models/customer_rx.py` (`ControlledDrugRegister`)
  - Generates immutable, inspection-ready logs. Every checkout containing a Schedule H/H1/X flagged drug automatically creates a corresponding audit entry.
- **User Interaction:**
  - Pharmacist opens the Controlled Drugs page.
  - Views live chronological log of all dispensed restricted drugs.
  - Filters by date range or specific drug name (e.g., *Zolpidem* or *Cefixime*).
  - Clicks *Export Statutory Report (Excel/PDF)* during regulatory inspection.
- **Real-World Example:** An inspector visits the store and requests the Schedule H1 register for the past 30 days. The pharmacist clicks *Export Statutory Register*, generating an official, structured report showing complete patient details, doctor registration numbers, and batch details for every transaction.

---

### 4.9 Customers & Udhaar (Khata) Ledger
- **What it Does:** Manages customer profiles, chronic medical condition tags (e.g., Diabetic, Hypertensive), contact numbers, and credit accounts (*Udhaar*). Enforces maximum allowable credit limits and tracks running balances.
- **Why Required:** Neighborhood community pharmacies frequently extend short-term credit to regular families. Without digital credit tracking, pharmacies suffer significant bad-debt losses and disputes over forgotten purchases.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/CustomersPage.tsx`
  - **Backend Route:** `backend/app/routes/customer_routes.py`
  - **Model:** `backend/app/models/customer_rx.py` (`Customer`, `CustomerLedger`)
  - Prevents completing a credit sale at POS if `current_balance + invoice_total > credit_limit`.
- **User Interaction:**
  - View list of registered customers and their outstanding balances.
  - Click *Collect Payment* on a customer profile; input cash amount received.
  - System updates the balance and generates a stamped credit receipt.
- **Real-World Example:** A regular customer has an accumulated balance of ₹1,850. They visit the store and pay ₹1,000 cash. The cashier opens the customer ledger, records the ₹1,000 payment, and the system instantly updates their balance to ₹850, issuing a payment confirmation slip.

---

### 4.10 Cash Register & Daybook Operations
- **What it Does:** Manages daily counter cash drawer sessions. Records opening cash float, cash sales inflow, cash outflows (e.g., small store expenses), and enforces end-of-day zero-variance cash drawer reconciliation.
- **Why Required:** Prevents cash theft, shrinkage, and accounting errors by ensuring physical cash notes in the drawer match system transaction totals at the end of every shift.
- **Technical Implementation:**
  - **Component:** Accessible via header shortcut `F10` and `frontend/src/pages/LedgerPage.tsx`
  - **Backend Route:** `backend/app/routes/pos_routes.py` (`POST /api/v1/pos/cash-session/open`, `close`)
  - **Model:** `backend/app/models/sales.py` (`CashRegisterSession`)
- **User Interaction:**
  - Cashier enters opening float (e.g., ₹2,000) at the start of the morning shift.
  - System logs all cash collected from POS bills throughout the shift.
  - At the end of the shift, the cashier counts physical cash notes and inputs the total.
  - System flags any discrepancy (*Shortage* or *Overage*) and closes the session.
- **Real-World Example:** At 09:00 PM, the cashier counts ₹18,450 in the drawer. The system records ₹2,000 opening float + ₹16,450 cash sales = ₹18,450 expected. Variance is ₹0.00. The session closes cleanly, and the daybook report is generated.

---

### 4.11 Financial Ledger & Accounts
- **What it Does:** Consolidated double-entry accounting overview tracking daily sales turnover, payment method splits (Cash vs UPI vs Card vs Udhaar), customer receivables, and vendor payables.
- **Why Required:** Pharmacy owners need an instant, accurate picture of daily financial health without waiting for end-of-month accountant spreadsheets.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/LedgerPage.tsx`
  - **Backend Route:** `backend/app/routes/customer_routes.py` & `reports_routes.py`
  - Aggregates daily transaction entries to provide a real-time financial balance sheet.
- **User Interaction:**
  - Filter ledger by date range (*Today*, *This Week*, *This Month*).
  - Review total collections, expenses paid out, and net profit margins.

---

### 4.12 Business Reports & GST Analytics
- **What it Does:** Generates executive business intelligence and statutory tax analytics. Includes:
  - **Daily & Monthly Revenue Curves:** Visual sales velocity charts.
  - **HSN / GST Summary Table:** Split totals for $0\%$, $5\%$, $12\%$, $18\%$, $28\%$ slabs with taxable value, CGST, and SGST breakdowns.
  - **Fast & Slow Movers:** Identifies top-selling formulations and dead stock with zero turnover over 90 days.
  - **Statutory GSTR-1 / B2B Export:** One-click CSV/Excel export formatted for official GST portal filing.
- **Why Required:** Filing monthly GST returns requires accurate tax breakdowns by HSN code. Identifying dead inventory helps free up working capital.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/ReportsPage.tsx`
  - **Backend Route:** `backend/app/routes/reports_routes.py`
  - Uses optimized SQL aggregations with `GROUP BY hsn_code, gst_rate` to calculate tax summaries across millions of line items in milliseconds.
- **User Interaction:**
  - Select reporting period.
  - Review GST breakdown cards.
  - Click *Export GSTR-1 CSV* to provide data directly to the store accountant.

---

### 4.13 Staff User Management
- **What it Does:** Role and user account administration. Allows the Store Owner and Branch Manager to create staff accounts, assign roles, assign users to specific store branches, and activate or deactivate access.
- **Why Required:** When staff members join or leave the pharmacy, their system credentials must be created or revoked immediately to maintain store security and prevent unauthorized access.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/StaffPage.tsx`
  - **Backend Route:** `backend/app/routes/user_routes.py`
  - **Model:** `backend/app/models/user.py` (`User`, `Role`, `Permission`)
  - Passwords are encrypted using salted `bcrypt` hashes before storage.
- **User Interaction:**
  - View staff directory with role badges and branch assignments.
  - Click *Add Staff Member*; enter name, email, role, and branch.
  - Toggle user status active/inactive as needed.

---

### 4.14 Store Settings & Statutory Master Configuration
- **What it Does:** Centralized administrative settings for store metadata, legal licensing, and hardware integration. Configures:
  - Store Trade Name, Address, and Contact Numbers
  - GSTIN (15-digit Goods and Services Tax Identification Number)
  - Retail Drug License Numbers: `Form 20B` (General Drugs) and `Form 21B` (Schedule C/C1)
  - Thermal Printer Specifications (80mm vs 58mm roll width, automatic paper cut commands)
  - Counter Payment UPI Virtual Payment Address (VPA) for dynamic QR generation
- **Why Required:** Invoices and receipts must display legally valid Drug License numbers and GSTINs to serve as valid tax receipts under Indian law.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/SettingsPage.tsx`
  - **Backend Route:** `backend/app/routes/organization_routes.py`
  - **Model:** `backend/app/models/organization.py` (`Setting`, `Branch`)
- **User Interaction:**
  - Owner navigates to Settings.
  - Updates Drug License numbers, GSTIN, or UPI address.
  - Clicks *Save Changes*. Changes reflect immediately across all newly printed receipts.

---

### 4.15 Security Audit Logs
- **What it Does:** Tamper-evident, chronological log of all security-critical system events. Captures timestamp, acting user, IP address, branch ID, event type (e.g., `BILL_VOIDED`, `PRICE_OVERRIDDEN`, `LOGIN_ATTEMPT`, `STOCK_ADJUSTED`), and JSON before/after state diffs.
- **Why Required:** Internal fraud prevention and regulatory compliance require an immutable audit trail showing who performed sensitive actions and when.
- **Technical Implementation:**
  - **Component:** `frontend/src/pages/AuditLogPage.tsx`
  - **Backend Route:** `backend/app/routes/audit_routes.py`
  - **Model:** `backend/app/models/audit.py` (`AuditLog`)
  - Log records are write-only; the application provides no `UPDATE` or `DELETE` endpoints for audit records.
- **User Interaction:**
  - Owner views the chronological audit stream.
  - Filters by event type or specific user.
  - Expands an event to inspect the JSON before/after payload diff.

---

## 5. End-to-End System Architecture

### 5.1 Layered Architecture Pattern

The system follows a strict **Layered Architectural Pattern** with unidirectional dependencies:

```
[ Frontend: React 19 / TypeScript SPA ]
               │
               ▼ (HTTP REST + JSON + JWT)
[ Presentation Layer: Flask Blueprints & Route Controllers ]
               │
               ▼ (DTOs & Domain Objects)
[ Service Layer: Business Logic, FEFO Allocation, DPCO Caps, Tax Rules ]
               │
               ▼ (Entity Interfaces)
[ Repository Layer: SQLAlchemy 2.0 ORM Queries & Aggregations ]
               │
               ▼ (psycopg3 Driver)
[ Data Persistence Layer: PostgreSQL 15 Database on Supabase ]
```

1. **Presentation Layer (`backend/app/routes/`):** Accepts HTTP requests, validates incoming JSON schemas, checks JWT role claims, and delegates to the Service Layer. Contains no raw database queries.
2. **Service Layer (`backend/app/services/`):** Implements all pharmacy domain rules: FEFO batch picking algorithms, NPPA price ceiling validation, CGST/SGST splitting, and credit balance limits.
3. **Repository Layer (`backend/app/repositories/`):** Encapsulates all database interactions using SQLAlchemy. Manages database transactions, eager loading joins, and query optimization.
4. **Data Persistence Layer:** PostgreSQL database enforcing foreign key constraints, column-level checks, and index optimization.

---

### 5.2 Complete Request-Response Lifecycle Walkthrough

To understand how the layers interact, consider this step-by-step trace of a cashier completing a customer checkout:

```mermaid
sequenceDiagram
    autonumber
    actor Cashier as Billing Cashier
    participant UI as POSPage (React)
    participant API as ApiClient (Fetch)
    participant Route as pos_routes.py
    participant Auth as JWT Middleware
    participant Service as pos_service.py
    participant Repo as inventory_repo.py
    participant DB as PostgreSQL (Supabase)

    Cashier->>UI: Scans barcode & clicks "Complete Bill"
    UI->>API: posApi.checkout(payload)
    API->>Route: POST /api/v1/pos/checkout (Bearer Token)
    Route->>Auth: Validate JWT & verify 'pos:bill:create' permission
    Auth-->>Route: Token Validated (User: cashier_1, Branch: main)
    Route->>Service: process_checkout(payload, cashier_id, branch_id)
    Service->>Service: Calculate subtotal, CGST, SGST, discounts (Decimal)
    Service->>Repo: Check product batch stock & verify FEFO ordering
    Repo->>DB: SELECT * FROM batches WHERE product_id = :id FOR UPDATE
    DB-->>Repo: Batches returned (Batch A: exp 2026-12, Batch B: exp 2027-08)
    Service->>Service: Validate unit price <= DPCO ceiling cap
    Service->>Repo: Insert SalesInvoice & SalesInvoiceItems
    Service->>Repo: Deduct stock from Batch A
    Service->>Repo: Insert StockMovement audit log
    Repo->>DB: COMMIT TRANSACTION
    DB-->>Repo: Transaction Committed Successfully
    Service-->>Route: Return SalesInvoice Entity DTO
    Route-->>API: 201 Created (JSON Response + Invoice ID)
    API-->>UI: Update Cart State & Show Success Screen
    UI->>Cashier: Displays Print Invoice Slip & Bharat UPI QR
```

---

## 6. Complete Daily Operational Workflow

The following timeline details how the four user roles interact with the system throughout a standard business day:

```
08:30 AM ────────────────────────────────────────────────────────────────────────
 PHASE 1: MORNING STORE OPENING & INITIALIZATION
 • Cashier: Signs in. Presses F10, enters opening cash float (₹2,000), opens drawer.
 • Manager: Signs in. Inspects Expiry Dashboard; flags batches entering <=30d bucket.
 • Pharmacist: Inspects physical Schedule H/X medicine cabinets; checks shift handovers.

10:30 AM ────────────────────────────────────────────────────────────────────────
 PHASE 2: DISTRIBUTOR STOCK INWARD & GRN POSTING
 • Delivery: Wholesale distributor van arrives with medicine shipments.
 • Manager: Opens Purchases & GRN. Matches physical cartons to invoice packing slip.
 • Manager: Records batch numbers, manufacturing/expiry dates, and purchase rates.
 • Manager: Clicks "Post GRN". Stock automatically updates into live FEFO rotation.

01:30 PM ────────────────────────────────────────────────────────────────────────
 PHASE 3: PEAK RETAIL DISPENSING & CLINICAL VERIFICATION
 • Patient Arrival: Customer arrives with prescription for antibiotic & cardiac drugs.
 • Pharmacist: Opens Prescriptions (Rx). Enters doctor registration #, validates dosage.
 • Pharmacist: Uploads prescription scan and signs off for Schedule H dispensing.
 • Cashier: Scans product barcodes. FEFO automatically allocates earliest-expiring batch.
 • Cashier: System verifies price is under DPCO cap. Generates QR invoice.
 • Compliance: System auto-logs transaction into the Controlled Drugs Register.

05:00 PM ────────────────────────────────────────────────────────────────────────
 PHASE 4: CUSTOMER CREDIT (UDHAAR) SETTLEMENT
 • Credit Customer: Regular patient arrives to settle their outstanding balance.
 • Cashier: Searches customer profile, reviews ledger balance of ₹1,850.
 • Cashier: Clicks "Collect Payment", inputs ₹1,850 cash.
 • System: Customer balance updates to ₹0.00; cash drawer session balance increments.

09:30 PM ────────────────────────────────────────────────────────────────────────
 PHASE 5: SHIFT CLOSURE & EXECUTIVE OVERSIGHT
 • Cashier: Counts physical cash notes in drawer, inputs closing count into F10 modal.
 • System: Calculates variance (Physical - Expected). Confirms zero discrepancy. Closes shift.
 • Manager: Reviews daybook summary, verifies digital payment totals against bank settlement.
 • Store Owner: Logs in remotely. Reviews daily revenue curves, profit margins, and audit logs.
```

---

## 7. Real-Time Business Use Cases & Cross-Role Scenarios

### Use Case 1: Restricting Dispensing of Controlled Substances without Prescription
- **Scenario:** A walk-in customer requests a strip of *Alprazolam 0.5mg* (Schedule H1 psychotropic) across the counter without a prescription.
- **System Action:**
  1. The Cashier attempts to add *Alprazolam* to the POS cart.
  2. The system detects the `schedule_type = 'H1'` flag on the product master.
  3. The checkout engine locks the line item and displays a yellow warning: `Prescription Required: Schedule H1 medicine requires Registered Pharmacist verification`.
  4. The Cashier cannot complete the checkout.
  5. The customer is directed to the Registered Pharmacist. Since no valid prescription is presented, the Pharmacist refuses the dispensing in accordance with the Drugs & Cosmetics Rules.
  6. **Result:** Prevents illegal drug dispensing, protecting the pharmacy from regulatory penalties and license suspension.

---

### Use Case 2: Multi-Branch Emergency Stock Transfer
- **Scenario:** The North Counter extension receives an urgent prescription for *Albumin Infusion 20%*, but their local stock is zero. The Main Store has 4 vials in stock.
- **Workflow & Cross-Role Coordination:**
  1. North Counter Manager calls the Main Store Manager.
  2. Main Store Manager opens **Stock Transfers**, creates a transfer for 2 vials of *Albumin*, and clicks *Dispatch*.
  3. Main store stock immediately decrements from 4 to 2 vials, preventing counter cashiers from accidentally selling those vials.
  4. The pharmacy delivery runner transports the 2 vials to the North Counter with a printed dispatch manifest.
  5. North Counter Manager clicks *Receive Transfer*.
  6. The 2 vials immediately enter North Counter's active stock, enabling the cashier to bill the waiting patient.
  7. **Result:** Patient receives urgent medicine promptly; inventory records remain balanced across both branches with a complete audit trail.

---

### Use Case 3: Customer Exceeding Maximum Credit (Udhaar) Limit
- **Scenario:** A customer with an existing credit balance of ₹4,600 (against a configured credit limit of ₹5,000) attempts to purchase ₹1,200 worth of chronic medicines on credit.
- **System Action:**
  1. Cashier scans the medicines (totaling ₹1,200) and selects payment mode *Udhaar / Customer Credit*.
  2. System checks the credit limit: $\text{Current Balance (₹4,600)} + \text{New Bill (₹1,200)} = \text{₹5,800} > \text{Credit Limit (₹5,000)}$.
  3. The system halts checkout and displays an alert: `Credit Limit Exceeded: Bill exceeds allowable limit by ₹800.00`.
  4. Cashier explains the limit to the customer. The customer pays ₹1,000 in cash, and the remaining ₹200 is charged to credit.
  5. New balance becomes ₹4,800 (within the ₹5,000 limit). Checkout completes successfully.
  6. **Result:** Protects store working capital from bad debt while accommodating the customer flexibly.

---

## 8. Summary & Technical Verification Checklist

This technical documentation reflects the implemented codebase of **Shree Vinayaka Medicals & General Store**:

| Subsystem | Implementation File | Verification Status |
| :--- | :--- | :---: |
| **Frontend Framework** | `frontend/package.json`, `frontend/src/App.tsx` | Verified (React 19, TypeScript, Vite 8) |
| **Styling & Responsiveness** | `frontend/src/index.css`, `frontend/src/components/layout/` | Verified (Tailwind CSS v4, Mobile-responsive) |
| **Backend Framework** | `backend/app/__init__.py`, `backend/app/config.py` | Verified (Flask 3.0, Blueprints) |
| **Database & ORM** | `backend/app/models/`, `backend/app/repositories/` | Verified (PostgreSQL on Supabase, SQLAlchemy 2.0) |
| **Authentication & RBAC** | `backend/app/routes/auth_routes.py`, `backend/seeds/seed_data.py` | Verified (4 Roles, JWT Claims, Bcrypt) |
| **POS & FEFO Engine** | `backend/app/services/pos_service.py`, `inventory_repository.py` | Verified (FEFO batch logic, DPCO caps) |
| **Statutory Compliance** | `backend/app/routes/prescription_routes.py`, `models/customer_rx.py` | Verified (Schedule H/H1/X, Doctor registry) |
| **PDF Generation** | `backend/generate_guide_pdf.py` | Verified (ReportLab 5.1 Engine) |
