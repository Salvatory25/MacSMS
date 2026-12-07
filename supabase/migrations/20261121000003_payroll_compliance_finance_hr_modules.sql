-- ============================================================================
-- MACROLL ENTERPRISE HRMS & PAYROLL SAAS PLATFORM
-- Migration 003: Compliance, Payroll Engine, Loans, Performance, Recruitment,
--                Benefits, Expenses, Training, Notifications & Immutable Audit
-- ============================================================================

-- ============================================================================
-- 1. STATUTORY COMPLIANCE DOMAIN (EFFECTIVE-DATED & VERSIONED)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.statutory_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  jurisdiction_id UUID NOT NULL REFERENCES public.jurisdictions(id),
  rule_code VARCHAR(50) NOT NULL, -- e.g., 'TZ_MAINLAND_PAYE', 'TZ_MAINLAND_NSSF_EE', 'TZ_MAINLAND_SDL'
  rule_name VARCHAR(150) NOT NULL,
  statutory_body VARCHAR(120) NOT NULL, -- TRA, NSSF, PSSSF, WCF, HESLB, ZRB, ZSSF
  obligation_type VARCHAR(30) NOT NULL CHECK (obligation_type IN ('EMPLOYEE_DEDUCTION', 'EMPLOYER_CONTRIBUTION')),
  category VARCHAR(30) NOT NULL CHECK (category IN ('INCOME_TAX', 'PENSION', 'SKILLS_LEVY', 'WORKERS_COMPENSATION', 'STUDENT_LOAN', 'HEALTH_INSURANCE', 'OTHER')),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (jurisdiction_id, rule_code)
);

CREATE TABLE IF NOT EXISTS public.statutory_rule_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  statutory_rule_id UUID NOT NULL REFERENCES public.statutory_rules(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  effective_from DATE NOT NULL,
  effective_to DATE,
  calculation_method VARCHAR(35) NOT NULL CHECK (calculation_method IN ('PROGRESSIVE_BRACKETS', 'FLAT_PERCENTAGE', 'FIXED_AMOUNT', 'TIERED_CAP')),
  rate_percentage NUMERIC(7,4) NOT NULL DEFAULT 0.0000,
  contribution_basis VARCHAR(35) NOT NULL CHECK (contribution_basis IN ('TAXABLE_INCOME_AFTER_PENSION', 'GROSS_EMOLUMENTS', 'BASIC_SALARY', 'GROSS_CASH_EMOLUMENTS')),
  threshold_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  min_employer_headcount SMALLINT NOT NULL DEFAULT 1, -- e.g. SDL requires >= 10 employees
  min_contribution NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  max_contribution NUMERIC(15,2),
  exemptions_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_reference TEXT NOT NULL, -- Official Act / Finance Act / TRA Public Notice citation
  verification_status VARCHAR(25) NOT NULL DEFAULT 'DRAFT' CHECK (verification_status IN ('DRAFT', 'VERIFIED', 'SUPERSEDED', 'REVOKED')),
  approval_status VARCHAR(25) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  verified_by UUID REFERENCES public.profiles(id),
  approved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (statutory_rule_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.tax_brackets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_version_id UUID NOT NULL REFERENCES public.statutory_rule_versions(id) ON DELETE CASCADE,
  bracket_order SMALLINT NOT NULL CHECK (bracket_order >= 1),
  min_income NUMERIC(15,2) NOT NULL CHECK (min_income >= 0),
  max_income NUMERIC(15,2), -- NULL means no upper limit
  base_tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (base_tax_amount >= 0),
  marginal_rate_percentage NUMERIC(7,4) NOT NULL CHECK (marginal_rate_percentage >= 0 AND marginal_rate_percentage <= 100),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rule_version_id, bracket_order)
);

