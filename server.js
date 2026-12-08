const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = +process.env.PORT || 8000, FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
let db = { users: {}, boards: {}, widgets: {} };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
let t; const save = () => { clearTimeout(t); t = setTimeout(() => fs.writeFile(FILE, JSON.stringify(db), () => {}), 400); };
const rid = n => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x').slice(0, n);
const uid = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s; do { s = ''; for (let i = 0; i < 6; i++) s += A[crypto.randomInt(A.length)]; } while (Object.values(db.users).some(u => u.id === s)); return s; };
const presence = {}; // boardId -> {userId:{x,y,t,name,color}}
const byId = id => Object.values(db.users).find(u => u.id === id);
const pub = u => ({ id: u.id, name: u.name, hue: u.hue });
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise(r => { let b = ''; req.on('data', c => { b += c; if (b.length > 5e6) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch { r({}); } }); });
const boardView = b => ({ id: b.id, title: b.title, owner: b.owner, members: b.members.map(i => byId(i)).filter(Boolean).map(pub), seq: b.ops.length });

const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
http.createServer(async (req, res) => {
  // CORS: a app nativa (Android/iOS) corre noutra origem e fala com este servidor.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-visitor-id');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (!req.url.startsWith('/api')) { let rp='/';try{rp=decodeURIComponent(req.url.split('?')[0])}catch{} const PUB=path.join(__dirname,'public'); const f=path.join(PUB,rp==='/'?'index.html':rp); if(!f.startsWith(PUB+path.sep)){res.writeHead(403);return res.end()} return fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain'});res.end(String(d).replace(/__PORT_8000__/g,''))}); }
  const url = new URL(req.url, 'http://x'); const p = url.pathname.replace(/\/+$/, ''); const vid = req.headers['x-visitor-id'] || 'anon';
  const me = Object.prototype.hasOwnProperty.call(db.users, vid) ? db.users[vid] : undefined; const m = req.method;
  let r;
  try {
    if (p === '/api/me' && m === 'GET') return send(res, 200, { me: me ? pub(me) : null });
    if (p === '/api/me' && m === 'POST') {
      const { name } = await body(req); const nm = String(name || '').trim().slice(0, 24); if (!nm) return send(res, 400, { error: 'Nome em falta' });
      if (!me) { if (vid==='__proto__') return send(res,400,{error:'id'}); db.users[vid] = { id: uid(), name: nm, hue: Math.floor(Math.random() * 360), friends: [] }; } else me.name = nm;
      save(); return send(res, 200, { me: pub(db.users[vid]) });
    }
    // public widget endpoints
    if ((r = p.match(/^\/api\/w\/(\w+)$/)) && m === 'GET') {
      const w = db.widgets[r[1]]; if (!w) return send(res, 404, { error: 'Widget não existe' });
      const b = db.boards[w.board]; return send(res, 200, { widget: w, strokes: Object.values(b.strokes), seq: b.ops.length });
    }
    if ((r = p.match(/^\/api\/w\/(\w+)\/since$/)) && m === 'GET') {
      const w = db.widgets[r[1]]; if (!w) return send(res, 404, {}); const b = db.boards[w.board]; const n = +url.searchParams.get('n') || 0;
      return send(res, 200, { ops: b.ops.slice(n), seq: b.ops.length, widget: w });
    }
    if (!me) return send(res, 401, { error: 'Sem sessão' });
    if (p === '/api/state' && m === 'GET') {
      return send(res, 200, {
        me: pub(me), friends: me.friends.map(byId).filter(Boolean).map(pub),
        boards: Object.values(db.boards).filter(b => b.members.includes(me.id)).map(boardView),
        widgets: Object.values(db.widgets).filter(w => w.owner === me.id)
      });
    }
    if (p === '/api/friends' && m === 'POST') {
      const { id } = await body(req); const f = byId(String(id || '').trim().toUpperCase());
      if (!f) return send(res, 404, { error: 'ID não encontrado' }); if (f.id === me.id) return send(res, 400, { error: 'Esse é o teu ID' });
      if (!me.friends.includes(f.id)) me.friends.push(f.id); if (!f.friends.includes(me.id)) f.friends.push(me.id);
      save(); return send(res, 200, { friend: pub(f) });
    }
    if (p === '/api/boards' && m === 'POST') {
      const { title, invite } = await body(req); const id = rid(8);
      const inv = (invite || []).filter(i => me.friends.includes(i));
      db.boards[id] = { id, title: String(title || 'Tela sem nome').slice(0, 40), owner: me.id, members: [me.id, ...inv], strokes: {}, ops: [] };
      save(); return send(res, 200, { board: boardView(db.boards[id]) });
    }
    if ((r = p.match(/^\/api\/boards\/(\w+)(?:\/(\w+))?$/))) {
      const b = db.boards[r[1]]; if (!b || !b.members.includes(me.id)) return send(res, 404, { error: 'Tela não encontrada' });
      const act = r[2];
      if (!act && m === 'GET') return send(res, 200, { board: boardView(b), strokes: Object.values(b.strokes) });
      if (act === 'invite' && m === 'POST') { const { ids } = await body(req); (ids || []).forEach(i => { if (me.friends.includes(i) && !b.members.includes(i)) b.members.push(i); }); save(); return send(res, 200, { board: boardView(b) }); }
      if (act === 'since' && m === 'GET') {
        const n = +url.searchParams.get('n') || 0; const pr = presence[b.id] = presence[b.id] || {}; const now = Date.now();
        const cx = url.searchParams.get('cx'); pr[me.id] = { x: cx === null || cx === '' ? null : +cx, y: +url.searchParams.get('cy'), t: now, name: me.name, hue: me.hue, id: me.id };
        const others = Object.values(pr).filter(o => o.id !== me.id && now - o.t < 6000);
        return send(res, 200, { ops: b.ops.slice(n), seq: b.ops.length, others });
      }
      if (act === 'ops' && m === 'POST') {
        const { ops } = await body(req);
        for (const o of ops || []) {
          if (o.type === 'pts') {
            let s = b.strokes[o.id];
            if (!s) { if (!o.meta) continue; s = b.strokes[o.id] = { ...o.meta, id: o.id, by: me.id, pts: [] }; }
            if (s.by !== me.id) continue; s.pts.push(...o.pts); b.ops.push({ type: 'pts', id: o.id, meta: o.meta && { ...o.meta, by: me.id }, pts: o.pts });
          } else if (o.type === 'del') {
            const ids = (o.ids || []).filter(i => b.strokes[i]); ids.forEach(i => delete b.strokes[i]); if (ids.length) b.ops.push({ type: 'del', ids });
          }
        }
        save(); return send(res, 200, { seq: b.ops.length });
      }
      if (act === 'widgets' && m === 'POST') {
        const w = await body(req); const id = rid(7); const rc = w.rect || {};
        db.widgets[id] = { id, board: b.id, owner: me.id, name: String(w.name || 'Widget').slice(0, 30), rect: { x: +rc.x, y: +rc.y, w: Math.max(+rc.w, 1e-6), h: Math.max(+rc.h, 1e-6) }, bg: /^#[0-9a-f]{6}$/i.test(w.bg) ? w.bg : '#ffffff', title: !!w.title, round: w.round !== false, boardTitle: b.title };
        save(); return send(res, 200, { widget: db.widgets[id] });
      }
    }
    if ((r = p.match(/^\/api\/widgets\/(\w+)$/))) {
      const w = db.widgets[r[1]]; if (!w || w.owner !== me.id) return send(res, 404, {});
      if (m === 'DELETE') { delete db.widgets[w.id]; save(); return send(res, 200, {}); }
      if (m === 'PATCH') { const d = await body(req); Object.assign(w, { name: String(d.name ?? w.name).slice(0, 30), bg: /^#[0-9a-f]{6}$/i.test(d.bg) ? d.bg : w.bg, title: d.title ?? w.title, round: d.round ?? w.round }); save(); return send(res, 200, { widget: w }); }
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) { console.error(e); send(res, 500, { error: 'Erro' }); }
}).listen(PORT, () => console.log('up', PORT));
