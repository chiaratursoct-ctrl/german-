import {parseHtml,mkItem} from './parse.js';
const db=new Dexie('meindeutsch');db.version(1).stores({items:'++id,kind,key,chapter',state:'k',log:'++id,date'});
const app=document.getElementById('app'),nav=document.getElementById('nav');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const lt=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),today=()=>lt(new Date());
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return lt(d)};
const INT=[0,1,3,7,14,30],GEN={der:'maschile',die:'femminile',das:'neutro'},PR=['ich','du','er/sie/es','wir','ihr','sie/Sie'];
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
const say=t=>{try{const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}};
const IRR=Object.fromEntries(Object.entries({sein:'bin bist ist sind seid sind',haben:'habe hast hat haben habt haben',werden:'werde wirst wird werden werdet werden',können:'kann kannst kann können könnt können',müssen:'muss musst muss müssen müsst müssen',wollen:'will willst will wollen wollt wollen',möchten:'möchte möchtest möchte möchten möchtet möchten',essen:'esse isst isst essen esst essen',sehen:'sehe siehst sieht sehen seht sehen',lesen:'lese liest liest lesen lest lesen',sprechen:'spreche sprichst spricht sprechen sprecht sprechen',nehmen:'nehme nimmst nimmt nehmen nehmt nehmen',fahren:'fahre fährst fährt fahren fahrt fahren',treffen:'treffe triffst trifft treffen trefft treffen',geben:'gebe gibst gibt geben gebt geben',wissen:'weiß weißt weiß wissen wisst wissen'}).map(([k,v])=>[k,v.split(' ')]));
function conj(v){if(IRR[v])return{f:IRR[v],note:'Forma irregolare da tabella interna — non dal tuo documento.'};
 if(/^(auf|aus|an|ein|ab|mit|zu|vor|zurück|weg)/.test(v)||!/(en|ern|eln)$/.test(v))return null;
 let f;if(/eln$/.test(v)){const s=v.slice(0,-1);f=[s.slice(0,-2)+'le',s+'st',s+'t',v,s+'t',v]}
 else{const s=v.slice(0,-2),e=/[td]$|[^aeiouäöüyhlrmn][mn]$/.test(s)?'e':'',du=/[sßxz]$/.test(s)?s+'t':s+e+'st';f=[s+'e',du,s+e+'t',v,s+e+'t',v]}
 return{f,note:'Verbo regolare: radice + -e, -st, -t, -en, -t, -en (regola generale — non dal tuo documento).'}}
const nz=s=>s.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,''),fold=s=>s.replace(/[äöüßÄÖÜ]/g,c=>({ä:'ae',ö:'oe',ü:'ue',ß:'ss',Ä:'Ae',Ö:'Oe',Ü:'Ue'}[c]));
const check=(ex,v)=>{const N=ex.sent?x=>nz(x).replace(/[,;:]/g,'').replace(/\s+/g,' '):nz;v=N(v);return ex.accepted.some(a=>{a=N(a);const l=x=>ex.cs?x:x.toLowerCase();return l(v)===l(a)||l(fold(v))===l(fold(a))})};
async function record(it,fam,res){const k=it.id+fam;const s=(await db.state.get(k))||{k,itemId:it.id,box:1,first:0,second:0,wrong:0,lapses:0,level:0,streak:0};
 if(res===1){s.first++;s.box=Math.min(5,s.box+1);if(++s.streak>=2){s.level=Math.min(2,s.level+1);s.streak=0}s.due=addDays(INT[s.box])}
 else if(res===2){s.second++;s.streak=0;s.due=addDays(1)}
 else{s.wrong++;s.lapses++;s.box=1;s.streak=0;s.level=Math.max(0,s.level-1);s.due=today()}
 s.last=today();await db.state.put(s);await db.log.add({date:today(),itemId:it.id,fam,res})}
