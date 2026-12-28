# Android installation and launch check

27 December 2026 · TMD 2.9.5 · Android 15 API 35 · x86-64 virtual device · 540 × 960

## Package continuity

Android accepted the original 2.7 package followed by 2.9.4 and 2.9.5 using the package manager's update option. The install test did not remove the app or clear its data between builds. The recorded package is pk.tmd.weather. No personal data was used. Package manager times are shown in UTC. The guest changed its display time zone from UTC to Asia/Karachi during the test.

| Version | Code | App UID | First installed UTC | Last updated UTC |
|---|---|---|---|---|
| 2.7 | 9 | 10150 | 2026-12-27 10:59:38 | 2026-12-27 10:59:38 |
| 2.9.4 | 13 | 10150 | 2026-12-27 10:59:38 | 2026-12-27 11:00:43 |
| 2.9.5 | 14 | 10150 | 2026-12-27 10:59:38 | 2026-12-27 11:08:12 |

[APK comparison](release.txt) directly compares the official 2.7 and signed 2.9.5 packages. Their signer, launcher, permissions, minimum API and target API match. The device upgrade trial included the intermediate version. [Local storage checks](upgrade.txt) use simulated records in desktop Chromium with the original and updated APK assets on the same origin. They are separate from the Android installation test.

## Native application

The 2.9.4 launcher encountered a fatal error while loading WebView on this software-emulated device. The 2.9.5 launcher successfully opened the regional outlook directly in the regional process. The English Sindh monsoon assessment and its four monthly entries were inspected. In Southeast Sindh, the winter, December, pre-monsoon and post-monsoon options were also opened and matched their forecast records. The CHIRPS backtest view correctly displayed 655 of 1,860 matches for the December issue across all available months and sub-regions. The GPCC and GPCP counts on the same screen were 718 and 709. These figures match the corresponding rows of [Scores.csv](../Scores.csv). This filter differs from the previous-month June–September test.

## WebView limitation and recovery

During the 2.9.5 test, a standard launch of Weather on Android System WebView 124.0.6367.219 failed with a Chromium renderer crash, code 5. The app returned to the same CHIRPS backtest screen with a recovery message. The native regional process retained the same process ID. After dismissing the message, selecting GPCP and opening the 2024 expert review worked. This verifies recovery on the emulator. It leaves the original weather and point features dependent on a working system WebView. No physical phone, live GPS, alert delivery or external data download was tested in that session. The simulator also showed Android system UI delays. No inference about phone performance is made.

Desktop Chromium checks used the signed app assets and a simulated Android bridge. Weather, storm, direct point tools and default routes passed. The point tools, original record storage and printable report were checked separately. See [navigation](routes.txt), [point tools](point-ui.txt), [storage](upgrade.txt) and [offline export](print-ui.txt).

## Android screenshots

- [Outlook](previews/android-01-outlook.png)
- [Sindh Regions](previews/android-02-sindh-regions.png)
- [Monsoon](previews/android-03-monsoon.png)
- [Monsoon Months](previews/android-04-monsoon-months.png)
- [English Analysis](previews/android-05-english-analysis.png)
- [Backtest](previews/android-06-backtest.png)
- [CHIRPS](previews/android-07-chirps.png)
- [Recovery](previews/android-08-recovery.png)
- [GPCP](previews/android-09-gpcp.png)
- [Expert Review](previews/android-10-expert-review.png)
- [Southeast Sindh WD and winter months](previews/android-11-winter.png)
- [December historical outlook](previews/android-12-december.png)
- [Pre-monsoon](previews/android-13-pre-monsoon.png)
- [Post-monsoon](previews/android-14-post-monsoon.png)
