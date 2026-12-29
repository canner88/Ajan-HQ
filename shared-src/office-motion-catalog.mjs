// Semantic policy for the 168 official OpenGame skeletal motion IDs.
// This module contains identifiers and local scheduling rules, not asset data,
// URLs, copyrighted audio, actual task execution, or a claim of rig fit.
// Inventory presence and successful skeleton parsing alone do NOT establish
// safe automatic playback. Collision/retarget/contact approval must be passed
// explicitly for the actor and posture by the caller.
export const OFFICE_MOTION_CATEGORY_LABELS=Object.freeze({
 'standing-idle':'Ayakta doğal bekleme','positive-idle':'Olumlu tepki ve bekleme','mood-preview':'Duygusal duruşlar','combat-stance':'Aksiyon duruşları',
 'ordinary-walking':'Normal yürüyüş','expressive-walking':'Rahat yürüyüş','running-sport':'Koşu ve spor','stylized-walking':'Stilize yürüyüş','weapon-locomotion':'Aksiyon yürüyüşü',
 'greeting':'Selamlaşma','conversation-gesture':'Konuşma ve dinleme jestleri','celebration':'Kutlama','expressive-manual':'İsteğe bağlı ifade','inappropriate-social':'Diğer sosyal ifadeler',
 'dance-preview':'Dans ve eğlence','jump-preview':'Zıplama ve parkur','martial-arts-preview':'Dövüş sporları','combat-preview':'Kurgusal aksiyon','fantasy-preview':'Fantastik hareketler','impact-preview':'Düşme ve darbe animasyonları'
});
export const OFFICE_MOTION_POLICY_LABELS=Object.freeze({'route-candidate':'Rota adayı • temas testi gerekli','context-candidate':'Bağlama bağlı aday • temas testi gerekli','preview-only':'Yalnızca ayrı önizleme'});
export const OFFICE_MOTION_SITUATION_LABELS=Object.freeze({idle:'Boşta','standing-pause':'Ayakta mola','social-wait':'Sosyal bekleme','verified-completion':'Doğrulanmış görev sonu',manual:'Kullanıcı seçimi','social-positive':'Açık olumlu sosyal an',route:'Güvenli rota','leisure-route':'Görsel mola rotası','visitor-greeting':'Yakındaki ziyaretçi','social-conversation':'Gerçek sosyal etkileşim',listening:'Dinleme'});
const reasonTr=Object.freeze({
 'standing-idle':'Ayakta ve boşta, güvenli alan ve karakter temas testi gerekir. Oturma animasyonu değildir.',
 'positive-idle':'Yalnızca doğrulanmış görev sonu veya açık olumlu sosyal an. Başarı kendiliğinden varsayılmaz.',
 'mood-preview':'Ajanın duygusal durumu varsayılmaz; sadece ayrı görsel önizleme.',
 'combat-stance':'Ofis davranışı değil; otomatik oynatma kapalı.',
 'ordinary-walking':'Sadece güvenli mevcut rota, ayak teması ve karakter hız uyumu doğrulandıktan sonra.',
 'expressive-walking':'Yalnızca açık mola rotası ve ayak teması doğrulamasıyla.',
 'running-sport':'Ofiste koşu için güvenlik sözleşmesi yok; ayrı önizleme.',
 'stylized-walking':'Stilize, ters veya bozuk yürüyüş normal rota teması için doğrulanmadı.',
 'weapon-locomotion':'Kurgusal animasyon önizlemesi; ofis rotası ya da ekipman simülasyonu değil.',
 greeting:'Açık ziyaret veya kullanıcı seçimi ve ayakta temas doğrulaması gerekir.',
 'conversation-gesture':'Gerçek etkileşim ve temas doğrulaması. Otururken ayrıca üst gövde temas testi gerekli; jest gerçek onay/söz değildir.',
 celebration:'Yalnızca doğrulanmış görev sonu veya açık yerel kutlama ve boş alan.',
 'expressive-manual':'Sadece kullanıcı seçimi; duygu otomatik varsayılmaz.',
 'inappropriate-social':'Profesyonel ortak ofiste otomatik kullanılmaz; görsel önizleme.',
 'dance-preview':'Yalnızca ayrı güvenli önizleme; müzik içermez, otomatik kullanılmaz.',
 'jump-preview':'Ayrı fizik ve açıklık kontrolü gerektirir; ofiste otomatik kullanılmaz.',
 'martial-arts-preview':'Spor/dövüş hareketleri sadece ayrı önizleme.',
 'combat-preview':'Sadece kurgusal iskelet hareketi önizlemesi; ekipman veya gerçek eylem yok.',
 'fantasy-preview':'Fantastik hareketler yalnızca önizleme; gerçek kabiliyet veya görev sayılmaz.',
 'impact-preview':'Düşüş/darbe animasyonları ayrı fizik senaryosu gerektirir; hata durumunda otomatik oynatılmaz.'
});
const rows=[];
function group(official,category,policy,posture,reason,ids,situations=[]){
 for(const id of ids.split(' '))rows.push(Object.freeze({id,officialGroup:official,category,categoryLabel:OFFICE_MOTION_CATEGORY_LABELS[category],policy,policyLabel:OFFICE_MOTION_POLICY_LABELS[policy],posture,reason:reasonTr[category],reasonEn:reason,situations:Object.freeze([...situations]),automaticCandidate:policy!=='preview-only'}));
}
const P='preview-only',C='context-candidate',R='route-candidate';
group('Idle & stance','standing-idle',C,'standing','Standing neutral; use only at a clear standing pose after actor-fit approval. Not a seated pose.','breathing_idle standing_idle neutral_idle look_around_idle',['idle','standing-pause','social-wait']);
group('Idle & stance','positive-idle',C,'standing','Only explicit positive social action or a verified completed task; never infer success from motion.','happy_idle victory_idle',['verified-completion','manual','social-positive']);
group('Idle & stance','mood-preview',P,'preview','Emotional stance is not inferred from an idle or failed agent. Separate visual preview only.','bored_idle sad_idle defeat_idle');
group('Idle & stance','combat-stance',P,'preview','Combat/weapon/fantasy stance is unrelated to routine office behavior.','fight_idle boxing_stance ninja_idle sword_and_shield_idle great_sword_idle dwarf_idle orc_idle pistol_idle rifle_aim_idle');
group('Locomotion','ordinary-walking',R,'route','Use only on an existing safe route with verified gait, feet and root-speed fitting. Normal route preferred; no clip-driven movement.','standard_walk',['route']);
group('Locomotion','expressive-walking',R,'route','Human walking variation can be used only on an approved visual leisure route after gait QA and same collision control.','happy_walk',['leisure-route']);
group('Locomotion','running-sport',P,'preview','No running route or sprint safety contract in current office; stage/preview only.','standard_run fast_run sprint jogging slow_run run_backward');
group('Locomotion','stylized-walking',P,'preview','Stylized, backward, stealth or impaired movement has not been validated for normal path/contact and is not a routine mood signal.','swagger_walk strut_walk catwalk_walk sneak_walk sneaking_forward walk_backward drunk_walk injured_walk sad_walk brutal_walk goofy_run');
group('Locomotion','weapon-locomotion',P,'preview','Weapon-specific walk is never an autonomous office route or an actual weapon simulation.','sword_and_shield_run');
group('Emotes & social','greeting',C,'standing','Greeting only after explicit manual or actual nearby visitor encounter, clear space, and actor-specific fit.','waving two_hand_wave formal_bow',['manual','visitor-greeting']);
group('Emotes & social','conversation-gesture',C,'upper-body','Only context-aware gestures. A nod or gesture is not interpreted as agent consent or actual speech. Seated playback needs upper-body contact validation.','thumbs_up thankful shrugging head_nod_yes acknowledging pointing_forward',['manual','social-conversation','listening']);
group('Emotes & social','celebration',C,'standing','Brief celebration only after verified completion or an explicit manual/social celebration in a clear local area; not automatic task status.','clapping cheering victory excited',['verified-completion','manual','social-positive']);
group('Emotes & social','expressive-manual',C,'standing','Only explicit user-selected positive/social display, never autonomous mood inference.','laughing',['manual']);
group('Emotes & social','inappropriate-social',P,'preview','No automatic flirtation, dominance, negative emotion, aggressive gesture, insult or military-style salute in a professional shared office.','salute blow_a_kiss angry_gesture yelling roar flexing_muscles taunt dismissing_gesture defeated crying');
group('Dance & fun','dance-preview',P,'preview','Dance is opt-in preview only in a separate clear stage. No associated music, no routine office choreography or autonomous use.','belly_dance belly_dance_groove hip_hop_slide hip_hop_side_step salsa_dance samba_dance rumba_dance swing_dance house_dance jazz_dance robot_dance twist_dance macarena_dance ymca_dance gangnam_style chicken_dance running_man silly_dance thriller_part_1 thriller_part_2 breakdance_uprock breakdance_footwork breakdance_flair northern_soul_spin');
group('Jump & parkour','jump-preview',P,'preview','Jumping, rolling and acrobatics need a separate grounded physics/clearance stage; never auto inside office.','jump running_jump jump_attack jump_away backflip front_flip running_front_flip cartwheel aerial_evade corkscrew_evade running_slide falling_idle hard_landing falling_to_roll');
group('Martial arts','martial-arts-preview',P,'preview','Unarmed sport/fighting motions are catalogue previews only, not autonomous office interactions.','jab_cross cross_punch hook_punch combo_punch boxing_jab elbow_punch elbow_uppercut_combo backflip_to_uppercut thrust_kick inside_crescent_kick hurricane_kick flying_kick flying_bicycle_kick flip_kick drop_kick capoeira_kicks headbutt blocking');
group('Melee & sword','combat-preview',P,'preview','Pure skeletal fictional combat clip is catalogue preview only; no equipment, combat logic or automatic office behavior.','sword_inward_slash sword_outward_slash one_hand_sword_combo thrust_slash sword_and_shield_attack sword_and_shield_slash sword_and_shield_block sword_and_shield_kick sword_and_shield_power_up great_sword_slash great_sword_attack great_sword_spin_attack great_sword_jump_attack great_sword_power_up double_dagger_stab heavy_weapon_swing');
group('Ranged & combat','combat-preview',P,'preview','Pure skeletal fictional combat clip is isolated preview only; no weapon model, targeting, or actual weapon functionality.','shooting_arrow bow_overdraw bow_equip drawing_gun firing_rifle crouch_fire_rifle grenade_throw turnaround_aim rifle_sprint dive_roll');
group('Magic & powers','fantasy-preview',P,'preview','Fantasy gestures are stage previews only; not interpreted as provider actions or real capabilities.','fireball magic_spell_casting magic_heal summon_spell casting_spell magic_1h_upward magic_1h_forward magic_1h_sweep magic_2h_blast magic_2h_slam magic_2h_beam magic_idle');
group('Hit & death','impact-preview',P,'preview','Falling/impact/death/recovery requires separate physics/safety context, never a default avatar animation or inferred agent fault.','hit_reaction body_blow_impact livershot_knockdown agony standing_death falling_back_death falling_forward_death knocked_out knocked_down falling_flat_impact getting_up mutant_dying');
export const OFFICE_MOTION_CATALOG=Object.freeze(rows);
const byId=new Map(rows.map(r=>[r.id,r]));
if(rows.length!==168||byId.size!==168)throw Error('Semantic catalogue must classify all 168 unique IDs');
export const classifyOfficeMotion=id=>byId.get(id)??null;
export const motionSemantic=classifyOfficeMotion;
export function motionCategories(){return Object.freeze([...new Set(rows.map(r=>r.category))].map(id=>Object.freeze({id,label:OFFICE_MOTION_CATEGORY_LABELS[id],count:rows.filter(r=>r.category===id).length,automaticCandidates:rows.filter(r=>r.category===id&&r.automaticCandidate).length})));}
/** Validate the local verified inventory or sanitized API catalog. This returns
 * only semantic coverage; runtime binding still needs separate fit validation. */
