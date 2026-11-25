(function (root) {
  'use strict';

  const devices = [
    { id: 'iphone-1', name: 'iPhone A', platform: 'ios', model: 'iPhone 16' },
    { id: 'iphone-2', name: 'iPhone B', platform: 'ios', model: 'iPhone 15' },
    { id: 'iphone-3', name: 'iPhone C', platform: 'ios', model: 'iPhone SE' },
    { id: 'android-1', name: 'Android A', platform: 'android', model: 'Pixel 9' },
    { id: 'android-2', name: 'Android B', platform: 'android', model: 'Galaxy S24' },
    { id: 'android-3', name: 'Android C', platform: 'android', model: 'Pixel 8a' },
  ];

  const scenarios = [
    { id: 'first', label: 'First check-in', device: 'iphone-1', tag: 'iOS', description: 'Follow a fresh iPhone from its first request to its first persistent marker.' },
    { id: 'return', label: 'Returning device', device: 'iphone-2', tag: 'iOS', description: 'A known installation and a persistent device marker agree.' },
    { id: 'reinstall', label: 'After a reinstall', device: 'iphone-2', tag: 'iOS', description: 'The iPhone already checked in. Reinstalling the app replaces its key while DeviceCheck retains the marker.' },
    { id: 'android', label: 'Play Integrity only', device: 'android-1', tag: 'Android', description: 'Google can evaluate this request even when device history is unavailable.' },
    { id: 'recall', label: 'With Device Recall', device: 'android-2', tag: 'Android', description: 'An eligible app owns its Recall integration. See how it reads and writes its own marker.' },
    { id: 'stale', label: 'Recall read is stale', device: 'android-2', tag: 'Android', description: 'The marker is set, but the app knows its cached read predates the accepted write.' },
    { id: 'outage', label: 'DeviceCheck unavailable', device: 'iphone-3', tag: 'iOS', description: 'The app proves installation continuity while its separate device history check times out.' },
  ];

  const phaseNames = ['Collect evidence', 'Verify request', 'Read history', 'Draw conclusion', 'Write marker'];
  const conclusions = {
    seen: { label: 'Not new', summary: 'This service has seen this device before.', tone: 'seen' },
    clear: { label: 'Possibly new', summary: 'We checked and found no prior device check-in.', tone: 'clear' },
    missing: { label: 'Unknown', summary: 'We couldn’t check whether we’ve seen this device before.', tone: 'unknown' },
    stale: { label: 'Unknown', summary: 'The available device history may be stale.', tone: 'unknown' },
    timeout: { label: 'Unknown', summary: 'DeviceCheck did not return in time.', tone: 'unknown' },
  };

  function startScenario(id) {
    const scenario = scenarios.find((item) => item.id === id) ?? scenarios[0];
    const fleet = Object.fromEntries(devices.map((device) => [device.id, {
      marker: ['iphone-2', 'iphone-3', 'android-3'].includes(device.id),
      installation: device.id === 'iphone-2' ? 'A-01' : device.id === 'iphone-3' ? 'A-02' : null,
      recall: ['android-2', 'android-3'].includes(device.id),
      stale: false,
      timeout: false,
    }]));
    if (scenario.id === 'reinstall') fleet['iphone-2'].installation = null;
    if (scenario.id === 'stale') {
      fleet['android-2'].marker = true;
      fleet['android-2'].stale = true;
    }
    if (scenario.id === 'outage') fleet['iphone-3'].timeout = true;
    return { scenario, fleet, selected: scenario.device, run: null, nextKey: 3 };
  }

  function deviceFor(state) {
    return devices.find((device) => device.id === state.selected);
  }

  function selectDevice(state, id) {
    if (!Object.hasOwn(state.fleet, id) || (state.run && !state.run.done)) return state;
    return { ...state, selected: id, run: null };
  }

  function newRun(state) {
    if (state.run && !state.run.done) return state;
    return { ...state, run: { step: 0, done: false, events: [], read: null, result: null, write: null, installation: null } };
  }

  function historyDetails(read, provider) {
    switch (read) {
      case 'seen': return `${provider} returned the service’s seen marker as set.`;
      case 'clear': return `${provider} returned a clear marker. Earlier visits may be missing from coverage.`;
      case 'stale': return 'The app knows this cached value predates an accepted write.';
      case 'timeout': return 'The backend timed out while waiting for the separate DeviceCheck history read.';
      default: return 'Device Recall is unavailable for this app check.';
    }
  }

  function advance(state) {
    const current = state.run;
    if (!current || current.done) return state;

    const run = { ...current };
    const device = deviceFor(state);
    const record = { ...state.fleet[device.id] };
    const ios = device.platform === 'ios';
    const provider = ios ? 'DeviceCheck' : 'Device Recall';
    let nextKey = state.nextKey;
    let event;

    if (run.step === 0) {
      event = {
        from: 'phone', to: 'backend', title: 'Evidence sent to the backend',
        detail: ios
          ? 'The app collects a DeviceCheck token and an App Attest proof for this check-in. Apple attests a new key when needed.'
          : 'The app requests a Play Integrity token bound to this check-in.',
      };
    } else if (run.step === 1) {
      if (ios) {
        run.installation = record.installation ? 'known' : 'new';
        if (!record.installation) {
          record.installation = `A-${String(nextKey).padStart(2, '0')}`;
          nextKey += 1;
        }
      }
      event = {
        from: 'backend', to: ios ? null : 'google',
        title: ios ? 'The backend verifies App Attest' : 'The backend requests a decoded verdict',
        detail: ios
          ? run.installation === 'known'
            ? 'The App Attest assertion matches a previously verified installation key.'
            : 'The backend verifies a new App Attest key and records it for this installation.'
          : 'The backend sends the token to Google. The decoded response will include request details and any available Recall values.',
      };
    } else if (run.step === 2) {
      if (ios && record.timeout) run.read = 'timeout';
      else if (!ios && !record.recall) run.read = 'missing';
      else if (record.stale) run.read = 'stale';
      else run.read = record.marker ? 'seen' : 'clear';
      event = {
        from: ios ? 'apple' : 'google', to: 'backend',
        roundTrip: ios,
        sample: ios
          ? run.read === 'timeout' ? 'DeviceCheck request timed out' : `bit0: ${run.read === 'seen'}`
          : ['appRecognitionVerdict: PLAY_RECOGNIZED',
            run.read === 'missing' ? 'deviceRecall: unavailable'
              : `deviceRecall.values.bitFirst: ${run.read === 'seen'}${run.read === 'stale' ? ' (cached)' : ''}`].join(' · '),
        title: run.read === 'clear' ? 'The read returns a clear marker'
          : run.read === 'seen' ? 'The read returns a set marker'
            : run.read === 'stale' ? 'The returned value is stale' : 'Device history is unavailable',
        detail: ios ? historyDetails(run.read, provider)
          : `The decoded Play Integrity verdict matches this request. ${historyDetails(run.read, provider)}`,
      };
    } else if (run.step === 3) {
      run.result = { ...conclusions[run.read], reason: historyDetails(run.read, provider) };
      event = { from: 'backend', to: null, title: run.result.label, detail: run.result.summary };
    } else {
      const shouldWrite = run.read === 'clear';
      if (shouldWrite) record.marker = true;
      run.write = shouldWrite ? 'Accepted' : run.read === 'seen' ? 'Already set' : 'Skipped';
      event = {
        from: 'backend', to: shouldWrite ? (ios ? 'apple' : 'google') : null,
        sample: shouldWrite ? (ios ? 'update_two_bits · bit0: true' : 'deviceRecall:write · bitFirst: true') : null,
        title: shouldWrite ? 'The provider accepts the marker write' : 'No marker write sent',
        detail: shouldWrite
          ? 'This device completed a verified check-in. The saved marker can inform a later check; this result stays the same.'
          : run.read === 'seen' ? 'The marker was already set.' : 'This check did not produce a usable clear marker.',
      };
      run.done = true;
    }
    run.events = [...run.events, event];
    run.step += 1;
    return { ...state, fleet: { ...state.fleet, [device.id]: record }, run, nextKey };
  }

  const simulator = { devices, scenarios, phaseNames, startScenario, selectDevice, deviceFor, newRun, advance };
  if (typeof module !== 'undefined') module.exports = simulator;
  else root.IntegrityModel = simulator;
})(globalThis);
