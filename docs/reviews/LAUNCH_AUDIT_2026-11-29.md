# Launch audit — 29 Nov 2026 (launch Mon 30 Nov)

**What this repo does:** Therapysts is practice software for therapists in Nigeria. Practices sign up on
therapysts.app, get a booking page at `<slug>.therapysts.app`, and clients book, pay through Paystack,
fill in forms and join video sessions. therapysts.com hosts free therapist profiles and the legal pages.
One NestJS API process (pm2, behind nginx and Cloudflare), Postgres, and Cloudflare Workers for the web apps.

**Load assumed:** launch week, tens of practices and a few hundred clients, many of them in Lagos
(so behind the same Cloudflare edge).

**How it was tested:** code read at `origin/main` (9801d9d), plus live tests on production with Playwright
(desktop and 390px mobile). I created a real practice and client and walked signup → verify → login →
onboarding → dashboard (44 screens) → public booking page → free booking → paid booking up to the Paystack
card form → client portal. Security probes ran against `api.therapysts.app` and the origin server.

---

## Must fix before launch

1. **Every app page shows the marketing home after the first visit** (`apps/app/wrangler.jsonc`, `apps/app/vite.config.ts`)
   - **What this is:** The app installs a service worker, a background script that keeps a copy of the app's start page (`index.html`) so pages load fast.
   - **Problem:** Cloudflare answers `/index.html` with a 307 redirect to `/`, and `/` on therapysts.app is now the Desk marketing page. So the cached "start page" is the marketing page. After a reload, `/login`, `/dashboard`, `/dashboard/settings`, … all show the marketing home. Seen live: after a few page loads, every app URL rendered "Get booked, get paid…".
   - **Fix:** Add `"html_handling": "none"` under `assets` in `apps/app/wrangler.jsonc` so `/index.html` serves the real file. Also set `workbox.cacheId: 'therapysts-v2'` in `vite.config.ts`, so browsers that already stored the bad copy replace it (the file's revision hash won't change on its own). Verify: fresh browser → `/login` → reload twice → still the login form.
   - **If we skip it:** Every returning practice owner and staff member sees a marketing page instead of their dashboard.

2. **No new practice can finish onboarding** (`apps/app/src/pages/practice/OnboardingWizardPage.tsx:468`)
   - **What this is:** Step 3 of 5 in onboarding ("Services & Availability") saves the practitioner's formats, the service and the weekly hours.
   - **Problem:** It calls `PATCH /v1/consult/therapist/profile`, but the API only has `POST` on that path (`consult.controller.ts:73`). The step returns 404 every time, so no service and no hours are saved. The booking page then says "This practice isn't taking bookings online right now." Seen live.
   - **Fix:** Change `api.patch` to `api.post` on that line, and the expectation in `OnboardingWizardPage.test.tsx:62`. Replaying the same calls with POST worked live.
   - **If we skip it:** Every practice that signs up on launch day is stuck at step 3 and can't take bookings.

3. **The login limit is shared by everyone behind Cloudflare** (server nginx; `deploy/nginx/cloudflare-realip.conf`)
   - **What this is:** Login allows 5 attempts per minute per visitor IP address.
   - **Problem:** Through Cloudflare, the API sees Cloudflare's IP, not the user's. Test: from one machine, requests through Cloudflare and requests sent straight to the origin got separate counters. So the API is not counting by the real client IP. All users routed through the same Cloudflare edge share one bucket.
   - **Fix:** Install `deploy/nginx/cloudflare-realip.conf` (or run `update-cloudflare-ips.sh`) in the API's nginx server block, then reload nginx. This is Phase 3 in `docs/GO_LIVE_CHECKLIST.md`.
   - **If we skip it:** On launch morning, five typos anywhere in Lagos lock everyone out of login for a minute, again and again.
   - **Update 30 Nov:** `update-cloudflare-ips.sh` was run on the server. A request marked through Cloudflare was logged by nginx with the visitor's real address, and `api.therapysts.app` sends `X-Forwarded-For $remote_addr`, so this is confirmed working. The test behind this finding was probably wrong: the auditor's own IP changed between requests. Another site's `/etc/nginx/conf.d/ability-x.conf` already carries the same Cloudflare list, so it may have been working before.

4. **The origin server is open to the internet** (169.58.3.186)
   - **Problem:** Port 443 serves the API directly (`/health` returned 200 with the `api.therapysts.app` Host header), which skips Cloudflare's WAF and DDoS protection. Ports 10000 (Virtualmin admin) and 22 (SSH) are also reachable from anywhere.
   - **Fix:** Firewall 80/443 to Cloudflare's IP ranges only. Limit 10000 and 22 to your own IP, or put them behind a VPN or Cloudflare Access.
   - **If we skip it:** Attackers can go around Cloudflare entirely, and the server's admin panel is one weak password away.

5. **Clients pay more than the price they were shown, on an "Unclutter" checkout**
   - **Problem:** The booking page says "Total ₦5,000". The Paystack card form says "Pay NGN 5,177.67" and shows the old UNCLUTTER logo. The code sends exactly 500000 kobo, so the extra comes from the Paystack dashboard setting that passes fees on to the customer.
   - **Fix (Paystack dashboard, no code):** Settings → Preferences → turn off charging transaction fees to customers, or show the fee on the booking page. Change the business name and logo to Therapysts.
   - **If we skip it:** Clients see a surprise surcharge from an unfamiliar brand at the most trust-sensitive step. Expect abandoned payments and disputes.

