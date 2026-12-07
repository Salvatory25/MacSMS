// ============================================================================
// MACROLL AUTHORITATIVE STATUTORY COMPLIANCE & PAYROLL CALCULATION ENGINE
// ============================================================================
// 1. NEVER uses IEEE-754 floating-point math; all calculations use Decimal.js
//    configured with ROUND_HALF_UP matching PostgreSQL NUMERIC(15,2).
// 2. NEVER hardcodes tax rates in UI components; all rates and brackets are
//    resolved dynamically from effective-dated, VERIFIED & APPROVED statutory
//    rules in the database (Mainland Tanzania, Zanzibar, and future countries).
// 3. Separates employee statutory deductions (PAYE, NSSF/ZSSF Employee, HESLB)
//    from employer statutory contributions (NSSF/ZSSF Employer, SDL, WCF).

import Decimal from 'decimal.js';
import {
  StatutoryRule,
  TaxBracket,
  Employee,
  AttendanceRecord,
  LeaveRequest,
  LeaveType,
  EmployeeLoan,
  LoanRepayment,
  PayrollPeriod,
  CurrencyCode,
} from '@/types/database';
import { toDecimal, toFixed2 } from '@/utils/formatters';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface StatutoryRuleLookupInput {
  jurisdictionId: string;
  payrollDate: string; // YYYY-MM-DD
  rules: StatutoryRule[];
  brackets: TaxBracket[];
}

export interface ResolvedStatutoryRuleset {
  jurisdictionId: string;
  payrollDate: string;
  incomeTaxRule: StatutoryRule;
  incomeTaxBrackets: TaxBracket[];
  employeePensionRule: StatutoryRule;
  employerPensionRule: StatutoryRule;
  sdlRule: StatutoryRule;
  wcfRule?: StatutoryRule;
  heslbRule: StatutoryRule;
}

export interface EmployeePayrollInput {
  employee: Employee;
  period: PayrollPeriod;
  activeLegalEntityHeadcount: number;
  ruleset: ResolvedStatutoryRuleset;
  attendanceRecords: AttendanceRecord[];
  approvedLeaves: Array<{ request: LeaveRequest; leaveType: LeaveType }>;
  activeLoans: EmployeeLoan[];
  existingPeriodRepayments: LoanRepayment[];
  bonusAmount?: string | number;
  commissionAmount?: string | number;
  retroactiveAdjustment?: string | number;
  otherTaxableEarnings?: string | number;
  otherNonTaxableEarnings?: string | number;
  otherVoluntaryDeductions?: string | number;
  standardMonthlyHours?: string | number;
  standardWorkingDays?: string | number;
}

export interface EmployeePayrollCalculationResult {
  employee_id: string;
  employee_number: string;
  full_name: string;
  department_id: string;
  branch_id: string;
  currency_code: CurrencyCode;

  paid_days: string;
  unpaid_leave_days: string;
  overtime_normal_hours: string;
  overtime_holiday_hours: string;

  basic_salary: string;
  housing_allowance: string;
  transport_allowance: string;
  communication_allowance: string;
  medical_allowance: string;
  overtime_pay: string;
  bonus_pay: string;
  commission_pay: string;
  retroactive_adjustment: string;
  other_taxable_earnings: string;
  other_nontaxable_earnings: string;
  unpaid_leave_deduction: string;
  gross_pay: string;
  gross_taxable_emoluments: string;

  employee_pension: string;
  taxable_income: string;
  paye_tax: string;
  heslb_deduction: string;
  loan_repayment_deduction: string;
  other_deductions: string;
  total_deductions: string;
  net_pay: string;

  employer_pension: string;
  employer_sdl: string;
  employer_wcf: string;
  total_employer_contributions: string;
  total_employer_cost: string;

  has_exception: boolean;
  exception_message?: string;
  applied_rule_versions: Record<string, { rule_code: string; version: number; rate: string; source: string }>;
}

/**
 * Resolves the exact effective-dated, VERIFIED, and APPROVED statutory rules
 * for a jurisdiction on a given payroll date. Refuses to activate unverified
 * or unsupported country rules for production payroll.
 */
