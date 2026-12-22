import { fameRank } from "./hero-diary-data.js";
const root = "#my-heroes";
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const selectFields = "id,name,faction,army_id,source,army_points,destiny_points,stats,keywords,weapons,abilities";
const maxWeapons = 30;
const maxAbilities = 50;
const statsList = [["move","Move","6"],["save","Save","4+"],["control","Control","2"],["health","Health","7"],["ward","Ward","6+"]];
const weaponFields = [["range","Gittata"],["attacks","Attacchi"],["hit","Colpire"],["wound","Ferire"],["rend","Rend"],["damage","Danni"]];
const phases = ["Inizio round","Fase degli eroi","Movimento","Tiro","Carica","Combattimento","Fine turno","Reazione","Passiva","Altro"];
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const clean = (x, max) => String(x ?? "").trim().slice(0,max);
const tags = (x) => [...new Set(String(x ?? "").split(",").map(s => clean(s,60)).filter(Boolean))].slice(0,30);
const points = x => /^\d{1,4}$/.test(String(x ?? "").trim()) ? Number(x) : null;
const sensible = (key,x) => key === "move" && /^\d+(?:[.,]\d+)?$/.test(x) ? x + "″" : x;
const field = (label,name,value="",options="") => `<label class="mh-field">${label}<input name="${name}" value="${esc(value)}" ${options}></label>`;
const area = (label,name,value,max=1400,req="") => `<label class="mh-field">${label}<textarea name="${name}" rows="3" maxlength="${max}" ${req}>${esc(value)}</textarea></label>`;
const rowsOf = x => Array.isArray(x) ? x.filter(y => y && typeof y === "object") : [];
const labelsOf = x => Array.isArray(x) ? x.filter(y => typeof y === "string") : [];
const money = (x) => x == null ? "" : x;
const urlFor = (id, suffix="") => root + "/" + (UUID.test(id) ? id : "new") + suffix;

export function parseHeroRoute(route) {
  const match = /^my-heroes(?:\/(new|[\da-f-]+)(\/edit)?)?$/i.exec(route);
  if (!match) return null;
  if (!match[1]) return {mode:"list"};
  if (match[1] === "new") return match[2] ? null : {mode:"new"};
  if (!UUID.test(match[1])) return null;
  return {mode:match[2] ? "edit" : "view",id:match[1].toLowerCase()};
}

export function heroPayload(fields, weaponRows, abilityRows) {
  return {
    name:clean(fields.name,80), faction:clean(fields.faction,100),
    army_id:UUID.test(fields.army_id) ? fields.army_id : null,
    source:clean(fields.source,180), army_points:points(fields.army_points), destiny_points:points(fields.destiny_points),
    stats:Object.fromEntries(statsList.map(([key]) => [key,clean(fields[key],20)])),
    keywords:tags(fields.keywords),
    weapons:weaponRows.slice(0,maxWeapons).map(row => ({
      kind:row.kind === "ranged" ? "ranged" : "melee", name:clean(row.name,80),
      ...Object.fromEntries(weaponFields.map(([key])=>[key,clean(row[key],16)])),
      abilities:clean(row.abilities,160)
    })).filter(row=>row.name),
    abilities:abilityRows.slice(0,maxAbilities).map(row=>({
      name:clean(row.name,80), phase:phases.includes(row.phase) ? row.phase : "Altro",
      timing:clean(row.timing,100), usage:clean(row.usage,100),
      declare:clean(row.declare,1000), effect:clean(row.effect,1400), keywords:tags(row.keywords)
    })).filter(row=>row.name)
  };
}

