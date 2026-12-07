# MacRoll Project Architecture

## 1. Multi-Tenant & Multi-Country Domain Design

MacRoll separates its **Core HRMS & Payroll Processing Engine** from **Country & Jurisdiction Compliance Modules**:

```
+-----------------------------------------------------------------------+
|                        MACROLL CLIENT INTERFACES                      |
|  1. Platform Super Admin   2. Company Admin   3. HR/Finance   4. ESS  |
+-----------------------------------------------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|                 AUTHORITATIVE SERVER & SECURITY LAYER                 |
|  - Supabase Auth & JWT Session Validation                             |
|  - Granular RBAC (24 Permissions across 10 System & Custom Roles)     |
|  - Dual-Control Separation of Duties (Preparer != Approver)           |
+-----------------------------------------------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|          CORE WORKFORCE & DECIMAL-SAFE PAYROLL ENGINE                 |
|  - Employees, Contracts, Attendance, Overtime, Leave, Loans           |
|  - Effective-Dated Statutory Rule Resolver                            |
|  - PostgreSQL NUMERIC(15,2) Stored Procedures & Immutable Audit Logs  |
+-----------------------------------------------------------------------+
                                    |
          +-------------------------+-------------------------+
          |                         |                         |
          v                         v                         v
+-------------------+     +-------------------+     +-------------------+
| TANZANIA MAINLAND |     | TANZANIA ZANZIBAR |     | EAST AFRICA READY |
| TRA PAYE, NSSF    |     | TRA/ZRB PAYE,     |     | Kenya, Uganda,    |
| 10%/10%, SDL 3.5% |     | ZSSF 7%/14%,      |     | Rwanda interfaces |
| WCF 0.5%, HESLB   |     | SDL 3.5%, HESLB   |     | (Gated until      |
| 15%               |     | 15%               |     | verified)         |
+-------------------+     +-------------------+     +-------------------+
```

## 2. Directory Organization

- `src/components/`: Reusable UI primitives (`Badge`, `Modal`) and permission-filtered `AppShell`.
- `src/contexts/MacRollContext.tsx`: Multi-tenant state, RBAC enforcement, separation-of-duties checks, and audit trail recording.
- `src/modules/`: Modular domain implementations (`dashboard`, `super-admin`, `employees`, `organization`, `payroll`, `attendance-leave`, `talent-operations`, `reports-audit`, `ess`).
- `src/services/payrollEngine.ts`: Decimal-safe statutory rule resolution and payroll calculation engine.
- `supabase/migrations/`: Versioned PostgreSQL migrations (`001` through `004`).
- `supabase/functions/`: Supabase Edge Functions (`payroll-engine`, `notification-dispatcher`).
- `supabase/tests/`: Real PostgreSQL (`@electric-sql/pglite`) migration, trigger, and stored procedure integration tests.
