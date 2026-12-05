// Family room sync server. Deploy anywhere (Render, Fly, VPS) so family can join from anywhere.
const {WebSocketServer}=require('ws');const rooms={};
new WebSocketServer({port:process.env.PORT||8080}).on('connection',s=>{
 s.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
  if(m.type==='join'){s.room=m.room;const r=rooms[m.room]??={clients:new Set(),st:null};r.clients.add(s);
   if(r.st){const x={...r.st};if(x.playing)x.time+=(Date.now()-x.at)/1000;s.send(JSON.stringify(x))}}
  else if(m.type==='state'&&s.room){const r=rooms[s.room],{type,...x}=m;r.st={...r.st,...x,at:Date.now()};
   r.clients.forEach(c=>c!==s&&c.readyState===1&&c.send(JSON.stringify(x)))}});
 s.on('close',()=>rooms[s.room]?.clients.delete(s))});
