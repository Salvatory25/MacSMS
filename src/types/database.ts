// ============================================================================
// MACROLL ENTERPRISE HRMS & PAYROLL SAAS PLATFORM
// Comprehensive TypeScript Domain Types
// ============================================================================

export type LanguageCode = 'en' | 'sw';
export type CurrencyCode = 'TZS' | 'KES' | 'UGX' | 'RWF' | 'USD';
export type CountryCode = 'TZ' | 'KE' | 'UG' | 'RW';

export type WorkspaceEnvironment =
  | 'SUPER_ADMIN'
  | 'COMPANY_ADMIN'
  | 'HR_FINANCE'
  | 'EMPLOYEE_ESS';

export type SystemRoleCode =
  | 'PLATFORM_SUPER_ADMIN'
  | 'COMPANY_OWNER'
  | 'COMPANY_ADMIN'
  | 'HR_MANAGER'
  | 'HR_OFFICER'
  | 'PAYROLL_OFFICER'
  | 'FINANCE_OFFICER'
  | 'DEPARTMENT_MANAGER'
  | 'AUDITOR'
  | 'EMPLOYEE';

export type PermissionCode =
  | 'dashboard.view'
  | 'employees.view'
  | 'employees.create'
  | 'employees.edit'
  | 'employees.financial.view'
  | 'employees.financial.edit'
  | 'organization.manage'
  | 'contracts.manage'
  | 'attendance.view'
  | 'attendance.manage'
  | 'leave.view'
  | 'leave.approve'
  | 'payroll.view'
  | 'payroll.create'
  | 'payroll.approve'
  | 'payroll.finalize'
  | 'loans.manage'
  | 'performance.manage'
  | 'recruitment.manage'
  | 'benefits.manage'
  | 'expenses.manage'
  | 'reports.export'
  | 'settings.configure'
  | 'audit.view';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: 'TRIAL' | 'ACTIVE' | 'GRACE_PERIOD' | 'SUSPENDED' | 'EXPIRED' | 'ARCHIVED';
  primary_country_code: CountryCode;
  billing_email: string;
  billing_phone: string;
  trial_ends_at: string;
  created_at: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  currency_code: CurrencyCode;
  monthly_price: string; // NUMERIC(15,2) decimal string
  annual_price: string;
  max_employees: number;
  max_branches: number;
  max_legal_entities: number;
  trial_days: number;
  features: string[];
  is_public: boolean;
  is_active: boolean;
}

export interface Subscription {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'GRACE_PERIOD' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED';
  billing_cycle: 'MONTHLY' | 'ANNUAL';
  current_period_start: string;
  current_period_end: string;
  grace_period_ends_at?: string;
  auto_renew: boolean;
  employee_limit_override?: number;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  subscription_id: string;
  invoice_number: string;
  currency_code: CurrencyCode;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  status: 'DRAFT' | 'OPEN' | 'PAID' | 'VOID' | 'OVERDUE';
  due_date: string;
  paid_at?: string;
  billing_notes?: string;
}

export interface PaymentRecordSaaS {
  id: string;
  tenant_id: string;
  invoice_id: string;
  currency_code: CurrencyCode;
  amount: string;
  payment_method: 'MPESA' | 'TIGOPESA' | 'AIRTEL_MONEY' | 'HALOPESA' | 'BANK_TRANSFER' | 'CARD';
  provider_name: string;
  external_transaction_ref?: string;
  status: 'PENDING' | 'VERIFIED' | 'FAILED' | 'REFUNDED';
  verified_at?: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  tenant_id: string;
  ticket_number: string;
  subject: string;
  category: 'GENERAL' | 'PAYROLL' | 'COMPLIANCE' | 'BILLING' | 'TECHNICAL' | 'ACCESS_REQUEST';
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  description: string;
  resolution_notes?: string;
  created_at: string;
}

export interface SuperAdminAccessGrant {
  id: string;
  tenant_id: string;
  granted_by_user_id: string;
  support_user_id: string;
  scope: 'COMPANY_CONFIG_ONLY' | 'PAYROLL_DIAGNOSTIC_READONLY';
  reason: string;
  expires_at: string;
  revoked_at?: string;
  created_at: string;
}