export function auditOfficeMotionCatalog(inventory){
 const local=inventory?.schemaVersion===1&&Array.isArray(inventory.entries),api=inventory?.version===1&&Array.isArray(inventory.motions),input=local?inventory.entries:api?inventory.motions:[];
 const seen=new Set(),unknown=[],duplicates=[],groupMismatch=[],unverified=[],invalid=[];
 for(const entry of input){const id=entry?.id;
  if(typeof id!=='string'||!byId.has(id)){unknown.push(id??null);continue;}
  if(seen.has(id)){duplicates.push(id);continue;}seen.add(id);
  if(entry.group!==byId.get(id).officialGroup)groupMismatch.push(id);
  if(local&&(entry.status!=='verified'||entry.validation?.motionOnly!==true||entry.validation?.meshCount!==0||entry.validation?.animations!==1))unverified.push(id);
  if(!(/^[a-f0-9]{64}$/i.test(entry.sha256??''))||!Number.isInteger(entry.bytes)||entry.bytes<20||typeof entry.path!=='string'||!new RegExp('^[a-z0-9-]+/'+id+'\\.glb$').test(entry.path))invalid.push(id);
 }
 const missing=rows.filter(r=>!seen.has(r.id)).map(r=>r.id),ok=(local||api)&&!unknown.length&&!duplicates.length&&!groupMismatch.length&&!unverified.length&&!invalid.length&&!missing.length;
 return {ok,total:rows.length,matched:seen.size,unknown,duplicates,groupMismatch,unverified,invalid,missing,automaticCandidates:rows.filter(r=>r.automaticCandidate).length,previewOnly:rows.filter(r=>!r.automaticCandidate).length};
}
/** Procedural gaps are deliberately listed instead of repurposing unsuitable
 * OpenGame clips as if authored for chairs, keyboards or tools. */
