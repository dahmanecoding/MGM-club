import { diaryUuid, escapeDiary as esc, heroDiaryPayload } from "./hero-diary-data.js";
import "./hero-diary.css";

export { parseHeroDiaryRoute } from "./hero-diary-data.js";

const notesFields="id,hero_id,match_id,campaign,renown_change,ability,battle_scar,notes,created_at,hero:custom_heroes(name),match:match_results(id,army_a,army_b,day:game_days(title,venue,starts_at))";
const matchFields="id,army_a,army_b,day:game_days(title,venue,starts_at)";
const pageSize=10;
const when=value=>value?new Date(value).toLocaleDateString("it-IT",{dateStyle:"medium",timeZone:"Europe/Rome"}):"";
const matchLabel=match=>[match.day?.title||[match.army_a,match.army_b].filter(Boolean).join(" contro ")||"Partita Path to Glory",match.day?.venue,when(match.day?.starts_at)].filter(Boolean).join(" · ");
const displayHero=(hero,fallback)=>hero?.name||fallback||"Eroe";
const noteText=(label,value)=>value?`<p><strong>${label}:</strong> ${esc(value)}</p>`:"";

export async function renderHeroDiary({main,user,route,supabase,onLogin}) {
  const byHero=route.mode==="hero";
  const panel=document.createElement("section");
  panel.className="hd-page";
  panel.innerHTML=`<nav class="hd-nav" aria-label="Navigazione diario"><a href="#my-heroes">← I miei eroi</a><a href="#my-games">Le mie partite</a>${byHero?`<a href="#my-heroes/${esc(route.id)}">Warscroll</a>`:`<a href="#edit-match/${esc(route.id)}">Referto</a>`}</nav><h1>Diario dell’eroe</h1><div class="hd-content"><p role="status">Caricamento…</p></div>`;
  main.replaceChildren(panel);
  const content=panel.querySelector(".hd-content");
  if(!user){
    content.innerHTML='<p>Accedi per aprire il tuo diario privato.</p><a class="button" href="#account" data-login>Accedi</a>';
    content.querySelector("[data-login]").onclick=onLogin;
    return;
  }
  const owner=user.id, myMatches=()=>supabase.from("match_results").select(matchFields).eq("is_path_to_glory",true).or(`player_a.eq.${owner},player_b.eq.${owner}`);
  const [context, choices]=await Promise.all([
    byHero ? supabase.from("custom_heroes").select("id,name").eq("id",route.id).eq("user_id",owner).maybeSingle()
      : myMatches().eq("id",route.id).maybeSingle(),
    byHero ? myMatches().order("created_at",{ascending:false}).order("id").limit(50)
      : supabase.from("custom_heroes").select("id,name").eq("user_id",owner).order("name").order("id").limit(100)
  ]);
  if(!panel.isConnected)return;
  if(context.error||choices.error){
    content.innerHTML='<p role="alert">Non riesco a caricare il diario.</p><button class="button secondary" type="button" data-retry>Riprova</button>';
    content.querySelector("[data-retry]").onclick=()=>renderHeroDiary({main,user,route,supabase,onLogin});
    return;
  }
  if(!context.data){
    content.innerHTML=`<p>${byHero?"Questo warscroll non è disponibile.":"Questo referto Path to Glory non è disponibile."}</p>`;
    return;
  }

  const fixed=context.data, available=choices.data??[];
  content.innerHTML=`<header class="hd-header"><h2>${esc(byHero?displayHero(fixed):matchLabel(fixed))}</h2><p>Appunti privati, visibili solo a te. Non modificano il warscroll né il percorso sulla mappa.</p></header>
   <div data-editor></div><p role="status" class="hd-status" data-status></p><div class="hd-list" data-list></div><button class="button secondary" type="button" data-more hidden>Carica altre</button>`;
  const editor=content.querySelector("[data-editor]"), list=content.querySelector("[data-list]");
  const more=content.querySelector("[data-more]"), status=content.querySelector("[data-status]");
  let offset=0, version=0;

  function noteCard(note){
    const article=document.createElement("article");
    const hasRenown=Number.isInteger(note.renown_change), renown=hasRenown?(note.renown_change>0?"+":"")+String(note.renown_change):"";
    article.className="hd-card";
    article.innerHTML=`<header><p class="hd-meta">${esc(note.campaign)} · ${esc(when(note.created_at))}</p><h3>${byHero?"Appunto":esc(displayHero(note.hero))}</h3></header>
      ${hasRenown?noteText("Renown",renown):""}${noteText("Nuova abilità",note.ability)}${noteText("Cicatrice di battaglia",note.battle_scar)}
      ${note.notes?`<p class="hd-notes">${esc(note.notes)}</p>`:""}
      <div class="hd-actions">
        ${byHero&&note.match?.id?`<a href="#edit-match/${esc(note.match.id)}">${esc(matchLabel(note.match))}</a>`:""}
        ${!byHero?`<a href="#my-heroes/${esc(note.hero_id)}">Warscroll</a>`:""}
        <button class="text-link" type="button" data-edit>Modifica</button>
        <button class="text-link" type="button" data-delete>Elimina</button>
      </div>`;
    article.querySelector("[data-edit]").onclick=()=>paintEditor(note,true);
    const remove=article.querySelector("[data-delete]");
    remove.onclick=async()=>{
      if(!window.confirm("Eliminare questo appunto privato?"))return;
      remove.disabled=true;
      const {data,error}=await supabase.from("hero_campaign_notes").delete().eq("id",note.id).eq("user_id",owner).select("id").maybeSingle();
      if(!panel.isConnected)return;
      if(error||!data){status.textContent="Non riesco a eliminare l’appunto.";remove.disabled=false;return;}
      paintEditor();
      await load(true);
      if(panel.isConnected)status.textContent="Appunto eliminato.";
    };
    return article;
  }

  async function load(reset=false){
    if(reset){offset=0;list.replaceChildren();}
    const request=++version;
    more.disabled=true;
    status.textContent="Caricamento appunti…";
    const {data,error}=await supabase.from("hero_campaign_notes").select(notesFields).eq("user_id",owner)
      .eq(byHero?"hero_id":"match_id",route.id).order("created_at",{ascending:false}).order("id").range(offset,offset+pageSize-1);
    if(!panel.isConnected||request!==version)return;
    more.disabled=false;
    if(error){status.textContent="Non riesco a caricare gli appunti.";more.hidden=false;more.textContent="Riprova";return;}
    const rows=data??[];
    status.textContent=!offset&&!rows.length?"Nessun appunto ancora.":"";
    rows.forEach(note=>list.append(noteCard(note)));
    offset+=rows.length;
    more.hidden=rows.length<pageSize;more.textContent="Carica altre";
  }

  function paintEditor(note=null,focus=false){
    if(!byHero&&!available.length&&!note){
      editor.innerHTML='<p>Crea prima un eroe per annotare questa partita.</p><a class="button secondary" href="#my-heroes/new">Crea eroe</a>';
      return;
    }
    const matchId=note?.match_id??"";
    const matchOptions=byHero?available.map(m=>`<option value="${esc(m.id)}"${m.id===matchId?" selected":""}>${esc(matchLabel(m))}</option>`).join(""):"";
    const missingOption=byHero&&matchId&&!available.some(m=>m.id===matchId)?`<option value="${esc(matchId)}" selected>${esc(matchLabel(note.match??{}))}</option>`:"";
    editor.innerHTML=`<form class="hd-form">
      <h3>${note?"Modifica appunto":"Nuovo appunto"}</h3>
      ${byHero?`<label>Partita Path to Glory <span>(facoltativa)</span><select name="match_id"><option value="">Nessuna partita collegata</option>${matchOptions}${missingOption}</select></label>`
      : note?`<p>Eroe: ${esc(displayHero(note.hero))}</p>`:`<label>Eroe<select name="hero_id" required><option value="">Scegli un eroe</option>${available.map(hero=>`<option value="${esc(hero.id)}">${esc(hero.name)}</option>`).join("")}</select></label>`}
      <label>Campagna<input name="campaign" maxlength="100" required value="${esc(note?.campaign??"Terre Morenti")}"></label>
      <label>Variazione di Renown <span>(facoltativa)</span><input type="number" name="renown_change" min="-999" max="999" step="1" value="${esc(note?.renown_change)}"></label>
      <label>Nuova abilità <span>(facoltativa)</span><input name="ability" maxlength="180" value="${esc(note?.ability)}"></label>
      <label>Cicatrice di battaglia <span>(facoltativa)</span><input name="battle_scar" maxlength="180" value="${esc(note?.battle_scar)}"></label>
      <label>Appunti <span>(facoltativi)</span><textarea rows="4" name="notes" maxlength="1600">${esc(note?.notes)}</textarea></label>
      <div class="hd-actions"><button class="button" type="submit">Salva appunto</button>${note?'<button class="button secondary" type="button" data-cancel>Annulla</button>':""}</div>
      <p role="status" data-editor-status></p>
    </form>`;
    const form=editor.querySelector("form"), result=form.querySelector("[data-editor-status]");
    editor.querySelector("[data-cancel]")?.addEventListener("click",()=>paintEditor(null,true));
    if(focus) form.elements.campaign.focus();
    form.onsubmit=async event=>{
      event.preventDefault();
      const submit=form.querySelector('[type="submit"]');
      if(submit.disabled)return;
      const fields=Object.fromEntries(new FormData(form));
      const heroId=byHero?route.id:note?.hero_id??fields.hero_id;
      const matchId=byHero?fields.match_id:route.id;
      const {entry,error:clientError}=heroDiaryPayload(fields,{heroId,matchId});
      if(clientError){result.textContent=clientError;return;}
      submit.disabled=true;
      const table=supabase.from("hero_campaign_notes");
      let response;
      if(note){
        const {hero_id,...changes}=entry;
        response=await table.update(changes).eq("id",note.id).eq("user_id",owner).select("id").maybeSingle();
      }else response=await table.insert(entry).select("id").maybeSingle();
      if(!form.isConnected)return;
      if(response.error||!response.data){result.textContent="Non riesco a salvare l’appunto. Verifica che il warscroll e la partita siano disponibili.";submit.disabled=false;return;}
      paintEditor();
      await load(true);
      if(panel.isConnected)status.textContent="Appunto salvato.";
    };
  }
  more.onclick=()=>load();
  paintEditor();
  await load();
}
