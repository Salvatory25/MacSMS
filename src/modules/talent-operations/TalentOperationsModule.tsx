// ============================================================================
// MODULES 10, 11, 12, 13, 14 & 15: PERFORMANCE, RECRUITMENT & ONBOARDING,
// BENEFITS, EXPENSES, TRAINING & PRIVATE DOCUMENT MANAGEMENT
// ============================================================================

import React, { useState } from 'react';
import {
  Target,
  UserCheck,
  HeartHandshake,
  Receipt,
  GraduationCap,
  FolderLock,
  Plus,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

export const TalentOperationsModule: React.FC<{
  initialSection?: 'performance' | 'recruitment' | 'benefits' | 'expenses' | 'documents';
}> = ({ initialSection = 'performance' }) => {
  const {
    db,
    tenantEmployees,
    tenantDepartments,
    tenantPositions,
    tenantBranches,
    tenantGoals,
    tenantReviews,
    tenantVacancies,
    tenantApplicants,
    tenantBenefitPlans,
    tenantEmployeeBenefits,
    tenantExpenses,
    tenantTrainingCourses,
    tenantDocuments,
    hasPermission,
    createPerformanceGoal,
    createJobVacancy,
    advanceApplicantStage,
    toggleOnboardingTask,
    submitExpenseClaim,
    decideExpenseClaim,
    uploadEmployeeDocument,
  } = useMacRoll();

  const [section, setSection] = useState<'performance' | 'recruitment' | 'benefits' | 'expenses' | 'documents'>(
    initialSection
  );

  const [isGoalOpen, setIsGoalOpen] = useState(false);
  const [kpiTitle, setKpiTitle] = useState('');
  const [kpiTarget, setKpiTarget] = useState('95% On-Time Delivery');
  const [kpiEmpId, setKpiEmpId] = useState(tenantEmployees[0]?.id ?? '');

  const [isVacancyOpen, setIsVacancyOpen] = useState(false);
  const [vacTitle, setVacTitle] = useState('');
  const [vacCode, setVacCode] = useState('REQ-2026-019');
  const [vacBudget, setVacBudget] = useState('1800000');

  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<'TRAVEL' | 'CLIENT_MEETING' | 'OFFICE_SUPPLIES'>('TRAVEL');
  const [expAmount, setExpAmount] = useState('120000');
  const [expClass, setExpClass] = useState<'DIRECT_AP_REIMBURSEMENT' | 'PETTY_CASH'>('DIRECT_AP_REIMBURSEMENT');

  const [isDocOpen, setIsDocOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<'IDENTIFICATION' | 'CERTIFICATE' | 'EMPLOYMENT_LETTER'>('CERTIFICATE');
  const [docEmpId, setDocEmpId] = useState(tenantEmployees[0]?.id ?? '');

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    createPerformanceGoal({
      cycle_id: db.performanceCycles[0]?.id ?? 'pcyc-2026-h2',
      employee_id: kpiEmpId,
      kpi_title: kpiTitle,
      category: 'OPERATIONAL_KPI',
      weight_percentage: '40.00',
      target_metric: kpiTarget,
      actual_achievement: 'In Progress',
      completion_percentage: '50.00',
      status: 'IN_PROGRESS',
    });
    setIsGoalOpen(false);
    setKpiTitle('');
  };

  const handleAddVacancy = (e: React.FormEvent) => {
    e.preventDefault();
    createJobVacancy({
      department_id: tenantDepartments[0]?.id ?? '',
      position_id: tenantPositions[0]?.id ?? '',
      branch_id: tenantBranches[0]?.id ?? '',
      requisition_code: vacCode,
      title: vacTitle,
      employment_type: 'PERMANENT',
      openings_count: 1,
      min_budget_salary: vacBudget,
      max_budget_salary: vacBudget,
      currency_code: 'TZS',
      closing_date: '2026-12-31',
      status: 'OPEN',
      description: 'Approved requisition vacancy',
    });
    setIsVacancyOpen(false);
    setVacTitle('');
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    submitExpenseClaim({
      employee_id: tenantEmployees[0]?.id ?? '',
      category: expCategory,
      title: expTitle,
      expense_date: new Date().toISOString().slice(0, 10),
      amount: expAmount,
      currency_code: 'TZS',
      accounting_classification: expClass,
    });
    setIsExpenseOpen(false);
    setExpTitle('');
  };

  const handleUploadDoc = (e: React.FormEvent) => {
    e.preventDefault();
    uploadEmployeeDocument({
      employee_id: docEmpId,
      document_category: docCategory,
      title: docTitle,
      file_name: `${docTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
      mime_type: 'application/pdf',
      file_size_bytes: 245000,
      storage_object_path: `private-employee-documents/${docEmpId}/${Date.now()}.pdf`,
      is_employee_visible: true,
    });
    setIsDocOpen(false);
    setDocTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Module Switcher */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Talent, Performance, Recruitment, Benefits, Expenses & Private Documents
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Integrated enterprise HR operations across employee lifecycle, training, benefits, and private document vaults.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'performance', label: 'Performance & Training', icon: Target },
              { id: 'recruitment', label: 'Recruitment & Onboarding', icon: UserCheck },
              { id: 'benefits', label: 'Benefits & Insurance', icon: HeartHandshake },
              { id: 'expenses', label: 'Expense Claims', icon: Receipt },
              { id: 'documents', label: 'Private HR Documents', icon: FolderLock },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                  section === item.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: PERFORMANCE & TRAINING (Modules 10 & 14) */}
      {section === 'performance' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Employee KPIs, Goals & Appraisal Scores ({tenantGoals.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Active Cycle: {db.performanceCycles[0]?.name ?? 'FY 2026 Appraisal'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsGoalOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Assign Employee KPI Goal
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenantGoals.map((g) => {
                const emp = tenantEmployees.find((e) => e.id === g.employee_id);
                return (
                  <div key={g.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                    <div className="flex items-center justify-between">
                      <Badge variant="teal">Weight: {g.weight_percentage}%</Badge>
                      <Badge variant={g.status === 'ACHIEVED' ? 'success' : 'info'}>{g.status}</Badge>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-2">{g.kpi_title}</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Employee: <strong>{emp?.full_name}</strong> • Target: {g.target_metric}
                    </p>
                    <p className="text-xs text-teal-700 mt-1">Achievement: {g.actual_achievement}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Training Courses (Module 14) */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Corporate Training Courses & Certifications ({tenantTrainingCourses.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenantTrainingCourses.map((course) => (
                <div key={course.id} className="p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <Badge variant="info">{course.code}</Badge>
                    <Badge variant="success">{course.status}</Badge>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-2">{course.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">Provider: {course.provider}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      {formatDate(course.start_date)} → {formatDate(course.end_date)}
                    </span>
                    <span className="font-semibold">
                      Cost: {formatCurrency(course.cost_per_participant, course.currency_code, false)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: RECRUITMENT & ONBOARDING (Module 11) */}
      {section === 'recruitment' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Open Job Vacancies & Applicant Pipeline ({tenantVacancies.length})
              </h2>
              {hasPermission('recruitment.manage') && (
                <button
                  type="button"
                  onClick={() => setIsVacancyOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Post Job Vacancy
                </button>
              )}
            </div>

            <div className="space-y-4">
              {tenantApplicants.map((app) => {
                const vac = tenantVacancies.find((v) => v.id === app.vacancy_id);
                return (
                  <div
                    key={app.id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{app.full_name}</span>
                        <Badge variant="teal">{app.stage}</Badge>
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        Vacancy: <strong>{vac?.title ?? 'Engineer'}</strong> • Experience: {app.years_experience} yrs • Expected: {formatCurrency(app.expected_salary, 'TZS', false)}
                      </p>
                      <p className="text-slate-500 mt-0.5">{app.interviewer_notes}</p>
                    </div>
                    {hasPermission('recruitment.manage') && (
                      <div className="flex items-center gap-1.5">
                        {(['SCREENING', 'INTERVIEW', 'OFFERED', 'HIRED'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => advanceApplicantStage(app.id, st)}
                            className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                              app.stage === st
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Onboarding Checklists */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              New Employee Onboarding Checklists
            </h3>
            <div className="space-y-2">
              {db.onboardingTasks
                .filter((t) => t.tenant_id === tenantEmployees[0]?.tenant_id)
                .map((task) => {
                  const emp = tenantEmployees.find((e) => e.id === task.employee_id);
                  return (
                    <div
                      key={task.id}
                      onClick={() => toggleOnboardingTask(task.id)}
                      className="p-3 rounded-lg border border-slate-200 flex items-center justify-between cursor-pointer hover:bg-slate-50 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={task.is_completed}
                          onChange={() => {}}
                          className="rounded border-slate-300"
                        />
                        <div>
                          <p className={`font-semibold ${task.is_completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                            {task.task_title}
                          </p>
                          <p className="text-slate-500">
                            Employee: {emp?.full_name} • Due: {formatDate(task.due_date)}
                          </p>
                        </div>
                      </div>
                      <Badge variant={task.is_completed ? 'success' : 'warning'}>
                        {task.is_completed ? 'COMPLETED' : task.category}
                      </Badge>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: BENEFITS MANAGEMENT (Module 12) */}
      {section === 'benefits' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Corporate Medical, Group Life & Welfare Benefit Plans ({tenantBenefitPlans.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tenantBenefitPlans.map((plan) => {
              const enrolledCount = tenantEmployeeBenefits.filter((eb) => eb.benefit_plan_id === plan.id).length;
              return (
                <div key={plan.id} className="p-5 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <Badge variant="teal">{plan.benefit_category}</Badge>
                    <Badge variant="success">{enrolledCount} Enrolled Staff</Badge>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-2">{plan.name}</h3>
                  <p className="text-xs text-slate-600 mt-1">Provider: {plan.provider_name}</p>
                  <p className="text-xs text-slate-500 mt-1">{plan.eligibility_rules}</p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span>
                      Employer Share: <strong>{formatCurrency(plan.employer_monthly_cost, plan.currency_code, false)}/mo</strong>
                    </span>
                    <span>
                      Taxable Benefit: <strong>{plan.is_taxable_benefit ? 'Yes' : 'Exempt'}</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: EXPENSE MANAGEMENT (Module 13) */}
      {section === 'expenses' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Employee Expense Claims & Accounting Reimbursements ({tenantExpenses.length})
              </h2>
              <p className="text-xs text-slate-500">
                Strictly separated from taxable payroll earnings unless explicitly classified by finance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsExpenseOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Submit Expense Claim
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                  <th className="py-3 px-4">Claim No</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Category & Description</th>
                  <th className="py-3 px-4">Accounting Classification</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tenantExpenses.map((claim) => {
                  const emp = tenantEmployees.find((e) => e.id === claim.employee_id);
                  return (
                    <tr key={claim.id}>
                      <td className="py-3 px-4 font-mono font-semibold">{claim.claim_number}</td>
                      <td className="py-3 px-4 font-medium">{emp?.full_name ?? claim.employee_id}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{claim.title}</p>
                        <p className="text-slate-500">{claim.category} • {formatDate(claim.expense_date)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="info">{claim.accounting_classification}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {formatCurrency(claim.amount, claim.currency_code)}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={claim.status === 'REIMBURSED' ? 'success' : claim.status === 'APPROVED' ? 'teal' : 'warning'}>
                          {claim.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {claim.status === 'SUBMITTED' && hasPermission('expenses.manage') && (
                          <button
                            type="button"
                            onClick={() => decideExpenseClaim(claim.id, 'APPROVED')}
                            className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold"
                          >
                            Approve
                          </button>
                        )}
                        {claim.status === 'APPROVED' && hasPermission('expenses.manage') && (
                          <button
                            type="button"
                            onClick={() => decideExpenseClaim(claim.id, 'REIMBURSED', `AP-EFT-${Date.now().toString().slice(-5)}`)}
                            className="px-2.5 py-1 rounded bg-slate-900 text-white font-semibold"
                          >
                            Mark Reimbursed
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

      {/* SECTION 5: PRIVATE DOCUMENT MANAGEMENT (Module 15) */}
      {section === 'documents' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Private Employee Document Vault ({tenantDocuments.length})
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Stored in non-public bucket <code>private-employee-documents</code> with strict MIME-type (PDF/PNG/JPEG/DOCX) and 10MB file size validation. Never exposed via public URLs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsDocOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Upload Private Document
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                  <th className="py-3 px-4">Document Title</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Private Storage Path</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Access Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tenantDocuments.map((doc) => {
                  const emp = tenantEmployees.find((e) => e.id === doc.employee_id);
                  return (
                    <tr key={doc.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{doc.title}</td>
                      <td className="py-3 px-4">{emp?.full_name ?? doc.employee_id}</td>
                      <td className="py-3 px-4">
                        <Badge variant="info">{doc.document_category}</Badge>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {doc.storage_bucket}/{doc.storage_object_path}
                      </td>
                      <td className="py-3 px-4">{Math.round(doc.file_size_bytes / 1024)} KB</td>
                      <td className="py-3 px-4">
                        <Badge variant="teal">Signed Private Token Required</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal isOpen={isGoalOpen} onClose={() => setIsGoalOpen(false)} title="Assign Employee KPI Goal">
        <form onSubmit={handleAddGoal} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
            <select
              value={kpiEmpId}
              onChange={(e) => setKpiEmpId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {tenantEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">KPI Objective Title *</label>
            <input
              type="text"
              required
              value={kpiTitle}
              onChange={(e) => setKpiTitle(e.target.value)}
              placeholder="Zero Safety Incidents & 98% Quality Batch Yield"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Target Metric *</label>
            <input
              type="text"
              required
              value={kpiTarget}
              onChange={(e) => setKpiTarget(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setIsGoalOpen(false)} className="px-4 py-2 rounded-lg border">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Save KPI
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isVacancyOpen} onClose={() => setIsVacancyOpen(false)} title="Publish Job Vacancy">
        <form onSubmit={handleAddVacancy} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Vacancy Title *</label>
            <input
              type="text"
              required
              value={vacTitle}
              onChange={(e) => setVacTitle(e.target.value)}
              placeholder="Cost & Management Accountant (CPA-T)"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Requisition Code *</label>
              <input
                type="text"
                required
                value={vacCode}
                onChange={(e) => setVacCode(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Budgeted Monthly Salary (TZS) *</label>
              <input
                type="number"
                required
                value={vacBudget}
                onChange={(e) => setVacBudget(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setIsVacancyOpen(false)} className="px-4 py-2 rounded-lg border">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Publish Vacancy
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isExpenseOpen} onClose={() => setIsExpenseOpen(false)} title="Submit Expense Claim">
        <form onSubmit={handleAddExpense} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Expense Description *</label>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Arusha Field Audit Transport & Per Diem Receipt"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as 'TRAVEL' | 'CLIENT_MEETING' | 'OFFICE_SUPPLIES')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="TRAVEL">TRAVEL</option>
                <option value="CLIENT_MEETING">CLIENT_MEETING</option>
                <option value="OFFICE_SUPPLIES">OFFICE_SUPPLIES</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (TZS) *</label>
              <input
                type="number"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Explicit Accounting Classification (Prevents Automatic Payroll Mixing) *
            </label>
            <select
              value={expClass}
              onChange={(e) => setExpClass(e.target.value as 'DIRECT_AP_REIMBURSEMENT' | 'PETTY_CASH')}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="DIRECT_AP_REIMBURSEMENT">DIRECT_AP_REIMBURSEMENT (Accounts Payable EFT)</option>
              <option value="PETTY_CASH">PETTY_CASH (Treasury Imprest)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setIsExpenseOpen(false)} className="px-4 py-2 rounded-lg border">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Submit Claim
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isDocOpen} onClose={() => setIsDocOpen(false)} title="Upload Private Employee Document">
        <form onSubmit={handleUploadDoc} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
            <select
              value={docEmpId}
              onChange={(e) => setDocEmpId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {tenantEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Document Title *</label>
            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="BSc Food Engineering Degree Certificate"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Category *</label>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as 'IDENTIFICATION' | 'CERTIFICATE' | 'EMPLOYMENT_LETTER')}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="CERTIFICATE">CERTIFICATE</option>
              <option value="IDENTIFICATION">IDENTIFICATION</option>
              <option value="EMPLOYMENT_LETTER">EMPLOYMENT_LETTER</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setIsDocOpen(false)} className="px-4 py-2 rounded-lg border">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Encrypt & Store in Private Bucket
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
