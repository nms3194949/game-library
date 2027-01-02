// MOMO Wine Engine Service Worker：共用 runtime 持久快取。
// 只快取 /api/wine/runtime/ 與 /api/wine/boxedwine/ 的完整 200 回應；
// Range 請求：快取有完整檔就切段回 206，沒有就走網路且不把 206 存成完整檔。
const CACHE = 'momo-wine-runtime-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('message', e => {
  if (e.data === 'wine-clear-cache') e.waitUntil(caches.delete(CACHE).then(() => e.source.postMessage('wine-cache-cleared')));
  if (e.data === 'wine-cache-status') e.waitUntil(caches.open(CACHE).then(async c => {
    const keys = await c.keys(); let bytes = 0;
    for (const r of keys) { const res = await c.match(r); bytes += +(res.headers.get('content-length') || 0); }
    e.source.postMessage({ type: 'wine-cache-status', files: keys.length, bytes });
  }));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (!/^\/api\/wine\/(runtime|boxedwine)\//.test(u.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const range = e.request.headers.get('range');
    const hit = await cache.match(u.pathname);
    if (hit) {
      if (!range) return hit;
      const buf = await hit.clone().arrayBuffer(), total = buf.byteLength;
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (m && (m[1] || m[2])) {
        let start = m[1] ? +m[1] : Math.max(0, total - +m[2]);
        let end = m[1] && m[2] ? Math.min(+m[2], total - 1) : total - 1;
        if (start > end || start >= total) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
        return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'content-type': hit.headers.get('content-type') || 'application/octet-stream', 'content-range': `bytes ${start}-${end}/${total}`, 'content-length': String(end - start + 1), 'x-wine-cache': 'hit' } });
      }
      return hit;
    }
    // 未命中：抓完整檔（去掉 Range）存快取，再依 Range 切段；抓不到完整檔才透傳原請求
    const full = await fetch(u.pathname);
    if (full.ok && full.status === 200) {
      await cache.put(u.pathname, full.clone());
      if (range) return fetch(e.request); // 下一輪命中切段；本次透傳避免大檔重切延遲可改 slice
      return full;
    }
    return fetch(e.request);
  })());
});
