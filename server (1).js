const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const MAX=10,players=new Map();let nextId=1;
const page=path.join(__dirname,'index.html');
const srv=http.createServer((q,r)=>{
 if(q.url=='/status'){r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify({players:players.size,max:MAX}))}
 if(q.url!='/'&&q.url!='/index.html'){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(r)});
const nodes=new Map(),drops=new Map();
const send=(w,m)=>{if(w.readyState==1)w.send(JSON.stringify(m))},all=(m,not)=>{for(const w of players.keys())if(w!==not)send(w,m)};
const wss=new WebSocketServer({server:srv,maxPayload:512});
wss.on('connection',ws=>{
 if(players.size>=MAX)return ws.close(4000,'full');
 const p={id:nextId++,n:'Игрок',x:0,y:0,z:6,a:0,s:0,hp:100,dead:false};players.set(ws,p);ws.alive=true;
 ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
 ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}if(!m)return;
  if(typeof m.n=='string')p.n=m.n.slice(0,16);
  if(Number.isFinite(m.ping))return send(ws,{ping:m.ping});
  if(typeof m.chat=='string'){if(Date.now()-(p.said||0)<700)return;p.said=Date.now();return all({chat:m.chat.slice(0,100),by:p.n},ws)}
  if(Number.isInteger(m.s))p.s=m.s;if(Number.isInteger(m.w))p.w=m.w;
  if(Number.isInteger(m.fx))return all({fx:m.fx,from:p.id},ws);
  if(Number.isInteger(m.mush))return all({mush:m.mush},ws);
  if(typeof m.take=='string'){drops.delete(m.take);return all({take:m.take},ws)}
  if(m.drop){const d=m.drop;if(typeof d.id!='string'||typeof d.k!='string'||!Number.isFinite(d.n)||!Number.isFinite(d.x)||!Number.isFinite(d.z)||drops.size>200)return;
   const e={id:d.id.slice(0,12),k:d.k.slice(0,12),n:d.n,x:d.x,z:d.z};if(!drops.has(e.id))setTimeout(()=>{drops.delete(e.id);all({take:e.id})},60000);drops.set(e.id,e);return all({drop:e},ws)}
  if(Number.isInteger(m.node)&&m.node>=0&&m.node<500&&Number.isFinite(m.hp)){const o=nodes.get(m.node);if(o&&m.hp>=o.hp)return;
   const e={node:m.node,hp:m.hp,left:Number.isFinite(m.left)?m.left:null};nodes.set(m.node,e);all(e,ws);
   if(m.hp<=0)setTimeout(()=>{nodes.delete(m.node);all({node:m.node})},30000);return}
  if(m.hit&&Number.isFinite(m.d)&&!p.dead&&Date.now()-(p.last||0)>80){p.last=Date.now();
   for(const[w,t]of players)if(t.id===m.hit&&t!==p&&!t.dead&&Math.hypot(t.x-p.x,t.z-p.z)<150){t.hp=Math.max(0,t.hp-Math.min(100,Math.max(0,m.d)));t.dead=t.hp<=0;send(w,{hp:t.hp,by:p.n});
    if(t.dead)setTimeout(()=>{t.hp=100;t.dead=false;send(w,{hp:100,spawn:1})},4000)}return}
  for(const k of['x','y','z','a'])if(Number.isFinite(m[k]))p[k]=m[k]});
 nodes.forEach(e=>send(ws,e));setTimeout(()=>drops.forEach(d=>send(ws,{drop:d})),500);
 ws.on('close',()=>players.delete(ws))});
setInterval(()=>{const all=[...players.values()];
 for(const[ws,p]of players)if(ws.readyState==1)ws.send(JSON.stringify({p:all.filter(o=>o!==p)}))},66);
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},30000);
srv.listen(process.env.PORT||10000);