export function warscrollCard(hero, armyName="") {
  const statCircle = statsList.slice(0,4).map(([key,label]) =>
    `<div><dt>${label}</dt><dd class="${String(hero.stats?.[key] || "").length > 7 ? "mh-stat-long" : ""}">${esc(sensible(key,hero.stats?.[key] || "—"))}</dd></div>`).join("");
  const weapons = ["melee","ranged"].map(kind => {
    const rows = rowsOf(hero.weapons).filter(w=>w.kind === kind);
    if (!rows.length) return "";
    return `<section class="mh-card-section"><h3>${kind === "melee" ? "Armi da mischia" : "Armi da tiro"}</h3>
      ${rows.map(w=>`<article class="mh-weapon"><h4>${esc(w.name)}</h4><dl class="mh-weapon-stats">${weaponFields.filter(([key])=>kind === "ranged" || key !== "range").map(([key,label])=>`<div><dt>${label}</dt><dd>${esc(w[key] || "—")}</dd></div>`).join("")}</dl>${w.abilities ? `<p class="mh-note">${esc(w.abilities)}</p>` : ""}</article>`).join("")}</section>`;
  }).join("");
  const abilities = phases.map(phase => {
    const rows = rowsOf(hero.abilities).filter(a=>a.phase === phase);
    if (!rows.length) return "";
    return `<section class="mh-phase"><h4>${phase}</h4>${rows.map(a=>`<details class="mh-ability"><summary><span>${esc(a.name)}${a.timing ? `<small>${esc(a.timing)}</small>` : ""}</span>${a.usage ? `<span class="mh-chip">${esc(a.usage)}</span>` : ""}</summary><div class="mh-ability-text">${a.declare ? `<p><strong>Dichiara</strong> ${esc(a.declare)}</p>` : ""}<p><strong>Effetto</strong> ${esc(a.effect || "—")}</p>${labelsOf(a.keywords).length ? `<p class="mh-note">${labelsOf(a.keywords).map(esc).join(" · ")}</p>` : ""}</div></details>`).join("")}</section>`;
  }).join("");
  return `<article class="mh-warscroll"><header class="mh-card-head"><div class="mh-edition">Warscroll · Path to Glory</div><h2>${esc(hero.name || "Il tuo eroe")}</h2><p>${esc([hero.faction,armyName].filter(Boolean).join(" · "))}</p></header>
    <div class="mh-core"><dl class="mh-stat-wheel" aria-label="Caratteristiche">${statCircle}</dl><div class="mh-points">
      ${hero.stats?.ward ? `<span class="mh-chip">Ward ${esc(hero.stats.ward)}</span>` : ""}
      ${hero.army_points != null ? `<span><b>${esc(hero.army_points)}</b> punti armata</span>` : ""}
      ${hero.destiny_points != null ? `<span><b>${esc(hero.destiny_points)}</b> Punti Fama (scheda)</span>` : ""}
    </div></div>
    ${labelsOf(hero.keywords).length ? `<ul class="mh-tags" aria-label="Parole chiave">${labelsOf(hero.keywords).map(k=>`<li>${esc(k)}</li>`).join("")}</ul>` : ""}
    ${weapons}<section class="mh-card-section"><h3>Abilità</h3>${abilities || '<p class="mh-note">Nessuna abilità aggiunta.</p>'}</section>
    <footer class="mh-card-foot">${hero.source ? `<span>Fonte: ${esc(hero.source)}</span>` : ""}<span>Scheda del giocatore · non verificata dal regolamento</span></footer>
  </article>`;
}

