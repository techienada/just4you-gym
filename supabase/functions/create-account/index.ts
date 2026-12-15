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

function getCorsHeaders(request: Request) {
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = allowedOrigins.has(origin) ? origin : "null";
  return {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
}

function json(body: unknown, status = 200, request?: Request) {
  return new Response(JSON.stringify(body), { status, headers: { ...(request ? getCorsHeaders(request) : {}), "Content-Type": "application/json" } });
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed." }, 403, request);
  if (request.method === "OPTIONS") return new Response("ok", { headers: getCorsHeaders(request) });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, request);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authorization) return json({ error: "Account service is not configured." }, 500, request);

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await callerClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "Sign in again before creating an account." }, 401, request);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: caller, error: callerError } = await admin.from("members").select("id,role,full_name,gym_id,is_archived").eq("auth_user_id", authData.user.id).maybeSingle();
  if (callerError || !caller || caller.is_archived || !["owner", "trainer"].includes(caller.role)) return json({ error: "Only active staff can create accounts." }, 403, request);

  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400, request); }
  const username = String(input.username || "").trim();
  const password = String(input.password || "");
  const requestedRole = String(input.role || "member");
  const role = caller.role === "owner" && requestedRole === "trainer" ? "trainer" : "member";
  if (caller.role === "trainer" && requestedRole !== "member") return json({ error: "Trainers can create member accounts only." }, 403, request);
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return json({ error: "Username must be 3â€“40 characters using letters, numbers, dots, underscores, or hyphens." }, 400, request);
  if (password.length < 8) return json({ error: "Use a password with at least 8 characters." }, 400, request);
  const { data: existing, error: existingError } = await admin.from("members").select("id").ilike("username", username).eq("is_archived", false).maybeSingle();
  if (existingError) return json({ error: "Could not verify username availability." }, 500, request);
  if (existing) return json({ error: "That username is already in use." }, 409, request);

  const email = `${username.toLowerCase()}@login.just4you.invalid`;
  const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username } });
  if (createError || !created.user) return json({ error: createError?.message || "Could not create the login." }, 400, request);

  const fullName = String(input.full_name || "").trim() || (role === "trainer" ? `Trainer Â· ${username}` : username);
  const memberPayload = {
    full_name: fullName,
    username,
    password: null,
    is_archived: false,
    role,
    auth_user_id: created.user.id,
    gym_id: caller.gym_id,
    fee_status: role === "trainer" ? "paid" : caller.role === "trainer" ? "unpaid" : String(input.fee_status || "unpaid"),
    fee_amount: Number(input.fee_amount || 0),
    expiry_date: input.expiry_date || null,
    package_type: input.package_type || null,
    phone: input.phone || null,
    age: input.age ? Number(input.age) : null,
    height: input.height ? Number(input.height) : null,
    weight: input.weight ? Number(input.weight) : null,
    goal: input.goal || null,
    join_date: new Date().toISOString().slice(0, 10),
    added_by_user_id: caller.id,
    added_by: caller.id,
    added_by_name: caller.full_name || (caller.role === "owner" ? "Just4You Owner" : "Trainer"),
    added_by_role: caller.role,
  };
  const { data: member, error: profileError } = await admin.from("members").insert(memberPayload).select("id,full_name,username,role,gym_id,added_by_user_id").single();
  if (profileError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(created.user.id);
    if (cleanupError) return json({ error: "Profile creation failed and the Auth account could not be removed. Contact the owner before retrying." }, 500, request);
    return json({ error: profileError.message }, 400, request);
  }
  return json({ member }, 200, request);
});




