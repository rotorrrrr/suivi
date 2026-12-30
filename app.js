{
const DN={push:'Push',pull:'Pull',legs:'Jambes'},NX={push:'pull',pull:'legs',legs:'push'};
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const D=864e5,pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date());
const day=s=>{const[y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/D)},fromDay=n=>new Date(n*D).toISOString().slice(0,10);
const fd=(s,y)=>new Date(day(s)*D).toLocaleDateString('fr-FR',{timeZone:'UTC',day:'numeric',month:'short',...(y?{year:'numeric'}:{})});
const n1=(x,k=1)=>x.toLocaleString('fr-FR',{minimumFractionDigits:k,maximumFractionDigits:k}),sg=(x,k)=>(x>0?'+':x<0?'−':'')+n1(Math.abs(x),k);
const num=i=>{const v=parseFloat($(i).value.replace(',','.').replace(/\s/g,''));return isFinite(v)?v:null};
// Tes vrais réglages et tes menus sont dans tes données privées (settings, menu), pas dans ce fichier public
const DEF={kcal:2500,kcalDate:'2026-01-01',height:175,bf:15,goal:12,date:fromDay(day(today())+365),cutStart:null,cutEnd:null};
const vues={};let T=[],PG=null,sd=null,sday=null,cur=null,painted=0;let S={...DEF},W=[],C=[],col=null,assets=null,ready=false,range=92,tab=null,V=null,sDirty=false;
let MENU={prise:[],seche:[]};

const avg=(d,n=7)=>{const a=W.filter(w=>day(w.date)<=d&&day(w.date)>d-n);return a.length?a.reduce((s,w)=>s+w.kg,0)/a.length:null};
const phase=()=>S.cutEnd?'stab':S.cutStart?'seche':'prise';
const curKg=()=>W.length?avg(day(W.at(-1).date)):null;
function bodyFat(){
  const kg=curKg();if(kg==null)return null;
  const c=[...C].reverse().find(c=>c.waist&&c.neck&&c.waist>c.neck);let bf=S.bf,k0=null,src='réglages';
  if(c){bf=495/(1.0324-.19077*Math.log10(c.waist-c.neck)+.15456*Math.log10(S.height))-450;src='mesures';const near=W.filter(w=>Math.abs(day(w.date)-day(c.date))<=5);if(near.length)k0=near.reduce((s,w)=>s+w.kg,0)/near.length}
  else{const old=W.filter(w=>w.date<=S.kcalDate);if(old.length)k0=avg(day(old.at(-1).date))}
  k0=k0??kg;const fat=k0*bf/100+(kg-k0)*(phase()=='prise'?.5:.8);
  return{v:Math.max(4,fat/kg*100),src}
}
function trend(){
  const t=day(today()),from=Math.max(t-28,day(S.kcalDate)),a=W.filter(w=>day(w.date)>=from),span=a.length?day(a.at(-1).date)-day(a[0].date):0;
  const o={n:a.length,span,ok:a.length>=6&&span>=12,last:W.length?t-day(W.at(-1).date):null};
  if(o.ok){const mx=a.reduce((s,w)=>s+day(w.date),0)/a.length,my=a.reduce((s,w)=>s+w.kg,0)/a.length;let p=0,q=0;for(const w of a){const x=day(w.date)-mx;p+=x*(w.kg-my);q+=x*x}o.s=p/q*7}
  return o
}
function plan(){
  const t=day(today()),end=day(S.date),kg=curKg(),b=bodyFat();if(kg==null||!b)return null;
  const calc=s=>{const w=Math.max(0,(s-t)/7),k=kg+.1*w,lean=kg*(1-b.v/100)+.05*w,goal=lean/(1-S.goal/100),wk=Math.max(0,Math.ceil((k-goal)/(k*.005)));return{s,wk,goal,k}};
  if(S.cutStart){const c=calc(t);return{...c,s:day(S.cutStart),e:S.cutEnd?day(S.cutEnd):t+c.wk*7,end,t}}
  let r=null;for(let s=t;s<=end;s+=1){const c=calc(s);if(s+(c.wk+3)*7<=end)r=c}
  const tight=!r;r=r||calc(t);return{...r,e:r.s+r.wk*7,end,t,tight}
}
const r50=x=>Math.round(x/50)*50;
function verdict(){
  const P=phase(),T=trend(),kg=curKg(),b=bodyFat(),p=plan(),lc=C.at(-1),pc=C.at(-2);
  const ld=loads();const step=(d,t,w)=>{const k=Math.max(2000,r50(S.kcal+d));return k==S.kcal?{t:'Reste à '+k+' kcal',w:w+' Tu es déjà au plancher : ajoute plutôt 20 à 30 min de marche par jour.'}:{t,w,btn:'Passer à '+k.toLocaleString('fr-FR')+' kcal',set:{kcal:k}}};
  if(!W.length)return{t:'Entre ta première pesée',w:'Le calcul démarre dès que tu as 6 pesées sur 12 jours.'};
  if(P=='seche'&&b.v<=S.goal&&T.last<=7)return{t:'Objectif atteint, on stabilise',w:'Ton taux de gras estimé est à '+n1(b.v)+' %. Remonte à la maintenance pour garder le résultat.',btn:'Passer en stabilisation',set:{cutEnd:today(),kcal:r50(S.kcal+350)}};
  if(P=='prise'&&p&&p.s<=p.t)return{t:'C\'est le moment de lancer ta sèche',w:(p.tight?'Le délai est serré : il faut environ '+p.wk+' semaines, plus la marge.':'Il reste '+p.wk+' semaines de sèche et 3 de marge avant ta date.'),btn:'Commencer la sèche',set:{cutStart:today(),kcal:Math.max(2000,r50(S.kcal-450))}};
  if(T.last>7)return{t:'Reprends tes pesées',w:'Pèse-toi 3 fois par semaine, je m\'occupe du reste.'};
  if(!T.ok){const a=[];if(T.n<6)a.push((6-T.n)+' pesée'+(6-T.n>1?'s':''));if(T.span<12)a.push((12-T.span)+' jour'+(12-T.span>1?'s':'')+' de recul');return{t:'Continue sans rien changer',w:'Encore '+a.join(' et ')+' avant le prochain verdict.'}}
  const s=T.s,r=sg(s,2)+' kg par semaine';
  if(P=='prise'){
    if(s>.35)return step(-200,'Tu montes trop vite',r+', pour un objectif de +0,1. Le surplus part surtout en gras.');
    if(s>.2)return step(-100,'Freine un peu',r+', pour un objectif de +0,1.');
    if(lc?.waist&&pc?.waist&&lc.waist-pc.waist>=1.5&&!(lc.arm-pc.arm>=.5))return step(-100,'Ta taille grossit plus que tes bras','+'+n1(lc.waist-pc.waist)+' cm de tour de taille depuis le bilan précédent.');
    if(s<-.1)return step(200,'Mange plus',r+'. Tu perds du poids alors que tu veux construire.');
    if(s<.02)return step(100,'Ajoute un peu',r+'. Ton poids stagne.');
    return{t:'Continue, tu es pile dans la zone',w:r+'.'+(ld&&ld!='up'?' Tes charges ne montent pas : regarde ton sommeil et vise 0 à 2 reps en réserve.':' Garde les mêmes repas.')}
  }
  if(P=='seche'){
    const q=-s/kg*100;
    if(q>.9||(q>.65&&ld=='down'))return step(150,'Tu perds trop vite',r+'. Tu risques de perdre du muscle.');
    if(q<.1)return step(-200,'La sèche est bloquée',r+', pour un objectif de −'+n1(kg*.005,2)+'.');
    if(q<.3)return step(-100,'Accélère légèrement',r+', pour un objectif de −'+n1(kg*.005,2)+'.');
    return{t:'Continue, la sèche avance bien',w:r+'. Garde tes charges lourdes et tes protéines.'}
  }
  if(s>.2)return step(-100,'Stabilise ton poids',r+'.');if(s<-.2)return step(100,'Stabilise ton poids',r+'.');
  return{t:'Ton poids est stable',w:'Tu peux relancer une prise de muscle quand tu veux.',btn:'Nouvelle prise de muscle',set:{cutStart:null,cutEnd:null,kcal:r50(S.kcal+150),date:fromDay(day(today())+365)}}
}

