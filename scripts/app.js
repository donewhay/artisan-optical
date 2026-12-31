/* =========================================================
   Artisan Optical 職人眼鏡 — Full Data-Driven Pro Engine (v2.0)
   支援：四季主題換膚、章節排序與開關、限動／公告倒數與到期自動隱藏、
   全站無死角動態渲染、LINE/IG/FB 串接與連假公休預約防呆
   ========================================================= */

(() => {
  "use strict";

  const STORAGE_KEY = "artisan_optical_cms_draft_v2";
  const DEFAULT_DATA = JSON.parse(JSON.stringify(window.ARTISAN_DATA || {}));
  let siteData = loadInitialData();

  function loadInitialData() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.brand && parsed.sections && parsed.atelier && parsed.contacts) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatHeadline(text) {
    return esc(text)
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/==(.+?)==/g, '<mark class="hl-mark">$1</mark>')
      .replace(/\n/g, "<br />");
  }

  function formatRichText(text) {
    return esc(text)
      .replace(/==(.+?)==/g, '<mark class="hl-mark">$1</mark>')
      .replace(/\n/g, "<br />");
  }

  function daysRemaining(dateStr) {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${dateStr}T23:59:59`);
    if (Number.isNaN(target.getTime())) return null;
    const diff = target.getTime() - today.getTime();
    return Math.floor(diff / 86400000);
  }

  // Toast
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-show"), 2600);
  }

  // State
  const seenStoryIds = new Set();
  let labCaseIdx = 0;
  let labAngle = "side";
  let chosenIndex = 1.74;
  let activeIrisIdx = 0;
  let selectedService = "";

  // -------------------------------------------------------
  // 1. Master Full-Site Renderer
  // -------------------------------------------------------
  const DEFAULT_SHOWCASE = {
    enabled: true,
    mode: "marquee", // marquee(圖文跑馬卡片) | carousel(輪播海報橫幅) | ticker(極簡文字膠囊)
    speed: "normal", // slow | normal | fast
    items: [
      {
        id: "sc1",
        image: "assets/images/frame-rosegold-front.jpg",
        badge: "HOT",
        title: "透明配到好 NT$990 起",
        sub: "含日韓選框＋標準光學鏡片＋驗光",
        action: "scroll",
        payload: "#plans",
      },
      {
        id: "sc2",
        image: "assets/images/lens-hoya-side.jpg",
        badge: "1.74",
        title: "HOYA・SEIKO 超薄藏邊",
        sub: "600–1200 度高度近視專屬輕薄方案",
        action: "scroll",
        payload: "#thinness",
      },
      {
        id: "sc3",
        image: "assets/images/frame-tortoise-front.jpg",
        badge: "NEW",
        title: "本週日韓輕量新框到貨",
        sub: "百款無壓試戴・免費臉型比例建議",
        action: "scroll",
        payload: "#lookbook",
      },
      {
        id: "sc4",
        image: "assets/images/space-main.jpg",
        badge: "FREE",
        title: "終身免費洗框・換鼻墊",
        sub: "路過龜山文青店隨時進來保養微調",
        action: "booking",
        payload: "預約免費超音波洗框與調校保養",
      },
    ],
  };

  let showcaseCarouselTimer = null;
  let showcaseSlideIdx = 0;
  let topReviewTimer = null;
  let topReviewIdx = 0;
  let activeStoreIdx = 0;

  const DEFAULT_GOOGLE_WENQING =
    "https://www.google.com/search?q=%E8%81%B7%E4%BA%BA%E7%9C%BC%E9%8F%A1-%E6%96%87%E9%9D%92%E5%BA%97&stick=H4sIAAAAAAAA_wFCAL3_CAYiJTB4MzQ0MmE3NzFlYmZhM2FjOToweDE2MmQ4ZjAzYTA0OTNmOGOiBRbogbfkurrnnLzpj6Et5paH6Z2S5bqXHgb04kIAAAA&hl=zh-TW&mat=CRWcSsV8YsJYElcB88OiL0otVfr52pIX7PLlaz3qBkOxaVin_4dOfQzPddMqAzzMqPSiNETYCL24UBvRCTvFhqlSZfnR1a_CFO6f1IIWvVpnpKI5t2IbcTPhBqwkU28J3-M&authuser=0&ved=1t:350944#mpd=~6395782708844993557/customers/reviews";
  const DEFAULT_GOOGLE_MINAN =
    "https://www.google.com/search?q=%E8%81%B7%E4%BA%BA%E7%9C%BC%E9%8F%A1+%E6%B0%91%E5%AE%89%E8%A5%BF%E8%B7%AF&stick=H4sIAAAAAAAA_wFFALr_CAYiJTB4MzQ2ODFkNWYwNDJhYzQ1YjoweGE3OGI3Mzk5ZTg5NjY5ZmWiBRnogbfkurrnnLzpj6Eg5rCR5a6J6KW_6LevPHEn50UAAAA&hl=zh-TW&mat=CSYCTKcDnDV-ElYB88OiL1iCvHvKW8aPqEKM8gu2m8SafxhFcKGnJdFYeak1eWkcYZtI_f9aSYTtDutEAk-g0Tu14legIqlEYcCbW4zIkNIZZoYbyQsZIPT1gphreEE_Vg&authuser=0&ved=1t:350944#mpd=~9094346562050196006/customers/reviews";

  function ensureExtendedDefaults() {
    if (!siteData.brand) siteData.brand = {};
    if (!siteData.brand.topRightLogoImg || siteData.brand.topRightLogoImg === "assets/images/brand-logo.jpg") {
      siteData.brand.topRightLogoImg = "assets/images/brand-logo-circle.png";
    }
    siteData.brand.heroOrb = Object.assign(
      {
        bgImg: "",
        line1: "A7",
        line2: "268",
        ringText: "ARTISAN OPTICAL • CRAFTED VISION • ",
      },
      siteData.brand.heroOrb || {}
    );
    if (typeof siteData.brand.heroInsetImg !== "string") siteData.brand.heroInsetImg = "";
    if (typeof siteData.brand.heroInsetCode !== "string") siteData.brand.heroInsetCode = "";
    if (typeof siteData.brand.heroInsetLabel !== "string") siteData.brand.heroInsetLabel = "職人嚴選 ↗";

    if (!siteData.showcaseStrip || !Array.isArray(siteData.showcaseStrip.items)) {
      siteData.showcaseStrip = JSON.parse(JSON.stringify(DEFAULT_SHOWCASE));
    }

    // 多門市陣列 (最多 3 家)：由舊版 store 無縫升級，預設附文青店與民安店 Google 評論連結
    if (!siteData.store) siteData.store = {};
    if (!Array.isArray(siteData.stores) || !siteData.stores.length) {
      const s0 = Object.assign(
        {
          id: "store_1",
          shortName: "龜山文青店",
          name: "職人眼鏡・龜山文青店",
          enabled: true,
          mrtBadge: "近機捷 A7 體大站",
          address: "桃園市龜山區文青路 268 號",
          landmark: "文青路 × 文學路交叉口・對面全家與停車場",
          hours: "週二至週日 13:00 – 22:00",
          closedNote: "每週一公休（連假或特休異動以官方 FB 粉專為準）",
          phone: "03-328-8318",
          openHour: 13,
          closeHour: 22,
          closedWeekday: 1,
          payments: ["Apple Pay", "LINE Pay", "街口支付", "現金 / 刷卡"],
          doorImg: "assets/images/store-door-sign.jpg",
          mapImg: "",
          googleReviewUrl: DEFAULT_GOOGLE_WENQING,
        },
        siteData.store
      );
      if (!s0.shortName) s0.shortName = "龜山文青店";
      if (typeof s0.enabled !== "boolean") s0.enabled = true;
      if (!s0.googleReviewUrl) s0.googleReviewUrl = DEFAULT_GOOGLE_WENQING;

      const s1 = {
        id: "store_2",
        shortName: "新莊民安店",
        name: "職人眼鏡・新莊民安店",
        enabled: true,
        mrtBadge: "新莊民安商圈",
        address: "新北市新莊區民安西路 244 號",
        landmark: "民安西路生活圈・停車便利",
        hours: "週一至週日 11:30 – 22:00",
        closedNote: "最新營業與特休異動以官方 FB 粉專公告為準",
        phone: "02-8201-0505",
        openHour: 11,
        closeHour: 22,
        closedWeekday: -1,
        payments: ["Apple Pay", "LINE Pay", "街口支付", "現金 / 刷卡"],
        doorImg: "assets/images/space-main.jpg",
        mapImg: "",
        googleReviewUrl: DEFAULT_GOOGLE_MINAN,
      };
      siteData.stores = [s0, s1];
    }
    siteData.store = siteData.stores[0];

    // 預約驗光師 6 人名單預設
    if (!siteData.booking) siteData.booking = {};
    if (!Array.isArray(siteData.booking.optometrists) || !siteData.booking.optometrists.length) {
      siteData.booking.optometrists = [
        "林店長（資深驗光師）",
        "陳驗光師",
        "張驗光師",
        "黃驗光師",
        "王驗光師",
        "劉驗光師",
      ];
    }

    // 國際授權鏡片品牌區（標題＋4 品牌／品項／背景圖皆可改）
    if (!siteData.lensPartners || !Array.isArray(siteData.lensPartners.items)) {
      siteData.lensPartners = {
        heading: "AUTHORIZED OPTICAL LENS PARTNERS",
        items: [
          { brand: "HOYA", item: "日本光學", bgImg: "" },
          { brand: "SEIKO", item: "日本精工", bgImg: "" },
          { brand: "Kodak", item: "舒壓鏡片", bgImg: "" },
          { brand: "PENTAX", item: "精密光學", bgImg: "" },
        ],
      };
    }

    // 第一層 Google 4★/5★ 好評輪播開關
    if (!siteData.reviewsConfig) {
      siteData.reviewsConfig = { showTopCarousel: true };
    }
  }

  function renderAll() {
    ensureExtendedDefaults();
    applyThemeAndSecurity();
    applySectionOrderAndVisibility();
    renderBrandAndStore();
    renderHeroOrb();
    renderShowcaseStrip();
    renderTopReviewsBar();
    renderStoriesTray();
    renderThinnessLab();
    renderLookbook();
    renderPlans();
    renderLensPartners();
    renderAtelier();
    renderContacts();
    renderReviewsAndFaq();
    renderBookingFormOptions();
    updateLiveStoreStatus();
    handleScrollEffects();
  }

  function applyThemeAndSecurity() {
    const root = document.documentElement;
    root.setAttribute("data-theme", siteData.theme || "birch-red");

    const st = Object.assign(
      {
        heroLayout: "arch",
        lookbookLayout: "strip",
        radiusMode: "soft",
        spacingMode: "normal",
        cardStyle: "soft",
        customAccent: "",
        customPaper: "",
        textureMode: "paper",
        frameMask: "arch",
        heroFocusX: 50,
        heroFocusY: 22,
        fontStyle: "serif",
        fontScale: 1,
        headingTracking: "normal",
        textAlign: "left",
        highlightStyle: "underline",
        fxOpticalFocus: true,
        fxParallax: true,
        fxSheen: true,
        fxSplashIntro: true,
        fxKenBurns: false,
        fxAuraGlow: false,
        fxBokeh: false,
        fxMarquee: false,
        fxReadBar: true,
      },
      siteData.style || {}
    );
    siteData.style = st;

    root.setAttribute("data-hero-layout", st.heroLayout);
    root.setAttribute("data-lookbook-layout", st.lookbookLayout);
    root.setAttribute("data-radius", st.radiusMode);
    root.setAttribute("data-spacing", st.spacingMode);
    root.setAttribute("data-card-style", st.cardStyle);
    root.setAttribute("data-texture", st.textureMode);
    root.setAttribute("data-mask", st.frameMask);
    root.setAttribute("data-font", st.fontStyle);
    root.setAttribute("data-tracking", st.headingTracking);
    root.setAttribute("data-align", st.textAlign);
    root.setAttribute("data-highlight", st.highlightStyle);
    root.setAttribute("data-fx-focus", st.fxOpticalFocus ? "on" : "off");
    root.setAttribute("data-fx-sheen", st.fxSheen ? "on" : "off");
    root.setAttribute("data-fx-kenburns", st.fxKenBurns ? "on" : "off");
    root.setAttribute("data-fx-aura", st.fxAuraGlow ? "on" : "off");
    root.setAttribute("data-fx-bokeh", st.fxBokeh ? "on" : "off");
    root.setAttribute("data-fx-marquee", st.fxMarquee ? "on" : "off");
    root.setAttribute("data-fx-readbar", st.fxReadBar ? "on" : "off");
    root.style.setProperty("--font-scale", String(st.fontScale || 1));

    // 自訂品牌強調色 & 頁面底色覆寫
    if (st.customAccent && /^#[0-9a-fA-F]{6}$/.test(st.customAccent)) {
      root.style.setProperty("--accent-seal", st.customAccent);
      root.style.setProperty("--accent-seal-soft", `${st.customAccent}24`);
    } else {
      root.style.removeProperty("--accent-seal");
      root.style.removeProperty("--accent-seal-soft");
    }

    if (st.customPaper && /^#[0-9a-fA-F]{6}$/.test(st.customPaper)) {
      root.style.setProperty("--bg-paper", st.customPaper);
    } else {
      root.style.removeProperty("--bg-paper");
    }

    if (st.fxMarquee && rulerTrack) {
      rulerTrack.style.transform = "";
    }

    // 首頁主視覺圖片焦點位置 (X / Y)
    const heroImg = document.getElementById("heroMainImg");
    if (heroImg) {
      heroImg.style.objectPosition = `${st.heroFocusX ?? 50}% ${st.heroFocusY ?? 22}%`;
    }

    // 若關閉視差則歸零變形
    if (!st.fxParallax) {
      const inset = document.querySelector(".hero__inset-card");
      if (inset) inset.style.transform = "";
      if (heroImg) heroImg.style.transform = "scale(1.03)";
    }

    const hideBtn = !!(siteData.security && siteData.security.hideFooterAdminBtn);
    const footerAdminBtn = document.getElementById("footerAdminBtn");
    if (footerAdminBtn) footerAdminBtn.classList.toggle("is-hidden", hideBtn);
  }

  function applySectionOrderAndVisibility() {
    const container = document.getElementById("dynamicSectionsContainer");
    const navRail = document.getElementById("desktopRailNav");
    const drawerLinks = document.getElementById("drawerMenuLinks");
    const sectionsCfg = siteData.sections || [];

    let visibleOrder = 0;
    const railHtml = ['<a href="#top" class="is-active" data-section="top">00 // 限動與封面</a>'];
    const drawerHtml = [];

    sectionsCfg.forEach((cfg) => {
      const secEl = container.querySelector(`[data-sec-id="${cfg.id}"]`);
      if (!secEl) return;
      container.appendChild(secEl);

      if (cfg.enabled) {
        visibleOrder += 1;
        const numStr = String(visibleOrder).padStart(2, "0");
        secEl.style.display = "";
        const numEl = secEl.querySelector("[data-sec-num]");
        if (numEl) numEl.textContent = numStr;

        railHtml.push(`<a href="#${cfg.id}" data-section="${cfg.id}">${numStr} // ${esc(cfg.name)}</a>`);
        drawerHtml.push(
          `<a href="#${cfg.id}" class="drawer-link" data-close-sheet><strong>${esc(cfg.name)}</strong><span>${numStr} / ${cfg.id.toUpperCase()}</span></a>`
        );
      } else {
        secEl.style.display = "none";
      }
    });

    if (navRail) navRail.innerHTML = railHtml.join("");
    if (drawerLinks) {
      drawerLinks.innerHTML = drawerHtml.join("");
      drawerLinks.querySelectorAll("[data-close-sheet]").forEach((el) => el.addEventListener("click", closeAllSheets));
    }
  }

  function renderBrandAndStore() {
    const { brand, store, lookbook } = siteData;

    // 頂部公告 + 倒數計時 + 過期自動隱藏
    const announceBar = document.getElementById("announceBar");
    const announceText = document.getElementById("announceText");
    const announceCd = document.getElementById("announceCountdown");
    const remain = daysRemaining(brand.announcementEndDate);
    const expired = remain !== null && remain < 0;

    if (brand.announcementEnabled && brand.announcementText.trim() && !expired) {
      announceBar.classList.remove("is-hidden");
      announceText.innerHTML = formatRichText(brand.announcementText);
      if (remain !== null) {
        announceCd.style.display = "inline-flex";
        announceCd.textContent = remain === 0 ? "今日截止" : `倒數 ${remain} 天`;
      } else {
        announceCd.style.display = "none";
      }
    } else {
      announceBar.classList.add("is-hidden");
    }

    document.getElementById("brandZh").textContent = brand.zhName;
    document.getElementById("brandEn").textContent = brand.enName;
    const topLogoImg = document.getElementById("topRightLogoImg");
    if (topLogoImg) topLogoImg.src = brand.topRightLogoImg || "assets/images/brand-logo-circle.png";
    document.getElementById("heroZhTitle").textContent = brand.zhName;
    const splashZh = document.getElementById("splashZh");
    if (splashZh) splashZh.textContent = brand.zhName;
    document.getElementById("heroCodeLabel").textContent = brand.heroCode;
    document.getElementById("heroArchTag").textContent = brand.heroArchTag || "JK MINIMAL · SELECT";
    document.getElementById("heroMainImg").src = brand.heroMainImg || "assets/images/hero-lifestyle.jpg";
    document.getElementById("heroHeadline").innerHTML = formatHeadline(brand.heroHeadline);
    document.getElementById("heroLead").innerHTML = formatRichText(brand.heroLead);

    // 首頁左下浮卡（優先用獨立設定，未填則同步第 1 款鏡框）
    const insetImg = brand.heroInsetImg || (lookbook && lookbook[0] ? lookbook[0].image : "assets/images/frame-rosegold-front.jpg");
    const insetCode = brand.heroInsetCode || (lookbook && lookbook[0] ? lookbook[0].code : "48□19-145");
    document.getElementById("heroInsetImg").src = insetImg;
    document.getElementById("heroInsetCode").textContent = insetCode;
    const insetLabelEl = document.getElementById("heroInsetLabel");
    if (insetLabelEl) insetLabelEl.textContent = brand.heroInsetLabel || "職人嚴選 ↗";

    // 多門市切換與當前選中門市資訊渲染
    const enabledStores = (siteData.stores || []).filter((s) => s.enabled !== false);
    const activeStores = enabledStores.length ? enabledStores : siteData.stores || [store];
    if (activeStoreIdx >= activeStores.length) activeStoreIdx = 0;
    const curStore = activeStores[activeStoreIdx] || store;

    const tabsEl = document.getElementById("storeTabs");
    if (tabsEl) {
      if (activeStores.length > 1) {
        tabsEl.style.display = "flex";
        tabsEl.innerHTML = activeStores
          .map(
            (s, i) =>
              `<button type="button" class="store-tab-btn ${i === activeStoreIdx ? "is-active" : ""}" data-store-tab="${i}">${esc(s.shortName || s.name)}</button>`
          )
          .join("");
        tabsEl.querySelectorAll("[data-store-tab]").forEach((btn) =>
          btn.addEventListener("click", () => {
            activeStoreIdx = Number(btn.dataset.storeTab);
            renderBrandAndStore();
          })
        );
      } else {
        tabsEl.style.display = "none";
        tabsEl.innerHTML = "";
      }
    }

    document.getElementById("storeDoorImg").src = curStore.doorImg || "assets/images/store-door-sign.jpg";
    const customMapImg = document.getElementById("storeCustomMapImg");
    const vectorMapSvg = document.getElementById("storeVectorMapSvg");
    if (customMapImg && vectorMapSvg) {
      if (curStore.mapImg && curStore.mapImg.trim()) {
        customMapImg.src = curStore.mapImg.trim();
        customMapImg.style.display = "block";
        vectorMapSvg.style.display = "none";
      } else {
        customMapImg.style.display = "none";
        vectorMapSvg.style.display = "block";
      }
    }
    document.getElementById("storeName").textContent = curStore.name;
    document.getElementById("storeMrtBadge").textContent = curStore.mrtBadge || "";
    document.getElementById("storeAddress").textContent = curStore.address;
    document.getElementById("storeLandmark").textContent = curStore.landmark || "";
    document.getElementById("storeHours").textContent = curStore.hours;
    document.getElementById("storeClosedNote").textContent = curStore.closedNote || "";

    const cleanTel = (curStore.phone || "").replace(/[^0-9+]/g, "");
    const phoneLink = document.getElementById("storePhoneLink");
    phoneLink.textContent = curStore.phone;
    phoneLink.href = `tel:${cleanTel}`;
    document.getElementById("storeCallBtn").href = `tel:${cleanTel}`;

    const mapQuery = encodeURIComponent(`${curStore.address} ${brand.zhName}`);
    document.getElementById("storeMapLink").href = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

    document.getElementById("storePayBadges").innerHTML = (curStore.payments || [])
      .map((p) => `<span class="pay-badge">${esc(p)}</span>`)
      .join("");

    // 社群與 Google 商家評論快捷列
    const socialChips = [];
    const footerLinks = [];
    if (curStore.googleReviewUrl) {
      socialChips.push(`<a href="${esc(curStore.googleReviewUrl)}" target="_blank" rel="noopener noreferrer" class="social-chip">⭐ 查看本店 Google 評論 ↗</a>`);
    }
    if (brand.fbUrl) {
      socialChips.push(`<a href="${esc(brand.fbUrl)}" target="_blank" rel="noopener noreferrer" class="social-chip">Facebook 粉專 ↗</a>`);
      footerLinks.push(`<a href="${esc(brand.fbUrl)}" target="_blank" rel="noopener noreferrer">Facebook 官方粉專 ↗</a>`);
    }
    if (brand.lineUrl) {
      socialChips.push(`<a href="${esc(brand.lineUrl)}" target="_blank" rel="noopener noreferrer" class="social-chip social-chip--line">LINE 官方預約 ↗</a>`);
      footerLinks.push(`<a href="${esc(brand.lineUrl)}" target="_blank" rel="noopener noreferrer">LINE 官方帳號 ↗</a>`);
    }
    if (brand.igUrl) {
      socialChips.push(`<a href="${esc(brand.igUrl)}" target="_blank" rel="noopener noreferrer" class="social-chip social-chip--ig">Instagram ↗</a>`);
      footerLinks.push(`<a href="${esc(brand.igUrl)}" target="_blank" rel="noopener noreferrer">Instagram ↗</a>`);
    }
    footerLinks.push(`<a href="tel:${cleanTel}">${esc(curStore.phone)}</a>`);

    document.getElementById("storeSocialRow").innerHTML = socialChips.join("");
    document.getElementById("footerSocialLinks").innerHTML = footerLinks.join("");
  }

  // 圓形旋轉控牌 (圓形底圖 + 5字 + 5字 + 40字外環旋轉)
  function renderHeroOrb() {
    const orb = (siteData.brand && siteData.brand.heroOrb) || {};
    const badgeEl = document.getElementById("heroOrbBadge");
    const bgEl = document.getElementById("heroOrbBg");
    const l1 = document.getElementById("orbLine1");
    const l2 = document.getElementById("orbLine2");
    const ringPath = document.getElementById("orbRingTextPath");
    const ringTextEl = document.getElementById("orbRingTextEl");
    if (!badgeEl) return;

    const line1 = String(orb.line1 ?? "A7").slice(0, 5);
    const line2 = String(orb.line2 ?? "268").slice(0, 5);
    const ring = String(orb.ringText ?? "ARTISAN OPTICAL • CRAFTED VISION • ").slice(0, 40);

    if (orb.bgImg && orb.bgImg.trim()) {
      bgEl.src = orb.bgImg.trim();
      badgeEl.classList.add("has-bg");
    } else {
      bgEl.src = "";
      badgeEl.classList.remove("has-bg");
    }

    if (l1) l1.textContent = line1;
    if (l2) l2.textContent = line2;
    if (ringPath) ringPath.textContent = ring;
    if (ringTextEl) {
      // 依據字數自動微調字距，讓 1~40 字在圓周上始終勻稱
      const len = Math.max(1, ring.length);
      const hasCjk = /[\u4e00-\u9fff]/.test(ring);
      const size = len > 32 ? 7.2 : len > 24 ? 7.8 : 8.4;
      const tracking = hasCjk ? (len > 18 ? 1.0 : 2.2) : (len > 32 ? 1.1 : 2.0);
      ringTextEl.setAttribute("font-size", String(size));
      ringTextEl.setAttribute("letter-spacing", String(tracking));
    }
  }

  // 黃金動態焦點櫥窗帶 (3 種動態模式，支援點擊跳轉)
  function triggerShowcaseAction(item) {
    if (!item) return;
    if (item.action === "scroll" && item.payload) {
      const target = document.querySelector(item.payload);
      if (target) target.scrollIntoView({ behavior: "smooth" });
    } else if (item.action === "link" && item.payload) {
      window.open(item.payload, "_blank", "noopener,noreferrer");
    } else {
      openBookingWithNote(item.payload || item.title);
    }
  }

  function renderShowcaseStrip() {
    clearInterval(showcaseCarouselTimer);
    const container = document.getElementById("showcaseStrip");
    if (!container) return;
    const sc = siteData.showcaseStrip || DEFAULT_SHOWCASE;
    const items = sc.items || [];

    if (!sc.enabled || !items.length) {
      container.classList.add("is-hidden");
      container.innerHTML = "";
      return;
    }
    container.classList.remove("is-hidden");

    const speedSec = sc.speed === "slow" ? "36s" : sc.speed === "fast" ? "14s" : "24s";

    if (sc.mode === "carousel") {
      if (showcaseSlideIdx >= items.length) showcaseSlideIdx = 0;
      container.innerHTML = `
        <div class="sc-carousel">
          <div class="sc-carousel__frame" id="scCarouselFrame">
            ${items
              .map(
                (it, i) => `
              <div class="sc-carousel__slide ${i === showcaseSlideIdx ? "is-active" : ""}" data-sc-slide="${i}">
                <img src="${esc(it.image || "assets/images/hero-lifestyle.jpg")}" alt="${esc(it.title)}" />
                <div class="sc-carousel__overlay">
                  ${it.badge ? `<span class="sc-card__badge">${esc(it.badge)}</span>` : ""}
                  <strong>${esc(it.title)}</strong>
                  ${it.sub ? `<span>${esc(it.sub)}</span>` : ""}
                </div>
              </div>
            `
              )
              .join("")}
          </div>
          <div class="sc-carousel__dots">
            ${items.map((_, i) => `<button type="button" class="sc-dot ${i === showcaseSlideIdx ? "is-active" : ""}" data-sc-dot="${i}" aria-label="第 ${i + 1} 則"></button>`).join("")}
          </div>
        </div>
      `;

      const setSlide = (idx) => {
        showcaseSlideIdx = (idx + items.length) % items.length;
        container.querySelectorAll("[data-sc-slide]").forEach((s, i) => s.classList.toggle("is-active", i === showcaseSlideIdx));
        container.querySelectorAll("[data-sc-dot]").forEach((d, i) => d.classList.toggle("is-active", i === showcaseSlideIdx));
      };

      container.querySelectorAll("[data-sc-dot]").forEach((dot) => {
        dot.addEventListener("click", () => setSlide(Number(dot.dataset.scDot)));
      });
      container.querySelector("#scCarouselFrame").addEventListener("click", () => {
        triggerShowcaseAction(items[showcaseSlideIdx]);
      });

      if (items.length > 1) {
        const intervalMs = sc.speed === "slow" ? 6000 : sc.speed === "fast" ? 2800 : 4200;
        showcaseCarouselTimer = setInterval(() => setSlide(showcaseSlideIdx + 1), intervalMs);
      }
      return;
    }

    if (sc.mode === "ticker") {
      const doubled = items.concat(items);
      container.innerHTML = `
        <div class="sc-marquee-viewport">
          <div class="sc-marquee-track" style="--sc-speed:${speedSec};">
            ${doubled
              .map(
                (it, idx) => `
              <button type="button" class="sc-ticker-pill" data-sc-idx="${idx % items.length}">
                ${it.badge ? `<i>${esc(it.badge)}</i>` : ""}
                <strong>${esc(it.title)}</strong>
                ${it.sub ? `<span style="opacity:0.7;">· ${esc(it.sub)}</span>` : ""}
              </button>
            `
              )
              .join("")}
          </div>
        </div>
      `;
    } else {
      // 預設模式 A: 絲滑圖文卡片無限跑馬帶
      const doubled = items.concat(items);
      container.innerHTML = `
        <div class="sc-marquee-viewport">
          <div class="sc-marquee-track" style="--sc-speed:${speedSec};">
            ${doubled
              .map(
                (it, idx) => `
              <button type="button" class="sc-card" data-sc-idx="${idx % items.length}">
                ${it.image ? `<span class="sc-card__thumb"><img src="${esc(it.image)}" alt="${esc(it.title)}" /></span>` : ""}
                <span class="sc-card__info">
                  ${it.badge ? `<span class="sc-card__badge">${esc(it.badge)}</span>` : ""}
                  <strong class="sc-card__title">${esc(it.title)}</strong>
                  ${it.sub ? `<span class="sc-card__sub">${esc(it.sub)}</span>` : ""}
                </span>
              </button>
            `
              )
              .join("")}
          </div>
        </div>
      `;
    }

    container.querySelectorAll("[data-sc-idx]").forEach((btn) => {
      btn.addEventListener("click", () => triggerShowcaseAction(items[Number(btn.dataset.scIdx)]));
    });
  }

  // 第一層 Google 4★/5★ 好評自動輪播條 + 三家門市商家評論直連
  function renderTopReviewsBar() {
    clearInterval(topReviewTimer);
    const bar = document.getElementById("topReviewsBar");
    if (!bar) return;
    const cfg = siteData.reviewsConfig || { showTopCarousel: true };
    const fiveStarReviews = (siteData.reviews || []).filter((r) => Number(r.stars || 5) === 5);
    const highReviews = fiveStarReviews.length
      ? fiveStarReviews
      : (siteData.reviews || []).filter((r) => Number(r.stars || 5) >= 4);

    if (!cfg.showTopCarousel || !highReviews.length) {
      bar.classList.add("is-hidden");
      bar.innerHTML = "";
      return;
    }
    bar.classList.remove("is-hidden");
    if (topReviewIdx >= highReviews.length) topReviewIdx = 0;

    const storeLinks = (siteData.stores || [])
      .filter((s) => s.enabled !== false && s.googleReviewUrl)
      .map(
        (s) =>
          `<a href="${esc(s.googleReviewUrl)}" target="_blank" rel="noopener noreferrer" class="g-review-pill">${esc(s.shortName || s.name)} ↗</a>`
      )
      .join("");

    bar.innerHTML = `
      <div class="top-reviews__head">
        <span class="top-reviews__badge"><i>★★★★★</i> Google 5★ 真實口碑</span>
        <div class="top-reviews__store-links">${storeLinks}</div>
      </div>
      <div class="top-reviews__stage">
        ${highReviews
          .map((r, i) => {
            const stCount = Math.max(4, Math.min(5, Number(r.stars) || 5));
            return `
              <div class="top-review-slide ${i === topReviewIdx ? "is-active" : ""}" data-tr-slide="${i}">
                <p class="top-review-slide__quote">「${esc(r.quote)}」</p>
                <div class="top-review-slide__meta">
                  <span><strong style="color:var(--ink-primary);">${esc(r.author)}</strong> · ${esc(r.tag)}</span>
                  <span class="top-review-slide__stars">${"★".repeat(stCount)}</span>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
      ${
        highReviews.length > 1
          ? `<div class="top-reviews__dots">${highReviews
              .map((_, i) => `<button type="button" class="sc-dot ${i === topReviewIdx ? "is-active" : ""}" data-tr-dot="${i}" aria-label="好評 ${i + 1}"></button>`)
              .join("")}</div>`
          : ""
      }
    `;

    const setIdx = (idx) => {
      topReviewIdx = (idx + highReviews.length) % highReviews.length;
      bar.querySelectorAll("[data-tr-slide]").forEach((el, i) => el.classList.toggle("is-active", i === topReviewIdx));
      bar.querySelectorAll("[data-tr-dot]").forEach((el, i) => el.classList.toggle("is-active", i === topReviewIdx));
    };

    bar.querySelectorAll("[data-tr-dot]").forEach((d) => d.addEventListener("click", () => setIdx(Number(d.dataset.trDot))));
    if (highReviews.length > 1) {
      topReviewTimer = setInterval(() => setIdx(topReviewIdx + 1), 4200);
    }
  }

  // 國際授權鏡片品牌區（標題 + 4 格品牌／品項／背景圖皆動態渲染）
  function renderLensPartners() {
    const lp = siteData.lensPartners || {};
    const labelEl = document.getElementById("lensPartnersLabel");
    const gridEl = document.getElementById("lensPartnersGrid");
    if (labelEl) labelEl.textContent = lp.heading || "AUTHORIZED OPTICAL LENS PARTNERS";
    if (!gridEl) return;
    const items = lp.items || [];
    gridEl.style.gridTemplateColumns = `repeat(${Math.min(4, Math.max(2, items.length))}, 1fr)`;
    gridEl.innerHTML = items
      .map((it) => {
        const hasBg = !!(it.bgImg && it.bgImg.trim());
        const bgStyle = hasBg ? `style="background-image:url('${esc(it.bgImg.trim())}')" ` : "";
        return `
          <div class="lens-brand-pill ${hasBg ? "has-bg" : ""}" ${bgStyle}>
            <strong>${esc(it.brand)}</strong>
            <span>${esc(it.item)}</span>
          </div>
        `;
      })
      .join("");
  }

  function getActiveStories() {
    return (siteData.stories || []).filter((st) => {
      const rem = daysRemaining(st.expiresAt);
      return rem === null || rem >= 0;
    });
  }

  function renderStoriesTray() {
    const list = document.getElementById("storiesList");
    const stories = getActiveStories();
    list.innerHTML = stories
      .map((st, idx) => {
        const ringClass = `story-bubble__ring--${st.ring || "hot"}`;
        const seenClass = seenStoryIds.has(st.id) ? "is-seen" : "";
        const rem = daysRemaining(st.expiresAt);
        const badgeText = rem !== null && rem <= 7 ? `${rem === 0 ? "末日" : rem + "天"}` : st.badge;
        return `
          <button type="button" class="story-bubble ${seenClass}" data-open-story="${idx}" aria-label="觀看限時動態：${esc(st.label)}">
            <span class="story-bubble__ring ${ringClass}">
              <span class="story-bubble__inner">
                <img src="${esc(st.cover)}" alt="${esc(st.label)}" />
              </span>
              ${badgeText ? `<span class="story-bubble__badge">${esc(badgeText)}</span>` : ""}
            </span>
            <span class="story-bubble__label">${esc(st.label)}</span>
          </button>
        `;
      })
      .join("");

    list.querySelectorAll("[data-open-story]").forEach((btn) => {
      btn.addEventListener("click", () => openStoryGroup(Number(btn.dataset.openStory)));
    });
  }

  function renderThinnessLab() {
    const cases = siteData.thinnessCases || [];
    if (!cases.length) return;
    if (labCaseIdx >= cases.length) labCaseIdx = 0;

    const tabsEl = document.getElementById("labTabs");
    tabsEl.innerHTML = cases
      .map(
        (c, i) => `
        <button type="button" class="lab-tab ${i === labCaseIdx ? "is-active" : ""}" data-lab-idx="${i}" role="tab" aria-selected="${i === labCaseIdx}">
          <span class="lab-tab__code">${esc(c.code)}</span>
          <span class="lab-tab__name">${esc(c.name)}</span>
        </button>
      `
      )
      .join("");

    tabsEl.querySelectorAll("[data-lab-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labCaseIdx = Number(btn.dataset.labIdx);
        renderThinnessLab();
      });
    });

    const cur = cases[labCaseIdx];
    const imgEl = document.getElementById("labPhoto");
    const tagEl = document.getElementById("labPhotoTag");
    imgEl.src = labAngle === "front" ? cur.frontImg : cur.sideImg;
    tagEl.textContent = labAngle === "front" ? cur.frontTag : cur.sideTag;
  }

  function renderLookbook() {
    const track = document.getElementById("lookbookTrack");
    track.innerHTML = (siteData.lookbook || [])
      .map(
        (item, idx) => `
        <button type="button" class="look-card" data-open-look="${idx}">
          <div class="look-card__media">
            <span class="look-card__code">${esc(item.code)}</span>
            <img src="${esc(item.image)}" alt="${esc(item.title)}" loading="lazy" />
          </div>
          <div class="look-card__body">
            <div class="look-card__eyebrow">${esc(item.eyebrow)}</div>
            <h3 class="look-card__title">${esc(item.title)}</h3>
            <p class="look-card__desc">${esc(item.desc)}</p>
            <div class="look-card__foot">
              <span>${esc(item.fit)}</span>
              <span class="look-card__cta">${esc(item.cta || "檢視規格 →")}</span>
            </div>
          </div>
        </button>
      `
      )
      .join("");

    track.querySelectorAll("[data-open-look]").forEach((el) => {
      el.addEventListener("click", () => openLookDetail(Number(el.dataset.openLook)));
    });
  }

  function renderPlans() {
    const wrap = document.getElementById("ticketAccordion");
    wrap.innerHTML = (siteData.plans || [])
      .map((plan, idx) => {
        const isOpen = idx === 0;
        const priceHtml = plan.isTextPrice
          ? `<span class="rx-ticket__price" style="font-size: 15px; font-family: var(--font-serif-tc); font-weight: 600;">${esc(plan.price)}</span>`
          : `<span class="rx-ticket__price">${plan.prefix ? `<small>${esc(plan.prefix)}</small>` : ""}${esc(plan.price)}${plan.suffix ? `<small>${esc(plan.suffix)}</small>` : ""}</span>`;
        return `
          <article class="rx-ticket ${isOpen ? "is-open" : ""}">
            <button type="button" class="rx-ticket__trigger" aria-expanded="${isOpen}">
              <span class="rx-ticket__left">
                <span class="rx-ticket__tag">${esc(plan.tag)}</span>
                <span class="rx-ticket__name">${esc(plan.name)}</span>
              </span>
              <span class="rx-ticket__right">
                ${priceHtml}
                <span class="rx-ticket__plus" aria-hidden="true">+</span>
              </span>
            </button>
            <div class="rx-ticket__panel"><div class="rx-ticket__inner"><div class="rx-ticket__content">
              ${formatRichText(plan.desc)}
              <div class="rx-perks">${(plan.perks || []).map((pk) => `<span class="rx-perk">${esc(pk)}</span>`).join("")}</div>
            </div></div></div>
          </article>
        `;
      })
      .join("");

    wrap.querySelectorAll(".rx-ticket__trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const parent = trigger.closest(".rx-ticket");
        const wasOpen = parent.classList.contains("is-open");
        wrap.querySelectorAll(".rx-ticket").forEach((t) => {
          t.classList.remove("is-open");
          t.querySelector(".rx-ticket__trigger").setAttribute("aria-expanded", "false");
        });
        if (!wasOpen) {
          parent.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
        }
      });
    });
  }

  function renderAtelier() {
    const at = siteData.atelier || {};
    document.getElementById("atelierSpineText").textContent = at.spineText || "";
    document.getElementById("atelierMainImg").src = at.mainImg || "assets/images/space-main.jpg";
    document.getElementById("atelierMainCap").textContent = at.mainCap || "";
    document.getElementById("atelierWallImg").src = at.wallImg || "assets/images/space-wood-wall.jpg";
    document.getElementById("atelierWallCap").textContent = at.wallCap || "";
    document.getElementById("atelierMiniImg").src = at.miniImg || "assets/images/frames-table-strip.jpg";
    document.getElementById("atelierPhilosophy").textContent = at.philosophy || "";

    document.getElementById("atelierSteps").innerHTML = (at.steps || [])
      .map(
        (st, i) => `
        <li class="craft-step">
          <span class="craft-step__idx">${String(i + 1).padStart(2, "0")}</span>
          <div>
            <h3 class="craft-step__title">${esc(st.title)}</h3>
            <p class="craft-step__desc">${esc(st.desc)}</p>
          </div>
        </li>
      `
      )
      .join("");

    document.getElementById("atelierCareBadges").innerHTML = (at.careBadges || [])
      .map((b) => `<div class="care-badge">${esc(b)}</div>`)
      .join("");
  }

  function renderContacts() {
    const ct = siteData.contacts || {};
    const swatches = ct.swatches || [];
    if (activeIrisIdx >= swatches.length) activeIrisIdx = 0;

    const row = document.getElementById("irisSwatchRow");
    row.innerHTML = swatches
      .map(
        (sw, i) => `
        <button type="button" class="swatch-btn ${i === activeIrisIdx ? "is-active" : ""}" data-iris-idx="${i}" role="tab" aria-selected="${i === activeIrisIdx}">
          <span class="swatch-dot" style="background: radial-gradient(circle, ${esc(sw.color1)}, ${esc(sw.color2)});"></span>
          <span>${esc(sw.short)}</span>
        </button>
      `
      )
      .join("");

    row.querySelectorAll("[data-iris-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeIrisIdx = Number(btn.dataset.irisIdx);
        renderContacts();
      });
    });

    const cur = swatches[activeIrisIdx];
    if (cur) {
      const orb = document.getElementById("irisOrb");
      orb.style.background = `radial-gradient(circle at 38% 36%, ${cur.color1} 0%, ${cur.color2} 58%, #151618 100%)`;
      orb.style.boxShadow = `inset 0 0 18px rgba(0,0,0,0.55), 0 0 28px ${cur.color1}44`;
      document.getElementById("irisBrand").textContent = cur.brand;
      document.getElementById("irisName").textContent = cur.name;
      document.getElementById("irisSpecs").innerHTML = `<span>${esc(cur.specs)}</span>`;
      document.getElementById("irisDesc").textContent = cur.desc;
    }

    document.getElementById("contactBrandTags").innerHTML = (ct.brands || [])
      .map((b) => `<span>${esc(b)}</span>`)
      .join("");
  }

  function renderReviewsAndFaq() {
    const gBar = document.getElementById("reviewsGoogleBar");
    if (gBar) {
      const storeLinks = (siteData.stores || []).filter((s) => s.enabled !== false && s.googleReviewUrl);
      gBar.innerHTML = storeLinks
        .map(
          (s) =>
            `<a href="${esc(s.googleReviewUrl)}" target="_blank" rel="noopener noreferrer" class="reviews-google-btn"><b>★</b> ${esc(s.shortName || s.name)} Google 評論 ↗</a>`
        )
        .join("");
    }

    document.getElementById("reviewsTrack").innerHTML = (siteData.reviews || [])
      .map((rev) => {
        const stars = "★".repeat(Math.max(1, Math.min(5, Number(rev.stars) || 5)));
        return `
          <article class="review-card">
            <div>
              <div class="review-stars">${stars}</div>
              <p class="review-quote" style="margin-top: 8px;">「${esc(rev.quote)}」</p>
            </div>
            <div class="review-meta"><strong>${esc(rev.author)}</strong><span>${esc(rev.tag)}</span></div>
          </article>
        `;
      })
      .join("");

    const faqList = document.getElementById("faqList");
    faqList.innerHTML = (siteData.faqs || [])
      .map(
        (faq, idx) => `
        <article class="faq-item ${idx === 0 ? "is-open" : ""}">
          <button type="button" class="faq-trigger" aria-expanded="${idx === 0}">
            <span>${esc(faq.q)}</span><span class="faq-icon" aria-hidden="true">+</span>
          </button>
          <div class="faq-panel"><div class="faq-inner"><p class="faq-answer">${esc(faq.a)}</p></div></div>
        </article>
      `
      )
      .join("");

    faqList.querySelectorAll(".faq-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const item = trigger.closest(".faq-item");
        const willOpen = !item.classList.contains("is-open");
        item.classList.toggle("is-open", willOpen);
        trigger.setAttribute("aria-expanded", String(willOpen));
      });
    });
  }

  function renderBookingFormOptions() {
    const bk = siteData.booking || {};
    // 1. 門市選擇（多門市自動顯示）
    const activeStores = (siteData.stores || []).filter((s) => s.enabled !== false);
    const storeGroup = document.getElementById("bookStoreGroup");
    const storeSelect = document.getElementById("bookStore");
    if (storeSelect && storeGroup) {
      storeSelect.innerHTML = activeStores
        .map((s) => `<option value="${esc(s.name)}（${esc(s.address)}）">${esc(s.name)}</option>`)
        .join("");
      storeGroup.style.display = activeStores.length > 0 ? "" : "none";
    }

    // 2. 服務項目
    const services = bk.services || ["一般配鏡／日韓選框"];
    if (!selectedService || !services.includes(selectedService)) {
      selectedService = services[0];
    }

    const chipsWrap = document.getElementById("serviceChips");
    chipsWrap.innerHTML = services
      .map(
        (sv) => `<button type="button" class="chip-opt ${sv === selectedService ? "is-selected" : ""}" data-val="${esc(sv)}">${esc(sv)}</button>`
      )
      .join("");

    chipsWrap.querySelectorAll(".chip-opt").forEach((chip) => {
      chip.addEventListener("click", () => {
        chipsWrap.querySelectorAll(".chip-opt").forEach((c) => c.classList.remove("is-selected"));
        chip.classList.add("is-selected");
        selectedService = chip.dataset.val;
      });
    });

    // 3. 熟悉的驗光師 (不指定 + 6 位名單)
    const optSelect = document.getElementById("bookOptometrist");
    if (optSelect) {
      const opts = (bk.optometrists || []).filter((n) => n && n.trim());
      optSelect.innerHTML =
        `<option value="不指定（由門市安排）">不指定（由門市安排）</option>` +
        opts.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
    }

    // 4. 時段
    const slotSelect = document.getElementById("bookSlot");
    const slots = bk.slots || ["13:00–15:00 午後時段", "15:00–18:00 下午時段", "18:00–21:00 晚間時段"];
    slotSelect.innerHTML = slots.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
  }

  // -------------------------------------------------------
  // 2. IG Stories Full-Screen Player
  // -------------------------------------------------------
  const storyViewer = document.getElementById("storyViewer");
  const storyStage = document.getElementById("storyStage");
  const SLIDE_DURATION = 5500;
  let activeGroupIdx = 0;
  let activeSlideIdx = 0;
  let storyRaf = null;
  let slideElapsed = 0;
  let lastTick = 0;
  let storyPaused = false;

  function openStoryGroup(groupIdx) {
    const stories = getActiveStories();
    if (!stories[groupIdx]) return;
    activeGroupIdx = groupIdx;
    activeSlideIdx = 0;
    seenStoryIds.add(stories[groupIdx].id);
    renderStoriesTray();
    storyViewer.classList.add("is-open");
    document.body.style.overflow = "hidden";
    renderActiveSlide();
  }

  function closeStoryViewer() {
    cancelAnimationFrame(storyRaf);
    storyViewer.classList.remove("is-open");
    document.body.style.overflow = "";
  }

  function renderActiveSlide() {
    cancelAnimationFrame(storyRaf);
    const stories = getActiveStories();
    const group = stories[activeGroupIdx];
    if (!group || !group.slides || !group.slides.length) {
      closeStoryViewer();
      return;
    }
    seenStoryIds.add(group.id);
    const slide = group.slides[activeSlideIdx] || group.slides[0];

    document.getElementById("storyAvatar").src = group.cover;
    document.getElementById("storyGroupTitle").textContent = group.label;
    document.getElementById("storyGroupSub").textContent = `ARTISAN STORIES · ${activeSlideIdx + 1}/${group.slides.length}`;
    document.getElementById("storyBgImg").src = slide.image;
    document.getElementById("storyTag").textContent = slide.tag || "ARTISAN SELECT";
    document.getElementById("storyTitle").textContent = slide.title || "";
    document.getElementById("storyDesc").textContent = slide.desc || "";

    const ctaBtn = document.getElementById("storyCtaBtn");
    ctaBtn.textContent = `${slide.ctaText || "預約諮詢"} →`;
    ctaBtn.onclick = () => {
      closeStoryViewer();
      if (slide.ctaAction === "scroll" && slide.ctaPayload) {
        const target = document.querySelector(slide.ctaPayload);
        if (target) target.scrollIntoView({ behavior: "smooth" });
      } else if (slide.ctaAction === "link" && slide.ctaPayload) {
        window.open(slide.ctaPayload, "_blank", "noopener,noreferrer");
      } else {
        openBookingWithNote(slide.ctaPayload || slide.title);
      }
    };

    document.getElementById("storyProgress").innerHTML = group.slides
      .map((_, i) => `<div class="story-progress__seg"><div class="story-progress__fill" data-seg="${i}" style="width:${i < activeSlideIdx ? "100%" : "0%"}"></div></div>`)
      .join("");

    slideElapsed = 0;
    lastTick = performance.now();
    storyPaused = false;
    storyRaf = requestAnimationFrame(tickStory);
  }

  function tickStory(now) {
    if (!storyViewer.classList.contains("is-open")) return;
    if (!storyPaused) {
      slideElapsed += now - lastTick;
      const pct = Math.min(100, (slideElapsed / SLIDE_DURATION) * 100);
      const fill = document.querySelector(`#storyProgress [data-seg="${activeSlideIdx}"]`);
      if (fill) fill.style.width = `${pct}%`;
      if (slideElapsed >= SLIDE_DURATION) {
        goNextSlide();
        return;
      }
    }
    lastTick = now;
    storyRaf = requestAnimationFrame(tickStory);
  }

  function goNextSlide() {
    const stories = getActiveStories();
    const group = stories[activeGroupIdx];
    if (group && activeSlideIdx + 1 < group.slides.length) {
      activeSlideIdx += 1;
      renderActiveSlide();
    } else if (activeGroupIdx + 1 < stories.length) {
      activeGroupIdx += 1;
      activeSlideIdx = 0;
      renderStoriesTray();
      renderActiveSlide();
    } else {
      closeStoryViewer();
    }
  }

  function goPrevSlide() {
    if (activeSlideIdx > 0) {
      activeSlideIdx -= 1;
      renderActiveSlide();
    } else if (activeGroupIdx > 0) {
      activeGroupIdx -= 1;
      const prevGroup = getActiveStories()[activeGroupIdx];
      activeSlideIdx = Math.max(0, (prevGroup.slides?.length || 1) - 1);
      renderActiveSlide();
    } else {
      slideElapsed = 0;
    }
  }

  document.getElementById("closeStoryBtn").addEventListener("click", closeStoryViewer);
  document.getElementById("storyPrevZone").addEventListener("click", goPrevSlide);
  document.getElementById("storyNextZone").addEventListener("click", goNextSlide);
  document.getElementById("storyNextGroupBtn").addEventListener("click", () => {
    const stories = getActiveStories();
    if (activeGroupIdx + 1 < stories.length) {
      activeGroupIdx += 1;
      activeSlideIdx = 0;
      renderActiveSlide();
    } else {
      closeStoryViewer();
    }
  });

  storyStage.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("button")) storyPaused = true;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => {
    storyStage.addEventListener(ev, () => {
      storyPaused = false;
      lastTick = performance.now();
    });
  });

  // -------------------------------------------------------
  // 3. Live Store Status + Holiday Check
  // -------------------------------------------------------
  function updateLiveStoreStatus() {
    const store = siteData.store || {};
    const holidays = (siteData.booking && siteData.booking.holidays) || [];
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const day = now.getDay();
    const hour = now.getHours();
    const closedDay = typeof store.closedWeekday === "number" ? store.closedWeekday : 1;
    const openH = Number(store.openHour ?? 13);
    const closeH = Number(store.closeHour ?? 22);
    const isHoliday = holidays.includes(todayStr);
    const isClosedDay = isHoliday || (closedDay >= 0 && day === closedDay);
    const isOpen = !isClosedDay && hour >= openH && hour < closeH;

    const pillLabel = document.getElementById("liveStatusLabel");
    const dot = document.getElementById("liveStatusDot");
    const railDot = document.getElementById("railStatusDot");
    const railText = document.getElementById("railStatusText");

    if (isOpen) {
      pillLabel.textContent = `營業中 · 至 ${closeH}:00`;
      dot.classList.remove("is-closed");
      if (railDot) railDot.classList.remove("is-closed");
      if (railText) railText.textContent = `${store.name} · 營業中`;
    } else if (isHoliday) {
      pillLabel.textContent = "特休公休 · 可預約";
      dot.classList.add("is-closed");
      if (railDot) railDot.classList.add("is-closed");
      if (railText) railText.textContent = "今日特休 · 歡迎線上預約";
    } else if (isClosedDay) {
      pillLabel.textContent = "今日公休 · 可預約";
      dot.classList.add("is-closed");
      if (railDot) railDot.classList.add("is-closed");
      if (railText) railText.textContent = "今日公休 · 歡迎線上預約";
    } else {
      pillLabel.textContent = `${openH}:00 營業 · 可預約`;
      dot.classList.add("is-closed");
      if (railDot) railDot.classList.add("is-closed");
      if (railText) railText.textContent = `${openH}:00–${closeH}:00 · 歡迎預約`;
    }
  }

  // -------------------------------------------------------
  // 4. Scroll Effects & Reveal
  // -------------------------------------------------------
  const rulerTrack = document.getElementById("opticalRulerTrack");
  const dockLinks = document.querySelectorAll("[data-dock]");

  function handleScrollEffects() {
    const y = window.scrollY || 0;
    const readBar = document.getElementById("readProgressBar");
    if (readBar && siteData.style && siteData.style.fxReadBar) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      readBar.style.width = `${Math.min(100, (y / maxScroll) * 100).toFixed(1)}%`;
    }

    if (rulerTrack && !(siteData.style && siteData.style.fxMarquee)) {
      rulerTrack.style.transform = `translate3d(${-((y * 0.28) % 240)}px, 0, 0)`;
    }

    // 首頁景深視差 (Parallax)
    if (siteData.style && siteData.style.fxParallax && !siteData.style.fxKenBurns && y < 680) {
      const heroImg = document.getElementById("heroMainImg");
      const inset = document.querySelector(".hero__inset-card");
      if (heroImg) heroImg.style.transform = `scale(1.05) translate3d(0, ${(y * 0.08).toFixed(1)}px, 0)`;
      if (inset && siteData.style.heroLayout !== "split" && siteData.style.heroLayout !== "card-deck") {
        inset.style.transform = `translate3d(0, ${(-y * 0.06).toFixed(1)}px, 0)`;
      }
    }

    const visibleSecs = [document.getElementById("top")].concat(
      Array.from(document.querySelectorAll("#dynamicSectionsContainer > section")).filter((el) => el.style.display !== "none")
    );
    let currentId = "top";
    const threshold = y + window.innerHeight * 0.34;
    for (const sec of visibleSecs) {
      if (sec && sec.offsetTop <= threshold) currentId = sec.id;
    }

    const dockMap = { top: "top", thinness: "thinness", lookbook: "lookbook", plans: "lookbook", atelier: "lookbook", contacts: "thinness", reviews: "visit", visit: "visit" };
    const activeDock = dockMap[currentId] || "top";
    dockLinks.forEach((el) => el.classList.toggle("is-active", el.dataset.dock === activeDock));
    document.querySelectorAll("#desktopRailNav a").forEach((el) => el.classList.toggle("is-active", el.dataset.section === currentId));
  }
  window.addEventListener("scroll", handleScrollEffects, { passive: true });

  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: "0px 0px -10px 0px" }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // -------------------------------------------------------
  // 5. Optical Thinness Calculator Controls
  // -------------------------------------------------------
  const diopterSlider = document.getElementById("diopterSlider");
  function calcEdgeThickness(diopterNum, indexVal) {
    const D = diopterNum / 100;
    const sag = ((24 * 24 * D) / (2000 * (indexVal - 1))) * (indexVal >= 1.6 ? 0.88 : 1.0);
    return +(1.3 + sag).toFixed(1);
  }

  function updateThinnessCalc() {
    const degree = Number(diopterSlider.value);
    document.getElementById("diopterReadout").innerHTML = `${(-degree / 100).toFixed(2)}D <span>${degree} 度</span>`;
    const stdMm = calcEdgeThickness(degree, 1.56);
    const chosenMm = calcEdgeThickness(degree, chosenIndex);
    document.getElementById("barStd").style.width = `${Math.min(100, (stdMm / 7.6) * 100)}%`;
    document.getElementById("barChosen").style.width = `${Math.min(100, (chosenMm / 7.6) * 100)}%`;
    document.getElementById("valStd").textContent = `${stdMm.toFixed(1)}mm`;
    document.getElementById("valChosen").textContent = `${chosenMm.toFixed(1)}mm`;
    document.getElementById("chosenIdxLabel").textContent = `${chosenIndex.toFixed(2)} 職人`;
    const pct = Math.max(0, Math.round(((stdMm - chosenMm) / stdMm) * 100));
    document.getElementById("savingPercent").textContent = pct === 0 ? "基準" : `-${pct}%`;
    document.getElementById("heroOpticalCode").textContent = `PD 62mm · ${chosenIndex.toFixed(2)} AS`;

    const advice = document.getElementById("labAdvice");
    if (degree <= 350) advice.textContent = "350 度以下鏡片本身輕巧，選擇 1.56 或 1.60 非球面即可擁有極佳透光與優雅纖細線條。";
    else if (degree <= 600) advice.textContent = "400–600 度建議升級 1.60 或 1.67 超薄非球面鏡片，能明顯減輕鼻樑負擔並抑制餘光變形。";
    else if (degree <= 850) advice.textContent = "600–850 度強烈推薦搭配 46–48mm 日韓輕巧圓框與 1.67／1.74 非球面鏡片，大幅消弭「厚重酒瓶底」與側面凸出感。";
    else advice.textContent = "900 度以上屬於超高度近視，由職人精準評估框距、採用 1.74 極薄雙非球面與小框藏邊技術，讓側面依然俐落！";
  }

  document.querySelectorAll("[data-lab-angle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-lab-angle]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      labAngle = btn.dataset.labAngle;
      renderThinnessLab();
    });
  });

  document.querySelectorAll(".index-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".index-pill").forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");
      chosenIndex = parseFloat(pill.dataset.index);
      updateThinnessCalc();
    });
  });
  diopterSlider.addEventListener("input", updateThinnessCalc);

  // -------------------------------------------------------
  // 6. Bottom Sheets & Booking Concierge (with Holiday Warning + LINE/FB)
  // -------------------------------------------------------
  const backdrop = document.getElementById("sheetBackdrop");
  const menuSheet = document.getElementById("menuSheet");
  const lookSheet = document.getElementById("lookSheet");
  const bookingSheet = document.getElementById("bookingSheet");
  const openMenuBtn = document.getElementById("openMenuBtn");

  function closeAllSheets() {
    [menuSheet, lookSheet, bookingSheet].forEach((s) => s.classList.remove("is-open"));
    backdrop.classList.remove("is-open");
    openMenuBtn.setAttribute("aria-expanded", "false");
    if (!document.body.classList.contains("is-cms-split")) {
      document.body.style.overflow = "";
    }
  }

  function openSheet(sheetEl) {
    closeAllSheets();
    backdrop.classList.add("is-open");
    sheetEl.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  openMenuBtn.addEventListener("click", () => {
    openSheet(menuSheet);
    openMenuBtn.setAttribute("aria-expanded", "true");
  });
  backdrop.addEventListener("click", closeAllSheets);
  document.querySelectorAll("[data-close-sheet]").forEach((el) => el.addEventListener("click", closeAllSheets));

  function openLookDetail(index) {
    const item = (siteData.lookbook || [])[index];
    if (!item) return;
    document.getElementById("lookSheetTitle").textContent = item.title;
    document.getElementById("lookDetailImg").src = item.image;
    document.getElementById("lookDetailDesc").textContent = item.detailDesc || item.desc;
    document.getElementById("lookDetailSpecs").innerHTML = (item.specs || [])
      .map((s) => `<div class="detail-spec"><small>${esc(s.k)}</small><strong>${esc(s.v)}</strong></div>`)
      .join("");
    document.getElementById("lookBookBtn").onclick = () => openBookingWithNote(item.bookLabel || `想試戴：${item.title}`);
    openSheet(lookSheet);
  }

  document.querySelectorAll(".hero__inset-card").forEach((el) => {
    el.addEventListener("click", () => openLookDetail(0));
  });

  const bookDateInput = document.getElementById("bookDate");
  const bookNoteInput = document.getElementById("bookNote");
  const holidayWarn = document.getElementById("holidayWarn");
  const bookingResult = document.getElementById("bookingResult");
  const bookingSummaryText = document.getElementById("bookingSummaryText");

  function checkSelectedBookingDate() {
    const val = bookDateInput.value;
    if (!val) {
      holidayWarn.classList.remove("is-show");
      return;
    }
    const holidays = (siteData.booking && siteData.booking.holidays) || [];
    const closedDay = siteData.store ? siteData.store.closedWeekday : 1;
    const d = new Date(`${val}T12:00:00`);
    if (holidays.includes(val)) {
      holidayWarn.textContent = `⚠ ${val} 為門市特別公休日，建議改選其他日期或先私訊確認！`;
      holidayWarn.classList.add("is-show");
    } else if (closedDay >= 0 && d.getDay() === closedDay) {
      holidayWarn.textContent = "⚠ 您選擇的日期為門市固定公休日，建議改選週二至週日時段。";
      holidayWarn.classList.add("is-show");
    } else {
      holidayWarn.classList.remove("is-show");
    }
  }
  bookDateInput.addEventListener("change", checkSelectedBookingDate);

  function setDefaultBookingDate() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const closedDay = siteData.store ? siteData.store.closedWeekday : 1;
    if (closedDay >= 0 && d.getDay() === closedDay) d.setDate(d.getDate() + 1);
    bookDateInput.value = d.toISOString().split("T")[0];
  }

  function openBookingWithNote(prefill) {
    bookingResult.classList.remove("is-visible");
    if (prefill && prefill !== "預約專業驗光" && prefill !== "預約驗光與配鏡諮詢") {
      bookNoteInput.value = prefill;
    }
    checkSelectedBookingDate();
    openSheet(bookingSheet);
  }

  document.querySelectorAll("[data-open-booking]").forEach((btn) => {
    btn.addEventListener("click", () => openBookingWithNote(btn.dataset.openBooking));
  });

  document.getElementById("bookingForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const chosenStoreEl = document.getElementById("bookStore");
    const chosenOptEl = document.getElementById("bookOptometrist");
    const name = document.getElementById("bookName").value.trim() || "貴賓";
    const phone = (document.getElementById("bookPhone") && document.getElementById("bookPhone").value.trim()) || "未填寫";
    const date = bookDateInput.value || "近期方便時段";
    const slot = document.getElementById("bookSlot").value;
    const note = bookNoteInput.value.trim() || "無特別備註";
    const { brand, store } = siteData;
    const storeText = (chosenStoreEl && chosenStoreEl.value) || `${store.name}（${store.address}）`;
    const optText = (chosenOptEl && chosenOptEl.value) || "不指定（由門市安排）";

    const msg = [
      `【${brand.zhName} ${brand.enName}・預約諮詢】`,
      `預約門市：${storeText}`,
      `熟悉驗光師：${optText}`,
      `預約確認回覆聯絡資料：${name} / ${phone}`,
      `預約項目：${selectedService}`,
      `希望時間：${date}（${slot}）`,
      `度數／備註：${note}`,
      "請問此時段方便安排驗光與試戴嗎？謝謝！",
    ].join("\n");

    bookingSummaryText.textContent = msg;
    const actionWrap = document.getElementById("bookingActionBtns");
    let btns = `<button type="button" class="btn btn--primary" id="copyBookingBtn">複製預約訊息</button>`;
    if (brand.lineUrl) {
      btns += `<a href="${esc(brand.lineUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn--outline" style="background:#06c755;color:#fff;border-color:#06c755;">前往 LINE 私訊 ↗</a>`;
    } else if (brand.fbUrl) {
      btns += `<a href="${esc(brand.fbUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn--outline">前往 FB 粉專私訊 ↗</a>`;
    }
    actionWrap.innerHTML = btns;
    actionWrap.querySelector("#copyBookingBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(msg);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = msg;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast("已複製預約訊息！請直接貼上私訊門市");
    });

    bookingResult.classList.add("is-visible");
    showToast("已產生專屬預約單！");
  });

  // 光學對焦開場動畫播放
  function playSplashIntro(force = false) {
    const el = document.getElementById("splashIntro");
    if (!el) return;
    if (!force) {
      if (window.location.hash === "#admin") return;
      if (!siteData.style || !siteData.style.fxSplashIntro) return;
      if (sessionStorage.getItem("artisan_splash_seen") === "1") return;
      sessionStorage.setItem("artisan_splash_seen", "1");
    }
    el.classList.remove("is-playing");
    void el.offsetWidth; // restart CSS animation
    el.classList.add("is-playing");
    setTimeout(() => {
      el.classList.remove("is-playing");
    }, 1150);
  }

  // Expose API for CMS
  window.ArtisanApp = {
    STORAGE_KEY,
    getData: () => siteData,
    getDefaultData: () => JSON.parse(JSON.stringify(DEFAULT_DATA)),
    applyData: (newData, persistDraft = true) => {
      siteData = newData;
      if (persistDraft) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(siteData));
        } catch {
          // ignore
        }
      }
      renderAll();
    },
    clearDraft: () => {
      localStorage.removeItem(STORAGE_KEY);
      siteData = JSON.parse(JSON.stringify(DEFAULT_DATA));
      renderAll();
    },
    playSplashIntro,
    closeAllSheets,
    showToast,
  };

  // 線上瀏覽時背景防快取檢查最新 site-data.js（若無本機草稿，自動同步雲端最新版）
  async function syncFreshOnlineData() {
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    if (localStorage.getItem(STORAGE_KEY)) return; // 編輯草稿中不覆寫
    try {
      const res = await fetch(`data/site-data.js?v=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const txt = await res.text();
      const idx = txt.indexOf("window.ARTISAN_DATA");
      if (idx === -1) return;
      const fresh = JSON.parse(txt.slice(txt.indexOf("{", idx), txt.lastIndexOf("}") + 1));
      if (fresh && fresh.brand && JSON.stringify(fresh) !== JSON.stringify(siteData)) {
        siteData = fresh;
        renderAll();
      }
    } catch {
      // ignore offline or parse errors
    }
  }

  // Init
  renderAll();
  updateThinnessCalc();
  setDefaultBookingDate();
  playSplashIntro(false);
  syncFreshOnlineData();
})();