function mk(it,st,pool,force){const lv=force==='mc'?0:force==='type'?1:st?.level||0,word=it.de.replace(/^(der|die|das) /,'');
 const b={it,fam:'',accepted:[it.de,...it.alt],answer:it.de,img:it.img,cs:it.kind==='noun',say:it.de,
  expl:it.kind==='noun'?`${it.de} è ${GEN[it.article]}${it.plural?'; plurale: '+it.plural:''}.`:it.ex?`Esempio: ${it.ex.de} — ${it.ex.it}`:''};
 if(it.kind==='noun'&&lv===0&&Math.random()<.5)return{...b,type:'mc',label:"Scegli l'articolo",prompt:`___ ${word}`,sub:it.it,choices:['der','die','das'],accepted:[it.article],answer:it.article,hint:`Capitolo: ${it.chapter}`,cs:true};
 const ds=shuffle(pool.filter(p=>p.id!==it.id&&p.kind===it.kind&&p.de!==it.de)).slice(0,3);
 if(lv===0&&ds.length>=2)return{...b,type:'mc',label:'Come si dice in tedesco?',prompt:it.it,choices:shuffle([it.de,...ds.map(d=>d.de)]),hint:it.kind==='noun'?`Genere: ${GEN[it.article]}`:`Inizia con «${it.de.slice(0,2)}…»`};
 return{...b,type:'type',label:'Scrivi in tedesco',prompt:it.it,hint:`Inizia con «${it.de[0]}» · ${it.de.length} caratteri`}}
function mkConj(it){const c=conj(it.de);if(!c)return null;const p=Math.floor(Math.random()*6),a=c.f[p];
 return{it,fam:'c',type:'type',label:'Coniuga al presente',prompt:`${p===2?['er','sie','es'][Math.floor(Math.random()*3)]:p===5?'sie':PR[p]} ____`,sub:`${it.de} — ${it.it}`,accepted:[a],answer:a,cs:false,say:`${PR[p].split('/')[0]} ${a}`,hint:`Inizia con «${a[0]}» · ${a.length} caratteri`,expl:c.note,badge:'non dal tuo documento'}}
const pri=(s,t)=>Math.max(0,(new Date(t)-new Date(s.due))/864e5)+3*s.lapses;
const FAM={blank:'b',conj:'c',sent:'s'};
const sentOf=i=>{let s=null;if(i.kind==='phrase'&&/[.?!]$/.test(i.de))s={de:i.de,it:i.it};else if(i.ex){const m=i.ex.de.match(/^(.*?)\s*\((.*)\)\s*$/);s=m?{de:m[1],it:m[2]}:{de:i.ex.de,it:i.ex.it}}return s&&s.de.split(' ').length>=3?s:null};
function mkBlank(it){const s=sentOf(it);if(!s)return null;const ws=s.de.split(' '),c=ws.map((w,i)=>[w.replace(/[.,?!;:]/g,''),i]).filter(([w])=>w.length>=3&&!/\d/.test(w));if(!c.length)return null;
 const [w,i]=(c.filter(x=>x[1]>0).length?shuffle(c.filter(x=>x[1]>0)):shuffle(c))[0];ws[i]=ws[i].replace(w,'____');
 return{it,fam:'b',type:'type',label:'Completa la frase',prompt:ws.join(' '),sub:s.it,accepted:[w],answer:w,cs:i>0&&/^[A-ZÄÖÜ]/.test(w),say:s.de,hint:`Inizia con «${w[0]}» · ${w.length} lettere`,expl:`${s.de} — ${s.it}`}}
function mkSent(it){const s=sentOf(it);if(!s)return null;const alts=[s.de,...(it.kind==='phrase'?it.alt:[])],ws=s.de.replace(/[.?!]$/,'').split(' ');
 const acc=alts.flatMap(a=>[a,a.charAt(0).toLowerCase()+a.slice(1)]);
 return{it,fam:'s',type:'type',sent:true,label:'Traduci la frase in tedesco',prompt:s.it,accepted:acc,answer:s.de,cs:true,say:s.de,hint:`Inizia con «${ws[0]}» · ${ws.length} parole`,expl:'Questa è la traduzione salvata nel tuo documento.'}}
