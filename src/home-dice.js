// A quick tabletop roll, local to the app (no network or account required).
export function rollDie(sides, random = Math.random) {
  if (sides !== 3 && sides !== 6) throw new RangeError("Choose D3 or D6");
  return 1 + Math.floor(random() * sides);
}

let selectedSides = 6;
let lastRoll = null;
export function homeDiceMarkup() {
  return `<section class="home-dice" aria-labelledby="home-dice-heading">
    <h2 id="home-dice-heading">Tira i dadi</h2>
    <div class="home-dice-layout">
      <div class="home-dice-controls">
        <div class="home-dice-types" role="group" aria-label="Tipo di dado">
          <button type="button" data-die="3" aria-pressed="${selectedSides===3}">D3</button>
          <button type="button" data-die="6" aria-pressed="${selectedSides===6}">D6</button>
        </div>
        <button type="button" class="button home-dice-roll" data-roll-die>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 7.5h.01M16.5 7.5h.01M12 12h.01M7.5 16.5h.01M16.5 16.5h.01" stroke-width="3"/></svg>
          Tira il dado
        </button>
      </div>
      <div class="home-dice-reading" role="status" aria-live="polite" aria-atomic="true">
        <span data-dice-label>${lastRoll===null ? `D${selectedSides} · Pronto` : `Risultato D${selectedSides}`}</span>
        <output data-dice-result>${lastRoll===null ? "—" : lastRoll}</output>
      </div>
    </div>
  </section>`;
}
export function bindHomeDice(root, random = Math.random) {
  const panel = root.querySelector(".home-dice");
  if (!panel) return;
  const types = panel.querySelectorAll("[data-die]");
  const label = panel.querySelector("[data-dice-label]");
  const result = panel.querySelector("[data-dice-result]");
  const roll = panel.querySelector("[data-roll-die]");
  const repaint = () => {
    types.forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.die) === selectedSides)));
    label.textContent = lastRoll === null ? `D${selectedSides} · Pronto` : `Risultato D${selectedSides}`;
    result.textContent = lastRoll === null ? "—" : String(lastRoll);
  };
  types.forEach(button => button.addEventListener("click", () => {
    const next = Number(button.dataset.die);
    if ((next === 3 || next === 6) && next !== selectedSides) {
      selectedSides = next;
      lastRoll = null;
      repaint();
    }
  }));
  roll.addEventListener("click", () => {
    lastRoll = rollDie(selectedSides, random);
    repaint();
  });
}
