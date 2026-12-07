# MacRoll Environment Setup Guide

## 1. Local Development Environment
- **Node.js:** v20+ or v24+
- **Package Manager:** `npm`

```bash
npm install
npm run dev
```

## 2. Environment Variables (`.env.local`)
Copy `.env.example` to `.env.local`:

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Frontend | URL of your dedicated MacRoll Supabase project |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Publishable `anon` key (RLS enforced) |
| `VITE_DEFAULT_COUNTRY` | Frontend | Default country code (`TZ`) |
| `VITE_DEFAULT_CURRENCY` | Frontend | Default currency code (`TZS`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Only | Never place in frontend `.env`; used only in Supabase Edge environment |
| `SMS_PROVIDER_API_KEY` | Edge Secret | Beem Africa / Africa's Talking API key for SMS alerts |
| `SMS_SENDER_ID` | Edge Secret | Registered Tanzania Sender ID (e.g. `MACROLL`) |
| `PAYMENT_WEBHOOK_SECRET` | Edge Secret | Mobile Money / Pesapal / Flutterwave webhook signing secret |
| `SMTP_API_KEY` | Edge Secret | Resend / SendGrid API key for transactional email |

> **Important Security Note:** If external credentials (`VITE_SUPABASE_URL`, `SMS_PROVIDER_API_KEY`, `PAYMENT_WEBHOOK_SECRET`, `SMTP_API_KEY`) are not yet configured, MacRoll continues operating using its local transactional engine and transparently displays the configuration status in the **Platform Super Admin -> System Health & External Integration Registry** panel without inventing fake external transactions.
