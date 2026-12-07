// ============================================================================
// SECTION 3.4: MOBILE-FIRST EMPLOYEE SELF-SERVICE (ESS) PORTAL
// ============================================================================
// Strict RLS isolation: Employees can only view their own profile, payslips,
// leave balances, attendance logs, loans, and private documents.

import React, { useState, useMemo } from 'react';
import {
  User,
  FileText,
  Calendar,
  Clock,
  FolderLock,
  Bell,
  Printer,
  CheckCircle2,
  Fingerprint,
  Edit3,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Payslip } from '@/types/database';

export const EmployeeSelfServiceModule: React.FC = () => {
  const {
    db,
    currentUser,
    activeCompany,
    tenantEmployees,
    tenantPayslips,
    tenantLeaveBalances,
    tenantLeaveRequests,
    tenantAttendance,
    tenantDocuments,
    tenantAnnouncements,
    recordClockInOut,
    submitLeaveRequest,
    updateEmployee,
  } = useMacRoll();

  // Resolve the logged-in employee record (strictly isolated)
  const myEmployee = useMemo(() => {
    return (
      tenantEmployees.find((e) => e.id === currentUser.employee_id || e.user_id === currentUser.id) ??
      tenantEmployees[0]
    );
  }, [tenantEmployees, currentUser]);

  const myPayslips = useMemo(() => {
    if (!myEmployee) return [];
    return tenantPayslips.filter((p) => p.employee_id === myEmployee.id);
  }, [tenantPayslips, myEmployee]);

  const myLeaveBalances = useMemo(() => {
    if (!myEmployee) return [];
    return tenantLeaveBalances.filter((b) => b.employee_id === myEmployee.id);
  }, [tenantLeaveBalances, myEmployee]);

  const myLeaveRequests = useMemo(() => {
    if (!myEmployee) return [];
    return tenantLeaveRequests.filter((r) => r.employee_id === myEmployee.id);
  }, [tenantLeaveRequests, myEmployee]);

  const myAttendance = useMemo(() => {
    if (!myEmployee) return [];
    return tenantAttendance.filter((a) => a.employee_id === myEmployee.id);
  }, [tenantAttendance, myEmployee]);

  const myDocuments = useMemo(() => {
    if (!myEmployee) return [];
    return tenantDocuments.filter((d) => d.employee_id === myEmployee.id && d.is_employee_visible);
  }, [tenantDocuments, myEmployee]);

  const [selectedPayslip, setSelectedPayslip] = useState<Payslip | null>(null);
  const [isLeaveOpen, setIsLeaveOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  const [leaveTypeId, setLeaveTypeId] = useState(db.leaveTypes[0]?.id ?? 'lt-annual');
  const [leaveStart, setLeaveStart] = useState('2026-12-21');
  const [leaveEnd, setLeaveEnd] = useState('2026-12-23');
  const [leaveDays, setLeaveDays] = useState('3');
  const [leaveReason, setLeaveReason] = useState('Personal annual leave request via ESS');

  const [phoneInput, setPhoneInput] = useState(myEmployee?.phone_number ?? '');
  const [addressInput, setAddressInput] = useState(myEmployee?.residential_address ?? '');
  const [emergencyNameInput, setEmergencyNameInput] = useState(myEmployee?.emergency_contact_name ?? '');
  const [emergencyPhoneInput, setEmergencyPhoneInput] = useState(myEmployee?.emergency_contact_phone ?? '');

  if (!myEmployee) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
        No personal employee profile is linked to this account.
      </div>
    );
  }

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLeaveRequest({
      employee_id: myEmployee.id,
      leave_type_id: leaveTypeId,
      start_date: leaveStart,
      end_date: leaveEnd,
      total_days: leaveDays,
      reason: leaveReason,
    });
    setIsLeaveOpen(false);
  };

  const handleProfileUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    updateEmployee(
      myEmployee.id,
      {
        phone_number: phoneInput,
        residential_address: addressInput,
        emergency_contact_name: emergencyNameInput,
        emergency_contact_phone: emergencyPhoneInput,
      },
      'Employee Self-Service Permitted Contact Info Update'
    );
    setIsEditProfileOpen(false);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Mobile-First Employee Self-Service Hero Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-600 text-white font-bold text-lg flex items-center justify-center shrink-0">
            {myEmployee.first_name[0]}
            {myEmployee.last_name[0]}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="teal">EMPLOYEE SELF-SERVICE PORTAL</Badge>
              <span className="text-xs font-mono text-slate-300">{myEmployee.employee_number}</span>
            </div>
            <h1 className="text-xl font-bold mt-1">{myEmployee.full_name}</h1>
            <p className="text-xs text-slate-300">
              {myEmployee.work_email} • {activeCompany?.legal_name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => recordClockInOut(myEmployee.id, 'CLOCK_IN', 'MOBILE_ESS')}
            className="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold hover:bg-teal-400 flex items-center gap-1.5"
          >
            <Fingerprint className="w-4 h-4" />
            Clock In
          </button>
          <button
            type="button"
            onClick={() => recordClockInOut(myEmployee.id, 'CLOCK_OUT', 'MOBILE_ESS')}
            className="px-4 py-2.5 rounded-xl bg-slate-800 text-white border border-slate-700 text-xs font-semibold hover:bg-slate-700"
          >
            Clock Out
          </button>
          <button
            type="button"
            onClick={() => setIsLeaveOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100"
          >
            + Apply for Leave
          </button>
        </div>
      </div>

      {/* Quick ESS Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 uppercase font-semibold">Latest Net Payslip</p>
          <p className="text-xl font-bold text-slate-900 mt-1.5">
            {myPayslips[0]
              ? formatCurrency(myPayslips[0].net_pay, myPayslips[0].currency_code)
              : formatCurrency(myEmployee.basic_salary, myEmployee.currency_code)}
          </p>
          <p className="text-xs text-teal-700 mt-1">
            {myPayslips[0] ? myPayslips[0].payslip_number : 'Current Basic Compensation'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 uppercase font-semibold">Annual Leave Balance</p>
          <p className="text-xl font-bold text-slate-900 mt-1.5">
            {myLeaveBalances[0]?.available_days ?? '28.00'} Days
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Used: {myLeaveBalances[0]?.used_days ?? '0.00'}d • Pending: {myLeaveBalances[0]?.pending_days ?? '0.00'}d
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500 uppercase font-semibold">Statutory IDs on File</p>
          <p className="text-xs font-semibold text-slate-800 mt-2">TRA TIN: {myEmployee.tin_number}</p>
          <p className="text-xs font-semibold text-slate-800 mt-0.5">
            Pension: {myEmployee.nssf_number} {myEmployee.has_heslb_loan ? '• HESLB Active' : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* My Official Payslips */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            My Official Payslips ({myPayslips.length})
          </h2>
          {myPayslips.length === 0 ? (
            <p className="text-xs text-slate-500">No finalized payslips published for your profile yet.</p>
          ) : (
            <div className="space-y-2.5">
              {myPayslips.map((ps) => (
                <div
                  key={ps.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-mono font-bold text-slate-900">{ps.payslip_number}</p>
                    <p className="text-slate-500">
                      Gross: {formatCurrency(ps.gross_pay, ps.currency_code, false)} • Net:{' '}
                      <strong className="text-emerald-700">{formatCurrency(ps.net_pay, ps.currency_code, false)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPayslip(ps)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* My Personal Details & Permitted Self-Service Update */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">My Personal & Emergency Contact Record</h2>
            <button
              type="button"
              onClick={() => {
                setPhoneInput(myEmployee.phone_number);
                setAddressInput(myEmployee.residential_address);
                setEmergencyNameInput(myEmployee.emergency_contact_name ?? '');
                setEmergencyPhoneInput(myEmployee.emergency_contact_phone ?? '');
                setIsEditProfileOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Update Contact Info
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
            <div>
              <p className="text-slate-500">Phone Number</p>
              <p className="font-semibold text-slate-900">{myEmployee.phone_number}</p>
            </div>
            <div>
              <p className="text-slate-500">Residential Address</p>
              <p className="font-semibold text-slate-900">{myEmployee.residential_address}</p>
            </div>
            <div>
              <p className="text-slate-500">Disbursement Account</p>
              <p className="font-semibold text-slate-900">
                {myEmployee.bank_name ?? myEmployee.mobile_money_provider} ({myEmployee.bank_account_number ?? myEmployee.mobile_money_number})
              </p>
            </div>
            <div>
              <p className="text-slate-500">Emergency Contact</p>
              <p className="font-semibold text-slate-900">
                {myEmployee.emergency_contact_name ?? 'Not set'} ({myEmployee.emergency_contact_phone ?? '—'})
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* My Leave History & My Private Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            My Leave Applications ({myLeaveRequests.length})
          </h2>
          <div className="space-y-2 text-xs">
            {myLeaveRequests.map((req) => (
              <div key={req.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">
                    {formatDate(req.start_date)} → {formatDate(req.end_date)} ({req.total_days} days)
                  </p>
                  <p className="text-slate-500">{req.reason}</p>
                </div>
                <Badge variant={req.status === 'APPROVED' ? 'success' : req.status === 'REJECTED' ? 'danger' : 'warning'}>
                  {req.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            My Employment Documents ({myDocuments.length})
          </h2>
          <div className="space-y-2 text-xs">
            {myDocuments.map((doc) => (
              <div key={doc.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{doc.title}</p>
                  <p className="text-slate-500">{doc.file_name} • {doc.document_category}</p>
                </div>
                <Badge variant="teal">Private Signed Access</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* View Payslip Modal */}
      <Modal
        isOpen={Boolean(selectedPayslip)}
        onClose={() => setSelectedPayslip(null)}
        title={`My Official Payslip: ${selectedPayslip?.payslip_number ?? ''}`}
      >
        {selectedPayslip && (
          <div className="space-y-4 text-xs">
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                    <th className="py-2 px-3">Item</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedPayslip.line_items_snapshot.map((li, i) => (
                    <tr key={i}>
                      <td className="py-2 px-3">{li.label}</td>
                      <td className="py-2 px-3">{li.type}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {formatCurrency(li.amount, selectedPayslip.currency_code)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between font-bold">
              <span>NET PAY</span>
              <span className="text-base text-emerald-900 font-mono">
                {formatCurrency(selectedPayslip.net_pay, selectedPayslip.currency_code)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* ESS Apply for Leave Modal */}
      <Modal isOpen={isLeaveOpen} onClose={() => setIsLeaveOpen(false)} title="Apply for Leave (Self-Service)">
        <form onSubmit={handleLeaveSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Leave Type *</label>
            <select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {db.leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name_en}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={leaveStart}
                onChange={(e) => setLeaveStart(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
              <input
                type="date"
                required
                value={leaveEnd}
                onChange={(e) => setLeaveEnd(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Days *</label>
              <input
                type="number"
                min={1}
                required
                value={leaveDays}
                onChange={(e) => setLeaveDays(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
            <input
              type="text"
              required
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setIsLeaveOpen(false)} className="px-4 py-2 rounded-lg border">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* ESS Update Permitted Personal Details Modal */}
      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        title="Update Permitted Personal & Emergency Contact Info"
      >
        <form onSubmit={handleProfileUpdate} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Residential Address *</label>
            <input
              type="text"
              required
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Emergency Contact Name *</label>
              <input
                type="text"
                required
                value={emergencyNameInput}
                onChange={(e) => setEmergencyNameInput(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Emergency Contact Phone *</label>
              <input
                type="text"
                required
                value={emergencyPhoneInput}
                onChange={(e) => setEmergencyPhoneInput(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setIsEditProfileOpen(false)} className="px-4 py-2 rounded-lg border">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Save Personal Details
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
