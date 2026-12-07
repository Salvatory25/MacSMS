// ============================================================================
// MACROLL ENTERPRISE APPLICATION SHELL & PERMISSION-FILTERED NAVIGATION
// ============================================================================
// Implements Section 8 (Enterprise Design System: Deep Navy, White, Soft Grey,
// Restrained Teal) and Section 9 (Permission-Filtered Application Navigation),
// plus Tenant Registration Wizard, Bilingual Switcher (EN/SW) & Role Switcher.

import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  FileText,
  Calculator,
  CreditCard,
  Clock,
  Calendar,
  Target,
  UserCheck,
  HeartHandshake,
  Receipt,
  FolderLock,
  FileBarChart,
  Bell,
  Settings,
  History,
  ShieldCheck,
  Globe,
  Menu,
  X,
  PlusCircle,
  RotateCcw,
  UserCircle,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useMacRoll } from '@/contexts/MacRollContext';
import { PermissionCode } from '@/types/database';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';

export type AppRouteKey =
  | 'dashboard'
  | 'super-admin'
  | 'employees'
  | 'organization'
  | 'branches'
  | 'positions'
  | 'contracts'
  | 'payroll'
  | 'payslips'
  | 'compliance'
  | 'loans'
  | 'attendance'
  | 'leave'
  | 'performance'
  | 'recruitment'
  | 'benefits'
  | 'expenses'
  | 'documents'
  | 'reports'
  | 'communication'
  | 'settings'
  | 'audit'
  | 'ess';

interface NavGroup {
  groupTitle: string;
  items: Array<{
    key: AppRouteKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    requiredPermission?: PermissionCode;
    superAdminOnly?: boolean;
  }>;
}

