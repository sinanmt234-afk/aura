import './style.css'
const $=s=>document.querySelector(s),enc=encodeURIComponent,j=u=>fetch(u).then(r=>r.json());
const D={quality:'high',blur:24,accent:'#8b5cf6',lyrics:true,thumbSide:'left',lsize:28,autoplay:true,cross:3,region:'',eq:false,bands:[0,0,0,0,0],server:'ws://localhost:8080'};
const S={...D,...JSON.parse(localStorage.aura||'{}')},save=()=>localStorage.aura=JSON.stringify(S);
let queue=[],idx=-1,cur=[],likes=JSON.parse(localStorage.likes||'[]'),lyr=[],ws,room=null,remote=false;
let au,ctx,eqNodes=[],xfading=false;const FREQ=[60,230,910,3600,14000];
function mk(){const a=new Audio();a.crossOrigin='anonymous';
 a.onplay=()=>{if(a===au){$('#pp').textContent='⏸';send({playing:true,time:a.currentTime})}};
 a.onpause=()=>{if(a===au&&!xfading){$('#pp').textContent='▶';send({playing:false,time:a.currentTime})}};
 a.onended=()=>{if(a===au&&!xfading&&S.autoplay)step(1)};a.ontimeupdate=()=>{if(a===au)tick()};return a}
au=mk();
function fade(a,to,s,done){const from=a.volume,t0=Date.now(),i=setInterval(()=>{const p=Math.min(1,(Date.now()-t0)/(s*1000));a.volume=from+(to-from)*p;if(p>=1){clearInterval(i);done?.()}},100)}
function route(a){if(!S.eq||a._r)return;try{ctx??=new AudioContext();if(!eqNodes.length){eqNodes=FREQ.map((f,i)=>{const n=ctx.createBiquadFilter();n.type=i==0?'lowshelf':i==4?'highshelf':'peaking';n.frequency.value=f;n.gain.value=S.bands[i];return n});
 for(let i=0;i<4;i++)eqNodes[i].connect(eqNodes[i+1]);eqNodes[4].connect(ctx.destination)}ctx.resume();ctx.createMediaElementSource(a).connect(eqNodes[0]);a._r=1}catch(e){}}
const applyEQ=()=>eqNodes.forEach((n,i)=>n.gain.value=S.eq?S.bands[i]:0);

// ---- Provider (swap/add Spotify, YT Music etc. here: trending, search, url) ----
const AU='https://api.audius.co/v1',APP='aura';
const map=d=>d.map(t=>({id:t.id,title:t.title,artist:t.user.name,art:t.artwork?.['480x480']||''}));
const P={trending:async()=>map((await j(`${AU}/tracks/trending?app_name=${APP}&limit=30`)).data),
 search:async q=>map((await j(`${AU}/tracks/search?query=${enc(q)}&app_name=${APP}&limit=30`)).data),
 url:(t,quality)=>`${AU}/tracks/${t.id}/stream?app_name=${APP}`};

// ---- Player ----
function play(list,i){queue=list;idx=i;load()}
async function load(fromRemote){const t=queue[idx];if(!t)return;const old=au;au=mk();if(S.cross>0&&!old.paused&&!fromRemote){xfading=true;fade(old,0,S.cross,()=>{old.pause();xfading=false});au.volume=0;fade(au,1,S.cross)}else old.pause();route(au);au.src=await srcFor(t);au.play().catch(()=>{});
 for(const k of['art','aart'])$('#'+k).src=t.art;$('#ti').textContent=$('#ati').textContent=t.title;$('#ar').textContent=$('#aar').textContent=t.artist;
 $('#abg').style.backgroundImage=`url(${t.art})`;heart();getLyrics(t);
 if('mediaSession'in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,artwork:[{src:t.art}]});
 if(!fromRemote)send({track:t,time:0,playing:true})}
const step=d=>{if(queue.length){idx=(idx+d+queue.length)%queue.length;load()}};
$('#pp').onclick=()=>au.paused?au.play():au.pause();$('#pv').onclick=()=>step(-1);$('#nx').onclick=()=>step(1);
$('#sk').oninput=e=>{if(au.duration){au.currentTime=e.target.value/1000*au.duration;send({time:au.currentTime})}};
function tick(){if(S.cross>0&&!xfading&&S.autoplay&&queue.length>1&&au.duration&&au.duration-au.currentTime<=S.cross)step(1);if(au.duration)$('#sk').value=au.currentTime/au.duration*1000;let a=-1;lyr.forEach((l,i)=>{if(l.t>=0&&l.t<=au.currentTime)a=i});
 const ps=[...$('#lyr').children];ps.forEach((p,i)=>p.classList.toggle('on',i===a));if(a>=0&&!$('#amb').classList.contains('hidden'))ps[a].scrollIntoView({block:'center'})};
