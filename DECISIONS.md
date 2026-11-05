# Architectural Decisions Record (ADR)
## Shree Vinayaka Medicals & General Store

This document records the architectural and design decisions established for the Shree Vinayaka Medicals & General Store platform.

---

### Decision 1: Monorepo Organization and Layered Architecture
* Context: The platform requires high reliability, multi-branch scaling, and strict healthcare compliance without unnecessary infrastructure complexity (no Redis, Docker, or Celery).
* Choice: Monorepo with `/backend`, `/frontend`, and `/docs`.
* Backend Pattern: `routes (blueprints) -> services (business logic) -> repositories -> models`.
* Rule: Zero business logic in routes. Routes merely validate HTTP inputs, call service methods, and format responses.

### Decision 2: Multi-Tenancy and Branch Isolation via Base Repository
* Context: Every tenant table belongs to an organization, and counter operations must be isolated by branch.
* Choice: Multi-tenant scoping (`organization_id`, `branch_id`, `version`, `deleted_at`) is enforced automatically in `BaseRepository`. Query scoping is never left to ad-hoc route queries, preventing cross-tenant data leaks.
* Conflict Detection: Integer `version` column increments on each update for optimistic concurrency checks.

### Decision 3: Database & Driver Strategy
* Context: Supabase (hosted PostgreSQL) in Mumbai region (`ap-south-1`) is the primary production and staging database.
* Choice: SQLAlchemy 2.0 with the modern `psycopg` (v3) binary driver (`postgresql+psycopg://...`). For offline local automated unit tests, an in-memory SQLite configuration is supported seamlessly by the same repository layer.
* Fuzzy Search: Supabase `pg_trgm` extension is enabled for high-speed typo-tolerant drug and salt search.

### Decision 4: Financial Precision (No Floating Point Numbers)
* Context: Rounding errors in GST calculations and financial transactions violate tax laws and accounting standards.
* Choice: All monetary fields are strictly stored as `Numeric(12,2)` or integer paise. Floating-point types are prohibited across models and calculation services.

### Decision 5: Role-Based Access Control (RBAC)
* Context: Indian pharmacies operate with strict division of responsibilities (owner, branch manager, registered pharmacist, cashier, stock clerk, accountant, auditor).
* Choice: Granular permissions table with role-permission mappings stored in database. Enforced in backend via `@permission_required` and `@role_required` decorators, and mirrored in frontend via `ProtectedRoute` and UI permission guards.
* System Owner Bypass: The store owner role possesses administrative override across all permissions.

### Decision 6: Immutable Audit Logging
* Context: Drugs & Cosmetics Rules and tax auditing require an unalterable history of price edits, discounts, deletions, and controlled drug movements.
* Choice: Dedicated `AuditLog` table and `AuditService` that capture action, user ID, IP address, user agent, timestamps, and serialized JSON diffs (`old_values`, `new_values`).

### Decision 7: AI Modules Deferred
* Context: In accordance with project instructions, all AI features (LLM assistant, demand forecasting, OCR, anomaly detection, voice billing) are deferred to a later stage.
* Choice: Codebase is organized modularly so AI tool-calling services can connect to the existing service layer without modifying existing billing or inventory code.

### Decision 8: FEFO Batch Auto-Allocation & Drug Price Control (DPCO)
* Context: Selling medicines above the printed MRP violates the Drug Price Control Order (DPCO), and selling near-expiry or expired batches causes patient risk and financial loss.
* Choice: At POS counter checkout, if a cashier does not pick a batch manually, the system auto-picks the earliest expiring batch (`FEFO: expiry_date ASC NULLS LAST`). If an operator attempts to bill a unit price above the batch MRP, the transaction is rejected with HTTP 422. Non-medicine goods (general items) have `expiry_date: null` and are dispatched normally.

### Decision 9: Sequential Tax Invoices & Shift Reconciliation
* Context: GST rules require sequential invoice numbers per financial year (April–March) per branch without gaps (`INV-<BRANCH>-<FY>-<SEQ>`).
* Choice: Invoices increment per Indian FY. Every cashier shift starts with an opening float (`CashRegisterSession`) and ends with an actual physical cash count that automatically calculates expected closing balance vs counted cash discrepancy to prevent counter leakage.
