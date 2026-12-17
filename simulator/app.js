'use strict';

const model = window.IntegrityModel;
const byId = (id) => document.getElementById(id);
const nodes = Object.fromEntries(['phone', 'backend', 'apple', 'google'].map((name) => [name, byId(`${name}-node`)]));
const scenarioButtons = new Map();
const deviceButtons = new Map();
const appActionButtons = new Map();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let state = model.startScenario('first');
let timer = null;
let animation = null;

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function stop() {
  if (timer === null) return;
  window.clearInterval(timer);
  timer = null;
}

function reset(id = state.scenario.id) {
  stop();
  state = model.startScenario(id);
  render();
}

for (const scenario of model.scenarios) {
  const button = make('button', scenario.label, 'scenario-button');
  button.type = 'button';
  button.append(make('small', scenario.tag));
  button.addEventListener('click', () => reset(scenario.id));
  scenarioButtons.set(scenario.id, button);
  byId('scenarios').append(button);
}

for (const device of model.devices) {
  const button = make('button', '', 'device-button');
  const icon = make('span', '', `device-icon${device.platform === 'android' ? ' android-phone' : ''}`);
  icon.setAttribute('aria-hidden', 'true');
  button.type = 'button';
  button.append(icon, make('span', device.name.at(-1)));
  button.addEventListener('click', () => {
    state = model.selectDevice(state, device.id);
    render();
  });
  deviceButtons.set(device.id, button);
  byId(`${device.platform}-devices`).append(button);
}

for (const [action, { label }] of Object.entries(model.appActions)) {
  const button = make('button', label, 'secondary-button');
  button.type = 'button';
  button.addEventListener('click', () => {
    state = model.changeApp(state, action);
    render();
  });
  appActionButtons.set(action, button);
  byId('app-actions-buttons').append(button);
}

function step() {
  if (!state.run || state.run.done) state = model.newRun(state);
  state = model.advance(state);
  if (state.run.done) stop();
  render();
}

byId('step').addEventListener('click', step);
byId('reset').addEventListener('click', () => reset());
byId('play').addEventListener('click', () => {
  if (timer !== null) {
    stop();
    render();
    return;
  }
  timer = window.setInterval(step, 1150);
  step();
});

function render() {
  const { run, scenario, selected, fleet } = state;
  const device = model.deviceFor(state);
  const selectedRecord = fleet[selected];
  const ios = device.platform === 'ios';
  const checking = Boolean(run && !run.done);
  const event = run?.events.at(-1);
  const phase = run?.step ? model.phaseNames[run.step - 1] : 'Ready';
  const presetDevice = scenario.device === selected;
  for (const [id, button] of scenarioButtons) button.setAttribute('aria-pressed', id === scenario.id);
  for (const item of model.devices) {
    const button = deviceButtons.get(item.id);
    button.disabled = checking && item.id !== selected;
    button.setAttribute('aria-pressed', item.id === selected);
    button.setAttribute('aria-label', `${item.name}, ${item.model}`);
  }
  for (const button of appActionButtons.values()) button.disabled = checking;
  byId('app-action-detail').textContent = selectedRecord.lastAction
    ? model.appActions[selectedRecord.lastAction].description
    : 'Compare the next check-in after an update, reinstall, or reset.';

  byId('map-title').textContent = presetDevice ? scenario.label : `Check in ${device.name}`;
  byId('map-stage').textContent = run?.done ? 'Complete' : phase;
  byId('scenario-description').textContent = presetDevice ? scenario.description
    : ios ? 'Check this iPhone’s current installation and the marker held by DeviceCheck.'
      : selectedRecord.recall ? 'Check this Android phone with ordinary Play Integrity and the app’s own Recall integration.'
        : 'Check this Android phone with Play Integrity. Device Recall is unavailable.';
  byId('map-device').textContent = device.name;
  byId('map-platform').textContent = device.model;
  byId('google-meta').textContent = ios ? 'Request verdicts'
    : selectedRecord.recall ? 'App-owned Recall enabled' : 'Recall unavailable';
  byId('active-event').textContent = event ? `${phase} · ${event.title}` : 'Run the flow or advance one step at a time.';
  byId('play-icon').textContent = timer === null ? '▶' : 'Ⅱ';
  byId('play-text').textContent = timer !== null ? 'Pause' : run?.done ? 'Run again' : run?.step ? 'Resume' : 'Run check-in';
  byId('step').textContent = run?.done ? 'Start next check-in' : 'Next step';
  byId('step').disabled = timer !== null;
  byId('progress-label').textContent = `${run?.step ?? 0} / ${model.phaseNames.length} steps`;
  for (const [name, node] of Object.entries(nodes)) {
    node.classList.toggle('is-active', name === event?.from || name === event?.to);
    node.classList.toggle('is-other', (ios && name === 'google') || (!ios && name === 'apple'));
  }

  byId('run-tag').textContent = run?.done ? 'COMPLETE' : run?.step ? 'IN PROGRESS' : 'READY';
  byId('verdict').className = `verdict ${run?.result?.tone ?? ''}`.trim();
  byId('verdict-title').textContent = run?.result?.label ?? (run?.read ? 'Marker read received' : 'Awaiting check-in');
  byId('verdict-summary').textContent = run?.result?.summary ?? 'Read the device marker to see what the service knew before this check.';
  byId('app-verdict').hidden = !run?.appResult;
  byId('app-verdict-title').textContent = run?.appResult?.label ?? '';
  byId('app-verdict-summary').textContent = run?.appResult?.detail ?? '';

  const readLabels = { seen: 'Set', clear: 'Clear', missing: 'Unavailable', timeout: 'Timed out', stale: 'Stale · clear' };
  const installationLabels = ios
    ? { known: 'Previously verified', new: 'First verification' }
    : { known: 'Previously reported', new: 'First reported' };
  const facts = [
    ['Request integrity', (run?.step ?? 0) >= (ios ? 2 : 3) ? 'Verified' : 'Pending'],
    [ios ? 'App Attest key' : 'App-reported ID', run?.installation
      ? `${selectedRecord.installation} · ${installationLabels[run.installation]}` : 'Pending'],
    ['Marker at read', readLabels[run?.read] ?? 'Pending'],
    ['Marker write', run?.write ?? 'Pending'],
    ['Vendor storage (simulated)', !ios && !selectedRecord.recall ? 'Unavailable' : selectedRecord.marker ? 'Set' : 'Clear'],
  ];
  byId('evidence').replaceChildren(...facts.map(([label, value]) => {
    const row = make('div');
    row.append(make('dt', label), make('dd', value));
    return row;
  }));

  const eventCount = run?.events.length ?? 0;
  byId('trace-count').textContent = `${eventCount} ${eventCount === 1 ? 'event' : 'events'}`;
  byId('trace-events').replaceChildren(...(eventCount ? run.events.map((entry, index) => {
    const row = make('li');
    const detail = make('div');
    detail.append(make('strong', entry.title), make('p', entry.detail));
    if (entry.sample) detail.append(make('code', entry.sample));
    row.append(make('span', String(index + 1).padStart(2, '0'), 'phase'), detail);
    return row;
  }) : [make('li', 'Run a check-in to see requests, responses, and state changes.', 'empty')]));
  draw(event);
}

