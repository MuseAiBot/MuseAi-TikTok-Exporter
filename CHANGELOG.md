# Changelog

## v0.1.0 - 2026-12-15

- First release. Chrome MV3 extension: capture TikTok follower and following list responses while slowly auto-scrolling, checkpoint every page locally, dedupe by user ID.
- Export CSV, Excel, and JSON with count receipt verdict.
- Snapshot diff and official TikTok data JSON merge.
- Hard stops on rate limit, captcha, and empty responses. No server, no account, no row paywall.
- Core unit tests cover dedupe, formula-injection-safe CSV, XLSX output, diff, official JSON parsing, and 12,000 row handling.
