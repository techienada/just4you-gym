import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

function authEmailForUsername(username) {
  const normalized = String(username || "").trim().toLowerCase();
  const safeLocal = normalized.replace(/[^a-z0-9._-]/g, (character) => `_${character.codePointAt(0).toString(16)}_`);
  const suffix = /[^a-z0-9._-]/.test(normalized) ? `-${Buffer.from(normalized, "utf8").toString("hex")}` : "";
  return `${safeLocal}${suffix}@login.just4you.invalid`;
}

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the shell before running this one-time migration.");
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: members, error: readError } = await admin
  .from("members")
  .select("id,username,password,role,auth_user_id")
  .in("role", ["owner", "trainer", "member"]);
if (readError) throw readError;
if (!(members || []).some((member) => member.role === "owner")) {
  throw new Error("No owner profile exists in members. Create or identify the real owner account before migration; this script will not create a temporary owner login.");
}

const pending = (members || []).filter((member) => !member.auth_user_id);
if (pending.some((member) => !member.username || !member.password)) {
  throw new Error("At least one legacy account is missing a username or password. Fix those rows before migrating.");
}

const authUsersByEmail = new Map();
const pageSize = 100;
for (let page = 1; ; page += 1) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: pageSize });
  if (error) throw new Error(`Could not safely check for an interrupted migration: ${error.message}`);
  for (const user of data.users) authUsersByEmail.set((user.email || "").toLowerCase(), user);
  if (data.users.length < pageSize) break;
}

console.log(`Migrating ${pending.length} legacy logins. Passwords are never printed; short-password accounts get private random Auth passwords while their original login remains in members temporarily.`);
for (const member of pending) {
  const email = authEmailForUsername(member.username);
  const needsLegacyPasswordBridge = member.password.length < 6;
  let authUser = authUsersByEmail.get(email);
  if (authUser) {
    const wasCreatedForThisMember = authUser.app_metadata?.just4you_migration_member_id === member.id;
    if (!wasCreatedForThisMember) {
      throw new Error(`An Auth account already uses the login for member ${member.id}, but it is not marked as this migration's account. Stop and resolve this account manually; no password or profile was changed.`);
    }
    const linkedElsewhere = (members || []).some((row) => row.auth_user_id === authUser.id && row.id !== member.id);
    if (linkedElsewhere) throw new Error(`The Auth account for member ${member.id} is already linked to another profile. Stop and resolve it manually.`);
    if (needsLegacyPasswordBridge && authUser.app_metadata?.just4you_legacy_password_login_member_id !== member.id) {
      throw new Error(`The interrupted Auth account for member ${member.id} was not created for the short-password bridge. Stop and resolve it manually before linking.`);
    }
  } else {
    const authPassword = needsLegacyPasswordBridge ? randomBytes(32).toString("base64url") : member.password;
    const appMetadata = { just4you_migration_member_id: member.id };
    if (needsLegacyPasswordBridge) appMetadata.just4you_legacy_password_login_member_id = member.id;
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: authPassword,
      email_confirm: true,
      user_metadata: { username: member.username },
      app_metadata: appMetadata,
    });
    if (createError || !created.user) {
      throw new Error(`Could not create Auth login for member ${member.id}: ${createError?.message || "unknown error"}. Passwords in members have not been cleared.`);
    }
    authUser = created.user;
    authUsersByEmail.set(email, authUser);
  }
  const { data: linkedRows, error: linkError } = await admin.from("members")
    .update({ auth_user_id: authUser.id })
    .eq("id", member.id)
    .is("auth_user_id", null)
    .select("id");
  if (linkError || !linkedRows?.length) {
    throw new Error(`Could not link Auth login for member ${member.id}: ${linkError?.message || "the profile was changed concurrently"}. The migration marker allows a safe retry; the original password is still in members.`);
  }
  console.log(`Migrated ${member.username}`);
}

console.log("Legacy login migration finished. Do not apply gym_complete_setup.sql until every short-password member has an owner-set Auth password; that final SQL clears legacy passwords.");

