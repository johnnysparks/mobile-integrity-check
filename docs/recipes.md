# Three ways to use a persistent marker

[Replay the examples](https://johnnysparks.github.io/mobile-integrity-check/compare.html) · [Read the model](../simulator/recipes.js)

A phone checks in during January, March, May and September. In December the app is reinstalled and presents a new installation reference. What can the service establish from the platform marker alone?

Each recipe starts with its own clear state. Each check-in verifies the request, reads the marker, draws a conclusion, then decides whether to write. The comparison assumes that accepted writes are visible by the next visit. The [check-in lab](https://johnnysparks.github.io/mobile-integrity-check/) also models stale reads and missing coverage.

## First check-in

**How far back does our evidence go?** Set the first bit after the first qualifying check-in with a clear read. Preserve it on later visits. In December the January marker shows at least ten complete months of history. The same marker could come from a phone that spent the intervening months in a drawer.

This is the simplest recipe for recognizing previous use after local state disappears. It costs one bit. On iOS it also needs the other bit to stay untouched to retain the original month.

## Latest check-in

**When was the last recorded visit before this one?** Keep the first bit set. On the first visit in a later month, toggle the second bit on iOS to change the shared date. On Android, write true to the first bit again to refresh its own date.

The December read still shows September. October and November both elapsed, so the previous recorded check-in was at least two months ago. A missed write can make the apparent gap longer. The evidence cannot establish inactivity.

## Established history

**Had the device already returned after a meaningful interval?** Set the first bit once. At a later check-in, set the second bit only if three full calendar months separate the original month and this visit. Once set, leave both alone. The second bit now records a fact about the relationship between two observations.

| Visit | Apple state after the visit | Google state after the visit | What changed |
| --- | --- | --- | --- |
| January | `10` Jan | `100` Jan / – / – | First recorded visit |
| March | `10` Jan | `100` Jan / – / – | Only February has fully elapsed |
| May | `11` May | `110` Jan / May / – | February, March and April qualify the return |
| September | `11` May | `110` Jan / May / – | The milestone stays put |
| December | `11` May | `110` Jan / May / – | A fresh installation reads the existing milestone |

The first bit is on the left. Apple returns one month for the pair. In December we can count six full months after May and add the three guaranteed by the promotion rule. That gives a conservative **9+ months**. Google preserves January separately, supporting **10+ months** and the May milestone. Neither result proves continuous use, common ownership or the age of the hardware.

## What can break the inference?

- **Missing evidence.** A clear read means possibly new. A failed, stale or unevaluated read means unknown. Skip writes when the read is unreliable. Try the January failure and May outage in the replay.
- **Competing writers.** The bits are shared across a developer’s apps. Agree on their meanings and time thresholds before writing. A previous scheme, another app or an uncoordinated retry can invalidate the calculation. Each example assumes a single coordinated writer. Read and update are separate operations.
- **Month precision.** Count full intervening months as `max(0, currentMonthIndex - storedMonthIndex - 1)`, using the year in both indices. A missing or untrustworthy date cannot support a duration.
- **Scope and purpose.** These examples model history for app security and repeat-abuse prevention. Google limits Device Recall to eligible apps, excludes SDK use and prohibits tracking or fingerprinting. Its bits expire after three years without access. A marker can outlive a change of owner. Treat it as evidence about the device within the agreed developer scope.

See [Apple’s DeviceCheck overview](https://developer.apple.com/videos/play/wwdc2021/10244/), [Apple’s per-device fields](https://developer.apple.com/documentation/devicecheck/accessing-and-modifying-per-device-data), [Google’s setup restrictions](https://developer.android.com/google/play/integrity/setup) and [Recall write semantics](https://developer.android.com/google/play/integrity/device-recall).
