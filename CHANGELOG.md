# Changelog

What changed in Therapysts, newest first, written for the practices that use it.
Each release has a version number: the first part changes when something stops
working the old way, the middle part when something new arrives, the last part
for fixes.

How to release: add notes under **Unreleased** as you work, then run
`pnpm release patch` (fixes only), `pnpm release minor` (something new) or
`pnpm release major` (something changes how practices work). Merging that into
main tags the release on GitHub with these notes.

## Unreleased

## [1.0.0] - 2026-12-09

The first numbered release. It covers everything live today.

### Practices

- Therapysts Desk: schedule, clients, session notes, payments, forms and
  assessments in one place, with a 14-day free trial of Starter and no card.
- A practice's own web address: add a custom domain from Settings and it
  finishes on its own once the DNS records are in. The page says what it is
  waiting on at each step.
- Google Calendar sync, Paystack and manual bank transfer payments, and
  reminders by email.
- Therapists and clients can delete their own accounts.

### Clients

- Book, pay and join sessions from the practice's portal, with a code sent by
  email to confirm who is booking.
- Clients of several practices see all their sessions and move between portals.

### Profiles

- Public therapist profiles on therapysts.com. A practice address typed with
  .com instead of .app now goes to the right place.

### Security

- The app enforces its Content Security Policy, and both sites require HTTPS.
- Nightly encrypted backups, kept off the server.
