# MacRoll Authoritative Payroll Engine

## 1. Decimal-Safe Financial Arithmetic
MacRoll never uses IEEE-754 floating-point math for financial calculations:
- **PostgreSQL Layer:** All monetary columns and stored procedures (`calculate_statutory_paye`, `execute_server_payroll_calculation`, `approve_server_payroll_run`, `finalize_server_payroll_run`) use `NUMERIC(15,2)` with `ROUND(..., 2)`.
- **Application Service Layer:** Uses `decimal.js` configured with `precision: 28` and `Decimal.ROUND_HALF_UP`.

## 2. End-to-End Payroll Calculation Pipeline
For each eligible employee in a payroll period and legal entity:
1. **Retrieve Base & Allowances:** Basic Salary, Housing, Transport, Communication, Medical, and other taxable/non-taxable allowances.
2. **Retrieve Approved Overtime:** Normal overtime hours (`1.5x` hourly rate) and Holiday overtime hours (`2.0x` hourly rate) based on standard 176 monthly hours (`ELRA Cap 366`).
3. **Retrieve Approved Unpaid Leave:** Pro-rata deduction (`Basic Salary / 22 working days * unpaid_days`).
4. **Compute Gross Emoluments:** Sum of earnings less unpaid leave deduction.
5. **Compute Statutory Employee Pension:**
   - Mainland Tanzania (`NSSF`): `10%` of Gross Emoluments.
   - Zanzibar (`ZSSF`): `7%` of Gross Emoluments.
6. **Determine Chargeable Taxable Income:** `Gross Taxable Emoluments - Statutory Employee Pension`.
7. **Compute Progressive PAYE:** Resolved dynamically from verified effective-dated tax brackets for the jurisdiction.
8. **Compute HESLB Deduction:** `15%` of **Basic Salary** for employees marked `has_heslb_loan = TRUE`.
9. **Compute Loan / Advance Installment:** Deducts active loan installment only if no `loan_repayments` record exists for `(loan_id, payroll_period_id)` (preventing duplicate deductions).
10. **Compute Employer Statutory Contributions (Separated from Employee Net Pay):**
    - Employer Pension: `10%` NSSF (Mainland) or `14%` ZSSF (Zanzibar).
    - Skills and Development Levy (`SDL`): `3.5%` of gross cash emoluments when active legal entity headcount `>= 10`.
    - Workers Compensation Fund (`WCF`): `0.5%` of gross cash emoluments.
11. **Exception Validation:** Flags missing TRA TIN, missing NSSF/ZSSF number, missing bank account number, or Net Pay falling below the statutory `1/3` basic salary take-home floor.

## 3. Finalization & Financial Locking
Once a payroll run is `APPROVED` and then `FINALIZED`:
- `is_locked = TRUE` is set on `payroll_runs`, `payroll_run_employees`, and `payroll_periods`.
- Trigger `trg_protect_locked_payroll_runs` blocks any subsequent modification or deletion.
- Official numbered payslips (`PS-<RUN>-<EMP>`), loan repayment ledger entries, and Bank EFT / Mobile Money payment batches are generated atomically.
