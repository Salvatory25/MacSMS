# MacRoll PostgreSQL Database Schema

All schema changes are managed strictly via imperative SQL migrations in `supabase/migrations/`:

1. `20261121000001_core_platform_geography_company.sql`
2. `20261121000002_workforce_attendance_leave.sql`
3. `20261121000003_payroll_compliance_finance_hr_modules.sql`
4. `20261121000004_rls_policies_and_payroll_engine_functions.sql`

---

## Core Domains & Tables

### 1. Geography (`currencies`, `countries`, `jurisdictions`, `country_settings`)
- Stores ISO currency definitions (`TZS`, `KES`, `UGX`, `RWF`, `USD`), rounding modes, country labour standards, and distinct statutory jurisdictions (`TZ-MAINLAND`, `TZ-ZANZIBAR`, `KE-NATIONAL`, `UG-NATIONAL`, `RW-NATIONAL`).

### 2. Platform & Commercial SaaS (`tenants`, `subscription_plans`, `subscriptions`, `invoices`, `payments`, `support_tickets`, `platform_announcements`, `super_admin_access_grants`)
- Tracks tenant lifecycle (`TRIAL`, `ACTIVE`, `GRACE_PERIOD`, `SUSPENDED`, `EXPIRED`) without deleting tenant records upon expiry.
- `super_admin_access_grants` enforces time-limited, explicitly authorized support access so Platform Super Admins cannot inspect private payroll records by default.

### 3. Company & Organization (`companies`, `legal_entities`, `branches`, `company_settings`, `departments`, `job_grades`, `positions`, `work_locations`)
- Supports multiple legal entities and branches per tenant, enabling a single organization to run both Mainland Tanzania (`NSSF`) and Zanzibar (`ZSSF`) payrolls.

### 4. Security & RBAC (`profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, `approval_workflows`)
- 24 granular permissions mapped across 10 default roles and custom tenant roles.

### 5. Workforce & Compensation (`employees`, `emergency_contacts`, `contract_templates`, `employee_contracts`, `employee_documents`, `employee_history`, `salary_structures`, `salary_components`, `employee_compensation`, `allowances`)
- Unique constraints on `(tenant_id, employee_number)` and `(tenant_id, work_email)`.

### 6. Attendance & Leave (`shifts`, `work_schedules`, `attendance_records`, `attendance_adjustments`, `leave_types`, `leave_policies`, `leave_balances`, `leave_requests`, `leave_approvals`)
- Generated `available_days` column on `leave_balances`.

### 7. Statutory Compliance & Payroll (`statutory_rules`, `statutory_rule_versions`, `tax_brackets`, `payroll_periods`, `payroll_runs`, `payroll_run_employees`, `payroll_items`, `payslips`, `payroll_approvals`, `payroll_adjustments`, `contribution_records`)
- All monetary columns use `NUMERIC(15,2)`.
- Database trigger `trg_protect_locked_payroll_runs` prevents any mutation or deletion of finalized/locked payroll records.

### 8. Finance, Talent & Audit (`employee_loans`, `loan_repayments`, `payment_batches`, `payment_records`, `performance_cycles`, `performance_goals`, `performance_reviews`, `job_vacancies`, `job_applicants`, `onboarding_checklists`, `benefit_plans`, `employee_benefits`, `expense_claims`, `training_courses`, `training_enrollments`, `announcements`, `notifications`, `notification_preferences`, `audit_logs`, `security_events`)
- Unique constraint `UNIQUE (loan_id, payroll_period_id)` on `loan_repayments` prevents duplicate loan deductions.
- Trigger `trg_immutable_audit_logs` prevents any `UPDATE` or `DELETE` on `audit_logs`.
