# 遊戲庫（game.momowinwin.com）
- 首頁在 `public/`，遊戲清單在 `src/games.js`，登入後才會送出。加新遊戲就加一筆。
- 密碼跟決戰王朝同一組：讀 R2 `dynasty-data` 的 `auth.json`，在決戰王朝改密碼這裡也會跟著變。
- 私人遊戲（`sso: true`）：`/go/<id>` 產生 60 秒通行票 `HMAC(secret, "sso.<id>.<到期時間>")`，遊戲端 `/api/sso` 驗證後給自己的登入 cookie。
- 這個網址以前是 M Battle：`?r=房號` 會轉去 battle.momowinwin.com，並帶上這台裝置的 `bb-` 紀錄。
