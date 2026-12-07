// ============================================================================
// SECTION 7 & SECTION 15: AUTOMATED CROSS-TENANT SECURITY, RBAC, SEPARATION
// OF DUTIES & END-TO-END WORKFLOW ACCEPTANCE TESTS
// ============================================================================

import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import { MacRollProvider, useMacRoll } from '@/contexts/MacRollContext';
import App from '@/App';

describe('Defense-in-Depth Multi-Tenant Isolation, RBAC & End-to-End Workflows', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <MacRollProvider>{children}</MacRollProvider>
  );

  it('enforces strict Cross-Tenant Isolation: Company A cannot read Company B employees or payslips', () => {
    const { result } = renderHook(() => useMacRoll(), { wrapper });

    // Logged in as Company A Owner (Kilimanjaro Agro-Processing Ltd, tenant-kilimanjaro)
    expect(result.current.activeTenant?.id).toBe('tenant-kilimanjaro');

    // Verify zero Company B (tenant-zanzibar-spice) employees are visible
    const crossTenantEmployees = result.current.tenantEmployees.filter(
      (e) => e.tenant_id === 'tenant-zanzibar-spice'
    );
    expect(crossTenantEmployees).toHaveLength(0);

    // Verify zero Company B payslips are visible
    const crossTenantPayslips = result.current.tenantPayslips.filter(
      (p) => p.tenant_id === 'tenant-zanzibar-spice'
    );
    expect(crossTenantPayslips).toHaveLength(0);

    // Switch session to Company B Owner (Zanzibar Blue Spice Logistics Ltd)
    act(() => {
      result.current.switchUserSession('usr-znz-owner');
    });

    expect(result.current.activeTenant?.id).toBe('tenant-zanzibar-spice');
    expect(
      result.current.tenantEmployees.every((e) => e.tenant_id === 'tenant-zanzibar-spice')
    ).toBe(true);
    expect(
      result.current.tenantEmployees.some((e) => e.tenant_id === 'tenant-kilimanjaro')
    ).toBe(false);
  });

  it('enforces Employee Self-Service Isolation: an employee cannot read another employee’s payslip or profile', () => {
    const { result } = renderHook(() => useMacRoll(), { wrapper });

    // Switch session to Employee Juma Mwinyi (emp-kili-005)
    act(() => {
      result.current.switchUserSession('usr-kili-emp5');
    });

    expect(result.current.currentUser.role_code).toBe('EMPLOYEE');
    // Employee can only see their own employee record
    expect(result.current.tenantEmployees).toHaveLength(1);
    expect(result.current.tenantEmployees[0].id).toBe('emp-kili-005');

    // Employee can only see their own payslip (PS-2026-10-KIL-0005) and NEVER Neema Mushi's payslip (PS-2026-10-KIL-0001)
    expect(result.current.tenantPayslips).toHaveLength(1);
    expect(result.current.tenantPayslips[0].employee_id).toBe('emp-kili-005');
    expect(
      result.current.tenantPayslips.some((p) => p.employee_id === 'emp-kili-001')
    ).toBe(false);
  });

  it('enforces RBAC & Separation of Duties: HR Manager cannot access payroll, and Payroll Officer cannot approve or finalize their own payroll run', () => {
    const { result } = renderHook(() => useMacRoll(), { wrapper });

    // 1. Switch to HR Manager (Asha Kassim) -> lacks payroll.view and payroll.finalize
    act(() => {
      result.current.switchUserSession('usr-kili-hr');
    });
    expect(result.current.hasPermission('payroll.view')).toBe(false);
    expect(result.current.tenantPayrollRuns).toHaveLength(0);

    // 2. Switch to Payroll Officer (Baraka Ndosi) -> can calculate draft payroll run prun-2026-11
    act(() => {
      result.current.switchUserSession('usr-kili-payroll');
    });
    expect(result.current.hasPermission('payroll.create')).toBe(true);
    expect(result.current.hasPermission('payroll.approve')).toBe(false);
    expect(result.current.hasPermission('payroll.finalize')).toBe(false);

    act(() => {
      result.current.executePayrollRunCalculation('prun-2026-11');
    });

    const calculatedRun = result.current.tenantPayrollRuns.find((r) => r.id === 'prun-2026-11')!;
    expect(calculatedRun.status).toBe('CALCULATED');
    expect(calculatedRun.employee_count).toBe(6);

    // Payroll Officer attempts to approve or finalize their own run -> blocked!
    act(() => {
      result.current.approvePayrollRun('prun-2026-11', 'Attempting self-approval');
      result.current.finalizePayrollRun('prun-2026-11');
    });
    expect(
      result.current.tenantPayrollRuns.find((r) => r.id === 'prun-2026-11')!.status
    ).toBe('CALCULATED');

    // 3. Switch to Finance Officer (Godfrey Kimaro) -> approves and finalizes the payroll run
    act(() => {
      result.current.switchUserSession('usr-kili-finance');
    });
    act(() => {
      result.current.approvePayrollRun('prun-2026-11', 'Verified by Finance Controller');
    });
    expect(
      result.current.tenantPayrollRuns.find((r) => r.id === 'prun-2026-11')!.status
    ).toBe('APPROVED');

    act(() => {
      result.current.finalizePayrollRun('prun-2026-11');
    });

    const finalizedRun = result.current.tenantPayrollRuns.find((r) => r.id === 'prun-2026-11')!;
    expect(finalizedRun.status).toBe('FINALIZED');
    expect(finalizedRun.is_locked).toBe(true);

    // Attempting to recalculate/overwrite a finalized & locked payroll run is strictly blocked
    act(() => {
      result.current.switchUserSession('usr-kili-owner');
    });
    act(() => {
      result.current.executePayrollRunCalculation('prun-2026-11');
    });
    expect(
      result.current.tenantPayrollRuns.find((r) => r.id === 'prun-2026-11')!.status
    ).toBe('FINALIZED');
  });

  it('prevents Platform Super Admin from accessing private tenant payslips unless an explicit time-limited support grant is issued', () => {
    const { result } = renderHook(() => useMacRoll(), { wrapper });

    // Switch to Platform Super Admin
    act(() => {
      result.current.switchUserSession('usr-super-admin');
    });
    expect(result.current.currentUser.is_platform_super_admin).toBe(true);
    // By default, Super Admin sees 0 private employee payslips
    expect(result.current.tenantPayslips).toHaveLength(0);

    // Company Owner explicitly grants a 2-hour diagnostic read-only access grant
    act(() => {
      result.current.switchUserSession('usr-kili-owner');
    });
    act(() => {
      result.current.grantSuperAdminSupportAccess(
        'PAYROLL_DIAGNOSTIC_READONLY',
        'Audited support ticket #104',
        2
      );
    });

    // Switch back to Platform Super Admin -> only tenant-kilimanjaro payslips are visible, NOT tenant-zanzibar-spice
    act(() => {
      result.current.switchUserSession('usr-super-admin');
    });
    expect(result.current.tenantPayslips.length).toBeGreaterThan(0);
    expect(
      result.current.tenantPayslips.every((p) => p.tenant_id === 'tenant-kilimanjaro')
    ).toBe(true);
  });

  it('renders the interactive Enterprise Landing Page with real-time Tanzania PAYE calculator and launches the live workspace', () => {
    render(<App />);

    expect(
      screen.getByText(/Enterprise Workforce Management & Statutory Payroll Built for Modern Africa/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Interactive Tanzania Statutory Payroll & Tax Calculator/i)
    ).toBeInTheDocument();

    // Launch into the live workspace from the landing page
    const launchBtn = screen.getByRole('button', { name: /Launch Live Enterprise Workspace/i });
    fireEvent.click(launchBtn);

    // Verify we transitioned into the authenticated Enterprise Workspace Shell
    expect(screen.getByText(/Home \/ Landing Page/i)).toBeInTheDocument();
  });
});
