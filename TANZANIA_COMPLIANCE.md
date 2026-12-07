# Tanzania Statutory Compliance Specification

MacRoll implements an effective-dated, versioned statutory rule engine for **Mainland Tanzania** and **Zanzibar**, grounded in official Tanzanian legislation.

---

## 1. Mainland Tanzania (`TZ-MAINLAND`)

### 1.1 Resident Monthly PAYE (Tanzania Revenue Authority — Income Tax Act Cap 332 First Schedule)
Chargeable income is calculated **after** deducting the employee's statutory pension contribution:

| Band | Monthly Chargeable Income (TZS) | Tax Rate / Formula |
| :--- | :--- | :--- |
| **1** | `0.00` to `270,000.00` | `NIL (0%)` |
| **2** | Exceeding `270,000.00` up to `520,000.00` | `8%` of the amount exceeding `TZS 270,000.00` |
| **3** | Exceeding `520,000.00` up to `760,000.00` | `TZS 20,000.00` + `20%` of the amount exceeding `TZS 520,000.00` |
| **4** | Exceeding `760,000.00` up to `1,000,000.00` | `TZS 68,000.00` + `25%` of the amount exceeding `TZS 760,000.00` |
| **5** | Exceeding `1,000,000.00` | `TZS 128,000.00` + `30%` of the amount exceeding `TZS 1,000,000.00` |

### 1.2 National Social Security Fund (`NSSF` — Cap 50)
- **Total Contribution:** `20%` of gross monthly emoluments.
- **Employee Deduction:** `10%`
- **Employer Contribution:** `10%` (not deducted from employee salary).

### 1.3 Skills and Development Levy (`SDL` — VETA Act Cap 82 & Finance Act 2023)
- **Employer Contribution:** `3.5%` of gross monthly cash emoluments (reduced from `4.0%` effective 1 July 2023).
- **Threshold:** Applicable to employers with **10 or more employees**.
- **Historical Rule Support:** MacRoll includes version 1 (`2020-07-01` to `2023-06-30` at `4.0%`) and version 2 (`2023-07-01` onward at `3.5%`) so historical payroll runs use the exact rate in force during that period.

### 1.4 Workers Compensation Fund (`WCF` — Cap 263 & Finance Act 2021)
- **Employer Contribution:** `0.5%` of gross monthly cash earnings.

### 1.5 Higher Education Students Loans Board (`HESLB` — Cap 178)
- **Employee Deduction:** `15%` of **Basic Monthly Salary** for employees who are HESLB loan beneficiaries.

---

## 2. Zanzibar (`TZ-ZANZIBAR`)

- **PAYE:** Administered by TRA Zanzibar using resident monthly progressive bands after pension deduction.
- **Zanzibar Social Security Fund (`ZSSF` — Act No. 2 of 2005):**
  - **Employee Deduction:** `7%` of gross emoluments.
  - **Employer Contribution:** `14%` of gross emoluments.
- **Skills Development Levy (`ZRB`):** `3.5%` employer contribution for employers with `>= 10` employees.
- **HESLB:** `15%` employee deduction from basic salary for loan beneficiaries.

---

## 3. East Africa Multi-Country Expansion Safeguard
Jurisdiction interfaces for **Kenya (`KE-NATIONAL`)**, **Uganda (`UG-NATIONAL`)**, and **Rwanda (`RW-NATIONAL`)** are pre-modeled in `public.jurisdictions` with `is_verified = FALSE` and `is_active = FALSE`. The payroll engine explicitly refuses to execute production payroll calculations for any jurisdiction lacking `VERIFIED` and `APPROVED` statutory rules.
