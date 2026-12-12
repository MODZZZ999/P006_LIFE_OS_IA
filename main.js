import {day,offset,validDate,uid,createItem,revise,version,toggle,importLines,goalTemplateGroups,applyDayMode,modeCandidates,restoreDayItem,dayMode,deferOccurrence,cancelDeferral,saveCheckin,clearCheckin,setHabitSuspension,ignoreOccurrence,restoreIgnoredOccurrence} from './model.js';
import {openDB,change,validate,getPrivate,setPrivate,removePrivate} from './storage.js';
import {createCloud} from './cloud.js';
import {synchronize} from './sync.js';
import {localProvider} from './assistant.js';
import {drawOrb} from './orb.js';
import {icon} from './icons.js';
import {esc,btn,navs,shell,home,planning,habits,stats,chat,memory,prompts,adviceContent,goalLibrary} from './views.js';
import {input,dialogHead,itemForm,memForm,settings,iosGuide,passwordResetForm,checkinForm,deferForm,suspendForm} from './forms.js';
const $=q=>document.querySelector(q);
let state,page,planDate=day(),statsDate=day(),span='week',today=day(),offline='Préparation du cache hors connexion…',timer;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('life-os-state'):null;
const cloud=createCloud();let cloudSession=null,cloudSyncEnabled=false,cloudSyncChats=false,syncBusy=false,syncQueued=false,recoveryPending=false,recoveryIssue='';
const syncBaseKey=userId=>'sync-base-'+userId,syncEnabledKey=userId=>'sync-enabled-'+userId,syncChatsKey=userId=>'sync-chats-'+userId;
function notice(message){const el=$('#notice');el.textContent=message;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),4100);}
function cloudStatus(){return {configured:cloud.configured,email:cloudSession?.user?.email||'',syncEnabled:cloudSyncEnabled,syncChats:cloudSyncChats};}
async function consumeAuthFragment(){
  const fragment=new URLSearchParams(location.hash.slice(1));
  if(fragment.get('type')==='recovery'){
    try{
      cloudSession=await cloud.consumePasswordRecovery(fragment.get('access_token'),fragment.get('refresh_token'),fragment.get('expires_in'));
      await setPrivate('cloud-session',cloudSession);await setPrivate('password-recovery-pending',true);recoveryPending=true;
    }catch(error){recoveryIssue=error.message||'Le lien ne fonctionne plus. Demande un nouvel e-mail.';}
  }
  if(fragment.has('access_token')||fragment.has('refresh_token')||fragment.has('type'))history.replaceState(null,'',location.pathname+location.search+'#settings');
}
function clockTick(){
  const el=$('#clock');
  if(el)el.textContent=new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
}
function render(){
  page=location.hash.slice(1)||'home';if(!navs.some(n=>n[0]===page))page='home';
  document.documentElement.dataset.theme=state.settings.theme;
  const ui=shell(page,state);for(const id of ['rail','top','mobile'])$('#'+id).innerHTML=ui[id];
  const views={home:()=>home(state,day()),plan:()=>planning(state,planDate),habits:()=>habits(state,day()),stats:()=>stats(state,statsDate,span),assistant:()=>chat(state),memory:()=>memory(state),settings:()=>settings(state,offline,cloudStatus())};
  $('#content').innerHTML=(page==='home'?'':'<aside id="reminder-banner" aria-live="polite"></aside>')+views[page]();refreshAdvice();document.title=navs.find(n=>n[0]===page)[2]+' · Life OS IA';
  drawOrb($('#orb'));clockTick();if(page==='assistant'){const log=$('.messages');log.scrollTop=log.scrollHeight;}
}
function refreshAdvice(){
  for(const [selector,compact] of [['#advice',false],['#reminder-banner',true]]){
    const el=$(selector);if(!el)continue;
    const html=adviceContent(state,compact);
    if(el._adviceHtml!==html){el.innerHTML=html;el._adviceHtml=html;}
  }
}
function updateDay(){
  const current=day();
  if(today!==current){if(planDate===today)planDate=current;if(statsDate===today)statsDate=current;today=current;if(state)render();}
  clockTick();
}
async function usableCloudSession(){
  if(!cloudSession)cloudSession=await getPrivate('cloud-session');
  if(!cloudSession)throw Error('Connecte-toi avant la synchronisation.');
  if(Number(cloudSession.expires_at)<Math.floor(Date.now()/1000)+60){cloudSession=await cloud.refresh(cloudSession);await setPrivate('cloud-session',cloudSession);}
  return cloudSession;
}
async function runCloudSync(choice=null,announce=true){
  const session=await usableCloudSession(),base=await getPrivate(syncBaseKey(session.user.id)),local=await change();
  const result=await synchronize({cloud,session,local,base,choice,includeChats:cloudSyncChats});
  if(result.direction==='download')state=await change(()=>result.state);
  await setPrivate(syncBaseKey(session.user.id),result.base);
  cloudSyncEnabled=true;await setPrivate(syncEnabledKey(session.user.id),true);
  channel?.postMessage('changed');render();
  if(announce)notice(({upload:'Données synchronisées vers ton compte.',download:'Données du compte restaurées sur cet appareil.',replace:'Copie locale confirmée sur le compte.',none:'Tes appareils sont à jour.'})[result.direction]);
  return result;
}
function conflictChoice(message){
  modal(dialogHead('Choisir la copie à conserver')+'<p>'+esc(message)+'</p><p>Une option remplace l’autre copie. Exporte d’abord les données que tu veux garder.</p><div class="actions">'+btn('cloud-conflict-download','Remplacer cet appareil par la copie du compte','btn subtle')+btn('cloud-conflict-replace','Remplacer la copie du compte par cet appareil','btn primary')+'</div>');
}
async function syncAutomatically(showError=false){
  if(!cloud.configured||!cloudSyncEnabled||recoveryPending||!navigator.onLine)return;
  if(syncBusy){syncQueued=true;return;}
  syncBusy=true;
  try{await runCloudSync(null,false);}
  catch(e){if(/Conflit|copie.*chang|existe déjà/i.test(e.message))conflictChoice(e.message);else if(showError)notice(e.message||'Synchronisation impossible.');}
  finally{syncBusy=false;if(syncQueued){syncQueued=false;queueMicrotask(()=>syncAutomatically(false));}}
}
function queueCloudSync(){if(cloudSyncEnabled&&!recoveryPending&&navigator.onLine)queueMicrotask(()=>syncAutomatically(false));}
async function initialCloudSync(choice){
  const session=await usableCloudSession();cloudSyncEnabled=true;await setPrivate(syncEnabledKey(session.user.id),true);
  await runCloudSync(choice);
}
function modal(markup){$('#modal').innerHTML=markup;if(!$('#dialog').open)$('#dialog').showModal();$('#dialog').scrollTop=0;dynamicFields();}
function close(){$('#dialog').close();}
function dynamicFields(){
  const f=$('#item-form');if(!f)return;
  f.querySelectorAll('[data-field]').forEach(el=>{
    el.hidden=!(el.dataset.field===f.elements.cadence.value || (el.dataset.field==='habit' && f.elements.type.value==='habit'));
    el.querySelectorAll('input').forEach(input=>input.disabled=el.hidden);
  });
}
async function commit(fn,message){
  state=await change(fn);channel?.postMessage('changed');render();if(message)notice(message);queueCloudSync();
}
async function sendQuestion(text){
  text=text.trim();if(!text)return;
  const answer=await localProvider.reply(text,state);
  await commit(s=>{s.chat.push({role:'user',text},{role:'assistant',...answer})});
}
function listEditor(kind){
  const light=kind==='light';
  const all=state.items.filter(i=>{const v=version(i,day());return v && !v.archived && (light?i.type==='habit':i.type!=='habit' && v.cadence==='once' && !state.logs[v.date+'|'+i.id]);});
  modal(dialogHead(light?'Choisir une habitude':'Reprogrammer une tâche')+(all.map(i=>'<button class="memoryrow" data-act="edit" data-id="'+i.id+'">'+esc(version(i,day()).title)+icon('right',16)+'</button>').join('')||'<p>Aucune activité correspondante.</p>'));
}
async function chooseDayMode(mode,date){
  if(!validDate(date)||date<day()){notice('Choisis aujourd’hui ou une date future.');return;}
  if(dayMode(state,date)===mode)return;
  if(mode!=='difficult'){
    await commit(s=>applyDayMode(s,date,mode),mode==='productive'?'Mode productif activé.':'Mode normal activé. Les tâches mises de côté sont réintégrées.');return;
  }
  const candidates=modeCandidates(state,date);
  if(!candidates.length){await commit(s=>applyDayMode(s,date,'difficult'),'Mode difficile activé. Rien à mettre de côté aujourd’hui.');return;}
  const list=candidates.map(r=>'<li>'+esc(r.title)+'</li>').join('');
  const ids=candidates.map(r=>r.id).join(',');
  modal(dialogHead('Alléger cette journée ?')+'<p>Ces tâches facultatives seront mises de côté pour cette date. Elles ne sont ni supprimées ni retirées de leur fréquence, et tu peux les réintégrer depuis le planning. Les habitudes et les autres tâches restent prévues.</p><ul class="mode-candidate-list">'+list+'</ul><div class="actions">'+btn('close','Garder mon planning','btn subtle')+'<button type="button" class="btn primary" data-act="mode-difficult-confirm" data-date="'+date+'" data-ids="'+esc(ids)+'">Activer le mode difficile</button></div>');
}
function filePicker(accept,fn){
  const input=document.createElement('input');input.type='file';input.accept=accept;
  input.onchange=async()=>{
    try{const file=input.files[0];if(!file)return;if(file.size>20*1024*1024)throw Error('Choisis un fichier inférieur à 20 Mo.');await fn(await file.text(),file.name);}
    catch(e){notice(e.message||'Lecture impossible.');}
  };input.click();
}
function reviewImport(raw,name){
  const lines=importLines(raw);
  modal(dialogHead('Vérifier le document')+'<p>'+esc(name)+' · Sélectionne uniquement les informations à garder. Tu peux modifier chaque extrait avant importation.</p><form id="import-form">'+lines.map(t=>'<div class="importline"><input type="checkbox" aria-label="Inclure cet extrait"><textarea maxlength="2000" aria-label="Extrait modifiable">'+esc(t)+'</textarea></div>').join('')+(lines.length?'<button class="btn primary">Importer la sélection</button>':'<p>Aucun extrait disponible.</p>')+'</form>');
}
let pendingBackup=null;
async function act(button){
  const a=button.dataset.act,id=button.dataset.id,date=button.dataset.date;
  if(a==='close'){if(recoveryPending){notice('Choisis un nouveau mot de passe avant de fermer cette étape.');return;}close();return;}
  if(a==='quiet'){await commit(s=>{s.settings.quietDate=day()},'Suggestions en pause jusqu’à demain.');return;}
  if(a==='advice-plan'){planDate=day();if(page==='plan')render();else location.hash='plan';return;}
  if(a==='more'){modal(dialogHead('Mon espace')+navs.map(([k,g,t])=>'<a class="navlink" href="#'+k+'">'+icon(g,18)+t+'</a>').join(''));return;}
  if(a==='goal-library'){modal(goalLibrary(state));return;}
  if(a==='goal-group'){modal(goalLibrary(state,button.dataset.key));return;}
  if(a==='goal-select'){
    const template=goalTemplateGroups.flatMap(g=>g.templates).find(t=>t.id===button.dataset.key);
    if(!template){notice('Ce modèle est introuvable.');return;}
    modal(itemForm(state,null,template.type,page==='plan'?planDate:day(),template));return;
  }
  if(a==='mode-select'){await chooseDayMode(button.dataset.key,date);return;}
  if(a==='mode-suggest'){await chooseDayMode('difficult',day());return;}
  if(a==='mode-difficult-confirm'){
    const confirmed=new Set((button.dataset.ids||'').split(',').filter(Boolean));
    const ids=modeCandidates(state,date).filter(r=>confirmed.has(r.id)).map(r=>r.id);
    await commit(s=>applyDayMode(s,date,'difficult',ids),ids.length?'Mode difficile activé. Les tâches facultatives restent réintégrables.':'Mode difficile activé. Aucune tâche facultative à mettre de côté.');close();return;
  }
  if(a==='mode-restore'){
    await commit(s=>restoreDayItem(s,id,date),'Tâche réintégrée à cette date.');return;
  }
  if(a==='checkin-open'){modal(checkinForm(state,date||day()));return;}
  if(a==='checkin-clear'){
    if(!confirm('Effacer le point de journée et sa note facultative ?'))return;
    await commit(s=>clearCheckin(s,date),'Point de journée effacé.');close();return;
  }
  if(a==='defer-open'){modal(deferForm(id,date));return;}
  if(a==='defer-cancel'){await commit(s=>cancelDeferral(s,id,date),'Tâche réintégrée à cette date.');return;}
  if(a==='occurrence-options'){
    const item=state.items.find(i=>i.id===id),v=item&&version(item,date);
    if(!item||!v||v.archived||state.logs[date+'|'+id]){notice('Cette occurrence ne peut plus être modifiée.');return;}
    const defer=item.type==='habit'?'':'<button type="button" class="btn subtle" data-act="defer-open" data-id="'+esc(id)+'" data-date="'+esc(date)+'">Reporter à une date choisie</button>';
    modal(dialogHead('Options · '+v.title)+'<p>Tu peux reporter ou passer cette occurrence. La fréquence et les validations précédentes ne changent pas. Une occurrence passée est retirée des actions et de la progression de cette date ; tu peux la réintégrer ensuite.</p><div class="actions">'+btn('close','Garder au planning','btn subtle')+defer+'<button type="button" class="btn primary" data-act="ignore-occurrence" data-id="'+esc(id)+'" data-date="'+esc(date)+'">Passer cette fois</button></div>');return;
  }
  if(a==='ignore-occurrence'){
    await commit(s=>ignoreOccurrence(s,id,date),'Occurrence passée sans effet sur ta progression.');close();return;
  }
  if(a==='ignore-restore'){
    await commit(s=>restoreIgnoredOccurrence(s,id,date),'Occurrence réintégrée au planning.');return;
  }
  if(a==='habit-suspend-open'){
    const item=state.items.find(i=>i.id===id);
    if(!item||item.type!=='habit'){notice('Cette habitude est introuvable.');return;}
    modal(suspendForm(item));return;
  }
  if(a==='habit-resume'){
    if(!confirm('Reprendre cette habitude dès aujourd’hui ? Son historique et sa fréquence seront conservés.'))return;
    await commit(s=>setHabitSuspension(s,id,''),'Habitude reprise.');return;
  }
  if(a==='new'||a==='newhabit'||a==='suggest-habit'||a==='edit'){
    const item=id?state.items.find(i=>i.id===id):null;
    modal(itemForm(state,item,['newhabit','suggest-habit'].includes(a)?'habit':'task',page==='plan'?planDate:day()));return;
  }
  if(a==='toggle'){
    if(state.logs[date+'|'+id] && !confirm('Retirer cette validation de ton historique ?'))return;
    const wasDone=!!state.logs[date+'|'+id];
    await commit(s=>{if(!!s.logs[date+'|'+id]===wasDone)toggle(s,id,date)},wasDone?'Validation retirée.':'Action validée.');return;
  }
  if(a==='archive'){
    if(!confirm('Archiver cette activité à partir d’aujourd’hui ? Les validations passées seront conservées.'))return;
    const itemId=$('#item-form').dataset.id;
    await commit(s=>{const i=s.items.find(i=>i.id===itemId);revise(i,day(),{...version(i,day()),archived:true})},'Activité archivée.');close();return;
  }
  if(['prev','next','today','pickdate'].includes(a)){planDate=date||(a==='today'?day():offset(planDate,a==='prev'?-1:1));if(page!=='plan')location.hash='plan';else render();return;}
  if(a==='span'){span=button.dataset.key;render();return;}
  if(a==='prompt'){await sendQuestion(prompts[Number(button.dataset.n)]);return;}
  if(a==='suggest-move'||a==='suggest-light'){listEditor(a.slice(8));return;}
  if(a==='newmemory'||a==='editmemory'){modal(memForm(state.memory.find(m=>m.id===id)));return;}
  if(a==='delete-memory'){
    const mid=$('#memory-form').dataset.id;if(!confirm('Supprimer définitivement cette information ?'))return;
    await commit(s=>{s.memory=s.memory.filter(m=>m.id!==mid)},'Information supprimée.');close();return;
  }
  if(a==='category'){const c=state.categories.find(c=>c.id===id);modal(dialogHead(c?'Renommer la catégorie':'Nouvelle catégorie')+'<form id="category-form" data-id="'+(id||'')+'">'+input('name','Nom',c?.name||'','text','required maxlength="60"')+'<button class="btn primary">Enregistrer</button></form>');return;}
  if(a==='cloud-sync'){
    if(!cloud.configured){notice('La connexion n’est pas encore configurée.');return;}
    if(!cloudSession){notice('Connecte-toi d’abord à ton compte.');return;}
    if(cloudSyncEnabled){await syncAutomatically(true);return;}
    modal(dialogHead('Données et confidentialité')+'<p>Si tu continues, la synchronisation enverra au fournisseur sélectionné ton adresse e-mail de compte, ton profil, horaires, catégories, activités et fréquences, validations, mémoire, réglages, points de journée facultatifs (énergie et notes) et historique des reports. Tes conversations restent sur cet appareil, sauf si tu as activé leur synchronisation dans les préférences du compte. Le fournisseur conserve les éléments synchronisés dans ton compte. Le mot de passe n’est pas inclus dans les données LIFE OS.</p><p>Tu garderas une copie locale hors connexion. Aucun transfert ne commencera avant ton choix explicite de la copie à envoyer ou télécharger.</p><div class="actions">'+btn('close','Annuler','btn subtle')+btn('cloud-consent','Continuer vers le choix des données','btn primary')+'</div>');return;
  }
  if(a==='cloud-consent'){
    const session=await usableCloudSession(),base=await getPrivate(syncBaseKey(session.user.id));
    if(base){cloudSyncEnabled=true;await setPrivate(syncEnabledKey(session.user.id),true);await syncAutomatically(true);return;}
    const remote=await cloud.getState(session),local=await change();
    const localSummary=local.items.length+' activités, '+Object.keys(local.logs).length+' validations et '+local.memory.length+' informations mémoire';
    if(!remote){modal(dialogHead('Envoyer la copie de cet appareil ?')+'<p>Cette copie contient '+esc(localSummary)+'. '+(cloudSyncChats?'Les conversations sont également incluses.':'Les conversations sont exclues et restent sur cet appareil.')+' Elle sera enregistrée dans ton compte pour être accessible sur tes autres appareils.</p><p>Tu pourras encore exporter une sauvegarde JSON. Cette action ne supprime pas la copie locale.</p><div class="actions">'+btn('close','Annuler','btn subtle')+btn('cloud-initial-upload','Envoyer cette copie','btn primary')+'</div>');return;}
    const summary=remote.payload?.items?.length+' activités, '+Object.keys(remote.payload?.logs||{}).length+' validations et '+(remote.payload?.memory?.length||0)+' informations mémoire';
    modal(dialogHead('Deux copies existent')+'<p>Sur cet appareil : '+esc(localSummary)+'.</p><p>Dans le compte : '+esc(summary)+'.</p><p>Choisis explicitement laquelle conserver. L’option de remplacement écrase la copie cible.</p><div class="actions">'+btn('cloud-initial-download','Télécharger celle du compte','btn subtle')+btn('cloud-initial-replace','Remplacer le compte par cet appareil','btn primary')+'</div>');return;
  }
  if(a==='cloud-initial-upload'){await initialCloudSync('upload');close();return;}
  if(a==='cloud-initial-download'){await initialCloudSync('download');close();return;}
  if(a==='cloud-initial-replace'){if(!confirm('Remplacer la copie du compte par les données de cet appareil ? La sauvegarde distante actuelle sera écrasée.'))return;await initialCloudSync('replace');close();return;}
  if(a==='cloud-conflict-download'){await runCloudSync('download');close();return;}
  if(a==='cloud-conflict-replace'){if(!confirm('Remplacer la copie du compte par celle de cet appareil ? Exporte d’abord la copie du compte si tu veux la garder.'))return;await runCloudSync('replace');close();return;}
  if(a==='cloud-disable'){
    if(!confirm('Désactiver les synchronisations automatiques ? Les données locales et la copie du compte seront conservées.'))return;
    if(cloudSession){cloudSyncEnabled=false;await setPrivate(syncEnabledKey(cloudSession.user.id),false);}render();notice('Synchronisation désactivée. Les copies sont conservées.');return;
  }
  if(a==='cloud-signout'){
    if(cloudSession)await cloud.signOut(cloudSession);
    await removePrivate('cloud-session');cloudSession=null;cloudSyncEnabled=false;render();notice('Déconnecté. Les copies locales et distantes sont conservées.');return;
  }
  if(a==='cloud-delete'){
    const session=await usableCloudSession();
    if(!confirm('Supprimer définitivement la copie LIFE OS stockée dans ton compte ? Les données locales sur cet appareil resteront intactes.'))return;
    const remote=await cloud.getState(session);
    if(remote){
      const deleted=await cloud.deleteState(session,Number(remote.revision));
      if(!deleted)throw Error('La copie distante a changé ou n’existe plus. Aucune suppression n’a été confirmée.');
    }
    await removePrivate(syncBaseKey(session.user.id));await setPrivate(syncEnabledKey(session.user.id),false);
    cloudSyncEnabled=false;render();notice(remote?'Copie distante supprimée. Les données de cet appareil sont conservées.':'Aucune copie distante à supprimer. Les données de cet appareil sont conservées.');return;
  }
  if(a==='ios'){modal(iosGuide());return;}
  if(a==='persist'){
    if(!navigator.storage?.persist){notice('Ce navigateur gère automatiquement son stockage. Garde une sauvegarde JSON.');return;}
    notice(await navigator.storage.persist()?'Stockage persistant accordé.':'Le navigateur conserve la gestion du stockage. Exporte une sauvegarde.');return;
  }
  if(a==='export'){
    const latest=await change();const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='life-os-'+day()+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return;
  }
  if(a==='restore'){filePicker('.json,application/json',async(raw,name)=>{
    const data=JSON.parse(raw);if(!validate(data))throw Error('Sauvegarde incompatible. Tes données sont préservées.');
    pendingBackup=data;modal(dialogHead('Restaurer la sauvegarde')+'<p>'+esc(name)+' contient '+data.items.length+' activités, '+Object.keys(data.logs).length+' validations et '+data.memory.length+' informations. La restauration remplace toutes les données de cet appareil.</p><div class="actions">'+btn('close','Annuler','btn subtle')+btn('apply-restore','Confirmer le remplacement','btn primary')+'</div>');
  });return;}
  if(a==='apply-restore'&&pendingBackup){const copy=pendingBackup;await commit(()=>copy,'Sauvegarde restaurée.');close();return;}
  if(a==='import'){filePicker('.txt,.md,.markdown,.json',reviewImport);return;}
}
async function submit(f){
  const data=new FormData(f), str=k=>String(data.get(k)??'').trim(),num=k=>Number(str(k)),days=data.getAll('days').map(Number);
  if(f.id==='cloud-recovery-form'){
    await cloud.requestPasswordReset(str('recoveryEmail').toLowerCase(),location.origin+location.pathname);
    notice('Si cette adresse possède un compte, un lien de réinitialisation vient d’être envoyé.');return;
  }
  if(f.id==='password-reset-form'){
    const first=String(data.get('newPassword')??''),second=String(data.get('confirmPassword')??'');
    f.elements.newPassword.value='';f.elements.confirmPassword.value='';
    if(first!==second)throw Error('Les deux mots de passe ne correspondent pas.');
    await cloud.updatePassword(cloudSession,first);await setPrivate('password-recovery-pending',false);
    recoveryPending=false;cloudSyncEnabled=!!(await getPrivate(syncEnabledKey(cloudSession.user.id)));
    close();render();notice('Mot de passe modifié.');if(cloudSyncEnabled)queueCloudSync();return;
  }
  if(f.id==='cloud-preferences-form'){
    const includeChats=data.get('syncChats')==='on';
    if(includeChats!==cloudSyncChats){
      if(includeChats&&!confirm('Autoriser l’envoi et la synchronisation de tes conversations LIFE OS dans ton compte cloud ?'))return;
      cloudSyncChats=includeChats;await setPrivate(syncChatsKey(cloudSession.user.id),includeChats);render();
      if(cloudSyncEnabled)queueCloudSync();
      notice(includeChats?'Les conversations seront synchronisées.':'Les conversations restent sur cet appareil; leur copie cloud sera retirée à la prochaine synchronisation.');return;
    }
    notice('Préférence enregistrée.');return;
  }
  if(f.id==='cloud-auth-form'){
    const address=str('email').toLowerCase(),password=String(data.get('password')??'');
    const mode=f.dataset.mode||'signin';f.querySelector('[name="password"]').value='';
    if(mode==='signup'){
      const result=await cloud.signUp(address,password);
      if(!result.session){notice('Compte créé si l’adresse est valide. Vérifie le courriel de confirmation, puis connecte-toi.');return;}
      cloudSession=result.session;
    }else cloudSession=await cloud.signIn(address,password);
    await setPrivate('cloud-session',cloudSession);cloudSyncEnabled=!!(await getPrivate(syncEnabledKey(cloudSession.user.id)));cloudSyncChats=!!(await getPrivate(syncChatsKey(cloudSession.user.id)));
    render();notice(mode==='signup'?'Compte créé et connecté. La synchronisation reste désactivée.':'Connexion réussie. La synchronisation reste désactivée.');return;
  }
  if(f.id==='chat-form'){await sendQuestion(str('question'));return;}
  if(f.id==='checkin-form'){
    const date=f.dataset.date;
    await commit(s=>saveCheckin(s,date,num('energy'),str('mood'),str('note')),'Point de journée enregistré.');close();return;
  }
  if(f.id==='defer-form'){
    const id=f.dataset.id,from=f.dataset.from,to=str('to');
    await commit(s=>deferOccurrence(s,id,from,to),'Occurrence reportée au '+to.split('-').reverse().join('/')+'.');close();return;
  }
  if(f.id==='suspend-form'){
    const id=f.dataset.id,until=str('until');
    await commit(s=>setHabitSuspension(s,id,until),'Habitude en pause jusqu’au '+until.split('-').reverse().join('/')+'.');close();return;
  }
  if(f.id==='item-form'){
    const id=f.dataset.id, existing=state.items.find(i=>i.id===id), type=existing?.type||str('type'),cadence=str('cadence'),habit=type==='habit';
    if(!str('title'))throw Error('Donne un intitulé à l’activité.');
    if(cadence==='weekdays' && !days.length)throw Error('Choisis au moins un jour.');
    if(type==='reminder' && !str('time'))throw Error('Indique une heure pour le rappel.');
    if(habit && num('light') && (num('light')>num('target')||!str('until')||str('until')<day()))throw Error('Précise une dose réduite et une date de fin à venir.');
    const v={title:str('title'),category:str('category'),date:str('date'),time:str('time'),cadence,interval:cadence==='interval'?num('interval'):1,days:cadence==='weekdays'?days:[],duration:num('duration'),target:habit?num('target'):1,unit:habit?str('unit'):'fois',light:habit?num('light'):0,until:habit&&num('light')?str('until'):'',suspendedUntil:habit?str('suspendedUntil'):'',archived:false,description:str('description'),difficulty:str('difficulty'),priority:str('priority'),trigger:str('trigger'),minimum:str('minimum')};
    await commit(s=>{if(id){const i=s.items.find(i=>i.id===id);if(!i)throw Error('Activité introuvable.');revise(i,day(),v);}else s.items.push(createItem(type,v.date<day()?v.date:day(),v));},'Activité enregistrée.');close();return;
  }
  if(f.id==='profile-form'){
    if(str('start')>=str('end')||str('wake')>=str('bed')||str('restWake')>=str('bed'))throw Error('La fin du travail et le coucher doivent suivre leur heure de début le même jour.');
    await commit(s=>{
      if(!s.scheduleHistory.some(x=>x.until===day()) && days.join()!==s.profile.days.join())s.scheduleHistory.push({until:day(),days:[...s.profile.days]});
      for(const k of Object.keys(s.profile))s.profile[k]=k==='days'?days:str(k);
    },'Profil enregistré.');return;
  }
  if(f.id==='display-form'){await commit(s=>{s.settings={...s.settings,theme:str('theme'),widgets:data.getAll('widgets')}},'Affichage enregistré.');return;}
  if(f.id==='category-form'){
    const id=f.dataset.id,name=str('name');if(!name)throw Error('Donne un nom à la catégorie.');
    await commit(s=>{const c=s.categories.find(c=>c.id===id);if(c)c.name=name;else s.categories.push({id:uid(),name})},'Catégorie enregistrée.');close();return;
  }
  if(f.id==='memory-form'){
    const id=f.dataset.id,text=str('text');if(!text)throw Error('Écris une information à mémoriser.');
    await commit(s=>{const m=s.memory.find(m=>m.id===id);if(m)Object.assign(m,{type:str('type'),text});else s.memory.push({id:uid(),type:str('type'),text})},'Mémoire enregistrée.');close();return;
  }
  if(f.id==='import-form'){
    const selected=[...f.querySelectorAll('.importline')].filter(el=>el.querySelector('input').checked).map(el=>el.querySelector('textarea').value.trim()).filter(Boolean);
    if(!selected.length)throw Error('Sélectionne au moins un extrait.');
    await commit(s=>{selected.forEach(text=>s.memory.push({id:uid(),type:'Note',text}))},selected.length+' information(s) importée(s).');close();
  }
}
function setup(){
  document.addEventListener('click',e=>{
    if(e.target.closest('#dialog a'))close();
    const b=e.target.closest('[data-act]');if(!b)return;
    act(b).catch(e=>notice(e.message||'Action impossible.'));
  });
  document.addEventListener('change',e=>{
    if(e.target.closest('#item-form'))dynamicFields();
    if(e.target.id==='plan-date'&&validDate(e.target.value)){planDate=e.target.value;render();}
    if(e.target.id==='stats-date'&&validDate(e.target.value)&&e.target.value<=day()){statsDate=e.target.value;render();}
  });
  document.addEventListener('submit',async e=>{
    e.preventDefault();const f=e.target;if(f.dataset.busy)return;f.dataset.busy='1';
    if(f.id==='cloud-auth-form')f.dataset.mode=e.submitter?.value||'signin';
    try{await submit(f);}catch(e){const error=f.querySelector('.formerror');if(error)error.textContent=e.message;else notice(e.message||'Échec de l’enregistrement.');}finally{delete f.dataset.busy;}
  });
  $('#dialog').addEventListener('close',()=>{pendingBackup=null;$('#modal').innerHTML='';});
  $('#dialog').addEventListener('cancel',e=>{if(recoveryPending)e.preventDefault();});
  window.addEventListener('hashchange',()=>{if(recoveryPending){history.replaceState(null,'',location.pathname+location.search+'#settings');return;}if($('#dialog').open)close();render();window.scrollTo(0,0);$('#content').focus({preventScroll:true});});
  if(channel)channel.onmessage=async()=>{state=await change();if(!document.activeElement?.closest('form'))render();queueCloudSync();};
  setInterval(()=>{if(!document.hidden){updateDay();if(!$('#dialog').open)refreshAdvice();}},30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateDay();change().then(s=>{state=s;if(!document.activeElement?.closest('form')&&!$('#dialog').open)render();queueCloudSync();}).catch(e=>notice(e.message));}});
  window.addEventListener('online',()=>syncAutomatically(false));
}
async function offlineSetup(){
  try{
    if(!('serviceWorker' in navigator))throw Error();
    const reg=await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;
    offline='Cache prêt · application disponible hors connexion.';
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed' && navigator.serviceWorker.controller)notice('Mise à jour prête. Ferme les fenêtres de Life OS pour l’appliquer.');});});
  }catch{offline='Cache indisponible. Ouvre l’app depuis une adresse HTTPS ou localhost.';}
  if($('#cache-state'))$('#cache-state').textContent=offline;
}
try{await openDB();await consumeAuthFragment();recoveryPending=recoveryPending||!!(await getPrivate('password-recovery-pending'));state=await change();if(!cloudSession)cloudSession=await getPrivate('cloud-session');if(!cloudSession?.user?.id){cloudSession=null;await removePrivate('cloud-session');}cloudSyncEnabled=!!(!recoveryPending&&cloudSession&&await getPrivate(syncEnabledKey(cloudSession.user.id)));cloudSyncChats=!!(cloudSession&&await getPrivate(syncChatsKey(cloudSession.user.id)));setup();render();offlineSetup();if(recoveryPending)modal(passwordResetForm());if(recoveryIssue)notice(recoveryIssue);queueCloudSync();}
catch(e){$('#content').innerHTML='<h1>Stockage indisponible</h1><p>'+esc(e.message)+' Vérifie l’espace libre et les autorisations de stockage du navigateur, puis recharge la page.</p>';}

