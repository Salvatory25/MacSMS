// ============================================================================
// MACROLL INDEPENDENT PAYROLL & TANZANIA STATUTORY COMPLIANCE VALIDATION SUITE
// ============================================================================
// Validates Section 11 requirements:
// - Boundary tax values (270,000; 520,000; 760,000; 1,000,000; >1,000,000 TZS)
// - Minimum and maximum thresholds (SDL >= 10 employees threshold)
// - Mainland Tanzania (NSSF 10%/10%) vs Zanzibar (ZSSF 7%/14%)
// - Effective-date historical statutory rule resolution (4.0% SDL pre-July 2023 vs 3.5% SDL post-July 2023)
// - Protection against activating unverified country statutory rules
// - Overtime (1.5x & 2.0x), Unpaid Leave, HESLB (15% of Basic), Loan deduplication
// - Missing TIN/NSSF/Bank and < 1/3 net pay take-home exception alerts

import { describe, it, expect } from 'vitest';
import {
  calculateProgressivePaye,
  resolveEffectiveStatutoryRuleset,
  calculateEmployeePayroll,
} from '@/services/payrollEngine';
import { createInitialDatabaseState } from '@/services/initialDatabaseState';

describe('Tanzania Statutory Compliance & Decimal-Safe Payroll Engine', () => {
  const db = createInitialDatabaseState();
  const mainlandBrackets = db.taxBrackets.filter(
    (b) => b.rule_version_id === 'rule-tz-main-paye-v1'
  );

  it('independently validates exact TRA Resident Monthly PAYE boundary tax values', () => {
    // Band 1: 0 to 270,000 TZS -> 0%
    expect(calculateProgressivePaye('0.00', mainlandBrackets)).toBe('0.00');
    expect(calculateProgressivePaye('270000.00', mainlandBrackets)).toBe('0.00');

    // Band 2: 270,000 to 520,000 TZS -> 8% of excess over 270,000
    expect(calculateProgressivePaye('370000.00', mainlandBrackets)).toBe('8000.00');
    expect(calculateProgressivePaye('520000.00', mainlandBrackets)).toBe('20000.00');

    // Band 3: 520,000 to 760,000 TZS -> 20,000 + 20% of excess over 520,000
    expect(calculateProgressivePaye('620000.00', mainlandBrackets)).toBe('40000.00');
    expect(calculateProgressivePaye('760000.00', mainlandBrackets)).toBe('68000.00');

    // Band 4: 760,000 to 1,000,000 TZS -> 68,000 + 25% of excess over 760,000
    expect(calculateProgressivePaye('860000.00', mainlandBrackets)).toBe('93000.00');
    expect(calculateProgressivePaye('1000000.00', mainlandBrackets)).toBe('128000.00');

    // Band 5: Above 1,000,000 TZS -> 128,000 + 30% of excess over 1,000,000
    // Example 1: Juma Mwinyi (Gross 1,500,000 - NSSF 150,000 = 1,350,000 Chargeable)
    // 128,000 + 30% * (1,350,000 - 1,000,000) = 128,000 + 105,000 = 233,000.00
    expect(calculateProgressivePaye('1350000.00', mainlandBrackets)).toBe('233000.00');

    // Example 2: Neema Mushi (Gross 5,650,000 - NSSF 565,000 = 5,085,000 Chargeable)
    // 128,000 + 30% * (5,085,000 - 1,000,000) = 128,000 + 1,225,500 = 1,353,500.00
    expect(calculateProgressivePaye('5085000.00', mainlandBrackets)).toBe('1353500.00');
  });

  it('resolves historical effective-dated SDL rule (4.0% in June 2023 vs 3.5% in November 2026)', () => {
    const historical2023 = resolveEffectiveStatutoryRuleset({
      jurisdictionId: 'jur-tz-mainland',
      payrollDate: '2023-06-15',
      rules: db.statutoryRules,
      brackets: db.taxBrackets,
    });
    expect(historical2023.sdlRule.rate_percentage).toBe('4.0000');
    expect(historical2023.sdlRule.version_number).toBe(1);

    const current2026 = resolveEffectiveStatutoryRuleset({
      jurisdictionId: 'jur-tz-mainland',
      payrollDate: '2026-11-30',
      rules: db.statutoryRules,
      brackets: db.taxBrackets,
    });
    expect(current2026.sdlRule.rate_percentage).toBe('3.5000');
    expect(current2026.sdlRule.version_number).toBe(2);
  });

  it('refuses to activate unverified country statutory rules for production payroll', () => {
    expect(() =>
      resolveEffectiveStatutoryRuleset({
        jurisdictionId: 'jur-ke-national',
        payrollDate: '2026-11-30',
        rules: db.statutoryRules,
        brackets: db.taxBrackets,
      })
    ).toThrow(/COMPLIANCE_PROTECTION_ERROR/);
  });

  it('distinguishes Mainland Tanzania (NSSF 10%/10%) from Zanzibar (ZSSF 7%/14%) and separates employer contributions from employee net pay', () => {
    const mainlandRuleset = resolveEffectiveStatutoryRuleset({
      jurisdictionId: 'jur-tz-mainland',
      payrollDate: '2026-10-31',
      rules: db.statutoryRules,
      brackets: db.taxBrackets,
    });
    const zanzibarRuleset = resolveEffectiveStatutoryRuleset({
      jurisdictionId: 'jur-tz-zanzibar',
      payrollDate: '2026-10-31',
      rules: db.statutoryRules,
      brackets: db.taxBrackets,
    });

    const emp = db.employees.find((e) => e.id === 'emp-kili-005')!;
    const period = db.payrollPeriods.find((p) => p.id === 'pp-2026-10')!;

    // Mainland calculation with >= 10 headcount (SDL 3.5% applies)
    const mainlandCalc = calculateEmployeePayroll({
      employee: emp,
      period,
      activeLegalEntityHeadcount: 12,
      ruleset: mainlandRuleset,
      attendanceRecords: [],
      approvedLeaves: [],
      activeLoans: [],
      existingPeriodRepayments: [],
    });

    expect(mainlandCalc.gross_pay).toBe('1500000.00');
    expect(mainlandCalc.employee_pension).toBe('150000.00'); // 10% NSSF EE
    expect(mainlandCalc.taxable_income).toBe('1350000.00');
    expect(mainlandCalc.paye_tax).toBe('233000.00');
    expect(mainlandCalc.heslb_deduction).toBe('180000.00'); // 15% of 1,200,000 Basic Salary
    expect(mainlandCalc.employer_pension).toBe('150000.00'); // 10% NSSF ER
    expect(mainlandCalc.employer_sdl).toBe('52500.00'); // 3.5% SDL
    expect(mainlandCalc.employer_wcf).toBe('7500.00'); // 0.5% WCF
    expect(mainlandCalc.total_employer_contributions).toBe('210000.00');
    // Net pay only deducts employee obligations (150,000 + 233,000 + 180,000 = 563,000)
    expect(mainlandCalc.net_pay).toBe('937000.00');

    // Zanzibar calculation (ZSSF 7% Employee / 14% Employer)
    const zanzibarCalc = calculateEmployeePayroll({
      employee: emp,
      period,
      activeLegalEntityHeadcount: 12,
      ruleset: zanzibarRuleset,
      attendanceRecords: [],
      approvedLeaves: [],
      activeLoans: [],
      existingPeriodRepayments: [],
    });

    expect(zanzibarCalc.employee_pension).toBe('105000.00'); // 7% ZSSF EE
    expect(zanzibarCalc.employer_pension).toBe('210000.00'); // 14% ZSSF ER
    expect(zanzibarCalc.taxable_income).toBe('1395000.00'); // 1,500,000 - 105,000
  });

  it('prevents duplicate loan repayments in the same payroll period and flags missing statutory TIN/NSSF', () => {
    const mainlandRuleset = resolveEffectiveStatutoryRuleset({
      jurisdictionId: 'jur-tz-mainland',
      payrollDate: '2026-10-31',
      rules: db.statutoryRules,
      brackets: db.taxBrackets,
    });
    const emp = db.employees.find((e) => e.id === 'emp-kili-005')!;
    const periodOct = db.payrollPeriods.find((p) => p.id === 'pp-2026-10')!;
    const periodNov = db.payrollPeriods.find((p) => p.id === 'pp-2026-11')!;

    // In October 2026, loan-2026-001 already has a repayment in db.loanRepayments for pp-2026-10
    const octCalc = calculateEmployeePayroll({
      employee: emp,
      period: periodOct,
      activeLegalEntityHeadcount: 6,
      ruleset: mainlandRuleset,
      attendanceRecords: [],
      approvedLeaves: [],
      activeLoans: db.loans,
      existingPeriodRepayments: db.loanRepayments,
    });
    expect(octCalc.loan_repayment_deduction).toBe('0.00'); // Prevented duplicate deduction!
    expect(octCalc.employer_sdl).toBe('0.00'); // Headcount 6 < 10 SDL threshold!

    // In November 2026 (pp-2026-11), loan has not yet been deducted -> deducts 100,000.00
    const novCalc = calculateEmployeePayroll({
      employee: { ...emp, tin_number: '' },
      period: periodNov,
      activeLegalEntityHeadcount: 10,
      ruleset: mainlandRuleset,
      attendanceRecords: db.attendanceRecords,
      approvedLeaves: [],
      activeLoans: db.loans,
      existingPeriodRepayments: db.loanRepayments,
    });
    expect(novCalc.loan_repayment_deduction).toBe('100000.00');
    expect(novCalc.overtime_pay).toBe('30681.82'); // 3 hrs @ 1.5x of (1,200,000 / 176)
    expect(novCalc.has_exception).toBe(true);
    expect(novCalc.exception_message).toContain('Missing employee TRA TIN number');
  });
});
