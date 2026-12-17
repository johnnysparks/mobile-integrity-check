# Signals available through a check-in

Device Age should explain the useful information already returned by the mobile integrity services. Surface each available result in the same backend event. Keep its source, evaluation time, and availability visible.

## Included in the existing verification

| Source | What the wrapper can surface |
| --- | --- |
| **Google Play Integrity** | Whether the request matched the expected action, whether Google Play recognized the app and signing certificate, the app version when evaluated, whether the Play account has an app entitlement, and device integrity labels. These answer separate questions. |
| **Apple App Attest**, when configured | Whether the assertion came from the expected app and verifies against its enrolled key, whether it covers this challenge and request, and whether the assertion counter passes replay checks. On iOS 27 and later, the extensions can also report the bundle version and launch category, such as App Store, TestFlight, or development. |

This is enough to explain why a release is producing more unevaluated checks, whether your app is being used outside its expected distribution channel, and whether a particular request had valid proof. Play's app entitlement describes access to the app itself. A paid feature or subscription needs its own entitlement evidence. [Play Integrity verdicts](https://developer.android.com/google/play/integrity/verdicts) · [Apple App Attest verification](https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server) · [Apple App Attest launch and version fields](https://developer.apple.com/videos/play/wwdc2026/201/)

## Optional capabilities

| Capability | What it adds | Integration cost |
| --- | --- | --- |
| **Play recent device activity** | A level indicating how many integrity tokens the app requested on the device in the previous hour. | Enable the verdict in Play Console. Evaluate it against how frequently your app requests tokens. |
| **Play Protect and app access risk** | Whether Play Protect reports harmful apps, and whether other running apps could capture the screen, overlay the app, or control inputs. | Enable the verdicts in Play Console. Request fresh app access evidence near the action it protects. |
| **Play remediation** | A native route back to a recognized or licensed app, a supported environment, or a prompt to close apps that can capture or control the screen. | Let the app choose when to show Google's dialog. Verify again after the user completes it. |
| **App Attest key activity** | Apple's approximate count of keys attested for your app on a device over 30 days. It gives context for repeated installation or attestation changes. | Verify the App Attest receipt and refresh it via a separate server call on Apple's schedule. Include the time of the latest measurement. |

[Play Integrity optional verdicts](https://developer.android.com/google/play/integrity/verdicts) · [Play remediation dialogs](https://developer.android.com/google/play/integrity/remediation) · [App Attest risk metric](https://developer.apple.com/documentation/devicecheck/assessing-fraud-risk)

## Store acquisition history

An App Store client can optionally include a verified StoreKit `AppTransaction`. Its original acquisition date answers **“How long ago did this customer first get our app from the App Store?”** It can explain a familiar customer on a new device. The date follows the acquisition and stays the same across reinstall. Fetching the transaction can require an App Store sign-in and network access. If the backend uses it as verified evidence, verify the signed transaction there. [StoreKit AppTransaction](https://developer.apple.com/documentation/storekit/apptransaction) · [Original purchase date](https://developer.apple.com/documentation/storekit/apptransaction/originalpurchasedate) · [AppTransaction availability](https://developer.apple.com/documentation/storekit/apptransaction/shared)

A check-in could read **“Device history unknown. App recognized by Google Play. Play license missing. Google can offer a recovery flow.”** Keep the facts and the possible next step distinct. The application decides when to show the prompt. The same event shape can also carry observations from a store transaction or an integrity assessment with its own source and timestamp.
