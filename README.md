# MacRoll — Enterprise Human Resource Management & Payroll SaaS Platform

**MacRoll** is a multi-tenant cloud-based Human Resource Management System (HRMS) and Statutory Payroll SaaS platform engineered initially for **Tanzania** (Mainland Tanzania & Zanzibar) with a multi-country compliance architecture prepared for **Kenya, Uganda, Rwanda**, and broader African expansion.

---

## Core Architecture & Technology Stack

- **Frontend:** React 19 + TypeScript 5.7 + Vite 6 + Tailwind CSS 4 + Recharts + Lucide Icons
- **Backend & Auth:** Supabase (PostgreSQL 17, Supabase Auth, Edge Functions, Private Storage Buckets)
- **Financial & Decimal Precision:** PostgreSQL `NUMERIC(15,2)` server-side stored procedures paired with `decimal.js` (`ROUND_HALF_UP`) — zero IEEE-754 floating-point rounding errors
- **Languages:** Bilingual English (`en`) and Swahili (`sw`)
- **Currencies:** Tanzanian Shilling (`TZS`) default with multi-currency support (`KES`, `UGX`, `RWF`, `USD`)

---

## Four Integrated Product Environments

1. **Platform Super Admin (`/super-admin`)**: Manages registered organizations, trials, active subscriptions, MRR/ARR revenue, dynamic plan pricing/limits without code changes, system health, and zero-trust support tickets (no automatic access to private employee payroll data).
2. **Company Administration (`/dashboard`, `/organization`, `/branches`, `/settings`)**: Multi-branch and multi-legal-entity workspace (supporting Mainland Tanzania and Zanzibar entities under one organization), departments, cost centers, positions, job grades, and granular RBAC.
3. **HR & Finance Workspace (`/employees`, `/payroll`, `/attendance`, `/leave`, `/performance`, `/recruitment`, `/benefits`, `/expenses`, `/documents`, `/reports`, `/audit`)**: Role-scoped operations with dual-control separation of duties between Payroll Preparer and Payroll Approver/Finalizer.
4. **Employee Self-Service Portal (`/ess`)**: Mobile-first employee portal for personal profile review, permitted emergency/contact updates, official payslip downloads, leave applications, clock-in/clock-out, and private employment documents.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for local embedded mode; required for remote Supabase Cloud)
cp .env.example .env.local

# 3. Run automated test suite (Vitest + React Testing Library + PGlite PostgreSQL integration tests)
npm test

# 4. Start development server
npm run dev

# 5. Build for production deployment
npm run build
```

---

## Comprehensive Documentation Index

- [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [SECURITY_MODEL.md](./SECURITY_MODEL.md)
- [PAYROLL_ENGINE.md](./PAYROLL_ENGINE.md)
- [TANZANIA_COMPLIANCE.md](./TANZANIA_COMPLIANCE.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
- [BACKUP_AND_RECOVERY.md](./BACKUP_AND_RECOVERY.md)
- [TESTING_STRATEGY.md](./TESTING_STRATEGY.md)
- [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)
- [DEVELOPMENT_STATUS.md](./DEVELOPMENT_STATUS.md)
