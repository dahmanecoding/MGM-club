import { diaryUuid, escapeDiary as esc, heroDiaryPayload, fameCharacterKey, famePayload, fameBalance, fameRank } from "./hero-diary-data.js";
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
  panel.innerHTML=`<nav class="hd-nav" aria-label="Navigazione diario"><a href="#my-heroes">← I miei eroi</a><a href="#my-games">Le mie partite</a><a href="#glory">Mappa Path to Glory</a>${byHero?`<a href="#my-heroes/${esc(route.id)}">Warscroll</a>`:`<a href="#edit-match/${esc(route.id)}">Referto</a>`}</nav><h1>${byHero?"Diario dell’eroe":"Punti Fama e diario"}</h1><div class="hd-content"><p role="status">Caricamento…</p></div>`;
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
      : supabase.from("custom_heroes").select("id,name,abilities").eq("user_id",owner).order("name").order("id").limit(100)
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
   <div data-fame></div><div data-editor></div><p role="status" class="hd-status" data-status></p><div class="hd-list" data-list></div><button class="button secondary" type="button" data-more hidden>Carica altre</button>`;
  const editor=content.querySelector("[data-editor]"), list=content.querySelector("[data-list]");
  const more=content.querySelector("[data-more]"), status=content.querySelector("[data-status]");
  let offset=0, version=0;
  const fameHost=content.querySelector("[data-fame]");
  if(byHero)void mountHeroFame(fameHost,supabase,owner,fixed);
  else void mountMatchFame(fameHost,supabase,owner,fixed.id,available);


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

const fameTable="match_fame_ledger", fameTotals="match_fame_totals";
const totalFields="character_key,character_name,earned,spent";
const entryFields="id,character_key,character_name,earned,spent,spending";
const amount=value=>Number(value)||0;
const fameStats=totals=>{
  const rank=fameRank(totals?.earned);
  return `<p class="hd-fame-rank"><strong>${rank.label}</strong> · ${rank.next===null?"Rango massimo":`${rank.remaining} PF al prossimo rango`}</p><div class="hd-fame-stats"><div><strong>${amount(totals?.earned)}</strong><span>Guadagnati</span></div><div><strong>${amount(totals?.spent)}</strong><span>Spesi</span></div><div><strong>${fameBalance(totals??{})}</strong><span>Disponibili</span></div></div>`;
};

async function mountHeroFame(host,supabase,owner,hero){
  const {data,error}=await supabase.from(fameTotals).select(totalFields).eq("user_id",owner).eq("character_key",fameCharacterKey(hero.id,hero.name)).maybeSingle();
  if(!host.isConnected)return;
  host.innerHTML=`<section class="hd-card"><h3>Punti Fama · ${esc(hero.name)}</h3>${error?'<p role="alert">Saldo non disponibile.</p>':fameStats(data)}<p>Saldo delle partite registrate. <a href="#my-games">Apri una partita Path to Glory</a> per registrare entrate e spese.</p></section>`;
}

async function mountMatchFame(host,supabase,owner,matchId,heroes){
  const heroMap=new Map(heroes.map(h=>[fameCharacterKey(h.id,h.name),h]));
  const nameFor=row=>heroMap.get(row.character_key)?.name??row.character_name;
  const selectTotals=()=>supabase.from(fameTotals).select(totalFields).eq("user_id",owner).order("character_name").order("character_key").limit(500);
  let entries=[], totals=[], version=0;
  host.innerHTML=`<section class="hd-card hd-fame"><h3>Punti Fama</h3><p>Registrali per ogni personaggio che ha partecipato. Il saldo include le partite già registrate e resta privato.</p><div data-fame-rows></div><div data-fame-editor></div><p data-fame-status role="status"></p><button class="button secondary" type="button" data-fame-add hidden>+ Aggiungi personaggio</button></section>`;
  const list=host.querySelector("[data-fame-rows]"),editor=host.querySelector("[data-fame-editor]"),message=host.querySelector("[data-fame-status]"),add=host.querySelector("[data-fame-add]");
  async function load(){
    const token=++version;
    message.textContent="Caricamento…";
    add.hidden=true;
    const [saved,balances]=await Promise.all([
      supabase.from(fameTable).select(entryFields).eq("user_id",owner).eq("match_id",matchId).order("character_name").order("id").limit(500),
      selectTotals()
    ]);
    if(!host.isConnected||token!==version)return;
    if(saved.error||balances.error){
      message.textContent="Non riesco a caricare i Punti Fama.";
      add.hidden=false;add.textContent="Riprova";add.onclick=load;return;
    }
    entries=saved.data??[];totals=balances.data??[];
    list.replaceChildren();
    for(const entry of entries){
      const balance=totals.find(t=>t.character_key===entry.character_key)??entry;
      const card=document.createElement("article");
      card.className="hd-fame-character";
      card.innerHTML=`<h4>${esc(nameFor(entry))}</h4>${fameStats(balance)}
        <p>Questa partita: +${entry.earned} guadagnati · −${entry.spent} spesi</p>
        ${entry.spending?.length?`<ul>${entry.spending.map(s=>`<li>${esc(s.points)} PF — ${esc(s.target)}</li>`).join("")}</ul>`:""}
        <div class="hd-actions"><button class="text-link" type="button" data-edit>Modifica</button><button class="text-link" type="button" data-remove>Elimina</button></div>`;
      card.querySelector("[data-edit]").onclick=()=>paint(entry);
      card.querySelector("[data-remove]").onclick=async event=>{
        if(!window.confirm("Eliminare i Punti Fama di questo personaggio per questa partita?"))return;
        const button=event.currentTarget;button.disabled=true;
        const {data,error}=await supabase.from(fameTable).delete().eq("id",entry.id).eq("user_id",owner).select("id").maybeSingle();
        if(!host.isConnected)return;
        if(error||!data){message.textContent="Eliminazione non riuscita.";button.disabled=false;return;}
        editor.replaceChildren();await load();if(host.isConnected)message.textContent="Registro eliminato.";
      };
      list.append(card);
    }
    message.textContent=entries.length?"":"Nessun personaggio registrato per questa partita.";
    add.hidden=false;add.textContent="+ Aggiungi personaggio";add.onclick=()=>paint();
  }
  function paint(entry=null){
    const choices=new Map([...heroMap].map(([key,h])=>[key,{character_key:key,character_name:h.name}]));
    for(const t of totals)if(t.character_key.startsWith("name:")&&!choices.has(t.character_key))choices.set(t.character_key,t);
    const used=new Set(entries.map(e=>e.character_key));
    const spendSuggestions=[...new Set([...choices.values()].map(c=>c.character_name).concat(heroes.flatMap(h=>Array.isArray(h.abilities)?h.abilities.map(a=>a?.name):[])).filter(Boolean))];
    const available=[...choices.values()].filter(c=>!used.has(c.character_key));
    editor.innerHTML=`<form class="hd-form hd-fame-form"><h4>${entry?"Modifica "+esc(nameFor(entry)):"Registra personaggio"}</h4>
      ${entry?"":`<label>Personaggio<select name="character"><option value="">Nuovo personaggio (nome manuale)</option>${available.map(c=>`<option value="${esc(c.character_key)}">${esc(c.character_name)}</option>`).join("")}</select></label><label data-manual>Nome del personaggio<input name="character_name" maxlength="80" required placeholder="Usa lo stesso nome nelle prossime partite"></label>`}
      <label>Punti Fama guadagnati in questa partita<input name="earned" type="number" min="0" max="9999" step="1" required value="${entry?.earned??0}"></label>
      <h4>Spese di Punti Fama</h4><datalist id="fame-spend-targets">${spendSuggestions.map(name=>`<option value="${esc(name)}"></option>`).join("")}</datalist><div data-spend-list></div><button class="button secondary" type="button" data-add-spend>+ Aggiungi spesa</button>
      <div class="hd-actions"><button class="button" type="submit">Salva Punti Fama</button><button class="text-link" type="button" data-cancel>Annulla</button></div><p role="status" data-fame-edit-status></p>
    </form>`;
    const form=editor.querySelector("form"),spendList=form.querySelector("[data-spend-list]"),addSpend=form.querySelector("[data-add-spend]"),status=form.querySelector("[data-fame-edit-status]");
    const rowCount=()=>spendList.children.length;
    const updateAdd=()=>{addSpend.disabled=rowCount()>=32;};
    function spendRow(item={}){
      if(rowCount()>=32)return;
      const row=document.createElement("fieldset");row.className="hd-fame-spend";
      row.innerHTML=`<legend>Spesa</legend><label>Punti spesi<input name="points" type="number" min="1" max="9999" step="1" required value="${esc(item.points)}"></label><label>Abilità / personaggio destinatario<input name="target" list="fame-spend-targets" maxlength="180" required value="${esc(item.target)}" placeholder="Es. Colpo possente"></label><button class="text-link" type="button" data-remove-spend>Rimuovi spesa</button>`;
      row.querySelector("[data-remove-spend]").onclick=()=>{row.remove();updateAdd();};
      spendList.append(row);updateAdd();
    }
    for(const item of entry?.spending??[])spendRow(item);
    addSpend.onclick=()=>spendRow();
    form.querySelector("[data-cancel]").onclick=()=>editor.replaceChildren();
    if(!entry)form.elements.character.onchange=()=>{
      const manual=form.querySelector("[data-manual]"),input=form.elements.character_name;
      manual.hidden=Boolean(form.elements.character.value);input.disabled=manual.hidden;input.required=!manual.hidden;
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      const button=form.querySelector('[type="submit"]');
      if(button.disabled)return;
      const selection=entry??choices.get(form.elements.character?.value);
      const characterName=selection?.character_name??form.elements.character_name.value.trim();
      const characterKey=selection?.character_key??fameCharacterKey(null,characterName);
      if(!entry&&used.has(characterKey)){status.textContent="Personaggio già registrato. Usa Modifica.";return;}
      const spending=[...spendList.children].map(row=>({points:row.querySelector('[name="points"]').value,target:row.querySelector('[name="target"]').value}));
      const payload=famePayload({characterKey,characterName,earned:form.elements.earned.value,spending},{matchId});
      if(payload.error){status.textContent=payload.error;return;}
      button.disabled=true;status.textContent="Salvataggio…";
      try{
        const table=supabase.from(fameTable);
        const {data,error}=entry
          ? await table.update({earned:payload.entry.earned,spending:payload.entry.spending}).eq("id",entry.id).eq("user_id",owner).select("id").maybeSingle()
          : await table.insert(payload.entry).select("id").maybeSingle();
        if(!form.isConnected)return;
        if(error||!data){status.textContent=error?.code==="23505"?"Personaggio già registrato. Riapri la partita e usa Modifica.":"Salvataggio non riuscito. Riprova.";return;}
        editor.replaceChildren();await load();
        if(host.isConnected)message.textContent="Punti Fama salvati.";
      }catch{if(form.isConnected)status.textContent="Connessione non disponibile. Riprova.";}
      finally{if(form.isConnected)button.disabled=false;}
    };
    if(entry)form.elements.earned.focus();else form.elements.character.focus();
  }
  await load();
}
