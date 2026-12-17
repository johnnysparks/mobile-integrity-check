(function (root) {
  'use strict';

  const recipes = [
    { id: 'first', title: 'First check-in', rule: 'Set the marker once and keep its date.' },
    { id: 'latest', title: 'Latest check-in', rule: 'Refresh the date each month the device checks in.' },
    { id: 'span', title: 'Established history', rule: 'Mark a return after at least three full months.' },
  ];

  // Month numbers avoid local time zones and allow comparisons across years.
  const visits = [
    { month: 2026 * 12, label: 'First visit' },
    { month: 2026 * 12 + 2, label: 'Return' },
    { month: 2026 * 12 + 4, label: 'Return' },
    { month: 2026 * 12 + 8, label: 'Return' },
    { month: 2026 * 12 + 11, label: 'Reinstall' },
  ];

  function elapsedMonths(then, now) {
    // Only count complete calendar months strictly between the two observations.
    return Math.max(0, now - then - 1);
  }

  function evaluate(platform, recipe, before, month, fault) {
    if (fault === 'unavailable') {
      return { before: null, after: before, status: 'Skipped', observation: 'unknown', months: null };
    }

    const ios = platform === 'ios';
    const seen = before.bits[0];
    const established = recipe === 'span' && before.bits[1];
    let months = null;
    if (seen) {
      months = elapsedMonths(before.dates[0], month);
      // iOS lost the first month at promotion. The second bit certifies the prior gap.
      if (established && ios) months += 3;
    }

    const observation = seen ? 'seen' : 'clear';
    const result = { before, after: before, status: 'No write', observation, months, established };
    const refresh = recipe === 'latest' && seen && month > before.dates[0];
    const promote = recipe === 'span' && seen && !established && months >= 3;
    if (seen && !refresh && !promote) return result;

    const bits = before.bits.slice();
    const dates = before.dates.slice();
    bits[0] = true;
    if (promote) bits[1] = true;
    // Change a real value on Apple. Google refreshes a true bit on a repeated true write.
    if (refresh && ios) bits[1] = !bits[1];
    if (ios || !promote) dates[0] = month;
    else dates[1] = month;

    if (fault === 'failed') return { ...result, status: 'Write failed' };
    const status = promote ? 'Record milestone' : refresh ? 'Refresh date' : 'Mark seen';
    return { ...result, status, after: { bits, dates } };
  }

  function replay(platform, recipe, scenario, timeline = visits) {
    const ios = platform === 'ios';
    let state = {
      bits: ios ? [false, false] : [false, false, false],
      dates: ios ? [null] : [null, null, null],
    };
    return timeline.map(({ month }, index) => {
      let fault;
      if (scenario === 'missed' && index === 0) fault = 'failed';
      if (scenario === 'outage' && index === 2) fault = 'unavailable';
      const event = evaluate(platform, recipe, state, month, fault);
      state = event.after;
      return event;
    });
  }

  const api = { recipes, visits, replay };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HistoryRecipes = api;
})(globalThis);