-- ============================================================================
-- 2. PAYROLL ENGINE DOMAIN (DECIMAL-SAFE NUMERIC(15,2) ARITHMETIC)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payroll_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_entity_id UUID REFERENCES public.legal_entities(id) ON DELETE RESTRICT,
  period_code VARCHAR(30) NOT NULL, -- e.g., '2026-11'
  name VARCHAR(100) NOT NULL,
  frequency VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (frequency IN ('MONTHLY', 'BIWEEKLY', 'WEEKLY', 'OFF_CYCLE')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  pay_date DATE NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PROCESSING', 'APPROVED', 'FINALIZED', 'LOCKED')),
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  locked_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, period_code)
);

CREATE TABLE IF NOT EXISTS public.payroll_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_period_id UUID NOT NULL REFERENCES public.payroll_periods(id) ON DELETE RESTRICT,
  legal_entity_id UUID NOT NULL REFERENCES public.legal_entities(id) ON DELETE RESTRICT,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  jurisdiction_id UUID NOT NULL REFERENCES public.jurisdictions(id) ON DELETE RESTRICT,
  run_number VARCHAR(50) NOT NULL,
  run_type VARCHAR(30) NOT NULL DEFAULT 'REGULAR' CHECK (run_type IN ('REGULAR', 'SUPPLEMENTARY', 'FINAL_SETTLEMENT', 'RETROACTIVE')),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),

  -- Summary Totals (Always computed from payroll_run_employees in NUMERIC(15,2))
  employee_count INTEGER NOT NULL DEFAULT 0,
  total_basic_salary NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_allowances NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_overtime NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_bonuses NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_gross_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_taxable_income NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_paye NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_employee_pension NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_heslb NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_loan_deductions NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_other_deductions NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_deductions NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_net_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,

  -- Employer Contributions (Separate from employee deductions!)
  total_employer_pension NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_sdl NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_wcf NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_employer_contributions NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_payroll_cost NUMERIC(15,2) GENERATED ALWAYS AS (total_gross_pay + total_employer_contributions) STORED,

  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'CALCULATED', 'PENDING_APPROVAL', 'APPROVED', 'FINALIZED', 'LOCKED', 'REJECTED')),
  exceptions_count INTEGER NOT NULL DEFAULT 0,
  exceptions_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  applied_rule_versions JSONB NOT NULL DEFAULT '{}'::jsonb,

  prepared_by UUID NOT NULL REFERENCES public.profiles(id),
  submitted_at TIMESTAMPTZ,
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ,
  finalized_by UUID REFERENCES public.profiles(id),
  finalized_at TIMESTAMPTZ,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, run_number)
);

CREATE TABLE IF NOT EXISTS public.payroll_run_employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_run_id UUID NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),

  -- Attendance & Leave Metrics
  paid_days NUMERIC(5,2) NOT NULL DEFAULT 22.00,
  unpaid_leave_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  absent_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  overtime_normal_hours NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  overtime_holiday_hours NUMERIC(6,2) NOT NULL DEFAULT 0.00,

  -- Earnings Breakdown
  basic_salary NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  housing_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  transport_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  communication_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  medical_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  overtime_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  bonus_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  commission_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  retroactive_adjustment NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  other_taxable_earnings NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  other_nontaxable_earnings NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  gross_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,

  -- Statutory & Voluntary Deductions
  employee_pension NUMERIC(15,2) NOT NULL DEFAULT 0.00, -- NSSF/PSSSF 10%
  taxable_income NUMERIC(15,2) NOT NULL DEFAULT 0.00,   -- Gross Taxable - Employee Pension
  paye_tax NUMERIC(15,2) NOT NULL DEFAULT 0.00,         -- Progressive PAYE
  heslb_deduction NUMERIC(15,2) NOT NULL DEFAULT 0.00,  -- 15% of Basic Salary where applicable
  unpaid_leave_deduction NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  loan_repayment_deduction NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  salary_advance_deduction NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  other_deductions NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_deductions NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  net_pay NUMERIC(15,2) NOT NULL DEFAULT 0.00,

  -- Employer Contributions (Not deducted from employee net pay)
  employer_pension NUMERIC(15,2) NOT NULL DEFAULT 0.00, -- NSSF/PSSSF 10%
  employer_sdl NUMERIC(15,2) NOT NULL DEFAULT 0.00,     -- SDL 3.5% (if headcount >= threshold)
  employer_wcf NUMERIC(15,2) NOT NULL DEFAULT 0.00,     -- WCF 0.5%
  total_employer_contributions NUMERIC(15,2) NOT NULL DEFAULT 0.00,

  has_exception BOOLEAN NOT NULL DEFAULT FALSE,
  exception_message TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (payroll_run_id, employee_id)
);