function draw(){
  const el=$('ch'),w=el.clientWidth,h=250;if(!w)return;const last=W.length?day(W.at(-1).date):0,a=W.filter(x=>day(x.date)>=last-range);
  if(!a.length){el.innerHTML='<text x="0" y="40">La courbe apparaît à ta première pesée.</text>';return}
  const x0=day(a[0].date),x1=Math.max(last,x0+7),lo=Math.floor(Math.min(...a.map(v=>v.kg))-.3),hi=Math.ceil(Math.max(...a.map(v=>v.kg))+.3);
  const X=d=>38+(d-x0)/(x1-x0)*(w-52),Y=k=>14+(hi-k)/(hi-lo)*(h-48),st=Math.max(1,Math.ceil((hi-lo)/5));let g='';
  for(let k=lo;k<=hi;k+=st)g+=`<line x1="38" x2="${w}" y1="${Y(k)}" y2="${Y(k)}" stroke="#fff" opacity=".25"/><text x="0" y="${Y(k)+5}">${k}</text>`;
  const m=a.map(v=>X(day(v.date)).toFixed(1)+','+Y(avg(day(v.date))).toFixed(1));
  g+=a.map(v=>`<circle cx="${X(day(v.date))}" cy="${Y(v.kg)}" r="3.5" fill="#fff" opacity=".8"/>`).join('')+`<polyline points="${m.join(' ')}" fill="none" stroke="#ffc61a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
  g+=`<text x="38" y="${h-6}">${fd(a[0].date)}</text>`+(a.length>1?`<text x="${w-4}" y="${h-6}" text-anchor="end">${fd(a.at(-1).date)}</text>`:'');el.innerHTML=g
}
function photos(){
  const v=$('view').value;for(const[s,o,df]of[['sa','oa',0],['sb','ob',C.length-1]]){
    const e=$(s),old=e.value;e.innerHTML=C.map(c=>`<option value="${esc(c.date)}">${fd(c.date,1)}</option>`).join('')||'<option>Aucun bilan</option>';
    if(e.dataset.t&&C.some(c=>c.date==old))e.value=old;else if(C[df])e.value=C[df].date;
    const c=C.find(c=>c.date==e.value),kg=c&&avg(day(c.date));
    $(o).innerHTML=c?`<figure>${c[v]?`<img data-ph="${esc(c[v])}" alt="Photo du ${fd(c.date,1)}">`:'<div class="none">Pas de photo pour cette vue</div>'}</figure><dl>${[['Poids',kg,'kg'],['Taille',c.waist,'cm'],['Bras',c.arm,'cm']].filter(r=>r[1]).map(r=>`<dt>${r[0]}</dt><dd>${n1(+r[1])} ${r[2]}</dd>`).join('')}</dl>`:`<figure><div class="none">${df==0?'Ta première photo s\'affichera ici':'Puis la plus récente ici'}</div></figure>`}
  document.querySelectorAll('img[data-ph]').forEach(async i=>{const k=i.dataset.ph;try{i.src=vues[k]??=await assets.url(k)}catch{i.alt='Photo pas encore sur ce téléphone : elle arrive avec le réseau.'}})
}
function planning(){
  const p=plan();if(!p){$('pi').textContent='Le planning se calcule dès ta première pesée.';$('bar').innerHTML=$('ps').innerHTML='';return}
  const P=phase(),st=P=='prise'?p.t:Math.min(p.s,p.t),e=Math.min(p.e,p.end),seg=[];
  if(p.s>st)seg.push(['Prise',p.s-st,'74px','var(--blue)','#fff']);if(e>p.s)seg.push(['Sèche',e-p.s,'110px','var(--red)','light-dark(#fff,#0d1530)']);if(p.end>e)seg.push(['Marge',p.end-e,'54px','var(--yel)','#0d1530']);
  const all=seg.reduce((s,x)=>s+x[1],0);$('bar').innerHTML=seg.map(x=>`<div style="width:${x[1]/all*100}%;--h:${x[2]};--c:${x[3]};--t:${x[4]}">${x[1]/all>.13?x[0]:''}</div>`).join('');
  $('pi').textContent=p.e>p.end?'La date visée est trop proche : au rythme sain, tu finirais vers le '+fd(fromDay(p.e))+'.':'Les dates bougent toutes seules avec tes pesées et tes mesures.';
  const cut=P=='prise'?Math.max(2000,r50(S.kcal-450)):S.kcal,f=n=>fd(fromDay(n));
  $('ps').innerHTML=[P=='prise'&&p.s>p.t?['Prise de muscle','Jusqu\'au '+f(p.s),S.kcal.toLocaleString('fr-FR')+' kcal, 150 à 170 g de protéines. Vise +0,3 à 0,5 kg par mois. Priorité épaules, haut des pectoraux, dos et triceps.']:0,
  P!='stab'?['Sèche',f(p.s)+' au '+f(p.e)+', environ '+p.wk+' semaines',cut.toLocaleString('fr-FR')+' kcal, 160 à 180 g de protéines. Vise −0,5 % du poids par semaine, jusqu\'à environ '+n1(p.goal)+' kg. Mêmes charges, 8 000 à 10 000 pas.']:0,
  ['Marge et stabilisation','Jusqu\'au '+fd(S.date,1),'Sert à absorber les vacances et les stagnations. Si tu es en avance, remonte les calories et garde le résultat.']].filter(Boolean).map(x=>`<div><h3>${x[0]}</h3><b>${x[1]}</b><p>${x[2]}</p></div>`).join('')
}
function menu(){
  if(!MENU.prise.length){$('menu').innerHTML=$('adj').textContent='';$('adj').hidden=true;return}$('adj').hidden=false;const cur=phase()=='seche'?'seche':'prise',m=tab||cur,L=MENU[m],k=L.reduce((s,x)=>s+x[2],0),g=L.reduce((s,x)=>s+x[3],0);
  $('tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==m));
  $('menu').innerHTML=L.map(x=>`<div class="meal"><b>${x[0]}</b><div class="num">${x[2]} kcal</div><span>${x[1]} <span class="dim">(${x[3]} g de protéines)</span></span></div>`).join('')+`<div class="meal tot"><b>Total de la journée</b><div class="num">${k.toLocaleString('fr-FR')} kcal</div><span>${g} g de protéines</span></div>`;
  const tg=m==cur?S.kcal:m=='seche'?Math.max(2000,r50(S.kcal-450)):r50(S.kcal+450),d=tg-k,r=Math.round(Math.abs(d)/1.3/25)*25;
  $('adj').textContent='Objectif : '+tg.toLocaleString('fr-FR')+' kcal. '+(r<50?'Ce menu tombe juste, ne change rien.':(d>0?'Ajoute ':'Enlève ')+r+' g de riz cuit par rapport à ce menu.')
}
function hist(){
  const L=[...T.map(t=>({id:'t-'+t.date+'-'+t.day,d:t.date,t:DN[t.day],v:Object.keys(t.ex).length+' exos'})),...W.map(w=>({id:'w-'+w.date,d:w.date,t:'Pesée',v:n1(w.kg)+' kg'})),...C.map(c=>({id:'c-'+c.date,d:c.date,t:'Bilan',v:c.waist?n1(c.waist)+' cm':'photos'}))].sort((a,b)=>a.d<b.d?1:-1);
  const li=a=>a.map(x=>`<div class="row"><span>${x.t} du ${fd(x.d,1)}</span><b>${x.v}</b><button class="q" data-del="${esc(x.id)}">Supprimer</button></div>`).join('');
  const op=$('hist').querySelector('details')?.open;$('hist').innerHTML=li(L.slice(0,7))+(L.length>7?`<details${op?' open':''}><summary>Voir les ${L.length-7} autres</summary>${li(L.slice(7))}</details>`:'')||'<p>Rien pour le moment.</p>'
}
function due(){const l=C.at(-1);if(!l){$('due').textContent='Ton premier bilan sert de point de départ : fais-le dès que possible.';return}const n=day(l.date)+28,t=day(today());$('due').textContent=n<=t?'C\'est le moment de refaire un bilan.':'Prochain bilan le '+fd(fromDay(n))+', dans '+(n-t)+' jour'+(n-t>1?'s':'')+'.'}
function render(){
  V=verdict();$('vt').textContent=V.t;$('vw').textContent=V.w;$('act').hidden=!V.btn;$('act').textContent=V.btn||'';
  const T=trend(),b=bodyFat(),kg=curKg();
  $('kpi').innerHTML=[[kg?n1(kg)+' kg':'–','moyenne'],[S.kcal.toLocaleString('fr-FR'),'kcal par jour'],[b?'~'+Math.round(b.v)+' %':'–','de gras']].map(x=>`<div><b class="num">${x[0]}</b><span>${x[1]}</span></div>`).join('');
  draw();photos();planning();menu();hist();due();const pl=plan(),lc=C.at(-1),nx=lc?day(lc.date)+28:0;$('dues').textContent=!lc||nx<=day(today())?'à faire':'le '+fd(fromDay(nx));$('pls').textContent=pl&&phase()=='prise'&&pl.s>pl.t?'sèche le '+fd(fromDay(pl.s)):phase()=='seche'?'en sèche':'';$('mes').textContent=S.kcal.toLocaleString('fr-FR')+' kcal';
  if(!sDirty){$('skcal').value=S.kcal;$('sh').value=S.height;$('sbf').value=S.bf;$('sgoal').value=S.goal;$('sdate').value=S.date}
}
// ---- séances ----
const dec=v=>{const x=parseFloat(String(v).replace(',','.'));return isFinite(x)&&x>=0?x:null},sum=a=>a.reduce((x,y)=>x+y,0),kgf=k=>n1(k,k%1?(k*10%1?2:1):0);
const past=(x,lim)=>T.filter(t=>t.ex[x.id]?.r?.length&&(x.k!='m'||t.gym==PG.gym)&&(!lim||t.date<lim)).map(t=>({date:t.date,...t.ex[x.id]}));
const e1=(x,s)=>((x.k=='b'?(curKg()||75):0)+s.kg)*(1+Math.max(...s.r)/30);
function loads(){if(!PG)return null;const c=[],t0=day(today())-35;for(const x of Object.values(PG.days).flat()){const h=past(x).filter(s=>day(s.date)>=t0);if(h.length>1&&day(h.at(-1).date)-day(h[0].date)>=10)c.push(e1(x,h.at(-1))/e1(x,h[0])-1)}
  if(c.length<3)return null;c.sort((a,b)=>a-b);const m=c[c.length>>1];return m>.01?'up':m<-.03?'down':'flat'}
const w8=(x,k)=>x.k=='b'?(k?'poids du corps + '+kgf(k)+' kg':'poids du corps'):kgf(k)+' kg';
function goal(x,lim){
  const h=past(x,lim),l=h.at(-1)||(x.ref&&(x.k!='m'||PG.gym==1)?x.ref:null);
  if(!l)return{kg:x.k=='b'?0:null,r:[],t:'Première fois ici : choisis un poids pour '+x.lo+' à '+x.hi+' reps, avec 2 reps en réserve.'};
  const mx=Math.max(...l.r),mn=Math.min(...l.r),R=Array(x.sets).fill(0).map((_,i)=>l.r[i]??l.r.at(-1)),low=k=>Math.max(0,Math.min(l.kg-.5,Math.round(k*2)/2));
  if(l.r.length>=x.sets&&mn>=x.hi){const k=Math.round((l.kg+x.inc)*100)/100;return{l,kg:k,r:R.map(()=>x.lo),t:'Monte la charge : '+w8(x,k)+', au moins '+x.lo+' reps par série.'}}
  if(l.kg>0&&mx<x.lo-2){const k=low(l.kg*(1+mx/30)/(1+x.lo/30));return{l,kg:k,r:R.map(()=>x.lo),t:'Trop lourd : descends à '+w8(x,k)+' pour faire '+x.lo+' reps propres.'}}
  if(!h.length)return{l,kg:l.kg,r:R,t:'Point de départ : '+w8(x,l.kg)+', note toutes tes séries.'};
  let g=[];for(let i=h.length-1;i>=0&&h[i].kg==l.kg;i--)g.unshift(h[i]);
  if(l.kg>0&&g.length>=4&&Math.max(...g.slice(-3).map(s=>sum(s.r)))<=sum(g.at(-4).r)){const k=low(l.kg*.9);return{l,kg:k,r:R.map(()=>x.hi),t:'Bloqué depuis 3 séances : allège à '+w8(x,k)+', puis remonte.'}}
  return{l,kg:l.kg,r:R.map(v=>Math.min(x.hi,v+1)),t:'Garde '+w8(x,l.kg)+' et gagne au moins une rep.'}
}
const LS={get(){try{return JSON.parse(localStorage.getItem('seances')||'{}')}catch{return{}}},set(o){try{localStorage.setItem('seances',JSON.stringify(o))}catch{}}};
const HL='Pas de réseau : gardé sur ton téléphone, envoi automatique plus tard.';let tmr=0,busy=0;
function save(){clearTimeout(tmr);if(!cur?.dirty)return;cur.dirty=0;const{date,day:d,gym,ex}=cur,o=LS.get();o['t-'+date+'-'+d]={kind:'t',date,day:d,gym,ex:JSON.parse(JSON.stringify(ex))};LS.set(o);mem=o;flush()}
let mem=LS.get();
async function flush(){if(busy||!ready)return;busy=1;try{for(let ks;(ks=Object.keys(mem)).length;){const k=ks[0],v=mem[k],j=JSON.stringify(v);await(Object.keys(v.ex).length?put(k,v):col.doc(k).delete());if(JSON.stringify(mem[k])==j){delete mem[k];LS.set(mem)}}if($('sv').dataset.w)say('sv',col.attente()?HL:'Enregistré.')}catch{say('sv','Pas de réseau : gardé sur ton téléphone, envoi automatique plus tard.');setTimeout(flush,20000)}busy=0}
addEventListener('online',()=>flush());
const cmp=(x,g,e)=>!g.l||!e||e.r.filter(Boolean).length<x.sets?'':e.kg>g.l.kg||(e.kg==g.l.kg&&sum(e.r)>sum(g.l.r)&&g.l.r.length>=x.sets)?' Progrès, bien joué.':'';
function seance(force){
  if(!PG)return;const last=T.at(-1),tod=today();
  if(!sday)sday=last?(last.date==tod?last.day:NX[last.day]):'push';
  const sel=document.activeElement?.closest?.('#exs,#fe');
  if(!force&&painted&&(sel||!$('fe').hidden||(cur&&cur.date==tod&&cur.day==sday&&Object.keys(cur.ex).length)))return;
  if(cur?.dirty)save();painted=1;const id='t-'+tod+'-'+sday,ex0=(mem[id]||T.find(t=>t.date==tod&&t.day==sday))?.ex||{};
  cur={date:tod,day:sday,gym:PG.gym,ex:JSON.parse(JSON.stringify(ex0)),dirty:0};
  $('st').textContent=DN[sday];const pr=T.filter(t=>t.day==sday&&t.date<tod).at(-1);
  $('ss').textContent=(pr?'Dernière fois le '+fd(pr.date).replace(/\.$/,'')+'. ':'')+'Tape le poids, puis tes reps à chaque série.';
  $('days').innerHTML=Object.keys(DN).map(d=>`<button data-d="${d}" aria-pressed="${d==sday}">${DN[d]}</button>`).join('');
  $('exs').innerHTML=PG.days[sday].map(x=>{const g=goal(x,tod),e=cur.ex[x.id],h=past(x),n=Math.max(x.sets,e?.r.length||0),i0=esc(x.id);
    const v=h.length>1?Math.round((e1(x,h.at(-1))/e1(x,h[0])-1)*100):null,E=h.slice(-12).map(s=>e1(x,s)),lo=Math.min(...E),hi=Math.max(...E);
    return `<div class="ex" data-x="${i0}"><div class="eh"><h3>${esc(x.n)}</h3>${v!=null?`<span>${sg(v,0)} %</span>`:''}</div><p><b class="go2">${esc(g.t)}</b><span class="ok">${cmp(x,g,e)}</span>${g.l?`<br><span class="dim">Avant : ${g.l.r.join(', ')} reps à ${w8(x,g.l.kg)}</span>`:''}</p>
<div class="sets" style="--n:${n}"><label>${x.k=='b'?'Lest (kg)':'Poids (kg)'}<input id="k-${i0}" data-k inputmode="decimal" value="${e?kgf(+e.kg):g.kg!=null?kgf(g.kg):''}"></label>${Array(n).fill(0).map((_,i)=>`<label>Série ${i+1}<input id="r-${i0}-${i}" data-r inputmode="numeric" value="${+e?.r[i]||''}" placeholder="${g.r[i]??x.lo}"></label>`).join('')}</div>
${h.length?`<details><summary>Évolution</summary>${E.length>1?`<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="${E.map((q,i)=>i/(E.length-1)*100+','+(36-(hi>lo?(q-lo)/(hi-lo):.5)*32)).join(' ')}" fill="none" stroke="var(--link)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`:''}${h.slice(-6).reverse().map(s=>`<div class="row" style="min-height:40px"><span>${fd(s.date)}</span><b>${s.r.join(', ')} × ${kgf(+s.kg)} kg</b></div>`).join('')}</details>`:''}</div>`}).join('')||'<p>Aucun exercice ici. Ajoute-les avec le bouton ci-dessous.</p>'
}
$('exs').oninput=e=>{const c=e.target.closest('.ex');if(!c||!cur)return;const x=PG.days[cur.day].find(x=>x.id==c.dataset.x);if(!x)return;
  const kg=dec(c.querySelector('[data-k]').value)??(x.k=='b'?0:null),r=[...c.querySelectorAll('[data-r]')].map(i=>Math.min(100,Math.round(dec(i.value)||0)));while(r.length&&!r.at(-1))r.pop();
  if(r.length&&kg==null)return say('sv','Ajoute le poids pour enregistrer '+x.n+'.');
  if(r.length)cur.ex[x.id]={kg,r,n:x.n};else delete cur.ex[x.id];cur.dirty=1;c.querySelector('.ok').textContent=cmp(x,goal(x,cur.date),cur.ex[x.id]);
  $('sv').dataset.w=1;say('sv','Enregistrement…');clearTimeout(tmr);tmr=setTimeout(save,700)};
$('days').onclick=e=>{const b=e.target.closest('button');if(!b)return;save();sday=b.dataset.d;$('fe').hidden=true;say('sv','');seance(1)};
// ---- édition des exercices ----
let ed=[];
const edRead=()=>{$('fe').querySelectorAll('.ee').forEach((c,i)=>{const q=n=>c.querySelector('[data-f='+n+']').value,x=ed[i];x.n=q('n').trim();x.k=q('k');x.sets=Math.min(6,Math.max(1,Math.round(dec(q('sets'))||3)));x.lo=Math.max(1,Math.round(dec(q('lo'))||8));x.hi=Math.max(x.lo+1,Math.round(dec(q('hi'))||12));x.inc=dec(q('inc'))||2.5})};
const edDraw=()=>{$('fe').innerHTML=ed.map((x,i)=>{const f=(n,l,v,w='')=>`<label class="${w}">${l}<input data-f="${n}" value="${esc(v)}"${n=='n'?'':' inputmode="decimal"'}></label>`;return `<div class="ee"><div class="f" style="margin:0">${f('n','Exercice',x.n,'w')}<label>Type<select data-f="k">${[['m','Machine, poulie'],['f','Haltères, barre'],['b','Poids du corps']].map(o=>`<option value="${o[0]}"${o[0]==x.k?' selected':''}>${o[1]}</option>`).join('')}</select></label>${f('sets','Séries',x.sets)}${f('lo','Reps minimum',x.lo)}${f('hi','Reps maximum',x.hi)}${f('inc','Monter de (kg)',x.inc)}</div><div class="eb"><button type="button" class="q" data-a="up" data-i="${i}">Monter</button><button type="button" class="q" data-a="dn" data-i="${i}">Descendre</button><button type="button" class="q" data-a="rm" data-i="${i}">Retirer</button></div></div>`}).join('')+`<div class="eb" style="margin:14px 0"><button type="button" class="q" data-a="add">Ajouter un exercice</button><button>Enregistrer les exercices</button></div><h3>Tu changes de salle ?</h3><p>Les machines repartent de zéro, car leurs charges ne se comparent pas. Haltères, barre et tractions gardent leur suivi. L'historique reste.</p><button type="button" class="q" data-a="gym" style="border:1px solid var(--line)">J'ai changé de salle</button>`};
$('ed').onclick=()=>{if(!PG)return;if(!$('fe').hidden){$('fe').hidden=true;return}ed=JSON.parse(JSON.stringify(PG.days[sday]));edDraw();$('fe').hidden=false};
$('fe').onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,i=+b.dataset.i;
  if(a=='gym'){if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer le changement de salle';return}try{save();await put('prog',{...PG,gym:PG.gym+1});$('fe').hidden=true;say('sv','Nouvelle salle : les machines repartent de zéro.');seance(1)}catch(x){say('sv','Pas enregistré. '+(x.message||''))}return}
  edRead();if(a=='add')ed.push({id:'x'+Date.now().toString(36),n:'',k:'m',sets:3,lo:8,hi:12,inc:2.5});if(a=='rm')ed.splice(i,1);if(a=='up'&&i)[ed[i-1],ed[i]]=[ed[i],ed[i-1]];if(a=='dn'&&i<ed.length-1)[ed[i+1],ed[i]]=[ed[i],ed[i+1]];edDraw()};
$('fe').onsubmit=async e=>{e.preventDefault();edRead();try{save();await put('prog',{...PG,days:{...PG.days,[sday]:ed.filter(x=>x.n)}});$('fe').hidden=true;say('sv','Exercices enregistrés.');seance(1)}catch(x){say('sv','Pas enregistré. '+(x.message||''))}};
const route=()=>{const on=depot.pret(),v=location.hash=='#seance'?'seance':'poids';$('v-login').hidden=on;document.querySelector('nav').hidden=!on;for(const k of['poids','seance'])$('v-'+k).hidden=!on||k!=v;document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.hash=='#'+v));scrollTo(0,0)};
addEventListener('hashchange',route);route();
const FR={'not':'Connexion aux données impossible. Recharge la page.'};
const put=async(id,d)=>{for(let i=0;!ready&&i<50;i++)await new Promise(r=>setTimeout(r,200));if(!ready)throw Error(FR.not);return col.doc(id).set(d)};
const say=(i,t)=>{$(i).textContent=t};
const saveS=d=>{const n={...S,...d,kind:'s'};if(d.kcal&&d.kcal!=S.kcal||d.cutStart||d.cutEnd)n.kcalDate=today();return put('settings',n)};
let wEd=0,cEd=0;const stamp=()=>{if(!wEd)$('wd').value=today();if(!cEd)$('cd').value=today()};stamp();
$('wd').onchange=()=>wEd=1;$('cd').onchange=()=>cEd=1;document.addEventListener('visibilitychange',()=>{if(!document.hidden){stamp();if(ready){render();seance()}}else save()});
$('fw').onsubmit=async e=>{e.preventDefault();stamp();const k=num('kg'),d=$('wd').value;if(!k||k<40||k>160)return say('wm','Entre un poids entre 40 et 160 kg.');if(!d||d>today())return say('wm','La date ne peut pas être dans le futur.');
  try{say('wm','Enregistrement…');await put('w-'+d,{kind:'w',date:d,kg:k});say('wm',n1(k)+' kg enregistrés pour le '+fd(d).replace(/\.$/,'')+'.'+(col.attente()?' '+HL:''));$('kg').value='';wEd=0;stamp()}catch(x){say('wm','Pas enregistré. '+(x.message||''))}};
