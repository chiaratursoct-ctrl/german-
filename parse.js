const ART=/^(der|die|das)\s+(.+)$/i,TYPO={'sängeren':'Sänger','schausspielerin':'Schauspielerin','assistenter':'Assistent','lehren':'Lehrer','headphone':'Kopfhörer'};
const txt=e=>(e.textContent||'').replace(/\s+/g,' ').trim();
export function mkItem(de,it,ctx={}){
 de=de.replace(/\s+/g,' ').trim();it=it.replace(/\s+/g,' ').trim();const flags=[];
 let plural='';const pm=de.match(/\(Pl\.?\s*([^)]+)\)/i);if(pm){plural=pm[1].trim();de=de.replace(pm[0],'').trim()}
 const parts=de.split(/\s*\/\s*/).filter(Boolean);let main=parts[0]||'';const alt=parts.slice(1);
 const m0=main.match(ART),ws=m0?m0[2].split(' '):[],isN=m0&&!/[.?!]$/.test(main)&&(ws.length===1?(/^[A-ZÄÖÜ]/.test(ws[0])||/^[A-Z]/.test(m0[1])):ws.every(w=>/^[A-ZÄÖÜ]/.test(w)));
 const m=isN?m0:null;let kind,article='';
 if(m){kind='noun';article=m[1].toLowerCase();let w=m[2];const orig=main,w2=w[0].toUpperCase()+w.slice(1);
  if(m[1]!==article||w!==w2){flags.push(`Corretto maiuscole (era «${orig}»): controlla`)}
  main=`${article} ${w2}`}
 else if(/^[A-Za-zÄÖÜäöüß]+(en|ern|eln)$/.test(main)&&/^\w+(are|ere|ire|rre|rsi)\b/i.test(it)){kind='verb';main=main.toLowerCase()}
 else kind=/\s|[?!.]$/.test(main)?'phrase':'word';
 for(const w of main.toLowerCase().split(/[\s,.?!]+/))if(TYPO[w])flags.push(`Possibile errore: «${w}» → «${TYPO[w]}»?`);
 if(/(.)\1\1/i.test(main))flags.push('Tre lettere uguali di fila: controlla');
 return {...ctx,de:main,alt,it,itAlt:it.split(/\s*\/\s*/),kind,article,plural,flags,key:kind==='noun'?main.toLowerCase():kind+'|'+main.toLowerCase()};
}
export function parseHtml(doc){
 const out=[];let chapter='Senza capitolo',section='',order=0;
 for(const el of doc.body.children){const t=el.tagName;
  if(t==='H1'){chapter=txt(el);section=''}else if(/^H[2-6]$/.test(t))section=txt(el);
  else if(t==='TABLE'){const rows=[...el.querySelectorAll('tr')].map(r=>[...r.children]);if(!rows.length)continue;
   const h=rows[0].map(txt);let iDe=h.findIndex(c=>/tedesco|german/i.test(c)),iEx=h.findIndex(c=>/esempio/i.test(c)),iExIt=iEx>=0?h.findIndex(c=>/traduzione/i.test(c)):-1;
   const iIt=h.findIndex((c,i)=>i!==iDe&&i!==iExIt&&/italiano|italian/i.test(c));let body,pairs=null;
   if(iDe>=0&&iIt>=0)body=rows.slice(1);
   else if(/verb/i.test(section)&&h.length===4){body=rows;pairs=[[0,1],[2,3]]}
   else continue;
   for(const r of body){const c=r.map(txt),img=r.map(x=>x.querySelector('img')).find(Boolean)?.src||'';
    for(const [a,b] of pairs||[[iDe,iIt]]){if(!c[a]||!c[b]||(!pairs&&c[a]===h[a]))continue;
     const it=mkItem(c[a],c[b],{chapter,section,order:order++,img:pairs?'':img});
     if(iEx>=0&&c[iEx]&&c[iExIt])it.ex={de:c[iEx],it:c[iExIt]};out.push(it)}}}}
 const seen=new Set();for(const it of out){if(seen.has(it.key))it.dup='Duplicato nel documento';seen.add(it.key)}
 return out}
