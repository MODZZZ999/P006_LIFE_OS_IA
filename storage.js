import {seed,validDate,validTime,widgets} from './model.js';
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
  if(s.settings?.quietDate!==undefined && !validDate(s.settings.quietDate))return false;
  if(!['name','occupation','devices','routine','bag'].every(k=>str(p[k])) || !['wake','restWake','bed','start','end'].every(k=>validTime(p[k])) || !days(p.days) || p.start>=p.end || p.wake>=p.bed || p.restWake>=p.bed)return false;
  if(!list(s.scheduleHistory,v=>validDate(v.until) && days(v.days)) || !list(s.categories,c=>id(c.id) && str(c.name) && !!c.name.trim()) || !s.categories.length || !unique(s.categories.map(c=>c.id)))return false;
  const cats=new Set(s.categories.map(c=>c.id));
  const okVersion=v=>validDate(v.from) && validDate(v.date) && str(v.title) && !!v.title.trim() && cats.has(v.category) && ['once','interval','weekdays','work','rest'].includes(v.cadence) && days(v.days) && (v.cadence!=='weekdays'||v.days.length>0) && integer(v.interval,1,365) && (v.time===''||validTime(v.time)) && integer(v.duration,1,1440) && integer(v.target,1,100000) && str(v.unit) && integer(v.light,0,v.target) && (v.until===''?!v.light:validDate(v.until)) && typeof v.archived==='boolean';
  if(!list(s.items,i=>id(i.id) && ['task','habit','reminder'].includes(i.type) && list(i.versions,okVersion) && i.versions.length && i.versions.every((v,n)=>!n||v.from>i.versions[n-1].from)) || !unique(s.items.map(i=>i.id)))return false;
  const ids=new Set(s.items.map(i=>i.id));
  if(!isObj(s.logs) || !Object.entries(s.logs).every(([k,v])=>{const parts=k.split('|');return parts.length===2 && validDate(parts[0]) && ids.has(parts[1]) && isObj(v) && integer(v.amount,1,100000) && str(v.unit)}))return false;
  return list(s.memory,m=>id(m.id) && memoryTypes.includes(m.type) && str(m.text)) && unique(s.memory.map(m=>m.id)) && list(s.chat,m=>['user','assistant'].includes(m.role) && str(m.text) && (!m.action || ['habit','move','light'].includes(m.action))) && ['dark','light'].includes(s.settings?.theme) && Array.isArray(s.settings.widgets) && s.settings.widgets.every(k=>widgets.includes(k));
}
let db;
export function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('life-os-personnel',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('state');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{db=req.result;db.onversionchange=()=>db.close();resolve();};
  });
}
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

