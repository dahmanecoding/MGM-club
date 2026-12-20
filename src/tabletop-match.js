import { damageCalculatorMarkup, bindDamageCalculator } from "./tabletop-damage.js";
import { blightedPlan, usesTablePoints } from "./blighted-objectives.js";
import { warscrollCard } from "./custom-heroes.js";
import { bindClock, clockMarkup, normalizeClock, stopClock } from "./tabletop-clock.js";
import { bindObjectives, getBattleplan, normalizeObjectives, normalizePresetTicks, objectiveMarkup } from "./tabletop-objectives.js";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const SIDES = ["a","b"];
const LABELS = {a:"Tu",b:"Avversario"};
const MAX_ROUNDS = 10;
const MAX_COUNTER = 9999;
const HERO_FIELDS = "id,name,faction,source,army_points,destiny_points,stats,keywords,weapons,abilities";
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const int = (v, min=0, max=MAX_COUNTER) => Math.min(max, Math.max(min, Number.isFinite(v) ? Math.trunc(v) : min));
const checked = value => value ? " checked" : "";
const keyFor = userId => `mgm.table.v1.${userId}`;
const fallback = new Map();

export function parseTableRoute(route) {
  if(route==="table") return {};
  const place=/^table\/glory\/([a-z_]+)$/.exec(route)?.[1];
  if(getBattleplan(place))return {placeId:place};
  const match = /^table\/(day|hero)\/([a-f0-9-]+)$/i.exec(route);
  return match && UUID.test(match[2]) ? {[match[1].toLowerCase()+"Id"]:match[2].toLowerCase()} : null;
}

const roundRows = raw => Array.from({length:MAX_ROUNDS},(_,i)=>({a:int(raw?.[i]?.a),b:int(raw?.[i]?.b)}));
function normalizeCampaignRounds(raw) {
  const records = {};
  for(const [id,rounds] of Object.entries(raw??{}))if(blightedPlan(id)?.vp && Array.isArray(rounds))records[id]=roundRows(rounds);
  return records;
}

export function tableRoundRows(draft) {
  return draft.glory ? (draft.campaignRounds?.[draft.placeId] ?? roundRows()) : draft.rounds;
}

export function normalizeTableDraft(raw={}) {
  if(!raw || typeof raw!=="object") raw={};
  return {
    id:UUID.test(raw.id) ? raw.id : null,
    rev:int(raw.rev,0,Number.MAX_SAFE_INTEGER-1),
    dayId:UUID.test(raw.dayId) ? raw.dayId : null,
    heroId:UUID.test(raw.heroId) ? raw.heroId : null,
    round:int(raw.round,1,MAX_ROUNDS),
    rounds:roundRows(raw.rounds),
    cp:{a:int(raw.cp?.a),b:int(raw.cp?.b)},
    useCp:raw.useCp===true,
    glory:raw.glory===true,
    clock:normalizeClock(raw.clock),
    placeId:getBattleplan(raw.placeId)?.id ?? null,
    objectives:normalizeObjectives(raw.objectives),
    presetTicks:normalizePresetTicks(raw.presetTicks),
    campaignRounds:normalizeCampaignRounds(raw.campaignRounds),
    spent:Array.isArray(raw.spent) ? [...new Set(raw.spent.filter(x=>typeof x==="string"&&x.length<=180))].slice(0,100) : []
  };
}

export function totalTableScores(draft) {
  return tableRoundRows(draft).reduce((sum,row)=>({a:sum.a+row.a,b:sum.b+row.b}),{a:0,b:0});
}

export function readTableDraft(userId, storage) {
  const key=keyFor(userId);
  if(fallback.has(key)) return normalizeTableDraft(fallback.get(key));
  try { return normalizeTableDraft(JSON.parse((storage ?? globalThis.localStorage).getItem(key))); }
  catch { return normalizeTableDraft(); }
}

function persist(userId, draft, storage) {
  const key=keyFor(userId), value=JSON.stringify(draft);
  try {
    (storage ?? globalThis.localStorage).setItem(key,value);
    fallback.delete(key);
    return true;
  } catch {
    fallback.set(key,draft);
    return false;
  }
}

