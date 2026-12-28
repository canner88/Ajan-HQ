import {reportList} from './report-viewer.mjs';
export function stationEvidence(state,agent){
 const task=state?.tasks?.find(t=>t.id===agent?.profile?.relatedTask)??null;
 if(!task)return {task:null,proof:null};
 const proof=reportList(state,task.id).find(p=>p.type==='image')??null;
 return {task,proof};
}
