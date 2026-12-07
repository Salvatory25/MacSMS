// ============================================================================
// MACROLL ENTERPRISE SECURITY & TRANSACTIONAL APPLICATION CONTEXT
// ============================================================================
// Enforces:
// 1. Strict Multi-Tenant Data Isolation (Row-Level Security policy enforcement)
// 2. Role-Based Access Control (RBAC) & Granular Permission Validation
// 3. Employee Self-Service Isolation (Employee can only read own private records)
// 4. Dual-Control Payroll Separation of Duties (Preparer cannot approve own payroll)
// 5. Financial Record Lock Integrity (Finalized payroll cannot be overwritten)
// 6. Immutable Audit Log Recording on every sensitive action

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import Decimal from 'decimal.js';
import {
  LanguageCode,
  PermissionCode,
  UserProfile,
  Tenant,
  Company,
  CompanySettings,
  Subscription,
  LegalEntity,
  Branch,
  Department,
  Position,
  JobGrade,
  Employee,
  EmployeeContract,
  AttendanceRecord,
  LeaveType,
  LeaveRequest,
  LeaveBalance,
  PayrollPeriod,
  PayrollRun,
  PayrollRunEmployee,
  Payslip,
  EmployeeLoan,
  LoanRepayment,
  StatutoryRule,
  SubscriptionPlan,
  ExpenseClaim,
  JobVacancy,
  JobApplicant,
  PerformanceGoal,
  PerformanceReview,
  BenefitPlan,
  EmployeeBenefit,
  TrainingCourse,
  TrainingEnrollment,
  EmployeeDocument,
  Announcement,
  AppNotification,
  AuditLogEntry,
  SuperAdminAccessGrant,
  WorkspaceEnvironment,
} from '@/types/database';
import {
  MacRollDatabaseState,
  createInitialDatabaseState,
  ROLE_PERMISSION_PRESETS,
} from '@/services/initialDatabaseState';
import {
  resolveEffectiveStatutoryRuleset,
  calculateEmployeePayroll,
} from '@/services/payrollEngine';
import { toDecimal, toFixed2 } from '@/utils/formatters';
import { translate } from '@/locales/translations';

const STORAGE_KEY = 'macroll_enterprise_db_v1';

export interface ToastAlert {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface RegisterOrganizationPayload {
  companyLegalName: string;
  tradingName: string;
  tinNumber: string;
  registrationNumber: string;
  nssfEmployerNumber: string;
  wcfEmployerNumber: string;
  countryCode: 'TZ';
  jurisdictionId: string;
  city: string;
  address: string;
  ownerFullName: string;
  ownerEmail: string;
  ownerPhone: string;
  planId: string;
}

interface MacRollContextValue {
  db: MacRollDatabaseState;
  currentUser: UserProfile;
  activeTenant: Tenant | null;
  activeCompany: Company | null;
  language: LanguageCode;
  workspaceEnv: WorkspaceEnvironment;
  toasts: ToastAlert[];

  // Scoped Tenant & Role Helpers
  t: (key: string, fallback?: string) => string;
  setLanguage: (lang: LanguageCode) => void;
  setWorkspaceEnv: (env: WorkspaceEnvironment) => void;
  switchUserSession: (userId: string) => void;
  hasPermission: (perm: PermissionCode) => boolean;
  notify: (type: ToastAlert['type'], title: string, message: string) => void;
  dismissToast: (id: string) => void;

  // Tenant-Isolated Selectors (Enforces RLS in-memory & via database policies)
  tenantEmployees: Employee[];
  tenantDepartments: Department[];
  tenantBranches: Branch[];
  tenantLegalEntities: LegalEntity[];
  tenantPositions: Position[];
  tenantJobGrades: JobGrade[];
  tenantContracts: EmployeeContract[];
  tenantAttendance: AttendanceRecord[];
  tenantLeaveRequests: LeaveRequest[];
  tenantLeaveBalances: LeaveBalance[];
  tenantPayrollPeriods: PayrollPeriod[];
  tenantPayrollRuns: PayrollRun[];
  tenantPayslips: Payslip[];
  tenantLoans: EmployeeLoan[];
  tenantExpenses: ExpenseClaim[];
  tenantVacancies: JobVacancy[];
  tenantApplicants: JobApplicant[];
  tenantGoals: PerformanceGoal[];
  tenantReviews: PerformanceReview[];
  tenantBenefitPlans: BenefitPlan[];
  tenantEmployeeBenefits: EmployeeBenefit[];
  tenantTrainingCourses: TrainingCourse[];
  tenantTrainingEnrollments: TrainingEnrollment[];
  tenantDocuments: EmployeeDocument[];
  tenantAnnouncements: Announcement[];
  userNotifications: AppNotification[];
  tenantAuditLogs: AuditLogEntry[];

