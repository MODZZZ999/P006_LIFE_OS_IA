import {cloudConfig} from './cloud-config.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const safeMessage=(body,fallback)=>{
  const message=body?.msg||body?.message||body?.error_description||body?.error||fallback;
  return String(message).slice(0,240);
};

export function createCloud({url=cloudConfig.url,publishableKey=cloudConfig.publishableKey,fetchImpl=globalThis.fetch}={}){
  const base=String(url).replace(/\/+$/,'');
  const configured=!!base&&typeof publishableKey==='string'&&publishableKey.length>0&&(()=>{try{
    const u=new URL(base),local=['localhost','127.0.0.1'].includes(u.hostname);
    return !u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/'&&
      (local?u.protocol==='http:'||u.protocol==='https:':u.protocol==='https:'&&u.hostname.endsWith('.supabase.co'));
  }catch{return false;}})();
  async function request(path,{method='GET',body,token,headers={}}={}){
    if(!configured)throw Error('La synchronisation n’est pas configurée.');
    let response;
    try{
      response=await fetchImpl(base+path,{method,headers:{apikey:publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
    }catch{throw Error('Serveur inaccessible. Tes données locales sont conservées.');}
    const text=await response.text();let data=null;
    try{data=text?JSON.parse(text):null;}catch{data=null;}
    if(!response.ok)throw Error(safeMessage(data,'Échec du service distant.'));
    return data;
  }
  function sessionOf(data){
    if(!data?.access_token||!data?.refresh_token||!uuid.test(data?.user?.id))throw Error('Réponse de connexion incomplète.');
    return {access_token:data.access_token,refresh_token:data.refresh_token,expires_at:Math.floor(Date.now()/1000)+(Number(data.expires_in)||3600),user:{id:data.user.id,email:data.user.email||''}};
  }
  return {
    configured,
    async signUp(address,password){
      if(!email.test(address)||address.length>254)throw Error('Vérifie ton adresse e-mail.');
      if(typeof password!=='string'||password.length<8||password.length>128)throw Error('Choisis un mot de passe de 8 à 128 caractères.');
      const data=await request('/auth/v1/signup',{method:'POST',body:{email:address,password}});
      return data?.access_token?{session:sessionOf(data),confirmationRequired:false}:{session:null,confirmationRequired:true};
    },
    async signIn(address,password){
      if(!email.test(address)||address.length>254||typeof password!=='string'||password.length>128)throw Error('Vérifie tes identifiants.');
      return sessionOf(await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:address,password}}));
    },
    async requestPasswordReset(address,redirectTo){
      if(!email.test(address)||address.length>254)throw Error('Vérifie ton adresse e-mail.');
      let target;
      try{target=new URL(redirectTo);}catch{throw Error('Adresse de retour invalide.');}
      if(!['https:','http:'].includes(target.protocol)||target.username||target.password||target.hash)throw Error('Adresse de retour invalide.');
      if(globalThis.location?.origin&&target.origin!==globalThis.location.origin)throw Error('Le lien doit revenir sur LIFE OS.');
      const query=new URLSearchParams({redirect_to:target.href});
      await request('/auth/v1/recover?'+query,{method:'POST',body:{email:address}});
    },
    async consumePasswordRecovery(accessToken,refreshToken,expiresIn=3600){
      if(typeof accessToken!=='string'||accessToken.length<20||accessToken.length>6000||typeof refreshToken!=='string'||refreshToken.length<10||refreshToken.length>1000)throw Error('Lien de récupération invalide. Demande un nouvel e-mail.');
      const user=await request('/auth/v1/user',{token:accessToken});
      if(!uuid.test(user?.id))throw Error('Lien de récupération invalide ou expiré. Demande un nouvel e-mail.');
      return {access_token:accessToken,refresh_token:refreshToken,expires_at:Math.floor(Date.now()/1000)+(Number(expiresIn)||3600),user:{id:user.id,email:user.email||''}};
    },
    async updatePassword(session,password){
      if(!session?.access_token||!uuid.test(session?.user?.id))throw Error('Le lien de récupération n’est plus valide. Demande un nouvel e-mail.');
      if(typeof password!=='string'||password.length<8||password.length>128)throw Error('Choisis un mot de passe de 8 à 128 caractères.');
      await request('/auth/v1/user',{method:'PUT',token:session.access_token,body:{password}});
    },
    async refresh(session){
      if(!session?.refresh_token)throw Error('Session expirée. Connecte-toi de nouveau.');
      return sessionOf(await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}}));
    },
    async signOut(session){
      if(session?.access_token)await request('/auth/v1/logout?scope=local',{method:'POST',token:session.access_token}).catch(()=>{});
    },
    async getState(session){
      if(!uuid.test(session?.user?.id)||!session?.access_token)throw Error('Connecte-toi avant la synchronisation.');
      const rows=await request('/rest/v1/life_os_state?select=user_id,revision,payload&user_id=eq.'+encodeURIComponent(session.user.id),{token:session.access_token});
      if(!Array.isArray(rows)||rows.length>1)throw Error('Réponse de synchronisation invalide.');
      return rows[0]||null;
    },
    async createState(session,payload){
      if(!uuid.test(session?.user?.id)||!session?.access_token)throw Error('Connecte-toi avant la synchronisation.');
      const rows=await request('/rest/v1/life_os_state',{method:'POST',token:session.access_token,headers:{Prefer:'return=representation'},body:{user_id:session.user.id,revision:1,payload}});
      if(!Array.isArray(rows)||rows.length!==1)throw Error('Enregistrement initial non confirmé.');
      return rows[0];
    },
    async updateState(session,expectedRevision,payload){
      if(!uuid.test(session?.user?.id)||!session?.access_token||!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw Error('Révision de synchronisation invalide.');
      const rows=await request('/rest/v1/life_os_state?user_id=eq.'+encodeURIComponent(session.user.id)+'&revision=eq.'+expectedRevision,{method:'PATCH',token:session.access_token,headers:{Prefer:'return=representation'},body:{revision:expectedRevision+1,payload,updated_at:new Date().toISOString()}});
      if(!Array.isArray(rows)||rows.length!==1)return null;
      return rows[0];
    },
    async deleteState(session,expectedRevision){
      if(!uuid.test(session?.user?.id)||!session?.access_token||!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw Error('Révision de synchronisation invalide.');
      const rows=await request('/rest/v1/life_os_state?user_id=eq.'+encodeURIComponent(session.user.id)+'&revision=eq.'+expectedRevision,{method:'DELETE',token:session.access_token,headers:{Prefer:'return=representation'}});
      if(!Array.isArray(rows)||rows.length>1)throw Error('Suppression distante non confirmée.');
      return rows.length===1;
    }
  };
}
