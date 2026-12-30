import { usesTablePoints } from "./blighted-objectives.js";
import "./overrides.css";
import "./app.css";
import { homeDiceMarkup, bindHomeDice } from "./home-dice.js";
import "./home-dice.css";
import "./web-home.css";
import { isApp, syncAppShell, appDisplay } from "./pwa.js";
import { supabase, passwordRecoveryLanding } from "./supabase.js";
import { passwordRecoveryRedirect } from "./recovery-route.js";
import { inspectSession, needsSessionCheck } from "./session-reconnect.js";
import { gloryLocations, gloryState } from "./glory-path.js";
import { parseHeroRoute, renderCustomHeroes } from "./custom-heroes.js";
import "./custom-heroes.css";
import { parseTableRoute, renderTabletopMatch, tableReportDraft, totalTableScores, clearReportedTableDraft } from "./tabletop-match.js";
import "./tabletop-match.css";
import { hasObjectiveResult, objectivesForReport, parseGloryPlaceRoute } from "./tabletop-objectives.js";
import { chronicleMessage, readChronicle, chronicleReportFields, bindChronicleReport, reportChroniclePayload, mountChronicleFeed, mountChronicleInbox } from "./campaign-chronicle.js";
import "./campaign-chronicle.css";
import { parseBattlePhotoRoute, renderBattlePhoto } from "./battle-photo.js";
import "./battle-photo.css";
import { parseHeroDiaryRoute, renderHeroDiary } from "./hero-diary.js";

const armies = ["Cities of Sigmar", "Daughters of Khaine", "Idoneth Deepkin", "Kharadron Overlords", "Khazalite Holds", "Lumineth Realm-lords", "Seraphon", "Stormcast Eternals", "Sylvaneth", "Blades of Khorne", "Disciples of Tzeentch", "Hedonites of Slaanesh", "Helsmiths of Hashut", "Maggotkin of Nurgle", "Skaven", "Slaves to Darkness", "Flesh-eater Courts", "Nighthaunt", "Ossiarch Bonereapers", "Soulblight Gravelords", "Gloomspite Gitz", "Ironjawz", "Kruleboyz", "Ogor Mawtribes", "Sons of Behemat"];
let currentUser = null;
let authReady = false;
let authCheckFailed = false;
let authCheckPending = false;
let authRetryTimer;
let authEventVersion = 0;
let recoveryMemberId = null;
let currentStaff = null;
let staffSessionVersion = 0;
let staffAccessError = null;
let appReturnRoute = "profile";
let matchReturnRoute = "";
let appRenderToken = 0;

const profiles = [
  {
    name: "Profeta del Ratto Cornuto",
    faction: "Skaven",
    title: "La precisione è una questione di sopravvivenza.",
    text: "Un piano audace, una scarica di energia warp e una ritirata strategica: il clan trova sempre un modo per sorprendere il nemico.",
    stats: ["6″", "14", "4+", "5"], type: "skaven", icon: "bow",
    image: "/heroes/skaven-artigliere.webp",
    imageAlt: "Eroe rattoide Skaven in armatura di rame con arma arcana",
  },
  {
    name: "Gran Ammiraglio degli Aetheri",
    faction: "Kharadron",
    title: "La rotta giusta vale più di una cannonata.",
    text: "Leggi i venti, coordini la flotta e trasformi ogni manovra in un vantaggio. Il codice è chiaro; il profitto, ancora di più.",
    stats: ["4″", "7", "3+", "2"], type: "kharadron", icon: "route",
    image: "/heroes/kharadron-comandante.webp",
    imageAlt: "Ammiraglio duardin Kharadron con armatura d'ottone e zaino aetherico",
  },
  {
    name: "Antico Sangue di Azyr",
    faction: "Seraphon",
    title: "Il Grande Disegno passa dalla mischia.",
    text: "Avanzi con calma, scegli il momento della carica e colpisci con la forza di un guerriero cresciuto per difendere i reami.",
    stats: ["5″", "7", "4+", "2"], type: "seraphon", icon: "sword",
    image: "/heroes/seraphon-campione.webp",
    imageAlt: "Guerriero saurio Seraphon con armatura dorata e lancia",
  },
  {
    name: "Custode delle Radici Antiche",
    faction: "Sylvaneth",
    title: "Le radici non arretrano.",
    text: "Proteggi il bosco, resisti alla carica e fai sentire la forza della foresta. Ogni avversario che avanza entra nel tuo territorio.",
    stats: ["5″", "13", "3+", "5"], type: "sylvaneth", icon: "shield",
    image: "/heroes/sylvaneth-custode.webp",
    imageAlt: "Custode Sylvaneth formato da corteccia, radici e foglie",
  },
];

const paths = {
  banner: "M5 21V3m0 1c5-4 9 4 15 0l-2 5 2 4c-6 4-10-4-15 0",
  shield: "M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Z",
  sword: "m5 20 4-4m-4-3 6 6M9 15 19 5l1-3-3 1L7 13",
  bow: "M5 3q20 9 0 18L5 3m0 9h16m-4-4 4 4-4 4",
  route: "M5 19V8a4 4 0 0 1 8 0v8a3 3 0 0 0 6 0V4m-3 3 3-3 3 3",
  map: "m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16",
  user: "M20 21v-2a7 7 0 0 0-14 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  plus: "M12 4v16M4 12h16",
  pin: "M12 22s8-8 8-13A8 8 0 0 0 4 9c0 5 8 13 8 13Z M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  calendar: "M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Zm2 10h3v3H7z",
};

function icon(name, className = "") {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.arrow}" /></svg>`;
}

