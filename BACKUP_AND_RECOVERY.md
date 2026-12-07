# MacRoll Backup, Recovery & Business Continuity Guide

## 1. Honest Backup Status Disclosure
Per Section 10 engineering rules, MacRoll never claims automated cloud backups exist unless they have been provisioned and verified on a dedicated production database instance:
- **Current Development Status:** Database migrations (`001`–`004`), recovery scripts, and point-in-time recovery (PITR) procedures are documented and tested locally. Production Supabase Cloud automated daily backups and PITR must be enabled on the dedicated MacRoll Supabase Pro/Enterprise project prior to commercial launch.

---

## 2. Production Backup Architecture (Supabase PostgreSQL 17)
1. **Automated Daily Snapshots:** Enable Supabase Managed Daily Backups (retaining 7 to 30 days of encrypted snapshots).
2. **Point-in-Time Recovery (PITR):** Enable WAL (Write-Ahead Log) archiving on Supabase for 1-second RPO (Recovery Point Objective) before processing live client payrolls.
3. **Private Storage Replication:** Periodically mirror the `private-employee-documents` bucket to an encrypted secondary object store.

---

## 3. Database Restoration Procedure
To restore from a logical backup or verify migration replay into a clean recovery database:

```bash
# 1. Dump current production database schema & data
pg_dump --clean --if-exists --format=custom --dbname="$SUPABASE_DB_URL" --file="macroll_backup_$(date +%Y%m%d).dump"

# 2. Restore into recovery target database
pg_restore --clean --if-exists --no-owner --dbname="$RECOVERY_DB_URL" "macroll_backup_$(date +%Y%m%d).dump"

# 3. Verify financial and audit table integrity post-restoration
psql "$RECOVERY_DB_URL" -c "SELECT COUNT(*) FROM public.tenants; SELECT COUNT(*) FROM public.payroll_runs WHERE is_locked = TRUE; SELECT COUNT(*) FROM public.audit_logs;"
```