const shrink=async f=>{const u=URL.createObjectURL(f);try{const i=new Image;i.src=u;await i.decode();const s=Math.min(1,1400/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=i.naturalWidth*s;c.height=i.naturalHeight*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);for(const q of[.85,.7,.5,.3]){const b=await new Promise((r,j)=>c.toBlob(b=>b?r(b):j(Error('Photo illisible.')),'image/jpeg',q));if(b.size<9e5)return b}throw 0}catch{throw Error('Photo illisible : essaie en JPEG ou une capture d\'écran.')}finally{URL.revokeObjectURL(u)}};
$('fc').onsubmit=async e=>{e.preventDefault();stamp();const d=$('cd').value,o=C.find(c=>c.date==d)||{},n={kind:'c',date:d},up=[];if(!d||d>today())return say('cm','La date ne peut pas être dans le futur.');
  for(const[i,a,b]of[['waist',50,160],['neck',25,60],['arm',20,60]]){const v=num(i);if(v!=null&&(v<a||v>b))return say('cm','Vérifie tes mesures : une valeur semble fausse.');if(v??o[i])n[i]=v??o[i]}
  if(!n.waist&&!$('pf').files[0]&&!$('pp').files[0]&&!o.date)return say('cm','Ajoute au moins une photo ou ton tour de taille.');
  $('cb').disabled=true;try{if(!ready)throw Error(FR.not);say('cm','Enregistrement…');for(const i of['pf','pp']){const f=$(i).files[0];if(f){if(!assets)throw Error('L\'envoi de photos n\'est pas disponible ici.');n[i]=(await assets.upload(await shrink(f))).id;up.push(n[i])}else if(o[i])n[i]=o[i]}
    await put('c-'+d,n);for(const i of['pf','pp'])if(o[i]&&o[i]!=n[i])assets?.delete(o[i]).catch(()=>{});$('fc').reset();cEd=0;stamp();say('cm','Bilan du '+fd(d)+' enregistré.'+(col.attente()?' '+HL:''))}catch(x){for(const i of up)assets.delete(i).catch(()=>{});say('cm','Pas enregistré. '+(x.message||''))}$('cb').disabled=false};
