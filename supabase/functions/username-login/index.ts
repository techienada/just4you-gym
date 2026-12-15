import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://just4youladiesgym.com",
  "https://www.just4youladiesgym.com",
  "https://just4you-gym-tau.vercel.app",
  "https://just4you-9cxbw7ayc-justforyougym.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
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
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return json(request, { error: "Invalid username or password." }, 403);
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, { error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) return json(request, { error: "Login service is not configured." }, 500);

  let input: { username?: unknown; password?: unknown };
  try {
    input = await request.json();
  } catch {
    return json(request, { error: "Invalid username or password." }, 401);
  }
  const username = String(input.username || "").trim();
  const password = String(input.password || "");
  if (!username || username.length > 40 || !password || password.length > 1024) {
    return json(request, { error: "Invalid username or password." }, 401);
  }

  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const escapedUsername = username.replace(/[\\%_]/g, "\\$&");
  const { data: profile, error: profileError } = await admin.from("members")
    .select("id,auth_user_id,full_name,username,role,gym_id,added_by,added_by_user_id,added_by_name,added_by_role,phone,age,height,weight,goal,join_date,expiry_date,fee_status,fee_amount,fee_paid_date,package_type,payment_status,last_payment_date,last_payment_amount,created_at,is_archived")
    .ilike("username", escapedUsername)
    .eq("is_archived", false)
    .maybeSingle();
  if (profileError || !profile?.auth_user_id) return json(request, { error: "Invalid username or password." }, 401);

  const { data: account, error: accountError } = await admin.auth.admin.getUserById(profile.auth_user_id);
  if (accountError || !account.user?.email) return json(request, { error: "Could not sign in right now. Please try again." }, 503);

  const loginClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: login, error: loginError } = await loginClient.auth.signInWithPassword({ email: account.user.email, password });
  if (loginError || !login.session) return json(request, { error: "Invalid username or password." }, 401);

  const { is_archived: _isArchived, ...safeProfile } = profile;
  return json(request, {
    session: { access_token: login.session.access_token, refresh_token: login.session.refresh_token },
    profile: safeProfile,
  });
});
