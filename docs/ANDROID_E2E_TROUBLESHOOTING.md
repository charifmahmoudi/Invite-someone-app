# Android E2E troubleshooting and instrumentation

_Owner: MVP delivery workflow_  
_Last updated: 2026-12-30_

## What the workflows prove

Both workflows build a release APK with a bundled JavaScript application, then run against an isolated Invite API and replica set. Neither uses real member data. Each emulator is disposable.

| Workflow | Coverage | Review candidate |
| --- | --- | --- |
| [Android Native Evidence](../.github/workflows/android-native-evidence.yml) | One AndroidJUnitRunner/UI Automator test: a returning fixture member reaches Plans. | `android-native-evidence-us01-*` |
| [Android E2E](../.github/workflows/e2e-android.yml) | Fourteen isolated Maestro flows across 13 stories, with at most two jobs in parallel. | `android-evidence-<case>-*` |

The native pilot tests the existing Android build, not a replacement UI. Internal sign-in does **not** prove Firebase onboarding, email verification or account linking. The returning-member image is supplemental, not a substitute for the required [story checkpoints](story-evidence.json).

Both workflows use:

| Concern | Configuration |
| --- | --- |
| Android target | API 34, x86_64, Pixel 6 |
| API from host | `http://127.0.0.1:4000` |
| API from APK | `http://127.0.0.1:4000`, through `adb reverse tcp:4000 tcp:4000` |
| Database | disposable MongoDB 8 replica set, `invite_android_e2e` or `invite_android_native_e2e` |
| Auth mode | internal compatibility auth, deterministic demo credentials |
| Fixture guard | `E2E_FIXTURES_ENABLED=true` plus the dedicated fixture token |

The API URL must remain consistent with the reverse tunnel. If the APK is built with `10.0.2.2` while the job relies on `adb reverse`, the app can render successfully while login and data requests fail.

## Diagnose a failing run

1. Open the failed job on the exact commit. If dependencies, prebuild or Gradle failed, inspect that step first. The native build stages a paired app and test APK. While the two-day APK artifact is available, **Re-run failed jobs** can retry a failed device job without compiling again. If expired, re-run the full workflow.
2. Check for a writable MongoDB primary, a successful authenticated readiness probe and a fixture reset with nonzero member and activity counts. A failing reset must stop the test. The app and API must use the same loopback port.
3. For native failures, open `android-native-diagnostics-*`. The [host runner](../e2e/android-native/run-us01.sh) identifies the phase. Start with `instrumentation.txt`, then the filtered `logcat.txt`, API log and, if the device was reachable, `failure.png` and `window.xml`. Early build or boot failures may have only Actions logs.
4. For Maestro, inspect the first failed command in `android-diagnostics-<case>-*`. Each attempt gets a fresh output directory. Only an explicit framebuffer error can trigger one retry. Check the service logs artifact for backend failures. If many flows fail before Plans, debug sign-in first. If only one fails, compare its selector, scroll position and fixture eligibility with the actual screen.
5. Check the **entire** run before review. Passing captures are retained for 30 days, diagnostics for 14. Do not publish diagnostic images, hierarchy dumps or API logs in the manual. A failed or cancelled run is never acceptance evidence.

### Native verdict and capture

The host installs both APKs, clears the target **before** instrumentation starts, then runs the named US-01 method. Clearing the target inside the test can terminate the runner. A zero ADB exit code alone is insufficient: the runner checks the class, method, successful status and final instrumentation result. A skip, failed assertion or crash fails the job.

[Us01SignInTest](../e2e/android-native/Us01SignInTest.java) checks the Plans heading and Alex's greeting before taking a screenshot. It decodes the image and checks dimensions and content away from the system bars. The host pulls the file before emulator shutdown and compares its checksum with the device copy. These guards catch missing or damaged files; they do not replace visual review.

## Known failure modes and controls

### A successful tap opens Android Home or Recents

