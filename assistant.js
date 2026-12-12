import {availability,clock,day,minutes,offset,period,rows,totals,version,weekday,working,dayMode,modeCandidates} from './model.js';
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
  return 'Commence par « '+easy.title+' ». '+easy.duration+' min '+(easy.duration===1?'suffit':'suffisent')+' pour avancer aujourd’hui.';
}
function nextFreeBlock(s,date,now,from=0,to=1440){
  const profile=s.profile, today=date===day(now), current=today?now.getHours()*60+now.getMinutes():0;
  const start=Math.max(from,today?current:minutes(working(s,date)?profile.wake:profile.restWake));
  const end=Math.min(to,minutes(profile.bed));if(start>=end)return null;
  const events=[];
  if(working(s,date))events.push({start:minutes(profile.start),end:minutes(profile.end),label:'ta plage de travail'});
  for(const r of rows(s,date).filter(r=>r.time&&!r.done&&!r.deferredOut))events.push({start:minutes(r.time),end:minutes(r.time)+r.duration,label:r.title});
  events.sort((a,b)=>a.start-b.start);
  let cursor=start;
  for(const event of events){
    if(event.end<=cursor)continue;
    if(event.start<=cursor){cursor=Math.max(cursor,event.end);continue;}
    return {start:cursor,end:Math.min(end,event.start),before:event.label};
  }
  return cursor<end?{start:cursor,end,before:'ton heure de coucher'}:null;
}
function nextAction(s,date,limit,energy=s.settings.checkins?.[date]?.energy){
  const candidates=rows(s,date).filter(r=>!r.done&&!r.deferredOut&&!r.time&&r.duration<=limit);
  if(energy<=2)candidates.sort((a,b)=>({easy:0,moderate:1,challenging:2}[a.difficulty]??0)-({easy:0,moderate:1,challenging:2}[b.difficulty]??0)||a.duration-b.duration);
  else candidates.sort((a,b)=>({essential:0,important:1,optional:2}[a.priority]??1)-({essential:0,important:1,optional:2}[b.priority]??1)||b.duration-a.duration);
  return candidates[0]||null;
}
function shortTimeAnswer(s,now,requested){
  const date=day(now),profile=s.profile,minute=now.getHours()*60+now.getMinutes();
  if(date===day(now)&&minute<minutes(working(s,date)?profile.wake:profile.restWake))return {text:'Ton prochain réveil est prévu à '+(working(s,date)?profile.wake:profile.restWake)+'. Je te laisse te reposer et ne te propose pas de tâche avant.'};
  if(date===day(now)&&minute>=minutes(profile.bed))return {text:'Tu as dépassé l’heure de coucher que tu as choisie ('+profile.bed+'). Je ne te propose pas de tâche pour ce soir ; tu peux reprendre demain.'};
  if(working(s,date)&&minute>=minutes(profile.start)&&minute<minutes(profile.end))return {text:'Tu es dans ta plage de travail jusqu’à '+profile.end+'. Je garde tes activités personnelles pour après le travail.'};
  const block=nextFreeBlock(s,date,now);if(!block)return {text:'Je ne vois pas de créneau libre avant ton coucher. Tu peux garder ce moment pour toi ou revoir le planning quand tu en auras envie.'};
  const capacity=block.end-block.start,limit=Math.min(requested,capacity),action=nextAction(s,date,limit);
  const timeText=n=>n===1?'1 minute':n+' minutes';
  if(!action)return {text:'Tu as environ '+timeText(limit)+' libres avant '+block.before+', mais je ne vois pas d’activité suivie qui tienne dans ce créneau. Tu peux garder ce temps libre ; je n’ajoute rien au planning.'};
  return {text:'Tu as environ '+timeText(limit)+' libres avant '+block.before+'. L’activité suivie qui correspond le mieux à ce créneau est « '+action.title+' » ('+action.duration+' min). Je te la suggère sans déplacer ni ajouter d’activité.'};
}
function upcomingSunday(date,now){
  let days=(7-weekday(date))%7;
  if(days===0&&now.getHours()>=12)days=7;
  return offset(date,days);
}
function sundayMorning(s,now){
  const date=upcomingSunday(day(now),now), profile=s.profile;
  if(working(s,date)&&minutes(profile.start)<12&&minutes(profile.end)>minutes(profile.restWake))return {text:'Le dimanche '+shortDate(date)+' comprend une plage de travail prévue de '+profile.start+' à '+profile.end+'. Je ne place pas de ménage ni de courses dessus. Tu pourras regarder les tâches après le travail.'};
  const home=rows(s,date).filter(r=>!r.done&&!r.deferredOut&&!r.time&&['Ménage','Courses','Alimentation'].includes(s.categories.find(c=>c.id===r.category)?.name));
  if(!home.length)return {text:'Pour le dimanche '+shortDate(date)+', aucune tâche de ménage, de courses ou de repas n’est enregistrée. Si tu veux, choisis un seul modèle dans la bibliothèque ; je n’ajoute rien sans ton accord.',action:'library'};
  home.sort((a,b)=>a.duration-b.duration);
  const selected=home.slice(0,2),total=selected.reduce((sum,r)=>sum+r.duration,0);
  return {text:'Pour le dimanche '+shortDate(date)+', tu as '+home.length+' tâche(s) maison, courses ou repas déjà prévue(s). Tu pourrais commencer par « '+selected[0].title+' »'+(selected[1]?' puis, si tu en as envie, « '+selected[1].title+' »':'')+' (environ '+total+' min). Le reste de la matinée reste libre ; je n’ai rien déplacé.'};
}
// A provider returns plain text and an optional editor action. It never writes to the database.
export const localProvider={async reply(question,s,now=new Date()){
  const q=clean(question), date=day(now), pending=rows(s,date).filter(r=>!r.done);
  if(/ajout|creer|nouvelle/.test(q) && /habitude/.test(q))return {text:'Choisis une action facile à répéter. Tu peux préciser sa fréquence et la quantité qui te convient.',action:'habit'};
  if(/fatigu|alleger|difficile/.test(q))return {text:'Tu peux passer cette journée en mode difficile pour mettre de côté les tâches facultatives. Rien ne sera supprimé et tu pourras les réintégrer. Le changement attend ta confirmation.',action:'difficult'};
  if(/dimanche/.test(q)&&/matin|organis|menage|courses/.test(q))return sundayMorning(s,now);
  if(/pas envie.*cuisin|envie.*repas|propose.*repas|quoi.*manger/.test(q))return {text:'Je n’ai pas encore tes goûts ni la liste des aliments disponibles. Dis-moi deux ou trois ingrédients que tu as, et je chercherai une idée simple. Je ne planifie aucun repas et ne fais aucun achat sans ton choix.'};
  if(/\b\d+\s+(?:prochain(?:es)?\s+)?(?:min(?:ute)?s?|h(?:eure)?s?)\b/.test(q)&&/(faire|prochain|pendant|disponible|creneau)/.test(q)){
    const match=q.match(/\b(\d+)\s+(?:prochain(?:es)?\s+)?(min(?:ute)?s?|h(?:eure)?s?)\b/),amount=Number(match[1]),requested=match[2].startsWith('h')?amount*60:amount;
    return shortTimeAnswer(s,now,Math.min(240,Math.max(1,requested)));
  }
  if(/termine.*travail|fini.*travail|apres.*travail/.test(q)){
    const profile=s.profile,minute=now.getHours()*60+now.getMinutes();
    if(working(s,date)&&minute<minutes(profile.end))return {text:'Ta plage de travail est prévue jusqu’à '+profile.end+'. Je ne place rien pendant ce temps. Après, je peux t’aider à choisir une seule tâche courte et garder le reste de la soirée libre.'};
    const remaining=pending.filter(r=>!r.deferredOut),flexible=remaining.filter(r=>!r.time).sort((a,b)=>a.duration-b.duration);
    if(!remaining.length)return {text:'Aucune tâche ne reste enregistrée pour aujourd’hui. Tu peux garder ta soirée libre ; je n’ajoute rien au planning.'};
    const first=flexible[0]||remaining.sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))[0];
    return {text:'Il reste '+remaining.length+' activité(s) enregistrée(s) aujourd’hui. La plus courte est « '+first.title+' » ('+first.duration+' min)'+(first.time?' à '+first.time:'')+'. Tu peux en faire une seule puis garder du temps libre. Je n’ai rien réorganisé.'};
  }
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


