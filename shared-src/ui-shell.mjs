export const PANEL_TITLES=Object.freeze({company:"Şirket organizasyonu",command:"Komuta merkezi",coordination:"Elif koordinasyonu",operations:'Operasyon merkezi',zones:'Ofis alanları',agents:'Ajanlar',tasks:'Görev yönetimi',activity:'Canlı hareketler'});
export function shellState(state,action){switch(action.type){case 'panel':return PANEL_TITLES[action.panel]?{...state,panel:action.panel,inspector:true,nav:false}:state;case 'inspector':return {...state,inspector:!state.inspector,nav:false};case 'nav':return state.narrow?{...state,nav:!state.nav,inspector:false}:{...state,compact:!state.compact,nav:false};case 'close':return {...state,nav:false,inspector:false};case 'resize':return {...state,narrow:!!action.narrow,nav:false,inspector:!action.narrow};default:return state;}}
export function mountShell(doc=document){
 const $=id=>doc.getElementById(id),m=matchMedia('(max-width:1040px)'),body=doc.body;
 let state={panel:'activity',narrow:m.matches,inspector:!m.matches,nav:false,compact:false};
 function render(){body.dataset.panel=state.panel;body.dataset.inspectorOpen=String(state.inspector);body.dataset.navOpen=String(state.nav);body.dataset.railCompact=String(!state.narrow&&!!state.compact);
 $('inspectorTitle').textContent=PANEL_TITLES[state.panel];$('panelToggle').setAttribute('aria-expanded',String(state.inspector));$('menuToggle').setAttribute('aria-expanded',String(state.narrow?state.nav:!state.compact));$('shellScrim').hidden=!state.narrow||(!state.nav&&!state.inspector);
 for(const b of doc.querySelectorAll('[data-panel-target]'))b.setAttribute('aria-pressed',String(b.dataset.panelTarget===state.panel));
 for(const p of doc.querySelectorAll('[data-panel]'))if(p!==body)p.hidden=p.dataset.panel!==state.panel;}
 function dispatch(action){state=shellState(state,action);render();}
 for(const b of doc.querySelectorAll('#navRail button,#navRail a')){const label=b.querySelector('span:last-child')?.textContent??b.textContent;b.setAttribute('aria-label',label.trim());b.title=label.trim();}for(const b of doc.querySelectorAll('[data-panel-target]'))b.onclick=()=>dispatch({type:'panel',panel:b.dataset.panelTarget});
 $('menuToggle').onclick=()=>dispatch({type:'nav'});$('panelToggle').onclick=()=>dispatch({type:'inspector'});$('panelClose').onclick=()=>dispatch({type:'close'});$('shellScrim').onclick=()=>dispatch({type:'close'});
 m.addEventListener('change',()=>dispatch({type:'resize',narrow:m.matches}));doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.narrow&&(state.nav||state.inspector)&&!doc.querySelector('dialog[open]'))dispatch({type:'close'});});
 const settings=$('settingsDialog');$('settingsOpen').onclick=()=>{if(!settings.open){$('settingsPerf').textContent=$('perfStatus').textContent;$('settingsGpu').textContent=$('scene').dataset.gpu??'GPU bilgisi yok';settings.showModal();}};
 $('settingsClose').onclick=()=>settings.close();$('reset').addEventListener('click',()=>{if(settings.open)settings.close()});
 const observer=new MutationObserver(()=>{$('settingsPerf').textContent=$('perfStatus').textContent;});observer.observe($('perfStatus'),{childList:true,characterData:true,subtree:true});
 render();if(typeof location!=='undefined'&&location.hash==='#settings')$('settingsOpen').click();return {show:panel=>dispatch({type:'panel',panel}),camera:id=>{for(const name of ['overview','islands','interior','walk'])$(name).setAttribute('aria-pressed',String(name===id));},zone:title=>{$('workspaceTitle').textContent=title;}};
}
