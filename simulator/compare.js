'use strict';

const { recipes, visits, replay } = window.HistoryRecipes;
const scenario = document.querySelector('#scenario');
const comparison = document.querySelector('#comparison');
const platforms = document.querySelectorAll('[data-platform]');
const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let platform = 'ios';
let selected = visits.length - 1;

const visitButtons = visits.map((visit, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = names[visit.month % 12];
  button.addEventListener('click', () => {
    selected = index;
    render();
  });
  document.querySelector('#visits').append(button);
  return button;
});

for (const button of platforms) {
  button.addEventListener('click', () => {
    platform = button.dataset.platform;
    render();
  });
}
scenario.addEventListener('change', render);

function evidence(state) {
  if (!state) return 'Unavailable';
  const bits = state.bits.map(Number).join(' ');
  const dates = state.dates.map(month => month === null ? '–' : names[month % 12]);
  return bits + '  ·  ' + dates.join(' / ');
}

function describe(recipe, event) {
  if (event.observation === 'unknown') {
    return ['Unknown', 'History unavailable', 'Keep the stored state. A failed read gives no evidence about previous visits.'];
  }
  if (event.observation === 'clear') {
    const note = event.status === 'Write failed'
      ? 'The write failed. The next visit will still find a clear marker.'
      : 'The new marker becomes evidence on a later read. It cannot establish a visit before this one.';
    return ['Possibly new', 'No marker found', note];
  }
  const date = names[event.before.dates[0] % 12];
  const age = event.months ? event.months + '+ months' : 'Seen before';
  if (recipe.id === 'latest') {
    const note = platform === 'ios'
      ? 'Toggle the second bit to move the shared date. The first visit’s date is lost.'
      : 'Rewriting the first bit as true moves its date. The first visit’s date is lost.';
    return [age, 'Since the last recorded check-in', note];
  }
  if (recipe.id === 'first') {
    return [age, 'Since the first recorded check-in', 'The marker from ' + date + ' survives because no later visit changes it. It tells us nothing about visits in between.'];
  }
  if (event.established) {
    const note = platform === 'ios'
      ? 'The ' + date + ' milestone preserves three earlier months. Add ' + (event.months - 3) + ' full months since then for the lower bound.'
      : 'The first bit keeps ' + date + '. The second dates the milestone to ' + names[event.before.dates[1] % 12] + ', confirming a separate return.';
    return [age, 'With a three-month milestone', note];
  }
  const note = event.status === 'Record milestone'
    ? 'This return qualifies. Set the second bit so a future read can prove two visits at least three months apart.'
    : 'Keep the original month until a return proves at least three full months have passed.';
  return [age, 'Since the first recorded check-in', note];
}

function render() {
  const ios = platform === 'ios';
  for (const button of platforms) {
    button.setAttribute('aria-pressed', button.dataset.platform === platform);
  }
  visitButtons.forEach((button, index) => {
    button.setAttribute('aria-pressed', index === selected);
    button.classList.toggle('past', index < selected);
  });
  const visit = visits[selected];
  document.querySelector('#event-title').textContent = names[visit.month % 12] + ' 2026 · ' + visit.label;
  let description = 'The app returns with the same installation. Only the stored bits and dates count toward these estimates.';
  if (selected === 0) description = 'Every strategy starts with clear bits. The service verifies the request before reading history.';
  if (selected === visits.length - 1) description = 'The installation reference is new. What can the service still prove from the device marker alone?';
  if (scenario.value === 'missed' && selected === 0) description = 'The service reads clear bits, then the first write fails. Check March to see what was lost.';
  if (scenario.value === 'outage' && selected === 2) description = 'The request verifies, but the history read fails. The service skips all writes for this visit.';
  document.querySelector('#event-description').textContent = description;
  document.querySelector('#platform-title').textContent = ios
    ? 'DeviceCheck · Two bits share one date' : 'Device Recall · Each bit has its own date';
  document.querySelector('#platform-detail').textContent = ios
    ? 'Read the bits from left to right as bit 0 and bit 1. Changing either moves the month for both. Each strategy runs separately with exclusive use of this pair.'
    : 'Read the bits and dates in first, second, third order. A dash means no date. This example assumes an eligible app using Recall for abuse prevention.';

  const cards = recipes.map(recipe => {
    const event = replay(platform, recipe.id, scenario.value)[selected];
    const card = document.querySelector('#strategy').content.cloneNode(true);
    const [answer, context, explanation] = describe(recipe, event);
    card.querySelector('h2').textContent = recipe.title;
    card.querySelector('.rule').textContent = recipe.rule;
    card.querySelector('strong').textContent = answer;
    card.querySelector('.answer p').textContent = context;
    card.querySelector('.before').textContent = evidence(event.before);
    card.querySelector('.action').textContent = event.status;
    card.querySelector('.after').textContent = event.before ? evidence(event.after) : 'Unchanged';
    card.querySelector('.explain').textContent = explanation;
    return card;
  });
  comparison.replaceChildren(...cards);
}

render();
for (const button of platforms) button.disabled = false;
scenario.disabled = false;