const resultFields = "id,event_id,player_a,player_b,army_a,army_b,points_a,points_b,winner,is_path_to_glory,game_number,day:game_days(title,venue,starts_at),a:profiles!match_results_player_a_fkey(display_name),b:profiles!match_results_player_b_fkey(display_name)";
const pageSize = 30;
const dateLabel = value => new Date(value).toLocaleString("it-IT",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Rome"});
const calendarLinks = `<nav class="calendar-links" aria-label="Giornate e risultati"><a href="#archive">Archivio giornate</a><a href="#my-games">Le mie partite</a></nav>`;

function calendarPage(archived,offset=0,size=pageSize){
  return supabase.rpc("club_calendar",{archived}).select("id,title,army,venue,starts_at,description")
    .order("starts_at",{ascending:!archived}).order("id").range(offset,offset+size-1);
}

function reportLink(event){
  const tabletop = `<a class="text-link" href="#table/day/${escapeHtml(event.id)}">Al tavolo</a>`;
  const report = currentUser && Date.parse(event.starts_at)<=Date.now()
    ? `<a class="text-link" href="#report/${escapeHtml(event.id)}">Registra partita</a>` : "";
  return `<div class="tt-event-links">${tabletop}${report}</div>`;
}

function campaignExtras(match,withPhoto=true){
  if(!match?.is_path_to_glory)return "";
  const id=escapeHtml(match.id);
  return `<div class="cc-actions cc-match-links">
    ${withPhoto ? `<a class="text-link" href="#battle-photo/${id}">Foto della battaglia</a>` : ""}
    <a class="text-link" href="#hero-diary/match/${id}">Punti Fama e diario</a>
  </div>`;
}

async function matchPage(route){
  const panel=document.createElement("section");
  panel.className="match-page";
  main.replaceChildren(panel);
  const title=route==="archive"?"Archivio giornate":route==="my-games"?"Le mie partite":"Risultato della partita";
  panel.innerHTML=`<a class="text-link" href="#games">← Giornate di gioco</a><h1>${title}</h1><div class="match-content" aria-live="polite">Caricamento…</div>`;
  const content=panel.querySelector(".match-content");
  if(route==="archive" || route==="my-games"){
    if(route==="my-games" && !currentUser){matchReturnRoute=route;content.innerHTML='<a class="button" href="#account">Accedi alle tue partite</a>';return;}
    let offset=0;
    content.textContent="";
    if(route==="my-games"){
      const inbox=document.createElement("section");
      inbox.className="cc-inbox";
      content.append(inbox);
      const memberId=currentUser.id;
      supabase.from("profiles").select("approved").eq("id",memberId).maybeSingle().then(({data,error})=>{
        if(!inbox.isConnected || currentUser?.id!==memberId)return;
        if(!error && data?.approved)void mountChronicleInbox(inbox,supabase,memberId);
        else inbox.remove();
      });
    }
    const list=document.createElement("div");
    const more=document.createElement("button");
    more.className="button secondary";
    more.textContent="Carica altre";
    content.append(list,more);
    async function load(){
      more.disabled=true;
      const response=route==="archive"?await calendarPage(true,offset):
        await supabase.from("match_results").select(resultFields).order("created_at",{ascending:false}).order("id").range(offset,offset+pageSize-1);
      if(!panel.isConnected)return;
      more.disabled=false;
      if(response.error){more.textContent="Riprova";return;}
      const rows=response.data;
      more.textContent="Carica altre";
      more.hidden=rows.length<pageSize;
      if(!offset && !rows.length)list.textContent=route==="archive"?"Non ci sono ancora giornate archiviate.":"Non hai ancora registrato partite.";
      for(const row of rows){
        if(route==="archive"){
          list.insertAdjacentHTML("beforeend",`<article><time>${escapeHtml(dateLabel(row.starts_at))}</time><h2>${escapeHtml(row.title)}</h2><p>${escapeHtml(row.venue)}</p>${reportLink(row)}</article>`);
        }else{
          const a=row.a?.display_name||"Socio MGM", b=row.b?.display_name||"Socio MGM";
          const outcome=row.winner===null?"Pareggio":`Vince ${row.winner===row.player_a?a:b}`;
          list.insertAdjacentHTML("beforeend",`<article><time>${escapeHtml(dateLabel(row.day.starts_at))} · ${escapeHtml(row.day.venue)}</time><h2>${escapeHtml(outcome)}</h2><p>${escapeHtml(a)} · ${escapeHtml(row.army_a)}${hasObjectiveResult(row)?"":` · <strong>${row.points_a} punti</strong>`}<br>${escapeHtml(b)} · ${escapeHtml(row.army_b)}${hasObjectiveResult(row)?"":` · <strong>${row.points_b} punti</strong>`}</p><a class="text-link" href="#edit-match/${row.id}">Modifica risultato</a>${campaignExtras(row)}</article>`);
        }
      }
      offset+=rows.length;
    }
    more.onclick=load;await load();return;
  }
  if(!currentUser){matchReturnRoute=route;content.innerHTML='<a class="button" href="#account">Accedi per registrare il risultato</a>';return;}
  const [action,id,from]=route.split("/");
  if(!/^[a-f0-9-]{36}$/i.test(id)){content.textContent="Partita non trovata.";return;}
  const editing=action==="edit-match";
  const memberId=currentUser.id;
  const tableDraft=action==="report" && from==="table" ? tableReportDraft(memberId,id) : null;
  const tableScores=tableDraft && usesTablePoints(tableDraft) ? totalTableScores(tableDraft) : null;
  const response=editing?await supabase.from("match_results").select(resultFields).eq("id",id).single():
    await supabase.from("game_days").select("title,starts_at,venue,cancelled").eq("id",id).single();
  if(!panel.isConnected)return;
  if(response.error){content.textContent="Partita non disponibile.";return;}
  const match=editing?response.data:null,day=editing?match.day:response.data;
  const noPoints = (tableDraft?.glory===true && !usesTablePoints(tableDraft)) || hasObjectiveResult(match);
  if(!editing && (day.cancelled || Date.parse(day.starts_at)>Date.now())){content.textContent="Puoi registrare un risultato dopo l’inizio della giornata.";return;}
  const [members,saved,profile,chronicleRead]=await Promise.all([
    editing?{data:[]}:supabase.from("profiles").select("id,display_name").eq("approved",true).neq("id",memberId).order("display_name"),
    supabase.from("member_armies").select("army_name,faction").eq("user_id",memberId),
    supabase.from("profiles").select("approved").eq("id",memberId).maybeSingle(),
    editing ? readChronicle(supabase,id) : {data:null}
  ]);
  if(!panel.isConnected)return;
  if(members.error){content.textContent="Elenco dei soci non disponibile.";return;}
  if(!editing && !members.data.length){content.textContent="Per registrare una partita serve un altro socio approvato.";return;}
  const entry=chronicleRead.data??null;
  const canChronicle=!profile.error && profile.data?.approved===true && !chronicleRead.error;
  const options=[...new Set([...(saved.data||[]).map(a=>`${a.army_name} · ${a.faction}`),...armies])];
  const a=match?.a?.display_name||"Tu", b=match?.b?.display_name||"Avversario";
  function side(key,label,army="",points=""){
    return `<fieldset><legend>${escapeHtml(label)}</legend><label>Armata usata<input name="army_${key}" list="army-options" maxlength="180" value="${escapeHtml(army)}" required></label><label data-report-points>Punti<input type="number" min="0" max="2147483647" step="1" name="points_${key}" value="${points}" required></label></fieldset>`;
  }
  content.innerHTML=`<p>${escapeHtml(day.title)} · ${escapeHtml(dateLabel(day.starts_at))} · ${escapeHtml(day.venue)}</p>
  ${tableDraft ? `<div class="tt-report-note"><p>${tableDraft.glory?"Scegli l’esito secondo il piano di battaglia. Le spunte sono un promemoria e non vengono pubblicate.":"Punteggio riportato da Al tavolo. Rivedi il risultato prima di salvarlo."} <a href="#table">Torna ad Al tavolo</a></p>${tableDraft.glory?objectivesForReport(tableDraft):""}</div>` : ""}
  <form class="match-form">
  ${editing?"":`<label>Avversario<select name="opponent" required><option value="">Scegli un socio</option>${members.data.map(p=>`<option value="${p.id}">${escapeHtml(p.display_name)}</option>`).join("")}</select></label><label>Partita tra voi in questa giornata<input name="round" type="number" min="1" max="2147483647" value="1" required></label>`}
  <datalist id="army-options">${options.map(v=>`<option value="${escapeHtml(v)}"></option>`).join("")}</datalist>
  ${side("a",a,match?.army_a,match?.points_a ?? tableScores?.a)}${side("b",b,match?.army_b,match?.points_b ?? tableScores?.b)}
  <label>Esito<select name="outcome" required><option value="" disabled>Scegli l’esito</option><option value="score" selected>Calcola dai punti</option><option value="a">Vince ${escapeHtml(a)}</option><option value="b">Vince ${escapeHtml(b)}</option><option value="draw">Pareggio</option></select></label>
  <label class="check"><input type="checkbox" name="is_path_to_glory" ${(match?.is_path_to_glory ?? tableDraft?.glory) ? "checked" : ""}> Partita Path to Glory — una vittoria apre la scelta di un luogo sulla mappa</label>
  <label class="check" data-objective-method hidden><input type="checkbox" name="objective_result" ${noPoints || (!editing && !tableDraft) ? "checked" : ""}> Referto per obiettivi (senza punti)</label>
  ${canChronicle ? chronicleReportFields(entry) : ""}
  <div class="cc-actions">
    <button class="button" type="submit" value="save">Salva risultato</button><button class="button secondary" type="submit" value="fame" data-save-fame hidden>Salva e registra Punti Fama</button>
    ${canChronicle ? '<button class="button secondary cc-photo-submit" type="submit" value="photo" data-save-photo hidden>Salva e aggiungi foto</button>' : ""}
  </div><p data-report-status role="status"></p></form>
  ${campaignExtras(match,Boolean(entry))}`;
  const form=content.querySelector("form");
  if(tableDraft?.glory && tableDraft.placeId && form.elements.chronicle_location)form.elements.chronicle_location.value=tableDraft.placeId;
  bindChronicleReport(form,entry);
  const usesObjectives=()=>form.elements.is_path_to_glory.checked && form.elements.objective_result.checked;
  function syncReportMethod(){
    const objectives=usesObjectives(), glory=form.elements.is_path_to_glory.checked, outcome=form.elements.outcome;
    form.querySelector("[data-objective-method]").hidden=!glory;
    const fame=form.querySelector("[data-save-fame]");fame.hidden=!glory;fame.disabled=!glory;
    for(const field of form.querySelectorAll("[data-report-points]")){
      field.hidden=objectives;
      field.querySelector("input").disabled=objectives;
    }
    const option=outcome.querySelector('[value="score"]');
    option.disabled=glory;
    option.hidden=glory;
    if(glory && outcome.value==="score")outcome.value="";
    if(!glory && !outcome.value)outcome.value="score";
  }
  form.elements.is_path_to_glory.addEventListener("change",syncReportMethod);
  form.elements.objective_result.addEventListener("change",syncReportMethod);
  syncReportMethod();
  const photoSubmit=form.querySelector("[data-save-photo]");
  if(photoSubmit){
    const showPhoto=()=>{
      photoSubmit.hidden=!form.elements.is_path_to_glory.checked || !form.elements.chronicle_location.value;
      photoSubmit.disabled=photoSubmit.hidden;
    };
    form.elements.is_path_to_glory.addEventListener("change",showPhoto);
    form.elements.chronicle_location.addEventListener("change",showPhoto);
    showPhoto();
  }
  if(match)form.elements.outcome.value=match.winner===null?"draw":match.winner===match.player_a?"a":"b";
  form.onsubmit=async event=>{
    event.preventDefault();
    const fields=form.elements,status=form.querySelector("[data-report-status]"),button=form.querySelector('button[value="save"]');
    if(button.disabled || currentUser?.id!==memberId)return;
    const wantsPhoto=event.submitter?.value==="photo";
    const wantsFame=event.submitter?.value==="fame" && fields.is_path_to_glory.checked;
    const fameSubmit=form.querySelector("[data-save-fame]");
    const first=match?.player_a||memberId,second=match?.player_b||fields.opponent.value;
    const objectives=usesObjectives();
    const pa=objectives?null:fields.points_a.valueAsNumber,pb=objectives?null:fields.points_b.valueAsNumber;
    if(fields.is_path_to_glory.checked && !["a","b","draw"].includes(fields.outcome.value)){status.textContent="Scegli l’esito del piano di battaglia.";return;}
    const outcome=fields.outcome.value==="score"?(pa===pb?"draw":pa>pb?"a":"b"):fields.outcome.value;
    const score={army_a:fields.army_a.value.trim(),army_b:fields.army_b.value.trim(),points_a:pa,points_b:pb,winner:outcome==="draw"?null:outcome==="a"?first:second,is_path_to_glory:fields.is_path_to_glory.checked};
    if(!score.army_a || !score.army_b){status.textContent="Inserisci entrambe le armate.";return;}
    const chronicle = reportChroniclePayload(form,entry);
    if(wantsPhoto && !chronicle?.p_location_id){status.textContent="Scegli il luogo della battaglia prima di aggiungere una foto.";return;}
    button.disabled=true;
    if(photoSubmit)photoSubmit.disabled=true;
    if(fameSubmit)fameSubmit.disabled=true;
    const table=supabase.from("match_results");
    const result=chronicle ? await supabase.rpc("save_chronicle_match",{
      p_match_id:editing?id:null,p_event_id:editing?null:id,p_opponent:editing?null:second,
      p_game_number:editing?null:fields.round.valueAsNumber,p_army_a:score.army_a,p_army_b:score.army_b,
      p_points_a:pa,p_points_b:pb,p_winner:score.winner,p_glory:score.is_path_to_glory,...chronicle
    }) : editing?await table.update(score).eq("id",id).select("id").single():
      await table.insert({...score,event_id:id,player_a:first,player_b:second,game_number:fields.round.valueAsNumber}).select("id").single();
    if(!result.error && tableDraft) clearReportedTableDraft(memberId,tableDraft);
    if(!panel.isConnected)return;
    button.disabled=false;
    if(photoSubmit)photoSubmit.disabled=photoSubmit.hidden;
    if(fameSubmit)fameSubmit.disabled=fameSubmit.hidden;
    if(result.error){status.textContent=result.error.code==="23505"?"Partita già registrata. Apri Le mie partite per correggerla, oppure usa il numero successivo per una rivincita.":chronicle ? chronicleMessage(result.error) : "Salvataggio non riuscito. Verifica l’accesso e riprova.";return;}
    if(wantsFame){const savedId=typeof result.data==="string"?result.data:result.data?.id;if(savedId){location.hash="hero-diary/match/"+savedId;return;}}
    if(wantsPhoto && typeof result.data==="string"){location.hash="battle-photo/"+result.data;return;}
    if(chronicle?.p_location_id)notify("Referto salvato. Controlla lo stato della cronaca in Le mie partite.");
    location.hash=score.is_path_to_glory && score.winner===memberId ? "glory" : "my-games";
  };
}


const footer = document.querySelector("footer");
const main = document.querySelector("#main");
const noticeEl = document.querySelector("#notice");
let activeProfile = 0;
let noticeTimer;
let renderedView = "";

function notify(message) {
  clearTimeout(noticeTimer);
  noticeEl.textContent = message;
  noticeEl.hidden = false;
  noticeTimer = setTimeout(() => { noticeEl.hidden = true; }, 5200);
}

function hasAdminAccess(staff = currentStaff) {
  return Boolean(staff && (staff.role === "admin" || staff.manage_requests || staff.manage_events || staff.manage_members));
}

function canManage(staff, capability) {
  return Boolean(staff && (staff.role === "admin" || staff[`manage_${capability}`]));
}

async function loadCurrentStaff() {
  if (!currentUser) { currentStaff = null; staffAccessError = null; return null; }
  const memberId = currentUser.id;
  const version = staffSessionVersion;
  const { data, error } = await supabase.from("staff").select("role,manage_requests,manage_events,manage_members").eq("user_id", memberId).maybeSingle();
  if (version !== staffSessionVersion || currentUser?.id !== memberId) return null;
  staffAccessError = error;
  currentStaff = error ? null : data;
  return currentStaff;
}

function profilePanel() {
  const item = profiles[activeProfile];
  const statNames = ["MOVIMENTO", "SALUTE", "SAVE", "CONTROLLO"];
  const values = item.stats.map((value, index) => `<div><small>${statNames[index]}</small><strong>${value}</strong></div>`).join("");
  const sources = `<details class="profile-sources"><summary>Note sui profili MGM</summary><p>I valori illustrativi si ispirano alle schede ufficiali delle fazioni: <a href="https://assets.warhammer-community.com/eng_01-07_warhammer_age_of_sigmar_scourge_of_aqshy_skaven-yqenj0wpkj-1jcls73b9d.pdf" target="_blank" rel="noopener noreferrer">Skaven</a> · <a href="https://assets.warhammer-community.com/eng_jun25_aos_factionpack_kharadron_overlords-v6ktvjrusu-1ejam9mydq.pdf" target="_blank" rel="noopener noreferrer">Kharadron</a> · <a href="https://assets.warhammer-community.com/ageofsigmar_factionpacks_seraphon_eng_0426_23-lblbppxtmu.pdf" target="_blank" rel="noopener noreferrer">Seraphon</a> · <a href="https://assets.warhammer-community.com/ageofsigmar_factionpacks_sylvaneth_eng_0426_23.10.24.pdf" target="_blank" rel="noopener noreferrer">Sylvaneth</a>.</p></details>`;
  return `<div class="hero-emblem ${item.type}" aria-label="Illustrazione del profilo ${item.name}">
      <div class="emblem-orbit"></div>
      <div class="hero-art"><img src="${item.image}" alt="${item.imageAlt}" loading="eager" decoding="async" /></div>
      <div class="hero-count" aria-live="polite">${String(activeProfile + 1).padStart(2, "0")} / 04</div>
    </div>
    <div class="hero-description">
      <p class="eyebrow">${item.faction}</p>
      <h3>${item.title}</h3>
      <p>${item.text}</p>
      <div class="stats" aria-label="Valori illustrativi del profilo">${values}</div>
      <div class="hero-actions">
      <a class="button" href="#contact" data-try-profile="${["Tiratore","Stratega","Campione","Guardiano"][activeProfile]}">Prova questo stile ${icon("arrow")}</a>
        <button class="icon-button" id="prev-hero" type="button" aria-label="Stile precedente" title="Stile precedente">←</button>
        <button class="icon-button" id="next-hero" type="button" aria-label="Stile successivo" title="Stile successivo">→</button>
      </div>
      ${sources}
    </div>`;
}

function homeTemplate() {
  return `<section class="intro" id="home">
      <div class="intro-copy">
        <h1>Il tuo posto<br />è <em>al tavolo.</em></h1>
        <p>Gioca ad Age of Sigmar a Faenza. Alla tua prima partita ti spieghiamo come muovere le miniature e lanciare i dadi.</p>
        <a class="button" href="#heroes">Trova il tuo stile ${icon("arrow")}</a>
        <a class="text-link" href="#games">Giornate di gioco</a>
      </div>
      <div class="table-scene map-scene">
        <figure class="realm-map">
          <img src="/mgm-realm-map.webp" alt="Mappa fantasy del reame di gioco MGM: città murata, due sedi, fiumi, rovine e zone di schieramento" fetchpriority="high" />
        </figure>
      </div>
    </section>
    <section id="heroes" class="hero-section">
      <div class="section-top"><h2>Che giocatore sei?</h2><p>Scegli una fazione per scoprire il suo stile.</p></div>
      <div class="hero-tabs" role="tablist" aria-label="Fazioni dei quattro eroi">${profiles.map((item, index) => `<button role="tab" id="tab-${index}" aria-controls="hero-detail" aria-selected="${index === activeProfile}" tabindex="${index === activeProfile ? "0" : "-1"}" data-hero="${index}">${icon(item.icon)}${item.faction}</button>`).join("")}</div>
      <div id="hero-detail" role="tabpanel" aria-labelledby="tab-${activeProfile}">${profilePanel()}</div>
    </section>
    <section id="contact" class="contact">
      <div><h2>Organizza la tua<br /><em>prima partita.</em></h2><p>Scegli la sede che preferisci. Ti scriveremo per concordare giorno e luogo.</p><a href="mailto:info@mgmfaenza.com">info@mgmfaenza.com</a></div>
      <form id="request-form">
        <div class="form-row"><label>Il tuo nome<input name="name" required minlength="2" maxlength="80" autocomplete="name" /></label><label>Email<input name="email" type="email" required maxlength="254" autocomplete="email" /></label></div>
      <div class="form-row"><label>Vorrei<select name="kind"><option value="trial">Provare una partita</option><option value="membership">Richiedere l’iscrizione al club</option></select></label><label>Il tuo stile<select name="hero" id="contact-hero">${profiles.map((item, index) => `<option value="${["Tiratore","Stratega","Campione","Guardiano"][index]}">${item.name}</option>`).join("")}<option value="Da scegliere">Da scegliere</option></select></label></div>
        <label>Sede preferita<select name="venue" id="contact-venue"><option>Nessuna preferenza</option><option>Cappuccini</option><option>Franchi</option></select></label>
        <label>Un messaggio (facoltativo)<textarea name="message" rows="3" maxlength="2000" placeholder="Hai già giocato? Hai qualche domanda?"></textarea></label>
        <label class="check"><input name="privacy_consent" type="checkbox" value="yes" required /> Ho letto le <a href="#privacy">informazioni sui dati</a> e acconsento a essere ricontattato per questa richiesta.</label>
        <button class="button" type="submit">Invia la richiesta ${icon("arrow")}</button>
        <p class="request-result" id="request-result" role="status"></p>
      </form>
    </section>
    <section id="games">
      <div class="section-top"><div><h2>Giornate di gioco</h2></div><button class="button secondary" id="create-event" type="button">${icon("plus")} Crea una giornata</button></div>
      ${calendarLinks}
      <div id="events-list" aria-live="polite"><div class="empty-events">${icon("calendar")}<p>Caricamento delle giornate…</p></div></div>
      <div id="event-editor"></div>
    </section>
    <section class="web-armies">${homeArmyPanel()}</section>
    <section class="glory-teaser" aria-labelledby="glory-teaser-title">
      <img src="/decorations/ancient-waystone.png" alt="" loading="lazy" decoding="async" />
      <div><p class="eyebrow">Campagna narrativa</p><h2 id="glory-teaser-title">Path to Glory</h2><p>La storia della tua armata prende forma una partita alla volta. Scegli le tue miniature, gioca al club e ritrova i risultati nel tuo diario.</p><a class="button" href="#glory">Apri il percorso ${icon("arrow")}</a></div>
    </section>
    <section id="club" class="club">
      <div><h2>Le nostre sedi a Faenza</h2><p>Dal 1983, MGM è un punto d’incontro a Faenza per chi ama giocare insieme. Oggi condividiamo soprattutto Age of Sigmar, tra partite al club e qualche avventura nei tornei.</p></div>
      <div class="venues">
        <article>${icon("pin")}<h3>Cappuccini</h3><a class="text-link" href="#contact" data-venue="Cappuccini">Organizza la prima visita ${icon("arrow")}</a></article>
        <article>${icon("pin")}<h3>Franchi</h3><a class="text-link" href="#contact" data-venue="Franchi">Organizza la prima visita ${icon("arrow")}</a></article>
      </div>
    </section>`;
}

let armyDraft = null;

function armyForm() {
  const draft = armyDraft || { name: "", faction: armies[0] };
  return `<form class="army-builder"><label>Fazione<select name="faction">${armies.map(army => `<option ${army === draft.faction ? "selected" : ""}>${escapeHtml(army)}</option>`).join("")}</select></label>
    <label>Nome dell’armata<input name="army_name" required maxlength="80" value="${escapeHtml(draft.name)}" /></label>
    <button class="button" type="submit">${icon("banner")} Salva armata</button>
    <p role="status" class="army-status"></p></form>`;
}

function homeArmyPanel() {
  return `<details class="home-armies" id="new-army" ${armyDraft ? "open" : ""}><summary>${icon("banner")} Crea una nuova armata</summary>${armyForm()}</details>`;
}

function bindArmyForm(root) {
  const form = root.querySelector(".army-builder");
  if (!form) return;
  const select = form.elements.faction;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const name = form.elements.army_name.value.trim();
    const status = form.querySelector(".army-status");
    if (!name) { status.textContent = "Inserisci un nome per l’armata."; return; }
    if (!currentUser) {
      armyDraft = {name, faction: select.value};
      appReturnRoute = "home";
      location.hash = "account";
      return;
    }
    const button = form.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    try {
      const { error } = await supabase.from("member_armies").insert({user_id: currentUser.id, army_name: name, faction: select.value});
      if (error) throw error;
      armyDraft = null;
      if (form.closest(".member-page")) {
        if (isApp()) await renderAppPage("armies");
        else await renderMemberDashboard();
        notify("Armata salvata.");
      }
      else { form.elements.army_name.value = ""; status.textContent = `Armata salvata: ${name}.`; }
    } catch { status.textContent = "Salvataggio non riuscito. Riprova."; }
    finally { button.disabled = false; }
  });
}

