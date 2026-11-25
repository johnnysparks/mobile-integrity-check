# mobile-integrity-check

A browser simulator for learning what Apple and Google can verify about mobile app traffic, what device history is available, and how to explain the result. The goal is to help app teams adopt the platform APIs directly.

## Run the simulator

Open [simulator/index.html](simulator/index.html) in a browser. The page runs from the local file with no installation or credentials. The phones, servers, API results, and stored markers are modeled entirely in the browser. The simulator sends no traffic to Apple or Google.

- Choose a scenario or pick one of the six phones.
- Select **Run check-in** for animated playback or **Next step** to inspect each stage. The request map, evidence panel, and trace update together.
- Run **First check-in** twice on the same iPhone. The first run reads a clear marker, concludes **Possibly new**, and then writes the marker. The second reads it as set and concludes **Not new**.
- Try **After a reinstall** to compare device memory with a newly verified installation. Compare **Play Integrity only** with **With Device Recall** to see what ordinary Play Integrity can establish and what requires an eligible, app-owned Recall integration.
- To test app changes, complete a check-in, choose **Update app**, and check in again as a control. Then choose **Reinstall app** or **Reset app state** and check in again. A first-seen installation reference plus a set device marker is consistent with a reinstall or reset. The evidence does not establish the cause.
- **Reset** restores the selected scenario's starting state. Reloading returns to the first scenario.

The iOS simulation uses a verified App Attest key. The Android simulation adds an app-generated installation ID stored outside Auto Backup. The backend sees that ID as an app report, separate from the Play Integrity verdict. The reset control models a reset that clears the installation reference. An app can also implement a narrower reset that keeps it.

## Integration design notes

The first reason for a real app team to enable the platform APIs is simple. **See how much of your app traffic you can verify today, and understand the gaps.** A free app with no accounts, a subscription app, and a large marketplace can all start observing signals before choosing a protection rule.

### The default integration

1. **Connect the app and backend.** Add the mobile package and a server adapter. Configure your app identity and the platform credentials. Provide a guided setup check for signing, entitlements, project linkage, and environment. An app with no backend can start with a deployable reference verifier under the app team's control.
2. **Verify one real check-in.** Hook into the first successful app-to-backend interaction in a session, such as fetching initial configuration or opening an authenticated session. The SDK collects evidence off the critical path. The server verifies it and produces a readable trace. The app keeps working if verification is unavailable. No login or purchase is needed.
3. **See coverage across the app.** Roll out in observation mode with configurable sampling, quotas, and a gradual ramp. Show the share of check-ins evaluated for each signal, the outcomes, and what prevented evaluation. Break that down by platform, app version, and environment. Keep sampled-out traffic separate from attempts that failed.
4. **Reuse the integration on an action.** When a team wants to protect session creation, a public read API, a write, or a payment, it adds a fresh, action-bound check at that boundary. It uses the same credentials, verifier, and explanation format. The team can measure coverage and policy effects in observation mode before enforcing.

The SDK should handle request binding, challenge lifecycle, verifier configuration, timeouts, and normalized outcomes. The app team supplies its vendor credentials and an integration point on each side. The first acceptance test is **one real release-like device, one successful server-verified event, and one trace the developer can interpret without vendor docs**. The next is a production rollout with enough coverage to know where the signals are useful.

### Device history with one durable meaning

**“This device completed a verified check-in with our service.”**

Where the provider and app support it, reserve one bit for that statement. **Read it before writing it.** Report what the service knew when the check began, then write the marker after the qualifying check-in if it is clear. Write acceptance and later read-back are distinct events.

| Result | What a person should read | What supports it |
| --- | --- | --- |
| **Not new** | “We've seen this device before.” | An evaluated read returned the persistent seen marker under the service's configured scope and meaning. |
| **Possibly new** | “We checked and found no prior device check-in.” | A supported, evaluated read returned a clear or uninitialized marker. Earlier visits can be missing because of rollout coverage, a failed write, or cleared history. |
| **Unknown** | “We couldn't check whether we've seen this device before.” | The signal was unavailable, unevaluated, known stale, or its meaning or scope could not be established. Give the specific reason when available. |

