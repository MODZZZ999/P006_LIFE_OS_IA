import {validate} from './storage.js';

const digest=async state=>{
  if(!globalThis.crypto?.subtle)throw Error('Le navigateur ne permet pas de vérifier les changements. Ouvre Life OS en HTTPS.');
  const bytes=new TextEncoder().encode(JSON.stringify(state));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');
};
const checkedRemote=row=>{
  if(!row)return null;
  if(!Number.isSafeInteger(Number(row.revision))||Number(row.revision)<1||!validate(row.payload))throw Error('La copie distante n’est pas compatible. La copie locale est préservée.');
  return {...row,revision:Number(row.revision)};
};
const metadata=(row,hash,userId)=>({userId,revision:Number(row.revision),hash});
const remoteView=(state,includeChats)=>includeChats?state:{...state,chat:[]};
const restoredView=(payload,local,includeChats)=>includeChats?payload:{...payload,chat:local.chat};

export async function synchronize({cloud,session,local,base=null,choice=null,includeChats=false}){
  if(!validate(local))throw Error('Les données locales sont invalides. Rien n’a été envoyé.');
  const outgoing=remoteView(local,includeChats),localHash=await digest(outgoing),userId=session?.user?.id;
  if(!userId)throw Error('Connecte-toi avant de synchroniser.');
  const previous=base?.userId===userId?base:null;
  let remote=checkedRemote(await cloud.getState(session));

  if(!previous){
    if(!remote){
      if(choice!=='upload')throw Error('Le compte distant est vide. Choisis explicitement d’y envoyer cette copie locale.');
      remote=checkedRemote(await cloud.createState(session,outgoing));
      return {state:local,base:metadata(remote,localHash,userId),direction:'upload'};
    }
    if(choice==='download')return {state:restoredView(remote.payload,local,includeChats),base:metadata(remote,await digest(remoteView(remote.payload,includeChats)),userId),direction:'download'};
    if(choice==='replace'){
      const saved=checkedRemote(await cloud.updateState(session,remote.revision,outgoing));
      if(!saved)throw Error('La copie distante a changé entre-temps. Rien n’a été écrasé ; relance la synchronisation.');
      return {state:local,base:metadata(saved,localHash,userId),direction:'replace'};
    }
    throw Error('Une copie existe déjà sur ce compte. Choisis de la télécharger ou confirme son remplacement.');
  }

  if(!remote)throw Error('La copie distante a disparu. Aucune suppression automatique ne sera effectuée.');
  const localChanged=localHash!==previous.hash;
  const remoteChanged=remote.revision!==previous.revision;
  if(localChanged&&remoteChanged){
    if(choice==='download')return {state:restoredView(remote.payload,local,includeChats),base:metadata(remote,await digest(remoteView(remote.payload,includeChats)),userId),direction:'download'};
    if(choice==='replace'){
      const saved=checkedRemote(await cloud.updateState(session,remote.revision,outgoing));
      if(!saved)throw Error('La copie distante a encore changé. Les deux copies sont préservées ; relance la synchronisation.');
      return {state:local,base:metadata(saved,localHash,userId),direction:'replace'};
    }
    throw Error('Conflit : cette copie et celle du compte ont toutes deux changé. Exporte les données, puis choisis explicitement la copie à conserver.');
  }
  if(remoteChanged)return {state:restoredView(remote.payload,local,includeChats),base:metadata(remote,await digest(remoteView(remote.payload,includeChats)),userId),direction:'download'};
  if(localChanged){
    const saved=checkedRemote(await cloud.updateState(session,previous.revision,outgoing));
    if(!saved)throw Error('Conflit détecté : la copie distante a changé. Ta copie locale est préservée ; relance la synchronisation.');
    return {state:local,base:metadata(saved,localHash,userId),direction:'upload'};
  }
  return {state:local,base:metadata(remote,localHash,userId),direction:'none'};
}