$('fs').oninput=()=>sDirty=true;
$('fs').onsubmit=async e=>{e.preventDefault();const k=num('skcal'),h=num('sh'),b=num('sbf'),g=num('sgoal'),d=$('sdate').value;
  if(!(k>=2000&&k<=5000))return say('sm','Calories : entre 2 000 et 5 000.');if(!(h>=140&&h<=220))return say('sm','Vérifie ta taille.');if(!(b>=5&&b<=45))return say('sm','Vérifie ton % de gras de départ.');if(!(g>=8&&g<=25))return say('sm','% visé : entre 8 et 25. Plus bas, ce n\'est pas tenable.');if(!d||d<=today())return say('sm','Choisis une date à venir.');
  try{await saveS({kcal:Math.round(k),height:h,bf:b,goal:g,date:d});sDirty=false;say('sm','Réglages enregistrés.')}catch(x){say('sm','Pas enregistré. '+(x.message||''))}};
$('act').onclick=async()=>{const b=$('act');if(!V?.set)return;b.disabled=true;try{await saveS(V.set)}catch(x){$('vw').textContent='Pas enregistré. '+(x.message||'')}b.disabled=false};
$('hist').onclick=async e=>{const b=e.target.closest('[data-del]');if(!b)return;if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer ?';setTimeout(()=>{delete b.dataset.ok;b.textContent='Supprimer'},4000);return}
  const id=b.dataset.del,c=C.find(c=>'c-'+c.date==id);b.disabled=true;try{if(cur&&id=='t-'+cur.date+'-'+cur.day)painted=0,cur=null;await col.doc(id).delete();if(c)for(const i of['pf','pp'])if(c[i])assets?.delete(c[i]).catch(()=>{})}catch{b.disabled=false;b.textContent='Échec, réessaie'}};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.m;menu()}};
