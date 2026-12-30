// Le stockage. Tout est d'abord écrit dans le téléphone, puis envoyé dans un dépôt GitHub privé dès qu'il y a du réseau.
// Dans le dépôt : donnees.json (pesées, séances, bilans, réglages) et photos/. rev est l'empreinte du dernier donnees.json lu ou écrit.
const depot=(()=>{
const K='suivi:session',E='suivi:etat',BASE='https://api.github.com/repos/'+DONNEES;
const lire=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const VIDE=()=>({docs:{},file:{},photos:{}}); // file : id -> donnée à envoyer, ou null à supprimer ; photos : id -> 1 à envoyer, 0 à supprimer
let ses=lire(K),etat=lire(E)||VIDE(),vu=false,cours=null,suite=0,gen=0,ecrit=0,souci='';const ecoute={docs:()=>{},etat:()=>{},sortie:()=>{}};
const ecrire=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{throw Error('Le téléphone n\'a plus de place.')}};
const garder=()=>ecrire(E,etat),attente=()=>Object.keys(etat.file).length+Object.keys(etat.photos).length;
const alea=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');
class Refus extends Error{constructor(code,m){super(m||code);this.code=code}}

// ---- photos gardées dans le téléphone ----
let bdd;const ouvrir=()=>bdd??=new Promise((r,j)=>{const q=indexedDB.open('suivi',1);q.onupgradeneeded=()=>q.result.createObjectStore('photos');q.onsuccess=()=>r(q.result);q.onerror=()=>{bdd=null;j(q.error)}});
const idb=async(mode,f)=>{const d=await ouvrir();return new Promise((r,j)=>{const t=d.transaction('photos',mode),q=f(t.objectStore('photos'));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>j(t.error||Error('Photo non gardée.'))})};
const b64=buf=>{const o=new Uint8Array(buf);let s='';for(let i=0;i<o.length;i+=32768)s+=String.fromCharCode(...o.subarray(i,i+32768));return btoa(s)};

// ---- connexion : une clé GitHub limitée à ce dépôt ----
const demande=async(chemin,opt={},cle=ses?.cle)=>{const r=await fetch(BASE+chemin,{method:opt.method,cache:'no-store',signal:AbortSignal.timeout(30000),headers:{Accept:'application/vnd.github.'+(opt.brut?'raw+json':'json'),Authorization:'Bearer '+cle,...(opt.body?{'Content-Type':'application/json'}:{})},body:opt.body&&JSON.stringify(opt.body)});
  if(!r.ok)throw new Refus(r.status,(await r.json().catch(()=>({}))).message);return opt.brut?r.arrayBuffer():r.json()};
const api=async(chemin,opt)=>{const g=gen;try{return await demande(chemin,opt)}catch(x){if(g==gen&&x.code==401&&ses){ses.fini=1;ecrire(K,ses);ecoute.sortie()}throw x}};
async function connexion(cle){if(!cle.startsWith('github_pat_'))throw new Refus('FORME');const r=await demande('',{},cle);if(!r.private)throw new Refus('PUBLIC');
  await demande('/git/blobs',{method:'POST',body:{content:'essai'}},cle); // vérifie que la clé peut écrire, sans rien changer
  ses={cle,fini:0};ecrire(K,ses);navigator.storage?.persist?.().catch(()=>{});vu=false;ecoute.docs();Promise.resolve(cours).then(sync)}
async function vider(){gen++;etat=VIDE();localStorage.removeItem(E);localStorage.removeItem('seances');await idb('readwrite',s=>s.clear())}
async function deconnexion(){ses=null;localStorage.removeItem(K);await vider();ecoute.docs();ecoute.sortie()}

// ---- échanges avec le dépôt ----
const verifie=g=>{if(g!=gen||!ses)throw new Refus('SORTI')};
const texte=docs=>'{\n'+Object.keys(docs).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(docs[k])).join(',\n')+'\n}\n';
async function tirer(){const g=gen,sha=(await api('/contents')).find(f=>f.path=='donnees.json')?.sha??null;verifie(g);
  if(etat.rev!==sha){const docs=sha?JSON.parse(new TextDecoder().decode(await api('/git/blobs/'+sha,{brut:1}))):{};
    verifie(g);for(const[k,v]of Object.entries(etat.file))if(v)docs[k]=v;else delete docs[k]; // ce qui n'est pas encore envoyé passe avant
    etat.docs=docs;etat.rev=sha;garder();vu=true;ecoute.docs()}
  else if(!vu){vu=true;ecoute.docs()}}
