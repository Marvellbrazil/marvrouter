# Fork changes

Notes for changes that exist only in this fork. `CHANGELOG.md` is owned by upstream and is taken from upstream on every sync, so fork notes live here to avoid merge conflicts.

## Unreleased

- **Updater**: `scripts/update-marvrouter.sh` falls back to the GitHub releases feed when the Releases API is unavailable, and reports a clean error if both sources fail.
- **Upstream sync**: `scripts/sync-upstream.sh` resolves upstream `CHANGELOG.md` conflicts, keeps fork lines on conflicting hunks in the fork-owned UI files, aborts on any other conflict, and the workflow opens an issue when a sync fails. The workflow pins `GH_REPO` and fetches upstream by URL (no `upstream` remote), so `gh issue`/`gh workflow` target the fork instead of decolua/9router, and it ensures the `upstream-sync` label exists before creating the failure issue.
- **Auth**: username login, TOTP 2FA with recovery codes, and the profile settings to manage them.
- **Quota**: `/v1/quota` and `/v1/quota/:uuid` endpoints for reading a provider connection's quota.
- **Dashboard**: fork styling kept on conflicting hunks (donate button hidden, IDR cost detail in OverviewCards).
