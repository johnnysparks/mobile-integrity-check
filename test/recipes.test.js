const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recipes, replay } = require('../simulator/recipes.js');

for (const platform of ['ios', 'android']) {
  test(platform + ' conclusions use only the prior marker', () => {
    for (const recipe of recipes) {
      const [first, march] = replay(platform, recipe.id, 'normal');
      assert.equal(first.observation, 'clear');
      assert.equal(first.months, null);
      assert.equal(first.after.bits[0], true);
      assert.equal(march.observation, 'seen');
      assert.equal(march.months, 1);
    }
  });

  test(platform + ' December history depends on write policy', () => {
    const bounds = recipes.map(recipe => replay(platform, recipe.id, 'normal').at(-1).months);
    assert.deepEqual(bounds, [10, 2, platform === 'ios' ? 9 : 10]);
    const may = replay(platform, 'span', 'normal')[2];
    assert.equal(may.status, 'Record milestone');
    assert.equal(may.established, false);
    assert.equal(may.after.bits[1], true);
    const january = 2026 * 12;
    assert.deepEqual(may.after.dates, platform === 'ios' ? [january + 4] : [january, january + 4, null]);
  });

  test(platform + ' failed writes and unavailable reads preserve prior state', () => {
    for (const recipe of recipes) {
      const [first, march] = replay(platform, recipe.id, 'missed');
      assert.equal(first.status, 'Write failed');
      assert.equal(march.observation, 'clear');
      const [, previous, outage, next] = replay(platform, recipe.id, 'outage');
      assert.equal(outage.observation, 'unknown');
      assert.equal(outage.months, null);
      assert.equal(outage.status, 'Skipped');
      assert.deepEqual(next.before, previous.after);
    }
  });

  test(platform + ' promotion waits for three complete intervening months across a year boundary', () => {
    const december = 2025 * 12 + 11;
    const timeline = [0, 0, 3, 4].map(offset => ({ month: december + offset }));
    const [, same, march, april] = replay(platform, 'span', 'normal', timeline);
    assert.equal(same.months, 0);
    assert.equal(march.status, 'No write');
    assert.equal(april.status, 'Record milestone');
    assert.equal(april.months, 3);
  });
}
