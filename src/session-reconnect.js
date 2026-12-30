// A failed network refresh is not proof of a revoked session. Supabase owns
// token storage and refresh rotation; never copy tokens or invent a session.
const endedCodes = new Set([
  "session_not_found", "session_expired", "refresh_token_not_found",
  "refresh_token_already_used", "invalid_grant",
]);

export async function inspectSession(auth) {
  try {
    const { data, error } = await auth.getSession();
    if (!error) return { ready: true, user: data?.session?.user ?? null };
    if (error.name === "AuthSessionMissingError" || endedCodes.has(error.code)) {
      return { ready: true, user: null };
    }
  } catch {
    // Includes interrupted requests when a mobile PWA returns to foreground.
  }
  return { ready: false, user: null };
}

export function needsSessionCheck(route) {
  return ["account", "reset", "dashboard", "admin", "profile", "armies",
    "create", "glory", "my-games"].includes(route) ||
    /^(?:my-heroes|table|report|edit-match|battle-photo|hero-diary|glory)(?:\/|$)/.test(route);
}
