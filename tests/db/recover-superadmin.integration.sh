#!/usr/bin/env bash
# Runs only against a new disposable local Docker database.
set -euo pipefail
cd "$(dirname "$0")/../.."
container="recovery-test-$(date +%s)-$$"
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
docker run --rm -d --name "$container" -e POSTGRES_PASSWORD=fixture -e POSTGRES_DB=fixture -p 127.0.0.1::5432 postgres:16 >/dev/null
for _ in {1..50}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d fixture >/dev/null 2>&1; then break; fi
  sleep 0.2
done
port=$(docker port "$container" 5432 | sed 's/.*://')
export RECOVERY_DATABASE_URL="postgresql://postgres:fixture@127.0.0.1:$port/fixture"
sql() { docker exec -i "$container" psql -qAt -v ON_ERROR_STOP=1 -U postgres -d fixture "$@"; }
sql <<'SQL'
CREATE TABLE users (id text PRIMARY KEY, email text UNIQUE, role text, status text, deleted_at timestamp, email_verified boolean);
CREATE TABLE accounts (id text PRIMARY KEY, user_id text REFERENCES users(id), account_id text, provider_id text, password text, updated_at timestamp);
CREATE TABLE admin_whitelist (email text PRIMARY KEY, role text);
CREATE TABLE sessions (id text PRIMARY KEY, user_id text REFERENCES users(id));
SQL
run() { bun --no-env-file run db:recover-superadmin "$@" 2>&1; }
expect_failure() {
  local expected=$1 output
  shift
  if output=$(run "$@"); then echo 'Expected failure' >&2; exit 1; fi
  [[ $output == *"$expected"* ]] || { printf '%s\n' "$output"; exit 1; }
}
expect_failure 'found 0'
sql <<'SQL'
INSERT INTO users VALUES ('admin-id', 'admin@example.test', 'superadmin', 'active', NULL, true), ('other-id', 'other@example.test', 'tenant', 'active', NULL, true);
INSERT INTO accounts VALUES ('credential-id', 'admin-id', 'admin-id', 'credential', 'old-hash', now());
INSERT INTO admin_whitelist VALUES ('admin@example.test', 'superadmin');
INSERT INTO sessions VALUES ('admin-session', 'admin-id'), ('other-session', 'other-id');
SQL
run | grep -q 'admin@example.test'
fingerprint=$(printf %s 'admin-id' | sha256sum | cut -d ' ' -f 1)
export RECOVERY_FINGERPRINT_ONLY=true
output=$(run)
[[ $output == *"$fingerprint"* && $output != *'admin-id'* && $output != *'admin@example.test'* ]]
export RECOVERY_CONFIRM_FINGERPRINT=wrong RECOVERY_NEW_PASSWORD='synthetic-new-password'
expect_failure 'does not match' --reset
unset RECOVERY_FINGERPRINT_ONLY RECOVERY_CONFIRM_FINGERPRINT
export RECOVERY_NEW_PASSWORD='synthetic-new-password' RECOVERY_CONFIRM_ID='wrong-id'
expect_failure 'does not match' --reset
[ "$(sql -c "SELECT password FROM accounts WHERE id = 'credential-id'")" = 'old-hash' ]
sql -c "INSERT INTO users VALUES ('second-id', 'second@example.test', 'superadmin', 'active', NULL, true)"
expect_failure 'found 2' --reset
sql -c "DELETE FROM users WHERE id = 'second-id'"
sql -c "UPDATE accounts SET password = NULL WHERE id = 'credential-id'"
expect_failure 'valid credential' --reset
sql -c "UPDATE accounts SET password = 'old-hash' WHERE id = 'credential-id'"
export RECOVERY_FINGERPRINT_ONLY=true RECOVERY_CONFIRM_FINGERPRINT="$fingerprint"
run --reset | grep -q 'sessions revoked'
[ "$(sql -c 'SELECT id FROM sessions')" = 'other-session' ]
[ "$(sql -c "SELECT email || ':' || role FROM users WHERE id = 'admin-id'")" = 'admin@example.test:superadmin' ]
# Verify through the same Better Auth implementation used by the app.
bun --no-env-file -e 'import { SQL } from "bun"; import { verifyPassword } from "better-auth/crypto"; const db = new SQL(process.env.RECOVERY_DATABASE_URL); const [row] = await db`SELECT password FROM accounts WHERE id = ${"credential-id"}`; if (!await verifyPassword({hash: row.password, password: process.env.RECOVERY_NEW_PASSWORD})) process.exitCode = 1; await db.close();'
printf 'Recovery integration checks passed.\n'
