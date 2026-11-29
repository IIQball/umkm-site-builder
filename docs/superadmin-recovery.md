# Recover the sole superadmin password

Run this locally from a trusted terminal with Bun and the project's dependencies installed, or use the GitHub Actions procedure below. It connects directly to PostgreSQL; the Cloudflare Worker does not run this command. Obtain the direct database URL through a secure channel. Do not paste it or the new password into chat, command arguments, files, or workflow inputs.

1. Pause application traffic and any jobs that can authenticate or change users until recovery finishes. An in-flight login that verified the old password before the reset could otherwise create a new session after the transaction commits.
2. Enter the database URL without terminal echo, then discover the account. The command does not load `.env` files and prints the eligible account's ID, email, status, and target fingerprint. It refuses zero or multiple superadmins and accounts that fail its credential, status, verification, or whitelist checks.

   ```bash
   read -rs -p 'Direct database URL: ' RECOVERY_DATABASE_URL; echo
   export RECOVERY_DATABASE_URL
   bun --no-env-file run db:recover-superadmin
   ```

3. Verify the displayed ID belongs to the intended account. Enter that exact ID and a new 8–128 character password; the password input is hidden. The reset repeats all checks, changes only the credential password and its update time, and deletes that user's existing sessions in the same transaction.

   ```bash
   read -r -p 'Confirm superadmin ID: ' RECOVERY_CONFIRM_ID
   read -rs -p 'New password: ' RECOVERY_NEW_PASSWORD; echo
   export RECOVERY_CONFIRM_ID RECOVERY_NEW_PASSWORD
   bun --no-env-file run db:recover-superadmin --reset
   unset RECOVERY_DATABASE_URL RECOVERY_CONFIRM_ID RECOVERY_NEW_PASSWORD
   ```

4. Sign in with the recovered account and resume traffic. If any check fails, no reset is performed; investigate the account state before trying again.

Use a private terminal: environment variables can be visible to other processes running under the same operating-system account. Keep database and application backups under the normal operational policy.

## GitHub Actions recovery

Use this route when the production database is reachable from a GitHub-hosted runner. The local database may be different; obtain and independently verify the **direct live database URL** before setting the secret. The workflow cannot read the Worker's Cloudflare secret. Production changes require separate authorization and a backup under the normal operational policy.

1. After this change is reviewed and released, sync it into `pinokaofficial/umkm-builder`'s `main` branch. In that fork, enable Actions if needed. The workflow must exist on the default branch before it can be dispatched. Its job only runs in that fork on `main`. Repository write access is needed to run it.
2. In the fork's **Settings → Secrets and variables → Actions**, add repository secret `RECOVERY_DATABASE_URL` with the verified direct live URL. Secrets belong to the fork; do not use workflow inputs for credentials. In **Actions → Recover superadmin → Run workflow**, select `main` and leave operation as `dry-run`. Inspect the job log for the SHA-256 target fingerprint and successful eligibility checks. The log does not print the ID or email.
3. Verify the fingerprint independently against the intended account's exact ID from a trusted source. For example, in a private terminal use `read -r -p 'Superadmin ID: ' target_id; printf %s "$target_id" | sha256sum; unset target_id`. Compare all 64 hex characters. Alternatively, use the local dry run above **with the verified live URL** in a private terminal to see the account identity and fingerprint. A hash is not encryption: anyone who already knows or can guess an ID can test it against the public fingerprint. Do not reset if identity or database is uncertain.
4. Pause application logins and jobs that can authenticate or change users. Add repository secret `RECOVERY_NEW_PASSWORD` with a new 8–128 character password. Run the workflow again on `main`, choose `reset`, and paste the verified fingerprint in `confirm_fingerprint`. The command rechecks eligibility and fingerprint inside the transaction before changing the password and revoking sessions. GitHub inputs and logs can be visible to repository readers; never put the ID, email, URL, or password in inputs.
5. Confirm the run succeeds, sign in, and resume traffic. Delete both temporary Actions secrets after use. Investigate a failed run before retrying; database access, schema, or eligibility failures leave no reset committed.

Only the reset step receives the password secret; both recovery steps receive the database secret only while they run. GitHub-hosted runner network access and the live database's TLS and firewall policy must permit a direct connection. Workflow concurrency serializes recovery runs, but does not pause application traffic or other database jobs.

References: [manual workflow requirements](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow), [fork Actions requirements](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories), and [Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).
