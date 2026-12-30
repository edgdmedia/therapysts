# One Page for Solo Therapists Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A solo therapist edits, publishes and shares one page; the practice address stays behind it for booking.

**Architecture:** The API decides whether a practice is "one page" (the rule `resolvedHomePage` already applies at the edge) and which link to share, and returns both on `GET /v1/tenant/brand`. The app reads those two values everywhere instead of working them out per screen. Publishing gains a booking choice, used by the profile editor and a new setup step.

**Tech Stack:** NestJS + Prisma (`apps/api`), React + SWR + Tailwind (`apps/app`), Vitest and Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-30-solo-one-page-design.md`

## Global Constraints

- Work on `dev` in the main folder: no worktree, no new branch. Never push to `main`.
- No new database fields and no new dependencies.
- No profile is ever published without the therapist pressing Publish.
- "Solo" is `TenantService.soloOwner()`: one active therapist, who is the owner.
- Hidden practice text is kept, never deleted.
- Clinics keep their practice page, its settings and its templates unchanged.
- Fake only the network or database in tests; render real pages and components.
- Run API tests from `apps/api` and app tests from `apps/app`, both with `npx vitest run <path>`.
- Copy: "Your profile is free"; never say the free plan takes bookings.

## Review Focus

1. A therapist whose plan has no Desk publishes: it publishes, with no booking choice and no upgrade error (Task 4).
2. Saving the booking choice fails while publishing: nothing is published, the error shows, and Publish can be pressed again (Task 4).
3. Someone in setup already has specialties on their profile: publishing adds to them, never replaces them (Task 5).
4. A profile-first therapist who already published switches on booking: setup has no "Your page" step (Task 5).
5. A receptionist opens the dashboard: no profile card and no error (Task 6).

## Decisions this plan adds to the spec

- **Customised homepages are protected at the moment of publishing, not by a one-off data update.** It gives the same result for today's practices, and also covers anyone who customises later and publishes after that.
- **Setup also asks for profession.** Drafts made at practice signup default to "Counsellor", so a psychologist would otherwise publish the wrong title.
- **"Use my profile for my practice page" moves inside the advanced option** instead of disappearing. It still controls colours and empty fields on a separate practice page.
- **The booking choice sits beside the Publish button.** Preselecting it in the "How clients book you" section would override someone who had saved "Contact only".

---

### Task 1: The one-page rule and the link to share (API)

**Files:**
- Modify: `apps/api/src/modules/tenant/tenant.service.ts` (`withSoloProfile`, `resolvedHomePage`, `getTenantBrand`)
- Test: `apps/api/src/modules/tenant/solo-home.spec.ts`, `apps/api/src/modules/tenant/solo-profile.spec.ts`

**Interfaces:**
- Produces, on `GET /v1/tenant/brand`: `onePage: boolean` and `share: { kind: 'PROFILE'; handle: string } | { kind: 'PRACTICE' }`.
- `onePage` is true exactly when `resolvedHomePage` returns `PROFILE`. `share.kind` is `PROFILE` when `onePage` is true and there is no custom domain with `customDomainStatus === 'ACTIVE'`; otherwise `PRACTICE`.

- [ ] **Step 1: Write failing tests** in `solo-home.spec.ts`, using its `world()` helper, one per row, asserting `getTenantBrand(1n)`:

| Test name | World | `onePage` | `share` |
|---|---|---|---|
| `shares the profile once a solo owner publishes` | SOLO, OWNER, PUBLISHED | `true` | `{ kind: 'PROFILE', handle: 'ada-obi' }` |
| `shares the practice link while the profile is a draft` | status `DRAFT` | `false` | `{ kind: 'PRACTICE' }` |
| `shares the connected domain, still one page` | `customDomain: 'book.ada.ng'`, `ACTIVE` | `true` | `{ kind: 'PRACTICE' }` |
| `ignores a domain that is not verified yet` | same, `PENDING` | `true` | `{ kind: 'PROFILE', handle: 'ada-obi' }` |
| `shares the practice page the owner chose to keep` | `homePage: 'PRACTICE'` | `false` | `{ kind: 'PRACTICE' }` |
| `shares the practice address for a clinic` | a second active THERAPIST | `false` | `{ kind: 'PRACTICE' }` |

  Add `goes back to one page when the second therapist leaves`: the same world with that member's status `inactive` gives `onePage: true`.

- [ ] **Step 2: Write failing tests** in `solo-profile.spec.ts` for a published owner with `homePage: null`:
  - `uses the profile's words even where the practice has its own`: `withSoloProfile` with filled `welcomeMessage`, `tagline`, `city` and `logoUrl` returns the profile's `about` and `headline`, `welcomeTitle: null`, and does not return `city` or `logoUrl`.
  - `does so even when "use my profile" was switched off`: same result with `useProfile: false`.
  - `leaves a separate practice page alone`: with `homePage: 'PRACTICE'`, filled fields are not overridden.