CREATE TABLE IF NOT EXISTS public.payroll_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_run_employee_id UUID NOT NULL REFERENCES public.payroll_run_employees(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  item_code VARCHAR(50) NOT NULL,
  item_name VARCHAR(120) NOT NULL,
  item_type VARCHAR(30) NOT NULL CHECK (item_type IN ('EARNING', 'STATUTORY_DEDUCTION', 'VOLUNTARY_DEDUCTION', 'EMPLOYER_CONTRIBUTION')),
  amount NUMERIC(15,2) NOT NULL,
  is_taxable BOOLEAN NOT NULL DEFAULT TRUE,
  calculation_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payslips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_run_id UUID NOT NULL REFERENCES public.payroll_runs(id) ON DELETE RESTRICT,
  payroll_run_employee_id UUID NOT NULL UNIQUE REFERENCES public.payroll_run_employees(id) ON DELETE RESTRICT,
  payroll_period_id UUID NOT NULL REFERENCES public.payroll_periods(id) ON DELETE RESTRICT,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  payslip_number VARCHAR(60) NOT NULL UNIQUE,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  gross_pay NUMERIC(15,2) NOT NULL,
  taxable_income NUMERIC(15,2) NOT NULL,
  paye_tax NUMERIC(15,2) NOT NULL,
  employee_pension NUMERIC(15,2) NOT NULL,
  heslb_deduction NUMERIC(15,2) NOT NULL,
  total_deductions NUMERIC(15,2) NOT NULL,
  net_pay NUMERIC(15,2) NOT NULL,
  employer_contributions NUMERIC(15,2) NOT NULL,
  line_items_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  bank_details_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_published_to_employee BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payroll_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_run_id UUID NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
  step_order SMALLINT NOT NULL DEFAULT 1,
  approver_user_id UUID NOT NULL REFERENCES public.profiles(id),
  action VARCHAR(25) NOT NULL CHECK (action IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'FINALIZED')),
  comments TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payroll_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  target_payroll_period_id UUID NOT NULL REFERENCES public.payroll_periods(id) ON DELETE RESTRICT,
  adjustment_type VARCHAR(30) NOT NULL CHECK (adjustment_type IN ('RETROACTIVE_EARNING', 'BONUS', 'COMMISSION', 'DEDUCTION_CORRECTION', 'ADVANCE_RECOVERY')),
  title VARCHAR(150) NOT NULL,
  amount NUMERIC(15,2) NOT NULL,
  is_taxable BOOLEAN NOT NULL DEFAULT TRUE,
  reason TEXT NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('PENDING', 'APPROVED', 'APPLIED', 'CANCELLED')),
  created_by UUID REFERENCES public.profiles(id),
  approved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contribution_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_run_id UUID NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  statutory_body VARCHAR(60) NOT NULL, -- TRA, NSSF, WCF, HESLB
  obligation_type VARCHAR(30) NOT NULL,
  rule_version_id UUID REFERENCES public.statutory_rule_versions(id),
  basis_amount NUMERIC(15,2) NOT NULL,
  contribution_amount NUMERIC(15,2) NOT NULL,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  remittance_status VARCHAR(25) NOT NULL DEFAULT 'PENDING' CHECK (remittance_status IN ('PENDING', 'REMITTED')),
  remittance_reference VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. EMPLOYEE LOANS, ADVANCES & PAYMENT BATCHES DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.employee_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  loan_number VARCHAR(50) NOT NULL,
  loan_type VARCHAR(30) NOT NULL DEFAULT 'COMPANY_LOAN' CHECK (loan_type IN ('COMPANY_LOAN', 'SALARY_ADVANCE', 'EMERGENCY_LOAN')),
  principal_amount NUMERIC(15,2) NOT NULL CHECK (principal_amount > 0),
  annual_interest_rate NUMERIC(6,4) NOT NULL DEFAULT 0.0000 CHECK (annual_interest_rate >= 0),
  total_repayable_amount NUMERIC(15,2) NOT NULL CHECK (total_repayable_amount >= principal_amount),
  repayment_months SMALLINT NOT NULL CHECK (repayment_months >= 1),
  monthly_installment NUMERIC(15,2) NOT NULL CHECK (monthly_installment > 0),
  total_repaid_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (total_repaid_amount >= 0),
  outstanding_balance NUMERIC(15,2) GENERATED ALWAYS AS (
    GREATEST(total_repayable_amount - total_repaid_amount, 0.00)
  ) STORED,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  start_repayment_date DATE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'ACTIVE', 'COMPLETED', 'REJECTED', 'RESTRUCTURED')),
  reason TEXT,
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, loan_number)
);

