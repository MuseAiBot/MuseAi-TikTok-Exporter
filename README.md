# MuseAi TikTok Exporter

![Your followers. Your file. MuseAi TikTok Exporter console](images/hero.png)

Export TikTok followers and following lists to CSV, Excel, and JSON. The MuseAI way: free, local only, no account, no 200 row paywall, checkpointed resume, and a count receipt that tells the truth about what was captured.

## Why this exists

TTExporter and its competitors cap free exports at 120 to 250 rows, then charge about $9.9 a month to reach 10,000. They ask for broad permissions, a paywall account, and trust that closed code really processes locally.

This extension is open source, requests only TikTok host access plus storage, downloads, and active tab, and makes no network calls of its own. TikTok signs its own list requests. The extension reads the list responses the page already requested while it slowly auto-scrolls the open followers or following list.

![How it works: open, capture, checkpoint, export](images/how-it-works.png)

## Better than TTExporter

![MuseAi versus TTExporter comparison](images/vs-ttexporter.png)

- No row cap from us, no account, no identity permission, no monthly fee
- CSV, Excel, and JSON from one run, with a MuseAI-readable JSON metadata block
- Checkpoint after every captured page: pause, close the tab, restart Chrome, resume
- Dedupe by stable user ID, never by username, so renames do not duplicate people
- Count receipt: exported N of M claimed, labeled complete, within tolerance, partial, or unverified
- Snapshot diff: save a snapshot, run again later, see gained and lost
- Merge TikTok's official Download-your-data JSON into the same list
- Slow jittered pacing with hard stops on rate limit, captcha, or empty responses. No automatic retries after a hard stop, no captcha solving, no follow or unfollow actions

## Fields exported

User ID, username, nickname, followers, following, friends, likes received, likes given, videos, verified, private, bio, homepage, avatar URL, secUid, and followed date when the official JSON import provides it.

## Install

1. Download `museai-tiktok-exporter.zip` from the latest release and unzip it, or clone this repo.
2. Open `chrome://extensions`, turn on Developer mode, click Load unpacked, and select the `extension` folder.
3. Open a TikTok profile, click Followers or Following so the list is open, then open the extension and press Start / Resume scroll.
4. Keep the list open while it scrolls slowly. Pause any time. Export CSV, Excel, or JSON whenever rows exist.

Chrome Web Store publishing is prepared as a follow-up issue, not done yet. Load unpacked is the current install route.

## Honest limits

TikTok may cap how deep desktop lists page, reportedly near the 10,000 most recent for everyone, including paid exporters and the official data download. This tool does not promise a complete list past a platform cap. It reports exported versus headline count and labels shortfalls partial instead of hiding them.

Live verification status: core export, dedupe, diff, official JSON merge, and 12,000 row handling are unit tested in `tests/core.test.mjs`. Signed-in live capture on a real account is tracked in the repo issues and is not claimed verified until a dated result lands.

## Privacy

Everything stays in your browser. No server, no analytics, no credentials handled, no data sold or sent anywhere. See `docs/privacy.md`.

## Development

```bash
node tests/core.test.mjs
```

Not affiliated with or endorsed by TikTok. Built by MuseAiBot for Git-FED, the MuseAI way.
