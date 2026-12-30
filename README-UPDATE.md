# MOMO Game Center V2.0 — 沉浸式介面更新包

此包只更新 `public/index.html`、`public/style.css`、`public/app.js` 及新增 `public/art/`。原本 Cloudflare Worker、登入 Cookie、SSO、遊戲網址、R2 認證與遊戲清單 `src/games.js` 保持不變。不要刪除原本 `public` 內的 icon、manifest 或其他檔案。

## 套用方式

1. 在 `nms3194949/game-library` 專案目錄建立分支，備份現有檔案。
2. 將本包 `public/` **合併覆蓋**到專案 `public/`（不要整個刪除舊資料夾）。
3. `npm install`，用 `npx wrangler dev` 進行實際登入、五款遊戲開啟及 SSO 驗收。
4. 確認後 commit/push；若專案已連接 Cloudflare 自動部署，查看部署狀態；否則由原本的 Cloudflare 帳號執行 `npm run deploy`。

## 更新功能

- 電影式 Hero 大圖與逐遊戲切換；小燕子有獨立角色與棋盤背景。
- 金色描邊、木質展架、立體封面與選取光效；其他遊戲使用封面及其模糊背景，後續可替換成獨立 16:9 圖。
- 可用的搜尋、最近遊玩、我的最愛、詳情頁籤、上一款／下一款及鍵盤方向鍵。
- 桌機、平板、手機響應式設計，遊戲架可橫向滑動。
- 更新登入介面，保留 PBKDF2 600,000 次原有算法、API 路由、登入回跳、舊 M Battle 紀錄搬移。
- 收藏和最近開啟時間仍為 localStorage；沒有虛構遊玩時數或即時雲端存檔狀態。
- 封面為核可概念圖裁切的非官方示意插畫；M Battle 改以方塊對戰 SVG，避免原概念圖誤呈為角色戰鬥遊戲。
- 封面為靜態公開資產，未登入也可能直接讀取圖片；若需要隱藏遊戲身份與圖片，應另由 Worker 提供驗證後素材路由。遊戲網址、登入資訊仍不包含在前端資料裡。新增遊戲可透過現有 `g.art` SVG fallback 顯示；完整封面可在 ART 增加對應路徑。

## 測試範圍

附 `tests/preview_server.py` 僅供本地模擬；不是部署內容，也不使用實際密碼。執行 `python tests/preview_server.py` 後開啟 `http://127.0.0.1:8765` 預覽；此測試伺服器僅綁定 localhost。

正式站的登入、SSO、Cloudflare 部署需用實際環境驗收。

本次容器測試：`node --check public/app.js` 通過；獨立 HTML 預覽以 Chromium 驗證五款遊戲、封面切換、搜尋、收藏、最近開啟、存檔詳情、空清單、320/390/768/1024px 響應式無橫向頁面溢出。容器瀏覽器禁止 HTTP localhost 導航，因此完整 HTTP/API 登入測試未執行成功。`tests/check_ui.py` 可於允許本地 HTTP 的環境另行驗收（需 Python playwright 與 Chromium）。`tests/build_preview.py` 與 `tests/check_preview.py` 為獨立預覽製作及測試腳本。