-- Unique constraint on (loan_id, payroll_period_id) guarantees loan repayments are NEVER duplicated
CREATE TABLE IF NOT EXISTS public.loan_repayments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  loan_id UUID NOT NULL REFERENCES public.employee_loans(id) ON DELETE RESTRICT,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  payroll_period_id UUID REFERENCES public.payroll_periods(id) ON DELETE RESTRICT,
  payroll_run_id UUID REFERENCES public.payroll_runs(id) ON DELETE SET NULL,
  repayment_type VARCHAR(30) NOT NULL DEFAULT 'PAYROLL_DEDUCTION' CHECK (repayment_type IN ('PAYROLL_DEDUCTION', 'EARLY_REPAYMENT', 'MANUAL_SETTLEMENT')),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  repayment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (loan_id, payroll_period_id)
);

CREATE TABLE IF NOT EXISTS public.payment_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payroll_run_id UUID NOT NULL REFERENCES public.payroll_runs(id) ON DELETE RESTRICT,
  batch_number VARCHAR(60) NOT NULL UNIQUE,
  payment_channel VARCHAR(30) NOT NULL DEFAULT 'BANK_EFT' CHECK (payment_channel IN ('BANK_EFT', 'MOBILE_MONEY_BULK', 'CHEQUE')),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  total_amount NUMERIC(15,2) NOT NULL,
  recipient_count INTEGER NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'GENERATED' CHECK (status IN ('GENERATED', 'EXPORTED', 'PROCESSED')),
  generated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_batch_id UUID NOT NULL REFERENCES public.payment_batches(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  payslip_id UUID REFERENCES public.payslips(id) ON DELETE SET NULL,
  beneficiary_name VARCHAR(200) NOT NULL,
  bank_or_provider VARCHAR(120) NOT NULL,
  account_or_wallet_number VARCHAR(80) NOT NULL,
  amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  status VARCHAR(25) NOT NULL DEFAULT 'READY' CHECK (status IN ('READY', 'SENT', 'SETTLED', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. PERFORMANCE, RECRUITMENT, BENEFITS, EXPENSES & TRAINING DOMAINS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.performance_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  cycle_type VARCHAR(30) NOT NULL DEFAULT 'ANNUAL' CHECK (cycle_type IN ('QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'PROBATION')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'CALIBRATION', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.performance_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  cycle_id UUID NOT NULL REFERENCES public.performance_cycles(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  kpi_title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'OPERATIONAL',
  weight_percentage NUMERIC(5,2) NOT NULL DEFAULT 25.00 CHECK (weight_percentage > 0 AND weight_percentage <= 100),
  target_metric VARCHAR(150) NOT NULL,
  actual_achievement VARCHAR(150),
  completion_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (completion_percentage BETWEEN 0 AND 100),
  status VARCHAR(25) NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'ACHIEVED', 'AT_RISK')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.performance_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  cycle_id UUID NOT NULL REFERENCES public.performance_cycles(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  reviewer_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  self_rating NUMERIC(3,2) CHECK (self_rating BETWEEN 1.00 AND 5.00),
  manager_rating NUMERIC(3,2) CHECK (manager_rating BETWEEN 1.00 AND 5.00),
  final_score NUMERIC(4,2) CHECK (final_score BETWEEN 1.00 AND 5.00),
  self_assessment_notes TEXT,
  manager_evaluation_notes TEXT,
  training_recommendations TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'SELF_ASSESSMENT' CHECK (status IN ('SELF_ASSESSMENT', 'MANAGER_REVIEW', 'COMPLETED', 'ACKNOWLEDGED')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cycle_id, employee_id)
);

CREATE TABLE IF NOT EXISTS public.job_vacancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  requisition_code VARCHAR(40) NOT NULL,
  title VARCHAR(150) NOT NULL,
  employment_type VARCHAR(30) NOT NULL DEFAULT 'PERMANENT',
  openings_count SMALLINT NOT NULL DEFAULT 1 CHECK (openings_count >= 1),
  min_budget_salary NUMERIC(15,2),
  max_budget_salary NUMERIC(15,2),
  currency_code VARCHAR(3) NOT NULL DEFAULT 'TZS' REFERENCES public.currencies(code),
  closing_date DATE NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('DRAFT', 'OPEN', 'INTERVIEWING', 'FILLED', 'CLOSED')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, requisition_code)
);

CREATE TABLE IF NOT EXISTS public.job_applicants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vacancy_id UUID NOT NULL REFERENCES public.job_vacancies(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  years_experience SMALLINT NOT NULL DEFAULT 0,
  expected_salary NUMERIC(15,2),
  stage VARCHAR(30) NOT NULL DEFAULT 'APPLIED' CHECK (stage IN ('APPLIED', 'SCREENING', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED')),
  interview_date TIMESTAMPTZ,
  interviewer_notes TEXT,
  hired_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.onboarding_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  task_title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'HR_COMPLIANCE' CHECK (category IN ('HR_COMPLIANCE', 'IT_ACCESS', 'FINANCE_SETUP', 'DEPARTMENT_INDUCTION')),
  due_date DATE NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  completed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.benefit_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  benefit_category VARCHAR(40) NOT NULL CHECK (benefit_category IN ('MEDICAL_INSURANCE', 'LIFE_INSURANCE', 'SUPPLEMENTARY_PENSION', 'ALLOWANCE_PLAN', 'WELFARE')),
  provider_name VARCHAR(120) NOT NULL,
  employer_monthly_cost NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  employee_monthly_cost NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  currency_code VARCHAR(3) NOT NULL DEFAULT 'TZS' REFERENCES public.currencies(code),
  eligibility_rules TEXT,
  is_taxable_benefit BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.employee_benefits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  benefit_plan_id UUID NOT NULL REFERENCES public.benefit_plans(id) ON DELETE RESTRICT,
  member_number VARCHAR(80),
  dependents_count SMALLINT NOT NULL DEFAULT 0,
  enrolled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(25) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'TERMINATED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, benefit_plan_id)
);

-- Expense Management: Explicitly separated from payroll earnings unless explicitly classified!
CREATE TABLE IF NOT EXISTS public.expense_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  claim_number VARCHAR(50) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('TRAVEL', 'ACCOMMODATION', 'CLIENT_MEETING', 'OFFICE_SUPPLIES', 'FUEL_MILEAGE', 'COMMUNICATION', 'TRAINING_EXPENSE')),
  title VARCHAR(180) NOT NULL,
  expense_date DATE NOT NULL,
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  currency_code VARCHAR(3) NOT NULL DEFAULT 'TZS' REFERENCES public.currencies(code),
  receipt_path TEXT,
  accounting_classification VARCHAR(40) NOT NULL DEFAULT 'DIRECT_AP_REIMBURSEMENT' CHECK (accounting_classification IN ('DIRECT_AP_REIMBURSEMENT', 'PETTY_CASH', 'NON_TAXABLE_PAYROLL_REIMBURSEMENT')),
  status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'APPROVED', 'REJECTED', 'REIMBURSED')),
  reimbursed_at TIMESTAMPTZ,
  reimbursement_reference VARCHAR(80),
  approved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, claim_number)
);