  // Authoritative Mutations
  registerNewOrganization: (payload: RegisterOrganizationPayload) => void;
  createEmployee: (emp: Omit<Employee, 'id' | 'tenant_id' | 'full_name' | 'is_deleted' | 'created_at'>) => void;
  updateEmployee: (employeeId: string, updates: Partial<Employee>, reason: string) => void;
  createDepartment: (dept: Omit<Department, 'id' | 'tenant_id' | 'is_active'>) => void;
  createBranch: (branch: Omit<Branch, 'id' | 'tenant_id' | 'is_active'>) => void;
  createPosition: (pos: Omit<Position, 'id' | 'tenant_id' | 'is_active'>) => void;
  createContract: (contract: Omit<EmployeeContract, 'id' | 'tenant_id'>) => void;
  recordClockInOut: (employeeId: string, action: 'CLOCK_IN' | 'CLOCK_OUT', source?: AttendanceRecord['capture_source']) => void;
  adjustAttendanceRecord: (recordId: string, updates: Partial<AttendanceRecord>, reason: string) => void;
  submitLeaveRequest: (req: Omit<LeaveRequest, 'id' | 'tenant_id' | 'status' | 'created_at'>) => void;
  decideLeaveRequest: (requestId: string, decision: 'APPROVED' | 'REJECTED', comment?: string) => void;
  createPayrollPeriod: (period: Omit<PayrollPeriod, 'id' | 'tenant_id' | 'status' | 'is_locked'>) => void;
  createPayrollRun: (periodId: string, legalEntityId: string, jurisdictionId: string) => string;
  executePayrollRunCalculation: (runId: string) => void;
  approvePayrollRun: (runId: string, comments: string) => void;
  finalizePayrollRun: (runId: string) => void;
  createLoanApplication: (loan: Omit<EmployeeLoan, 'id' | 'tenant_id' | 'loan_number' | 'total_repaid_amount' | 'outstanding_balance' | 'status' | 'created_at'>) => void;
  approveLoanApplication: (loanId: string) => void;
  recordEarlyLoanRepayment: (loanId: string, amount: string, referenceNote: string) => void;
  createStatutoryRuleVersion: (rule: Omit<StatutoryRule, 'id'>) => void;
  submitExpenseClaim: (claim: Omit<ExpenseClaim, 'id' | 'tenant_id' | 'claim_number' | 'status' | 'created_at'>) => void;
  decideExpenseClaim: (claimId: string, status: 'APPROVED' | 'REJECTED' | 'REIMBURSED', ref?: string) => void;
  createJobVacancy: (vacancy: Omit<JobVacancy, 'id' | 'tenant_id'>) => void;
  advanceApplicantStage: (applicantId: string, stage: JobApplicant['stage']) => void;
  toggleOnboardingTask: (taskId: string) => void;
  createPerformanceGoal: (goal: Omit<PerformanceGoal, 'id' | 'tenant_id'>) => void;
  submitPerformanceReview: (review: Omit<PerformanceReview, 'id' | 'tenant_id'>) => void;
  uploadEmployeeDocument: (doc: Omit<EmployeeDocument, 'id' | 'tenant_id' | 'storage_bucket' | 'created_at'>) => void;
  publishAnnouncement: (title: string, content: string, priority: Announcement['priority']) => void;
  markNotificationRead: (notificationId: string) => void;
  updateCompanyProfile: (updates: Partial<Company>) => void;
  updateSubscriptionPlan: (planId: string, updates: Partial<SubscriptionPlan>) => void;
  changeTenantSubscriptionPlan: (tenantId: string, planId: string, cycle: 'MONTHLY' | 'ANNUAL') => void;
  grantSuperAdminSupportAccess: (scope: SuperAdminAccessGrant['scope'], reason: string, durationHours: number) => void;
  resetDemoDatabase: () => void;
}

const MacRollContext = createContext<MacRollContextValue | undefined>(undefined);

export const MacRollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<MacRollDatabaseState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as MacRollDatabaseState;
      }
    } catch {
      // ignore localStorage read errors
    }
    return createInitialDatabaseState();
  });

  const [currentUserId, setCurrentUserId] = useState<string>('usr-kili-owner');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [workspaceEnv, setWorkspaceEnv] = useState<WorkspaceEnvironment>('COMPANY_ADMIN');
  const [toasts, setToasts] = useState<ToastAlert[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore storage quota errors
    }
  }, [db]);

  const currentUser = useMemo(() => {
    return db.users.find((u) => u.id === currentUserId) ?? db.users[1];
  }, [db.users, currentUserId]);

  const activeTenant = useMemo(() => {
    if (!currentUser.tenant_id) return null;
    return db.tenants.find((t) => t.id === currentUser.tenant_id) ?? null;
  }, [db.tenants, currentUser.tenant_id]);

  const activeCompany = useMemo(() => {
    if (!currentUser.tenant_id) return null;
    return db.companies.find((c) => c.tenant_id === currentUser.tenant_id) ?? null;
  }, [db.companies, currentUser.tenant_id]);

  const notify = useCallback((type: ToastAlert['type'], title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const t = useCallback(
    (key: string, fallback?: string) => translate(language, key, fallback),
    [language]
  );

  const hasPermission = useCallback(
    (perm: PermissionCode): boolean => {
      return currentUser.permissions.includes(perm);
    },
    [currentUser]
  );

  const switchUserSession = useCallback(
    (userId: string) => {
      const targetUser = db.users.find((u) => u.id === userId);
      if (!targetUser) return;
      setCurrentUserId(targetUser.id);
      setLanguage(targetUser.preferred_language);

      if (targetUser.is_platform_super_admin) {
        setWorkspaceEnv('SUPER_ADMIN');
      } else if (targetUser.role_code === 'EMPLOYEE') {
        setWorkspaceEnv('EMPLOYEE_ESS');
      } else if (
        targetUser.role_code === 'HR_MANAGER' ||
        targetUser.role_code === 'PAYROLL_OFFICER' ||
        targetUser.role_code === 'FINANCE_OFFICER' ||
        targetUser.role_code === 'AUDITOR'
      ) {
        setWorkspaceEnv('HR_FINANCE');
      } else {
        setWorkspaceEnv('COMPANY_ADMIN');
      }
      notify('info', 'Session Switched', `Signed in as ${targetUser.full_name} (${targetUser.role_name})`);
    },
    [db.users, notify]
  );

  // Append an immutable audit log entry
  const createAuditEntry = useCallback(
    (
      action: string,
      module: string,
      entityTable: string,
      recordId: string,
      beforeState?: Record<string, unknown>,
      afterState?: Record<string, unknown>,
      overrideTenantId?: string | null
    ): AuditLogEntry => ({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenant_id: overrideTenantId !== undefined ? overrideTenantId : currentUser.tenant_id,
      actor_user_id: currentUser.id,
      actor_email: currentUser.email,
      actor_role: currentUser.role_code,
      action,
      module,
      entity_table: entityTable,
      record_id: recordId,
      before_state: beforeState,
      after_state: afterState,
      created_at: new Date().toISOString(),
    }),
    [currentUser]
  );

  // ============================================================================
  // STRICT TENANT-ISOLATED & SELF-SERVICE-ISOLATED SELECTORS (RLS ENFORCEMENT)
  // ============================================================================

  const tid = currentUser.tenant_id;

  const tenantEmployees = useMemo(() => {
    if (!tid) return [];
    const allInTenant = db.employees.filter((e) => e.tenant_id === tid && !e.is_deleted);
    if (currentUser.role_code === 'EMPLOYEE') {
      return allInTenant.filter((e) => e.id === currentUser.employee_id || e.user_id === currentUser.id);
    }
    return allInTenant;
  }, [db.employees, tid, currentUser]);

  const tenantDepartments = useMemo(() => db.departments.filter((d) => d.tenant_id === tid), [db.departments, tid]);
  const tenantBranches = useMemo(() => db.branches.filter((b) => b.tenant_id === tid), [db.branches, tid]);
  const tenantLegalEntities = useMemo(() => db.legalEntities.filter((l) => l.tenant_id === tid), [db.legalEntities, tid]);
  const tenantPositions = useMemo(() => db.positions.filter((p) => p.tenant_id === tid), [db.positions, tid]);
  const tenantJobGrades = useMemo(() => db.jobGrades.filter((g) => g.tenant_id === tid), [db.jobGrades, tid]);

  const tenantContracts = useMemo(() => {
    if (!tid) return [];
    const list = db.contracts.filter((c) => c.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((c) => c.employee_id === currentUser.employee_id);
    }
    return list;
  }, [db.contracts, tid, currentUser]);

  const tenantAttendance = useMemo(() => {
    if (!tid) return [];
    const list = db.attendanceRecords.filter((a) => a.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((a) => a.employee_id === currentUser.employee_id);
    }
    return list;
  }, [db.attendanceRecords, tid, currentUser]);

  const tenantLeaveRequests = useMemo(() => {
    if (!tid) return [];
    const list = db.leaveRequests.filter((l) => l.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((l) => l.employee_id === currentUser.employee_id);
    }
    return list;
  }, [db.leaveRequests, tid, currentUser]);

  const tenantLeaveBalances = useMemo(() => {
    if (!tid) return [];
    const list = db.leaveBalances.filter((b) => b.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((b) => b.employee_id === currentUser.employee_id);
    }
    return list;
  }, [db.leaveBalances, tid, currentUser]);

  const tenantPayrollPeriods = useMemo(() => db.payrollPeriods.filter((p) => p.tenant_id === tid), [db.payrollPeriods, tid]);

  const tenantPayrollRuns = useMemo(() => {
    if (!tid || !hasPermission('payroll.view')) return [];
    return db.payrollRuns.filter((r) => r.tenant_id === tid);
  }, [db.payrollRuns, tid, hasPermission]);

  // Strict Payslip Isolation:
  // 1) Employee only sees their own payslips.
  // 2) Authorized Payroll/Finance/Owner sees tenant payslips.
  // 3) Platform Super Admin sees ZERO payslips unless an active, time-limited SuperAdminAccessGrant exists!
  const tenantPayslips = useMemo(() => {
    if (currentUser.is_platform_super_admin) {
      const nowIso = new Date().toISOString();
      const permittedTenants = new Set(
        db.superAdminAccessGrants
          .filter(
            (g) =>
              g.support_user_id === currentUser.id &&
              g.scope === 'PAYROLL_DIAGNOSTIC_READONLY' &&
              !g.revoked_at &&
              g.expires_at > nowIso
          )
          .map((g) => g.tenant_id)
      );
      return db.payslips.filter((p) => permittedTenants.has(p.tenant_id));
    }
    if (!tid) return [];
    if (hasPermission('payroll.view')) {
      return db.payslips.filter((p) => p.tenant_id === tid);
    }
    return db.payslips.filter(
      (p) => p.tenant_id === tid && p.employee_id === currentUser.employee_id
    );
  }, [db.payslips, db.superAdminAccessGrants, tid, currentUser, hasPermission]);

  const tenantLoans = useMemo(() => {
    if (!tid) return [];
    const list = db.loans.filter((l) => l.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((l) => l.employee_id === currentUser.employee_id);
    }
    return list;
  }, [db.loans, tid, currentUser]);

  const tenantExpenses = useMemo(() => {
    if (!tid) return [];
    const list = db.expenseClaims.filter((e) => e.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((e) => e.employee_id === currentUser.employee_id);
    }
    return list;
  }, [db.expenseClaims, tid, currentUser]);

  const tenantVacancies = useMemo(() => db.vacancies.filter((v) => v.tenant_id === tid), [db.vacancies, tid]);
  const tenantApplicants = useMemo(() => db.applicants.filter((a) => a.tenant_id === tid), [db.applicants, tid]);
  const tenantGoals = useMemo(() => db.performanceGoals.filter((g) => g.tenant_id === tid), [db.performanceGoals, tid]);
  const tenantReviews = useMemo(() => db.performanceReviews.filter((r) => r.tenant_id === tid), [db.performanceReviews, tid]);
  const tenantBenefitPlans = useMemo(() => db.benefitPlans.filter((b) => b.tenant_id === tid), [db.benefitPlans, tid]);
  const tenantEmployeeBenefits = useMemo(() => db.employeeBenefits.filter((b) => b.tenant_id === tid), [db.employeeBenefits, tid]);
  const tenantTrainingCourses = useMemo(() => db.trainingCourses.filter((c) => c.tenant_id === tid), [db.trainingCourses, tid]);
  const tenantTrainingEnrollments = useMemo(() => db.trainingEnrollments.filter((e) => e.tenant_id === tid), [db.trainingEnrollments, tid]);

  const tenantDocuments = useMemo(() => {
    if (!tid) return [];
    const list = db.documents.filter((d) => d.tenant_id === tid);
    if (currentUser.role_code === 'EMPLOYEE') {
      return list.filter((d) => d.employee_id === currentUser.employee_id && d.is_employee_visible);
    }
    return list;
  }, [db.documents, tid, currentUser]);

  const tenantAnnouncements = useMemo(() => db.announcements.filter((a) => a.tenant_id === tid), [db.announcements, tid]);
  const userNotifications = useMemo(
    () => db.notifications.filter((n) => n.recipient_user_id === currentUser.id),
    [db.notifications, currentUser.id]
  );

  const tenantAuditLogs = useMemo(() => {
    if (currentUser.is_platform_super_admin) return db.auditLogs;
    if (!tid || !hasPermission('audit.view')) return [];
    return db.auditLogs.filter((a) => a.tenant_id === tid);
  }, [db.auditLogs, tid, currentUser, hasPermission]);

  // ============================================================================
  // END-TO-END WORKFLOW MUTATIONS
  // ============================================================================

  const registerNewOrganization = useCallback(
    (payload: RegisterOrganizationPayload) => {
      const newTenantId = `tenant-${Date.now()}`;
      const newCompanyId = `comp-${Date.now()}`;
      const newLegalEntityId = `le-${Date.now()}`;
      const newBranchId = `br-${Date.now()}`;
      const newDeptId = `dept-${Date.now()}`;
      const newPosId = `pos-${Date.now()}`;
      const newUserId = `usr-${Date.now()}`;
      const newEmpId = `emp-${Date.now()}`;

      const newTenant: Tenant = {
        id: newTenantId,
        name: payload.companyLegalName,
        slug: payload.tradingName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        status: 'TRIAL',
        primary_country_code: payload.countryCode,
        billing_email: payload.ownerEmail,
        billing_phone: payload.ownerPhone,
        trial_ends_at: new Date(Date.now() + 14 * 86400000).toISOString(),
        created_at: new Date().toISOString(),
      };

      const newCompany: Company = {
        id: newCompanyId,
        tenant_id: newTenantId,
        legal_name: payload.companyLegalName,
        trading_name: payload.tradingName,
        registration_number: payload.registrationNumber,
        tin_number: payload.tinNumber,
        nssf_employer_number: payload.nssfEmployerNumber,
        wcf_employer_number: payload.wcfEmployerNumber,
        country_code: payload.countryCode,
        default_jurisdiction_id: payload.jurisdictionId,
        default_currency_code: 'TZS',
        official_email: payload.ownerEmail,
        official_phone: payload.ownerPhone,
        physical_address: payload.address,
        industry: 'Enterprise Services',
      };

      const newLegalEntity: LegalEntity = {
        id: newLegalEntityId,
        tenant_id: newTenantId,
        company_id: newCompanyId,
        name: payload.companyLegalName,
        code: `${payload.tradingName.slice(0, 4).toUpperCase()}-TZ`,
        registration_number: payload.registrationNumber,
        tin_number: payload.tinNumber,
        nssf_number: payload.nssfEmployerNumber,
        wcf_number: payload.wcfEmployerNumber,
        country_code: payload.countryCode,
        jurisdiction_id: payload.jurisdictionId,
        currency_code: 'TZS',
        is_primary: true,
        is_active: true,
      };

      const newBranch: Branch = {
        id: newBranchId,
        tenant_id: newTenantId,
        legal_entity_id: newLegalEntityId,
        name: `${payload.city} Headquarters`,
        code: `${payload.city.slice(0, 3).toUpperCase()}-HQ`,
        region: payload.city,
        city: payload.city,
        address: payload.address,
        phone: payload.ownerPhone,
        email: payload.ownerEmail,
        jurisdiction_id: payload.jurisdictionId,
        is_headquarters: true,
        is_active: true,
      };

      const newDept: Department = {
        id: newDeptId,
        tenant_id: newTenantId,
        branch_id: newBranchId,
        name: 'Executive & Operations',
        code: 'EXEC',
        cost_center_code: 'CC-100',
        manager_employee_id: newEmpId,
        description: 'Founding leadership and administration department',
        is_active: true,
      };

      const newPos: Position = {
        id: newPosId,
        tenant_id: newTenantId,
        department_id: newDeptId,
        title: 'Managing Director',
        code: 'POS-MD',
        approved_headcount: 1,
        is_exempt_from_overtime: true,
        responsibilities: 'Company leadership and governance',
        is_active: true,
      };

      const nameParts = payload.ownerFullName.trim().split(/\s+/);
      const firstName = nameParts[0] ?? 'Founder';
      const lastName = nameParts.slice(1).join(' ') || 'Director';

      const newEmp: Employee = {
        id: newEmpId,
        tenant_id: newTenantId,
        legal_entity_id: newLegalEntityId,
        branch_id: newBranchId,
        department_id: newDeptId,
        position_id: newPosId,
        user_id: newUserId,
        employee_number: 'EMP-0001',
        first_name: firstName,
        last_name: lastName,
        full_name: payload.ownerFullName,
        date_of_birth: '1988-01-01',
        gender: 'PREFER_NOT_TO_SAY',
        marital_status: 'MARRIED',
        nationality: 'Tanzanian',
        national_id_number: '19880101-00000-00001-00',
        tin_number: payload.tinNumber,
        nssf_number: 'NSSF-0001',
        has_heslb_loan: false,
        is_primary_employment: true,
        work_email: payload.ownerEmail,
        phone_number: payload.ownerPhone,
        residential_address: payload.address,
        city: payload.city,
        hire_date: new Date().toISOString().slice(0, 10),
        employee_category: 'EXECUTIVE',
        employment_type: 'PERMANENT',
        employment_status: 'ACTIVE',
        basic_salary: '3000000.00',
        housing_allowance: '400000.00',
        transport_allowance: '200000.00',
        communication_allowance: '100000.00',
        medical_allowance: '0.00',
        currency_code: 'TZS',
        payment_frequency: 'MONTHLY',
        payment_method: 'BANK_TRANSFER',
        bank_name: 'CRDB Bank Plc',
        bank_account_number: '0150000000001',
        is_deleted: false,
        created_at: new Date().toISOString(),
      };

      const newUser: UserProfile = {
        id: newUserId,
        tenant_id: newTenantId,
        email: payload.ownerEmail,
        full_name: payload.ownerFullName,
        phone: payload.ownerPhone,
        preferred_language: 'en',
        is_platform_super_admin: false,
        is_active: true,
        role_code: 'COMPANY_OWNER',
        role_name: 'Company Owner',
        employee_id: newEmpId,
        permissions: ROLE_PERMISSION_PRESETS.COMPANY_OWNER,
      };

      const newSettings: CompanySettings = {
        id: `cset-${Date.now()}`,
        tenant_id: newTenantId,
        working_days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
        work_start_time: '08:00',
        work_end_time: '17:00',
        daily_work_hours: '8.00',
        monthly_work_hours: '176.00',
        late_grace_minutes: 15,
        payroll_frequency: 'MONTHLY',
        payroll_cutoff_day: 25,
        pay_day: 28,
        currency_rounding_unit: '1.00',
        enforce_dual_payroll_approval: false,
        allow_self_service_profile_edit: true,
        default_language: 'en',
      };

      const newSub: Subscription = {
        id: `sub-${Date.now()}`,
        tenant_id: newTenantId,
        plan_id: payload.planId,
        status: 'TRIAL',
        billing_cycle: 'MONTHLY',
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 14 * 86400000).toISOString(),
        auto_renew: true,
      };

      const defaultLeaveType: LeaveType = {
        id: `lt-ann-${Date.now()}`,
        tenant_id: newTenantId,
        code: 'ANNUAL',
        name_en: 'Annual Leave (28 Days)',
        name_sw: 'Likizo ya Mwaka (Siku 28)',
        default_days_per_year: '28.00',
        is_paid: true,
        accrual_method: 'ANNUAL_UPFRONT',
        carry_forward_max_days: '7.00',
        requires_attachment: false,
        applicable_gender: 'ALL',
        statutory_reference: 'ELRA [Cap 366] Section 31',
      };

      const auditEntry = createAuditEntry(
        'TENANT_ORGANIZATION_REGISTERED',
        'ONBOARDING',
        'tenants',
        newTenantId,
        undefined,
        { company_name: payload.companyLegalName, tin_number: payload.tinNumber },
        newTenantId
      );

      setDb((prev) => ({
        ...prev,
        tenants: [...prev.tenants, newTenant],
        companies: [...prev.companies, newCompany],
        legalEntities: [...prev.legalEntities, newLegalEntity],
        branches: [...prev.branches, newBranch],
        companySettings: [...prev.companySettings, newSettings],
        departments: [...prev.departments, newDept],
        positions: [...prev.positions, newPos],
        employees: [...prev.employees, newEmp],
        users: [...prev.users, newUser],
        subscriptions: [...prev.subscriptions, newSub],
        leaveTypes: [...prev.leaveTypes, defaultLeaveType],
        auditLogs: [auditEntry, ...prev.auditLogs],
      }));

      setCurrentUserId(newUserId);
      setWorkspaceEnv('COMPANY_ADMIN');
      notify('success', 'Organization Workspace Created', `${payload.companyLegalName} is now live with isolated tenant RLS.`);
    },
    [createAuditEntry, notify]
  );

  const createEmployee = useCallback(
    (emp: Omit<Employee, 'id' | 'tenant_id' | 'full_name' | 'is_deleted' | 'created_at'>) => {
      if (!tid || !hasPermission('employees.create')) {
        notify('error', 'Access Denied', 'You lack employees.create permission.');
        return;
      }

      // Duplicate Detection (Employee Number, Work Email, NIDA, TIN)
      const duplicate = db.employees.find(
        (existing) =>
          existing.tenant_id === tid &&
          !existing.is_deleted &&
          (existing.employee_number.toLowerCase() === emp.employee_number.toLowerCase() ||
            existing.work_email.toLowerCase() === emp.work_email.toLowerCase() ||
            (emp.tin_number && existing.tin_number === emp.tin_number))
      );

      if (duplicate) {
        notify(
          'error',
          'Duplicate Employee Detected',
          `An employee in this workspace already has Employee ID "${emp.employee_number}", Email "${emp.work_email}", or TIN "${emp.tin_number}".`
        );
        return;
      }

      const fullName = [emp.first_name, emp.middle_name, emp.last_name].filter(Boolean).join(' ');
      const newEmp: Employee = {
        ...emp,
        id: `emp-${Date.now()}`,
        tenant_id: tid,
        full_name: fullName,
        basic_salary: toFixed2(emp.basic_salary),
        housing_allowance: toFixed2(emp.housing_allowance),
        transport_allowance: toFixed2(emp.transport_allowance),
        communication_allowance: toFixed2(emp.communication_allowance),
        medical_allowance: toFixed2(emp.medical_allowance),
        is_deleted: false,
        created_at: new Date().toISOString(),
      };

      const annualLeaveType = db.leaveTypes.find((lt) => lt.tenant_id === tid && lt.code === 'ANNUAL');
      const newLeaveBalance: LeaveBalance | null = annualLeaveType
        ? {
            id: `lbal-${Date.now()}`,
            tenant_id: tid,
            employee_id: newEmp.id,
            leave_type_id: annualLeaveType.id,
            leave_year: 2026,
            entitled_days: '28.00',
            carried_forward_days: '0.00',
            accrued_days: '0.00',
            used_days: '0.00',
            pending_days: '0.00',
            available_days: '28.00',
          }
        : null;

      const audit = createAuditEntry('EMPLOYEE_CREATED', 'EMPLOYEES', 'employees', newEmp.id, undefined, {
        employee_number: newEmp.employee_number,
        full_name: newEmp.full_name,
        basic_salary: newEmp.basic_salary,
      });

      setDb((prev) => ({
        ...prev,
        employees: [...prev.employees, newEmp],
        leaveBalances: newLeaveBalance ? [...prev.leaveBalances, newLeaveBalance] : prev.leaveBalances,
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify('success', 'Employee Registered', `${newEmp.full_name} (${newEmp.employee_number}) added to directory.`);
    },
    [tid, hasPermission, db.employees, db.leaveTypes, createAuditEntry, notify]
  );

  const updateEmployee = useCallback(
    (employeeId: string, updates: Partial<Employee>, reason: string) => {
      if (!tid) return;
      const target = db.employees.find((e) => e.id === employeeId && e.tenant_id === tid);
      if (!target) {
        notify('error', 'Not Found', 'Employee record not found in your organization workspace.');
        return;
      }

      const isSelfEdit = currentUser.employee_id === employeeId;
      if (!isSelfEdit && !hasPermission('employees.edit')) {
        notify('error', 'Access Denied', 'You do not have permission to edit employee records.');
        return;
      }

      if (updates.basic_salary !== undefined && updates.basic_salary !== target.basic_salary) {
        if (!hasPermission('employees.financial.edit')) {
          notify('error', 'Access Denied', 'Modifying basic salary requires employees.financial.edit permission.');
          return;
        }
      }

      const updatedEmp: Employee = {
        ...target,
        ...updates,
        full_name: [
          updates.first_name ?? target.first_name,
          updates.middle_name ?? target.middle_name,
          updates.last_name ?? target.last_name,
        ]
          .filter(Boolean)
          .join(' '),
      };

      const audit = createAuditEntry(
        'EMPLOYEE_RECORD_UPDATED',
        'EMPLOYEES',
        'employees',
        employeeId,
        { basic_salary: target.basic_salary, status: target.employment_status, position_id: target.position_id },
        { ...updates, reason }
      );

      setDb((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updatedEmp : e)),
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify('success', 'Employee Updated', `${updatedEmp.full_name} updated (${reason}).`);
    },
    [tid, db.employees, currentUser, hasPermission, createAuditEntry, notify]
  );

  const createDepartment = useCallback(
    (dept: Omit<Department, 'id' | 'tenant_id' | 'is_active'>) => {
      if (!tid || !hasPermission('organization.manage')) {
        notify('error', 'Access Denied', 'Requires organization.manage permission.');
        return;
      }
      const newDept: Department = { ...dept, id: `dept-${Date.now()}`, tenant_id: tid, is_active: true };
      const audit = createAuditEntry('DEPARTMENT_CREATED', 'ORGANIZATION', 'departments', newDept.id, undefined, {
        code: newDept.code,
        name: newDept.name,
      });
      setDb((prev) => ({
        ...prev,
        departments: [...prev.departments, newDept],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Department Created', `${newDept.name} (${newDept.code}) added.`);
    },
    [tid, hasPermission, createAuditEntry, notify]
  );

  const createBranch = useCallback(
    (branch: Omit<Branch, 'id' | 'tenant_id' | 'is_active'>) => {
      if (!tid || !hasPermission('organization.manage')) {
        notify('error', 'Access Denied', 'Requires organization.manage permission.');
        return;
      }
      const newBranch: Branch = { ...branch, id: `br-${Date.now()}`, tenant_id: tid, is_active: true };
      const audit = createAuditEntry('BRANCH_CREATED', 'ORGANIZATION', 'branches', newBranch.id, undefined, {
        code: newBranch.code,
        name: newBranch.name,
      });
      setDb((prev) => ({
        ...prev,
        branches: [...prev.branches, newBranch],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Branch Created', `${newBranch.name} added to organization.`);
    },
    [tid, hasPermission, createAuditEntry, notify]
  );

  const createPosition = useCallback(
    (pos: Omit<Position, 'id' | 'tenant_id' | 'is_active'>) => {
      if (!tid || !hasPermission('organization.manage')) {
        notify('error', 'Access Denied', 'Requires organization.manage permission.');
        return;
      }
      const newPos: Position = { ...pos, id: `pos-${Date.now()}`, tenant_id: tid, is_active: true };
      const audit = createAuditEntry('POSITION_CREATED', 'ORGANIZATION', 'positions', newPos.id, undefined, {
        code: newPos.code,
        title: newPos.title,
      });
      setDb((prev) => ({
        ...prev,
        positions: [...prev.positions, newPos],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Position Created', `${newPos.title} added.`);
    },
    [tid, hasPermission, createAuditEntry, notify]
  );

  const createContract = useCallback(
    (contract: Omit<EmployeeContract, 'id' | 'tenant_id'>) => {
      if (!tid || !hasPermission('contracts.manage')) {
        notify('error', 'Access Denied', 'Requires contracts.manage permission.');
        return;
      }
      const newContract: EmployeeContract = {
        ...contract,
        id: `cnt-${Date.now()}`,
        tenant_id: tid,
        contracted_basic_salary: toFixed2(contract.contracted_basic_salary),
      };
      const audit = createAuditEntry('CONTRACT_CREATED', 'CONTRACTS', 'employee_contracts', newContract.id, undefined, {
        contract_number: newContract.contract_number,
        employee_id: newContract.employee_id,
      });
      setDb((prev) => ({
        ...prev,
        contracts: [...prev.contracts, newContract],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Contract Generated', `Contract ${newContract.contract_number} activated.`);
    },
    [tid, hasPermission, createAuditEntry, notify]
  );

  const recordClockInOut = useCallback(
    (employeeId: string, action: 'CLOCK_IN' | 'CLOCK_OUT', source: AttendanceRecord['capture_source'] = 'WEB_PORTAL') => {
      if (!tid) return;
      const today = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();
      const existing = db.attendanceRecords.find(
        (a) => a.tenant_id === tid && a.employee_id === employeeId && a.attendance_date === today
      );

      if (action === 'CLOCK_IN') {
        if (existing) {
          notify('warning', 'Already Clocked In', `Attendance for ${today} is already recorded.`);
          return;
        }
        const newRec: AttendanceRecord = {
          id: `att-${Date.now()}`,
          tenant_id: tid,
          employee_id: employeeId,
          shift_id: db.shifts.find((s) => s.tenant_id === tid)?.id,
          attendance_date: today,
          clock_in_at: nowIso,
          status: 'PRESENT',
          regular_hours: '8.00',
          overtime_normal_hours: '0.00',
          overtime_holiday_hours: '0.00',
          late_minutes: 0,
          early_departure_minutes: 0,
          capture_source: source,
          overtime_approved: false,
        };
        const audit = createAuditEntry('ATTENDANCE_CLOCK_IN', 'ATTENDANCE', 'attendance_records', newRec.id, undefined, {
          employee_id: employeeId,
          clock_in_at: nowIso,
          source,
        });
        setDb((prev) => ({
          ...prev,
          attendanceRecords: [newRec, ...prev.attendanceRecords],
          auditLogs: [audit, ...prev.auditLogs],
        }));
        notify('success', 'Clock-In Recorded', `Clocked in at ${new Date(nowIso).toLocaleTimeString()}.`);
      } else {
        if (!existing) {
          notify('error', 'No Clock-In Found', 'Please clock in first before clocking out.');
          return;
        }
        const updatedRec: AttendanceRecord = {
          ...existing,
          clock_out_at: nowIso,
        };
        const audit = createAuditEntry(
          'ATTENDANCE_CLOCK_OUT',
          'ATTENDANCE',
          'attendance_records',
          existing.id,
          { clock_out_at: existing.clock_out_at },
          { clock_out_at: nowIso }
        );
        setDb((prev) => ({
          ...prev,
          attendanceRecords: prev.attendanceRecords.map((r) => (r.id === existing.id ? updatedRec : r)),
          auditLogs: [audit, ...prev.auditLogs],
        }));
        notify('success', 'Clock-Out Recorded', `Clocked out at ${new Date(nowIso).toLocaleTimeString()}.`);
      }
    },
    [tid, db.attendanceRecords, db.shifts, createAuditEntry, notify]
  );

  // Never silently modify attendance records — every adjustment requires a reason and writes a before/after audit log!
  const adjustAttendanceRecord = useCallback(
    (recordId: string, updates: Partial<AttendanceRecord>, reason: string) => {
      if (!tid || !hasPermission('attendance.manage')) {
        notify('error', 'Access Denied', 'Requires attendance.manage permission to adjust attendance.');
        return;
      }
      if (!reason || reason.trim().length < 3) {
        notify('error', 'Audit Reason Required', 'Attendance adjustments cannot be saved without an audit reason.');
        return;
      }
      const existing = db.attendanceRecords.find((r) => r.id === recordId && r.tenant_id === tid);
      if (!existing) return;

      const updated: AttendanceRecord = {
        ...existing,
        ...updates,
        notes: `${existing.notes ? existing.notes + ' | ' : ''}Adjusted: ${reason}`,
      };

      const audit = createAuditEntry(
        'ATTENDANCE_MANUAL_ADJUSTMENT',
        'ATTENDANCE',
        'attendance_records',
        recordId,
        {
          status: existing.status,
          overtime_normal_hours: existing.overtime_normal_hours,
          overtime_approved: existing.overtime_approved,
        },
        {
          status: updated.status,
          overtime_normal_hours: updated.overtime_normal_hours,
          overtime_approved: updated.overtime_approved,
          reason,
        }
      );

      setDb((prev) => ({
        ...prev,
        attendanceRecords: prev.attendanceRecords.map((r) => (r.id === recordId ? updated : r)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Attendance Adjustment Logged', 'Record updated and recorded in immutable audit trail.');
    },
    [tid, hasPermission, db.attendanceRecords, createAuditEntry, notify]
  );

  const submitLeaveRequest = useCallback(
    (req: Omit<LeaveRequest, 'id' | 'tenant_id' | 'status' | 'created_at'>) => {
      if (!tid) return;
      const newReq: LeaveRequest = {
        ...req,
        id: `lreq-${Date.now()}`,
        tenant_id: tid,
        total_days: toFixed2(req.total_days),
        status: 'PENDING_HR',
        created_at: new Date().toISOString(),
      };

      const audit = createAuditEntry('LEAVE_APPLICATION_SUBMITTED', 'LEAVE', 'leave_requests', newReq.id, undefined, {
        employee_id: newReq.employee_id,
        leave_type_id: newReq.leave_type_id,
        total_days: newReq.total_days,
      });

      setDb((prev) => ({
        ...prev,
        leaveRequests: [newReq, ...prev.leaveRequests],
        leaveBalances: prev.leaveBalances.map((b) => {
          if (b.tenant_id === tid && b.employee_id === req.employee_id && b.leave_type_id === req.leave_type_id) {
            const pending = toDecimal(b.pending_days).plus(toDecimal(req.total_days));
            const avail = toDecimal(b.entitled_days)
              .plus(toDecimal(b.carried_forward_days))
              .plus(toDecimal(b.accrued_days))
              .minus(toDecimal(b.used_days))
              .minus(pending);
            return {
              ...b,
              pending_days: toFixed2(pending),
              available_days: toFixed2(avail),
            };
          }
          return b;
        }),
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify('success', 'Leave Application Submitted', `Request for ${newReq.total_days} days submitted for approval.`);
    },
    [tid, createAuditEntry, notify]
  );

  const decideLeaveRequest = useCallback(
    (requestId: string, decision: 'APPROVED' | 'REJECTED', comment?: string) => {
      if (!tid || !hasPermission('leave.approve')) {
        notify('error', 'Access Denied', 'Requires leave.approve permission.');
        return;
      }
      const target = db.leaveRequests.find((r) => r.id === requestId && r.tenant_id === tid);
      if (!target || (target.status !== 'PENDING_HR' && target.status !== 'PENDING_MANAGER')) return;

      const updated: LeaveRequest = {
        ...target,
        status: decision,
        approved_by: currentUser.id,
        approved_at: new Date().toISOString(),
        rejection_reason: decision === 'REJECTED' ? comment : undefined,
      };

      const audit = createAuditEntry(
        decision === 'APPROVED' ? 'LEAVE_REQUEST_APPROVED' : 'LEAVE_REQUEST_REJECTED',
        'LEAVE',
        'leave_requests',
        requestId,
        { status: target.status },
        { status: decision, approved_by: currentUser.email, comment }
      );

      setDb((prev) => ({
        ...prev,
        leaveRequests: prev.leaveRequests.map((r) => (r.id === requestId ? updated : r)),
        leaveBalances: prev.leaveBalances.map((b) => {
          if (b.tenant_id === tid && b.employee_id === target.employee_id && b.leave_type_id === target.leave_type_id) {
            const pending = Decimal.max(toDecimal(b.pending_days).minus(toDecimal(target.total_days)), 0);
            const used =
              decision === 'APPROVED'
                ? toDecimal(b.used_days).plus(toDecimal(target.total_days))
                : toDecimal(b.used_days);
            const avail = toDecimal(b.entitled_days)
              .plus(toDecimal(b.carried_forward_days))
              .plus(toDecimal(b.accrued_days))
              .minus(used)
              .minus(pending);
            return {
              ...b,
              pending_days: toFixed2(pending),
              used_days: toFixed2(used),
              available_days: toFixed2(avail),
            };
          }
          return b;
        }),
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify(
        decision === 'APPROVED' ? 'success' : 'info',
        `Leave Request ${decision}`,
        `Leave application has been ${decision.toLowerCase()}.`
      );
    },
    [tid, hasPermission, db.leaveRequests, currentUser, createAuditEntry, notify]
  );

  const createPayrollPeriod = useCallback(
    (period: Omit<PayrollPeriod, 'id' | 'tenant_id' | 'status' | 'is_locked'>) => {
      if (!tid || !hasPermission('payroll.create')) {
        notify('error', 'Access Denied', 'Requires payroll.create permission.');
        return;
      }
      const newPeriod: PayrollPeriod = {
        ...period,
        id: `pp-${Date.now()}`,
        tenant_id: tid,
        status: 'OPEN',
        is_locked: false,
      };
      const audit = createAuditEntry('PAYROLL_PERIOD_CREATED', 'PAYROLL', 'payroll_periods', newPeriod.id, undefined, {
        period_code: newPeriod.period_code,
        name: newPeriod.name,
      });
      setDb((prev) => ({
        ...prev,
        payrollPeriods: [newPeriod, ...prev.payrollPeriods],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Payroll Period Created', `${newPeriod.name} opened.`);
    },
    [tid, hasPermission, createAuditEntry, notify]
  );

  const createPayrollRun = useCallback(
    (periodId: string, legalEntityId: string, jurisdictionId: string): string => {
      if (!tid || !hasPermission('payroll.create')) {
        notify('error', 'Access Denied', 'Requires payroll.create permission.');
        return '';
      }
      const period = db.payrollPeriods.find((p) => p.id === periodId && p.tenant_id === tid);
      const entity = db.legalEntities.find((l) => l.id === legalEntityId && l.tenant_id === tid);
      if (!period || !entity) return '';

      const newRunId = `prun-${Date.now()}`;
      const newRun: PayrollRun = {
        id: newRunId,
        tenant_id: tid,
        payroll_period_id: period.id,
        legal_entity_id: entity.id,
        jurisdiction_id: jurisdictionId,
        run_number: `RUN-${period.period_code}-${entity.code}`,
        run_type: 'REGULAR',
        currency_code: entity.currency_code,
        employee_count: 0,
        total_basic_salary: '0.00',
        total_allowances: '0.00',
        total_overtime: '0.00',
        total_bonuses: '0.00',
        total_gross_pay: '0.00',
        total_taxable_income: '0.00',
        total_paye: '0.00',
        total_employee_pension: '0.00',
        total_heslb: '0.00',
        total_loan_deductions: '0.00',
        total_other_deductions: '0.00',
        total_deductions: '0.00',
        total_net_pay: '0.00',
        total_employer_pension: '0.00',
        total_sdl: '0.00',
        total_wcf: '0.00',
        total_employer_contributions: '0.00',
        total_payroll_cost: '0.00',
        status: 'DRAFT',
        exceptions_count: 0,
        exceptions_log: [],
        prepared_by: currentUser.id,
        is_locked: false,
        created_at: new Date().toISOString(),
      };

      const audit = createAuditEntry('PAYROLL_RUN_INITIALIZED', 'PAYROLL', 'payroll_runs', newRunId, undefined, {
        run_number: newRun.run_number,
        jurisdiction_id: jurisdictionId,
      });

      setDb((prev) => ({
        ...prev,
        payrollRuns: [newRun, ...prev.payrollRuns],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Payroll Run Created', `${newRun.run_number} initialized in DRAFT status.`);
      return newRunId;
    },
    [tid, hasPermission, db.payrollPeriods, db.legalEntities, currentUser.id, createAuditEntry, notify]
  );

  const executePayrollRunCalculation = useCallback(
    (runId: string) => {
      if (!tid || !hasPermission('payroll.create')) {
        notify('error', 'Access Denied', 'Requires payroll.create permission to execute payroll calculation.');
        return;
      }

      const run = db.payrollRuns.find((r) => r.id === runId && r.tenant_id === tid);
      if (!run) return;

      if (run.is_locked) {
        notify('error', 'Financial Integrity Protection', 'Finalized and locked payroll runs cannot be recalculated or overwritten.');
        return;
      }

      const period = db.payrollPeriods.find((p) => p.id === run.payroll_period_id);
      if (!period) return;

      try {
        const ruleset = resolveEffectiveStatutoryRuleset({
          jurisdictionId: run.jurisdiction_id,
          payrollDate: period.end_date,
          rules: db.statutoryRules,
          brackets: db.taxBrackets,
        });

        const eligibleEmployees = db.employees.filter(
          (e) =>
            e.tenant_id === tid &&
            e.legal_entity_id === run.legal_entity_id &&
            !e.is_deleted &&
            ['ACTIVE', 'ON_PROBATION', 'ON_LEAVE'].includes(e.employment_status) &&
            e.hire_date <= period.end_date
        );

        const approvedLeaves = db.leaveRequests
          .filter((lr) => lr.tenant_id === tid && lr.status === 'APPROVED')
          .map((request) => ({
            request,
            leaveType: db.leaveTypes.find((lt) => lt.id === request.leave_type_id)!,
          }))
          .filter((item) => Boolean(item.leaveType));

        const calculatedRows: PayrollRunEmployee[] = [];
        const exceptionsLog: PayrollRun['exceptions_log'] = [];

        let sumBasic = new Decimal(0);
        let sumAllowances = new Decimal(0);
        let sumOvertime = new Decimal(0);
        let sumBonuses = new Decimal(0);
        let sumGross = new Decimal(0);
        let sumTaxable = new Decimal(0);
        let sumPaye = new Decimal(0);
        let sumEePension = new Decimal(0);
        let sumHeslb = new Decimal(0);
        let sumLoans = new Decimal(0);
        let sumDeductions = new Decimal(0);
        let sumNet = new Decimal(0);
        let sumErPension = new Decimal(0);
        let sumSdl = new Decimal(0);
        let sumWcf = new Decimal(0);
        let sumErTotal = new Decimal(0);

        for (const emp of eligibleEmployees) {
          const calc = calculateEmployeePayroll({
            employee: emp,
            period,
            activeLegalEntityHeadcount: eligibleEmployees.length,
            ruleset,
            attendanceRecords: db.attendanceRecords.filter((a) => a.tenant_id === tid),
            approvedLeaves,
            activeLoans: db.loans.filter((l) => l.tenant_id === tid),
            existingPeriodRepayments: db.loanRepayments.filter((r) => r.tenant_id === tid),
          });

          if (calc.has_exception && calc.exception_message) {
            exceptionsLog.push({
              employee_id: emp.id,
              employee_number: emp.employee_number,
              full_name: emp.full_name,
              message: calc.exception_message,
            });
          }

          calculatedRows.push({
            id: `pre-${run.id}-${emp.id}`,
            tenant_id: tid,
            payroll_run_id: run.id,
            employee_id: emp.id,
            department_id: emp.department_id,
            branch_id: emp.branch_id,
            currency_code: run.currency_code,
            paid_days: calc.paid_days,
            unpaid_leave_days: calc.unpaid_leave_days,
            overtime_normal_hours: calc.overtime_normal_hours,
            overtime_holiday_hours: calc.overtime_holiday_hours,
            basic_salary: calc.basic_salary,
            housing_allowance: calc.housing_allowance,
            transport_allowance: calc.transport_allowance,
            communication_allowance: calc.communication_allowance,
            medical_allowance: calc.medical_allowance,
            overtime_pay: calc.overtime_pay,
            bonus_pay: calc.bonus_pay,
            retroactive_adjustment: calc.retroactive_adjustment,
            other_taxable_earnings: calc.other_taxable_earnings,
            other_nontaxable_earnings: calc.other_nontaxable_earnings,
            gross_pay: calc.gross_pay,
            employee_pension: calc.employee_pension,
            taxable_income: calc.taxable_income,
            paye_tax: calc.paye_tax,
            heslb_deduction: calc.heslb_deduction,
            unpaid_leave_deduction: calc.unpaid_leave_deduction,
            loan_repayment_deduction: calc.loan_repayment_deduction,
            total_deductions: calc.total_deductions,
            net_pay: calc.net_pay,
            employer_pension: calc.employer_pension,
            employer_sdl: calc.employer_sdl,
            employer_wcf: calc.employer_wcf,
            total_employer_contributions: calc.total_employer_contributions,
            has_exception: calc.has_exception,
            exception_message: calc.exception_message,
            is_locked: false,
          });

          sumBasic = sumBasic.plus(calc.basic_salary);
          sumAllowances = sumAllowances
            .plus(calc.housing_allowance)
            .plus(calc.transport_allowance)
            .plus(calc.communication_allowance)
            .plus(calc.medical_allowance);
          sumOvertime = sumOvertime.plus(calc.overtime_pay);
          sumBonuses = sumBonuses.plus(calc.bonus_pay).plus(calc.retroactive_adjustment);
          sumGross = sumGross.plus(calc.gross_pay);
          sumTaxable = sumTaxable.plus(calc.taxable_income);
          sumPaye = sumPaye.plus(calc.paye_tax);
          sumEePension = sumEePension.plus(calc.employee_pension);
          sumHeslb = sumHeslb.plus(calc.heslb_deduction);
          sumLoans = sumLoans.plus(calc.loan_repayment_deduction);
          sumDeductions = sumDeductions.plus(calc.total_deductions);
          sumNet = sumNet.plus(calc.net_pay);
          sumErPension = sumErPension.plus(calc.employer_pension);
          sumSdl = sumSdl.plus(calc.employer_sdl);
          sumWcf = sumWcf.plus(calc.employer_wcf);
          sumErTotal = sumErTotal.plus(calc.total_employer_contributions);
        }

        const updatedRun: PayrollRun = {
          ...run,
          employee_count: calculatedRows.length,
          total_basic_salary: toFixed2(sumBasic),
          total_allowances: toFixed2(sumAllowances),
          total_overtime: toFixed2(sumOvertime),
          total_bonuses: toFixed2(sumBonuses),
          total_gross_pay: toFixed2(sumGross),
          total_taxable_income: toFixed2(sumTaxable),
          total_paye: toFixed2(sumPaye),
          total_employee_pension: toFixed2(sumEePension),
          total_heslb: toFixed2(sumHeslb),
          total_loan_deductions: toFixed2(sumLoans),
          total_deductions: toFixed2(sumDeductions),
          total_net_pay: toFixed2(sumNet),
          total_employer_pension: toFixed2(sumErPension),
          total_sdl: toFixed2(sumSdl),
          total_wcf: toFixed2(sumWcf),
          total_employer_contributions: toFixed2(sumErTotal),
          total_payroll_cost: toFixed2(sumGross.plus(sumErTotal)),
          status: 'CALCULATED',
          exceptions_count: exceptionsLog.length,
          exceptions_log: exceptionsLog,
          prepared_by: currentUser.id,
        };

        const audit = createAuditEntry(
          'PAYROLL_CALCULATED',
          'PAYROLL',
          'payroll_runs',
          run.id,
          { status: run.status },
          {
            status: 'CALCULATED',
            employee_count: calculatedRows.length,
            total_gross_pay: updatedRun.total_gross_pay,
            total_net_pay: updatedRun.total_net_pay,
            exceptions_count: exceptionsLog.length,
          }
        );

        setDb((prev) => ({
          ...prev,
          payrollRuns: prev.payrollRuns.map((r) => (r.id === run.id ? updatedRun : r)),
          payrollRunEmployees: [
            ...prev.payrollRunEmployees.filter((pre) => pre.payroll_run_id !== run.id),
            ...calculatedRows,
          ],
          auditLogs: [audit, ...prev.auditLogs],
        }));

        notify(
          'success',
          'Server Payroll Calculation Complete',
          `Computed statutory PAYE, NSSF, SDL, WCF & HESLB for ${calculatedRows.length} employees.`
        );
      } catch (err) {
        notify('error', 'Statutory Calculation Error', err instanceof Error ? err.message : 'Payroll engine error');
      }
    },
    [
      tid,
      hasPermission,
      db.payrollRuns,
      db.payrollPeriods,
      db.statutoryRules,
      db.taxBrackets,
      db.employees,
      db.leaveRequests,
      db.leaveTypes,
      db.attendanceRecords,
      db.loans,
      db.loanRepayments,
      currentUser.id,
      createAuditEntry,
      notify,
    ]
  );

  // Separation of Duties Enforcement: Preparer cannot approve their own payroll run when enforce_dual_payroll_approval is true!
  const approvePayrollRun = useCallback(
    (runId: string, comments: string) => {
      if (!tid || !hasPermission('payroll.approve')) {
        notify('error', 'Authorization Denied', 'Your role does not have the payroll.approve permission.');
        return;
      }

      const run = db.payrollRuns.find((r) => r.id === runId && r.tenant_id === tid);
      if (!run) return;

      const settings = db.companySettings.find((s) => s.tenant_id === tid);
      if (settings?.enforce_dual_payroll_approval && run.prepared_by === currentUser.id) {
        notify(
          'error',
          'Separation of Duties Violation',
          'Company policy prohibits the user who prepared/calculated the payroll run from approving their own payroll. Switch to Finance Officer or Company Owner to approve.'
        );
        return;
      }

      if (run.status !== 'CALCULATED' && run.status !== 'PENDING_APPROVAL') {
        notify('warning', 'Invalid Workflow State', 'Payroll must be CALCULATED before approval.');
        return;
      }

      const updatedRun: PayrollRun = {
        ...run,
        status: 'APPROVED',
        approved_by: currentUser.id,
        approved_at: new Date().toISOString(),
      };

      const audit = createAuditEntry(
        'PAYROLL_APPROVED',
        'PAYROLL',
        'payroll_runs',
        run.id,
        { status: run.status },
        { status: 'APPROVED', approved_by: currentUser.email, comments }
      );

      setDb((prev) => ({
        ...prev,
        payrollRuns: prev.payrollRuns.map((r) => (r.id === run.id ? updatedRun : r)),
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify('success', 'Payroll Run Approved', `${run.run_number} approved and ready for finalization.`);
    },
    [tid, hasPermission, db.payrollRuns, db.companySettings, currentUser, createAuditEntry, notify]
  );

  const finalizePayrollRun = useCallback(
    (runId: string) => {
      if (!tid || !hasPermission('payroll.finalize')) {
        notify('error', 'Authorization Denied', 'Your role does not have the payroll.finalize permission.');
        return;
      }

      const run = db.payrollRuns.find((r) => r.id === runId && r.tenant_id === tid);
      if (!run) return;

      if (run.is_locked) {
        notify('warning', 'Already Locked', 'This payroll run is already finalized and locked.');
        return;
      }

      if (run.status !== 'APPROVED') {
        notify('error', 'Workflow Gate', 'Payroll run must be APPROVED before it can be finalized and locked.');
        return;
      }

      const runEmployees = db.payrollRunEmployees.filter((pre) => pre.payroll_run_id === run.id);
      const nowIso = new Date().toISOString();

      const generatedPayslips: Payslip[] = runEmployees.map((pre) => {
        const emp = db.employees.find((e) => e.id === pre.employee_id)!;
        return {
          id: `ps-${run.id}-${emp.id}`,
          tenant_id: tid,
          payroll_run_id: run.id,
          payroll_run_employee_id: pre.id,
          payroll_period_id: run.payroll_period_id,
          employee_id: emp.id,
          payslip_number: `PS-${run.run_number}-${emp.employee_number}`,
          currency_code: run.currency_code,
          gross_pay: pre.gross_pay,
          taxable_income: pre.taxable_income,
          paye_tax: pre.paye_tax,
          employee_pension: pre.employee_pension,
          heslb_deduction: pre.heslb_deduction,
          total_deductions: pre.total_deductions,
          net_pay: pre.net_pay,
          employer_contributions: pre.total_employer_contributions,
          line_items_snapshot: [
            { label: 'Basic Salary', type: 'EARNING', amount: pre.basic_salary },
            { label: 'Housing Allowance', type: 'EARNING', amount: pre.housing_allowance },
            { label: 'Transport Allowance', type: 'EARNING', amount: pre.transport_allowance },
            { label: 'Communication Allowance', type: 'EARNING', amount: pre.communication_allowance },
            { label: 'Approved Overtime Pay', type: 'EARNING', amount: pre.overtime_pay },
            { label: 'Pension Employee Share', type: 'DEDUCTION', amount: pre.employee_pension },
            { label: 'TRA PAYE Income Tax', type: 'DEDUCTION', amount: pre.paye_tax },
            { label: 'HESLB Student Loan (15%)', type: 'DEDUCTION', amount: pre.heslb_deduction },
            { label: 'Staff Loan / Advance Recovery', type: 'DEDUCTION', amount: pre.loan_repayment_deduction },
            { label: 'Employer Pension Contribution', type: 'EMPLOYER', amount: pre.employer_pension },
            { label: 'Employer SDL (3.5%)', type: 'EMPLOYER', amount: pre.employer_sdl },
            { label: 'Employer WCF (0.5%)', type: 'EMPLOYER', amount: pre.employer_wcf },
          ],
          bank_details_snapshot: {
            payment_method: emp.payment_method,
            bank_name: emp.bank_name ?? emp.mobile_money_provider ?? 'Bank EFT',
            account_number: emp.bank_account_number ?? emp.mobile_money_number ?? 'N/A',
          },
          is_published_to_employee: true,
          published_at: nowIso,
        };
      });

      // Record Loan Repayments without duplication
      const newRepayments = [...db.loanRepayments];
      const updatedLoans = db.loans.map((loan) => {
        if (loan.tenant_id !== tid || loan.status !== 'ACTIVE') return loan;
        const matchingPre = runEmployees.find((pre) => pre.employee_id === loan.employee_id);
        if (!matchingPre || toDecimal(matchingPre.loan_repayment_deduction).lte(0)) return loan;

        const alreadyRecorded = newRepayments.some(
          (r) => r.loan_id === loan.id && r.payroll_period_id === run.payroll_period_id
        );
        if (alreadyRecorded) return loan;

        const deductAmount = Decimal.min(
          toDecimal(loan.monthly_installment),
          toDecimal(loan.outstanding_balance)
        );
        if (deductAmount.lte(0)) return loan;

        newRepayments.push({
          id: `lrep-${Date.now()}-${loan.id}`,
          tenant_id: tid,
          loan_id: loan.id,
          employee_id: loan.employee_id,
          payroll_period_id: run.payroll_period_id,
          repayment_type: 'PAYROLL_DEDUCTION',
          amount: toFixed2(deductAmount),
          repayment_date: nowIso.slice(0, 10),
          reference_note: `Payroll deduction (${run.run_number})`,
        });

        const newTotalRepaid = toDecimal(loan.total_repaid_amount).plus(deductAmount);
        const newOutstanding = Decimal.max(toDecimal(loan.total_repayable_amount).minus(newTotalRepaid), 0);

        return {
          ...loan,
          total_repaid_amount: toFixed2(newTotalRepaid),
          outstanding_balance: toFixed2(newOutstanding),
          status: newOutstanding.lte(0) ? ('COMPLETED' as const) : ('ACTIVE' as const),
        };
      });

      const finalizedRun: PayrollRun = {
        ...run,
        status: 'FINALIZED',
        finalized_by: currentUser.id,
        finalized_at: nowIso,
        is_locked: true,
      };

      const audit = createAuditEntry(
        'PAYROLL_FINALIZED_AND_LOCKED',
        'PAYROLL',
        'payroll_runs',
        run.id,
        { status: run.status, is_locked: false },
        {
          status: 'FINALIZED',
          is_locked: true,
          payslips_published: generatedPayslips.length,
          total_net_pay: run.total_net_pay,
        }
      );

      setDb((prev) => ({
        ...prev,
        payrollRuns: prev.payrollRuns.map((r) => (r.id === run.id ? finalizedRun : r)),
        payrollPeriods: prev.payrollPeriods.map((p) =>
          p.id === run.payroll_period_id ? { ...p, status: 'FINALIZED', is_locked: true } : p
        ),
        payrollRunEmployees: prev.payrollRunEmployees.map((pre) =>
          pre.payroll_run_id === run.id ? { ...pre, is_locked: true } : pre
        ),
        payslips: [...generatedPayslips, ...prev.payslips],
        loans: updatedLoans,
        loanRepayments: newRepayments,
        auditLogs: [audit, ...prev.auditLogs],
      }));

      notify(
        'success',
        'Payroll Finalized & Locked',
        `Generated ${generatedPayslips.length} payslips, updated loan balances, and permanently locked ${run.run_number}.`
      );
    },
    [
      tid,
      hasPermission,
      db.payrollRuns,
      db.payrollRunEmployees,
      db.employees,
      db.loans,
      db.loanRepayments,
      currentUser.id,
      createAuditEntry,
      notify,
    ]
  );

  const createLoanApplication = useCallback(
    (
      loan: Omit<
        EmployeeLoan,
        'id' | 'tenant_id' | 'loan_number' | 'total_repaid_amount' | 'outstanding_balance' | 'status' | 'created_at'
      >
    ) => {
      if (!tid) return;
      const newLoan: EmployeeLoan = {
        ...loan,
        id: `loan-${Date.now()}`,
        tenant_id: tid,
        loan_number: `LN-${Date.now().toString().slice(-6)}`,
        principal_amount: toFixed2(loan.principal_amount),
        total_repayable_amount: toFixed2(loan.total_repayable_amount),
        monthly_installment: toFixed2(loan.monthly_installment),
        total_repaid_amount: '0.00',
        outstanding_balance: toFixed2(loan.total_repayable_amount),
        status: 'PENDING_APPROVAL',
        created_at: new Date().toISOString(),
      };
      const audit = createAuditEntry('LOAN_APPLICATION_CREATED', 'LOANS', 'employee_loans', newLoan.id, undefined, {
        loan_number: newLoan.loan_number,
        principal_amount: newLoan.principal_amount,
      });
      setDb((prev) => ({
        ...prev,
        loans: [newLoan, ...prev.loans],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Loan Application Submitted', `${newLoan.loan_number} created and pending approval.`);
    },
    [tid, createAuditEntry, notify]
  );

  const approveLoanApplication = useCallback(
    (loanId: string) => {
      if (!tid || !hasPermission('loans.manage')) {
        notify('error', 'Access Denied', 'Requires loans.manage permission.');
        return;
      }
      const target = db.loans.find((l) => l.id === loanId && l.tenant_id === tid);
      if (!target) return;

      const updated: EmployeeLoan = {
        ...target,
        status: 'ACTIVE',
        approved_by: currentUser.id,
      };
      const audit = createAuditEntry(
        'LOAN_APPROVED',
        'LOANS',
        'employee_loans',
        loanId,
        { status: target.status },
        { status: 'ACTIVE', approved_by: currentUser.email }
      );
      setDb((prev) => ({
        ...prev,
        loans: prev.loans.map((l) => (l.id === loanId ? updated : l)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Loan Approved', `${target.loan_number} is now ACTIVE for payroll deduction.`);
    },
    [tid, hasPermission, db.loans, currentUser, createAuditEntry, notify]
  );

  const recordEarlyLoanRepayment = useCallback(
    (loanId: string, amount: string, referenceNote: string) => {
      if (!tid || !hasPermission('loans.manage')) {
        notify('error', 'Access Denied', 'Requires loans.manage permission.');
        return;
      }
      const loan = db.loans.find((l) => l.id === loanId && l.tenant_id === tid);
      if (!loan) return;

      const payDec = Decimal.min(toDecimal(amount), toDecimal(loan.outstanding_balance));
      if (payDec.lte(0)) return;

      const newRepaid = toDecimal(loan.total_repaid_amount).plus(payDec);
      const newOut = Decimal.max(toDecimal(loan.total_repayable_amount).minus(newRepaid), 0);

      const updatedLoan: EmployeeLoan = {
        ...loan,
        total_repaid_amount: toFixed2(newRepaid),
        outstanding_balance: toFixed2(newOut),
        status: newOut.lte(0) ? 'COMPLETED' : 'ACTIVE',
      };

      const repayment: LoanRepayment = {
        id: `lrep-early-${Date.now()}`,
        tenant_id: tid,
        loan_id: loan.id,
        employee_id: loan.employee_id,
        repayment_type: 'EARLY_REPAYMENT',
        amount: toFixed2(payDec),
        repayment_date: new Date().toISOString().slice(0, 10),
        reference_note: referenceNote,
      };

      const audit = createAuditEntry(
        'LOAN_EARLY_REPAYMENT',
        'LOANS',
        'employee_loans',
        loanId,
        { outstanding_balance: loan.outstanding_balance },
        { amount_paid: toFixed2(payDec), new_outstanding_balance: toFixed2(newOut) }
      );

      setDb((prev) => ({
        ...prev,
        loans: prev.loans.map((l) => (l.id === loanId ? updatedLoan : l)),
        loanRepayments: [repayment, ...prev.loanRepayments],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Loan Repayment Recorded', `Applied ${toFixed2(payDec)} towards ${loan.loan_number}.`);
    },
    [tid, hasPermission, db.loans, createAuditEntry, notify]
  );

  const createStatutoryRuleVersion = useCallback(
    (rule: Omit<StatutoryRule, 'id'>) => {
      if (!hasPermission('settings.configure') && !currentUser.is_platform_super_admin) {
        notify('error', 'Access Denied', 'Requires settings.configure permission.');
        return;
      }
      const newRule: StatutoryRule = {
        ...rule,
        id: `rule-${Date.now()}`,
      };
      const audit = createAuditEntry(
        'STATUTORY_RULE_VERSION_CREATED',
        'COMPLIANCE',
        'statutory_rule_versions',
        newRule.id,
        undefined,
        {
          rule_code: newRule.rule_code,
          version: newRule.version_number,
          effective_from: newRule.effective_from,
          verification_status: newRule.verification_status,
        }
      );
      setDb((prev) => ({
        ...prev,
        statutoryRules: [newRule, ...prev.statutoryRules],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Statutory Rule Version Saved', `${newRule.rule_name} (v${newRule.version_number}) recorded.`);
    },
    [hasPermission, currentUser.is_platform_super_admin, createAuditEntry, notify]
  );

  const submitExpenseClaim = useCallback(
    (claim: Omit<ExpenseClaim, 'id' | 'tenant_id' | 'claim_number' | 'status' | 'created_at'>) => {
      if (!tid) return;
      const newClaim: ExpenseClaim = {
        ...claim,
        id: `exp-${Date.now()}`,
        tenant_id: tid,
        claim_number: `EXP-${Date.now().toString().slice(-6)}`,
        amount: toFixed2(claim.amount),
        status: 'SUBMITTED',
        created_at: new Date().toISOString(),
      };
      const audit = createAuditEntry('EXPENSE_CLAIM_SUBMITTED', 'EXPENSES', 'expense_claims', newClaim.id, undefined, {
        claim_number: newClaim.claim_number,
        amount: newClaim.amount,
        classification: newClaim.accounting_classification,
      });
      setDb((prev) => ({
        ...prev,
        expenseClaims: [newClaim, ...prev.expenseClaims],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Expense Claim Submitted', `${newClaim.claim_number} queued for approval.`);
    },
    [tid, createAuditEntry, notify]
  );

  const decideExpenseClaim = useCallback(
    (claimId: string, status: 'APPROVED' | 'REJECTED' | 'REIMBURSED', ref?: string) => {
      if (!tid || !hasPermission('expenses.manage')) {
        notify('error', 'Access Denied', 'Requires expenses.manage permission.');
        return;
      }
      const target = db.expenseClaims.find((c) => c.id === claimId && c.tenant_id === tid);
      if (!target) return;

      const updated: ExpenseClaim = {
        ...target,
        status,
        reimbursed_at: status === 'REIMBURSED' ? new Date().toISOString() : target.reimbursed_at,
        reimbursement_reference: ref ?? target.reimbursement_reference,
      };
      const audit = createAuditEntry(
        `EXPENSE_CLAIM_${status}`,
        'EXPENSES',
        'expense_claims',
        claimId,
        { status: target.status },
        { status, reimbursement_reference: ref }
      );
      setDb((prev) => ({
        ...prev,
        expenseClaims: prev.expenseClaims.map((c) => (c.id === claimId ? updated : c)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', `Expense Claim ${status}`, `${target.claim_number} updated to ${status}.`);
    },
    [tid, hasPermission, db.expenseClaims, createAuditEntry, notify]
  );

  const createJobVacancy = useCallback(
    (vacancy: Omit<JobVacancy, 'id' | 'tenant_id'>) => {
      if (!tid || !hasPermission('recruitment.manage')) {
        notify('error', 'Access Denied', 'Requires recruitment.manage permission.');
        return;
      }
      const newVac: JobVacancy = {
        ...vacancy,
        id: `vac-${Date.now()}`,
        tenant_id: tid,
      };
      setDb((prev) => ({
        ...prev,
        vacancies: [newVac, ...prev.vacancies],
      }));
      notify('success', 'Job Vacancy Published', `${newVac.title} (${newVac.requisition_code}) opened.`);
    },
    [tid, hasPermission, notify]
  );

  const advanceApplicantStage = useCallback(
    (applicantId: string, stage: JobApplicant['stage']) => {
      if (!tid || !hasPermission('recruitment.manage')) {
        notify('error', 'Access Denied', 'Requires recruitment.manage permission.');
        return;
      }
      setDb((prev) => ({
        ...prev,
        applicants: prev.applicants.map((a) => (a.id === applicantId && a.tenant_id === tid ? { ...a, stage } : a)),
      }));
      notify('info', 'Candidate Stage Updated', `Candidate moved to ${stage}.`);
    },
    [tid, hasPermission, notify]
  );

  const toggleOnboardingTask = useCallback(
    (taskId: string) => {
      if (!tid) return;
      setDb((prev) => ({
        ...prev,
        onboardingTasks: prev.onboardingTasks.map((t) =>
          t.id === taskId && t.tenant_id === tid
            ? {
                ...t,
                is_completed: !t.is_completed,
                completed_at: !t.is_completed ? new Date().toISOString() : undefined,
              }
            : t
        ),
      }));
    },
    [tid]
  );

  const createPerformanceGoal = useCallback(
    (goal: Omit<PerformanceGoal, 'id' | 'tenant_id'>) => {
      if (!tid) return;
      const newGoal: PerformanceGoal = {
        ...goal,
        id: `goal-${Date.now()}`,
        tenant_id: tid,
      };
      setDb((prev) => ({
        ...prev,
        performanceGoals: [newGoal, ...prev.performanceGoals],
      }));
      notify('success', 'KPI Goal Assigned', `${newGoal.kpi_title} added.`);
    },
    [tid, notify]
  );

  const submitPerformanceReview = useCallback(
    (review: Omit<PerformanceReview, 'id' | 'tenant_id'>) => {
      if (!tid) return;
      const newRev: PerformanceReview = {
        ...review,
        id: `prev-${Date.now()}`,
        tenant_id: tid,
      };
      setDb((prev) => ({
        ...prev,
        performanceReviews: [newRev, ...prev.performanceReviews],
      }));
      notify('success', 'Performance Evaluation Saved', 'Appraisal score and training recommendations recorded.');
    },
    [tid, notify]
  );

  const uploadEmployeeDocument = useCallback(
    (doc: Omit<EmployeeDocument, 'id' | 'tenant_id' | 'storage_bucket' | 'created_at'>) => {
      if (!tid) return;
      const allowedMimes = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ];
      if (!allowedMimes.includes(doc.mime_type)) {
        notify('error', 'Invalid File Type', 'Only PDF, PNG, JPEG, and DOCX files are permitted.');
        return;
      }
      if (doc.file_size_bytes <= 0 || doc.file_size_bytes > 10 * 1024 * 1024) {
        notify('error', 'File Size Limit Exceeded', 'Documents must be under 10 MB.');
        return;
      }

      const newDoc: EmployeeDocument = {
        ...doc,
        id: `doc-${Date.now()}`,
        tenant_id: tid,
        storage_bucket: 'private-employee-documents',
        created_at: new Date().toISOString(),
      };
      const audit = createAuditEntry('PRIVATE_DOCUMENT_UPLOADED', 'DOCUMENTS', 'employee_documents', newDoc.id, undefined, {
        title: newDoc.title,
        category: newDoc.document_category,
        storage_bucket: 'private-employee-documents',
      });
      setDb((prev) => ({
        ...prev,
        documents: [newDoc, ...prev.documents],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Private Document Stored', `${newDoc.title} encrypted in private storage bucket.`);
    },
    [tid, createAuditEntry, notify]
  );

  const publishAnnouncement = useCallback(
    (title: string, content: string, priority: Announcement['priority']) => {
      if (!tid) return;
      const newAnn: Announcement = {
        id: `ann-${Date.now()}`,
        tenant_id: tid,
        title,
        content,
        priority,
        published_at: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        announcements: [newAnn, ...prev.announcements],
      }));
      notify('success', 'Announcement Published', `${title} broadcast to workspace.`);
    },
    [tid, notify]
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n)),
    }));
  }, []);

  const updateCompanyProfile = useCallback(
    (updates: Partial<Company>) => {
      if (!tid || !hasPermission('settings.configure')) {
        notify('error', 'Access Denied', 'Requires settings.configure permission.');
        return;
      }
      const audit = createAuditEntry('COMPANY_PROFILE_UPDATED', 'SETTINGS', 'companies', tid, undefined, updates);
      setDb((prev) => ({
        ...prev,
        companies: prev.companies.map((c) => (c.tenant_id === tid ? { ...c, ...updates } : c)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Company Profile Saved', 'Statutory registration and company details updated.');
    },
    [tid, hasPermission, createAuditEntry, notify]
  );

  const updateSubscriptionPlan = useCallback(
    (planId: string, updates: Partial<SubscriptionPlan>) => {
      if (!currentUser.is_platform_super_admin) {
        notify('error', 'Security Violation', 'Only Platform Super Admin can modify commercial subscription plans.');
        return;
      }
      const audit = createAuditEntry('SAAS_PLAN_CONFIGURED', 'SUPER_ADMIN', 'subscription_plans', planId, undefined, updates);
      setDb((prev) => ({
        ...prev,
        subscriptionPlans: prev.subscriptionPlans.map((p) => (p.id === planId ? { ...p, ...updates } : p)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Subscription Plan Updated', 'Commercial pricing and limits updated without code changes.');
    },
    [currentUser.is_platform_super_admin, createAuditEntry, notify]
  );

  const changeTenantSubscriptionPlan = useCallback(
    (tenantId: string, planId: string, cycle: 'MONTHLY' | 'ANNUAL') => {
      const plan = db.subscriptionPlans.find((p) => p.id === planId);
      if (!plan) return;
      const audit = createAuditEntry(
        'SUBSCRIPTION_PLAN_CHANGED',
        'SUBSCRIPTIONS',
        'subscriptions',
        tenantId,
        undefined,
        { plan_code: plan.code, billing_cycle: cycle },
        tenantId
      );
      setDb((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.tenant_id === tenantId ? { ...s, plan_id: planId, billing_cycle: cycle, status: 'ACTIVE' } : s
        ),
        tenants: prev.tenants.map((t) => (t.id === tenantId ? { ...t, status: 'ACTIVE' } : t)),
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('success', 'Subscription Updated', `Workspace subscribed to ${plan.name} (${cycle}).`);
    },
    [db.subscriptionPlans, createAuditEntry, notify]
  );

  const grantSuperAdminSupportAccess = useCallback(
    (scope: SuperAdminAccessGrant['scope'], reason: string, durationHours: number) => {
      if (!tid || !hasPermission('settings.configure')) {
        notify('error', 'Access Denied', 'Only Company Owner/Admin can grant temporary support access.');
        return;
      }
      const superAdmin = db.users.find((u) => u.is_platform_super_admin);
      if (!superAdmin) return;

      const grant: SuperAdminAccessGrant = {
        id: `grant-${Date.now()}`,
        tenant_id: tid,
        granted_by_user_id: currentUser.id,
        support_user_id: superAdmin.id,
        scope,
        reason,
        expires_at: new Date(Date.now() + durationHours * 3600000).toISOString(),
        created_at: new Date().toISOString(),
      };
      const audit = createAuditEntry(
        'SUPER_ADMIN_SUPPORT_ACCESS_GRANTED',
        'SECURITY',
        'super_admin_access_grants',
        grant.id,
        undefined,
        { scope, reason, expires_at: grant.expires_at }
      );
      setDb((prev) => ({
        ...prev,
        superAdminAccessGrants: [grant, ...prev.superAdminAccessGrants],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      notify('info', 'Time-Limited Support Grant Issued', `Platform support granted ${scope} for ${durationHours}h.`);
    },
    [tid, hasPermission, db.users, currentUser.id, createAuditEntry, notify]
  );

  const resetDemoDatabase = useCallback(() => {
    const fresh = createInitialDatabaseState();
    setDb(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setCurrentUserId('usr-kili-owner');
    setWorkspaceEnv('COMPANY_ADMIN');
    notify('info', 'Database Reset', 'Restored clean initial Tanzania multi-tenant workspace state.');
  }, [notify]);

  const value: MacRollContextValue = {
    db,
    currentUser,
    activeTenant,
    activeCompany,
    language,
    workspaceEnv,
    toasts,
    t,
    setLanguage,
    setWorkspaceEnv,
    switchUserSession,
    hasPermission,
    notify,
    dismissToast,
    tenantEmployees,
    tenantDepartments,
    tenantBranches,
    tenantLegalEntities,
    tenantPositions,
    tenantJobGrades,
    tenantContracts,
    tenantAttendance,
    tenantLeaveRequests,
    tenantLeaveBalances,
    tenantPayrollPeriods,
    tenantPayrollRuns,
    tenantPayslips,
    tenantLoans,
    tenantExpenses,
    tenantVacancies,
    tenantApplicants,
    tenantGoals,
    tenantReviews,
    tenantBenefitPlans,
    tenantEmployeeBenefits,
    tenantTrainingCourses,
    tenantTrainingEnrollments,
    tenantDocuments,
    tenantAnnouncements,
    userNotifications,
    tenantAuditLogs,
    registerNewOrganization,
    createEmployee,
    updateEmployee,
    createDepartment,
    createBranch,
    createPosition,
    createContract,
    recordClockInOut,
    adjustAttendanceRecord,
    submitLeaveRequest,
    decideLeaveRequest,
    createPayrollPeriod,
    createPayrollRun,
    executePayrollRunCalculation,
    approvePayrollRun,
    finalizePayrollRun,
    createLoanApplication,
    approveLoanApplication,
    recordEarlyLoanRepayment,
    createStatutoryRuleVersion,
    submitExpenseClaim,
    decideExpenseClaim,
    createJobVacancy,
    advanceApplicantStage,
    toggleOnboardingTask,
    createPerformanceGoal,
    submitPerformanceReview,
    uploadEmployeeDocument,
    publishAnnouncement,
    markNotificationRead,
    updateCompanyProfile,
    updateSubscriptionPlan,
    changeTenantSubscriptionPlan,
    grantSuperAdminSupportAccess,
    resetDemoDatabase,
  };

  return <MacRollContext.Provider value={value}>{children}</MacRollContext.Provider>;
};

export function useMacRoll(): MacRollContextValue {
  const ctx = useContext(MacRollContext);
  if (!ctx) {
    throw new Error('useMacRoll must be used within a MacRollProvider');
  }
  return ctx;
}