async function gameRoster(events) {
  if (!currentUser || !events.length) return [];
  const { data, error } = await supabase.rpc("game_day_roster", {event_ids: events.map(event => event.id)});
  return error ? null : data;
}

function rosterLine(rows, eventId) {
  if (rows === null) return '<p class="roster">Partecipanti non disponibili.</p>';
  const names = rows.filter(row => row.event_id === eventId).map(row => escapeHtml(row.display_name));
  return `<p class="roster"><strong>Partecipanti</strong> ${names.join(", ") || "Nessuna adesione"}</p>`;
}

function renderHome() {
  main.innerHTML = homeTemplate();
  renderedView = "home";
  bindHomeInteractions();
  bindArmyForm(main);
  if (!isApp()) loadHomeGames();
}

async function renderGloryPage(initialPlace = null) {
  const token = appRenderToken;
  renderedView = initialPlace ? `glory/${initialPlace}` : "glory";
  footer.hidden = isApp();
  main.innerHTML = `<section class="glory-page">
    <a class="text-link" href="#home">← Torna alla mappa</a>
    <div class="glory-heading"><div><p class="eyebrow">Le Terre Morenti</p><h1>Path to Glory</h1><p>Vinci una partita Path to Glory, poi scegli il prossimo luogo collegato. Ogni vittoria ti fa avanzare di un livello.</p><a class="button secondary mh-glory-link" href="#my-heroes">I miei eroi ${icon("sword")}</a></div><img src="/decorations/ancient-waystone.png" alt="" loading="lazy" decoding="async" /></div>
    <div class="glory-map-frame"><picture><source media="(max-width: 700px)" srcset="/glory/terre-morenti-mobile.webp"><img src="/glory/terre-morenti-desktop.webp" alt="Mappa fantasy delle Terre Morenti con dodici luoghi collegati da sentieri ramificati" decoding="async"></picture>
      ${gloryLocations.map(place => `<button class="glory-pin" type="button" data-place="${place.id}" aria-label="${escapeHtml(place.name)}" aria-controls="glory-place-detail" aria-pressed="false" style="--dx:${place.desktop[0]}%;--dy:${place.desktop[1]}%;--mx:${place.mobile[0]}%;--my:${place.mobile[1]}%"><span aria-hidden="true"></span></button>`).join("")}
    </div>
    <div id="glory-place-detail" class="glory-place-detail" aria-live="polite"><p>Seleziona un luogo sulla mappa per scoprirne il nome e vedere chi lo ha scelto.</p></div>
    <section class="cc-club" data-chronicle-club hidden><div class="section-top"><div><p class="eyebrow">Le Terre Morenti</p><h2>Cronache del club</h2></div></div><div data-chronicle-feed></div></section>
    <div class="glory-journal"><div class="section-top"><div><p class="eyebrow">Le tue cronache</p><h2>Diario delle battaglie</h2></div></div><div id="glory-content" aria-live="polite"></div></div>
  </section>`;
  const content = main.querySelector("#glory-content");
  const detail = main.querySelector("#glory-place-detail");
  const userId=currentUser?.id;
  const [playersResponse, choicesResponse, membership] = await Promise.all([
    supabase.rpc("glory_map_players"),
    currentUser ? supabase.from("glory_choices").select("location_id,tier,match_id").order("tier") : Promise.resolve({data:[],error:null}),
    userId ? supabase.from("profiles").select("approved").eq("id",userId).maybeSingle() : {data:null},
  ]);
  if (token !== appRenderToken || !detail.isConnected) return;
  const mapError = playersResponse.error || choicesResponse.error;
  let choices = choicesResponse.data || [];
  let players = playersResponse.data || [];
  const canReadChronicles=membership.data?.approved===true && userId===currentUser?.id;
  if(canReadChronicles){
    const club=main.querySelector("[data-chronicle-club]");
    club.hidden=false;
    mountChronicleFeed(club.querySelector("[data-chronicle-feed]"),supabase,{mineFilter:true});
  }
  const results = [];
  if (currentUser) {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabase.from("match_results")
        .select("id,player_a,player_b,army_a,army_b,points_a,points_b,winner,is_path_to_glory,day:game_days(title,venue,starts_at)")
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 99);
      if (token !== appRenderToken || !content.isConnected) return;
      if (error) { content.innerHTML = '<p role="alert">Non riesco a caricare il diario. Controlla la connessione e riapri questa pagina.</p>'; return; }
      results.push(...data);
      if (data.length < 100) break;
    }
  }
  const pins = [...main.querySelectorAll(".glory-pin")];
  const usedWins = new Set(choices.map(choice => choice.match_id));
  const hasUnusedWin = results.some(row => row.winner === currentUser?.id && row.is_path_to_glory && !usedWins.has(row.id));
  let activePlace = initialPlace || (hasUnusedWin ? gloryState(gloryLocations, choices).find(place => place.status === "available")?.id : null);
  function paintMap() {
    const state = gloryState(gloryLocations, choices);
    pins.forEach(pin => {
      const place = state.find(item => item.id === pin.dataset.place);
      pin.dataset.status = place.status;
      pin.setAttribute("aria-label", `${place.name} — ${{chosen:"scelto",available:"prossima tappa",locked:"bloccato"}[place.status]}`);
      pin.setAttribute("aria-pressed", String(activePlace === place.id));
    });
    if (!activePlace) return;
    const place = state.find(item => item.id === activePlace);
    const names = players.filter(row => row.location_id === place.id).map(row => escapeHtml(row.display_name));
    const used = new Set(choices.map(choice => choice.match_id));
    const wins = results.filter(row => row.winner === currentUser?.id && row.is_path_to_glory && !used.has(row.id));
    const selector = wins.length > 1 ? `<label>Vittoria da usare<select id="glory-win">${wins.map(row => `<option value="${row.id}">${escapeHtml(row.day?.title || "Partita Path to Glory")} · ${row.day?.starts_at ? escapeHtml(dateLabel(row.day.starts_at)) : "Vittoria"}</option>`).join("")}</select></label>` : "";
    const action = mapError ? '<p role="alert">Il percorso non è disponibile. Riprova quando la connessione torna attiva.</p>'
      : !currentUser ? '<a class="text-link" href="#account" data-glory-login>Accedi per iniziare il tuo percorso</a>'
      : place.status === "chosen" ? '<p class="glory-state">Luogo già scelto nel tuo percorso.</p>'
      : place.status === "locked" ? '<p class="glory-state">Luogo bloccato: prosegui dal luogo collegato del livello precedente.</p>'
      : !wins.length ? '<p class="glory-state">Percorso aperto: registra una vittoria Path to Glory per scegliere questo luogo.</p><a class="text-link" href="#my-games">Vedi le tue partite</a>'
      : `${selector}<button class="button" type="button" id="glory-claim">Scegli questo luogo ${icon("arrow")}</button><p id="glory-claim-status" role="status"></p>`;
    detail.innerHTML = `<div><p class="eyebrow">Tappa ${place.tier + 1} di 6</p><h2>${escapeHtml(place.name)}</h2><p><strong>Hanno scelto questo luogo:</strong> ${names.length ? names.join(", ") : "Ancora nessuno"}</p></div><div class="glory-place-action">${action}<a class="text-link" href="#table/glory/${place.id}">Usa il piano in Al tavolo</a></div>${canReadChronicles ? '<section class="cc-location"><h3>Battaglie giocate qui</h3><div data-place-battles></div></section>' : ""}`;
    const battles=detail.querySelector("[data-place-battles]");
    if(battles)mountChronicleFeed(battles,supabase,{locationId:place.id});
    detail.querySelector("[data-glory-login]")?.addEventListener("click", () => { matchReturnRoute = "glory"; });
    detail.querySelector("#glory-claim")?.addEventListener("click", async event => {
      const button = event.currentTarget;
      button.disabled = true;
      const matchId = detail.querySelector("#glory-win")?.value || wins[0].id;
      const { error } = await supabase.rpc("claim_glory_location", {p_location_id:place.id,p_match_id:matchId});
      if (!detail.isConnected) return;
      if (error) { button.disabled = false; detail.querySelector("#glory-claim-status").textContent = error.message; return; }
      const [updated, participants] = await Promise.all([
        supabase.from("glory_choices").select("location_id,tier,match_id").order("tier"),
        supabase.rpc("glory_map_players"),
      ]);
      if (!detail.isConnected) return;
      if (updated.error || participants.error) { detail.textContent = "Scelta salvata. Riapri la mappa per aggiornare il percorso."; return; }
      choices = updated.data;
      players = participants.data;
      paintMap();
    });
  }
  pins.forEach(pin => pin.addEventListener("click", () => { activePlace = pin.dataset.place; paintMap(); if (matchMedia("(max-width: 700px)").matches) detail.scrollIntoView({behavior:"smooth",block:"nearest"}); }));
  if (mapError && !activePlace) detail.innerHTML = '<p role="alert">Non riesco a caricare il percorso in questo momento.</p>';
  else paintMap();
  if (!currentUser) {
    content.innerHTML = '<p>Accedi per vedere le tue partite e i luoghi scelti.</p><a class="button" data-glory-login href="#account">Accedi all’area soci</a>';
    content.querySelector("[data-glory-login]").onclick = () => { matchReturnRoute = "glory"; };
    return;
  }
  if (!results.length) {
    content.innerHTML = `<p>Non hai ancora registrato battaglie. Partecipa a una giornata, registra una partita Path to Glory e scegli il primo luogo dopo una vittoria.</p><a class="button secondary" href="#games">Vedi le giornate ${icon("arrow")}</a>`;
    return;
  }
  const armiesUsed = [...new Set(results.map(row => row.player_a === currentUser.id ? row.army_a : row.army_b))].sort((a,b) => a.localeCompare(b,"it"));
  content.innerHTML = `<label class="glory-filter">Mostra armata<select id="glory-army"><option value="">Tutte le armate</option>${armiesUsed.map(army => `<option value="${escapeHtml(army)}">${escapeHtml(army)}</option>`).join("")}</select></label><div id="glory-results"></div>`;
  const list = content.querySelector("#glory-results");
  const paint = () => {
    const chosen = content.querySelector("#glory-army").value;
    const rows = results.filter(row => !chosen || (row.player_a === currentUser.id ? row.army_a : row.army_b) === chosen);
    const victories = rows.filter(row => row.winner === currentUser.id).length;
    const draws = rows.filter(row => row.winner === null).length;
    list.innerHTML = `<div class="glory-totals"><div><strong>${rows.length}</strong><span>Partite</span></div><div><strong>${victories}</strong><span>Vittorie</span></div><div><strong>${draws}</strong><span>Pareggi</span></div></div><div class="glory-battles">${rows.map(row => {
      const first = row.player_a === currentUser.id;
      const mine = first ? row.army_a : row.army_b;
      const opponent = first ? row.army_b : row.army_a;
      const ownPoints = first ? row.points_a : row.points_b;
      const otherPoints = first ? row.points_b : row.points_a;
      const outcome = row.winner === null ? "Pareggio" : row.winner === currentUser.id ? "Vittoria" : "Sconfitta";
      return `<article class="glory-battle"><div><time>${row.day?.starts_at ? escapeHtml(dateLabel(row.day.starts_at)) : "Data non disponibile"}</time><h3>${escapeHtml(mine)} <span>contro ${escapeHtml(opponent)}</span></h3><p>${escapeHtml(row.day?.venue || "MGM")}${hasObjectiveResult(row)?"":` · ${ownPoints} a ${otherPoints} punti`}${row.is_path_to_glory ? " · Path to Glory" : ""}</p></div><div><strong>${outcome}</strong><a class="text-link" href="#edit-match/${row.id}">Apri risultato</a></div></article>`;
    }).join("")}</div>`;
  };
  content.querySelector("#glory-army").addEventListener("change", paint);
  paint();
}

