const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const MAX=10,players=new Map();let nextId=1;
const page=path.join(__dirname,'index.html');
const srv=http.createServer((q,r)=>{
 if(q.url=='/status'){r.writeHead(200,{'content-type':'application/json'});return r.end(JSON.stringify({players:players.size,max:MAX}))}
 if(q.url!='/'&&q.url!='/index.html'){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(r)});
const wss=new WebSocketServer({server:srv,maxPayload:512});
wss.on('connection',ws=>{
 if(players.size>=MAX)return ws.close(4000,'full');
 const p={id:nextId++,n:'Игрок',x:0,y:0,z:6,a:0};players.set(ws,p);ws.alive=true;
 ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
 ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}if(!m)return;
  if(typeof m.n=='string')p.n=m.n.slice(0,16);
  for(const k of['x','y','z','a'])if(Number.isFinite(m[k]))p[k]=m[k]});
 ws.on('close',()=>players.delete(ws))});
setInterval(()=>{const all=[...players.values()];
 for(const[ws,p]of players)if(ws.readyState==1)ws.send(JSON.stringify(all.filter(o=>o!==p)))},100);
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},30000);
srv.listen(process.env.PORT||10000);
