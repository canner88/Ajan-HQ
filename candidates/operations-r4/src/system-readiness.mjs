import {readOfficeSystemMetrics} from './office-system-metrics.mjs';
import {readOfficeMemory} from './office-resource-metrics.mjs';
const GiB=1024**3,threshold=12*GiB;
export function buildReadinessView(sample,memory,now=Date.now()){
 const age=now-Date.parse(sample?.disks?.observedAt??'');
 const fresh=Number.isFinite(age)&&age>=-1000&&age<=90000&&sample?.disks?.status==='measured';
 const volumes=['C:','D:'].map(label=>{
  const v=fresh?sample.disks.volumes?.find(x=>x.label===label):null;
  const valid=Number.isSafeInteger(v?.freeBytes)&&v.freeBytes>=0&&Number.isSafeInteger(v?.totalBytes)&&v.totalBytes>0&&v.freeBytes<=v.totalBytes;
  return {label,freeBytes:valid?v.freeBytes:null,totalBytes:valid?v.totalBytes:null,status:!valid?'unknown':v.freeBytes<threshold?'blocked':'ready'};
 });
 const diskGate=volumes.some(x=>x.status==='blocked')?'blocked':volumes.every(x=>x.status==='ready')?'ready':'unknown';
 return {schema:1,observationOnly:true,dispatch:false,at:new Date(now).toISOString(),workspaceDrive:'D:',volumes,diskGate,minimumGiB:12,buildAuthorized:false,cpu:sample?.cpu??{status:'unavailable',percent:null},gpu:sample?.gpu??{status:'unavailable',devices:[]},memory:memory??{status:'unavailable'},alerts:Array.isArray(sample?.alerts)?sample.alerts:[]};
}
export async function readSystemReadiness(){return buildReadinessView(await readOfficeSystemMetrics(),readOfficeMemory());}