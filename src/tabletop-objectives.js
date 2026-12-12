import { blightedPlan, blightedVPTiebreak } from "./blighted-objectives.js";
import { gloryLocations } from "./glory-path.js";

const LIMIT = 24;
const MAX_TEXT = 280;
const FREE = "free";
const allPlaces = new Map(gloryLocations.map(place => [place.id, place]));
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const sourceLink = "https://www.warhammer-community.com/it-it/articles/xxrvgot1/anteprime-della-domenica-preparati-a-entrare-nellabbazia-di-giada-con-warhammer-quest-acqua-scura/";

export const getBattleplan = id => allPlaces.get(id);
export function parseGloryPlaceRoute(route) {
  const match = /^glory\/([a-z_]+)$/.exec(route);
  return match && getBattleplan(match[1]) ? match[1] : null;
}

export function normalizeObjectives(raw) {
  const records = {};
  for (const id of [FREE, ...allPlaces.keys()]) {
    const value = raw?.[id];
    if (!Array.isArray(value)) continue;
    const rows = value.slice(0, LIMIT).flatMap(row => {
      const text = typeof row?.text === "string" ? row.text.trim().slice(0, MAX_TEXT) : "";
      return text ? [{ text, a: row.a === true, b: row.b === true }] : [];
    });
    if (rows.length) records[id] = rows;
  }
  return records;
}

export function normalizePresetTicks(raw) {
  const ticks = {};
  for (const id of allPlaces.keys()) {
    if (!Array.isArray(raw?.[id])) continue;
    const rows = blightedPlan(id)?.goals.map((_, index) => ({
      a:raw[id][index]?.a === true, b:raw[id][index]?.b === true
    })) ?? [];
    if (rows.some(row => row.a || row.b)) ticks[id] = rows;
  }
  return ticks;
}

export function currentPresetObjectives(draft) {
  return blightedPlan(draft.placeId)?.goals.map((text, index) => ({
    text, a:draft.presetTicks?.[draft.placeId]?.[index]?.a === true,
    b:draft.presetTicks?.[draft.placeId]?.[index]?.b === true
  })) ?? [];
}

const recordKey = placeId => getBattleplan(placeId) ? placeId : FREE;
export const currentObjectives = draft => draft.objectives?.[recordKey(draft.placeId)] ?? [];
export const hasObjectiveResult = row => Boolean(row) && row.points_a === null && row.points_b === null;
export const objectivePlayers = row => row.a && row.b ? "Entrambi" : row.a ? "Tu" : row.b ? "Avversario" : "Non completato";

export function objectivesForReport(draft) {
  const rows = [...currentPresetObjectives(draft).filter(row=>row.a||row.b), ...currentObjectives(draft)];
  const place = getBattleplan(draft?.placeId);
  return `${place ? `<p><strong>Piano di battaglia:</strong> ${esc(place.name)}</p>` : ""}${rows.length
    ? `<details class="tt-report-objectives"><summary>Obiettivi segnati · solo promemoria</summary><ul>${rows.map(row => `<li>${esc(row.text)} · ${objectivePlayers(row)}</li>`).join("")}</ul></details>`
    : ""}`;
}