export function resolveEffectiveStatutoryRuleset(input: StatutoryRuleLookupInput): ResolvedStatutoryRuleset {
  const { jurisdictionId, payrollDate, rules, brackets } = input;

  const isEffectiveAndVerified = (r: StatutoryRule): boolean => {
    if (r.jurisdiction_id !== jurisdictionId) return false;
    if (!r.is_active) return false;
    if (r.verification_status !== 'VERIFIED' || r.approval_status !== 'APPROVED') return false;
    if (r.effective_from > payrollDate) return false;
    if (r.effective_to && r.effective_to < payrollDate) return false;
    return true;
  };

  const pickLatestRule = (
    category: StatutoryRule['category'],
    obligationType: StatutoryRule['obligation_type']
  ): StatutoryRule | undefined => {
    return rules
      .filter((r) => r.category === category && r.obligation_type === obligationType && isEffectiveAndVerified(r))
      .sort((a, b) => {
        if (b.effective_from !== a.effective_from) {
          return b.effective_from.localeCompare(a.effective_from);
        }
        return b.version_number - a.version_number;
      })[0];
  };

  const incomeTaxRule = pickLatestRule('INCOME_TAX', 'EMPLOYEE_DEDUCTION');
  const employeePensionRule = pickLatestRule('PENSION', 'EMPLOYEE_DEDUCTION');
  const employerPensionRule = pickLatestRule('PENSION', 'EMPLOYER_CONTRIBUTION');
  const sdlRule = pickLatestRule('SKILLS_LEVY', 'EMPLOYER_CONTRIBUTION');
  const wcfRule = pickLatestRule('WORKERS_COMPENSATION', 'EMPLOYER_CONTRIBUTION');
  const heslbRule = pickLatestRule('STUDENT_LOAN', 'EMPLOYEE_DEDUCTION');

  if (!incomeTaxRule || !employeePensionRule || !employerPensionRule || !sdlRule || !heslbRule) {
    throw new Error(
      `COMPLIANCE_PROTECTION_ERROR: Jurisdiction "${jurisdictionId}" does not have a complete set of VERIFIED and APPROVED statutory rules effective on ${payrollDate}. Unverified country calculations cannot be activated for production payroll.`
    );
  }

  const incomeTaxBrackets = brackets
    .filter((b) => b.rule_version_id === incomeTaxRule.id)
    .sort((a, b) => a.bracket_order - b.bracket_order);

  if (incomeTaxBrackets.length === 0) {
    throw new Error(
      `COMPLIANCE_PROTECTION_ERROR: No progressive PAYE tax brackets configured for rule ${incomeTaxRule.rule_code}.`
    );
  }

  return {
    jurisdictionId,
    payrollDate,
    incomeTaxRule,
    incomeTaxBrackets,
    employeePensionRule,
    employerPensionRule,
    sdlRule,
    wcfRule,
    heslbRule,
  };
}

/**
 * Computes Tanzania PAYE using exact progressive tax brackets and Decimal arithmetic.
 */
export function calculateProgressivePaye(
  taxableIncomeInput: string | number | Decimal,
  brackets: TaxBracket[],
  isPrimaryEmployment = true
): string {
  const taxableIncome = toDecimal(taxableIncomeInput).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (taxableIncome.lte(0)) {
    return '0.00';
  }

  // Secondary employment taxed at highest marginal bracket (30% per TRA Income Tax Act)
  if (!isPrimaryEmployment) {
    const topRate = brackets.length > 0 ? toDecimal(brackets[brackets.length - 1].marginal_rate_percentage) : new Decimal(30);
    return toFixed2(taxableIncome.mul(topRate).div(100));
  }

  const sortedBrackets = [...brackets].sort((a, b) => a.bracket_order - b.bracket_order);
  let matchedBracket: TaxBracket | undefined;

  for (const bracket of sortedBrackets) {
    const min = toDecimal(bracket.min_income);
    const max = bracket.max_income !== null ? toDecimal(bracket.max_income) : null;

    if (bracket.bracket_order === 1 && taxableIncome.gte(min) && (max === null || taxableIncome.lte(max))) {
      matchedBracket = bracket;
      break;
    }
    if (taxableIncome.gt(min) && (max === null || taxableIncome.lte(max))) {
      matchedBracket = bracket;
      break;
    }
  }

  if (!matchedBracket) {
    return '0.00';
  }

  const baseTax = toDecimal(matchedBracket.base_tax_amount);
  const minIncome = toDecimal(matchedBracket.min_income);
  const marginalRate = toDecimal(matchedBracket.marginal_rate_percentage).div(100);

  const excessIncome = Decimal.max(taxableIncome.minus(minIncome), 0);
  const paye = baseTax.plus(excessIncome.mul(marginalRate));

  return toFixed2(Decimal.max(paye, 0));
}

