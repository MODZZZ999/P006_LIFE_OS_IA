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
export function definition(title,category,date,extra={}) {
  return {title,category,date,cadence:'once',interval:1,days:[1,2,3,4,5],time:'',duration:10,target:1,unit:'fois',light:0,until:'',archived:false,...extra};
}
export function createItem(type,from,data) {
  return {id:uid(),type,versions:[{from,...data}]};
}
export function seed(today=day()) {
  const categories=categoryNames.map((name,i)=>({id:'c'+i,name}));
  const make=(type,title,c,extra)=>createItem(type,today,definition(title,'c'+c,today,extra));
  return {schema:1,started:today,profile:{name:'',...defaults,days:[1,2,3,4,5],routine:'Boire un verre d’eau et préparer le petit-déjeuner.',bag:'Clés, téléphone et affaires de travail.'},
    scheduleHistory:[],categories,...initialEntries(make,uid),logs:{},chat:[],settings:{theme:'dark',widgets:[...widgets]}};
}
export function version(item,date) { return item.versions.findLast(v=>v.from<=date); }
export function revise(item,from,data) {
  item.versions=item.versions.filter(v=>v.from!==from);
  item.versions.push({...data,from});
  item.versions.sort((a,b)=>a.from.localeCompare(b.from));
}
export function working(s,date) {
  const h=s.scheduleHistory.find(v=>date<v.until);
  return (h?.days ?? s.profile.days).includes(weekday(date));
}
export function due(v,s,date) {
  if(!v || v.archived || date<v.date) return false;
  switch(v.cadence){
    case 'once':return date===v.date;
    case 'interval':return (serial(date)-serial(v.date))%v.interval===0;
    case 'weekdays':return v.days.includes(weekday(date));
    case 'work':return working(s,date);
    case 'rest':return !working(s,date);
    default:return false;
  }
}
export function rows(s,date) {
  return s.items.flatMap(item=>{
    const v=version(item,date), log=s.logs[date+'|'+item.id];
    if(!v || (!log && !due(v,s,date)))return [];
    return [{...v,id:item.id,type:item.type,amount:log?.amount ?? (v.light && date<=v.until?v.light:v.target),done:!!log}];
  }).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
}
export function toggle(s,id,date) {
  const key=date+'|'+id;
  if(s.logs[key]){ delete s.logs[key];return; }
  const r=rows(s,date).find(x=>x.id===id);
  if(r && date<=day()) s.logs[key]={amount:r.amount,unit:r.unit};
}
export function totals(s,date) {
  const list=rows(s,date), done=list.filter(x=>x.done).length;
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
  for(const r of rows(s,date).filter(r=>!r.done)) {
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

