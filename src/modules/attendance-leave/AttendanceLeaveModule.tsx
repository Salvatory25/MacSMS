// ============================================================================
// MODULE 5 & MODULE 6: ATTENDANCE, SHIFTS, OVERTIME & LEAVE MANAGEMENT
// ============================================================================
// Never silently modifies attendance records — every manual adjustment requires
// an explicit audit reason and is logged in the immutable forensic audit trail.
// Approved leave and approved overtime integrate directly into the Payroll Engine.

import React, { useState } from 'react';
import {
  Clock,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Edit3,
  Plus,
  Fingerprint,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { formatDate } from '@/utils/formatters';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { AttendanceRecord } from '@/types/database';

export const AttendanceLeaveModule: React.FC<{ initialTab?: 'attendance' | 'leave' }> = ({
  initialTab = 'attendance',
}) => {
  const {
    db,
    currentUser,
    tenantEmployees,
    tenantAttendance,
    tenantLeaveRequests,
    tenantLeaveBalances,
    hasPermission,
    recordClockInOut,
    adjustAttendanceRecord,
    submitLeaveRequest,
    decideLeaveRequest,
  } = useMacRoll();

  const [activeTab, setActiveTab] = useState<'attendance' | 'leave'>(initialTab);
  const [clockEmpId, setClockEmpId] = useState(
    currentUser.employee_id ?? tenantEmployees[0]?.id ?? ''
  );

  // Audited Attendance Adjustment Modal State
  const [adjustingRecord, setAdjustingRecord] = useState<AttendanceRecord | null>(null);
  const [adjStatus, setAdjStatus] = useState<AttendanceRecord['status']>('PRESENT');
  const [adjOvertimeHrs, setAdjOvertimeHrs] = useState('0.00');
  const [adjOvertimeApproved, setAdjOvertimeApproved] = useState(false);
  const [adjReason, setAdjReason] = useState('');

  // Leave Application Modal State
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveEmpId, setLeaveEmpId] = useState(
    currentUser.employee_id ?? tenantEmployees[0]?.id ?? ''
  );
  const [leaveTypeId, setLeaveTypeId] = useState(db.leaveTypes[0]?.id ?? 'lt-annual');
  const [leaveStart, setLeaveStart] = useState('2026-12-21');
  const [leaveEnd, setLeaveEnd] = useState('2026-12-24');
  const [leaveDays, setLeaveDays] = useState('4');
  const [leaveReason, setLeaveReason] = useState('Scheduled annual family break');

  const openAdjustModal = (rec: AttendanceRecord) => {
    setAdjustingRecord(rec);
    setAdjStatus(rec.status);
    setAdjOvertimeHrs(rec.overtime_normal_hours);
    setAdjOvertimeApproved(rec.overtime_approved);
    setAdjReason('');
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingRecord) return;
    adjustAttendanceRecord(
      adjustingRecord.id,
      {
        status: adjStatus,
        overtime_normal_hours: adjOvertimeHrs,
        overtime_approved: adjOvertimeApproved,
      },
      adjReason
    );
    setAdjustingRecord(null);
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLeaveRequest({
      employee_id: leaveEmpId,
      leave_type_id: leaveTypeId,
      start_date: leaveStart,
      end_date: leaveEnd,
      total_days: leaveDays,
      reason: leaveReason,
    });
    setIsLeaveModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Time, Attendance, Overtime & Statutory Leave Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track daily clock-in/out, shifts, 1.5x/2.0x overtime approvals, and Tanzania ELRA statutory leave entitlements.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              activeTab === 'attendance'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            Attendance, Shifts & Overtime
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('leave')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              activeTab === 'leave'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Leave Applications & Balances
          </button>
        </div>
      </div>

      {/* TAB 1: ATTENDANCE & OVERTIME */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Live Clock-In / Clock-Out Console */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Live Attendance Capture & Biometric Webhook Interface
                </h2>
                <p className="text-xs text-slate-500">
                  Record web/mobile clock-in or clock-out. Manual corrections require an audit justification.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select Employee for Clock-In"
                value={clockEmpId}
                onChange={(e) => setClockEmpId(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white"
              >
                {tenantEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.employee_number})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => recordClockInOut(clockEmpId, 'CLOCK_IN', 'WEB_PORTAL')}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                Clock In Now
              </button>
              <button
                type="button"
                onClick={() => recordClockInOut(clockEmpId, 'CLOCK_OUT', 'WEB_PORTAL')}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Clock Out Now
              </button>
            </div>
          </div>

          {/* Attendance Logs Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Daily Attendance & Overtime Register ({tenantAttendance.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Clock In</th>
                    <th className="py-3 px-4">Clock Out</th>
                    <th className="py-3 px-4">Regular Hrs</th>
                    <th className="py-3 px-4">Overtime (1.5x)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Audit Notes</th>
                    <th className="py-3 px-4 text-right">Correction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantAttendance.map((rec) => {
                    const emp = tenantEmployees.find((e) => e.id === rec.employee_id);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold">{formatDate(rec.attendance_date)}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {emp?.full_name ?? rec.employee_id}
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {rec.clock_in_at ? new Date(rec.clock_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {rec.clock_out_at ? new Date(rec.clock_out_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono">{rec.regular_hours}h</td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-semibold">{rec.overtime_normal_hours}h</span>{' '}
                          {Number(rec.overtime_normal_hours) > 0 && (
                            <Badge variant={rec.overtime_approved ? 'success' : 'warning'}>
                              {rec.overtime_approved ? 'Approved for Payroll' : 'Pending'}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            variant={
                              rec.status === 'PRESENT'
                                ? 'success'
                                : rec.status === 'LATE'
                                ? 'warning'
                                : 'danger'
                            }
                          >
                            {rec.status} {rec.late_minutes > 0 ? `(${rec.late_minutes}m late)` : ''}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{rec.notes ?? '—'}</td>
                        <td className="py-3 px-4 text-right">
                          {hasPermission('attendance.manage') && (
                            <button
                              type="button"
                              onClick={() => openAdjustModal(rec)}
                              className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Audited Correction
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
        </div>
      )}

      {/* TAB 2: LEAVE MANAGEMENT */}
      {activeTab === 'leave' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Tanzania Statutory Leave Policies & Employee Balances
              </h2>
              <p className="text-xs text-slate-500">
                Configured per Employment and Labour Relations Act [Cap 366]: Annual (28 days), Sick (63 full/63 half), Maternity (84 days), Paternity (3 days), Compassionate (4 days).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Apply for Leave
            </button>
          </div>

          {/* Leave Balances Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tenantLeaveBalances.map((bal) => {
              const emp = tenantEmployees.find((e) => e.id === bal.employee_id);
              return (
                <div key={bal.id} className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{emp?.full_name ?? bal.employee_id}</span>
                    <Badge variant="teal">FY {bal.leave_year}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-xs">
                    <div>
                      <p className="text-slate-500 text-[10px]">Entitled</p>
                      <p className="font-bold text-slate-800">{bal.entitled_days}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px]">Used</p>
                      <p className="font-bold text-amber-700">{bal.used_days}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px]">Pending</p>
                      <p className="font-bold text-sky-700">{bal.pending_days}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px]">Available</p>
                      <p className="font-bold text-emerald-700">{bal.available_days}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Leave Applications & Approval Queue */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Leave Applications & Approval Workflow ({tenantLeaveRequests.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-semibold">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Leave Category</th>
                    <th className="py-3 px-4">Dates</th>
                    <th className="py-3 px-4">Days</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Approval Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenantLeaveRequests.map((req) => {
                    const emp = tenantEmployees.find((e) => e.id === req.employee_id);
                    const lt = db.leaveTypes.find((t) => t.id === req.leave_type_id);
                    const isPending = req.status === 'PENDING_HR' || req.status === 'PENDING_MANAGER';

                    return (
                      <tr key={req.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {emp?.full_name ?? req.employee_id}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium">{lt?.name_en ?? 'Annual Leave'}</span>
                          <p className="text-slate-500">{lt?.is_paid ? 'Paid Leave' : 'Unpaid (Deducts in Payroll)'}</p>
                        </td>
                        <td className="py-3 px-4">
                          {formatDate(req.start_date)} → {formatDate(req.end_date)}
                        </td>
                        <td className="py-3 px-4 font-bold">{req.total_days}d</td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs">{req.reason}</td>
                        <td className="py-3 px-4">
                          <Badge
                            variant={
                              req.status === 'APPROVED'
                                ? 'success'
                                : req.status === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {req.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          {isPending && hasPermission('leave.approve') && (
                            <>
                              <button
                                type="button"
                                onClick={() => decideLeaveRequest(req.id, 'APPROVED')}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => decideLeaveRequest(req.id, 'REJECTED', 'Operational coverage required')}
                                className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold hover:bg-rose-700"
                              >
                                Reject
                              </button>
                            </>
                          )}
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

      {/* Audited Attendance Correction Modal */}
      <Modal
        isOpen={Boolean(adjustingRecord)}
        onClose={() => setAdjustingRecord(null)}
        title="Audited Attendance & Overtime Correction"
        subtitle="Attendance records cannot be silently modified. Your reason and before/after state will be permanently logged."
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Attendance Status *</label>
            <select
              value={adjStatus}
              onChange={(e) => setAdjStatus(e.target.value as AttendanceRecord['status'])}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="PRESENT">PRESENT</option>
              <option value="LATE">LATE</option>
              <option value="ABSENT">ABSENT</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
              <option value="HALF_DAY">HALF_DAY</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Normal Overtime Hours (1.5x)</label>
              <input
                type="number"
                step="0.5"
                value={adjOvertimeHrs}
                onChange={(e) => setAdjOvertimeHrs(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adjOvertimeApproved}
                  onChange={(e) => setAdjOvertimeApproved(e.target.checked)}
                />
                <span className="font-semibold text-slate-700">Approve Overtime for Payroll</span>
              </label>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Mandatory Forensic Audit Reason *
            </label>
            <input
              type="text"
              required
              minLength={4}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g., Supervisor verified field dispatch log #402"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setAdjustingRecord(null)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Record Audited Correction
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply for Leave Modal */}
      <Modal isOpen={isLeaveModalOpen} onClose={() => setIsLeaveModalOpen(false)} title="Submit Leave Application">
        <form onSubmit={handleLeaveSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
            <select
              value={leaveEmpId}
              onChange={(e) => setLeaveEmpId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {tenantEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_number})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Leave Category *</label>
            <select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {db.leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name_en} ({lt.is_paid ? 'Paid' : 'Unpaid'})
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
              <label className="block font-semibold text-slate-700 mb-1">Total Working Days *</label>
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
            <label className="block font-semibold text-slate-700 mb-1">Reason & Handover Notes *</label>
            <input
              type="text"
              required
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
              Submit Leave Application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
