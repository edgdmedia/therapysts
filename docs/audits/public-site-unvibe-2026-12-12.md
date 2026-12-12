# Public site audit (Unvibe rules), 12 Dec 2026

Scope: `apps/profiles` (therapysts.com: `/`, `/desk`, `/pricing`, `/privacy`, `/terms`, public
profiles, 404). Method: the code searches from `docs/unvibe.md` audit mode, contrast
ratios worked out from the tokens, and the live site rendered at 1440px (home, desk) and
390px (home).

**What quality means here:** it should feel like a calm, well-kept clinic letterhead, and a
therapist should be able to use it on a phone between sessions.

Each finding reads `where — rule — fix`.

## House rules

### 1. Middot pills
- `DeskHome.astro:137,151`, `ProfilesHome.astro:90` (`Optional · for therapists`,
  `Included · free · on …`, `Ten minutes · free`) — rule 1 — say it in the lead sentence
  ("It takes ten minutes and it's free.").
- `.route-chip` on both heroes (`THERAPYSTS.COM → /YOURNAME`, `BOOKED → PAID → SEEN`) — rule
  1 and rule 2 — remove it. The home page already shows the URL under the CTA on Desk;
  add the same plain caption to the home hero.
- `ProfileView.astro:48,94,98,156,161,189`, `SampleProfileCard.astro:39`: lists of
  languages, groups, place and modes are joined with ` · ` — rule 1 — use a comma list in
  running text ("English, Yoruba and Pidgin"). Use `Intl.ListFormat`, which is already
  in the platform.
- `lib/home.ts:23` footer credit `© Therapysts · by …` — rule 1 — "© Therapysts, by EDGD
  Media Digital Solutions Ltd".

### 2. Eyebrow text
- `.eyebrow` above every section heading: `ProfilesHome.astro:69,90,104`,
  `DeskHome.astro:100,137,151,168,233` ("WHY A PROFILE", "PRICING", "WHEN YOU'RE READY"…)
  — rule 2 — delete them. Where an eyebrow carries information, move it into the heading
  or the lead.
- `.hero-kicker` ("SESSIONS TODAY", "PAID THIS MONTH" in the Desk hero mock) — rule 2 — use
  sentence-case labels in normal weight.
- `.legal-kicker` (`LegalPage.astro:22`) — rule 2 — remove it; the `<h1>` and date are
  enough.
- `.fact-label` on profiles (`profile.css:70`): **10px**, weight 900, letter-spacing .22em
  — rule 2 and the finish standard (nothing people must read under 12px) — use a normal
  14–15px sentence-case `h2`.
- `.compare-table thead th` and `.plan-flag`, both 11–12px uppercase — rule 2 —
  sentence case, 14px.

### 3. In-text highlighting
- `.hl`, one sand-coloured word in each hero and closing heading ("how you work", "in one
  place", "bookings?") — rule 3 — this is the generic "coloured word". Choose one idea that
  belongs to the brand, such as a hand-drawn underline in the logo's stroke, and use it
  once per page.

### 4. Thick side borders
- `profile.css:524` `.legal .callout { border-left: 4px }`, including `.urgent` — rule 4 —
  give it a tinted panel with no side bar. Set a bold lead-in ("Urgent:") so the meaning
  doesn't rely on colour alone.

### 5. Stray lines
- `.topbar` border-bottom, `.site-footer` border-top (`profile.css:29,33`) — rule 5 — use
  space or a background change instead.
- `.layout-editorial … section { border-bottom }` and `.layout-classic .hero
  { border-bottom }` (`profile.css:76,96`) — rule 5 — separate with space.
- Table rules in `.compare-table` and `.legal` tables are tables, so **keep** them.

### 6. Fonts
- Fraunces is on the banned list. It's the heading and name face (`Base.astro:3`,
  `profile.css:4`) and lives in `packages/ui`, so the **Desk app uses it too** — rule 6 —
  **this is a brand decision, see the questions below.** Figtree isn't on the list.
- The display face isn't preloaded (`Base.astro` has no `<link rel="preload">`) —
  rule 6 — preload `Figtree-Variable.woff2` (marketing headings use Figtree). Both faces
  already use `font-display: swap`.

### 7. Palette and contrast (all ratios worked out)

| Pair | Ratio | Result |
|---|---|---|
| text `#0F1B33` / bg `#F7FAFE` | 16.38 | pass |
| muted `#4A5876` / bg | 6.80 | pass |
| muted / soft `#E9F0FB` | 6.21 | pass |
| accent link `#2A56A8` / bg | 6.70 | pass |
| white / accent button | 7.01 | pass |
| sky eyebrow `#8FB6EC` / ink band `#0F1B33` | 8.22 | pass |
| lead 85% white / band | 12.08 | pass |
| hero note 75% white / band | 9.59 | pass |
| ink / sand button `#E9DCC8` | 12.68 | pass |
| legal `#64748B` / bg | 4.55 | just passes (raw hex) |
| focus ring accent / bg; sky / band | 6.70; 8.22 | pass |
| **inactive carousel dot `#E3EAF5` / white** | **1.21** | **fails 3:1 for UI** |

- Carousel dots — rule 7 (UI 3:1) — use `--ds-border-control` `#7384A6` (3.76:1 on
  white) for inactive dots.
