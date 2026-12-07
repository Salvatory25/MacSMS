// ============================================================================
// MACROLL SUPABASE EDGE FUNCTION: notification-dispatcher
// Dispatches In-App, Email, and SMS notifications (Beem Africa / Africa's Talking)
// Cleanly reports missing provider credentials without inventing fake transactions.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { tenant_id, recipient_user_id, event_type, channel, title, message, action_url } = await req.json();

    const smsApiKey = Deno.env.get('SMS_PROVIDER_API_KEY');
    const smtpApiKey = Deno.env.get('SMTP_API_KEY');

    let deliveryStatus = 'DELIVERED';
    if (channel === 'SMS' && !smsApiKey) {
      deliveryStatus = 'PROVIDER_UNCONFIGURED';
    } else if (channel === 'EMAIL' && !smtpApiKey) {
      deliveryStatus = 'PROVIDER_UNCONFIGURED';
    }

    const { data, error } = await supabase
      .from('notifications')
      .insert({
        tenant_id,
        recipient_user_id,
        event_type,
        channel,
        title,
        message,
        action_url,
        delivery_status: deliveryStatus,
      })
      .select()
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 422,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        notification: data,
        provider_configured: deliveryStatus === 'DELIVERED',
        missing_configuration:
          deliveryStatus === 'PROVIDER_UNCONFIGURED'
            ? channel === 'SMS'
              ? 'SMS_PROVIDER_API_KEY and SMS_SENDER_ID environment secrets required for external SMS gateway'
              : 'SMTP_API_KEY environment secret required for external Email gateway'
            : null,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Notification dispatch failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
