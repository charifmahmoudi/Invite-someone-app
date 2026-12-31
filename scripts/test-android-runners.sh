#!/usr/bin/env bash
# Contract tests only: never contact an API, start an emulator or publish images.
set -euo pipefail
root=$PWD
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export ANDROID_SERIAL=emulator-5554
export MAESTRO_BIN=mock_maestro MAESTRO_FLOW=.maestro/auth/sign-in-internal.yaml
export E2E_EMAIL=test E2E_PASSWORD=test

timeout() { shift; "$@"; }
adb() {
  echo "$*" >>calls
  case "$*" in
    'shell dumpsys package com.charifmahmoudi.invite')
      [[ "$scenario" != no_package ]] || return 0
      echo 'Package [com.charifmahmoudi.invite] (fixture):'
      case "$scenario" in
        FINE|COARSE|BACKGROUND) echo "android.permission.ACCESS_${scenario}_LOCATION" ;;
        *) echo 'android.permission.INTERNET' ;;
      esac
      ;;
    'shell pm clear com.charifmahmoudi.invite')
      echo Success
      ;;
    'shell am instrument '*)
      grep -Fxq 'shell pm clear com.charifmahmoudi.invite' calls || return 1
      [[ "$scenario" != no_tests ]] || return 0
      echo 'INSTRUMENTATION_STATUS: class=com.charifmahmoudi.invite.evidence.Us01SignInTest'
      echo 'INSTRUMENTATION_STATUS: test=returningMemberCanSignInAndCaptureEvidence'
      echo 'INSTRUMENTATION_STATUS_CODE: 1'
      case "$scenario" in
        failed) echo 'INSTRUMENTATION_STATUS_CODE: -2' ;;
        skipped) echo 'INSTRUMENTATION_STATUS_CODE: -3' ;;
        crash) echo 'INSTRUMENTATION_RESULT: shortMsg=Process crashed.'; return 0 ;;
        *) echo 'INSTRUMENTATION_STATUS_CODE: 0' ;;
      esac
      echo 'INSTRUMENTATION_CODE: -1'
      if [[ "$scenario" == disconnected ]]; then return 1; fi
      ;;
    'shell sha256sum '*) printf 'fixture' | sha256sum ;;
    'pull '*.png*)
      [[ "$scenario" != missing ]] || return 1
      if [[ "$scenario" == corrupt ]]; then printf 'truncated'; else printf 'fixture'; fi > "$3"
      ;;
  esac
}
mock_maestro() {
  echo maestro >>calls
  [[ "$1" == test && "$2" == --test-output-dir ]] || return 1
  if [[ "$scenario" == retry && $(grep -c '^maestro$' calls) == 1 ]]; then
    echo 'Failed to find ColorBuffer'
    return 1
  fi
  if [[ "$scenario" == assertion ]]; then
    echo 'Assertion failed'
    return 1
  fi
  if [[ "$scenario" != missing ]]; then
    if [[ "$MAESTRO_FLOW" == .maestro/discovery/people-map.yaml ]]; then
      mkdir -p "$3/flow/takeScreenshot/evidence/US-12"
      for capture in 01-approximate-map 02-map-profile 03-area-disclosure; do
        printf 'fixture' > "$3/flow/takeScreenshot/evidence/US-12/$capture.png"
      done
      return 0
    fi
    mkdir -p "$3/flow/takeScreenshot/evidence/US-01"
    printf 'fixture' > "$3/flow/takeScreenshot/evidence/US-01/01-returning-member-signed-in.png"
  fi
}
export -f timeout adb mock_maestro

check() (
  local runner=$1 expected=$3 status=0 script folder
  export scenario=$2
  mkdir -p "$work/$runner-$scenario/scripts"
  cd "$work/$runner-$scenario"
  ln -s "$root/.maestro" .maestro
  printf '%s\n' 'echo reset >>calls' '[[ "$scenario" != reset_failed ]]' > scripts/reset-e2e-fixtures.sh
  if [[ "$runner" == native ]]; then
    script=e2e/android-native/run-us01.sh
    folder=evidence-native
  else
    script=scripts/run-maestro-flows.sh
    folder=evidence
  fi
  local image=US-01/01-returning-member-signed-in.png
  if [[ "$runner" == map ]]; then
    export MAESTRO_FLOW=.maestro/discovery/people-map.yaml
    image=US-12/03-area-disclosure.png
  fi
  bash "$root/$script" >output.log 2>&1 || status=$?
  if [[ "$expected" == pass ]]; then
    [[ $status == 0 && -s "$folder/$image" ]]
  else
    [[ $status != 0 && ! -e "$folder/$image" ]]
    if [[ "$runner" == map ]]; then
      [[ $(grep -c '^maestro$' calls) == 0 ]]
    fi
  fi
  case "$scenario" in
    assertion) [[ $(grep -c '^maestro$' calls) == 1 ]] ;;
    reset_failed) [[ $(grep -c '^maestro$' calls) == 0 ]] ;;
    retry) [[ $(grep -c '^reset$' calls) == 2 && $(grep -c '^maestro$' calls) == 2 ]] ;;
    failed|skipped|no_tests|crash|disconnected) [[ $(grep -c '^pull .*png' calls) == 0 ]] ;;
  esac
  echo "OK: $runner / $scenario"
)

check native success pass
for failure in no_tests failed skipped crash disconnected missing corrupt; do
  check native "$failure" fail
done
check maestro success pass
check maestro assertion fail
check maestro missing fail
check maestro reset_failed fail
check maestro retry pass
check map success pass
for failure in FINE COARSE BACKGROUND no_package; do
  check map "$failure" fail
done
