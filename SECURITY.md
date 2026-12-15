# Security Policy

## Supported versions

Latest release only.

## Reporting a vulnerability

Use GitHub private vulnerability reporting on this repo if available, or open an issue without exploit details and ask for a private channel. Never include credentials, cookies, tokens, or exported follower data in a report.

## Design commitments

- No network calls from extension code. TikTok page requests are the page's own.
- Permissions limited to TikTok host, storage, downloads, and active tab.
- Exported data stays in local browser storage until the user downloads it.