export function objectiveMarkup() {
  const choices = gloryLocations.map(place=>`<option value="${place.id}">${esc(place.name)}</option>`).join("");
  return `<section class="tt-box tt-objectives" data-objectives hidden aria-labelledby="tt-objectives-title">
    <h2 id="tt-objectives-title">Obiettivi</h2>
    <div class="tt-plan">
      <label>Piano di battaglia<select name="battleplan"><option value="">Scenario libero</option>${choices}</select></label>
      <a href="#glory" class="text-link" data-plan-map-link>Apri mappa delle Terre Morenti</a>
      <details class="tt-plan-map" data-plan-map hidden><summary>Vedi il luogo sulla mappa</summary><div data-plan-image></div></details>
    </div>
    <div data-battleplan-preset hidden></div>
    <p data-objective-intro>Scrivi gli obiettivi della partita e spunta chi li completa.</p>
    <ul class="tt-objective-list" data-objective-list></ul>
    <form class="tt-objective-form" data-objective-form>
      <label>Obiettivo<input name="objective" maxlength="${MAX_TEXT}" required></label>
      <div class="tt-actions"><button type="submit" class="button secondary" data-add-objective>Aggiungi obiettivo</button><button type="button" class="text-link" data-cancel-objective hidden>Annulla modifica</button></div>
      <p data-objective-info role="status"></p>
    </form>
    <details class="tt-objective-help"><summary>Fonti e referto</summary><p>La mappa è quella del percorso MGM. I promemoria non sostituiscono il manuale: verifica schieramento e regole al tavolo. La scelta qui non sblocca tappe. Le spunte restano su questo browser e non decidono chi ha vinto.</p><a href="${sourceLink}" target="_blank" rel="noopener noreferrer">Panoramica ufficiale di Terre Morenti</a></details>
  </section>`;
}

