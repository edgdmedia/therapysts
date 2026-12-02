# Design adjustments, 1 Dec 2026

Owner's requests, to be done on branch `design/adjustments` (from `dev`).
Marketing pages are Astro in `apps/profiles` (therapysts.com and the Desk
site at therapysts.app, which also shows at therapysts.com/desk). The
dashboard is React in `apps/app`, using the shared shell in `packages/ui`.

## A. Homepages (`apps/profiles`)

### A1. Remove "Pause headlines"
`src/components/HeroHeadline.astro:33` has a pause control for the rotating
headline. Remove the control. Check the rotation still respects
`prefers-reduced-motion` (show one static headline then), and that no CSS or
script is left orphaned.

### A2. Shorter hero, seen at a glance
Both homes (`DeskHome.astro`, `ProfilesHome.astro`): the hero should fit with
room to spare in one screen. Target: hero ≤ ~70vh on a 1366×768 laptop and on
a 390×844 phone, with the main call to action and the first line of the next
section visible without scrolling. Reduce vertical padding, min-height and
spacing between headline, lead and buttons; do not shrink the headline below
what keeps it readable. No content removed except what A1 removes.

### A3. Lists that read as run-on sentences
These are lists, and must look like lists, not one sentence:
- `ProfilesHome.astro:27` `shows` = Who you help · Your training · How you
  work · Your fees · Languages · How to reach you
- `DeskHome.astro:54` `trust` = No card needed · Payments in naira ·
  Encrypted session notes · PHQ-9 and GAD-7 scored
Render each as a real `<ul>` with visible item markers (a check icon or chip
per item, wrapping cleanly on mobile), so no reader takes it for a sentence.
Keep the `hero-note` lines (strings joined with " · ") as they are.

### A4. Pricing lives on the Desk home, with a real comparison table
Today `therapysts.com/desk` shows plans and a "Compare plans" link to
`therapysts.app/pricing` (`pages/pricing.astro`), a separate page with the
same plans.
- Put the full plans section on the Desk home (`DeskHome.astro`) as
  `<section id="pricing">`: the plan cards, then a **comparison table**.
- Comparison table: one column per plan (from the API via `lib/plans.ts`,
  `fetchPlans`/`planFeatures`, the same data the pricing page uses now; never
  hard-code prices or limits), one row per feature, a check or a value
  (e.g. "5 staff", "₦… per month") in each cell, a dash where the plan doesn't
  have it. Header row sticky on scroll; on mobile the table scrolls sideways
  inside its own container with the feature column pinned. Use `<table>`,
  `<th scope>`, and an accessible name for check/dash cells
  ("Included" / "Not included").
- "Compare plans" becomes an in-page link to `#compare`.
- `/pricing` on the Desk host: **redirect 301 to `/#pricing`** (keep the
  route so old links and search results still work). The profiles host
  already redirects to the Desk; point that at `${appOrigin}/#pricing` too.
- Update every link to `/pricing`: `terms.astro:126`, `DeskHome.astro:156`,
  sitemap, canonical tags, and the app (`git grep -n "/pricing"`).
- Delete what's left of `pages/pricing.astro`'s page markup and styles once
  the redirect is all it does; move the parts the home now needs.

### A5. Footer: "by", not "Run by"
`src/components/SitePage.astro:78`: "© Therapysts · Run by EDGD Media
Digital Solutions Ltd" → "© Therapysts · by EDGD Media Digital Solutions Ltd".
Check any other footer copy (`git grep -n "Run by"`).

### A6. Up to 8 features on the Desk home
`DeskHome.astro:46` `features`: extend to 8 (no more), each a real,
shipped capability. Confirm each exists in the code before writing it.
Candidates already built: online booking with a public booking page;
Paystack payments and bank transfer; video sessions (built-in or Google Meet);
encrypted session notes with PHQ-9/GAD-7/PCL-5 scored; intake forms;
reminders by email/SMS/push; Google Calendar sync; team and roles; client
portal; custom domain. Keep the existing title + one-line style; keep the grid
balanced (2×4 desktop, 1 column mobile).

## B. Dashboard (`apps/app` + `packages/ui`)

### B1. A top header with an account dropdown
Most dashboards have a header bar with an account menu. Add one to the
practice dashboard:
- `packages/ui/src/layout/AppShell.tsx` already takes a `header` prop; use it
  from `apps/app/src/components/shell/PracticeShell.tsx`.