export function saveTableDraft(userId, input, storage) {
  const current=normalizeTableDraft(input);
  const draft={...current,id:current.id ?? globalThis.crypto.randomUUID(),rev:current.rev+1};
  return {draft, durable:persist(userId,draft,storage)};
}

export function tableReportDraft(userId, dayId, storage) {
  const draft=readTableDraft(userId,storage);
  return draft.id && draft.dayId===dayId ? draft : null;
}

// A report can only clear the exact draft it prefilled, not a newer game or a
// draft edited in another tab while the report was open.
export function clearReportedTableDraft(userId, submitted, storage) {
  const active=readTableDraft(userId,storage);
  if(!submitted?.id || active.id!==submitted.id || active.rev!==submitted.rev) return false;
  persist(userId,normalizeTableDraft(),storage);
  return true;
}

export function limitedAbilities(hero) {
  const seen=new Map();
  return (Array.isArray(hero?.abilities) ? hero.abilities : []).flatMap(a=>{
    if(!a || typeof a.name!=="string" || !a.name.trim()) return [];
    // The warscroll editor accepts free text. Don't treat per-turn or per-round limits as spent for the game.
    const limit=`${a.usage ?? ""} ${a.timing ?? ""}`;
    if(!/\b(?:once\s+per\s+(?:battle|game)|una\s+volta\s+(?:per|a|in\s+ogni)\s+(?:partita|battaglia))\b/i.test(limit))return [];
    const key=`${a.name.slice(0,80)}|${String(a.phase ?? "").slice(0,32)}`;
    const occurrence=(seen.get(key)??0)+1;
    seen.set(key,occurrence);
    return [{key:`${key}|${occurrence}`,name:a.name}];
  });
}

function counter(kind,side,label) {
  return `<div class="tt-counter" role="group" aria-label="${label}"><button type="button" data-counter="${kind}" data-side="${side}" data-delta="-1" aria-label="${label}: togli 1">−</button><input type="number" min="0" max="${MAX_COUNTER}" step="1" inputmode="numeric" name="${kind}-${side}" aria-label="${label}" value="0"><button type="button" data-counter="${kind}" data-side="${side}" data-delta="1" aria-label="${label}: aggiungi 1">+</button></div>`;
}

