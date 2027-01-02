// MOMO Wine Engine 路由：共用 runtime（公開、immutable 快取）＋遊戲檔（登入後、私人）。
// Runtime 是開源 Wine/Boxedwine 環境，不含遊戲資產，公開才能讓各子網域 shell 共用同一 URL 命中 HTTP 快取。
import { WINE_RUNTIMES, BOXEDWINE_BUILDS, wineGame } from './catalog.js';
const json = (v, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const IMMUTABLE = 'public, max-age=31536000, immutable';
const TYPES = { zip: 'application/zip', wasm: 'application/wasm', js: 'text/javascript', html: 'text/html', css: 'text/css', txt: 'text/plain' };
const typeOf = k => TYPES[k.split('.').pop()] || 'application/octet-stream';

// Range：只接受單段 bytes=a-b / a- / -b；回 206 + Content-Range，不完整回應不標 immutable 完整快取語意由 SW 處理。
async function serveR2(env, key, req, cacheControl) {
  const range = req.headers.get('range');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (m && (m[1] || m[2])) {
    const head = await env.AUTH.head(key); if (!head) return json({ error: 'not found' }, 404);
    const total = head.size;
    let start = m[1] ? +m[1] : Math.max(0, total - +m[2]);
    let end = m[1] && m[2] ? Math.min(+m[2], total - 1) : total - 1;
    if (start > end || start >= total) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
    const obj = await env.AUTH.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!obj) return json({ error: 'not found' }, 404);
    return new Response(obj.body, { status: 206, headers: { 'content-type': typeOf(key), 'content-range': `bytes ${start}-${end}/${total}`, 'content-length': String(end - start + 1), 'accept-ranges': 'bytes', 'cache-control': cacheControl, 'access-control-allow-origin': '*' } });
  }
  const obj = await env.AUTH.get(key); if (!obj) return json({ error: 'not found' }, 404);
  return new Response(obj.body, { headers: { 'content-type': typeOf(key), 'content-length': String(obj.size), 'accept-ranges': 'bytes', 'cache-control': cacheControl, 'access-control-allow-origin': '*', etag: obj.httpEtag } });
}

export async function handleWineApi(req, env, ok) {
  const url = new URL(req.url), p = url.pathname;
  // GET /api/wine/runtime/:runtimeId/TinyCore15Wine11.0-web.zip（公開 immutable）
  let m = /^\/api\/wine\/runtime\/([a-z0-9-]+)\/([\w.-]+)$/.exec(p);
  if (m && WINE_RUNTIMES[m[1]]) return serveR2(env, WINE_RUNTIMES[m[1]].root, req, IMMUTABLE);
  // GET /api/wine/boxedwine/:build/:file（公開 immutable，檔名 allowlist）
  m = /^\/api\/wine\/boxedwine\/([ab])\/([\w.-]+)$/.exec(p);
  if (m && /^(boxedwine\.wasm|boxedwine\.js|boxedwine-shell\.js|boxedwine\.html|boxedwine\.css|fsfs\.js)$/.test(m[2]))
    return serveR2(env, BOXEDWINE_BUILDS[m[1]].dir + m[2], req, IMMUTABLE);
  // 以下需登入
  if (!ok) return json({ error: 'login' }, 401);
  m = /^\/api\/wine\/([a-z0-9-]+)\/config$/.exec(p);
  if (m) { const g = wineGame(m[1]); if (!g) return json({ error: 'not found' }, 404);
    return json({ ...g, rootUrl: `/api/wine/runtime/${g.runtime}/TinyCore15Wine11.0-web.zip`, boxedwineBase: `/api/wine/boxedwine/${g.build}/`, appUrl: `/api/wine/${g.id}/app.zip`, overlayUrl: g.overlayKey ? `/api/wine/${g.id}/overlay.zip` : null }); }
  m = /^\/api\/wine\/([a-z0-9-]+)\/(app|overlay)\.zip$/.exec(p);
  if (m) { const g = wineGame(m[1]); const key = g && (m[2] === 'app' ? g.appKey : g.overlayKey); if (!key) return json({ error: 'not found' }, 404);
    // overlay 缺檔回空 zip（合法 zip、0 檔），不讓 player/Boxedwine 因 404 中斷啟動；app 缺檔仍 404。
    if (m[2] === 'overlay' && !(await env.AUTH.head(key)))
      return new Response(new Uint8Array([0x50,0x4b,0x05,0x06,...Array(18).fill(0)]),
        { headers: { 'content-type': 'application/zip', 'content-length': '22', 'cache-control': 'private, no-store' } });
    return serveR2(env, key, req, 'private, no-store'); }
  return json({ error: 'not found' }, 404);
}