/**
 * Authoritative Employee Payroll Calculation (mirrors PostgreSQL `execute_server_payroll_calculation`)
 */
export function calculateEmployeePayroll(input: EmployeePayrollInput): EmployeePayrollCalculationResult {
  const {
    employee,
    period,
    activeLegalEntityHeadcount,
    ruleset,
    attendanceRecords,
    approvedLeaves,
    activeLoans,
    existingPeriodRepayments,
  } = input;

  const standardMonthlyHours = toDecimal(input.standardMonthlyHours ?? 176);
  const standardWorkingDays = toDecimal(input.standardWorkingDays ?? 22);

  const basicSalary = toDecimal(employee.basic_salary);
  const housingAllowance = toDecimal(employee.housing_allowance);
  const transportAllowance = toDecimal(employee.transport_allowance);
  const communicationAllowance = toDecimal(employee.communication_allowance);
  const medicalAllowance = toDecimal(employee.medical_allowance);
  const bonusPay = toDecimal(input.bonusAmount ?? 0);
  const commissionPay = toDecimal(input.commissionAmount ?? 0);
  const retroactiveAdjustment = toDecimal(input.retroactiveAdjustment ?? 0);
  const otherTaxableEarnings = toDecimal(input.otherTaxableEarnings ?? 0);
  const otherNonTaxableEarnings = toDecimal(input.otherNonTaxableEarnings ?? 0);
  const otherDeductions = toDecimal(input.otherVoluntaryDeductions ?? 0);

  // 1. Approved Overtime Calculation (Normal 1.5x, Holiday 2.0x per Tanzania ELRA Cap 366)
  let otNormalHours = new Decimal(0);
  let otHolidayHours = new Decimal(0);

  for (const rec of attendanceRecords) {
    if (
      rec.employee_id === employee.id &&
      rec.overtime_approved &&
      rec.attendance_date >= period.start_date &&
      rec.attendance_date <= period.end_date
    ) {
      otNormalHours = otNormalHours.plus(toDecimal(rec.overtime_normal_hours));
      otHolidayHours = otHolidayHours.plus(toDecimal(rec.overtime_holiday_hours));
    }
  }

  const hourlyRate = basicSalary.div(standardMonthlyHours);
  const overtimePay = otNormalHours
    .mul(hourlyRate)
    .mul(new Decimal('1.5'))
    .plus(otHolidayHours.mul(hourlyRate).mul(new Decimal('2.0')))
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 2. Approved Unpaid Leave Deduction
  let unpaidLeaveDays = new Decimal(0);
  for (const item of approvedLeaves) {
    if (
      item.request.employee_id === employee.id &&
      item.request.status === 'APPROVED' &&
      !item.leaveType.is_paid &&
      item.request.start_date <= period.end_date &&
      item.request.end_date >= period.start_date
    ) {
      unpaidLeaveDays = unpaidLeaveDays.plus(toDecimal(item.request.total_days));
    }
  }

  const dailyRate = basicSalary.div(standardWorkingDays);
  const unpaidLeaveDeduction = dailyRate.mul(unpaidLeaveDays).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const paidDays = Decimal.max(standardWorkingDays.minus(unpaidLeaveDays), 0);

  // 3. Gross Earnings & Chargeable Gross Emoluments
  const grossPay = basicSalary
    .plus(housingAllowance)
    .plus(transportAllowance)
    .plus(communicationAllowance)
    .plus(medicalAllowance)
    .plus(overtimePay)
    .plus(bonusPay)
    .plus(commissionPay)
    .plus(retroactiveAdjustment)
    .plus(otherTaxableEarnings)
    .plus(otherNonTaxableEarnings)
    .minus(unpaidLeaveDeduction)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const grossTaxableEmoluments = Decimal.max(
    grossPay.minus(otherNonTaxableEarnings),
    0
  ).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 4. Statutory Employee Pension (NSSF 10% Mainland / ZSSF 7% Zanzibar)
  const eePensionRate = toDecimal(ruleset.employeePensionRule.rate_percentage).div(100);
  const employeePension = grossTaxableEmoluments
    .mul(eePensionRate)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 5. Chargeable Taxable Income (After Employee Statutory Pension Deduction)
  const taxableIncome = Decimal.max(
    grossTaxableEmoluments.minus(employeePension),
    0
  ).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 6. Progressive PAYE Tax
  const payeTaxStr = calculateProgressivePaye(
    taxableIncome,
    ruleset.incomeTaxBrackets,
    employee.is_primary_employment
  );
  const payeTax = toDecimal(payeTaxStr);

  // 7. HESLB Higher Education Student Loan (15% of Basic Salary for beneficiaries)
  const heslbRate = toDecimal(ruleset.heslbRule.rate_percentage).div(100);
  const heslbDeduction = employee.has_heslb_loan
    ? basicSalary.mul(heslbRate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    : new Decimal(0);

  // 8. Active Loan Repayments (Prevent Duplicate Repayments in Same Period!)
  let loanRepaymentDeduction = new Decimal(0);
  for (const loan of activeLoans) {
    if (
      loan.employee_id === employee.id &&
      loan.status === 'ACTIVE' &&
      loan.start_repayment_date <= period.end_date
    ) {
      const alreadyDeductedThisPeriod = existingPeriodRepayments.some(
        (rep) => rep.loan_id === loan.id && rep.payroll_period_id === period.id
      );
      if (!alreadyDeductedThisPeriod) {
        const remaining = Decimal.max(
          toDecimal(loan.total_repayable_amount).minus(toDecimal(loan.total_repaid_amount)),
          0
        );
        if (remaining.gt(0)) {
          const installment = Decimal.min(toDecimal(loan.monthly_installment), remaining);
          loanRepaymentDeduction = loanRepaymentDeduction.plus(installment);
        }
      }
    }
  }
  loanRepaymentDeduction = loanRepaymentDeduction.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 9. Total Employee Deductions & Net Pay
  const totalDeductions = employeePension
    .plus(payeTax)
    .plus(heslbDeduction)
    .plus(loanRepaymentDeduction)
    .plus(otherDeductions)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const netPay = grossPay.minus(totalDeductions).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 10. Employer Statutory Contributions (Separated from Employee Salary!)
  const erPensionRate = toDecimal(ruleset.employerPensionRule.rate_percentage).div(100);
  const employerPension = grossTaxableEmoluments
    .mul(erPensionRate)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const sdlMinHeadcount = ruleset.sdlRule.min_employer_headcount ?? 10;
  const sdlRate = toDecimal(ruleset.sdlRule.rate_percentage).div(100);
  const employerSdl =
    activeLegalEntityHeadcount >= sdlMinHeadcount
      ? grossTaxableEmoluments.mul(sdlRate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new Decimal(0);

  const wcfRate = ruleset.wcfRule ? toDecimal(ruleset.wcfRule.rate_percentage).div(100) : new Decimal(0);
  const employerWcf = grossTaxableEmoluments
    .mul(wcfRate)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const totalEmployerContributions = employerPension
    .plus(employerSdl)
    .plus(employerWcf)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const totalEmployerCost = grossPay
    .plus(totalEmployerContributions)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // 11. Compliance & Statutory Exception Validation
  const exceptions: string[] = [];
  if (!employee.tin_number || employee.tin_number.trim() === '') {
    exceptions.push('Missing employee TRA TIN number');
  }
  if (!employee.nssf_number || employee.nssf_number.trim() === '') {
    exceptions.push('Missing NSSF/ZSSF member number');
  }
  if (
    employee.payment_method === 'BANK_TRANSFER' &&
    (!employee.bank_account_number || employee.bank_account_number.trim() === '')
  ) {
    exceptions.push('Missing bank account number for EFT disbursement');
  }
  if (basicSalary.gt(0) && netPay.lt(basicSalary.div(3))) {
    exceptions.push('Net take-home pay is below statutory 1/3 basic salary threshold (ELRA Section 28)');
  }

  return {
    employee_id: employee.id,
    employee_number: employee.employee_number,
    full_name: employee.full_name,
    department_id: employee.department_id,
    branch_id: employee.branch_id,
    currency_code: employee.currency_code,

    paid_days: toFixed2(paidDays),
    unpaid_leave_days: toFixed2(unpaidLeaveDays),
    overtime_normal_hours: toFixed2(otNormalHours),
    overtime_holiday_hours: toFixed2(otHolidayHours),

    basic_salary: toFixed2(basicSalary),
    housing_allowance: toFixed2(housingAllowance),
    transport_allowance: toFixed2(transportAllowance),
    communication_allowance: toFixed2(communicationAllowance),
    medical_allowance: toFixed2(medicalAllowance),
    overtime_pay: toFixed2(overtimePay),
    bonus_pay: toFixed2(bonusPay),
    commission_pay: toFixed2(commissionPay),
    retroactive_adjustment: toFixed2(retroactiveAdjustment),
    other_taxable_earnings: toFixed2(otherTaxableEarnings),
    other_nontaxable_earnings: toFixed2(otherNonTaxableEarnings),
    unpaid_leave_deduction: toFixed2(unpaidLeaveDeduction),
    gross_pay: toFixed2(grossPay),
    gross_taxable_emoluments: toFixed2(grossTaxableEmoluments),

    employee_pension: toFixed2(employeePension),
    taxable_income: toFixed2(taxableIncome),
    paye_tax: toFixed2(payeTax),
    heslb_deduction: toFixed2(heslbDeduction),
    loan_repayment_deduction: toFixed2(loanRepaymentDeduction),
    other_deductions: toFixed2(otherDeductions),
    total_deductions: toFixed2(totalDeductions),
    net_pay: toFixed2(netPay),

    employer_pension: toFixed2(employerPension),
    employer_sdl: toFixed2(employerSdl),
    employer_wcf: toFixed2(employerWcf),
    total_employer_contributions: toFixed2(totalEmployerContributions),
    total_employer_cost: toFixed2(totalEmployerCost),

    has_exception: exceptions.length > 0,
    exception_message: exceptions.length > 0 ? exceptions.join('; ') : undefined,
    applied_rule_versions: {
      paye: {
        rule_code: ruleset.incomeTaxRule.rule_code,
        version: ruleset.incomeTaxRule.version_number,
        rate: 'PROGRESSIVE',
        source: ruleset.incomeTaxRule.source_reference,
      },
      pension_ee: {
        rule_code: ruleset.employeePensionRule.rule_code,
        version: ruleset.employeePensionRule.version_number,
        rate: ruleset.employeePensionRule.rate_percentage,
        source: ruleset.employeePensionRule.source_reference,
      },
      pension_er: {
        rule_code: ruleset.employerPensionRule.rule_code,
        version: ruleset.employerPensionRule.version_number,
        rate: ruleset.employerPensionRule.rate_percentage,
        source: ruleset.employerPensionRule.source_reference,
      },
      sdl: {
        rule_code: ruleset.sdlRule.rule_code,
        version: ruleset.sdlRule.version_number,
        rate: ruleset.sdlRule.rate_percentage,
        source: ruleset.sdlRule.source_reference,
      },
    },
  };
}