In [Android E2E #82](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52865976946), sign-in passed, but tapping People opened the launcher and tapping You opened Recents. The app's tab targets were at y=2307 on a 2400-pixel display. The same system area covered Create & invite people. A successful Maestro tap means the input was dispatched, not that the app received it.

1. Compare the last `Tapping at` entry in the flow's Maestro log with the failure screenshot. If the system UI received it, do not increase the assertion timeout or disable system navigation.
2. Keep the tab bar's height and bottom padding in sync with the device inset. Tab screens end at the bar; standalone scroll screens apply the bottom inset to the viewport itself. Padding at the end of the scroll content alone does not protect partially scrolled controls.
3. The native sign-in test now taps People, Invites, You and Plans and checks each destination before a screenshot can be published. Review the resulting Plans image for readable tab labels above the system controls. Confirm the US-04 submit action and US-09 attendee row on the same commit.

[Native run #9](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52873311913) passed the four-tab round trip at `2c3a574`. Visual review of the [Plans capture](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52873311913/artifacts/18293365697) confirmed all four labels and icons above the separate Android navigation controls. This time-limited artifact is a regression check, not Firebase onboarding or story acceptance.

### Android Back exits a profile instead of returning to People

[US-13 on run #83](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52873311985/job/163693842571) first exposed the symptom: Android Home appeared after the hardware Back command. The focused-screen `BackHandler` added for the next revision did not solve it. [Run #84](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52878258551) reproduced the close on commit `5939e23`; its diagnostic screenshot again showed the launcher immediately after Maestro's `back` command.

That revision opted into `android.predictiveBackGestureEnabled` while using Expo Router's regular `Stack`. In this tested configuration, Android handled Back before the screen's JavaScript callback. Expo SDK 57 documents the flag as an Android 13+ opt-in that defaults to false; Expo's predictive-back integration is documented for the experimental stack. Keep the flag disabled for the regular stack. This is a native manifest setting, so rebuild the APK before judging a change.

Keep both navigation assertions: the hardware Back command must reveal `tab-people` without closing the app, and the visible **Go back** control must return to the filtered People list. Do not replace the hardware command with a header tap. Do not re-enable predictive Back without a replacement Android E2E run proving US-13 on the same native build. See the [Expo SDK 57 app configuration reference](https://docs.expo.dev/versions/v57.0.0/config/app/#predictivebackgestureenabled).

### A passing assertion leaves the subject outside the screenshot

In [Android E2E #83](https://github.com/charifmahmoudi/Invite-someone-app/actions/runs/52873311985), the US-07 join job passed but the second capture showed only the lower edge of the confirmation banner. For US-09, the host and attendee count were readable but the next person to tap was below the fold. Scroll to a stable landmark beyond the subject, wait for scrolling to settle, then check the elements that must appear together. Reject clipped frames even when the job passes. Do not crop or substitute a diagnostic frame.

### Invitation note contains two messages

US-05 starts with an editable suggestion. Clear that text before entering the personal note. Confirm the exact replacement before sending; a substring match can hide a second message.

### Expected failure versus a failed test

The [fixture guide](E2E_FIXTURES.md) describes two deliberate negative cases. US-08 injects one HTTP 503 and must show a retry instruction without filling the bookmark. The retry must persist across a cold start. US-09 opens an existing invite-only activity as an unrelated member. A generic unavailable message is expected; a title, venue or guest list is a failure. The API test separately checks the host and attendee can see the plan, so a missing fixture cannot stand in for authorization.

### Repository tree or lockfile corruption

`npm ci` requires a valid UTF-8 `package.json` and `package-lock.json`. A malformed blob can appear present in GitHub while behaving like a missing or binary file on the runner. Verify both files from the PR ref and parse the lockfile as JSON before rerunning E2E.

### SDK setup fails before compilation

On 2026-12-30, native run #7, Android E2E #81 and mobile preview #115 stopped with `Failed to find package 'tools'`. The v3 setup action's default package list included `tools`. Use `packages: platform-tools` for **every** build and device job. Confirm the setup log no longer requests the standalone `tools` package. No app test ran in those failed jobs.

### Shell parsing inside the emulator action

The emulator action runs input lines independently. Keep each action's `script` to one Bash invocation. Shell variables, exit codes, pipelines and loops must stay inside that script. The host script must return a nonzero status even if diagnostic collection succeeds.

### Timeout and cancellation

The native build and test jobs have separate 45- and 25-minute budgets. The Maestro build has 35 minutes; each isolated flow has 45 minutes. Check which step exhausted its budget before changing a timeout.

### Shared app state

Each matrix job owns its API, database, fixture account and emulator. Locally, the runner executes flows in sorted order and resets the database before each attempt. Never parallelize against one shared fixture.

### Authentication and session handoff

The internal path is:

```text
Maestro form -> POST /v1/auth/login -> SecureStore session -> GET /v1/data -> /(tabs)
```

If login succeeds but the tab screen never appears, inspect the API log and the session key before changing selectors. Android SecureStore keys must contain only letters, numbers, `.`, `-`, and `_`; the current key is `invite_mongodb_session_v1`.

### Managed identity contract versus device evidence

The managed-identity CI step runs in a separate Node process against the loopback replica set and `invite_identity_ci_test`. A temporary certificate replaces only the certificate download. The verifier, provisioning route, session lookup, indexes and transaction run normally. A failed collision check must not leave an identity mapping. Password registration must not write to a Firebase-mode database. See [identity.integration.ts](../server/src/__tests__/identity.integration.ts).

These API tests do not sign in to Firebase or operate an Android device. Neither their success nor an internal sign-in screenshot satisfies US-01-AC-02 or US-01-AC-03.

## Local reproduction

Run the same fast checks used by CI first:

```bash
npm ci
npm run typecheck
npm run lint
npm run test:ci
node scripts/validate-mvp-evidence.mjs
bash -n scripts/run-maestro-flows.sh
bash -n e2e/android-native/run-us01.sh
bash scripts/test-android-runners.sh
```

The runner checks simulate ADB and Maestro success and failure modes without a device. They are not E2E acceptance tests.

For a local Maestro run, start the isolated API and MongoDB fixture environment, build the APK with `EXPO_PUBLIC_API_URL=http://127.0.0.1:4000`, create the reverse tunnel, install the APK, and select one flow. US-08 requires the dedicated test entry point above.

```bash
MAESTRO_FLOW=.maestro/auth/sign-in-internal.yaml bash scripts/run-maestro-flows.sh
```

For native reproduction, use only a disposable emulator with the isolated API and freshly reset fixtures. Place the paired APKs in `android-e2e/app-release.apk` and `android-e2e/test.apk`, then run `bash e2e/android-native/run-us01.sh`. The script clears the app on the selected emulator (default `emulator-5554`).

Never point a local or CI fixture reset at production MongoDB or the production API.

## Acceptance checklist

- [ ] CI passes for the same commit.
- [ ] API integration and fixture reset pass.
- [ ] APK build and emulator boot pass.
- [ ] Every Maestro flow passes.
- [ ] Story screenshots exist under the declared evidence directories.
- [ ] Screenshots are visually reviewed and show the asserted state.
- [ ] Evidence manifest remains truthful; no partial story is promoted to `verified` prematurely.
- [ ] The user manual references the accepted commit and workflow run.
