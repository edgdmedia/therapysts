# Close your year well: download page

Approved 31 December 2026.

**What:** a public page at /close-your-year-well on the profiles site. A therapist gives a name and
email, may tick an optional updates box, and gets a one-page PDF. No account, no sales copy, no email sent.

**Approaches:** (1) a new table in the API's Postgres, following "Report this profile"; (2) Cloudflare D1,
which adds a second database outside our backups; (3) an outside form service, which adds a processor.
Picked 1.

**Design**
- The Worker renders the form and works without JavaScript. It checks the input, limits each visitor to
  5 submissions a minute, and posts to `POST /v1/resource-downloads` server to server.
- The API checks again, drops filled honeypots silently, and adds one `ResourceDownload` row per
  submission (name, email, consent, source, date). Rows are never merged, so each consent choice is kept.
- The API route keeps the default rate limit: Worker calls can share an IP, so 5 a minute there would
  block real visitors.
- The PDF is a static file, so its direct link works without the form.
- The privacy policy covers the form. Entries are deleted after 24 months, by hand for now.

**Not included:** admin page, automatic deletion, Turnstile, marketing email.

**Release order:** API and migration first, then the page.
