#!/bin/bash
# Builds and tests the Wear OS app from the command line, without opening Android Studio.
# Usage: wear/tools/build.sh [install|release] [extra Gradle args]
#   (none)   unit tests, lint and a debug APK
#   install  the same, then installs the debug APK on the watch adb is connected to
#   release  the same with a release APK (shrunk, signed with the debug key: for your own watch)
# Output goes to the terminal and to wear/logs/build.log; the APKs land in
# wear/app/build/outputs/apk/.
set -euo pipefail
cd "$(dirname "$0")/.."

# Gradle needs a JDK with javac; Android Studio ships one (/usr/bin/java often has none).
if [ -z "${JAVA_HOME:-}" ] && [ -x /opt/android-studio/jbr/bin/javac ]; then
  export JAVA_HOME=/opt/android-studio/jbr
fi

# The Android SDK: ANDROID_HOME, else sdk.dir in local.properties, else Android Studio's default.
if ! grep -qs '^sdk.dir=' local.properties; then
  sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}
  [ -d "$sdk" ] || {
    echo "No Android SDK found: install one with Android Studio, or set ANDROID_HOME" >&2
    exit 1
  }
  echo "sdk.dir=$sdk" >> local.properties
fi

tasks=(:app:testDebugUnitTest :app:lintDebug :app:assembleDebug)
case "${1:-}" in
  install) shift; tasks+=(:app:installDebug) ;;
  release) shift; tasks+=(:app:assembleRelease) ;;
esac

mkdir -p logs
./gradlew "${tasks[@]}" "$@" 2>&1 | tee logs/build.log
