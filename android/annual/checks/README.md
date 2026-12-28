# Release verification

The signed APK and original TMD 2.7 were compared for application ID, version code, signing certificate, permissions, launcher and assets. See [release](release.txt) and [signature](signature.txt). The compiler emitted one warning about the older getParcelableExtra overload used for Android 8 compatibility. There were no compilation errors.

- [Android installation and device test](android-install.md) records the Android 15 virtual device results, WebView limitation and screenshots. [Navigation](routes.txt) uses the signed web assets with a simulated native bridge. [Reproduction](reproduction.txt) compares the December outlook and historical replays with a fresh run in a separate folder.
- [Daily parity](daily.txt) covers 96 synthetic weather inputs and 768 forecast windows. It measures agreement with the old engine, not rainfall accuracy.
- [Point interface](point-ui.txt) uses Chromium, an Android bridge stub and a recorded response. [Upgrade simulation](upgrade.txt) switches signed APK assets on the same WebView origin and checks the saved IndexedDB forecast and local storage. It is a simulation with test data.
- [Native calculations](java.txt) run the Android parser and archive classes on the JVM. Regional weights agree with Python for all 2,232 previous-month cases. [Forecast audit](audit.txt) checks the data cutoffs and matched comparisons. [Historical scoring](backtest.txt) covers all eight experiments. [Summer cross-check](summer.txt) uses the pre-existing summer reference records.
- [Printed outlook](print-ui.txt) verifies 408 views at each of three viewport widths. Files beginning with region- are browser exports. Files beginning with android- show the Android emulator.
- The signed package identifier is pk.tmd.weather. A successful same-certificate upgrade requires the original installed TMD package. No user records were accessed. There was no test on a physical device.

The JVM parser tests and individual weather module logs were carried over from the 2.9.4 checks of unchanged computation code. Build, signature, APK comparison, daily parity, storage simulation, point views, navigation, printable forecasts, forecast reconstruction and Android installation were checked again with 2.9.5.