export async function renderTabletopMatch({main,user,route,supabase,calendarPage,dateLabel,onLogin}) {
  const panel=document.createElement("section");
  panel.className="tt-page";
  panel.innerHTML=`<nav class="tt-nav" aria-label="Navigazione partita"><a href="#games">← Giornate</a><a href="#my-heroes">I miei eroi</a><a href="#my-games">Le mie partite</a></nav><h1>Al tavolo</h1>${damageCalculatorMarkup()}<div class="tt-content"></div>`;
  main.replaceChildren(panel);
  bindDamageCalculator(panel.querySelector("[data-damage-calculator]"));
  const root=panel.querySelector(".tt-content");
  if(!user){
    root.innerHTML='<div class="tt-box"><p>Accedi per aprire il tuo segnapunti.</p><a class="button" href="#account">Accedi</a></div>';
    root.querySelector(".button").onclick=onLogin;
    return;
  }
  let draft=readTableDraft(user.id), days=[], hero=null, dayLoadFailed=false, dayLoading=true;
  const conflict=(route.dayId && draft.dayId && draft.dayId!==route.dayId) || (route.heroId && draft.heroId && draft.heroId!==route.heroId);
  let requested=Boolean(conflict);
  const save = next => {
    let durable;
    ({draft,durable}=saveTableDraft(user.id,next));
    root.querySelector("[data-storage]").textContent=durable ? "Bozza salvata in questo browser." : "Salvataggio locale non disponibile. Non chiudere questa pagina.";
  };
  root.innerHTML=`<p class="tt-status" data-storage>${draft.id?"Bozza ripresa in questo browser.":"Il punteggio si salva in questo browser."}</p>
    <div class="tt-box tt-switch" data-switch hidden><p>Hai una partita già aperta. Vuoi collegare a questa bozza ${route.heroId?"l’eroe selezionato":"la giornata selezionata"}?</p><div class="tt-actions"><button class="button secondary" type="button" data-use-request>Collega alla bozza</button><button class="text-link" type="button" data-ignore-request>Continua senza cambiare</button></div></div>
    <fieldset class="tt-mode"><legend>Modalità di gioco</legend><label><input type="radio" name="table-mode" value="normal"> Partita normale</label><label><input type="radio" name="table-mode" value="glory"> Path to Glory</label></fieldset>
    ${clockMarkup()}
    <div class="tt-score" data-points aria-label="Totale partita" aria-live="polite">${SIDES.map(side=>`<div><span>${LABELS[side]}</span><output data-total="${side}">0</output></div>`).join("")}</div>
    <div class="tt-box tt-round">
      <div class="tt-round-nav"><button type="button" data-round="-1" aria-label="Round precedente">‹</button><h2>Round <span data-round-number>1</span></h2><button type="button" data-round="1" aria-label="Round successivo">›</button></div>
      <div class="tt-two" data-points>${SIDES.map(side=>`<div><p>${LABELS[side]}</p>${counter("vp",side,`Punti del round · ${LABELS[side]}`)}</div>`).join("")}</div>
      <details class="tt-breakdown" data-points><summary>Punteggio per round</summary><ol data-breakdown></ol></details>
    </div>
    ${objectiveMarkup()}
    <div class="tt-box">
      <label class="tt-check"><input type="checkbox" name="useCp"${checked(draft.useCp)}> Mostra punti comando</label>
      <div class="tt-two tt-command" data-cp hidden>${SIDES.map(side=>`<div><p>${LABELS[side]}</p>${counter("cp",side,`Punti comando · ${LABELS[side]}`)}</div>`).join("")}</div>
    </div>
    <div data-warscroll></div>
    <div class="tt-box tt-finish">
      <h2>Referto</h2>
      <label>Giornata di gioco<select name="day"><option value="">Caricamento…</option></select></label>
      <button class="button" data-finish type="button">Termina partita</button>
      <p data-result role="status">Potrai rivedere il risultato prima di salvarlo.</p>
    </div>
    <button class="text-link tt-new" type="button" data-reset>Nuova partita</button>`;
  const q=selector=>root.querySelector(selector);
  const syncClock=bindClock(q("[data-clock]"),()=>draft.clock,clock=>save({...draft,clock}));
  const objectives=bindObjectives(q("[data-objectives]"),()=>draft,patch=>{
    save({...draft,...patch});
    if(Object.hasOwn(patch,"placeId")) {
      for(const element of root.querySelectorAll("[data-points]"))element.hidden=!usesTablePoints(draft);
      syncScore();
    }
  });
  function syncMode() {
    q(`[name="table-mode"][value="${draft.glory?"glory":"normal"}"]`).checked=true;
    for(const element of root.querySelectorAll("[data-points]"))element.hidden=!usesTablePoints(draft);
    objectives.paint();
    syncScore();
  }
  for(const radio of root.querySelectorAll('[name="table-mode"]'))radio.onchange=()=>{
    if(!radio.checked)return;
    save({...draft,glory:radio.value==="glory"});
    syncMode();
  };
  const syncScore = (except=null) => {
    const total=totalTableScores(draft), round=q("[data-round-number]"), rows=tableRoundRows(draft);
    round.textContent=draft.round;
    q('[data-round="-1"]').disabled=draft.round<=1;
    q('[data-round="1"]').disabled=draft.round>=MAX_ROUNDS;
    for(const side of SIDES){
      q(`[data-total="${side}"]`).textContent=total[side];
      for(const kind of ["vp","cp"]){
        const field=q(`[name="${kind}-${side}"]`);
        const val=kind==="vp"?rows[draft.round-1][side]:draft.cp[side];
        if(field!==except)field.value=val;
        q(`[data-counter="${kind}"][data-side="${side}"][data-delta="-1"]`).disabled=val===0;
        q(`[data-counter="${kind}"][data-side="${side}"][data-delta="1"]`).disabled=val>=MAX_COUNTER;
      }
    }
    const last=Math.max(draft.round, rows.reduce((n,r,i)=>r.a || r.b ? i+1 : n,1));
    q("[data-breakdown]").innerHTML=rows.slice(0,last).map(({a,b},i)=>`<li><span>Round ${i+1}</span> <strong>${a} – ${b}</strong></li>`).join("");
    q("[data-cp]").hidden=!draft.useCp;
  };
  const lookup = () => days.find(d=>d.id===draft.dayId);
  const syncDays = () => {
    const select=q('[name="day"]');
    select.innerHTML=`<option value="">${dayLoading?"Caricamento…":dayLoadFailed?"Giornate non disponibili":"Scegli una giornata"}</option>`
      +days.map(day=>`<option value="${esc(day.id)}">${esc(day.title)} · ${esc(dateLabel(day.starts_at))} · ${esc(day.venue)}</option>`).join("");
    if(draft.dayId && !lookup())select.add(new Option("Giornata collegata non disponibile",draft.dayId));
    select.value=draft.dayId ?? "";
  };
  const updateContext = (newDay,newHero,reloadHero=true) => {
    const heroChanged=newHero && newHero!==draft.heroId;
    save({...draft,dayId:newDay??draft.dayId,heroId:newHero??draft.heroId,glory:heroChanged?true:draft.glory,spent:heroChanged?[]:draft.spent});
    syncMode();
    syncDays();
    if(heroChanged && reloadHero) void loadHero();
  };
  const renderHero = () => {
    const box=q("[data-warscroll]");
    if(!draft.heroId){box.innerHTML='<p class="tt-hero-link"><a href="#my-heroes">Scegli un eroe da I miei eroi</a> per tenere il warscroll qui.</p>';return;}
    if(!hero){box.innerHTML='<div class="tt-box"><p>Warscroll non disponibile. Se sei offline, puoi continuare a tenere il punteggio.</p><a href="#my-heroes">I miei eroi</a></div>';return;}
    const entries=limitedAbilities(hero);
    box.innerHTML=`<section class="tt-box tt-abilities"><h2>Una volta per battaglia</h2>${entries.length?entries.map((item,i)=>`<label class="tt-check"><input type="checkbox" data-ability="${i}"${checked(draft.spent.includes(item.key))}> ${esc(item.name)}</label>`).join(""):"<p>Nessuna abilità con limite «Una volta per battaglia» indicata sul warscroll.</p>"}<details class="tt-warscroll"><summary>Apri warscroll · ${esc(hero.name)}</summary>${warscrollCard(hero)}</details></section>`;
    box.querySelectorAll("[data-ability]").forEach((input,i)=>input.onchange=()=>{
      const spent=new Set(draft.spent);
      if(input.checked)spent.add(entries[i].key); else spent.delete(entries[i].key);
      save({...draft,spent:[...spent]});
    });
  };
  async function loadHero(){
    const id=draft.heroId;
    hero=null;
    if(!id){renderHero();return;}
    q("[data-warscroll]").textContent="Caricamento warscroll…";
    let response;
    try{response=await supabase.from("custom_heroes").select(HERO_FIELDS).eq("id",id).eq("user_id",user.id).maybeSingle();}
    catch{response={error:true};}
    if(!panel.isConnected||draft.heroId!==id)return;
    hero=response.error?null:response.data;
    renderHero();
  }
  async function loadDays() {
    try {
      const both=await Promise.all([calendarPage(false,0,15),calendarPage(true,0,30)]);
      if(!panel.isConnected)return;
      dayLoadFailed=both.every(x=>x.error);
      const results=new Map(both.flatMap(x=>x.data??[]).filter(d=>UUID.test(d.id)).map(d=>[d.id,d]));
      // A direct game-day link may refer to a day outside the recent list.
      const wanted=[...new Set([draft.dayId,route.dayId].filter(id=>id&&!results.has(id)))];
      for(const id of wanted){
        const row=await supabase.from("game_days").select("id,title,starts_at,venue,cancelled").eq("id",id).maybeSingle();
        if(row.data && !row.data.cancelled)results.set(id,row.data);
      }
      days=[...results.values()];
    } catch { dayLoadFailed=true; }
    if(!panel.isConnected)return;
    dayLoading=false;
    syncDays();
  }
  const scoreChange=(kind,side,x,except=null)=>{
    let next;
    if(kind==="cp"){next={...draft,cp:{...draft.cp,[side]:int(x)}};}
    else {
      if(!usesTablePoints(draft))return;
      const rounds=tableRoundRows(draft).map((row,i)=>i===draft.round-1?{...row,[side]:int(x)}:row);
      next=draft.glory ? {...draft,campaignRounds:{...draft.campaignRounds,[draft.placeId]:rounds}} : {...draft,rounds};
    }
    save(next);
    syncScore(except);
  };
  root.querySelectorAll("[data-counter]").forEach(button=>button.onclick=()=>{
    const {counter:kind,side,delta}=button.dataset;
    const value=(kind==="cp"?draft.cp:tableRoundRows(draft)[draft.round-1])[side];
    scoreChange(kind,side,value+Number(delta));
  });
  for(const kind of ["vp","cp"])for(const side of SIDES){
    const input=q(`[name="${kind}-${side}"]`);
    input.oninput=()=>{if(input.value!=="")scoreChange(kind,side,input.valueAsNumber,input);};
    input.onchange=()=>scoreChange(kind,side,input.valueAsNumber);
  }
  root.querySelectorAll("[data-round]").forEach(button=>button.onclick=()=>{
    save({...draft,round:int(draft.round+Number(button.dataset.round),1,MAX_ROUNDS)});
    syncScore();
  });
  q('[name="useCp"]').onchange=e=>{save({...draft,useCp:e.currentTarget.checked});syncScore();};
  q('[name="day"]').onchange=e=>{save({...draft,dayId:e.currentTarget.value||null});q("[data-result]").textContent="Potrai rivedere il risultato prima di salvarlo.";};
  q("[data-finish]").onclick=()=>{
    const status=q("[data-result]"), day=lookup();
    if(!draft.dayId){status.textContent="Scegli una giornata per aprire il referto.";q('[name="day"]').focus();return;}
    if(!day){status.textContent=dayLoading?"Attendi il caricamento della giornata.":"La giornata non è disponibile. Controlla la connessione o scegline un’altra.";return;}
    if(Date.parse(day.starts_at)>Date.now()){status.textContent="Puoi registrare il risultato dopo l’inizio della giornata.";return;}
    save({...draft,clock:stopClock(draft.clock,Date.now())});
    location.hash=`report/${draft.dayId}/table`;
  };
  const canonicalize=()=>history.replaceState(null,"","#table");
  q("[data-use-request]").onclick=()=>{updateContext(route.dayId,route.heroId);requested=false;q("[data-switch]").hidden=true;canonicalize();};
  q("[data-ignore-request]").onclick=()=>{requested=false;q("[data-switch]").hidden=true;canonicalize();};
  q("[data-reset]").onclick=()=>{
    if(!window.confirm("Azzerare il punteggio, gli obiettivi, l’orologio e le abilità usate? La bozza attuale verrà sostituita."))return;
    save({...normalizeTableDraft(),dayId:draft.dayId,heroId:draft.heroId,glory:draft.glory,placeId:draft.placeId,useCp:draft.useCp});
    syncScore();objectives.reset();syncClock();q("[data-clock]").open=false;renderHero();
    q("[data-result]").textContent="Segnapunti azzerato.";
  };
  if(!requested && (route.dayId || route.heroId)){updateContext(route.dayId,route.heroId,false);canonicalize();}
  if(route.placeId){save({...draft,placeId:route.placeId,glory:true});canonicalize();}
  q("[data-switch]").hidden=!requested;
  syncMode();
  syncScore();
  await Promise.all([loadDays(),loadHero()]);
}
