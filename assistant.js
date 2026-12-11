import {availability,clock,day,minutes,offset,period,rows,totals,working} from './model.js';
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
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
  if(/fatigu|alleger|difficile/.test(q))return {text:recommendation(s,date)+' Si tu le souhaites, choisis une habitude et une dose allégée avec une date de fin.',action:'light'};
  if(/oublie|report|reorganis/.test(q))return {text:'Tu peux repositionner une tâche unique du planning. Choisis la tâche puis sa nouvelle date. Tes validations passées sont conservées.',action:'move'};
  if(/semaine|bilan|amelior/.test(q)){
    const days=period(s,date,'week'), count=days.reduce((a,b)=>a+b.done,0), plan=days.reduce((a,b)=>a+b.planned,0);
    const active=days.filter(d=>d.done).length;
    return {text:'Depuis lundi, tu as validé '+count+' action(s) sur '+plan+' prévues, sur '+active+' jour(s). '+(count?'Reprends une action déjà réussie avant d’en ajouter une.':'Choisis une habitude courte à répéter cette semaine.')};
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

