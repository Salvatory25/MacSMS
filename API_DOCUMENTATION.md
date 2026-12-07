# MacRoll API & Server RPC Documentation

MacRoll exposes its backend operations through **Supabase PostgreSQL Stored Procedures (RPCs)**, **Row-Level-Security-Protected Data API Endpoints**, and **Supabase Edge Functions**.

---

## 1. PostgreSQL Server-Side RPCs

### `public.calculate_statutory_paye(p_jurisdiction_id, p_payroll_date, p_taxable_income, p_is_primary_employment)`
- **Returns:** `NUMERIC(15,2)`
- **Description:** Resolves the active, `VERIFIED`, and `APPROVED` income tax rule version for `p_jurisdiction_id` on `p_payroll_date` and computes exact progressive PAYE tax.

### `public.execute_server_payroll_calculation(p_payroll_run_id, p_actor_user_id)`
- **Returns:** `JSONB` (`{ "status": "CALCULATED", "payroll_run_id": "..." }`)
- **Required Permission:** `payroll.create`
- **Description:** Evaluates all active employees in the payroll run's legal entity, computes base pay, allowances, approved overtime (`1.5x`/`2.0x`), unpaid leave deductions, NSSF/ZSSF employee share, chargeable taxable income, PAYE, HESLB (`15%` basic), deduplicated loan installments, and separated employer contributions (NSSF/ZSSF Employer, SDL `3.5%`, WCF `0.5%`), then logs a `PAYROLL_CALCULATED` audit event.

### `public.approve_server_payroll_run(p_payroll_run_id, p_approver_user_id, p_comments)`
- **Returns:** `JSONB` (`{ "status": "APPROVED", "payroll_run_id": "..." }`)
- **Required Permission:** `payroll.approve`
- **Security Gate:** Enforces `company_settings.enforce_dual_payroll_approval` (`prepared_by <> p_approver_user_id`).

### `public.finalize_server_payroll_run(p_payroll_run_id, p_finalizer_user_id)`
- **Returns:** `JSONB` (`{ "status": "FINALIZED", "payroll_run_id": "...", "payment_batch_id": "..." }`)
- **Required Permission:** `payroll.finalize`
- **Description:** Generates official employee payslips, records loan repayments, creates the Bank EFT / Mobile Money payment batch, and permanently locks the payroll run and period (`is_locked = TRUE`).

---

## 2. Supabase Edge Functions

### `POST /functions/v1/payroll-engine`
- **Headers:** `Authorization: Bearer <supabase_user_jwt>`
- **Payload:**
  ```json
  {
    "action": "CALCULATE" | "APPROVE" | "FINALIZE",
    "payroll_run_id": "uuid",
    "comments": "Verified statutory schedule"
  }
  ```

### `POST /functions/v1/notification-dispatcher`
- **Headers:** `Authorization: Bearer <supabase_user_jwt>`
- **Payload:**
  ```json
  {
    "tenant_id": "uuid",
    "recipient_user_id": "uuid",
    "event_type": "PAYSLIP_PUBLISHED",
    "channel": "IN_APP" | "SMS" | "EMAIL",
    "title": "Payslip Available",
    "message": "Your monthly payslip is ready."
  }
  ```
- **External Gateway Behavior:** If `SMS_PROVIDER_API_KEY` or `SMTP_API_KEY` is not yet configured in environment secrets, records the notification with `delivery_status = 'PROVIDER_UNCONFIGURED'` and returns the exact missing variable name without fabricating delivery success.
