// MOMO Wine Engine catalog：新增 Windows 遊戲只需加一筆設定＋上傳遊戲 zip 到 R2。
// storageKey 沿用各遊戲原 key，絕對不換（換了存檔重置）。
export const WINE_RUNTIMES = {
  // 五款共用同一 TinyCore zip（SHA-256 68190b47…1415，96,729,347 B）
  'tinycore15-wine11': { root: 'wine/runtime/tinycore15-wine11/TinyCore15Wine11.0-web.zip', size: 96729347, sha256: '68190b470ffc5147927166bb1caa061cfda7b3207d1aa4e94bef0a7401fc1415' },
};
// boxedwine 兩種 build：A=4,435,381B（pinball/insaniquarium）B=3,117,350B（nsshaft/pikachu/skuld，依各 shell wasm size 更正）
export const BOXEDWINE_BUILDS = {
  a: { dir: 'wine/runtime/boxedwine-a/', wasmSha256: '3fd9c2592300aa2cddd36b083475b43f104060b253b8c02694772ac24ba8cc4f' },
  b: { dir: 'wine/runtime/boxedwine-b/', wasmSha256: 'adc44242e18b2f03874597df20d6a9d7e84bbc0c2312ea4ef66d8355bf9a93f0' },
};
export const WINE_GAMES = [
  { id: 'pinball', name: '彈珠台', runtime: 'tinycore15-wine11', build: 'a', appKey: 'pinball/assets/fulltilt.zip', overlayKey: 'pinball/assets/pinball-overlay.zip', storageKey: 'pinball-v8', legacyUrl: 'https://pinball.momowinwin.com' },
  { id: 'nsshaft', name: '小朋友下樓梯', runtime: 'tinycore15-wine11', build: 'b', appKey: 'nsshaft/assets/nsshaft-patched-ja5.zip', overlayKey: 'nsshaft/assets/nsshaft-ja-overlay4.zip', p: 'run.bat', storageKey: 'nsshaft-ja4', legacyUrl: 'https://nsshaft.momowinwin.com' },
  { id: 'insaniquarium', name: '瘋狂水族箱 Deluxe', runtime: 'tinycore15-wine11', build: 'a', appKey: 'insaniquarium/assets/insaniquarium-hant25.zip', storageKey: 'insaniquarium-save', legacyUrl: 'https://insaniquarium.momowinwin.com' },
  { id: 'pikachu-volleyball', name: '皮卡丘打排球', runtime: 'tinycore15-wine11', build: 'b', appKey: 'pikachu/assets/pikachu.zip', overlayKey: 'pikachu/assets/pikachu-ja-overlay.zip', p: 'Picaball.exe', storageKey: 'pikachu-ja1', legacyUrl: 'https://pikachu.momowinwin.com' },
  { id: 'skuld', name: '幸運女神打兔子', runtime: 'tinycore15-wine11', build: 'b', appKey: 'skuld/assets/skuld.zip', overlayKey: 'skuld/assets/skuld-ja-overlay.zip', p: 'SKULD.EXE', storageKey: 'skuld-save', legacyUrl: 'https://skuld.momowinwin.com' },
];
export const wineGame = id => WINE_GAMES.find(g => g.id === id) || null;