if('mediaSession'in navigator){navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}

// ---- Lyrics (LRCLIB, synced) ----
async function getLyrics(t){lyr=[];$('#lyr').innerHTML='';
 try{const r=await j(`https://lrclib.net/api/get?artist_name=${enc(t.artist)}&track_name=${enc(t.title)}`);
  lyr=(r.syncedLyrics||'').split('\n').map(l=>{const m=l.match(/^\[(\d+):([\d.]+)\](.*)/);return m&&{t:+m[1]*60+ +m[2],x:m[3].trim()}}).filter(Boolean);
  if(!lyr.length&&r.plainLyrics)lyr=r.plainLyrics.split('\n').map(x=>({t:-1,x}))}catch{}
 $('#lyr').innerHTML=lyr.length?lyr.map(l=>`<p>${l.x||'♪'}</p>`).join(''):'<p class="on">No lyrics found for this track</p>'}

// ---- Family room (anyone, anywhere, same music) ----
function join(code){leave();room=code;ws=new WebSocket(S.server);ws.onopen=()=>ws.send(JSON.stringify({type:'join',room}));
 ws.onmessage=e=>{const m=JSON.parse(e.data);remote=true;
  if(m.track&&queue[idx]?.id!==m.track.id){queue=[m.track];idx=0;load(true)}
  if(m.time!=null&&Math.abs(au.currentTime-m.time)>2)au.currentTime=m.time;
  if(m.playing===true)au.play().catch(()=>{});if(m.playing===false)au.pause();setTimeout(()=>remote=false,400)};
 ws.onclose=()=>{if(room===code)$('#fs')&&($('#fs').textContent='Disconnected. Check the server address in Settings.')}}
function leave(){room=null;ws?.close();ws=null}
function send(o){if(ws?.readyState===1&&!remote)ws.send(JSON.stringify({type:'state',...o}))}

// ---- Offline, playlists, toast ----
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('aura',1);r.onupgradeneeded=()=>r.result.createObjectStore('dl');r.onsuccess=()=>ok(r.result);r.onerror=no});
const idbGet=async k=>{const d=await idb();return new Promise(r=>{const q=d.transaction('dl').objectStore('dl').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()})};
const idbSet=async(k,v)=>{const d=await idb();return new Promise(r=>{const q=d.transaction('dl','readwrite');v===null?q.objectStore('dl').delete(k):q.objectStore('dl').put(v,k);q.oncomplete=r})};
const dls=()=>JSON.parse(localStorage.dls||'[]'),pls=()=>JSON.parse(localStorage.pls||'{}'),savePls=p=>localStorage.pls=JSON.stringify(p);
async function srcFor(t){try{const b=await idbGet(t.id);if(b)return URL.createObjectURL(b)}catch{}return P.url(t,S.quality)}
async function download(t){if(!t)return;toast('Downloading…');try{const r=await fetch(P.url(t,S.quality));await idbSet(t.id,await r.blob());localStorage.dls=JSON.stringify([...dls().filter(x=>x.id!==t.id),t]);toast('Saved for offline listening')}catch{toast('Download failed. Check your connection.')}}
function addPl(){const t=queue[idx];if(!t)return;const p=pls(),n=prompt('Add to which playlist? Existing: '+(Object.keys(p).join(', ')||'none')+'. Type a name (new names create a playlist).');if(!n)return;(p[n]??=[]).some(x=>x.id===t.id)||p[n].push(t);savePls(p);toast('Added to '+n)}
const heart=()=>{const h=queue[idx]&&likes.some(l=>l.id===queue[idx].id)?'♥':'♡';$('#lk').textContent=$('#lk2').textContent=h};
function toggleLike(){const t=queue[idx];if(!t)return;likes=likes.some(l=>l.id===t.id)?likes.filter(l=>l.id!==t.id):[...likes,t];localStorage.likes=JSON.stringify(likes);heart()}
for(const[a,f]of[['lk',toggleLike],['pl',addPl],['dl',()=>download(queue[idx])]])for(const id of[a,a+'2'])$('#'+id).onclick=f;
const tel=Object.assign(document.createElement('div'),{id:'toast',className:'glass'});document.body.append(tel);
const toast=m=>{tel.textContent=m;tel.style.opacity=1;clearTimeout(toast.t);toast.t=setTimeout(()=>tel.style.opacity=0,2200)};
const COUNTRIES=[['IN','India','bollywood'],['US','United States',''],['GB','United Kingdom','uk'],['CA','Canada',''],['AU','Australia',''],['BR','Brazil','brasil'],['MX','Mexico','latin'],['ES','Spain','latin'],['FR','France','french'],['DE','Germany','german'],['JP','Japan','j-pop'],['KR','South Korea','k-pop'],['NG','Nigeria','afrobeats'],['ZA','South Africa','amapiano'],['AE','UAE','arabic'],['ID','Indonesia','indonesia'],['XX','Other','']];
const PRE={Flat:[0,0,0,0,0],'Bass boost':[8,5,0,0,0],Treble:[0,0,0,5,8],Vocal:[-2,0,4,3,0],Rock:[5,2,-2,3,5],Electronic:[6,3,0,2,5]};
function regionPicker(){const d=document.createElement('div'),g=(navigator.language.split('-')[1]||'').toUpperCase();d.id='reg';d.className='glass';
 d.innerHTML=`<h2>Where are you listening from?</h2><p>We use this to show music that's popular near you. You can change it in Settings.</p><select id="rs2">${COUNTRIES.map(c=>`<option value="${c[0]}" ${c[0]===g?'selected':''}>${c[1]}</option>`).join('')}</select><button id="rg" style="border-radius:16px;padding:0 24px">Continue</button>`;
 document.body.append(d);$('#rg').onclick=()=>{S.region=$('#rs2').value;save();d.remove();V.home()};$('#rs2').focus()}
