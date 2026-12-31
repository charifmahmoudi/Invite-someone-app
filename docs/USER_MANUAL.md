# Invite MVP user manual

> This manual is a documentation framework, not yet release evidence. Sections become verified only when their linked E2E flow and screenshots pass for the recorded commit.

## Evidence metadata

| Item                | Value                                      |
| ------------------- | ------------------------------------------ |
| Version             | Development                                |
| Git commit          | Populated by the release evidence workflow |
| GitHub Actions run  | Populated by the release evidence workflow |
| Android test device | API 35, Pixel 6 emulator                   |

## 1. Authentication and onboarding

### US-01 — Create an account and preferences

**Status:** Evidence pending.

The verified manual will explain account creation, email verification, profile onboarding, validation errors, retry behavior, and returning sign-in. Screenshots will be generated under `evidence/US-01/`.

## 2. Member profiles

### US-02 — Edit a profile

**Status:** Evidence pending. Screenshots: `evidence/US-02/`.

### US-13 — Review a person's profile

**Status:** Evidence pending. Screenshots: `evidence/US-13/`.

## 3. People discovery

### US-03 — Discover compatible people

**Status:** Evidence pending. Screenshots: `evidence/US-03/`.

### US-11 — Combine discovery filters

**Status:** Evidence pending. Screenshots: `evidence/US-11/`.

### US-12 — Use the approximate-area map

**Status:** Evidence pending. Screenshots: `evidence/US-12/`.

The map uses broad public-area centroids. It does not display a member's home or request live-location permission.

## 4. Activity creation

### US-04 — Create an activity

**Status:** Evidence pending. Screenshots: `evidence/US-04/`.

## 5. Invitations

### US-05 — Select and invite recommended members

**Status:** Evidence pending. Screenshots: `evidence/US-05/`.

### US-06 — Accept, decline, or cancel an invitation

**Status:** Evidence pending. Screenshots: `evidence/US-06/`.

## 6. Participation and trust

### US-07 — Join a community activity

**Status:** Evidence pending. Screenshots: `evidence/US-07/`.

### US-09 — Review hosts and attendees

**Status:** Evidence pending. Screenshots: `evidence/US-09/`.

## 7. Saved plans and safety

### US-08 — Save an activity

**Status:** Evidence pending. Screenshots: `evidence/US-08/`.

### US-10 — Follow first-meeting safety guidance

**Status:** Evidence pending. Screenshots: `evidence/US-10/`.

## Support and limitations

The completed manual will include actionable recovery steps for validation, authentication, network, capacity, and authorization failures. Current product exclusions are documented in [the feature catalogue](./FEATURES.md).

## Building this manual

GitHub Actions produces versioned HTML and PDF previews with the tested commit and workflow run embedded in the evidence table. To reproduce, install Pandoc, Chrome and Poppler (`pdftotext`), then run `npm run manual:build -- --commit <sha> --run <run-id>`. Set `CHROME_BIN` if the browser is not named `google-chrome`. Add `--html-only` to preview the manual using only Pandoc.

The release command is intentionally stricter: `npm run manual:release -- --commit <sha> --run <run-id>`. It refuses to publish while any story is not `verified` or a verified screenshot is missing. Generated files belong in CI artifacts under `dist/user-manual/`; they are not accepted product evidence by themselves.
