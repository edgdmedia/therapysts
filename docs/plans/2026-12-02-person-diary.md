# One diary per therapist

Decided with the product owner on 2 Dec 2026, after PR #198 (practice switcher,
cross-practice clash checks).

## The problem

A therapist can work at several practices: one they own and clinics they join.
Today each practice keeps its own copy of the therapist's working week
(`TherapistWeeklyTime`, keyed by the practice profile), so:

- the therapist sets hours separately in every practice;
- the same hour can be offered by two practices, and #198 had to bolt on a
  "booked elsewhere" check and refuse overlapping hours;
- staff and clients could meet messages like "booked at another practice".

## Decisions

1. **Hours belong to the person, not the practice.** One set of working hours
   per person (`Profile.userId`), edited on one "My hours" page.
2. **Each block of hours is marked "Any practice" or for one named practice.**
   A block for several named practices is several rows.
3. **In-person hours always name a practice** (the room is that practice's).
   "Any practice" hours are online only.
4. **Hours are time ranges (09:00–13:00), not session start times.** Each
   practice cuts a range into sessions using its own session length and gap,
   which stay on `ConsultTherapistProfile`.
5. **Time off belongs to the person.** Leave entered anywhere applies at
   every practice.
6. **Bookings stay inside each practice** (clients, notes, money stay apart).
   Whether a time is free is decided per person: a time booked at any practice
   is simply not offered at any other.
7. **No refusal wording about other practices.** Lists never show a taken
   time. If a time is taken between seeing and confirming, the existing
   "That time was taken while you were choosing it" wording is used, as for
   any other just-taken time.
8. **Who edits:** the therapist edits all their hours. A practice admin edits
   only the blocks marked for their practice, never "Any practice" blocks.
9. **"Any available therapist"** is a per-service setting, off by default.
   When on, clients see every time at which at least one therapist offering
   the service is free; the system assigns the one with the fewest sessions
   that week; staff can reassign. A returning client books with their own
   therapist.
10. **Not in this version:** practice opening hours, daily or weekly limits.
    Next in line: one daily maximum per person, across all practices.

## Data

New table `TherapistHours`:

| column | notes |
|---|---|
| `userId` | the person |
| `tenantId` | null = any practice |
| `weekday` | 0 = Monday … 6 = Sunday |
| `start`, `end` | 'HH:MM', Lagos time, end after start |
| `allowsOnline`, `allowsInPerson` | in-person needs `tenantId` and `locationId` |
| `locationId` | a location of `tenantId` |

Rules checked on save: in-person rows name a practice and one of its active
locations; the person is an active therapist at `tenantId`. Blocks may
overlap (9–13 online for any practice and 9–13 in person at one clinic):
whichever practice books the hour first takes it everywhere.

Migration: every `TherapistWeeklyTime` row becomes a `TherapistHours` row for
its practice, `start` to `start + sessionLengthMinutes`. Nothing anyone sees
changes on day one. `TherapistWeeklyTime` is kept read-only for one release,
then dropped.

`TimeOff` keeps its table; "away" is checked across all the person's
profiles.

## How times are made

Unchanged machinery: each practice materialises open `ConsultAvailability`
rows 28 days ahead and bookings point at them. Only the input changes:

- a practice's pattern for a therapist = the person's rows with
  `tenantId = this practice` or `tenantId = null`, cut by that practice's
  session length and gap;
- saving hours regenerates every practice the person works at;
- the per-person busy filter from #198 (`busyElsewhere`) stays on every list
  and every claim;
- booking claims take a per-person advisory lock (key on `userId`), so two
  practices cannot book the same hour in the same instant.

## Removed

- `assertHoursFreeElsewhere` and the "overlaps your hours at …" refusal.
- `BOOKED_ELSEWHERE` and the "already booked at another practice" wording;
  `assertFreeElsewhere` throws the existing just-taken wording.
- The "My working hours" comparison on My week (replaced by My hours).

## Phases

1. **Diary data**: `TherapistHours`, migration and backfill, generation reads
   it, saving regenerates all the person's practices, person-wide time off,
   per-person lock, wording removed. Existing hours page writes practice
   rows, so the UI keeps working.
2. **My hours page**: one page in the therapist's account: ranges, "Any
   practice" or a named practice, online / in person. Practice admins see and
   edit only their practice's rows.
3. **Any available therapist**: service setting, booking flow option,
   assignment rule, reassignment by staff.

## Phase 3 as built

- `ConsultService.anyTherapist` (off by default), a tick box on Services &
  pricing for clinics with two or more therapists.
- Booking page: "Any available therapist" is the first card in the
  therapist chooser. Times from every therapist who offers the service are
  shown once per start; the request carries `anyTherapist: true`.
- The API assigns at booking (`anyTherapistTime`, `pickTherapist`): from the
  times the booking page lists at that start, the client's most recent
  therapist here if free then, else the fewest non-cancelled sessions here
  that Lagos week (Monday to Sunday), ties to the first listed.
- Reassignment: Edit session's time picker lets anyone with
  `sessions.view-all` choose another therapist who offers the service and one
  of their open times. Custom times stay with the session's own therapist.
- Not done: a returning client is kept with their own therapist only when
  that therapist is free at the time they pick; the page does not narrow the
  times to their therapist. Session counts are per practice, not across all
  the person's practices.