- Header contents: page area on the left (leave room; no new breadcrumbs
  needed), on the right the notification bell (`NotificationBell.tsx`) and an
  account button (avatar + name) opening a dropdown with: the user's name and
  practice, My profile, Settings, Switch to admin (only when allowed, as
  `AccountMenu.tsx` does today), and Log out.
- Move this out of the sidebar: `AccountMenu` should no longer render in the
  sidebar footer for the practice shell. Reuse `AccountMenu.tsx`'s logic;
  don't duplicate it.
- Accessible menu: button with `aria-haspopup="menu"` and `aria-expanded`,
  items as `role="menuitem"`, Escape closes and returns focus, arrow keys move.
- Mobile: header stays; the dropdown fits the screen.
- Do the same for `ClientShell.tsx` and `pages/admin/PlatformAdminLayout.tsx`
  only if it is the same few lines; otherwise practice shell only and list
  the others in the report.

### B2. Collapse is an icon at the top of the sidebar, not a menu item
`packages/ui/src/navigation/Sidebar.tsx` (`CollapseIcon`, `onToggleCollapse`):
move the collapse control from the nav list to a small icon button at the
top of the sidebar, beside the brand. `aria-label` "Collapse sidebar" /
"Expand sidebar", `aria-expanded`, visible focus ring, tooltip/title. In the
collapsed state the same icon sits at the top and expands it. This is shared
by every shell, so all of them change; update their tests.

### B3. Settings is the last menu item
`apps/app/src/components/shell/practiceNav.tsx:51`: Settings goes last in
the main nav (and in the mobile bottom nav/More list, line ~154, if that has
an order). Keep its `tourId: 'nav-settings'`; check the product tour
(`git grep -n nav-settings`) still points at it.

### B4. The active menu item is still Unclutter Desk green
The owner sees the selected sidebar item in the old Unclutter Desk green.
The base tokens are already Therapysts blue (`packages/ui/src/tokens/colors.css`:
`--desk-sidebar-active` #1E3F7A, `--desk-pine-400` #6189CC,
`--desk-nav-active-bg` in `elevation.css`), so find the real source first:
- the practice brand colour applied through `BrandProvider` (`apps/app/src/App.tsx`
  `practiceBrand`, `packages/ui` brand slots): a default or fallback primary
  colour that is still Unclutter green, in code, the tenant default, or the
  seed/demo data;
- `--desk-active` (#1F7A4D, a green success token) or any other green used for
  an active/selected nav state in `NavItem.tsx`, `Sidebar.tsx`, `BottomNav`,
  the settings tab hub, or `apps/app/src/index.css`;
- `git grep -niE "1F7A4D|#2e7d5b|unclutter.*(green|primary)|emerald|green-[0-9]"`
  in shell/nav code.
Fix it at the source so the active state uses the Therapysts brand (see
`packages/ui/src/brand/therapysts/tokens.json`), keeping 4.5:1 contrast.
If the green is a practice's own chosen brand colour, the nav should not use
it for the active state on the dark sidebar unless that is the documented
design; say in the report which it was. Don't change `--desk-active` itself
where it means "success" (badges, confirmations).

## Rules
- Use the existing design tokens (`packages/ui/src/tokens`) and components;
  no new colours, fonts or libraries.
- Keep accessibility tests passing (`apps/profiles` a11y suite: Lighthouse ≥ 95,
  axe no serious/critical) and add/adjust unit tests for each change: footer
  text, pricing redirect, comparison table cells, list markup, header menu
  (open, items, logout), collapse button location and labels, nav order.
- After each part (A, B) run: `pnpm typecheck`, `pnpm --filter
  @therapysts/{app,ui,profiles} test`, `pnpm --filter @therapysts/app build`,
  `pnpm --filter @therapysts/profiles build`.
- Commit each numbered item separately, message stating what changed and why.
  End every commit message with: `Co-Authored-By: opencode <noreply@opencode.ai>`
- Do NOT push, open PRs, merge, deploy, run ssh/scp/rsync, or touch any other
  branch, worktree or database.

## Report (final message)
For each item A1–B3: done / partly / not, files changed, tests added, and
anything you were unsure of. Then the final typecheck, test and build results.
