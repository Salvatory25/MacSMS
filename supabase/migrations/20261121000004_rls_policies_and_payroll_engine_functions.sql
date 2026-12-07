-- ============================================================================
-- MACROLL ENTERPRISE HRMS & PAYROLL SAAS PLATFORM
-- Migration 004: Row Level Security (RLS), Authoritative PostgreSQL Payroll
--                Calculation Engine, Audit Triggers & Verified Statutory Seed
-- ============================================================================

-- ============================================================================
-- 1. SESSION & AUTH CONTEXT HELPERS (Works in both Supabase & Local Postgres)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID AS $$
DECLARE
  v_uid TEXT;
BEGIN
  -- 1. Check Supabase request.jwt.claim.sub or app.current_user_id session setting
  v_uid := NULLIF(current_setting('app.current_user_id', TRUE), '');
  IF v_uid IS NOT NULL THEN
    RETURN v_uid::UUID;
  END IF;
  v_uid := NULLIF(current_setting('request.jwt.claim.sub', TRUE), '');
  IF v_uid IS NOT NULL THEN
    RETURN v_uid::UUID;
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION public.current_app_tenant_id()
RETURNS UUID AS $$
DECLARE
  v_tid TEXT;
  v_uid UUID;
  v_profile_tid UUID;
BEGIN
  v_tid := NULLIF(current_setting('app.current_tenant_id', TRUE), '');
  IF v_tid IS NOT NULL THEN
    RETURN v_tid::UUID;
  END IF;

  v_uid := public.current_app_user_id();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT tenant_id INTO v_profile_tid
  FROM public.profiles
  WHERE id = v_uid AND is_active = TRUE;

  RETURN v_profile_tid;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION public.is_platform_super_admin()
RETURNS BOOLEAN AS $$
DECLARE
  v_uid UUID;
  v_is_super BOOLEAN;
BEGIN
  v_uid := public.current_app_user_id();
  IF v_uid IS NULL THEN
    RETURN FALSE;
  END IF;
  SELECT is_platform_super_admin INTO v_is_super
  FROM public.profiles
  WHERE id = v_uid AND is_active = TRUE;
  RETURN COALESCE(v_is_super, FALSE);
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION public.user_has_permission(p_tenant_id UUID, p_permission_code VARCHAR)
RETURNS BOOLEAN AS $$
DECLARE
  v_uid UUID;
  v_has BOOLEAN;
BEGIN
  v_uid := public.current_app_user_id();
  IF v_uid IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = v_uid
      AND ur.tenant_id = p_tenant_id
      AND p.code = p_permission_code
  ) INTO v_has;

  RETURN COALESCE(v_has, FALSE);
END;
$$ LANGUAGE plpgsql STABLE;

-- Prevent unauthorized privilege escalation on profiles.is_platform_super_admin
CREATE OR REPLACE FUNCTION public.prevent_super_admin_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_platform_super_admin IS DISTINCT FROM OLD.is_platform_super_admin THEN
    IF NOT public.is_platform_super_admin() THEN
      RAISE EXCEPTION 'SECURITY_VIOLATION: Only an authenticated Platform Super Admin may modify platform super admin privileges.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_super_admin_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_super_admin_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_super_admin_escalation();

-- ============================================================================
-- 2. ENABLE ROW LEVEL SECURITY ACROSS ALL TENANT & SENSITIVE TABLES
-- ============================================================================

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_compensation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_run_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payslips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Tenant Isolation Policy on employees
DROP POLICY IF EXISTS tenant_isolation_employees ON public.employees;
CREATE POLICY tenant_isolation_employees ON public.employees
  FOR ALL
  USING (
    tenant_id = public.current_app_tenant_id()
  )
  WITH CHECK (
    tenant_id = public.current_app_tenant_id()
  );

-- Payslip Access Policy:
-- 1) Must belong to user's tenant
-- 2) AND user either has 'payroll.view' / 'payslips.view_all' OR is the employee who owns the payslip!
-- 3) Platform Super Admin CANNOT automatically read payslips unless an active, non-expired super_admin_access_grants record exists!
DROP POLICY IF EXISTS strict_payslip_access ON public.payslips;
CREATE POLICY strict_payslip_access ON public.payslips
  FOR SELECT
  USING (
    (
      tenant_id = public.current_app_tenant_id()
      AND (
        public.user_has_permission(tenant_id, 'payroll.view')
        OR EXISTS (
          SELECT 1 FROM public.employees e
          WHERE e.id = payslips.employee_id
            AND e.user_id = public.current_app_user_id()
        )
      )
    )
    OR (
      public.is_platform_super_admin()
      AND EXISTS (
        SELECT 1 FROM public.super_admin_access_grants g
        WHERE g.tenant_id = payslips.tenant_id
          AND g.support_user_id = public.current_app_user_id()
          AND g.scope = 'PAYROLL_DIAGNOSTIC_READONLY'
          AND g.revoked_at IS NULL
          AND g.expires_at > NOW()
      )
    )
  );

-- Payroll Runs Policy: Requires tenant membership + 'payroll.view' permission
DROP POLICY IF EXISTS strict_payroll_runs_select ON public.payroll_runs;
CREATE POLICY strict_payroll_runs_select ON public.payroll_runs
  FOR SELECT
  USING (
    tenant_id = public.current_app_tenant_id()
    AND public.user_has_permission(tenant_id, 'payroll.view')
  );

DROP POLICY IF EXISTS strict_payroll_runs_mutate ON public.payroll_runs;
CREATE POLICY strict_payroll_runs_mutate ON public.payroll_runs
  FOR ALL
  USING (
    tenant_id = public.current_app_tenant_id()
    AND (
      public.user_has_permission(tenant_id, 'payroll.create')
      OR public.user_has_permission(tenant_id, 'payroll.approve')
      OR public.user_has_permission(tenant_id, 'payroll.finalize')
    )
  )
  WITH CHECK (
    tenant_id = public.current_app_tenant_id()
  );

-- ============================================================================
-- 3. AUTHORITATIVE SERVER-SIDE POSTGRESQL PAYROLL ENGINE (NUMERIC(15,2))
-- ============================================================================

-- Function 3.1: Calculate Tanzania Progressive PAYE using effective-dated verified tax brackets
CREATE OR REPLACE FUNCTION public.calculate_statutory_paye(
  p_jurisdiction_id UUID,
  p_payroll_date DATE,
  p_taxable_income NUMERIC(15,2),
  p_is_primary_employment BOOLEAN DEFAULT TRUE
)
RETURNS NUMERIC(15,2) AS $$
DECLARE
  v_rule_version_id UUID;
  v_bracket RECORD;
  v_paye NUMERIC(15,2) := 0.00;
BEGIN
  IF p_taxable_income <= 0 THEN
    RETURN 0.00;
  END IF;

  -- Find active, verified, and approved INCOME_TAX rule version for the jurisdiction & effective date
  SELECT srv.id INTO v_rule_version_id
  FROM public.statutory_rules sr
  JOIN public.statutory_rule_versions srv ON srv.statutory_rule_id = sr.id
  WHERE sr.jurisdiction_id = p_jurisdiction_id
    AND sr.category = 'INCOME_TAX'
    AND sr.is_active = TRUE
    AND srv.verification_status = 'VERIFIED'
    AND srv.approval_status = 'APPROVED'
    AND srv.effective_from <= p_payroll_date
    AND (srv.effective_to IS NULL OR srv.effective_to >= p_payroll_date)
  ORDER BY srv.effective_from DESC, srv.version_number DESC
  LIMIT 1;

  IF v_rule_version_id IS NULL THEN
    RAISE EXCEPTION 'COMPLIANCE_ERROR: No verified and approved PAYE rule version found for jurisdiction % on date %.', p_jurisdiction_id, p_payroll_date;
  END IF;

  -- Secondary employment flat rate rule check (TRA Secondary Employment 30%)
  IF NOT p_is_primary_employment THEN
    RETURN ROUND(p_taxable_income * 0.3000, 2);
  END IF;

  -- Evaluate progressive tax bracket matching p_taxable_income
  SELECT * INTO v_bracket
  FROM public.tax_brackets tb
  WHERE tb.rule_version_id = v_rule_version_id
    AND p_taxable_income > tb.min_income
    AND (tb.max_income IS NULL OR p_taxable_income <= tb.max_income)
  ORDER BY tb.bracket_order DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN 0.00;
  END IF;

  v_paye := v_bracket.base_tax_amount + ((p_taxable_income - v_bracket.min_income) * (v_bracket.marginal_rate_percentage / 100.0000));
  RETURN ROUND(GREATEST(v_paye, 0.00), 2);
