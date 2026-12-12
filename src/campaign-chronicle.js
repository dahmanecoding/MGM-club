import { hasObjectiveResult } from "./tabletop-objectives.js";
import { gloryLocations } from "./glory-path.js";
import { battlePhotoThumb, bindDeferredBattlePhotos, mountBattlePhotoInbox } from "./battle-photo.js";

const locName = id => gloryLocations.find(x=>x.id===id)?.name ?? "Luogo della campagna";
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const pageSize = 8;
const entryFields = "match_id,location_id,recap,state,proposed_by,revision,correction,updated_at";
const wrap = (text,cls="") => `<p class="${cls}">${esc(text)}</p>`;
const dateText = value => value ? new Date(value).toLocaleDateString("it-IT",{dateStyle:"medium",timeZone:"Europe/Rome"}) : "";

export function chronicleMessage(error) {
  switch(error?.code) {
    case "CR001": return "La cronaca è cambiata. Riapri la pagina prima di riprovare.";
    case "CR002": return "Controlla il luogo e la lunghezza del testo della cronaca.";
    case "42501": return "Solo i soci approvati coinvolti nella partita possono aggiornare la cronaca.";
    default: return "Non è stato possibile aggiornare la cronaca. Riprova.";
  }
}

export function readChronicle(client,matchId){
  return client.from("battle_chronicles").select(entryFields).eq("match_id",matchId).maybeSingle();
}

export function chronicleReportFields(entry) {
  const values=gloryLocations.map(place=>`<option value="${esc(place.id)}"${entry?.location_id===place.id?" selected":""}>${esc(place.name)}</option>`).join("");
  const message=entry?.state==="confirmed" ? "Già pubblicata. Se modifichi il risultato o la cronaca, servirà una nuova conferma."
    : entry?.state==="changes" ? "È stata chiesta una correzione. Salva il referto per inviare una nuova proposta."
    : entry?.state==="pending" ? "Questa cronaca attende la conferma dell’altro giocatore."
    : "La battaglia comparirà sulla mappa solo dopo la conferma dell’altro giocatore.";
  return `<fieldset class="cc-report" data-chronicle-report hidden><legend>Cronache delle Terre Morenti</legend>
    <p>${message}</p>
    ${entry?.correction ? `<p class="cc-note"><strong>Correzione richiesta:</strong> ${esc(entry.correction)}</p>` : ""}
    <label>Luogo della battaglia<select name="chronicle_location"><option value="">Nessuno · solo nell’archivio</option>${values}</select></label>
    <label>Com’è andata? <span>(facoltativo)</span><textarea name="chronicle_recap" rows="3" maxlength="500" placeholder="Il momento che vale la pena ricordare…">${esc(entry?.recap)}</textarea></label>
    ${entry ? '<p class="cc-note">Per ritirare la cronaca dalla mappa, seleziona «Nessuno» e salva il referto.</p>' : ''}
  </fieldset>`;
}

export function bindChronicleReport(form,entry) {
  const section=form.querySelector("[data-chronicle-report]");
  if(!section)return;
  const glory=form.elements.is_path_to_glory;
  const location=form.elements.chronicle_location;
  const recap=form.elements.chronicle_recap;
  function sync(){
    section.hidden=!glory.checked;
    section.disabled=!glory.checked;
    recap.disabled=!location.value || !glory.checked;
  }
  location.addEventListener("change",sync);
  glory.addEventListener("change",sync);
  sync();
  if(entry?.state==="changes") section.querySelector(".cc-note")?.setAttribute("role","status");
}

export function reportChroniclePayload(form,entry) {
  const fields=form.elements;
  if(!fields.chronicle_location)return null;
  const location=fields.is_path_to_glory.checked ? fields.chronicle_location.value : "";
  if(!location && !entry)return null;
  return {p_location_id:location||null,p_recap:location ? fields.chronicle_recap.value.trim() : "",p_expected:entry?.revision??null};
}

function battleCard(row,{showLocation=true}={}) {
  const outcome=row.outcome==="draw" ? "Pareggio" : `Vince ${row.outcome==="a" ? row.army_a : row.army_b}`;
  return `<article class="cc-card">
    <p class="cc-card-meta">${showLocation ? `${esc(locName(row.location_id))} · ` : ""}${esc(row.venue)} · ${esc(dateText(row.played_at))}</p>
    <h3>${esc(row.army_a)} <span class="cc-score">${hasObjectiveResult(row) ? "contro" : `${esc(row.points_a)}–${esc(row.points_b)}`}</span> ${esc(row.army_b)}</h3>
    <p class="cc-outcome">${esc(outcome)}</p>
    ${row.recap ? wrap(row.recap,"cc-recap") : ""}
    ${battlePhotoThumb(row.photo_path)}
  </article>`;
}

