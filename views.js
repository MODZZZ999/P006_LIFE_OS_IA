import {day,parseDay,offset,weekday,working,rows,totals,nextWake,availability,period,version,goalTemplateGroups,dayMode,modeNames,skippedRows,ignoredRows} from './model.js';
import {dailyAdvice,recommendation} from './assistant.js';
import {icon} from './icons.js';
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(d,options)=>parseDay(d).toLocaleDateString('fr-FR',options);
export const longDate=d=>fmt(d,{weekday:'long',day:'numeric',month:'long'});
export const duration=n=>n>=60?Math.floor(n/60)+' h'+(n%60?' '+String(n%60).padStart(2,'0'):''):n+' min';
export const navs=[['home','dashboard','Vue d’ensemble'],['plan','calendar','Planning'],['habits','habit','Micro-habitudes'],['stats','chart','Progression'],['assistant','spark','Assistant'],['memory','memory','Mémoire'],['settings','settings','Réglages']];
const palette={c0:['work','blue'],c1:['sport','mint'],c2:['alarm','purple'],c3:['food','amber'],c4:['home','blue'],c6:['drop','blue'],c9:['code','purple']};
export const btn=(action,label,cls='btn',glyph='')=>'<button type="button" class="'+cls+'" data-act="'+action+'">'+(glyph?icon(glyph,16):'')+label+'</button>';
export const iconBtn=(action,glyph,label,cls='iconbtn')=>'<button type="button" class="'+cls+'" data-act="'+action+'" aria-label="'+esc(label)+'">'+icon(glyph,18)+'</button>';
const jump=(page,label)=>'<a class="more" href="#'+page+'">'+label+icon('right',14)+'</a>';
export const heading=(title,desc,action='')=>'<div class="heading"><div><h1>'+title+'</h1><p>'+desc+'</p></div>'+action+'</div>';
export const brand='<span class="brandicon">'+icon('logo',26)+'</span><span class="wordmark">Life OS <small>IA</small></span>';
export function shell(page,s){
  const links=navs.map(([id,g,t])=>'<a class="navlink '+(page===id?'active':'')+'" href="#'+id+'" '+(page===id?'aria-current="page"':'')+'>'+icon(g,19)+t+'</a>');
  const rail='<a class="brand" href="#home">'+brand+'</a><div class="group-label">Espace personnel</div><nav aria-label="Espace personnel">'+links.slice(0,4).join('')+'</nav><div class="group-label">Intelligence</div><nav aria-label="Intelligence">'+links.slice(4,6).join('')+'</nav><div class="railfoot">'+links[6]+'<div class="identity"><span class="avatar">'+icon('shield',18)+'</span><div><b>'+esc(s.profile.name||'Espace privé')+'</b><small>Stockage local</small></div><i class="dot"></i></div></div>';
  const loc=navs.find(n=>n[0]===page);
  const top='<a href="#home" class="brand mobbrand">'+brand+'</a><div class="crumb">'+icon('dashboard',15)+'<span>Mon espace</span>'+icon('right',12)+'<strong>'+loc[2]+'</strong></div><div class="topright"><span class="online"><i class="dot"></i> Système local</span><span class="time">'+icon('clock',15)+'<time id="clock"></time></span>'+iconBtn('more','menu','Autres rubriques','iconbtn mobile-tools '+(['habits','memory'].includes(page)?'active':''))+'</div>';
  const mobile=[['home','dashboard','Accueil'],['plan','calendar','Planning'],['stats','chart','Progression'],['assistant','spark','Assistant'],['settings','settings','Réglages']].map(([id,g,t])=>'<a class="'+(page===id?'active':'')+'" href="#'+id+'" '+(page===id?'aria-current="page"':'')+'>'+icon(g)+t+'</a>').join('');
  return {rail,top,mobile};
}
export function activity(s,r,date,compact=false){
  const cat=s.categories.find(c=>c.id===r.category)?.name||'', [g,color]=palette[r.category]||['calendar','blue'];
  const movement=[r.deferredFrom?'Reportée du '+r.deferredFrom.slice(8,10)+'/'+r.deferredFrom.slice(5,7):'',r.deferredOut?'Reportée au '+r.deferredTo.slice(8,10)+'/'+r.deferredTo.slice(5,7):''].filter(Boolean).join(' · ');
  const details=compact?r.amount+' '+(s.logs[date+'|'+r.id]?.unit||r.unit)+' · '+frequency(r):movement||cat+' · '+(r.time||'Flexible')+' · '+r.duration+' min';
  const menu=!r.done&&date>=day()?'<button type="button" class="tiny-action" data-act="occurrence-options" data-id="'+r.id+'" data-date="'+date+'" aria-label="Options pour '+esc(r.title)+'">Options</button>':'';
  const actions=r.deferredOut
    ?date>=day()?'<button type="button" class="tiny-action" data-act="defer-cancel" data-id="'+r.id+'" data-date="'+date+'">Réintégrer</button>':''
    :menu+
      '<button class="check" data-act="toggle" data-id="'+r.id+'" data-date="'+date+'" aria-pressed="'+r.done+'" aria-label="'+esc((r.done?'Retirer la validation de ':'Valider ')+r.title)+'" '+(date>day()?'disabled':'')+'><span>'+(r.done?icon('check',15):'')+'</span></button>';
  return '<div class="activity '+(r.done?'complete':'')+'"><button class="item-info" data-act="edit" data-id="'+r.id+'"><span class="tile '+color+'">'+icon(g)+'</span><span><b>'+esc(r.title)+'</b><small>'+esc(details)+'</small></span></button><div class="activity-actions">'+actions+'</div></div>';
}
export function frequency(r){return ({once:'Une fois',interval:r.interval===1?'Chaque jour':'Tous les '+r.interval+' jours',weekdays:'Jours choisis',work:'Jours travaillés',rest:'Jours de repos'})[r.cadence];}
const panel=(title,link,body,cls='')=>'<section class="panel '+cls+'"><div class="panelhead"><h2>'+title+'</h2>'+link+'</div>'+body+'</section>';
const empty=msg=>'<p class="empty">'+msg+'</p>';
export function dayModePanel(s,date){
  const mode=dayMode(s,date),past=date<day(),descriptions={normal:'Planning habituel, objectifs actifs et temps libre préservé.',difficult:'On met de côté les tâches facultatives pour cette date. Rien n’est supprimé et tu peux les réintégrer.',productive:'Tu peux ajouter une idée en bonus si tu en as envie. Rien n’est obligatoire.'};
  const modes=[['normal','Normale'],['difficult','Difficile'],['productive','Productive']].map(([key,label])=>'<button type="button" class="'+(mode===key?'active':'')+'" data-act="mode-select" data-key="'+key+'" data-date="'+date+'" aria-label="Journée '+label.toLocaleLowerCase('fr-FR')+'" aria-pressed="'+(mode===key)+'" '+(past||mode===key?'disabled':'')+'>'+label+'</button>').join('');
  const bonus=mode==='productive'?' <button type="button" class="btn subtle mode-bonus" data-act="goal-library">Choisir un bonus facultatif</button>':'';
  return '<section class="panel daymode"><div class="mode-intro"><div><h2>Ton rythme aujourd’hui</h2><p>'+esc(descriptions[mode])+'</p></div><span class="mode-badge">'+modeNames[mode]+'</span></div><div class="mode-options">'+modes+'</div>'+bonus+(past?'<small class="mode-note">Cette journée passée est en lecture seule.</small>':'')+'</section>';
}
export function daySkippedPanel(s,date){
  const list=skippedRows(s,date);if(!list.length)return '';
  const body=list.map(r=>'<div class="activity"><div class="item-info"><span class="tile amber">'+icon('calendar')+'</span><span><b>'+esc(r.title)+'</b><small>'+esc(s.categories.find(c=>c.id===r.category)?.name||'Tâche')+' · '+(r.time||'Flexible')+'</small></span></div><button type="button" class="btn subtle" data-act="mode-restore" data-id="'+r.id+'" data-date="'+date+'">Réintégrer</button></div>').join('');
  return panel('Tâches facultatives mises de côté','',body,'mode-skipped');
}
export function ignoredOccurrencePanel(s,date){
  const list=ignoredRows(s,date);if(!list.length)return '';
  const body=list.map(r=>'<div class="activity"><div class="item-info"><span class="tile amber">'+icon('calendar')+'</span><span><b>'+esc(r.title)+'</b><small>'+esc(s.categories.find(c=>c.id===r.category)?.name||'Activité')+' · '+(r.time||'Flexible')+'</small></span></div>'+(date>=day()?'<button type="button" class="btn subtle" data-act="ignore-restore" data-id="'+r.id+'" data-date="'+date+'">Réintégrer</button>':'<small>Passée sans effet sur la progression</small>')+'</div>').join('');
  return panel('Occurrences passées','',body,'ignored-occurrences');
}
const moodLabel={difficult:'difficile',neutral:'neutre',positive:'plutôt bien'};
export function checkinPanel(s,date){
  const c=s.settings.checkins?.[date],names=['','très basse','basse','stable','bonne','élevée'];
  const summary=c?'Énergie : '+names[c.energy]+' ('+c.energy+'/5)'+(c.mood?' · humeur : '+(moodLabel[c.mood]||'notée'):'')+(c.note?' · observation enregistrée':''):'Tu peux noter ton énergie, ton humeur ou une difficulté si cela t’aide.';
  const action=date>day()?'<button type="button" class="btn subtle" disabled>Disponible ce jour-là</button>':'<button type="button" class="btn subtle" data-act="checkin-open" data-date="'+date+'">'+(c?'Modifier mon point':'Noter mon énergie')+'</button>';
  return panel('Point facultatif sur ta journée',action,'<p class="checkin-summary">'+esc(summary)+'</p><small>Conservé sur cet appareil ; inclus dans les données synchronisées uniquement si tu actives cette option.</small>','checkin-panel');
}
function weekStrip(s,date){
  const monday=offset(date,-((weekday(date)+6)%7));
  return '<div class="weekstrip">'+Array.from({length:7},(_,i)=>{const d=offset(monday,i),t=totals(s,d),shortDay=fmt(d,{weekday:'short'}).slice(0,3),number=parseDay(d).getDate();return '<button data-act="pickdate" data-date="'+d+'" class="'+(date===d?'selected':'')+'" '+(date===d?'aria-current="date"':'')+'><small>'+shortDay+'</small><b>'+number+'</b><span class="sr">, '+longDate(d)+'</span><i class="'+(t.done?'filled':t.planned?'planned':'')+'"></i></button>';}).join('')+'</div>';
}
function metrics(s,date){
  const wake=nextWake(s),work=working(s,date),t=totals(s,date),free=availability(s,date).reduce((a,[x,y])=>a+y-x,0);
  const card=(g,c,title,val,note,detail='')=>'<div class="metric"><div class="metriclabel"><span class="minitile '+c+'">'+icon(g,17)+'</span>'+title+'</div><strong>'+val+'</strong><div class="metricnote">'+note+'</div>'+detail+'</div>';
  return '<section class="metrics" aria-label="Indicateurs quotidiens">'+card('alarm','purple','Prochain réveil',wake.time,(wake.date===date?'Aujourd’hui':'Demain')+' · '+(working(s,wake.date)?'Travail':'Repos'))+card('work','blue','Travail',work?s.profile.start+' <em>–</em> '+s.profile.end:'Repos',esc(s.profile.occupation))+card('clock','amber','Temps libre',duration(free),'Estimation avant le coucher')+card('chart','mint','Progression',t.percent+' <em>%</em>',t.done+' / '+t.planned+' actions validées','<div class="track"><i style="width:'+t.percent+'%"></i></div>')+'</section>';
}
export function adviceContent(s,compact=false,now=new Date()){
  const a=dailyAdvice(s,now);
  if(compact && (!a || a.kind!=='reminder' || !s.settings.widgets.includes('assistant')))return '';
  const label=a?.kind==='reminder'?'Rappel du planning':'Assistant personnel';
  const text=a?.text || (s.settings.quietDate===day(now)?'Tes suggestions sont en pause pour aujourd’hui.':'Les suggestions reprendront à ton prochain réveil.');
  const action=a?(a.kind==='adjust'?'<button type="button" class="herobtn" data-act="edit" data-id="'+a.id+'">'+a.label+'</button>':a.kind==='difficult'?btn('mode-suggest',a.label,'herobtn','calendar'):btn('advice-plan',a.label,'herobtn','calendar')):'';
  return '<span class="kicker">'+icon(a?.kind==='reminder'?'bell':'spark',16)+' '+label+'</span>'+(compact?'':'<h2>Un pas à la fois.</h2>')+'<p>'+esc(text)+'</p><div class="advice-actions">'+action+(a?btn('quiet','Pause pour aujourd’hui','quiet'):'<a class="herobtn" href="#assistant">Parler à l’assistant</a>')+'</div>';
}
export function home(s,date){
  const show=k=>s.settings.widgets.includes(k),list=rows(s,date);
  const hero='<section class="hero"><canvas id="orb" aria-hidden="true"></canvas><div class="herocopy" id="advice">'+adviceContent(s)+'</div></section>';
  const tasks=list.filter(r=>r.type!=='habit'), habits=list.filter(r=>r.type==='habit');
  const schedule=panel('Mon planning',jump('plan','Voir tout'),'<div class="sectioncaption">'+icon('calendar',14)+' Aujourd’hui <span>'+tasks.length+' activité'+(tasks.length>1?'s':'')+'</span></div>'+ (tasks.map(r=>activity(s,r,date)).join('')||empty('Aucune tâche prévue aujourd’hui.')));
  const routine=panel('Micro-habitudes',jump('habits','Gérer'),weekStrip(s,date)+(habits.map(r=>activity(s,r,date,true)).join('')||empty('Journée de pause pour tes habitudes.')));
  const mem=panel('Objectifs et projets',jump('memory','Mémoire'),'<div class="memcards">'+s.memory.filter(m=>['Objectif','Projet'].includes(m.type)).map(m=>'<div><span class="tile '+(m.type==='Projet'?'blue':'purple')+'">'+icon(m.type==='Projet'?'code':'flag')+'</span><span><small>'+m.type+'</small><b>'+esc(m.text)+'</b></span></div>').join('')+'</div>');
  return '<div class="dateline"><i></i>'+longDate(date)+'</div>'+heading('Tableau de bord','Bonjour'+(s.profile.name?' '+esc(s.profile.name):'')+', voici ta journée en un coup d’œil.',btn('new','<span>Nouvelle tâche</span>','btn primary','plus'))+dayModePanel(s,date)+checkinPanel(s,date)+(show('assistant')?hero:'')+(show('indicators')?metrics(s,date):'')+'<div class="twocol">'+(show('planning')?schedule:'')+(show('habits')?routine:'')+'</div>'+daySkippedPanel(s,date)+ignoredOccurrencePanel(s,date)+(show('memory')?mem:'');
}
export function planning(s,date){
  const list=rows(s,date);
  const actions='<div class="heading-actions">'+btn('goal-library','Bibliothèque d’objectifs','btn subtle','spark')+btn('new','Ajouter','btn primary','plus')+'</div>';
  return heading('Mon planning','Tes obligations, tes rappels et tes routines.',actions)+dayModePanel(s,date)+checkinPanel(s,date)+'<section class="panel"><div class="toolbar">'+iconBtn('prev','left','Jour précédent')+'<label class="sr" for="plan-date">Date du planning</label><input id="plan-date" type="date" value="'+date+'">'+iconBtn('next','right','Jour suivant')+btn('today','Aujourd’hui','btn subtle')+'</div>'+weekStrip(s,date)+'<h2 class="daytitle">'+longDate(date)+'</h2><div class="routine"><strong>'+icon('alarm',16)+' Matin · '+(working(s,date)?s.profile.wake:s.profile.restWake)+'</strong><p>'+esc(s.profile.routine)+'</p><small>Avant de partir · '+esc(s.profile.bag)+'</small></div>'+(working(s,date)?'<p class="workline">'+icon('work',16)+' '+esc(s.profile.occupation)+' · '+s.profile.start+' – '+s.profile.end+'</p>':'')+(list.map(r=>activity(s,r,date,r.type==='habit')).join('')||empty('Aucune action prévue pour cette date.'))+'</section>'+daySkippedPanel(s,date)+ignoredOccurrencePanel(s,date);
}
const normGoal=s=>String(s||'').toLocaleLowerCase('fr-FR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const activeGoal=(s,t)=>s.items.find(item=>{const v=version(item,day())||item.versions.at(-1),titles=[t.title,...(t.aliases||[])].map(normGoal);return !v.archived&&item.type===t.type&&titles.includes(normGoal(v.title));});
export function goalLibrary(s,groupId=''){
  if(!groupId)return '<div class="modalhead"><h2>Bibliothèque d’objectifs</h2>'+iconBtn('close','close','Fermer','iconbtn close')+'</div><p>Choisis seulement ce que tu veux essayer. Rien n’est ajouté avant que tu l’enregistres.</p><div class="goal-groups">'+goalTemplateGroups.map(g=>'<button class="goal-group" data-act="goal-group" data-key="'+g.id+'"><span><b>'+esc(g.title)+'</b><small>'+esc(g.description)+'</small></span><i>'+g.templates.length+'</i></button>').join('')+'</div>';
  const group=goalTemplateGroups.find(g=>g.id===groupId);if(!group)return goalLibrary(s);
  const cards=group.templates.map(t=>{const existing=activeGoal(s,t),label=existing?'Modifier l’objectif actif':'Choisir ce modèle';const action=existing?'data-act="edit" data-id="'+existing.id+'"':'data-act="goal-select" data-key="'+t.id+'"';const v=existing&&(version(existing,day())||existing.versions.at(-1));return '<article class="goal-card"><div><small>'+esc(t.category)+' · '+(t.type==='habit'?'Habitude':t.type==='reminder'?'Rappel':'Tâche')+'</small><h3>'+esc(t.title)+'</h3><p>'+esc(t.description)+'</p><small>'+esc(frequency(v||t))+' · '+(v?.duration??t.duration)+' min'+(existing?' · Déjà actif':'')+'</small></div><button class="btn '+(existing?'subtle':'primary')+'" aria-label="'+label+' : '+esc(t.title)+'" '+action+'>'+label+'</button></article>';}).join('');
  return '<div class="modalhead"><div><button class="more goal-back" data-act="goal-library">'+icon('left',14)+'Toutes les catégories</button><h2>'+esc(group.title)+'</h2></div>'+iconBtn('close','close','Fermer','iconbtn close')+'</div><p>'+esc(group.description)+'</p><div class="goal-cards">'+cards+'</div>';
}
export function habits(s,date){
  const all=s.items.filter(i=>i.type==='habit').map(i=>({...version(i,date),id:i.id})).filter(v=>v.title&&!v.archived);
  const actions='<div class="heading-actions">'+btn('goal-library','Bibliothèque d’objectifs','btn subtle','spark')+btn('newhabit','Créer une habitude','btn primary','plus')+'</div>';
  return heading('Micro-habitudes','De petites actions à répéter à ton rythme.',actions)+all.map(v=>{
    const past=Array.from({length:91},(_,i)=>offset(date,i-90)),count=past.filter(d=>s.logs[d+'|'+v.id]).length;
    const marks=past.map(d=>{const r=rows(s,d).find(r=>r.id===v.id);return '<i class="'+(r?.done?'filled':r?'planned':'')+'" title="'+longDate(d)+' · '+(r?.done?'validée':r?'prévue':'repos')+'"></i>';}).join('');
    const r=rows(s,date).find(r=>r.id===v.id),paused=!!v.suspendedUntil&&date<=v.suspendedUntil;
    const suspension=paused?'<small class="pause-status">En pause jusqu’au '+v.suspendedUntil.split('-').reverse().join('/')+'</small>':'';
    const pauseAction=paused?'<button data-act="habit-resume" data-id="'+v.id+'" class="btn subtle" aria-label="Reprendre '+esc(v.title)+'">Reprendre</button>':'<button data-act="habit-suspend-open" data-id="'+v.id+'" class="btn subtle" aria-label="Suspendre '+esc(v.title)+'">Suspendre</button>';
    return panel(esc(v.title),'<button class="iconbtn" data-act="edit" data-id="'+v.id+'" aria-label="Modifier '+esc(v.title)+'">'+icon('edit',17)+'</button>','<p>'+esc(frequency(v))+' · '+(v.light && date<=v.until?v.light:v.target)+' '+esc(v.unit)+'</p>'+suspension+'<div class="heatmap">'+marks+'</div><div class="habitfoot"><small>'+count+' validation(s) sur 91 jours</small>'+(r?'<button data-act="toggle" data-id="'+v.id+'" data-date="'+date+'" class="btn subtle">'+icon('check',16)+(r.done?'Validée':'Valider aujourd’hui')+'</button>':paused?'<small>Reprise prévue automatiquement</small>':'<small>Repos aujourd’hui</small>')+pauseAction+'</div>');
  }).join('')+(all.length?'':empty('Crée ta première micro-habitude.'));
}
export function stats(s,date,span){
  const data=period(s,date,span),count=data.reduce((a,d)=>a+d.done,0),n=data.reduce((a,d)=>a+d.planned,0);
  const buckets=new Map();
  data.forEach(d=>{const key=span==='year'?d.date.slice(0,7):d.date;const b=buckets.get(key)||{done:0,planned:0};b.done+=d.done;b.planned+=d.planned;buckets.set(key,b)});
  const max=Math.max(1,...[...buckets.values()].map(b=>b.planned));
  const graph=[...buckets].map(([d,b],i)=>'<div class="barcol" title="'+d+' · '+b.done+' / '+b.planned+'"><div class="bars"><i style="height:'+100*b.planned/max+'%"></i><b style="height:'+100*b.done/max+'%"></b></div><small>'+(buckets.size>12&&i%5?'':span==='year'?d.slice(5):d.slice(8))+'</small></div>').join('');
  return heading('Progression','Observe ta régularité au fil du temps.')+'<section class="panel"><div class="segments">'+[['day','Jour'],['week','Semaine'],['month','Mois'],['year','Année']].map(([k,t])=>'<button data-act="span" data-key="'+k+'" class="'+(k===span?'active':'')+'">'+t+'</button>').join('')+'</div><div class="toolbar"><label for="stats-date">Bilan au</label><input id="stats-date" type="date" value="'+date+'" max="'+day()+'"></div><h2>'+count+' action'+(count>1?'s':'')+' validée'+(count>1?'s':'')+'</h2><p>'+n+' prévues · '+data.filter(d=>d.done).length+' jour(s) avec une validation</p><div class="graph" role="img" aria-label="'+count+' actions validées sur '+n+' prévues">'+graph+'</div><div class="legend"><i></i> Prévues <i></i> Validées</div></section>';
}
export const prompts=['Que dois-je faire aujourd’hui ?','Que faire en 20 min ?','Organise ma soirée','Je suis fatigué','Fais-moi un bilan de ma semaine','Trouve du temps pour mes projets','J’ai oublié une tâche','Ajoute une nouvelle habitude'];
export function chat(s){
  const actions={habit:'Créer une habitude',light:'Choisir une habitude',move:'Choisir une tâche',difficult:'Proposer le mode difficile',library:'Ouvrir la bibliothèque'};
  const log=s.chat.map(m=>'<article class="bubble '+m.role+'"><small>'+ (m.role==='user'?'Toi':'Life OS · Assistant local')+'</small><p>'+esc(m.text)+'</p>'+(m.action?btn(m.action==='difficult'?'mode-suggest':m.action==='library'?'goal-library':'suggest-'+m.action,actions[m.action]||'Voir la suite','btn subtle','arrow'):'')+'</article>').join('');
  return heading('Assistant personnel','Un échange privé, à partir de ton planning.')+'<section class="panel chatpanel"><div class="chatintro"><span class="tile purple">'+icon('spark')+'</span><div><h2>Assistant local</h2><small>Disponible hors connexion</small></div></div><div class="messages">'+(log||'<p>'+esc(recommendation(s))+'</p>')+'</div><div class="chips">'+prompts.map((p,i)=>'<button data-act="prompt" data-n="'+i+'">'+p+'</button>').join('')+'</div><form id="chat-form" class="composer"><input name="question" required maxlength="2000" aria-label="Ton message" placeholder="Écris à ton assistant…" autocomplete="off"><button aria-label="Envoyer">'+icon('send',20)+'</button></form></section>';
}
export function memory(s){
  return heading('Mémoire personnelle','Tes projets, objectifs et préférences, modifiables à tout moment.',btn('newmemory','Ajouter','btn primary','plus'))+panel('Mes informations',btn('import','Importer un document','btn subtle','memory'),s.memory.map(m=>'<button class="memoryrow" data-act="editmemory" data-id="'+m.id+'"><span><small>'+esc(m.type)+'</small><b>'+esc(m.text)+'</b></span>'+icon('edit',16)+'</button>').join('')||empty('Ta mémoire est vide.'));
}


