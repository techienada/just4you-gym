export function authEmailForUsername(username) {
  const normalized = String(username || "").trim().toLowerCase();
  if (normalized === "owner" || normalized === "j4y.demo.owner") return "just4youladiesgym@gmail.com";
  const safeLocal = normalized.replace(/[^a-z0-9._-]/g, (character) => `_${character.codePointAt(0).toString(16)}_`);
  const suffix = /[^a-z0-9._-]/.test(normalized) ? `-${Array.from(new TextEncoder().encode(normalized), (byte) => byte.toString(16).padStart(2, "0")).join("")}` : "";
  return `${safeLocal}${suffix}@login.just4you.invalid`;
}