// ---- Views ----
const grid=(l,el=$('#res'))=>{cur=l;el.innerHTML=l.length?l.map((t,i)=>`<button class="card" data-i="${i}"><img src="${t.art}" alt=""><b>${t.title}</b><span>${t.artist}</span></button>`).join(''):'<p>Nothing here yet.</p>';
 el.querySelectorAll('.card').forEach(b=>b.onclick=()=>play(l,+b.dataset.i))};
const F=[['quality','Streaming quality','sel',['low (data saver)','normal','high','lossless']],['autoplay','Autoplay next track','chk'],['cross','Crossfade (seconds, 0 = off)','range',[0,12]],['lyrics','Show lyrics in ambient mode','chk'],['lsize','Lyrics size','range',[16,48]],['thumbSide','Ambient thumbnail side','sel',['left','right']],['blur','Liquid glass blur','range',[0,60]],['accent','Accent colour','color'],['server','Family room server','text']];
const V={
 async home(){const c=COUNTRIES.find(x=>x[0]===S.region);view.innerHTML='<h1 class="t">Trending now</h1><div id="res" class="grid"></div>'+(c?.[2]?`<h1 class="t" style="margin-top:28px">Popular in ${c[1]}</h1><div id="res2" class="grid"></div>`:'');
  try{grid(await P.trending());if(c?.[2])grid(await P.search(c[2]),$('#res2'))}catch{$('#res').innerHTML='<p>Could not load music. Offline? Open Library, then Downloads.</p>'}},
 search(){view.innerHTML='<h1 class="t">Search</h1><input id="q" placeholder="Songs or artists, then press Enter"><br><br><div id="res" class="grid"></div>';$('#q').onkeydown=async e=>{if(e.key==='Enter')grid(await P.search(e.target.value))}},
 library(sub='liked'){const p=pls();view.innerHTML=`<h1 class="t">Library</h1><div class="tabs">${[['liked','Liked'],['dl','Downloads'],...Object.keys(p).map(k=>['p:'+k,k])].map(([k,n])=>`<button class="${k===sub?'on':''}" data-t="${k}">${n}</button>`).join('')}<button id="np">＋ New playlist</button></div><div id="res" class="grid"></div>`;
  view.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>V.library(b.dataset.t));$('#np').onclick=()=>{const n=prompt('Playlist name');if(n){const q=pls();q[n]??=[];savePls(q);V.library('p:'+n)}};
  grid(sub==='liked'?likes:sub==='dl'?dls():p[sub.slice(2)]||[]);
  if(sub!=='liked')view.insertAdjacentHTML('beforeend',`<br><button id="del" style="border-radius:16px;padding:0 18px">${sub==='dl'?'Remove all downloads':'Delete playlist'}</button>`),$('#del').onclick=async()=>{if(sub==='dl'){for(const t of dls())await idbSet(t.id,null);localStorage.dls='[]'}else{const q=pls();delete q[sub.slice(2)];savePls(q)}V.library()}},
 eq(){view.innerHTML=`<h1 class="t">Equalizer</h1><label class="row glass"><span>Enable equalizer</span><input type="checkbox" id="eo" ${S.eq?'checked':''}></label><label class="row glass"><span>Preset</span><select id="ep"><option value="">Custom</option>${Object.keys(PRE).map(k=>`<option>${k}</option>`).join('')}</select></label><div class="row glass" style="justify-content:space-around">${FREQ.map((f,i)=>`<label style="text-align:center">${f>=1000?f/1000+'k':f}<br><input type="range" class="eb" data-i="${i}" min="-12" max="12" value="${S.bands[i]}" style="writing-mode:vertical-lr;direction:rtl;height:150px;width:40px"></label>`).join('')}</div>`;
  $('#eo').onchange=e=>{S.eq=e.target.checked;save();route(au);applyEQ()};$('#ep').onchange=e=>{if(PRE[e.target.value]){S.bands=[...PRE[e.target.value]];save();applyEQ();V.eq();$('#ep').value=e.target.value}};
  view.querySelectorAll('.eb').forEach(s=>s.oninput=()=>{S.bands[+s.dataset.i]=+s.value;save();applyEQ()})},
 family(){view.innerHTML=`<h1 class="t">Family room</h1><div class="row glass"><span id="fs">${room?'In room '+room:'Listen together, from anywhere.'}</span></div>
  <div class="row glass"><button id="mk">Create room</button><input id="rc" placeholder="Room code"><button id="jn">Join</button></div>${room?'<div class="row glass"><button id="lv">Leave room</button></div>':''}`;
  $('#mk').onclick=()=>{join(Math.random().toString(36).slice(2,6).toUpperCase());V.family()};$('#jn').onclick=()=>$('#rc').value&&(join($('#rc').value.trim().toUpperCase()),V.family());if(room)$('#lv').onclick=()=>{leave();V.family()}},
 settings(){view.innerHTML='<h1 class="t">Settings</h1>'+F.map(([k,n,t,o])=>`<label class="row glass"><span>${n}</span>${t==='sel'?`<select data-k="${k}">${o.map(v=>`<option ${S[k]===v.split(' ')[0]?'selected':''} value="${v.split(' ')[0]}">${v}</option>`).join('')}</select>`:t==='chk'?`<input type="checkbox" data-k="${k}" ${S[k]?'checked':''}>`:t==='range'?`<input type="range" data-k="${k}" min="${o[0]}" max="${o[1]}" value="${S[k]}">`:`<input type="${t}" data-k="${k}" value="${S[k]}">`}</label>`).join('')+`<label class="row glass"><span>Region</span><select data-k="region">${COUNTRIES.map(c=>`<option value="${c[0]}" ${S.region===c[0]?'selected':''}>${c[1]}</option>`).join('')}</select></label>`+'<label class="row glass"><span>Clear liked songs</span><button id="cl">Clear</button></label><button id="rs" style="border-radius:16px;padding:0 18px">Reset settings</button>';
  view.querySelectorAll('[data-k]').forEach(e=>e.onchange=e.oninput=()=>{S[e.dataset.k]=e.type==='checkbox'?e.checked:e.type==='range'?+e.value:e.value;save();apply()});
  $('#cl').onclick=()=>{likes=[];localStorage.likes='[]'};$('#rs').onclick=()=>{Object.assign(S,D);save();apply();V.settings()}}};