A service that records only authenticated sessions should say so in the explanation. If multiple apps intentionally share a marker, say “seen by one of our apps.” A new installation key can coexist with a set device marker. A returning installation can provide continuity on its own when device history is unknown. The two claims should stay visible as separate facts.

The seen marker is an optional capability and applies only where use of persistent state fits the provider's terms and the app's purpose. The baseline integration produces useful results even on day one with every device marker clear, or on a platform that cannot supply persistent history at all.

### What any app team gets from it

| Question every app team can ask | Example of what the SDK should tell them |
| --- | --- |
| **Is the integration working on real traffic?** | “Verification succeeds in development. Production requests are failing at the application-identity check on the latest release.” The trace identifies the failing stage and environment. |
| **How much of our traffic can we verify?** | “Most sampled Android check-ins have an evaluated request verdict. Device history is unavailable in this rollout because Recall is disabled.” Show both denominators so the team can size each capability independently. |
| **Did a release change what we can verify?** | “The new iOS release has more first-time installation keys. The share of checked devices with an existing marker was steady.” The team can investigate installation or rollout changes without attributing a hardware change. |
| **Was this a new device or a familiar device under a new installation?** | “We've seen this device before. This is the first time we've verified this app installation.” A support engineer, analyst, or developer can explain both statements from the trace. |
| **Could we require verified app requests on an endpoint?** | “In observation mode, this route received verified requests and requests for which verification was unavailable.” Break down intentional exclusions, transient failures, and failed checks so the owner can choose suitable handling before enforcement. |

Coverage is a property of the integration. Confidence is a property of an individual conclusion. Compare cohorts only when sampling, check-in criteria, and evidence scope are understood. For data teams, publish the observed, unevaluated, and unattempted populations alongside any policy outcome.

### Platform evidence and limits

| Signal | What we can explain |
| --- | --- |
| **Apple DeviceCheck** | A developer-scoped seen marker can give positive device history across reinstall and device erase. The two bits share a last-modified month. A first-seen date requires different evidence. |
| **Apple App Attest** | A verified key can establish app installation continuity. A new key can follow a reinstall or restore. The optional receipt metric estimates the number of attested keys for the app on the device over 30 days. |
| **Google Play Integrity** | The server can explain the match to its expected request, app recognition, device integrity, and available activity signals independently. Recent activity describes integrity requests in the past hour. |
| **Google Play Device Recall** | Eligible apps can use a developer-account-scoped marker for permitted security and abuse-prevention purposes. Google excludes SDK-owned Recall. An eligible app can run its own integration and use the resulting evidence in its own backend. |

Every conclusion should carry a plain-language answer, a reason code, an evidence scope, and an observation time. A trace should connect collection, server verification, and interpretation with an app-owned trace ID. It should show the selected environment, failed stage, and latency. Export only the fields needed to explain the result, keeping raw tokens and receipts in the verification path.

A real integration should help a small team get a verified check-in and understand it, help a larger team measure coverage, and let either team reuse the verifier for a specific action. Persistent device history complements these capabilities wherever it is available.

## Vendor references

- [Apple DeviceCheck API](https://developer.apple.com/documentation/devicecheck/accessing-and-modifying-per-device-data) and [DeviceCheck engineering overview](https://developer.apple.com/videos/play/wwdc2021/10244/)
- [Apple App Attest rollout guidance](https://developer.apple.com/documentation/devicecheck/preparing-to-use-the-app-attest-service), [server verification](https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server), and [risk metric](https://developer.apple.com/documentation/devicecheck/assessing-fraud-risk)
- [Google Play Integrity setup and quotas](https://developer.android.com/google/play/integrity/setup), [standard requests](https://developer.android.com/google/play/integrity/standard), and [verdicts](https://developer.android.com/google/play/integrity/verdicts)
- [Google Play Device Recall eligibility and permitted uses](https://developer.android.com/google/play/integrity/device-recall)
- [Android Auto Backup and excluded app files](https://developer.android.com/identity/data/autobackup#Files)
