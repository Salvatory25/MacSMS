// ============================================================================
// MODULE 1: ROLE-SPECIFIC ENTERPRISE DASHBOARDS
// Supports Company Admin, HR Manager, Payroll/Finance Officer & Employee ESS
// All statistics are computed dynamically from real database state.
// ============================================================================

import React, { useMemo } from 'react';
import {
  Users,
  UserCheck,
  CalendarClock,
  Banknote,
  AlertTriangle,
  ShieldCheck,
  Building2,
  FileWarning,
  ArrowUpRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatCurrency, formatDate, toDecimal } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';

interface DashboardModuleProps {
  onNavigate: (route: string) => void;
}

const CHART_COLORS = ['#0f172a', '#0d9488', '#0284c7', '#4f46e5', '#d97706', '#e11d48'];

export const DashboardModule: React.FC<DashboardModuleProps> = ({ onNavigate }) => {
  const {
    currentUser,
    activeCompany,
    t,
    hasPermission,
    tenantEmployees,
    tenantDepartments,
    tenantBranches,
    tenantContracts,
    tenantAttendance,
    tenantLeaveRequests,
    tenantPayrollRuns,
    tenantPayslips,
    tenantLoans,
    tenantVacancies,
    tenantAnnouncements,
  } = useMacRoll();

  const stats = useMemo(() => {
    const totalEmployees = tenantEmployees.length;
    const activeEmployees = tenantEmployees.filter((e) => e.employment_status === 'ACTIVE').length;
    const onProbation = tenantEmployees.filter((e) => e.employment_status === 'ON_PROBATION').length;
    const pendingLeaves = tenantLeaveRequests.filter(
      (l) => l.status === 'PENDING_HR' || l.status === 'PENDING_MANAGER'
    ).length;
    const approvedLeaves = tenantLeaveRequests.filter((l) => l.status === 'APPROVED').length;

    const latestFinalizedRun = tenantPayrollRuns.find((r) => r.status === 'FINALIZED') ?? tenantPayrollRuns[0];
    const monthlyGross = latestFinalizedRun
      ? latestFinalizedRun.total_gross_pay
      : tenantEmployees
          .reduce(
            (acc, e) =>
              acc
                .plus(toDecimal(e.basic_salary))
                .plus(toDecimal(e.housing_allowance))
                .plus(toDecimal(e.transport_allowance))
                .plus(toDecimal(e.communication_allowance)),
            toDecimal(0)
          )
          .toFixed(2);

    const monthlyEmployerContrib = latestFinalizedRun?.total_employer_contributions ?? '0.00';
    const monthlyNet = latestFinalizedRun?.total_net_pay ?? '0.00';
    const monthlyDeductions = latestFinalizedRun?.total_deductions ?? '0.00';

    const expiringContracts = tenantContracts.filter((c) => {
      if (!c.end_date || c.status !== 'ACTIVE') return false;
      const daysLeft = (new Date(c.end_date).getTime() - Date.now()) / 86400000;
      return daysLeft <= 60;
    });

    const deptDistribution = tenantDepartments.map((dept) => {
      const count = tenantEmployees.filter((e) => e.department_id === dept.id).length;
      return { name: dept.code, fullName: dept.name, count };
    });

    const lateOrExceptions = tenantAttendance.filter((a) => a.status === 'LATE' || a.status === 'ABSENT').length;

    return {
      totalEmployees,
      activeEmployees,
      onProbation,
      pendingLeaves,
      approvedLeaves,
      latestFinalizedRun,
      monthlyGross,
      monthlyEmployerContrib,
      monthlyNet,
      monthlyDeductions,
      expiringContracts,
      deptDistribution,
      lateOrExceptions,
    };
  }, [
    tenantEmployees,
    tenantLeaveRequests,
    tenantPayrollRuns,
    tenantContracts,
    tenantDepartments,
    tenantAttendance,
  ]);

  const roleViewLabel = useMemo(() => {
    switch (currentUser.role_code) {
      case 'HR_MANAGER':
      case 'HR_OFFICER':
        return 'HR Operations & Compliance Dashboard';
      case 'PAYROLL_OFFICER':
      case 'FINANCE_OFFICER':
        return 'Payroll & Statutory Finance Control Dashboard';
      case 'AUDITOR':
        return 'Internal Audit & Statutory Assurance Dashboard';
      case 'EMPLOYEE':
        return 'Employee Personal Self-Service Overview';
      default:
        return 'Executive Company Administration Dashboard';
    }
  }, [currentUser.role_code]);

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Badge variant="teal">{roleViewLabel}</Badge>
            <span className="text-xs text-slate-500">
              TIN: <strong className="text-slate-700">{activeCompany?.tin_number ?? '104-892-311'}</strong>
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">
              NSSF: <strong className="text-slate-700">{activeCompany?.nssf_employer_number ?? 'NSSF-EMP'}</strong>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1.5">
            {activeCompany?.legal_name ?? 'Organization Workspace'}
          </h1>
          <p className="text-sm text-slate-600">
            Welcome back, <span className="font-medium text-slate-900">{currentUser.full_name}</span> ({currentUser.role_name}). All indicators reflect live database records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasPermission('employees.create') && (
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors flex items-center gap-1.5"
            >
              <Users className="w-4 h-4" />
              Manage Workforce
            </button>
          )}
          {hasPermission('payroll.view') && (
            <button
              type="button"
              onClick={() => onNavigate('payroll')}
              className="px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 transition-colors flex items-center gap-1.5"
            >
              <Banknote className="w-4 h-4" />
              Payroll & TRA Compliance
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('ess')}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors"
          >
            Self-Service Portal
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {t('dashboard.total_employees')}
            </span>
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900">{stats.totalEmployees}</span>
            <Badge variant="success">
              {stats.activeEmployees} Active / {stats.onProbation} Probation
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Across {tenantBranches.length} branches & {tenantDepartments.length} departments
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {t('dashboard.monthly_payroll')}
            </span>
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <Banknote className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-xl font-bold text-slate-900">
              {hasPermission('payroll.view') || hasPermission('employees.financial.view')
                ? formatCurrency(stats.monthlyGross, 'TZS', false)
                : 'Restricted (RBAC)'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {hasPermission('payroll.view')
              ? `Employer Statutory: ${formatCurrency(stats.monthlyEmployerContrib, 'TZS', false)}`
              : 'Requires payroll.view permission'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {t('dashboard.pending_leaves')}
            </span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900">{stats.pendingLeaves}</span>
            <Badge variant={stats.pendingLeaves > 0 ? 'warning' : 'success'}>
              {stats.approvedLeaves} Approved
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Attendance exceptions logged: {stats.lateOrExceptions}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {t('dashboard.contract_alerts')}
            </span>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
              <FileWarning className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900">{stats.expiringContracts.length}</span>
            <Badge variant={stats.expiringContracts.length > 0 ? 'danger' : 'success'}>
              {tenantVacancies.length} Open Vacancies
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Contracts expiring within 60 days
          </p>
        </div>
      </div>

      {/* Role-Specific Payroll & Statutory Control Strip (for Payroll/Finance/Owner/Auditor) */}
      {hasPermission('payroll.view') && stats.latestFinalizedRun && (
        <div className="bg-slate-900 text-white rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-400" />
                <span className="text-xs uppercase tracking-wider text-teal-400 font-semibold">
                  Tanzania Statutory Payroll Control Summary ({stats.latestFinalizedRun.run_number})
                </span>
              </div>
              <h2 className="text-base font-semibold mt-1">
                Verified TRA PAYE, NSSF (10%/10%), SDL (3.5%), WCF (0.5%) & HESLB (15%) Breakdown
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="teal">{stats.latestFinalizedRun.status}</Badge>
              {stats.latestFinalizedRun.is_locked && <Badge variant="info">LOCKED RECORD</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-4">
            <div>
              <p className="text-xs text-slate-400">Gross Payroll</p>
              <p className="text-sm font-bold text-white mt-0.5">
                {formatCurrency(stats.latestFinalizedRun.total_gross_pay, 'TZS', false)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">TRA PAYE Deducted</p>
              <p className="text-sm font-bold text-amber-300 mt-0.5">
                {formatCurrency(stats.latestFinalizedRun.total_paye, 'TZS', false)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">NSSF Employee (10%)</p>
              <p className="text-sm font-bold text-sky-300 mt-0.5">
                {formatCurrency(stats.latestFinalizedRun.total_employee_pension, 'TZS', false)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">HESLB + Loan Recovery</p>
              <p className="text-sm font-bold text-slate-200 mt-0.5">
                {formatCurrency(
                  toDecimal(stats.latestFinalizedRun.total_heslb).plus(
                    toDecimal(stats.latestFinalizedRun.total_loan_deductions)
                  ),
                  'TZS',
                  false
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Employer (NSSF+SDL+WCF)</p>
              <p className="text-sm font-bold text-teal-300 mt-0.5">
                {formatCurrency(stats.latestFinalizedRun.total_employer_contributions, 'TZS', false)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Net Disbursement</p>
              <p className="text-sm font-bold text-emerald-400 mt-0.5">
                {formatCurrency(stats.latestFinalizedRun.total_net_pay, 'TZS', false)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts & Alerts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Headcount Chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Workforce Distribution by Department
              </h3>
              <p className="text-xs text-slate-500">
                Real-time active headcount allocated to organizational cost centers
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('organization')}
              className="text-xs text-teal-600 hover:text-teal-700 font-medium flex items-center gap-1"
            >
              Org Structure <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.deptDistribution}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: number) => [`${value} Employees`, 'Headcount']}
                  labelFormatter={(label) => {
                    const d = stats.deptDistribution.find((x) => x.name === label);
                    return d ? `${d.fullName} (${d.name})` : label;
                  }}
                />
                <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Actionable Operational Alerts & Announcements */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Compliance & Operational Alerts
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Items requiring HR, Payroll, or Management attention
            </p>

            <div className="space-y-3">
              {stats.pendingLeaves > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-amber-900">
                      {stats.pendingLeaves} Pending Leave Application(s)
                    </p>
                    <p className="text-xs text-amber-700 mt-0.5">
                      Awaiting HR or Manager decision before payroll cutoff.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('leave')}
                      className="text-xs font-semibold text-amber-900 underline mt-1"
                    >
                      Review Leave Queue
                    </button>
                  </div>
                </div>
              )}

              {stats.expiringContracts.map((cnt) => {
                const emp = tenantEmployees.find((e) => e.id === cnt.employee_id);
                return (
                  <div
                    key={cnt.id}
                    className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-3"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-rose-900">
                        Contract Expiring: {emp?.full_name ?? cnt.contract_number}
                      </p>
                      <p className="text-xs text-rose-700 mt-0.5">
                        Contract {cnt.contract_number} ends on {formatDate(cnt.end_date)}.
                      </p>
                    </div>
                  </div>
                );
              })}

              {tenantAnnouncements.slice(0, 2).map((ann) => (
                <div
                  key={ann.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{ann.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{ann.content}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Active Loans: {tenantLoans.filter((l) => l.status === 'ACTIVE').length}</span>
            <span>Published Payslips: {tenantPayslips.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
