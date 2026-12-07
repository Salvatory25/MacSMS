// ============================================================================
// MODULE 7, MODULE 8 & MODULE 9: PAYROLL ENGINE, TANZANIA STATUTORY COMPLIANCE
// (MAINLAND & ZANZIBAR) & EMPLOYEE LOANS / ADVANCES
// ============================================================================

import React, { useState, useMemo } from 'react';
import {
  Calculator,
  CheckCircle2,
  Lock,
  FileSpreadsheet,
  AlertTriangle,
  ShieldCheck,
  Plus,
  CreditCard,
  Landmark,
  Printer,
  Scale,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatCurrency, formatDate, downloadCsvFile, toDecimal } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Payslip } from '@/types/database';

export const PayrollModule: React.FC<{
  initialTab?: 'runs' | 'payslips' | 'compliance' | 'loans';
}> = ({ initialTab = 'runs' }) => {
  const {
    db,
    currentUser,
    activeCompany,
    tenantEmployees,
    tenantLegalEntities,
    tenantPayrollPeriods,
    tenantPayrollRuns,
    tenantPayslips,
    tenantLoans,
    hasPermission,
    createPayrollPeriod,
    createPayrollRun,
    executePayrollRunCalculation,
    approvePayrollRun,
    finalizePayrollRun,
    createLoanApplication,
    approveLoanApplication,
    recordEarlyLoanRepayment,
    createStatutoryRuleVersion,
    notify,
  } = useMacRoll();

  const [activeTab, setActiveTab] = useState<'runs' | 'payslips' | 'compliance' | 'loans'>(initialTab);
  const [selectedRunId, setSelectedRunId] = useState<string>(tenantPayrollRuns[1]?.id ?? tenantPayrollRuns[0]?.id ?? '');
  const [viewingPayslip, setViewingPayslip] = useState<Payslip | null>(null);
  const [isNewPeriodOpen, setIsNewPeriodOpen] = useState(false);
  const [isNewLoanOpen, setIsNewLoanOpen] = useState(false);
  const [isNewRuleOpen, setIsNewRuleOpen] = useState(false);

  // New Period Form
  const [periodCode, setPeriodCode] = useState('2026-12');
  const [periodName, setPeriodName] = useState('December 2026 Monthly Payroll');
  const [periodStart, setPeriodStart] = useState('2026-12-01');
  const [periodEnd, setPeriodEnd] = useState('2026-12-31');
  const [periodPayDate, setPeriodPayDate] = useState('2026-12-28');

  // New Loan Form
  const [loanEmpId, setLoanEmpId] = useState(tenantEmployees[0]?.id ?? '');
  const [loanType, setLoanType] = useState<'COMPANY_LOAN' | 'SALARY_ADVANCE'>('COMPANY_LOAN');
  const [loanPrincipal, setLoanPrincipal] = useState('600000');
  const [loanMonths, setLoanMonths] = useState('6');
  const [loanReason, setLoanReason] = useState('Personal family support advance');

  // New Statutory Rule Version Form
  const [ruleJurisdictionId, setRuleJurisdictionId] = useState('jur-tz-mainland');
  const [ruleCode, setRuleCode] = useState('TZ_MAINLAND_WCF');
  const [ruleName, setRuleName] = useState('Workers Compensation Fund (WCF)');
  const [ruleRate, setRuleRate] = useState('0.5000');
  const [ruleEffectiveFrom, setRuleEffectiveFrom] = useState('2027-07-01');
  const [ruleSourceRef, setRuleSourceRef] = useState('Tanzania Finance Act Citation');

  const selectedRun = useMemo(
    () => tenantPayrollRuns.find((r) => r.id === selectedRunId) ?? tenantPayrollRuns[0],
    [tenantPayrollRuns, selectedRunId]
  );

  const selectedRunRows = useMemo(() => {
    if (!selectedRun) return [];
    return db.payrollRunEmployees.filter((pre) => pre.payroll_run_id === selectedRun.id);
  }, [db.payrollRunEmployees, selectedRun]);

  const handleCreatePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    createPayrollPeriod({
      legal_entity_id: tenantLegalEntities[0]?.id ?? '',
      period_code: periodCode,
      name: periodName,
      frequency: 'MONTHLY',
      start_date: periodStart,
      end_date: periodEnd,
      pay_date: periodPayDate,
    });
    setIsNewPeriodOpen(false);
  };

  const handleCreateLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = toDecimal(loanPrincipal);
    const months = Math.max(Number(loanMonths) || 1, 1);
    const installment = principal.div(months).toFixed(2);
    createLoanApplication({
      employee_id: loanEmpId,
      loan_type: loanType,
      principal_amount: principal.toFixed(2),
      annual_interest_rate: '0.0000',
      total_repayable_amount: principal.toFixed(2),
      repayment_months: months,
      monthly_installment: installment,
      currency_code: 'TZS',
      start_repayment_date: new Date().toISOString().slice(0, 10),
      reason: loanReason,
    });
    setIsNewLoanOpen(false);
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    createStatutoryRuleVersion({
      country_code: 'TZ',
      jurisdiction_id: ruleJurisdictionId,
      rule_code: ruleCode,
      rule_name: ruleName,
      statutory_body: 'Tanzania Revenue Authority / Statutory Fund',
      obligation_type: 'EMPLOYER_CONTRIBUTION',
      category: 'WORKERS_COMPENSATION',
      description: 'Effective-dated statutory rule version',
      is_active: true,
      version_number: 2,
      effective_from: ruleEffectiveFrom,
      calculation_method: 'FLAT_PERCENTAGE',
      rate_percentage: ruleRate,
      contribution_basis: 'GROSS_CASH_EMOLUMENTS',
      threshold_amount: '0.00',
      min_employer_headcount: 1,
      source_reference: ruleSourceRef,
      verification_status: 'VERIFIED',
      approval_status: 'APPROVED',
    });
    setIsNewRuleOpen(false);
  };

  const exportTraStatutoryCsv = () => {
    if (!selectedRun) return;
    const headers = [
      'Employee ID',
      'Full Name',
      'TRA TIN',
      'NSSF Member No',
      'Basic Salary (TZS)',
      'Gross Pay (TZS)',
      'NSSF Employee 10% (TZS)',
      'Chargeable Taxable Income (TZS)',
      'TRA PAYE Tax (TZS)',
      'HESLB 15% (TZS)',
      'Loan Deduction (TZS)',
      'Net Pay (TZS)',
      'NSSF Employer 10% (TZS)',
      'SDL 3.5% (TZS)',
      'WCF 0.5% (TZS)',
    ];
    const rows = selectedRunRows.map((row) => {
      const emp = tenantEmployees.find((e) => e.id === row.employee_id);
      return [
        emp?.employee_number ?? '',
        emp?.full_name ?? '',
        emp?.tin_number ?? '',
        emp?.nssf_number ?? '',
        row.basic_salary,
        row.gross_pay,
        row.employee_pension,
        row.taxable_income,
        row.paye_tax,
        row.heslb_deduction,
        row.loan_repayment_deduction,
        row.net_pay,
        row.employer_pension,
        row.employer_sdl,
        row.employer_wcf,
      ];
    });
    downloadCsvFile(`TRA-NSSF-Statutory-Schedule-${selectedRun.run_number}.csv`, headers, rows);
    notify('success', 'Statutory Return Exported', `Downloaded TRA/NSSF/SDL/WCF/HESLB schedule for ${selectedRun.run_number}.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Navigation */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Authoritative Payroll Engine & Tanzania Statutory Compliance
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Decimal-safe NUMERIC(15,2) payroll calculation, dual-control separation of duties, TRA/NSSF/ZSSF/SDL/WCF/HESLB schedules, and employee loans.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'runs', label: 'Payroll Processing & Runs', icon: Calculator },
              { id: 'payslips', label: `Payslips (${tenantPayslips.length})`, icon: FileSpreadsheet },
              { id: 'compliance', label: 'Tanzania Statutory Rules', icon: Scale },
              { id: 'loans', label: `Loans & Advances (${tenantLoans.length})`, icon: CreditCard },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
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

      {/* TAB 1: PAYROLL PROCESSING & RUNS */}
      {activeTab === 'runs' && (
        <div className="space-y-6">
          {/* Period & Run Selector Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                  Active Payroll Run
                </label>
                <select
                  aria-label="Select Payroll Run"
                  value={selectedRun?.id ?? ''}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white min-w-[260px]"
                >
                  {tenantPayrollRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.run_number} — {r.status} {r.is_locked ? '(LOCKED)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {hasPermission('payroll.create') && (
                <button
                  type="button"
                  onClick={() => setIsNewPeriodOpen(true)}
                  className="mt-5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Payroll Period
                </button>
              )}

              {hasPermission('payroll.create') && tenantLegalEntities.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const znzEntity = tenantLegalEntities[1];
                    const openPeriod = tenantPayrollPeriods.find((p) => !p.is_locked) ?? tenantPayrollPeriods[0];
                    if (znzEntity && openPeriod) {
                      const newId = createPayrollRun(openPeriod.id, znzEntity.id, znzEntity.jurisdiction_id);
                      if (newId) setSelectedRunId(newId);
                    }
                  }}
                  className="mt-5 px-3 py-2 rounded-lg border border-teal-300 bg-teal-50 text-teal-800 text-xs font-medium hover:bg-teal-100"
                >
                  + Initialize Zanzibar Subsidiary Run
                </button>
              )}
            </div>

            {/* Workflow Execution Buttons */}
            {selectedRun && (
              <div className="flex flex-wrap items-center gap-2">
                {!selectedRun.is_locked && hasPermission('payroll.create') && (
                  <button
                    type="button"
                    onClick={() => executePayrollRunCalculation(selectedRun.id)}
                    className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 flex items-center gap-1.5"
                  >
                    <Calculator className="w-4 h-4" />
                    1. Calculate Payroll (Server Engine)
                  </button>
                )}

                {!selectedRun.is_locked &&
                  selectedRun.status === 'CALCULATED' &&
                  hasPermission('payroll.approve') && (
                    <button
                      type="button"
                      onClick={() => approvePayrollRun(selectedRun.id, 'Verified statutory PAYE, NSSF, SDL, WCF & HESLB')}
                      className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      2. Approve Payroll Run
                    </button>
                  )}

                {!selectedRun.is_locked &&
                  selectedRun.status === 'APPROVED' &&
                  hasPermission('payroll.finalize') && (
                    <button
                      type="button"
                      onClick={() => finalizePayrollRun(selectedRun.id)}
                      className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <Lock className="w-4 h-4" />
                      3. Finalize, Lock & Publish Payslips
                    </button>
                  )}

                {selectedRunRows.length > 0 && (
                  <button
                    type="button"
                    onClick={exportTraStatutoryCsv}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Export TRA / NSSF CSV
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Separation of Duties & Lock Banner */}
          {selectedRun && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0" />
                <div>
                  <span className="font-semibold text-slate-900">
                    Run {selectedRun.run_number} • Status: {selectedRun.status}
                  </span>
                  <p className="text-slate-500">
                    Prepared by User ID: <code className="text-slate-700">{selectedRun.prepared_by}</code> • Dual-Approval Separation of Duties Enforced (Preparer cannot self-approve).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selectedRun.is_locked ? (
                  <Badge variant="info">IMMUTABLE LOCKED FINANCIAL RECORD</Badge>
                ) : (
                  <Badge variant="warning">OPEN FOR WORKFLOW PROGRESSION</Badge>
                )}
              </div>
            </div>
          )}

          {/* Payroll Totals Summary Cards */}
          {selectedRun && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] text-slate-500 uppercase font-semibold">Gross Earnings</p>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {formatCurrency(selectedRun.total_gross_pay, selectedRun.currency_code, false)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">{selectedRun.employee_count} Employees</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] text-slate-500 uppercase font-semibold">NSSF/ZSSF Employee</p>
                <p className="text-sm font-bold text-sky-700 mt-1">
                  {formatCurrency(selectedRun.total_employee_pension, selectedRun.currency_code, false)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Deducted before PAYE</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] text-slate-500 uppercase font-semibold">TRA PAYE Tax</p>
                <p className="text-sm font-bold text-amber-700 mt-1">
                  {formatCurrency(selectedRun.total_paye, selectedRun.currency_code, false)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Progressive Brackets</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] text-slate-500 uppercase font-semibold">HESLB + Loans</p>
                <p className="text-sm font-bold text-rose-700 mt-1">
                  {formatCurrency(
                    toDecimal(selectedRun.total_heslb).plus(toDecimal(selectedRun.total_loan_deductions)),
                    selectedRun.currency_code,
                    false
                  )}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">15% Basic + Installments</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-[11px] text-slate-500 uppercase font-semibold">Employer Statutory</p>
                <p className="text-sm font-bold text-teal-700 mt-1">
                  {formatCurrency(selectedRun.total_employer_contributions, selectedRun.currency_code, false)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">NSSF + SDL (3.5%) + WCF (0.5%)</p>
              </div>
              <div className="bg-slate-900 text-white rounded-xl p-4">
                <p className="text-[11px] text-teal-300 uppercase font-semibold">Net Disbursement</p>
                <p className="text-sm font-bold text-white mt-1">
                  {formatCurrency(selectedRun.total_net_pay, selectedRun.currency_code, false)}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Total Cost: {formatCurrency(selectedRun.total_payroll_cost, selectedRun.currency_code, false)}
                </p>
              </div>
            </div>
          )}

          {/* Detailed Employee Payroll Worksheet Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Employee Payroll Register & Statutory Worksheet
                </h3>
                <p className="text-xs text-slate-500">
                  Click "1. Calculate Payroll (Server Engine)" above to compute or refresh lines for a DRAFT/CALCULATED run.
                </p>
              </div>
            </div>

            {selectedRunRows.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  {selectedRun?.status === 'FINALIZED'
                    ? 'This finalized payroll run summary is locked. View individual employee payslips in the Payslips tab.'
                    : 'No calculated worksheet rows yet for this draft run.'}
                </p>
                {!selectedRun?.is_locked && hasPermission('payroll.create') && selectedRun && (
                  <button
                    type="button"
                    onClick={() => executePayrollRunCalculation(selectedRun.id)}
                    className="mt-3 px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                  >
                    Execute Server Payroll Calculation Now
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                      <th className="py-3 px-3">Employee</th>
                      <th className="py-3 px-3 text-right">Basic</th>
                      <th className="py-3 px-3 text-right">Allowances + OT</th>
                      <th className="py-3 px-3 text-right">Gross Pay</th>
                      <th className="py-3 px-3 text-right">Pension (EE)</th>
                      <th className="py-3 px-3 text-right">Taxable</th>
                      <th className="py-3 px-3 text-right">PAYE</th>
                      <th className="py-3 px-3 text-right">HESLB + Loan</th>
                      <th className="py-3 px-3 text-right">Net Pay</th>
                      <th className="py-3 px-3 text-right">Employer (NSSF+SDL+WCF)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {selectedRunRows.map((row) => {
                      const emp = tenantEmployees.find((e) => e.id === row.employee_id);
                      const allowancesPlusOt = toDecimal(row.housing_allowance)
                        .plus(toDecimal(row.transport_allowance))
                        .plus(toDecimal(row.communication_allowance))
                        .plus(toDecimal(row.overtime_pay));
                      const heslbPlusLoan = toDecimal(row.heslb_deduction).plus(
                        toDecimal(row.loan_repayment_deduction)
                      );

                      return (
                        <tr key={row.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-900">{emp?.full_name ?? row.employee_id}</p>
                            <p className="text-slate-500">{emp?.employee_number}</p>
                            {row.has_exception && (
                              <span className="text-[11px] text-rose-600 font-medium block">
                                ⚠ {row.exception_message}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.basic_salary, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(allowancesPlusOt, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                            {formatCurrency(row.gross_pay, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-sky-700">
                            {formatCurrency(row.employee_pension, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(row.taxable_income, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-amber-700 font-semibold">
                            {formatCurrency(row.paye_tax, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-rose-700">
                            {formatCurrency(heslbPlusLoan, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                            {formatCurrency(row.net_pay, row.currency_code, false)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-teal-700">
                            {formatCurrency(row.total_employer_contributions, row.currency_code, false)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OFFICIAL PAYSLIPS */}
      {activeTab === 'payslips' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Finalized & Published Employee Payslips ({tenantPayslips.length})
            </h2>
            <p className="text-xs text-slate-500">
              Protected by Row-Level Security: Employees only view their own payslips; authorized Payroll/Finance officers view tenant payslips.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                  <th className="py-3 px-4">Payslip Number</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4 text-right">Gross Pay</th>
                  <th className="py-3 px-4 text-right">TRA PAYE</th>
                  <th className="py-3 px-4 text-right">NSSF/ZSSF (EE)</th>
                  <th className="py-3 px-4 text-right">HESLB</th>
                  <th className="py-3 px-4 text-right">Net Take-Home</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tenantPayslips.map((ps) => {
                  const emp = db.employees.find((e) => e.id === ps.employee_id);
                  return (
                    <tr key={ps.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">{ps.payslip_number}</td>
                      <td className="py-3 px-4 font-medium">{emp?.full_name ?? ps.employee_id}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatCurrency(ps.gross_pay, ps.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono text-amber-700">{formatCurrency(ps.paye_tax, ps.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono text-sky-700">{formatCurrency(ps.employee_pension, ps.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatCurrency(ps.heslb_deduction, ps.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">{formatCurrency(ps.net_pay, ps.currency_code)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingPayslip(ps)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          View / Print Payslip
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TANZANIA STATUTORY COMPLIANCE ENGINE (MAINLAND & ZANZIBAR) */}
      {activeTab === 'compliance' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Effective-Dated Statutory Compliance Engine (Mainland Tanzania, Zanzibar & East Africa)
                </h2>
                <p className="text-xs text-slate-500">
                  Only VERIFIED and APPROVED rules are activated for production payroll. Historical calculations automatically resolve the exact version effective on the payroll period date.
                </p>
              </div>
              {hasPermission('settings.configure') && (
                <button
                  type="button"
                  onClick={() => setIsNewRuleOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Effective-Dated Rule Version
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-3 px-3">Jurisdiction</th>
                    <th className="py-3 px-3">Rule & Statutory Authority</th>
                    <th className="py-3 px-3">Obligation Type</th>
                    <th className="py-3 px-3">Rate / Method</th>
                    <th className="py-3 px-3">Effective Period</th>
                    <th className="py-3 px-3">Source Legislation</th>
                    <th className="py-3 px-3">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {db.statutoryRules.map((rule) => {
                    const jur = db.jurisdictions.find((j) => j.id === rule.jurisdiction_id);
                    return (
                      <tr key={rule.id} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-semibold text-slate-900">{jur?.name ?? rule.jurisdiction_id}</td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900">{rule.rule_name} (v{rule.version_number})</p>
                          <p className="text-slate-500">{rule.statutory_body}</p>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={rule.obligation_type === 'EMPLOYEE_DEDUCTION' ? 'warning' : 'teal'}>
                            {rule.obligation_type}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold">
                          {rule.calculation_method === 'PROGRESSIVE_BRACKETS'
                            ? 'PROGRESSIVE BANDS (0% - 30%)'
                            : `${Number(rule.rate_percentage).toFixed(1)}% of ${rule.contribution_basis}`}
                        </td>
                        <td className="py-3 px-3">
                          {rule.effective_from} → {rule.effective_to ?? 'Present'}
                        </td>
                        <td className="py-3 px-3 text-slate-600 max-w-xs">{rule.source_reference}</td>
                        <td className="py-3 px-3">
                          <Badge variant={rule.verification_status === 'VERIFIED' ? 'success' : 'neutral'}>
                            {rule.verification_status} / {rule.approval_status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Official TRA Progressive Monthly PAYE Brackets Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Verified TRA Resident Monthly PAYE Tax Brackets (Income Tax Act Cap 332 First Schedule)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Chargeable monthly income is computed after deducting statutory NSSF (10% Mainland) or ZSSF (7% Zanzibar) employee pension contribution.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-2.5 px-4">Band</th>
                    <th className="py-2.5 px-4">Minimum Chargeable Income (TZS)</th>
                    <th className="py-2.5 px-4">Maximum Chargeable Income (TZS)</th>
                    <th className="py-2.5 px-4">Fixed Base Tax (TZS)</th>
                    <th className="py-2.5 px-4">Marginal Rate (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {db.taxBrackets
                    .filter((b) => b.rule_version_id === 'rule-tz-main-paye-v1')
                    .map((b) => (
                      <tr key={b.id}>
                        <td className="py-2.5 px-4 font-bold">Band {b.bracket_order}</td>
                        <td className="py-2.5 px-4">{formatCurrency(b.min_income, 'TZS')}</td>
                        <td className="py-2.5 px-4">{b.max_income ? formatCurrency(b.max_income, 'TZS') : 'Above 1,000,000.00'}</td>
                        <td className="py-2.5 px-4">{formatCurrency(b.base_tax_amount, 'TZS')}</td>
                        <td className="py-2.5 px-4 font-bold text-teal-700">{Number(b.marginal_rate_percentage).toFixed(0)}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EMPLOYEE LOANS & SALARY ADVANCES */}
      {activeTab === 'loans' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Employee Loans & Salary Advances ({tenantLoans.length})
              </h2>
              <p className="text-xs text-slate-500">
                Automated monthly payroll deduction with strict duplicate-repayment prevention per payroll period.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsNewLoanOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New Loan / Advance Application
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                  <th className="py-3 px-4">Loan Number</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Principal</th>
                  <th className="py-3 px-4 text-right">Monthly Installment</th>
                  <th className="py-3 px-4 text-right">Repaid</th>
                  <th className="py-3 px-4 text-right">Outstanding Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tenantLoans.map((loan) => {
                  const emp = tenantEmployees.find((e) => e.id === loan.employee_id);
                  return (
                    <tr key={loan.id}>
                      <td className="py-3 px-4 font-mono font-semibold">{loan.loan_number}</td>
                      <td className="py-3 px-4 font-medium">{emp?.full_name ?? loan.employee_id}</td>
                      <td className="py-3 px-4">{loan.loan_type}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatCurrency(loan.principal_amount, loan.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatCurrency(loan.monthly_installment, loan.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700">{formatCurrency(loan.total_repaid_amount, loan.currency_code)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">{formatCurrency(loan.outstanding_balance, loan.currency_code)}</td>
                      <td className="py-3 px-4">
                        <Badge variant={loan.status === 'ACTIVE' ? 'teal' : loan.status === 'COMPLETED' ? 'success' : 'warning'}>
                          {loan.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {loan.status === 'PENDING_APPROVAL' && hasPermission('loans.manage') && (
                          <button
                            type="button"
                            onClick={() => approveLoanApplication(loan.id)}
                            className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold"
                          >
                            Approve
                          </button>
                        )}
                        {loan.status === 'ACTIVE' && hasPermission('loans.manage') && (
                          <button
                            type="button"
                            onClick={() => recordEarlyLoanRepayment(loan.id, loan.monthly_installment, 'Early manual installment settlement')}
                            className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                          >
                            Early Pay 1 Installment
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Official Payslip Modal */}
      <Modal
        isOpen={Boolean(viewingPayslip)}
        onClose={() => setViewingPayslip(null)}
        title={`Official Employee Payslip: ${viewingPayslip?.payslip_number ?? ''}`}
        subtitle={activeCompany?.legal_name ?? 'MacRoll Enterprise Payroll'}
      >
        {viewingPayslip && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between">
              <div>
                <p className="text-teal-400 font-semibold uppercase">{activeCompany?.legal_name}</p>
                <p className="text-slate-300">
                  TIN: {activeCompany?.tin_number} • NSSF: {activeCompany?.nssf_employer_number}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono font-bold">{viewingPayslip.payslip_number}</p>
                <p className="text-slate-400">Published: {formatDate(viewingPayslip.published_at)}</p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Component Description</th>
                    <th className="py-2.5 px-4">Classification</th>
                    <th className="py-2.5 px-4 text-right">Amount ({viewingPayslip.currency_code})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {viewingPayslip.line_items_snapshot.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-4 font-medium text-slate-800">{item.label}</td>
                      <td className="py-2 px-4">
                        <Badge
                          variant={
                            item.type === 'EARNING'
                              ? 'success'
                              : item.type === 'DEDUCTION'
                              ? 'warning'
                              : 'teal'
                          }
                        >
                          {item.type}
                        </Badge>
                      </td>
                      <td className="py-2 px-4 text-right font-mono">
                        {formatCurrency(item.amount, viewingPayslip.currency_code)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <div>
                <p className="text-emerald-900 font-bold text-sm">NET TAKE-HOME PAY</p>
                <p className="text-emerald-700">
                  Disbursed via {viewingPayslip.bank_details_snapshot.bank_name} ({viewingPayslip.bank_details_snapshot.account_number})
                </p>
              </div>
              <span className="text-lg font-bold text-emerald-900 font-mono">
                {formatCurrency(viewingPayslip.net_pay, viewingPayslip.currency_code)}
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Payroll Period Modal */}
      <Modal isOpen={isNewPeriodOpen} onClose={() => setIsNewPeriodOpen(false)} title="Open New Payroll Period">
        <form onSubmit={handleCreatePeriod} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Period Code *</label>
              <input
                type="text"
                required
                value={periodCode}
                onChange={(e) => setPeriodCode(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Period Name *</label>
              <input
                type="text"
                required
                value={periodName}
                onChange={(e) => setPeriodName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
              <input
                type="date"
                required
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pay Date *</label>
              <input
                type="date"
                required
                value={periodPayDate}
                onChange={(e) => setPeriodPayDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsNewPeriodOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Create Period
            </button>
          </div>
        </form>
      </Modal>

      {/* New Loan Application Modal */}
      <Modal isOpen={isNewLoanOpen} onClose={() => setIsNewLoanOpen(false)} title="Employee Loan / Salary Advance Application">
        <form onSubmit={handleCreateLoan} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
            <select
              value={loanEmpId}
              onChange={(e) => setLoanEmpId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {tenantEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name} ({e.employee_number})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Facility Type *</label>
              <select
                value={loanType}
                onChange={(e) => setLoanType(e.target.value as 'COMPANY_LOAN' | 'SALARY_ADVANCE')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="COMPANY_LOAN">COMPANY_LOAN</option>
                <option value="SALARY_ADVANCE">SALARY_ADVANCE</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Principal (TZS) *</label>
              <input
                type="number"
                required
                value={loanPrincipal}
                onChange={(e) => setLoanPrincipal(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Repayment Months *</label>
              <input
                type="number"
                min={1}
                max={36}
                required
                value={loanMonths}
                onChange={(e) => setLoanMonths(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
            <input
              type="text"
              required
              value={loanReason}
              onChange={(e) => setLoanReason(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsNewLoanOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Submit Application
            </button>
          </div>
        </form>
      </Modal>

      {/* New Effective-Dated Statutory Rule Version Modal */}
      <Modal
        isOpen={isNewRuleOpen}
        onClose={() => setIsNewRuleOpen(false)}
        title="Add Effective-Dated Statutory Rule Version"
      >
        <form onSubmit={handleCreateRule} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jurisdiction *</label>
            <select
              value={ruleJurisdictionId}
              onChange={(e) => setRuleJurisdictionId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="jur-tz-mainland">Mainland Tanzania (TRA / NSSF)</option>
              <option value="jur-tz-zanzibar">Zanzibar (TRA & ZRB / ZSSF)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rule Code *</label>
              <input
                type="text"
                required
                value={ruleCode}
                onChange={(e) => setRuleCode(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rate Percentage (%) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={ruleRate}
                onChange={(e) => setRuleRate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Effective From Date *</label>
            <input
              type="date"
              required
              value={ruleEffectiveFrom}
              onChange={(e) => setRuleEffectiveFrom(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Official Government / Finance Act Source Citation *</label>
            <input
              type="text"
              required
              value={ruleSourceRef}
              onChange={(e) => setRuleSourceRef(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsNewRuleOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Save Rule Version
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
