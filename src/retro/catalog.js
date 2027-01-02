// MOMO Retro Engine 目錄：單一來源。新增同平台遊戲只需在 RETRO_GAMES 加一筆。
// status: 'pending'（待 ROM/待驗收，不可玩）| 'ready'（ROM 已上私人 R2 且驗收通過）
// ROM 未取得前 romSha256/mapper 保持 null，不得假裝可玩。
export const CORE = { id: 'jsnes', version: '3.1.0', license: 'Apache-2.0' };
const base = [
  { id: 'pacman', region:'JP', status:'ready', mapper:0, romSha256:'254fb93e16d0db63b36ffa3ef1bc5a9e6cf9e9b1de347712d9936fe2ab7b690d', name: '小精靈', originalName: 'Pac-Man', year: 1984, kind: 'FC・迷宮', c: '#1b1b6b', ink: '#ffe600', note: 'Namco 日版 FC 原版。' },
  { id: 'antarctic-adventure', region:'JP', status:'ready', mapper:0, romSha256:'2738200469775773cb67281ca5872eb67b85e2b1e49588f92bc562d8d77e7425', name: '南極大冒險', originalName: 'Antarctic Adventure', year: 1985, kind: 'FC・動作', c: '#155e7a', ink: '#e6f7ff', note: 'けっきょく南極大冒険。' },
  { id: 'ice-climber', region:'JP', status:'ready', mapper:0, romSha256:'de0ff27935752e0b5a7840d1f4ae9fe04f89236be0af79f5554fbf4f1f17d427', name: '敲冰塊', originalName: 'Ice Climber', year: 1985, kind: 'FC・平台', c: '#2a5d8a', ink: '#eaf6ff', note: '任天堂 FC 原版，支援雙人。', players: 2 },
  { id: 'adventure-island', region:'TW', status:'ready', mapper:3, romSha256:'43537128b10f386fd1351e6664c30874e5362f60b7523d2fccc187e15ba611fd', name: '高橋名人冒險島', originalName: 'Adventure Island', year: 1986, kind: 'FC・平台', c: '#2f6b3f', ink: '#fff3c9', note: '高橋名人冒險島（台版）。' },
];
export const RETRO_GAMES = base.map(g => ({
  ...g, platform: 'nes', region: g.region || 'JP', status: g.status || 'pending', players: g.players || 1,
  route: `/retro/${g.id}`, cover: `/art/retro/${g.id}.webp`, icon: `/art/retro/${g.id}-icon.png`,
  romKey: `retro/nes/${g.id}.nes`, romSha256: g.romSha256 || null, mapper: g.mapper ?? null,
}));
export const retroById = id => RETRO_GAMES.find(g => g.id === id) || null;
// 轉成首頁既有卡片格式（向下相容：只加欄位）
export const retroCards = () => RETRO_GAMES.map(g => ({
  id: g.id, name: g.name, url: g.route, retro: true, status: g.status,
  save: '本機即時存檔', kind: g.kind, device: '電腦、手機', c: g.c, ink: g.ink,
  note: g.status === 'ready' ? g.note : `${g.note} 目前待 ROM，尚不可玩。`,
  art: `<rect width="200" height="300" fill="${g.c}"/><text x="100" y="150" font-size="72" text-anchor="middle" fill="${g.ink}">FC</text><text x="100" y="200" font-size="20" text-anchor="middle" fill="${g.ink}">${g.year}</text>`,
}));
