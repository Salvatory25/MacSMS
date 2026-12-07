-- ============================================================================
-- MACROLL ENTERPRISE HRMS & PAYROLL SAAS PLATFORM
-- Migration 001: Core Platform, Geography, Company, Organization & Security RBAC
-- ============================================================================

-- PostgreSQL 13+ provides native gen_random_uuid() in core

-- Helper trigger function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. GEOGRAPHY DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.currencies (
  code VARCHAR(3) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  symbol VARCHAR(10) NOT NULL,
  decimal_places SMALLINT NOT NULL DEFAULT 2,
  rounding_mode VARCHAR(20) NOT NULL DEFAULT 'HALF_UP',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.countries (
  code VARCHAR(2) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  iso3 VARCHAR(3) NOT NULL UNIQUE,
  phone_code VARCHAR(10) NOT NULL,
  default_currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  default_timezone VARCHAR(64) NOT NULL DEFAULT 'Africa/Dar_es_Salaam',
  default_locale VARCHAR(10) NOT NULL DEFAULT 'en-TZ',
  compliance_engine_ready BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.jurisdictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code) ON DELETE RESTRICT,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  tax_authority_name VARCHAR(150) NOT NULL,
  description TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.country_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(2) NOT NULL UNIQUE REFERENCES public.countries(code) ON DELETE CASCADE,
  tax_year_start_month SMALLINT NOT NULL DEFAULT 7, -- Tanzania fiscal year July-June
  standard_working_days_per_week SMALLINT NOT NULL DEFAULT 5,
  standard_working_hours_per_day NUMERIC(4,2) NOT NULL DEFAULT 8.00,
   standard_working_hours_per_month NUMERIC(6,2) NOT NULL DEFAULT 176.00,
  min_annual_leave_days NUMERIC(5,2) NOT NULL DEFAULT 28.00,
  maternity_leave_days SMALLINT NOT NULL DEFAULT 84,
  paternity_leave_days SMALLINT NOT NULL DEFAULT 3,
  overtime_normal_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.50,
  overtime_holiday_multiplier NUMERIC(4,2) NOT NULL DEFAULT 2.00,
  date_format VARCHAR(20) NOT NULL DEFAULT 'DD/MM/YYYY',
  supported_languages TEXT[] NOT NULL DEFAULT ARRAY['en', 'sw'],
  legislation_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. PLATFORM & SAAS SUBSCRIPTION DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  status VARCHAR(30) NOT NULL DEFAULT 'TRIAL' CHECK (status IN ('TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'SUSPENDED', 'EXPIRED', 'ARCHIVED')),
  primary_country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  billing_email VARCHAR(255) NOT NULL,
  billing_phone VARCHAR(50),
  trial_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  monthly_price NUMERIC(15,2) NOT NULL CHECK (monthly_price >= 0),
  annual_price NUMERIC(15,2) NOT NULL CHECK (annual_price >= 0),
  max_employees INTEGER NOT NULL CHECK (max_employees > 0),
  max_branches INTEGER NOT NULL DEFAULT 5,
  max_legal_entities INTEGER NOT NULL DEFAULT 1,
  trial_days INTEGER NOT NULL DEFAULT 14,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  status VARCHAR(30) NOT NULL DEFAULT 'TRIAL' CHECK (status IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD', 'SUSPENDED', 'CANCELLED', 'EXPIRED')),
  billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL')),
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL,
  grace_period_ends_at TIMESTAMPTZ,
  auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
  employee_limit_override INTEGER,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  invoice_number VARCHAR(50) NOT NULL UNIQUE,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  subtotal NUMERIC(15,2) NOT NULL,
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(15,2) NOT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('DRAFT', 'OPEN', 'PAID', 'VOID', 'OVERDUE')),
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  billing_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(40) NOT NULL CHECK (payment_method IN ('MPESA', 'TIGOPESA', 'AIRTEL_MONEY', 'HALOPESA', 'BANK_TRANSFER', 'CARD')),
  provider_name VARCHAR(60) NOT NULL,
  external_transaction_ref VARCHAR(120),
  status VARCHAR(25) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'FAILED', 'REFUNDED')),
  verified_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARNING', 'MAINTENANCE', 'CRITICAL')),
  target_status VARCHAR(30) DEFAULT 'ALL',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  ticket_number VARCHAR(40) NOT NULL UNIQUE,
  subject VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'GENERAL' CHECK (category IN ('GENERAL', 'PAYROLL', 'COMPLIANCE', 'BILLING', 'TECHNICAL', 'ACCESS_REQUEST')),
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  status VARCHAR(25) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  description TEXT NOT NULL,
  resolution_notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Time-limited, explicitly authorized support access grants so Super Admins
-- NEVER automatically access private employee payroll information.
CREATE TABLE IF NOT EXISTS public.super_admin_access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  granted_by_user_id UUID NOT NULL,
  support_user_id UUID NOT NULL,
  scope VARCHAR(60) NOT NULL CHECK (scope IN ('COMPANY_CONFIG_ONLY', 'PAYROLL_DIAGNOSTIC_READONLY')),
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. COMPANY & ORGANIZATION DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_name VARCHAR(200) NOT NULL,
  trading_name VARCHAR(200),
  logo_url TEXT,
  registration_number VARCHAR(80), -- BRELA Registration No.
  tin_number VARCHAR(40),          -- TRA TIN
  vat_number VARCHAR(40),
  nssf_employer_number VARCHAR(60),
  wcf_employer_number VARCHAR(60),
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  default_jurisdiction_id UUID NOT NULL REFERENCES public.jurisdictions(id),
  default_currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  official_email VARCHAR(255) NOT NULL,
  official_phone VARCHAR(50),
  physical_address TEXT,
  postal_address VARCHAR(150),
  website VARCHAR(255),
  industry VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.legal_entities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  code VARCHAR(40) NOT NULL,
  registration_number VARCHAR(80),
  tin_number VARCHAR(40) NOT NULL,
  nssf_number VARCHAR(60),
  wcf_number VARCHAR(60),
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  jurisdiction_id UUID NOT NULL REFERENCES public.jurisdictions(id),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_entity_id UUID NOT NULL REFERENCES public.legal_entities(id) ON DELETE RESTRICT,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(40) NOT NULL,
  region VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  address TEXT,
  phone VARCHAR(50),
  email VARCHAR(255),
  jurisdiction_id UUID NOT NULL REFERENCES public.jurisdictions(id),
  is_headquarters BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  working_days TEXT[] NOT NULL DEFAULT ARRAY['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'],
  work_start_time TIME NOT NULL DEFAULT '08:00:00',
  work_end_time TIME NOT NULL DEFAULT '17:00:00',
  daily_work_hours NUMERIC(4,2) NOT NULL DEFAULT 8.00,
  monthly_work_hours NUMERIC(6,2) NOT NULL DEFAULT 176.00,
  late_grace_minutes SMALLINT NOT NULL DEFAULT 15,
  payroll_frequency VARCHAR(20) NOT NULL DEFAULT 'MONTHLY' CHECK (payroll_frequency IN ('MONTHLY', 'BIWEEKLY', 'WEEKLY')),
  payroll_cutoff_day SMALLINT NOT NULL DEFAULT 25 CHECK (payroll_cutoff_day BETWEEN 1 AND 31),
  pay_day SMALLINT NOT NULL DEFAULT 28 CHECK (pay_day BETWEEN 1 AND 31),
  currency_rounding_unit NUMERIC(6,2) NOT NULL DEFAULT 1.00,
  enforce_dual_payroll_approval BOOLEAN NOT NULL DEFAULT TRUE, -- Preparer cannot approve own payroll
  allow_self_service_profile_edit BOOLEAN NOT NULL DEFAULT TRUE,
  default_language VARCHAR(10) NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  parent_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(40) NOT NULL,
  cost_center_code VARCHAR(50),
  manager_employee_id UUID, -- circular FK added after employees table creation
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.job_grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code VARCHAR(30) NOT NULL,
  name VARCHAR(100) NOT NULL,
  min_salary NUMERIC(15,2) NOT NULL CHECK (min_salary >= 0),
  midpoint_salary NUMERIC(15,2) NOT NULL CHECK (midpoint_salary >= min_salary),
  max_salary NUMERIC(15,2) NOT NULL CHECK (max_salary >= midpoint_salary),
  currency_code VARCHAR(3) NOT NULL REFERENCES public.currencies(code),
  level_rank SMALLINT NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  job_grade_id UUID REFERENCES public.job_grades(id) ON DELETE SET NULL,
  reports_to_position_id UUID REFERENCES public.positions(id) ON DELETE SET NULL,
  title VARCHAR(150) NOT NULL,
  code VARCHAR(40) NOT NULL,
  approved_headcount INTEGER NOT NULL DEFAULT 1 CHECK (approved_headcount >= 1),
  is_exempt_from_overtime BOOLEAN NOT NULL DEFAULT FALSE,
  responsibilities TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.work_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(40) NOT NULL,
  location_type VARCHAR(30) NOT NULL DEFAULT 'OFFICE' CHECK (location_type IN ('OFFICE', 'FIELD', 'WAREHOUSE', 'FACTORY', 'REMOTE')),
  gps_latitude NUMERIC(9,6),
  gps_longitude NUMERIC(9,6),
  geofence_radius_meters INTEGER DEFAULT 250,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

-- ============================================================================
-- 4. SECURITY & GRANULAR RBAC DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY, -- matches auth.users.id
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(50),
  avatar_url TEXT,
  preferred_language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'sw')),
  is_platform_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE, -- NULL for system default templates
  code VARCHAR(60) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
  scope_type VARCHAR(30) NOT NULL DEFAULT 'TENANT' CHECK (scope_type IN ('PLATFORM', 'TENANT', 'LEGAL_ENTITY', 'BRANCH', 'DEPARTMENT', 'SELF')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(100) NOT NULL UNIQUE, -- e.g. 'payroll.finalize', 'employees.financial.view'
  module VARCHAR(50) NOT NULL,
  action VARCHAR(30) NOT NULL CHECK (action IN ('VIEW', 'CREATE', 'EDIT', 'DELETE', 'APPROVE', 'EXPORT', 'FINALIZE', 'CONFIGURE')),
  description TEXT NOT NULL,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  legal_entity_id UUID REFERENCES public.legal_entities(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.approval_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  workflow_type VARCHAR(40) NOT NULL CHECK (workflow_type IN ('LEAVE_REQUEST', 'PAYROLL_RUN', 'LOAN_APPLICATION', 'EXPENSE_CLAIM', 'SALARY_ADJUSTMENT', 'ATTENDANCE_CORRECTION')),
  name VARCHAR(150) NOT NULL,
  require_separation_of_duties BOOLEAN NOT NULL DEFAULT TRUE,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of { step_order, role_code, min_approvers }
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, workflow_type)
);

CREATE INDEX IF NOT EXISTS idx_legal_entities_tenant ON public.legal_entities(tenant_id);
CREATE INDEX IF NOT EXISTS idx_branches_tenant ON public.branches(tenant_id);
CREATE INDEX IF NOT EXISTS idx_departments_tenant ON public.departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_positions_tenant ON public.positions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_profiles_tenant ON public.profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_tenant ON public.user_roles(user_id, tenant_id);
