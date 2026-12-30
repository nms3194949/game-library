'use strict';
const $ = s => document.querySelector(s), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { } } };
const q = new URLSearchParams(location.search), room = /^[a-z0-9]{1,8}$/.test(q.get('r') || '') ? q.get('r') : '';
const post = (p, v) => fetch('/api/' + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(v || {}) });

// M Battle 以前用這個網址：把這台的 bb- 紀錄放在 # 後面帶去新網址（# 後面不會送到伺服器）
function battleLink() {
  const o = {}; try { for (const k of Object.keys(localStorage)) if (k.startsWith('bb-')) o[k] = localStorage[k]; } catch { }
  return 'https://battle.momowinwin.com/' + (room ? '?r=' + room : '') + (o['bb-uid'] ? '#mv=' + encodeURIComponent(JSON.stringify(o)) : '');
}
let games = [], salt = null;
function ago(t) { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(+t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? '今天玩過' : d === 1 ? '昨天玩過' : `${d} 天前玩過`; }
function pick(id) {
  const g = games.find(x => x.id === id) || games[0]; document.querySelectorAll('.box').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === g.id));
  $('#name').textContent = g.name; $('#meta').textContent = `${g.kind}，${g.device}`; $('#note').textContent = g.note; $('#start').href = '/go/' + g.id;
  const t = ls.get('lib-t-' + g.id); $('#last').textContent = t ? ago(t) : '這台裝置還沒玩過'; $('#start').onclick = () => { ls.set('lib-t-' + g.id, Date.now()); ls.set('lib-last', g.id); };
}
function shelf() {
  const per = innerWidth < 700 ? 4 : 8, el = $('#shelf'); el.replaceChildren();
  for (let i = 0; i < games.length; i += per) { const r = document.createElement('div'); r.className = 'row'; for (const g of games.slice(i, i + per)) {
    const b = document.createElement('button'); b.className = 'box'; b.dataset.id = g.id; b.setAttribute('aria-label', g.name); b.style.setProperty('--c', g.c); b.style.setProperty('--ink', g.ink);
    b.innerHTML = `<b aria-hidden="true"></b><svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g.art}</svg>`; b.firstChild.textContent = g.name; b.onclick = () => pick(g.id); r.append(b); } el.append(r); }
}
async function start() {
  if (room) return location.replace(battleLink()); // 舊的對戰邀請連結
  let s; try { const r = await fetch('/api/state', { cache: 'no-store' }); s = await r.json(); if (!r.ok) throw 0; } catch { $('#login').hidden = false; $('#lerr').textContent = '連不上，請重新整理再試'; return; }
  if (s.ok) { const n = q.get('next'); if (n && s.games.some(g => g.id === n)) return location.replace('/go/' + n); games = s.games; $('#login').hidden = true; $('#home').hidden = false; shelf(); pick(ls.get('lib-last')); return; }
  salt = s.salt; $('#login').hidden = false; if (ls.get('bb-uid')) { $('#moved').hidden = false; $('#mvgo').href = battleLink(); } if (!salt) $('#lerr').textContent = '還沒有設定密碼'; else if (matchMedia('(hover:hover)').matches) $('#pass').focus();
}
$('#login form').onsubmit = async e => {
  e.preventDefault(); if (!salt) return; const b = $('#lgo'); b.disabled = true; $('#lerr').textContent = ''; try {
    const T = new TextEncoder(), k = await crypto.subtle.importKey('raw', T.encode($('#pass').value), 'PBKDF2', false, ['deriveBits']), key = hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: T.encode(salt), iterations: 600000 }, k, 256));
    const r = await post('login', { key }), j = await r.json(); if (!r.ok) throw new Error(j.error); $('#pass').value = ''; await start();
  } catch (x) { $('#lerr').textContent = x instanceof TypeError ? '連不上，請再試一次' : x.message; } finally { b.disabled = false; } };
$('#out').onclick = async () => { if (!confirm('登出遊戲庫？已經進去過的遊戲會維持登入，要各自登出。')) return; await post('logout').catch(() => { }); location.reload(); };
addEventListener('pageshow', e => { if (e.persisted && games.length) pick(ls.get('lib-last')); });
start();
