# Release regression checks

Run `npm run typecheck`, `npm run lint`, and `npm test` on a clean checkout. Use `npm run test:private-content -- /path/to/chapter-html` where the local book and reference HTML fixtures are available. The Regression checks workflow also runs the Go account deletion and translation report tests.

## Android dependency baseline

The EAS Android preview build `846f6b6e-661b-438f-9239-ddb91bf6b5a3` finished at commit `cbfdef8`. The packaged ARM64 runtime and the Maven Central ONNX Runtime 1.32.0 artifact share ELF build ID `840d16a14fcade0d60608c9e9053457c532298c7`. The default runtime is pinned to that version. QNN and extensions were not enabled by the app configuration for this baseline. To qualify the pin and any optional artifacts, capture Gradle dependency reports for the Release runtime classpath and the ONNX module's `extractLibs` configuration. Record the resolved versions for the base runtime, extensions, and QNN when enabled. Resolve the same configurations after pinning to confirm that the default Android build hasn't changed artifacts.

The ONNX patch bridges React Native 0.88 interop and Gradle compatibility. The Expo Audio patch supports background playback and remote transport. When upgrading either package, rerun the associated smoke checks before dropping the patch.

## Device smoke checks

Use an Android phone and an iPhone. Repeat iPad split navigation checks when changing reader or profile routes. Record the device, OS, app commit and build identifier with each result.

| Flow | Expected result |
| --- | --- |
| Download or replace a book | The verified edition opens offline. Canceling an update leaves the previous edition readable. |
| Remove a downloaded book | Cancel keeps the file. Confirm removes the offline file while preserving progress, notes, and saved passages. |
| Email sign-in and sync | A guest can read. The same account resumes a synced position on a second device. A different account cannot see that position. |
| Dictionary | First and repeat lookup work offline once installed. Removing the resource makes lookup prompt for a download. |
| Audio | Media controls pause and resume playback. Lock, unlock, and background transitions preserve the configured behavior. Interrupting narration doesn't leave the reader stuck in a loading state. |

## Performance baseline

Use the same Release build type, content, and device for before-and-after comparisons. For each scenario, record 20 measurements and report the median and p95 along with any errors.

- Dictionary. Measure from lookup activation until definitions appear. Record first lookups after process launch separately from repeat lookups.
- Mahabharata. Measure first open and resume until the passage is visible. Record peak app memory during a fixed route through the same 50 passages.
- Reader provider. Record React commits in Books and Profile during 30 seconds of active narration. Count commits attributable to playback status separately from navigation and other interactions.

## SQLite dictionary asset

The checked-in WordNet archive matches the publisher’s [2025 JSON download](https://en-word.net/downloads), with SHA-256 `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`. The converter embeds attribution and the publisher’s notices for [Open English WordNet](https://github.com/globalwordnet/english-wordnet/blob/2025-edition/LICENSE.md) and [Princeton WordNet](https://wordnet.princeton.edu/license-and-commercial-use). It documents the conversion into SQLite inside the database.

Generate the asset with `python3 scripts/prepare-dictionary.py wordnet resources/dictionary/english-wordnet-2025-json.zip /tmp/divinecanvas-wordnet-2025.db`. Run `node scripts/check-dictionary-index.cjs /tmp/divinecanvas-wordnet-2025.db` to compare representative results against the ZIP. Verify the asset's hash and size against the app descriptor before publishing. Regular native builds download the indexed database from the [WordNet 2025 release](https://github.com/adarsh9780/DivineCanvas/releases/tag/dictionary-wordnet-2025-v1). Existing ZIPs remain usable until the verified index replaces them. `EXPO_PUBLIC_WORDNET_SQLITE_URL` can override the download host for testing the same bytes.

For a local-only iOS test, copy the generated database to `resources/dictionary/local-preview/wordnet-2025.db`, create `resources/dictionary/local-preview/index.ts` exporting `wordnetPreviewAssetId = require('./wordnet-2025.db')`, and build with `DIVINECANVAS_DICTIONARY_PREVIEW=1`. Installing the index from that build exercises the same checksum and schema verification as the remote asset.

On Android, test a fresh download and an upgrade from the current ZIP. Cancel or interrupt a download before it verifies and confirm that the old dictionary still opens. After installation, enable airplane mode and repeat lookups. Confirm progress, removal, and reclaimed storage, and compare lookup latency with the Phase 2 baseline.

## Release candidate checks

- Generate both native projects from a clean checkout with `npm ci` and `npx expo prebuild --clean --no-install` before comparing the configuration with the local device build. Record the commit, Expo SDK, bundle identifiers, and expected background audio and native speech settings.
- EAS preview and production select their named environments explicitly. Confirm both have `EXPO_PUBLIC_APPWRITE_ENDPOINT`, `EXPO_PUBLIC_APPWRITE_PROJECT_ID`, `EXPO_PUBLIC_APPWRITE_DATABASE_ID`, and the deployment's feedback configuration. For private delivery, verify `EXPO_PUBLIC_REPORT_FUNCTION_URL` points to the intended Appwrite deployment. After installing the candidate, confirm Profile exposes email sign-in, a loaded verse offers **Report a translation issue**, and a test report reaches the expected table. [Expo environment guidance](https://docs.expo.dev/eas/environment-variables/usage/)
- Open the [public account-deletion request page](https://github.com/adarsh9780/DivineCanvas/blob/main/docs/account-deletion-request.md) in a signed-out browser. Confirm its email action works outside the app and use a disposable account to verify deletion of its profile, sessions, and synced reading position. Use the web resource URL in Play Console. [Google Play deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)
- Use the same React profiling build and instrumentation on the baseline and candidate. Place a `Profiler` around Books and Profile, count mount and update separately after startup settles, and report any StrictMode or development settings. Record idle and narration scenarios separately over 30 seconds on the same device. Measure cold open and scrolling independently in standard Release builds.
