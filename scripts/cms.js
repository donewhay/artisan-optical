/* =========================================================
   Artisan Optical — Pro Visual CMS Workbench (v2.0)
   1. 電腦左編輯、右即時手機預覽雙欄工作台
   2. 全站 8 大分頁無死角編輯 + 章節開關排序 + 四季換膚
   3. 圖片素材庫 + 日韓濾鏡工作坊 (Canvas 即時調色壓縮)
   4. 老闆 PIN 碼鎖定 + 版本時光機 (10 版自動快照) + JSON 備份
   ========================================================= */

(() => {
  "use strict";

  const LOCAL_HISTORY_KEY = "artisan_optical_local_history_v2";
  const PIN_SESSION_KEY = "artisan_optical_pin_unlocked";

  const cmsModal = document.getElementById("cmsModal");
  const cmsBody = document.getElementById("cmsBody");
  const cmsModeBadge = document.getElementById("cmsModeBadge");
  const cmsSaveBtn = document.getElementById("cmsSaveBtn");
  const cmsExportBtn = document.getElementById("cmsExportBtn");
  const cmsResetBtn = document.getElementById("cmsResetBtn");

  // PIN Lock elements
  const pinModal = document.getElementById("pinModal");
  const pinForm = document.getElementById("pinForm");
  const pinInput = document.getElementById("pinInput");
  const pinError = document.getElementById("pinError");

  // Image Studio elements
  const studioModal = document.getElementById("imageStudioModal");
  const studioBody = document.getElementById("studioBody");

  let activeTab = "stories";
  let storageMode = "static"; // "github" | "local" | "static"
  let studioCallback = null;
  let studioTab = "library";
  let studioRawImage = null;
  let studioPreset = "cream";
  let studioBrightness = 103;
  let studioContrast = 100;

  const BUILTIN_MEDIA = [
    { path: "assets/images/brand-logo-circle.png", name: "brand-logo-circle.png", group: "builtin", deletable: false },
    { path: "assets/images/brand-artisan-select.png", name: "brand-artisan-select.png", group: "builtin", deletable: false },
    { path: "assets/images/brand-wordmark.png", name: "brand-wordmark.png", group: "builtin", deletable: false },
    { path: "assets/images/hero-lifestyle.jpg", name: "hero-lifestyle.jpg", group: "builtin", deletable: false },
    { path: "assets/images/frame-rosegold-front.jpg", name: "frame-rosegold-front.jpg", group: "builtin", deletable: false },
    { path: "assets/images/lens-hoya-side.jpg", name: "lens-hoya-side.jpg", group: "builtin", deletable: false },
    { path: "assets/images/frame-tortoise-front.jpg", name: "frame-tortoise-front.jpg", group: "builtin", deletable: false },
    { path: "assets/images/lens-tortoise-side.jpg", name: "lens-tortoise-side.jpg", group: "builtin", deletable: false },
    { path: "assets/images/space-main.jpg", name: "space-main.jpg", group: "builtin", deletable: false },
    { path: "assets/images/space-wood-wall.jpg", name: "space-wood-wall.jpg", group: "builtin", deletable: false },
    { path: "assets/images/frames-table-strip.jpg", name: "frames-table-strip.jpg", group: "builtin", deletable: false },
    { path: "assets/images/store-door-sign.jpg", name: "store-door-sign.jpg", group: "builtin", deletable: false },
  ];

  // -------------------------------------------------------
  // Helpers
  // -------------------------------------------------------
  function escAttr(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function moveItem(arr, index, delta) {
    const next = index + delta;
    if (next < 0 || next >= arr.length) return false;
    const [item] = arr.splice(index, 1);
    arr.splice(next, 0, item);
    return true;
  }

  function cloneItem(arr, index) {
    const copy = JSON.parse(JSON.stringify(arr[index]));
    if (copy.id) copy.id = `${copy.id}_${Date.now().toString().slice(-4)}`;
    if (copy.label) copy.label += " (複製)";
    else if (copy.title) copy.title += " (複製)";
    else if (copy.name) copy.name += " (複製)";
    arr.splice(index + 1, 0, copy);
  }

  function isDateExpired(dateStr) {
    if (!dateStr) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(`${dateStr}T23:59:59`).getTime() < today.getTime();
  }

  function syncAndRender(reRenderCms = false) {
    const data = window.ArtisanApp.getData();
    window.ArtisanApp.applyData(data, true);
    if (reRenderCms) renderCmsTab();
  }

  // -------------------------------------------------------
  // Unified Storage Mode Detection (GitHub 雲端 / 本機 / 離線)
  // -------------------------------------------------------
  async function checkLocalServer() {
    const info = await window.ArtisanCloud.detectMode();
    storageMode = info.mode;
    cmsModeBadge.textContent = info.label;
    cmsModeBadge.classList.toggle("is-static", info.mode === "static");
    cmsSaveBtn.textContent = info.saveLabel;
  }

  function requestOpenCms() {
    const data = window.ArtisanApp.getData();
    const sec = data.security || {};
    if (sec.pinEnabled && sec.pin && sessionStorage.getItem(PIN_SESSION_KEY) !== "1") {
      pinInput.value = "";
      pinError.textContent = "";
      pinModal.classList.add("is-open");
      setTimeout(() => pinInput.focus(), 100);
      return;
    }
    openCms();
  }

  function openCms() {
    window.ArtisanApp.closeAllSheets();
    document.body.classList.add("is-cms-split");
    cmsModal.classList.add("is-open");
    if (window.innerWidth < 980) {
      document.body.style.overflow = "hidden";
    }
    renderCmsTab();
    checkLocalServer();
  }

  function closeCms() {
    cmsModal.classList.remove("is-open");
    document.body.classList.remove("is-cms-split");
    document.body.style.overflow = "";
    if (window.location.hash === "#admin") {
      history.replaceState(null, "", window.location.pathname);
    }
  }

  pinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const sec = window.ArtisanApp.getData().security || {};
    if (pinInput.value.trim() === String(sec.pin || "8888")) {
      sessionStorage.setItem(PIN_SESSION_KEY, "1");
      pinModal.classList.remove("is-open");
      openCms();
    } else {
      pinError.textContent = "PIN 碼不正確，請再試一次";
      pinInput.select();
    }
  });
  document.getElementById("cancelPinBtn").addEventListener("click", () => pinModal.classList.remove("is-open"));

  document.querySelectorAll("[data-open-cms]").forEach((btn) => btn.addEventListener("click", requestOpenCms));
  document.getElementById("closeCmsBtn").addEventListener("click", closeCms);
  cmsModal.addEventListener("click", (e) => {
    if (e.target === cmsModal && window.innerWidth < 980) closeCms();
  });

  // 長按 Logo 1.4 秒開啟後台
  let logoTimer = null;
  const logoEl = document.getElementById("brandLogoTrigger");
  logoEl.addEventListener("pointerdown", () => {
    logoTimer = setTimeout(() => {
      requestOpenCms();
      window.ArtisanApp.showToast("已透過長按 Logo 呼叫老闆工作台");
    }, 1400);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => logoEl.addEventListener(ev, () => clearTimeout(logoTimer)));

  if (window.location.hash === "#admin") requestOpenCms();
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#admin") requestOpenCms();
  });

  document.querySelectorAll("[data-cms-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-cms-tab]").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      activeTab = tab.dataset.cmsTab;
      renderCmsTab();
    });
  });

  // -------------------------------------------------------
  // Image Studio (店內圖片素材庫 + 日韓濾鏡工作坊)
  // -------------------------------------------------------
  function openImageStudio(onPick) {
    studioCallback = onPick;
    studioTab = "library";
    studioRawImage = null;
    studioPreset = "cream";
    studioBrightness = 103;
    studioContrast = 100;
    document.querySelectorAll("[data-studio-tab]").forEach((t) => t.classList.toggle("is-active", t.dataset.studioTab === "library"));
    studioModal.classList.add("is-open");
    renderStudioTab();
  }

  function closeImageStudio() {
    studioModal.classList.remove("is-open");
  }

  document.getElementById("closeStudioBtn").addEventListener("click", closeImageStudio);
  studioModal.addEventListener("click", (e) => {
    if (e.target === studioModal) closeImageStudio();
  });
  document.querySelectorAll("[data-studio-tab]").forEach((t) => {
    t.addEventListener("click", () => {
      studioTab = t.dataset.studioTab;
      document.querySelectorAll("[data-studio-tab]").forEach((x) => x.classList.toggle("is-active", x.dataset.studioTab === studioTab));
      renderStudioTab();
    });
  });

  async function renderStudioTab() {
    if (studioTab === "library") {
      studioBody.innerHTML = `<p style="font-size:12px;color:var(--ink-muted);text-align:center;padding:24px 0;">正在掃描店內圖片庫...</p>`;
      const items = await window.ArtisanCloud.listMedia(BUILTIN_MEDIA);
      studioBody.innerHTML = `
        <p style="font-size:11.5px;color:var(--ink-secondary);margin-bottom:10px;">點選任意圖片即可直接套用；若要傳新照片並套用日韓濾鏡，請切換右側分頁。</p>
        <div class="media-grid">
          ${items
            .map(
              (m) => `
            <div class="media-tile" data-pick-img="${escAttr(m.path)}">
              <img src="${escAttr(m.previewUrl || m.path)}" alt="${escAttr(m.name)}" loading="lazy" />
              <span class="media-tile__tag">${m.group === "uploads" ? "上傳" : "內建"} · ${escAttr(m.name)}</span>
              ${m.deletable ? `<button type="button" class="media-tile__del" data-del-media="${escAttr(m.path)}" title="刪除此上傳圖">×</button>` : ""}
            </div>
          `
            )
            .join("")}
        </div>
      `;

      studioBody.querySelectorAll("[data-pick-img]").forEach((tile) => {
        tile.addEventListener("click", (e) => {
          if (e.target.closest("[data-del-media]")) return;
          if (studioCallback) studioCallback(tile.dataset.pickImg);
          closeImageStudio();
          window.ArtisanApp.showToast("已套用圖庫照片！");
        });
      });

      studioBody.querySelectorAll("[data-del-media]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!window.confirm("確定要刪除這張已上傳的舊照片嗎？")) return;
          try {
            await window.ArtisanCloud.deleteImage(btn.dataset.delMedia);
            window.ArtisanApp.showToast("已刪除舊照片");
            renderStudioTab();
          } catch (err) {
            window.ArtisanApp.showToast(`刪除失敗：${err.message}`);
          }
        });
      });
    } else {
      studioBody.innerHTML = `
        <div class="filter-canvas-wrap" id="filterCanvasWrap">
          ${studioRawImage ? `<canvas id="filterPreviewCanvas"></canvas>` : `<div style="text-align:center;color:var(--ink-muted);font-size:12px;padding:16px;">請點擊下方選擇手機或電腦照片<br/>支援即時套用日韓精品調色濾鏡</div>`}
        </div>
        <div style="margin-bottom:12px;">
          <label class="btn btn--outline" style="width:100%;cursor:pointer;">
            📷 挑選新照片（JPG / PNG / WebP）
            <input type="file" id="studioFileInput" accept="image/*" style="display:none;" />
          </label>
        </div>
        <div class="cms-field">
          <label>日韓精品濾鏡（一鍵統一官網質感）</label>
          <div class="filter-presets">
            <button type="button" class="filter-preset-btn ${studioPreset === "none" ? "is-active" : ""}" data-preset="none">原圖清晰</button>
            <button type="button" class="filter-preset-btn ${studioPreset === "cream" ? "is-active" : ""}" data-preset="cream">奶油暖木</button>
            <button type="button" class="filter-preset-btn ${studioPreset === "seoul" ? "is-active" : ""}" data-preset="seoul">韓系冷白</button>
            <button type="button" class="filter-preset-btn ${studioPreset === "film" ? "is-active" : ""}" data-preset="film">復古膠片</button>
          </div>
        </div>
        <div class="cms-grid-2">
          <div class="cms-field">
            <label>亮度：<span id="briVal">${studioBrightness}%</span></label>
            <input type="range" id="studioBri" min="80" max="125" value="${studioBrightness}" class="range-input" style="margin:4px 0;" />
          </div>
          <div class="cms-field">
            <label>對比：<span id="conVal">${studioContrast}%</span></label>
            <input type="range" id="studioCon" min="80" max="130" value="${studioContrast}" class="range-input" style="margin:4px 0;" />
          </div>
        </div>
        <button type="button" class="btn btn--seal" id="studioApplyUploadBtn" style="width:100%;margin-top:6px;" ${studioRawImage ? "" : "disabled"}>
          套用濾鏡並上傳使用 →
        </button>
      `;

      studioBody.querySelector("#studioFileInput").addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            studioRawImage = img;
            renderStudioTab();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });

      studioBody.querySelectorAll("[data-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          studioPreset = btn.dataset.preset;
          studioBody.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("is-active", b.dataset.preset === studioPreset));
          drawFilteredCanvas();
        });
      });

      studioBody.querySelector("#studioBri").addEventListener("input", (e) => {
        studioBrightness = Number(e.target.value);
        studioBody.querySelector("#briVal").textContent = `${studioBrightness}%`;
        drawFilteredCanvas();
      });
      studioBody.querySelector("#studioCon").addEventListener("input", (e) => {
        studioContrast = Number(e.target.value);
        studioBody.querySelector("#conVal").textContent = `${studioContrast}%`;
        drawFilteredCanvas();
      });

      studioBody.querySelector("#studioApplyUploadBtn").addEventListener("click", async () => {
        const canvas = document.getElementById("filterPreviewCanvas");
        if (!canvas) return;
        const btn = studioBody.querySelector("#studioApplyUploadBtn");
        btn.disabled = true;
        btn.textContent = "正在上傳圖片...";
        try {
          const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
          const uploaded = await window.ArtisanCloud.uploadImage(dataUrl);
          if (studioCallback) studioCallback(uploaded.path);
          closeImageStudio();
          window.ArtisanApp.showToast(
            uploaded.mode === "github"
              ? "✅ 照片已濾鏡調色並直傳至雲端圖庫！"
              : "✅ 已完成日韓濾鏡調色並套用！"
          );
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "套用濾鏡並上傳使用 →";
          window.ArtisanApp.showToast(`上傳失敗：${err.message}`);
        }
      });

      if (studioRawImage) drawFilteredCanvas();
    }
  }

  function drawFilteredCanvas() {
    const canvas = document.getElementById("filterPreviewCanvas");
    if (!canvas || !studioRawImage) return;
    const maxW = 1100;
    const scale = Math.min(1, maxW / studioRawImage.width);
    const w = Math.round(studioRawImage.width * scale);
    const h = Math.round(studioRawImage.height * scale);
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    let presetFilter = "";
    if (studioPreset === "cream") presetFilter = "saturate(0.9) sepia(0.14)";
    else if (studioPreset === "seoul") presetFilter = "saturate(0.84) hue-rotate(-6deg)";
    else if (studioPreset === "film") presetFilter = "saturate(0.88) sepia(0.22)";

    ctx.filter = `brightness(${studioBrightness}%) contrast(${studioContrast}%) ${presetFilter}`.trim();
    ctx.drawImage(studioRawImage, 0, 0, w, h);
    ctx.filter = "none";

    // 微量氛圍色罩
    if (studioPreset === "cream") {
      ctx.fillStyle = "rgba(247, 238, 224, 0.08)";
      ctx.fillRect(0, 0, w, h);
    } else if (studioPreset === "seoul") {
      ctx.fillStyle = "rgba(220, 234, 248, 0.08)";
      ctx.fillRect(0, 0, w, h);
    } else if (studioPreset === "film") {
      ctx.fillStyle = "rgba(232, 206, 178, 0.1)";
      ctx.fillRect(0, 0, w, h);
    }
  }

  // 共用圖片欄位 HTML 元件
  function imgPickerHtml(value, attrName) {
    return `
      <div class="cms-img-row">
        <img class="cms-thumb" src="${escAttr(value)}" alt="" />
        <input class="cms-input" ${attrName} value="${escAttr(value)}" />
        <button type="button" class="cms-upload-label" data-studio-trigger="${escAttr(attrName)}">圖庫／濾鏡</button>
      </div>
    `;
  }

  // -------------------------------------------------------
  // 8 大分頁渲染控制器
  // -------------------------------------------------------
  function renderCmsTab() {
    const data = window.ArtisanApp.getData();
    if (activeTab === "stories") renderStoriesEditor(data);
    else if (activeTab === "showcase") renderShowcaseEditor(data);
    else if (activeTab === "design") renderDesignEditor(data);
    else if (activeTab === "general") renderGeneralEditor(data);
    else if (activeTab === "lookbook") renderLookbookEditor(data);
    else if (activeTab === "plans") renderPlansEditor(data);
    else if (activeTab === "atelier") renderAtelierEditor(data);
    else if (activeTab === "contacts") renderContactsAndReviewsEditor(data);
    else if (activeTab === "cloud") renderCloudSyncEditor();
    else if (activeTab === "security") renderSecurityAndHistoryEditor(data);
  }

  // ===== TAB 1.5: 🎞️ 黃金動態焦點櫥窗帶 (取代刻度條，可隨時換圖檔與文字) =====
  function renderShowcaseEditor(data) {
    const sc = data.showcaseStrip;
    const items = sc.items || [];
    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head"><strong>🎞️ 首頁按鈕下方・動態焦點櫥窗設定</strong></div>
        <label class="cms-toggle-row">
          <span>顯示動態焦點櫥窗帶</span>
          <input type="checkbox" id="scEnabled" ${sc.enabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent-seal);" />
        </label>
        <div class="cms-field">
          <label>動態展現方式（3 種風格即時切換）</label>
          <div class="seg-pills">
            <button type="button" class="seg-pill ${sc.mode === "marquee" ? "is-active" : ""}" data-sc-mode="marquee">圖文跑馬卡片</button>
            <button type="button" class="seg-pill ${sc.mode === "carousel" ? "is-active" : ""}" data-sc-mode="carousel">寬幅海報輪播</button>
            <button type="button" class="seg-pill ${sc.mode === "ticker" ? "is-active" : ""}" data-sc-mode="ticker">極簡文字膠囊</button>
          </div>
        </div>
        <div class="cms-field" style="margin-bottom:0;">
          <label>動態輪播／滑動速度</label>
          <div class="seg-pills">
            <button type="button" class="seg-pill ${sc.speed === "slow" ? "is-active" : ""}" data-sc-speed="slow">優雅慢速</button>
            <button type="button" class="seg-pill ${sc.speed === "normal" ? "is-active" : ""}" data-sc-speed="normal">標準順暢</button>
            <button type="button" class="seg-pill ${sc.speed === "fast" ? "is-active" : ""}" data-sc-speed="fast">活力快速</button>
          </div>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <span style="font-size:12px;color:var(--ink-secondary);">共 ${items.length} 則動態櫥窗項目（支援換圖檔＋點擊跳轉）</span>
        <button type="button" class="cms-mini-btn" id="addScItemBtn">＋ 新增櫥窗項目</button>
      </div>

      ${items
        .map(
          (it, i) => `
        <div class="cms-card">
          <div class="cms-card__head">
            <strong>#${i + 1} ${escAttr(it.title)}</strong>
            <div class="cms-action-group">
              <button type="button" class="cms-icon-btn" data-mv-sc="${i}:-1">↑</button>
              <button type="button" class="cms-icon-btn" data-mv-sc="${i}:1">↓</button>
              <button type="button" class="cms-icon-btn" data-cp-sc="${i}">⧉</button>
              <button type="button" class="cms-icon-btn cms-mini-btn--danger" data-del-sc="${i}">✕</button>
            </div>
          </div>
          <div class="cms-field">
            <label>展示圖片／活動海報（留空則僅顯示文字）</label>
            ${imgPickerHtml(it.image || "", `data-sc-it="${i}" data-k="image"`)}
          </div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>小徽章（如 HOT / NEW）</label><input class="cms-input" data-sc-it="${i}" data-k="badge" value="${escAttr(it.badge)}" /></div>
            <div class="cms-field">
              <label>點擊後動作</label>
              <select class="cms-select" data-sc-it="${i}" data-k="action">
                <option value="scroll" ${it.action === "scroll" ? "selected" : ""}>滑動至站內區塊</option>
                <option value="booking" ${it.action === "booking" ? "selected" : ""}>直接打開預約表單</option>
                <option value="link" ${it.action === "link" ? "selected" : ""}>開啟外部連結</option>
              </select>
            </div>
          </div>
          <div class="cms-field"><label>主標題</label><input class="cms-input" data-sc-it="${i}" data-k="title" value="${escAttr(it.title)}" /></div>
          <div class="cms-field"><label>副標題說明</label><input class="cms-input" data-sc-it="${i}" data-k="sub" value="${escAttr(it.sub)}" /></div>
          <div class="cms-field"><label>目標位址（區塊填 #plans / #lookbook / #visit，或輸入預約備註／網址）</label><input class="cms-input" data-sc-it="${i}" data-k="payload" value="${escAttr(it.payload)}" /></div>
        </div>
      `
        )
        .join("")}
    `;

    cmsBody.querySelector("#scEnabled").addEventListener("change", (e) => { sc.enabled = e.target.checked; syncAndRender(false); });
    cmsBody.querySelectorAll("[data-sc-mode]").forEach((btn) =>
      btn.addEventListener("click", () => { sc.mode = btn.dataset.scMode; syncAndRender(true); })
    );
    cmsBody.querySelectorAll("[data-sc-speed]").forEach((btn) =>
      btn.addEventListener("click", () => { sc.speed = btn.dataset.scSpeed; syncAndRender(true); })
    );
    cmsBody.querySelector("#addScItemBtn").addEventListener("click", () => {
      sc.items.unshift({
        id: "sc_" + Date.now(),
        image: "assets/images/hero-lifestyle.jpg",
        badge: "EVENT",
        title: "門市最新限定活動",
        sub: "點擊看詳情或立即預約試戴",
        action: "booking",
        payload: "詢問動態櫥窗最新活動",
      });
      syncAndRender(true);
    });
    cmsBody.querySelectorAll("[data-mv-sc]").forEach((b) => b.addEventListener("click", () => { const [i, d] = b.dataset.mvSc.split(":").map(Number); if (moveItem(sc.items, i, d)) syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-cp-sc]").forEach((b) => b.addEventListener("click", () => { cloneItem(sc.items, Number(b.dataset.cpSc)); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-del-sc]").forEach((b) => b.addEventListener("click", () => { sc.items.splice(Number(b.dataset.delSc), 1); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-sc-it]").forEach((inp) => {
      const ev = inp.tagName === "SELECT" ? "change" : "input";
      inp.addEventListener(ev, () => {
        sc.items[Number(inp.dataset.scIt)][inp.dataset.k] = inp.value;
        syncAndRender(false);
      });
    });
    bindImageStudioTriggers((attr) => {
      const m = attr.match(/data-sc-it="(\d+)"/);
      return m ? (url) => { sc.items[Number(m[1])].image = url; syncAndRender(true); } : null;
    });
  }

  // ===== TAB 1: 限動 Stories (含排程到期日、上下排序、複製) =====
  function renderStoriesEditor(data) {
    const stories = data.stories || [];
    cmsBody.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span style="font-size:12px;color:var(--ink-secondary);">共 ${stories.length} 組限動（可排程到期自動下架）</span>
        <button type="button" class="cms-mini-btn" id="addStoryGroupBtn">＋ 新增限動圈</button>
      </div>
      ${stories
        .map((st, gi) => {
          const exp = isDateExpired(st.expiresAt);
          return `
        <div class="cms-card">
          <div class="cms-card__head">
            <div>
              <strong>#${gi + 1} ${escAttr(st.label)}</strong>
              ${exp ? '<span class="cms-expired-tag">已過期（前台隱藏中）</span>' : ""}
            </div>
            <div class="cms-action-group">
              <button type="button" class="cms-icon-btn" data-mv-st="${gi}:-1" title="上移">↑</button>
              <button type="button" class="cms-icon-btn" data-mv-st="${gi}:1" title="下移">↓</button>
              <button type="button" class="cms-icon-btn" data-cp-st="${gi}" title="複製">⧉</button>
              <button type="button" class="cms-icon-btn cms-mini-btn--danger" data-del-st="${gi}" title="刪除">✕</button>
            </div>
          </div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>圓圈名稱</label><input class="cms-input" data-st="${gi}" data-k="label" value="${escAttr(st.label)}" /></div>
            <div class="cms-field"><label>徽章文字 (如 HOT)</label><input class="cms-input" data-st="${gi}" data-k="badge" value="${escAttr(st.badge)}" /></div>
          </div>
          <div class="cms-grid-2">
            <div class="cms-field">
              <label>外環色系</label>
              <select class="cms-select" data-st="${gi}" data-k="ring">
                <option value="hot" ${st.ring === "hot" ? "selected" : ""}>朱紅暖金</option>
                <option value="new" ${st.ring === "new" ? "selected" : ""}>紅靛漸層</option>
                <option value="optic" ${st.ring === "optic" ? "selected" : ""}>光學靛藍</option>
                <option value="rose" ${st.ring === "rose" ? "selected" : ""}>柔霧玫瑰</option>
                <option value="neutral" ${st.ring === "neutral" ? "selected" : ""}>極簡暖灰</option>
              </select>
            </div>
            <div class="cms-field">
              <label>自動下架日期（選填）</label>
              <input type="date" class="cms-input" data-st="${gi}" data-k="expiresAt" value="${escAttr(st.expiresAt || "")}" />
            </div>
          </div>
          <div class="cms-field">
            <label>封面圓圖</label>
            ${imgPickerHtml(st.cover, `data-st="${gi}" data-k="cover"`)}
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line-subtle);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-size:11px;font-weight:700;color:var(--accent-navy);">限動內頁 (${(st.slides || []).length} 頁)</span>
              <button type="button" class="cms-mini-btn" data-add-slide="${gi}">＋ 加一頁</button>
            </div>
            ${(st.slides || [])
              .map(
                (sl, si) => `
              <div style="background:var(--bg-paper);border-radius:12px;padding:10px;margin-bottom:8px;border:1px solid var(--line-subtle);">
                <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:11px;">
                  <strong>第 ${si + 1} 頁</strong>
                  ${st.slides.length > 1 ? `<button type="button" class="cms-mini-btn cms-mini-btn--danger" data-del-slide="${gi}:${si}">刪頁</button>` : ""}
                </div>
                <div class="cms-field">${imgPickerHtml(sl.image, `data-sl="${gi}:${si}" data-k="image"`)}</div>
                <div class="cms-grid-2">
                  <div class="cms-field"><label>小標籤</label><input class="cms-input" data-sl="${gi}:${si}" data-k="tag" value="${escAttr(sl.tag)}" /></div>
                  <div class="cms-field"><label>按鈕文字</label><input class="cms-input" data-sl="${gi}:${si}" data-k="ctaText" value="${escAttr(sl.ctaText)}" /></div>
                </div>
                <div class="cms-field"><label>主標題</label><textarea class="cms-textarea" style="min-height:46px;" data-sl="${gi}:${si}" data-k="title">${escAttr(sl.title)}</textarea></div>
                <div class="cms-field"><label>內文說明</label><textarea class="cms-textarea" data-sl="${gi}:${si}" data-k="desc">${escAttr(sl.desc)}</textarea></div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>`;
        })
        .join("")}
    `;

    cmsBody.querySelector("#addStoryGroupBtn").addEventListener("click", () => {
      data.stories.unshift({
        id: "st_" + Date.now(),
        label: "限時快閃",
        badge: "NEW",
        ring: "hot",
        expiresAt: "",
        cover: "assets/images/hero-lifestyle.jpg",
        slides: [{ image: "assets/images/hero-lifestyle.jpg", tag: "NEW EVENT", title: "門市限定活動\n歡迎預約試戴", desc: "輸入最新活動詳情或優惠代碼。", ctaText: "立即預約", ctaAction: "booking", ctaPayload: "詢問最新限動活動" }],
      });
      syncAndRender(true);
    });
    cmsBody.querySelectorAll("[data-mv-st]").forEach((b) =>
      b.addEventListener("click", () => {
        const [i, d] = b.dataset.mvSt.split(":").map(Number);
        if (moveItem(data.stories, i, d)) syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-cp-st]").forEach((b) =>
      b.addEventListener("click", () => {
        cloneItem(data.stories, Number(b.dataset.cpSt));
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-del-st]").forEach((b) =>
      b.addEventListener("click", () => {
        data.stories.splice(Number(b.dataset.delSt), 1);
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-add-slide]").forEach((b) =>
      b.addEventListener("click", () => {
        data.stories[Number(b.dataset.addSlide)].slides.push({ image: "assets/images/frame-rosegold-front.jpg", tag: "ARTISAN", title: "新增限動頁", desc: "輸入說明文字", ctaText: "立即預約", ctaAction: "booking", ctaPayload: "限動諮詢" });
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-del-slide]").forEach((b) =>
      b.addEventListener("click", () => {
        const [g, s] = b.dataset.delSlide.split(":").map(Number);
        data.stories[g].slides.splice(s, 1);
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-st]").forEach((inp) => {
      const ev = inp.tagName === "SELECT" || inp.type === "date" ? "change" : "input";
      inp.addEventListener(ev, () => {
        data.stories[Number(inp.dataset.st)][inp.dataset.k] = inp.value;
        syncAndRender(inp.type === "date");
      });
    });
    cmsBody.querySelectorAll("[data-sl]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const [g, s] = inp.dataset.sl.split(":").map(Number);
        data.stories[g].slides[s][inp.dataset.k] = inp.value;
        syncAndRender(false);
      });
    });
    bindImageStudioTriggers((attr) => {
      const mSt = attr.match(/data-st="(\d+)"/);
      if (mSt) return (url) => { data.stories[Number(mSt[1])].cover = url; syncAndRender(true); };
      const mSl = attr.match(/data-sl="(\d+):(\d+)"/);
      if (mSl) return (url) => { data.stories[Number(mSl[1])].slides[Number(mSl[2])].image = url; syncAndRender(true); };
      return null;
    });
  }

  // ===== TAB 2: V4.0 日韓美學全系列工坊 (7 組一鍵預設、11 街區色票、6 首頁版型、6 遮罩、5 字體、9 特效) =====
  function renderDesignEditor(data) {
    const st = data.style || {};
    data.style = st;

    const STYLE_PRESETS = [
      {
        id: "omotesando",
        name: "🇯🇵 表參道職人經典",
        desc: "樺木朱紅 × 拱門拼貼 × 職人明體",
        theme: "birch-red",
        style: { heroLayout: "arch", lookbookLayout: "strip", radiusMode: "soft", spacingMode: "normal", cardStyle: "soft", textureMode: "paper", frameMask: "arch", fontStyle: "serif", headingTracking: "normal", textAlign: "left", highlightStyle: "underline", fxOpticalFocus: true, fxParallax: true, fxSheen: true, fxKenBurns: false, fxAuraGlow: false, fxBokeh: false, fxMarquee: false, fxReadBar: true },
      },
      {
        id: "muji",
        name: "🇯🇵 極簡無印生活",
        desc: "原色亞麻 × 東京雙欄 × 純線框無紋",
        theme: "muji-linen",
        style: { heroLayout: "split", lookbookLayout: "compact-grid", radiusMode: "sharp", spacingMode: "gallery", cardStyle: "wireframe", textureMode: "clean", frameMask: "square", fontStyle: "sans", headingTracking: "airy", textAlign: "left", highlightStyle: "underline", fxOpticalFocus: true, fxParallax: false, fxSheen: false, fxKenBurns: false, fxAuraGlow: false, fxBokeh: false, fxMarquee: false, fxReadBar: true },
      },
      {
        id: "hannam",
        name: "🇰🇷 漢南洞燕麥奶油",
        desc: "燕麥拿鐵 × 藝廊錯位 × 柔圓體拍立得",
        theme: "hannam-oat",
        style: { heroLayout: "gallery", lookbookLayout: "masonry", radiusMode: "pill", spacingMode: "normal", cardStyle: "glass", textureMode: "paper", frameMask: "polaroid", fontStyle: "rounded", headingTracking: "normal", textAlign: "left", highlightStyle: "pill", fxOpticalFocus: true, fxParallax: true, fxSheen: false, fxKenBurns: true, fxAuraGlow: true, fxBokeh: false, fxMarquee: false, fxReadBar: true },
      },
      {
        id: "kyoto",
        name: "🇯🇵 京都抹茶和風",
        desc: "抹茶苔原 × 雜誌刊頭 × 清冷細明體",
        theme: "kyoto-matcha",
        style: { heroLayout: "editorial", lookbookLayout: "showcase", radiusMode: "sharp", spacingMode: "gallery", cardStyle: "wireframe", textureMode: "paper", frameMask: "square", fontStyle: "editorial-mix", headingTracking: "airy", textAlign: "center", highlightStyle: "wave", fxOpticalFocus: true, fxParallax: false, fxSheen: false, fxKenBurns: false, fxAuraGlow: true, fxBokeh: false, fxMarquee: false, fxReadBar: true },
      },
      {
        id: "seongsu",
        name: "🇰🇷 聖水洞清冷潮牌",
        desc: "冷灰藍 × 滿版畫報 × 斜切角跑馬帶",
        theme: "seoul-slate",
        style: { heroLayout: "poster", lookbookLayout: "masonry", radiusMode: "sharp", spacingMode: "normal", cardStyle: "soft", textureMode: "grid", frameMask: "cut-corner", fontStyle: "sans", headingTracking: "tight", textAlign: "left", highlightStyle: "pill", fxOpticalFocus: true, fxParallax: true, fxSheen: true, fxKenBurns: false, fxAuraGlow: false, fxBokeh: false, fxMarquee: true, fxReadBar: true },
      },
      {
        id: "harajuku",
        name: "🇯🇵 原宿 Y2K 機能",
        desc: "銀灰電光藍 × 櫥窗卡 × 街頭粗體",
        theme: "harajuku-y2k",
        style: { heroLayout: "card-deck", lookbookLayout: "compact-grid", radiusMode: "soft", spacingMode: "compact", cardStyle: "glass", textureMode: "grid", frameMask: "cut-corner", fontStyle: "bold-brutal", headingTracking: "tight", textAlign: "left", highlightStyle: "pill", fxOpticalFocus: false, fxParallax: false, fxSheen: true, fxKenBurns: false, fxAuraGlow: true, fxBokeh: false, fxMarquee: true, fxReadBar: true },
      },
      {
        id: "cheongdam",
        name: "🌙 清潭洞暗黑精品",
        desc: "深夜暗黑 × 滿版畫報 × 散景微光點",
        theme: "midnight-noir",
        style: { heroLayout: "poster", lookbookLayout: "strip", radiusMode: "soft", spacingMode: "gallery", cardStyle: "glass", textureMode: "clean", frameMask: "rounded", fontStyle: "editorial-mix", headingTracking: "airy", textAlign: "center", highlightStyle: "underline", fxOpticalFocus: true, fxParallax: true, fxSheen: true, fxKenBurns: true, fxAuraGlow: true, fxBokeh: true, fxMarquee: true, fxReadBar: true },
      },
    ];

    const themes = [
      { id: "birch-red", name: "表參道・樺木朱紅", desc: "溫潤原木 × 職人印紅", colors: ["#f7f4ee", "#efe9de", "#191816", "#c83e2b"] },
      { id: "muji-linen", name: "極簡無印・原色亞麻", desc: "生成亞麻 × 無印酒紅", colors: ["#f6f5f1", "#ece9e1", "#222220", "#7f0019"] },
      { id: "hannam-oat", name: "漢南洞・燕麥拿鐵", desc: "溫柔燕麥 × 可可摩卡", colors: ["#f6f1e8", "#ede5d8", "#2c241e", "#8c5a3c"] },
      { id: "kyoto-matcha", name: "京都・抹茶苔原", desc: "和紙白 × 靜謐抹茶綠", colors: ["#f4f5f0", "#e8ece2", "#1d261e", "#3e6045"] },
      { id: "seoul-slate", name: "聖水洞・極簡冷灰藍", desc: "冷調水泥 × 光學靛藍", colors: ["#f4f6f8", "#e9eef2", "#161c24", "#2b547e"] },
      { id: "sakura-cream", name: "代官山・奶油櫻花粉", desc: "柔霧奶杏 × 溫柔玫瑰", colors: ["#fbf6f5", "#f5eae8", "#2a2022", "#c25b6e"] },
      { id: "harajuku-y2k", name: "原宿・Y2K 銀灰藍", desc: "液態銀白 × 電光機能", colors: ["#f1f3f7", "#e6eaf1", "#111521", "#2648ff"] },
      { id: "nakameguro-clay", name: "中目黑・赤陶咖啡館", desc: "暖砂杏色 × 燒陶橘紅", colors: ["#f7f0ea", "#efe3d8", "#261b17", "#b8563a"] },
      { id: "jeju-salt", name: "濟州島・海鹽薄荷", desc: "清透海鹽 × 鼠尾草青", colors: ["#f3f8f7", "#e6f0ee", "#172726", "#2f736d"] },
      { id: "noir-gold", name: "銀座・週年慶深墨金", desc: "暖石米白 × 輕奢霧金", colors: ["#f5f2eb", "#ece6d9", "#151411", "#9c7232"] },
      { id: "midnight-noir", name: "清潭洞・深夜暗黑 🌙", desc: "曜石黑底 × 護眼夜色", colors: ["#121210", "#1b1a17", "#f3efe7", "#df5b47"] },
    ];

    const focalPoints = [
      { x: 15, y: 15, t: "↖" }, { x: 50, y: 15, t: "↑" }, { x: 85, y: 15, t: "↗" },
      { x: 15, y: 50, t: "←" }, { x: 50, y: 50, t: "●" }, { x: 85, y: 50, t: "→" },
      { x: 15, y: 85, t: "↙" }, { x: 50, y: 85, t: "↓" }, { x: 85, y: 85, t: "↘" },
    ];

    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head"><strong>⚡ 7 組一鍵「日韓設計師風格套組」</strong></div>
        <p style="font-size:11px;color:var(--ink-muted);margin-bottom:10px;">點一下自動配好色票＋版型＋字體＋圖塊質感＋特效，套完下方仍可自由混搭！</p>
        <div class="preset-grid">
          ${STYLE_PRESETS.map((p) => `<button type="button" class="preset-btn" data-apply-preset="${p.id}"><strong>${p.name}</strong><span>${p.desc}</span></button>`).join("")}
        </div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>🎨 11 套日韓街區主題色票 × 雙色自訂</strong></div>
        <div class="theme-grid">
          ${themes
            .map(
              (th) => `
            <button type="button" class="theme-card ${data.theme === th.id ? "is-active" : ""}" data-pick-theme="${th.id}">
              <div class="theme-swatches">${th.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</div>
              <strong>${th.name}</strong>
              <span>${th.desc}</span>
            </button>
          `
            )
            .join("")}
        </div>
        <div class="cms-grid-2" style="margin-top:12px;">
          <div class="cms-field" style="margin-bottom:0;">
            <label>自訂強調色（按鈕／標籤）</label>
            <div style="display:flex;gap:6px;align-items:center;">
              <input type="color" id="cmsCustomAccent" value="${escAttr(st.customAccent || "#c83e2b")}" style="width:38px;height:32px;cursor:pointer;" />
              <button type="button" class="cms-mini-btn" id="resetAccentBtn">還原</button>
            </div>
          </div>
          <div class="cms-field" style="margin-bottom:0;">
            <label>自訂頁面主底色</label>
            <div style="display:flex;gap:6px;align-items:center;">
              <input type="color" id="cmsCustomPaper" value="${escAttr(st.customPaper || "#f7f4ee")}" style="width:38px;height:32px;cursor:pointer;" />
              <button type="button" class="cms-mini-btn" id="resetPaperBtn">還原</button>
            </div>
          </div>
        </div>
        <div class="cms-field" style="margin-top:10px;margin-bottom:0;">
          <label>頁面背景材質紋理</label>
          <div class="seg-pills">
            <button type="button" class="seg-pill ${st.textureMode === "paper" ? "is-active" : ""}" data-st-pill="textureMode:paper">和紙微粒</button>
            <button type="button" class="seg-pill ${st.textureMode === "grid" ? "is-active" : ""}" data-st-pill="textureMode:grid">建築細格線</button>
            <button type="button" class="seg-pill ${st.textureMode === "clean" ? "is-active" : ""}" data-st-pill="textureMode:clean">純淨無紋</button>
          </div>
        </div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>📐 6 種首頁版型 × 4 種畫冊 × 6 種圖塊遮罩</strong></div>
        <div class="cms-field">
          <label>首頁非典型版型（6 種日韓雜誌排版）</label>
          <div class="seg-pills" style="gap:6px;">
            <button type="button" class="seg-pill ${st.heroLayout === "arch" ? "is-active" : ""}" data-st-pill="heroLayout:arch">拱門拼貼</button>
            <button type="button" class="seg-pill ${st.heroLayout === "poster" ? "is-active" : ""}" data-st-pill="heroLayout:poster">韓系滿版</button>
            <button type="button" class="seg-pill ${st.heroLayout === "split" ? "is-active" : ""}" data-st-pill="heroLayout:split">東京雙欄</button>
            <button type="button" class="seg-pill ${st.heroLayout === "editorial" ? "is-active" : ""}" data-st-pill="heroLayout:editorial">雜誌刊頭</button>
            <button type="button" class="seg-pill ${st.heroLayout === "gallery" ? "is-active" : ""}" data-st-pill="heroLayout:gallery">藝廊錯位</button>
            <button type="button" class="seg-pill ${st.heroLayout === "card-deck" ? "is-active" : ""}" data-st-pill="heroLayout:card-deck">潮牌櫥窗卡</button>
          </div>
        </div>
        <div class="cms-grid-2">
          <div class="cms-field">
            <label>選框畫冊呈現（4 種）</label>
            <select class="cms-select" data-style="lookbookLayout">
              <option value="strip" ${st.lookbookLayout === "strip" ? "selected" : ""}>高低錯位橫滑</option>
              <option value="masonry" ${st.lookbookLayout === "masonry" ? "selected" : ""}>雙欄不規則瀑布流</option>
              <option value="showcase" ${st.lookbookLayout === "showcase" ? "selected" : ""}>全幅單欄展覽畫冊</option>
              <option value="compact-grid" ${st.lookbookLayout === "compact-grid" ? "selected" : ""}>日系選物整齊雙欄</option>
            </select>
          </div>
          <div class="cms-field">
            <label>圖塊遮罩形狀（6 種）</label>
            <select class="cms-select" data-style="frameMask">
              <option value="arch" ${st.frameMask === "arch" ? "selected" : ""}>拱門 Arch</option>
              <option value="rounded" ${st.frameMask === "rounded" ? "selected" : ""}>溫潤大圓角</option>
              <option value="square" ${st.frameMask === "square" ? "selected" : ""}>極細直角方框</option>
              <option value="capsule" ${st.frameMask === "capsule" ? "selected" : ""}>橢圓膠囊窗</option>
              <option value="polaroid" ${st.frameMask === "polaroid" ? "selected" : ""}>日系拍立得白邊</option>
              <option value="cut-corner" ${st.frameMask === "cut-corner" ? "selected" : ""}>建築斜切倒角</option>
            </select>
          </div>
        </div>
        <div class="cms-field">
          <label>卡片邊框質感（3 種）</label>
          <div class="seg-pills">
            <button type="button" class="seg-pill ${st.cardStyle === "soft" ? "is-active" : ""}" data-st-pill="cardStyle:soft">柔霧浮雕陰影</button>
            <button type="button" class="seg-pill ${st.cardStyle === "wireframe" ? "is-active" : ""}" data-st-pill="cardStyle:wireframe">無印極細線框</button>
            <button type="button" class="seg-pill ${st.cardStyle === "glass" ? "is-active" : ""}" data-st-pill="cardStyle:glass">韓系毛玻璃層</button>
          </div>
        </div>
        <div class="cms-grid-2">
          <div class="cms-field">
            <label>全站圓角風格</label>
            <select class="cms-select" data-style="radiusMode">
              <option value="soft" ${st.radiusMode === "soft" ? "selected" : ""}>圓潤韓系</option>
              <option value="sharp" ${st.radiusMode === "sharp" ? "selected" : ""}>銳利日系方角</option>
              <option value="pill" ${st.radiusMode === "pill" ? "selected" : ""}>有機大圓弧</option>
            </select>
          </div>
          <div class="cms-field">
            <label>區塊留白節奏</label>
            <select class="cms-select" data-style="spacingMode">
              <option value="compact" ${st.spacingMode === "compact" ? "selected" : ""}>緊湊資訊感</option>
              <option value="normal" ${st.spacingMode === "normal" ? "selected" : ""}>標準平衡</option>
              <option value="gallery" ${st.spacingMode === "gallery" ? "selected" : ""}>寬敞畫冊留白</option>
            </select>
          </div>
        </div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>✍️ 5 套日韓字體、文字排版與主視覺焦點</strong></div>
        <div class="cms-grid-2">
          <div class="cms-field">
            <label>日韓標題字體氛圍（5 套）</label>
            <select class="cms-select" data-style="fontStyle">
              <option value="serif" ${st.fontStyle === "serif" ? "selected" : ""}>人文職人明體</option>
              <option value="sans" ${st.fontStyle === "sans" ? "selected" : ""}>韓系極簡黑體（無印推薦）</option>
              <option value="rounded" ${st.fontStyle === "rounded" ? "selected" : ""}>奶油柔圓體（Zen Maru）</option>
              <option value="editorial-mix" ${st.fontStyle === "editorial-mix" ? "selected" : ""}>東京清冷細明（Shippori）</option>
              <option value="bold-brutal" ${st.fontStyle === "bold-brutal" ? "selected" : ""}>原宿街頭高對比粗體</option>
            </select>
          </div>
          <div class="cms-field">
            <label>全站字級倍率</label>
            <select class="cms-select" data-style-num="fontScale">
              <option value="0.95" ${Number(st.fontScale) === 0.95 ? "selected" : ""}>95% 精緻小巧</option>
              <option value="1" ${Number(st.fontScale) === 1 ? "selected" : ""}>100% 標準尺寸</option>
              <option value="1.08" ${Number(st.fontScale) === 1.08 ? "selected" : ""}>108% 舒適放大</option>
              <option value="1.16" ${Number(st.fontScale) === 1.16 ? "selected" : ""}>116% 長輩友善大字</option>
            </select>
          </div>
        </div>
        <div class="cms-grid-2">
          <div class="cms-field">
            <label>標題字距空氣感</label>
            <select class="cms-select" data-style="headingTracking">
              <option value="tight" ${st.headingTracking === "tight" ? "selected" : ""}>緊密俐落</option>
              <option value="normal" ${st.headingTracking === "normal" ? "selected" : ""}>標準均衡</option>
              <option value="airy" ${st.headingTracking === "airy" ? "selected" : ""}>日系寬鬆空氣感</option>
            </select>
          </div>
          <div class="cms-field">
            <label>文字區域對齊</label>
            <select class="cms-select" data-style="textAlign">
              <option value="left" ${st.textAlign === "left" ? "selected" : ""}>左對齊（雜誌編輯風）</option>
              <option value="center" ${st.textAlign === "center" ? "selected" : ""}>置中對齊（精品儀式感）</option>
            </select>
          </div>
        </div>
        <div class="cms-field">
          <label>文案 ==重點字== 高光筆觸樣式（3 種）</label>
          <div class="seg-pills">
            <button type="button" class="seg-pill ${st.highlightStyle === "underline" ? "is-active" : ""}" data-st-pill="highlightStyle:underline">柔光底線</button>
            <button type="button" class="seg-pill ${st.highlightStyle === "pill" ? "is-active" : ""}" data-st-pill="highlightStyle:pill">膠囊色塊</button>
            <button type="button" class="seg-pill ${st.highlightStyle === "wave" ? "is-active" : ""}" data-st-pill="highlightStyle:wave">手寫波浪線</button>
          </div>
        </div>
        <div class="cms-field">
          <label>最上方左上角公司圓形 Logo 圖檔（長按可開管理後台）</label>
          ${imgPickerHtml(data.brand.topRightLogoImg || "assets/images/brand-logo-circle.png", 'data-brand-img="topRightLogoImg"')}
        </div>
        <div class="cms-field">
          <label>首頁主視覺大圖</label>
          ${imgPickerHtml(data.brand.heroMainImg, 'data-brand-img="heroMainImg"')}
        </div>
        <div class="cms-field">
          <label>首頁左下浮卡圖（留空則自動同步鏡框畫冊第 1 張）</label>
          ${imgPickerHtml(data.brand.heroInsetImg || "", 'data-brand-img="heroInsetImg"')}
        </div>
        <div class="cms-grid-2">
          <div class="cms-field"><label>浮卡左側銘文（留空同步第 1 框）</label><input class="cms-input" data-br="heroInsetCode" placeholder="例如：48□19-145" value="${escAttr(data.brand.heroInsetCode || "")}" /></div>
          <div class="cms-field"><label>浮卡右側紅字</label><input class="cms-input" data-br="heroInsetLabel" value="${escAttr(data.brand.heroInsetLabel || "職人嚴選 ↗")}" /></div>
        </div>
        <div style="background:var(--bg-paper);border:1px solid var(--line-strong);border-radius:14px;padding:12px;margin:12px 0;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:12.5px;">⭕ 主視覺右下・圓形旋轉控牌設定</strong>
            ${data.brand.heroOrb && data.brand.heroOrb.bgImg ? `<button type="button" class="cms-mini-btn" id="clearOrbBgBtn">清除底圖改回純色</button>` : ""}
          </div>
          <div class="cms-field">
            <label>圓形底圖（留空為質感紙底，上傳後文字自動反白提亮）</label>
            ${imgPickerHtml((data.brand.heroOrb && data.brand.heroOrb.bgImg) || "", 'data-brand-img="orbBgImg"')}
          </div>
          <div class="cms-grid-2">
            <div class="cms-field">
              <label>中央第一行（限 5 字：<span id="orbL1Cnt">${((data.brand.heroOrb && data.brand.heroOrb.line1) || "").length}</span>/5）</label>
              <input class="cms-input" maxlength="5" data-orb="line1" value="${escAttr((data.brand.heroOrb && data.brand.heroOrb.line1) ?? "A7")}" placeholder="最多5字" />
            </div>
            <div class="cms-field">
              <label>中央第二行（限 5 字：<span id="orbL2Cnt">${((data.brand.heroOrb && data.brand.heroOrb.line2) || "").length}</span>/5）</label>
              <input class="cms-input" maxlength="5" data-orb="line2" value="${escAttr((data.brand.heroOrb && data.brand.heroOrb.line2) ?? "268")}" placeholder="最多5字" />
            </div>
          </div>
          <div class="cms-field" style="margin-bottom:0;">
            <label>外圈旋轉文字（限 40 字：<span id="orbRingCnt">${((data.brand.heroOrb && data.brand.heroOrb.ringText) || "").length}</span>/40）</label>
            <input class="cms-input" maxlength="40" data-orb="ringText" value="${escAttr((data.brand.heroOrb && data.brand.heroOrb.ringText) ?? "ARTISAN OPTICAL • CRAFTED VISION • ")}" placeholder="最多40字（中英文皆可旋轉）" />
          </div>
        </div>
        <div style="display:flex;gap:14px;align-items:center;margin-bottom:10px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:600;color:var(--ink-secondary);margin-bottom:5px;">九宮格焦點</label>
            <div class="focal-grid">
              ${focalPoints
                .map(
                  (fp) => `<button type="button" class="focal-dot-btn ${Math.abs((st.heroFocusX ?? 50) - fp.x) < 18 && Math.abs((st.heroFocusY ?? 22) - fp.y) < 18 ? "is-active" : ""}" data-focal="${fp.x}:${fp.y}">${fp.t}</button>`
                )
                .join("")}
            </div>
          </div>
          <div style="flex:1;">
            <div class="cms-field"><label>水平焦點 X：${st.heroFocusX ?? 50}%</label><input type="range" min="0" max="100" value="${st.heroFocusX ?? 50}" class="range-input" style="margin:3px 0;" data-style-num="heroFocusX" /></div>
            <div class="cms-field" style="margin-bottom:0;"><label>垂直焦點 Y：${st.heroFocusY ?? 22}%</label><input type="range" min="0" max="100" value="${st.heroFocusY ?? 22}" class="range-input" style="margin:3px 0;" data-style-num="heroFocusY" /></div>
          </div>
        </div>
        <div class="cms-field"><label>英文大標（*星號* 變強調色）</label><textarea class="cms-textarea" style="min-height:46px;" data-br="heroHeadline">${escAttr(data.brand.heroHeadline)}</textarea></div>
        <div class="cms-field"><label>首頁介紹（支援 ==重點字== 高光）</label><textarea class="cms-textarea" data-br="heroLead">${escAttr(data.brand.heroLead)}</textarea></div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head">
          <strong>✨ 9 種日韓光學與氛圍微特效</strong>
          <button type="button" class="cms-mini-btn" id="previewSplashBtn">▶ 試播開場</button>
        </div>
        <label class="cms-toggle-row"><span>1. 光學對焦進場（從微失焦→銳利清晰）</span><input type="checkbox" data-style-bool="fxOpticalFocus" ${st.fxOpticalFocus ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>2. 首頁景深視差滾動（Parallax）</span><input type="checkbox" data-style-bool="fxParallax" ${st.fxParallax ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>3. 鏡片微流光按鈕特效（Specular Sheen）</span><input type="checkbox" data-style-bool="fxSheen" ${st.fxSheen ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>4. 首次進站 1 秒光學對焦開場動畫</span><input type="checkbox" data-style-bool="fxSplashIntro" ${st.fxSplashIntro ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>5. 膠片呼吸慢放（主圖緩慢優雅縮放）</span><input type="checkbox" data-style-bool="fxKenBurns" ${st.fxKenBurns ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>6. 午後柔和環境光暈（暖色空氣光霧）</span><input type="checkbox" data-style-bool="fxAuraGlow" ${st.fxAuraGlow ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>7. 光學鏡頭散景微光點（柔光粒子）</span><input type="checkbox" data-style-bool="fxBokeh" ${st.fxBokeh ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row"><span>8. 無限滑動品牌跑馬帶（Marquee）</span><input type="checkbox" data-style-bool="fxMarquee" ${st.fxMarquee ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
        <label class="cms-toggle-row" style="margin-bottom:0;"><span>9. 頂部 2px 光學閱讀進度線</span><input type="checkbox" data-style-bool="fxReadBar" ${st.fxReadBar ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--accent-seal);" /></label>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>📑 全站章節開關與上下順序</strong></div>
        ${(data.sections || [])
          .map(
            (sec, i) => `
          <div class="cms-order-row">
            <label>
              <input type="checkbox" data-sec-toggle="${i}" ${sec.enabled ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--accent-seal);" />
              <span>${escAttr(sec.name)}</span>
            </label>
            <div class="cms-action-group">
              <button type="button" class="cms-icon-btn" data-mv-sec="${i}:-1">↑</button>
              <button type="button" class="cms-icon-btn" data-mv-sec="${i}:1">↓</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    cmsBody.querySelectorAll("[data-apply-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const preset = STYLE_PRESETS.find((p) => p.id === btn.dataset.applyPreset);
        if (!preset) return;
        data.theme = preset.theme;
        Object.assign(st, preset.style, { customAccent: "", customPaper: "" });
        syncAndRender(true);
        window.ArtisanApp.showToast(`✨ 已一鍵套用「${preset.name}」！`);
      })
    );
    cmsBody.querySelectorAll("[data-pick-theme]").forEach((btn) =>
      btn.addEventListener("click", () => {
        data.theme = btn.dataset.pickTheme;
        st.customAccent = "";
        st.customPaper = "";
        syncAndRender(true);
        window.ArtisanApp.showToast("已切換街區主題色票！");
      })
    );
    cmsBody.querySelector("#cmsCustomAccent").addEventListener("input", (e) => { st.customAccent = e.target.value; syncAndRender(false); });
    cmsBody.querySelector("#resetAccentBtn").addEventListener("click", () => { st.customAccent = ""; syncAndRender(true); });
    cmsBody.querySelector("#cmsCustomPaper").addEventListener("input", (e) => { st.customPaper = e.target.value; syncAndRender(false); });
    cmsBody.querySelector("#resetPaperBtn").addEventListener("click", () => { st.customPaper = ""; syncAndRender(true); });
    cmsBody.querySelectorAll("[data-st-pill]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const [k, v] = btn.dataset.stPill.split(":");
        st[k] = v;
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-style]").forEach((el) => el.addEventListener("change", () => { st[el.dataset.style] = el.value; syncAndRender(false); }));
    cmsBody.querySelectorAll("[data-style-num]").forEach((el) => {
      const ev = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(ev, () => { st[el.dataset.styleNum] = Number(el.value); syncAndRender(ev === "change"); });
    });
    cmsBody.querySelectorAll("[data-focal]").forEach((btn) =>
      btn.addEventListener("click", () => { const [x, y] = btn.dataset.focal.split(":").map(Number); st.heroFocusX = x; st.heroFocusY = y; syncAndRender(true); })
    );
    cmsBody.querySelectorAll("[data-style-bool]").forEach((cb) => cb.addEventListener("change", () => { st[cb.dataset.styleBool] = cb.checked; syncAndRender(false); }));
    cmsBody.querySelector("#previewSplashBtn").addEventListener("click", () => window.ArtisanApp.playSplashIntro(true));
    cmsBody.querySelectorAll("[data-brand-img]").forEach((inp) =>
      inp.addEventListener("input", () => {
        const k = inp.dataset.brandImg;
        if (k === "orbBgImg") { data.brand.heroOrb.bgImg = inp.value; }
        else { data.brand[k] = inp.value; }
        syncAndRender(false);
      })
    );
    cmsBody.querySelectorAll("[data-br]").forEach((inp) => inp.addEventListener("input", () => { data.brand[inp.dataset.br] = inp.value; syncAndRender(false); }));
    cmsBody.querySelectorAll("[data-orb]").forEach((inp) =>
      inp.addEventListener("input", () => {
        data.brand.heroOrb = data.brand.heroOrb || {};
        data.brand.heroOrb[inp.dataset.orb] = inp.value;
        const cntMap = { line1: "#orbL1Cnt", line2: "#orbL2Cnt", ringText: "#orbRingCnt" };
        const cntEl = cmsBody.querySelector(cntMap[inp.dataset.orb]);
        if (cntEl) cntEl.textContent = String(inp.value.length);
        syncAndRender(false);
      })
    );
    const clearOrbBgBtn = cmsBody.querySelector("#clearOrbBgBtn");
    if (clearOrbBgBtn) {
      clearOrbBgBtn.addEventListener("click", () => {
        data.brand.heroOrb.bgImg = "";
        syncAndRender(true);
      });
    }
    cmsBody.querySelectorAll("[data-sec-toggle]").forEach((cb) => cb.addEventListener("change", () => { data.sections[Number(cb.dataset.secToggle)].enabled = cb.checked; syncAndRender(false); }));
    cmsBody.querySelectorAll("[data-mv-sec]").forEach((btn) =>
      btn.addEventListener("click", () => { const [i, d] = btn.dataset.mvSec.split(":").map(Number); if (moveItem(data.sections, i, d)) syncAndRender(true); })
    );
    bindImageStudioTriggers((attr) => {
      if (attr.includes("topRightLogoImg")) return (url) => { data.brand.topRightLogoImg = url; syncAndRender(true); };
      if (attr.includes("heroMainImg")) return (url) => { data.brand.heroMainImg = url; syncAndRender(true); };
      if (attr.includes("heroInsetImg")) return (url) => { data.brand.heroInsetImg = url; syncAndRender(true); };
      if (attr.includes("orbBgImg")) return (url) => { data.brand.heroOrb.bgImg = url; syncAndRender(true); };
      return null;
    });
  }

  // ===== TAB 3: 公告排程、最多三家門市管理、LINE/IG、6 位驗光師與連假預約 =====
  function renderGeneralEditor(data) {
    const { brand, booking } = data;
    const stores = data.stores || [data.store];
    data.stores = stores;
    if (!Array.isArray(booking.optometrists)) {
      booking.optometrists = ["林店長（資深驗光師）", "陳驗光師", "張驗光師", "黃驗光師", "王驗光師", "劉驗光師"];
    }
    while (booking.optometrists.length < 6) booking.optometrists.push("");

    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head"><strong>頂部活動公告 × 自動倒數排程</strong></div>
        <label class="cms-toggle-row">
          <span>啟用頂部公告橫幅</span>
          <input type="checkbox" id="cmsAnnToggle" ${brand.announcementEnabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent-seal);" />
        </label>
        <div class="cms-field"><label>公告文字</label><input class="cms-input" id="cmsAnnText" value="${escAttr(brand.announcementText)}" /></div>
        <div class="cms-field">
          <label>活動結束日期（選填：設定後自動顯示「倒數 X 天」，過期自動隱藏）</label>
          <input type="date" class="cms-input" id="cmsAnnEnd" value="${escAttr(brand.announcementEndDate || "")}" />
        </div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>官方社群連結（FB / LINE / IG）</strong></div>
        <div class="cms-field"><label>Facebook 粉絲專頁網址</label><input class="cms-input" data-br="fbUrl" value="${escAttr(brand.fbUrl)}" /></div>
        <div class="cms-field"><label>LINE 官方帳號網址（填入後出現綠色 LINE 按鈕）</label><input class="cms-input" data-br="lineUrl" placeholder="例如：https://lin.ee/xxxxxxx" value="${escAttr(brand.lineUrl || "")}" /></div>
        <div class="cms-field"><label>Instagram 網址（選填）</label><input class="cms-input" data-br="igUrl" placeholder="例如：https://instagram.com/..." value="${escAttr(brand.igUrl || "")}" /></div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;">
        <strong style="font-size:13px;">🏪 門市資訊管理（共 ${stores.length} / 3 家）</strong>
        ${stores.length < 3 ? `<button type="button" class="cms-mini-btn" id="addStoreBtn">＋ 新增第 ${stores.length + 1} 家門市</button>` : `<span style="font-size:11px;color:var(--ink-muted);">已達上限 3 家</span>`}
      </div>

      ${stores
        .map(
          (st, si) => `
        <div class="cms-card">
          <div class="cms-card__head">
            <label style="display:flex;align-items:center;gap:7px;cursor:pointer;">
              <input type="checkbox" data-st-en="${si}" ${st.enabled !== false ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--accent-seal);" />
              <strong>門市 #${si + 1}：${escAttr(st.shortName || st.name)}</strong>
            </label>
            ${stores.length > 1 ? `<button type="button" class="cms-mini-btn cms-mini-btn--danger" data-del-store="${si}">刪除</button>` : ""}
          </div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>分店簡稱（切換膠囊字）</label><input class="cms-input" data-msi="${si}" data-k="shortName" value="${escAttr(st.shortName || "")}" /></div>
            <div class="cms-field"><label>交通徽章</label><input class="cms-input" data-msi="${si}" data-k="mrtBadge" value="${escAttr(st.mrtBadge || "")}" /></div>
          </div>
          <div class="cms-field"><label>門市全名</label><input class="cms-input" data-msi="${si}" data-k="name" value="${escAttr(st.name || "")}" /></div>
          <div class="cms-field"><label>地址</label><input class="cms-input" data-msi="${si}" data-k="address" value="${escAttr(st.address || "")}" /></div>
          <div class="cms-field"><label>地標與停車說明</label><input class="cms-input" data-msi="${si}" data-k="landmark" value="${escAttr(st.landmark || "")}" /></div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>營業時間</label><input class="cms-input" data-msi="${si}" data-k="hours" value="${escAttr(st.hours || "")}" /></div>
            <div class="cms-field"><label>電話</label><input class="cms-input" data-msi="${si}" data-k="phone" value="${escAttr(st.phone || "")}" /></div>
          </div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>公休備註</label><input class="cms-input" data-msi="${si}" data-k="closedNote" value="${escAttr(st.closedNote || "")}" /></div>
            <div class="cms-field">
              <label>固定公休星期</label>
              <select class="cms-select" data-msi-day="${si}">
                <option value="-1" ${st.closedWeekday === -1 ? "selected" : ""}>無固定公休</option>
                <option value="1" ${st.closedWeekday === 1 ? "selected" : ""}>每週一公休</option>
                <option value="2" ${st.closedWeekday === 2 ? "selected" : ""}>每週二公休</option>
                <option value="3" ${st.closedWeekday === 3 ? "selected" : ""}>每週三公休</option>
                <option value="4" ${st.closedWeekday === 4 ? "selected" : ""}>每週四公休</option>
                <option value="0" ${st.closedWeekday === 0 ? "selected" : ""}>每週日公休</option>
              </select>
            </div>
          </div>
          <div class="cms-field">
            <label>⭐ 本店 Google 商家評論連結（會顯示在第一層輪播與口碑區）</label>
            <input class="cms-input" data-msi="${si}" data-k="googleReviewUrl" placeholder="貼上 Google 商家評論網址..." value="${escAttr(st.googleReviewUrl || "")}" />
          </div>
          <div class="cms-field"><label>支付方式（逗號分隔）</label><input class="cms-input" data-msi-pay="${si}" value="${escAttr((st.payments || []).join(", "))}" /></div>
          <div class="cms-field"><label>門市門面照</label>${imgPickerHtml(st.doorImg || "", `data-msi="${si}" data-k="doorImg"`)}</div>
          <div class="cms-field" style="margin-bottom:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <label style="margin:0;">自訂位置地圖圖檔（留空使用內建向量地圖）</label>
              ${st.mapImg ? `<button type="button" class="cms-mini-btn" data-clear-smap="${si}">恢復向量地圖</button>` : ""}
            </div>
            ${imgPickerHtml(st.mapImg || "", `data-msi="${si}" data-k="mapImg"`)}
          </div>
        </div>
      `
        )
        .join("")}

      <div class="cms-card">
        <div class="cms-card__head"><strong>👨‍⚕️ 預約選項・熟悉的驗光師名單（6 位）</strong></div>
        <p style="font-size:11px;color:var(--ink-muted);margin-bottom:8px;">前台預約表單會自動提供「不指定（由門市安排）」以及以下 6 位驗光師名單（留空則不顯示該列）。</p>
        <div class="cms-grid-2">
          ${booking.optometrists
            .slice(0, 6)
            .map(
              (name, oi) => `
            <div class="cms-field">
              <label>驗光師名單 #${oi + 1}</label>
              <input class="cms-input" data-opt="${oi}" placeholder="輸入姓名或稱呼" value="${escAttr(name)}" />
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>📅 預約服務項目、時段與連假公休日</strong></div>
        <div class="cms-field"><label>可預約服務項目（一行一項）</label><textarea class="cms-textarea" id="cmsBookServices">${escAttr((booking.services || []).join("\n"))}</textarea></div>
        <div class="cms-field"><label>可預約時段（一行一項）</label><textarea class="cms-textarea" id="cmsBookSlots">${escAttr((booking.slots || []).join("\n"))}</textarea></div>
        <div class="cms-field">
          <label>新增特定特休／連假公休日</label>
          <div style="display:flex;gap:8px;">
            <input type="date" class="cms-input" id="newHolidayDate" />
            <button type="button" class="cms-mini-btn" id="addHolidayBtn" style="white-space:nowrap;">＋ 加入公休</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
            ${(booking.holidays || []).map((d, i) => `<span class="rx-perk">${escAttr(d)} <button type="button" data-del-hol="${i}" style="color:var(--accent-seal);margin-left:4px;">×</button></span>`).join("") || '<span style="font-size:11px;color:var(--ink-muted);">目前尚未設定特定連假公休日</span>'}
          </div>
        </div>
      </div>
    `;

    cmsBody.querySelector("#cmsAnnToggle").addEventListener("change", (e) => { brand.announcementEnabled = e.target.checked; syncAndRender(false); });
    cmsBody.querySelector("#cmsAnnText").addEventListener("input", (e) => { brand.announcementText = e.target.value; syncAndRender(false); });
    cmsBody.querySelector("#cmsAnnEnd").addEventListener("change", (e) => { brand.announcementEndDate = e.target.value; syncAndRender(false); });
    cmsBody.querySelectorAll("[data-br]").forEach((inp) => inp.addEventListener("input", () => { brand[inp.dataset.br] = inp.value; syncAndRender(false); }));

    const addStoreBtn = cmsBody.querySelector("#addStoreBtn");
    if (addStoreBtn) {
      addStoreBtn.addEventListener("click", () => {
        if (stores.length >= 3) return;
        stores.push({
          id: "store_" + (stores.length + 1),
          shortName: `職人第 ${stores.length + 1} 店`,
          name: `職人眼鏡・第 ${stores.length + 1} 分店`,
          enabled: true,
          mrtBadge: "交通便利",
          address: "請填入分店地址",
          landmark: "周邊地標與停車說明",
          hours: "週二至週日 13:00 – 22:00",
          closedNote: "每週一公休",
          phone: "03-328-8318",
          openHour: 13,
          closeHour: 22,
          closedWeekday: 1,
          payments: ["Apple Pay", "LINE Pay", "街口支付"],
          doorImg: "assets/images/store-door-sign.jpg",
          mapImg: "",
          googleReviewUrl: "",
        });
        data.store = stores[0];
        syncAndRender(true);
      });
    }
    cmsBody.querySelectorAll("[data-del-store]").forEach((btn) =>
      btn.addEventListener("click", () => {
        stores.splice(Number(btn.dataset.delStore), 1);
        data.store = stores[0];
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-st-en]").forEach((cb) =>
      cb.addEventListener("change", () => {
        stores[Number(cb.dataset.stEn)].enabled = cb.checked;
        syncAndRender(false);
      })
    );
    cmsBody.querySelectorAll("[data-msi]").forEach((inp) =>
      inp.addEventListener("input", () => {
        stores[Number(inp.dataset.msi)][inp.dataset.k] = inp.value;
        data.store = stores[0];
        syncAndRender(false);
      })
    );
    cmsBody.querySelectorAll("[data-msi-day]").forEach((sel) =>
      sel.addEventListener("change", () => {
        stores[Number(sel.dataset.msiDay)].closedWeekday = Number(sel.value);
        data.store = stores[0];
        syncAndRender(false);
      })
    );
    cmsBody.querySelectorAll("[data-msi-pay]").forEach((inp) =>
      inp.addEventListener("input", () => {
        stores[Number(inp.dataset.msiPay)].payments = inp.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        data.store = stores[0];
        syncAndRender(false);
      })
    );
    cmsBody.querySelectorAll("[data-clear-smap]").forEach((btn) =>
      btn.addEventListener("click", () => {
        stores[Number(btn.dataset.clearSmap)].mapImg = "";
        syncAndRender(true);
      })
    );
    cmsBody.querySelectorAll("[data-opt]").forEach((inp) =>
      inp.addEventListener("input", () => {
        booking.optometrists[Number(inp.dataset.opt)] = inp.value;
        syncAndRender(false);
      })
    );
    cmsBody.querySelector("#cmsBookServices").addEventListener("input", (e) => { booking.services = e.target.value.split("\n").map((s) => s.trim()).filter(Boolean); syncAndRender(false); });
    cmsBody.querySelector("#cmsBookSlots").addEventListener("input", (e) => { booking.slots = e.target.value.split("\n").map((s) => s.trim()).filter(Boolean); syncAndRender(false); });

    cmsBody.querySelector("#addHolidayBtn").addEventListener("click", () => {
      const val = cmsBody.querySelector("#newHolidayDate").value;
      if (val && !(booking.holidays || []).includes(val)) {
        booking.holidays = booking.holidays || [];
        booking.holidays.push(val);
        booking.holidays.sort();
        syncAndRender(true);
      }
    });
    cmsBody.querySelectorAll("[data-del-hol]").forEach((btn) =>
      btn.addEventListener("click", () => {
        booking.holidays.splice(Number(btn.dataset.delHol), 1);
        syncAndRender(true);
      })
    );
    bindImageStudioTriggers((attr) => {
      const m = attr.match(/data-msi="(\d+)" data-k="(\w+)"/);
      return m ? (url) => { stores[Number(m[1])][m[2]] = url; data.store = stores[0]; syncAndRender(true); } : null;
    });
  }

  // ===== TAB 4: 鏡框畫冊 (含排序、複製、濾鏡圖庫) =====
  function renderLookbookEditor(data) {
    const items = data.lookbook || [];
    cmsBody.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span style="font-size:12px;color:var(--ink-secondary);">共 ${items.length} 款鏡框（第 1 款會同步顯示在首頁浮卡）</span>
        <button type="button" class="cms-mini-btn" id="addLookBtn">＋ 新增鏡框</button>
      </div>
      ${items
        .map(
          (item, i) => `
        <div class="cms-card">
          <div class="cms-card__head">
            <strong>#${i + 1} ${escAttr(item.title)}</strong>
            <div class="cms-action-group">
              <button type="button" class="cms-icon-btn" data-mv-lk="${i}:-1">↑</button>
              <button type="button" class="cms-icon-btn" data-mv-lk="${i}:1">↓</button>
              <button type="button" class="cms-icon-btn" data-cp-lk="${i}">⧉</button>
              <button type="button" class="cms-icon-btn cms-mini-btn--danger" data-del-lk="${i}">✕</button>
            </div>
          </div>
          <div class="cms-field"><label>鏡框照片</label>${imgPickerHtml(item.image, `data-lk="${i}" data-k="image"`)}</div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>尺寸銘文</label><input class="cms-input" data-lk="${i}" data-k="code" value="${escAttr(item.code)}" /></div>
            <div class="cms-field"><label>英文小標</label><input class="cms-input" data-lk="${i}" data-k="eyebrow" value="${escAttr(item.eyebrow)}" /></div>
          </div>
          <div class="cms-field"><label>款式名稱</label><input class="cms-input" data-lk="${i}" data-k="title" value="${escAttr(item.title)}" /></div>
          <div class="cms-field"><label>簡介說明</label><textarea class="cms-textarea" data-lk="${i}" data-k="desc">${escAttr(item.desc)}</textarea></div>
          <div class="cms-field"><label>臉型推薦</label><input class="cms-input" data-lk="${i}" data-k="fit" value="${escAttr(item.fit)}" /></div>
        </div>
      `
        )
        .join("")}
    `;

    cmsBody.querySelector("#addLookBtn").addEventListener("click", () => {
      data.lookbook.unshift({
        id: "lk_" + Date.now(),
        code: "48□20-145",
        eyebrow: "NEW / K-MINIMAL",
        title: "日韓輕量鈦金屬新款",
        desc: "極致輕盈配戴體驗，現場職人依臉型調整配重。",
        detailDesc: "全新到貨日韓選物框款，可搭超薄非球面鏡片。",
        fit: "不挑臉型・百搭款",
        cta: "檢視規格 →",
        image: "assets/images/frame-rosegold-front.jpg",
        specs: [{ k: "尺寸銘文", v: "48□20-145" }, { k: "推薦臉型", v: "百搭修飾" }, { k: "鏡片適配", v: "可搭超薄片" }],
        bookLabel: "想試戴新款日韓鈦金屬框",
      });
      syncAndRender(true);
    });
    cmsBody.querySelectorAll("[data-mv-lk]").forEach((b) => b.addEventListener("click", () => { const [i, d] = b.dataset.mvLk.split(":").map(Number); if (moveItem(data.lookbook, i, d)) syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-cp-lk]").forEach((b) => b.addEventListener("click", () => { cloneItem(data.lookbook, Number(b.dataset.cpLk)); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-del-lk]").forEach((b) => b.addEventListener("click", () => { data.lookbook.splice(Number(b.dataset.delLk), 1); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-lk]").forEach((inp) => inp.addEventListener("input", () => {
      const i = Number(inp.dataset.lk);
      data.lookbook[i][inp.dataset.k] = inp.value;
      if (inp.dataset.k === "desc") data.lookbook[i].detailDesc = inp.value;
      syncAndRender(false);
    }));
    bindImageStudioTriggers((attr) => {
      const m = attr.match(/data-lk="(\d+)"/);
      return m ? (url) => { data.lookbook[Number(m[1])].image = url; syncAndRender(true); } : null;
    });
  }

  // ===== TAB 5: 配鏡方案 + 授權鏡片品牌區 (標題、4 品牌／品項／背景圖皆可改) =====
  function renderPlansEditor(data) {
    const plans = data.plans || [];
    const lp = data.lensPartners || { heading: "AUTHORIZED OPTICAL LENS PARTNERS", items: [] };
    data.lensPartners = lp;
    cmsBody.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span style="font-size:12px;color:var(--ink-secondary);">共 ${plans.length} 組處方箋配鏡方案</span>
        <button type="button" class="cms-mini-btn" id="addPlanBtn">＋ 新增方案</button>
      </div>
      ${plans
        .map(
          (pl, i) => `
        <div class="cms-card">
          <div class="cms-card__head">
            <strong>#${i + 1} ${escAttr(pl.name)}</strong>
            <div class="cms-action-group">
              <button type="button" class="cms-icon-btn" data-mv-pl="${i}:-1">↑</button>
              <button type="button" class="cms-icon-btn" data-mv-pl="${i}:1">↓</button>
              <button type="button" class="cms-icon-btn" data-cp-pl="${i}">⧉</button>
              <button type="button" class="cms-icon-btn cms-mini-btn--danger" data-del-pl="${i}">✕</button>
            </div>
          </div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>方案編號</label><input class="cms-input" data-pl="${i}" data-k="tag" value="${escAttr(pl.tag)}" /></div>
            <div class="cms-field"><label>價格</label><input class="cms-input" data-pl="${i}" data-k="price" value="${escAttr(pl.price)}" /></div>
          </div>
          <div class="cms-field"><label>方案名稱</label><input class="cms-input" data-pl="${i}" data-k="name" value="${escAttr(pl.name)}" /></div>
          <div class="cms-field"><label>詳細說明</label><textarea class="cms-textarea" data-pl="${i}" data-k="desc">${escAttr(pl.desc)}</textarea></div>
          <div class="cms-field"><label>特色標籤（逗號分隔）</label><input class="cms-input" data-pl-perks="${i}" value="${escAttr((pl.perks || []).join(", "))}" /></div>
        </div>
      `
        )
        .join("")}

      <div class="cms-card" style="margin-top:16px;">
        <div class="cms-card__head"><strong>🔭 國際授權鏡片品牌區（標題、4 品牌／品項／背景圖）</strong></div>
        <div class="cms-field">
          <label>區塊上方標題文字</label>
          <input class="cms-input" id="cmsLpHeading" value="${escAttr(lp.heading)}" />
        </div>
        ${(lp.items || [])
          .map(
            (b, bi) => `
          <div style="background:var(--bg-paper);border-radius:12px;padding:10px;margin-bottom:8px;border:1px solid var(--line-subtle);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:11px;">
              <strong>品牌格 #${bi + 1}</strong>
              ${b.bgImg ? `<button type="button" class="cms-mini-btn" data-clear-lpbg="${bi}">清除背景圖</button>` : ""}
            </div>
            <div class="cms-grid-2">
              <div class="cms-field"><label>品牌名稱</label><input class="cms-input" data-lp="${bi}" data-k="brand" value="${escAttr(b.brand)}" /></div>
              <div class="cms-field"><label>品項說明</label><input class="cms-input" data-lp="${bi}" data-k="item" value="${escAttr(b.item)}" /></div>
            </div>
            <div class="cms-field" style="margin-bottom:0;">
              <label>方塊背景圖（選填，加上後文字自動反白提亮）</label>
              ${imgPickerHtml(b.bgImg || "", `data-lp="${bi}" data-k="bgImg"`)}
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
    cmsBody.querySelector("#addPlanBtn").addEventListener("click", () => {
      data.plans.push({ id: "rx_" + Date.now(), tag: "LIMITED // SEASONAL", name: "限時買一送一超值專案", prefix: "NT$", price: "1,500", suffix: "", desc: "檔期限定活動，歡迎揪親友同行或自配兩副日常交替。", perks: ["買一送一", "完整驗光", "終身保養"] });
      syncAndRender(true);
    });
    cmsBody.querySelectorAll("[data-mv-pl]").forEach((b) => b.addEventListener("click", () => { const [i, d] = b.dataset.mvPl.split(":").map(Number); if (moveItem(data.plans, i, d)) syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-cp-pl]").forEach((b) => b.addEventListener("click", () => { cloneItem(data.plans, Number(b.dataset.cpPl)); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-del-pl]").forEach((b) => b.addEventListener("click", () => { data.plans.splice(Number(b.dataset.delPl), 1); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-pl]").forEach((inp) => inp.addEventListener("input", () => {
      const i = Number(inp.dataset.pl);
      data.plans[i][inp.dataset.k] = inp.value;
      if (inp.dataset.k === "price") {
        data.plans[i].isTextPrice = !/^[0-9,]+$/.test(inp.value.trim());
        data.plans[i].prefix = data.plans[i].isTextPrice ? "" : "NT$";
      }
      syncAndRender(false);
    }));
    cmsBody.querySelectorAll("[data-pl-perks]").forEach((inp) => inp.addEventListener("input", () => {
      data.plans[Number(inp.dataset.plPerks)].perks = inp.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      syncAndRender(false);
    }));
    cmsBody.querySelector("#cmsLpHeading").addEventListener("input", (e) => { lp.heading = e.target.value; syncAndRender(false); });
    cmsBody.querySelectorAll("[data-lp]").forEach((inp) => inp.addEventListener("input", () => { lp.items[Number(inp.dataset.lp)][inp.dataset.k] = inp.value; syncAndRender(false); }));
    cmsBody.querySelectorAll("[data-clear-lpbg]").forEach((btn) => btn.addEventListener("click", () => { lp.items[Number(btn.dataset.clearLpbg)].bgImg = ""; syncAndRender(true); }));
    bindImageStudioTriggers((attr) => {
      const m = attr.match(/data-lp="(\d+)"/);
      return m ? (url) => { lp.items[Number(m[1])].bgImg = url; syncAndRender(true); } : null;
    });
  }

  // ===== TAB 6: 原木空間照片、驗光 4 步驟、超薄實驗室案例 =====
  function renderAtelierEditor(data) {
    const at = data.atelier;
    const cases = data.thinnessCases || [];
    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head"><strong>超薄光學實測案例照片</strong></div>
        ${cases
          .map(
            (c, i) => `
          <div style="background:var(--bg-paper);border-radius:12px;padding:10px;margin-bottom:10px;border:1px solid var(--line-subtle);">
            <div class="cms-grid-2">
              <div class="cms-field"><label>案例編號</label><input class="cms-input" data-tc="${i}" data-k="code" value="${escAttr(c.code)}" /></div>
              <div class="cms-field"><label>案例名稱</label><input class="cms-input" data-tc="${i}" data-k="name" value="${escAttr(c.name)}" /></div>
            </div>
            <div class="cms-field"><label>側面超薄實拍照</label>${imgPickerHtml(c.sideImg, `data-tc="${i}" data-k="sideImg"`)}</div>
            <div class="cms-field"><label>正面框型照</label>${imgPickerHtml(c.frontImg, `data-tc="${i}" data-k="frontImg"`)}</div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>原木空間照片與理念</strong></div>
        <div class="cms-field"><label>左側直排標語</label><input class="cms-input" data-at="spineText" value="${escAttr(at.spineText)}" /></div>
        <div class="cms-field"><label>空間主橫圖</label>${imgPickerHtml(at.mainImg, 'data-at="mainImg"')}</div>
        <div class="cms-field"><label>左側直圖（木牆）</label>${imgPickerHtml(at.wallImg, 'data-at="wallImg"')}</div>
        <div class="cms-field"><label>右下小圖（選鏡桌）</label>${imgPickerHtml(at.miniImg, 'data-at="miniImg"')}</div>
        <div class="cms-field"><label>深色哲學方塊文案</label><textarea class="cms-textarea" data-at="philosophy">${escAttr(at.philosophy)}</textarea></div>
        <div class="cms-field"><label>終身免費保養徽章（逗號分隔）</label><input class="cms-input" id="cmsCareBadges" value="${escAttr((at.careBadges || []).join(", "))}" /></div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>驗光工藝 4 步驟文案</strong></div>
        ${(at.steps || [])
          .map(
            (st, i) => `
          <div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px dashed var(--line-subtle);">
            <div class="cms-field"><label>步驟 0${i + 1} 標題</label><input class="cms-input" data-step="${i}" data-k="title" value="${escAttr(st.title)}" /></div>
            <div class="cms-field"><label>步驟 0${i + 1} 說明</label><textarea class="cms-textarea" style="min-height:48px;" data-step="${i}" data-k="desc">${escAttr(st.desc)}</textarea></div>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    cmsBody.querySelectorAll("[data-tc]").forEach((inp) => inp.addEventListener("input", () => { data.thinnessCases[Number(inp.dataset.tc)][inp.dataset.k] = inp.value; syncAndRender(false); }));
    cmsBody.querySelectorAll("[data-at]").forEach((inp) => inp.addEventListener("input", () => { at[inp.dataset.at] = inp.value; syncAndRender(false); }));
    cmsBody.querySelector("#cmsCareBadges").addEventListener("input", (e) => { at.careBadges = e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean); syncAndRender(false); });
    cmsBody.querySelectorAll("[data-step]").forEach((inp) => inp.addEventListener("input", () => { at.steps[Number(inp.dataset.step)][inp.dataset.k] = inp.value; syncAndRender(false); }));

    bindImageStudioTriggers((attr) => {
      const mTc = attr.match(/data-tc="(\d+)" data-k="(\w+)"/);
      if (mTc) return (url) => { data.thinnessCases[Number(mTc[1])][mTc[2]] = url; syncAndRender(true); };
      const mAt = attr.match(/data-at="(\w+)"/);
      if (mAt) return (url) => { at[mAt[1]] = url; syncAndRender(true); };
      return null;
    });
  }

  // ===== TAB 7: 日韓彩拋色票、顧客口碑與 FAQ =====
  function renderContactsAndReviewsEditor(data) {
    const ct = data.contacts;
    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head"><strong>日韓彩拋色票與經銷品牌</strong></div>
        <div class="cms-field"><label>經銷隱眼品牌標籤（逗號分隔）</label><input class="cms-input" id="cmsCtBrands" value="${escAttr((ct.brands || []).join(", "))}" /></div>
        ${(ct.swatches || [])
          .map(
            (sw, i) => `
          <div style="background:var(--bg-paper);border-radius:12px;padding:10px;margin-bottom:8px;border:1px solid var(--line-subtle);">
            <div class="cms-grid-2">
              <div class="cms-field"><label>色票短名</label><input class="cms-input" data-sw="${i}" data-k="short" value="${escAttr(sw.short)}" /></div>
              <div class="cms-field"><label>瞳色名稱</label><input class="cms-input" data-sw="${i}" data-k="name" value="${escAttr(sw.name)}" /></div>
            </div>
            <div class="cms-grid-2">
              <div class="cms-field"><label>品牌來源</label><input class="cms-input" data-sw="${i}" data-k="brand" value="${escAttr(sw.brand)}" /></div>
              <div class="cms-field"><label>規格（DIA）</label><input class="cms-input" data-sw="${i}" data-k="specs" value="${escAttr(sw.specs)}" /></div>
            </div>
            <div class="cms-grid-2" style="align-items:center;">
              <div class="cms-field"><label>瞳色漸層 亮色 / 深色</label>
                <div style="display:flex;gap:8px;">
                  <input type="color" data-sw="${i}" data-k="color1" value="${escAttr(sw.color1)}" style="width:42px;height:32px;cursor:pointer;" />
                  <input type="color" data-sw="${i}" data-k="color2" value="${escAttr(sw.color2)}" style="width:42px;height:32px;cursor:pointer;" />
                </div>
              </div>
              <div class="cms-field"><label>簡介</label><input class="cms-input" data-sw="${i}" data-k="desc" value="${escAttr(sw.desc)}" /></div>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="cms-card" style="margin-top:14px;">
        <div class="cms-card__head"><strong>⭐ 第一層 Google 5★ 好評自動輪播設定</strong></div>
        <label class="cms-toggle-row" style="margin-bottom:6px;">
          <span>在網站第一層自動輪播 Google 5★ 顧客好評</span>
          <input type="checkbox" id="cmsTopRevToggle" ${data.reviewsConfig && data.reviewsConfig.showTopCarousel ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent-seal);" />
        </label>
        <p style="font-size:11px;color:var(--ink-muted);">三家門市的 Google 商家評論連結請於「公告與門市」各自貼上，系統會自動顯示直連按鈕並輪播下方 5 星評論。</p>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;">
        <strong style="font-size:13px;">在地顧客口碑 (${(data.reviews || []).length})</strong>
        <button type="button" class="cms-mini-btn" id="addReviewBtn">＋ 新增好評</button>
      </div>
      ${(data.reviews || [])
        .map(
          (r, i) => `
        <div class="cms-card">
          <div class="cms-card__head">
            <strong>好評 #${i + 1}</strong>
            <div class="cms-action-group">
              <select class="cms-select" data-rev-star="${i}" style="width:auto;padding:4px 8px;font-size:11px;">
                <option value="5" ${Number(r.stars || 5) === 5 ? "selected" : ""}>★★★★★ 5星</option>
                <option value="4" ${Number(r.stars) === 4 ? "selected" : ""}>★★★★ 4星</option>
                <option value="3" ${Number(r.stars) === 3 ? "selected" : ""}>★★★ 3星（不入第一層輪播）</option>
              </select>
              <button type="button" class="cms-icon-btn cms-mini-btn--danger" data-del-rev="${i}">✕</button>
            </div>
          </div>
          <div class="cms-grid-2">
            <div class="cms-field"><label>顧客</label><input class="cms-input" data-rev="${i}" data-k="author" value="${escAttr(r.author)}" /></div>
            <div class="cms-field"><label>門市／標籤</label><input class="cms-input" data-rev="${i}" data-k="tag" value="${escAttr(r.tag)}" /></div>
          </div>
          <div class="cms-field"><label>評價內容</label><textarea class="cms-textarea" data-rev="${i}" data-k="quote">${escAttr(r.quote)}</textarea></div>
        </div>
      `
        )
        .join("")}

      <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;">
        <strong style="font-size:13px;">常見問答 FAQ (${(data.faqs || []).length})</strong>
        <button type="button" class="cms-mini-btn" id="addFaqBtn">＋ 新增問答</button>
      </div>
      ${(data.faqs || [])
        .map(
          (f, i) => `
        <div class="cms-card">
          <div class="cms-card__head"><strong>FAQ #${i + 1}</strong><button type="button" class="cms-icon-btn cms-mini-btn--danger" data-del-faq="${i}">✕</button></div>
          <div class="cms-field"><label>問題</label><input class="cms-input" data-faq="${i}" data-k="q" value="${escAttr(f.q)}" /></div>
          <div class="cms-field"><label>解答</label><textarea class="cms-textarea" data-faq="${i}" data-k="a">${escAttr(f.a)}</textarea></div>
        </div>
      `
        )
        .join("")}
    `;

    cmsBody.querySelector("#cmsCtBrands").addEventListener("input", (e) => { ct.brands = e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean); syncAndRender(false); });
    cmsBody.querySelectorAll("[data-sw]").forEach((inp) => inp.addEventListener("input", () => { ct.swatches[Number(inp.dataset.sw)][inp.dataset.k] = inp.value; syncAndRender(false); }));
    cmsBody.querySelector("#cmsTopRevToggle").addEventListener("change", (e) => {
      data.reviewsConfig = data.reviewsConfig || {};
      data.reviewsConfig.showTopCarousel = e.target.checked;
      syncAndRender(false);
    });
    cmsBody.querySelectorAll("[data-rev-star]").forEach((sel) =>
      sel.addEventListener("change", () => {
        data.reviews[Number(sel.dataset.revStar)].stars = Number(sel.value);
        syncAndRender(false);
      })
    );
    cmsBody.querySelector("#addReviewBtn").addEventListener("click", () => { data.reviews.unshift({ author: "王小姐 · 新莊民安店", tag: "日韓配鏡體驗", stars: 5, quote: "驗光細心又親切，選框審美超在線！" }); syncAndRender(true); });
    cmsBody.querySelector("#addFaqBtn").addEventListener("click", () => { data.faqs.push({ q: "門市附近方便停車嗎？", a: "門市對面全家便利商店旁即有停車場，開車或騎車都非常方便。" }); syncAndRender(true); });
    cmsBody.querySelectorAll("[data-del-rev]").forEach((b) => b.addEventListener("click", () => { data.reviews.splice(Number(b.dataset.delRev), 1); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-del-faq]").forEach((b) => b.addEventListener("click", () => { data.faqs.splice(Number(b.dataset.delFaq), 1); syncAndRender(true); }));
    cmsBody.querySelectorAll("[data-rev]").forEach((inp) => inp.addEventListener("input", () => { data.reviews[Number(inp.dataset.rev)][inp.dataset.k] = inp.value; syncAndRender(false); }));
    cmsBody.querySelectorAll("[data-faq]").forEach((inp) => inp.addEventListener("input", () => { data.faqs[Number(inp.dataset.faq)][inp.dataset.k] = inp.value; syncAndRender(false); }));
  }

  // ===== TAB 7.5: ☁️ 雲端直存同步設定 (手機隨時改，免覆蓋檔案直發全網) =====
  function renderCloudSyncEditor() {
    const cfg = window.ArtisanCloud.loadConfig();
    const isConnected = cfg.provider === "github" && cfg.owner && cfg.repo && cfg.token;

    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head">
          <strong>☁️ GitHub 免費雲端直存引擎（全年 $0）</strong>
          <span class="rx-perk" style="background:${isConnected ? "#dff4e7" : "var(--bg-wood-soft)"};color:${isConnected ? "#1b6b3a" : "var(--ink-secondary)"};">
            ${isConnected ? "已連線" : "未設定"}
          </span>
        </div>
        <p style="font-size:12px;line-height:1.7;color:var(--ink-secondary);margin-bottom:12px;">
          設定一次後，未來您只要用手機打開 <strong>您的官網網址/#admin</strong>，改文字、調版型、用濾鏡傳新照片，按下「發布到雲端官網」就會直接更新全網，<strong>完全免開電腦、免手動覆蓋檔案</strong>。
        </p>

        <div class="cms-grid-2">
          <div class="cms-field">
            <label>GitHub 帳號（Owner）</label>
            <input class="cms-input" id="cloudOwner" placeholder="例如：artisan-optical" value="${escAttr(cfg.owner)}" />
          </div>
          <div class="cms-field">
            <label>倉庫名稱（Repo）</label>
            <input class="cms-input" id="cloudRepo" placeholder="例如：official-mobile" value="${escAttr(cfg.repo)}" />
          </div>
        </div>
        <div class="cms-grid-2">
          <div class="cms-field">
            <label>分支名稱（Branch）</label>
            <input class="cms-input" id="cloudBranch" placeholder="main" value="${escAttr(cfg.branch || "main")}" />
          </div>
          <div class="cms-field">
            <label>存檔模式</label>
            <select class="cms-select" id="cloudProvider">
              <option value="github" ${cfg.provider === "github" ? "selected" : ""}>啟用 GitHub 雲端直存</option>
              <option value="none" ${cfg.provider !== "github" ? "selected" : ""}>暫停雲端（僅本機／草稿）</option>
            </select>
          </div>
        </div>
        <div class="cms-field">
          <label>Fine-grained Access Token（僅存在您自己的手機，不會外洩給客人）</label>
          <input type="password" class="cms-input" id="cloudToken" placeholder="github_pat_xxxxxxxx..." value="${escAttr(cfg.token)}" autocomplete="off" />
        </div>

        <div id="cloudTestStatus" style="font-size:11.5px;margin-bottom:10px;min-height:18px;color:var(--ink-secondary);"></div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn--primary" id="cloudSaveTestBtn" style="font-size:12px;">測試並啟用連線</button>
          <button type="button" class="btn btn--outline" id="cloudPullBtn" style="font-size:12px;" ${isConnected ? "" : "disabled"}>從雲端同步最新</button>
        </div>
        ${
          isConnected
            ? `<div style="margin-top:8px;display:grid;grid-template-columns:1fr auto;gap:8px;">
                 <button type="button" class="btn btn--outline" id="cloudCopyBindBtn" style="font-size:11.5px;">📱 複製「手機快速綁定碼」</button>
                 <button type="button" class="btn btn--outline" id="cloudLogoutBtn" style="font-size:11.5px;color:var(--accent-seal);">登出清除金鑰</button>
               </div>`
            : `<div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--line-subtle);">
                 <label style="display:block;font-size:11px;font-weight:600;color:var(--ink-secondary);margin-bottom:5px;">已有電腦產生的「手機快速綁定碼」？貼上直接綁定：</label>
                 <div style="display:flex;gap:6px;">
                   <input class="cms-input" id="cloudBindPaste" placeholder="貼上綁定碼..." />
                   <button type="button" class="cms-mini-btn" id="cloudApplyBindBtn" style="white-space:nowrap;">一鍵綁定</button>
                 </div>
               </div>`
        }
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>📖 3 分鐘免費開通教學（全年 $0）</strong></div>
        <ol style="padding-left:18px;font-size:12px;line-height:1.8;color:var(--ink-secondary);">
          <li>註冊免費 <strong>GitHub</strong> 帳號，建立一個公開倉庫（例如 <code>artisan-web</code>），把本資料夾檔案上傳並在 <strong>Settings → Pages</strong> 開啟上線。</li>
          <li>前往 GitHub <strong>Settings → Developer settings → Fine-grained tokens</strong>，建立新 Token，僅勾選此倉庫並開啟 <strong>Contents: Read and write</strong>。</li>
          <li>把帳號、倉庫名與 Token 貼回上方並按「測試並啟用連線」，以後用手機開網址 <code>#admin</code> 即可直接改全站並即時發布！</li>
        </ol>
      </div>
    `;

    const statusEl = cmsBody.querySelector("#cloudTestStatus");

    cmsBody.querySelector("#cloudSaveTestBtn").addEventListener("click", async () => {
      const nextCfg = {
        provider: cmsBody.querySelector("#cloudProvider").value,
        owner: cmsBody.querySelector("#cloudOwner").value.trim(),
        repo: cmsBody.querySelector("#cloudRepo").value.trim(),
        branch: cmsBody.querySelector("#cloudBranch").value.trim() || "main",
        token: cmsBody.querySelector("#cloudToken").value.trim(),
      };
      if (nextCfg.provider === "none") {
        window.ArtisanCloud.saveConfig(nextCfg);
        await checkLocalServer();
        renderCloudSyncEditor();
        window.ArtisanApp.showToast("已切換回本機／離線模式");
        return;
      }

      statusEl.textContent = "⏳ 正在測試 GitHub 雲端連線權限...";
      try {
        const res = await window.ArtisanCloud.testGithubConnection(nextCfg);
        if (!nextCfg.branch) nextCfg.branch = res.defaultBranch;
        window.ArtisanCloud.saveConfig(nextCfg);
        await checkLocalServer();
        statusEl.style.color = "#1b6b3a";
        statusEl.textContent = `✅ 連線成功！已綁定 ${res.fullName} (${nextCfg.branch})`;
        window.ArtisanApp.showToast("☁️ 雲端直存已成功啟用！");
        setTimeout(() => renderCloudSyncEditor(), 600);
      } catch (err) {
        statusEl.style.color = "var(--accent-seal)";
        statusEl.textContent = `❌ 連線失敗：${err.message}`;
      }
    });

    const pullBtn = cmsBody.querySelector("#cloudPullBtn");
    if (pullBtn) {
      pullBtn.addEventListener("click", async () => {
        statusEl.textContent = "⏳ 正在從雲端拉取最新版資料...";
        try {
          const latest = await window.ArtisanCloud.pullLatestFromCloud();
          localStorage.removeItem(window.ArtisanApp.STORAGE_KEY);
          window.ArtisanApp.applyData(latest, false);
          statusEl.style.color = "#1b6b3a";
          statusEl.textContent = "✅ 已同步雲端最新內容！";
          window.ArtisanApp.showToast("已拉取雲端最新官網資料！");
        } catch (err) {
          statusEl.style.color = "var(--accent-seal)";
          statusEl.textContent = `❌ 拉取失敗：${err.message}`;
        }
      });
    }

    const copyBindBtn = cmsBody.querySelector("#cloudCopyBindBtn");
    if (copyBindBtn) {
      copyBindBtn.addEventListener("click", async () => {
        const code = btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
        try {
          await navigator.clipboard.writeText(code);
          window.ArtisanApp.showToast("已複製手機快速綁定碼（請妥善保管勿外流）");
        } catch {
          window.prompt("請複製以下綁定碼貼到手機後台：", code);
        }
      });
    }

    const applyBindBtn = cmsBody.querySelector("#cloudApplyBindBtn");
    if (applyBindBtn) {
      applyBindBtn.addEventListener("click", async () => {
        try {
          const raw = cmsBody.querySelector("#cloudBindPaste").value.trim();
          const parsed = JSON.parse(decodeURIComponent(escape(atob(raw))));
          if (!parsed.owner || !parsed.repo || !parsed.token) throw new Error("格式無效");
          window.ArtisanCloud.saveConfig(parsed);
          await checkLocalServer();
          renderCloudSyncEditor();
          window.ArtisanApp.showToast("✅ 手機快速綁定成功！");
        } catch {
          window.ArtisanApp.showToast("綁定碼格式不正確，請重新複製");
        }
      });
    }

    const logoutBtn = cmsBody.querySelector("#cloudLogoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        if (!window.confirm("確定要清除這台裝置上的雲端金鑰嗎？")) return;
        window.ArtisanCloud.clearConfig();
        await checkLocalServer();
        renderCloudSyncEditor();
        window.ArtisanApp.showToast("已安全登出並清除金鑰");
      });
    }
  }

  // ===== TAB 8: 老闆 PIN 碼鎖定、10 版歷史時光機、JSON 匯入匯出 =====
  async function renderSecurityAndHistoryEditor(data) {
    const sec = data.security || { pinEnabled: false, pin: "8888", hideFooterAdminBtn: false };
    data.security = sec;

    cmsBody.innerHTML = `
      <div class="cms-card">
        <div class="cms-card__head"><strong>🔐 老闆 PIN 碼鎖定與入口隱藏</strong></div>
        <label class="cms-toggle-row">
          <span>開啟後台 PIN 碼保護（防顧客誤觸修改）</span>
          <input type="checkbox" id="cmsPinToggle" ${sec.pinEnabled ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent-seal);" />
        </label>
        <div class="cms-field">
          <label>管理員 PIN 碼（4–8 位數字，預設 8888）</label>
          <input type="text" inputmode="numeric" maxlength="8" class="cms-input" id="cmsPinValue" value="${escAttr(sec.pin)}" />
        </div>
        <label class="cms-toggle-row">
          <span>隱藏頁尾「⚙ 老闆管理後台」按鈕（改用網址 #admin 或長按 Logo 進入）</span>
          <input type="checkbox" id="cmsHideFooterBtn" ${sec.hideFooterAdminBtn ? "checked" : ""} style="width:18px;height:18px;accent-color:var(--accent-seal);" />
        </label>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>💾 整站設定檔備份 / 搬家還原</strong></div>
        <div class="cms-grid-2">
          <button type="button" class="btn btn--outline" id="exportJsonBtn" style="font-size:12px;">⬇ 匯出 JSON 備份</button>
          <label class="btn btn--outline" style="font-size:12px;cursor:pointer;">
            ⬆ 匯入 JSON 還原
            <input type="file" id="importJsonInput" accept="application/json" style="display:none;" />
          </label>
        </div>
      </div>

      <div class="cms-card">
        <div class="cms-card__head"><strong>🕰️ 版本時光機（自動保留最近 10 次存檔）</strong></div>
        <div id="historyListWrap"><p style="font-size:12px;color:var(--ink-muted);">正在讀取版本紀錄...</p></div>
      </div>
    `;

    cmsBody.querySelector("#cmsPinToggle").addEventListener("change", (e) => {
      sec.pinEnabled = e.target.checked;
      if (sec.pinEnabled) sessionStorage.setItem(PIN_SESSION_KEY, "1");
      syncAndRender(false);
    });
    cmsBody.querySelector("#cmsPinValue").addEventListener("input", (e) => { sec.pin = e.target.value.trim() || "8888"; syncAndRender(false); });
    cmsBody.querySelector("#cmsHideFooterBtn").addEventListener("change", (e) => { sec.hideFooterAdminBtn = e.target.checked; syncAndRender(false); });

    cmsBody.querySelector("#exportJsonBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(window.ArtisanApp.getData(), null, 2)], { type: "application/json;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `artisan-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      window.ArtisanApp.showToast("已下載完整 JSON 備份檔！");
    });

    cmsBody.querySelector("#importJsonInput").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed.brand || !parsed.store) throw new Error("格式不符");
          window.ArtisanApp.applyData(parsed, true);
          renderCmsTab();
          window.ArtisanApp.showToast("✅ 已成功匯入備份檔！（記得按下方儲存）");
        } catch {
          window.ArtisanApp.showToast("匯入失敗：檔案不是有效的職人設定 JSON");
        }
      };
      reader.readAsText(file, "utf-8");
    });

    await loadAndRenderHistory();
  }

  function saveLocalSnapshot(data) {
    try {
      const list = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || "[]");
      list.unshift({ id: "local_" + Date.now(), time: new Date().toLocaleString(), data: JSON.parse(JSON.stringify(data)) });
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(list.slice(0, 10)));
    } catch {
      // ignore quota
    }
  }

  async function loadAndRenderHistory() {
    const wrap = document.getElementById("historyListWrap");
    if (!wrap) return;

    const remote = await window.ArtisanCloud.listHistory();
    if (remote.items && remote.items.length) {
      wrap.innerHTML = remote.items
        .map(
          (h) => `
        <div class="history-item">
          <div><strong>${escAttr(h.time)}</strong><small>${escAttr(h.meta)}</small></div>
          <button type="button" class="cms-mini-btn" data-restore-src="${remote.source}" data-restore-id="${escAttr(h.id)}">回復此版</button>
        </div>
      `
        )
        .join("");

      wrap.querySelectorAll("[data-restore-id]").forEach((btn) =>
        btn.addEventListener("click", async () => {
          if (!window.confirm("確定要將官網回復到此歷史版本嗎？")) return;
          btn.disabled = true;
          btn.textContent = "回復中...";
          try {
            const restored = await window.ArtisanCloud.restoreHistory(btn.dataset.restoreSrc, btn.dataset.restoreId);
            localStorage.removeItem(window.ArtisanApp.STORAGE_KEY);
            window.ArtisanApp.applyData(restored, false);
            window.ArtisanApp.showToast("✅ 已從版本時光機成功還原並發布！");
            loadAndRenderHistory();
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "回復此版";
            window.ArtisanApp.showToast(`還原失敗：${err.message}`);
          }
        })
      );
      return;
    }

    // 離線 localStorage 快照清單
    const localList = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || "[]");
    if (!localList.length) {
      wrap.innerHTML = `<p style="font-size:12px;color:var(--ink-muted);">尚無歷史版本，按下儲存或發布後就會自動留下時間快照。</p>`;
      return;
    }
    wrap.innerHTML = localList
      .map(
        (h, i) => `
      <div class="history-item">
        <div><strong>${escAttr(h.time)}</strong><small>本機瀏覽器快照 #${i + 1}</small></div>
        <button type="button" class="cms-mini-btn" data-restore-local="${i}">回復此版</button>
      </div>
    `
      )
      .join("");
    wrap.querySelectorAll("[data-restore-local]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const snap = localList[Number(btn.dataset.restoreLocal)];
        if (snap && snap.data) {
          window.ArtisanApp.applyData(JSON.parse(JSON.stringify(snap.data)), true);
          window.ArtisanApp.showToast("✅ 已回復到此版本快照！");
        }
      })
    );
  }

  function bindImageStudioTriggers(resolver) {
    cmsBody.querySelectorAll("[data-studio-trigger]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cb = resolver(btn.dataset.studioTrigger);
        if (cb) openImageStudio(cb);
      });
    });
  }

  // -------------------------------------------------------
  // Footer Actions: Save / Export / Reset
  // -------------------------------------------------------
  const cmsPublishBar = document.getElementById("cmsPublishBar");

  function setPublishBar(type, text) {
    if (!cmsPublishBar) return;
    cmsPublishBar.className = "cms-publish-bar" + (type ? ` is-${type}` : "");
    cmsPublishBar.textContent = text || "";
  }

  cmsSaveBtn.addEventListener("click", async () => {
    const data = window.ArtisanApp.getData();
    saveLocalSnapshot(data);
    const oldText = cmsSaveBtn.textContent;
    cmsSaveBtn.disabled = true;
    cmsSaveBtn.textContent = storageMode === "github" ? "☁️ 發布中..." : "儲存中...";
    setPublishBar(
      "info",
      storageMode === "github"
        ? "⏳ 正在將最新設定推送至 GitHub 雲端，請稍候 2–3 秒..."
        : "⏳ 正在儲存設定..."
    );

    try {
      const result = await window.ArtisanCloud.saveSiteData(data);
      if (result.ok) {
        localStorage.removeItem(window.ArtisanApp.STORAGE_KEY);
        const shaNote = result.commitSha ? `（版本 #${result.commitSha}）` : "";
        setPublishBar("ok", `${result.message}${shaNote}`);
      } else {
        window.ArtisanApp.applyData(data, true);
        setPublishBar("info", result.message);
      }
      window.ArtisanApp.showToast(result.message);
      if (activeTab === "security") loadAndRenderHistory();
    } catch (err) {
      const errMsg = `❌ 發布失敗：${err.message}`;
      setPublishBar("err", errMsg);
      window.ArtisanApp.showToast(errMsg);
    } finally {
      cmsSaveBtn.disabled = false;
      cmsSaveBtn.textContent = oldText;
    }
  });

  cmsExportBtn.addEventListener("click", () => {
    const data = window.ArtisanApp.getData();
    const jsText = `/* Artisan Optical Site CMS Data - Exported ${new Date().toLocaleString()} */\nwindow.ARTISAN_DATA = ${JSON.stringify(data, null, 2)};\n`;
    const blob = new Blob([jsText], { type: "application/javascript;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "site-data.js";
    a.click();
    URL.revokeObjectURL(a.href);
    window.ArtisanApp.showToast("已下載 site-data.js（覆蓋 data/site-data.js 即可上線）");
  });

  cmsResetBtn.addEventListener("click", () => {
    if (!window.confirm("確定要放棄目前未存檔的修改並還原成設定檔內容嗎？")) return;
    window.ArtisanApp.clearDraft();
    renderCmsTab();
    window.ArtisanApp.showToast("已還原為設定檔內容");
  });
})();