export function bindObjectives(root, getDraft, change) {
  const q = selector => root.querySelector(selector);
  const select = q('[name="battleplan"]'), list = q("[data-objective-list]"), form = q("[data-objective-form]");
  const input = form.elements.objective, submit = q("[data-add-objective]"), cancel = q("[data-cancel-objective]");
  const info = q("[data-objective-info]"), intro = q("[data-objective-intro]"), map = q("[data-plan-map]");
  const preset = q("[data-battleplan-preset]");
  let editing = null, mapped;
  function clearEditor() {
    editing = null;
    input.value = "";
    submit.textContent = "Aggiungi obiettivo";
    cancel.hidden = true;
    info.textContent = "";
  }
  function paintPreset(draft) {
    const rules = blightedPlan(draft.placeId);
    preset.hidden = !rules;
    if (!rules) { preset.innerHTML = ""; return; }
    const opened = preset.querySelector("details")?.open === true;
    const tie = rules.vp && draft.placeId !== "purity_or_decay" ? ` ${esc(blightedVPTiebreak)}` : "";
    preset.innerHTML = `<div class="tt-preset-summary"><h3>Obiettivi del piano</h3><span>${rules.vp ? "Con punti vittoria" : "Senza punti vittoria"}</span></div>
      <details class="tt-objective-help"${opened ? " open" : ""}><summary>Preparazione e vittoria</summary><p><strong>Schieramento:</strong> ${esc(rules.setup)}</p><p><strong>Esito:</strong> ${esc(rules.outcome)}${tie}</p></details>
      <p class="tt-preset-note">${rules.vp ? "Usa il segnapunti per i PV. Le spunte sono solo promemoria." : "Spunta chi completa l’obiettivo. L’esito si sceglie nel referto."}</p>
      <ul class="tt-objective-list">${currentPresetObjectives(draft).map((item, index) => `<li data-preset-row="${index}">
        <p id="tt-preset-${index}">${esc(item.text)}</p>
        <div class="tt-objective-ticks" role="group" aria-labelledby="tt-preset-${index}">${[["a","Tu"],["b","Avversario"]].map(([side,label]) => `<label class="tt-check"><input type="checkbox" data-preset-tick="${side}"${item[side] ? " checked" : ""}> ${label}</label>`).join("")}</div>
      </li>`).join("")}</ul><h3 class="tt-custom-goals">Obiettivi personali</h3>`;
  }
  preset.onchange = event => {
    const tick = event.target.closest("[data-preset-tick]");
    if (!tick) return;
    const draft = getDraft(), row = Number(tick.closest("[data-preset-row]").dataset.presetRow);
    const ticks = currentPresetObjectives(draft).map(({a,b}, index) => index === row
      ? {a,b,[tick.dataset.presetTick]:tick.checked} : {a,b});
    change({presetTicks:{...draft.presetTicks,[draft.placeId]:ticks}});
  };
  function paint() {
    const draft = getDraft(), place = getBattleplan(draft.placeId), items = currentObjectives(draft);
    select.value = place?.id ?? "";
    root.hidden = !draft.glory;
    if (mapped !== (place?.id ?? null)) {
      mapped = place?.id ?? null;
      map.hidden = !place;
      q("[data-plan-map-link]").href = place ? `#glory/${place.id}` : "#glory";
      q("[data-plan-image]").innerHTML = place ? `<div class="tt-map-picture" style="--dx:${place.desktop[0]}%;--dy:${place.desktop[1]}%;--mx:${place.mobile[0]}%;--my:${place.mobile[1]}%"><picture><source media="(max-width: 700px)" srcset="/glory/terre-morenti-mobile.webp"><img src="/glory/terre-morenti-desktop.webp" alt="Mappa delle Terre Morenti: ${esc(place.name)}" loading="lazy" decoding="async"></picture><span aria-hidden="true"></span></div>` : "";
    }
    paintPreset(draft);
    intro.hidden = items.length > 0 || Boolean(place);
    list.innerHTML = items.map((item, index) => `<li data-objective-row="${index}">
      <p id="tt-obj-${index}">${esc(item.text)}</p>
      <div class="tt-objective-controls">
        <div class="tt-objective-ticks" role="group" aria-labelledby="tt-obj-${index}">${[["a","Tu"],["b","Avversario"]].map(([side,label]) => `<label class="tt-check"><input type="checkbox" data-objective-tick="${side}"${item[side] ? " checked" : ""}> ${label}</label>`).join("")}</div>
        <div class="tt-actions"><button type="button" class="text-link" data-edit-objective>Modifica</button><button type="button" class="text-link" data-remove-objective>Rimuovi</button></div>
      </div>
    </li>`).join("");
    input.disabled = items.length >= LIMIT && editing === null;
    submit.disabled = input.disabled;
    if (input.disabled) info.textContent = `Hai raggiunto il limite di ${LIMIT} obiettivi. Rimuovine uno per aggiungerne un altro.`;
  }
  function saveRows(items) {
    const draft = getDraft();
    change({ objectives: { ...draft.objectives, [recordKey(draft.placeId)]: items } });
  }
  function reset() {clearEditor(); map.open = false; paint();}
  select.onchange = () => { change({ placeId: select.value || null }); reset(); };
  form.onsubmit = event => {
    event.preventDefault();
    const text = input.value.trim().slice(0, MAX_TEXT);
    if (!text) { info.textContent = "Scrivi un obiettivo."; input.focus(); return; }
    const items = [...currentObjectives(getDraft())];
    if (editing === null) {
      if (items.length >= LIMIT) return;
      items.push({text, a:false, b:false});
    } else {
      if (!items[editing]) return;
      items[editing] = {...items[editing], text};
    }
    saveRows(items); clearEditor(); paint();
    if (input.disabled) list.lastElementChild?.querySelector("[data-edit-objective]")?.focus();
    else input.focus();
  };
  cancel.onclick = () => { clearEditor(); paint(); input.focus(); };
  list.onchange = event => {
    const tick = event.target.closest("[data-objective-tick]");
    if (!tick) return;
    const row = Number(tick.closest("[data-objective-row]").dataset.objectiveRow);
    const items = currentObjectives(getDraft()).map((item, index) => index === row
      ? {...item, [tick.dataset.objectiveTick]:tick.checked} : item);
    saveRows(items); // Keep the focused checkbox in place.
  };
  list.onclick = event => {
    const button = event.target.closest("[data-edit-objective], [data-remove-objective]");
    if (!button) return;
    const row = Number(button.closest("[data-objective-row]").dataset.objectiveRow);
    const items = currentObjectives(getDraft());
    if (!items[row]) return;
    if (button.hasAttribute("data-edit-objective")) {
      editing = row; input.disabled = false; submit.disabled = false; input.value = items[row].text;
      submit.textContent = "Salva modifica"; cancel.hidden = false; info.textContent = ""; input.focus();
    } else {
      saveRows(items.filter((_,index)=>index!==row)); clearEditor(); paint(); input.focus();
    }
  };
  paint();
  return { paint, reset };
}
