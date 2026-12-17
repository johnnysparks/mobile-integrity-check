# mobile-integrity-check

How much history can two bits and a month preserve? Replay the same check-ins with different write strategies for Apple DeviceCheck and Google Play Integrity Device Recall. Everything runs in your browser with simulated responses.

**[Compare write strategies](https://johnnysparks.github.io/mobile-integrity-check/compare.html)** · [Follow one check-in](https://johnnysparks.github.io/mobile-integrity-check/) · [Read the cookbook](docs/recipes.md)

Start in December after a reinstall. The three strategies see the same phone and can establish 10, 2 or 9 full months of history on iOS. Select May to find the write that changed the answer. Switch to Android to see what a separate date for each bit preserves.

## Run the comparison

Open [simulator/compare.html](simulator/compare.html) locally. The [replay model](simulator/recipes.js) also runs in Node. Use `node --test` to check the recipes and `node scripts/build-site.mjs` to build the static site in `dist/`. GitHub Pages publishes that directory on pushes to `main`.

The mobile and backend interfaces below are design proposals. The working examples simulate the vendor calls.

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

**Device Age** is the working SDK name. Its first question is **“How long can we prove we've known this device?”** A result might read **“Device known for 6+ months. Current app installation first verified today.”** The age describes history with this service.

Use lower bounds of **1+, 3+, 6+, 12+, and 24+ months**. For month-only vendor data, measure from the end of the recorded month. A set seen marker without an old enough date still supports **“Seen before.”** A clear marker means **“No prior device marker found.”** A missing or unevaluated result leaves device history **unknown**. Each result should say what was recognized, which service recognized it, what supports the claim, and when the evidence was observed.

The strongest mobile version uses Apple DeviceCheck on iOS and an eligible app's own Device Recall integration on Android. App Attest adds separate history for the current installation. Android apps without Recall can still verify requests and report installation history at its own level of assurance. A free app with no accounts, a subscription app, and a large marketplace can start with the same check-in and display coverage before choosing a protection rule.

### Refine the age with identifier history

An optional iOS check-in can look up the first server observation of the current app-reported IDFV. If the DeviceCheck bound and IDFV history are consistent, display them together. For example, **“Device known for 6+ months. This vendor ID was first seen 8 months, 12 days ago.”** The second date is precise to the server observation and describes the identifier's history. A match with a coarse bound supplies context without changing the bound.

Keep the lower bound and the identifier's first-seen date as separate values in the event. If today's IDFV is first seen, show both facts. The device can have earlier history even when the identifier is new. If IDFV is unavailable, return the DeviceCheck evidence on its own. Apple can rotate IDFV after all apps from the same vendor are removed and one is reinstalled.

The strongest finer date comes from evidence linking the current check-in to an older record, such as a fresh App Attest assertion from a key first verified on that date. This dates the verified installation. Including IDFV in a signed request binds the reported value to the request and preserves its provenance as app-reported. [Apple IDFV](https://developer.apple.com/documentation/uikit/uidevice/identifierforvendor) · [Apple App Attest assertions](https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server)

### Browsers and CLIs

The response format can travel across environments. Age always refers to the specific thing that presented durable evidence of continuity.

| Environment | What the service can date | Where it helps |
| --- | --- | --- |
| **Browser** | A first-party browser credential recorded by the server. A cookie provides bearer-token continuity. An origin-scoped signing key can provide proof of possession if the key survives. Clearing site data can break continuity. | Recognizing a returning browser for sign-in or an account change. A WebAuthn credential can also have history, but backup-eligible passkeys may move between devices. |
| **Interactive CLI or long-lived agent** | A CLI enrollment tied to a locally held signing key. Each check-in proves possession of the enrolled key against a fresh server challenge. A hardware-backed key with verifiable provenance can support a stronger machine-binding claim. | Introducing a new laptop, admin CLI, or self-hosted agent. The service can show the age of that enrollment and require fresh approval for an unfamiliar one. |
| **Ephemeral CI** | An authenticated workload such as a known repository and workflow, established through its identity provider. Date when the service first admitted that workload, if a history claim helps. | Comparing deployment requests from familiar workflows. A newly provisioned runner is normal. Its age conveys little about whether the workflow is authorized. |

Keep Device Age as a mobile-first product and treat browser, CLI, and workload evidence as extensions of the same scoped history model. A fixture can compare a reinstalled mobile app with an erased browser profile and a newly enrolled CLI on the same computer. The physical device, browser credential, and CLI enrollment can have different histories.

### The default integration

[Proposed iOS and Android quickstart](docs/quickstart.md). The app calls `checkIn()` from one lifecycle hook. One backend adapter verifies the check-in and emits `device_age.checkin.completed`. Teams can start by logging the event and measuring coverage. They can later use the same verification setup for a specific action by requesting fresh evidence bound to that action.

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

### Optional abuse history

Device age uses one bit for **seen** and reads the associated vendor month. A second bit can mean **“The service recorded a confirmed abuse event associated with this device.”** Treat it as a persistent, clearable observation. Keep the event date, reason, and any correction in service records. A clear bit means no marker was returned. An unavailable read leaves abuse history unknown.

| Platform | Proposed allocation | Effect on age |
| --- | --- | --- |
| **iOS DeviceCheck** | Bit 0 for seen, bit 1 for abuse history, if both are available in the developer's bit registry. | Apple returns one last-modified month for the pair. Changing the abuse bit leaves the seen bit intact and can weaken the age bound on the next read. |
| **App-owned Android Recall** | First bit for seen, second for abuse history, third unallocated. | Each bit has a separate write month. An abuse-bit update can preserve the seen month. Google retains Recall bits for three years after the last read or write. |

When the abuse marker is set, lead with **“Prior abuse recorded for this device.”** Age remains available for review when the evidence supports it. Extra months of familiarity do not cancel the recorded abuse. The application still decides how to act on the marker with its other evidence.

For example, if the seen bit was set in April and the abuse bit was set in November, an iOS read still supports **“Seen before”** and **“Prior abuse recorded.”** The shared November timestamp alone can no longer establish the April bound. That loss of precision matters most if the abuse marker is later cleared and age becomes useful again. An older, adequately linked server observation can restore the older bound. Android Recall can return the April seen month and the November abuse write month separately.

The app team decides when to set and clear the abuse marker. Preserve a correction path for mistakes and ownership changes. Treat the result as one piece of supporting evidence about prior activity on the device. [Apple DeviceCheck API](https://developer.apple.com/documentation/devicecheck/accessing-and-modifying-per-device-data) · [Apple DeviceCheck terms](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) · [Google Device Recall](https://developer.android.com/google/play/integrity/device-recall)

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
- [WebKit origin storage and eviction](https://webkit.org/blog/14403/updates-to-storage-policy/) and [WebAuthn credential backup state](https://www.w3.org/TR/webauthn-3/#sctn-credential-backup)
- [GitHub Actions workload identity claims](https://docs.github.com/en/actions/reference/security/oidc)
