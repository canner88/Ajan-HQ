// Local host and current HQ server only: no process scan, no provider telemetry, no estimate.
import {totalmem,freemem} from 'node:os';
const valid=x=>Number.isSafeInteger(x)&&x>=0;
export function readOfficeMemory({now=Date.now(),total=totalmem,free=freemem,rss=()=>process.memoryUsage().rss}={}){
 let totalBytes=null,freeBytes=null,usedBytes=null,processRssBytes=null;
 try{const t=total(),f=free();if(valid(t)&&t>0&&valid(f)&&f<=t){totalBytes=t;freeBytes=f;usedBytes=t-f}}catch{}
 try{const r=rss();if(valid(r)&&r>0)processRssBytes=r}catch{}
 return {source:'node-os',scope:'local-host-and-hq-process',status:totalBytes!==null||processRssBytes!==null?'measured':'unavailable',observedAt:new Date(Number.isFinite(now)?now:Date.now()).toISOString(),totalBytes,freeBytes,usedBytes,processRssBytes};
}