async function build(o={}){const items=await db.items.toArray(),sts=Object.fromEntries((await db.state.toArray()).map(s=>[s.k,s]));
 const et=o.etype||'all',fam=FAM[et]||'',t=today(),n=o.n||30,S=i=>sts[i.id+fam],ext=o.chapter||et!=='all';
 const pool=items.filter(i=>(!o.chapter||i.chapter===o.chapter)&&(!o.kind||i.kind===o.kind));
 const elig=et==='blank'||et==='sent'?pool.filter(sentOf):et==='conj'?pool.filter(i=>i.kind==='verb'&&conj(i.de)):pool;
 const due=elig.filter(i=>S(i)&&(o.errors?S(i).lapses>0:S(i).due<=t)).sort((a,b)=>pri(S(b),t)-pri(S(a),t));
 const fresh=o.errors?[]:shuffle(elig.filter(i=>!S(i))).slice(0,ext?n:10);
 let sel=[...due.slice(0,n-Math.min(fresh.length,10)),...fresh].slice(0,n);
 if(ext&&!o.errors&&sel.length<n)sel=[...sel,...shuffle(elig.filter(i=>!sel.includes(i))).slice(0,n-sel.length)];
 const ex=[];for(const i of sel){
  if(et==='blank'){const b=mkBlank(i);b&&ex.push(b);continue}
  if(et==='conj'){const c=mkConj(i);c&&ex.push(c);continue}
  if(et==='sent'){const b=mkSent(i);b&&ex.push(b);continue}
  if(et==='all'&&sentOf(i)){const r=Math.random(),b=r<.15?mkBlank(i):r<.27?mkSent(i):null;if(b){ex.push(b);continue}}
  ex.push(mk(i,sts[i.id],items,et==='all'?'':et));
  if(et==='all'&&i.kind==='verb'&&Math.random()<.6){const c=mkConj(i);if(c)ex.push(c)}}
 return shuffle(ex)}
function runner(list,title){let sc=[0,0,0];const show=i=>{
 if(i>=list.length)return app.innerHTML=`<h1>Sessione conclusa</h1><div class=card>Al primo tentativo: <b>${sc[1]}</b><br>Al secondo tentativo (da ripassare): <b>${sc[2]}</b><br>Da rivedere: <b>${sc[0]}</b></div><button class="b" id=h>Torna a Oggi</button>`,h.onclick=()=>go('oggi');
 const ex=list[i];let att=1,done=false;
 app.innerHTML=`<div class=top><button class=ghost id=q>Esci</button><span>${i+1} / ${list.length}</span></div><div class=card><div class=it>${esc(ex.label)} ${ex.badge?`<span class=tag>${ex.badge}</span>`:''}</div>${ex.img&&ex.fam===''?`<img class=ph src="${ex.img}">`:''}<div class=de>${esc(ex.prompt)}</div>${ex.sub?`<div class=it>${esc(ex.sub)}</div>`:''}
 ${ex.type==='mc'?ex.choices.map(c=>`<button class=ch data-v="${esc(c)}">${esc(c)}</button>`).join(''):`<input id=a autocapitalize=off autocorrect=off spellcheck=false placeholder="Risposta"><button class=b id=ok>Controlla</button>`}
 <div class=fb id=fb></div><div id=nx></div></div>`;
 q.onclick=()=>go('oggi');
 const finish=async res=>{done=true;sc[res]++;await record(ex.it,ex.fam,res);app.querySelectorAll('button.ch,#ok,#a').forEach(x=>x.disabled=true);
  const ok=res>0;fb.className='fb '+(ok?'ok':'no');
  fb.innerHTML=res===1?'Corretto.':res===2?`Corretto al secondo tentativo: da ripassare. <b>${esc(ex.answer)}</b>`:`La risposta è <b>${esc(ex.answer)}</b>. ${esc(ex.expl)}`;
  nx.innerHTML=`<button class="b alt" id=sp>Ascolta</button><button class=b id=n>Avanti</button>`;sp.onclick=()=>say(ex.say);n.onclick=()=>show(i+1);if(ok)say(ex.say)};
 const handle=(v,btn)=>{if(done||!v)return;if(check(ex,v))return finish(att===1?1:2);
  if(att===1){att=2;fb.className='fb no';fb.textContent='Non ancora. Indizio: '+ex.hint;if(btn)btn.disabled=true;else a.focus()}else finish(0)};
 app.querySelectorAll('button.ch').forEach(b=>b.onclick=()=>handle(b.dataset.v,b));
 if(ex.type==='type'){ok.onclick=()=>handle(a.value);a.onkeydown=e=>{if(e.key==='Enter')handle(a.value)};a.focus()}};show(0)}