function weaponEditor(w={}) {
  return `<fieldset class="mh-row mh-weapon-edit"><legend>Arma</legend><div class="mh-form-grid">
    ${field("Nome arma","name",w.name,"maxlength=80 required")}<label class="mh-field">Tipo<select name="kind"><option value="melee">Mischia</option><option value="ranged"${w.kind==="ranged"?" selected":""}>Tiro</option></select></label>
    ${weaponFields.map(([key,label])=>field(label,key,w[key],"maxlength=16")).join("")}
    <div class="mh-span">${field("Abilità dell’arma","abilities",w.abilities,"maxlength=160")}</div></div><button class="text-link mh-remove" type="button" data-remove>Rimuovi arma</button></fieldset>`;
}
function abilityEditor(a={}) {
  return `<fieldset class="mh-row mh-ability-edit"><legend>Abilità</legend><div class="mh-form-grid">
    ${field("Nome abilità","name",a.name,"maxlength=80 required")}
    <label class="mh-field">Gruppo<select name="phase">${phases.map(p=>`<option${p===(a.phase||"Passiva")?" selected":""}>${p}</option>`).join("")}</select></label>
    ${field("Quando si usa","timing",a.timing,'maxlength=100 placeholder="Es. Qualsiasi fase di combattimento"')}
    ${field("Limite d’uso","usage",a.usage,'maxlength=100 placeholder="Es. Una volta per battaglia"')}
    <div class="mh-span">${area("Dichiara (se previsto)","declare",a.declare,1000)}${area("Effetto","effect",a.effect,1400,"required")}${field("Parole chiave (separate da virgole)","keywords",labelsOf(a.keywords).join(", "),"maxlength=600")}</div>
    </div><button class="text-link mh-remove" type="button" data-remove>Rimuovi abilità</button></fieldset>`;
}
const readScope = container => Object.fromEntries([...container.querySelectorAll("input[name],select[name],textarea[name]")].map(el=>[el.name,el.value]));
function editorPage(hero, armies, factions) {
  return `<div class="mh-builder"><form class="mh-form" id="mh-form">
    <fieldset class="mh-form-panel mh-basics"><legend>Identità</legend><div class="mh-form-grid">
    ${field("Nome dell’eroe","name",hero.name,"maxlength=80 required")}
    ${field("Fazione","faction",hero.faction,'maxlength=100 list="mh-factions" required')}<datalist id="mh-factions">${factions.map(f=>`<option value="${esc(f)}"></option>`).join("")}</datalist>
    <label class="mh-field">Armata collegata<select name="army_id"><option value="">Nessuna</option>${armies.map(a=>`<option value="${esc(a.id)}"${a.id===hero.army_id?" selected":""}>${esc(a.army_name)}</option>`).join("")}</select></label>
    ${field("Fonte del regolamento","source",hero.source,'maxlength=180 placeholder="Battletome, pagina o aggiornamento"')}
    ${field("Punti armata","army_points",money(hero.army_points),'type=number min=0 max=9999 step=1')}
    ${field("Punti Fama della scheda","destiny_points",money(hero.destiny_points),'type=number min=0 max=9999 step=1')}
    <div class="mh-span">${field("Parole chiave (separate da virgole)","keywords",labelsOf(hero.keywords).join(", "),"maxlength=600")}</div>
    </div></fieldset>
    <fieldset class="mh-form-panel mh-stat-fields"><legend>Caratteristiche</legend><div class="mh-form-grid mh-stat-grid">
    ${statsList.map(([key,label,placeholder])=>field(key==="ward"?"Ward (facoltativo)":label,key,hero.stats?.[key],`maxlength=20 placeholder="${placeholder}"${key==="ward"?"":" required"}`)).join("")}
    </div></fieldset>
    <fieldset class="mh-form-panel"><legend>Armi</legend><div data-rows="weapon">${rowsOf(hero.weapons).map(weaponEditor).join("")}</div><button type="button" class="button secondary" data-add="weapon">+ Aggiungi arma</button></fieldset>
    <fieldset class="mh-form-panel"><legend>Abilità</legend><div data-rows="ability">${rowsOf(hero.abilities).map(abilityEditor).join("")}</div><button type="button" class="button secondary" data-add="ability">+ Aggiungi abilità</button></fieldset>
    <div class="mh-actions"><button class="button" type="submit">Salva warscroll</button><a class="button secondary" href="${hero.id ? urlFor(hero.id) : root}">Annulla</a></div>
    <p class="mh-message" role="status"></p></form><aside class="mh-preview"><p class="mh-edition">Anteprima in tempo reale</p><div id="mh-preview"></div></aside></div>`;
}

