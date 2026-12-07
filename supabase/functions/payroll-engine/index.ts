// ============================================================================
// MACROLL SUPABASE EDGE FUNCTION: payroll-engine
// Authoritative Server-Side Payroll Execution, Approval & Finalization API
// ============================================================================
// Executes PostgreSQL stored procedures (`execute_server_payroll_calculation`,
// `approve_server_payroll_run`, `finalize_server_payroll_run`) under the
// caller's authenticated JWT context so RLS and RBAC are strictly enforced.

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
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action, payroll_run_id, comments } = body;

    if (!payroll_run_id || !action) {
      return new Response(JSON.stringify({ error: 'payroll_run_id and action are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let rpcResult;
    if (action === 'CALCULATE') {
      rpcResult = await supabase.rpc('execute_server_payroll_calculation', {
        p_payroll_run_id: payroll_run_id,
        p_actor_user_id: user.id,
      });
    } else if (action === 'APPROVE') {
      rpcResult = await supabase.rpc('approve_server_payroll_run', {
        p_payroll_run_id: payroll_run_id,
        p_approver_user_id: user.id,
        p_comments: comments ?? 'Approved via Payroll Engine',
      });
    } else if (action === 'FINALIZE') {
      rpcResult = await supabase.rpc('finalize_server_payroll_run', {
        p_payroll_run_id: payroll_run_id,
        p_finalizer_user_id: user.id,
      });
    } else {
      return new Response(JSON.stringify({ error: `Unsupported action: ${action}` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (rpcResult.error) {
      return new Response(JSON.stringify({ error: rpcResult.error.message }), {
        status: 422,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ data: rpcResult.data }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal payroll engine error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
