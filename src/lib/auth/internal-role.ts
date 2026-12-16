const INTERNAL_SIGNUP_SECRET = crypto.randomUUID();
const ALLOWED_SIGNUP_ROLES = new Set(['tenant', 'designer', 'admin']);

const INTERNAL_ROLE_HEADER = 'x-internal-signup-role';
const INTERNAL_SECRET_HEADER = 'x-internal-signup-secret';

/**
 * Stamps trusted server-side signup headers with the target role so BetterAuth's
 * user.create hook can persist the actual role before firing notifications.
 */
export function attachInternalSignupRole(headers: Headers, role: string): Headers {
  if (ALLOWED_SIGNUP_ROLES.has(role)) {
    headers.set(INTERNAL_ROLE_HEADER, role);
    headers.set(INTERNAL_SECRET_HEADER, INTERNAL_SIGNUP_SECRET);
  }
  return headers;
}

/**
 * Reads the signup role only when backed by this process's secret header,
 * defaulting to 'tenant' for untrusted or public requests.
 */
export function resolveTrustedSignupRole(headers?: Headers | null): 'tenant' | 'designer' | 'admin' {
  if (!headers) return 'tenant';
  if (headers.get(INTERNAL_SECRET_HEADER) !== INTERNAL_SIGNUP_SECRET) return 'tenant';
  const role = headers.get(INTERNAL_ROLE_HEADER);
  if (role === 'designer' || role === 'admin' || role === 'tenant') return role;
  return 'tenant';
}
