// The heads-up panels: the contract brief with its budget meter and star goals, the live readout
// (mode, time, peak stress, snaps, blasts, progress), the run button, toasts and the result card.

const $ = (id) => document.getElementById(id);

/** Fill the brief for a contract and its saved stars. */
export function showBrief(contract, savedStars) {
  $('brief-kind').textContent = contract.kind;
  $('brief-title').textContent = contract.title;
  $('brief-text').textContent = contract.brief;
  $('brief-goal').textContent = contract.objective;
  const list = $('star-list');
  list.textContent = '';
  const goals = contract.stars.length ? ['Complete the contract', ...contract.stars.map((s) => s.label)] : ['No stars here: just play'];
  goals.forEach((text, i) => {
    const li = document.createElement('li');
    li.textContent = text;
    li.classList.toggle('got', savedStars > i);
    list.append(li);
  });
  const keys = [
    'Drag from a joint to build · <kbd>Space</kbd> run · <kbd>R</kbd> retry',
    '<kbd>A</kbd><kbd>D</kbd> drive · <kbd>W</kbd> thrust · <kbd>S</kbd> vent · <kbd>H</kbd> pistons · <kbd>X</kbd> detonate',
  ];
  $('keys').innerHTML = keys.join('<br>');
}

/** Update the budget line and meter. */
export function showBudget(spent, budget) {
  const unlimited = !Number.isFinite(budget);
  $('budget-text').textContent = unlimited ? `$${spent.toLocaleString('en-US')} spent` : `$${spent.toLocaleString('en-US')} / $${budget.toLocaleString('en-US')}`;
  const fill = $('budget-fill');
  fill.style.width = unlimited ? '0%' : `${Math.min(100, (spent / budget) * 100)}%`;
  fill.classList.toggle('over', !unlimited && spent > budget);
}

/** Update the live readout for a run (or the build preview). */
export function showReadout(run, mode) {
  const pill = $('mode-pill');
  pill.textContent = mode === 'build' ? 'BUILD' : mode === 'won' ? 'COMPLETE' : mode === 'lost' ? 'FAILED' : 'RUNNING';
  pill.className = `mode ${mode === 'build' ? '' : mode}`;
  $('ro-time').textContent = `${run.time.toFixed(1)} s`;
  const peak = Math.round(run.stats.peakStress * 100);
  $('ro-stress').textContent = `${peak}%`;
  const stressFill = $('ro-stress-fill');
  stressFill.style.width = `${Math.min(100, peak)}%`;
  $('ro-snaps').textContent = String(run.stats.beamSnaps);
  $('ro-booms').textContent = String(run.stats.booms);
  $('ro-progress-fill').style.width = `${Math.round((run.progress ?? 0) * 100)}%`;
}

/** Switch the run button between RUN and STOP. */
export function showRunButton(running) {
  document.body.classList.toggle('running', running);
  const button = $('btn-run');
  button.innerHTML = running ? '&#9632; STOP' : '&#9654; RUN';
  button.classList.toggle('stop', running);
}

/** Light a toggle button. */
export function showToggle(id, on) {
  $(id).classList.toggle('on', on);
}

let toastTimer = null;
/** A short message over the toolbar. */
export function toast(text, kind = 'error') {
  if (!text) return;
  const el = $('toast');
  el.textContent = text;
  el.className = `toast ${kind === 'info' ? 'info' : ''}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 1600);
  $('status').textContent = text;
}

/** Show the result card for a finished run. */
export function showResult(contract, result, run) {
  const card = $('result');
  card.hidden = false;
  card.querySelector('.result-card').classList.toggle('lost', result.status !== 'won');
  $('result-kind').textContent = `${contract.kind} contract`;
  $('result-title').textContent = result.status === 'won' ? 'CONTRACT COMPLETE' : 'CONTRACT FAILED';
  $('result-reason').textContent = result.reason;
  const stars = $('result-stars');
  stars.innerHTML = [0, 1, 2].map((i) => `<span class="${i < result.stars ? 'got' : ''}">&#9733;</span>`).join('');
  $('result-stats').innerHTML = [
    ['Spent', `$${run.spent.toLocaleString('en-US')}`],
    ['Time', `${result.time.toFixed(1)} s`],
    ['Beams lost', String(run.stats.beamSnaps)],
  ]
    .map(([k, v]) => `<div><b>${v}</b>${k}</div>`)
    .join('');
  $('status').textContent = `${result.status === 'won' ? 'Contract complete' : 'Contract failed'}: ${result.reason}`;
}

/** Hide the result card. */
export function hideResult() {
  $('result').hidden = true;
}