async function oggi(){const items=await db.items.toArray(),sts=await db.state.toArray(),t=today(),m=Object.fromEntries(items.map(i=>[i.id,i]));
 const due=sts.filter(s=>s.due<=t).length,fresh=items.filter(i=>!sts.some(s=>s.itemId===i.id)).length,weak=sts.filter(s=>s.lapses>0).sort((a,b)=>b.lapses-a.lapses).slice(0,6);
 app.innerHTML=`<h1>Oggi</h1>`+(items.length?`<div class=card>Da ripassare: <b>${due}</b><br>Nuove voci: <b>${fresh}</b><br><span class=it>Sessione di circa 15 minuti: errori, vocaboli, verbi.</span></div><button class=b id=go_>Inizia la sessione</button>
 <h2>Punti deboli</h2>${weak.length?weak.filter(s=>m[s.itemId]).map(s=>`<div class=card><span class=de style="font-size:20px">${esc(m[s.itemId].de)}</span> <span class=it>${esc(m[s.itemId].it)}</span><br><span class=tag w>${s.lapses} errori</span><span class=tag>${esc(m[s.itemId].chapter)}</span></div>`).join(''):'<div class=it>Ancora nessun errore registrato.</div>'}`
 :`<div class=card>Non ci sono ancora contenuti. Vai su <b>Contenuti</b> e importa il tuo documento Word.</div>`);
 if(items.length)go_.onclick=async()=>{const l=await build({});l.length?runner(l):alert('Niente da ripassare oggi.')}}
async function esercizi(){const items=await db.items.toArray(),chs=[...new Set(items.map(i=>i.chapter))];
 app.innerHTML=`<h1>Esercizi</h1><div class=card><h2>Capitolo</h2><select id=c><option value="">Tutti i capitoli (misto)</option>${chs.map(c=>`<option>${esc(c)}</option>`).join('')}</select><h2>Tipo di esercizio</h2><select id=ty><option value=all>Tutti (adattivo)</option><option value=mc>Risposta multipla</option><option value=blank>Completa la frase</option><option value=type>Traduzione di parole (italiano → tedesco)</option><option value=sent>Traduzione di frasi intere (italiano → tedesco)</option><option value=conj>Coniugazione dei verbi</option></select><h2>Contenuto</h2><select id=k><option value="">Misto</option><option value=noun>Sostantivi</option><option value=verb>Verbi</option><option value=phrase>Frasi</option><option value=word>Parole</option></select></div><button class=b id=s>Inizia</button><button class="b alt" id=e>Ripassa solo gli errori</button>`;
 const go2=errors=>async()=>{const l=await build({chapter:c.value,kind:k.value,etype:ty.value,errors,n:20});l.length?runner(l):alert('Nessun esercizio disponibile con questi filtri.')};s.onclick=go2(false);e.onclick=go2(true)}
