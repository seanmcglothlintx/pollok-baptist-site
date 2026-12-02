# Content still needed from the church

The rebuilt site ships with the text from the old site plus placeholders where the old
site had nothing real. Each item below maps to a spot in `src/_data/site.json` or a page.

## Contact details (conflicting on the old site)

- [ ] **Phone.** Old site shows both (936) 287-1033 and (936) 899-4590. Site currently uses 287-1033.
      Fix in `site.json` → `phone` and `phoneHref`.
- [x] **Email.** office.pollokbaptist@gmail.com (Sean, 2026-10-19, after a successful contact-form
      test on the live site). emily@ is retired and keith@ bounces. Set in `site.json` → `email`.
- [x] **Street address** 1053 Paul Townsend Rd, Pollok, TX 75969 applied 2026-10-19:
      `site.json` → `physicalAddress`, `location`, `mapEmbedUrl`, `mapLinkUrl`. Shown on the
      Contact page, in the footer and behind every map link; PO Box 85 stays the mailing address.
- [x] **Service times.** Sunday Worship 10:45 AM (Sean, 2026-09-30). Set in `site.json` → `serviceTimes`.

## About page

- [x] Church history, from the 1996 Texas Historical Commission marker at the church (Sean's
      photos, 2026-12-01). Added to the About page as "Our History".
- [x] Church motto, from the road sign: "To be God's Worshipers, to declare God's glory to the
      ends of the earth." Shown at the top of the About page.
- [x] Pastor: Brad Pixley (Sean, 2026-10-19). Set in `site.json` → `pastor`; shown on the About page.
- [ ] Other staff (names, roles, photo optional)
- [ ] What we believe / affiliation (SBC directory lists the church)

## Photos

- [x] Old site-builder AI images replaced (2026-10-09) with Unsplash photos and a blurred
      church fellowship-meal photo. Sources are in `CREDITS.md`.
- [ ] More real photos of the sanctuary and congregation, to replace the Unsplash ones
      over time. Building, sign and sanctuary photos were taken 2026-12-01 (not yet in the
      repo); congregation photos are still needed.
- [ ] Photographer and link for the Unsplash Bible-study photo (`about-bible-study.jpg`).
- [ ] Church to confirm the logo is its own (not made with the old builder's logo tool).

## Integrations (needed before go-live, not for local work)

- [ ] **Google Calendar**: create or share a public calendar; put its ID in `site.json` →
      `calendar.calendarId`, its public link in `calendar.publicUrl`. Create an API key in
      Google Cloud restricted to the Calendar API and to the site's domain; put it in
      `calendar.apiKey`. Then set `calendar.source` to `"live"`.
- [x] **Google Sheet** for announcements is published and live as of 2026-09-30
      (`announcements.publishedId` / `gid` in `site.json`). Columns
      `Title, Date, Body, ExpiresOn, Pinned`. Still to do: share edit access with the church office.
- [ ] **Formspree** (or similar) form endpoint: `contactForm.formspreeId`.
- [x] **Social links.** Facebook page is facebook.com/PollokChurch (Sean, 2026-10-19), set in
      `site.json` → `facebookUrl`. No YouTube channel known.