export function mountChronicleFeed(target,client,{locationId=null,mineFilter=false}={}) {
  target.innerHTML=`${mineFilter ? '<label class="cc-filter"><input type="checkbox" name="chronicle_mine"> Solo le mie</label>' : ""}
    <div class="cc-list" data-items></div><p data-info role="status"></p><button class="button secondary" type="button" data-more hidden>Carica altre</button>`;
  const list=target.querySelector("[data-items]"), info=target.querySelector("[data-info]"), more=target.querySelector("[data-more]");
  const filter=target.querySelector("[name=chronicle_mine]");
  let offset=0, version=0;
  async function load(reset=false){
    if(reset){offset=0;list.replaceChildren();}
    const request=++version;
    const start=offset, mine=Boolean(filter?.checked);
    more.disabled=true;
    more.hidden=!start;
    info.textContent="Caricamento…";
    let response;
    try{
      const payload={p_location_id:locationId,p_mine:mine};
      response=await client.rpc("club_chronicle_photo_feed",payload).range(start,start+pageSize-1);
      // A preview or stale schema cache still has the tested V1 text feed.
      if(response.error?.code==="PGRST202" || response.error?.code==="42883")
        response=await client.rpc("club_chronicle_feed",payload).range(start,start+pageSize-1);
    }
    catch{response={error:true};}
    if(!target.isConnected || version!==request)return;
    more.disabled=false;
    if(response.error){
      info.textContent="Le cronache non sono disponibili in questo momento.";
      more.textContent="Riprova";more.hidden=false;return;
    }
    const rows=response.data??[];
    list.insertAdjacentHTML("beforeend",rows.map(row=>battleCard(row,{showLocation:!locationId})).join(""));
    bindDeferredBattlePhotos(list,client);
    info.textContent=!start&&!rows.length ? (mine?"Nessuna tua battaglia confermata.":"Nessuna battaglia confermata.") : "";
    offset+=rows.length;
    more.textContent="Carica altre";more.hidden=rows.length<pageSize;
  }
  if(filter)filter.onchange=()=>load(true);
  more.onclick=()=>load();
  void load();
}

export async function mountChronicleInbox(target,client,userId) {
  target.innerHTML='<h2>Cronache da rivedere</h2><section class="bp-inbox" data-photo-inbox hidden></section><div class="cc-list" data-inbox></div><p role="status" data-info>Caricamento…</p><button type="button" class="button secondary" data-more hidden>Carica altre</button>';
  const list=target.querySelector("[data-inbox]"), info=target.querySelector("[data-info]"), more=target.querySelector("[data-more]");
  let offset=0;
  void mountBattlePhotoInbox(target.querySelector("[data-photo-inbox]"),client);
  async function load(){
    more.disabled=true;
    const response=await client.from("battle_chronicles").select(`${entryFields},match:match_results(army_a,army_b,points_a,points_b,winner,player_a,player_b,day:game_days(venue,starts_at))`)
      .in("state",["pending","changes"]).order("updated_at",{ascending:false}).order("match_id").range(offset,offset+pageSize-1);
    if(!target.isConnected)return;
    more.disabled=false;
    if(response.error){info.textContent="Non riesco a caricare le cronache.";more.hidden=false;more.textContent="Riprova";return;}
    const rows=response.data??[];
    info.textContent=!offset&&!rows.length?"Nessuna cronaca in attesa.":"";
    more.hidden=rows.length<pageSize;
    more.textContent="Carica altre";
    offset+=rows.length;
    for(const entry of rows){
      const m=entry.match;
      if(!m)continue;
      const action=entry.state==="changes" ? "Correzione richiesta" : entry.proposed_by===userId ? "In attesa dell’altro giocatore" : "Da confermare";
      const item=document.createElement("section");
      item.className="cc-review";
      item.innerHTML=`<p class="cc-review-status">${action}</p>${battleCard({...m,...entry,venue:m.day?.venue,played_at:m.day?.starts_at,
        outcome:m.winner===null?"draw":m.winner===m.player_a?"a":"b"})}
        ${entry.correction ? `<p class="cc-note"><strong>Correzione:</strong> ${esc(entry.correction)}</p>` : ""}
        <a class="text-link" href="#edit-match/${esc(entry.match_id)}">Apri referto</a>
        ${action==="Da confermare" ? `<div class="cc-actions"><button class="button" type="button" data-confirm>Conferma cronaca</button>
          <details><summary>Chiedi correzione</summary><form><label>Cosa va corretto? <span>(facoltativo)</span><textarea rows="2" name="correction" maxlength="240"></textarea></label><button class="button secondary" type="submit">Invia richiesta</button></form></details></div>` : ""}
        <p role="status" data-review-info></p>`;
      list.append(item);
      const confirm=item.querySelector("[data-confirm]"), form=item.querySelector("form");
      if(!confirm)continue;
      const status=item.querySelector("[data-review-info]"), reject=form.querySelector("button");
      async function review(yes){
        if(confirm.disabled)return;
        confirm.disabled=reject.disabled=true;
        const {error}=await client.rpc("review_match_chronicle",{p_match_id:entry.match_id,p_revision:entry.revision,p_confirm:yes,p_correction:yes?"":form.elements.correction.value.trim()});
        if(!item.isConnected)return;
        if(error){
          status.textContent=chronicleMessage(error);
          confirm.disabled=reject.disabled=false;return;
        }
        item.querySelector(".cc-review-status").textContent=yes?"Confermata · visibile sulla mappa":"Correzione richiesta";
        item.querySelector(".cc-actions").remove();
        status.textContent=yes?"Cronaca pubblicata.":"Richiesta salvata.";
      }
      confirm.onclick=()=>review(true);
      form.onsubmit=event=>{event.preventDefault();void review(false);};
    }
  }
  more.onclick=load;
  await load();
}
