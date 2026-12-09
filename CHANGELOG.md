# Changelog

What changed in Therapysts, newest first, written for the practices that use
it. Practices read these notes on the What's new page in their dashboard.

## How to add notes and release

Notes are written as each piece of work finishes. In Claude Code, type
`/release-notes`: it reads everything since the last release
(`pnpm release changes`) and writes the notes below for you.

Each note goes under **Unreleased**, beneath one of these headings:

- `### New`: something practices could not do before
- `### Improved`: something that works better
- `### Fixed`: something that was broken
- `### Security`: something that keeps data safer
- `### Breaking`: something that stops working the way it did

Then run `pnpm release`. It reads the headings and picks the version itself:
Breaking makes a major release (2.0.0), New a minor one (1.1.0), and the rest
a patch (1.0.1). `pnpm release --dry-run` shows what it would do first. When
the release reaches main, it is tagged on GitHub with these notes.

## Unreleased

## [1.0.0] - 2026-12-09

The first numbered release. It covers everything live today.

### New

- **Therapysts Desk**: schedule, clients, session notes, payments, forms and
  assessments in one place, with a 14-day free trial of Starter and no card.
- **Your own web address**: add a custom domain from Settings and it finishes
  on its own once the DNS records are in. The page says what it is waiting on
  at each step.
- **Google Calendar sync**, Paystack and manual bank transfer payments, and
  email reminders.
- **Client portal**: clients book, pay and join sessions from your portal,
  with a code sent by email to confirm who is booking. Clients of several
  practices see all their sessions and move between portals.
- **Public profiles** on therapysts.com. A practice address typed with .com
  instead of .app now goes to the right place.
- Therapists and clients can delete their own accounts.
- **What's new**: this page, from the account menu. A dot there means a
  release you have not read yet.

### Security

- The app enforces its Content Security Policy, and both sites require HTTPS.
- Nightly encrypted backups, kept off the server.
