import {defaults,initialEntries} from './defaults.js';
export const uid = () => crypto.randomUUID();
export const day = (date = new Date()) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
export const parseDay = key => new Date(key + 'T12:00:00');
export function offset(key, n) {
  const d = parseDay(key);
  d.setDate(d.getDate()+n);
  return day(d);
}
export const serial = key => Date.parse(key+'T00:00:00Z') / 86400000;
export const weekday = key => parseDay(key).getDay();
export const minutes = value => { const [h,m] = value.split(':').map(Number); return h*60+m; };
export const clock = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export const validDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && day(parseDay(s))===s;
export const validTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const widgets = ['assistant','indicators','planning','habits','memory'];
export const categoryNames = ['Travail','Sport','Sommeil','Alimentation','Ménage','Courses','Hygiène','Administratif','Finances personnelles','Projets informatiques','Loisirs','Vie sociale'];
const goal = (id,title,category,type,description,extra={}) => ({id,title,category,type,description,difficulty:'easy',priority:'optional',trigger:'',minimum:'',cadence:type==='habit'?'interval':'once',interval:1,days:[1,2,3,4,5],time:'',duration:5,target:1,unit:'fois',...extra});
export const goalTemplateGroups = [
  {id:'health',title:'Santé et mouvement',description:'Des gestes simples, à ton rythme.',templates:[
    goal('pushups','Faire des pompes','Sport','habit','Une petite série, sans augmenter automatiquement la difficulté.',{cadence:'interval',interval:2,duration:3,target:10,unit:'pompes',minimum:'Faire une seule pompe, si tu le souhaites.'}),
    goal('water-wake','Boire un verre d’eau au réveil','Hygiène','habit','Un repère facile à associer au début de la journée.',{aliases:['Boire un verre d’eau'],cadence:'interval',interval:1,duration:1,target:1,unit:'verre',trigger:'Au réveil',minimum:'Quelques gorgées.'}),
    goal('water-day','Boire un verre d’eau dans la journée','Hygiène','habit','Un rappel doux, à l’heure qui te convient.',{cadence:'interval',duration:1,target:1,unit:'verre',minimum:'Quelques gorgées.'}),
    goal('walk','Faire une courte promenade','Sport','habit','La durée et la fréquence sont modifiables avant l’ajout.',{cadence:'interval',interval:2,duration:10,target:1,unit:'promenade',minimum:'Marcher deux minutes.'}),
    goal('fresh-air','Prendre l’air quelques minutes','Loisirs','habit','Une pause dehors, selon tes disponibilités.',{cadence:'interval',interval:2,duration:5,target:1,unit:'pause',minimum:'Ouvrir la fenêtre ou sortir un instant.'}),
    goal('hygiene','Prendre un moment pour mon hygiène personnelle','Hygiène','habit','À adapter aux gestes qui te conviennent.',{cadence:'work',duration:5,target:1,unit:'routine',trigger:'Au début ou à la fin de la journée',minimum:'Garder un seul geste essentiel.'}),
    goal('drinks','Faire le point sur les boissons énergisantes ou sodas','Alimentation','task','Suivi facultatif et sans jugement ; aucun changement n’est imposé.',{cadence:'interval',interval:7,duration:2,target:1,unit:'bilan'})
  ]},
  {id:'recovery',title:'Sommeil et récupération',description:'Préparer le repos et alléger les journées difficiles.',templates:[
    goal('prepare-tomorrow','Préparer mes affaires pour demain','Sommeil','reminder','Un rappel visuel dans le planning ; les alertes quand l’app est fermée ne sont pas incluses.',{cadence:'work',time:'21:00',duration:5,trigger:'Le soir',minimum:'Préparer seulement l’objet le plus important.'}),
    goal('check-wake','Vérifier mon prochain réveil','Sommeil','reminder','Une vérification manuelle ; LIFE OS ne modifie pas l’alarme de l’iPhone.',{cadence:'work',time:'21:00',duration:1,trigger:'Avant de se coucher'}),
    goal('wind-down','Prévoir un moment calme avant le coucher','Sommeil','habit','Choisis une durée et un horaire compatibles avec ta soirée.',{cadence:'interval',duration:10,target:1,unit:'moment',trigger:'Avant le coucher',minimum:'Deux minutes sans écran.'}),
    goal('bedtime','Commencer ma routine du soir','Sommeil','habit','La régularité peut se construire progressivement.',{cadence:'interval',duration:10,target:1,unit:'routine',trigger:'À l’heure choisie'}),
    goal('recovery','Garder un créneau de récupération','Loisirs','task','Un temps sans objectif de productivité.',{cadence:'rest',duration:20,trigger:'Jour de repos'})
  ]},
  {id:'home',title:'Maison',description:'Répartir l’entretien en petites tâches.',templates:[
    goal('tidy-five','Ranger pendant cinq minutes','Ménage','habit','Une courte session suffit ; tu peux arrêter au bout de cinq minutes.',{cadence:'interval',duration:5,target:1,unit:'session',minimum:'Ranger un seul objet.'}),
    goal('dishes','Faire la vaisselle','Ménage','task','Choisis le jour et la durée qui conviennent.',{duration:10}),
    goal('counter','Nettoyer le plan de travail','Ménage','task','À programmer après un repas ou au moment de ton choix.',{duration:5,trigger:'Après un repas, si utile'}),
    goal('trash','Sortir les poubelles','Ménage','task','Une tâche ponctuelle, à dater selon le ramassage.',{duration:5}),
    goal('laundry','Lancer une lessive','Ménage','task','Pense à choisir une date adaptée.',{duration:5}),
    goal('fold-laundry','Ranger le linge propre','Ménage','task','Tu peux commencer par quelques pièces.',{duration:10,minimum:'Ranger trois pièces.'}),
    goal('vacuum','Passer l’aspirateur','Ménage','task','À placer sur un créneau libre.',{duration:15}),
    goal('bathroom','Nettoyer la salle de bain','Ménage','task','Tu peux fractionner cette tâche en plusieurs étapes.',{duration:20}),
    goal('sunday-clean','Prévoir les tâches ménagères du dimanche matin','Ménage','task','Un créneau proposé, à ajuster ou déplacer avant l’enregistrement.',{cadence:'weekdays',days:[0],time:'09:00',duration:30,trigger:'Dimanche matin'}),
    goal('sheets','Changer les draps','Ménage','task','Choisis une fréquence réaliste.',{cadence:'interval',interval:14,duration:10}),
    goal('declutter','Désencombrer un petit espace','Ménage','habit','Un tiroir ou une petite zone à la fois.',{cadence:'interval',interval:7,duration:10,target:1,unit:'zone',trigger:'Quand tu as un peu d’énergie',minimum:'Ranger un seul objet'})
  ]},
  {id:'food',title:'Repas et courses',description:'T’organiser avec les aliments disponibles et ton budget.',templates:[
    goal('meal','Prévoir un repas simple','Alimentation','task','Tu choisis le repas selon tes envies et ce que tu as déjà.',{cadence:'work',duration:10}),
    goal('check-food','Vérifier les aliments disponibles','Courses','task','Noter seulement les informations que tu renseignes toi-même.',{cadence:'interval',interval:7,duration:5}),
    goal('shopping-list','Préparer une liste de courses','Courses','task','La liste est une tâche locale ; aucun achat n’est réalisé.',{cadence:'interval',interval:7,duration:10}),
    goal('two-week-shop','Préparer les courses des deux prochaines semaines','Courses','task','À ajuster à ton budget et à tes besoins.',{cadence:'interval',interval:14,duration:20}),
    goal('batch-cook','Préparer plusieurs portions','Alimentation','task','Seulement si cela simplifie ta semaine.',{duration:30,minimum:'Préparer une portion supplémentaire.'}),
    goal('leftovers','Penser aux restes disponibles','Alimentation','task','Un repère pour limiter le gaspillage.',{cadence:'interval',interval:2,duration:2}),
    goal('defrost','Vérifier si un aliment doit décongeler','Alimentation','task','À programmer la veille du repas concerné.',{duration:2,trigger:'La veille du repas'}),
    goal('expiry','Vérifier les dates des produits renseignés','Alimentation','task','L’app ne suit aucune date tant que tu ne les as pas saisies.',{cadence:'interval',interval:7,duration:5})
  ]},
  {id:'social',title:'Vie sociale et familiale',description:'Entretenir les liens sans transformer les échanges en obligations.',templates:[
    goal('friend','Prendre des nouvelles d’un ami','Vie sociale','task','Choisis la personne et la fréquence qui te conviennent.',{cadence:'interval',interval:14,duration:5}),
    goal('family-message','Envoyer un message à un proche','Vie sociale','task','Le message reste entièrement sous ton contrôle.',{cadence:'interval',interval:14,duration:5}),
    goal('grandparents','Appeler mes grands-parents','Vie sociale','task','Aucun appel n’est passé automatiquement.',{cadence:'interval',interval:30,duration:15}),
    goal('mother','Prendre des nouvelles de ma mère','Vie sociale','task','À personnaliser ou désactiver selon tes souhaits.',{cadence:'interval',interval:7,duration:5}),
    goal('outing','Proposer une activité à un ami','Vie sociale','task','Tu décides si et quand envoyer une proposition.',{cadence:'interval',interval:30,duration:5}),
    goal('event','Préparer un anniversaire ou événement','Vie sociale','task','Ajoute toi-même la date de l’événement.',{duration:10})
  ]},
  {id:'finance',title:'Finances personnelles',description:'Des vérifications manuelles ; aucune opération bancaire automatique.',templates:[
    goal('balance','Consulter le solde de mon compte','Finances personnelles','task','L’app ne se connecte pas à ta banque.',{cadence:'interval',interval:7,duration:3}),
    goal('bills','Vérifier les prochaines factures','Finances personnelles','task','Aucun paiement ne sera déclenché.',{cadence:'interval',interval:7,duration:5}),
    goal('spending','Faire le point sur mes dépenses de la semaine','Finances personnelles','task','Tu peux conserver ce bilan dans ta banque ou ta mémoire privée.',{cadence:'interval',interval:7,duration:10}),
    goal('rent','Vérifier la prochaine échéance de loyer','Finances personnelles','task','Crée une date adaptée à ton contrat ; aucun virement automatique.',{cadence:'interval',interval:30,duration:3}),
    goal('repayments','Vérifier mes remboursements en cours','Finances personnelles','task','Saisie et vérification manuelles uniquement.',{cadence:'interval',interval:30,duration:10}),
    goal('subscriptions','Faire le point sur mes abonnements','Finances personnelles','task','L’app ne résilie aucun abonnement.',{cadence:'interval',interval:90,duration:15}),
    goal('savings','Vérifier mon objectif d’épargne','Finances personnelles','task','Aucun transfert d’argent ne sera effectué.',{cadence:'interval',interval:30,duration:5})
  ]},
  {id:'admin',title:'Administratif et autonomie',description:'Suivre les démarches et échéances que tu ajoutes.',templates:[
    goal('admin-pending','Faire le point sur mes démarches en attente','Administratif','task','Note les démarches que tu veux suivre.',{cadence:'interval',interval:7,duration:10}),
    goal('mail','Consulter les courriers importants','Administratif','task','La boîte aux lettres n’est pas consultée automatiquement.',{cadence:'interval',interval:7,duration:5}),
    goal('documents','Vérifier les documents à transmettre','Administratif','task','Ajoute une date ou une échéance si tu la connais.',{cadence:'interval',interval:7,duration:10}),
    goal('vehicle','Faire le point sur l’entretien du véhicule','Administratif','task','Suis manuellement les révisions et réparations.',{cadence:'interval',interval:30,duration:10}),
    goal('renewals','Vérifier une échéance ou un renouvellement','Administratif','task','Crée une tâche et sa date de départ pour l’échéance concernée.',{duration:5})
  ]},
  {id:'learning',title:'IA et apprentissage',description:'Apprendre par petites sessions et garder une trace de tes découvertes.',templates:[
    goal('ai-feature','Découvrir une fonctionnalité d’IA','Projets informatiques','task','Une exploration courte, sans objectif de performance.',{cadence:'interval',interval:7,duration:10,minimum:'Découvrir une seule idée.'}),
    goal('it-skill','Apprendre une compétence informatique','Projets informatiques','habit','Choisis une compétence et une fréquence réaliste.',{cadence:'interval',interval:2,duration:15,target:1,unit:'session',minimum:'Apprendre pendant trois minutes.'}),
    goal('learn-15','Consacrer quinze minutes à un apprentissage','Projets informatiques','habit','La durée reste modifiable.',{cadence:'interval',interval:2,duration:15,target:1,unit:'session',minimum:'Ouvrir le cours et lire une page.'}),
    goal('try-tool','Tester un outil ou une automatisation','Projets informatiques','task','Aucune action externe n’est lancée par cette tâche.',{duration:15}),
    goal('document','Noter ce que j’ai appris','Projets informatiques','task','Quelques lignes suffisent.',{duration:5,minimum:'Noter un seul point'}),
    goal('improve-assistant','Faire avancer mon assistant personnel','Projets informatiques','task','Choisir une prochaine action concrète.',{cadence:'interval',interval:7,duration:20}),
    goal('automation-ideas','Repérer une tâche répétitive à simplifier','Projets informatiques','task','Toute automatisation future demandera ton accord.',{cadence:'interval',interval:14,duration:10})
  ]},
  {id:'projects',title:'Projets personnels et professionnels',description:'Garder un cap et limiter le nombre de projets actifs.',templates:[
    goal('daily-priority','Définir ma priorité principale du jour','Projets informatiques','task','Choisis une priorité à la fois.',{cadence:'work',duration:3,priority:'important'}),
    goal('project-session','Avancer quinze minutes sur un projet','Projets informatiques','habit','Une courte session peut suffire.',{cadence:'interval',interval:2,duration:15,target:1,unit:'session',minimum:'Ouvrir le projet et faire une petite étape.'}),
    goal('projects-review','Faire le point sur mes projets actifs','Projets informatiques','task','Tu gardes la décision sur les projets à poursuivre.',{cadence:'interval',interval:7,duration:10}),
    goal('next-action','Définir la prochaine action concrète d’un projet','Projets informatiques','task','Une action claire et faisable.',{duration:5}),
    goal('agents','Suivre l’avancement de mes agents IA','Projets informatiques','task','Vérification manuelle ; l’app ne surveille pas d’autres services.',{cadence:'interval',interval:7,duration:10}),
    goal('content-ideas','Organiser une idée de contenu','Projets informatiques','task','Note une seule idée à la fois.',{cadence:'interval',interval:7,duration:10}),
    goal('professional-skill','Faire progresser une compétence professionnelle','Projets informatiques','habit','Une progression à ton rythme.',{cadence:'interval',interval:7,duration:15,target:1,unit:'session',minimum:'Cinq minutes de pratique.'})
  ]},
  {id:'wellbeing',title:'Bien-être et temps libre',description:'Observer ta journée avec bienveillance et préserver du temps pour toi.',templates:[
    goal('energy','Noter mon niveau d’énergie','Loisirs','task','Facultatif ; aucun jugement ou diagnostic.',{cadence:'interval',duration:1}),
    goal('mood','Noter mon humeur, si je le souhaite','Loisirs','task','Facultatif ; le modèle ne demande aucune donnée médicale.',{cadence:'interval',duration:1}),
    goal('me-time','Prendre un moment pour moi','Loisirs','habit','Choisis une activité qui te fait du bien.',{cadence:'interval',interval:2,duration:15,target:1,unit:'moment',minimum:'Cinq minutes pour souffler.'}),
    goal('success','Noter une réussite de ma journée','Loisirs','task','Une petite réussite compte aussi.',{cadence:'work',time:'20:30',duration:2}),
    goal('difficulty','Noter une difficulté rencontrée','Loisirs','task','Seulement si cela t’aide ; tu peux laisser ce modèle de côté.',{cadence:'work',time:'20:30',duration:3}),
    goal('pleasure','Prévoir une activité qui me fait plaisir','Loisirs','task','Un loisir n’a pas besoin d’être productif.',{cadence:'rest',duration:20}),
    goal('free-time','Garder un créneau de temps libre','Loisirs','task','Le temps libre n’est pas un objectif à valider.',{cadence:'rest',duration:30})
  ]}
];
export function definition(title,category,date,extra={}) {
  return {title,category,date,cadence:'once',interval:1,days:[1,2,3,4,5],time:'',duration:10,target:1,unit:'fois',light:0,until:'',suspendedUntil:'',archived:false,description:'',difficulty:'easy',priority:'important',trigger:'',minimum:'',...extra};
}
export function createItem(type,from,data) {
  return {id:uid(),type,versions:[{from,...data}]};
}
export function seed(today=day()) {
  const categories=categoryNames.map((name,i)=>({id:'c'+i,name}));
  const make=(type,title,c,extra)=>createItem(type,today,definition(title,'c'+c,today,extra));
  return {schema:1,started:today,profile:{name:'',...defaults,days:[1,2,3,4,5],routine:'Boire un verre d’eau et préparer le petit-déjeuner.',bag:'Clés, téléphone et affaires de travail.'},
    scheduleHistory:[],categories,...initialEntries(make,uid),logs:{},chat:[],settings:{theme:'dark',widgets:[...widgets],dayModes:{},daySkips:{},checkins:{},deferrals:{},ignoredOccurrences:{}}};
}
export function version(item,date) { return item.versions.findLast(v=>v.from<=date); }
export const modeNames={normal:'Normale',difficult:'Difficile',productive:'Productive'};
export const dayMode=(s,date)=>s.settings?.dayModes?.[date]||'normal';
export function modeCandidates(s,date){return rows(s,date).filter(r=>r.type!=='habit'&&r.priority==='optional'&&!r.done&&!r.deferredOut);}
export function applyDayMode(s,date,mode,skipIds=[]){
  if(!validDate(date)||!Object.hasOwn(modeNames,mode))throw Error('Mode de journée invalide.');
  s.settings.dayModes??={};s.settings.daySkips??={};
  if(mode==='normal')delete s.settings.dayModes[date];else s.settings.dayModes[date]=mode;
  if(mode==='difficult'){
    const available=new Set(rows(s,date,true).filter(r=>r.type!=='habit'&&r.priority==='optional'&&!r.done&&!r.deferredOut).map(r=>r.id));
    const ids=[...new Set(skipIds)].filter(id=>available.has(id));
    if(ids.length)s.settings.daySkips[date]=ids;else delete s.settings.daySkips[date];
  }else delete s.settings.daySkips[date];
}
export function restoreDayItem(s,id,date){
  const remaining=(s.settings.daySkips?.[date]||[]).filter(itemId=>itemId!==id);
  if(remaining.length)s.settings.daySkips[date]=remaining;else delete s.settings.daySkips[date];
}
export function skippedRows(s,date){const ids=s.settings?.daySkips?.[date]||[];return rows(s,date,true).filter(r=>ids.includes(r.id)&&!r.deferredOut);}
const hasDeferredOccurrence=(s,id,date)=>Object.entries(s.settings?.deferrals||{}).some(([source,target])=>source.split('|')[1]===id&&target===date);
export function deferOccurrence(s,id,from,to,today=day()){
  if(!validDate(from)||!validDate(to)||from<today||to<=from)throw Error('Choisis une date future pour cette occurrence.');
  const item=s.items.find(x=>x.id===id);
  if(!item||item.type==='habit')throw Error('Seules les tâches et les rappels peuvent être reportés.');
  const v=version(item,from);
  if(!v||v.archived||(!due(v,s,from)&&!hasDeferredOccurrence(s,id,from)))throw Error('Cette activité n’est pas prévue à la date choisie.');
  if(s.logs[from+'|'+id])throw Error('Cette activité est déjà validée.');
  s.settings.deferrals??={};
  const key=from+'|'+id;
  if(s.settings.deferrals[key])throw Error('Cette occurrence a déjà été reportée.');
  if(Object.entries(s.settings.deferrals).some(([source,target])=>source.split('|')[1]===id&&target===to))throw Error('Cette tâche a déjà une occurrence reportée à cette date.');
  s.settings.deferrals[key]=to;
}
export function cancelDeferral(s,id,from){
  if(s.settings.deferrals)delete s.settings.deferrals[from+'|'+id];
}
export function ignoreOccurrence(s,id,date,today=day()){
  if(!validDate(date)||!validDate(today)||date<today)throw Error('Tu peux passer une occurrence aujourd’hui ou à venir.');
  const key=date+'|'+id;
  if(s.settings.ignoredOccurrences?.[key])throw Error('Cette occurrence est déjà passée.');
  if(s.logs[key])throw Error('Cette occurrence est déjà validée.');
  const occurrence=rows(s,date).find(r=>r.id===id);
  if(!occurrence||occurrence.deferredOut)throw Error('Cette activité n’est pas prévue à cette date.');
  s.settings.ignoredOccurrences??={};
  s.settings.ignoredOccurrences[key]=true;
}
export function restoreIgnoredOccurrence(s,id,date,today=day()){
  if(!validDate(date)||!validDate(today)||date<today)throw Error('Une journée passée est en lecture seule.');
  const key=date+'|'+id;
  if(!s.settings.ignoredOccurrences?.[key])throw Error('Cette occurrence n’est pas marquée comme passée.');
  delete s.settings.ignoredOccurrences[key];
}
export function ignoredRows(s,date){
  const ignored=s.settings?.ignoredOccurrences||{};
  return rows(s,date,false,true).filter(r=>ignored[date+'|'+r.id]);
}
export function saveCheckin(s,date,energy,mood='',note='',today=day()){
  if(!validDate(date)||date>today)throw Error('Tu peux noter une journée passée ou celle d’aujourd’hui.');
  if(!Number.isInteger(energy)||energy<1||energy>5)throw Error('Choisis un niveau d’énergie entre 1 et 5.');
  if(!['','difficult','neutral','positive'].includes(mood))throw Error('Humeur invalide.');
  note=String(note).trim();
  if(note.length>500)throw Error('La note doit contenir 500 caractères maximum.');
  s.settings.checkins??={};
  s.settings.checkins[date]={energy,mood,note};
}
export function clearCheckin(s,date){if(s.settings.checkins)delete s.settings.checkins[date];}
export function revise(item,from,data) {
  item.versions=item.versions.filter(v=>v.from!==from);
  item.versions.push({...data,from});
  item.versions.sort((a,b)=>a.from.localeCompare(b.from));
}
export function setHabitSuspension(s,id,until,today=day()) {
  if(!validDate(today))throw Error('Date du jour invalide.');
  const item=s.items.find(x=>x.id===id);
  if(!item||item.type!=='habit')throw Error('Cette activité n’est pas une micro-habitude.');
  if(until!==''&&(!validDate(until)||until<today))throw Error('Choisis une date de reprise égale ou postérieure à aujourd’hui.');
  const current=version(item,today);
  if(!current||current.archived)throw Error('Cette habitude n’est pas active aujourd’hui.');
  revise(item,today,{...current,suspendedUntil:until});
}
export function working(s,date) {
  const h=s.scheduleHistory.find(v=>date<v.until);
  return (h?.days ?? s.profile.days).includes(weekday(date));
}
export function due(v,s,date) {
  if(!v || v.archived || date<v.date || (v.suspendedUntil && date<=v.suspendedUntil)) return false;
  switch(v.cadence){
    case 'once':return date===v.date;
    case 'interval':return (serial(date)-serial(v.date))%v.interval===0;
    case 'weekdays':return v.days.includes(weekday(date));
    case 'work':return working(s,date);
    case 'rest':return !working(s,date);
    default:return false;
  }
}
export function rows(s,date,includeModeSkipped=false,includeIgnored=false) {
  const skipped=includeModeSkipped?[]:s.settings?.daySkips?.[date]||[];
  return s.items.flatMap(item=>{
    const v=version(item,date), key=date+'|'+item.id, log=s.logs[key], deferredTo=s.settings?.deferrals?.[key];
    const incoming=Object.entries(s.settings?.deferrals||{}).find(([source,target])=>source.split('|')[1]===item.id&&target===date)?.[0]?.split('|')[0]||'';
    if(!v || v.archived || skipped.includes(item.id) || (!includeIgnored&&s.settings?.ignoredOccurrences?.[key]) || (!log&&!due(v,s,date)&&!incoming))return [];
    return [{...v,id:item.id,type:item.type,amount:log?.amount ?? (v.light && date<=v.until?v.light:v.target),done:!!log,deferredFrom:incoming,deferredTo:deferredTo||'',deferredOut:!!deferredTo&&!log}];
  }).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
}
export function toggle(s,id,date) {
  const key=date+'|'+id;
  if(s.logs[key]){ delete s.logs[key];return; }
  const r=rows(s,date).find(x=>x.id===id);
  if(r && !r.deferredOut && date<=day()) s.logs[key]={amount:r.amount,unit:r.unit};
}
export function totals(s,date) {
  const list=rows(s,date).filter(x=>!x.deferredOut), done=list.filter(x=>x.done).length;
  return {planned:list.length,done,percent:list.length?Math.round(done/list.length*100):0};
}
export function nextWake(s,now=new Date()) {
  let date=day(now);
  const wake=d=>working(s,d)?s.profile.wake:s.profile.restWake;
  if(now.getHours()*60+now.getMinutes()>=minutes(wake(date)))date=offset(date,1);
  return {date,time:wake(date)};
}
export function availability(s,date,now=new Date(),earliest=0) {
  const p=s.profile, work=working(s,date);
  const start=Math.max(minutes(work?p.wake:p.restWake),earliest,date===day(now)?now.getHours()*60+now.getMinutes():0);
  const end=minutes(p.bed);
  const occupied=work?[[minutes(p.start),minutes(p.end)]]:[];
  let floating=0;
  for(const r of rows(s,date).filter(r=>!r.done&&!r.deferredOut)) {
    if(r.time)occupied.push([minutes(r.time),minutes(r.time)+r.duration]);
    else floating+=r.duration;
  }
  const windows=[];
  let cursor=start;
  for(const [a,b] of occupied.sort((x,y)=>x[0]-y[0])){
    if(a>cursor && end>cursor)windows.push([cursor,Math.min(a,end)]);
    cursor=Math.max(cursor,b);
  }
  if(cursor<end)windows.push([cursor,end]);
  // Reserve flexible activities in the earliest available minutes.
  for(const w of windows){const used=Math.min(floating,w[1]-w[0]);w[0]+=used;floating-=used;}
  return windows.filter(w=>w[0]<w[1]);
}
export function period(s,date,span) {
  let start=date;
  if(span==='week')start=offset(date,-((weekday(date)+6)%7));
  if(span==='month')start=date.slice(0,7)+'-01';
  if(span==='year')start=date.slice(0,4)+'-01-01';
  const days=[];
  for(let d=start;d<=date;d=offset(d,1))days.push({date:d,...totals(s,d)});
  return days;
}
export function importLines(input) {
  let text=input;
  if (/^\s*[[{]/.test(input)){
    try{
      const lines=[];
      function walk(obj,path){
        if(Array.isArray(obj))obj.forEach(v=>walk(v,path));
        else if(obj && typeof obj==='object')Object.entries(obj).forEach(([k,v])=>walk(v,[...path,k]));
        else if(['string','number','boolean'].includes(typeof obj))lines.push([...path,String(obj)].join(' · '));
      }
      walk(JSON.parse(input),[]);text=lines.join('\n');
    }catch{ /* Plain text may begin with a bracket. */ }
  }
  text=text.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,'');
  const secret=/pass(?:word|phrase)|mot de passe|secret|token|api[ _-]?key|clé[ _-]?(?:api|privée)|bearer\s|iban|carte bancaire|ssh-(rsa|ed25519)|sk-[\w-]{10,}|gh[pousr]_|AKIA[A-Z0-9]{16}|eyJ[\w-]+\.|\b(?:\d[ -]?){13,19}\b/i;
  return [...new Set(text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x && !secret.test(x) && x.length<=2000))].slice(0,200);
}

