-- ============================================================================
-- MACROLL ENTERPRISE HRMS & PAYROLL SAAS PLATFORM
-- Migration 002: Workforce, Contracts, Compensation, Attendance & Leave
-- ============================================================================

-- ============================================================================
-- 1. EMPLOYEE & CONTRACT DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_entity_id UUID NOT NULL REFERENCES public.legal_entities(id) ON DELETE RESTRICT,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE RESTRICT,
  job_grade_id UUID REFERENCES public.job_grades(id) ON DELETE SET NULL,
  work_location_id UUID REFERENCES public.work_locations(id) ON DELETE SET NULL,
  reporting_manager_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,

  -- Personal Information
  employee_number VARCHAR(50) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  full_name VARCHAR(300) GENERATED ALWAYS AS (
    TRIM(first_name || ' ' || COALESCE(NULLIF(middle_name, '') || ' ', '') || last_name)
  ) STORED,
  profile_image_url TEXT,
  date_of_birth DATE NOT NULL,
  gender VARCHAR(20) CHECK (gender IN ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY')),
  marital_status VARCHAR(25) DEFAULT 'SINGLE',
  nationality VARCHAR(80) NOT NULL DEFAULT 'Tanzanian',
  national_id_number VARCHAR(60), -- NIDA Number
  tin_number VARCHAR(40),         -- Employee TRA TIN
  nssf_number VARCHAR(60),        -- NSSF/PSSSF Member Number
  heslb_index_number VARCHAR(60), -- Form IV Index Number for HESLB
  has_heslb_loan BOOLEAN NOT NULL DEFAULT FALSE,
  is_primary_employment BOOLEAN NOT NULL DEFAULT TRUE,

  -- Contact Details
  work_email VARCHAR(255) NOT NULL,
  personal_email VARCHAR(255),
  phone_number VARCHAR(50) NOT NULL,
  residential_address TEXT,
  city VARCHAR(100),
  postal_address VARCHAR(150),

  -- Employment Lifecycle
  hire_date DATE NOT NULL,
  probation_end_date DATE,
  confirmation_date DATE,
  employee_category VARCHAR(40) NOT NULL DEFAULT 'MANAGEMENT_AND_STAFF' CHECK (employee_category IN ('EXECUTIVE', 'MANAGEMENT_AND_STAFF', 'TECHNICAL', 'OPERATIONAL', 'INTERN', 'CONSULTANT')),
  employment_type VARCHAR(30) NOT NULL DEFAULT 'PERMANENT' CHECK (employment_type IN ('PERMANENT', 'FIXED_TERM', 'PART_TIME', 'CASUAL', 'INTERNSHIP', 'PROBATIONARY')),
  employment_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (employment_status IN ('ACTIVE', 'ON_PROBATION', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED', 'RESIGNED', 'RETIRED', 'ARCHIVED')),
  termination_date DATE,
  termination_reason TEXT,

  -- Sensitive Financial Details (Protected by strict permission checks)
  basic_salary NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (basic_salary >= 0),
  currency_code VARCHAR(3) NOT NULL DEFAULT 'TZS' REFERENCES public.currencies(code),
  payment_frequency VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (payment_frequency IN ('MONTHLY', 'BIWEEKLY', 'WEEKLY')),
  payment_method VARCHAR(30) NOT NULL DEFAULT 'BANK_TRANSFER' CHECK (payment_method IN ('BANK_TRANSFER', 'MOBILE_MONEY', 'CHEQUE')),
  bank_name VARCHAR(120),
  bank_branch VARCHAR(120),
  bank_account_number VARCHAR(80),
  bank_swift_code VARCHAR(30),
  mobile_money_provider VARCHAR(40),
  mobile_money_number VARCHAR(40),

  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, employee_number),
  UNIQUE (tenant_id, work_email)
);

-- Link department manager FK now that employees table exists
ALTER TABLE public.departments
  DROP CONSTRAINT IF EXISTS fk_departments_manager,
  ADD CONSTRAINT fk_departments_manager
  FOREIGN KEY (manager_employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.emergency_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  relationship VARCHAR(60) NOT NULL,
  phone_number VARCHAR(50) NOT NULL,
  alternate_phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contract_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  contract_type VARCHAR(30) NOT NULL CHECK (contract_type IN ('PERMANENT', 'FIXED_TERM', 'PART_TIME', 'PROBATIONARY', 'INTERNSHIP', 'CONSULTANCY')),
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  body_template TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.employee_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.contract_templates(id) ON DELETE SET NULL,
  contract_number VARCHAR(60) NOT NULL,
  contract_type VARCHAR(30) NOT NULL CHECK (contract_type IN ('PERMANENT', 'FIXED_TERM', 'PART_TIME', 'PROBATIONARY', 'INTERNSHIP', 'CONSULTANCY')),
  start_date DATE NOT NULL,
  end_date DATE,
  probation_months SMALLINT NOT NULL DEFAULT 3,
  notice_period_days SMALLINT NOT NULL DEFAULT 30,
  contracted_basic_salary NUMERIC(15,2) NOT NULL CHECK (contracted_basic_salary >= 0),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  working_hours_per_week NUMERIC(5,2) NOT NULL DEFAULT 40.00,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'RENEWED', 'EXPIRED', 'TERMINATED')),
  signed_at TIMESTAMPTZ,
  document_path TEXT,
  termination_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, contract_number)
);