6. **Practices without a payout account still take card payments, and the money goes to the platform** (`consult.controller.ts:340`, `consult.service.ts:1578`)
   - **Problem:** `payment-options` always returns `online: true`. When the practice hasn't added a bank account, `subaccount` is `undefined`, so Paystack settles the whole payment into the platform's own account. My test practice had no payouts set up and reached a live card form.
   - **Fix:** Return `online: Boolean(verified subaccount)`, and have `startOnlinePayment` refuse when there's no subaccount. Skip this only if you deliberately collect and remit by hand, and in that case say so in the Terms.
   - **If we skip it:** You hold therapists' money with no record of what you owe each one.

7. **Forgot-password shows whether someone has an account** (`apps/api/src/modules/auth/auth.service.ts` ~L585)
   - **Problem:** The message is the same for every address, but `email_sent` is `null` for an unknown email and `true` for a real one. On a therapy platform, "this person is a client" is sensitive health information.
   - **Fix:** Drop `email_sent` from the forgot-password response.
   - **If we skip it:** Anyone can check whether a named person is in therapy.

## Should fix

8. **Old brand on auth pages.** `/forgot-password` and `/verify-email` on therapysts.app still show the "unclutter desk" logo text. Every new user sees it right after signup.
9. **Unit tests can't catch API mismatches.** Frontend tests mock `api.patch`/`api.post`, which is how #2 passed CI. Add one end-to-end test that runs onboarding step 3 against the real API (the repo already has an e2e harness), or a test that checks every frontend path and method exists in the Nest routes.
10. **Clients can book before verifying their email.** `client-signup` creates an active account and the booking is confirmed right away. Anyone can book under someone else's email, and bots can take free slots. Consider requiring the code for free bookings at least.
11. **`www.therapysts.com` doesn't resolve.** Add the DNS record and redirect it to the apex. `www.therapysts.app` already works.
12. **Analytics are blocked by your own CSP.** On therapysts.app and therapysts.com, the Content-Security-Policy blocks Cloudflare Web Analytics (`static.cloudflareinsights.com`), so launch traffic goes unrecorded. Either allow it in `script-src` and `connect-src`, or switch the beacon off. The app shell's CSP is still Report-Only (Phase 4).
13. **Ops gates are still open** (from `GO_LIVE_CHECKLIST.md` Phase 4, not verified on the server): an encrypted off-host nightly backup plus one restore drill, the lawyer review of /privacy and /terms, rotating secrets that have been on laptops, and HSTS on the apex sites (none on therapysts.app or .com; the API has it). DMARC is `p=none`.
14. **Google Calendar sync** (per notes from 17 Nov, not re-checked): the OAuth app is still in Testing mode. Only listed test users can connect, and tokens expire after 7 days. Don't market calendar sync until it's published.
15. **The demo practice home is broken.** `demo.therapysts.app/` says "This practice could not be found", while `demo.therapysts.app/login` works.

## Nice to have

16. A free booking's final button reads "Pay ₦0"; it should say "Confirm booking".
17. On the booking calendar no day is selected, so the time list looks empty until the client taps a day. Preselect the first day that has times.
18. `/privacy` on therapysts.com scrolls sideways at 390px.
19. A signed-in client on the practice home (`/`) still sees "Log in" rather than "My sessions".
20. The brand settings preview calls public booking endpoints from the app host and gets 404s.

## What held up (checked and fine)

- Paystack webhook: HMAC-SHA512 checked against the raw body with a timing-safe compare. Tier changes only on a verified webhook.
- Double booking: the slot is claimed with a conditional update inside a transaction; staff paths use advisory locks.
- Practice isolation: an owner session plus another practice's `x-tenant-slug` still saw only its own data. Other practices' service, session and form ids returned 404.
- Session cookies are httpOnly and Secure. CSRF is enforced (no token → 403). CORS rejects foreign origins and allows practice subdomains with credentials.
- Login error messages don't reveal whether an account exists. The limit kicks in after 5 attempts. No `/docs`, `/.env` or metrics are exposed. Security headers are present on the API.
- Owner signup, email code, login, 44 dashboard screens (with the service worker blocked), free booking end to end with confirmation and intake forms, client portal re-entry.

## Not checked

- Server internals (nginx config, cron jobs, backups, disk encryption, pm2): no shell access.
- A completed paid payment and webhook settle (stopped at the card form), refunds, and payouts.
- Staff invite and roles, video sessions, clinical notes, assessments content, custom domains, profile signup on therapysts.com/join, password reset to completion, reschedule and cancel.
- The full test suite was not re-run locally; CI on `dev` was green for #179.

## Test data left in production (please delete)

- Practice **Audit Wellness Test** (tenant 7, `auditwellnesstest-3107.therapysts.app`, publicly visible): owner profile 13, client profile 14, bookings 17 (confirmed, 1 Dec 09:00) and 18 (pending payment, 2 Dec).
- Unverified profile 12 (`edgdmedia+audit1129@gmail.com`, "Audit Test Practice").
- Test inboxes were throwaway guerrillamail addresses.

**Verdict:** Not launch-ready as it stands. Fix 1 and 2 (two small code changes), 3 and 4 (server config), 5 (Paystack dashboard), and decide on 6. All of it fits in a day.
