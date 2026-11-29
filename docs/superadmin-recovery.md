# Recover the sole superadmin login

The login identifier is the app account's **email**, not its display name. Replacement keeps the same user ID, role, display name, and other user data. It updates the matching superadmin whitelist email, sets the new email verified, replaces the credential password, removes outstanding password-reset tokens for that user, and revokes their sessions in one transaction. The credential account remains keyed to the user ID. Linked external accounts cause replacement to fail; investigate them before proceeding. The new email must be controlled by the owner and must not conflict with any other user or whitelist entry (case-insensitively).

Pause application traffic and jobs that can authenticate or change users throughout recovery. An in-flight login or password reset can otherwise complete after the transaction. Take a backup under the normal operational policy. The command uses a direct PostgreSQL URL, does not load `.env`, and never prints account identifiers or credentials. Errors leave the transaction uncommitted. A fingerprint is SHA-256 of the exact user ID; anyone who knows or guesses an ID can test it against the fingerprint.

## GitHub Actions

1. After review and release, sync the change to `pinokaofficial/umkm-builder`'s `main`. Enable Actions if needed. The manual job runs only in that fork on `main`. Repository write access is needed.
2. Set fork repository secret `RECOVERY_DATABASE_URL` to the independently verified direct live URL. Run **Recover superadmin** on `main` with `dry-run`. Verify its fingerprint independently from the intended account's exact ID in a private terminal: `read -r -p 'Superadmin ID: ' target_id; printf %s "$target_id" | sha256sum; unset target_id`. Compare all 64 characters. The fingerprint algorithm is unchanged from the earlier workflow; a fresh dry run is recommended to confirm current eligibility.
3. Pause traffic and authentication jobs. Set repository secrets `RECOVERY_NEW_EMAIL` and `RECOVERY_NEW_PASSWORD` to the controlled new login email and an 8–128 character password. Run the workflow on `main`, choose `replace-login`, and provide the verified fingerprint. Never put credentials, emails, IDs, or database URLs into workflow inputs or logs.
4. Confirm success, sign in with the new email and password, then resume traffic. Delete all three temporary repository secrets. Investigate failure before retrying.

The existing `reset` operation remains available for password-only recovery. Only its step receives the password secret; only the replacement step receives the email secret. Both mutation steps recheck the target and eligibility within the transaction. Runner network access, database TLS and firewall policy must allow a direct connection; workflow concurrency does not pause the application.

## Trusted local terminal

Use a private terminal with Bun and project dependencies; environment variables can be visible to processes under the same operating-system account. Enter secrets without echo. Verify the fingerprint independently before mutation.

```bash
read -rs -p 'Direct database URL: ' RECOVERY_DATABASE_URL; echo
export RECOVERY_DATABASE_URL
bun --no-env-file run db:recover-superadmin
read -rs -p 'Superadmin ID: ' RECOVERY_CONFIRM_ID; echo
read -rs -p 'New login email: ' RECOVERY_NEW_EMAIL; echo
read -rs -p 'New password: ' RECOVERY_NEW_PASSWORD; echo
export RECOVERY_CONFIRM_ID RECOVERY_NEW_EMAIL RECOVERY_NEW_PASSWORD
bun --no-env-file run db:recover-superadmin --replace-login
unset RECOVERY_DATABASE_URL RECOVERY_CONFIRM_ID RECOVERY_NEW_EMAIL RECOVERY_NEW_PASSWORD
```

For password-only recovery, omit the email and use `--reset`. The local command confirms the exact ID; set `RECOVERY_FINGERPRINT_ONLY=true` and `RECOVERY_CONFIRM_FINGERPRINT` instead to confirm by fingerprint.

References: [manual workflow requirements](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow), [fork Actions requirements](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories), and [Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).
