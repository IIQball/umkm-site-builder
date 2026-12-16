const ALLOWED_SIGNUP_ROLES = new Set(['tenant', 'designer', 'admin']);

const INTERNAL_ROLE_HEADER = 'x-internal-signup-role';
const INTERNAL_SECRET_HEADER = 'x-internal-signup-secret';

let internalSignupSecret: string | undefined;

function getInternalSignupSecret(): string {
  // Lazy-init inside request handlers; Cloudflare Workers forbid crypto.randomUUID() in global scope.
  if (!internalSignupSecret) {
    internalSignupSecret = crypto.randomUUID();
  }
  return internalSignupSecret;
}

/**
 * Stamps trusted server-side signup headers with the target role so BetterAuth's
 * user.create hook can persist the actual role before firing notifications.
 */
export function attachInternalSignupRole(headers: Headers, role: string): Headers {
  if (ALLOWED_SIGNUP_ROLES.has(role)) {
    headers.set(INTERNAL_ROLE_HEADER, role);
    headers.set(INTERNAL_SECRET_HEADER, getInternalSignupSecret());
  }
  return headers;
}

/**
 * Reads the signup role only when backed by this process's secret header,
 * defaulting to 'tenant' for untrusted or public requests.
 */
export function resolveTrustedSignupRole(headers?: Headers | null): 'tenant' | 'designer' | 'admin' {
  if (!headers) return 'tenant';
  const providedSecret = headers.get(INTERNAL_SECRET_HEADER);
  if (!providedSecret || providedSecret !== getInternalSignupSecret()) return 'tenant';
  const role = headers.get(INTERNAL_ROLE_HEADER);
  if (role === 'designer' || role === 'admin' || role === 'tenant') return role;
  return 'tenant';
}