function renderAccount() {
  if (currentUser) { location.hash = matchReturnRoute || (armyDraft ? "home" : isApp() ? appReturnRoute : "dashboard"); matchReturnRoute = ""; return; }
  main.innerHTML = `<section class="account-page"><div><h1>Ci vediamo<br /><em>al tavolo.</em></h1><p>Accedi per organizzare le giornate, partecipare alle partite e gestire le tue armate.</p><p>Vuoi solo provare? <a href="#contact">Scrivici senza creare un account.</a></p></div><form id="auth-form" class="editor"><h2>Area soci</h2><label>Email<input name="email" type="email" autocomplete="email" required /></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="1" required /></label><label>Nome nel club (per registrarti)<input name="name" maxlength="80" autocomplete="nickname" /></label><button class="button" name="action" value="login">Accedi</button><button class="button secondary" name="action" value="signup">Crea un account</button><button class="text-link" type="button" id="forgot">Password dimenticata?</button><button class="text-link" type="button" id="resend-confirmation">Invia di nuovo l’email di conferma</button><p id="auth-result" role="status"></p><small>Gli account nuovi attendono l’approvazione del club. <a href="#privacy">Informazioni sui dati</a>.</small></form></section>`;
  renderedView = "account";
  document.querySelector("#auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const buttonValue = event.submitter?.value;
    const result = document.querySelector("#auth-result");
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    const name = form.elements.name.value.trim() || email.split("@")[0];
    const submit = form.querySelector(`[value="${buttonValue}"]`);
    if (buttonValue === "signup" && password.length < 10) { result.textContent = "Per creare un account, scegli una password di almeno 10 caratteri."; return; }
    submit.disabled = true;
    let response;
    try {
      response = buttonValue === "signup"
        ? await supabase.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: new URL("/", location.href).href } })
        : await supabase.auth.signInWithPassword({ email, password });
    } catch (error) {
      submit.disabled = false;
      result.textContent = `Accesso non riuscito: ${error.message}`;
      return;
    }
    submit.disabled = false;
    if (response.error) {
      result.textContent = response.error.code === "email_not_confirmed" || response.error.message?.toLowerCase() === "email not confirmed"
        ? "Devi ancora confermare la tua email. Controlla la posta e lo spam, oppure invia di nuovo l’email di conferma qui sotto."
        : response.error.message;
      return;
    }
    if (buttonValue === "signup" && !response.data.session) {
      result.textContent = "Controlla la tua email (anche nello spam) per confermare l’account, poi accedi qui. Se non la trovi, puoi richiederne un’altra.";
      form.elements.password.value = "";
      return;
    }
    currentUser = response.data.user;
    await loadCurrentStaff();
    form.reset();
    if (hasAdminAccess()) notify("La console admin è disponibile nella tua area soci.");
    location.hash = matchReturnRoute || (armyDraft ? "home" : isApp() ? appReturnRoute : "dashboard"); matchReturnRoute = "";
  });
  document.querySelector("#resend-confirmation").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const form = button.form;
    const result = form.querySelector("#auth-result");
    const emailInput = form.elements.email;
    if (!emailInput.reportValidity()) {
      result.textContent = "Inserisci un indirizzo email valido per ricevere la conferma.";
      return;
    }
    if (button.disabled) return;
    button.disabled = true;
    result.textContent = "Invio dell’email di conferma…";
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: emailInput.value.trim(),
        options: { emailRedirectTo: new URL("/", location.href).href },
      });
      if (error?.code === "over_email_send_rate_limit" || error?.status === 429) {
        result.textContent = "Troppe richieste. Attendi qualche minuto prima di riprovare.";
      } else if (error) {
        result.textContent = "Non è stato possibile inviare l’email. Riprova tra poco.";
      } else {
        result.textContent = "Se questo indirizzo deve ancora essere confermato, riceverai una nuova email. Controlla anche nello spam e usa il link più recente.";
      }
    } catch {
      result.textContent = "Non è stato possibile inviare l’email. Riprova tra poco.";
    } finally {
      button.disabled = false;
    }
  });
  document.querySelector("#forgot").addEventListener("click", async () => {
    const email = document.querySelector("#auth-form").elements.email.value.trim();
    const result = document.querySelector("#auth-result");
    if (!email) { result.textContent = "Inserisci la tua email prima di richiedere il recupero."; return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: passwordRecoveryRedirect(location.href) });
    result.textContent = error ? error.message : "Se l’indirizzo è registrato, riceverai un link per reimpostare la password.";
  });
}

