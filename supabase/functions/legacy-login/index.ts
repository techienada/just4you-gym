import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://just4youladiesgym.com",
  "https://www.just4youladiesgym.com",
  "https://just4you-gym-tau.vercel.app",
  "https://just4you-9cxbw7ayc-justforyougym.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function authEmailForUsername(username: string) {
  const normalized = username.trim().toLowerCase();
  const safeLocal = normalized.replace(/[^a-z0-9._-]/g, (character) => `_${character.codePointAt(0)!.toString(16)}_`);
  const suffix = /[^a-z0-9._-]/.test(normalized)
    ? `-${Array.from(new TextEncoder().encode(normalized), (byte) => byte.toString(16).padStart(2, "0")).join("")}`
    : "";
  return `${safeLocal}${suffix}@login.just4you.invalid`;
}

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

function equalSecret(left: string, right: string) {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) difference |= (a[i] || 0) ^ (b[i] || 0);
  return difference === 0;
}

function randomPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return json(request, { error: "Invalid username or password." }, 403);
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, { error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json(request, { error: "Login service is not configured." }, 500);

  let input: { username?: string; password?: string };
  try { input = await request.json(); } catch { return json(request, { error: "Invalid request." }, 400); }
  const username = String(input.username || "").trim();
  const password = String(input.password || "");
  if (!username || username.length > 100 || !password || password.length > 1024) {
    return json(request, { error: "Invalid username or password." }, 401);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: member, error: memberError } = await admin.from("members")
    .select("id,auth_user_id,full_name,username,role,gym_id,added_by,added_by_user_id,added_by_name,added_by_role,phone,age,height,weight,goal,join_date,expiry_date,fee_status,fee_amount,fee_paid_date,package_type,payment_status,last_payment_date,last_payment_amount,created_at,password")
    .ilike("username", username.replace(/[\\%_]/g, "\\$&"))
    .maybeSingle();
  if (memberError || !member) {
    return json(request, { error: "Invalid username or password." }, 401);
  }
  if (!member.auth_user_id) {
    return json(request, { error: "Invalid username or password." }, 401);
  }

  const { data: authResult, error: authLookupError } = await admin.auth.admin.getUserById(member.auth_user_id);
  if (authLookupError || !authResult.user) return json(request, { error: "Could not validate this account. Contact the owner." }, 503);
  const metadata = authResult.user.app_metadata || {};
  const isLegacyBridgeAccount = metadata.just4you_legacy_password_login_member_id === member.id;
  const isDisabled = metadata.just4you_legacy_login_disabled === true;
  if (!isLegacyBridgeAccount || isDisabled) return json(request, { error: "Invalid username or password." }, 401);

  const blockedUntil = Date.parse(String(metadata.just4you_legacy_login_blocked_until || ""));
  if (Number.isFinite(blockedUntil) && blockedUntil > Date.now()) {
    return json(request, { error: "Too many attempts. Try again later or contact the owner." }, 429);
  }
  if (typeof member.password !== "string" || !equalSecret(member.password, password)) {
    const failures = Number(metadata.just4you_legacy_login_failures || 0) + 1;
    const backoffStep = Math.max(0, Math.floor((failures - 5) / 5));
    const lockMs = failures < 5 ? 0 : Math.min(30 * 60 * 1000 * (2 ** backoffStep), 24 * 60 * 60 * 1000);
    const nextMetadata = { ...metadata, just4you_legacy_login_failures: failures };
    if (lockMs) nextMetadata.just4you_legacy_login_blocked_until = new Date(Date.now() + lockMs).toISOString();
    await admin.auth.admin.updateUserById(member.auth_user_id, { app_metadata: nextMetadata });
    return json(request, { error: "Invalid username or password." }, 401);
  }

  const temporaryPassword = randomPassword();
  const nextMetadata = { ...metadata };
  delete nextMetadata.just4you_legacy_login_failures;
  delete nextMetadata.just4you_legacy_login_blocked_until;
  const { error: passwordError } = await admin.auth.admin.updateUserById(member.auth_user_id, {
    password: temporaryPassword,
    app_metadata: nextMetadata,
  });
  if (passwordError) return json(request, { error: "Could not start a secure session. Try again or contact the owner." }, 503);

  const loginClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: login, error: loginError } = await loginClient.auth.signInWithPassword({
    email: authEmailForUsername(member.username),
    password: temporaryPassword,
  });
  if (loginError || !login.session) return json(request, { error: "Could not start a secure session. Try again or contact the owner." }, 503);

  const { password: _legacyPassword, ...profile } = member;
  return json(request, {
    session: { access_token: login.session.access_token, refresh_token: login.session.refresh_token },
    profile,
  });
});
