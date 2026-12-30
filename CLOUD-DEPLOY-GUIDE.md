# 職人眼鏡 Artisan Optical — 全年 $0 免費上線與「手機雲端直存」操作指南

這份指南教您在 **3–5 分鐘內**把官方網站免費放上全球高速主機，並且讓老闆／店員**直接拿手機隨時改文字、換新框濾鏡照、開關活動，按一下就同步更新全網**（免開電腦、免手動覆蓋檔案）。

---

## 第一步：把網站免費發布上網（GitHub Pages，全年 $0）

1. 前往 [https://github.com](https://github.com) 登入（或免費註冊帳號）。
2. 點擊右上角 **`+`** → **New repository（建立新倉庫）**：
   - Repository name 填例如：`artisan-optical`
   - 選擇 **Public（公開）**
   - 點擊 **Create repository**
3. 把本資料夾（`artisan-optical-mobile`）內的所有檔案上傳到這個倉庫（可用網頁介面 `uploading an existing file` 直接拖曳，或使用 Git 推送；`serve.ps1` 可留著供本機測試，不影響線上運作）。
4. 到該倉庫的 **Settings** → 左側選單 **Pages**：
   - Source 選 `Deploy from a branch`
   - Branch 選 `main`、資料夾選 `/ (root)`，按 **Save**。
5. 等約 1 分鐘，頁面頂端會出現您的正式 HTTPS 網址，例如：
   `https://您的帳號.github.io/artisan-optical/`
   （以後也能貼在 FB 粉專、Google 商家「網站」欄位，或印成店內 QR Code 立牌！）

---

## 第二步：申請一把專屬安全金鑰（Fine-grained Token，僅限此網站）

1. 登入 GitHub，點右上角頭像 → **Settings** → 左側最下方 **Developer settings** → **Personal access tokens** → **Fine-grained tokens**。
2. 點擊 **Generate new token**：
   - Token name：填 `artisan-mobile-cms`
   - Expiration：可選 `No expiration` 或 `1 year`
   - Repository access：選 **Only select repositories** → 只勾選剛建立的 `artisan-optical`（最安全！）
   - Permissions → **Repository permissions** → 找到 **Contents**，改為 **Read and write**。
3. 滑到最下方點 **Generate token**，**立刻複製**那串 `github_pat_...` 金鑰。

---

## 第三步：在官網開啟「☁️ 雲端直存」（設定一次即可！）

1. 用電腦或手機打開您的正式官網網址並加上 `#admin`，例如：
   `https://您的帳號.github.io/artisan-optical/#admin`
2. 切換到 **`☁️ 雲端直存`** 分頁，填入：
   - **GitHub 帳號**：您的 GitHub 使用者名稱
   - **倉庫名稱**：`artisan-optical`
   - **分支名稱**：`main`
   - **Access Token**：貼上剛剛複製的 `github_pat_...`
3. 點擊 **「測試並啟用連線」**，看到綠色 `✅ 連線成功` 就大功告成了！

> 💡 **給另一支手機或店員快速綁定**：在已綁定的電腦上點 **「📱 複製手機快速綁定碼」**，傳給自己或店長手機，貼進手機後台的「一鍵綁定」欄位就能秒綁定（金鑰只存在自己的裝置裡，顧客完全看不到）。

---

## 第四步：日常怎麼用手機更新官網？

1. 手機打開 `您的官網網址/#admin`（或長按左上角 Logo 1.4 秒）。
2. 想改什麼直接改：
   - 改頂部活動公告／設定倒數截止日
   - 新增 IG 限動圈／用「圖庫／濾鏡」直接拍新鏡框、套日韓奶油濾鏡上傳
   - 換四季主題色、暗黑模式、改價格、加連假公休日
3. 點下方紅色按鈕 **「發布到雲端官網」**：
   - 系統會自動上傳新圖片並更新 `data/site-data.js`。
   - 約 **20–40 秒**後，所有客人打開手機就會看到最新官網！
   - 每次發布都會在 **「安全與時光機」** 留下雲端歷史紀錄，改壞隨時一鍵回復！

---

## 安全建議（上線前 10 秒完成）

- 進後台 **`安全與時光機`** 分頁：
  1. 開啟 **「老闆 PIN 碼保護」** 並改成您的專屬 4–8 位密碼。
  2. 勾選 **「隱藏頁尾老闆管理後台按鈕」**（以後改用網址 `#admin` 或長按左上角 Logo 1.4 秒進入），確保前台對客人呈現 100% 純粹精品感！
