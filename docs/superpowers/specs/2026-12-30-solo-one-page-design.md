# One page for solo therapists

Status: waiting for approval. 30 December 2026.

## Why

A solo therapist has a profile (`therapysts.com/name`) and a practice page
(`name.therapysts.app`), edited in two places. The practice page goes live at
signup; the profile stays a draft until they press Publish, and setup never
mentions it. Many have a live practice link and a draft profile. They think of
it as "my page", so it should behave like one.

**The rule: solo therapists share their profile, clinics share their practice.**

"Solo" keeps its current meaning in the code: one active therapist, who is the
owner. Reception and admin staff don't count.

## Goals

- A solo therapist edits what clients read about them in one place.
- They are asked to publish during setup, and reminded if they skip it.
- They see one link to share.
- A client can always get from that link to booking.

## Not doing

- No profile is ever published for someone.
- Neither address is removed. Booking, payment, client sign-in and the client
  portal stay on the practice address, and links already shared keep working.
- Clinics keep their practice page, its settings and its templates.
- The client directory and the marketing email system are separate work.

## Approaches

1. **One page, two addresses (chosen).** Edit and share the profile; the
   practice address stays behind it for booking. Most of this exists already:
   once published, a solo practice's front page is the owner's profile.
   Trade-off: the separate practice homepage becomes an advanced option.
2. **Reminder only.** Add "Your profile isn't live yet" to the dashboard. Least
   work, but they still manage two pages.
3. **Drop one address for solo therapists.** Simplest to explain, but it breaks
   links already shared, and booking and the client portal need the practice
   address.

## Design

### 1. One place to edit

- **My profile** holds everything clients read about the therapist.
- Once the profile is published, **Practice profile** shows a solo therapist only
  the business details: practice name, short name, logo, public email, phone,
  category, city and address. The welcome headline, tagline, welcome message,
  colours, homepage template, reviews switch and hero photo are hidden.
- Until they publish, those fields stay, because that page is what clients see.
- The two current switches ("Use my profile for my practice page" and "Show my
  profile at my practice address") become one advanced option: **Keep a separate
  practice page**. Turning it on brings the hidden fields back.

### 2. Publishing is part of setup

- Setup gets a **Your page** step just before the last one. It shows the page as
  clients will see it, and asks only for what is missing: headline, About (150
  characters), one specialty, one language.
- For a solo therapist, the welcome message typed earlier in setup fills About,
  so nothing is typed twice.
- Buttons: **Publish my page** and **Not now**.
- Anyone whose profile is still a draft sees a dashboard card, "Your profile
  isn't live yet", listing what is missing. It isn't shown to someone who took
  their profile down on purpose.

### 3. The Book button (a gap found while writing this)

Profiles created for practice signups start with booking off ("Contact only").
If one is published today, the practice address still has a Book button, but the
page at `therapysts.com/name` does not. That would break the link we want
people to share.

- In the setup step and in My profile, a draft whose practice is ready to take
  bookings has **Clients book through Therapysts** already selected. It is
  visible, can be changed, and is saved when they publish.
- Profiles already published with no Book button are not changed, because we
  can't tell which ones chose that. Their owners get a dashboard card offering to
  add it.

### 4. One link to share

The dashboard, the end of setup and Settings all show the same link:

| Situation | Link shown |
|---|---|
| Clinic | Practice address, or its own domain |
| Solo, profile not published | Practice booking link, as today |
| Solo, published | `therapysts.com/name` |
| Solo, published, own domain connected | Their domain |
| Solo, kept a separate practice page | Practice address |
| Profile only, no booking | `therapysts.com/name` |

The direct booking link stays available as a second, smaller "Straight to
booking" link.

### 5. Growing and shrinking

- When a second therapist becomes active, the practice counts as a clinic: the
  practice page and its settings come back with whatever was saved, and the
  practice address becomes the link to share.
- If it goes back to one therapist, the solo rules apply again.
- The team page says this before the owner sends the invitation.

## Existing practices

- Nothing changes for clients until the therapist publishes.
- A practice that has chosen a template other than Classic, switched on homepage
  reviews or added a hero photo, and whose owner hasn't published, is set to
  **Keep a separate practice page**, so publishing doesn't replace it. This is
  one small data update; no new database fields are needed.
- For everyone else, the publish step says plainly: "This will also become the
  front page of name.therapysts.app."

## My calls, please check

- Hidden practice text is kept, never deleted.
- The draft reminder also goes to therapists in clinics, since they have
  profiles too.
- A solo therapist who keeps a separate practice page shares that page.

## Checks before release

- Each row of the link table, and solo to clinic and back.
- A new practice signup can publish in setup, and a client can go from
  `therapysts.com/name` to a paid booking.
- An existing customised homepage looks the same after its owner publishes.
- The setup step and dashboard cards work on a phone and with a keyboard.
- Release notes, the product fact sheet and the welcome emails match.
