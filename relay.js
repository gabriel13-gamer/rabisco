// Relé mínimo para o Rabisco: entrega mensagens entre telemóveis (sem dependências).
const http=require('http');
const PORT=+process.env.PORT||5000;
const box=new Map(); // id -> {q:[], seen:ts, waiters:Set}
const get=id=>{let b=box.get(id);if(!b){b={q:[],seen:0,waiters:new Set()};box.set(id,b)}return b};
const ok=id=>/^[a-z0-9-]{3,40}$/.test(id||'');
const online=id=>box.has(id)&&Date.now()-box.get(id).seen<30000;
const json=(res,c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
const body=req=>new Promise(r=>{let s='';req.on('data',c=>{s+=c;if(s.length>2e6)req.destroy()});req.on('end',()=>{try{r(JSON.parse(s||'{}'))}catch{r({})}})});
function flush(b){if(!b.q.length)return;for(const w of b.waiters){clearTimeout(w.t);b.waiters.delete(w);json(w.res,200,{msgs:b.q.splice(0)});return}}
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');const p=u.pathname.replace(/\/+$/,'');
  try{
    if(p.endsWith('/api/poll')&&req.method==='GET'){
      const id=u.searchParams.get('id');if(!ok(id))return json(res,400,{error:'id'});
      const b=get(id);b.seen=Date.now();
      if(b.q.length||u.searchParams.get('q'))return json(res,200,{msgs:b.q.splice(0)});
      const w={res};w.t=setTimeout(()=>{b.waiters.delete(w);b.seen=Date.now();json(res,200,{msgs:[]})},20000);
      b.waiters.add(w);req.on('close',()=>{clearTimeout(w.t);b.waiters.delete(w)});return;
    }
    if(p.endsWith('/api/send')&&req.method==='POST'){
      const d=await body(req);if(!ok(d.to)||!ok(d.from))return json(res,400,{error:'id'});
      if(!online(d.to))return json(res,404,{error:'offline'});
      const b=get(d.to);if(b.q.length>2000)b.q.splice(0,500);
      b.q.push({from:d.from,m:d.m});flush(b);return json(res,200,{ok:true});
    }
    if(p.endsWith('/api/online')){return json(res,200,{online:online(u.searchParams.get('id'))})}
    json(res,404,{error:'nf'});
  }catch(e){json(res,500,{error:'erro'})}
}).listen(PORT,()=>console.log('relay',PORT));
setInterval(()=>{for(const [k,b] of box)if(Date.now()-b.seen>300000&&!b.waiters.size)box.delete(k)},60000);
