import {day,weekday,definition,version,widgets,offset} from './model.js';
import {memoryTypes} from './storage.js';
import {esc,btn,heading} from './views.js';
import {icon} from './icons.js';
export const input=(key,label,value,type='text',attrs='')=>'<label>'+label+'<input name="'+key+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
const area=(key,label,value)=>'<label>'+label+'<textarea name="'+key+'" rows="3" maxlength="4000">'+esc(value)+'</textarea></label>';
const options=(all,val)=>all.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===val?'selected':'')+'>'+esc(t)+'</option>').join('');
const select=(key,label,all,val)=>'<label>'+label+'<select name="'+key+'">'+options(all,val)+'</select></label>';
const checks=(active,name='days')=>'<div class="daychecks">'+[[1,'Lun'],[2,'Mar'],[3,'Mer'],[4,'Jeu'],[5,'Ven'],[6,'Sam'],[0,'Dim']].map(([d,t])=>'<label><input type="checkbox" name="'+name+'" value="'+d+'" '+(active.includes(d)?'checked':'')+'>'+t+'</label>').join('')+'</div>';
export const dialogHead=title=>'<div class="modalhead"><h2>'+esc(title)+'</h2>'+btn('close',icon('close',18),'iconbtn close')+'</div>';
const submit=(label='Enregistrer')=>'<button class="btn primary" type="submit">'+label+'</button>';
export function itemForm(s,item,kind,date){
  const v=item?version(item,day())||item.versions.at(-1):definition('',s.categories[kind==='habit'?1:0]?.id||s.categories[0].id,date,{cadence:kind==='habit'?'interval':'once'});
  const type=item?.type||kind;
  return dialogHead(item?'Modifier l’activité':type==='habit'?'Nouvelle micro-habitude':'Nouvelle activité')+'<form id="item-form" data-id="'+(item?.id||'')+'">'+
  select('type','Type',[['task','Tâche'],['habit','Micro-habitude'],['reminder','Rappel']],type).replace('<select','<select '+(item?'disabled':''))+
  input('title','Intitulé',v.title,'text','required maxlength="160" placeholder="Ex. Préparer mon sac"')+
  select('category','Catégorie',s.categories.map(c=>[c.id,c.name]),v.category)+
  '<div class="formgrid">'+input('date','Date de départ',v.date,'date','required')+input('time','Heure (facultative)',v.time,'time')+'</div>'+
  select('cadence','Fréquence',[['once','Une fois'],['interval','Tous les N jours'],['weekdays','Certains jours de la semaine'],['work','Les jours travaillés'],['rest','Les jours de repos']],v.cadence)+
  '<div data-field="interval">'+input('interval','Intervalle en jours',v.interval,'number','min="1" max="365" required')+'</div><fieldset data-field="weekdays"><legend>Jours de la semaine</legend>'+checks(v.days)+'</fieldset>'+
  input('duration','Durée estimée en minutes',v.duration,'number','min="1" max="1440" required')+
  '<fieldset data-field="habit"><legend>Dosage de l’habitude</legend><div class="formgrid">'+input('target','Quantité habituelle',v.target,'number','min="1" max="100000" required')+input('unit','Unité',v.unit,'text','required maxlength="40"')+'</div><small>La difficulté change uniquement sur ta décision.</small><div class="formgrid">'+input('light','Quantité allégée (0 = inactive)',v.light,'number','min="0" max="100000"')+input('until','Allégée jusqu’au',v.until,'date')+'</div></fieldset>'+
  (type==='reminder'?'<small>Le rappel apparaît dans le planning. Pour une alerte système, programme-le dans Rappels sur iPhone.</small>':'')+
  '<p class="formerror" role="alert"></p><div class="actions">'+(item?btn('archive','Archiver','btn subtle'):'')+submit()+'</div></form>';
}
export function memForm(m){
  return dialogHead(m?'Modifier la mémoire':'Ajouter à la mémoire')+'<form id="memory-form" data-id="'+(m?.id||'')+'">'+select('type','Type',memoryTypes.map(t=>[t,t]),m?.type||'Note')+area('text','Information',m?.text||'')+'<div class="actions">'+(m?btn('delete-memory','Supprimer','btn subtle'):'')+submit()+'</div></form>';
}
const widgetNames={assistant:'Assistant personnel',indicators:'Indicateurs du jour',planning:'Mon planning',habits:'Micro-habitudes',memory:'Objectifs et projets'};
export function settings(s,offline){
  const p=s.profile;
  return heading('Réglages','Personnalise ton rythme, tes widgets et tes sauvegardes.')+
  '<section class="panel"><h2>Mon profil et mon rythme</h2><form id="profile-form"><div class="formgrid">'+input('name','Prénom',p.name,'text','maxlength="80"')+input('occupation','Activité professionnelle',p.occupation,'text','maxlength="160"')+'</div>'+input('devices','Mes appareils',p.devices,'text','maxlength="160"')+'<fieldset><legend>Jours travaillés</legend>'+checks(p.days)+'</fieldset><div class="formgrid">'+input('start','Début du travail',p.start,'time','required')+input('end','Fin du travail',p.end,'time','required')+input('wake','Réveil · travail',p.wake,'time','required')+input('restWake','Réveil · repos',p.restWake,'time','required')+input('bed','Coucher',p.bed,'time','required')+'</div>'+area('routine','Routine du matin',p.routine)+area('bag','À prendre avant de partir',p.bag)+'<p class="formerror" role="alert"></p>'+submit()+'</form></section>'+
  '<section class="panel"><h2>Affichage</h2><form id="display-form">'+select('theme','Thème',[['dark','Sombre'],['light','Clair']],s.settings.theme)+'<fieldset><legend>Widgets du tableau de bord</legend>'+widgets.map(k=>'<label class="inline"><input name="widgets" value="'+k+'" type="checkbox" '+(s.settings.widgets.includes(k)?'checked':'')+'>'+widgetNames[k]+'</label>').join('')+'</fieldset>'+submit()+'</form></section>'+
  '<section class="panel"><h2>Catégories</h2><div class="chips">'+s.categories.map(c=>'<button data-act="category" data-id="'+c.id+'">'+esc(c.name)+' '+icon('edit',12)+'</button>').join('')+btn('category','Ajouter','btn subtle','plus')+'</div></section>'+
  '<section class="panel"><h2>Installation et données</h2><p id="cache-state">'+esc(offline)+'</p><div class="buttonrow">'+btn('ios','Guide iPhone','btn subtle','alarm')+btn('persist','Protéger le stockage','btn subtle','shield')+btn('export','Exporter la sauvegarde','btn subtle')+btn('restore','Restaurer un fichier JSON','btn subtle')+'</div><p class="hint">L’export contient ton historique, tes conversations et ta mémoire en clair. Conserve-le dans un emplacement privé.</p></section>';
}
export const iosGuide=()=>dialogHead('Utiliser Life OS sur iPhone')+'<div class="guide"><h3>Installer l’app</h3><p>Ouvre son adresse HTTPS stable dans Safari. Touche Partager, puis Sur l’écran d’accueil et active Ouvrir comme app web si proposé. Lance ensuite Life OS depuis son icône.</p><h3>Sans réseau et PC éteint</h3><p>Attends la confirmation du cache dans Réglages, puis ferme et rouvre l’app en mode avion. Le planning, les validations et l’assistant fonctionnent sur le téléphone. Exporte régulièrement une sauvegarde dans Fichiers.</p><h3>Alarmes et rappels fiables</h3><p>Dans Horloge → Alarmes, crée les réveils de travail et de repos. Pour une alerte supplémentaire, ajoute un rappel daté dans l’app Rappels. Life OS ne crée ni ne modifie ces alertes.</p><h3>Automatisation avec Raccourcis</h3><p>Dans Raccourcis → Automatisation, choisis Alarme → Quand mon alarme est arrêtée, puis ajoute une action comme afficher ta liste de départ. Cette automatisation Apple est configurée séparément de Life OS.</p><h3>Notifications de Life OS</h3><p>Les rappels actuels sont visibles uniquement quand Life OS est ouvert. Web Push est disponible pour les apps iPhone installées sur l’écran d’accueil à partir d’iOS 16.4, mais demande ton accord et un serveur d’envoi, qui n’est pas configuré ici. Elles ne remplacent pas une alarme hors connexion.</p><h3>Évolution native</h3><p>AlarmKit pourra être étudié pour une future app iOS native sous iOS 26 ou ultérieur. Apple demande une autorisation par app. Cette PWA ne peut pas programmer directement ces alarmes.</p></div>';