- Sand `#E9DCC8` is a warm accent and drives the hero CTA, `.hl` and the chips — rule 7 —
  **brand decision**, see the questions below. A cool alternative would be sky `#8FB6EC` on
  ink (8.22:1).
- The legal styles hard-code hex (`#64748B`, `#0F172A`, `#334155`, `#F1F5F9`, `--lp-brand
  #0F3A53`) — finish standard (colour by job) — switch to `--text`, `--muted`, `--soft` and
  `--accent`.
- The profile themes "warm" and "earth" are palettes therapists choose for themselves.
  They're a product choice, so leave them, but they're outside rule 7.

### 8. Gradients
- `profile.css:221,255` hero scrim, `linear-gradient` 92%→12% (and a vertical one on
  phones) — rule 8 — use a flat scrim at about 0.7 over the copy side, or a solid ink panel
  behind the copy with the photo beside it. On a phone the 390px render puts text over a
  busy photo, so a solid panel is the safer choice.

### 9. Animation
- `.rotator-item` hero headline, `15s infinite` (`profile.css:235`) — rule 9 **and WCAG
  2.2.2**: content that moves for more than 5s needs a pause control, and this has none —
  keep one headline and drop the rotator. If the other two lines matter, use them as the
  lead.
- `.sample-carousel` auto-fade (20s, infinite) plus the dot `scale(1.25)` pulse
  (`profile.css:281,303`) — rule 9 and the "carousel" tell — show one sample card, still,
  with prev/next controls. It already pauses on hover and focus, and reduced motion is
  handled correctly.

### 10. Decorative numbering
- `feature-n` `01–03` on the home cards and `01–08` on the Desk cards
  (`ProfilesHome.astro:76`, `DeskHome.astro:125`) — rule 10 — delete.
- Editorial profile layout `counter(sec, decimal-leading-zero) " · "` before every section
  heading (`profile.css:97`) — rules 10 and 1 — delete.
- The 1-2-3 "Make yours today" steps are a real sequence, so **keep** them.

### 11. Restrained primary colour
- `var(--accent)` appears 34 times in `profile.css`: links, eyebrows, feature numbers,
  carousel dots and arrows, the plan flag, editorial italic h2s, initials and focus — rule
  11 — keep it for the main CTA, links and focus. Make eyebrows (once removed anyway),
  numbers, arrows and section headings neutral.
- Every hero has **two** competing primaries: the sand hero button and the blue
  header "Create your profile" button sit side by side — rule 11 — pick one primary
  style for the main action across the site.

## Template tells and layout
- Home: three identical cards in a row ("One link / Looks like you / Clients trust it") —
  template grid — fold them into the profile mock, as annotations pointing at the parts of
  a real profile they describe. That annotation could also become the highlight idea for
  rule 3.
- Desk: eight identical cards in a 2×4 grid — template grid — group them by job (get
  booked: booking, payments, reminders; run sessions: video, intake, notes; run the
  practice: hours log, team). Use different sizes and lead with the hero mock.
- Desk pricing: a 4-up plan grid with a "NO COMMISSION" flag on Starter. This is the "Most
  popular" badge tell — state "No commission from Starter up" once in the intro (it's
  already there) and drop the flag.
- Desk, Google Calendar section at 1440px: a **large empty gap** between the heading and the
  text, and a 90-word paragraph running full width — layout bug and measure (65ch) — put
  the text under the heading at `max-width: 65ch`. Keep the content, because Google's
  OAuth verification needs it on the homepage.
- Home at 1440px: about 200px of dead space under the "Make yours today" block before the
  dark band — use a spacing token from the scale.
- Sample card "Book a session" is a `<span>` styled as a button
  (`SampleProfileCard.astro:42`) — affordance (it looks clickable and does nothing) — show
  it as a muted label, or make the whole card link to that sample profile.
- Desk hero copy "Get booked, get paid, and run your practice in one place" — a three-part
  slogan, mild — "Clients book and pay you online; your notes and records stay in one
  place."

## Finishing touches
- **No social share image** on any page (`og:image` exists only when a profile has a
  photo) — craft — add one designed 1200×630 image per marketing page.
- `og:type="profile"` on marketing and legal pages (`Base.astro:34`) — wrong metadata —
  use `website` by default and `profile` only on `[handle]`.
- No `::selection` colour — finish standard — use `::selection{background:var(--soft)}`.
- Tap targets under 44px: carousel dots 8×8, carousel arrows 36×36, footer links 38px
  tall — finish standard — pad the hit areas to 44px (the visual size can stay).
- No pressed (`:active`) state; `.btn` only has a hover state — finish standard.
- Legal body text is 15px (`.legal`) — finish standard, 16px minimum — use 17px like the
  rest of the site.
- 404: any unknown path shows "We couldn't find that profile". That's right for
  `/{handle}`, but it's the only 404, so check it gets the same care as the hero.

## What passed
No `transition: all`. `:focus-visible` is styled site-wide, with a sky ring on dark bands.
Reduced motion is respected. Every `<img>` has width and height. Images are WebP at 800,
1440 and 2880. The favicon set, `theme-color` and manifest are in place. Body text is
17px. The home page at 390px has no horizontal scroll (scrollWidth 390). No hype words, no
"Click here", "Oops" or "Submit". Text contrast passes throughout.

## Not checked
Desk, pricing and legal pages at 390px; dark-theme profiles rendered; 200% zoom;
`app/src/pages/public` (the practice-hosted public pages served from the Desk app).
