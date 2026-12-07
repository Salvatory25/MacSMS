# MacRoll Production Deployment Guide

## 1. Prerequisites
- A dedicated **Supabase Cloud Project** (PostgreSQL 17) for MacRoll (do not share databases with unrelated applications).
- **Vercel** or Cloudflare Pages account for frontend hosting.
- **GitHub** repository connected to your deployment pipeline.

---

## 2. Database & Edge Function Deployment (Supabase)

1. Link your dedicated MacRoll Supabase project:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-macroll-project-ref>
   ```
2. Push all 4 database migrations (`supabase/migrations/20261121000001` through `20261121000004`):
   ```bash
   npx supabase db push
   ```
3. Configure Edge Function secrets (Server-only; never expose in frontend `.env`):
   ```bash
   npx supabase secrets set SMS_PROVIDER_API_KEY=<your-beem-or-africastalking-key>
   npx supabase secrets set SMS_SENDER_ID=MACROLL
   npx supabase secrets set PAYMENT_WEBHOOK_SECRET=<your-mobile-money-webhook-secret>
   npx supabase secrets set SMTP_API_KEY=<your-resend-or-sendgrid-key>
   ```
4. Deploy Edge Functions:
   ```bash
   npx supabase functions deploy payroll-engine
   npx supabase functions deploy notification-dispatcher
   ```

---

## 3. Frontend Deployment (Vercel)

1. Import the GitHub repository into Vercel.
2. Framework Preset: **Vite**
3. Build Command: `npm run build`
4. Output Directory: `dist`
5. Set Environment Variables in Vercel:
   - `VITE_SUPABASE_URL=https://<your-macroll-project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<your-publishable-anon-key>`
   - `VITE_APP_ENV=production`
   - `VITE_DEFAULT_COUNTRY=TZ`
   - `VITE_DEFAULT_CURRENCY=TZS`
6. Deploy and verify TLS/HTTPS and Supabase Auth redirect URLs.