export interface Jurisdiction {
  id: string;
  country_code: CountryCode;
  code: string;
  name: string;
  tax_authority_name: string;
  description: string;
  is_verified: boolean;
  is_active: boolean;
}

export interface Company {
  id: string;
  tenant_id: string;
  legal_name: string;
  trading_name: string;
  logo_url?: string;
  registration_number: string;
  tin_number: string;
  vat_number?: string;
  nssf_employer_number: string;
  wcf_employer_number: string;
  country_code: CountryCode;
  default_jurisdiction_id: string;
  default_currency_code: CurrencyCode;
  official_email: string;
  official_phone: string;
  physical_address: string;
  postal_address?: string;
  website?: string;
  industry: string;
}

export interface LegalEntity {
  id: string;
  tenant_id: string;
  company_id: string;
  name: string;
  code: string;
  registration_number: string;
  tin_number: string;
  nssf_number: string;
  wcf_number: string;
  country_code: CountryCode;
  jurisdiction_id: string;
  currency_code: CurrencyCode;
  is_primary: boolean;
  is_active: boolean;
}

export interface Branch {
  id: string;
  tenant_id: string;
  legal_entity_id: string;
  name: string;
  code: string;
  region: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  jurisdiction_id: string;
  is_headquarters: boolean;
  is_active: boolean;
}

export interface CompanySettings {
  id: string;
  tenant_id: string;
  working_days: string[];
  work_start_time: string;
  work_end_time: string;
  daily_work_hours: string;
  monthly_work_hours: string;
  late_grace_minutes: number;
  payroll_frequency: 'MONTHLY' | 'BIWEEKLY' | 'WEEKLY';
  payroll_cutoff_day: number;
  pay_day: number;
  currency_rounding_unit: string;
  enforce_dual_payroll_approval: boolean;
  allow_self_service_profile_edit: boolean;
  default_language: LanguageCode;
}

export interface Department {
  id: string;
  tenant_id: string;
  branch_id?: string;
  parent_department_id?: string;
  name: string;
  code: string;
  cost_center_code: string;
  manager_employee_id?: string;
  description: string;
  is_active: boolean;
}

export interface JobGrade {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  min_salary: string;
  midpoint_salary: string;
  max_salary: string;
  currency_code: CurrencyCode;
  level_rank: number;
  is_active: boolean;
}

export interface Position {
  id: string;
  tenant_id: string;
  department_id: string;
  job_grade_id?: string;
  reports_to_position_id?: string;
  title: string;
  code: string;
  approved_headcount: number;
  is_exempt_from_overtime: boolean;
  responsibilities: string;
  is_active: boolean;
}

export interface UserProfile {
  id: string;
  tenant_id: string | null;
  email: string;
  full_name: string;
  phone: string;
  avatar_url?: string;
  preferred_language: LanguageCode;
  is_platform_super_admin: boolean;
  is_active: boolean;
  role_code: SystemRoleCode;
  role_name: string;
  employee_id?: string;
  permissions: PermissionCode[];
}

export interface RoleDefinition {
  id: string;
  tenant_id: string | null;
  code: string;
  name: string;
  description: string;
  is_system_role: boolean;
  scope_type: 'PLATFORM' | 'TENANT' | 'LEGAL_ENTITY' | 'BRANCH' | 'DEPARTMENT' | 'SELF';
  permissions: PermissionCode[];
}

