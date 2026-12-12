const SIDES = ["a", "b"];
const LABEL = { a: "Tu", b: "Avversario" };
const DEFAULT_MINUTES = 75;
const MAX_MINUTES = 240;
const MINUTE = 60_000;
const RULES = "https://warcomprod2024productionstorage.s3.eu-west-2.amazonaws.com/event-packs-2026/aos-digital-player-pack-1-world-championships-of-warhammer-3bhlabg2xu-6nfawu0rab.pdf#page=24";
const validSide = side => SIDES.includes(side);
const milliseconds = value => Number.isFinite(value) ? Math.min(MAX_MINUTES * MINUTE, Math.max(0, Math.trunc(value))) : 0;

export function makeClock(a, b) {
  const valid = value => Number.isInteger(value) && value >= 1 && value <= MAX_MINUTES;
  if (!valid(a) || !valid(b)) return null;
  return { left: { a: a * MINUTE, b: b * MINUTE }, side: null, deadline: null };
}

export function normalizeClock(raw) {
  if (!raw?.left || !SIDES.every(side => Number.isFinite(raw.left[side]))) return null;
  const left = { a: milliseconds(raw.left.a), b: milliseconds(raw.left.b) };
  const side = validSide(raw.side) && left[raw.side] > 0 ? raw.side : null;
  const deadline = side && Number.isSafeInteger(raw.deadline) && raw.deadline > 0 ? raw.deadline : null;
  return { left, side, deadline };
}

export function clockRemaining(clock, side, now) {
  const left = clock.left[side];
  return clock.side === side && clock.deadline !== null ? Math.max(0, Math.min(left, clock.deadline - now)) : left;
}

export function stopClock(clock, now) {
  if (!clock || clock.deadline === null) return clock;
  const side = clock.side;
  const left = { ...clock.left, [side]: clockRemaining(clock, side, now) };
  return { left, side: left[side] ? side : null, deadline: null };
}

export function pressClock(clock, side, now) {
  if (!clock || !validSide(side)) return clock;
  // A press on an idle pad starts that player's time. Once running, only
  // pressing the running pad passes time to the other player.
  if (clock.deadline !== null) {
    if (clock.side !== side) return clock;
    clock = stopClock(clock, now);
    if (!clock.left[side]) return clock;
    side = side === "a" ? "b" : "a";
  }
  return clock.left[side] > 0 ? { ...clock, side, deadline: now + clock.left[side] } : clock;
}

