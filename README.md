# VityGame：零秒行動（ZERO SECOND）

專為手機與瀏覽器打造的 **2D 時間停止動作 Roguelike** 遊戲，靈感源自《零秒（Ascend to ZERO）》的「時間即資源、隨時停止時間規劃走位與爆發清場」核心樂趣，並針對行動裝置小螢幕最佳化大字體 HUD 與雙拇指觸控手感。

## 核心玩法特色
- **30.0 秒倒數即血量與資源**：擊敗敵人掉落時間碎片延長倒數；生命歸零且剩餘時間足夠時，會自動消耗 10 秒觸發「時空逆轉復活」。
- **一鍵時間停止（Time Stop）**：凍結全場敵人、彈幕與倒數計時器，在時停中疊加時空印記或懸停子彈，解除時停瞬間引爆清場。
- **3 位定位鮮明的化身**：
  - **時空行者（Chrono Walker）**：延長時停並於解除瞬間釋放時空震波。
  - **緋櫻劍豪（Sakura Blademaster）**：廣角近戰連斬疊加流血，解除時停引爆全層流血傷害。
  - **鎏金槍手（Gilded Gunslinger）**：雙槍彈幕與額外刷金，時停中子彈懸停蓄力並於解除瞬間高速齊射。
- **12 種技術晶片與詞綴重洗（Reroll）**：升級 3 選 1 構築流派，可消耗局內金幣重洗晶片。
- **ZERO 次元終局與雲端排行**：突破第 5 波 Boss 進入無限 ZERO 次元，搭配 Google 帳號雲端存檔與永久強化。

## 安全與官方套件架構
本專案僅採用官方或業界主流開源套件，並落實金鑰隔離與存取控制：
- **遊戲引擎**：[Phaser 3](https://github.com/phaserjs/phaser) + TypeScript + Vite
- **音效引擎**：[Howler.js](https://github.com/goldfire/howler.js)（全本地程式合成無外鏈安全音效）
- **AI 戰術後端**：Google 原廠 [`@google/genai`](https://github.com/googleapis/js-genai) SDK + Express（所有 API 呼叫皆經後端代理與 Firebase ID Token 驗證）
- **雲端資料庫與驗證**：Firebase Auth（Google 登入）+ Firestore Enterprise + 經審計的 `firestore.rules`

## 本地開發與安全設定
1. 安裝依賴：
   ```bash
   bun install
   # 或 npm install
   ```
2. （選用）若要在本地啟用即時 Gemini AI 戰術建議，請複製 `.env.example` 為 `.env` 並填入你的 `GEMINI_API_KEY`（`.env` 已被 `.gitignore` 嚴格排除，絕不會推送至 GitHub）：
   ```bash
   cp .env.example .env
   ```
3. 建置並啟動伺服器：
   ```bash
   bun run build
   node server.js
   ```
4. 開啟 `http://localhost:8080` 即可遊玩。

## 企劃文件
詳細遊戲設計企劃請見 [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md)（已同步備份至 Google 雲端硬碟 `VityGame/01_企劃與設計文件`）。
