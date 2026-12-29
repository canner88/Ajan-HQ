import {classifyOfficeMotion,OFFICE_PROCEDURAL_GAPS,OFFICE_MOTION_PRIORITY} from './office-motion-catalog.mjs';
// Event-driven office animation director. No task dispatch, no synthesized work or meetings.
const terminalKinds=new Set(['completed','failed','interrupted']);
const phases=new Set(['idle','working','waiting','unknown']);
const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const hash=s=>Array.from(String(s??'')).reduce((h,c)=>((h<<5)-h+c.charCodeAt(0))>>>0,0);
const BASE_MOTION_POLICY=Object.freeze({
 disconnected:{pose:'queued',priority:100,context:'desk',label:'Bağlantı yok'},
 walking:{pose:null,priority:95,context:'route',label:'Güvenli yürüyüş / geçiş'},
 speaking:{pose:'queued',priority:90,context:'interaction',label:'Sesli konuşma'},
 listening:{pose:'queued',priority:85,context:'interaction',label:'Dinleme'},
 working:{pose:'running',priority:80,context:'desk',label:'Görev / klavye'},
 waiting:{pose:'blocked',priority:60,context:'desk',label:'Bekleme'},
 completed:{pose:'done',priority:70,context:'desk',label:'Doğrulanmış görev bitişi'},
 failed:{pose:'blocked',priority:70,context:'desk',label:'Doğrulanmış hata tepkisi'},
 interrupted:{pose:'review',priority:70,context:'desk',label:'Durdurulan görev'},
 idle:{pose:'queued',priority:20,context:'desk',label:'Doğal bekleme'}
});
const semanticGroups=Object.freeze({"disconnected":["safety",null,"hold-pose"],"walking":["ordinary-walking","standard_walk","turn-start-stop"],"speaking":["conversation-gesture",null,"speech-listening"],"listening":["conversation-gesture",null,"speech-listening"],"working":["work",null,"work-typing"],"waiting":["seated-idle",null,"seated-idle"],"completed":["celebration",null,"seated-idle"],"failed":["safety",null,"seated-idle"],"interrupted":["safety",null,"seated-idle"],"idle":["seated-idle",null,"seated-idle"]});
const truth=Object.freeze({
 disconnected:{activity:'unavailable',evidence:'provider-disconnected-or-unknown',simulated:false,taskKindVerified:false},
 walking:{activity:'office-navigation',evidence:'local-navigation',simulated:true,taskKindVerified:false},
 speaking:{activity:'local-audio',evidence:'local-audio-playback',simulated:false,taskKindVerified:false},
 listening:{activity:'local-focus',evidence:'local-interaction-focus',simulated:false,taskKindVerified:false},
 working:{activity:'work',evidence:'connected-working-phase',simulated:false,taskKindVerified:false},
 waiting:{activity:'waiting',evidence:'connected-waiting-phase',simulated:false,taskKindVerified:false},
 completed:{activity:'task-terminal',evidence:'verified-terminal-event',simulated:false,taskKindVerified:false},
 failed:{activity:'task-terminal',evidence:'verified-terminal-event',simulated:false,taskKindVerified:false},
 interrupted:{activity:'task-terminal',evidence:'verified-terminal-event',simulated:false,taskKindVerified:false},
 idle:{activity:'idle',evidence:'connected-idle-phase',simulated:true,taskKindVerified:false}
});
export const MOTION_POLICY=Object.freeze(Object.fromEntries(Object.entries(BASE_MOTION_POLICY).map(([state,base])=>{
 const [category,candidate,procedure]=semanticGroups[state],row=candidate?classifyOfficeMotion(candidate):null;
 return [state,Object.freeze({...base,...truth[state],category:row?.category??category,libraryCandidate:row?.id??null,procedure,procedureSource:OFFICE_PROCEDURAL_GAPS[procedure]?.source??'calibrated office pose',candidateRequiresValidation:!!row,policyPriority:state==='walking'?OFFICE_MOTION_PRIORITY.route:state==='working'?OFFICE_MOTION_PRIORITY.actualWork:state==='speaking'||state==='listening'?OFFICE_MOTION_PRIORITY.actualSpeech:state==='completed'?OFFICE_MOTION_PRIORITY.verifiedTerminal:state==='disconnected'?OFFICE_MOTION_PRIORITY.safety:OFFICE_MOTION_PRIORITY.idle})];
})));
export function createMotionDirector({clock=()=>performance.now(),wall=()=>Date.now()}={}){
 const state=new Map();let connected=false;
 function clear(){state.clear();connected=false}
 function get(id,now){let s=state.get(id);if(!s){s={phase:null,since:now,first:true,attention:false,seen:new Set(),pending:null,oneShot:null,visitAfter:now+25000+hash(id)%20000,reactAfter:now};state.set(id,s)}return s}
 function remember(s,e){if(s.seen.has(e.id))return false;s.seen.add(e.id);while(s.seen.size>24)s.seen.delete(s.seen.values().next().value);return true}
 function observe(input){
  const now=clock(),id=input?.id;
  if(!input?.connected||typeof id!=='string'||!id){if(connected)clear();return MOTION_POLICY.disconnected}
  connected=true;const s=get(id,now),phase=phases.has(input.phase)?input.phase:'unknown';s.attention=!!(input.travel||input.speaking||input.listening);
  if(phase!==s.phase){s.phase=phase;s.since=now;if(phase==='idle')s.visitAfter=Math.max(s.visitAfter,now+25000+hash(id)%20000);if(phase==='working')s.oneShot=null}
  const e=input.terminalEvent;
  if(e&&typeof e.id==='string'&&/^[a-f0-9]{24}$/.test(e.id)&&terminalKinds.has(e.kind)&&Number.isFinite(e.at)&&e.at<=wall()+1000&&wall()-e.at<45000){
   if(remember(s,e)&&!s.first)s.pending={kind:e.kind,until:now+12000};
  }
  s.first=false;
  if(s.pending&&now>s.pending.until)s.pending=null;
  if(s.oneShot&&now>=s.oneShot.until)s.oneShot=null;
  if(input.travel){s.oneShot=null;return MOTION_POLICY.walking}
  if(input.speaking){s.oneShot=null;return MOTION_POLICY.speaking}
  if(input.listening){s.oneShot=null;return MOTION_POLICY.listening}
  if(phase==='working'){s.oneShot=null;return MOTION_POLICY.working}
  if(phase==='unknown'){s.pending=null;s.oneShot=null;return MOTION_POLICY.disconnected}
  if(s.pending&&now>=s.reactAfter){const kind=s.pending.kind;s.pending=null;s.oneShot={kind,until:now+2600};s.reactAfter=now+20000;s.visitAfter=Math.max(s.visitAfter,now+15000)}
  if(s.oneShot)return MOTION_POLICY[s.oneShot.kind];
  return MOTION_POLICY[phase]??MOTION_POLICY.idle;
 }
 function canVisit(id){const s=state.get(id);return connected&&s?.phase==='idle'&&!s.attention&&!s.oneShot&&!s.pending&&clock()>=s.visitAfter;}
 function startVisit(id){const s=state.get(id);if(s)s.visitAfter=clock()+85000+hash(id)%30000}
 function retain(ids){const live=new Set(ids);for(const id of state.keys())if(!live.has(id))state.delete(id)}
 return {observe,canVisit,startVisit,clear,retain,states:()=>state.size};
}