export async function renderCustomHeroes({main,user,supabase,factions,route,profileRoute,requestLogin}) {
  const panel = document.createElement("section");
  panel.className = "mh-page";
  main.replaceChildren(panel);
  const title = {list:"I miei eroi", new:"Crea un eroe", edit:"Modifica warscroll", view:"Al tavolo"}[route.mode];
  panel.innerHTML = `<nav class="mh-nav" aria-label="Navigazione eroi"><a href="#glory">Path to Glory</a><a href="${profileRoute}">Profilo</a>${route.mode==="list"?"":`<a href="${root}">I miei eroi</a>`}</nav><h1>${title}</h1><div class="mh-content" aria-busy="true"><p>Caricamento…</p></div>`;
  const content = panel.querySelector(".mh-content");
  const ready = html => {content.innerHTML = html; content.setAttribute("aria-busy","false");};
  const retry = message => {
    ready(`<div class="mh-empty"><p role="alert">${esc(message)}</p><button class="button secondary" data-retry>Riprova</button></div>`);
    content.querySelector("[data-retry]").onclick = () => renderCustomHeroes({main,user,supabase,factions,route,profileRoute,requestLogin});
  };
  if (!user) {
    ready('<div class="mh-empty"><h2>Il tuo grimorio personale</h2><p>Accedi all’area soci per creare e consultare i tuoi warscroll privati.</p><a class="button" href="#account" data-hero-login>Accedi</a></div>');
    content.querySelector("[data-hero-login]").addEventListener("click",requestLogin);
    return;
  }
  if (route.mode==="list") {
    ready(`<div class="mh-intro"><p>Custodisci i tuoi warscroll e ritrova ogni abilità durante la partita.</p><a class="button" href="${root}/new">+ Crea eroe</a></div><div class="mh-list"><p>Caricamento…</p></div><button class="button secondary" type="button" data-more hidden>Carica altri</button>`);
    let offset=0;
    const list=content.querySelector(".mh-list"), more=content.querySelector("[data-more]");
    async function load() {
      more.disabled=true;
      const {data,error}=await supabase.from("custom_heroes").select("id,name,faction,stats").eq("user_id",user.id).order("created_at",{ascending:false}).order("id").range(offset,offset+23);
      if(!panel.isConnected)return;
      more.disabled=false;
      if(error) {if(!offset) retry("Non riesco a caricare i tuoi eroi."); else more.textContent="Riprova";return;}
      if(!offset)list.replaceChildren();
      list.insertAdjacentHTML("beforeend",data.map(h=>`<article class="mh-list-card"><div><p class="mh-edition">${esc(h.faction)}</p><h2><a href="${urlFor(h.id)}">${esc(h.name)}</a></h2></div><a class="button secondary" href="${urlFor(h.id)}">Apri warscroll</a></article>`).join(""));
      if(!offset && !data.length) list.innerHTML='<div class="mh-empty"><h2>La prima pagina è vuota.</h2><p>Crea un eroe e tieni il suo warscroll a portata di mano.</p></div>';
      offset+=data.length;more.hidden=data.length<24;more.textContent="Carica altri";
    }
    more.onclick=load;await load();return;
  }

  const [heroResult, armyResult] = await Promise.all([
    route.id ? supabase.from("custom_heroes").select(selectFields).eq("id",route.id).eq("user_id",user.id).maybeSingle() : {data:{}},
    supabase.from("member_armies").select("id,army_name,faction").eq("user_id",user.id).order("army_name")
  ]);
  if(!panel.isConnected)return;
  if(heroResult.error || armyResult.error){retry("Non riesco a caricare il warscroll. Controlla la connessione.");return;}
  if(!heroResult.data){ready(`<div class="mh-empty"><h2>Warscroll non disponibile</h2><p>È privato oppure non esiste più.</p><a class="button" href="${root}">Torna ai miei eroi</a></div>`);return;}
  const hero=heroResult.data, armies=armyResult.data || [];
  const findArmy = id => armies.find(a=>a.id===id);
  if(route.mode === "view") {
    ready(`<div class="mh-tabletop">${warscrollCard(hero,findArmy(hero.army_id)?.army_name)}<p class="mh-message" data-fame-balance role="status">Caricamento saldo Punti Fama…</p><div class="mh-actions"><a class="button" href="#table/hero/${esc(hero.id)}">Apri segnapunti</a><a class="button secondary" href="#hero-diary/${esc(hero.id)}">Punti Fama e diario</a><a class="button secondary" href="${urlFor(hero.id,"/edit")}">Modifica warscroll</a><button type="button" class="text-link" data-delete>Elimina eroe</button></div><p class="mh-message" role="status"></p></div>`);
    const fame=content.querySelector("[data-fame-balance]");
    supabase.from("match_fame_totals").select("earned,spent").eq("user_id",user.id).eq("character_key","hero:"+hero.id).maybeSingle().then(({data,error})=>{
      if(!fame.isConnected)return;
      fame.textContent=error?"Saldo Punti Fama non disponibile.":`${fameRank(data?.earned).label} · Punti Fama disponibili: ${Number(data?.earned??0)-Number(data?.spent??0)} · ${fameRank(data?.earned).next===null?"Rango massimo":fameRank(data?.earned).remaining+" PF al prossimo rango"}`;
    },()=>{if(fame.isConnected)fame.textContent="Saldo Punti Fama non disponibile.";});
    const button=content.querySelector("[data-delete]");
    button.onclick=async()=>{
      if(!window.confirm("Eliminare questo eroe, il suo warscroll e gli appunti del suo diario?"))return;
      button.disabled=true;
      const {data,error}=await supabase.from("custom_heroes").delete().eq("id",hero.id).eq("user_id",user.id).select("id").maybeSingle();
      if(!panel.isConnected)return;
      if(error || !data){button.disabled=false;content.querySelector(".mh-message").textContent="Non sono riuscito a eliminare l’eroe.";return;}
      location.hash=root;
    };
    return;
  }
  ready(editorPage(hero,armies,factions));
  const form=content.querySelector("#mh-form"), status=form.querySelector(".mh-message");
  const read = () => heroPayload({...readScope(form.querySelector(".mh-basics")),...readScope(form.querySelector(".mh-stat-fields"))},
    [...form.querySelectorAll(".mh-weapon-edit")].map(readScope),[...form.querySelectorAll(".mh-ability-edit")].map(readScope));
  let frame=0;
  const redraw=()=>{ cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
    if(!panel.isConnected)return;
    const draft=read(), preview=content.querySelector("#mh-preview");
    const open=[...preview.querySelectorAll("details")].map(n=>n.open);
    preview.innerHTML=warscrollCard(draft,findArmy(draft.army_id)?.army_name);
    preview.querySelectorAll("details").forEach((el,i)=>{el.open=Boolean(open[i]);});
  }); };
  form.addEventListener("input",redraw);
  form.addEventListener("change",e=>{
    if(e.target.name==="army_id" && !form.elements.faction.value.trim()) form.elements.faction.value=findArmy(e.target.value)?.faction || "";
    redraw();
  });
  form.addEventListener("click",e=>{
    const add=e.target.closest("[data-add]"), remove=e.target.closest("[data-remove]");
    if(add){
      const what=add.dataset.add,list=form.querySelector(`[data-rows="${what}"]`);
      if(list.children.length >= (what==="weapon"?maxWeapons:maxAbilities)){status.textContent="Hai raggiunto il numero massimo di righe.";return;}
      list.insertAdjacentHTML("beforeend",what==="weapon"?weaponEditor():abilityEditor());
      list.lastElementChild.querySelector("input").focus();
    }
    if(remove){const row=remove.closest(".mh-row");const slot=row.parentElement.dataset.rows;row.remove();form.querySelector(`[data-add="${slot}"]`).focus();}
    if(add||remove)redraw();
  });
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const draft=read(), active=e.submitter || form.querySelector('[type="submit"]');
    if(!draft.name || !draft.faction || statsList.slice(0,4).some(([k])=>!draft.stats[k]) ||
      [...form.querySelectorAll(".mh-row [required]")].some(input=>!input.value.trim())){
      status.textContent="Compila tutti i campi obbligatori, senza lasciare solo spazi.";return;
    }
    active.disabled=true;status.textContent="Salvataggio…";
    const query=hero.id ? supabase.from("custom_heroes").update(draft).eq("id",hero.id).eq("user_id",user.id)
      : supabase.from("custom_heroes").insert({...draft,user_id:user.id});
    const {data,error}=await query.select("id").single();
    if(!panel.isConnected)return;
    active.disabled=false;
    if(error || !data){status.textContent="Salvataggio non riuscito. I campi sono ancora qui: controlla la connessione e riprova.";return;}
    location.hash=urlFor(data.id);
  });
  redraw();
}
