# One app, every practice

Decided with the product owner on 3 Dec 2026, after trying the person diary
(PR #200) locally. Builds on docs/plans/2026-12-02-person-diary.md.

## The problem

Switching practice signs you in again as your profile there and reloads to
Today. About 26 of the app's 29 staff screens are per practice, and that
stays (clients, notes and money live inside each practice, person-diary
decision 6). The friction is elsewhere:

- you lose your place on every switch;
- your own sessions and hours across practices live on separate pages
  (My week, My hours) that look nothing like Sessions and Availability;
- a session at another practice cannot be opened without switching first,
  then finding it again;
- notifications are per practice, so you only hear about the one you are in.

## Decisions

1. **Switching keeps your page.** Schedule at A opens Schedule at B. A page
   about one record (a session, a client, a form) opens its list instead,
   since that record is not in the other practice.
2. **Sessions and Availability have a scope: "This practice" or "All
   practices".** Same page, same layout, same table. The choice is shown only
   to people in two or more practices, and lives in the address
   (`?scope=all`) so links and a switch keep it.
3. **Sessions, All practices** lists *your own* sessions everywhere: the same
   columns, tabs (Upcoming, Past, All) and search, plus a Practice column.
   Never other practitioners' sessions at other practices, even for someone
   who sees every diary in one of them.
4. **Availability, All practices** is your weekly hours as one diary: each
   block marked "Any practice (online)" or a named practice (what My hours
   does now), and your time off, which already applies everywhere. Settings
   that belong to one practice (session length, gap, cancellation notice,
   one-off times) are shown per practice, read-only, with a link to edit them
   there.
5. **Opening something at another practice switches for you.** Clicking a
   session in All practices switches to its practice and opens that session
   in one step. The same holds for notifications (decision 7).
6. **The practice is always named** on anything from all practices: a column
   in Sessions, a label on each block in Availability, a tag on each
   notification.
7. **Notifications from every practice** in the one bell and list, each
   tagged with its practice. Unread counts add up across practices.
8. **My week and My hours retire.** Their addresses redirect to Sessions and
   Availability with `?scope=all`; the switcher's links point there.

## How it is built

- **Switch:** the switcher sends you to the same path at the new practice;
  `/dashboard/sessions/:id` → `/dashboard/sessions`, `/dashboard/clients/:id`
  → `/dashboard/clients`, form editors → forms. Query string kept.
- **Open across:** `?practice=<profileId>` on a session link. The page
  switches first when the profile isn't the current one, then loads.
- **API, sessions:** `GET /v1/consult/me/sessions?status=&q=` returns the
  Sessions row shape plus `practice { profileId, name }`, for the signed-in
  person's own profiles only (extends `mySessionsAcross`).
- **API, hours:** the existing `GET`/`PUT /v1/consult/me/hours`.
- **API, notifications:** `GET /v1/notifications?scope=all` across the
  person's active profiles, with the practice on each row; marking read stays
  per row and is checked against the person's own profiles.

## Phases

1. **Switch keeps your page; Sessions with All practices** (replaces My week,
   opens across practices, Practice column).
2. **Availability with All practices** (replaces My hours, time off there,
   per-practice settings read-only).
3. **Notifications from every practice.**
4. **All practices in the switcher** (decided 3 Dec 2026, replaces the
   per-page scope control of decision 2):
   - The switcher lists **All practices** first, then each practice with
     its role. Offered to people with their own clinical work in two or more
     practices; on by default for them; remembered on the device.
   - All practices shows only the pages that add up, or that are the
     person's own: Today, My profile (the public profile is per person),
     Schedule, Sessions, Availability, Notifications, Account & preferences. Clients, notes, forms, money and
     practice settings are hidden; opening any page outside the list (or a
     link with `?practice=`) leaves All practices for that practice.
   - "All" means your own work. An owner sees the whole team only by
     choosing the practice, and Sessions says so.
   - Something new (a booking) asks "At which practice?" first, then opens
     there.

## As built

- **Phase 1:** `samePageAt` (practiceNav) decides where a switch lands;
  `PracticeShell` handles `?practice=`; `GET /v1/consult/me/sessions`
  (`listMySessions`); `/dashboard/my-week` redirects to Sessions, All practices.
- **Phase 2:** one `ScopeToggle` / `usePracticeScope` (components/shell/PracticeScope)
  for both pages. Availability, All practices: weekly hours are `PersonHours`
  (was My hours, saved through `me/hours`) plus each practice's booking rules
  with a "Change at" link; Time off as before; Upcoming times and the booking
  rules form stay per practice. `/dashboard/my-hours` redirects there.
  Time off lists the sessions already on those days at every practice; one at
  another practice links there to move it.
- **Phase 3:** the bell is always across practices for staff (no `?scope`
  parameter needed): `NotificationService.bellProfiles` = the signed-in
  profile plus the person's other active, non-client profiles. List, count,
  read, read-all and archive all use it; each item carries `practice`, and a
  link into another practice gets `?practice=<profileId>`. A client's bell is
  unchanged.
- **Phase 4:** `useAllPractices` / `setAllPractices` (components/shell/PracticeScope)
  hold the mode; `AllPracticesOr` picks the page form; `practiceSections` and
  `bottomNavFor` take an `allPractices` flag; `PracticeShell` leaves the mode
  on one-practice pages and on `?practice=`, and turns it on for `?scope=all`.
  Today is `AllPracticesToday`; Schedule is `AllPracticesSchedule` (the same
  `SchedulePage` with `allPractices`); `ChoosePracticeDialog` asks where a
  new booking goes.
