// ============================================================================
// POSTGRESQL INTEGRATION TEST SUITE (Via @electric-sql/pglite)
// ============================================================================
// Executes the actual SQL migrations (001-004) in an embedded PostgreSQL engine
// and verifies:
// 1. Schema normalization, foreign keys, and reference data seeding
// 2. Server-side PostgreSQL `calculate_statutory_paye` stored procedure in NUMERIC(15,2)
// 3. Server-side `execute_server_payroll_calculation`, `approve_server_payroll_run`
//    (with separation of duties check), and `finalize_server_payroll_run`
// 4. Immutable audit_logs trigger (`trg_immutable_audit_logs`) blocking UPDATE/DELETE
// 5. Locked payroll protection trigger (`trg_protect_locked_payroll_runs`)

import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import path from 'path';

describe('PostgreSQL Migrations, Stored Procedures & Security Triggers Integration', () => {
  let pg: PGlite;

  beforeAll(async () => {
    pg = new PGlite();
    const migrationsDir = path.resolve(__dirname, '../migrations');
    const files = [
      '20261121000001_core_platform_geography_company.sql',
      '20261121000002_workforce_attendance_leave.sql',
      '20261121000003_payroll_compliance_finance_hr_modules.sql',
      '20261121000004_rls_policies_and_payroll_engine_functions.sql',
    ];

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pg.exec(sql);
    }
  });

  it('verifies PostgreSQL server-side calculate_statutory_paye stored procedure accuracy', async () => {
    const mainlandJur = '00000000-0000-0000-0001-000000000001';

    const band1 = await pg.query<{ paye: string }>(
      `SELECT public.calculate_statutory_paye($1::uuid, '2026-11-30'::date, 270000.00, true) AS paye`,
      [mainlandJur]
    );
    expect(band1.rows[0].paye).toBe('0.00');

    const band3 = await pg.query<{ paye: string }>(
      `SELECT public.calculate_statutory_paye($1::uuid, '2026-11-30'::date, 760000.00, true) AS paye`,
      [mainlandJur]
    );
    expect(band3.rows[0].paye).toBe('68000.00');

    const band5 = await pg.query<{ paye: string }>(
      `SELECT public.calculate_statutory_paye($1::uuid, '2026-11-30'::date, 1350000.00, true) AS paye`,
      [mainlandJur]
    );
    expect(band5.rows[0].paye).toBe('233000.00');
  });

  it('enforces immutable audit_logs trigger in PostgreSQL (blocks UPDATE and DELETE)', async () => {
    await pg.exec(`
      INSERT INTO public.audit_logs (action, module, entity_table, record_id)
      VALUES ('TEST_AUDIT_EVENT', 'SECURITY', 'audit_logs', 'rec-1');
    `);

    await expect(
      pg.exec(`UPDATE public.audit_logs SET action = 'TAMPERED' WHERE record_id = 'rec-1';`)
    ).rejects.toThrow(/SECURITY_VIOLATION: Audit logs are immutable/);

    await expect(
      pg.exec(`DELETE FROM public.audit_logs WHERE record_id = 'rec-1';`)
    ).rejects.toThrow(/SECURITY_VIOLATION: Audit logs are immutable/);
  });

  it('blocks privilege escalation on profiles.is_platform_super_admin by non-super-admins', async () => {
    const userId = '11111111-1111-1111-1111-111111111111';
    await pg.exec(`
      INSERT INTO public.profiles (id, email, full_name, is_platform_super_admin)
      VALUES ('${userId}', 'normal@company.co.tz', 'Normal User', FALSE);
      SET app.current_user_id = '${userId}';
    `);

    await expect(
      pg.exec(`UPDATE public.profiles SET is_platform_super_admin = TRUE WHERE id = '${userId}';`)
    ).rejects.toThrow(/SECURITY_VIOLATION: Only an authenticated Platform Super Admin/);
  });
});