async function renderMemberDashboard(appSection = null) {
  const memberToken = appRenderToken;
  if (!currentUser) { location.hash = "account"; return; }
  renderedView = appSection ? `app-${appSection}` : "dashboard";
  document.body.dataset.appSection = appSection || "";
  main.innerHTML = `<section class="member-page"><div class="section-top"><div><h1>Il tuo <em>tavolo.</em></h1><p id="member-welcome">Caricamento profilo…</p></div><button class="button secondary" id="logout" type="button">Esci</button></div><div id="admin-offer-slot"></div><a class="button secondary mh-profile-link" href="#my-heroes">I miei eroi ${icon("sword")}</a><a class="button secondary tt-profile-link" href="#table">Al tavolo</a>${calendarLinks}<div id="member-dashboard"><p>Caricamento dashboard…</p></div></section>`;
  document.querySelector("#logout").addEventListener("click", async () => { await supabase.auth.signOut(); currentUser = null; location.hash = "account"; });
  const staff = await loadCurrentStaff();
  if (memberToken !== appRenderToken) return;
  const adminOfferSlot = document.querySelector("#admin-offer-slot");
  if (hasAdminAccess(staff)) {
    adminOfferSlot.innerHTML = `<div class="admin-offer"><div><strong>Console admin disponibile</strong><p>Questo account può gestire le attività del club.</p></div><a class="button" href="#admin">Apri la console admin ${icon("arrow")}</a></div>`;
  } else if (staffAccessError) {
    adminOfferSlot.innerHTML = `<p class="approval-note" role="status">Non riesco a verificare i permessi dello staff in questo momento. Aggiorna la pagina per riprovare.</p>`;
  }
  const [profileResult, armiesResult] = await Promise.all([
    supabase.from("profiles").select("display_name,decorative_role,approved").eq("id", currentUser.id).single(),
    supabase.from("member_armies").select("id,faction,army_name,created_at").eq("user_id", currentUser.id).order("created_at", { ascending: true }),
  ]);
  if (memberToken !== appRenderToken) return;
  const profile = profileResult.data;
  const memberArmies = armiesResult.data;
  if (profileResult.error || armiesResult.error) { document.querySelector("#member-dashboard").innerHTML = `<p role="alert">Errore di caricamento: ${(profileResult.error || armiesResult.error).message}</p>`; return; }
  const displayName = profile.display_name || currentUser.email.split("@")[0];
  document.querySelector("#member-welcome").textContent = `${displayName} · ${profile.approved ? "Socio MGM" : "Account in attesa di approvazione"}`;
  document.querySelector("#member-dashboard").innerHTML = `<div class="dashboard-grid">
    <article class="dashboard-panel"><h2>Impostazioni account</h2><form id="profile-form"><label>Nome nel club<input name="display_name" required maxlength="80" value="${escapeHtml(displayName)}" /></label>${staff?.role === "admin" ? `<label>Titolo decorativo<select name="decorative_role">${["Viandante","Custode dei dadi","Pittore dei reami","Stratega","Veterano del tavolo"].map(role => `<option ${profile.decorative_role === role ? "selected" : ""}>${role}</option>`).join("")}</select></label>` : ""}<button class="button">Salva impostazioni</button><p id="profile-status" role="status"></p></form></article>
    <article class="dashboard-panel"><h2>Le tue armate</h2><p>Le armate salvate restano associate al tuo account.</p><ul id="army-list" class="army-list">${memberArmies.length ? memberArmies.map(army => `<li><span><strong>${escapeHtml(army.army_name)}</strong><small>${escapeHtml(army.faction)}</small></span><button class="text-link" type="button" data-remove-army="${army.id}">Rimuovi</button></li>`).join("") : "<li>Ancora nessuna armata salvata.</li>"}</ul>${armyForm()}</article>
    <article class="dashboard-panel dashboard-wide"><h2>Proponi una giornata</h2><p>Scegli quando, dove e quale armata porterai. Gli altri soci possono unirsi alla partita.</p>${profile.approved || canManage(staff, "events") ? `<form id="game-day-form" class="game-day-form"><label>Quando<input name="starts_at" type="datetime-local" required /></label><label>Sede<select name="venue"><option>Cappuccini</option><option>Franchi</option></select></label><label>Armata che giocherai<select name="army">${armies.map(army => `<option>${army}</option>`).join("")}</select></label><label>Nota (facoltativa)<input name="description" maxlength="240" placeholder="Es. partita introduttiva, 1000 punti…" /></label><button class="button">Crea giornata</button><p id="game-day-status" role="status"></p></form>` : `<p class="approval-note">La creazione e la partecipazione si attivano quando il club approva il tuo account.</p>`}<div id="member-events"><p>Caricamento giornate…</p></div></article>
    <article class="dashboard-panel dashboard-wide glory-profile"><h2>Il tuo Path to Glory</h2><p>Vedi tutti i luoghi del percorso e le tappe che hai raggiunto.</p><div id="profile-glory-path" aria-live="polite">Caricamento percorso…</div><a class="button secondary" href="#glory">Apri la mappa ${icon("arrow")}</a></article>
    </div>`;
  bindDashboard(profile, staff);
  loadGloryProfile();
  await loadMemberEvents(profile.approved);
}

async function loadGloryProfile() {
  const target = main.querySelector("#profile-glory-path");
  if (!target || !currentUser) return;
  const {data, error} = await supabase.from("glory_choices").select("location_id,tier").order("tier");
  if (!target.isConnected) return;
  if (error) { target.innerHTML = '<p role="alert">Non riesco a caricare il percorso.</p>'; return; }
  const labels = {chosen:"Scelto",available:"Prossima tappa",locked:"Bloccato"};
  target.innerHTML = `<ol class="glory-profile-list">${gloryState(gloryLocations,data).map(place => `<li data-status="${place.status}"><span>${escapeHtml(place.name)}</span><small>${labels[place.status]}</small></li>`).join("")}</ol>`;
}

function escapeHtml(value = "") { return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }

function bindDashboard(profile, staff) {
  document.querySelector("#profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const { error } = await supabase.from("profiles").update({ display_name: form.elements.display_name.value.trim(), ...(staff?.role === "admin" ? {decorative_role: form.elements.decorative_role.value} : {}) }).eq("id", currentUser.id);
    document.querySelector("#profile-status").textContent = error ? error.message : "Impostazioni aggiornate.";
    if (!error) document.querySelector("#member-welcome").textContent = `${form.elements.display_name.value.trim()} · ${profile.approved ? "Socio MGM" : "Account in attesa di approvazione"}`;
  });
  bindArmyForm(main);
  document.querySelectorAll("[data-remove-army]").forEach(button => button.addEventListener("click", async () => {
    const { error } = await supabase.from("member_armies").delete().eq("id", button.dataset.removeArmy).eq("user_id", currentUser.id);
    if (error) notify(`Non posso rimuovere l’armata: ${error.message}`); else await renderMemberDashboard(isApp() ? "armies" : null);
  }));
  const form = document.querySelector("#game-day-form");
  if (!form) return;
  form.elements.starts_at.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const startsAt = new Date(form.elements.starts_at.value);
    if (startsAt <= new Date()) { document.querySelector("#game-day-status").textContent = "Scegli un orario futuro."; return; }
    if (!navigator.onLine) { document.querySelector("#game-day-status").textContent = "Sei offline. Riconnettiti prima di pubblicare."; return; }
    const submit = form.querySelector('button');
    if (submit.disabled) return;
    submit.disabled = true;
    const { error } = await supabase.from("game_days").insert({ creator_id: currentUser.id, title: `Partita ${form.elements.army.value}`, army: form.elements.army.value, venue: form.elements.venue.value, starts_at: startsAt.toISOString(), description: form.elements.description.value.trim() });
    submit.disabled = false;
    if (!form.isConnected) return;
    if (error) { document.querySelector("#game-day-status").textContent = `Non posso creare la giornata: ${error.message}`; return; }
    form.reset();
    notify("Giornata pubblicata.");
    location.hash = "games";
    document.querySelector("#game-day-status").textContent = "Giornata pubblicata.";
  });
}

async function loadMemberEvents(isApproved) {
  const target = document.querySelector("#member-events");
  if (!target || !currentUser) return;
  const { data: events, error } = await appEvents();
  if (!target.isConnected) return;
  if (error) { target.innerHTML = `<p role="alert">Non riesco a caricare le giornate: ${escapeHtml(error.message)}</p>`; return; }
  if (!events.length) { target.innerHTML = `<div class="empty-events">${icon("calendar")}<p>Ancora nessuna giornata proposta.</p></div>`; return; }
  const joins = await gameRoster(events);
  if (!target.isConnected || !currentUser) return;
  target.innerHTML = events.map(event => {
    const attendees = (joins || []).filter(join => join.event_id === event.id);
    const attending = attendees.some(join => join.user_id === currentUser.id);
    const date = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.starts_at));
    return `<article class="member-event"><div><small>${escapeHtml(date)} · ${escapeHtml(event.venue)}</small><h3>${escapeHtml(event.title)}</h3><p>Armata: <strong>${escapeHtml(event.army || "Da definire")}</strong> ${escapeHtml(event.description || "")}</p>${isApproved || hasAdminAccess() ? rosterLine(joins, event.id) : ""}${reportLink(event)}</div>${isApproved ? `<button class="button secondary" data-join-event="${event.id}" data-joined="${attending}">${attending ? "Non partecipo" : "Partecipo"}</button>` : ""}</article>`;
  }).join("");
  target.querySelectorAll("[data-join-event]").forEach(button => button.addEventListener("click", async () => {
    const result = button.dataset.joined === "true" ? await supabase.from("attendance").delete().eq("event_id", button.dataset.joinEvent).eq("user_id", currentUser.id) : await supabase.from("attendance").insert({ event_id: button.dataset.joinEvent, user_id: currentUser.id });
    if (result.error) notify(`Non posso aggiornare la partecipazione: ${result.error.message}`); else await loadMemberEvents(isApproved);
  }));
}

