// game.momowinwin.com：遊戲庫首頁。登入一次，私人遊戲用短效通行票帶過去
import { GAMES } from './games.js';
import { handleRetroApi } from './retro/routes.js';
import { handleWineApi } from './wine/routes.js';
const YEAR = 31536000, TICKET = 60000, enc = new TextEncoder();
const json = (v, s = 200, h = {}) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const go = to => new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hmac = async (k, s) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s)));
const same = (a, b) => { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };
const cookie = (v, age) => `__Host-lib=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const session = async a => { const exp = Date.now() + YEAR * 1000; return cookie(`${exp}.${await hmac(a.secret, 'lib.v1.' + exp)}`, YEAR); };
const authed = async (req, a) => { const m = /(?:^|;\s*)__Host-lib=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || ''); return !!(m && a && +m[1] > Date.now() && same(m[2], await hmac(a.secret, 'lib.v1.' + m[1]))); };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, M = req.method;
    try {
      if (/^\/retro\/[a-z0-9-]+$/.test(p)) return env.ASSETS.fetch(new Request(new URL('/retro/player', url), req));
      if (/^\/wine\/[a-z0-9-]+$/.test(p)) return env.ASSETS.fetch(new Request(new URL('/wine/player', url), req));
      if (!/^\/(api|go|art)\//.test(p)) return env.ASSETS.fetch(req);
      if (M !== 'GET' && req.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);
      // UI-only Preview: no production auth, session creation or game redirect.
      if (env.GAME_LIBRARY_UI_PREVIEW === '1') {
        if (url.hostname === 'game.momowinwin.com' || env.AUTH || env.LOGIN_LIMIT) {
          return json({ error: '預覽環境設定錯誤' }, 503);
        }
        if (p === '/api/state' && M === 'GET') {
          return json({ ok: true, preview: true, games: GAMES.map(({ url, ...g }) => ({ ...g, note: '介面展示模式，不連線正式遊戲或存檔。' })) });
        }
        if (p.startsWith('/art/') && M === 'GET') return env.ASSETS.fetch(req);
        if (p.startsWith('/api/retro/')) return json({ error: '預覽模式不提供 ROM' }, 403);
        if (p.startsWith('/api/wine/')) return json({ error: '預覽模式不提供 Wine runtime' }, 403);
        return json({ error: '預覽模式不提供登入、存檔或遊戲連線' }, 403);
      }
      const o = await env.AUTH.get('auth.json'), auth = o ? await o.json() : null, ok = await authed(req, auth);
      if (p.startsWith('/api/retro/')) return handleRetroApi(req, env, ok);
      if (p.startsWith('/api/wine/')) return handleWineApi(req, env, ok);
      if (p.startsWith('/art/')) { // 封面會透露有哪些遊戲，登入後才給
        if (!ok) return json({ error: 'login' }, 401);
        const r = await env.ASSETS.fetch(req), h = new Headers(r.headers); h.set('cache-control', 'private, max-age=86400'); return new Response(r.body, { status: r.status, headers: h });
      }
      if (p.startsWith('/go/')) {
        const id = p.slice(4); if (!ok) return go('/?next=' + encodeURIComponent(id));
        const g = GAMES.find(x => x.id === id); if (!g) return go('/');if (g.retro) return go(g.url);  if (!g.sso) return go(g.url);
        const exp = Date.now() + TICKET; return go(`${g.url}/api/sso?t=${exp}.${await hmac(auth.secret, `sso.${g.id}.${exp}`)}`);
      }
      if (p === '/api/ticket' && M === 'GET') { // 遊戲拿收到的通行票回來確認，就不必共用密鑰
        const id = url.searchParams.get('g'), t = /^(\d{13})\.([0-9a-f]{64})$/.exec(url.searchParams.get('t') || ''), left = t ? +t[1] - Date.now() : 0;
        return json({ ok: !!(auth && t && left > 0 && left <= TICKET && GAMES.some(x => x.id === id && x.sso) && same(t[2], await hmac(auth.secret, `sso.${id}.${t[1]}`))) });
      }
      if (p === '/api/state' && M === 'GET') return json(ok ? { ok, games: GAMES.map(({ url, ...g }) => g) } : { ok, salt: auth?.salt || null });
      if (p === '/api/login' && M === 'POST') { // key 是瀏覽器算好的 PBKDF2(密碼, salt)，跟決戰王朝同一組
        const { success } = await env.LOGIN_LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' }); if (!success) return json({ error: '嘗試太多次，請一分鐘後再試' }, 429);
        const b = await req.json().catch(() => null); if (!auth || !/^[0-9a-f]{64}$/.test(b?.key || '')) return json({ error: '登入資料不完整，請重新整理' }, 400);
        if (!same(await sha(b.key), auth.hash)) return json({ error: '密碼不對' }, 401); return json({ ok: true }, 200, { 'set-cookie': await session(auth) });
      }
      if (p === '/api/logout' && M === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
      return json({ error: 'not found' }, 404);
    } catch (e) { console.error(e); return json({ error: '暫時連不上，稍後再試' }, 500); }
  }
};
