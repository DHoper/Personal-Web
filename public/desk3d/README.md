# Koros Studio 3D

第一人稱 3D 版工作室桌面。純靜態檔案，three.js r128 從 CDN 載入，不需要建置。

## 本機執行
需要 HTTP 伺服器（file:// 下 canvas 會被污染）：
```
cd public/desk3d && python3 -m http.server 8770
```
網址後加 `#sunny` / `#cloudy` / `#rain` / `#windy` 可以固定天氣。

## 檔案
- `index.html`：所有 UI（標題、HUD、旁白、打字機問答、暫停選單）與樣式
- `core.js`：renderer、場景、共用工具、`G.node` / `G.swapModel`（換 Blender 模型用）
- `world.js`：房間與所有物件，每個物件用 `G.node(root, id, bind)` 註冊
- `book.js`：可翻頁的書（`G.makeBook`）
- `game.js`：移動、互動、拿起檢視（軌跡球旋轉）、觸控、打字機
- `story.js`：天氣與旁白
- `audio.js`：Web Audio 合成音效
- `data.js`：內容資料（作品、經歷、問答、技能）
- `models.json`：模型 id → glb 路徑，null 代表用程式產生的模型
- `ASSETS.md`：Blender 模型規格
- `a/`：從 2D 版取來的貼圖