async function renderAdmin() {
  if (!currentUser) { location.hash = "account"; return; }
  renderedView = "admin";
  main.innerHTML = `<section class="admin-page"><div class="section-top"><div><h1>La sala di comando.</h1><p>Verifica dei permessi e caricamento delle attività MGM…</p></div></div><div id="admin-content" aria-live="polite"><p>Caricamento console…</p></div></section>`;
  const staff = await loadCurrentStaff();
  if (!hasAdminAccess(staff)) {
    main.querySelector("#admin-content").innerHTML = `<div class="approval-note"><p>Questa sezione è riservata allo staff MGM.</p><a class="button secondary" href="#dashboard">Torna alla tua area soci</a></div>`;
    return;
  }
  const panels = [
    ...(canManage(staff, "requests") ? [["requests", "Richieste"]] : []),
    ...(canManage(staff, "members") ? [["members", "Soci e ruoli"]] : []),
    ...(canManage(staff, "events") ? [["events", "Giornate"]] : []),
  ];
  const preferred = panels[0]?.[0];
  main.innerHTML = `<section class="admin-page"><div class="section-top"><div><h1>La sala di comando.</h1><p>Richieste, soci e giornate di MGM.</p></div><span class="staff-badge admin-badge">${staff.role === "admin" ? "Amministratore MGM" : "Staff MGM"}</span></div><nav class="admin-tabs" aria-label="Gestione club">${panels.map(([id, label], index) => `<button class="${index === 0 ? "active" : ""}" data-panel="${id}" type="button">${label}</button>`).join("")}<a href="#dashboard">Il mio profilo</a></nav><div id="admin-content" aria-live="polite"></div></section>`;
  document.querySelectorAll("[data-panel]").forEach(button => button.addEventListener("click", () => renderAdminPanel(button.dataset.panel, staff)));
  if (preferred) await renderAdminPanel(preferred, staff);
}

async function renderAdminPanel(panel, staff = currentStaff) {
  const content = document.querySelector("#admin-content");
  if (!content || !canManage(staff, panel)) return;
  document.querySelectorAll("[data-panel]").forEach(button => button.classList.toggle("active", button.dataset.panel === panel));
  content.innerHTML = `<p>Caricamento…</p>`;

  if (panel === "requests") {
    const [{ data: requests, error }, { data: outbox }] = await Promise.all([
      supabase.from("requests").select("id,name,email,hero,venue,kind,message,status,created_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("email_outbox").select("request_id,status,attempts"),
    ]);
    if (error) { content.innerHTML = `<p role="alert">Non riesco a caricare le richieste: ${escapeHtml(error.message)}</p>`; return; }
    const labels = { pending: "Da leggere", contacted: "Contattato", approved: "Approvato", declined: "Non accolta" };
    const mailByRequest = new Map((outbox || []).map(item => [item.request_id, item]));
    content.innerHTML = `<div class="admin-panel-heading"><div><h2>Richieste in arrivo</h2><p>Le nuove richieste inviate dal sito vengono salvate qui.</p></div><span class="pill">${requests.length} totali</span></div>${requests.length ? requests.map(request => {
      const mail = mailByRequest.get(request.id);
      const created = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(request.created_at));
      return `<article class="request-row"><div class="request-details"><span class="pill">${escapeHtml(request.kind === "membership" ? "Iscrizione" : "Prima partita")} · ${escapeHtml(created)}</span><h3>${escapeHtml(request.name)}</h3><a href="mailto:${encodeURIComponent(request.email)}">${escapeHtml(request.email)}</a><p>${escapeHtml(request.hero)} · ${escapeHtml(request.venue)}</p>${request.message ? `<p class="user-message">${escapeHtml(request.message)}</p>` : ""}<small>Notifica email: ${escapeHtml(mail?.status || "in coda")} · tentativi ${mail?.attempts ?? 0}</small></div><form class="request-status-form" data-request-id="${request.id}"><label>Stato<select name="status">${Object.entries(labels).map(([value, label]) => `<option value="${value}" ${request.status === value ? "selected" : ""}>${label}</option>`).join("")}</select></label><button class="button secondary" type="submit">Salva stato</button><small role="status"></small></form></article>`;
    }).join("") : `<div class="empty-events"><p>Non ci sono ancora richieste.</p></div>`}`;
    content.querySelectorAll(".request-status-form").forEach(form => form.addEventListener("submit", async event => {
      event.preventDefault();
      const button = form.querySelector("button");
      const status = form.querySelector('[role="status"]');
      button.disabled = true;
      const { error: updateError } = await supabase.from("requests").update({ status: form.elements.status.value }).eq("id", form.dataset.requestId);
      button.disabled = false;
      status.textContent = updateError ? `Errore: ${updateError.message}` : "Stato salvato.";
    }));
    return;
  }

  if (panel === "members") {
    const { data: members, error } = await supabase.rpc("admin_list_members");
    if (error) { content.innerHTML = `<p role="alert">Non riesco a caricare i soci: ${escapeHtml(error.message)}</p>`; return; }
    content.innerHTML = `<div class="admin-panel-heading"><div><h2>Soci e autorizzazioni</h2><p>Approva i profili e assegna i permessi di staff.</p></div><span class="pill">${members.length} profili</span></div>${members.length ? members.map(member => `<article class="member-row"><div class="member-summary"><h3>${escapeHtml(member.display_name || "Senza nome")}</h3><a href="mailto:${encodeURIComponent(member.email || "")}">${escapeHtml(member.email || "Email non disponibile")}</a><small>${member.staff_role === "admin" && member.decorative_role ? escapeHtml(member.decorative_role) + " · " : ""}Iscritto ${escapeHtml(new Intl.DateTimeFormat("it-IT", { dateStyle: "medium" }).format(new Date(member.created_at)))}</small><span class="pill">${member.approved ? "Approvato" : "In attesa"}${member.staff_role ? ` · ${member.staff_role === "admin" ? "Admin" : "Alfiere"}` : ""}</span></div><div class="member-actions"><button class="button secondary" type="button" data-approval-user="${member.user_id}" data-approved="${member.approved}">${member.approved ? "Revoca approvazione" : "Approva socio"}</button>${canManage(staff, "admin") ? `<form class="role-form" data-role-user="${member.user_id}"><label>Accesso staff<select name="role"><option value="" ${!member.staff_role ? "selected" : ""}>Socio</option><option value="subadmin" ${member.staff_role === "subadmin" ? "selected" : ""}>Alfiere</option><option value="admin" ${member.staff_role === "admin" ? "selected" : ""}>Admin</option></select></label><div class="permission-checks"><label class="check"><input name="requests" type="checkbox" ${member.manage_requests ? "checked" : ""} />Richieste</label><label class="check"><input name="events" type="checkbox" ${member.manage_events ? "checked" : ""} />Giornate</label><label class="check"><input name="members" type="checkbox" ${member.manage_members ? "checked" : ""} />Soci</label></div><button class="button secondary" type="submit">Salva accesso</button><small role="status"></small></form>` : ""}</div></article>`).join("") : `<div class="empty-events"><p>Non ci sono ancora profili soci.</p></div>`}`;
    content.querySelectorAll("[data-approval-user]").forEach(button => button.addEventListener("click", async () => {
      button.disabled = true;
      const { error: updateError } = await supabase.rpc("admin_set_member_approval", { target_user_id: button.dataset.approvalUser, is_approved: button.dataset.approved !== "true" });
      if (updateError) { button.disabled = false; notify(`Non posso aggiornare il socio: ${updateError.message}`); return; }
      await renderAdminPanel("members", staff);
    }));
    content.querySelectorAll(".role-form").forEach(form => form.addEventListener("submit", async event => {
      event.preventDefault();
      const submit = form.querySelector("button");
      const status = form.querySelector('[role="status"]');
      submit.disabled = true;
      const role = form.elements.role.value || null;
      const { error: updateError } = await supabase.rpc("admin_set_staff_access", {
        target_user_id: form.dataset.roleUser,
        target_role: role,
        can_manage_requests: role === "admin" || form.elements.requests.checked,
        can_manage_events: role === "admin" || form.elements.events.checked,
        can_manage_members: role === "admin" || form.elements.members.checked,
      });
      submit.disabled = false;
      if (updateError) { status.textContent = `Errore: ${updateError.message}`; return; }
      status.textContent = "Permessi salvati.";
      await loadCurrentStaff();
      await renderAdminPanel("members", currentStaff);
    }));
    return;
  }

  const { data: events, error } = await supabase.from("game_days").select("id,title,venue,starts_at,description,army,cancelled,creator_id").order("starts_at", { ascending: false }).limit(100);
  if (error) { content.innerHTML = `<p role="alert">Non riesco a caricare le giornate: ${escapeHtml(error.message)}</p>`; return; }
  const roster = await gameRoster(events);
  content.innerHTML = `<div class="admin-panel-heading"><div><h2>Giornate di gioco</h2><p>Controlla le proposte e annulla quelle che non si svolgeranno.</p></div><span class="pill">${events.filter(event => !event.cancelled).length} attive</span></div>${events.length ? events.map(event => `<article class="member-event admin-event ${event.cancelled ? "is-cancelled" : ""}"><div><small>${escapeHtml(new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.starts_at)))} · ${escapeHtml(event.venue)}</small><h3>${escapeHtml(event.title)}</h3><p>${escapeHtml(event.army || "Armata da definire")}</p>${rosterLine(roster, event.id)}${event.description ? `<p>${escapeHtml(event.description)}</p>` : ""}<small>${event.cancelled ? "Annullata" : "In programma"}</small></div><button class="button secondary" type="button" data-event-id="${event.id}" data-cancelled="${event.cancelled}">${event.cancelled ? "Ripristina" : "Annulla giornata"}</button></article>`).join("") : `<div class="empty-events"><p>Non ci sono giornate proposte.</p></div>`}`;
  content.querySelectorAll("[data-event-id]").forEach(button => button.addEventListener("click", async () => {
    button.disabled = true;
    const { error: updateError } = await supabase.from("game_days").update({ cancelled: button.dataset.cancelled !== "true" }).eq("id", button.dataset.eventId);
    if (updateError) { button.disabled = false; notify(`Non posso aggiornare la giornata: ${updateError.message}`); return; }
    await renderAdminPanel("events", staff);
  }));
}

function renderPrivacy() {
  main.innerHTML = `<section class="reading"><h1>I tuoi dati, con chiarezza.</h1><p>L’area soci usa Supabase per autenticazione e funzioni del club. I dati di profilo, armate, giornate e partecipazioni sono salvati per offrire queste funzioni.</p><h2>Account e profilo</h2><p>Email e credenziali sono gestite da Supabase Auth. Il profilo conserva il nome nel club. Solo gli amministratori possono scegliere un titolo.</p><h2>Armate e giornate</h2><p>Le armate sono visibili solo al rispettivo account. Le giornate di gioco e le adesioni sono condivise con i soci per coordinare le partite. Se scegli un luogo in Path to Glory, il tuo nome nel club appare sulla mappa accanto a quel luogo; i risultati delle partite restano nell’area soci. Le cronache confermate da entrambi i giocatori sono visibili ai soci approvati; le richieste di correzione restano riservate ai giocatori. Le foto di battaglia sono facoltative: solo dopo la conferma dell’altro giocatore sono visibili ai soci approvati. Usa immagini che puoi condividere ed evita volti o dati personali. Le note del diario dell’eroe sono private.</p><h2>Contatti</h2><p>Per informazioni: <a href="mailto:info@mgmfaenza.com">info@mgmfaenza.com</a>.</p><a class="button secondary" href="#home">Torna al sito</a></section>`;
  renderedView = "privacy";
}