- [ ] **Step 3: Run both files.** Expected: the new tests FAIL and the existing ones pass.

- [ ] **Step 4: Implement.** `resolvedHomePage` stays the only place that decides. `getTenantBrand` also selects `isActive`, but does not add it to the response. In `withSoloProfile`, when the practice is one page, `about` and `headline` win over the practice's text, `welcomeTitle` is `null`, and the profile palette applies. When it isn't, behaviour is exactly as today.

- [ ] **Step 5: Run both files, then `npx tsc --noEmit -p .`.** Expected: PASS, no type errors.

- [ ] **Step 6: Commit** `Decide a practice's one page and share link in the API`

---

### Task 2: Publishing keeps a customised homepage (API)

**Files:**
- Modify: `apps/api/src/modules/practitioner-profile/practitioner-profile.service.ts` (`ownChecklist`, `publishOwn`)
- Test: `apps/api/src/modules/practitioner-profile/practitioner-profile.service.spec.ts`

**Interfaces:**
- Produces, on `GET /v1/practitioner-profile/me/checklist`: `becomesFrontPageOf: string | null`, the practice's slug when publishing will put this profile at its address, else null.

- [ ] **Step 1: Write failing tests**
  - `keeps a customised homepage on first publish`: for each of `homeLayoutKey: 'story'`, `showReviewsOnHome: true` and `homeHeroImageUrl: 'https://x/p.jpg'`, with `homePage: null` and `publishedAt: null`, publishing sets that practice's `homePage` to `PRACTICE`.
  - `leaves a classic homepage to be replaced`: Classic, no reviews, no photo: `homePage` is not written.
  - `does not change the choice when publishing again`: `publishedAt` set: `homePage` is not written.
  - `never touches a practice they do not own`: membership role `THERAPIST`: `homePage` is not written.
  - `says which address the profile will take over`: solo owner, Classic, `homePage: null` gives `becomesFrontPageOf: 'ada'`; it is null for a clinic, a customised homepage, or `homePage: 'PRACTICE'`.

- [ ] **Step 2: Run the file.** Expected: new tests FAIL.

- [ ] **Step 3: Implement.** Query the user's active `OWNER` memberships directly with Prisma; the tenant module already imports this one, so importing `TenantService` here would be circular. Write `homePage` and `status: 'PUBLISHED'` in one transaction.

- [ ] **Step 4: Run the file and the type check.** Expected: PASS.

- [ ] **Step 5: Commit** `Keep a customised practice homepage when its owner publishes`

---

### Task 3: One link to share, everywhere (app)

**Files:**
- Create: `apps/app/src/utils/shareLink.ts`, `apps/app/src/utils/__tests__/shareLink.test.ts`
- Modify: `apps/app/src/pages/practice/DashboardPage.tsx`, `apps/app/src/pages/practice/settings/BrandSettingsPage.tsx`, `apps/app/src/pages/practice/settings/SettingsDomainPage.tsx`, `apps/app/src/components/onboarding/DashboardTour.tsx`
- Test: `apps/app/src/pages/__tests__/DashboardShareLink.test.tsx` (create), `apps/app/src/pages/practice/settings/__tests__/SettingsDomainPage.test.tsx`, `apps/app/src/pages/__tests__/BrandSettingsPage.test.tsx`

**Interfaces:**
- Consumes: `share` from Task 1.
- Produces:

