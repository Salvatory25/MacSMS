// ============================================================================
// MACROLL DECIMAL-SAFE CURRENCY & DATE FORMATTERS
// ============================================================================
// Uses decimal.js to avoid IEEE-754 binary floating-point rounding bugs.

import Decimal from 'decimal.js';
import { CurrencyCode } from '@/types/database';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

const CURRENCY_META: Record<CurrencyCode, { symbol: string; locale: string }> = {
  TZS: { symbol: 'TZS', locale: 'en-TZ' },
  KES: { symbol: 'KES', locale: 'en-KE' },
  UGX: { symbol: 'UGX', locale: 'en-UG' },
  RWF: { symbol: 'RWF', locale: 'en-RW' },
  USD: { symbol: 'USD', locale: 'en-US' },
};

export function toDecimal(value: string | number | Decimal | null | undefined): Decimal {
  if (value === null || value === undefined || value === '') {
    return new Decimal(0);
  }
  try {
    return new Decimal(value);
  } catch {
    return new Decimal(0);
  }
}

export function toFixed2(value: string | number | Decimal | null | undefined): string {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function formatCurrency(
  amount: string | number | Decimal | null | undefined,
  currency: CurrencyCode = 'TZS',
  showDecimals = true
): string {
  const dec = toDecimal(amount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.TZS;
  const num = Number(dec.toFixed(2));
  const formatted = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(num);
  return `${meta.symbol} ${formatted}`;
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