function renderReset() {
  renderedView = "reset";
  if (!authReady && !recoveryMemberId) {
    main.innerHTML = '<section class="reading"><h1>Una nuova password.</h1><p role="status">Verifica del link in corso…</p></section>';
    return;
  }
  if (!currentUser || (passwordRecoveryLanding && recoveryMemberId !== currentUser.id)) {
    main.innerHTML = '<section class="reading"><h1>Una nuova password.</h1><p role="alert">Il link non è valido, è scaduto o è già stato usato. Richiedine uno nuovo e apri solo l’ultima email.</p><a class="button" href="#account">Torna all’accesso</a></section>';
    return;
  }
  main.innerHTML = `<section class="reading"><h1>Una nuova password.</h1><form id="reset-form" class="editor"><label>Nuova password<input name="password" type="password" minlength="10" required autocomplete="new-password" /></label><button class="button">Aggiorna password</button><p id="reset-result" role="status"></p></form></section>`;
  document.querySelector("#reset-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = event.currentTarget.elements.password.value;
    const { error } = await supabase.auth.updateUser({ password });
    document.querySelector("#reset-result").textContent = error ? error.message : "Password aggiornata. Ora puoi accedere.";
    if (!error) event.currentTarget.reset();
  });
}

function renderProfile() {
  const panel = document.querySelector("#hero-detail");
  if (!panel) return;
  panel.setAttribute("aria-labelledby", `tab-${activeProfile}`);
  panel.innerHTML = profilePanel();
  document.querySelectorAll(".hero-tabs [role=tab]").forEach((tab, index) => {
    const selected = index === activeProfile;
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("tabindex", selected ? "0" : "-1");
  });
  document.querySelector("#prev-hero").addEventListener("click", () => setProfile(activeProfile - 1));
  document.querySelector("#next-hero").addEventListener("click", () => setProfile(activeProfile + 1));
  document.querySelector("[data-try-profile]").addEventListener("click", (event) => {
    const target = document.querySelector("#contact-hero");
    if (target) target.value = event.currentTarget.dataset.tryProfile;
  });
}

function setProfile(index) {
  activeProfile = (index + profiles.length) % profiles.length;
  renderProfile();
}

function bindHomeInteractions() {
  document.querySelectorAll(".hero-tabs [role=tab]").forEach((tab) => {
    tab.addEventListener("click", () => setProfile(Number(tab.dataset.hero)));
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? profiles.length - 1 : activeProfile + (event.key === "ArrowRight" ? 1 : -1);
      setProfile(next);
      document.querySelector(`#tab-${activeProfile}`).focus();
    });
  });
  document.querySelector("#create-event").addEventListener("click", () => { location.hash = currentUser ? "dashboard" : "account"; });
  document.querySelectorAll("[data-venue]").forEach((link) => link.addEventListener("click", () => {
    const select = document.querySelector("#contact-venue");
    if (select) select.value = link.dataset.venue;
  }));
  document.querySelector("#request-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const result = document.querySelector("#request-result");
    const values = new FormData(form);
    submit.disabled = true;
    result.textContent = "Invio della richiesta…";
    const { error } = await supabase.rpc("submit_club_request", {
      p_name: String(values.get("name") || "").trim(),
      p_email: String(values.get("email") || "").trim(),
      p_kind: values.get("kind"),
      p_hero: values.get("hero"),
      p_venue: values.get("venue"),
      p_message: String(values.get("message") || "").trim(),
      p_privacy_consent: values.get("privacy_consent") === "yes",
    });
    submit.disabled = false;
    if (error) { result.textContent = `Non è stato possibile inviare la richiesta: ${error.message}`; return; }
    form.reset();
    result.textContent = "Richiesta inviata. Gli organizzatori la vedranno nella console admin.";
  });
  const panel = document.querySelector("#hero-detail");
  let pointerStart = null;
  panel.addEventListener("pointerdown", (event) => { pointerStart = event.clientX; });
  panel.addEventListener("pointerup", (event) => {
    if (pointerStart === null) return;
    const delta = event.clientX - pointerStart;
    if (Math.abs(delta) > 70) setProfile(activeProfile + (delta < 0 ? 1 : -1));
    pointerStart = null;
  });
}

function renderForHash() {
  let id = location.hash.slice(1) || "home";
  if (passwordRecoveryLanding && (id === "home" || !authReady)) id = "reset";
  if (isApp() && id === "dashboard") id = "profile";
  if (isApp() && ["main", "club", "beginner"].includes(id)) id = "home";
  document.body.dataset.appSection = id;
  appRenderToken++;
  syncAppShell(id);
  if (!authReady && needsSessionCheck(id) && !(id === "reset" && recoveryMemberId)) {
    renderedView = "auth-reconnecting";
    footer.hidden = isApp();
    main.innerHTML = `<section class="reading"><h1>Connessione MGM.</h1><p role="status">${authCheckFailed ? "Il servizio di accesso non risponde. Non è necessario uscire o inserire di nuovo la password: riproviamo appena possibile." : "Verifica dell’accesso in corso…"}</p><button class="button secondary" id="retry-session" type="button" ${authCheckPending ? "disabled" : ""}>Riprova</button><a class="text-link" href="#home">Torna alla mappa</a></section>`;
    main.querySelector("#retry-session").onclick = () => void checkInitialSession();
    return;
  }
  const photoRoute=parseBattlePhotoRoute(id);
  const diaryRoute=parseHeroDiaryRoute(id);
  if(photoRoute || diaryRoute){
    renderedView=id;
    footer.hidden=isApp();
    const render=photoRoute ? renderBattlePhoto : renderHeroDiary;
    render({main,user:currentUser,route:photoRoute||diaryRoute,supabase,onLogin:()=>{matchReturnRoute=id;}});
    window.scrollTo(0,0);
    return;
  }
  const tableRoute = parseTableRoute(id);
  if(tableRoute){
    renderedView=id;
    footer.hidden=isApp();
    renderTabletopMatch({main,user:currentUser,route:tableRoute,supabase,calendarPage,dateLabel,onLogin:()=>{matchReturnRoute=id;}});
    window.scrollTo(0,0);
    return;
  }
  const heroRoute = parseHeroRoute(id);
  if (heroRoute) {
    renderedView = id;
    footer.hidden = isApp();
    renderCustomHeroes({main,user:currentUser,supabase,factions:armies,route:heroRoute,
      profileRoute:isApp() ? "#profile" : "#dashboard",requestLogin:()=>{matchReturnRoute=id;}});
    window.scrollTo(0,0);
    return;
  }
  if (isApp() && ["home", "games", "armies", "create", "profile"].includes(id)) { renderAppPage(id); window.scrollTo(0, 0); return; }
  if (id === "archive" || id === "my-games" || /^(report|edit-match)\//.test(id)) {
    renderedView = id;
    matchPage(id);
    window.scrollTo(0,0);
    return;
  }
  const gloryPlace=parseGloryPlaceRoute(id);
  if(gloryPlace){
    if(renderedView!==id)renderGloryPage(gloryPlace);
    window.scrollTo(0,0);
    return;
  }
  const pageViews = { account: renderAccount, dashboard: renderMemberDashboard, admin: renderAdmin, glory: renderGloryPage, privacy: renderPrivacy, reset: renderReset };
  if (pageViews[id]) {
    if (renderedView !== id) pageViews[id]();
    window.scrollTo(0, 0);
    return;
  }
  if (isApp() && (id === "heroes" || id === "contact")) {
    if (renderedView !== "app-first-game") {
      renderHome();
      main.replaceChildren(main.querySelector("#heroes"), main.querySelector("#contact"));
      renderProfile();
      renderedView = "app-first-game";
    }
    main.querySelector("#" + id).scrollIntoView({ block: "start" });
    return;
  }
  if (isApp()) { renderAppPage('home'); window.scrollTo(0,0); return; }
  if (renderedView !== "home") renderHome();
  if (id === "home") window.scrollTo(0, 0);
  else requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
}

document.addEventListener("click", (event) => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor) return;
  const target = anchor.getAttribute("href").slice(1);
  if (["account", "admin", "privacy", "reset", "home", "heroes", "games", "club", "contact", "beginner"].includes(target)) return;
});
window.addEventListener("hashchange", renderForHash);
// Keep the original route while the SDK tries to restore its saved session.
// Retry only unresolved startup sessions, not every authenticated request.
async function checkInitialSession() {
  if (authReady || authCheckPending) return;
  clearTimeout(authRetryTimer);
  authCheckPending = true;
  const version = authEventVersion;
  const result = await inspectSession(supabase.auth);
  authCheckPending = false;
  if (version === authEventVersion && !result.ready) {
    authCheckFailed = true;
    if (!renderedView || renderedView === "auth-reconnecting") renderForHash();
    if (!document.hidden && navigator.onLine !== false) {
      authRetryTimer = setTimeout(() => void checkInitialSession(), 30000);
    }
    return;
  }
  // A real SIGNED_OUT or a fresher SDK session event supersedes this read.
  if (version === authEventVersion) currentUser = result.user;
  authReady = true;
  authCheckFailed = false;
  renderedView = "";
  if (passwordRecoveryLanding || location.hash === "#reset") {
    location.hash = "reset";
  }
  if (currentUser) void loadCurrentStaff();
  renderForHash();
}
void checkInitialSession();
window.addEventListener("online", () => void checkInitialSession());
window.addEventListener("pageshow", () => void checkInitialSession());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void checkInitialSession();
});
supabase.auth.onAuthStateChange((event, session) => {
  // INITIAL_SESSION(null) also fires when an expired token cannot be refreshed
  // due to a network error. The explicit startup check distinguishes it from
  // an actual sign-out.
  if (event === "INITIAL_SESSION" && !session) return;
  if (event === "SIGNED_OUT" || session?.user) authEventVersion++;
  const previousMember = currentUser?.id;
  currentUser = session?.user || null;
  const memberId = currentUser?.id;
  const memberChanged = previousMember !== memberId;
  if (event === "PASSWORD_RECOVERY") recoveryMemberId = memberId ?? null;
  else if (recoveryMemberId && memberId !== recoveryMemberId) recoveryMemberId = null;
  if (memberChanged || !currentUser) {
    if (memberChanged) staffSessionVersion++;
    currentStaff = null;
    staffAccessError = null;
  }
  // Focus can re-emit SIGNED_IN for the same session. Don't remount a draft
  // or request staff data again just because its access token rotated.
  if (!memberChanged && (event === "TOKEN_REFRESHED" || event === "SIGNED_IN" || event === "INITIAL_SESSION")) return;
  const version = staffSessionVersion;
  // Let Supabase finish its auth event and release its session lock first.
  // Route rendering can also make authenticated requests, so defer it too.
  setTimeout(() => {
    if (version !== staffSessionVersion || currentUser?.id !== memberId) return;
    if (currentUser) void loadCurrentStaff();
    if (event === "PASSWORD_RECOVERY") {
      renderedView = "";
      location.hash = "reset";
      renderForHash();
    } else if (["#dashboard","#account","#admin"].includes(location.hash)) {
      if (memberChanged) renderedView = "";
      renderForHash();
    }
    else if (memberChanged &&
      (["#profile","#armies","#create","#glory","#my-games"].includes(location.hash) ||
        /^#(?:report|edit-match)\//.test(location.hash) ||
        parseHeroRoute(location.hash.slice(1)) || parseTableRoute(location.hash.slice(1)) ||
        parseGloryPlaceRoute(location.hash.slice(1)) || parseBattlePhotoRoute(location.hash.slice(1)) ||
        parseHeroDiaryRoute(location.hash.slice(1)))) {
      renderedView = "";
      renderForHash();
    }
  }, 0);
});

