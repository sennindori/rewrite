#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

INSTALL_ANDROID_SDK=0
for arg in "$@"; do
  case "$arg" in
    --install-android-sdk) INSTALL_ANDROID_SDK=1 ;;
    -h|--help)
      echo "Usage: ./scripts/setup-remote-env.sh [--install-android-sdk]"
      exit 0
      ;;
  esac
done

echo "=== #RE:WRITE Remote Environment Setup ==="
echo "Root: $ROOT_DIR"

for cmd in node npm ruby; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] Required tool not found: $cmd" >&2
    exit 1
  fi
done

echo "node : $(node -v)"
echo "npm  : $(npm -v)"
echo "ruby : $(ruby -v)"

chmod +x scripts/*.sh scripts/*.rb scripts/preview.js 2>/dev/null || true
[ -f android/gradlew ] && chmod +x android/gradlew || true

if [ ! -d node_modules ]; then
  echo "Installing npm dependencies..."
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
else
  echo "node_modules already present (skipping npm ci)."
fi

if [ "$INSTALL_ANDROID_SDK" -eq 1 ]; then
  if [ "$(uname -s)" != "Linux" ]; then
    echo "[INFO] --install-android-sdk is intended for Linux remote agents/CI."
  else
    SDK_DIR="${ANDROID_HOME:-$HOME/android-sdk}"
    mkdir -p "$SDK_DIR/cmdline-tools"
    if [ ! -x "$SDK_DIR/cmdline-tools/latest/bin/sdkmanager" ]; then
      echo "Downloading Android command-line tools to $SDK_DIR ..."
      TMP_ZIP="$(mktemp /tmp/cmdline-tools.XXXXXX.zip)"
      curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -o "$TMP_ZIP"
      rm -rf "$SDK_DIR/cmdline-tools/latest" "$SDK_DIR/cmdline-tools/cmdline-tools"
      unzip -q "$TMP_ZIP" -d "$SDK_DIR/cmdline-tools"
      mv "$SDK_DIR/cmdline-tools/cmdline-tools" "$SDK_DIR/cmdline-tools/latest"
      rm -f "$TMP_ZIP"
    fi
    export ANDROID_HOME="$SDK_DIR"
    export ANDROID_SDK_ROOT="$SDK_DIR"
    export PATH="$SDK_DIR/cmdline-tools/latest/bin:$SDK_DIR/platform-tools:$PATH"
    yes | sdkmanager --licenses >/dev/null || true
    sdkmanager "platform-tools" "platforms;android-37" "build-tools;36.0.0"
    echo "[OK] Android SDK installed at $SDK_DIR"
  fi
fi

echo "=== Optional Native Tooling Status ==="
if command -v java >/dev/null 2>&1 && java -version >/dev/null 2>&1; then
  echo "java : $(java -version 2>&1 | head -n 1)"
else
  echo "java : not installed (required only for Android Gradle builds)"
fi

if [ -n "${ANDROID_HOME:-}" ] && [ -d "${ANDROID_HOME}" ]; then
  echo "ANDROID_HOME : $ANDROID_HOME"
else
  echo "ANDROID_HOME : not set (run with --install-android-sdk on Linux to enable Android CLI builds)"
fi

echo "=== Running Verification Gate ==="
./scripts/verify.sh
echo "[SETUP COMPLETE] Remote development environment is ready."
