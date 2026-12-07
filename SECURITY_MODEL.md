# MacRoll Defense-in-Depth Security Model

## 1. Multi-Tenant Row Level Security (RLS)
Every tenant-owned table has PostgreSQL Row Level Security enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) and enforces `tenant_id = public.current_app_tenant_id()` on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.

## 2. Employee Self-Service Isolation
Employees signed in with the `EMPLOYEE` role can only read their own employee record, their own published payslips (`e.user_id = public.current_app_user_id()`), their own leave balances/requests, and documents marked `is_employee_visible = TRUE`.

## 3. Zero-Trust Platform Super Admin Privacy Guard
Platform Super Administrators manage tenant subscriptions and commercial plans but **do not** have automatic read access to private employee payslips. Access is granted only when a tenant's Company Owner/Admin explicitly creates a time-limited, audited `super_admin_access_grants` record with scope `PAYROLL_DIAGNOSTIC_READONLY` and `expires_at > NOW()`.

## 4. Separation of Duties in Payroll Approval
Both PostgreSQL function `approve_server_payroll_run` and the application service layer check `company_settings.enforce_dual_payroll_approval`. When enabled (the default), the user who prepared/calculated a payroll run (`prepared_by`) is blocked from approving their own payroll run (`SEPARATION_OF_DUTIES_VIOLATION`).

## 5. Protection Against Privilege Escalation
PostgreSQL trigger `trg_prevent_super_admin_escalation` on `public.profiles` blocks any non-super-admin from setting `is_platform_super_admin = TRUE`.

## 6. Private Document Storage
Employee documents are stored in the private bucket `private-employee-documents` (`public = false` in `supabase/config.toml`) with strict MIME-type (`application/pdf`, `image/png`, `image/jpeg`, `docx`) and file-size (`<= 10 MB`) constraints.

## 7. Immutable Forensic Audit Trail
Every sensitive operation writes a before/after snapshot to `public.audit_logs`. PostgreSQL trigger `trg_immutable_audit_logs` raises a `SECURITY_VIOLATION` exception on any attempt to update or delete an audit log row.
