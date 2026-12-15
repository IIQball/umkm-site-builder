import { createHash } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';

class RecoveryError extends Error { }

async function recover() {
  const bunSpecifier = 'bun';
  const bunMod = globalThis.Bun ?? (await import(bunSpecifier));
  const SQL = bunMod.SQL;
  const url = URL.parse(process.env.RECOVERY_DATABASE_URL?.trim() ?? '');
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
    !url.username || !url.password || url.pathname.length < 2 ||
    url.hostname.split('.')[0].endsWith('-pooler')) {
    throw new RecoveryError('Set RECOVERY_DATABASE_URL to the direct PostgreSQL URL.');
  }
  const operation = process.argv.slice(2).join(' ');
  if (!['', '--reset', '--replace-login'].includes(operation)) throw new RecoveryError('Usage: db:recover-superadmin [--reset|--replace-login]');
  const reset = operation !== '';
  const replaceLogin = operation === '--replace-login';
  const fingerprintOnly = process.env.RECOVERY_FINGERPRINT_ONLY === 'true';
  const confirmation = fingerprintOnly ? process.env.RECOVERY_CONFIRM_FINGERPRINT : process.env.RECOVERY_CONFIRM_ID;
  const password = process.env.RECOVERY_NEW_PASSWORD;
  if (reset && (!confirmation || !password?.trim() || password.length < 8 || password.length > 128)) {
    throw new RecoveryError('Reset requires target confirmation and an 8–128 character RECOVERY_NEW_PASSWORD.');
  }
  const email = process.env.RECOVERY_NEW_EMAIL?.trim().toLowerCase();
  if (replaceLogin && (!email || !z.email().safeParse(email).success)) {
    throw new RecoveryError('Replacement requires a valid RECOVERY_NEW_EMAIL.');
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
      if (reset) await tx`LOCK TABLE users, accounts, admin_whitelist, sessions, verifications IN SHARE ROW EXCLUSIVE MODE`;
      const admins = await tx`SELECT id, email, status, deleted_at, email_verified FROM users WHERE role = 'superadmin'`;
      if (admins.length !== 1) throw new RecoveryError(`Expected exactly one superadmin; found ${admins.length}. No changes made.`);
      const admin = admins[0];
      if (!admin.email) {
        throw new RecoveryError('The sole superadmin is not an active, verified, whitelisted account with exactly one valid credential. No changes made.');
      }
      const whitelist = await tx`SELECT role FROM admin_whitelist WHERE email = ${admin.email}`;
      const credentials = await tx`SELECT id, account_id, (password IS NOT NULL AND password <> '') AS has_password FROM accounts WHERE user_id = ${admin.id} AND provider_id = 'credential'`;
      if (admin.status !== 'active' || admin.deleted_at || !admin.email_verified ||
        whitelist.length !== 1 || whitelist[0].role !== 'superadmin' ||
        credentials.length !== 1 || credentials[0].account_id !== admin.id || !credentials[0].has_password) {
        throw new RecoveryError('The sole superadmin is not an active, verified, whitelisted account with exactly one valid credential. No changes made.');
      }
      const fingerprint = createHash('sha256').update(admin.id).digest('hex');
      if (!reset) return `Target fingerprint (SHA-256 of ID): ${fingerprint}\nDry run only; no changes made.`;
      if (confirmation !== (fingerprintOnly ? fingerprint : admin.id)) throw new RecoveryError('Target confirmation does not match the sole superadmin. No changes made.');
      if (replaceLogin) {
        const otherAccounts = await tx`SELECT 1 FROM accounts WHERE user_id = ${admin.id} AND provider_id <> 'credential' LIMIT 1`;
        const userCollision = await tx`SELECT 1 FROM users WHERE lower(email) = ${email} AND id <> ${admin.id} LIMIT 1`;
        const whitelistCollision = await tx`SELECT 1 FROM admin_whitelist WHERE lower(email) = ${email} AND email <> ${admin.email} LIMIT 1`;
        if (otherAccounts.length || userCollision.length || whitelistCollision.length || email === admin.email.toLowerCase()) {
          throw new RecoveryError('Replacement conflicts with an existing email or linked provider. No changes made.');
        }
      }
      const hash = await hashPassword(password);
      await tx`UPDATE accounts SET password = ${hash}, updated_at = NOW() WHERE id = ${credentials[0].id}`;
      if (replaceLogin) {
        await tx`UPDATE users SET email = ${email}, email_verified = true, updated_at = NOW() WHERE id = ${admin.id}`;
        await tx`UPDATE admin_whitelist SET email = ${email} WHERE email = ${admin.email}`;
        await tx`DELETE FROM verifications WHERE identifier LIKE 'reset-password:%' AND value = ${admin.id}`;
      }
      await tx`DELETE FROM sessions WHERE user_id = ${admin.id}`;
      return replaceLogin ? 'Superadmin login replaced and existing sessions revoked.' : 'Superadmin password reset and existing sessions revoked.';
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
