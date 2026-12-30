# VityGame：零秒行動（ZERO SECOND）v2.0

專為**手機直式雙手**打造的 **2.5D 斜俯視體素時間停止動作 Roguelike** 遊戲，以 `Three.js` 呈現立體科幻地牢房間、紅區攻擊預警、雙主動技能時停連招、6 種 3D 實體武器刷寶與分支傳送門推進體驗。

## v2.0 核心特色
- **真 2.5D 斜俯視體素戰場**：立體地牢牆壁與掩體柱、動態陰影、3D 體素英雄與機甲敵人、擊殺 3D 方塊爆碎彈跳與 Hitstop 打擊頓幀。
- **房間推進 + 3D 傳送門路線抉擇**：每間房清怪奪取時間獎勵後開啟北方發光傳送門，自由選擇「軍械武器庫 / 晶片實驗室 / 菁英時空室 / 艾昂補給站（安全暫停時間商店） / BOSS 審判間」。
- **紅區預警 + 雙主動技時停爆發**：敵人重錘紅圈、狙擊雷射紅線與 Boss 十字光束皆有清晰預警，隨時開啟「時停」定格全場並連放 2 招主動技疊印記，解除瞬間爆碎清房。
- **6 種實體 3D 武器刷寶**：時空雙刃、緋櫻太刀、鎏金雙槍、破界重劍、量子磁軌砲、霜月浮游機，4 階稀有度與隨機詞綴，換裝立即改變手中 3D 武器與打法。
- **手機直式雙手最佳化**：底部左手虛擬搖桿 + 右手四鍵弧形操作區（雙技能 / 閃避 / 時停環），電腦支援 `WASD`、`空白鍵`（時停）、`Shift`（閃避）、`J / K`（雙技能）、`E`（進傳送門）。

## 安全開源與官方套件架構
- **2.5D 引擎**：[Three.js](https://github.com/mrdoob/three.js) + TypeScript + Vite
- **音效庫**：[Howler.js](https://github.com/goldfire/howler.js)（全本地合成安全音效）
- **AI 戰術後端**：Google 原廠 [`@google/genai`](https://github.com/googleapis/js-genai) SDK + Express + Firebase Admin SDK
- **雲端驗證與存檔**：Firebase Auth（Google 登入）+ Firestore Enterprise（經審計的 `firestore.rules`）

## 本地開發
```bash
bun install
bun run build
node server.js
```
（選用）複製 `.env.example` 為 `.env` 填入 `GEMINI_API_KEY` 即可於本地啟用即時 Gemini 模型戰術分析；`.env` 已被 `.gitignore` 嚴格排除。