function draw(event) {
  if (animation !== null) window.cancelAnimationFrame(animation);
  animation = null;
  const canvas = byId('connections');
  const bounds = canvas.getBoundingClientRect();
  const width = bounds.width;
  const height = bounds.height;
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  context.scale(scale, scale);

  function endpoints(from, to) {
    const start = nodes[from].getBoundingClientRect();
    const end = nodes[to].getBoundingClientRect();
    const right = start.left < end.left;
    return {
      x: (right ? start.right : start.left) - bounds.left,
      y: start.top + start.height / 2 - bounds.top,
      endX: (right ? end.left : end.right) - bounds.left,
      endY: end.top + end.height / 2 - bounds.top,
    };
  }

  function line(route, active) {
    const { x, y, endX, endY } = route;
    const middle = (x + endX) / 2;
    context.strokeStyle = active ? '#9ef2c6' : '#537a69';
    context.lineWidth = active ? 2 : 1;
    context.setLineDash(active ? [] : [3, 4]);
    context.beginPath();
    context.moveTo(x, y);
    context.bezierCurveTo(middle, y, middle, endY, endX, endY);
    context.stroke();
    context.setLineDash([]);
    if (!active) return;
    const direction = Math.sign(endX - x);
    context.fillStyle = '#9ef2c6';
    context.beginPath();
    context.moveTo(endX - direction, endY);
    context.lineTo(endX - direction * 8, endY - 4);
    context.lineTo(endX - direction * 8, endY + 4);
    context.fill();
  }

  const routes = [['phone', 'backend'], ['backend', 'apple'], ['backend', 'google']];
  const active = event?.to ? endpoints(event.from, event.to) : null;
  const outbound = event?.roundTrip ? endpoints(event.to, event.from) : null;
  const started = window.performance.now();

  function frame(time) {
    context.clearRect(0, 0, width, height);
    for (const [from, to] of routes) line(endpoints(from, to), false);
    if (!active) return;
    if (reducedMotion.matches) {
      line(active, true);
      return;
    }
    const duration = outbound ? 960 : 760;
    const progress = Math.min((time - started) / duration, 1);
    const sending = outbound && progress < 0.5;
    const route = sending ? outbound : active;
    line(route, true);
    const { x, y, endX, endY } = route;
    const t = outbound ? (sending ? progress * 2 : progress * 2 - 1) : progress;
    const remaining = 1 - t;
    const midX = (x + endX) / 2;
    const pointX = remaining ** 3 * x + 3 * remaining * t * midX + t ** 3 * endX;
    const pointY = (remaining ** 3 + 3 * remaining ** 2 * t) * y + (3 * remaining * t ** 2 + t ** 3) * endY;
    context.beginPath();
    context.arc(pointX, pointY, 4, 0, Math.PI * 2);
    context.fillStyle = '#e8fff1';
    context.fill();
    animation = progress < 1 ? window.requestAnimationFrame(frame) : null;
  }
  frame(started);
}

new ResizeObserver(() => draw(state.run?.events.at(-1))).observe(byId('topology'));
render();
byId('play').disabled = false;