const appNav = document.createElement("nav");
appNav.className = "app-nav"; appNav.setAttribute("aria-label", "Navigazione app");
appNav.innerHTML = [["home","map","Mappa"],["games","calendar","Giornate"],["create","plus","Crea giornata"],["armies","shield","Armate"],["profile","user","Profilo"]].map(([route,glyph,label]) => `<a href="#${route}" data-route="${route}" class="${route === 'create' ? 'app-nav-create' : ''}"><span>${icon(glyph)}</span><small>${label}</small></a>`).join("");
document.body.append(appNav);
appDisplay.addEventListener('change', () => { renderedView = ''; renderForHash(); });
const appDate = value => new Intl.DateTimeFormat('it-IT', { weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', timeZone:'Europe/Rome' }).format(new Date(value));
let selectedVenue = '';

async function appEvents() {
  const events = [];
  for (let offset=0; ; offset+=100) {
    const {data,error} = await calendarPage(false,offset,100);
    if (error) return {data:null,error};
    events.push(...data);
    if (data.length < 100) return {data:events,error:null};
  }
}
async function loadHomeGames() {
  const target = main.querySelector("#events-list");
  const {data, error} = await appEvents();
  if (!target.isConnected) return;
  if (error) { target.textContent = "Giornate non disponibili."; return; }
  const roster = currentUser ? await gameRoster(data) : undefined;
  if (target.isConnected) target.innerHTML = data.length
    ? data.map(event => eventPreview(event, roster)).join("")
    : "<p>Nessuna giornata in programma.</p>";
}

function eventPreview(event, roster) {
  return `<article class="app-event"><div class="event-glyph">${icon('calendar')}</div><div><time datetime="${escapeHtml(event.starts_at)}">${escapeHtml(appDate(event.starts_at))}</time><h3>${escapeHtml(event.title)}</h3><p>${escapeHtml(event.venue)} · ${escapeHtml(event.army || 'Armata da definire')}</p>${roster !== undefined ? rosterLine(roster, event.id) : ''}${reportLink(event)}</div></article>`;
}
async function renderAppPage(route) {
  const token = appRenderToken;
  renderedView = `app-${route}`;
  footer.hidden = true;
  if (['armies','create','profile'].includes(route)) {
    if (!currentUser) { appReturnRoute = route; location.hash = 'account'; return; }
    await renderMemberDashboard(route);
    if (token !== appRenderToken) return;
    const titles = {armies:'Le mie armate.',create:'Crea giornata',profile:'Il mio profilo.'};
    const heading = main.querySelector('h1'); if(heading) heading.textContent = titles[route];
    const form = main.querySelector('#game-day-form');
    if(form && selectedVenue) form.elements.venue.value = selectedVenue;
    return;
  }
  if (route === 'games') {
    main.innerHTML = `<section class="app-games"><div class="app-section-heading"><h1>Giornate di gioco</h1></div>${calendarLinks}<div class="venue-filters" role="group" aria-label="Filtra per sede"><button class="selected" data-filter="">Tutte</button><button data-filter="Cappuccini">Cappuccini</button><button data-filter="Franchi">Franchi</button></div><div id="app-games-list" aria-live="polite"><p>Caricamento giornate…</p></div></section>`;
    const {data,error} = await appEvents(); if(token !== appRenderToken) return;
    const target = main.querySelector('#app-games-list');
    if(error) {target.innerHTML = `<p role="alert">Non riesco a caricare le giornate. Controlla la connessione.</p><button class="button secondary" id="retry-games">Riprova</button>`;document.querySelector('#retry-games').onclick=()=>renderAppPage('games');return;}
    let approved = false;
    if(currentUser) { const {data:profile} = await supabase.from('profiles').select('approved').eq('id',currentUser.id).maybeSingle();approved = profile?.approved || canManage(currentStaff,'events'); }
    if(token !== appRenderToken) return;
    let roster = approved ? await gameRoster(data) : undefined;
    let joins = roster || [];
    if(token !== appRenderToken) return;
    function paint(filter='') {
      const events=data.filter(e=>!filter||e.venue===filter);
      target.innerHTML = events.length ? events.map(e=>`<div class="app-game-row">${eventPreview(e, roster)}${approved?`<button type="button" class="button secondary" data-app-join="${e.id}" data-joined="${joins.some(j=>j.event_id===e.id&&j.user_id===currentUser.id)}">${joins.some(j=>j.event_id===e.id&&j.user_id===currentUser.id)?'Non partecipo':'Partecipo'}</button>`:''}</div>`).join('') : `<div class="app-empty app-empty-games"><div class="app-empty-copy"><h2>Nessuna giornata in programma${filter?' a '+escapeHtml(filter):''}.</h2></div><img class="app-empty-art app-empty-art--waystone" src="/decorations/ancient-waystone.png" alt="" aria-hidden="true" loading="lazy" decoding="async" /></div>`;
      if (events.length && !approved) target.insertAdjacentHTML('afterbegin', `<p class="join-note">${currentUser?'L’adesione si attiva dopo l’approvazione del club.':'<a href="#account">Accedi per partecipare</a>'}</p>`);
      target.querySelectorAll('[data-app-join]').forEach(button=>button.onclick=async()=>{
        if(!navigator.onLine){notify('Sei offline. Riconnettiti per aggiornare la partecipazione.');return;}
        button.disabled=true;
        const result = button.dataset.joined==='true' ? await supabase.from('attendance').delete().eq('event_id',button.dataset.appJoin).eq('user_id',currentUser.id) : await supabase.from('attendance').insert({event_id:button.dataset.appJoin,user_id:currentUser.id});
        if(result.error){notify('Partecipazione non aggiornata. Riprova.');button.disabled=false;return;}
        roster = await gameRoster(data);
        joins = roster || [];
        if (token !== appRenderToken) return;
        paint(filter);
      });
    }
    main.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{main.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('selected',b===button));paint(button.dataset.filter);});
    paint(); return;
  }
  main.innerHTML = `<section class="app-home"><div class="app-map"><h1 class="atlas-heading">Le sedi di Faenza</h1><div class="atlas-art"><img src="/mgm-realm-map.webp" alt="Atlante fantasy di Faenza: fortezze, fiume e due luoghi di ritrovo MGM" fetchpriority="high" /><button class="venue-pin pin-cappuccini" data-map-venue="Cappuccini" aria-expanded="false" aria-controls="venue-popup">${icon('pin')}<span>Cappuccini</span></button><button class="venue-pin pin-franchi" data-map-venue="Franchi" aria-expanded="false" aria-controls="venue-popup">${icon('pin')}<span>Franchi</span></button></div><div id="venue-popup" class="venue-popup" hidden></div></div><div class="app-home-body"><div class="app-section-heading"><h2>Prossime giornate</h2><a href="#games">Tutte le giornate</a></div><div id="app-next-events" aria-live="polite"><p>Caricamento delle giornate…</p></div>${homeDiceMarkup()}${homeArmyPanel()}<a class="app-glory-link" href="#glory">${icon("banner")}<span><strong>Path to Glory</strong><small>La storia della tua armata, partita dopo partita</small></span>${icon("arrow")}</a></div></section>`;
  bindArmyForm(main);
  bindHomeDice(main);
  let homeRoster;
  let events=[],loadError=false,loaded=false;
  const popup=main.querySelector('#venue-popup');
  function showVenue(venue) {
    selectedVenue=venue;
    main.querySelectorAll('[data-map-venue]').forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.mapVenue===venue)));
    const upcoming=events.filter(e=>e.venue===venue).slice(0,2);
    popup.hidden=false;
    popup.innerHTML=`<button class="popup-close" aria-label="Chiudi dettagli sede">×</button><h2>${escapeHtml(venue)}</h2>${!loaded?'<p>Caricamento giornate…</p>':loadError?'<p>Giornate non disponibili. Controlla la connessione.</p>':upcoming.length?upcoming.map(e=>`<p class="popup-event"><time datetime="${escapeHtml(e.starts_at)}">${escapeHtml(appDate(e.starts_at))}</time><strong>${escapeHtml(e.title)}</strong></p>${homeRoster !== undefined ? rosterLine(homeRoster,e.id) : ''}`).join(''):'<p>Nessuna giornata in programma.</p>'}<a class="text-link" href="#create">Proponi qui una giornata</a>`;
    popup.querySelector('.popup-close').onclick=()=>{popup.hidden=true;main.querySelectorAll('[data-map-venue]').forEach(b=>b.setAttribute('aria-expanded','false'));};
  }
  main.querySelectorAll('[data-map-venue]').forEach(button=>button.onclick=()=>showVenue(button.dataset.mapVenue));
  main.querySelector('.app-map').addEventListener('keydown',event=>{if(event.key==='Escape'){popup.querySelector('.popup-close')?.click();}});
  const result=await appEvents(); if(token!==appRenderToken)return;
  events=result.data || [];loadError=Boolean(result.error);
  homeRoster = currentUser ? await gameRoster(events) : undefined;
  if (token !== appRenderToken) return;
  loaded=true;
  const target=main.querySelector('#app-next-events');
  target.innerHTML=loadError?'<p role="alert">Le giornate non sono disponibili. Controlla la connessione e <a href="#games">riprova</a>.</p>':events.length?events.slice(0,2).map(event => eventPreview(event, homeRoster)).join(''):`<div class="app-empty app-empty-home"><div class="app-empty-copy"><p>Nessuna giornata in programma.</p></div><img class="app-empty-art app-empty-art--compass" src="/decorations/celestial-wayfinder.png" alt="" aria-hidden="true" loading="lazy" decoding="async" /></div>`;
  if(!popup.hidden)showVenue(selectedVenue);
}
window.addEventListener('offline',()=>{document.body.classList.add('is-offline');notify('Sei offline. La mappa resta disponibile; per salvare serve una connessione.');});
window.addEventListener('online',()=>{document.body.classList.remove('is-offline');if(isApp() && !document.querySelector('#mh-form, .tt-page, .match-form') && !parseBattlePhotoRoute(location.hash.slice(1)) && !parseHeroDiaryRoute(location.hash.slice(1))){renderedView='';renderForHash();}});

const romeDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year:"numeric", month:"2-digit", day:"2-digit" });
let displayedDate = romeDate.format(new Date());
function refreshCalendar() {
  const today = romeDate.format(new Date());
  if (document.hidden) return;
  const route = location.hash.slice(1) || "home";
  if (route === "games" || route === "archive") {
    if (route === "games" && !isApp() && main.querySelector("#events-list")) loadHomeGames();
    else renderForHash();
  } else if (route === "home" && !isApp() && main.querySelector("#events-list")) loadHomeGames();
  else if (route === "home" && isApp() && !main.querySelector(".home-armies[open]")) renderForHash();
  displayedDate = today;
}
document.addEventListener("visibilitychange", refreshCalendar);
setInterval(() => { if (displayedDate !== romeDate.format(new Date())) refreshCalendar(); }, 30000);
