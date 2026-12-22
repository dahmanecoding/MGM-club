const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const diaryUuid = value => typeof value === "string" && uuidPattern.test(value);
export const escapeDiary = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

export function parseHeroDiaryRoute(route) {
  const match=/^hero-diary\/(?:(match)\/)?([\da-f-]+)$/i.exec(route);
  if(!match || !diaryUuid(match[2]))return null;
  return {mode:match[1]?"match":"hero",id:match[2].toLowerCase()};
}

export function heroDiaryPayload(values,{heroId,matchId=null}={}) {
  const text=(key,max)=>String(values[key]??"").trim().slice(0,max);
  const number=String(values.renown_change??"").trim();
  const renown=number===""?null:Number(number);
  const entry={
    hero_id:heroId, match_id:matchId||null, campaign:text("campaign",100),
    renown_change:renown, ability:text("ability",180), battle_scar:text("battle_scar",180), notes:text("notes",1600)
  };
  if(!diaryUuid(heroId)||(matchId&&!diaryUuid(matchId)))return {error:"Scegli un eroe e una partita validi."};
  if(!entry.campaign)return {error:"Inserisci il nome della campagna."};
  if(number!==""&&(!/^[+-]?\d+$/.test(number)||!Number.isInteger(renown)||Math.abs(renown)>999))return {error:"Inserisci una variazione di Renown intera tra −999 e +999."};
  if(renown===null&&!entry.ability&&!entry.battle_scar&&!entry.notes)return {error:"Aggiungi almeno un appunto, una variazione di Renown, un’abilità o una cicatrice."};
  return {entry};
}

export const fameCharacterKey=(heroId,name)=>diaryUuid(heroId)?`hero:${heroId.toLowerCase()}`:`name:${String(name??"").trim().toLowerCase()}`;
const fameInteger=(value,min)=>/^\d{1,4}$/.test(String(value??"").trim()) && Number(value)>=min && Number(value)<=9999;
export function famePayload({earned,characterName,characterKey,spending=[]},{matchId}={}){
  const name=String(characterName??"").trim();
  if(!diaryUuid(matchId)||!name||name.length>80||typeof characterKey!=="string"||characterKey.length>100||
     !(characterKey.startsWith("hero:")&&diaryUuid(characterKey.slice(5))||characterKey===fameCharacterKey(null,name)))
    return {error:"Scegli un personaggio valido e la sua partita."};
  if(!fameInteger(earned,0))return {error:"Inserisci i Punti Fama guadagnati (da 0 a 9999)."};
  if(!Array.isArray(spending)||spending.length>32)return {error:"Puoi registrare fino a 32 spese per personaggio e partita."};
  const items=[];
  for(const row of spending){
    const target=String(row.target??"").trim();
    if(!fameInteger(row.points,1)||!target||target.length>180)return {error:"Per ogni spesa indica i punti e l’abilità o il personaggio destinatario."};
    items.push({points:Number(row.points),target});
  }
  return {entry:{match_id:matchId,character_key:characterKey,character_name:name,earned:Number(earned),spending:items}};
}
export const fameBalance=({earned=0,spent=0}={})=>Number(earned)-Number(spent);

// Rank is cumulative fame gained; spending never reduces rank.
export function fameRank(earned=0){
  const n=Number(earned);
  const total=Number.isFinite(n)&&n>=0?Math.floor(n):0;
  if(total>=45)return {label:"Legendary",next:null,remaining:0};
  const [label,next]=total>=30?["Possente",45]:total>=15?["Elite",30]:total>=5?["Aspiring",15]:["Senza rango",5];
  return {label,next,remaining:next-total};
}
