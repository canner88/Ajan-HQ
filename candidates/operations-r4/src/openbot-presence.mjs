import {DatabaseSync} from 'node:sqlite';
import {lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
const query=`
SELECT a.agent_id, json_extract(a.agent_json,'$.name') AS name,
 json_extract(a.agent_json,'$.spokenVoice') AS spoken_voice,
 EXISTS(SELECT 1 FROM projection_threads h JOIN projection_turns t ON t.turn_id=h.active_turn_id AND t.thread_id=h.thread_id WHERE h.agent_id=a.agent_id AND t.status='running') AS active,
 EXISTS(SELECT 1 FROM agent_waits w WHERE w.agent_id=a.agent_id AND w.woken_at IS NULL) AS waiting,
 EXISTS(SELECT 1 FROM projection_threads h WHERE h.agent_id=a.agent_id AND h.active_turn_id IS NOT NULL) AS has_active
 FROM projection_agents a
 WHERE json_valid(a.agent_json) AND json_extract(a.agent_json,'$.hiddenAt') IS NULL
 ORDER BY a.sort_order,a.agent_id LIMIT 200
`;
const empty=(status,now)=>({status,observedAt:new Date(now).toISOString(),agents:[],source:'openbot-local-db',dispatch:false});
export function readOpenBotPresence(file,now=Date.now()){
 if(!file)return empty('not-configured',now);
 let db;
 try{
  const s=lstatSync(file);if(!s.isFile()||s.isSymbolicLink())return empty('unavailable',now);
  db=new DatabaseSync(file,{readOnly:true,timeout:500});
  db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF;');
  // Only recent terminal metadata is projected. No prompt, result or raw turn ID leaves the DB.
  const terminal=new Map();
  try{const recent=db.prepare("SELECT h.agent_id,t.turn_id,t.status,t.completed_at FROM projection_turns t JOIN projection_threads h ON t.thread_id=h.thread_id WHERE t.status IN ('completed','failed','interrupted') AND t.completed_at>=? AND t.completed_at<=? ORDER BY t.completed_at DESC LIMIT 200").all(new Date(now-45000).toISOString(),new Date(now+1000).toISOString());for(const r of recent){const at=Date.parse(r.completed_at);if(!terminal.has(r.agent_id)&&Number.isFinite(at)&&at>=now-45000&&at<=now+1000)terminal.set(r.agent_id,{id:createHash('sha256').update(String(r.agent_id)+':'+String(r.turn_id)).digest('hex').slice(0,24),kind:r.status,at})}}catch{}
  const agents=db.prepare(query).all().map(r=>({
   id:createHash('sha256').update(String(r.agent_id)).digest('hex').slice(0,24),
   name:typeof r.name==='string'?r.name.replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,64)||'Ajan':'Ajan',
   voice:typeof r.spoken_voice==='string'&&/^[MF][1-5]$/.test(r.spoken_voice)?r.spoken_voice:null,
   phase:r.waiting?'waiting':r.active?'working':r.has_active?'unknown':'idle',terminalEvent:terminal.get(r.agent_id)??null
  }));
  return {...empty('connected',now),agents};
 }catch{return empty('unavailable',now)}finally{db?.close()}
}
