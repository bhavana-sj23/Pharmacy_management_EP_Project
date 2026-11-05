# System Architecture
## Shree Vinayaka Medicals & General Store

### 1. Overview
Shree Vinayaka Medicals & General Store is a production-grade pharmacy and general retail platform designed for Indian medical stores. The system enforces regulatory compliance (Drugs & Cosmetics Rules 1945, GSTIN, Schedule H/H1/X controlled drug registers), multi-branch inventory, and high-speed counter billing.

### 2. Monorepo Structure
```text
/
├── backend/
│   ├── app/
│   │   ├── config.py              # Environment and database configuration
│   │   ├── __init__.py            # Application factory (Flask, CORS, JWT, APScheduler)
│   │   ├── models/                # SQLAlchemy database entities
│   │   │   ├── base.py            # BaseModel (UUID, multi-tenant scoping, soft delete)
│   │   │   ├── organization.py    # Organization, Branch, Setting
│   │   │   ├── user.py            # User, Role, Permission, RBAC mappings
│   │   │   └── audit.py           # AuditLog entity
│   │   ├── repositories/          # BaseRepository with automatic org and branch scoping
│   │   ├── services/              # Business logic layer (Auth, RBAC, Audit, Org, Users)
│   │   ├── routes/                # Blueprint routes under /api/v1 and /health
│   │   └── utils/                 # Standardized error handlers and decorators
│   ├── seeds/                     # Database seed scripts
│   ├── tests/                     # Pytest automated test suite
│   ├── requirements.txt           # Python backend dependencies
│   ├── run.py                     # Entry point for development server
│   └── .env.example               # Environment variables template
├── frontend/
│   ├── src/
│   │   ├── components/            # Layout (Sidebar, TopNavbar, CommandPalette, ProtectedRoute)
│   │   ├── context/               # AuthContext and OfflineContext
│   │   ├── pages/                 # Login, Dashboard, Settings, Staff, Audit, POS
│   │   ├── services/              # Typed API client with JWT interception
│   │   ├── types/                 # Shared TypeScript interfaces
│   │   ├── App.tsx                # Client-side router configuration
│   │   └── main.tsx               # Vite entry point
│   └── public/logo.png            # Official store logo asset
└── docs/                          # Architectural and API specifications
```

### 3. Backend Layering Rules
* **Routes (`/backend/app/routes`)**: Receive HTTP requests, perform schema validation, extract user claims from JWT, invoke service methods, and return uniform JSON responses.
* **Services (`/backend/app/services`)**: Encapsulate all business rules, transactions, permission validation, password hashing, and audit log generation.
* **Repositories (`/backend/app/repositories`)**: Encapsulate database interactions with automatic multi-tenant scoping (`organization_id`), branch filtering, and soft delete exclusions (`deleted_at IS NULL`).
* **Models (`/backend/app/models`)**: Declarative SQLAlchemy models. All entities inherit from `BaseModel`.

### 4. Security & RBAC Model
The platform defines 7 distinct system roles:
1. **Owner**: Unrestricted administrative, financial, and operational access across all branches.
2. **Branch Manager**: Counter oversight, staff management, inventory adjustments, and discount approvals.
3. **Pharmacist**: Prescription validation, controlled drug dispensing (Schedule H/H1/X), and patient consultation.
4. **Cashier**: High-speed counter billing, payment collection (Cash, UPI, Card), and invoice generation.
5. **Inventory Clerk**: Batch inwarding, goods receipt notes (GRN), and physical stock audits.
6. **Accountant**: Customer credit (udhaar) reconciliation, vendor payables, and statutory tax summaries.
7. **Auditor**: Read-only oversight across sales records, tax invoices, and audit logs.

