import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://just4youladiesgym.com",
  "https://www.just4youladiesgym.com",
  "https://just4you-gym-tau.vercel.app",
  "https://just4you-9cxbw7ayc-justforyougym.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://192.168.0.107:5173",
]);

function corsHeaders(request: Request) {
  const origin = request.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "null",
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function json(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(request), "Content-Type": "application/json" } });
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return json(request, { error: "Origin not allowed." }, 403);
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, { error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authorization) return json(request, { error: "Password reset service is not configured." }, 500);

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await callerClient.auth.getUser();
  if (authError || !authData.user) return json(request, { error: "Sign in again before resetting a password." }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: owner, error: ownerError } = await admin.from("members")
    .select("id,role,is_archived")
    .eq("auth_user_id", authData.user.id)
    .maybeSingle();
  if (ownerError || owner?.role !== "owner" || owner.is_archived) return json(request, { error: "Only the active owner can reset member passwords." }, 403);

  let input: { member_id?: string; password?: string };
  try { input = await request.json(); } catch { return json(request, { error: "Invalid request." }, 400); }
  const memberId = String(input.member_id || "");
  const password = String(input.password || "");
  if (!memberId || password.length < 8 || password.length > 1024) return json(request, { error: "Choose an account and use a password between 8 and 1024 characters." }, 400);

  const { data: member, error: memberError } = await admin.from("members")
    .select("id,role,auth_user_id,is_archived")
    .eq("id", memberId)
    .maybeSingle();
  if (memberError || !member || !["member", "trainer"].includes(member.role) || !member.auth_user_id || member.is_archived) {
    return json(request, { error: "Account not found or not linked to Supabase Auth yet." }, 404);
  }

  const { data: existingAuth, error: authLookupError } = await admin.auth.admin.getUserById(member.auth_user_id);
  if (authLookupError || !existingAuth.user) return json(request, { error: "Could not validate the member's login." }, 503);
  const { error: resetError } = await admin.auth.admin.updateUserById(member.auth_user_id, {
    password,
    app_metadata: { ...existingAuth.user.app_metadata, just4you_legacy_login_disabled: true },
  });
  if (resetError) return json(request, { error: resetError.message }, 400);

  const { error: auditError } = await admin.from("account_password_reset_audit").insert({
    member_id: member.id,
    changed_by: authData.user.id,
  });
  if (auditError) return json(request, { success: true, warning: "Password changed, but the audit record could not be saved. Contact support." });

  return json(request, { success: true });
});

