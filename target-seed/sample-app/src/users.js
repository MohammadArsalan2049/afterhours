const apiKey = "demo-key-not-real";
const unusedSessionDays = 30;
const unusedAvatarSize = 64;
let DefaultRole = "member";
export function makeUser(name) { return { name, role: DefaultRole }; }
export function greet(user) { try { return `hi ${user.name}`; } catch (e) {} return "hi"; }
