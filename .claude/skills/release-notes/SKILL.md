---
name: release-notes
description: Write the Unreleased notes in CHANGELOG.md from everything done since the last release, in plain language for practices, filed under New/Improved/Fixed/Security/Breaking. Use when the user types /release-notes, asks to summarize finished work as notes, or at the end of any finished piece of work.
---

# Release notes

Turn the work done since the last release into the **Unreleased** notes in
`CHANGELOG.md`. Practices read these on the What's new page, so write for a
therapist or receptionist, not a developer.

## Steps

1. Run `pnpm release changes`. It lists every commit since the last release
   tag, oldest first, with its message and the files it touched. If a commit
   message is unclear, read its diff with `git show <hash>`.
2. Read the current `## Unreleased` section of `CHANGELOG.md`. Keep what is
   already there; add only what is missing, and merge duplicates.
3. Decide, for each change, whether a practice or client would notice it:
   - Leave out tests, CI, refactors, tooling, docs and dependency bumps,
     unless they change something people see or rely on.
   - Several commits about one thing become one note.
   - A fix to something added since the last release is not a separate
     "Fixed" note: describe the finished feature once.
4. File each note under exactly one heading, in this order:
   - `### Breaking`: something stops working the way it did, or people must
     act (re-connect, change a setting). This makes a major release; use it
     only when true.
   - `### New`: something they could not do before.
   - `### Improved`: something that already existed works better.
   - `### Fixed`: something that was broken now works.
   - `### Security`: something that keeps data or accounts safer.
5. Write each note as a `- ` bullet:
   - Plain words, present tense, what they can now do or what changed for
     them. Start with **the feature name in bold** for New and Improved.
   - No file names, routes, code, ticket numbers or internal names.
   - One or two lines. Name where to find it when that helps ("from
     Settings", "on the Schedule").
   - An optional one-line plain summary may go above the first heading.
6. Run `pnpm release --dry-run` and `node --test scripts/release.test.mjs`.
   Fix any refusal (misfiled note, unknown heading).
7. Report: the notes written, and the version the dry run would release.
   Do not run `pnpm release` itself unless the user asked to release.

## Releasing (only when asked)

`pnpm release`, then commit `package.json` and `CHANGELOG.md` on dev with the
message `Release x.y.z`. Merging dev into main tags it and publishes the notes.