async function contenuti(){const items=await db.items.orderBy('id').toArray();
 app.innerHTML=`<h1>Contenuti</h1><button class=b id=imp>Importa documento Word (.docx)</button><input type=file id=f accept=".docx" hidden><button class="b alt" id=add>Aggiungi voce a mano</button><input id=q placeholder="Cerca"><div id=l></div>`;
 const draw=()=>{const t=q.value.toLowerCase(),cur={};l.innerHTML=items.filter(i=>!t||(i.de+i.it).toLowerCase().includes(t)).map(i=>{let h='';if(cur.c!==i.chapter+i.section){cur.c=i.chapter+i.section;h=`<h2>${esc(i.chapter)} › ${esc(i.section)}</h2>`}return h+`<div class=card data-id=${i.id}><span class=de style="font-size:20px">${esc(i.de)}</span><br><span class=it>${esc(i.it)}</span></div>`}).join('')||'<div class=it>Nessuna voce.</div>';
  l.querySelectorAll('.card').forEach(c=>c.onclick=async()=>{const i=items.find(x=>x.id==c.dataset.id),de=prompt('Tedesco (vuoto = elimina)',i.de);if(de===null)return;if(!de.trim()){if(confirm('Eliminare la voce?')){await db.items.delete(i.id);return contenuti()}return}
   const it=prompt('Italiano',i.it);if(it===null)return;await db.items.put({...i,...mkItem(de,it,{}),chapter:i.chapter,section:i.section,order:i.order,img:i.img,id:i.id,flags:[]});contenuti()})};
 q.oninput=draw;draw();imp.onclick=()=>f.click();
 add.onclick=async()=>{const de=prompt('Tedesco (con articolo per i sostantivi)');if(!de)return;const it=prompt('Italiano');if(!it)return;const ch=prompt('Capitolo','Aggiunte manuali');const it2=mkItem(de,it,{chapter:ch||'Aggiunte manuali',section:'Manuale',order:9e6});
  if(await db.items.where('key').equals(it2.key).count()&&!confirm('Esiste già una voce uguale. Aggiungere comunque?'))return;await db.items.add(it2);contenuti()};
 f.onchange=async()=>{const file=f.files[0];if(!file)return;let s=0;app.innerHTML='<h1>Importazione in corso</h1><div class=card id=pg></div>';
  const tick=setInterval(()=>{s++;pg.innerHTML=`Lettura del documento e delle foto: <b>${s} s</b><br><span class=it>Può richiedere fino a un minuto. Tieni lo schermo acceso.</span>`},1000);
  try{const r=await mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()},{convertImage:mammoth.images.imgElement(i=>i.read('base64').then(b=>({src:`data:${i.contentType};base64,${b}`})))});
   clearInterval(tick);const rows=parseHtml(new DOMParser().parseFromString(r.value,'text/html'));
   if(!rows.length)throw new Error('Nessuna voce riconosciuta nel documento.');review(rows)}
  catch(e){clearInterval(tick);app.innerHTML=`<h1>Importazione non riuscita</h1><div class=card>${esc(e.message||e)}</div><button class=b id=bk>Torna ai contenuti</button>`;bk.onclick=()=>go('contenuti')}}}
