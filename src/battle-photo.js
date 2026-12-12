import { hasObjectiveResult } from "./tabletop-objectives.js";
import { gloryLocations } from "./glory-path.js";

export const BATTLE_PHOTO_BUCKET = "mgm-battle-photos";
export const BATTLE_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const MAX_EDGE = 1600;
const UUID_PART = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const photoPathPattern = new RegExp(`^${UUID_PART}\\.jpg$`);
const routePattern = new RegExp(`^battle-photo/(${UUID_PART})$`,"i");
const esc = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const locName = id => gloryLocations.find(x=>x.id===id)?.name ?? "Luogo della campagna";
const apiRow = response => Array.isArray(response.data) ? response.data[0] : response.data;

export function parseBattlePhotoRoute(route) {
  const match=routePattern.exec(route);
  return match ? {matchId:match[1].toLowerCase()} : null;
}

export function validBattlePhotoPath(path) {
  return typeof path==="string" && photoPathPattern.test(path);
}

export function battlePhotoError(error) {
  if(error?.code==="CP001") return "La foto è cambiata. Riapri la pagina prima di riprovare.";
  if(error?.code==="CP002") return "Il caricamento non è disponibile. Controlla la foto o rimuovi il caricamento precedente.";
  if(error?.code==="42501") return "Non puoi eseguire questa azione sulla foto.";
  return "Operazione non riuscita. Controlla la connessione e riprova.";
}

function toJpeg(canvas,quality) {
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob?.type==="image/jpeg" ? resolve(blob) : reject(new Error("conversion")),"image/jpeg",quality);
  });
}

// Decode and redraw pixels; uploading the resulting JPEG instead of the
// original strips EXIF (including GPS), filenames, and any embedded payload.
export async function makeBattlePhotoJpeg(file) {
  if(!file || file.size<1 || file.size>MAX_INPUT_BYTES) throw new Error("Scegli una foto da non più di 25 MB.");
  if(file.type && !/^image\/(?:jpeg|png|webp|heic|heif)$/i.test(file.type)) throw new Error("Scegli una foto JPEG, PNG, WebP o HEIC.");
  const source=URL.createObjectURL(file);
  const image=new Image();
  try{
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=()=>reject(new Error("Non riesco ad aprire questa foto. Prova con un JPEG o PNG."));
      image.src=source;
    });
    const ratio=Math.min(1,MAX_EDGE/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const ctx=canvas.getContext("2d",{alpha:false});
    if(!ctx)throw new Error("Non riesco a preparare la foto su questo dispositivo.");
    ctx.fillStyle="#ece7df";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [.84,.70,.55]){
      const jpeg=await toJpeg(canvas,quality);
      if(jpeg.size<=BATTLE_PHOTO_MAX_BYTES)return jpeg;
    }
    throw new Error("La foto è troppo grande. Prova con una foto più piccola.");
  }finally{URL.revokeObjectURL(source);}
}

export async function mountBattlePhotoImage(img,supabase,path) {
  if(!validBattlePhotoPath(path))return false;
  try {
    const {data,error}=await supabase.storage.from(BATTLE_PHOTO_BUCKET).download(path,{},{cache:"no-store"});
    if(error || !data || !img.isConnected)return false;
    const url=URL.createObjectURL(data);
    try {
      return await new Promise(resolve=>{
        img.addEventListener("load",()=>resolve(true),{once:true});
        img.addEventListener("error",()=>resolve(false),{once:true});
        img.src=url;
      });
    }finally{URL.revokeObjectURL(url);}
  } catch{return false;}
}

const mounted = new WeakSet();
export function bindDeferredBattlePhotos(container,supabase) {
  for(const img of container.querySelectorAll("img[data-battle-photo]")){
    if(mounted.has(img))continue;
    mounted.add(img);
    async function load(){
      if(!img.isConnected)return;
      const ok=await mountBattlePhotoImage(img,supabase,img.dataset.battlePhoto);
      if(!img.isConnected)return;
      if(ok)img.hidden=false;
      else img.remove();
    }
    if(!("IntersectionObserver" in window)){void load();continue;}
    const observer=new IntersectionObserver(entries=>{
      if(!img.isConnected){observer.disconnect();return;}
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void load();}
    },{rootMargin:"180px"});
    // An empty wrapper holds an intersection target until the image is loaded.
    observer.observe(img.parentElement);
  }
}

