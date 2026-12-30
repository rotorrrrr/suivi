// Le stockage. Tout est d'abord écrit dans le téléphone, puis envoyé dans la base privée (Firebase) dès qu'il y a du réseau.
// Dans la base : users/{uid}/docs (pesées, séances, bilans, réglages), users/{uid}/photos, users/{uid}/meta/rev (change à chaque envoi).
const depot=(()=>{
const K='suivi:session',E='suivi:etat',AUTH='https://identitytoolkit.googleapis.com/v1/accounts:',JETON='https://securetoken.googleapis.com/v1/token',RACINE=`projects/${FIREBASE.projectId}/databases/(default)/documents`,BASE='https://firestore.googleapis.com/v1/'+RACINE;
const lire=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const VIDE=()=>({docs:{},file:{},photos:{}}); // file : id -> donnée à envoyer, ou null à supprimer ; photos : id -> 1 à envoyer, 0 à supprimer
let ses=lire(K),etat=lire(E)||VIDE(),vu=false,cours=null,suite=0,gen=0;const ecoute={docs:()=>{},etat:()=>{},sortie:()=>{}};
const ecrire=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{throw Error('Le téléphone n\'a plus de place.')}};
const garder=()=>ecrire(E,etat),attente=()=>Object.keys(etat.file).length+Object.keys(etat.photos).length;
const alea=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');
class Refus extends Error{constructor(code,m){super(m||code);this.code=code}}

// ---- photos gardées dans le téléphone ----
let bdd;const ouvrir=()=>bdd??=new Promise((r,j)=>{const q=indexedDB.open('suivi',1);q.onupgradeneeded=()=>q.result.createObjectStore('photos');q.onsuccess=()=>r(q.result);q.onerror=()=>{bdd=null;j(q.error)}});
const idb=async(mode,f)=>{const d=await ouvrir();return new Promise((r,j)=>{const t=d.transaction('photos',mode),q=f(t.objectStore('photos'));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>j(t.error||Error('Photo non gardée.'))})};
const b64=buf=>{const o=new Uint8Array(buf);let s='';for(let i=0;i<o.length;i+=32768)s+=String.fromCharCode(...o.subarray(i,i+32768));return btoa(s)},octets=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer;

// ---- connexion ----
const demande=async(url,opt)=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(30000),...opt}),j=await r.json().catch(()=>({}));if(!r.ok){const e=(Array.isArray(j)?j[0]:j).error||{};throw new Refus(e.status&&e.status!='INVALID_ARGUMENT'?e.status:String(e.message||r.status).split(' ')[0],e.message)}return j};
const poster=(url,o)=>demande(url+'?key='+FIREBASE.apiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
const ouvrirSession=o=>{ses={...ses,...o};ecrire(K,ses)};
async function connexion(email,mdp){const r=await poster(AUTH+'signInWithPassword',{email,password:mdp,returnSecureToken:true});
  if(etat.uid&&etat.uid!=r.localId)await vider();etat.uid=r.localId;garder();
  ouvrirSession({uid:r.localId,email:r.email,rt:r.refreshToken,idt:r.idToken,exp:Date.now()+r.expiresIn*1000,fini:0});navigator.storage?.persist?.().catch(()=>{});vu=false;ecoute.docs();Promise.resolve(cours).then(sync)}
const oubli=email=>poster(AUTH+'sendOobCode',{requestType:'PASSWORD_RESET',email});
async function jeton(){if(ses.exp-Date.now()>60000)return ses.idt;const g=gen;
  try{const r=await poster(JETON,{grant_type:'refresh_token',refresh_token:ses.rt});if(g!=gen)throw new Refus('SORTI');ouvrirSession({rt:r.refresh_token,idt:r.id_token,exp:Date.now()+r.expires_in*1000});return ses.idt}
  catch(x){if(g==gen&&/^(TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN)/.test(x.code)){ouvrirSession({fini:1});ecoute.sortie()}throw x}}
async function vider(){gen++;etat=VIDE();localStorage.removeItem(E);localStorage.removeItem('seances');await idb('readwrite',s=>s.clear())}
async function deconnexion(){ses=null;localStorage.removeItem(K);await vider();ecoute.docs();ecoute.sortie()}

// ---- échanges avec la base ----
const api=async(url,opt={})=>demande(url,{...opt,headers:{Authorization:'Bearer '+await jeton(),...(opt.body?{'Content-Type':'application/json'}:{})}});
const nom=(c,id)=>`${RACINE}/users/${ses.uid}/${c}/${id}`,url=(c,id='')=>`${BASE}/users/${ses.uid}/${c}`+(id&&'/'+encodeURIComponent(id));
const commit=writes=>api(BASE+':commit',{method:'POST',body:JSON.stringify({writes})});
const verifie=g=>{if(g!=gen||!ses)throw new Refus('SORTI')};
async function tirer(){const g=gen;let rev=null;try{rev=(await api(url('meta','rev'))).updateTime}catch(x){if(x.code!='NOT_FOUND')throw x}
  verifie(g);if(etat.rev!==rev){const docs={};let p='';do{const r=await api(url('docs')+'?pageSize=300'+(p&&'&pageToken='+encodeURIComponent(p)));for(const d of r.documents||[])docs[decodeURIComponent(d.name.split('/').at(-1))]=JSON.parse(d.fields.j.stringValue);p=r.nextPageToken||''}while(p);
    verifie(g);for(const[k,v]of Object.entries(etat.file))if(v)docs[k]=v;else delete docs[k]; // ce qui n'est pas encore envoyé passe avant
    etat.docs=docs;etat.rev=rev;garder();vu=true;ecoute.docs()}
  else if(!vu){vu=true;ecoute.docs()}}
async function pousser(){const g=gen;
  for(const id of Object.keys(etat.photos).filter(i=>etat.photos[i])){const buf=await idb('readonly',s=>s.get(id));if(buf)await commit([{update:{name:nom('photos',id),fields:{b:{bytesValue:b64(buf)}}}}]);verifie(g);if(etat.photos[id])delete etat.photos[id];garder()}
  const lot=Object.entries(etat.file).slice(0,200).map(([k,v])=>[k,JSON.stringify(v)]);
  if(lot.length){let r;try{r=await commit([...lot.map(([k,j])=>j=='null'?{delete:nom('docs',k)}:{update:{name:nom('docs',k),fields:{j:{stringValue:j}}}}),{update:{name:nom('meta','rev'),fields:{n:{stringValue:alea()}}},currentDocument:etat.rev?{updateTime:etat.rev}:{exists:false}}])}
    catch(x){if(/^(FAILED_PRECONDITION|ABORTED|ALREADY_EXISTS|NOT_FOUND)$/.test(x.code))return;throw x} // un autre téléphone a écrit entre-temps : on relit puis on recommence
    verifie(g);etat.rev=r.writeResults.at(-1).updateTime;for(const[k,j]of lot)if(JSON.stringify(etat.file[k])===j)delete etat.file[k];garder()}
  for(const id of Object.keys(etat.photos).filter(i=>!etat.photos[i])){await commit([{delete:nom('photos',id)}]);verifie(g);delete etat.photos[id];garder()}}
async function ranger(){const g=gen,la=new Set(await idb('readonly',s=>s.getAllKeys()));for(const c of Object.values(etat.docs))for(const id of[c.pf,c.pp])if(c.kind=='c'&&id&&!la.has(id)){try{await chercher(id)}catch(x){if(x.code!='NOT_FOUND')throw x}verifie(g)}}
const sync=()=>cours??=(async()=>{await null;clearTimeout(suite);let ok=0;try{if(!ses||ses.fini)return;await tirer();for(let i=0;attente()&&i<20;i++){await pousser();if(attente())await tirer()}ok=!attente();if(ok)ranger().catch(()=>{})}catch(x){if(!/^SORTI/.test(x.code))console.warn('Envoi remis à plus tard :',x.code||x.name)}
  finally{cours=null;ecoute.etat();if(!ok&&ses&&!ses.fini)suite=setTimeout(sync,20000)}})();
// Une écriture rend la main dès qu'elle est envoyée, ou après 4 secondes : elle est de toute façon déjà gardée dans le téléphone
const noter=async(id,v)=>{const a=etat.docs[id],f=etat.file[id];if(v)etat.docs[id]=v;else delete etat.docs[id];etat.file[id]=v;
  try{garder()}catch(x){if(a)etat.docs[id]=a;else delete etat.docs[id];if(f===undefined)delete etat.file[id];else etat.file[id]=f;throw x}
  ecoute.docs();if(navigator.onLine){const envoi=(async()=>{await cours;if(id in etat.file)await sync()})();await Promise.race([envoi,new Promise(r=>setTimeout(r,4000))])}else sync()};
async function chercher(id){let b=await idb('readonly',s=>s.get(id));if(!b){const g=gen;b=octets((await api(url('photos',id))).fields.b.bytesValue);verifie(g);await idb('readwrite',s=>s.put(b,id))}return b}

addEventListener('online',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
return{ecoute,connexion,oubli,deconnexion,sync,attente,pret:()=>!!ses&&!ses.fini,email:()=>ses?.email,vu:()=>vu,docs:()=>Object.values(etat.docs),a:id=>id in etat.docs,regle:!!FIREBASE.apiKey,
  doc:id=>({set:d=>noter(id,JSON.parse(JSON.stringify(d))),delete:()=>noter(id,null)}),
  async importer(o){const ids=Object.keys(o).filter(k=>/^(w-|c-|t-|prog$|settings$|menu$)/.test(k)&&o[k]?.kind&&!(k in etat.docs));for(const k of ids)etat.docs[k]=etat.file[k]=o[k];garder();ecoute.docs();await sync();return ids.length},
  photos:{async upload(blob){const id='p'+alea(),b=await blob.arrayBuffer();await idb('readwrite',s=>s.put(b,id));etat.photos[id]=1;garder();return{id}},
    async delete(id){await idb('readwrite',s=>s.delete(id));etat.photos[id]=0;garder();sync()},
    url:async id=>URL.createObjectURL(new Blob([await chercher(id)],{type:'image/jpeg'}))}}
})();
