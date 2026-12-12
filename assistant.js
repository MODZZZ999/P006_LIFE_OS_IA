import {availability,clock,day,minutes,offset,period,rows,totals,version,working,dayMode,modeCandidates} from './model.js';
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const shortDate=d=>d.slice(8,10)+'/'+d.slice(5,7);
export function weeklyReport(s,date=day()){
  const days=period(s,date,'week'),start=days[0]?.date||date,done=days.reduce((n,x)=>n+x.done,0),planned=days.reduce((n,x)=>n+x.planned,0),activeDays=days.filter(x=>x.done).length;
  const habits=s.items.filter(i=>i.type==='habit').flatMap(item=>{
    const current=version(item,date)||item.versions.at(-1);if(!current||current.archived)return [];
    let completed=0,occurrences=0;
    for(const d of days){const r=rows(s,d.date).find(x=>x.id===item.id);if(r){occurrences++;if(r.done)completed++;}}
    return occurrences?[{title:current.title,completed,occurrences}]:[];
  });
  const projectIds=new Set(s.items.filter(i=>i.type!=='habit'&&s.categories.find(c=>c.id===version(i,date)?.category)?.name==='Projets informatiques').map(i=>i.id));
  const projectRows=days.flatMap(d=>rows(s,d.date,true).filter(r=>projectIds.has(r.id)&&!r.deferredOut));
  const skipped=days.flatMap(d=>(s.settings.daySkips?.[d.date]||[]).map(id=>({date:d.date,title:s.items.find(i=>i.id===id)?version(s.items.find(i=>i.id===id),d.date)?.title||'Tâche facultative':'Tâche facultative'})));
  const postponed=Object.entries(s.settings.deferrals||{}).flatMap(([key,to])=>{const [from,id]=key.split('|');if(from<start||from>date)return [];const item=s.items.find(i=>i.id===id);return [{from,to,title:item?version(item,from)?.title||'Tâche':'Tâche'}];});
  const ignored=Object.entries(s.settings.ignoredOccurrences||{}).flatMap(([key,value])=>{if(value!==true)return [];const [from,id]=key.split('|');if(from<start||from>date)return [];const item=s.items.find(i=>i.id===id);return [{from,title:item?version(item,from)?.title||'Activité':'Activité'}];});
  const checkins=days.map(d=>({date:d.date,...(s.settings.checkins?.[d.date]||{})})).filter(c=>c.energy);
  const habitText=habits.length?habits.map(h=>h.title+': '+h.completed+'/'+h.occurrences).join(' · '):'aucune habitude planifiée cette semaine';
  const projectText=projectRows.length?projectRows.filter(r=>r.done).length+'/'+projectRows.length+' action(s) projet validée(s)':'aucune action de projet planifiée cette semaine';
  const skippedText=skipped.length?skipped.length+' occurrence(s) mise(s) de côté ('+[...new Set(skipped.map(x=>x.title))].join(', ')+')':'aucune tâche facultative mise de côté';
  const postponedText=postponed.length?postponed.length+' occurrence(s) reportée(s) ('+[...new Set(postponed.map(x=>x.title))].join(', ')+')':'aucune tâche reportée';
  const ignoredText=ignored.length?ignored.length+' occurrence(s) passée(s) sans pénalité ('+[...new Set(ignored.map(x=>x.title))].join(', ')+')':'aucune occurrence passée';
  const energy=checkins.length?Math.round(checkins.reduce((n,c)=>n+c.energy,0)/checkins.length*10)/10:null;
  const moodCount=checkins.filter(c=>c.mood).length,notes=checkins.filter(c=>c.note).map(c=>shortDate(c.date)+' : '+c.note.replace(/\s+/g,' ').slice(0,180));
  const reflection=checkins.length?'Énergie : moyenne '+String(energy).replace('.',',')+'/5 sur '+checkins.length+' jour(s) noté(s). Humeur : '+moodCount+' jour(s) noté(s). Observations facultatives : '+(notes.length?notes.join(' · '):'aucune saisie')+'.':'Ressenti et difficultés : aucun point facultatif renseigné cette semaine.';
  const suggestion=energy!==null&&energy<=2.5?'Tes notes d’énergie indiquent une moyenne basse. Garde des objectifs faciles la semaine prochaine si cela t’aide ; rien ne sera augmenté automatiquement.':planned&&done/planned>=0.7?'Garde le rythme actuel la semaine prochaine ; aucune hausse de difficulté n’est nécessaire.':'Garde les objectifs faciles et choisis une seule petite amélioration si tu en as envie.';
  return 'Bilan du '+shortDate(start)+' au '+shortDate(date)+'\nRégularité : '+done+'/'+planned+' action(s), réparties sur '+activeDays+' jour(s).\nHabitudes : '+habitText+'.\nProjets : '+projectText+'.\nTâches facultatives mises de côté : '+skippedText+'.\nTâches reportées : '+postponedText+'.\nOccurrences passées : '+ignoredText+'.\n'+reflection+'\nSuggestion : '+suggestion;
}
export function dailyAdvice(s,now=new Date()){
  const date=day(now), p=s.profile, minute=now.getHours()*60+now.getMinutes();
  if(s.settings.quietDate===date || minute<minutes(working(s,date)?p.wake:p.restWake) || minute>=minutes(p.bed))return null;
  const pending=rows(s,date).filter(r=>!r.done);
  const timed=pending.filter(r=>r.time).map(r=>({r,delta:minutes(r.time)-minute}));
  const imminent=timed.filter(({delta})=>delta>=-15 && delta<=15)
    .sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta))[0];
  if(imminent){
    const r=imminent.r;
    return {kind:'reminder',text:'À '+r.time+' · '+r.title+'.',label:'Ouvrir le planning'};
  }
  const late=timed.find(({r,delta})=>r.type==='reminder' && delta<0);
  if(late)return {kind:'reminder',text:'Ton rappel de '+late.r.time+' reste à vérifier : '+late.r.title+'.',label:'Ouvrir le planning'};
  const untilWork=minutes(p.start)-minute;
  if(working(s,date) && untilWork>0 && untilWork<=30 && p.bag.trim()){
    return {kind:'reminder',text:'Avant le travail à '+p.start+', pense à prendre : '+p.bag.trim(),label:'Voir ma routine'};
  }
  if(working(s,date) && minute>=minutes(p.start) && minute<minutes(p.end)){
    return {kind:'work',text:'Ta plage de travail se termine à '+p.end+'. Tu peux reprendre les activités personnelles ensuite.',label:'Voir ma journée'};
  }
  const checkin=s.settings.checkins?.[date];
  if(checkin?.energy<=2&&dayMode(s,date)==='normal'&&modeCandidates(s,date).length){
    return {kind:'difficult',text:'Tu as noté une énergie basse aujourd’hui. Si tu le souhaites, on peut mettre de côté les tâches facultatives pour cette date. Rien ne changera avant ta confirmation.',label:'Alléger ma journée'};
  }
  for(const habit of pending.filter(r=>r.type==='habit' && !r.time)){
    let planned=0,done=0;
    for(let i=1;i<=14;i++){
      const occurrence=rows(s,offset(date,-i)).find(r=>r.id===habit.id);
      if(occurrence){planned++;if(occurrence.done)done++;}
    }
    if(planned>=4 && done>0 && done*2<planned && !(habit.light && habit.until>=date)){
      return {kind:'adjust',id:habit.id,text:'« '+habit.title+' » : '+done+' validation(s) sur '+planned+' occasions en deux semaines. Une dose plus petite te conviendrait-elle ?',label:'Revoir le dosage'};
    }
  }
  const flexible=pending.filter(r=>!r.time).sort((a,b)=>a.duration-b.duration)[0];
  if(flexible)return {kind:'task',text:'Tu peux commencer par « '+flexible.title+' ». Prévois '+flexible.duration+' min.',label:'Voir ma journée'};
  const next=timed.find(x=>x.delta>0);
  if(next)return {kind:'task',text:'Ta prochaine activité est « '+next.r.title+' », à '+next.r.time+'.',label:'Voir ma journée'};
  return {kind:'summary',text:pending.length?'Tes activités à heure fixe sont passées. Tu peux vérifier le planning à ton rythme.':recommendation(s,date),label:'Voir ma journée'};
}
export function recommendation(s,date=day()){
  const pending=rows(s,date).filter(r=>!r.done);
  if(!pending.length)return totals(s,date).done?'Tu as terminé le programme du jour. Garde le reste de ta journée pour toi.':'Ta journée est ouverte. Choisis une seule petite action pour commencer.';
  const easy=pending.reduce((a,b)=>a.duration<=b.duration?a:b);
  return 'Commence par « '+easy.title+' ». '+easy.duration+' min suffisent pour avancer aujourd’hui.';
}
// A provider returns plain text and an optional editor action. It never writes to the database.
export const localProvider={async reply(question,s,now=new Date()){
  const q=clean(question), date=day(now), pending=rows(s,date).filter(r=>!r.done);
  if(/ajout|creer|nouvelle/.test(q) && /habitude/.test(q))return {text:'Choisis une action facile à répéter. Tu peux préciser sa fréquence et la quantité qui te convient.',action:'habit'};
  if(/fatigu|alleger|difficile/.test(q))return {text:'Tu peux passer cette journée en mode difficile pour mettre de côté les tâches facultatives. Rien ne sera supprimé et tu pourras les réintégrer. Le changement attend ta confirmation.',action:'difficult'};
  if(/oublie|report|reorganis/.test(q))return {text:'Tu peux repositionner une tâche unique du planning. Choisis la tâche puis sa nouvelle date. Tes validations passées sont conservées.',action:'move'};
  if(/semaine|bilan|amelior/.test(q)){
    return {text:weeklyReport(s,date)};
  }
  if(/soiree|projet|temps|creneau/.test(q)){
    const evening=q.includes('soiree'), from=evening?17*60:0;
    for(let i=0;i<8;i++){
      const d=offset(date,i),window=availability(s,d,now,from).find(([a,b])=>b-a>=10);
      if(window){
        const [a,b]=window,project=s.memory.find(m=>m.type==='Projet');
        return {text:(i===0?'Aujourd’hui':'Le '+d.split('-').reverse().join('/'))+', de '+clock(a)+' à '+clock(Math.min(b,a+25))+', tu as un créneau estimé après tes obligations. '+(evening?'Consacre-le à une seule activité puis garde une pause.':project?'Tu peux avancer sur « '+project.text+' ».' : 'Tu peux le consacrer à ton projet.')};
      }
    }
    return {text:'Aucun créneau de dix minutes dans les huit prochains jours selon ton planning. Tu peux déplacer une tâche flexible.',action:'move'};
  }
  if(/aujourd|journee|programme|faire|bonjour/.test(q))return {text:pending.length?'Il te reste '+pending.length+' action(s). '+pending.map(r=>(r.time?r.time+' · ':'')+r.title).join(' • ')+'. '+recommendation(s,date):recommendation(s,date)};
  return {text:'Je peux consulter ton planning, chercher un créneau, préparer une soirée, alléger une habitude ou faire ton bilan de la semaine. Que souhaites-tu organiser ?'};
}};

