import {seed,validDate,validTime,widgets,due,version} from './model.js';
const isObj=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const str=x=>typeof x==='string';
const id=x=>str(x) && /^[a-zA-Z0-9_-]{1,100}$/.test(x);
const integer=(x,min,max)=>Number.isInteger(x) && x>=min && x<=max;
const days=x=>Array.isArray(x) && x.every(d=>integer(d,0,6));
const unique=a=>new Set(a).size===a.length;
const list=(x,fn)=>Array.isArray(x) && x.every(v=>isObj(v) && fn(v));
export const memoryTypes=['Objectif','Projet','Préférence','Décision','Note'];
export function validate(s){
  const p=s?.profile;
  if(s?.schema!==1 || !validDate(s.started) || !isObj(p))return false;
  if(!isObj(s.settings))return false;
  if(s.settings?.quietDate!==undefined && !validDate(s.settings.quietDate))return false;
  if(s.settings?.dayModes!==undefined && !isObj(s.settings.dayModes))return false;
  if(s.settings?.daySkips!==undefined && !isObj(s.settings.daySkips))return false;
  if(s.settings?.checkins!==undefined && !isObj(s.settings.checkins))return false;
  if(s.settings?.deferrals!==undefined && !isObj(s.settings.deferrals))return false;
  if(s.settings?.ignoredOccurrences!==undefined && !isObj(s.settings.ignoredOccurrences))return false;
  if(!['name','occupation','devices','routine','bag'].every(k=>str(p[k])) || !['wake','restWake','bed','start','end'].every(k=>validTime(p[k])) || !days(p.days) || p.start>=p.end || p.wake>=p.bed || p.restWake>=p.bed)return false;
  if(!list(s.scheduleHistory,v=>validDate(v.until) && days(v.days)) || !list(s.categories,c=>id(c.id) && str(c.name) && !!c.name.trim()) || !s.categories.length || !unique(s.categories.map(c=>c.id)))return false;
  const cats=new Set(s.categories.map(c=>c.id));
  const okVersion=v=>validDate(v.from) && validDate(v.date) && str(v.title) && !!v.title.trim() && cats.has(v.category) && ['once','interval','weekdays','work','rest'].includes(v.cadence) && days(v.days) && (v.cadence!=='weekdays'||v.days.length>0) && integer(v.interval,1,365) && (v.time===''||validTime(v.time)) && integer(v.duration,1,1440) && integer(v.target,1,100000) && str(v.unit) && integer(v.light,0,v.target) && (v.until===''?!v.light:validDate(v.until)) && (v.suspendedUntil===undefined||v.suspendedUntil===''||validDate(v.suspendedUntil)) && typeof v.archived==='boolean' && (v.description===undefined || str(v.description)&&v.description.length<=4000) && (v.difficulty===undefined || ['easy','moderate','challenging'].includes(v.difficulty)) && (v.priority===undefined || ['essential','important','optional'].includes(v.priority)) && (v.trigger===undefined || str(v.trigger)&&v.trigger.length<=4000) && (v.minimum===undefined || str(v.minimum)&&v.minimum.length<=4000);
  if(!list(s.items,i=>id(i.id) && ['task','habit','reminder'].includes(i.type) && list(i.versions,okVersion) && i.versions.length && i.versions.every((v,n)=>!n||v.from>i.versions[n-1].from)) || !unique(s.items.map(i=>i.id)))return false;
  const ids=new Set(s.items.map(i=>i.id));
  const itemsById=new Map(s.items.map(i=>[i.id,i]));
  if(s.settings.dayModes && !Object.entries(s.settings.dayModes).every(([date,mode])=>validDate(date)&&['normal','difficult','productive'].includes(mode)))return false;
  if(s.settings.daySkips && !Object.entries(s.settings.daySkips).every(([date,skipped])=>validDate(date)&&Array.isArray(skipped)&&unique(skipped)&&skipped.every(itemId=>ids.has(itemId)&&itemsById.get(itemId).type!=='habit')))return false;
  if(!isObj(s.logs) || !Object.entries(s.logs).every(([k,v])=>{const parts=k.split('|');return parts.length===2 && validDate(parts[0]) && ids.has(parts[1]) && isObj(v) && integer(v.amount,1,100000) && str(v.unit)}))return false;
  if(s.settings.checkins && !Object.entries(s.settings.checkins).every(([date,c])=>validDate(date)&&isObj(c)&&integer(c.energy,1,5)&&(c.mood===undefined||['','difficult','neutral','positive'].includes(c.mood))&&(c.note===undefined||str(c.note)&&c.note.length<=500)))return false;
  if(s.settings.ignoredOccurrences && !Object.entries(s.settings.ignoredOccurrences).every(([key,ignored])=>{const parts=key.split('|');return parts.length===2&&validDate(parts[0])&&ids.has(parts[1])&&ignored===true&&!s.logs[key]}))return false;
  if(s.settings.deferrals){
    const targets=new Set();
    for(const [key,to] of Object.entries(s.settings.deferrals)){
      const parts=key.split('|'),item=parts.length===2?itemsById.get(parts[1]):null;
      const targetKey=parts.length===2?parts[1]+'|'+to:'';
      const incoming=parts.length===2&&Object.entries(s.settings.deferrals).some(([source,target])=>source.split('|')[1]===parts[1]&&target===parts[0]);
      const v=item&&version(item,parts[0]);
      if(parts.length!==2||!validDate(parts[0])||!validDate(to)||to<=parts[0]||!item||item.type==='habit'||s.logs[key]||!v||v.archived||(!due(v,s,parts[0])&&!incoming)||targets.has(targetKey))return false;
      targets.add(targetKey);
    }
  }
  return list(s.memory,m=>id(m.id) && memoryTypes.includes(m.type) && str(m.text)) && unique(s.memory.map(m=>m.id)) && list(s.chat,m=>['user','assistant'].includes(m.role) && str(m.text) && (!m.action || ['habit','move','light','difficult'].includes(m.action))) && ['dark','light'].includes(s.settings?.theme) && Array.isArray(s.settings.widgets) && s.settings.widgets.every(k=>widgets.includes(k));
}
let db;
export function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('life-os-personnel',2);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains('state'))db.createObjectStore('state');
      if(!db.objectStoreNames.contains('private'))db.createObjectStore('private');
    };
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{db=req.result;db.onversionchange=()=>db.close();resolve();};
  });
}
function privateValue(key,value,remove=false){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('private','readwrite'),store=tx.objectStore('private');
    let result;
    const req=remove?store.delete(key):value===undefined?store.get(key):store.put(value,key);
    req.onsuccess=()=>{result=req.result;};
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(tx.error??Error('Opération locale interrompue.'));
  });
}
export const getPrivate=(key)=>privateValue(key);
export const setPrivate=(key,value)=>privateValue(key,value);
export const removePrivate=(key)=>privateValue(key,undefined,true);
export function change(mutate){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
    let next,error;
    const req=store.get('main');
    req.onsuccess=()=>{
      try{
        next=req.result ?? seed();
        if(mutate)next=mutate(next) ?? next;
        if(!validate(next))throw Error('Données incompatibles. La base a été préservée.');
        if(mutate || !req.result)store.put(next,'main');
      }catch(e){error=e;tx.abort();}
    };
    tx.oncomplete=()=>resolve(next);
    tx.onabort=()=>reject(error ?? tx.error ?? Error('Enregistrement interrompu.'));
  });
}