export function battlePhotoThumb(path) {
  if(!validBattlePhotoPath(path))return "";
  return `<div class="bp-thumb-wrap"><img class="bp-thumb" alt="Foto della battaglia" data-battle-photo="${esc(path)}" hidden></div>`;
}

export async function mountBattlePhotoInbox(target,client) {
  let response;
  try{response=await client.rpc("battle_photo_inbox").range(0,7);}
  catch{response={error:true};}
  if(!target.isConnected || response.error || !response.data?.length)return;
  target.hidden=false;
  target.innerHTML=`<h3>Foto da confermare</h3><ul>${response.data.map(row=>{
    if(!parseBattlePhotoRoute(`battle-photo/${row.match_id}`))return "";
    return `<li><a href="#battle-photo/${esc(row.match_id)}">${esc(row.army_a)} · ${esc(row.army_b)} <span>${esc(locName(row.location_id))}</span></a></li>`;
  }).join("")}</ul>`;
}

const visibleStates=new Set(["pending","confirmed","declined"]);
const statuses={
  uploading:"Caricamento non ancora inviato.",
  pending:"In attesa della conferma dell’altro giocatore.",
  confirmed:"Foto approvata. Compare sulla mappa solo quando anche la cronaca è confermata.",
  declined:"L’altro giocatore non ha approvato la foto.",
  removed:"Foto rimossa dalla cronaca."
};

