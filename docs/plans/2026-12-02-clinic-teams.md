# Clinic teams: who offers which service, and booking a chosen therapist

Decided with the owner on 2 Dec 2026.

## The problem

- Services are practice-wide: nothing says which therapist offers which.
- A client booking "Child & adolescent therapy" can be offered any therapist's
  free time, including an adult-only therapist's.
- The practice page shows one therapist (the first with a specialty), as if
  every practice were solo.
- A clinic therapist's personal profile (therapysts.com/name) has no way to
  send a client to the clinic's booking with that therapist chosen.

## Decisions

1. **One service list per practice, plus who offers each service.** No
   per-therapist copies of a service.
2. **The client chooses a therapist only when more than one offers the
   chosen service.** With exactly one, that therapist is used and the step is
   skipped. Solo practices never see the step.
3. **Per-therapist prices: a later version.** The service price applies to all.
4. **"Book with me"** on a clinic therapist's personal profile opens the
   clinic's booking with that therapist chosen.
5. **A profile opened from a practice stays in that practice.** "Full
   profile" on the practice page or in booking opens the therapist's profile
   inside the practice's site (`<practice address>/team/<handle>`), with the
   practice's header and only its services and booking. Other practices the
   therapist works at are never shown there, so a client the practice
   brought in is not sent elsewhere.
6. **Therapists choose which practices appear on their therapysts.com
   profile.** Each practice can be hidden from "Practises at" by the
   therapist; booking through that practice still works.

## The rule clients and therapists see

| | therapysts.com/name | Practice address (slug.therapysts.app or own domain) |
|---|---|---|
| About | The person: training, approach, who they help | The business: services, prices, team, locations, reviews |
| Owned by | The therapist; goes with them | The practice |
| Booking | "Book with me" → the practice's booking | All booking happens here |

Solo practice: unchanged (§6.16: the practice address shows the owner's
profile with booking and reviews).

## Data

- New `ConsultServiceTherapist` (`tenantId`, `serviceId`, `profileId`;
  unique on `serviceId`+`profileId`).
- **No rows for a service = every bookable therapist offers it.** Existing
  practices and solo practices need no migration of data and see no change.
- A therapist removed from the practice: their rows go with them.

## API

- `GET /v1/consult/public/services`: each service carries `therapists`
  (id, name, photo, specialty, profile handle) who offer it and are bookable.
- `GET /v1/consult/public/availability?serviceId=&therapistId=`: only slots
  of therapists who offer that service; narrowed to one therapist when given.
  Open slots (no service on the slot) count only for offering therapists.
- `POST /v1/consult/public/bookings`: the server checks the slot's therapist
  offers the service. Never trusted from the page.
- Practice settings: `PUT /v1/consult/services/:id/therapists` (owner/admin):
  the list of therapists; an empty list means "everyone".
- `GET /v1/consult/public/therapists`: the team for the practice page, with
  each therapist's services.

## Booking wizard (apps/app/src/pages/public/booking)

- Steps: Service → **Therapist** (only when more than one offers it) → Time →
  Details → Review and pay.
- Therapist cards: photo, name, specialty, "Full profile" (opens
  `/team/<handle>` on the practice's own site, same tab). Choosing one shows
  only their times.
- `/book?therapist=<handle>` opens with that therapist chosen; if they offer
  only one service, it is chosen too. A handle the practice doesn't have is
  ignored.
- The chosen therapist shows on the review step and in the confirmation.

## Practice page (clinic, more than one bookable therapist)

- An **Our therapists** section: one card each with photo, name, specialties,
  the services they offer, **Book with [name]** (`/book?therapist=`) and
  **Full profile** (`/team/<handle>`).
- **`/team/<handle>`**: the therapist's profile (the same content as their
  therapysts.com page) inside the practice's site: practice header and menu,
  a "Book with [name] at [practice]" card listing only the services they offer
  there, and no "Practises at" block. Search engines are pointed at the
  therapysts.com page (canonical), so the therapist doesn't compete with
  themselves. A handle that isn't a bookable therapist of this practice: 404.
- The hero leads with the practice, not one therapist.

## Personal profile (apps/profiles, therapysts.com/name)

- A **Practises at** block listing each practice the person is a bookable
  therapist at and hasn't hidden, each with **Book with me**
  (`https://<practice address>/book?therapist=<handle>`).
- A therapist who has left a practice: the block drops it on the next profile
  refresh (purge the profile's cache tag when membership changes).

## Dashboard

- My profile → **Where I practise**: each practice the therapist belongs to,
  with "Show on my therapysts.com profile" (on by default). New
  `showOnProfile` flag on the membership.

- Settings → Services: each service gets **Who offers this**: "Everyone" (the
  default) or chosen therapists, with a note when a chosen therapist has no
  weekly hours.
- Therapist's own **My profile** vs the owner's **Practice page**: names and
  one-line descriptions that make the difference plain ("You, wherever you
  work" / "Your clinic's page"). Staff therapists cannot edit the practice page.

## Tests

- No rows: every therapist offered (back-compatible); rows: only those.
- Availability for a service never includes a non-offering therapist's slot,
  open or named.
- Booking a slot whose therapist doesn't offer the service is refused.
- Wizard: step shown with two or more therapists, skipped with one; `?therapist=`
  preselects; an unknown handle is ignored.
- Practice page shows the team only with more than one bookable therapist.
- Profile shows each practice with a correct Book with me link, and none the
  therapist has hidden.
- `/team/<handle>` shows only that practice's services and booking, never
  another practice; 404 for someone who isn't on the team.

## Later

- Per-therapist price for a service.
- "First available" across therapists, if clinics ask for it.
