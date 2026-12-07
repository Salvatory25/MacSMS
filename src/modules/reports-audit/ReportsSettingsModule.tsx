// ============================================================================
// MODULES 16, 17, 18 & 20: REPORTS & ANALYTICS, NOTIFICATIONS, GRANULAR RBAC
// SETTINGS & IMMUTABLE FORENSIC AUDIT LOGS
// ============================================================================

import React, { useState } from 'react';
import {
  FileBarChart,
  Shield,
  History,
  Bell,
  Download,
  Printer,
  Lock,
  Building2,
  KeyRound,
  Plus,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatCurrency, formatDate, downloadCsvFile, toDecimal } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';

export const ReportsSettingsModule: React.FC<{
  initialTab?: 'reports' | 'settings' | 'audit' | 'communication';
}> = ({ initialTab = 'reports' }) => {
  const {
    db,
    activeCompany,
    tenantEmployees,
    tenantDepartments,
    tenantBranches,
    tenantPayrollRuns,
    tenantLoans,
    tenantAttendance,
    tenantLeaveBalances,
    tenantAnnouncements,
    tenantAuditLogs,
    hasPermission,
    updateCompanyProfile,
    publishAnnouncement,
    grantSuperAdminSupportAccess,
    notify,
  } = useMacRoll();

  const [activeTab, setActiveTab] = useState<'reports' | 'settings' | 'audit' | 'communication'>(initialTab);
  const [reportBranchFilter, setReportBranchFilter] = useState('ALL');
  const [reportDeptFilter, setReportDeptFilter] = useState('ALL');

  // Company Settings Edit State
  const [compName, setCompName] = useState(activeCompany?.legal_name ?? '');
  const [compTin, setCompTin] = useState(activeCompany?.tin_number ?? '');
  const [compNssf, setCompNssf] = useState(activeCompany?.nssf_employer_number ?? '');
  const [compWcf, setCompWcf] = useState(activeCompany?.wcf_employer_number ?? '');

  // Announcement Form State
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'NORMAL' | 'IMPORTANT' | 'URGENT'>('IMPORTANT');

  // Time-Limited Super Admin Support Grant
  const [grantReason, setGrantReason] = useState('TRA Statutory Reconciliation Support Ticket #104');

  const filteredReportEmployees = tenantEmployees.filter((e) => {
    const matchBr = reportBranchFilter === 'ALL' || e.branch_id === reportBranchFilter;
    const matchDept = reportDeptFilter === 'ALL' || e.department_id === reportDeptFilter;
    return matchBr && matchDept;
  });

  const exportDepartmentPayrollReport = () => {
    const headers = [
      'Department Code',
      'Department Name',
      'Cost Center',
      'Active Headcount',
      'Monthly Basic Salary Total (TZS)',
      'Monthly Allowances Total (TZS)',
    ];
    const rows = tenantDepartments.map((d) => {
      const staff = filteredReportEmployees.filter((e) => e.department_id === d.id);
      const basicSum = staff.reduce((acc, s) => acc.plus(toDecimal(s.basic_salary)), toDecimal(0));
      const allowSum = staff.reduce(
        (acc, s) =>
          acc
            .plus(toDecimal(s.housing_allowance))
            .plus(toDecimal(s.transport_allowance))
            .plus(toDecimal(s.communication_allowance)),
        toDecimal(0)
      );
      return [d.code, d.name, d.cost_center_code, staff.length, basicSum.toFixed(2), allowSum.toFixed(2)];
    });
    downloadCsvFile('MacRoll-Department-Payroll-Expenditure-Report.csv', headers, rows);
    notify('success', 'Report Exported', 'Downloaded Department Payroll Expenditure CSV.');
  };

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanyProfile({
      legal_name: compName,
      tin_number: compTin,
      nssf_employer_number: compNssf,
      wcf_employer_number: compWcf,
    });
  };

  const handlePublishAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    publishAnnouncement(annTitle, annContent, annPriority);
    setAnnTitle('');
    setAnnContent('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Enterprise Reports, Communications, Granular RBAC & Forensic Audit Logs
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate statutory and management exports, broadcast announcements, configure roles, and inspect immutable audit logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'reports', label: 'Reports & Exports', icon: FileBarChart },
              { id: 'communication', label: 'Announcements & Alerts', icon: Bell },
              { id: 'settings', label: 'Company & RBAC Settings', icon: Shield },
              { id: 'audit', label: `Immutable Audit Logs (${tenantAuditLogs.length})`, icon: History },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: REPORTS & ANALYTICS (Module 16) */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select
                aria-label="Filter Report by Branch"
                value={reportBranchFilter}
                onChange={(e) => setReportBranchFilter(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="ALL">All Branches</option>
                {tenantBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter Report by Department"
                value={reportDeptFilter}
                onChange={(e) => setReportDeptFilter(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="ALL">All Departments</option>
                {tenantDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportDepartmentPayrollReport}
                className="px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Department Cost CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Department Cost Summary Table */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Departmental Headcount & Compensation Analysis
              </h3>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Cost Center</th>
                    <th className="py-2.5 px-3 text-right">Staff</th>
                    <th className="py-2.5 px-3 text-right">Monthly Basic (TZS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantDepartments.map((d) => {
                    const staff = filteredReportEmployees.filter((e) => e.department_id === d.id);
                    const totalBasic = staff.reduce(
                      (acc, e) => acc.plus(toDecimal(e.basic_salary)),
                      toDecimal(0)
                    );
                    return (
                      <tr key={d.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{d.name}</td>
                        <td className="py-2.5 px-3 font-mono">{d.cost_center_code}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{staff.length}</td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {formatCurrency(totalBasic, 'TZS', false)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Statutory & Payroll Remittance Summary */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Historical Payroll & Statutory Remittance Register
              </h3>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-2.5 px-3">Run Number</th>
                    <th className="py-2.5 px-3 text-right">TRA PAYE</th>
                    <th className="py-2.5 px-3 text-right">NSSF (EE+ER)</th>
                    <th className="py-2.5 px-3 text-right">SDL + WCF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantPayrollRuns.map((run) => (
                    <tr key={run.id}>
                      <td className="py-2.5 px-3 font-mono font-semibold">{run.run_number}</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(run.total_paye, run.currency_code, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(
                          toDecimal(run.total_employee_pension).plus(toDecimal(run.total_employer_pension)),
                          run.currency_code,
                          false
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrency(
                          toDecimal(run.total_sdl).plus(toDecimal(run.total_wcf)),
                          run.currency_code,
                          false
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ANNOUNCEMENTS & NOTIFICATIONS (Module 17) */}
      {activeTab === 'communication' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Broadcast Official Company Announcement
            </h2>
            <form onSubmit={handlePublishAnnouncement} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Announcement Title *</label>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="End of Year Public Holidays & Payroll Schedule"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Priority *</label>
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as 'NORMAL' | 'IMPORTANT' | 'URGENT')}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="NORMAL">NORMAL</option>
                  <option value="IMPORTANT">IMPORTANT</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Message Body *</label>
                <textarea
                  rows={3}
                  required
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Enter official announcement for all employees..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
              >
                Publish Announcement
              </button>
            </form>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">
              Published Company Announcements ({tenantAnnouncements.length})
            </h2>
            <div className="space-y-3">
              {tenantAnnouncements.map((ann) => (
                <div key={ann.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="flex items-center justify-between">
                    <Badge variant={ann.priority === 'URGENT' ? 'danger' : 'teal'}>{ann.priority}</Badge>
                    <span className="text-xs text-slate-500">{formatDate(ann.published_at)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-2">{ann.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{ann.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPANY SETTINGS, GRANULAR RBAC & TIME-LIMITED SUPPORT GRANTS (Module 18) */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Company Statutory Profile */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">
                Company Statutory Registration Profile
              </h2>
              <form onSubmit={handleSaveCompany} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Registered Legal Name</label>
                  <input
                    type="text"
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">TRA TIN Number</label>
                    <input
                      type="text"
                      value={compTin}
                      onChange={(e) => setCompTin(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">NSSF/ZSSF Employer No</label>
                    <input
                      type="text"
                      value={compNssf}
                      onChange={(e) => setCompNssf(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">WCF Employer No</label>
                    <input
                      type="text"
                      value={compWcf}
                      onChange={(e) => setCompWcf(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2"
                    />
                  </div>
                </div>
                {hasPermission('settings.configure') && (
                  <button
                    type="submit"
                    className="mt-2 px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold"
                  >
                    Save Statutory Profile
                  </button>
                )}
              </form>
            </div>

            {/* Exceptional Time-Limited Super Admin Support Access Authorization */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center gap-2 mb-2">
                <KeyRound className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Zero-Trust Support Access Authorization
                </h2>
              </div>
              <p className="text-xs text-slate-600 mb-4">
                Platform Super Administrators have zero default access to your private employee payroll records. You may issue an explicit, time-limited, audited diagnostic grant below if required for support.
              </p>
              <div className="space-y-3 text-xs">
                <input
                  type="text"
                  value={grantReason}
                  onChange={(e) => setGrantReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() => grantSuperAdminSupportAccess('PAYROLL_DIAGNOSTIC_READONLY', grantReason, 2)}
                  className="px-4 py-2 rounded-lg border border-teal-600 text-teal-700 font-semibold hover:bg-teal-50"
                >
                  Authorize 2-Hour Read-Only Diagnostic Grant
                </button>
              </div>
            </div>
          </div>

          {/* Granular RBAC Matrix */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-1">
              Granular Role-Based Access Control (RBAC) Matrix
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Enforces separation of duties: Payroll Officer has <code>payroll.create</code>, while Finance Officer holds <code>payroll.approve</code> and <code>payroll.finalize</code>.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-3 px-4">Role Name</th>
                    <th className="py-3 px-4">Scope</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Granted Permissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {db.roles.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-bold text-slate-900">{r.name}</td>
                      <td className="py-3 px-4">
                        <Badge variant="info">{r.scope_type}</Badge>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs">{r.description}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {r.permissions.map((perm) => (
                            <span
                              key={perm}
                              className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]"
                            >
                              {perm}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: IMMUTABLE FORENSIC AUDIT LOGS (Module 20) */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Immutable Forensic Audit Trail ({tenantAuditLogs.length})
              </h2>
              <p className="text-xs text-slate-500">
                Protected by PostgreSQL trigger <code>trg_immutable_audit_logs</code> against UPDATE or DELETE.
              </p>
            </div>
            <Badge variant="teal">TAMPER-PROOF LOGGING ACTIVE</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor & Role</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity & Record ID</th>
                  <th className="py-3 px-4">State Delta (Before / After)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tenantAuditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{log.actor_email}</p>
                      <p className="text-slate-500">{log.actor_role}</p>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="neutral">{log.module}</Badge>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-teal-800">{log.action}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {log.entity_table} ({log.record_id})
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 max-w-md truncate">
                      {JSON.stringify(log.after_state ?? log.before_state ?? {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