```ts
export type PracticeShare = { kind: 'PROFILE'; handle: string } | { kind: 'PRACTICE' };
export interface ShareableBrand { slug?: string | null; customDomain?: string | null; customDomainStatus?: string | null; share?: PracticeShare }
/** The one link this practice gives clients. */
export function shareLink(brand: ShareableBrand): string;
/** Straight to choosing a time, always on the practice's own address. */
export function straightToBookingLink(brand: ShareableBrand): string;
```

- [ ] **Step 1: Write failing unit tests**

```ts
expect(shareLink({ slug: 'ada', share: { kind: 'PROFILE', handle: 'ada-obi' } })).toBe('https://therapysts.com/ada-obi');
expect(shareLink({ slug: 'calm', share: { kind: 'PRACTICE' } })).toBe(practiceBookingUrl('calm'));
expect(shareLink({ slug: 'ada', customDomain: 'book.ada.ng', customDomainStatus: 'ACTIVE', share: { kind: 'PRACTICE' } })).toBe('https://book.ada.ng');
expect(shareLink({ slug: 'ada' })).toBe(practiceBookingUrl('ada')); // an API from before Task 1
expect(straightToBookingLink({ slug: 'ada', share: { kind: 'PROFILE', handle: 'ada-obi' } })).toBe(`${practiceBookingUrl('ada')}/book`);
```

- [ ] **Step 2: Write failing page tests**
  - Dashboard: `shows and copies the profile link for a solo therapist`. The field labelled "Your link" holds `https://therapysts.com/ada-obi`, the button reads "Copy your link", and a "Straight to booking" link points to the practice's `/book`.
  - Dashboard: `shows the practice address for a clinic`.
  - Booking address settings: a "Your link" card shows `shareLink`, above the existing address card.
  - Brand settings: the header shows `shareLink`.

- [ ] **Step 3: Run them.** Expected: FAIL.

- [ ] **Step 4: Implement** with `practiceBookingUrl` and `profilePath`. Keep the dashboard's `data-tour="booking-link"` anchor. Tour step copy: title "Your link", body "Share it with clients, or copy it here. This is where they find you and book."

- [ ] **Step 5: Run these tests, `DashboardUpcoming`, `DashboardProfilePhoto` and the type check.** Expected: PASS.

- [ ] **Step 6: Commit** `Show one link to share across the dashboard and settings`

---

### Task 4: Choose how clients book when publishing (app)

**Files:**
- Create: `apps/app/src/pages/practice/profile/BookOnPublish.tsx`
- Modify: `apps/app/src/pages/practice/profile/PublicProfileEditor.tsx` (checklist card, `publish`), `apps/app/src/pages/practice/profile/profileApi.ts` (`Checklist.becomesFrontPageOf: string | null`)
- Test: `apps/app/src/pages/practice/profile/__tests__/BookOnPublish.test.tsx`

**Interfaces:**
- Consumes: `profileApi.booking()`, `profileApi.setBooking()`, `profileApi.publish()`, `useEntitlements()`.
- Produces:

```ts
export interface BookOnPublishState {
  /** Draft, "Contact only", practice ready to take bookings, and a plan with Desk. */
  offered: boolean;
  throughTherapysts: boolean; // starts true
  setThroughTherapysts(on: boolean): void;
  /** Saves the booking choice if offered and chosen, then publishes. Throws if either fails. */
  publish(): ReturnType<typeof profileApi.publish>;
}
export function useBookOnPublish(status: ProfileStatus | undefined): BookOnPublishState;
export function BookOnPublish({ state }: { state: BookOnPublishState }): React.ReactElement | null;
```

- [ ] **Step 1: Write failing tests**, rendering the real editor:
  - `publishes with a Book button by default`: `PUT me/booking { mode: 'DESK' }` is sent before `POST me/publish`.
  - `publishes as contact only when that is chosen`: no `PUT me/booking`.
  - `does not offer booking without a Desk plan, and still publishes`.
  - `does not offer booking until there is a service and open times`.
  - `does not publish when the booking choice cannot be saved`: the PUT rejects; the error shows, `me/publish` is never called, and Publish is enabled.
  - `says when the profile will take over the practice address`: `becomesFrontPageOf: 'ada'` shows "This will also become the front page of ada.therapysts.app."

