/* =========================================================
   Artisan Optical — Cloud & Local Unified Storage Adapter
   支援三種模式自動無縫切換：
   1. local  : 本機伺服器 (serve.ps1) 直寫硬碟
   2. github : GitHub 雲端直存（手機隨時改字傳濾鏡圖，直接同步全網，全年 $0）
   3. static : 離線草稿模式 + 一鍵匯出 site-data.js
   ========================================================= */

(() => {
  "use strict";

  const CLOUD_CFG_KEY = "artisan_optical_cloud_cfg_v1";

  function loadCloudConfig() {
    const defaults = { provider: "none", owner: "donewhay", repo: "artisan-optical", branch: "main", token: "" };
    try {
      const raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (raw) {
        return Object.assign(defaults, JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return defaults;
  }

  function saveCloudConfig(cfg) {
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
  }

  function clearCloudConfig() {
    localStorage.removeItem(CLOUD_CFG_KEY);
  }

  // UTF-8 安全 Base64 編碼/解碼 (給 GitHub Contents API 使用)
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  // -------------------------------------------------------
  // GitHub REST API Client
  // -------------------------------------------------------
  async function ghRequest(cfg, apiPath, options = {}) {
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${apiPath}`;
    const headers = Object.assign(
      {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${cfg.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      options.headers || {}
    );
    const res = await fetch(url, Object.assign({ cache: "no-store" }, options, { headers }));
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      const rawMsg = (json && json.message) || `GitHub API 錯誤 (${res.status})`;
      if (res.status === 401) {
        throw new Error("Token 無效或已過期，請重新貼上正確的 github_pat_ 金鑰。");
      }
      if (res.status === 403 || /not accessible/i.test(rawMsg)) {
        throw new Error("Token 缺少寫入權限！請回 GitHub Token 設定，確認已勾選 artisan-optical 並將「Contents」設為 Read and write。");
      }
      if (res.status === 404) {
        throw new Error("找不到倉庫或分支，請確認帳號(donewhay)、倉庫名(artisan-optical)與分支(main)拼字正確。");
      }
      throw new Error(`${rawMsg} (HTTP ${res.status})`);
    }
    return json;
  }

  async function ghGetFileSha(cfg, filePath) {
    try {
      const info = await ghRequest(
        cfg,
        `/contents/${filePath}?ref=${encodeURIComponent(cfg.branch || "main")}&_t=${Date.now()}`
      );
      return info && info.sha ? info.sha : null;
    } catch (err) {
      if (String(err.message).includes("找不到") || String(err.message).includes("Not Found") || String(err.message).includes("404")) {
        return null;
      }
      throw err;
    }
  }

  async function ghPutFile(cfg, filePath, base64Content, commitMsg, retry = true) {
    const sha = await ghGetFileSha(cfg, filePath);
    const payload = {
      message: commitMsg,
      content: base64Content,
      branch: cfg.branch || "main",
    };
    if (sha) payload.sha = sha;
    try {
      return await ghRequest(cfg, `/contents/${filePath}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (retry && String(err.message).includes("409")) {
        return ghPutFile(cfg, filePath, base64Content, commitMsg, false);
      }
      throw err;
    }
  }

  // -------------------------------------------------------
  // Unified Storage Adapter API
  // -------------------------------------------------------
  let localServerAvailable = false;

  async function detectMode() {
    // 1. 優先偵測本機伺服器
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const json = await res.json();
      if (json && json.ok) {
        localServerAvailable = true;
      } else {
        localServerAvailable = false;
      }
    } catch {
      localServerAvailable = false;
    }

    const cfg = loadCloudConfig();
    const hasGithub = cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token;

    if (hasGithub) {
      return {
        mode: "github",
        localAvailable: localServerAvailable,
        label: `● 雲端直存已連線（${cfg.owner}/${cfg.repo} · 手機隨時改直接上線）`,
        saveLabel: "發布到雲端官網",
      };
    }
    if (localServerAvailable) {
      return {
        mode: "local",
        localAvailable: true,
        label: "● 本機 Pro 直存模式（寫入本機檔案＋10 版時光機）",
        saveLabel: "儲存並寫入檔案",
      };
    }
    return {
      mode: "static",
      localAvailable: false,
      label: "● 離線草稿模式（設定「☁️ 雲端直存」即可手機直接上線）",
      saveLabel: "存草稿並留快照",
    };
  }

  async function testGithubConnection(cfg) {
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      throw new Error("請填寫完整的 GitHub 帳號、倉庫名稱與 Token");
    }
    const repoInfo = await ghRequest(cfg, "");
    const perms = repoInfo.permissions || {};
    if (perms.push === false) {
      throw new Error("此 Token 只有讀取權限，請確認已開啟 Contents: Read & Write");
    }
    return {
      ok: true,
      fullName: repoInfo.full_name,
      defaultBranch: repoInfo.default_branch || "main",
      private: !!repoInfo.private,
    };
  }

  // 儲存網站資料（依模式寫入 GitHub 雲端 / 本機硬碟 / 雙寫）
  async function saveSiteData(dataObj) {
    const jsonText = JSON.stringify(dataObj, null, 2);
    const stamp = new Date().toLocaleString("zh-TW", { hour12: false });
    const jsFileText = `/* Artisan Optical Site CMS Data - Updated ${stamp} */\nwindow.ARTISAN_DATA = ${jsonText};\n`;
    const cfg = loadCloudConfig();

    // 若同時開著本機伺服器，順手也同步備份回本機硬碟！
    if (localServerAvailable) {
      try {
        await fetch("/api/save-data", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: jsonText,
        });
      } catch {
        // ignore local mirror error
      }
    }

    // GitHub 雲端發布
    if (cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token) {
      const b64 = utf8ToBase64(jsFileText);
      const res = await ghPutFile(cfg, "data/site-data.js", b64, `chore(cms): update site content (${stamp})`);
      return {
        ok: true,
        mode: "github",
        commitSha: res && res.commit ? res.commit.sha.slice(0, 7) : "",
        message: "✅ 已發布至雲端！約 20–40 秒後全網客人手機將自動更新",
      };
    }

    if (localServerAvailable) {
      return {
        ok: true,
        mode: "local",
        message: "✅ 已永久寫入本機 data/site-data.js 並留存時光機快照！",
      };
    }

    return {
      ok: false,
      mode: "static",
      message: "已暫存本機草稿（欲直接同步上線，請至「☁️ 雲端直存」完成設定或匯出檔案）",
    };
  }

  // 上傳圖片（壓縮後 JPEG DataURL → 寫入 GitHub 或本機）
  async function uploadImage(dataUrl) {
    const match = String(dataUrl).match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/);
    if (!match) throw new Error("不支援的圖片格式");
    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const rawBase64 = match[2];
    const cfg = loadCloudConfig();

    // GitHub 雲端直傳
    if (cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token) {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const fileName = `img_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}_${Math.floor(100 + Math.random() * 900)}.${ext}`;
      const relPath = `assets/images/uploads/${fileName}`;
      await ghPutFile(cfg, relPath, rawBase64, `chore(media): upload ${fileName}`);

      // GitHub Pages 部署需約 20-30 秒，回傳 raw.githubusercontent 讓管理員立刻預覽不會破圖，
      // 同時 dataUrl 當下快取，正式相對路徑於下一次頁面載入直接使用
      return {
        ok: true,
        path: relPath,
        previewUrl: `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch || "main"}/${relPath}`,
        mode: "github",
      };
    }

    // 本機直傳
    if (localServerAvailable) {
      const res = await fetch("/api/upload-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl }),
      });
      const json = await res.json();
      if (json.ok && json.path) {
        return { ok: true, path: json.path, previewUrl: json.path, mode: "local" };
      }
    }

    // 離線回傳 DataURL
    return { ok: true, path: dataUrl, previewUrl: dataUrl, mode: "static" };
  }

  // 列出店內圖片庫（支援 GitHub 雲端 / 本機 / 內建）
  async function listMedia(builtinList) {
    const cfg = loadCloudConfig();
    if (cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token) {
      const results = [];
      try {
        const uploads = await ghRequest(cfg, `/contents/assets/images/uploads?ref=${encodeURIComponent(cfg.branch || "main")}`);
        if (Array.isArray(uploads)) {
          uploads
            .filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f.name))
            .reverse()
            .forEach((f) => {
              results.push({
                path: f.path,
                previewUrl: f.download_url || f.path,
                name: f.name,
                group: "uploads",
                deletable: true,
                sha: f.sha,
              });
            });
        }
      } catch {
        // uploads 資料夾尚未建立時忽略
      }
      builtinList.forEach((b) => results.push(Object.assign({ previewUrl: b.path }, b)));
      return results;
    }

    if (localServerAvailable) {
      try {
        const res = await fetch("/api/media", { cache: "no-store" });
        const json = await res.json();
        if (json.ok && Array.isArray(json.items)) {
          return json.items.map((x) => Object.assign({ previewUrl: x.path }, x));
        }
      } catch {
        // fallback
      }
    }

    return builtinList.map((b) => Object.assign({ previewUrl: b.path }, b));
  }

  // 刪除已上傳圖片
  async function deleteImage(relPath) {
    const cfg = loadCloudConfig();
    if (cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token) {
      const sha = await ghGetFileSha(cfg, relPath);
      if (!sha) return { ok: true };
      await ghRequest(cfg, `/contents/${relPath}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `chore(media): remove ${relPath}`,
          sha,
          branch: cfg.branch || "main",
        }),
      });
      return { ok: true };
    }
    if (localServerAvailable) {
      await fetch("/api/delete-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath }),
      });
      return { ok: true };
    }
    return { ok: false };
  }

  // 取得雲端 / 本機歷史版本時光機
  async function listHistory() {
    const cfg = loadCloudConfig();
    if (cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token) {
      try {
        const commits = await ghRequest(
          cfg,
          `/commits?path=data/site-data.js&sha=${encodeURIComponent(cfg.branch || "main")}&per_page=10`
        );
        if (Array.isArray(commits)) {
          return {
            source: "github",
            items: commits.map((c) => ({
              id: c.sha,
              time: new Date(c.commit.committer.date).toLocaleString("zh-TW", { hour12: false }),
              meta: `GitHub 雲端版本 · ${c.sha.slice(0, 7)}`,
            })),
          };
        }
      } catch {
        // fallback below
      }
    }

    if (localServerAvailable) {
      try {
        const res = await fetch("/api/history", { cache: "no-store" });
        const json = await res.json();
        if (json.ok && Array.isArray(json.history)) {
          return {
            source: "local",
            items: json.history.map((h) => ({
              id: h.id,
              time: h.time,
              meta: `${h.id} · ${h.sizeKB} KB`,
            })),
          };
        }
      } catch {
        // fallback
      }
    }
    return { source: "browser", items: [] };
  }

  // 從雲端 Commit 或本機快照還原
  async function restoreHistory(source, id) {
    const cfg = loadCloudConfig();
    if (source === "github" && cfg.provider === "github") {
      const fileObj = await ghRequest(cfg, `/contents/data/site-data.js?ref=${encodeURIComponent(id)}`);
      const jsText = base64ToUtf8(fileObj.content || "");
      const eqIdx = jsText.indexOf("window.ARTISAN_DATA");
      if (eqIdx === -1) throw new Error("無法解析此歷史版本內容");
      const firstBrace = jsText.indexOf("{", eqIdx);
      const lastBrace = jsText.lastIndexOf("}");
      const dataObj = JSON.parse(jsText.slice(firstBrace, lastBrace + 1));
      await saveSiteData(dataObj);
      return dataObj;
    }

    if (source === "local") {
      const res = await fetch("/api/restore-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const rj = await res.json();
      if (rj.ok && rj.data) return rj.data;
      throw new Error("還原失敗");
    }
    throw new Error("不支援的還原來源");
  }

  // 若為剛設定雲端直存的管理員手機，可一鍵拉取雲端最新 data/site-data.js（繞過 CDN 快取）
  async function pullLatestFromCloud() {
    const cfg = loadCloudConfig();
    if (cfg.provider !== "github" || !cfg.owner || !cfg.repo || !cfg.token) {
      throw new Error("尚未設定 GitHub 雲端連線");
    }
    const fileObj = await ghRequest(cfg, `/contents/data/site-data.js?ref=${encodeURIComponent(cfg.branch || "main")}`);
    const jsText = base64ToUtf8(fileObj.content || "");
    const firstBrace = jsText.indexOf("{", jsText.indexOf("window.ARTISAN_DATA"));
    const lastBrace = jsText.lastIndexOf("}");
    return JSON.parse(jsText.slice(firstBrace, lastBrace + 1));
  }

  window.ArtisanCloud = {
    loadConfig: loadCloudConfig,
    saveConfig: saveCloudConfig,
    clearConfig: clearCloudConfig,
    detectMode,
    testGithubConnection,
    saveSiteData,
    uploadImage,
    listMedia,
    deleteImage,
    listHistory,
    restoreHistory,
    pullLatestFromCloud,
  };
})();
