import React, { Suspense, lazy } from 'react';
import { MacRollProvider } from '@/contexts/MacRollContext';
import { AppShell, AppRouteKey } from '@/components/layout/AppShell';

const DashboardModule = lazy(() =>
  import('@/modules/dashboard/DashboardModule').then((m) => ({ default: m.DashboardModule }))
);
const SuperAdminModule = lazy(() =>
  import('@/modules/super-admin/SuperAdminModule').then((m) => ({ default: m.SuperAdminModule }))
);
const EmployeesModule = lazy(() =>
  import('@/modules/employees/EmployeesModule').then((m) => ({ default: m.EmployeesModule }))
);
const OrganizationModule = lazy(() =>
  import('@/modules/organization/OrganizationModule').then((m) => ({ default: m.OrganizationModule }))
);
const PayrollModule = lazy(() =>
  import('@/modules/payroll/PayrollModule').then((m) => ({ default: m.PayrollModule }))
);
const AttendanceLeaveModule = lazy(() =>
  import('@/modules/attendance-leave/AttendanceLeaveModule').then((m) => ({
    default: m.AttendanceLeaveModule,
  }))
);
const TalentOperationsModule = lazy(() =>
  import('@/modules/talent-operations/TalentOperationsModule').then((m) => ({
    default: m.TalentOperationsModule,
  }))
);
const ReportsSettingsModule = lazy(() =>
  import('@/modules/reports-audit/ReportsSettingsModule').then((m) => ({
    default: m.ReportsSettingsModule,
  }))
);
const EmployeeSelfServiceModule = lazy(() =>
  import('@/modules/ess/EmployeeSelfServiceModule').then((m) => ({
    default: m.EmployeeSelfServiceModule,
  }))
);

interface MacRollWorkspaceProps {
  activeRoute: AppRouteKey;
  onNavigate: (route: AppRouteKey) => void;
  onBackToLanding: () => void;
}

const ModuleFallback: React.FC = () => (
  <div className="flex items-center justify-center py-16 text-xs font-medium text-slate-500">
    Loading module...
  </div>
);

export const MacRollWorkspace: React.FC<MacRollWorkspaceProps> = ({
  activeRoute,
  onNavigate,
  onBackToLanding,
}) => {
  const handleNavigateString = (route: string) => {
    onNavigate(route as AppRouteKey);
  };

  const renderModule = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardModule onNavigate={handleNavigateString} />;
      case 'super-admin':
        return <SuperAdminModule />;
      case 'employees':
        return <EmployeesModule />;
      case 'organization':
        return <OrganizationModule key="org-depts" initialTab="departments" />;
      case 'branches':
        return <OrganizationModule key="org-branches" initialTab="branches" />;
      case 'positions':
        return <OrganizationModule key="org-positions" initialTab="positions" />;
      case 'contracts':
        return <OrganizationModule key="org-contracts" initialTab="contracts" />;
      case 'payroll':
        return <PayrollModule key="pay-runs" initialTab="runs" />;
      case 'payslips':
        return <PayrollModule key="pay-slips" initialTab="payslips" />;
      case 'compliance':
        return <PayrollModule key="pay-comp" initialTab="compliance" />;
      case 'loans':
        return <PayrollModule key="pay-loans" initialTab="loans" />;
      case 'attendance':
        return <AttendanceLeaveModule key="att-tab" initialTab="attendance" />;
      case 'leave':
        return <AttendanceLeaveModule key="leave-tab" initialTab="leave" />;
      case 'performance':
        return <TalentOperationsModule key="tal-perf" initialSection="performance" />;
      case 'recruitment':
        return <TalentOperationsModule key="tal-rec" initialSection="recruitment" />;
      case 'benefits':
        return <TalentOperationsModule key="tal-ben" initialSection="benefits" />;
      case 'expenses':
        return <TalentOperationsModule key="tal-exp" initialSection="expenses" />;
      case 'documents':
        return <TalentOperationsModule key="tal-doc" initialSection="documents" />;
      case 'reports':
        return <ReportsSettingsModule key="rep-tab" initialTab="reports" />;
      case 'communication':
        return <ReportsSettingsModule key="comm-tab" initialTab="communication" />;
      case 'settings':
        return <ReportsSettingsModule key="set-tab" initialTab="settings" />;
      case 'audit':
        return <ReportsSettingsModule key="aud-tab" initialTab="audit" />;
      case 'ess':
        return <EmployeeSelfServiceModule />;
      default:
        return <DashboardModule onNavigate={handleNavigateString} />;
    }
  };

  return (
    <MacRollProvider>
      <AppShell
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        onBackToLanding={onBackToLanding}
      >
        <Suspense fallback={<ModuleFallback />}>{renderModule()}</Suspense>
      </AppShell>
    </MacRollProvider>
  );
};

export default MacRollWorkspace;