- [ ] **Step 2: Run the file.** Expected: FAIL.

- [ ] **Step 3: Implement** as a labelled radio group, "How should clients book you?", with "Clients book through Therapysts" and "Contact only", directly above Publish. `BookingChoice` is unchanged.

- [ ] **Step 4: Run this file, `BookingChoice`, `ProfilePage`, `PublicProfileEditor.brandColor` and the type check.** Expected: PASS.

- [ ] **Step 5: Commit** `Offer the Book button when a profile is published`

---

### Task 5: "Your page" in setup (app)

**Files:**
- Create: `apps/app/src/components/onboarding/YourPageStep.tsx`
- Modify: `apps/app/src/pages/practice/OnboardingWizardPage.tsx`; export `ProfilePreview` from `AppearancePicker.tsx` and `TermPicker` from `PublicProfileEditor.tsx`
- Test: `apps/app/src/pages/__tests__/OnboardingYourPage.test.tsx`

**Interfaces:**
- Consumes: `useBookOnPublish` (Task 4), `shareLink` (Task 3), `Checklist.blockers`.
- Produces: `YourPageStep({ profile, welcomeMessage, onDone }: { profile: OwnProfile; welcomeMessage: string; onDone: () => void })` and a wizard step `{ key: 'page', label: 'Your page', desc: 'What clients see' }`, placed just before `link`.

- [ ] **Step 1: Write failing tests**
  - `comes just before the last step for a therapist with a draft`.
  - `is left out when the profile is already published`, and when there is no profile.
  - `fills About from the welcome bio`.
  - `asks only for what is missing, plus profession`: with blockers `headline` and `languages`, About and specialties are not shown.
  - `keeps specialties already on the profile`: `PUT me/taxonomy` contains the existing term ids with their `isPrimary`, plus the new ones.
  - `publishes, then shows the profile link on the last step`.
  - `Not now keeps what was typed and publishes nothing`: the fields are saved, `me/publish` is not called, and the last step shows the practice link.
  - `shows what is still missing when publishing is refused`: the API's blocker messages appear and the step stays open.

- [ ] **Step 2: Run the file.** Expected: FAIL.

- [ ] **Step 3: Implement.** Load the profile once when setup opens and decide then whether the step is included, so it doesn't vanish after publishing. Limits: headline 120, About 150 to 2000, with a character count. Show `ProfilePreview` in `ScaledPreview` as `AppearancePicker` does, updating as they type. Buttons: "Publish my page" and "Not now"; hide the footer's Continue on this step. Re-read the brand before the last step and use `shareLink`; its heading is "Your page is live." after publishing and "Your practice is live." otherwise.

- [ ] **Step 4: Run this file, all `Onboarding*` tests and the type check.** Expected: PASS.

- [ ] **Step 5: Commit** `Add publishing your page to practice setup`

---

### Task 6: Dashboard reminders (app)

**Files:**
- Create: `apps/app/src/pages/practice/profile/YourPageCard.tsx`
- Modify: `apps/app/src/pages/practice/DashboardPage.tsx` (above `PendingTransfersCard`)
- Test: `apps/app/src/pages/__tests__/YourPageCard.test.tsx`

**Interfaces:**
- Consumes: `profileApi.getOwn/checklist/booking/setBooking`, `useEntitlements()`.
- Produces: `YourPageCard(): React.ReactElement | null`.

- [ ] **Step 1: Write failing tests**, rendering the real dashboard:
  - `reminds a therapist whose profile is a draft`: heading "Your profile isn't live yet", the blocker messages as a list, and a "Finish my profile" link to `/dashboard/profile`.
  - `reminds a therapist in a clinic too`.
  - `says nothing to someone who took their profile down` (`HIDDEN`), or whose profile is `SUSPENDED`.
  - `offers a Book button to a published profile without one`: "Add a Book button" sends `PUT me/booking { mode: 'DESK' }` and the card goes; "Not now" hides it on this device and it stays hidden after a reload.
  - `does not offer a Book button when booking is not ready or the plan has no Desk`.
  - `shows nothing, and no error, to a receptionist`: `GET me` rejects with 403.

- [ ] **Step 2: Run the file.** Expected: FAIL.

