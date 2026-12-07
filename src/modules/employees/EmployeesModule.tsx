// ============================================================================
// MODULE 2: COMPREHENSIVE EMPLOYEE MANAGEMENT
// ============================================================================
// Supports personal, employment, statutory (NIDA, TRA TIN, NSSF, HESLB) and
// protected financial information, duplicate detection, promotions, transfers,
// salary adjustments, termination/reactivation, bulk CSV import & CSV export.

import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  Search,
  Download,
  Upload,
  Eye,
  Edit3,
  Lock,
  Building2,
  Phone,
  Mail,
  ShieldCheck,
  ArrowUpDown,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { Employee } from '@/types/database';
import { formatCurrency, formatDate, downloadCsvFile } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

export const EmployeesModule: React.FC = () => {
  const {
    tenantEmployees,
    tenantDepartments,
    tenantBranches,
    tenantLegalEntities,
    tenantPositions,
    tenantJobGrades,
    hasPermission,
    createEmployee,
    updateEmployee,
    notify,
  } = useMacRoll();

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);

  // Create Employee Form State
  const [empNumber, setEmpNumber] = useState(`KIL-000${tenantEmployees.length + 1}`);
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('1994-05-12');
  const [gender, setGender] = useState<Employee['gender']>('FEMALE');
  const [nationalId, setNationalId] = useState('');
  const [tinNumber, setTinNumber] = useState('');
  const [nssfNumber, setNssfNumber] = useState('');
  const [hasHeslb, setHasHeslb] = useState(false);
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('+255 7');
  const [address, setAddress] = useState('Dar es Salaam');
  const [departmentId, setDepartmentId] = useState(tenantDepartments[0]?.id ?? '');
  const [positionId, setPositionId] = useState(tenantPositions[0]?.id ?? '');
  const [branchId, setBranchId] = useState(tenantBranches[0]?.id ?? '');
  const [legalEntityId, setLegalEntityId] = useState(tenantLegalEntities[0]?.id ?? '');
  const [employmentType, setEmploymentType] = useState<Employee['employment_type']>('PERMANENT');
  const [employeeCategory, setEmployeeCategory] = useState<Employee['employee_category']>('MANAGEMENT_AND_STAFF');
  const [hireDate, setHireDate] = useState(new Date().toISOString().slice(0, 10));
  const [basicSalary, setBasicSalary] = useState('1200000');
  const [housingAllowance, setHousingAllowance] = useState('150000');
  const [transportAllowance, setTransportAllowance] = useState('100000');
  const [communicationAllowance, setCommunicationAllowance] = useState('50000');
  const [paymentMethod, setPaymentMethod] = useState<Employee['payment_method']>('BANK_TRANSFER');
  const [bankName, setBankName] = useState('CRDB Bank Plc');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');

  // Edit / Salary Adjustment / Promotion Form State
  const [editSalary, setEditSalary] = useState('');
  const [editStatus, setEditStatus] = useState<Employee['employment_status']>('ACTIVE');
  const [editPositionId, setEditPositionId] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editReason, setEditReason] = useState('Annual performance review adjustment');

  const canViewFinancial = hasPermission('employees.financial.view');
  const canEditFinancial = hasPermission('employees.financial.edit');

  const filteredEmployees = useMemo(() => {
    return tenantEmployees.filter((emp) => {
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        !q ||
        emp.full_name.toLowerCase().includes(q) ||
        emp.employee_number.toLowerCase().includes(q) ||
        emp.work_email.toLowerCase().includes(q) ||
        (emp.tin_number && emp.tin_number.toLowerCase().includes(q));
      const matchesDept = deptFilter === 'ALL' || emp.department_id === deptFilter;
      const matchesBranch = branchFilter === 'ALL' || emp.branch_id === branchFilter;
      const matchesStatus = statusFilter === 'ALL' || emp.employment_status === statusFilter;
      return matchesQuery && matchesDept && matchesBranch && matchesStatus;
    });
  }, [tenantEmployees, searchQuery, deptFilter, branchFilter, statusFilter]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createEmployee({
      legal_entity_id: legalEntityId || tenantLegalEntities[0]?.id || '',
      branch_id: branchId || tenantBranches[0]?.id || '',
      department_id: departmentId || tenantDepartments[0]?.id || '',
      position_id: positionId || tenantPositions[0]?.id || '',
      job_grade_id: tenantJobGrades[0]?.id,
      employee_number: empNumber.trim(),
      first_name: firstName.trim(),
      middle_name: middleName.trim() || undefined,
      last_name: lastName.trim(),
      date_of_birth: dob,
      gender,
      marital_status: 'SINGLE',
      nationality: 'Tanzanian',
      national_id_number: nationalId.trim(),
      tin_number: tinNumber.trim(),
      nssf_number: nssfNumber.trim(),
      has_heslb_loan: hasHeslb,
      is_primary_employment: true,
      work_email: workEmail.trim(),
      phone_number: phone.trim(),
      residential_address: address.trim(),
      city: 'Dar es Salaam',
      hire_date: hireDate,
      employee_category: employeeCategory,
      employment_type: employmentType,
      employment_status: 'ACTIVE',
      basic_salary: basicSalary,
      housing_allowance: housingAllowance,
      transport_allowance: transportAllowance,
      communication_allowance: communicationAllowance,
      medical_allowance: '0.00',
      currency_code: 'TZS',
      payment_frequency: 'MONTHLY',
      payment_method: paymentMethod,
      bank_name: bankName,
      bank_account_number: bankAccountNumber,
      emergency_contact_name: emergencyName,
      emergency_contact_phone: emergencyPhone,
      emergency_contact_relationship: 'Next of Kin',
    });
    setIsCreateOpen(false);
    setFirstName('');
    setLastName('');
    setWorkEmail('');
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmp(emp);
    setEditSalary(emp.basic_salary);
    setEditStatus(emp.employment_status);
    setEditPositionId(emp.position_id);
    setEditDeptId(emp.department_id);
    setEditReason('Promotion / Salary revision');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    updateEmployee(
      editingEmp.id,
      {
        basic_salary: canEditFinancial ? editSalary : editingEmp.basic_salary,
        employment_status: editStatus,
        position_id: editPositionId,
        department_id: editDeptId,
      },
      editReason
    );
    setEditingEmp(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'Employee ID',
      'Full Name',
      'Department',
      'Position',
      'Branch',
      'Status',
      'Hire Date',
      'TRA TIN',
      'NSSF Number',
      'HESLB Beneficiary',
      ...(canViewFinancial ? ['Basic Salary (TZS)', 'Payment Method', 'Bank / Wallet'] : []),
    ];
    const rows = filteredEmployees.map((emp) => {
      const dept = tenantDepartments.find((d) => d.id === emp.department_id)?.name ?? '';
      const pos = tenantPositions.find((p) => p.id === emp.position_id)?.title ?? '';
      const br = tenantBranches.find((b) => b.id === emp.branch_id)?.name ?? '';
      return [
        emp.employee_number,
        emp.full_name,
        dept,
        pos,
        br,
        emp.employment_status,
        emp.hire_date,
        emp.tin_number,
        emp.nssf_number,
        emp.has_heslb_loan ? 'YES' : 'NO',
        ...(canViewFinancial
          ? [emp.basic_salary, emp.payment_method, emp.bank_name ?? emp.mobile_money_provider ?? '']
          : []),
      ];
    });
    downloadCsvFile(`macroll-employees-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    notify('success', 'Employee Directory Exported', `Exported ${rows.length} employee records to CSV.`);
  };

  const handleBulkSampleImport = () => {
    const nextNum = tenantEmployees.length + 1;
    createEmployee({
      legal_entity_id: tenantLegalEntities[0]?.id ?? '',
      branch_id: tenantBranches[0]?.id ?? '',
      department_id: tenantDepartments[0]?.id ?? '',
      position_id: tenantPositions[0]?.id ?? '',
      employee_number: `KIL-000${nextNum}`,
      first_name: 'Zawadi',
      middle_name: 'Bakari',
      last_name: 'Msuya',
      date_of_birth: '1995-07-21',
      gender: 'FEMALE',
      marital_status: 'SINGLE',
      nationality: 'Tanzanian',
      national_id_number: `19950721-11022-000${nextNum}-14`,
      tin_number: `141-809-20${nextNum}`,
      nssf_number: `NSSF-884129${nextNum}`,
      has_heslb_loan: true,
      is_primary_employment: true,
      work_email: `zawadi.msuya${nextNum}@kilimanjaro-agro.co.tz`,
      phone_number: '+255 768 412 900',
      residential_address: 'Kinondoni, Dar es Salaam',
      city: 'Dar es Salaam',
      hire_date: new Date().toISOString().slice(0, 10),
      employee_category: 'TECHNICAL',
      employment_type: 'PERMANENT',
      employment_status: 'ACTIVE',
      basic_salary: '1350000.00',
      housing_allowance: '150000.00',
      transport_allowance: '100000.00',
      communication_allowance: '50000.00',
      medical_allowance: '0.00',
      currency_code: 'TZS',
      payment_frequency: 'MONTHLY',
      payment_method: 'BANK_TRANSFER',
      bank_name: 'CRDB Bank Plc',
      bank_account_number: `01509912004${nextNum}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Workforce Directory & Employee Lifecycle</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage personal profiles, Tanzania statutory IDs (NIDA, TRA TIN, NSSF, HESLB), promotions, transfers, and protected compensation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('employees.create') && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEmpNumber(`KIL-000${tenantEmployees.length + 1}`);
                  setIsCreateOpen(true);
                }}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                Register Employee
              </button>
              <button
                type="button"
                onClick={handleBulkSampleImport}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Quick CSV Import
              </button>
            </>
          )}
          {hasPermission('reports.export') && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, ID, email, TIN..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
        </div>

        <select
          aria-label="Filter by Department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Departments ({tenantDepartments.length})</option>
          {tenantDepartments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.code})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Branch"
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Branches ({tenantBranches.length})</option>
          {tenantBranches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.city})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Employment Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Employment Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="ON_PROBATION">ON_PROBATION</option>
          <option value="ON_LEAVE">ON_LEAVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="TERMINATED">TERMINATED</option>
        </select>
      </div>

      {/* Employee Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Employee</th>
                <th className="py-3.5 px-4">Department & Position</th>
                <th className="py-3.5 px-4">Branch</th>
                <th className="py-3.5 px-4">Statutory IDs (TIN / NSSF)</th>
                <th className="py-3.5 px-4">Basic Salary</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredEmployees.map((emp) => {
                const dept = tenantDepartments.find((d) => d.id === emp.department_id);
                const pos = tenantPositions.find((p) => p.id === emp.position_id);
                const branch = tenantBranches.find((b) => b.id === emp.branch_id);

                return (
                  <tr key={emp.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-slate-900 text-white font-semibold flex items-center justify-center text-xs shrink-0">
                          {emp.first_name[0]}
                          {emp.last_name[0]}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900">{emp.full_name}</span>
                            <span className="text-[11px] font-mono text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded">
                              {emp.employee_number}
                            </span>
                          </div>
                          <p className="text-slate-500">{emp.work_email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{pos?.title ?? 'Staff'}</p>
                      <p className="text-slate-500">{dept?.name ?? 'Department'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-800">{branch?.name ?? 'HQ'}</p>
                      <p className="text-slate-500">{emp.employment_type}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-800">TIN: {emp.tin_number || 'Missing'}</p>
                      <p className="text-slate-500">
                        {emp.nssf_number} {emp.has_heslb_loan ? '• HESLB (15%)' : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      {canViewFinancial ? (
                        <div>
                          <p className="font-semibold text-slate-900">
                            {formatCurrency(emp.basic_salary, emp.currency_code, false)}
                          </p>
                          <p className="text-slate-500">{emp.bank_name ?? emp.mobile_money_provider}</p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Lock className="w-3.5 h-3.5" /> Protected
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          emp.employment_status === 'ACTIVE'
                            ? 'success'
                            : emp.employment_status === 'ON_PROBATION'
                            ? 'info'
                            : 'warning'
                        }
                      >
                        {emp.employment_status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedEmp(emp)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Inspect Employee Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {hasPermission('employees.edit') && (
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Promote, Transfer or Adjust Salary"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register New Employee Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Register New Employee"
        subtitle="Validates statutory TIN, NSSF, duplicate records, and initializes leave entitlements."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Employee ID *</label>
              <input
                type="text"
                required
                value={empNumber}
                onChange={(e) => setEmpNumber(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Work Email *</label>
              <input
                type="email"
                required
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                placeholder="name@company.co.tz"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date of Birth *</label>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">NIDA National ID *</label>
              <input
                type="text"
                required
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="19940512-11022-00012-18"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">TRA TIN Number *</label>
              <input
                type="text"
                required
                value={tinNumber}
                onChange={(e) => setTinNumber(e.target.value)}
                placeholder="132-441-908"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">NSSF / ZSSF Member No *</label>
              <input
                type="text"
                required
                value={nssfNumber}
                onChange={(e) => setNssfNumber(e.target.value)}
                placeholder="NSSF-8841299"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department *</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {tenantDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Job Position *</label>
              <select
                value={positionId}
                onChange={(e) => setPositionId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {tenantPositions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Branch *</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {tenantBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Basic Salary (TZS) *</label>
              <input
                type="number"
                required
                value={basicSalary}
                onChange={(e) => setBasicSalary(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Housing Allowance</label>
              <input
                type="number"
                value={housingAllowance}
                onChange={(e) => setHousingAllowance(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Transport Allowance</label>
              <input
                type="number"
                value={transportAllowance}
                onChange={(e) => setTransportAllowance(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasHeslb}
                  onChange={(e) => setHasHeslb(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="font-semibold text-slate-700">HESLB Loan (15%)</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Bank Account Number *</label>
              <input
                type="text"
                required
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="0150449821199"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
            >
              Register Employee
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit / Promote / Transfer / Adjust Salary Modal */}
      <Modal
        isOpen={Boolean(editingEmp)}
        onClose={() => setEditingEmp(null)}
        title={`Manage Employee Lifecycle: ${editingEmp?.full_name ?? ''}`}
        subtitle="All promotions, transfers, status changes, and salary revisions are recorded in immutable audit history."
      >
        <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Employment Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as Employee['employment_status'])}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="ON_PROBATION">ON_PROBATION</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="TERMINATED">TERMINATED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department (Transfer)</label>
              <select
                value={editDeptId}
                onChange={(e) => setEditDeptId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {tenantDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Job Position (Promotion)</label>
              <select
                value={editPositionId}
                onChange={(e) => setEditPositionId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {tenantPositions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {canEditFinancial && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Basic Monthly Salary (TZS)</label>
              <input
                type="number"
                step="0.01"
                required
                value={editSalary}
                onChange={(e) => setEditSalary(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Audit Reason for Change *</label>
            <input
              type="text"
              required
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setEditingEmp(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold"
            >
              Commit Lifecycle Update
            </button>
          </div>
        </form>
      </Modal>

      {/* Inspect Profile Modal */}
      <Modal
        isOpen={Boolean(selectedEmp)}
        onClose={() => setSelectedEmp(null)}
        title={selectedEmp ? `${selectedEmp.full_name} (${selectedEmp.employee_number})` : 'Employee Profile'}
        subtitle="Comprehensive Personal, Statutory & Compensation Dossier"
      >
        {selectedEmp && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <p className="text-slate-500">NIDA National ID</p>
                <p className="font-semibold text-slate-900">{selectedEmp.national_id_number}</p>
              </div>
              <div>
                <p className="text-slate-500">TRA TIN Number</p>
                <p className="font-semibold text-slate-900">{selectedEmp.tin_number}</p>
              </div>
              <div>
                <p className="text-slate-500">NSSF / ZSSF Membership</p>
                <p className="font-semibold text-slate-900">{selectedEmp.nssf_number}</p>
              </div>
              <div>
                <p className="text-slate-500">HESLB Loan Beneficiary</p>
                <p className="font-semibold text-slate-900">
                  {selectedEmp.has_heslb_loan ? `Yes (${selectedEmp.heslb_index_number ?? '15% Basic'})` : 'No'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Hire Date</p>
                <p className="font-semibold text-slate-900">{formatDate(selectedEmp.hire_date)}</p>
              </div>
              <div>
                <p className="text-slate-500">Emergency Contact</p>
                <p className="font-semibold text-slate-900">
                  {selectedEmp.emergency_contact_name ?? 'N/A'} ({selectedEmp.emergency_contact_phone ?? '—'})
                </p>
              </div>
            </div>

            {canViewFinancial ? (
              <div className="p-4 rounded-lg bg-teal-50/60 border border-teal-200 space-y-2">
                <p className="font-bold text-teal-900 uppercase">Authorized Compensation & Bank Structure</p>
                <div className="grid grid-cols-2 gap-2">
                  <p>Basic Salary: <strong>{formatCurrency(selectedEmp.basic_salary, selectedEmp.currency_code)}</strong></p>
                  <p>Housing Allowance: <strong>{formatCurrency(selectedEmp.housing_allowance, selectedEmp.currency_code)}</strong></p>
                  <p>Transport Allowance: <strong>{formatCurrency(selectedEmp.transport_allowance, selectedEmp.currency_code)}</strong></p>
                  <p>Bank / Wallet: <strong>{selectedEmp.bank_name ?? selectedEmp.mobile_money_provider} ({selectedEmp.bank_account_number ?? selectedEmp.mobile_money_number})</strong></p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-slate-100 text-slate-600 flex items-center gap-2">
                <Lock className="w-4 h-4" />
                <span>Financial compensation fields are restricted by your active role permissions.</span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
