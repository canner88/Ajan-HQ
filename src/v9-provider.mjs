// Original adapter for the documented OpenAI Codex exec JSONL event protocol.
// It receives only explicitly supplied stdin, never executes a command or opens a provider session.
import {createHash} from 'node:crypto';
import {TextDecoder} from 'node:util';
const own=(o,k)=>Object.hasOwn(o,k), object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const fail=(test,why)=>{if(test)throw Error(why)};
export const MAX_LINE_BYTES=2_000_000,MAX_STREAM_BYTES=64_000_000,MAX_LINES=10_000;
const categories=Object.freeze({command_execution:'shell',file_change:'edit',mcp_tool_call:'api',tool_call:'other',web_search:'search',collab_tool_call:'agent',sub_agent_activity:'agent'});
const knownStatus=new Set(['in_progress','completed','failed','declined','interrupted']);
function validCount(v){return Number.isSafeInteger(v)&&v>=0&&v<=1e10}
export function codexRunId(threadId){
 fail(typeof threadId!=='string'||threadId.length<1||threadId.length>200||/\s|[\u0000-\u001f]/.test(threadId),'Invalid thread identifier');
 return 'codex-'+createHash('sha256').update(threadId).digest('hex').slice(0,32);
}
function measuredUsage(value){
 if(!object(value))return null;
 const out={basis:'provider-cumulative'};
 for(const [provider,internal] of [['input_tokens','inputTokens'],['output_tokens','outputTokens'],['cached_input_tokens','cachedInputTokens']]){
  if(!own(value,provider)||value[provider]===null)continue;
  if(!validCount(value[provider]))return null;
  out[internal]=value[provider];
 }
 if(Object.keys(out).length===1||(out.inputTokens!==undefined&&out.cachedInputTokens!==undefined&&out.cachedInputTokens>out.inputTokens))return null;
 // This adapter never calculates monetary cost; cache writes and reasoning are not added again.
 return out;
}
export function createCodexEventAdapter(taskId,{clock=()=>Date.now(),recordedAt=null}={}){
 fail(typeof taskId!=='string'||!(/^[a-z][a-z0-9-]{1,79}$/).test(taskId),'Invalid portfolio task ID');
 if(recordedAt!==null){
  fail(typeof recordedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(recordedAt),'Invalid historical timestamp');
  const stamp=Date.parse(recordedAt);fail(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,19)!==recordedAt.slice(0,19)||stamp>clock()-120_001,'Historical time must be at least two minutes old');
 }
 let runId=null,started=false,terminal=null,lines=0,ignored=0,invalidUsage=0,lastAt=0;
 function event(kind,line,index,extra={}){
  const at=recordedAt===null?Math.max(lastAt,clock()):Date.parse(recordedAt);lastAt=at;
  // The ID is deterministic for exact replay (event sequence is independent of receipt time).
  return {eventId:'codex-event-'+line+'-'+index,source:'codex-cli',runId,taskId,sequence:line*3+index,observedAt:new Date(at).toISOString(),kind,...extra};
 }
 function consume(raw){
  const line=++lines;fail(line>MAX_LINES||!object(raw)||typeof raw.type!=='string','Malformed JSONL event');
  // No object, string field or provider ID is ever returned or kept beyond safe fields.
  const emit=(kind,extra={})=>[event(kind,line,0,extra)];
  const skip=()=>{ignored++;return []};
  if(raw.type==='thread.started'){
   fail(runId!==null,'Only one fresh thread per import');runId=codexRunId(raw.thread_id);return emit('join');
  }
  fail(!runId,'Expected documented thread.started first');
  if(terminal!==null){
   // A known terminal event seals this single turn. Do not accidentally accept a resumed or spliced stream.
   fail(['turn.started','turn.completed','turn.failed','item.started','item.updated','item.completed'].includes(raw.type),'Multiple or post-terminal turns are unsupported');
   return skip();
  }
  if(raw.type==='turn.started'){fail(started,'Only one turn per fresh import');started=true;return emit('start')}
  if(raw.type==='turn.completed'){
   fail(!started,'Turn completion without start');terminal='completed';
   const usage=measuredUsage(raw.usage);if(!usage)invalidUsage++;
   return emit('finish',usage?{usage}:{});
  }
  if(raw.type==='turn.failed'){
   fail(!started,'Turn failure without start');terminal='failed';return emit('failure',{errorCode:'provider',severity:'major'});
  }
  if(raw.type==='error')return emit('failure',{errorCode:'provider',severity:'moderate'});
  if(!['item.started','item.updated','item.completed'].includes(raw.type))return skip();
  fail(!started||!object(raw.item)||typeof raw.item.type!=='string','Malformed turn item');
  const item=raw.item;
  if(item.type==='reasoning')return raw.type==='item.started'?emit('think'):skip();
  if(!own(categories,item.type))return skip();
  const category=categories[item.type];
  if(raw.type==='item.started')return emit('tool',{category});
  // Updates often carry lengthy raw progress logs. Only the actual start/completion are recorded.
  if(raw.type==='item.updated')return skip();
  // Non-zero command exit, failed patch or failed tool = attempt failure, not necessarily failure of the whole turn.
  // Do not inspect command text, error strings or aggregated_output to infer test outcomes.
  const status=knownStatus.has(item.status)?item.status:null;
  const failed=['failed','declined','interrupted'].includes(status)||(item.type==='command_execution'&&Number.isInteger(item.exit_code)&&item.exit_code!==0);
  if(failed)return emit('failure',{errorCode:status==='declined'?'auth':'failed',severity:'minor'});
  if(item.type==='file_change'&&(status===null||status==='completed')){
   return [event('tool',line,0,{category}),event('think',line,1)];
  }
  return emit('think');
 }
 return {consume,summary:()=>({runId,lines,ignored,terminal,invalidUsage})};
}
// Bounded byte-stream parser: raw payload never saved, printed, or accepted as CLI options.
export async function* parseCodexJsonl(input){
 let parts=[],length=0,total=0,first=true;
 const decoder=new TextDecoder('utf-8',{fatal:true});
 function parse(){
  let bytes=Buffer.concat(parts,length);parts=[];length=0;
  if(bytes.length&&bytes.at(-1)===13)bytes=bytes.subarray(0,bytes.length-1);
  let line=decoder.decode(bytes);if(first){first=false;if(line.charCodeAt(0)===0xfeff)line=line.slice(1)}
  if(!line.trim())return undefined;
  try{return JSON.parse(line)}catch{throw Error('Invalid JSONL data')}
 }
 for await(const chunk of input){
  const buffer=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);total+=buffer.length;fail(total>MAX_STREAM_BYTES,'JSONL stream exceeds limit');
  let start=0;
  for(let i=0;i<buffer.length;i++)if(buffer[i]===10){
   const part=buffer.subarray(start,i);length+=part.length;fail(length>MAX_LINE_BYTES,'JSONL line exceeds limit');parts.push(part);
   const raw=parse();if(raw!==undefined)yield raw;start=i+1;
  }
  const rest=buffer.subarray(start);length+=rest.length;fail(length>MAX_LINE_BYTES,'JSONL line exceeds limit');if(rest.length)parts.push(rest);
 }
 if(length){const raw=parse();if(raw!==undefined)yield raw}
}
