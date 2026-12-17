# Device Age quickstart

Proposed SDK interface. The current project contains the browser simulator.

Install one client package, call `checkIn()` from one app lifecycle hook, and receive one event on your backend. Start after the app becomes usable or completes its initial bootstrap request. The call schedules work and returns immediately.

## iOS

1. Add **DeviceAge** through Swift Package Manager.
2. On your backend, configure a registered Apple App ID and a DeviceCheck key, key ID, and team ID. Reserve a DeviceCheck bit when enabling the persistent seen marker.
3. Create one client and call it from your app's startup hook.

```swift
let deviceAge = DeviceAge(endpoint: checkInURL)
deviceAge.checkIn()
```

DeviceCheck supplies device history. Add App Attest when you want verified installation continuity or a proof bound to a request. It uses the same app hook. [Apple DeviceCheck](https://developer.apple.com/documentation/devicecheck/dcdevice) · [Apple App Attest](https://developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity)

## Android

1. Add **DeviceAge** through Gradle.
2. Enable Play Integrity, link your app and Cloud project in Play Console, and configure the project's number, app package name, and Google credentials on your backend.
3. Create one client and call it from your app's startup hook.

```kotlin
val deviceAge = DeviceAge(applicationContext, checkInUrl)
deviceAge.checkIn()
```

The backend supplies the Cloud project number to the client. The SDK handles token preparation and request binding. Play Integrity works on its own. An eligible app that uses Device Recall owns those reads and writes and supplies its observed marker evidence to the same event formatter. Google's setup excludes SDK-owned Recall. [Play Integrity setup](https://developer.android.com/google/play/integrity/setup) · [Standard requests](https://developer.android.com/google/play/integrity/standard) · [Device Recall](https://developer.android.com/google/play/integrity/device-recall)

## Backend

Mount a single route in the API you already run. Configure the platforms you ship and give the URL to the mobile client. This is the proposed Node adapter shape.

```js
const deviceAge = createDeviceAge({
  ios: { appId: appleAppId, teamId, keyId, privateKey: deviceCheckKey, environment: "production" },
  android: { packageName, cloudProjectNumber, credentials: googleServiceAccount },
  onCheckIn: (event) => logger.info(event),
});

app.post("/device-age", deviceAge.handler);
```

Load the Apple DeviceCheck private key and Google service-account credentials through the backend's normal secret or identity setup. The Google service account belongs to the linked Cloud project and authorizes Play Integrity decoding. To establish device history on iOS, explicitly enable the seen marker and select the bit your developer team reserved for it. Android Recall evidence comes from the app's own integration. [Apple DeviceCheck key setup](https://developer.apple.com/help/account/capabilities/create-a-devicecheck-private-key/) · [Google server verification](https://developer.android.com/google/play/integrity/standard#decrypt-and-verify-the-integrity-verdict)

The one route can handle both challenge issuance and evidence submission. The adapter validates the submission, reads the vendor state, computes the age bound from the read, then applies any enabled marker write. The callback gets the observation from before that write.

The first observation-only test can use in-memory check-in state in a single server process. For a multi-instance rollout, back outstanding challenges and completed check-in IDs with your existing shared TTL store so workers can consume challenges once and recognize retries. If you enable App Attest, persist the verified public key, latest assertion counter, and first-seen time per installation.

The single event is `device_age.checkin.completed`. It describes the evidence observed during a check-in that reached the backend.

```json
{
  "type": "device_age.checkin.completed",
  "version": 1,
  "checkin_id": "chk_123",
  "observed_at": "2026-11-25T20:00:00Z",
  "platform": "ios",
  "app_id": "com.example.app",
  "device_history": {
    "status": "seen",
    "known_for_at_least_months": 6,
    "source": "apple_devicecheck"
  }
}
```

History states are `seen`, `possibly_new`, and `unknown`. Include a reason for unknown and omit the age when the evidence gives no usable bound. Add request-integrity and installation observations independently when available. Use `checkin_id` to deduplicate delivery. Raw tokens and receipts stay on the verification path.

An optional identifier lookup can add `identifier_history: { "source": "ios_idfv", "first_seen_at": "2026-03-13T18:30:00Z" }` to the same event. The server timestamp refers to its first observation of the current app-reported IDFV. Keep the raw identifier out of the event. The DeviceCheck age bound retains its own source and precision.

An optional abuse marker adds `abuse_history` with a source and a status of `marked`, `unmarked`, or `unknown`. When marked, the human-readable summary leads with prior recorded abuse and leaves age in the evidence details. The app team explicitly reserves the bit and controls writes and corrections. Keep the incident date in the app team's records. The vendor write month describes a marker update.

See [signals available through a check-in](signals.md) for store, app, and environment evidence that can accompany device age.

Start by printing the event from a real device. The application callback can log locally, store the event, or forward it to an existing event stream. The first setup works with one callback and observation mode.
