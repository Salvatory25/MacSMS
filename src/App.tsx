import React, { useState } from 'react';
import { MacRollProvider } from '@/contexts/MacRollContext';
import { AppShell, AppRouteKey } from '@/components/layout/AppShell';
import { LandingPage } from '@/modules/landing/LandingPage';
import { DashboardModule } from '@/modules/dashboard/DashboardModule';
import { SuperAdminModule } from '@/modules/super-admin/SuperAdminModule';
import { EmployeesModule } from '@/modules/employees/EmployeesModule';
import { OrganizationModule } from '@/modules/organization/OrganizationModule';
import { PayrollModule } from '@/modules/payroll/PayrollModule';
import { AttendanceLeaveModule } from '@/modules/attendance-leave/AttendanceLeaveModule';
import { TalentOperationsModule } from '@/modules/talent-operations/TalentOperationsModule';
import { ReportsSettingsModule } from '@/modules/reports-audit/ReportsSettingsModule';
import { EmployeeSelfServiceModule } from '@/modules/ess/EmployeeSelfServiceModule';

const MacRollWorkspaceRouter: React.FC = () => {
  const [showLandingPage, setShowLandingPage] = useState<boolean>(true);
  const [activeRoute, setActiveRoute] = useState<AppRouteKey>('dashboard');

  const handleNavigate = (route: string) => {
    setActiveRoute(route as AppRouteKey);
    setShowLandingPage(false);
  };

  const handleEnterWorkspace = (initialRoute: AppRouteKey = 'dashboard') => {
    setActiveRoute(initialRoute);
    setShowLandingPage(false);
  };

  if (showLandingPage) {
    return <LandingPage onEnterWorkspace={handleEnterWorkspace} />;
  }

  const renderModule = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardModule onNavigate={handleNavigate} />;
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
        return <DashboardModule onNavigate={handleNavigate} />;
    }
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      onBackToLanding={() => setShowLandingPage(true)}
    >
      {renderModule()}
    </AppShell>
  );
};

export function App() {
  return (
    <MacRollProvider>
      <MacRollWorkspaceRouter />
    </MacRollProvider>
  );
}

export default App;