export interface Employee {
  id: string;
  tenant_id: string;
  legal_entity_id: string;
  branch_id: string;
  department_id: string;
  position_id: string;
  job_grade_id?: string;
  reporting_manager_id?: string;
  user_id?: string;
  employee_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  full_name: string;
  profile_image_url?: string;
  date_of_birth: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
  marital_status: string;
  nationality: string;
  national_id_number: string;
  tin_number: string;
  nssf_number: string;
  heslb_index_number?: string;
  has_heslb_loan: boolean;
  is_primary_employment: boolean;
  work_email: string;
  personal_email?: string;
  phone_number: string;
  residential_address: string;
  city: string;
  hire_date: string;
  probation_end_date?: string;
  confirmation_date?: string;
  employee_category: 'EXECUTIVE' | 'MANAGEMENT_AND_STAFF' | 'TECHNICAL' | 'OPERATIONAL' | 'INTERN' | 'CONSULTANT';
  employment_type: 'PERMANENT' | 'FIXED_TERM' | 'PART_TIME' | 'CASUAL' | 'INTERNSHIP' | 'PROBATIONARY';
  employment_status: 'ACTIVE' | 'ON_PROBATION' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED' | 'RESIGNED' | 'RETIRED' | 'ARCHIVED';
  termination_date?: string;
  termination_reason?: string;
  basic_salary: string;
  currency_code: CurrencyCode;
  payment_frequency: 'MONTHLY' | 'BIWEEKLY' | 'WEEKLY';
  payment_method: 'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CHEQUE';
  bank_name?: string;
  bank_branch?: string;
  bank_account_number?: string;
  mobile_money_provider?: string;
  mobile_money_number?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  housing_allowance: string;
  transport_allowance: string;
  communication_allowance: string;
  medical_allowance: string;
  is_deleted: boolean;
  created_at: string;
}

export interface EmployeeContract {
  id: string;
  tenant_id: string;
  employee_id: string;
  template_id?: string;
  contract_number: string;
  contract_type: 'PERMANENT' | 'FIXED_TERM' | 'PART_TIME' | 'PROBATIONARY' | 'INTERNSHIP' | 'CONSULTANCY';
  start_date: string;
  end_date?: string;
  probation_months: number;
  notice_period_days: number;
  contracted_basic_salary: string;
  currency_code: CurrencyCode;
  working_hours_per_week: string;
  status: 'DRAFT' | 'ACTIVE' | 'RENEWED' | 'EXPIRED' | 'TERMINATED';
  signed_at?: string;
  termination_notes?: string;
}

export interface ContractTemplate {
  id: string;
  tenant_id: string;
  name: string;
  contract_type: 'PERMANENT' | 'FIXED_TERM' | 'PART_TIME' | 'PROBATIONARY' | 'INTERNSHIP' | 'CONSULTANCY';
  language: LanguageCode;
  body_template: string;
  is_approved: boolean;
}

export interface Shift {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  start_time: string;
  end_time: string;
  break_minutes: number;
  grace_period_minutes: number;
  is_night_shift: boolean;
  is_active: boolean;
}

export interface AttendanceRecord {
  id: string;
  tenant_id: string;
  employee_id: string;
  shift_id?: string;
  attendance_date: string;
  clock_in_at?: string;
  clock_out_at?: string;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'ON_LEAVE' | 'HALF_DAY' | 'HOLIDAY' | 'WEEKEND';
  regular_hours: string;
  overtime_normal_hours: string;
  overtime_holiday_hours: string;
  late_minutes: number;
  early_departure_minutes: number;
  capture_source: 'WEB_PORTAL' | 'MOBILE_ESS' | 'BIOMETRIC_DEVICE' | 'MANAGER_ENTRY';
  overtime_approved: boolean;
  notes?: string;
}

export interface LeaveType {
  id: string;
  tenant_id: string;
  code: string;
  name_en: string;
  name_sw: string;
  default_days_per_year: string;
  is_paid: boolean;
  accrual_method: 'ANNUAL_UPFRONT' | 'MONTHLY_ACCRUAL' | 'NONE';
  carry_forward_max_days: string;
  requires_attachment: boolean;
  applicable_gender: 'ALL' | 'MALE' | 'FEMALE';
  statutory_reference: string;
}

export interface LeaveBalance {
  id: string;
  tenant_id: string;
  employee_id: string;
  leave_type_id: string;
  leave_year: number;
  entitled_days: string;
  carried_forward_days: string;
  accrued_days: string;
  used_days: string;
  pending_days: string;
  available_days: string;
}