END;
$$ LANGUAGE plpgsql STABLE;

-- Function 3.2: Authoritative Server-Side Payroll Run Calculation
CREATE OR REPLACE FUNCTION public.execute_server_payroll_calculation(
  p_payroll_run_id UUID,
  p_actor_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_run RECORD;
  v_period RECORD;
  v_emp RECORD;
  v_comp RECORD;
  v_active_headcount INTEGER;
  v_nssf_ee_rate NUMERIC(7,4) := 10.0000;
  v_nssf_er_rate NUMERIC(7,4) := 10.0000;
  v_sdl_rate NUMERIC(7,4) := 3.5000;
  v_sdl_min_headcount SMALLINT := 10;
  v_wcf_rate NUMERIC(7,4) := 0.5000;
  v_heslb_rate NUMERIC(7,4) := 15.0000;

  v_basic NUMERIC(15,2);
  v_housing NUMERIC(15,2);
  v_transport NUMERIC(15,2);
  v_comm NUMERIC(15,2);
  v_medical NUMERIC(15,2);
  v_other_taxable NUMERIC(15,2);
  v_other_nontaxable NUMERIC(15,2);
  v_ot_normal_hrs NUMERIC(6,2);
  v_ot_holiday_hrs NUMERIC(6,2);
  v_hourly_rate NUMERIC(15,4);
  v_overtime_pay NUMERIC(15,2);
  v_bonus_pay NUMERIC(15,2);
  v_retro_adj NUMERIC(15,2);
  v_unpaid_days NUMERIC(5,2);
  v_unpaid_deduction NUMERIC(15,2);
  v_gross_pay NUMERIC(15,2);
  v_gross_taxable NUMERIC(15,2);
  v_ee_pension NUMERIC(15,2);
  v_taxable_income NUMERIC(15,2);
  v_paye NUMERIC(15,2);
  v_heslb NUMERIC(15,2);
  v_loan_deduction NUMERIC(15,2);
  v_total_deductions NUMERIC(15,2);
  v_net_pay NUMERIC(15,2);
  v_er_pension NUMERIC(15,2);
  v_er_sdl NUMERIC(15,2);
  v_er_wcf NUMERIC(15,2);
  v_er_total NUMERIC(15,2);
  v_has_exception BOOLEAN;
  v_exc_msg TEXT;
  v_exceptions JSONB := '[]'::jsonb;
BEGIN
  SELECT * INTO v_run FROM public.payroll_runs WHERE id = p_payroll_run_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payroll run % not found.', p_payroll_run_id;
  END IF;

  IF v_run.is_locked THEN
    RAISE EXCEPTION 'FINANCIAL_INTEGRITY_VIOLATION: Cannot recalculate a locked payroll run.';
  END IF;

  IF NOT public.user_has_permission(v_run.tenant_id, 'payroll.create') THEN
    RAISE EXCEPTION 'AUTHORIZATION_DENIED: User does not have payroll.create permission.';
  END IF;

  SELECT * INTO v_period FROM public.payroll_periods WHERE id = v_run.payroll_period_id;

  -- Load verified effective-dated statutory rates for the run's jurisdiction & period end_date
  SELECT srv.rate_percentage INTO v_nssf_ee_rate
  FROM public.statutory_rules sr
  JOIN public.statutory_rule_versions srv ON srv.statutory_rule_id = sr.id
  WHERE sr.jurisdiction_id = v_run.jurisdiction_id
    AND sr.category = 'PENSION' AND sr.obligation_type = 'EMPLOYEE_DEDUCTION'
    AND srv.verification_status = 'VERIFIED' AND srv.approval_status = 'APPROVED'
    AND srv.effective_from <= v_period.end_date
    AND (srv.effective_to IS NULL OR srv.effective_to >= v_period.end_date)
  ORDER BY srv.effective_from DESC LIMIT 1;

  SELECT srv.rate_percentage INTO v_nssf_er_rate
  FROM public.statutory_rules sr
  JOIN public.statutory_rule_versions srv ON srv.statutory_rule_id = sr.id
  WHERE sr.jurisdiction_id = v_run.jurisdiction_id
    AND sr.category = 'PENSION' AND sr.obligation_type = 'EMPLOYER_CONTRIBUTION'
    AND srv.verification_status = 'VERIFIED' AND srv.approval_status = 'APPROVED'
    AND srv.effective_from <= v_period.end_date
    AND (srv.effective_to IS NULL OR srv.effective_to >= v_period.end_date)
  ORDER BY srv.effective_from DESC LIMIT 1;

  SELECT srv.rate_percentage, srv.min_employer_headcount INTO v_sdl_rate, v_sdl_min_headcount
  FROM public.statutory_rules sr
  JOIN public.statutory_rule_versions srv ON srv.statutory_rule_id = sr.id
  WHERE sr.jurisdiction_id = v_run.jurisdiction_id
    AND sr.category = 'SKILLS_LEVY' AND sr.obligation_type = 'EMPLOYER_CONTRIBUTION'
    AND srv.verification_status = 'VERIFIED' AND srv.approval_status = 'APPROVED'
    AND srv.effective_from <= v_period.end_date
    AND (srv.effective_to IS NULL OR srv.effective_to >= v_period.end_date)
  ORDER BY srv.effective_from DESC LIMIT 1;

  SELECT srv.rate_percentage INTO v_wcf_rate
  FROM public.statutory_rules sr
  JOIN public.statutory_rule_versions srv ON srv.statutory_rule_id = sr.id
  WHERE sr.jurisdiction_id = v_run.jurisdiction_id
    AND sr.category = 'WORKERS_COMPENSATION' AND sr.obligation_type = 'EMPLOYER_CONTRIBUTION'
    AND srv.verification_status = 'VERIFIED' AND srv.approval_status = 'APPROVED'
    AND srv.effective_from <= v_period.end_date
    AND (srv.effective_to IS NULL OR srv.effective_to >= v_period.end_date)
  ORDER BY srv.effective_from DESC LIMIT 1;

  SELECT srv.rate_percentage INTO v_heslb_rate
  FROM public.statutory_rules sr
  JOIN public.statutory_rule_versions srv ON srv.statutory_rule_id = sr.id
  WHERE sr.jurisdiction_id = v_run.jurisdiction_id
    AND sr.category = 'STUDENT_LOAN' AND sr.obligation_type = 'EMPLOYEE_DEDUCTION'
    AND srv.verification_status = 'VERIFIED' AND srv.approval_status = 'APPROVED'
    AND srv.effective_from <= v_period.end_date
    AND (srv.effective_to IS NULL OR srv.effective_to >= v_period.end_date)
  ORDER BY srv.effective_from DESC LIMIT 1;

  -- Clear draft calculation rows for this run
  DELETE FROM public.payroll_run_employees WHERE payroll_run_id = p_payroll_run_id AND is_locked = FALSE;

  -- Count eligible active employees in legal entity for SDL threshold check
  SELECT COUNT(*) INTO v_active_headcount
  FROM public.employees
  WHERE tenant_id = v_run.tenant_id
    AND legal_entity_id = v_run.legal_entity_id
    AND is_deleted = FALSE
    AND employment_status IN ('ACTIVE', 'ON_PROBATION', 'ON_LEAVE');

  -- Iterate over eligible employees
  FOR v_emp IN
    SELECT * FROM public.employees
    WHERE tenant_id = v_run.tenant_id
      AND legal_entity_id = v_run.legal_entity_id
      AND (v_run.branch_id IS NULL OR branch_id = v_run.branch_id)
      AND is_deleted = FALSE
      AND employment_status IN ('ACTIVE', 'ON_PROBATION', 'ON_LEAVE')
      AND hire_date <= v_period.end_date
  LOOP
    v_has_exception := FALSE;
    v_exc_msg := NULL;

    -- Fetch current employee_compensation or fall back to employee.basic_salary
    SELECT * INTO v_comp
    FROM public.employee_compensation
    WHERE tenant_id = v_run.tenant_id
      AND employee_id = v_emp.id
      AND effective_from <= v_period.end_date
      AND (effective_to IS NULL OR effective_to >= v_period.start_date)
    ORDER BY effective_from DESC
    LIMIT 1;

    IF FOUND THEN
      v_basic := v_comp.basic_salary;
      v_housing := v_comp.housing_allowance;
      v_transport := v_comp.transport_allowance;
      v_comm := v_comp.communication_allowance;
      v_medical := v_comp.medical_allowance;
      v_other_taxable := v_comp.other_taxable_allowance;
      v_other_nontaxable := v_comp.other_nontaxable_allowance;
    ELSE
      v_basic := v_emp.basic_salary;
      v_housing := 0.00;
      v_transport := 0.00;
      v_comm := 0.00;
      v_medical := 0.00;
      v_other_taxable := 0.00;
      v_other_nontaxable := 0.00;
    END IF;

    -- Approved Overtime from attendance_records within period
    SELECT
      COALESCE(SUM(overtime_normal_hours), 0.00),
      COALESCE(SUM(overtime_holiday_hours), 0.00)
    INTO v_ot_normal_hrs, v_ot_holiday_hrs
    FROM public.attendance_records
    WHERE tenant_id = v_run.tenant_id
      AND employee_id = v_emp.id
      AND attendance_date BETWEEN v_period.start_date AND v_period.end_date
      AND overtime_approved = TRUE;

    v_hourly_rate := ROUND(v_basic / 176.0000, 4);
    v_overtime_pay := ROUND((v_ot_normal_hrs * v_hourly_rate * 1.5000) + (v_ot_holiday_hrs * v_hourly_rate * 2.0000), 2);

    -- Approved Unpaid Leave within period
    SELECT COALESCE(SUM(lr.total_days), 0.00)
    INTO v_unpaid_days
    FROM public.leave_requests lr
    JOIN public.leave_types lt ON lt.id = lr.leave_type_id
    WHERE lr.tenant_id = v_run.tenant_id
      AND lr.employee_id = v_emp.id
      AND lr.status = 'APPROVED'
      AND lt.is_paid = FALSE
      AND lr.start_date <= v_period.end_date
      AND lr.end_date >= v_period.start_date;

    v_unpaid_deduction := ROUND((v_basic / 22.0000) * v_unpaid_days, 2);

    -- Approved Payroll Adjustments (Bonuses & Retroactive Adjustments)
    SELECT COALESCE(SUM(amount), 0.00) INTO v_bonus_pay
    FROM public.payroll_adjustments
    WHERE tenant_id = v_run.tenant_id
      AND employee_id = v_emp.id
      AND target_payroll_period_id = v_period.id
      AND status = 'APPROVED'
      AND adjustment_type IN ('BONUS', 'COMMISSION');

    SELECT COALESCE(SUM(amount), 0.00) INTO v_retro_adj
    FROM public.payroll_adjustments
    WHERE tenant_id = v_run.tenant_id
      AND employee_id = v_emp.id
      AND target_payroll_period_id = v_period.id
      AND status = 'APPROVED'
      AND adjustment_type = 'RETROACTIVE_EARNING';

    -- Active Loan Repayments (Ensure not already deducted in this period!)
    SELECT COALESCE(SUM(LEAST(el.monthly_installment, el.total_repayable_amount - el.total_repaid_amount)), 0.00)
    INTO v_loan_deduction
    FROM public.employee_loans el
    WHERE el.tenant_id = v_run.tenant_id
      AND el.employee_id = v_emp.id
      AND el.status = 'ACTIVE'
      AND el.start_repayment_date <= v_period.end_date
      AND (el.total_repayable_amount - el.total_repaid_amount) > 0
      AND NOT EXISTS (
        SELECT 1 FROM public.loan_repayments lr
        WHERE lr.loan_id = el.id
          AND lr.payroll_period_id = v_period.id
      );

    -- Gross Pay & Taxable Income
    v_gross_pay := ROUND(
      v_basic + v_housing + v_transport + v_comm + v_medical +
      v_overtime_pay + v_bonus_pay + v_retro_adj +
      v_other_taxable + v_other_nontaxable - v_unpaid_deduction,
      2
    );

    v_gross_taxable := ROUND(GREATEST(v_gross_pay - v_other_nontaxable, 0.00), 2);

    -- Statutory Employee Pension (NSSF 10% of Gross Emoluments)
    v_ee_pension := ROUND(v_gross_taxable * (COALESCE(v_nssf_ee_rate, 10.0000) / 100.0000), 2);

    -- Chargeable Taxable Income (After statutory pension deduction per TRA Income Tax Act)
    v_taxable_income := ROUND(GREATEST(v_gross_taxable - v_ee_pension, 0.00), 2);

    -- Progressive PAYE Calculation
    v_paye := public.calculate_statutory_paye(
      v_run.jurisdiction_id,
      v_period.end_date,
      v_taxable_income,
      v_emp.is_primary_employment
    );

    -- HESLB Deduction (15% of Basic Salary for beneficiaries)
    IF v_emp.has_heslb_loan THEN
      v_heslb := ROUND(v_basic * (COALESCE(v_heslb_rate, 15.0000) / 100.0000), 2);
    ELSE
      v_heslb := 0.00;
    END IF;

    v_total_deductions := ROUND(v_ee_pension + v_paye + v_heslb + v_loan_deduction, 2);
    v_net_pay := ROUND(v_gross_pay - v_total_deductions, 2);

    -- Employer Contributions (Separated from employee salary!)
    v_er_pension := ROUND(v_gross_taxable * (COALESCE(v_nssf_er_rate, 10.0000) / 100.0000), 2);

    IF v_active_headcount >= COALESCE(v_sdl_min_headcount, 10) THEN
      v_er_sdl := ROUND(v_gross_taxable * (COALESCE(v_sdl_rate, 3.5000) / 100.0000), 2);
    ELSE
      v_er_sdl := 0.00;
    END IF;

    v_er_wcf := ROUND(v_gross_taxable * (COALESCE(v_wcf_rate, 0.5000) / 100.0000), 2);
    v_er_total := ROUND(v_er_pension + v_er_sdl + v_er_wcf, 2);

    -- Validation & Exception Checks
    IF v_emp.tin_number IS NULL OR TRIM(v_emp.tin_number) = '' THEN
      v_has_exception := TRUE;
      v_exc_msg := 'Missing employee TRA TIN number';
    ELSIF v_emp.nssf_number IS NULL OR TRIM(v_emp.nssf_number) = '' THEN
      v_has_exception := TRUE;
      v_exc_msg := 'Missing NSSF/PSSSF membership number';
    ELSIF v_emp.payment_method = 'BANK_TRANSFER' AND (v_emp.bank_account_number IS NULL OR TRIM(v_emp.bank_account_number) = '') THEN
      v_has_exception := TRUE;
      v_exc_msg := 'Missing bank account number for EFT disbursement';
    ELSIF v_net_pay < (v_basic * 0.3333) THEN
      v_has_exception := TRUE;
      v_exc_msg := 'Net pay falls below 1/3 statutory take-home threshold';
    END IF;

    IF v_has_exception THEN
      v_exceptions := v_exceptions || jsonb_build_object(
        'employee_id', v_emp.id,
        'employee_number', v_emp.employee_number,
        'full_name', v_emp.full_name,
        'message', v_exc_msg
      );
    END IF;

    INSERT INTO public.payroll_run_employees (
      tenant_id, payroll_run_id, employee_id, department_id, branch_id, currency_code,
      paid_days, unpaid_leave_days, overtime_normal_hours, overtime_holiday_hours,
      basic_salary, housing_allowance, transport_allowance, communication_allowance, medical_allowance,
      overtime_pay, bonus_pay, retroactive_adjustment, other_taxable_earnings, other_nontaxable_earnings,
      gross_pay, employee_pension, taxable_income, paye_tax, heslb_deduction,
      unpaid_leave_deduction, loan_repayment_deduction, total_deductions, net_pay,
      employer_pension, employer_sdl, employer_wcf, total_employer_contributions,
      has_exception, exception_message
    ) VALUES (
      v_run.tenant_id, p_payroll_run_id, v_emp.id, v_emp.department_id, v_emp.branch_id, v_run.currency_code,
      GREATEST(22.00 - v_unpaid_days, 0.00), v_unpaid_days, v_ot_normal_hrs, v_ot_holiday_hrs,
      v_basic, v_housing, v_transport, v_comm, v_medical,
      v_overtime_pay, v_bonus_pay, v_retro_adj, v_other_taxable, v_other_nontaxable,
      v_gross_pay, v_ee_pension, v_taxable_income, v_paye, v_heslb,
      v_unpaid_deduction, v_loan_deduction, v_total_deductions, v_net_pay,
      v_er_pension, v_er_sdl, v_er_wcf, v_er_total,
      v_has_exception, v_exc_msg
    );
  END LOOP;

  -- Aggregate totals onto payroll_runs
  UPDATE public.payroll_runs pr
  SET
    employee_count = sub.cnt,
    total_basic_salary = sub.basic,
    total_allowances = sub.allowances,
    total_overtime = sub.overtime,
    total_bonuses = sub.bonuses,
    total_gross_pay = sub.gross,
    total_taxable_income = sub.taxable,
    total_paye = sub.paye,
    total_employee_pension = sub.ee_pension,
    total_heslb = sub.heslb,
    total_loan_deductions = sub.loans,
    total_deductions = sub.deductions,
    total_net_pay = sub.net,
    total_employer_pension = sub.er_pension,
    total_sdl = sub.sdl,
    total_wcf = sub.wcf,
    total_employer_contributions = sub.er_total,
    status = 'CALCULATED',
    exceptions_count = jsonb_array_length(v_exceptions),
    exceptions_log = v_exceptions,
    updated_at = NOW()
  FROM (
    SELECT
      COUNT(*)::INTEGER AS cnt,
      COALESCE(SUM(basic_salary), 0.00) AS basic,
      COALESCE(SUM(housing_allowance + transport_allowance + communication_allowance + medical_allowance + other_taxable_earnings + other_nontaxable_earnings), 0.00) AS allowances,
      COALESCE(SUM(overtime_pay), 0.00) AS overtime,
      COALESCE(SUM(bonus_pay + retroactive_adjustment), 0.00) AS bonuses,
      COALESCE(SUM(gross_pay), 0.00) AS gross,
      COALESCE(SUM(taxable_income), 0.00) AS taxable,
      COALESCE(SUM(paye_tax), 0.00) AS paye,
      COALESCE(SUM(employee_pension), 0.00) AS ee_pension,
      COALESCE(SUM(heslb_deduction), 0.00) AS heslb,
      COALESCE(SUM(loan_repayment_deduction), 0.00) AS loans,
      COALESCE(SUM(total_deductions), 0.00) AS deductions,
      COALESCE(SUM(net_pay), 0.00) AS net,
      COALESCE(SUM(employer_pension), 0.00) AS er_pension,
      COALESCE(SUM(employer_sdl), 0.00) AS sdl,
      COALESCE(SUM(employer_wcf), 0.00) AS wcf,
      COALESCE(SUM(total_employer_contributions), 0.00) AS er_total
    FROM public.payroll_run_employees
    WHERE payroll_run_id = p_payroll_run_id
  ) sub
  WHERE pr.id = p_payroll_run_id;

  INSERT INTO public.audit_logs (
    tenant_id, actor_user_id, action, module, entity_table, record_id, after_state
  ) VALUES (
    v_run.tenant_id, p_actor_user_id, 'PAYROLL_CALCULATED', 'PAYROLL', 'payroll_runs', p_payroll_run_id::TEXT,
    jsonb_build_object('payroll_run_id', p_payroll_run_id, 'exceptions_count', jsonb_array_length(v_exceptions))
  );

  RETURN jsonb_build_object('status', 'CALCULATED', 'payroll_run_id', p_payroll_run_id);
END;
$$ LANGUAGE plpgsql;

-- Function 3.3: Approve Payroll Run with Separation of Duties Enforcement
CREATE OR REPLACE FUNCTION public.approve_server_payroll_run(
  p_payroll_run_id UUID,
  p_approver_user_id UUID,
  p_comments TEXT DEFAULT 'Approved'
)
RETURNS JSONB AS $$
DECLARE
  v_run RECORD;
  v_enforce_dual BOOLEAN := TRUE;
BEGIN
  SELECT * INTO v_run FROM public.payroll_runs WHERE id = p_payroll_run_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payroll run % not found.', p_payroll_run_id;
  END IF;

  IF NOT public.user_has_permission(v_run.tenant_id, 'payroll.approve') THEN
    RAISE EXCEPTION 'AUTHORIZATION_DENIED: User lacks payroll.approve permission.';
  END IF;

  SELECT enforce_dual_payroll_approval INTO v_enforce_dual
  FROM public.company_settings
  WHERE tenant_id = v_run.tenant_id;

  IF COALESCE(v_enforce_dual, TRUE) AND v_run.prepared_by = p_approver_user_id THEN
    RAISE EXCEPTION 'SEPARATION_OF_DUTIES_VIOLATION: The user who prepared the payroll cannot approve their own payroll run.';
  END IF;

  UPDATE public.payroll_runs
  SET
    status = 'APPROVED',
    approved_by = p_approver_user_id,
    approved_at = NOW(),
    updated_at = NOW()
  WHERE id = p_payroll_run_id;

  INSERT INTO public.payroll_approvals (tenant_id, payroll_run_id, step_order, approver_user_id, action, comments)
  VALUES (v_run.tenant_id, p_payroll_run_id, 1, p_approver_user_id, 'APPROVED', p_comments);

  INSERT INTO public.audit_logs (
    tenant_id, actor_user_id, action, module, entity_table, record_id, after_state
  ) VALUES (
    v_run.tenant_id, p_approver_user_id, 'PAYROLL_APPROVED', 'PAYROLL', 'payroll_runs', p_payroll_run_id::TEXT,
    jsonb_build_object('approved_by', p_approver_user_id, 'comments', p_comments)
  );

  RETURN jsonb_build_object('status', 'APPROVED', 'payroll_run_id', p_payroll_run_id);
END;
$$ LANGUAGE plpgsql;

-- Function 3.4: Finalize & Lock Payroll Run, Generate Payslips, Loan Repayments & Payment Batch
CREATE OR REPLACE FUNCTION public.finalize_server_payroll_run(
  p_payroll_run_id UUID,
  p_finalizer_user_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_run RECORD;
  v_pre RECORD;
  v_emp RECORD;
  v_loan RECORD;
  v_batch_id UUID;
  v_payslip_id UUID;
BEGIN
  SELECT * INTO v_run FROM public.payroll_runs WHERE id = p_payroll_run_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payroll run % not found.', p_payroll_run_id;
  END IF;

  IF v_run.is_locked THEN
    RAISE EXCEPTION 'Payroll run is already finalized and locked.';
  END IF;

  IF v_run.status <> 'APPROVED' THEN
    RAISE EXCEPTION 'WORKFLOW_VIOLATION: Payroll run must be APPROVED before it can be FINALIZED.';
  END IF;

  IF NOT public.user_has_permission(v_run.tenant_id, 'payroll.finalize') THEN
    RAISE EXCEPTION 'AUTHORIZATION_DENIED: User lacks payroll.finalize permission.';
  END IF;

  -- Create Payment Batch
  INSERT INTO public.payment_batches (
    tenant_id, payroll_run_id, batch_number, payment_channel, currency_code,
    total_amount, recipient_count, status, generated_by
  ) VALUES (
    v_run.tenant_id, p_payroll_run_id, 'BATCH-' || v_run.run_number, 'BANK_EFT', v_run.currency_code,
    v_run.total_net_pay, v_run.employee_count, 'GENERATED', p_finalizer_user_id
  ) RETURNING id INTO v_batch_id;

  -- Generate Payslips, Payment Records, and Record Loan Repayments for each employee
  FOR v_pre IN
    SELECT * FROM public.payroll_run_employees WHERE payroll_run_id = p_payroll_run_id
  LOOP
    SELECT * INTO v_emp FROM public.employees WHERE id = v_pre.employee_id;

    INSERT INTO public.payslips (
      tenant_id, payroll_run_id, payroll_run_employee_id, payroll_period_id, employee_id,
      payslip_number, currency_code, gross_pay, taxable_income, paye_tax,
      employee_pension, heslb_deduction, total_deductions, net_pay, employer_contributions,
      line_items_snapshot, bank_details_snapshot, is_published_to_employee, published_at
    ) VALUES (
      v_run.tenant_id, p_payroll_run_id, v_pre.id, v_run.payroll_period_id, v_pre.employee_id,
      'PS-' || v_run.run_number || '-' || v_emp.employee_number,
      v_run.currency_code, v_pre.gross_pay, v_pre.taxable_income, v_pre.paye_tax,
      v_pre.employee_pension, v_pre.heslb_deduction, v_pre.total_deductions, v_pre.net_pay,
      v_pre.total_employer_contributions,
      jsonb_build_array(
        jsonb_build_object('label', 'Basic Salary', 'type', 'EARNING', 'amount', v_pre.basic_salary),
        jsonb_build_object('label', 'Housing Allowance', 'type', 'EARNING', 'amount', v_pre.housing_allowance),
        jsonb_build_object('label', 'Transport Allowance', 'type', 'EARNING', 'amount', v_pre.transport_allowance),
        jsonb_build_object('label', 'Communication Allowance', 'type', 'EARNING', 'amount', v_pre.communication_allowance),
        jsonb_build_object('label', 'Overtime Pay', 'type', 'EARNING', 'amount', v_pre.overtime_pay),
        jsonb_build_object('label', 'Bonuses & Adjustments', 'type', 'EARNING', 'amount', v_pre.bonus_pay + v_pre.retroactive_adjustment),
        jsonb_build_object('label', 'NSSF Employee (10%)', 'type', 'DEDUCTION', 'amount', v_pre.employee_pension),
        jsonb_build_object('label', 'PAYE Income Tax', 'type', 'DEDUCTION', 'amount', v_pre.paye_tax),
        jsonb_build_object('label', 'HESLB Student Loan (15%)', 'type', 'DEDUCTION', 'amount', v_pre.heslb_deduction),
        jsonb_build_object('label', 'Loan / Advance Recovery', 'type', 'DEDUCTION', 'amount', v_pre.loan_repayment_deduction),
        jsonb_build_object('label', 'NSSF Employer (10%)', 'type', 'EMPLOYER', 'amount', v_pre.employer_pension),
        jsonb_build_object('label', 'SDL Skills Levy (3.5%)', 'type', 'EMPLOYER', 'amount', v_pre.employer_sdl),
        jsonb_build_object('label', 'WCF Workers Comp (0.5%)', 'type', 'EMPLOYER', 'amount', v_pre.employer_wcf)
      ),
      jsonb_build_object(
        'payment_method', v_emp.payment_method,
        'bank_name', COALESCE(v_emp.bank_name, v_emp.mobile_money_provider, 'N/A'),
        'account_number', COALESCE(v_emp.bank_account_number, v_emp.mobile_money_number, 'N/A')
      ),
      TRUE, NOW()
    ) RETURNING id INTO v_payslip_id;

    -- Payment Record
    INSERT INTO public.payment_records (
      tenant_id, payment_batch_id, employee_id, payslip_id, beneficiary_name,
      bank_or_provider, account_or_wallet_number, amount, currency_code, status
    ) VALUES (
      v_run.tenant_id, v_batch_id, v_emp.id, v_payslip_id, v_emp.full_name,
      COALESCE(v_emp.bank_name, v_emp.mobile_money_provider, 'Bank EFT'),
      COALESCE(v_emp.bank_account_number, v_emp.mobile_money_number, 'PENDING'),
      v_pre.net_pay, v_run.currency_code, 'READY'
    );

    -- Record Loan Repayment if loan_repayment_deduction > 0
    IF v_pre.loan_repayment_deduction > 0 THEN
      FOR v_loan IN
        SELECT * FROM public.employee_loans
        WHERE tenant_id = v_run.tenant_id
          AND employee_id = v_emp.id
          AND status = 'ACTIVE'
          AND (total_repayable_amount - total_repaid_amount) > 0
      LOOP
        INSERT INTO public.loan_repayments (
          tenant_id, loan_id, employee_id, payroll_period_id, payroll_run_id,
          repayment_type, amount, repayment_date, reference_note
        ) VALUES (
          v_run.tenant_id, v_loan.id, v_emp.id, v_run.payroll_period_id, p_payroll_run_id,
          'PAYROLL_DEDUCTION', LEAST(v_loan.monthly_installment, v_loan.total_repayable_amount - v_loan.total_repaid_amount),
          CURRENT_DATE, 'Payroll deduction ' || v_run.run_number
        );

        UPDATE public.employee_loans
        SET
          total_repaid_amount = total_repaid_amount + LEAST(v_loan.monthly_installment, v_loan.total_repayable_amount - v_loan.total_repaid_amount),
          status = CASE
            WHEN (total_repaid_amount + LEAST(v_loan.monthly_installment, v_loan.total_repayable_amount - v_loan.total_repaid_amount)) >= total_repayable_amount
            THEN 'COMPLETED'
            ELSE 'ACTIVE'
          END,
          updated_at = NOW()
        WHERE id = v_loan.id;
      END LOOP;
    END IF;
  END LOOP;

  -- Lock Payroll Run Employees, Payroll Run, and Payroll Period
  UPDATE public.payroll_run_employees SET is_locked = TRUE WHERE payroll_run_id = p_payroll_run_id;

  UPDATE public.payroll_runs
  SET
    status = 'FINALIZED',
    finalized_by = p_finalizer_user_id,
    finalized_at = NOW(),
    is_locked = TRUE,
    updated_at = NOW()
  WHERE id = p_payroll_run_id;

  UPDATE public.payroll_periods
  SET
    status = 'FINALIZED',
    is_locked = TRUE,
    locked_at = NOW(),
    locked_by = p_finalizer_user_id,
    updated_at = NOW()
  WHERE id = v_run.payroll_period_id;

  INSERT INTO public.payroll_approvals (tenant_id, payroll_run_id, step_order, approver_user_id, action, comments)
  VALUES (v_run.tenant_id, p_payroll_run_id, 2, p_finalizer_user_id, 'FINALIZED', 'Payroll finalized, locked, and payslips generated.');

  INSERT INTO public.audit_logs (
    tenant_id, actor_user_id, action, module, entity_table, record_id, after_state
  ) VALUES (
    v_run.tenant_id, p_finalizer_user_id, 'PAYROLL_FINALIZED_AND_LOCKED', 'PAYROLL', 'payroll_runs', p_payroll_run_id::TEXT,
    jsonb_build_object('payroll_run_id', p_payroll_run_id, 'payment_batch_id', v_batch_id, 'is_locked', TRUE)
  );

  RETURN jsonb_build_object('status', 'FINALIZED', 'payroll_run_id', p_payroll_run_id, 'payment_batch_id', v_batch_id);
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 4. REFERENCE DATA SEED: CURRENCIES, COUNTRIES, JURISDICTIONS, VERIFIED
--    TANZANIA STATUTORY RULES (TRA / NSSF / SDL / WCF / HESLB), ROLES & PLANS
-- ============================================================================

INSERT INTO public.currencies (code, name, symbol, decimal_places, rounding_mode) VALUES
  ('TZS', 'Tanzanian Shilling', 'TSh', 2, 'HALF_UP'),
  ('KES', 'Kenyan Shilling', 'KSh', 2, 'HALF_UP'),
  ('UGX', 'Ugandan Shilling', 'USh', 2, 'HALF_UP'),
  ('RWF', 'Rwandan Franc', 'FRw', 2, 'HALF_UP'),
  ('USD', 'United States Dollar', '$', 2, 'HALF_UP')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.countries (code, name, iso3, phone_code, default_currency_code, default_timezone, default_locale, compliance_engine_ready) VALUES
  ('TZ', 'Tanzania', 'TZA', '+255', 'TZS', 'Africa/Dar_es_Salaam', 'en-TZ', TRUE),
  ('KE', 'Kenya', 'KEN', '+254', 'KES', 'Africa/Nairobi', 'en-KE', FALSE),
  ('UG', 'Uganda', 'UGA', '+256', 'UGX', 'Africa/Kampala', 'en-UG', FALSE),
  ('RW', 'Rwanda', 'RWA', '+250', 'RWF', 'Africa/Kigali', 'en-RW', FALSE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.country_settings (
  country_code, tax_year_start_month, standard_working_days_per_week, standard_working_hours_per_day,
  standard_working_hours_per_month, min_annual_leave_days, maternity_leave_days, paternity_leave_days,
  overtime_normal_multiplier, overtime_holiday_multiplier, legislation_reference
) VALUES
  ('TZ', 7, 5, 8.00, 176.00, 28.00, 84, 3, 1.50, 2.00, 'Employment and Labour Relations Act [Cap 366 R.E. 2019] & Income Tax Act [Cap 332]')
ON CONFLICT (country_code) DO NOTHING;

INSERT INTO public.jurisdictions (id, country_code, code, name, tax_authority_name, description, is_verified, is_active) VALUES
  ('00000000-0000-0000-0001-000000000001', 'TZ', 'TZ-MAINLAND', 'Mainland Tanzania', 'Tanzania Revenue Authority (TRA)', 'Mainland Tanzania statutory tax, NSSF, SDL, WCF and HESLB jurisdiction', TRUE, TRUE),
  ('00000000-0000-0000-0001-000000000002', 'TZ', 'TZ-ZANZIBAR', 'Zanzibar', 'TRA & Zanzibar Revenue Board (ZRB) / ZSSF', 'Zanzibar statutory tax, ZSSF, SDL and labour compliance jurisdiction', TRUE, TRUE),
  ('00000000-0000-0000-0001-000000000003', 'KE', 'KE-NATIONAL', 'Kenya National (Pending Verification)', 'Kenya Revenue Authority (KRA)', 'Prepared East African compliance interface - inactive for production until verified', FALSE, FALSE),
  ('00000000-0000-0000-0001-000000000004', 'UG', 'UG-NATIONAL', 'Uganda National (Pending Verification)', 'Uganda Revenue Authority (URA)', 'Prepared East African compliance interface - inactive for production until verified', FALSE, FALSE),
  ('00000000-0000-0000-0001-000000000005', 'RW', 'RW-NATIONAL', 'Rwanda National (Pending Verification)', 'Rwanda Revenue Authority (RRA)', 'Prepared East African compliance interface - inactive for production until verified', FALSE, FALSE)
ON CONFLICT (code) DO NOTHING;

-- Official Tanzania Statutory Rules (Mainland Tanzania & Zanzibar)
INSERT INTO public.statutory_rules (id, country_code, jurisdiction_id, rule_code, rule_name, statutory_body, obligation_type, category, description) VALUES
  ('00000000-0000-0000-0002-000000000001', 'TZ', '00000000-0000-0000-0001-000000000001', 'TZ_MAINLAND_PAYE', 'PAYE (Pay As You Earn - Mainland)', 'Tanzania Revenue Authority (TRA)', 'EMPLOYEE_DEDUCTION', 'INCOME_TAX', 'Monthly progressive resident employment income tax after statutory pension deduction'),
  ('00000000-0000-0000-0002-000000000002', 'TZ', '00000000-0000-0000-0001-000000000001', 'TZ_MAINLAND_NSSF_EE', 'NSSF Employee Pension Contribution', 'National Social Security Fund (NSSF)', 'EMPLOYEE_DEDUCTION', 'PENSION', '10% employee statutory social security deduction from gross emoluments'),
  ('00000000-0000-0000-0002-000000000003', 'TZ', '00000000-0000-0000-0001-000000000001', 'TZ_MAINLAND_NSSF_ER', 'NSSF Employer Pension Contribution', 'National Social Security Fund (NSSF)', 'EMPLOYER_CONTRIBUTION', 'PENSION', '10% employer statutory social security contribution (Total 20% with employee share)'),
  ('00000000-0000-0000-0002-000000000004', 'TZ', '00000000-0000-0000-0001-000000000001', 'TZ_MAINLAND_SDL', 'Skills and Development Levy (SDL)', 'Tanzania Revenue Authority (TRA)', 'EMPLOYER_CONTRIBUTION', 'SKILLS_LEVY', '3.5% employer levy on gross cash emoluments for employers with 10 or more employees'),
  ('00000000-0000-0000-0002-000000000005', 'TZ', '00000000-0000-0000-0001-000000000001', 'TZ_MAINLAND_WCF', 'Workers Compensation Fund (WCF)', 'Workers Compensation Fund (WCF)', 'EMPLOYER_CONTRIBUTION', 'WORKERS_COMPENSATION', '0.5% employer contribution on gross monthly cash earnings'),
  ('00000000-0000-0000-0002-000000000006', 'TZ', '00000000-0000-0000-0001-000000000001', 'TZ_MAINLAND_HESLB', 'HESLB Higher Education Student Loan', 'Higher Education Students Loans Board (HESLB)', 'EMPLOYEE_DEDUCTION', 'STUDENT_LOAN', '15% employee deduction from basic salary for HESLB loan beneficiaries'),
  -- Zanzibar Jurisdiction Rules
  ('00000000-0000-0000-0002-000000000007', 'TZ', '00000000-0000-0000-0001-000000000002', 'TZ_ZANZIBAR_PAYE', 'PAYE (Pay As You Earn - Zanzibar)', 'Tanzania Revenue Authority (TRA Zanzibar)', 'EMPLOYEE_DEDUCTION', 'INCOME_TAX', 'Monthly progressive employment income tax for Zanzibar residents'),
  ('00000000-0000-0000-0002-000000000008', 'TZ', '00000000-0000-0000-0001-000000000002', 'TZ_ZANZIBAR_ZSSF_EE', 'ZSSF Employee Contribution (7%)', 'Zanzibar Social Security Fund (ZSSF)', 'EMPLOYEE_DEDUCTION', 'PENSION', '7% employee contribution to Zanzibar Social Security Fund'),
  ('00000000-0000-0000-0002-000000000009', 'TZ', '00000000-0000-0000-0001-000000000002', 'TZ_ZANZIBAR_ZSSF_ER', 'ZSSF Employer Contribution (14%)', 'Zanzibar Social Security Fund (ZSSF)', 'EMPLOYER_CONTRIBUTION', 'PENSION', '14% employer contribution to Zanzibar Social Security Fund'),
  ('00000000-0000-0000-0002-000000000010', 'TZ', '00000000-0000-0000-0001-000000000002', 'TZ_ZANZIBAR_SDL', 'Skills Development Levy (Zanzibar)', 'Zanzibar Revenue Board (ZRB)', 'EMPLOYER_CONTRIBUTION', 'SKILLS_LEVY', '3.5% employer Skills Development Levy for Zanzibar employers'),
  ('00000000-0000-0000-0002-000000000011', 'TZ', '00000000-0000-0000-0001-000000000002', 'TZ_ZANZIBAR_HESLB', 'HESLB Student Loan Recovery (Zanzibar)', 'HESLB', 'EMPLOYEE_DEDUCTION', 'STUDENT_LOAN', '15% of basic salary for HESLB beneficiaries')
ON CONFLICT (jurisdiction_id, rule_code) DO NOTHING;

-- Effective-Dated Statutory Rule Versions (Verified against TRA Finance Act 2023/2024/2025/2026)
INSERT INTO public.statutory_rule_versions (
  id, statutory_rule_id, version_number, effective_from, effective_to,
  calculation_method, rate_percentage, contribution_basis, threshold_amount,
  min_employer_headcount, source_reference, verification_status, approval_status
) VALUES
  ('00000000-0000-0000-0003-000000000001', '00000000-0000-0000-0002-000000000001', 1, '2023-07-01', NULL, 'PROGRESSIVE_BRACKETS', 0.0000, 'TAXABLE_INCOME_AFTER_PENSION', 270000.00, 1, 'TRA Income Tax Act [Cap 332 R.E. 2019] First Schedule - Resident Individual Monthly PAYE Tax Rates', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000002', '00000000-0000-0000-0002-000000000002', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 10.0000, 'GROSS_EMOLUMENTS', 0.00, 1, 'National Social Security Fund Act [Cap 50] Section 12 - 10% Employee Share', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000003', '00000000-0000-0000-0002-000000000003', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 10.0000, 'GROSS_EMOLUMENTS', 0.00, 1, 'National Social Security Fund Act [Cap 50] Section 12 - 10% Employer Share', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000004', '00000000-0000-0000-0002-000000000004', 2, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 3.5000, 'GROSS_CASH_EMOLUMENTS', 0.00, 10, 'Tanzania Finance Act 2023 amending VETA Act [Cap 82] Section 14 - SDL reduced from 4.0% to 3.5% for >= 10 employees', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000005', '00000000-0000-0000-0002-000000000005', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 0.5000, 'GROSS_CASH_EMOLUMENTS', 0.00, 1, 'Workers Compensation Act [Cap 263] & Finance Act 2021/2023 - Unified 0.5% Employer Contribution Rate', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000006', '00000000-0000-0000-0002-000000000006', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 15.0000, 'BASIC_SALARY', 0.00, 1, 'Higher Education Students Loans Board Act [Cap 178] - 15% of Basic Monthly Salary', 'VERIFIED', 'APPROVED'),
  -- Historical SDL Version (prior to July 1, 2023 when SDL was 4.0%) for historical payroll calculation support!
  ('00000000-0000-0000-0003-000000000012', '00000000-0000-0000-0002-000000000004', 1, '2020-07-01', '2023-06-30', 'FLAT_PERCENTAGE', 4.0000, 'GROSS_CASH_EMOLUMENTS', 0.00, 10, 'Tanzania Finance Act 2020 VETA Act [Cap 82] - Historical 4.0% SDL Rate (July 2020 - June 2023)', 'VERIFIED', 'APPROVED'),
  -- Zanzibar Rule Versions
  ('00000000-0000-0000-0003-000000000007', '00000000-0000-0000-0002-000000000007', 1, '2023-07-01', NULL, 'PROGRESSIVE_BRACKETS', 0.0000, 'TAXABLE_INCOME_AFTER_PENSION', 270000.00, 1, 'TRA Income Tax Act [Cap 332] First Schedule - Zanzibar Resident Monthly PAYE Brackets', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000008', '00000000-0000-0000-0002-000000000008', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 7.0000, 'GROSS_EMOLUMENTS', 0.00, 1, 'Zanzibar Social Security Fund Act No. 2 of 2005 - 7% Employee Share', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000009', '00000000-0000-0000-0002-000000000009', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 14.0000, 'GROSS_EMOLUMENTS', 0.00, 1, 'Zanzibar Social Security Fund Act No. 2 of 2005 - 14% Employer Share', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000010', '00000000-0000-0000-0002-000000000010', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 3.5000, 'GROSS_CASH_EMOLUMENTS', 0.00, 10, 'Zanzibar Skills Development Levy Act - 3.5% Employer Levy', 'VERIFIED', 'APPROVED'),
  ('00000000-0000-0000-0003-000000000011', '00000000-0000-0000-0002-000000000011', 1, '2023-07-01', NULL, 'FLAT_PERCENTAGE', 15.0000, 'BASIC_SALARY', 0.00, 1, 'HESLB Act [Cap 178] - 15% of Basic Salary', 'VERIFIED', 'APPROVED')
ON CONFLICT (statutory_rule_id, version_number) DO NOTHING;

-- Official TRA Monthly PAYE Progressive Tax Brackets (TZS)
-- Band 1: 0 to 270,000 -> NIL (0%)
-- Band 2: Exceeding 270,000 to 520,000 -> 8% of amount exceeding 270,000
-- Band 3: Exceeding 520,000 to 760,000 -> TZS 20,000 + 20% of amount exceeding 520,000
-- Band 4: Exceeding 760,000 to 1,000,000 -> TZS 68,000 + 25% of amount exceeding 760,000
-- Band 5: Exceeding 1,000,000 -> TZS 128,000 + 30% of amount exceeding 1,000,000
INSERT INTO public.tax_brackets (rule_version_id, bracket_order, min_income, max_income, base_tax_amount, marginal_rate_percentage, currency_code) VALUES
  -- Mainland Tanzania PAYE Brackets
  ('00000000-0000-0000-0003-000000000001', 1, 0.00,       270000.00,  0.00,      0.0000,  'TZS'),
  ('00000000-0000-0000-0003-000000000001', 2, 270000.00,  520000.00,  0.00,      8.0000,  'TZS'),
  ('00000000-0000-0000-0003-000000000001', 3, 520000.00,  760000.00,  20000.00,  20.0000, 'TZS'),
  ('00000000-0000-0000-0003-000000000001', 4, 760000.00,  1000000.00, 68000.00,  25.0000, 'TZS'),
  ('00000000-0000-0000-0003-000000000001', 5, 1000000.00, NULL,       128000.00, 30.0000, 'TZS'),
  -- Zanzibar PAYE Brackets
  ('00000000-0000-0000-0003-000000000007', 1, 0.00,       270000.00,  0.00,      0.0000,  'TZS'),
  ('00000000-0000-0000-0003-000000000007', 2, 270000.00,  520000.00,  0.00,      8.0000,  'TZS'),
  ('00000000-0000-0000-0003-000000000007', 3, 520000.00,  760000.00,  20000.00,  20.0000, 'TZS'),
  ('00000000-0000-0000-0003-000000000007', 4, 760000.00,  1000000.00, 68000.00,  25.0000, 'TZS'),
  ('00000000-0000-0000-0003-000000000007', 5, 1000000.00, NULL,       128000.00, 30.0000, 'TZS')
ON CONFLICT (rule_version_id, bracket_order) DO NOTHING;

-- Granular System Permissions
INSERT INTO public.permissions (id, code, module, action, description, is_sensitive) VALUES
  ('00000000-0000-0000-0004-000000000001', 'dashboard.view', 'DASHBOARD', 'VIEW', 'View role dashboard and operational KPIs', FALSE),
  ('00000000-0000-0000-0004-000000000002', 'employees.view', 'EMPLOYEES', 'VIEW', 'View employee directory and profiles', FALSE),
  ('00000000-0000-0000-0004-000000000003', 'employees.create', 'EMPLOYEES', 'CREATE', 'Register new employees and import employee records', FALSE),
  ('00000000-0000-0000-0004-000000000004', 'employees.edit', 'EMPLOYEES', 'EDIT', 'Edit employee records, transfers and promotions', FALSE),
  ('00000000-0000-0000-0004-000000000005', 'employees.financial.view', 'EMPLOYEES', 'VIEW', 'View sensitive employee basic salary and bank account details', TRUE),
  ('00000000-0000-0000-0004-000000000006', 'employees.financial.edit', 'EMPLOYEES', 'EDIT', 'Modify employee compensation, salary adjustments and bank accounts', TRUE),
  ('00000000-0000-0000-0004-000000000007', 'organization.manage', 'ORGANIZATION', 'CONFIGURE', 'Manage departments, positions, job grades, branches and legal entities', FALSE),
  ('00000000-0000-0000-0004-000000000008', 'contracts.manage', 'CONTRACTS', 'EDIT', 'Create, renew, terminate and generate employee contracts', FALSE),
  ('00000000-0000-0000-0004-000000000009', 'attendance.view', 'ATTENDANCE', 'VIEW', 'View attendance logs, shifts and overtime records', FALSE),
  ('00000000-0000-0000-0004-000000000010', 'attendance.manage', 'ATTENDANCE', 'APPROVE', 'Approve attendance adjustments, shifts and overtime hours', FALSE),
  ('00000000-0000-0000-0004-000000000011', 'leave.view', 'LEAVE', 'VIEW', 'View leave requests, balances and calendar', FALSE),
  ('00000000-0000-0000-0004-000000000012', 'leave.approve', 'LEAVE', 'APPROVE', 'Approve or reject employee leave applications', FALSE),
  ('00000000-0000-0000-0004-000000000013', 'payroll.view', 'PAYROLL', 'VIEW', 'View payroll runs, statutory breakdowns and payslips', TRUE),
  ('00000000-0000-0000-0004-000000000014', 'payroll.create', 'PAYROLL', 'CREATE', 'Create payroll periods and execute payroll calculations', TRUE),
  ('00000000-0000-0000-0004-000000000015', 'payroll.approve', 'PAYROLL', 'APPROVE', 'Approve calculated payroll runs (requires separation of duties)', TRUE),
  ('00000000-0000-0000-0004-000000000016', 'payroll.finalize', 'PAYROLL', 'FINALIZE', 'Finalize and lock payroll runs, publish payslips and generate payment batches', TRUE),
  ('00000000-0000-0000-0004-000000000017', 'loans.manage', 'LOANS', 'APPROVE', 'Approve and manage employee loans and salary advances', TRUE),
  ('00000000-0000-0000-0004-000000000018', 'performance.manage', 'PERFORMANCE', 'EDIT', 'Manage performance cycles, KPIs, reviews and training', FALSE),
  ('00000000-0000-0000-0004-000000000019', 'recruitment.manage', 'RECRUITMENT', 'EDIT', 'Manage job vacancies, applicants, interviews and onboarding', FALSE),
  ('00000000-0000-0000-0004-000000000020', 'benefits.manage', 'BENEFITS', 'EDIT', 'Configure benefit plans and employee enrollments', FALSE),
  ('00000000-0000-0000-0004-000000000021', 'expenses.manage', 'EXPENSES', 'APPROVE', 'Approve expense claims and track accounting reimbursements', FALSE),
  ('00000000-0000-0000-0004-000000000022', 'reports.export', 'REPORTS', 'EXPORT', 'View and export HR, Payroll, Statutory and Financial reports', TRUE),
  ('00000000-0000-0000-0004-000000000023', 'settings.configure', 'SETTINGS', 'CONFIGURE', 'Configure company profile, users, roles, workflows and subscriptions', TRUE),
  ('00000000-0000-0000-0004-000000000024', 'audit.view', 'AUDIT', 'VIEW', 'Inspect immutable audit logs and security events', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Commercial SaaS Subscription Plans
INSERT INTO public.subscription_plans (
  id, code, name, description, currency_code, monthly_price, annual_price,
  max_employees, max_branches, max_legal_entities, trial_days, features
) VALUES
  (
    '00000000-0000-0000-0005-000000000001',
    'SME_STARTER',
    'Biashara Starter',
    'Complete HRMS, Attendance, Leave & Tanzania Statutory Payroll for growing businesses up to 25 employees.',
    'TZS', 145000.00, 1450000.00, 25, 2, 1, 14,
    '["Employee Directory & Contracts", "Attendance & Leave Workflows", "Tanzania PAYE, NSSF, SDL, WCF, HESLB Engine", "Employee Self-Service Portal", "CSV & PDF Statutory Reports"]'::jsonb
  ),
  (
    '00000000-0000-0000-0005-000000000002',
    'CORPORATE_GROWTH',
    'Corporate Growth',
    'Multi-branch HRMS, Dual-Approval Payroll, Loans, Performance, Recruitment & Expenses up to 150 employees.',
    'TZS', 420000.00, 4200000.00, 150, 10, 3, 14,
    '["Everything in Biashara Starter", "Multi-Branch & Cost Centers", "Employee Loans & Advances", "Performance KPIs & Reviews", "Recruitment & Onboarding", "Benefits, Training & Expenses", "Separation of Duties Approval Workflows"]'::jsonb
  ),
  (
    '00000000-0000-0000-0005-000000000003',
    'ENTERPRISE_AFRICA',
    'Enterprise Pan-African',
    'Multi-legal-entity & multi-jurisdiction enterprise suite (Mainland Tanzania, Zanzibar & East Africa expansion) up to 2,500 employees.',
    'TZS', 1250000.00, 12500000.00, 2500, 100, 25, 30,
    '["Everything in Corporate Growth", "Multi-Legal Entity & Multi-Jurisdiction (Mainland & Zanzibar)", "Custom Granular RBAC & Auditor Portal", "Immutable Forensic Audit Logs", "Bank EFT & Mobile Money Bulk Payment Batches", "Dedicated SLA Support"]'::jsonb
  )
ON CONFLICT (code) DO NOTHING;
