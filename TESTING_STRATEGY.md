# MacRoll Quality Assurance & Testing Strategy

MacRoll uses **Vitest**, **React Testing Library**, and **@electric-sql/pglite** (real WebAssembly PostgreSQL 17) for automated verification.

---

## 1. Test Suites

### A. Independent Statutory Payroll Validation (`src/test/payrollEngine.test.ts`)
- Verifies all 5 TRA Resident Monthly PAYE tax bands and exact boundary transitions (`0`, `270,000`, `370,000`, `520,000`, `620,000`, `760,000`, `860,000`, `1,000,000`, `1,350,000`, and `5,085,000` TZS).
- Verifies effective-dated historical rule resolution (`4.0%` SDL in June 2023 vs `3.5%` SDL from July 2023 onward).
- Verifies refusal to execute payroll for unverified country rules (`KE-NATIONAL`).
- Verifies Mainland Tanzania (`NSSF 10%/10%`) vs Zanzibar (`ZSSF 7%/14%`) calculations and strict separation of employer contributions from employee net pay.
- Verifies overtime (`1.5x`), loan repayment deduplication within the same payroll period, SDL `< 10` headcount exemption, and missing TIN exception flagging.

### B. Cross-Tenant Security, RBAC & Separation of Duties (`src/test/securityAndWorkflows.test.tsx`)
- Verifies Company A (`Kilimanjaro Agro-Processing Ltd`) cannot read Company B (`Zanzibar Blue Spice Logistics Ltd`) employees or payslips.
- Verifies an employee (`Juma Mwinyi`) can only read their own payslip and cannot read another employee's payslip (`Neema Mushi`).
- Verifies HR Manager without `payroll.view` cannot access payroll runs.
- Verifies Separation of Duties: Payroll Officer (`Baraka Ndosi`) can prepare/calculate a payroll run, cannot approve their own payroll run, and cannot finalize payroll; Finance Officer (`Godfrey Kimaro`) approves and finalizes/locks the run.
- Verifies Platform Super Admin sees zero private employee payslips by default until a Company Owner issues an explicit, time-limited `SuperAdminAccessGrant`.

### C. PostgreSQL Migration, Stored Procedure & Trigger Integration (`supabase/tests/postgres_rls_and_payroll.test.ts`)
- Executes all 4 SQL migrations in an actual PostgreSQL engine (`PGlite`).
- Tests `public.calculate_statutory_paye` stored procedure accuracy in `NUMERIC(15,2)`.
- Tests `trg_immutable_audit_logs` blocking `UPDATE` and `DELETE` on `public.audit_logs`.
- Tests `trg_prevent_super_admin_escalation` blocking unauthorized privilege escalation on `public.profiles`.
