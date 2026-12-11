import {day,offset,validDate,uid,createItem,revise,version,toggle,importLines} from './model.js';
import {openDB,change,validate} from './storage.js';
import {localProvider} from './assistant.js';
import {drawOrb} from './orb.js';
import {icon} from './icons.js';
import {esc,btn,navs,shell,home,planning,habits,stats,chat,memory,prompts,adviceContent} from './views.js';
import {input,dialogHead,itemForm,memForm,settings,iosGuide} from './forms.js';
const $=q=>document.querySelector(q);
let state,page,planDate=day(),statsDate=day(),span='week',today=day(),offline='Préparation du cache hors connexion…',timer;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('life-os-state'):null;
function notice(message){const el=$('#notice');el.textContent=message;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),4100);}
function clockTick(){
  const el=$('#clock');
  if(el)el.textContent=new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
}
function render(){
  page=location.hash.slice(1)||'home';if(!navs.some(n=>n[0]===page))page='home';
  document.documentElement.dataset.theme=state.settings.theme;
  const ui=shell(page,state);for(const id of ['rail','top','mobile'])$('#'+id).innerHTML=ui[id];
  const views={home:()=>home(state,day()),plan:()=>planning(state,planDate),habits:()=>habits(state,day()),stats:()=>stats(state,statsDate,span),assistant:()=>chat(state),memory:()=>memory(state),settings:()=>settings(state,offline)};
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
  state=await change(fn);channel?.postMessage('changed');render();if(message)notice(message);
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
  if(a==='close'){close();return;}
  if(a==='quiet'){await commit(s=>{s.settings.quietDate=day()},'Suggestions en pause jusqu’à demain.');return;}
  if(a==='advice-plan'){planDate=day();if(page==='plan')render();else location.hash='plan';return;}
  if(a==='more'){modal(dialogHead('Mon espace')+navs.map(([k,g,t])=>'<a class="navlink" href="#'+k+'">'+icon(g,18)+t+'</a>').join(''));return;}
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
  if(f.id==='chat-form'){await sendQuestion(str('question'));return;}
  if(f.id==='item-form'){
    const id=f.dataset.id, existing=state.items.find(i=>i.id===id), type=existing?.type||str('type'),cadence=str('cadence'),habit=type==='habit';
    if(!str('title'))throw Error('Donne un intitulé à l’activité.');
    if(cadence==='weekdays' && !days.length)throw Error('Choisis au moins un jour.');
    if(type==='reminder' && !str('time'))throw Error('Indique une heure pour le rappel.');
    if(habit && num('light') && (num('light')>num('target')||!str('until')||str('until')<day()))throw Error('Précise une dose réduite et une date de fin à venir.');
    const v={title:str('title'),category:str('category'),date:str('date'),time:str('time'),cadence,interval:cadence==='interval'?num('interval'):1,days:cadence==='weekdays'?days:[],duration:num('duration'),target:habit?num('target'):1,unit:habit?str('unit'):'fois',light:habit?num('light'):0,until:habit&&num('light')?str('until'):'',archived:false};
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
    try{await submit(f);}catch(e){const error=f.querySelector('.formerror');if(error)error.textContent=e.message;else notice(e.message||'Échec de l’enregistrement.');}finally{delete f.dataset.busy;}
  });
  $('#dialog').addEventListener('close',()=>{pendingBackup=null;$('#modal').innerHTML='';});
  window.addEventListener('hashchange',()=>{if($('#dialog').open)close();render();window.scrollTo(0,0);$('#content').focus({preventScroll:true});});
  if(channel)channel.onmessage=async()=>{state=await change();if(!document.activeElement?.closest('form'))render();};
  setInterval(()=>{if(!document.hidden){updateDay();if(!$('#dialog').open)refreshAdvice();}},30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateDay();change().then(s=>{state=s;if(!document.activeElement?.closest('form')&&!$('#dialog').open)render();}).catch(e=>notice(e.message));}});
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
try{await openDB();state=await change();setup();render();offlineSetup();}
catch(e){$('#content').innerHTML='<h1>Stockage indisponible</h1><p>'+esc(e.message)+' Vérifie l’espace libre et les autorisations de stockage du navigateur, puis recharge la page.</p>';}

