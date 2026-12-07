// ============================================================================
// MODULE 3 & MODULE 4: ORGANIZATION, BRANCHES, LEGAL ENTITIES & CONTRACTS
// ============================================================================
// Manages Departments, Job Positions, Job Grades, Reporting Hierarchy Chart,
// Multi-Branch & Multi-Legal-Entity structure (Mainland Tanzania & Zanzibar),
// and Employment Contracts with downloadable ELRA Cap 366 Contract Generator.

import React, { useState } from 'react';
import {
  Building2,
  GitBranch,
  Briefcase,
  FileText,
  Plus,
  Download,
  MapPin,
  Network,
  CheckCircle2,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

export const OrganizationModule: React.FC<{ initialTab?: 'departments' | 'branches' | 'positions' | 'contracts' }> = ({
  initialTab = 'departments',
}) => {
  const {
    db,
    activeCompany,
    tenantDepartments,
    tenantBranches,
    tenantLegalEntities,
    tenantPositions,
    tenantJobGrades,
    tenantEmployees,
    tenantContracts,
    hasPermission,
    createDepartment,
    createBranch,
    createPosition,
    createContract,
    notify,
  } = useMacRoll();

  const [activeTab, setActiveTab] = useState<'departments' | 'branches' | 'positions' | 'contracts'>(initialTab);
  const [isDeptOpen, setIsDeptOpen] = useState(false);
  const [isBranchOpen, setIsBranchOpen] = useState(false);
  const [isPosOpen, setIsPosOpen] = useState(false);
  const [isContractOpen, setIsContractOpen] = useState(false);
  const [previewContractText, setPreviewContractText] = useState<string | null>(null);

  // Dept Form
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [costCenter, setCostCenter] = useState('CC-500');
  const [deptDesc, setDeptDesc] = useState('');

  // Branch Form
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchCity, setBranchCity] = useState('Mwanza');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchLegalEntityId, setBranchLegalEntityId] = useState(tenantLegalEntities[0]?.id ?? '');
  const [branchJurisdictionId, setBranchJurisdictionId] = useState('jur-tz-mainland');

  // Position Form
  const [posTitle, setPosTitle] = useState('');
  const [posCode, setPosCode] = useState('');
  const [posDeptId, setPosDeptId] = useState(tenantDepartments[0]?.id ?? '');
  const [posGradeId, setPosGradeId] = useState(tenantJobGrades[0]?.id ?? '');
  const [posHeadcount, setPosHeadcount] = useState('2');

  // Contract Form
  const [contractEmpId, setContractEmpId] = useState(tenantEmployees[0]?.id ?? '');
  const [contractType, setContractType] = useState<'PERMANENT' | 'FIXED_TERM'>('PERMANENT');
  const [contractStart, setContractStart] = useState(new Date().toISOString().slice(0, 10));
  const [contractEnd, setContractEnd] = useState('2027-12-31');
  const [contractSalary, setContractSalary] = useState('1500000');

  const handleCreateDept = (e: React.FormEvent) => {
    e.preventDefault();
    createDepartment({
      name: deptName,
      code: deptCode.toUpperCase(),
      cost_center_code: costCenter,
      description: deptDesc,
      branch_id: tenantBranches[0]?.id,
    });
    setIsDeptOpen(false);
    setDeptName('');
    setDeptCode('');
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    createBranch({
      name: branchName,
      code: branchCode.toUpperCase(),
      region: branchCity,
      city: branchCity,
      address: branchAddress,
      phone: activeCompany?.official_phone ?? '+255 754 000 000',
      email: activeCompany?.official_email ?? 'branch@company.co.tz',
      legal_entity_id: branchLegalEntityId || tenantLegalEntities[0]?.id || '',
      jurisdiction_id: branchJurisdictionId,
      is_headquarters: false,
    });
    setIsBranchOpen(false);
    setBranchName('');
    setBranchCode('');
  };

  const handleCreatePos = (e: React.FormEvent) => {
    e.preventDefault();
    createPosition({
      title: posTitle,
      code: posCode.toUpperCase(),
      department_id: posDeptId || tenantDepartments[0]?.id || '',
      job_grade_id: posGradeId || tenantJobGrades[0]?.id,
      approved_headcount: Number(posHeadcount) || 1,
      is_exempt_from_overtime: false,
      responsibilities: 'Departmental operational execution and reporting',
    });
    setIsPosOpen(false);
    setPosTitle('');
    setPosCode('');
  };

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    createContract({
      employee_id: contractEmpId,
      contract_number: `CNT-${Date.now().toString().slice(-6)}`,
      contract_type: contractType,
      start_date: contractStart,
      end_date: contractType === 'FIXED_TERM' ? contractEnd : undefined,
      probation_months: 3,
      notice_period_days: 30,
      contracted_basic_salary: contractSalary,
      currency_code: 'TZS',
      working_hours_per_week: '40.00',
      status: 'ACTIVE',
      signed_at: new Date().toISOString(),
    });
    setIsContractOpen(false);
  };

  const generateDownloadableContract = (contractId: string) => {
    const cnt = tenantContracts.find((c) => c.id === contractId);
    if (!cnt) return;
    const emp = tenantEmployees.find((e) => e.id === cnt.employee_id);
    const pos = tenantPositions.find((p) => p.id === emp?.position_id);
    const branch = tenantBranches.find((b) => b.id === emp?.branch_id);
    const tpl = db.contractTemplates[0];

    const populated = (tpl?.body_template ?? '')
      .replace('{{company_name}}', activeCompany?.legal_name ?? 'Company')
      .replace('{{employee_name}}', emp?.full_name ?? 'Employee')
      .replace('{{employee_number}}', emp?.employee_number ?? '')
      .replace('{{national_id}}', emp?.national_id_number ?? '')
      .replace('{{position_title}}', pos?.title ?? 'Staff')
      .replace('{{branch_name}}', branch?.name ?? 'Headquarters')
      .replace('{{start_date}}', cnt.start_date)
      .replace('{{end_date}}', cnt.end_date ?? 'Indefinite')
      .replace('{{probation_months}}', String(cnt.probation_months))
      .replace('{{currency}}', cnt.currency_code)
      .replace('{{basic_salary}}', formatCurrency(cnt.contracted_basic_salary, cnt.currency_code))
      .replace('{{notice_days}}', String(cnt.notice_period_days));

    setPreviewContractText(populated);

    const blob = new Blob([populated], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cnt.contract_number}-${emp?.employee_number ?? 'contract'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'Contract Document Generated', `Downloaded ${cnt.contract_number} from approved template.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Organization Structure, Multi-Entity Branches & Contracts
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure departments, reporting hierarchy, job grades, Mainland & Zanzibar legal entities, and ELRA employment contracts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'departments', label: 'Departments & Org Chart', icon: Network },
                { id: 'branches', label: 'Branches & Legal Entities', icon: Building2 },
                { id: 'positions', label: 'Positions & Job Grades', icon: Briefcase },
                { id: 'contracts', label: 'Employment Contracts', icon: FileText },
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
      </div>

      {/* TAB 1: DEPARTMENTS & ORG CHART */}
      {activeTab === 'departments' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Active Departments & Cost Centers ({tenantDepartments.length})
            </h2>
            {hasPermission('organization.manage') && (
              <button
                type="button"
                onClick={() => setIsDeptOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Department
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tenantDepartments.map((dept) => {
              const manager = tenantEmployees.find((e) => e.id === dept.manager_employee_id);
              const staffCount = tenantEmployees.filter((e) => e.department_id === dept.id).length;
              return (
                <div key={dept.id} className="bg-white rounded-xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between">
                    <Badge variant="teal">{dept.code}</Badge>
                    <span className="text-xs font-mono text-slate-500">Cost Center: {dept.cost_center_code}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-2">{dept.name}</h3>
                  <p className="text-xs text-slate-600 mt-1">{dept.description}</p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Head: <strong className="text-slate-800">{manager?.full_name ?? 'Assigned Lead'}</strong>
                    </span>
                    <Badge variant="info">{staffCount} Employees</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: BRANCHES & LEGAL ENTITIES */}
      {activeTab === 'branches' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Registered Legal Entities ({tenantLegalEntities.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Supports multi-entity organizations operating across Mainland Tanzania (TRA/NSSF) and Zanzibar (ZRB/ZSSF).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenantLegalEntities.map((le) => {
                const jur = db.jurisdictions.find((j) => j.id === le.jurisdiction_id);
                return (
                  <div key={le.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between">
                      <Badge variant={le.is_primary ? 'teal' : 'info'}>
                        {le.is_primary ? 'PRIMARY LEGAL ENTITY' : 'SUBSIDIARY ENTITY'}
                      </Badge>
                      <span className="text-xs font-mono font-semibold text-slate-700">{le.code}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-2">{le.name}</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Jurisdiction: <strong>{jur?.name ?? le.jurisdiction_id}</strong> ({jur?.tax_authority_name})
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <span>TIN: <strong>{le.tin_number}</strong></span>
                      <span>Pension Reg: <strong>{le.nssf_number}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Operating Branches ({tenantBranches.length})
              </h2>
              {hasPermission('organization.manage') && (
                <button
                  type="button"
                  onClick={() => setIsBranchOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Branch
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tenantBranches.map((br) => {
                const jur = db.jurisdictions.find((j) => j.id === br.jurisdiction_id);
                return (
                  <div key={br.id} className="p-4 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <Badge variant={br.is_headquarters ? 'teal' : 'neutral'}>{br.code}</Badge>
                      <span className="text-xs text-slate-500">{br.city}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-2">{br.name}</h3>
                    <p className="text-xs text-slate-500 mt-1">{br.address}</p>
                    <p className="text-xs text-teal-700 font-medium mt-2">
                      Tax Regime: {jur?.name ?? 'Mainland Tanzania'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: POSITIONS & JOB GRADES */}
      {activeTab === 'positions' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Approved Job Positions ({tenantPositions.length})
              </h2>
              {hasPermission('organization.manage') && (
                <button
                  type="button"
                  onClick={() => setIsPosOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Create Position
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Position Title</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Job Grade Band</th>
                    <th className="py-3 px-4">Approved Headcount</th>
                    <th className="py-3 px-4">Overtime Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantPositions.map((pos) => {
                    const dept = tenantDepartments.find((d) => d.id === pos.department_id);
                    const grade = tenantJobGrades.find((g) => g.id === pos.job_grade_id);
                    return (
                      <tr key={pos.id}>
                        <td className="py-3 px-4 font-mono font-semibold">{pos.code}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{pos.title}</td>
                        <td className="py-3 px-4">{dept?.name ?? '—'}</td>
                        <td className="py-3 px-4">
                          {grade
                            ? `${grade.code} (${formatCurrency(grade.min_salary, grade.currency_code, false)} - ${formatCurrency(grade.max_salary, grade.currency_code, false)})`
                            : 'Standard'}
                        </td>
                        <td className="py-3 px-4">{pos.approved_headcount}</td>
                        <td className="py-3 px-4">
                          <Badge variant={pos.is_exempt_from_overtime ? 'neutral' : 'success'}>
                            {pos.is_exempt_from_overtime ? 'Exempt (Executive)' : 'Overtime Eligible (1.5x/2.0x)'}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EMPLOYMENT CONTRACTS & TEMPLATE GENERATOR */}
      {activeTab === 'contracts' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Employment Contracts & ELRA Template Generator
                </h2>
                <p className="text-xs text-slate-500">
                  Generate and download bilingual employment agreements compliant with the Tanzania Employment and Labour Relations Act [Cap 366].
                </p>
              </div>
              {hasPermission('contracts.manage') && (
                <button
                  type="button"
                  onClick={() => setIsContractOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Issue New Contract
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-3 px-4">Contract No</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Start / End Date</th>
                    <th className="py-3 px-4">Contracted Basic Salary</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Document</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantContracts.map((cnt) => {
                    const emp = tenantEmployees.find((e) => e.id === cnt.employee_id);
                    return (
                      <tr key={cnt.id}>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">{cnt.contract_number}</td>
                        <td className="py-3 px-4 font-medium">{emp?.full_name ?? cnt.employee_id}</td>
                        <td className="py-3 px-4">{cnt.contract_type}</td>
                        <td className="py-3 px-4">
                          {formatDate(cnt.start_date)} → {cnt.end_date ? formatDate(cnt.end_date) : 'Permanent'}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          {formatCurrency(cnt.contracted_basic_salary, cnt.currency_code, false)}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={cnt.status === 'ACTIVE' ? 'success' : 'warning'}>{cnt.status}</Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => generateDownloadableContract(cnt.id)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Generate & Download Contract
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {previewContractText && (
              <div className="mt-6 p-4 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs whitespace-pre-wrap">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-700">
                  <span className="text-teal-400 font-bold">GENERATED CONTRACT DOCUMENT PREVIEW</span>
                  <button
                    type="button"
                    onClick={() => setPreviewContractText(null)}
                    className="text-slate-400 hover:text-white"
                  >
                    Close Preview
                  </button>
                </div>
                {previewContractText}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Department Modal */}
      <Modal isOpen={isDeptOpen} onClose={() => setIsDeptOpen(false)} title="Create Department">
        <form onSubmit={handleCreateDept} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Department Name *</label>
            <input
              type="text"
              required
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="Supply Chain & Logistics"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department Code *</label>
              <input
                type="text"
                required
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                placeholder="LOG"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Cost Center Code *</label>
              <input
                type="text"
                required
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={deptDesc}
              onChange={(e) => setDeptDesc(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsDeptOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Save Department
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Branch Modal */}
      <Modal isOpen={isBranchOpen} onClose={() => setIsBranchOpen(false)} title="Create Operating Branch">
        <form onSubmit={handleCreateBranch} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Branch Name *</label>
            <input
              type="text"
              required
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="Mwanza Lake Zone Distribution Hub"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Branch Code *</label>
              <input
                type="text"
                required
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                placeholder="MWZ-HUB"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City / Region *</label>
              <input
                type="text"
                required
                value={branchCity}
                onChange={(e) => setBranchCity(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Statutory Tax Jurisdiction *</label>
            <select
              value={branchJurisdictionId}
              onChange={(e) => setBranchJurisdictionId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="jur-tz-mainland">Mainland Tanzania (TRA / NSSF 10% / SDL 3.5%)</option>
              <option value="jur-tz-zanzibar">Zanzibar (TRA & ZRB / ZSSF 7% & 14% / SDL 3.5%)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Physical Address</label>
            <input
              type="text"
              required
              value={branchAddress}
              onChange={(e) => setBranchAddress(e.target.value)}
              placeholder="Nyakato Industrial Area, Mwanza"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsBranchOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Create Branch
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Position Modal */}
      <Modal isOpen={isPosOpen} onClose={() => setIsPosOpen(false)} title="Create Job Position">
        <form onSubmit={handleCreatePos} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Position Title *</label>
            <input
              type="text"
              required
              value={posTitle}
              onChange={(e) => setPosTitle(e.target.value)}
              placeholder="Senior Quality Assurance Chemist"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Position Code *</label>
              <input
                type="text"
                required
                value={posCode}
                onChange={(e) => setPosCode(e.target.value)}
                placeholder="POS-QAC"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Approved Headcount *</label>
              <input
                type="number"
                required
                value={posHeadcount}
                onChange={(e) => setPosHeadcount(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsPosOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Create Position
            </button>
          </div>
        </form>
      </Modal>

      {/* Issue Contract Modal */}
      <Modal isOpen={isContractOpen} onClose={() => setIsContractOpen(false)} title="Issue Employment Contract">
        <form onSubmit={handleCreateContract} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Select Employee *</label>
            <select
              value={contractEmpId}
              onChange={(e) => setContractEmpId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {tenantEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_number})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contract Type *</label>
              <select
                value={contractType}
                onChange={(e) => setContractType(e.target.value as 'PERMANENT' | 'FIXED_TERM')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="PERMANENT">PERMANENT</option>
                <option value="FIXED_TERM">FIXED_TERM</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contracted Basic Salary (TZS) *</label>
              <input
                type="number"
                required
                value={contractSalary}
                onChange={(e) => setContractSalary(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={contractStart}
                onChange={(e) => setContractStart(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            {contractType === 'FIXED_TERM' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
                <input
                  type="date"
                  required
                  value={contractEnd}
                  onChange={(e) => setContractEnd(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsContractOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Issue Contract
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
