#!/usr/bin/env bash
# Run flows one at a time so clearState and the deterministic account cannot
# interfere across tests. Keep diagnostics in the log for CI triage.
set -euo pipefail

if [[ ${1:-} == --install ]]; then
  export ANDROID_SERIAL="${ANDROID_SERIAL:-emulator-5554}"
  [[ "$ANDROID_SERIAL" =~ ^emulator-[0-9]+$ ]] || { echo 'Expected an emulator serial.' >&2; exit 1; }
  adb reverse tcp:4000 tcp:4000
  adb install -r android-e2e/app-release.apk
fi
mkdir -p diagnostics/maestro

failed=0
if [ -n "${MAESTRO_FLOW:-}" ]; then
  if [ ! -f "$MAESTRO_FLOW" ]; then
    echo "Configured Maestro flow does not exist: $MAESTRO_FLOW" >&2
    exit 1
  fi
  flows=("$MAESTRO_FLOW")
  echo "Running one isolated Maestro flow: $MAESTRO_FLOW"
else
  mapfile -t flows < <(find .maestro -type f -name '*.yaml' | sort)
  echo "Discovered ${#flows[@]} Maestro flows."
  if [ "${#flows[@]}" -ne 14 ]; then
    echo "Expected 14 Maestro flows; refusing incomplete E2E execution."
    printf '%s\n' "${flows[@]}"
    exit 1
  fi
fi

# Maestro versions differ in the directory prefix they add to a capture.
# Only copy the declared paths from this successful attempt, never debug frames.
stage_captures() {
  local flow=$1 output=$2 capture
  local -a captures matches
  mapfile -t captures < <(sed -nE 's|^- takeScreenshot: (evidence/US-[0-9]+/[a-z0-9-]+)$|\1.png|p' "$flow")
  (( ${#captures[@]} > 0 )) || { echo "No named screenshots in $flow" >&2; return 1; }
  for capture in "${captures[@]}"; do
    mapfile -t matches < <(find "$output" -type f -path "*/$capture")
    if (( ${#matches[@]} != 1 )) || [[ ! -s "${matches[0]}" ]]; then
      echo "Expected one non-empty $capture in $output" >&2
      return 1
    fi
    mkdir -p "$(dirname "$capture")"
    cp "${matches[0]}" "$capture"
  done
}

# A granted permission can hide a system dialog. Check the installed APK
# itself, and fail closed if Package Manager cannot identify the app.
check_map_permissions() {
  local info
  info=$(adb shell dumpsys package com.charifmahmoudi.invite) || return 1
  if ! grep -Fq 'Package [com.charifmahmoudi.invite]' <<<"$info"; then
    echo 'Unable to inspect Invite location permissions.' >&2
    return 1
  fi
  if grep -Eq 'android\.permission\.ACCESS_(FINE|COARSE|BACKGROUND)_LOCATION' <<<"$info"; then
    echo 'US-12: the installed app must not request live location.' >&2
    return 1
  fi
  echo 'US-12: installed Invite package has no live location permissions.'
}

for flow in "${flows[@]}"; do
  echo "Running Maestro flow: $flow"
  case_name=$(basename "$flow" .yaml)
  if [[ "$case_name" == people-map ]]; then
    check_map_permissions
  fi
  for attempt in 1 2; do
    # clearState resets only Android. Reset the isolated API on every attempt.
    bash scripts/reset-e2e-fixtures.sh
    log="diagnostics/maestro/$case_name-$attempt.log"
    output=$(mktemp -d "$PWD/diagnostics/maestro/$case_name-$attempt.XXXXXX")
    if "${MAESTRO_BIN:-$HOME/.maestro/bin/maestro}" test \
      --test-output-dir "$output" \
      -e E2E_EMAIL="$E2E_EMAIL" \
      -e E2E_PASSWORD="$E2E_PASSWORD" \
      "$flow" 2>&1 | tee "$log"; then
      stage_captures "$flow" "$output"
      break
    fi
    # A previous flow's log must never trigger a retry of this assertion.
    if [[ $attempt == 1 ]] && grep -Fqi 'Failed to find ColorBuffer' "$log" &&
        ! grep -Eqi 'assertion failed|assert[^[:alpha:]].*\[failed\]' "$log"; then
      echo 'Framebuffer error; retrying once from a clean fixture.'
      adb shell am force-stop com.charifmahmoudi.invite
      adb reverse tcp:4000 tcp:4000
      continue
    fi
    failed=1
    break
  done
done

exit "$failed"
