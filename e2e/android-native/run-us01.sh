#!/usr/bin/env bash
# Run only on the disposable Android emulator. Never reset a connected phone.
set -euo pipefail
export ANDROID_SERIAL="${ANDROID_SERIAL:-emulator-5554}"
[[ "$ANDROID_SERIAL" =~ ^emulator-[0-9]+$ ]] || { echo 'Expected an emulator serial.' >&2; exit 1; }
app=com.charifmahmoudi.invite
suite=$app.evidence.Us01SignInTest
method=returningMemberCanSignInAndCaptureEvidence
shot=01-returning-member-signed-in.png
remote="/sdcard/Android/data/$app/files/evidence/US-01/$shot"
diag=diagnostics/native
log=$diag/instrumentation.txt
mkdir -p "$diag"

collect_diagnostics() {
  local result=$?
  trap - EXIT
  set +e
  timeout 15 adb logcat -d -t 400 AndroidRuntime:E ReactNativeJS:E TestRunner:I '*:S' > "$diag/logcat.txt"
  if (( result != 0 )); then
    echo "::error::US-01 failed during $phase; see the native diagnostics artifact."
    timeout 10 adb exec-out screencap -p > "$diag/failure.png"
    timeout 15 adb shell uiautomator dump /sdcard/us01-window.xml
    timeout 10 adb pull /sdcard/us01-window.xml "$diag/window.xml"
  fi
  exit "$result"
}

phase=installation
trap collect_diagnostics EXIT
adb reverse tcp:4000 tcp:4000
adb install -r android-e2e/app-release.apk
adb install -r -t android-e2e/test.apk
# Do this before AndroidJUnitRunner attaches to the target process.
phase=reset
adb shell pm clear "$app" | tr -d '\r' | grep -Fx Success
adb logcat -c

phase=instrumentation
timeout 360 adb shell am instrument -w -r -e class "$suite#$method" \
  "$app.test/androidx.test.runner.AndroidJUnitRunner" | tr -d '\r' | tee "$log"

# adb can return zero on a failed assertion, skipped test or runner crash.
phase=verdict
grep -Fxq "INSTRUMENTATION_STATUS: class=$suite" "$log"
grep -Fxq "INSTRUMENTATION_STATUS: test=$method" "$log"
grep -Fxq 'INSTRUMENTATION_STATUS_CODE: 0' "$log"
grep -Fxq 'INSTRUMENTATION_CODE: -1' "$log"
if grep -Eq '^INSTRUMENTATION_(FAILED|ABORTED|STATUS_CODE: -|RESULT: shortMsg=)|^FAILURES!!!' "$log"; then
  exit 1
fi

# Pull before the emulator shuts down. Only the test can produce this file;
# it decodes and checks the image on-device before reporting a pass.
phase=collection
adb pull "$remote" "$diag/$shot"
test -s "$diag/$shot"
digest=$(adb shell sha256sum "$remote" | tr -d '\r' | cut -d' ' -f1)
[[ "$digest" =~ ^[0-9a-f]{64}$ ]]
printf '%s  %s\n' "$digest" "$diag/$shot" | sha256sum --check
mkdir -p evidence-native/US-01
mv "$diag/$shot" "evidence-native/US-01/$shot"