- [ ] **Step 3: Implement**, following `BookingNudge`'s dismissal pattern for "Not now". The draft reminder cannot be dismissed.

- [ ] **Step 4: Run this file, the other `Dashboard*` tests and the type check.** Expected: PASS.

- [ ] **Step 5: Commit** `Remind therapists to publish, and offer a missing Book button`

---

### Task 7: One place to edit (app)

**Files:**
- Modify: `apps/app/src/pages/practice/settings/PracticeProfilePage.tsx`, `apps/app/src/pages/practice/settings/BrandSettingsPage.tsx`, `apps/app/src/pages/practice/settings/TeamSettingsPage.tsx`
- Test: `apps/app/src/pages/__tests__/PracticeProfileSolo.test.tsx`, `apps/app/src/pages/__tests__/BrandSettingsPage.test.tsx`, `apps/app/src/pages/__tests__/TeamSettingsPage.test.tsx`

**Interfaces:**
- Consumes: `solo` and `onePage` from `GET /v1/tenant/brand`; `PATCH /v1/tenant/home-page`.

- [ ] **Step 1: Write failing tests**, replacing the ones for the two old switches:
  - `shows only business details once the profile is the page` (`onePage: true`): practice name, short name, email, phone, category and the locations link are there; Welcome headline, Tagline, Welcome message, Look, Template, reviews and Hero photo are not. A card says "Clients see your profile" and links to My profile.
  - `keeps every field until the profile is published` (`solo: true, onePage: false, homePage: null`).
  - `turning on "Keep a separate practice page" saves PRACTICE and brings the fields back`; turning it off saves `PROFILE`.
  - `puts the switch back and says why when the change is refused`.
  - `offers "Use my profile for my practice page" only inside the separate page option`.
  - `never sends hidden fields when saving`.
  - `shows a clinic everything, with neither switch`.
  - Brand settings: `points to My profile for colours when the profile is the page`.
  - Team: `tells a solo owner what adding a therapist changes`. With role Therapist selected, the invite form shows "Once they join, clients see your practice page at your practice address. Your own profile stays as it is." It is absent for Receptionist, and for a clinic.

- [ ] **Step 2: Run the three files.** Expected: FAIL.

- [ ] **Step 3: Implement.** After changing the switch, re-read the brand so `onePage` comes from the API. Put the switch in a card headed "Advanced".

- [ ] **Step 4: Run these files, `PracticeProfileLook`, `PracticeHomeSettings` and the type check.** Expected: PASS.

- [ ] **Step 5: Commit** `Give solo therapists one place to edit their page`

---

### Task 8: Words, full checks and a walkthrough

**Files:**
- Modify: `apps/api/src/modules/notifications/welcome-emails.ts`, `docs/marketing/PRODUCT_FACT_SHEET.md` (sections 2, 3, 4 and 8), `CHANGELOG.md`

- [ ] **Step 1: Update the words.** In `deskSteps()`, step 4 becomes: label "4. Publish and share", value "Publish your page, then send clients your link; confirmations and reminders go out for you". Update any test that pins the old text. In the fact sheet, state "solo therapists share their profile, clinics share their practice".

- [ ] **Step 2: Write the release notes** with the `release-notes` skill. Include that a published solo therapist's booking page now uses the words and colours from their profile.

- [ ] **Step 3: Run the full checks**, API and app in parallel: `npx tsc --noEmit -p . && npx vitest run` in each, then `pnpm --filter @therapysts/api build`. Expected: all pass.

- [ ] **Step 4: Walk through it locally in Microsoft Edge**, at desktop and phone width, using the keyboard for the setup step and cards:
  1. Sign up a practice, publish in setup, and see `therapysts.com/<handle>` as the link.
  2. Open that profile, press Book, and reach payment on the practice address.
  3. Sign up another, choose "Not now", and see the dashboard reminder.
  4. Customise a homepage, then publish: the practice address still shows the custom page.
  5. Add a second therapist, then deactivate them: the practice page comes back, then the profile.

- [ ] **Step 5: Commit** `Describe one page for solo therapists`, then ask before pushing or opening a pull request.

**Deploying:** the app falls back to the practice link when `share` is missing, so either side can go live first.