function apply(){const r=document.documentElement.style;r.setProperty('--accent',S.accent);r.setProperty('--blur',S.blur+'px');r.setProperty('--ls',S.lsize+'px');
 $('.stage').classList.toggle('right',S.thumbSide==='right');$('#lyr').classList.toggle('hidden',!S.lyrics)}
const view=$('#view'),names={home:'Home',search:'Search',library:'Library',eq:'Equalizer',family:'Family',settings:'Settings'};
$('#nav').innerHTML='<h1>Aura</h1>'+Object.entries(names).map(([k,n])=>`<button data-v="${k}">${n}</button>`).join('');
$('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('#nav .on')?.classList.remove('on');b.classList.add('on');V[b.dataset.v]()});
$('#am').onclick=()=>{$('#amb').classList.remove('hidden');$('#ax').focus()};$('#ax').onclick=()=>$('#amb').classList.add('hidden');
addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Backspace'&&!e.target.matches('input'))$('#amb').classList.add('hidden')});

// ---- TV: D-pad spatial navigation ----
if(innerWidth>=1800||/TV|Tizen|WebOS|AFT/i.test(navigator.userAgent)||location.search.includes('tv'))document.body.classList.add('tv');
addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d||e.target.matches('input[type=text],input:not([type]),input[type=range],select'))return;
 e.preventDefault();const a=document.activeElement,c=a===document.body?{x:0,y:0}:(r=>({x:r.x+r.width/2,y:r.y+r.height/2}))(a.getBoundingClientRect());let best,bd=1e9;
 document.querySelectorAll('button,input,select').forEach(n=>{if(n===a||!n.offsetParent)return;const r=n.getBoundingClientRect(),x=r.x+r.width/2-c.x,y=r.y+r.height/2-c.y;
  if(x*d[0]+y*d[1]<=0)return;const dist=(d[0]?Math.abs(x)+3*Math.abs(y):Math.abs(y)+3*Math.abs(x));if(dist<bd){bd=dist;best=n}});best?.focus();best?.scrollIntoView({block:'nearest'})});
apply();$('#nav button').click();if(!S.region)regionPicker();