CREATE TABLE IF NOT EXISTS public.employee_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  document_category VARCHAR(40) NOT NULL CHECK (document_category IN ('CONTRACT', 'IDENTIFICATION', 'CERTIFICATE', 'PAYSLIP', 'EMPLOYMENT_LETTER', 'DISCIPLINARY', 'OTHER')),
  title VARCHAR(200) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL CHECK (mime_type IN ('application/pdf', 'image/png', 'image/jpeg', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760), -- max 10MB
  storage_bucket VARCHAR(80) NOT NULL DEFAULT 'private-employee-documents',
  storage_object_path TEXT NOT NULL,
  is_employee_visible BOOLEAN NOT NULL DEFAULT TRUE,
  expiry_date DATE,
  uploaded_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.employee_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  change_type VARCHAR(40) NOT NULL CHECK (change_type IN ('HIRE', 'PROMOTION', 'TRANSFER', 'SALARY_ADJUSTMENT', 'STATUS_CHANGE', 'CONTRACT_RENEWAL', 'TERMINATION', 'REACTIVATION')),
  effective_date DATE NOT NULL,
  previous_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL,
  approved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. COMPENSATION & SALARY STRUCTURES DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.salary_structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  pay_frequency VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (pay_frequency IN ('MONTHLY', 'BIWEEKLY', 'WEEKLY')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.salary_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  structure_id UUID REFERENCES public.salary_structures(id) ON DELETE CASCADE,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(120) NOT NULL,
  component_type VARCHAR(30) NOT NULL CHECK (component_type IN ('EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION')),
  category VARCHAR(40) NOT NULL CHECK (category IN ('BASIC', 'HOUSING', 'TRANSPORT', 'COMMUNICATION', 'MEDICAL', 'OVERTIME', 'BONUS', 'COMMISSION', 'OTHER_EARNING', 'STATUTORY_DEDUCTION', 'VOLUNTARY_DEDUCTION', 'LOAN_DEDUCTION', 'STATUTORY_EMPLOYER')),
  calculation_type VARCHAR(30) NOT NULL DEFAULT 'FIXED_AMOUNT' CHECK (calculation_type IN ('FIXED_AMOUNT', 'PERCENTAGE_OF_BASIC', 'PERCENTAGE_OF_GROSS', 'FORMULA')),
  default_value NUMERIC(15,4) NOT NULL DEFAULT 0.0000,
  is_taxable BOOLEAN NOT NULL DEFAULT TRUE,
  is_pensionable BOOLEAN NOT NULL DEFAULT TRUE,
  is_sdl_applicable BOOLEAN NOT NULL DEFAULT TRUE,
  is_wcf_applicable BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.employee_compensation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  salary_structure_id UUID REFERENCES public.salary_structures(id) ON DELETE SET NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  basic_salary NUMERIC(15,2) NOT NULL CHECK (basic_salary >= 0),
  housing_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (housing_allowance >= 0),
  transport_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (transport_allowance >= 0),
  communication_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (communication_allowance >= 0),
  medical_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (medical_allowance >= 0),
  other_taxable_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (other_taxable_allowance >= 0),
  other_nontaxable_allowance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (other_nontaxable_allowance >= 0),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  approved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.allowances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  component_id UUID REFERENCES public.salary_components(id) ON DELETE SET NULL,
  allowance_name VARCHAR(120) NOT NULL,
  allowance_type VARCHAR(30) NOT NULL DEFAULT 'RECURRING' CHECK (allowance_type IN ('RECURRING', 'ONE_TIME')),
  amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  is_taxable BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from DATE NOT NULL,
  effective_to DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. ATTENDANCE & TIME MANAGEMENT DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(30) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  break_minutes SMALLINT NOT NULL DEFAULT 60,
  grace_period_minutes SMALLINT NOT NULL DEFAULT 15,
  is_night_shift BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.work_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE RESTRICT,
  effective_from DATE NOT NULL,
  effective_to DATE,
  working_days TEXT[] NOT NULL DEFAULT ARRAY['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  shift_id UUID REFERENCES public.shifts(id) ON DELETE SET NULL,
  attendance_date DATE NOT NULL,
  clock_in_at TIMESTAMPTZ,
  clock_out_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'PRESENT' CHECK (status IN ('PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE', 'HALF_DAY', 'HOLIDAY', 'WEEKEND')),
  regular_hours NUMERIC(5,2) NOT NULL DEFAULT 8.00 CHECK (regular_hours >= 0),
  overtime_normal_hours NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (overtime_normal_hours >= 0),
  overtime_holiday_hours NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (overtime_holiday_hours >= 0),
  late_minutes INTEGER NOT NULL DEFAULT 0 CHECK (late_minutes >= 0),
  early_departure_minutes INTEGER NOT NULL DEFAULT 0 CHECK (early_departure_minutes >= 0),
  capture_source VARCHAR(30) NOT NULL DEFAULT 'WEB_PORTAL' CHECK (capture_source IN ('WEB_PORTAL', 'MOBILE_ESS', 'BIOMETRIC_DEVICE', 'MANAGER_ENTRY')),
  biometric_device_id VARCHAR(80),
  overtime_approved BOOLEAN NOT NULL DEFAULT FALSE,
  overtime_approved_by UUID REFERENCES public.profiles(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, employee_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS public.attendance_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  attendance_record_id UUID NOT NULL REFERENCES public.attendance_records(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES public.profiles(id),
  previous_clock_in TIMESTAMPTZ,
  previous_clock_out TIMESTAMPTZ,
  previous_status VARCHAR(30),
  new_clock_in TIMESTAMPTZ,
  new_clock_out TIMESTAMPTZ,
  new_status VARCHAR(30) NOT NULL,
  reason TEXT NOT NULL,
  approval_status VARCHAR(25) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. LEAVE MANAGEMENT DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.leave_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code VARCHAR(30) NOT NULL,
  name_en VARCHAR(100) NOT NULL,
  name_sw VARCHAR(100) NOT NULL,
  default_days_per_year NUMERIC(5,2) NOT NULL CHECK (default_days_per_year >= 0),
  is_paid BOOLEAN NOT NULL DEFAULT TRUE,
  accrual_method VARCHAR(30) NOT NULL DEFAULT 'ANNUAL_UPFRONT' CHECK (accrual_method IN ('ANNUAL_UPFRONT', 'MONTHLY_ACCRUAL', 'NONE')),
  carry_forward_max_days NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  requires_attachment BOOLEAN NOT NULL DEFAULT FALSE,
  applicable_gender VARCHAR(20) NOT NULL DEFAULT 'ALL' CHECK (applicable_gender IN ('ALL', 'MALE', 'FEMALE')),
  statutory_reference TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.leave_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  leave_type_id UUID NOT NULL REFERENCES public.leave_types(id) ON DELETE CASCADE,
  employee_category VARCHAR(40) NOT NULL DEFAULT 'ALL',
  min_tenure_months SMALLINT NOT NULL DEFAULT 0,
  max_consecutive_days SMALLINT NOT NULL DEFAULT 28,
  min_notice_days SMALLINT NOT NULL DEFAULT 3,
  require_multi_level_approval BOOLEAN NOT NULL DEFAULT FALSE,
  exclude_weekends BOOLEAN NOT NULL DEFAULT TRUE,
  exclude_public_holidays BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.leave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type_id UUID NOT NULL REFERENCES public.leave_types(id) ON DELETE CASCADE,
  leave_year INTEGER NOT NULL,
  entitled_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  carried_forward_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  accrued_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  used_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  pending_days NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  available_days NUMERIC(5,2) GENERATED ALWAYS AS (
    entitled_days + carried_forward_days + accrued_days - used_days - pending_days
  ) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, employee_id, leave_type_id, leave_year)
);

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type_id UUID NOT NULL REFERENCES public.leave_types(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days NUMERIC(5,2) NOT NULL CHECK (total_days > 0),
  reason TEXT NOT NULL,
  handover_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  attachment_path TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_MANAGER' CHECK (status IN ('PENDING_MANAGER', 'PENDING_HR', 'APPROVED', 'REJECTED', 'CANCELLED')),
  rejection_reason TEXT,
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.leave_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  leave_request_id UUID NOT NULL REFERENCES public.leave_requests(id) ON DELETE CASCADE,
  approval_level SMALLINT NOT NULL DEFAULT 1,
  approver_user_id UUID NOT NULL REFERENCES public.profiles(id),
  decision VARCHAR(20) NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  comments TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employees_tenant ON public.employees(tenant_id);
CREATE INDEX IF NOT EXISTS idx_employees_department ON public.employees(tenant_id, department_id);
CREATE INDEX IF NOT EXISTS idx_employees_branch ON public.employees(tenant_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_tenant_date ON public.attendance_records(tenant_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_leave_requests_tenant_status ON public.leave_requests(tenant_id, status);
