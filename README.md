# Shree Vinayaka Medicals & General Store

> **Production-Grade Indian Pharmacy & General Store Retail Management Platform**  
> Fully compliant with **Drugs & Cosmetics Rules 1945**, **DPCO Price Caps**, and **GST India (GSTR-1 & 3B)**.

![Status: Fully Functional](https://img.shields.io/badge/Status-Fully_Functional-emerald?style=for-the-badge)
![Tests: 26/26 Passed](https://img.shields.io/badge/Tests-26%2F26_Passing-brightgreen?style=for-the-badge)
![Database: Supabase PostgreSQL](https://img.shields.io/badge/Database-Supabase_PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase)
![Frontend: React 19 + Vite 8](https://img.shields.io/badge/Frontend-React_19_+_Vite_8-61DAFB?style=for-the-badge&logo=react)
![Backend: Flask + SQLAlchemy](https://img.shields.io/badge/Backend-Flask_+_SQLAlchemy-000000?style=for-the-badge&logo=flask)

---

## 📖 Table of Contents
1. [Overview & Philosophy](#-overview--philosophy)
2. [Tech Stack](#-tech-stack)
3. [Key Features](#-key-features)
4. [Quick Start Guide](#-quick-start-guide)
5. [Supabase Database Setup](#-supabase-database-setup)
6. [Demo Accounts & RBAC Roles](#-demo-accounts--rbac-roles)
7. [Keyboard Shortcuts Cheat-Sheet](#-keyboard-shortcuts-cheat-sheet)
8. [Automated Test Suite](#-automated-test-suite)
9. [Project Directory Structure](#-project-directory-structure)

---

## 🌟 Overview & Philosophy

**Shree Vinayaka Medicals & General Store** is engineered specifically for Indian retail pharmacies that sell both scheduled prescription drugs and general FMCG/retail goods.

### Core Architecture Principles:
* **Zero Floats (Paise Precision)**: Every single financial value is calculated using Python `Decimal` / integer paise to eliminate rounding and accounting errors.
* **Automated Statutory Compliance**: Automatic statutory registration for Schedule H, H1 & X medicines and strict DPCO ceiling price enforcement.
* **Sub-30-Second Counter Billing**: Optimized for counter speed with full keyboard navigation (<kbd>F2</kbd>, <kbd>F4</kbd>, <kbd>F8</kbd>, <kbd>F9</kbd>, <kbd>F10</kbd>), barcode laser scanner compatibility, and thermal 80mm / A4 receipt generation.
* **No Heavy Infrastructure**: Runs seamlessly on local Windows/Linux/macOS machines with **Zero Docker, Zero Redis, Zero Celery**.
* **Zero AI in Core Runtime**: 100% deterministic, transparent, and auditable business logic.

---

## 🛠️ Tech Stack

### Frontend Client
* **Framework**: React 19 + TypeScript
* **Tooling & Bundler**: Vite 8 (Hot Module Replacement, optimized ES builds)
* **Styling**: Tailwind CSS v4 (Modern CSS-first theme, dark/light mode)
* **3D Visual Engine**: Three.js (Interactive GPU-accelerated pharmaceutical capsule hero on Dashboard)
* **Visualizations**: Recharts (Financial trends, revenue tenders, top movers)
* **Hardware & Retail Support**: `@zxing/browser` (Barcode & QR camera scanner), native browser ESC/POS thermal 80mm & A4 print formatting
* **Offline Resilience**: IndexedDB (`idb`) for offline cart preservation

### Backend API
* **Language & Runtime**: Python 3.11+ / 3.13
* **Web Framework**: Flask (Modular Blueprints under `/api/v1`)
* **ORM & Database Engine**: SQLAlchemy 2.0 & Flask-SQLAlchemy
* **Security & Auth**: Flask-JWT-Extended (Stateless JWTs) + `bcrypt` per-user salt hashing
* **Scheduler**: APScheduler (Automated near-expiry batch monitoring)

### Database Layer
* **Production Cloud Database**: Supabase Hosted PostgreSQL 15+ (Transaction Connection Pooler on port `6543`)
* **Database Driver**: `psycopg` v3 (`psycopg[binary]>=3.2.0`, modern high-performance C-binary driver)
* **Offline / Local Fallback**: SQLite (`vinayaka_local.db`) for standalone local usage

---

## 🚀 Key Features

### 1. High-Speed POS Billing Terminal (`/pos`)
* **Keyboard-Driven Workflow**: Press <kbd>F2</kbd> to search/scan barcode $\rightarrow$ auto FEFO batch selection $\rightarrow$ <kbd>F4</kbd> to tender $\rightarrow$ Enter to print.
* **Auto FEFO Stock Deduction**: Automatically allocates stock from the earliest-expiring batch first.
* **DPCO Price-Cap Enforcement**: Rejects any sale attempted above the government-mandated MRP.
* **Payment Tenders**: Cash with instant change calculator, UPI QR code, Debit/Credit Card, Customer Udhaar (Credit), and Split tenders.
* **Hold & Resume (<kbd>F8</kbd> / <kbd>F9</kbd>)**: Park active carts when customers step away without holding up the queue.
* **Sales Returns & Credit Notes**: Restocks the returned quantity back into the original batch and issues a numbered credit note.

### 2. Expiry Buckets & Batch Management (`/batches`)
* Real-time monitoring across 4 health buckets:
  1. **Expired Stock**: Immediate counter freeze; queued for distributor return.
  2. **Near Expiry ($\le$ 30 Days)**: Priority clearance bucket.
  3. **31–60 Days**: Short-term monitoring.
  4. **61–90 Days**: Healthy stock.
* Manual physical stock write-off/adjustment with mandatory audit reason logging.

### 3. Purchases & Goods Receipt Notes (GRN) (`/purchases` & `/suppliers`)
* Distributor directory tracking wholesale Drug Licenses (Form 20B/21B) and credit payment terms.
* Multi-line GRN inward entry capturing batch numbers, expiry dates, free quantities (e.g., 10+1 scheme), purchase rates, and printed MRP.
* **1-Click "Post to Stock"**: Atomically creates batches, increments store inventory, and credits supplier accounts.

### 4. Patient Health Profiles & Udhaar Accounts (`/customers`)
* Patient records with contact info, documented drug allergies, and chronic condition tags.
* Individual credit limits and real-time outstanding Udhaar tracking.
* **1-Click Repayment Collection**: Record settlements via Cash/UPI/Card with instant balance reduction.
* **Running Ledger Drawer**: Chronological transaction history of all credit sales and payments.
* **Doctor Registry**: Attending doctor directory with Medical Council registration numbers.

### 5. Prescriptions & Clinical Allergy Checker (`/prescriptions`)
* Upload and log doctor prescriptions with diagnosis and repeat refill allowances.
* **Clinical Safety Engine**: Automated verification cross-referencing prescribed drugs against the patient's documented allergies with bold **CRITICAL** alerts.

### 6. Statutory Controlled Drug Register (`/controlled-drugs`)
* Drugs & Cosmetics Rules 1945 statutory compliance for Schedule H, H1, and X drugs.
* Auto-recorded upon POS checkout of any scheduled drug.
* Filterable by schedule type and date range.
* **1-Click Print Register**: Formats the log into an inspection-ready register for government Drug Inspectors.

### 7. Inter-Branch Stock Transfers (`/transfers`)
* Multi-store logistics tracking inventory movements across retail outlets.
* Complete pipeline: `Draft` $\rightarrow$ `In-Transit` (stock deducted at source) $\rightarrow$ `Received` (restocked at destination) with batch numbers preserved.

### 8. Financial Analytics & Statutory GST Reports (`/reports`)
* Live KPI cards: Gross Sales, Gross Profit, Margin %, COGS, Tax Collected, and Counter Discounts.
* Visual tender distribution pie charts and Top Movers bar charts (Recharts).
* **HSN GST Summary Table**: Full HSN-wise tax breakdown formatted for **GSTR-1 Table 12 & GSTR-3B**.
* **Exports**: One-click **Download Sales CSV** and owner-only **Complete Store JSON Backup**.

### 9. Cash Daybook & Shift Reconciliation (`/ledger`)
* Active till monitoring: Opening float vs cash sales vs expected physical till.
* End-of-shift handover dialog calculating and recording physical cash discrepancies in the audit log.

---

## ⚡ Quick Start Guide

### Prerequisites
* **Python 3.11+** installed
* **Node.js 18+** with `npm` installed

### Step 1: Start Backend API (Flask)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python run.py
```
> The API starts on **`http://localhost:5000`** (Health check: `http://localhost:5000/health`).

### Step 2: Start Frontend Web App (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
> The web terminal opens on **`http://localhost:5173`**.

---

## ☁️ Supabase Database Setup

The platform is pre-configured to connect to hosted Supabase PostgreSQL.

In [`backend/.env`](backend/.env):
```env
FLASK_ENV=development
PORT=5000
DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
SUPABASE_URL=https://[PROJECT-REF].supabase.co
```

> **Note**: If your password contains special characters (like `@`), URL-encode them (e.g., `@` becomes `%40`).

To seed initial demo data into Supabase:
```powershell
cd backend
python -c "from app import create_app; from seeds.seed_data import seed_database; from seeds.seed_inventory import seed_inventory_data; app = create_app('development'); seed_database(app); seed_inventory_data(app)"
```

---

## 👥 Demo Accounts & RBAC Roles

The database includes 7 pre-seeded staff roles. On the login page (`/login`), click any role badge for **instant 1-click credential fill**:

| Role | Username | Password | Permitted Operations |
|---|---|---|---|
| **Store Owner** | `owner` | `Owner@123` | Full access across all branches, finance, settings, and backup exports |
| **Branch Manager** | `manager` | `Manager@123` | Counter oversight, void bills, sales returns, stock-take, GRN approvals |
| **Registered Pharmacist** | `pharmacist` | `Pharmacist@123` | Dispense medicines, Schedule H/H1/X registers, prescription clinical review |
| **Billing Cashier** | `cashier` | `Cashier@123` | High-speed POS billing, barcode scanning, customer udhaar collection |
| **Inventory Clerk** | `inventory` | `Inventory@123` | Batch entries, GRN inwarding, barcode printing, stock adjustments |
| **Store Accountant** | `accountant` | `Accountant@123` | Customer credit ledgers, supplier payables, GST tax summaries |
| **Compliance Auditor** | `auditor` | `Auditor@123` | Read-only inspection of registers, invoices, and immutable audit logs |

---

## ⌨️ Keyboard Shortcuts Cheat-Sheet

| Shortcut | Description |
|---|---|
| <kbd>F2</kbd> | Direct focus to Product / Barcode Search Input |
| <kbd>F4</kbd> | Open Payment Tender Dialog |
| <kbd>F8</kbd> | Place Active Bill on Hold |
| <kbd>F9</kbd> | Open Held Bills Directory |
| <kbd>F10</kbd> | Open / Close Cash Register Shift Dialog |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Open Global Command Palette |
| <kbd>Esc</kbd> | Dismiss Active Modal / Clear Search |
| <kbd>Ctrl</kbd> + <kbd>P</kbd> | Print Active Thermal / A4 Receipt |

---

## 🧪 Automated Test Suite

The backend includes a comprehensive automated test suite verifying multi-tenancy, RBAC, FEFO stock allocation, DPCO price ceilings, sales returns, prescriptions, and statutory registers:

```powershell
cd backend
pytest tests -v
```

**Results: `26 passed in ~16s` (100% test passing rate)**.

---

## 📁 Project Directory Structure

```text
PharmacyProject_EP/
├── backend/
│   ├── app/
│   │   ├── models/            # SQLAlchemy database models (Organization, User, Product, Batch, Sales, Rx, Transfer)
│   │   ├── repositories/      # BaseRepository with multi-tenant org & branch scoping
│   │   ├── routes/            # Flask Blueprints (auth, inventory, batches, pos, customers, rx, reports, transfers)
│   │   ├── services/          # Business logic (pos_service, inventory_service, reports_service, etc.)
│   │   ├── utils/             # JWT decorators, RBAC guards, custom error handlers
│   │   └── config.py          # Environment configuration (Supabase & SQLite fallback)
│   ├── seeds/                 # Foundation database & pharmacy inventory seeders
│   ├── tests/                 # 26 automated pytest test cases
│   ├── requirements.txt       # Python dependencies (Flask, SQLAlchemy, psycopg 3, bcrypt)
│   └── run.py                 # Application entry point
├── frontend/
│   ├── src/
│   │   ├── components/        # UI components (3D Scene, Navbar, Sidebar, Modals, Camera Scanner)
│   │   ├── context/           # React context (AuthContext, OfflineContext)
│   │   ├── pages/             # Page views (POSPage, InventoryPage, PrescriptionsPage, ReportsPage, etc.)
│   │   ├── services/          # Frontend API client (Axios-free fetch wrapper)
│   │   └── types/             # TypeScript interfaces for all pharmacy entities
│   ├── package.json           # Node dependencies (React 19, Tailwind v4, Three.js, Recharts)
│   └── vite.config.ts         # Vite bundler configuration
├── docs/                      # Full API specifications and architecture documentation
├── USER_GUIDE.md              # Complete end-user manual and operational workflows
└── README.md                  # This file
```

---

## 📜 License
Built for **Shree Vinayaka Medicals & General Store**. All rights reserved. Complies with Indian Drugs & Cosmetics Rules 1945.
