# Privacy

MuseAi TikTok Exporter processes everything locally in your browser.

- No server, no analytics, no telemetry, no account.
- No credentials, cookies, or tokens are read, stored, or sent by extension code.
- Captured follower rows and snapshots live in `chrome.storage.local` on your machine until you clear the run or uninstall.
- Downloads are generated locally as CSV, Excel, or JSON files you choose to save.
- Permissions: TikTok host access so the collector runs on TikTok pages, storage for checkpoints, downloads for export files, active tab to talk to the open TikTok tab.

Open source means this claim is checkable: search the extension code for network calls. There are none.
