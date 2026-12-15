# Rate limits and pacing

Slow pace is the safety feature.

- Auto-scroll steps wait about 1.1 to 2.0 seconds with jitter.
- The extension makes no list requests of its own. It reads responses to requests the TikTok page already made.
- HTTP 429, HTTP 403, captcha challenges, and empty list responses are hard stops. The checkpoint is kept and there are no automatic retries.
- If TikTok stops paging deep lists, the export ends with a partial verdict and the shortfall shown. That cap belongs to the platform, not to a paywall.