interface AppShellProps {
  activeRoute: AppRouteKey;
  onNavigate: (route: AppRouteKey) => void;
  onBackToLanding?: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  onBackToLanding,
  children,
}) => {
  const {
    db,
    currentUser,
    activeTenant,
    activeCompany,
    language,
    toasts,
    userNotifications,
    t,
    setLanguage,
    switchUserSession,
    hasPermission,
    dismissToast,
    markNotificationRead,
    registerNewOrganization,
    resetDemoDatabase,
  } = useMacRoll();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isRegisterOrgOpen, setIsRegisterOrgOpen] = useState(false);

  // New Organization Onboarding Form State
  const [orgLegalName, setOrgLegalName] = useState('');
  const [orgTradingName, setOrgTradingName] = useState('');
  const [orgTin, setOrgTin] = useState('145-902-118');
  const [orgBrela, setOrgBrela] = useState('BRELA-199420');
  const [orgNssf, setOrgNssf] = useState('NSSF-EMP-112900');
  const [orgWcf, setOrgWcf] = useState('WCF-2026-44109');
  const [orgJurisdiction, setOrgJurisdiction] = useState('jur-tz-mainland');
  const [orgCity, setOrgCity] = useState('Dar es Salaam');
  const [orgAddress, setOrgAddress] = useState('Samora Avenue, Dar es Salaam');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('+255 754 800 900');
  const [selectedPlanId, setSelectedPlanId] = useState('plan-growth');

  const navGroups: NavGroup[] = [
    {
      groupTitle: 'OVERVIEW',
      items: [
        { key: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, requiredPermission: 'dashboard.view' },
        { key: 'ess', label: t('nav.ess_portal'), icon: UserCircle },
        { key: 'super-admin', label: t('nav.super_admin'), icon: ShieldCheck, superAdminOnly: true },
      ],
    },
    {
      groupTitle: 'WORKFORCE',
      items: [
        { key: 'employees', label: t('nav.employees'), icon: Users, requiredPermission: 'employees.view' },
        { key: 'organization', label: t('nav.departments'), icon: Building2, requiredPermission: 'employees.view' },
        { key: 'positions', label: t('nav.positions'), icon: Target, requiredPermission: 'employees.view' },
        { key: 'branches', label: t('nav.branches'), icon: Globe, requiredPermission: 'employees.view' },
        { key: 'contracts', label: t('nav.contracts'), icon: FileText, requiredPermission: 'employees.view' },
        { key: 'recruitment', label: t('nav.recruitment'), icon: UserCheck, requiredPermission: 'recruitment.manage' },
      ],
    },
    {
      groupTitle: 'PAYROLL & COMPLIANCE',
      items: [
        { key: 'payroll', label: t('nav.payroll_overview'), icon: Calculator, requiredPermission: 'payroll.view' },
        { key: 'compliance', label: 'Tanzania Statutory Rules', icon: ShieldCheck, requiredPermission: 'payroll.view' },
        { key: 'loans', label: t('nav.loans'), icon: CreditCard, requiredPermission: 'employees.view' },
        { key: 'payslips', label: t('nav.payslips'), icon: FileText },
      ],
    },
    {
      groupTitle: 'TIME & LEAVE',
      items: [
        { key: 'attendance', label: t('nav.attendance'), icon: Clock, requiredPermission: 'attendance.view' },
        { key: 'leave', label: t('nav.leave'), icon: Calendar, requiredPermission: 'leave.view' },
      ],
    },
    {
      groupTitle: 'TALENT, BENEFITS & EXPENSES',
      items: [
        { key: 'performance', label: t('nav.performance'), icon: Target, requiredPermission: 'employees.view' },
        { key: 'benefits', label: t('nav.benefits'), icon: HeartHandshake, requiredPermission: 'employees.view' },
        { key: 'expenses', label: t('nav.expenses'), icon: Receipt, requiredPermission: 'employees.view' },
        { key: 'documents', label: t('nav.documents'), icon: FolderLock },
      ],
    },
    {
      groupTitle: 'GOVERNANCE & REPORTS',
      items: [
        { key: 'reports', label: t('nav.reports'), icon: FileBarChart, requiredPermission: 'reports.export' },
        { key: 'communication', label: t('nav.communication'), icon: Bell },
        { key: 'settings', label: t('nav.settings'), icon: Settings, requiredPermission: 'settings.configure' },
        { key: 'audit', label: t('nav.audit'), icon: History, requiredPermission: 'audit.view' },
      ],
    },
  ];

  // Filter navigation items strictly according to user permissions (Section 9)
  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.superAdminOnly) return currentUser.is_platform_super_admin;
        if (currentUser.is_platform_super_admin) {
          return ['super-admin', 'audit'].includes(item.key);
        }
        if (!item.requiredPermission) return true;
        return hasPermission(item.requiredPermission);
      }),
    }))
    .filter((group) => group.items.length > 0);

  const unreadNotifCount = userNotifications.filter((n) => !n.is_read).length;

  const handleRegisterOrgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    registerNewOrganization({
      companyLegalName: orgLegalName,
      tradingName: orgTradingName || orgLegalName,
      tinNumber: orgTin,
      registrationNumber: orgBrela,
      nssfEmployerNumber: orgNssf,
      wcfEmployerNumber: orgWcf,
      countryCode: 'TZ',
      jurisdictionId: orgJurisdiction,
      city: orgCity,
      address: orgAddress,
      ownerFullName: ownerName,
      ownerEmail: ownerEmail,
      ownerPhone: ownerPhone,
      planId: selectedPlanId,
    });
    setIsRegisterOrgOpen(false);
    onNavigate('dashboard');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Toast Notifications Stack */}
      <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-4 sm:right-4 z-50 space-y-2 sm:max-w-sm sm:w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 rounded-xl shadow-lg border flex items-start gap-3 ${
              toast.type === 'success'
                ? 'bg-emerald-950 text-white border-emerald-700'
                : toast.type === 'error'
                ? 'bg-rose-950 text-white border-rose-700'
                : toast.type === 'warning'
                ? 'bg-amber-950 text-white border-amber-700'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 text-xs">
              <p className="font-bold">{toast.title}</p>
              <p className="text-slate-300 mt-0.5">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-2xs z-30 lg:hidden"
        />
      )}

      {/* Deep Navy Enterprise Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-950 text-slate-300 flex flex-col border-r border-slate-800 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Identity */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500 text-slate-950 font-black text-base flex items-center justify-center">
              MR
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-white text-base tracking-tight">MacRoll</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300">
                  ENTERPRISE
                </span>
              </div>
              <p className="text-[11px] text-slate-400">HRMS & Statutory Payroll</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Tenant / Workspace Card */}
        <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/60 text-xs">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            {currentUser.is_platform_super_admin ? 'Platform Control Plane' : 'Isolated Tenant Workspace'}
          </p>
          <p className="font-bold text-white truncate mt-0.5">
            {currentUser.is_platform_super_admin
              ? 'MacRoll Cloud Super Admin'
              : activeCompany?.trading_name ?? activeTenant?.name ?? 'Company'}
          </p>
          <div className="flex items-center justify-between mt-1 text-[11px] text-teal-400">
            <span>{currentUser.role_name}</span>
            <span>{activeCompany?.default_currency_code ?? 'TZS'}</span>
          </div>
        </div>

        {/* Permission-Filtered Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {visibleGroups.map((group) => (
            <div key={group.groupTitle}>
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                {group.groupTitle}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeRoute === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onNavigate(item.key);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-teal-600 text-white font-semibold shadow-xs'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Quick Onboarding & Reset Footer */}
        <div className="p-3 border-t border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => setIsRegisterOrgOpen(true)}
            className="w-full py-2 px-3 rounded-lg bg-teal-500/15 border border-teal-500/40 text-teal-300 hover:bg-teal-500/25 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Register New Company
          </button>
          <button
            type="button"
            onClick={resetDemoDatabase}
            className="w-full py-1.5 px-3 rounded-lg text-[11px] text-slate-400 hover:text-slate-200 hover:bg-slate-900 flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Workspace Data
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Enterprise Navigation Bar */}
        <header className="bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {currentUser.is_platform_super_admin
                    ? 'Platform Super Admin Environment'
                    : activeCompany?.legal_name}
                </span>
                {activeTenant && (
                  <Badge variant={activeTenant.status === 'ACTIVE' ? 'success' : 'warning'}>
                    {activeTenant.status}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Defense-in-Depth RLS • Authoritative PostgreSQL NUMERIC(15,2) Payroll Engine
              </p>
            </div>
          </div>

          {/* Role/Tenant Session Switcher, Bilingual Toggle & Notifications */}
          <div className="flex flex-wrap items-center gap-2.5">
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-teal-600" />
                <span>Home / Landing Page</span>
              </button>
            )}
            {/* Interactive Role & Tenant Session Switcher */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 hidden md:inline">
                Active Session:
              </span>
              <select
                aria-label="Switch Active User Role or Tenant Session"
                value={currentUser.id}
                onChange={(e) => {
                  const nextId = e.target.value;
                  switchUserSession(nextId);
                  const nextUser = db.users.find((u) => u.id === nextId);
                  if (nextUser?.is_platform_super_admin) {
                    onNavigate('super-admin');
                  } else if (nextUser?.role_code === 'EMPLOYEE') {
                    onNavigate('ess');
                  } else {
                    onNavigate('dashboard');
                  }
                }}
                className="border border-slate-300 rounded-lg px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold bg-slate-50 text-slate-900 max-w-[165px] sm:max-w-xs truncate"
              >
                {db.users.map((u) => {
                  const tName = u.tenant_id
                    ? db.tenants.find((ten) => ten.id === u.tenant_id)?.name ?? 'Tenant'
                    : 'MacRoll Platform';
                  return (
                    <option key={u.id} value={u.id}>
                      {u.full_name} — {u.role_name} [{tName}]
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Bilingual Language Toggle (English / Swahili) */}
            <div className="inline-flex rounded-lg border border-slate-300 p-0.5 bg-slate-100 text-xs">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  language === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('sw')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  language === 'sw' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                SW
              </button>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 relative"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 sm:p-4 z-50 text-xs">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="font-bold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  {userNotifications.length === 0 ? (
                    <p className="text-slate-500 py-3 text-center">No notifications for this user.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {userNotifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => markNotificationRead(n.id)}
                          className={`p-2.5 rounded-lg border cursor-pointer ${
                            n.is_read ? 'bg-slate-50 border-slate-200' : 'bg-teal-50/70 border-teal-200'
                          }`}
                        >
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-3 sm:p-4 lg:p-6 overflow-y-auto overflow-x-hidden">{children}</main>
      </div>

      {/* New Organization Tenant Onboarding Modal (Section 15 End-to-End Acceptance Criteria #1-3) */}
      <Modal
        isOpen={isRegisterOrgOpen}
        onClose={() => setIsRegisterOrgOpen(false)}
        title="Register New Organization Workspace on MacRoll SaaS"
        subtitle="Creates an isolated multi-tenant workspace with Tanzania statutory rules, primary legal entity, headquarters branch, and owner account."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleRegisterOrgSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Company Legal Name *</label>
              <input
                type="text"
                required
                value={orgLegalName}
                onChange={(e) => setOrgLegalName(e.target.value)}
                placeholder="Serengeti Renewable Energy Ltd"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Trading Name *</label>
              <input
                type="text"
                required
                value={orgTradingName}
                onChange={(e) => setOrgTradingName(e.target.value)}
                placeholder="Serengeti Energy"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">TRA TIN Number *</label>
              <input
                type="text"
                required
                value={orgTin}
                onChange={(e) => setOrgTin(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">BRELA Reg No *</label>
              <input
                type="text"
                required
                value={orgBrela}
                onChange={(e) => setOrgBrela(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">NSSF/ZSSF Reg *</label>
              <input
                type="text"
                required
                value={orgNssf}
                onChange={(e) => setOrgNssf(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">WCF Reg No *</label>
              <input
                type="text"
                required
                value={orgWcf}
                onChange={(e) => setOrgWcf(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Statutory Tax Jurisdiction *</label>
              <select
                value={orgJurisdiction}
                onChange={(e) => setOrgJurisdiction(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="jur-tz-mainland">Mainland Tanzania (TRA / NSSF 10% / SDL 3.5% / WCF 0.5%)</option>
                <option value="jur-tz-zanzibar">Zanzibar (TRA & ZRB / ZSSF 7% & 14% / SDL 3.5%)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Subscription Plan *</label>
              <select
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {db.subscriptionPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (14-Day Free Trial)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Founder / Owner Full Name *</label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="David Mwakalinga"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Owner Work Email *</label>
              <input
                type="email"
                required
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="david@serengeti-energy.co.tz"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Headquarters City *</label>
              <input
                type="text"
                required
                value={orgCity}
                onChange={(e) => setOrgCity(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsRegisterOrgOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700"
            >
              Provision Isolated Tenant Workspace
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
