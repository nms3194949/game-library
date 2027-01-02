// 受保護 ROM／存檔路由。沿用遊戲庫登入 session（由 src/index.js 驗證後傳入 ok）。
// R2：沿用既有 AUTH binding（dynasty-data 私人 bucket），key 由伺服端 catalog 決定，
// 遊戲 ID allowlist，拒絕任意 key／路徑穿越。ROM 不公開快取。
// 身分：遊戲庫目前是共享密碼，雲端存檔以 'shared' 身分隔離（同密碼者共用），
// 之後若加個人帳號，把 identity 換成使用者 ID 即可，key 結構不變。
import { CORE, retroById } from './catalog.js';
const json = (v, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const MAX_SAVE = 2 * 1024 * 1024, SLOTS = 4;
export async function handleRetroApi(req, env, ok, identity = 'shared') {
  const url = new URL(req.url), parts = url.pathname.split('/').filter(Boolean); // api,retro,:id,...
  const g = retroById(parts[2] || '');
  if (!ok) return json({ error: 'login' }, 401);
  if (!g) return json({ error: 'not found' }, 404);
  const sub = parts[3] || 'config';
  if (sub === 'config' && req.method === 'GET')
    return json({ id: g.id, name: g.name, originalName: g.originalName, platform: g.platform, region: g.region, status: g.status, players: g.players, core: CORE, romSha256: g.romSha256, mapper: g.mapper });
  if (sub === 'rom' && req.method === 'GET') {
    if (g.status !== 'ready') return json({ error: 'pending', message: 'ROM 尚未取得' }, 409);
    const o = await env.AUTH.get(g.romKey);
    if (!o) return json({ error: 'rom missing' }, 404);
    return new Response(o.body, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
  }
  if (sub === 'saves') {
    const slot = parts[4] ? Number(parts[4]) : null;
    const key = s => `retro/saves/${identity}/${g.id}/${g.romSha256 || 'unknown'}/${CORE.id}-${CORE.version}/slot-${s}.json`;
    if (!slot && req.method === 'GET') {
      const list = await env.AUTH.list({ prefix: `retro/saves/${identity}/${g.id}/` });
      return json({ slots: list.objects.map(o => ({ key: o.key, size: o.size, updatedAt: o.uploaded })) });
    }
    if (!Number.isInteger(slot) || slot < 1 || slot > SLOTS) return json({ error: 'bad slot' }, 400);
    if (req.method === 'GET') {
      const o = await env.AUTH.get(key(slot));
      return o ? new Response(o.body, { headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } }) : json({ error: 'empty' }, 404);
    }
    if (req.method === 'PUT') {
      if (req.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);
      const body = await req.text();
      if (body.length > MAX_SAVE) return json({ error: 'too large' }, 413);
      let meta; try { meta = JSON.parse(body); } catch { return json({ error: 'bad json' }, 400); }
      if (meta.gameId !== g.id || meta.coreId !== CORE.id) return json({ error: 'meta mismatch' }, 400);
      await env.AUTH.put(key(slot), body, { httpMetadata: { contentType: 'application/json' } });
      return json({ ok: true, slot, size: body.length });
    }
  }
  return json({ error: 'not found' }, 404);
}
