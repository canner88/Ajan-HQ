// Display identity is distinct from the provider's canonical name and ID.
// Never use displayAgentName for provider routing, Boss detection, or identity.
const clean=v=>typeof v==='string'?v.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,64):'';
const human=/^[\p{L}]+(?:[ -][\p{L}]+){0,2}$/u;
export function displayAgentName(a,fallback='Ajan'){
 const p=a?.profile??{};const alias=clean(p.displayName);
 if(alias&&human.test(alias))return alias;
 return clean(a?.name)||clean(p.name)||fallback;
}
export function displayAgentGreeting(a){const p=a?.profile??{},i=p.identity??{};return String(i.displayGreeting??i.greeting??'').replace(/[\p{Cc}\p{Cf}]/gu,'').slice(0,200);}
export function agentIntroAsset(a){
 const id=a?.id;if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id))return null;
 const p=a.profile??{},i=p.identity??{};
 // An older name-specific WAV must not be played under a new display name.
 if(p.displayName){return i.introNameCurrent===true&&i.introAsset===id+'-alias.wav'?i.introAsset:null;}
 return id+'.wav';
}
