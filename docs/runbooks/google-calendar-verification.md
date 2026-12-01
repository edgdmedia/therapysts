# Google Calendar: own Google project, published and verified

Today the calendar OAuth client sits in a Google Cloud project shared with the
Unclutter Suite. That project is in **Testing**: only listed test users can
connect, their tokens expire every 7 days, and its consent screen links to a
dead domain. This moves Therapysts to its own project, publishes it and gets
the one scope verified.

**The app asks for one scope:** `https://www.googleapis.com/auth/calendar.events`
(sensitive). It creates, updates and deletes events for the therapist's own
bookings (with a Meet link when they choose Meet) and searches only for an
event it created earlier (`apps/api/src/modules/calendar/calendar.service.ts`).
Sensitive, not restricted: no paid security assessment, review usually takes
about 3 to 5 working days.

**Before you start:** PR #187 is merged and live, so `https://therapysts.com/privacy`
has the "Google Calendar data" section with the Limited Use statement, and My
profile has the Disconnect button. Reviewers check both.

## 1. Prove you own both domains

With the Google account that will own the project, in
[Google Search Console](https://search.google.com/search-console): add a
**Domain** property for `therapysts.app` and one for `therapysts.com`. Each gives
a TXT record; add it in Cloudflare (Therapysts account → each zone → DNS → TXT on
the root) and press Verify.

## 2. Create the project

[Google Cloud console](https://console.cloud.google.com/) → project picker → **New project**:
name `Therapysts`.

Then **APIs & Services → Library** → **Google Calendar API** → **Enable**.

## 3. Google Auth Platform

**APIs & Services → Google Auth Platform**. If asked, **Get started**.

**Branding**
- App name: `Therapysts`
- User support email: an address you read (a group is fine)
- App logo: `docs/social/therapysts-google-oauth-logo-120.png` (120 × 120)
- App home page: `https://therapysts.app`
- Privacy policy: `https://therapysts.com/privacy`
- Terms of service: `https://therapysts.com/terms`
- Authorised domains: `therapysts.app`, `therapysts.com`
- Developer contact: your email

**Audience:** User type **External**.

**Data access** → Add or remove scopes → add `.../auth/calendar.events` only.

**Clients** → Create client → **Web application**, name `Therapysts API`:
- Authorised redirect URI: `https://api.therapysts.app/v1/calendar/google/callback`
- No JavaScript origins (the exchange happens on the server)

Copy the **Client ID** and **Client secret**.

## 4. Switch the server to the new client

On the server, as root (keep the old values from the backup if you need to go back):

```bash
cd /home/therapysts/app && cp -p .env ".env.bak-$(date +%Y%m%d-%H%M%S)"
sed -i -E '/^GOOGLE_(CLIENT_ID|CLIENT_SECRET)=/d' .env
cat >> .env <<'EOF'
GOOGLE_CLIENT_ID=<new client id>
GOOGLE_CLIENT_SECRET=<new client secret>
EOF
chmod 600 .env && chown therapysts:therapysts .env
sudo -u therapysts pm2 restart therapysts-api --update-env
```

Anyone already connected (one therapist on 30 Nov 2026) reconnects once in My
profile: their token belongs to the old client.

## 5. Publish

**Audience → Publish app → In production.** From this moment tokens no longer
expire after 7 days. Until verification passes, people see "Google hasn't
verified this app" and at most 100 new users can connect.

## 6. Submit for verification

**Verification Center** (or the prompt after publishing) → submit. It asks for:

**Scope justification** (paste and adjust):

> Therapysts is practice-management software for therapists. When a therapist
> chooses to connect Google Calendar, Therapysts adds each client booking made
> through Therapysts to the therapist's own calendar as an event, keeps that
> event in step when the booking is rescheduled or cancelled, and removes it
> when the booking ends. If the therapist chooses Google Meet for video
> sessions, the event is created with a Meet link. To avoid duplicates, the app
> searches the calendar only for an event it created itself for that booking.
> We need calendar.events because creating, updating and deleting events (with
> conference data) is the core of the feature. A read-only scope cannot create
> events, and the broader calendar scope would also allow changing calendars and
> their sharing, which we do not need. We do not read or use any other event.

### Demo video

Google wants one continuous, real screen recording: the real app, the real
consent screen, the address bar visible. No AI-made or animated video.
Upload to YouTube as **Unlisted**, in English, 2 to 4 minutes.

**Before you record**

- The app is **In production** (Audience → Publish app), so the consent screen
  is the one reviewers will see. If you record while it is in Testing, the
  Google account you use must be a listed test user.
- The therapist account's practice is on a plan with Google Meet (Starter or
  above, or complimentary).
- If that therapist is already connected, click **Disconnect** first, so the
  video starts from "not connected".
- A second email you can open, for the client (a free session asks the client
  for an emailed code; a paid one needs a real card, so use a free service).
- Two browser windows side by side, each with its address bar visible:
  - **Window A:** a normal window, signed in to Therapysts as the therapist.
  - **Window B:** a private window, for the client and Google Calendar.
- Google Calendar is open in a tab of window A, signed in to the **same** Google
  account you will connect, on the week of the booking.
- macOS: **Cmd + Shift + 5 → Record Selected Portion** around both windows,
  **Options → Microphone** if you narrate.

**Recording, step by step** (say each line, or leave it for the captions)

| # | Do | Say / caption |
|---|---|---|
| 1 | Window A: `https://therapysts.app/dashboard/profile`, tab **This practice**. Scroll to **Video sessions**. | "Therapysts is practice software for therapists. Connecting Google Calendar is optional." |
| 2 | Click **Connect Google Calendar**. | "The therapist chooses to connect their own Google account." |
| 3 | On Google's screen, pick the account. **Pause** on the consent screen so the name **Therapysts** and the calendar permission are readable, then **Continue / Allow**. | "Therapysts asks for one permission: to manage calendar events." |
| 4 | Back in Therapysts, it says "Google Calendar is connected". Choose **Google Meet**, click **Save**. | "Connected. The therapist picks Google Meet for video sessions." |
| 5 | Window B: open the practice's booking page (`https://<slug>.therapysts.app/book`), choose the free service and a time, create the client account, enter the emailed code, **Confirm booking**. | "A client books a session." |
| 6 | Window A → Google Calendar tab, refresh. Open the new event: title, time, description, **Join with Google Meet**. | "Therapysts added the booking to the therapist's calendar, with a Meet link." |
| 7 | Therapysts → **Sessions**, open the session, **Move**, pick another time, save. Back to Google Calendar, refresh: the event moved. | "When the session moves in Therapysts, the event moves too." |
| 8 | Open the session again, **Cancel session**, confirm. Google Calendar, refresh: the event is gone. | "When it is cancelled, the event is removed." |
| 9 | Google Calendar: show another event of yours, untouched. | "Therapysts only touches events it created for its bookings. It never reads or changes anything else." |
| 10 | Therapysts → My profile → **This practice** → **Disconnect**, confirm. It shows "Connect Google Calendar" again and Google Meet is unavailable. | "The therapist can disconnect at any time. Access is revoked at Google and the token deleted." |
| 11 | Optional: open `https://myaccount.google.com/connections`, show Therapysts no longer listed. | "Access is gone from the Google account as well." |

Then send the raw recording (`.mov`) to have captions and an opening and closing
card added, if you did not narrate. Keep the footage unedited apart from
trimming the start and end: cutting mid-flow can look staged.

Reviewers reject videos that do not tie the scope to what is on screen, and
links they cannot open (check the Unlisted link in a private window first).

Google replies by email to the developer contact. Answer follow-ups from that
thread; the review continues there.

## 7. After approval

- The "unverified app" warning and the 100-user cap are gone.
- Remove the Therapysts client from the old shared Suite project, if it was ever
  given one there, so only one client can issue Therapysts tokens.
