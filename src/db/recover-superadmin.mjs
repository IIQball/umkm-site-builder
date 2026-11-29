import { SQL } from 'bun';
import { createHash } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';

class RecoveryError extends Error {}

async function recover() {
  const url = URL.parse(process.env.RECOVERY_DATABASE_URL?.trim() ?? '');
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
      !url.username || !url.password || url.pathname.length < 2 ||
      url.hostname.split('.')[0].endsWith('-pooler')) {
    throw new RecoveryError('Set RECOVERY_DATABASE_URL to the direct PostgreSQL URL.');
  }
  const reset = process.argv.slice(2).join(' ') === '--reset';
  if (!reset && process.argv.length > 2) throw new RecoveryError('Usage: db:recover-superadmin [--reset]');
  const fingerprintOnly = process.env.RECOVERY_FINGERPRINT_ONLY === 'true';
  const confirmation = fingerprintOnly ? process.env.RECOVERY_CONFIRM_FINGERPRINT : process.env.RECOVERY_CONFIRM_ID;
  const password = process.env.RECOVERY_NEW_PASSWORD;
  if (reset && (!confirmation || !password?.trim() || password.length < 8 || password.length > 128)) {
    throw new RecoveryError('Reset requires target confirmation and an 8–128 character RECOVERY_NEW_PASSWORD.');
  }
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('PG')) delete process.env[key];
  }
  delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const client = new SQL(url.href, {
    database: decodeURIComponent(url.pathname.slice(1)), max: 1,
    ...(local ? {} : { tls: 'verify-full' }),
  });
  try {
    return await client.begin(async (tx) => {
      await tx`SET LOCAL search_path TO public`;
      // Prevent concurrent changes to the identity, credentials, whitelist and sessions during reset.
      if (reset) await tx`LOCK TABLE users, accounts, admin_whitelist, sessions IN SHARE ROW EXCLUSIVE MODE`;
      const admins = await tx`SELECT id, email, status, deleted_at, email_verified FROM users WHERE role = 'superadmin'`;
      if (admins.length !== 1) throw new RecoveryError(`Expected exactly one superadmin; found ${admins.length}. No changes made.`);
      const admin = admins[0];
      const whitelist = await tx`SELECT role FROM admin_whitelist WHERE email = ${admin.email}`;
      const credentials = await tx`SELECT id, account_id, (password IS NOT NULL AND password <> '') AS has_password FROM accounts WHERE user_id = ${admin.id} AND provider_id = 'credential'`;
      if (admin.status !== 'active' || admin.deleted_at || !admin.email_verified ||
          whitelist.length !== 1 || whitelist[0].role !== 'superadmin' ||
          credentials.length !== 1 || credentials[0].account_id !== admin.id || !credentials[0].has_password) {
        throw new RecoveryError('The sole superadmin is not an active, verified, whitelisted account with exactly one valid credential. No changes made.');
      }
      const fingerprint = createHash('sha256').update(admin.id).digest('hex');
      if (!reset) return `${fingerprintOnly ? '' : `Eligible superadmin: ${JSON.stringify({ id: admin.id, email: admin.email, status: admin.status })}\n`}Target fingerprint (SHA-256 of ID): ${fingerprint}\nDry run only; no changes made.`;
      if (confirmation !== (fingerprintOnly ? fingerprint : admin.id)) throw new RecoveryError('Target confirmation does not match the sole superadmin. No changes made.');
      const hash = await hashPassword(password);
      await tx`UPDATE accounts SET password = ${hash}, updated_at = NOW() WHERE id = ${credentials[0].id}`;
      await tx`DELETE FROM sessions WHERE user_id = ${admin.id}`;
      return 'Superadmin password reset and existing sessions revoked.';
    });
  } finally {
    await client.close();
  }
}

try {
  console.log(await recover());
} catch (error) {
  console.error(error instanceof RecoveryError ? error.message : 'Recovery failed. Check database access and schema before retrying.');
  process.exitCode = 1;
}
