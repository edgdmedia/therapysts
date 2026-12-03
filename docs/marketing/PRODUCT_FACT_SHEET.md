# Therapysts — product fact sheet (for marketing)

As of 3 December 2026. Written from the code, so every line here is true of the live product. Use it as the brief for the marketing plan, brand items and flyers. Anything not listed here should not be promised.

## What Therapysts is

Online tools for therapists and therapy practices in Nigeria: a public profile clients can find and share, a booking page that takes payment in naira, and the back office for running sessions (schedule, clients, notes, forms, video).

Two web addresses:
- **therapysts.com**: therapist profiles and listings (what clients see).
- **therapysts.app**: the practice dashboard ("Desk") and its marketing; each practice also gets its own booking address, `yourname.therapysts.app/book`.

## Who it's for (three ways in)

| Way in | Who | What they get first |
|---|---|---|
| **Profile only** | A therapist who wants to be found and shared, not (yet) take bookings online | A public profile page, its share kit, and a quiet menu. One button, "Take bookings", switches the practice on when they're ready. |
| **Solo practice** | A therapist taking clients themselves | Profile + booking page + payments + schedule, notes and forms. |
| **Clinic** | A practice with several therapists and front-desk staff | Everything above, plus team members with roles, and one schedule across therapists. |

A therapist can work at several practices (their own and a clinic) with one login and switch between them, or see **All practices** at once: one Today, Schedule and Sessions across everywhere they work.

## Features you can market

**Profile (therapysts.com)**
- Public profile page: photo, specialties, approach, languages, training timeline, where they practise.
- Templates with writing prompts, themes and layouts; a completeness score before publishing.
- Share kit: link, WhatsApp share, QR code, email signature; a one-page PDF on paid plans.
- "Book a session" button: through Therapysts, to the therapist's own booking link, or contact only.

**Booking and payment**
- Branded booking page on the practice's own address; custom domain on Pro and Clinic.
- Clients choose a service and an open time, and pay in naira by card (Paystack); bank transfer on paid plans.
- Money goes to the practice's own bank account (direct payouts).
- Cancellation policy and booking rules; confirmations and reminders by email and in-app.
- Working hours belong to the therapist: no double-booking across the practices they work at.
- "Any available therapist" services for clinics, and moving a session to another therapist.

**Sessions and clinical work**
- Video sessions in the browser (Daily.co, falling back to 8x8), or Google Meet links with Google Calendar connected.
- Google Calendar sync (one way) and calendar downloads.
- SOAP notes with live autosave; clinical notes are encrypted at rest.
- Intake forms and consent forms.
- Auto-scored questionnaires: PHQ-9, GAD-7, DAR-5 and RSES on every plan; PCL-5, DASS-21 and BPAQ on Pro and Clinic.

**Practice**
- Roles: owner, admin, therapist, receptionist.
- Practice analytics (basic).
- Public reviews and testimonials.

## Plans (monthly, in naira)

| | Free | Starter ₦5,000 | Pro ₦15,000 | Clinic ₦45,000 |
|---|---|---|---|---|
| Bookings a month | 10 | 30 | Unlimited | Unlimited |
| Fee on online payments | 5% | None | None | None |
| Bank-transfer payments | — | ✓ | ✓ | ✓ |
| Google Calendar / Meet | — | ✓ | ✓ | ✓ |
| Custom domain | — | — | ✓ | ✓ |
| Team | Owner only | Owner only | + admin, receptionist | + therapists |
| Assessments | PHQ-9, GAD-7, DAR-5, RSES | Same as Free | + PCL-5, DASS-21, BPAQ | Same as Pro |
| Profile PDF, intro video, own brand colour | — | ✓ | ✓ | ✓ |
| Documents without "Powered by" footer | — | — | — | ✓ |

## Copy rules (from the launch feature matrix)

- **No free trial.** Everyone starts on Free. Say "start free".
- "No platform fee" only with "on paid plans": Free takes 5% of online payments.
- Say "clinical notes are encrypted at rest", not "everything is encrypted".
- Video: name Daily.co and 8x8, not "Jitsi or Google Meet".
- Only these roles exist: owner, admin, therapist, receptionist. No supervisor or finance roles.
- Not live, don't promise: cloud recording of sessions, advanced permission settings, assessment trend dashboards.
- Plan figures must match the table above.

## Check before publishing

- `docs/LAUNCH_FEATURE_MATRIX.md` still lists therapist profiles as "coming soon". They are live (profile signup, editor, share kit). Update the matrix when the plan is agreed.
- Prices and plan contents come from `apps/api/src/modules/billing/subscription-plans.ts` and `apps/api/src/modules/entitlements/entitlements.ts`; if either changes, this sheet is out of date.
