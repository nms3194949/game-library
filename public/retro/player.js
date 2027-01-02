'use strict';
// MOMO Retro Engine 共用播放器（JSNES 3.1.0 自架固定版，Apache-2.0）
// pending 遊戲只顯示待 ROM，不抓 ROM、不假裝可玩。
const $ = s => document.querySelector(s);
const id = location.pathname.split('/').filter(Boolean)[1] || '';
let cfg = null, nes = null, running = false, raf = 0, started = false;
const canvas = $('#screen'), ctx2d = canvas.getContext('2d');
const img = ctx2d.createImageData(256, 240), buf32 = new Uint32Array(img.data.buffer);
// 音訊：手勢後建立，ring buffer 餵 ScriptProcessor（相容 iOS Safari）
let AC = null, gain = null, ringL = new Float32Array(16384), ringR = new Float32Array(16384), rHead = 0, rTail = 0, muted = false;
function initAudio() {
  if (AC) { AC.resume(); return; }
  AC = new (window.AudioContext || window.webkitAudioContext)();
  gain = AC.createGain(); gain.gain.value = $('#vol').value / 100; gain.connect(AC.destination);
  const node = AC.createScriptProcessor(1024, 0, 2);
  node.onaudioprocess = e => {
    const L = e.outputBuffer.getChannelData(0), R = e.outputBuffer.getChannelData(1);
    for (let i = 0; i < L.length; i++) {
      if (rHead !== rTail) { L[i] = ringL[rTail]; R[i] = ringR[rTail]; rTail = (rTail + 1) & 16383; }
      else L[i] = R[i] = 0;
    }
  };
  node.connect(gain);
}
const BTN = () => jsnes.Controller;
function press(player, name, down) { if (nes) nes[down ? 'buttonDown' : 'buttonUp'](player, BTN()['BUTTON_' + name]); }
const KEYMAP = { ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', KeyX: 'A', KeyZ: 'B', Enter: 'START', ShiftLeft: 'SELECT', ShiftRight: 'SELECT' };
addEventListener('keydown', e => { const b = KEYMAP[e.code]; if (b) { e.preventDefault(); if (!e.repeat) press(1, b, true); } });
addEventListener('keyup', e => { const b = KEYMAP[e.code]; if (b) press(1, b, false); });
// 觸控：多點 pointer，各鍵獨立追蹤，pointercancel/失焦全放開
const held = new Map();
document.querySelectorAll('#touch button').forEach(btn => {
  const name = btn.dataset.btn;
  const on = e => { e.preventDefault(); btn.setPointerCapture?.(e.pointerId); held.set(e.pointerId, name); btn.classList.add('on'); press(1, name, true); };
  const off = e => { if (held.get(e.pointerId) === name) { held.delete(e.pointerId); if (![...held.values()].includes(name)) { btn.classList.remove('on'); press(1, name, false); } } };
  btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off);
});
function releaseAll() { held.clear(); document.querySelectorAll('#touch .on').forEach(b => b.classList.remove('on')); if (nes) for (const n of ['UP','DOWN','LEFT','RIGHT','A','B','START','SELECT']) { press(1, n, false); press(2, n, false); } }
addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); if (running) togglePause(true); } });
// 手把：標準對應，熱插拔靠輪詢，P1/P2 各一支
const padState = [{}, {}];
function pollPads() {
  const pads = navigator.getGamepads?.() || [];
  const map = [[12,'UP'],[13,'DOWN'],[14,'LEFT'],[15,'RIGHT'],[0,'A'],[1,'B'],[9,'START'],[8,'SELECT']];
  pads.slice(0, 2).forEach((p, i) => {
    if (!p) return;
    for (const [idx, name] of map) {
      const down = !!p.buttons[idx]?.pressed;
      if (down !== !!padState[i][name]) { padState[i][name] = down; press(i + 1, name, down); }
    }
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    for (const [name, down] of [['LEFT', ax < -0.5], ['RIGHT', ax > 0.5], ['UP', ay < -0.5], ['DOWN', ay > 0.5]])
      if (down !== !!padState[i]['ax' + name]) { padState[i]['ax' + name] = down; press(i + 1, name, down); }
  });
}
// 定速：NTSC 原版 60.0988 FPS。不可綁 requestAnimationFrame 刷新率
//（120/144/160Hz 螢幕會變 2 倍速以上），用累積時間步進。
const FRAME_MS = 1000 / 60.0988, MAX_STEPS = 4;
let lastT = 0, accMs = 0;
function frameLoop(t) {
  if (!running) return;
  raf = requestAnimationFrame(frameLoop);
  if (!lastT) { lastT = t; return; }
  accMs += Math.min(t - lastT, 250); lastT = t;
  let steps = 0;
  while (accMs >= FRAME_MS && steps < MAX_STEPS) {
    pollPads(); nes.frame(); accMs -= FRAME_MS; steps++;
  }
  if (accMs >= FRAME_MS) accMs = 0; // 落後太多直接丟棄，不快轉追趕
}
function togglePause(force) {
  running = force === true ? false : !running;
  $('#pause').textContent = running ? '暫停' : '繼續';
  lastT = 0; accMs = 0;
  if (running) { initAudio(); raf = requestAnimationFrame(frameLoop); } else cancelAnimationFrame(raf);
}
// IndexedDB 本機即時存檔（slot 1），metadata 含 core/rom 版本
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('momo-retro', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('saves', 'readwrite'); t.objectStore('saves').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('saves').objectStore('saves').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
const saveKey = () => `nes:${id}:slot1`;
async function saveState() {
  if (!nes) return;
  const meta = { gameId: id, romSha256: cfg.romSha256, coreId: cfg.core.id, coreVersion: cfg.core.version, slot: 1, updatedAt: new Date().toISOString(), formatVersion: 1, state: nes.toJSON() };
  await idbSet(saveKey(), meta);
  $('#status').textContent = '已存檔（本機），同步中…';
  try {
    const r = await fetch(`/api/retro/${id}/saves/1`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(meta) });
    $('#status').textContent = r.ok ? '已存檔（本機＋雲端）' : '已存檔（本機，雲端失敗）';
  } catch { $('#status').textContent = '已存檔（本機，雲端失敗）'; }
}
async function loadState() {
  if (!nes) return;
  let meta = await idbGet(saveKey()).catch(() => null);
  if (!meta) { try { const r = await fetch(`/api/retro/${id}/saves/1`); if (r.ok) meta = await r.json(); } catch {} }
  if (!meta) { $('#status').textContent = '沒有存檔'; return; }
  if (meta.coreId !== cfg.core.id || meta.coreVersion !== cfg.core.version || (cfg.romSha256 && meta.romSha256 !== cfg.romSha256)) { $('#status').textContent = '存檔版本不相容，未讀取'; return; }
  try { nes.fromJSON(meta.state); $('#status').textContent = '已讀檔'; } catch { $('#status').textContent = '讀檔失敗'; }
}
async function boot() {
  let r;
  try { r = await fetch(`/api/retro/${encodeURIComponent(id)}/config`); } catch { $('#msg').textContent = '連不上，請重新整理。'; return; }
  if (r.status === 401) { location.replace('/?next=' + encodeURIComponent(id)); return; }
  if (!r.ok) { $('#msg').textContent = '找不到這款遊戲。'; return; }
  cfg = await r.json();
  document.title = `${cfg.name}｜MOMO Retro Engine`; $('#title').textContent = cfg.name;
  if (cfg.status !== 'ready') { $('#msg').textContent = `「${cfg.name}」待 ROM，尚未上架可玩。ROM 取得並驗收後會開放。`; $('#status').textContent = '待 ROM'; return; }
  $('#msg').textContent = 'ROM 已就緒，點開始載入。'; $('#start').hidden = false;
}
$('#start').onclick = async () => {
  if (started) return; started = true; $('#start').disabled = true; initAudio();
  try {
    const r = await fetch(`/api/retro/${id}/rom`);
    if (!r.ok) throw new Error('rom');
    const rom = new Uint8Array(await r.arrayBuffer());
    nes = new jsnes.NES({
      // 音訊取樣率對齊 AudioContext，否則 48kHz 裝置播 44.1kHz 樣本會變調/斷續
      sampleRate: AC ? AC.sampleRate : 44100,
      onFrame: fb => { for (let i = 0; i < 256 * 240; i++) buf32[i] = 0xff000000 | fb[i]; ctx2d.putImageData(img, 0, 0); },
      onAudioSample: (l, rgt) => { const next = (rHead + 1) & 16383; if (next !== rTail) { ringL[rHead] = l; ringR[rHead] = rgt; rHead = next; } },
    });
    nes.loadROM(rom);
    $('#overlay').hidden = true;
    for (const b of ['#pause', '#restart', '#save', '#load']) $(b).disabled = false;
    running = true; lastT = 0; accMs = 0; raf = requestAnimationFrame(frameLoop);
  } catch { started = false; $('#start').disabled = false; $('#msg').textContent = 'ROM 載入失敗，請重新整理再試。'; }
};
$('#pause').onclick = () => togglePause();
$('#restart').onclick = () => { if (nes) { nes.reset(); $('#status').textContent = '已重新開始'; } };
$('#save').onclick = saveState; $('#load').onclick = loadState;
$('#vol').oninput = e => { if (gain) gain.gain.value = muted ? 0 : e.target.value / 100; };
$('#mute').onclick = e => { muted = !muted; e.target.textContent = muted ? '取消靜音' : '靜音'; if (gain) gain.gain.value = muted ? 0 : $('#vol').value / 100; };
$('#full').onclick = () => { const el = $('#stage'); document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.(); };
addEventListener('pagehide', () => { running = false; cancelAnimationFrame(raf); releaseAll(); AC?.close(); });
boot();
