# Verification protocol

A claim is verified only with a dated result recorded in the matching issue.

1. Small account: export a profile with a known small follower count. Record profile count, exported count, verdict, stop reason, screenshot of popup and CSV row count.
2. Past 200 rows: export an account over 200 followers. This proves no free cap from us.
3. Deep list: export an account over 10,000 followers. Record where paging stops and confirm the verdict says partial with the shortfall, never complete.
4. Hard stops: confirm rate limit, captcha, and empty responses stop the run, keep the checkpoint, and do not auto-retry.
5. Privacy audit: manifest permissions list, code search for network calls, browser Network tab during a run showing only TikTok's own requests.
6. Resume: pause mid-run, close the tab, restart Chrome, resume, and confirm the final ID set matches an uninterrupted run.