export const OFFICE_PROCEDURAL_GAPS=Object.freeze({
 'sit-stand':{clip:null,source:'existing fitted chair transitions',needs:'seat, back, feet, tabletop and accessory clearance'},
 'turn-start-stop':{clip:null,source:'existing route planner and gait controller',needs:'directed heading, acceleration, deceleration and planted feet'},
 'work-typing':{clip:null,source:'existing calibrated seated work pose',needs:'actual working state and keyboard/wrist contact'},
 'speech-listening':{clip:null,source:'existing speech/facial pose controller',needs:'actual interaction, local speech clock; no invented talk audio'},
 'seated-idle':{clip:null,source:'existing calibrated seated pose',needs:'back, seat, thigh, feet and hand clearance'},
 'coffee-reading-watering':{clip:null,source:'local amenity visuals only',needs:'authored tool/object contact anims; no false agent action'}
});
export const OFFICE_ROOM_MOTION=Object.freeze({
 office:{procedural:['work-typing','seated-idle','sit-stand','turn-start-stop'],standing:['breathing_idle','neutral_idle'],gesture:['acknowledging','head_nod_yes']},
 boss:{procedural:['work-typing','seated-idle','speech-listening'],standing:['standing_idle'],gesture:['acknowledging','formal_bow']},
 meeting:{procedural:['seated-idle','speech-listening'],standing:['standing_idle','look_around_idle'],gesture:['head_nod_yes','acknowledging','pointing_forward']},
 qa:{procedural:['work-typing','speech-listening'],standing:['neutral_idle'],gesture:['pointing_forward','thumbs_up','acknowledging']},
 archive:{procedural:['seated-idle','coffee-reading-watering'],standing:['breathing_idle','look_around_idle'],gesture:['acknowledging']},
 design:{procedural:['work-typing','speech-listening'],standing:['standing_idle'],gesture:['pointing_forward','shrugging']},
 tech:{procedural:['work-typing','seated-idle'],standing:['look_around_idle'],gesture:['acknowledging']},
 lounge:{procedural:['seated-idle','sit-stand'],standing:['breathing_idle'],gesture:['waving','thankful']},
 coffee:{procedural:['coffee-reading-watering','seated-idle'],standing:['neutral_idle'],gesture:['waving','thankful']},
 bistro:{procedural:['coffee-reading-watering','seated-idle'],standing:['neutral_idle'],gesture:['waving','thankful']},
 library:{procedural:['coffee-reading-watering','seated-idle'],standing:['breathing_idle'],gesture:['head_nod_yes','acknowledging']},
 living:{procedural:['seated-idle','sit-stand'],standing:['breathing_idle'],gesture:['waving','thankful']},
 'winter-garden':{procedural:['coffee-reading-watering','seated-idle'],standing:['look_around_idle'],gesture:['thankful','waving']}
});
export const OFFICE_MOTION_PRIORITY=Object.freeze({safety:100,route:95,actualWork:90,actualSpeech:88,verifiedTerminal:85,manual:80,routine:50,idle:10});
/** validatedClipIds MUST be scoped to the exact actor/posture/contact mode.
 * Route clips also require verified route safety and gait/contact; gestures
 * require explicit context and physical clearance. Missing proof fails closed. */
