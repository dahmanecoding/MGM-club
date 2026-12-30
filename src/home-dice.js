// A quick tabletop roll, local to the app (no network or account required).
export const MAX_DICE = 50;
export function rollDie(sides, random = Math.random) {
  if (sides !== 3 && sides !== 6) throw new RangeError("Choose D3 or D6");
  return 1 + Math.floor(random() * sides);
}
export function normalizeDiceCount(value) {
  const count = Number(value);
  return Number.isFinite(count) ? Math.min(MAX_DICE, Math.max(1, Math.trunc(count))) : 1;
}
export function rollDice(sides, count, random = Math.random) {
  if (sides !== 3 && sides !== 6) throw new RangeError("Choose D3 or D6");
  if (!Number.isInteger(count) || count < 1 || count > MAX_DICE) throw new RangeError("Choose 1–50 dice");
  return Array.from({length: count}, () => rollDie(sides, random));
}

let selectedSides = 6;
let selectedCount = 1;
let lastRoll = null;
const rollLabel = () => lastRoll === null
  ? `${selectedCount === 1 ? "" : selectedCount + " × "}D${selectedSides} · Pronto`
  : selectedCount === 1 ? `Risultato D${selectedSides}` : `Totale ${selectedCount} D${selectedSides}`;
const rollTotal = () => lastRoll === null ? "—" : lastRoll.reduce((sum, face) => sum + face, 0);
const rollItems = () => (lastRoll?.length > 1 ? lastRoll : []).map(face => `<li>${face}</li>`).join("");
const showItems = () => lastRoll?.length > 1;
export function homeDiceMarkup() {
  return `<section class="home-dice" aria-labelledby="home-dice-heading">
    <h2 id="home-dice-heading">Tira i dadi</h2>
    <div class="home-dice-layout">
      <div class="home-dice-controls">
        <div class="home-dice-types" role="group" aria-label="Tipo di dado">
          <button type="button" data-die="3" aria-pressed="${selectedSides===3}">D3</button>
          <button type="button" data-die="6" aria-pressed="${selectedSides===6}">D6</button>
        </div>
        <div class="home-dice-quantity">
          <label for="home-dice-count">Numero di dadi (1–50)</label>
          <div class="home-dice-stepper">
            <button type="button" data-dice-step="-1" aria-label="Riduci il numero di dadi" ${selectedCount===1?"disabled":""}>−</button>
            <input id="home-dice-count" data-dice-count type="number" inputmode="numeric" min="1" max="50" step="1" value="${selectedCount}">
            <button type="button" data-dice-step="1" aria-label="Aumenta il numero di dadi" ${selectedCount===MAX_DICE?"disabled":""}>+</button>
          </div>
        </div>
        <button type="button" class="button home-dice-roll" data-roll-die>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 7.5h.01M16.5 7.5h.01M12 12h.01M7.5 16.5h.01M16.5 16.5h.01" stroke-width="3"/></svg>
          <span data-dice-roll-caption>${selectedCount===1?"Tira il dado":"Tira "+selectedCount+" dadi"}</span>
        </button>
      </div>
      <div class="home-dice-reading" role="status" aria-live="polite" aria-atomic="true">
        <span data-dice-label>${rollLabel()}</span>
        <output data-dice-result>${rollTotal()}</output>
      </div>
      <div class="home-dice-breakdown" data-dice-breakdown ${showItems()?"":"hidden"}>
        <h3>Risultati dei dadi</h3>
        <ol class="home-dice-results" data-dice-results aria-label="Risultati dei singoli dadi">${rollItems()}</ol>
      </div>
    </div>
  </section>`;
}
export function bindHomeDice(root, random = Math.random) {
  const panel = root.querySelector(".home-dice");
  if (!panel) return;
  const types = panel.querySelectorAll("[data-die]");
  const steps = panel.querySelectorAll("[data-dice-step]");
  const count = panel.querySelector("[data-dice-count]");
  const label = panel.querySelector("[data-dice-label]");
  const result = panel.querySelector("[data-dice-result]");
  const roll = panel.querySelector("[data-roll-die]");
  const caption = panel.querySelector("[data-dice-roll-caption]");
  const breakdown = panel.querySelector("[data-dice-breakdown]");
  const results = panel.querySelector("[data-dice-results]");
  const repaint = () => {
    types.forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.die) === selectedSides)));
    steps.forEach(button => {button.disabled = Number(button.dataset.diceStep) < 0 ? selectedCount === 1 : selectedCount === MAX_DICE;});
    count.value = String(selectedCount);
    caption.textContent = selectedCount === 1 ? "Tira il dado" : `Tira ${selectedCount} dadi`;
    label.textContent = rollLabel();
    result.textContent = String(rollTotal());
    breakdown.hidden = !showItems();
    results.innerHTML = rollItems();
  };
  const setCount = value => {
    const next = normalizeDiceCount(value);
    if (next !== selectedCount) { selectedCount = next; lastRoll = null; }
    repaint();
  };
  count.addEventListener("change", () => setCount(count.value));
  steps.forEach(button => button.addEventListener("click", () => setCount(normalizeDiceCount(count.value) + Number(button.dataset.diceStep))));
  types.forEach(button => button.addEventListener("click", () => {
    const next = Number(button.dataset.die);
    if ((next === 3 || next === 6) && next !== selectedSides) {
      selectedSides = next;
      lastRoll = null;
      repaint();
    }
  }));
  roll.addEventListener("click", () => {
    selectedCount = normalizeDiceCount(count.value);
    lastRoll = rollDice(selectedSides, selectedCount, random);
    repaint();
  });
  repaint();
}