CREATE TABLE IF NOT EXISTS public.training_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  provider VARCHAR(120) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  cost_per_participant NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  currency_code VARCHAR(3) NOT NULL DEFAULT 'TZS' REFERENCES public.currencies(code),
  Issues_certificate BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(25) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.training_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.training_courses(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  attendance_status VARCHAR(25) NOT NULL DEFAULT 'ENROLLED' CHECK (attendance_status IN ('ENROLLED', 'ATTENDED', 'COMPLETED', 'NO_SHOW')),
  certificate_number VARCHAR(80),
  score_percentage NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (course_id, employee_id)
);

-- ============================================================================
-- 5. COMMUNICATION, NOTIFICATIONS & IMMUTABLE AUDIT LOGS DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('NORMAL', 'IMPORTANT', 'URGENT')),
  published_by UUID REFERENCES public.profiles(id),
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type VARCHAR(50) NOT NULL,
  channel VARCHAR(20) NOT NULL DEFAULT 'IN_APP' CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS')),
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  action_url VARCHAR(255),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  delivery_status VARCHAR(25) NOT NULL DEFAULT 'DELIVERED' CHECK (delivery_status IN ('QUEUED', 'DELIVERED', 'PROVIDER_UNCONFIGURED', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  actor_role VARCHAR(80),
  action VARCHAR(80) NOT NULL,
  module VARCHAR(60) NOT NULL,
  entity_table VARCHAR(80) NOT NULL,
  record_id VARCHAR(100) NOT NULL,
  before_state JSONB,
  after_state JSONB,
  request_context JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type VARCHAR(60) NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'WARNING' CHECK (severity IN ('INFO', 'WARNING', 'HIGH', 'CRITICAL')),
  description TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Protect audit_logs from unauthorized modification or deletion at the PostgreSQL trigger level!
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'SECURITY_VIOLATION: Audit logs are immutable and cannot be modified or deleted.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON public.audit_logs;
CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- Protect locked/finalized payroll runs from silent overwrite!
CREATE OR REPLACE FUNCTION public.prevent_locked_payroll_mutation()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.is_locked = TRUE THEN
    RAISE EXCEPTION 'FINANCIAL_INTEGRITY_VIOLATION: Finalized and locked payroll records cannot be overwritten or deleted.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_protect_locked_payroll_runs ON public.payroll_runs;
CREATE TRIGGER trg_protect_locked_payroll_runs
  BEFORE UPDATE OR DELETE ON public.payroll_runs
  FOR EACH ROW
  WHEN (OLD.is_locked = TRUE)
  EXECUTE FUNCTION public.prevent_locked_payroll_mutation();

DROP TRIGGER IF EXISTS trg_protect_locked_payroll_employees ON public.payroll_run_employees;
CREATE TRIGGER trg_protect_locked_payroll_employees
  BEFORE UPDATE OR DELETE ON public.payroll_run_employees
  FOR EACH ROW
  WHEN (OLD.is_locked = TRUE)
  EXECUTE FUNCTION public.prevent_locked_payroll_mutation();

CREATE INDEX IF NOT EXISTS idx_payroll_runs_tenant_period ON public.payroll_runs(tenant_id, payroll_period_id);
CREATE INDEX IF NOT EXISTS idx_payslips_tenant_employee ON public.payslips(tenant_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);
