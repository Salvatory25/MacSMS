// ============================================================================
// MACROLL SUPABASE CLIENT & ENVIRONMENT CONFIGURATION INSPECTOR
// ============================================================================
// Never exposes service_role credentials. Connects to the configured Supabase
// project via publishable anon key when configured, and reports exact missing
// environment variables for external integrations (Supabase, SMS, Payment, SMTP).

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isRemoteSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-publishable-anon-key')
);

export const supabaseClient: SupabaseClient | null = isRemoteSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface ExternalIntegrationStatus {
  id: string;
  name: string;
  category: 'DATABASE_AUTH' | 'SMS_GATEWAY' | 'MOBILE_MONEY_PAYMENT' | 'EMAIL_SMTP' | 'BIOMETRIC_DEVICE';
  isConfigured: boolean;
  requiredEnvVars: string[];
  providerExamples: string;
  fallbackBehavior: string;
}

export function getExternalIntegrationsStatus(): ExternalIntegrationStatus[] {
  return [
    {
      id: 'supabase_cloud',
      name: 'Supabase Cloud (PostgreSQL + Auth + Private Storage)',
      category: 'DATABASE_AUTH',
      isConfigured: isRemoteSupabaseConfigured,
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
      providerExamples: 'Supabase Managed PostgreSQL 17',
      fallbackBehavior:
        'Using local embedded PostgreSQL-compatible transactional engine with full RLS, RBAC, and immutable audit enforcement.',
    },
    {
      id: 'tanzania_sms_gateway',
      name: 'Tanzania Bulk SMS Gateway',
      category: 'SMS_GATEWAY',
      isConfigured: false,
      requiredEnvVars: ['SMS_PROVIDER_API_KEY', 'SMS_SENDER_ID'],
      providerExamples: 'Beem Africa / Africa’s Talking / NextSMS Tanzania',
      fallbackBehavior:
        'In-app notifications are delivered immediately; SMS dispatches are queued with status PROVIDER_UNCONFIGURED.',
    },
    {
      id: 'tanzania_mobile_money',
      name: 'Tanzania Mobile Money & EFT Payment Gateway',
      category: 'MOBILE_MONEY_PAYMENT',
      isConfigured: false,
      requiredEnvVars: ['PAYMENT_WEBHOOK_SECRET', 'PAYMENT_MERCHANT_ID'],
      providerExamples: 'M-Pesa, Tigo Pesa, Airtel Money, HaloPesa, Pesapal, Flutterwave, CRDB/NMB Host-to-Host EFT',
      fallbackBehavior:
        'Invoices and payment records remain in PENDING verification state until bank/M-Pesa reference is explicitly verified; never invents fake payment success.',
    },
    {
      id: 'transactional_email',
      name: 'Transactional Email Delivery (Payslip & Alerts)',
      category: 'EMAIL_SMTP',
      isConfigured: false,
      requiredEnvVars: ['SMTP_API_KEY', 'SMTP_FROM_ADDRESS'],
      providerExamples: 'Resend / SendGrid / Amazon SES',
      fallbackBehavior:
        'Payslips and official notices are published directly to Employee Self-Service Portal.',
    },
    {
      id: 'biometric_clock',
      name: 'Biometric Attendance Device Webhook Adapter',
      category: 'BIOMETRIC_DEVICE',
      isConfigured: false,
      requiredEnvVars: ['BIOMETRIC_WEBHOOK_TOKEN'],
      providerExamples: 'ZKTeco ADMS / Hikvision ISAPI',
      fallbackBehavior:
        'Web & Mobile ESS clock-in/clock-out and manager-verified attendance capture active.',
    },
  ];
}