$('sa').onchange=$('sb').onchange=e=>{e.target.dataset.t=1;photos()};$('view').onchange=photos;
const ro=new ResizeObserver(draw);ro.observe($('ch'));menu();photos();
const apply=a=>{const by=(x,y)=>x.date<y.date?-1:1;
      W=a.filter(x=>x.kind=='w'&&+x.kg&&x.date).map(x=>({...x,kg:+x.kg})).sort(by);C=a.filter(x=>x.kind=='c'&&x.date).sort(by);T=a.filter(x=>x.kind=='t'&&x.date&&x.ex).sort(by);PG=a.find(x=>x.kind=='p')||{kind:'p',gym:1,days:{push:[],pull:[],legs:[]}};S={...DEF,...a.find(x=>x.kind=='s')};MENU=a.find(x=>x.kind=='m')||{prise:[],seche:[]};let nk;C=C.map(c=>(nk=c.neck||nk,nk?{...c,neck:nk}:c));};
// ---- compte et stockage (depot.js) ----
col=depot;assets=depot.photos;
const compte=()=>{const n=depot.attente();$('cpt').textContent='Connecté : '+(depot.email()||'')+'. '+(n?'Des données attendent le réseau pour être envoyées.':depot.vu()?'Tout est sauvegardé.':'');$('imp').hidden=!depot.vu()||depot.a('prog')};
const montrer=()=>{ready=depot.pret();if(!ready)return;apply(depot.docs());render();flush();seance();compte()};
depot.ecoute.docs=montrer;
depot.ecoute.etat=()=>{compte();if(!depot.attente())for(const i of['sv','wm','cm'])if($(i).textContent.includes(HL))say(i,i=='sv'?'Enregistré.':$(i).textContent.replace(' '+HL,''))};
depot.ecoute.sortie=()=>{ready=false;mem=LS.get();cur=null;sday=null;painted=0;sDirty=false;for(const k in vues){URL.revokeObjectURL(vues[k]);delete vues[k]}for(const i of['sv','wm','cm','sm'])say(i,'');if(depot.email())say('lt','Ta connexion a expiré. Reconnecte-toi, rien n\'est perdu.');else{say('lt','Une seule fois par téléphone.');location.hash=''}route()};
const ERR=x=>/^(INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL)/.test(x.code)?'E-mail ou mot de passe incorrect.':/^TOO_MANY/.test(x.code)?'Trop d\'essais. Réessaie dans quelques minutes.':x.code?'Connexion refusée ('+x.code+').':'Pas de réseau. Réessaie quand tu en as.';
$('fl').onsubmit=async e=>{e.preventDefault();if(!depot.regle)return say('lm','L\'appli n\'est pas encore reliée à Firebase (config.js).');$('lb').disabled=true;say('lm','Connexion…');try{await depot.connexion($('le').value.trim(),$('lp').value);$('lp').value='';say('lm','');route();montrer()}catch(x){say('lm',ERR(x))}$('lb').disabled=false};
$('lo').onclick=async()=>{const m=$('le').value.trim();if(!m)return say('lm','Écris d\'abord ton e-mail.');try{await depot.oubli(m);say('lm','Si ce compte existe, un e-mail vient de partir pour changer le mot de passe.')}catch(x){say('lm',ERR(x))}};
$('out').onclick=e=>{const b=e.target;if(!b.dataset.ok){b.dataset.ok=1;b.textContent=depot.attente()?'Des données non envoyées seront perdues. Confirmer ?':'Confirmer ?';setTimeout(()=>{delete b.dataset.ok;b.textContent='Se déconnecter'},4000);return}clearTimeout(tmr);cur=null;depot.deconnexion()};
$('impf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const n=await depot.importer(JSON.parse(await f.text()));say('wm',n+' éléments importés.')}catch{say('wm','Ce fichier n\'est pas lisible.')}e.target.value=''};
route();montrer();depot.sync();
navigator.serviceWorker?.register('sw.js').catch(()=>{});
}
