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

### Improved

- **Close your year well**: the download page now shows what the reflection covers, with a preview of the page.

## [1.4.0] - 2026-12-31

One page for therapists who work alone, and a calmer, clearer public website at therapysts.com.

### New

- **Publish your page during setup**: practice setup now ends with your own page, asks only for what is missing, and publishes it with a Book button. You can also choose "Not now".
- **Close your year well**: a free one-page reflection for therapists, to download from therapysts.com/close-your-year-well. You don't need an account.
- **Reminders on your dashboard**: if your profile isn't live yet, the dashboard lists what is left to do. If it is live without a Book button, you can add one from there.

### Improved

- **One page if you work alone**: once your profile is published, it is the page clients see at your practice address, and My profile is the only place to edit your words, photo and colours. Your booking page now uses the headline, words and colours from your profile too, even where your practice had its own. To keep a separate page, switch on "Keep a separate practice page" in Settings, under Practice profile.
- **One link to share**: the dashboard and Settings show the one link to give clients. If you work alone, that is your published profile or your own domain; for a clinic, it is the practice address. "Straight to booking" is there too.
- **Homepages you have customised are kept**: if you chose a template, switched on reviews or added a hero photo, publishing your profile for the first time no longer replaces that page.
- **Growing into a clinic**: when a second therapist joins, your practice page and its settings come back as you left them. The invitation form tells you before you send it.
- **Home pages**: the headlines use the new reading typeface, and the main button is now light blue. The small capital labels and numbered cards are gone, and the Desk features are grouped by what they help you do.
- **Sample profiles on the home page**: they no longer fade on their own. The first one shows straight away, and the arrows and dots are easier to tap and see.
- **Public profiles**: names and headings use a new, quieter reading typeface, section headings are no longer numbered, labels such as "Languages" are larger, and languages and the people you work with read as a sentence ("English, Yoruba and Pidgin").
- **Link previews**: sharing the home page, the Desk page or a profile without a photo on WhatsApp or social media now shows a proper preview card.
- **Privacy and Terms**: the text is larger and easier to read, and important notices stand out without relying on colour alone.
- **Buttons and links on the public website**: buttons respond when pressed, footer links are easier to tap on a phone, and selected text is highlighted in the site's own colour.

## [1.3.2] - 2026-12-12

### Improved

- The desktop app has its own download page. It shows the right download for your computer first, with the others listed below. This replaces the old developer page with a long list of files.
- On a Mac, the download page now explains the extra step needed the first time you open the app, until Apple has finished checking it: click Open Anyway in System Settings, under Privacy & Security.

## [1.3.1] - 2026-12-11

### Fixed

- If you have a profile but haven't switched on bookings, Settings and What's new in your account menu now open. They used to show "not found". Settings gives you Account & preferences, Notifications and Subscription.
- Install app and Switch to admin in your account menu now open in the middle of the screen. They used to get squeezed into the top bar.

## [1.3.0] - 2026-12-11

### New

- **Richer email signatures**: your signature now includes your credentials, specialties and public contact email from your profile when those are filled in. The QR section also says plainly that the QR is generated at download from your current profile link.

### Fixed

- **Several buttons now do what they say**: "Delete my account for good" (therapist and client), "Create account and continue" on the booking page, "Confirm and book" after entering an email code, and "Add location" in Locations settings all did nothing when clicked. Each now submits its form.
- **The sidebar no longer opens everything on sign-in**: collapsible menu sections now start closed, while the section containing the current page still opens.

## [1.2.0] - 2026-12-11

### New

- **Choose how your homepage looks**: Practice profile now has a Homepage card with five templates — Classic (the page you have today, and still the default), Welcome, Team first, Services menu and Story. Every template shows the same details, arranged differently, and you can switch whenever you like.
- **Reviews on your homepage, when you want them**: a switch in the same card puts your published client reviews on your homepage. It is off by default, and reviews you have not published never appear.
- **A hero photo for the Story template**: choose a photo in the Homepage card and it uploads straight away, behind the Story template's headline. Leave it empty and the headline sits on your brand colour.

## [1.1.0] - 2026-12-10

Therapysts now installs as an app on phones and computers, has a desktop app, and can send notifications to your devices.

### New

- **Install the app**: install Therapysts Desk from your account menu, on a computer, Android phone or iPhone (with step-by-step help on iPhone). It opens in its own window, with shortcuts to Schedule, Sessions and Clients.
- **Your practice's own app for clients**: clients can install your booking page and portal as an app with your practice's name, colour, and an icon made from your logo (or your initials). They find it on their portal home and in their account menu.
- **Notifications on your devices**: turn on "Notifications on this device" in your account settings to get a notice for bookings and session reminders, even when the app is closed. Clients can turn it on from My details. Each device is set on its own, and signing out turns it off on that device.
- **Desktop app for Mac, Windows and Linux**: Therapysts Desk in its own window, with notifications on your computer that keep coming when the window is closed (it stays in the menu bar or tray). Downloads go to your Downloads folder, other websites open in your browser, and the app updates itself. Download it from Install app in your account menu.
- **Works when the connection drops**: the app still opens without internet and says clearly that it cannot load or save until you are back online. Nothing private is kept on the device.

### Improved

- **Updates**: a new version no longer reloads your open pages by itself, so nothing you are typing is lost. A notice says when it is ready, and you choose when to reload.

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
