// Naponta letölti a Nonstop Kino műsorát és az IMDb-rangsort, majd megírja a site/data.json fájlt.
import fs from 'node:fs';
const MUSOR=process.env.MUSOR_URL||'https://nonstopkino.at/programm/?location=wien';
const IMDB=process.env.IMDB_URL||'https://raw.githubusercontent.com/TiagoAdriaNunes/imdb_top_5000/main/app/data/results_with_crew.csv';
const KI='site/data.json',MIN=50;
function parse(x,today){x=x.replace(/\s+/g,' ');const g=x.search(/ohne Gewähr\.?/);if(g>=0)x=x.slice(g).replace(/^ohne Gewähr\.? ?/,'');
 const re=/(.+?) (?:Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|Heute|Morgen),? ?(\d\d?)\.(\d\d?)\.(?:\d{4})?,? (\d\d?:\d\d)(?: \4)? (.+?) (Wien|Niederösterreich|Oberösterreich|Steiermark|Tirol|Salzburg|Kärnten|Burgenland|Vorarlberg)(?= (?:DF|OV|OmdU|OmeU)\b| )(?: Wien(?= ))?(?: (DF|OV|OmdU|OmeU)\b)?/g;
 const out=[];let m;const ty=+today.slice(0,4),tm=+today.slice(5,7);
 while(m=re.exec(x)){let t=m[1].trim(),d3=false,p;do{p=t;t=t.replace(/^3d /i,()=>(d3=true,'')).replace(/^(Retrospektive|Festival|Open Air|Q&A|Film der Woche|Tipp|(?:[A-ZÄÖÜ][\wäöüß]* ){0,2}[A-ZÄÖÜ][\wäöüß]*s Tipp) /,'')}while(p!==t);
  if(d3&&out.length)out[out.length-1].v+=' 3D';
  const mo=+m[3],yr=ty+(mo<tm-6?1:mo>tm+6?-1:0),k=m[5]==='Stadtkino'&&m[6]==='Wien'?'Stadtkino Wien':m[5];
  out.push({d:`${yr}-${String(mo).padStart(2,'0')}-${m[2].padStart(2,'0')}`,h:m[4].padStart(5,'0'),k,v:m[7]||'',t,s:m[6]})}
 return out.filter(o=>o.s==='Wien').map(({s,...o})=>o)}

async function get(u){if(u.startsWith('file:'))return fs.readFileSync(new URL(u),'utf8');
 for(let i=1;;i++)try{const r=await fetch(u,{headers:{'user-agent':'becsi-topfilmek (napi egy lekeres)','accept-language':'de'},signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('HTTP '+r.status);return await r.text()}catch(e){if(i===3)throw Error(u+': '+e.message);await new Promise(f=>setTimeout(f,i*15000))}}
const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',hellip:'…',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',bdquo:'„',auml:'ä',ouml:'ö',uuml:'ü',Auml:'Ä',Ouml:'Ö',Uuml:'Ü',szlig:'ß',eacute:'é',egrave:'è',agrave:'à',ccedil:'ç'};
const text=h=>h.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|template|svg|head)\b[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&(\w+);/g,(m,n)=>ENT[n]??m);
function csv(s){const o=[];let r=[],c='',q=false;for(let i=0;i<s.length;i++){const x=s[i];if(q){if(x==='"'){if(s[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===','){r.push(c);c=''}else if(x==='\n'){r.push(c);o.push(r);r=[];c=''}else if(x!=='\r')c+=x}if(c||r.length){r.push(c);o.push(r)}return o}

const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Vienna'});
const rows=parse(text(await get(MUSOR)),today).filter(r=>r.d>=today);
if(rows.length<MIN){console.error(`Csak ${rows.length} bécsi vetítést találtam. Valószínűleg megváltozott a műsoroldal, ezért a régi adat marad.`);process.exit(1)}

let top=JSON.parse(fs.readFileSync('toplista.json','utf8')),imdb='2026-12-24';
try{imdb=JSON.parse(fs.readFileSync(KI,'utf8')).imdb||imdb}catch{}
try{const[h,...t]=csv(await get(IMDB)),ix=Object.fromEntries(h.map((n,i)=>[n,i])),by=new Map(top.filter(e=>e.id).map(e=>[e.id,e]));
 if(t.length<500)throw Error('túl rövid lista');
 for(const e of top)e.i=9999;
 for(const r of t){const id=r[ix.tconst],i=+r[ix.rank];let e=by.get(id);if(!e){if(!(i<=500))continue;e={t:r[ix.primaryTitle],y:+r[ix.startYear],m:+r[ix.runtimeMinutes]||0,d:(r[ix.directors]||'').split(', ')[0],id,a:[]};top.push(e)}e.i=i;e.r=+r[ix.averageRating]}
 imdb=today;fs.writeFileSync('toplista.json',JSON.stringify(top,null,0).replace(/\},\{/g,'},\n{'))}
catch(e){console.warn('Az IMDb-lista nem frissült, a korábbi marad: '+e.message)}
fs.writeFileSync(KI,JSON.stringify({got:today,imdb,rows,top:top.filter(e=>e.i<=500||e.q)}));
console.log(`${rows.length} vetítés, ${new Set(rows.map(r=>r.k)).size} mozi, ${rows[0].d} és ${rows.map(r=>r.d).sort().at(-1)} között.`);