export function clockText(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function clockMarkup() {
  const field = side => `<label>Minuti · ${LABEL[side]}<input name="${side}" type="number" inputmode="numeric" min="1" max="${MAX_MINUTES}" step="1" value="${DEFAULT_MINUTES}" required></label>`;
  const pad = side => `<button class="tt-clock-pad" type="button" data-clock-side="${side}" aria-describedby="tt-clock-time-${side}"><span>${LABEL[side]}</span><span id="tt-clock-time-${side}" data-clock-time role="timer" aria-live="off">0:00</span><span data-clock-action></span></button>`;
  return `<details class="tt-box tt-clock" data-clock>
    <summary>Cronometro AoS <span data-clock-summary></span></summary>
    <div class="tt-clock-content">
      <form data-clock-setup>
        <div class="tt-clock-grid">${SIDES.map(field).join("")}</div>
        <button type="submit" class="button secondary">Imposta il tempo</button>
      </form>
      <div data-clock-play hidden>
        <div class="tt-clock-grid">${SIDES.map(pad).join("")}</div>
        <p data-clock-status role="status"></p>
        <div class="tt-clock-actions">
          <button type="button" class="button secondary" data-clock-pause hidden>Pausa</button>
          <button type="button" class="text-link" data-clock-reset>Reimposta orologio</button>
        </div>
      </div>
      <details class="tt-clock-help">
        <summary>Come usarlo in Age of Sigmar</summary>
        <p>Concordate il tempo prima di iniziare. Di norma scorre il tempo di chi ha il turno. Passalo quando l’altro giocatore deve prendere una decisione, usare una reazione o risolvere una serie di attacchi o tiri salvezza. Per un singolo tiro rapido non serve alternarlo. Dopo una reazione, ripassa il tempo a chi riprende a giocare. Dopo il tiro di priorità, fai scorrere il tempo di chi prende il turno.</p>
        <p>A zero l’app non assegna sconfitte o punti. Nei Mondiali 2026 il giocatore può completare il movimento o l’attivazione d’attacco in corso; poi può effettuare solo azioni automatiche e tiri salvezza, incluso il ward. Può ancora segnare punti senza dichiarare azioni. Seguite sempre il regolamento del vostro evento e l’arbitro, anche per pause e fine del tempo.</p>
        <a href="${RULES}" target="_blank" rel="noopener noreferrer">Regole di cronometraggio · Mondiali 2026 (EN)</a>
      </details>
    </div>
  </details>`;
}

export function bindClock(root, getClock, saveClock) {
  const q = selector => root.querySelector(selector);
  const setup = q("[data-clock-setup]");
  const play = q("[data-clock-play]");
  const status = q("[data-clock-status]");
  const summary = q("[data-clock-summary]");
  const pause = q("[data-clock-pause]");
  const pads = Object.fromEntries(SIDES.map(side => [side, q(`[data-clock-side="${side}"]`)]));
  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  let ticker;

  function sync() {
    if (!root.isConnected) { clearInterval(ticker); ticker = undefined; return; }
    const now = Date.now();
    let clock = getClock();
    if (clock?.deadline != null && !clockRemaining(clock, clock.side, now)) {
      clock = stopClock(clock, now);
      saveClock(clock);
    }
    const running = Boolean(clock && clock.deadline !== null);
    if (running && ticker === undefined) ticker = setInterval(sync, 200);
    if (!running && ticker !== undefined) { clearInterval(ticker); ticker = undefined; }
    setup.hidden = Boolean(clock);
    play.hidden = !clock;
    if (!clock) { setText(summary, ""); return; }
    const expired = SIDES.filter(side => !clock.left[side]);
    setText(summary, running ? "In corso" : expired.length ? "Tempo scaduto" : clock.side ? "In pausa" : "");
    for (const side of SIDES) {
      const current = pads[side], active = running && clock.side === side, out = !clock.left[side];
      const other = side === "a" ? "b" : "a";
      const action = out ? "Tempo scaduto" : active
        ? (clock.left[other] ? "Passa il tempo" : "Ferma il tempo") : running ? "In attesa" : "Avvia";
      current.dataset.state = out ? "expired" : active ? "running" : "idle";
      current.setAttribute("aria-disabled", String(out || (running && !active)));
      current.setAttribute("aria-label", `${LABEL[side]}: ${action}`);
      setText(current.querySelector("[data-clock-time]"), clockText(clockRemaining(clock, side, now)));
      setText(current.querySelector("[data-clock-action]"), action);
    }
    pause.hidden = !clock.side;
    if (!pause.hidden) setText(pause, running ? "Pausa" : "Riprendi");
    const flags = expired.length === 2 ? "Tempo scaduto per entrambi." : expired[0] === "a"
      ? "Il tuo tempo è scaduto." : expired.length ? "Tempo dell’avversario scaduto." : "";
    const active = clock.side === "a" ? "Scorre il tuo tempo." : "Scorre il tempo dell’avversario.";
    setText(status, [flags, running ? active : expired.length === 2 ? "" :
      clock.side ? "Orologio in pausa." : expired.length ? "L’altro giocatore può avviare il suo tempo." :
      "Tocca chi deve iniziare."].filter(Boolean).join(" "));
  }

  setup.onsubmit = event => {
    event.preventDefault();
    const clock = makeClock(setup.elements.a.valueAsNumber, setup.elements.b.valueAsNumber);
    if (!clock) return;
    saveClock(clock);
    sync();
    pads.a.focus();
  };
  for (const side of SIDES) pads[side].onclick = () => {
    if (pads[side].getAttribute("aria-disabled") === "true") return;
    const clock = getClock(), now = Date.now();
    const next = pressClock(clock, side, now);
    if (next !== clock) saveClock(next);
    sync();
    const focused = next?.deadline != null ? pads[next.side] : pads[side];
    if (focused && focused !== pads[side]) focused.focus({ preventScroll: true });
  };
  pause.onclick = () => {
    const clock = getClock();
    if (!clock?.side) return;
    const now = Date.now();
    saveClock(clock.deadline === null ? pressClock(clock, clock.side, now) : stopClock(clock, now));
    sync();
    if (pause.hidden) {
      const next = SIDES.find(side => getClock()?.left[side] > 0);
      (next ? pads[next] : q("[data-clock-reset]")).focus({ preventScroll: true });
    }
  };
  q("[data-clock-reset]").onclick = () => {
    if (!window.confirm("Azzerare solo l’orologio? Il punteggio resterà invariato.")) return;
    saveClock(null);
    sync();
    setup.elements.a.focus();
  };
  root.open = Boolean(getClock());
  sync();
  return sync;
}