export async function renderBattlePhoto({main,user,route,supabase,onLogin}) {
  const section=document.createElement("section");
  section.className="bp-page match-page";
  section.innerHTML='<a class="text-link" href="#my-games">← Le mie partite</a><h1>Foto della battaglia</h1><div data-bp-body></div><p data-bp-status role="status">Caricamento…</p>';
  main.replaceChildren(section);
  const root=section.querySelector("[data-bp-body]"), status=section.querySelector("[data-bp-status]");
  if(!user){
    status.textContent="";
    root.innerHTML='<p>Accedi per aprire la foto della battaglia.</p><a class="button" href="#account">Accedi</a>';
    root.querySelector("a").onclick=onLogin;
    return;
  }
  const b=supabase.storage.from(BATTLE_PHOTO_BUCKET);
  let current=null, busy=false, file=null, previewUrl=null, imageReady=false, selectionNonce=0;
  const revokePreview=()=>{if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}};
  async function get(){
    const response=await supabase.rpc("get_battle_photo",{p_match_id:route.matchId});
    if(!section.isConnected)return false;
    if(response.error) throw response.error;
    current=apiRow(response)??null;
    return true;
  }
  async function change(action){
    const response=await supabase.rpc("change_battle_photo",{p_match_id:route.matchId,p_action:action,p_expected:current?.revision??null});
    if(response.error)throw response.error;
    const row=apiRow(response);
    if(!row || !validBattlePhotoPath(row.object_path))throw new Error("invalid response");
    current={...current,...row,mine:action==="reserve" || current.mine};
    return row;
  }
  function message(value) {if(section.isConnected)status.textContent=value;}
  function lock(value){
    busy=value;
    for(const control of root.querySelectorAll("button,input"))control.disabled=value;
    if(!value)refreshButtons();
  }
  function refreshButtons(){
    const upload=root.querySelector("[data-bp-upload]"), confirm=root.querySelector("[data-bp-confirm]");
    if(upload)upload.disabled=busy || !file;
    if(confirm)confirm.disabled=busy || !imageReady;
    const decline=root.querySelector("[data-bp-decline]");
    if(decline)decline.disabled=busy || !imageReady;
  }
  async function mutate(fn) {
    if(busy)return;
    lock(true);
    try { await fn(); }
    catch(error) {
      const msg=battlePhotoError(error);
      try {await get(); if(section.isConnected)paint();} catch{}
      message(msg);
    } finally {if(section.isConnected)lock(false);}
  }
  async function remove() {
    await mutate(async()=>{
      const row=await change("remove");
      const result=await b.remove([row.object_path]);
      if(!section.isConnected)return;
      file=null;paint();
      if(result.error){message("La foto è nascosta. Riprova a eliminare il file dallo spazio privato.");return;}
      message("Foto rimossa.");
    });
  }
  function paint(){
    if(!section.isConnected)return;
    revokePreview();imageReady=false;
    if(!current){
      root.innerHTML='<p>Non c’è una cronaca attiva per questa partita. Aggiungi prima un luogo al referto Path to Glory.</p>';
      return;
    }
    const {state,mine}=current;
    const canChoose=!state || state==="removed" || state==="uploading"&&mine;
    const canReview=state==="pending"&&!mine;
    root.innerHTML=`<article class="bp-panel">
      <p class="bp-location">${esc(locName(current.location_id))}</p>
      <h2>${esc(current.army_a)} ${hasObjectiveResult(current) ? "contro" : `${esc(current.points_a)}–${esc(current.points_b)}`} ${esc(current.army_b)}</h2>
      <p>${statuses[state] ?? "Puoi aggiungere una sola foto a questa cronaca."}</p>
      ${visibleStates.has(state) ? '<img class="bp-large" alt="Foto della battaglia da rivedere" data-bp-current hidden><p data-bp-image-info>Caricamento foto…</p>' : ''}
      ${canChoose ? '<div class="bp-picker"><label>Scegli una foto <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" data-bp-input></label><p>Scegli una foto del tavolo senza volti o dati personali. Verrà mostrata solo ai soci approvati, dopo il consenso dell’altro giocatore.</p><img class="bp-large" alt="Anteprima privata della foto" data-bp-preview hidden><button type="button" class="button" data-bp-upload disabled>Invia per conferma</button></div>' : ''}
      ${canReview ? '<div class="bp-actions"><button type="button" class="button" data-bp-confirm disabled>Conferma foto</button><button type="button" class="button secondary" data-bp-decline disabled>Non approvare la foto</button></div>' : ''}
      ${mine && state && state!=="removed" ? '<button type="button" class="text-link" data-bp-remove>Rimuovi foto</button>' : ''}
      ${mine && state==="removed" ? '<button type="button" class="text-link" data-bp-remove>Completa eliminazione del file</button>' : ''}
      </article>`;
    const img=root.querySelector("[data-bp-current]");
    if(img){
      void mountBattlePhotoImage(img,supabase,current.object_path).then(ok=>{
        if(!img.isConnected)return;
        imageReady=ok;
        const label=root.querySelector("[data-bp-image-info]");
        if(ok){img.hidden=false;label.textContent="";}else label.textContent="Foto non disponibile. Riapri la pagina per riprovare.";
        refreshButtons();
      });
    }
    const field=root.querySelector("[data-bp-input]");
    if(field)field.onchange=async()=>{
      const nonce=++selectionNonce;
      file=null;refreshButtons();revokePreview();
      const preview=root.querySelector("[data-bp-preview]");preview.hidden=true;
      if(!field.files?.length){message("");return;}
      message("Preparazione della foto…");
      try {
        const jpeg=await makeBattlePhotoJpeg(field.files[0]);
        if(nonce!==selectionNonce||!field.isConnected)return;
        file=jpeg;
        const local=URL.createObjectURL(jpeg);
        previewUrl=local;
        preview.onload=preview.onerror=()=>{
          URL.revokeObjectURL(local);
          if(previewUrl===local)previewUrl=null;
        };
        preview.src=local;preview.hidden=false;
        message("Anteprima pronta. L’altro giocatore dovrà confermare.");
      } catch(error) {
        if(nonce!==selectionNonce||!field.isConnected)return;
        message(error.message || "Non riesco a preparare la foto.");
      }
      refreshButtons();
    };
    const upload=root.querySelector("[data-bp-upload]");
    if(upload)upload.onclick=()=>{
      if(!file)return;
      void mutate(async()=>{
        message("Caricamento della foto…");
        let row=current;
        if(!row.state || row.state==="removed")row=await change("reserve");
        const sent=await b.upload(row.object_path,file,{contentType:"image/jpeg",cacheControl:"0",upsert:false});
        if(sent.error)throw sent.error;
        await change("submit");
        if(!section.isConnected)return;
        file=null;paint();message("Foto inviata all’altro giocatore.");
      });
    };
    for(const [selector,action,success] of [
      ["[data-bp-confirm]","confirm","Foto approvata."],
      ["[data-bp-decline]","decline","Foto non approvata."]
    ]){
      const button=root.querySelector(selector);
      if(button)button.onclick=()=>{
        if(!imageReady)return;
        void mutate(async()=>{await change(action);paint();message(success);});
      };
    }
    const removeButton=root.querySelector("[data-bp-remove]");
    if(removeButton)removeButton.onclick=()=>{if(window.confirm("Rimuovere questa foto della battaglia?"))void remove();};
    refreshButtons();
  }
  try {
    await get();
    if(!section.isConnected)return;
    paint();message("");
  } catch { message("Non riesco ad aprire questa foto. Controlla la connessione e riprova."); }
}