export function eligibleOfficeMotion(id,context={}){
 const row=byId.get(id);if(!row||!row.automaticCandidate||context.connected!==true)return false;
 const v=context.validatedClipIds;const verified=v instanceof Set?v.has(id):Array.isArray(v)&&v.includes(id);if(!verified)return false;
 if(row.policy===R)return context.travel===true&&context.routeSafe===true&&context.gaitValidated===true&&(id!=='happy_walk'||context.leisureRoute===true);
 if(context.clearanceValidated!==true||context.travel===true||context.phase==='working')return false;
 if(row.posture==='standing'&&context.posture!=='standing')return false;
 if(row.posture==='upper-body'&&!(context.posture==='standing'||context.posture==='seated'&&context.seatedUpperBodyValidated===true))return false;
 const situation=context.situation;return row.situations.includes(situation);
}
const proposal=(source,priority,clipId=null,procedural=null,extra={})=>({source,priority,clipId,procedural,...extra});
/** Event-driven visual selection. No invented live work or provider dispatch.
 * Manual preview-only clips return an isolated preview request, never a live
 * animation proposal. Existing route/desk/facial controllers remain owners. */
export function resolveOfficeMotion(context={}){
 const q=OFFICE_MOTION_PRIORITY,eligible=(id,extra)=>eligibleOfficeMotion(id,{...context,...extra});
 const choose=(candidates,extra)=>candidates.find(id=>eligible(id,extra))??null;
 if(context.connected!==true||!['idle','working','waiting'].includes(context.phase))return proposal('safety',q.safety,null,'hold-pose');
 if(context.travel===true){const id=choose(context.leisureRoute?['happy_walk','standard_walk']:['standard_walk'],{situation:'route'});return proposal('route',q.route,id,'turn-start-stop');}
 if(context.phase==='working')return proposal('actual-work',q.actualWork,null,'work-typing');
 if(context.speaking===true||context.listening===true)return proposal('actual-interaction',q.actualSpeech,null,'speech-listening');
 if(context.terminalEventVerified===true&&context.terminalEventFresh===true&&context.terminalEvent?.kind==='completed'){
  const id=choose(['clapping','cheering','victory','happy_idle'],{situation:'verified-completion'});if(id)return proposal('verified-completion',q.verifiedTerminal,id);return proposal('verified-completion',q.verifiedTerminal,null,'seated-idle');
 }
 if(context.manualClipId){const r=byId.get(context.manualClipId);if(r?.policy===P)return proposal('isolated-preview',q.manual,null,null,{previewId:r.id});if(eligible(context.manualClipId,{situation:'manual'}))return proposal('manual',q.manual,context.manualClipId);}
 if(context.socialRoutine===true&&['visitor-greeting','social-conversation','social-positive','listening'].includes(context.situation)){
  const r=OFFICE_ROOM_MOTION[context.zone],id=choose(r?.gesture??[],{situation:context.situation});if(id)return proposal('routine',q.routine,id);
 }
 if(context.posture==='standing'){const standing=OFFICE_ROOM_MOTION[context.zone]?.standing??['breathing_idle','standing_idle','neutral_idle'];const id=choose(standing,{situation:'idle'});if(id)return proposal('idle',q.idle,id);}
 return proposal('idle',q.idle,null,context.posture==='standing'?'standing-idle':'seated-idle');
}

