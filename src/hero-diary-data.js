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