export interface LeaveRequest {
  id: string;
  tenant_id: string;
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  total_days: string;
  reason: string;
  handover_employee_id?: string;
  status: 'PENDING_MANAGER' | 'PENDING_HR' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  rejection_reason?: string;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
}

export interface StatutoryRule {
  id: string;
  country_code: CountryCode;
  jurisdiction_id: string;
  rule_code: string;
  rule_name: string;
  statutory_body: string;
  obligation_type: 'EMPLOYEE_DEDUCTION' | 'EMPLOYER_CONTRIBUTION';
  category: 'INCOME_TAX' | 'PENSION' | 'SKILLS_LEVY' | 'WORKERS_COMPENSATION' | 'STUDENT_LOAN' | 'HEALTH_INSURANCE' | 'OTHER';
  description: string;
  is_active: boolean;
  version_number: number;
  effective_from: string;
  effective_to?: string;
  calculation_method: 'PROGRESSIVE_BRACKETS' | 'FLAT_PERCENTAGE' | 'FIXED_AMOUNT' | 'TIERED_CAP';
  rate_percentage: string;
  contribution_basis: 'TAXABLE_INCOME_AFTER_PENSION' | 'GROSS_EMOLUMENTS' | 'BASIC_SALARY' | 'GROSS_CASH_EMOLUMENTS';
  threshold_amount: string;
  min_employer_headcount: number;
  source_reference: string;
  verification_status: 'DRAFT' | 'VERIFIED' | 'SUPERSEDED' | 'REVOKED';
  approval_status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface TaxBracket {
  id: string;
  rule_version_id: string;
  bracket_order: number;
  min_income: string;
  max_income: string | null;
  base_tax_amount: string;
  marginal_rate_percentage: string;
  currency_code: CurrencyCode;
}

export interface PayrollPeriod {
  id: string;
  tenant_id: string;
  legal_entity_id: string;
  period_code: string;
  name: string;
  frequency: 'MONTHLY' | 'BIWEEKLY' | 'WEEKLY' | 'OFF_CYCLE';
  start_date: string;
  end_date: string;
  pay_date: string;
  status: 'OPEN' | 'PROCESSING' | 'APPROVED' | 'FINALIZED' | 'LOCKED';
  is_locked: boolean;
}

export interface PayrollRun {
  id: string;
  tenant_id: string;
  payroll_period_id: string;
  legal_entity_id: string;
  branch_id?: string;
  jurisdiction_id: string;
  run_number: string;
  run_type: 'REGULAR' | 'SUPPLEMENTARY' | 'FINAL_SETTLEMENT' | 'RETROACTIVE';
  currency_code: CurrencyCode;
  employee_count: number;
  total_basic_salary: string;
  total_allowances: string;
  total_overtime: string;
  total_bonuses: string;
  total_gross_pay: string;
  total_taxable_income: string;
  total_paye: string;
  total_employee_pension: string;
  total_heslb: string;
  total_loan_deductions: string;
  total_other_deductions: string;
  total_deductions: string;
  total_net_pay: string;
  total_employer_pension: string;
  total_sdl: string;
  total_wcf: string;
  total_employer_contributions: string;
  total_payroll_cost: string;
  status: 'DRAFT' | 'CALCULATED' | 'PENDING_APPROVAL' | 'APPROVED' | 'FINALIZED' | 'LOCKED' | 'REJECTED';
  exceptions_count: number;
  exceptions_log: Array<{
    employee_id: string;
    employee_number: string;
    full_name: string;
    message: string;
  }>;
  prepared_by: string;
  approved_by?: string;
  approved_at?: string;
  finalized_by?: string;
  finalized_at?: string;
  is_locked: boolean;
  created_at: string;
}

export interface PayrollRunEmployee {
  id: string;
  tenant_id: string;
  payroll_run_id: string;
  employee_id: string;
  department_id: string;
  branch_id: string;
  currency_code: CurrencyCode;
  paid_days: string;
  unpaid_leave_days: string;
  overtime_normal_hours: string;
  overtime_holiday_hours: string;
  basic_salary: string;
  housing_allowance: string;
  transport_allowance: string;
  communication_allowance: string;
  medical_allowance: string;
  overtime_pay: string;
  bonus_pay: string;
  retroactive_adjustment: string;
  other_taxable_earnings: string;
  other_nontaxable_earnings: string;
  gross_pay: string;
  employee_pension: string;
  taxable_income: string;
  paye_tax: string;
  heslb_deduction: string;
  unpaid_leave_deduction: string;
  loan_repayment_deduction: string;
  total_deductions: string;
  net_pay: string;
  employer_pension: string;
  employer_sdl: string;
  employer_wcf: string;
  total_employer_contributions: string;
  has_exception: boolean;
  exception_message?: string;
  is_locked: boolean;
}

export interface Payslip {
  id: string;
  tenant_id: string;
  payroll_run_id: string;
  payroll_run_employee_id: string;
  payroll_period_id: string;
  employee_id: string;
  payslip_number: string;
  currency_code: CurrencyCode;
  gross_pay: string;
  taxable_income: string;
  paye_tax: string;
  employee_pension: string;
  heslb_deduction: string;
  total_deductions: string;
  net_pay: string;
  employer_contributions: string;
  line_items_snapshot: Array<{
    label: string;
    type: 'EARNING' | 'DEDUCTION' | 'EMPLOYER';
    amount: string | number;
  }>;
  bank_details_snapshot: {
    payment_method: string;
    bank_name: string;
    account_number: string;
  };
  is_published_to_employee: boolean;
  published_at: string;
}

export interface EmployeeLoan {
  id: string;
  tenant_id: string;
  employee_id: string;
  loan_number: string;
  loan_type: 'COMPANY_LOAN' | 'SALARY_ADVANCE' | 'EMERGENCY_LOAN';
  principal_amount: string;
  annual_interest_rate: string;
  total_repayable_amount: string;
  repayment_months: number;
  monthly_installment: string;
  total_repaid_amount: string;
  outstanding_balance: string;
  currency_code: CurrencyCode;
  start_repayment_date: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'COMPLETED' | 'REJECTED' | 'RESTRUCTURED';
  reason: string;
  approved_by?: string;
  created_at: string;
}

export interface LoanRepayment {
  id: string;
  tenant_id: string;
  loan_id: string;
  employee_id: string;
  payroll_period_id?: string;
  repayment_type: 'PAYROLL_DEDUCTION' | 'EARLY_REPAYMENT' | 'MANUAL_SETTLEMENT';
  amount: string;
  repayment_date: string;
  reference_note: string;
}

export interface PerformanceCycle {
  id: string;
  tenant_id: string;
  name: string;
  cycle_type: 'QUARTERLY' | 'SEMI_ANNUAL' | 'ANNUAL' | 'PROBATION';
  start_date: string;
  end_date: string;
  status: 'DRAFT' | 'ACTIVE' | 'CALIBRATION' | 'CLOSED';
}

export interface PerformanceGoal {
  id: string;
  tenant_id: string;
  cycle_id: string;
  employee_id: string;
  kpi_title: string;
  category: string;
  weight_percentage: string;
  target_metric: string;
  actual_achievement: string;
  completion_percentage: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ACHIEVED' | 'AT_RISK';
}

export interface PerformanceReview {
  id: string;
  tenant_id: string;
  cycle_id: string;
  employee_id: string;
  reviewer_employee_id?: string;
  self_rating?: string;
  manager_rating?: string;
  final_score?: string;
  self_assessment_notes?: string;
  manager_evaluation_notes?: string;
  training_recommendations?: string;
  status: 'SELF_ASSESSMENT' | 'MANAGER_REVIEW' | 'COMPLETED' | 'ACKNOWLEDGED';
}

export interface JobVacancy {
  id: string;
  tenant_id: string;
  department_id: string;
  position_id: string;
  branch_id: string;
  requisition_code: string;
  title: string;
  employment_type: string;
  openings_count: number;
  min_budget_salary: string;
  max_budget_salary: string;
  currency_code: CurrencyCode;
  closing_date: string;
  status: 'DRAFT' | 'OPEN' | 'INTERVIEWING' | 'FILLED' | 'CLOSED';
  description: string;
}

export interface JobApplicant {
  id: string;
  tenant_id: string;
  vacancy_id: string;
  full_name: string;
  email: string;
  phone: string;
  years_experience: number;
  expected_salary: string;
  stage: 'APPLIED' | 'SCREENING' | 'INTERVIEW' | 'OFFERED' | 'HIRED' | 'REJECTED';
  interview_date?: string;
  interviewer_notes?: string;
  hired_employee_id?: string;
}

export interface OnboardingChecklistItem {
  id: string;
  tenant_id: string;
  employee_id: string;
  task_title: string;
  category: 'HR_COMPLIANCE' | 'IT_ACCESS' | 'FINANCE_SETUP' | 'DEPARTMENT_INDUCTION';
  due_date: string;
  is_completed: boolean;
  completed_at?: string;
}

export interface BenefitPlan {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  benefit_category: 'MEDICAL_INSURANCE' | 'LIFE_INSURANCE' | 'SUPPLEMENTARY_PENSION' | 'ALLOWANCE_PLAN' | 'WELFARE';
  provider_name: string;
  employer_monthly_cost: string;
  employee_monthly_cost: string;
  currency_code: CurrencyCode;
  eligibility_rules: string;
  is_taxable_benefit: boolean;
  is_active: boolean;
}

export interface EmployeeBenefit {
  id: string;
  tenant_id: string;
  employee_id: string;
  benefit_plan_id: string;
  member_number: string;
  dependents_count: number;
  enrolled_date: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';
}

export interface ExpenseClaim {
  id: string;
  tenant_id: string;
  employee_id: string;
  claim_number: string;
  category: 'TRAVEL' | 'ACCOMMODATION' | 'CLIENT_MEETING' | 'OFFICE_SUPPLIES' | 'FUEL_MILEAGE' | 'COMMUNICATION' | 'TRAINING_EXPENSE';
  title: string;
  expense_date: string;
  amount: string;
  currency_code: CurrencyCode;
  receipt_path?: string;
  accounting_classification: 'DIRECT_AP_REIMBURSEMENT' | 'PETTY_CASH' | 'NON_TAXABLE_PAYROLL_REIMBURSEMENT';
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'REIMBURSED';
  reimbursed_at?: string;
  reimbursement_reference?: string;
  created_at: string;
}

export interface TrainingCourse {
  id: string;
  tenant_id: string;
  code: string;
  title: string;
  provider: string;
  start_date: string;
  end_date: string;
  cost_per_participant: string;
  currency_code: CurrencyCode;
  issues_certificate: boolean;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}

export interface TrainingEnrollment {
  id: string;
  tenant_id: string;
  course_id: string;
  employee_id: string;
  attendance_status: 'ENROLLED' | 'ATTENDED' | 'COMPLETED' | 'NO_SHOW';
  certificate_number?: string;
  score_percentage?: string;
}

export interface EmployeeDocument {
  id: string;
  tenant_id: string;
  employee_id: string;
  document_category: 'CONTRACT' | 'IDENTIFICATION' | 'CERTIFICATE' | 'PAYSLIP' | 'EMPLOYMENT_LETTER' | 'DISCIPLINARY' | 'OTHER';
  title: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  storage_bucket: string;
  storage_object_path: string;
  is_employee_visible: boolean;
  expiry_date?: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  tenant_id: string;
  branch_id?: string;
  department_id?: string;
  title: string;
  content: string;
  priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
  published_at: string;
}

export interface AppNotification {
  id: string;
  tenant_id: string;
  recipient_user_id: string;
  event_type: string;
  channel: 'IN_APP' | 'EMAIL' | 'SMS';
  title: string;
  message: string;
  action_url?: string;
  is_read: boolean;
  delivery_status: 'QUEUED' | 'DELIVERED' | 'PROVIDER_UNCONFIGURED' | 'FAILED';
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  tenant_id: string | null;
  actor_user_id: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  module: string;
  entity_table: string;
  record_id: string;
  before_state?: Record<string, unknown>;
  after_state?: Record<string, unknown>;
  created_at: string;
}