async function pousser(){const g=gen,photo=id=>'/contents/photos/'+id+'.jpg';
  for(const id of Object.keys(etat.photos).filter(i=>etat.photos[i])){const buf=await idb('readonly',s=>s.get(id));if(buf)try{await api(photo(id),{method:'PUT',body:{message:'Photo',content:b64(buf)}})}catch(x){if(x.code!=422)throw x} // 422 : déjà arrivée
    verifie(g);if(etat.photos[id])delete etat.photos[id];garder()}
  const lot=Object.entries(etat.file).map(([k,v])=>[k,JSON.stringify(v)]);
  if(lot.length){let r;try{r=await api('/contents/donnees.json',{method:'PUT',body:{message:'Suivi',content:b64(new TextEncoder().encode(texte(etat.docs))),...(etat.rev?{sha:etat.rev}:{})}})}
    catch(x){if(x.code==409||x.code==422){await new Promise(r=>setTimeout(r,1000));return false}throw x} // un autre téléphone a écrit entre-temps : on relit puis on recommence
    verifie(g);etat.rev=r.content.sha;ecrit=Date.now();for(const[k,j]of lot)if(JSON.stringify(etat.file[k])===j)delete etat.file[k];garder()}
  for(const id of Object.keys(etat.photos).filter(i=>!etat.photos[i])){try{const{sha}=await api(photo(id));await api(photo(id),{method:'DELETE',body:{message:'Photo retirée',sha}})}catch(x){if(x.code!=404)throw x}verifie(g);delete etat.photos[id];garder()}
  return true}
async function ranger(){const g=gen,la=new Set(await idb('readonly',s=>s.getAllKeys()));for(const c of Object.values(etat.docs))for(const id of[c.pf,c.pp])if(c.kind=='c'&&id&&!la.has(id)){try{await chercher(id)}catch(x){if(x.code!=404)throw x}verifie(g)}}
const sync=()=>cours??=(async()=>{await null;clearTimeout(suite);let ok=0;try{if(!ses||ses.fini)return;if(!vu||Date.now()-ecrit>5000)await tirer();for(let i=0;attente()&&i<6;i++)if(!await pousser())await tirer();ok=!attente();souci='';if(ok)ranger().catch(()=>{})}catch(x){souci=x.code>=400?'GitHub répond '+x.code:''}
  finally{cours=null;ecoute.etat();if(!ok&&ses&&!ses.fini)suite=setTimeout(sync,20000)}})();
// Une écriture rend la main dès qu'elle est envoyée, ou après 4 secondes : elle est de toute façon déjà gardée dans le téléphone
const noter=async(id,v)=>{const a=etat.docs[id],f=etat.file[id];if(v)etat.docs[id]=v;else delete etat.docs[id];etat.file[id]=v;
  try{garder()}catch(x){if(a)etat.docs[id]=a;else delete etat.docs[id];if(f===undefined)delete etat.file[id];else etat.file[id]=f;throw x}
  ecoute.docs();if(navigator.onLine){const envoi=(async()=>{await cours;if(id in etat.file)await sync()})();await Promise.race([envoi,new Promise(r=>setTimeout(r,4000))])}else sync()};
async function chercher(id){let b=await idb('readonly',s=>s.get(id));if(!b){const g=gen;b=await api('/contents/photos/'+id+'.jpg',{brut:1});verifie(g);await idb('readwrite',s=>s.put(b,id))}return b}

addEventListener('online',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
return{ecoute,connexion,deconnexion,sync,attente,pret:()=>!!ses&&!ses.fini,expiree:()=>!!ses?.fini,souci:()=>souci,vu:()=>vu,docs:()=>Object.values(etat.docs),a:id=>id in etat.docs,
  doc:id=>({set:d=>noter(id,JSON.parse(JSON.stringify(d))),delete:()=>noter(id,null)}),
  photos:{async upload(blob){const id='p'+alea(),b=await blob.arrayBuffer();await idb('readwrite',s=>s.put(b,id));etat.photos[id]=1;garder();return{id}},
    async delete(id){await idb('readwrite',s=>s.delete(id));etat.photos[id]=0;garder();sync()},
    url:async id=>URL.createObjectURL(new Blob([await chercher(id)],{type:'image/jpeg'}))}}
})();
