/* Rabisco — camada nativa (Capacitor)
   Corre antes do script principal da app.
   - define a base da API (servidor escolhido pelo utilizador)
   - dá a cada instalação um ID de visitante próprio
   - mostra o ecrã de configuração do servidor
*/
(function () {
  var KEY = 'rabisco.server';
  var VKEY = 'rabisco.vid';

  function uuid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    var s = '', i;
    for (i = 0; i < 16; i++) s += Math.floor(Math.random() * 16).toString(16);
    return s;
  }

  var vid = '';
  try { vid = localStorage.getItem(VKEY) || ''; } catch (e) {}
  if (!vid) { vid = uuid(); try { localStorage.setItem(VKEY, vid); } catch (e) {} }

  function norm(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
    return u.replace(/\/+$/, '');
  }

  var server = '';
  try {
    server = norm(localStorage.getItem(KEY) || '');
  } catch (e) {}
  // servidor por omissão gravado no build (RABISCO_SERVER=... npm run build):
  // assim ninguém tem de escrever o endereço na app.
  if (!server && window.RABISCO_DEFAULT_SERVER) server = norm(window.RABISCO_DEFAULT_SERVER);

  window.RABISCO_API = server;
  window.RABISCO_WEB_BASE = server ? server + '/' : '';

  /* identidade por instalação */
  var origFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (window.RABISCO_API && url.indexOf(window.RABISCO_API + '/api') === 0) {
        init = init || {};
        var h = new Headers(init.headers || (typeof input !== 'string' ? input.headers : null) || {});
        if (!h.has('x-visitor-id')) h.set('x-visitor-id', vid);
        init.headers = h;
      }
    } catch (e) {}
    return origFetch.call(this, input, init);
  };

  function style() {
    if (document.getElementById('rb-setup-style')) return;
    var st = document.createElement('style');
    st.id = 'rb-setup-style';
    st.textContent = [
      '#rb-setup{position:fixed;inset:0;z-index:9999;background:#f5f0e6;color:#1d2230;',
      'font-family:Satoshi,system-ui,-apple-system,sans-serif;display:flex;align-items:center;',
      'justify-content:center;padding:24px;padding-top:calc(24px + env(safe-area-inset-top));',
      'padding-bottom:calc(24px + env(safe-area-inset-bottom));overflow:auto}',
      '#rb-setup .card{width:100%;max-width:420px}',
      '#rb-setup .mark{width:64px;height:64px;margin:0 auto 18px;display:block}',
      '#rb-setup h1{font-size:28px;font-weight:900;letter-spacing:-.03em;text-align:center;margin:0 0 8px}',
      '#rb-setup p{font-size:14px;line-height:1.5;color:#6c6a64;text-align:center;margin:0 0 22px}',
      '#rb-setup label{display:block;font-size:12px;font-weight:700;letter-spacing:.06em;',
      'text-transform:uppercase;color:#6c6a64;margin-bottom:8px}',
      '#rb-setup input{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;',
      'border:1.5px solid #e3dccd;background:#fffdf8;font-size:16px;color:#1d2230;outline:none}',
      '#rb-setup input:focus{border-color:#1d2230}',
      '#rb-setup button{width:100%;margin-top:14px;padding:15px;border:0;border-radius:14px;',
      'background:#e4572e;color:#fff;font-size:16px;font-weight:700;cursor:pointer}',
      '#rb-setup button:disabled{opacity:.6}',
      '#rb-setup .err{margin-top:12px;font-size:13px;color:#c6431f;text-align:center;min-height:18px}',
      '#rb-setup .hint{margin-top:20px;font-size:12px;line-height:1.5;color:#8b8880;text-align:center}'
    ].join('');
    document.head.appendChild(st);
  }

  var MARK = '<svg class="mark" viewBox="0 0 32 32" fill="none"><rect x="2" y="2" width="28" height="28" rx="9" fill="#1d2230"/><path d="M8 21c4-9 7 3 10-5s4-3 6-6" stroke="#f5f0e6" stroke-width="2.6" stroke-linecap="round"/><circle cx="24" cy="10" r="2.4" fill="#e4572e"/></svg>';

  function showSetup(msg) {
    style();
    var old = document.getElementById('rb-setup');
    if (old) old.parentNode.removeChild(old);

    var o = document.createElement('div');
    o.id = 'rb-setup';
    o.innerHTML = '<div class="card">' + MARK +
      '<h1>Rabisco</h1>' +
      '<p>Introduz o endereço do teu servidor Rabisco.<br>É o mesmo endereço que abres no computador.</p>' +
      '<label for="rb-url">Servidor</label>' +
      '<input id="rb-url" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://rabisco.exemplo.com">' +
      '<button id="rb-go">Ligar</button>' +
      '<div class="err" id="rb-err"></div>' +
      '<div class="hint">Exemplos: https://o-teu-app.onrender.com · http://192.168.1.20:8000<br>Podes mudar isto mais tarde com um toque longo no logótipo.</div>' +
      '</div>';
    document.body.appendChild(o);

    var input = o.querySelector('#rb-url');
    var btn = o.querySelector('#rb-go');
    var err = o.querySelector('#rb-err');
    input.value = server || '';
    err.textContent = msg || '';
    setTimeout(function () { if (!server) input.focus(); }, 300);

    btn.onclick = async function () {
      var base = norm(input.value);
      if (!base) { err.textContent = 'Escreve o endereço do servidor.'; return; }
      btn.disabled = true; btn.textContent = 'A ligar…'; err.textContent = '';
      try {
        var ac = new AbortController();
        var t = setTimeout(function () { ac.abort(); }, 9000);
        var r = await origFetch(base + '/api/me', { headers: { 'x-visitor-id': vid }, signal: ac.signal });
        clearTimeout(t);
        if (!r.ok && r.status !== 401) throw new Error('http ' + r.status);
        await r.json();
        try { localStorage.setItem(KEY, base); } catch (e) {}
        window.RABISCO_API = base;
        window.RABISCO_WEB_BASE = base + '/';
        o.remove();
        location.href = location.origin + location.pathname + '#/';
        location.reload();
      } catch (e) {
        btn.disabled = false; btn.textContent = 'Ligar';
        err.textContent = 'Não consegui falar com esse servidor. Confirma o endereço e que está ligado.';
      }
    };
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') btn.click(); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.style.background = '#f5f0e6';
    if (!server) showSetup('');

    /* back físico do Android */
    try {
      var App = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
      if (App) App.addListener('backButton', function (e) {
        var h = location.hash.replace(/^#/, '');
        if (h && h !== '/') history.back();
        else App.exitApp();
      });
    } catch (e) {}

    /* toque longo no logótipo → reconfigurar servidor */
    var timer = null;
    document.addEventListener('pointerdown', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.logo') : null;
      if (!el) return;
      timer = setTimeout(function () { showSetup('Servidor atual: ' + (server || '—')); }, 800);
    }, true);
    ['pointerup', 'pointercancel', 'pointermove'].forEach(function (ev) {
      document.addEventListener(ev, function () { clearTimeout(timer); }, true);
    });
  });
})();