async function review(rows){const have=new Set((await db.items.toArray()).map(i=>i.key));rows.forEach(r=>{if(have.has(r.key))r.dup='Già presente nell’app'});
 app.innerHTML=`<h1>Revisione</h1><div class=card>${rows.length} voci trovate. Controlla, correggi e deseleziona ciò che non vuoi. Le voci già presenti sono deselezionate: nulla viene sovrascritto.</div><button class=b id=sv>Salva voci selezionate</button><div id=l></div>`;
 let cur='';l.innerHTML=rows.map((r,i)=>{let h='';if(cur!==r.chapter+r.section){cur=r.chapter+r.section;h=`<h2>${esc(r.chapter)} › ${esc(r.section)}</h2>`}
  return h+`<div class=card><div class=row><input type=checkbox data-i=${i} ${r.dup?'':'checked'}><div style="flex:1"><input data-d=${i} value="${esc([r.de,...r.alt].join(' / '))}"><input data-t=${i} value="${esc(r.it)}" style="margin-top:6px"></div>${r.img?`<img src="${r.img}" style="width:56px;height:56px;object-fit:cover;border-radius:10px">`:''}</div>${r.dup?`<span class="tag w">${r.dup}</span>`:''}${r.flags.map(f=>`<span class="tag w">${esc(f)}</span>`).join('')}</div>`}).join('');
 sv.onclick=async()=>{let n=0;const seen=new Set(have);for(const cb of l.querySelectorAll('input[type=checkbox]:checked')){const i=+cb.dataset.i,r=rows[i],de=l.querySelector(`[data-d="${i}"]`).value,it=l.querySelector(`[data-t="${i}"]`).value;
   const x={...mkItem(de,it,{chapter:r.chapter,section:r.section,order:r.order}),img:r.img,ex:r.ex};if(seen.has(x.key))continue;seen.add(x.key);await db.items.add(x);n++}
  alert(`${n} voci salvate.`);go('oggi')}}
async function verbi(){const vs=(await db.items.where('kind').equals('verb').toArray());
 app.innerHTML=`<h1>Verbi</h1>`+(vs.map(v=>{const c=conj(v.de);return`<div class=card><span class=de style="font-size:22px">${esc(v.de)}</span> <span class=it>${esc(v.it)}</span><br>${c?`<table>${PR.map((p,i)=>`<tr><td class=it>${p}</td><td><b>${esc(c.f[i])}</b></td></tr>`).join('')}</table><span class=tag>non dal tuo documento</span><div class=it>${c.note}</div>`:'<span class=it>Verbo separabile o non gestito: nessuna coniugazione generata automaticamente.</span>'}${v.ex?`<div class=it>${esc(v.ex.de)}</div>`:''}</div>`}).join('')||'<div class=card>Nessun verbo importato.</div>')}
async function backup(){app.innerHTML=`<h1>Backup</h1><div class=card>Esporta un file con contenuti, foto e progressi. Salvalo in File o iCloud Drive. Fallo regolarmente.</div><button class=b id=ex>Esporta backup</button><button class="b alt" id=im>Ripristina da backup</button><input type=file id=f accept=".json" hidden>`;
 ex.onclick=async()=>{const d={v:1,at:new Date().toISOString(),items:await db.items.toArray(),state:await db.state.toArray(),log:await db.log.toArray()};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));a.download=`mein-deutsch-${today()}.json`;a.click()};
 im.onclick=()=>f.click();f.onchange=async()=>{const d=JSON.parse(await f.files[0].text());if(!d.items||!confirm(`Il backup contiene ${d.items.length} voci. Sostituire TUTTI i dati attuali?`))return;
  await Promise.all([db.items.clear(),db.state.clear(),db.log.clear()]);await db.items.bulkPut(d.items);await db.state.bulkPut(d.state);await db.log.bulkPut(d.log);alert('Ripristino completato.');go('oggi')}}
const V={oggi,esercizi,contenuti,verbi,backup},T=[['oggi','Oggi'],['esercizi','Esercizi'],['contenuti','Contenuti'],['verbi','Verbi'],['backup','Backup']];
function go(n){nav.innerHTML=T.map(([k,l])=>`<button class="${k===n?'on':''}" data-k=${k}>${l}</button>`).join('');nav.querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.k));V[n]();window.scrollTo(0,0)}
go('oggi');if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');

window.addEventListener('error',e=>{const d=document.createElement('div');d.className='card';d.textContent='Errore: '+e.message;app.prepend(d)});
