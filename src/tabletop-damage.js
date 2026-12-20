export const DAMAGE_DEFAULTS = {
  attacks: "10", damage: "1", hit: 3, wound: 3, rend: 1, save: 4, ward: 0,
  crit: "none", rerollHit: false, rerollWound: false,
};

// One fixed value, one dice expression, or their sum (e.g. D3, 2D6+1).
export function diceMean(value) {
  const match = /^(?:(\d{1,4})|(?:(\d{0,3})d([36])(?:\+(\d{1,4}))?))$/i.exec(String(value).replace(/\s/g,""));
  if (!match) return null;
  if (match[1]) return Number(match[1]);
  const count = match[2] === "" ? 1 : Number(match[2]);
  return count > 0 ? count * (Number(match[3]) + 1) / 2 + Number(match[4] || 0) : null;
}

function chance(threshold) {
  return Math.max(0, 7 - Math.max(2, threshold)) / 6;
}

export function estimateDamage(inputs = {}) {
  const p = {...DAMAGE_DEFAULTS, ...inputs};
  const attacks = diceMean(p.attacks), damage = diceMean(p.damage);
  if (attacks === null || damage === null) return null;
  const hitReroll = p.rerollHit ? 7 / 6 : 1;
  const crits = attacks * hitReroll / 6;
  const hits = attacks * chance(p.hit) * hitReroll;
  const woundChance = chance(p.wound) * (p.rerollWound ? 7 / 6 : 1);
  const woundHits = hits + (p.crit === "double" ? crits : ["mortal","auto"].includes(p.crit) ? -crits : 0);
  const wounds = woundHits * woundChance + (p.crit === "auto" ? crits : 0);
  const failedSaves = wounds * (1 - (p.save ? chance(p.save + p.rend) : 0));
  const mortalDamage = p.crit === "mortal" ? crits * damage : 0;
  const average = (failedSaves * damage + mortalDamage) * (1 - (p.ward ? chance(p.ward) : 0));
  return { hits: woundHits + (p.crit === "auto" ? crits : 0), failedSaves, average, mortalDamage };
}

const roll = [2,3,4,5,6].map(n => [n,n+"+"]);
const choices = (name,label,options) => `<fieldset class="td-choices"><legend>${label}</legend><div>${options.map(([value,caption]) =>
  `<label class="td-choice"><input type="radio" name="${name}" value="${value}" ${DAMAGE_DEFAULTS[name]===value?"checked":""}><span>${caption}</span></label>`
).join("")}</div></fieldset>`;
const averageInput = (name,label) => `<label class="td-field">${label}<input type="text" name="${name}" maxlength="14" value="${DAMAGE_DEFAULTS[name]}" spellcheck="false" autocomplete="off" aria-describedby="td-${name}-hint"><small id="td-${name}-hint" data-mean="${name}"></small></label>`;

export function damageCalculatorMarkup() {
  return `<details class="tt-box td-calc" data-damage-calculator>
    <summary>Calcolatore danni AoS</summary>
    <form class="td-form">
      <div class="td-grid">
        <section aria-labelledby="td-attacker">
          <h2 id="td-attacker">Attaccante</h2>
          <div class="td-numbers">${averageInput("attacks","Attacchi")}${averageInput("damage","Danni per ferita")}</div>
          ${choices("hit","Per colpire",roll)}
          ${choices("wound","Per ferire",roll)}
          ${choices("rend","Rend",[[0,"—"],...[1,2,3,4].map(n=>[n,"−"+n])])}
          ${choices("crit","Critico (6 naturale)",[["none","Nessuno"],["auto","Auto-ferita"],["mortal","Mortale"],["double","2 colpi"]])}
          <fieldset class="td-choices"><legend>Ripeti gli 1</legend><div>
            <label class="td-check"><input name="rerollHit" type="checkbox"> Per colpire</label>
            <label class="td-check"><input name="rerollWound" type="checkbox"> Per ferire</label>
          </div></fieldset>
        </section>
        <section aria-labelledby="td-target">
          <h2 id="td-target">Bersaglio</h2>
          ${choices("save","Salvezza",[[0,"—"],...roll])}
          ${choices("ward","Ward",[[0,"—"],...roll])}
          <p class="td-help">Inserisci la Salvezza effettiva prima del Rend. Usa — se non c’è un tiro.</p>
        </section>
      </div>
      <div class="td-result" aria-live="polite" aria-atomic="true">
        <div><strong>Danno medio dopo il Ward</strong><output data-damage-result></output></div>
        <p data-damage-summary></p>
      </div>
      <div class="td-footer"><small>Media di un profilo d’arma, non un tiro di dadi. Non modifica il referto.</small><button type="reset" class="text-link">Ripristina valori</button></div>
    </form>
  </details>`;
}

export function bindDamageCalculator(root) {
  if (!root) return;
  const form = root.querySelector("form");
  const format = new Intl.NumberFormat("it-IT", {maximumFractionDigits:2});
  const update = () => {
    const p = Object.fromEntries(new FormData(form));
    for (const key of ["hit","wound","rend","save","ward"]) p[key] = Number(p[key]);
    const r = estimateDamage(p);
    for (const key of ["attacks","damage"]) {
      const mean = diceMean(p[key]);
      form.elements[key].setAttribute("aria-invalid",String(mean === null));
      root.querySelector(`[data-mean="${key}"]`).textContent = mean === null ? "Es. 3, D3 o 2D6+1" : `Media: ${format.format(mean)}`;
    }
    root.querySelector("[data-damage-result]").textContent = r ? format.format(r.average) : "—";
    root.querySelector("[data-damage-summary]").textContent = r
      ? `${format.format(r.hits)} colpi · ${format.format(r.failedSaves)} ferite non salvate${r.mortalDamage ? ` · ${format.format(r.mortalDamage)} danni mortali prima del Ward` : ""}`
      : "Controlla i valori di attacchi e danni.";
  };
  form.addEventListener("input", update);
  form.addEventListener("reset", () => queueMicrotask(update));
  form.addEventListener("submit", event => event.preventDefault());
  update();
}
