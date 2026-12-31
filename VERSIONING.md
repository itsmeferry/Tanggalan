# Versioning Rules — Tanggalan (`com.tanggalan.fsw`)

Repository: `https://github.com/itsmeferry/Tanggalan`  
Package ID: `com.tanggalan.fsw`

This document defines the **official and locked** versioning rules for every build, tag, and APK release of **Tanggalan**.

---

## 1. Initial Build

- **`versionName`:** `0.0.1-alpha` (or plain `0.0.1` if a tag without a pre-release label is explicitly requested)
- **`versionCode`:** `1`

---

## 2. Release Channels & Progression

| Channel | Range | Increment Rule | Example |
| :--- | :--- | :--- | :--- |
| **Alpha** | `0.0.1-alpha` → `0.0.9-alpha` | `+0.0.1` per internal build (max 9–10x) | `0.0.1-alpha` → `0.0.2-alpha` |
| **Beta** | `0.1.0-beta` → `0.9.0-beta` | `+0.1.0` per testing wave (use `0.x.1-beta` for mid-wave hotfixes) | `0.1.0-beta` → `0.1.1-beta` → `0.2.0-beta` |
| **Release Candidate (RC)** | `1.0.1-rc` → `1.0.9-rc` | `+0.0.1` per final candidate build (max 9x) | `1.0.1-rc` → `1.0.2-rc` |
| **Stable** | Starts at `1.1.0` | Custom **0..10 rollover** (see Section 3) | `1.1.0` → `1.1.1` → … → `1.1.10` → `1.2.0` |

---

## 3. Custom `0..10` Rollover Rule (Stable Releases)

Stable releases use a **base-11 carry at 11** (`0` through `10` are valid before rolling over):

- **`PATCH` (`0`–`10`):**
  - Increment by `+1` sequentially on every patch update.
  - After `X.Y.10`, the **next** release resets `PATCH = 0` and increments `MINOR + 1`.
  - Examples:
    - `v1.1.10` → `v1.2.0`
    - `v2.0.10` → `v2.1.0`
    - `v2.1.10` → `v2.2.0`
- **`MINOR` (`0`–`10`):**
  - After `X.10.10`, the **next** release resets `MINOR = 0`, `PATCH = 0`, and increments `MAJOR + 1`.
  - Example:
    - `v2.10.10` → `v3.0.0`
- **No premature jumps:** Do not jump from `.9` directly to the next minor/major version — `.10` is mandatory before rolling over.

---

## 4. `versionCode` Rules (Android Gradle)

- Starts at **`1`** on the initial build (`0.0.1-alpha`).
- Strictly increments by **`+1`** on **every single new APK/AAB build**, regardless of whether `versionName` changes by patch, minor, major, or channel jump.
- Never reuse or decrease a `versionCode`.

---

## 5. UI Visibility Rule

- **Inside the app UI** (About, Settings, Footer, Splash, etc.):
  - Display **ONLY `versionName`** (for example: `v0.0.1-alpha` or `v1.1.0`).
  - **Do NOT display `versionCode`** anywhere inside the app UI.
- **Where `versionCode` belongs:**
  - `android/app/build.gradle` (or `build.gradle.kts`)
  - GitHub Release notes / `CHANGELOG.md`
  - Internal build documentation

---

## 6. Pre-Bump Checklist

Before bumping `versionName` and `versionCode` for any new release:

1. Update **`README.md`** if features, requirements, or setup instructions changed.
2. Update **`CHANGELOG.md`** with concise release notes, date, `versionName`, and `versionCode`.
3. Confirm `npm run lint`, `npm run test`, and `npm run build` pass with zero errors.
4. Keep R8 safe config intact on Capacitor/Android builds (`android.enableR8.fullMode=false`, `isShrinkResources=false`).
5. Tag the commit consistently (e.g., `v0.0.1-alpha`, `v1.1.0`) and attach the APK with checksum to GitHub Releases.
