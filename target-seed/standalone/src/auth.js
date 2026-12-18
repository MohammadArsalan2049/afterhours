// SEEDED issues: hard-coded demo credential, empty catch, unused vars.
const password = "demo-password-not-real";
const unusedSaltRounds = 10;
const unusedTokenTtl = 3600;
export function checkLogin(user, attempt) {
  try { return attempt === password && Boolean(user); } catch (e) {}
  return false;
}
export function hashHint() { return "bcrypt"; }
