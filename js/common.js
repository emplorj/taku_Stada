// Cached GitHub Pages documents also move to the primary site.
(function () {
  if (location.hostname !== "emplorj.github.io") return;
  var pathname = location.pathname;
  if (pathname !== "/taku_Stada" && pathname.indexOf("/taku_Stada/") !== 0) return;
  pathname = pathname.slice("/taku_Stada".length) || "/";
  if (/^\/shinjuku_crawler(?:\.html)?$/.test(pathname)) pathname = "/shinjuku_crawler";
  else pathname = pathname.replace(/\/index(?:\.html)?$/, "/").replace(/\.html$/, "");
  location.replace("https://taku-stada.vercel.app" + pathname + location.search + location.hash);
})();

// ==========================================================================
// 0. フォント Preload（即時実行 — DOMContentLoaded を待たない）
// ==========================================================================
(function () {
  // ギルドは別の本文フォントを使う。共通フォントはCSSで必要になった時に取得する。
  if (document.body?.matches(".guild-background, .page-request-form-guild")) return;
  // common.js 自身の <script> タグから fonts/ への相対パスを解決
  var scripts = document.getElementsByTagName("script");
  var baseFontPath = "fonts/"; // デフォルト（ルート直下の HTML 用）
  for (var i = 0; i < scripts.length; i++) {
    var src = scripts[i].getAttribute("src") || "";
    if (src.indexOf("common.js") !== -1) {
      // "js/common.js" → "fonts/"、 "../js/common.js" → "../fonts/" など
      baseFontPath = src.replace(/js\/common\.js.*$/, "fonts/");
      break;
    }
  }
  var fonts = [
    { href: baseFontPath + "HigashiOme-Gothic-C.woff2", type: "font/woff2" },
    { href: baseFontPath + "ExcelsiorSans.woff2",       type: "font/woff2" }
  ];
  var hasSideMenu =
    document.getElementById("header-placeholder") &&
    !(document.body && document.body.dataset.noSidemenu);
  if (hasSideMenu) {
    fonts.push({
      href: baseFontPath + "Corporate-Logo-Bold-ver3.woff2",
      type: "font/woff2"
    });
  }
  var head = document.head || document.getElementsByTagName("head")[0];
  const preloadedFonts = new Set(Array.from(head.querySelectorAll('link[rel="preload"][as="font"]'), item => item.href));
  for (var j = 0; j < fonts.length; j++) {
    var link = document.createElement("link");
    link.rel = "preload";
    link.as = "font";
    link.type = fonts[j].type;
    link.href = fonts[j].href;
    link.crossOrigin = "anonymous"; // フォントの preload には必須
    if (!preloadedFonts.has(link.href)) {
      head.appendChild(link);
    }
  }
})();

// ==========================================================================
// TRPGシステムごとのカラーコード定義
// ==========================================================================
const TRPG_SYSTEM_COLORS = {
  CoC: "#93c47d",
  "CoC-㊙": "#6aa84f",
  SW: "#ea9999",
  "SW2.5": "#ea9999",
  DX3: "#cc4125",
  ネクロニカ: "#505050",
  サタスペ: "#e69138",
  マモブル: "#ffe51f",
  ステラナイツ: "#0788bb",
  ウマ娘: "#ffa1d8",
  シノビガミ: "#8e7cc3",
  アリアンロッド: "#ffd966",
  AR2E: "#ffd966", // アリアンロッドと同じ
  銀剣: "#0788bb", // 仮色
  default: "#007bff",
};

// 公開CSVは短時間だけ端末内に保持する。投稿・保存系のAPIには使わない。
window.TAKU_CACHE = {
  fetchText: async (url, { maxAgeMs = 5 * 60 * 1000 } = {}) => {
    const key = "taku-cache:text:" + url;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const cached = JSON.parse(raw);
        if (
          cached &&
          typeof cached.text === "string" &&
          Date.now() - Number(cached.savedAt || 0) < maxAgeMs
        ) {
          return cached.text;
        }
      }
    } catch (_) {}

    const response = await fetch(url);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const text = await response.text();
    try {
      localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), text }));
    } catch (_) {}
    return text;
  },
};
if (!document.querySelector('script[src*="use.typekit.net/wia6iii.js"]')) {
  (function (d) {
  var config = {
      kitId: "wia6iii",
      scriptTimeout: 3000,
      async: true,
    },
    h = d.documentElement,
    t = setTimeout(function () {
      h.className = h.className.replace(/\bwf-loading\b/g, "") + " wf-inactive";
    }, config.scriptTimeout),
    tk = d.createElement("script"),
    f = false,
    s = d.getElementsByTagName("script")[0],
    a;
  h.className += " wf-loading";
  tk.src = "https://use.typekit.net/" + config.kitId + ".js";
  tk.async = true;
  tk.onload = tk.onreadystatechange = function () {
    a = this.readyState;
    if (f || (a && a != "complete" && a != "loaded")) return;
    f = true;
    clearTimeout(t);
    try {
      Typekit.load(config);
    } catch (e) {}
  };
  s.parentNode.insertBefore(tk, s);
  })(document);
}

// ==========================================================================
// 1. グローバルスコープの関数と定数
// ==========================================================================
function topFunction() {
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}
function copyCodeToClipboard(elementId) {
  const codeElement = document.getElementById(elementId);
  if (codeElement) {
    const codeToCopy = codeElement.querySelector("code").innerText;
    navigator.clipboard
      .writeText(codeToCopy)
      .then(() => {
        alert("コピーしました！");
      })
      .catch((err) => {
        console.error("コピーに失敗しました: ", err);
        alert("コピーに失敗しました。");
      });
  }
}

/**
 * CSV文字列を解析し、行の配列として返します。
 */
function parseCsvToArray(csvText) {
  const results = Papa.parse(csvText, {
    header: false,
    skipEmptyLines: true,
  });
  return results.data;
}

// ==========================================================================
// 2. ページ読み込み時の共通処理
// ==========================================================================
// メニューとリンクカードで同じアイコンを使う場合は、取得中の通信も共有する。
const loadTakuSvgText = (() => {
  const requests = new Map();
  return (path) => {
    const url = new URL(path, document.baseURI).href;
    if (!requests.has(url)) {
      const request = fetch(url).then(response => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      }).catch(error => {
        requests.delete(url);
        throw error;
      });
      requests.set(url, request);
    }
    return requests.get(url);
  };
})();

document.addEventListener("DOMContentLoaded", function () {
  const basePath = window.location.hostname === "emplorj.github.io" ? "/taku_Stada" : "";

  // --- Faviconを動的に挿入する ---
  function injectFaviconLinks() {
    const head = document.head;
    const isKomaMakerPage =
      document.documentElement.classList.contains("koma-maker-page");

    // koma-maker は HTML で先に favicon 指定済み。
    // ここで動的差し替えすると初期表示で地球アイコンが一瞬見えるため除外。
    if (isKomaMakerPage) return;

    const favicons = [
      { rel: "icon", href: `${basePath}/img/favicon/favicon.ico` },
      {
        rel: "icon",
        type: "image/png",
        sizes: "32x32",
        href: `${basePath}/img/favicon/favicon-32x32.png`,
      },
      {
        rel: "icon",
        type: "image/png",
        sizes: "16x16",
        href: `${basePath}/img/favicon/favicon-16x16.png`,
      },
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: `${basePath}/img/favicon/apple-touch-icon.png`,
      },
    ];

    head
      .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach((el) => el.remove());

    favicons.forEach((faviconInfo) => {
      const link = document.createElement("link");
      Object.keys(faviconInfo).forEach((key) => {
        link.setAttribute(key, faviconInfo[key]);
      });
      head.appendChild(link);
    });
  }

  // --- 共通ヘッダーを読み込み、リンクを修正する ---
  async function loadHeader() {
    const placeholder = document.getElementById("header-placeholder");
    if (!placeholder) return;
    try {
      const headerPath = window.location.hostname === "taku-stada.vercel.app" ? "header" : "header.html";
      const response = await fetch(`${basePath}/${headerPath}`);
      if (response.ok) {
        let html = await response.text();

        // GitHub Pages環境でのみパスを書き換える
        if (basePath) {
          html = html.replace(
            /(src|href|content)="(?!https?:\/\/)(?!data:)(?!#)(\/[^"]*)"/g,
            (match, attr, path) => {
              if (path === "/") {
                return `${attr}="${basePath}"`;
              }
              return `${attr}="${basePath}${path}"`;
            },
          );
        }

        placeholder.innerHTML = html;
        // header.html is shared by root and nested pages. Resolve its relative
        // links against the site root, not the current page's directory.
        const headerBase = new URL(`${basePath}/`, window.location.origin);
        placeholder.querySelectorAll('[href], [src]').forEach(element => {
          ['href', 'src'].forEach(attribute => {
            const value = element.getAttribute(attribute);
            if (!value || /^(?:#|\/|[a-z][a-z\d+.-]*:)/i.test(value)) return;
            element.setAttribute(attribute, new URL(value, headerBase).href);
          });
        });

        // DOMの準備が整うのを待ってから初期化処理を実行
        setTimeout(() => {
          const ogImageMeta = document.querySelector(
            'meta[property="og:image"]',
          );
          if (ogImageMeta && ogImageMeta.content.startsWith("/")) {
            ogImageMeta.content = basePath + ogImageMeta.content;
          }

          // ★修正: 定義された関数を呼び出す
          initializeHamburgerMenu();
          initializeSubMenu();
          injectSvgIcons();
          window.dispatchEvent(new Event("header-loaded"));
        }, 0);
      } else {
        console.error("Failed to fetch header.html:", response.statusText);
      }
    } catch (error) {
      console.error("Error fetching header.html:", error);
    }
  }

  // --- SVGアイコンを動的に挿入する ---
  async function injectSvgIcons() {
    const svgPlaceholders = document.querySelectorAll(".menu-icon-svg");
    await Promise.all(Array.from(svgPlaceholders, async (placeholder) => {
      const svgPath = placeholder.dataset.svgPath;
      if (svgPath) {
        try {
          // svgPathが/で始まらない場合は/を追加
          const fullPath = svgPath.startsWith("/")
            ? `${basePath}${svgPath}`
            : `${basePath}/${svgPath}`;
          placeholder.innerHTML = await loadTakuSvgText(fullPath);
          const svgElement = placeholder.querySelector("svg");
          if (svgElement) {
            svgElement.classList.add("menu-icon");
            svgElement.querySelectorAll(".cls-2").forEach((el) => {
              el.style.fill = "#ffffff";
            });
          }
        } catch (error) {
          console.error("Error fetching SVG:", svgPath, error);
          placeholder.innerHTML = `<i class="fa-solid fa-file"></i>`;
        }
      }
    }));
  }

  // ==========================================================================
  // 3. メニュー初期化（関数分割）
  // ==========================================================================

  // ★追加: ハンバーガーメニューの初期化関数
  function initializeHamburgerMenu() {
    const hamburger = document.getElementById("hamburger-menu");
    const sideMenu = document.getElementById("tableOfContents");
    const overlay = document.getElementById("menu-overlay");

    if (document.body.dataset.noSidemenu) {
      if (hamburger) hamburger.style.display = "none";
      if (sideMenu) sideMenu.style.display = "none";
      if (overlay) overlay.style.display = "none";
      return;
    }

    if (hamburger && sideMenu && overlay) {
      const toggleMenu = (isOpen) => {
        hamburger.classList.toggle("is-open", isOpen);
        sideMenu.classList.toggle("is-open", isOpen);
        overlay.classList.toggle("is-open", isOpen);
        document.body.classList.toggle("no-scroll", isOpen);
        hamburger.setAttribute("aria-expanded", String(isOpen));
        sideMenu.setAttribute("aria-hidden", String(!isOpen));
        sideMenu.inert = !isOpen;
      };

      // 既存のリスナーを削除して再登録（クローン置換）
      const newHamburger = hamburger.cloneNode(true);
      hamburger.parentNode.replaceChild(newHamburger, hamburger);
      newHamburger.setAttribute("aria-controls", "tableOfContents");
      newHamburger.setAttribute("aria-expanded", "false");
      if (window.matchMedia("(max-width: 1080px)").matches) {
        sideMenu.setAttribute("aria-hidden", "true");
        sideMenu.inert = true;
      }
      newHamburger.addEventListener("click", () =>
        toggleMenu(!sideMenu.classList.contains("is-open")),
      );

      const newOverlay = overlay.cloneNode(true);
      overlay.parentNode.replaceChild(newOverlay, overlay);
      newOverlay.addEventListener("click", () => toggleMenu(false));
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && sideMenu.classList.contains("is-open")) {
          toggleMenu(false);
          newHamburger.focus();
        }
      });
    }
  }

  // ★追加: サブメニューの初期化関数
  function initializeSubMenu() {
    const submenuTriggers = document.querySelectorAll(".submenu-trigger");
    submenuTriggers.forEach((trigger, index) => {
      const newTrigger = trigger.cloneNode(true);
      trigger.parentNode.replaceChild(newTrigger, trigger);
      const submenu = newTrigger.nextElementSibling;
      if (submenu && submenu.classList.contains("submenu")) {
        const submenuId = "side-submenu-" + (index + 1);
        submenu.id = submenuId;
        newTrigger.setAttribute("aria-controls", submenuId);
        newTrigger.setAttribute("aria-expanded", "true");
      }

      newTrigger.addEventListener("click", function (e) {
        e.preventDefault();
        this.classList.toggle("active");
        const submenu = this.nextElementSibling;
        if (submenu && submenu.classList.contains("submenu")) {
          const isOpen =
            !submenu.style.maxHeight || submenu.style.maxHeight === "0px";
          this.setAttribute("aria-expanded", String(isOpen));
          if (submenu.style.maxHeight && submenu.style.maxHeight !== "0px") {
            submenu.style.maxHeight = submenu.scrollHeight + "px";
            requestAnimationFrame(() => {
              submenu.style.maxHeight = "0px";
            });
          } else {
            submenu.style.maxHeight = submenu.scrollHeight + "px";
            submenu.addEventListener(
              "transitionend",
              () => {
                if (submenu.style.maxHeight !== "0px") {
                  submenu.style.maxHeight = "none";
                }
              },
              { once: true },
            );
          }
        }
      });
    });

    // 初期状態でサブメニューを開く
    const allSubmenus = document.querySelectorAll(".submenu");
    allSubmenus.forEach((submenu) => {
      submenu.style.maxHeight = "none";
      if (submenu.previousElementSibling) {
        submenu.previousElementSibling.classList.add("active");
        submenu.previousElementSibling.setAttribute("aria-expanded", "true");
      }
    });
  }

  const backToTopBtn = document.getElementById("backToTopBtn");
  if (backToTopBtn) {
    const scrollHandlerForBackToTop = () => {
      if (
        document.body.scrollTop > 200 ||
        document.documentElement.scrollTop > 200
      ) {
        if (!backToTopBtn.classList.contains("show"))
          backToTopBtn.classList.add("show");
      } else {
        if (backToTopBtn.classList.contains("show"))
          backToTopBtn.classList.remove("show");
      }
    };
    window.addEventListener("scroll", scrollHandlerForBackToTop);
    scrollHandlerForBackToTop();
  }

  // --- Swiperスライダーの初期化 ---
  function initializeSwiperSlider() {
    const worksLists = document.querySelectorAll(".works-list-container");
    if (worksLists.length === 0) return;

    let swiperInstances = new Map();

    const setupSwiper = () => {
      const isMobile = window.innerWidth <= 1080;

      worksLists.forEach((container) => {
        const list = container.querySelector("ul.works-list");
        if (!list) return;

        const isInitialized = swiperInstances.has(container);

        if (isMobile) {
          if (isInitialized) return;

          if (!container.dataset.originalHtml) {
            container.dataset.originalHtml = list.innerHTML;
          }

          const originalItemsHTML = container.dataset.originalHtml;
          const tempDiv = document.createElement("div");
          tempDiv.innerHTML = originalItemsHTML;
          const originalNodes = Array.from(tempDiv.childNodes).filter(
            (node) => node.nodeType === 1,
          );

          list.innerHTML = "";

          for (let i = 0; i < 4; i++) {
            originalNodes.forEach((item) => {
              list.appendChild(item.cloneNode(true));
            });
          }

          list.classList.add("swiper");
          const items = Array.from(list.children);
          const wrapper = document.createElement("div");
          wrapper.className = "swiper-wrapper";
          items.forEach((item) => {
            item.classList.add("swiper-slide");
            wrapper.appendChild(item);
          });
          list.appendChild(wrapper);

          const swiper = new Swiper(list, {
            loop: true,
            slidesPerView: "auto",
            spaceBetween: 15,
            centeredSlides: true,
            autoplay: {
              delay: 0,
              disableOnInteraction: false,
            },
            speed: 8000,
          });
          swiperInstances.set(container, swiper);
        } else {
          if (!isInitialized) return;

          const swiper = swiperInstances.get(container);
          swiper.destroy(true, true);
          swiperInstances.delete(container);

          if (container.dataset.originalHtml) {
            list.innerHTML = container.dataset.originalHtml;
            list.classList.remove("swiper");
          }
        }
      });
    };

    if (typeof Swiper === "undefined") {
      const swiperCss = document.createElement("link");
      swiperCss.rel = "stylesheet";
      swiperCss.href = "https://unpkg.com/swiper/swiper-bundle.min.css";
      document.head.appendChild(swiperCss);

      const swiperJs = document.createElement("script");
      swiperJs.src = "https://unpkg.com/swiper/swiper-bundle.min.js";
      document.head.appendChild(swiperJs);

      swiperJs.onload = () => {
        setupSwiper();
        window.addEventListener("resize", setupSwiper);
      };
    } else {
      setupSwiper();
      window.addEventListener("resize", setupSwiper);
    }
  }

  // --- 初期化の実行 ---
  if (document.getElementById("header-placeholder")) {
    loadHeader();
  }

  injectFaviconLinks();
  initializeSwiperSlider();
});

async function renderManualCard(tool, placeholderElement) {
  let iconHtml = `<i class="${tool.icon || "fa-solid fa-link"}"></i>`;

  if (tool.icon && tool.icon.endsWith(".svg")) {
    try {
      iconHtml = await loadTakuSvgText(tool.icon);
    } catch (error) {
      console.error("SVGの読み込みエラー:", tool.icon, error);
      iconHtml = `<i class="fa-solid fa-link"></i>`;
    }
  } else if (tool.icon && tool.icon.endsWith(".png")) {
    iconHtml = `<img src="${tool.icon}" alt="icon" class="menu-icon">`;
  }

  const cardHtml = `
        <a href="${
          tool.url
        }" target="_blank" rel="noopener noreferrer" class="rich-link-card manual-ogp">
            <div class="rich-link-icon">
                ${iconHtml}
            </div>
            <div class="rich-link-content">
                <div class="rich-link-title">${tool.title}</div>
                <div class="rich-link-description">${
                  tool.description || ""
                }</div>
                ${
                  tool.author
                    ? `<div class="rich-link-author">by ${tool.author}</div>`
                    : ""
                }
            </div>
            <div class="rich-link-arrow">
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </div>
        </a>
    `;
  placeholderElement.innerHTML = cardHtml;
  placeholderElement.className = "";
}

async function fetchOgpData(url, placeholderElement) {
  const defaultImage = "img/icon.png";
  try {
    const response = await fetch(
      `https://corsproxy.io/?${encodeURIComponent(url)}`,
    );
    let html = await response.text();

    html = html.replace(/<link[^>]*rel="preload"[^>]*>/gi, "");

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    const getMetaContent = (prop, attr = "property") => {
      const el = doc.querySelector(`meta[${attr}="${prop}"]`);
      return el ? el.getAttribute("content") : "";
    };

    const title =
      getMetaContent("og:title") ||
      doc.querySelector("title")?.textContent ||
      "タイトル不明";
    const description =
      getMetaContent("og:description") ||
      getMetaContent("description", "name") ||
      "";
    let imageUrl = getMetaContent("og:image");

    if (imageUrl && !imageUrl.startsWith("http")) {
      const urlObj = new URL(url);
      imageUrl = new URL(imageUrl, urlObj.origin).href;
    }

    const displayUrl = new URL(url).hostname;

    const cardHtml = `
            <a href="${url}" target="_blank" rel="noopener noreferrer">
                <div class="ogp-card-image">
                    <img src="${
                      imageUrl || defaultImage
                    }" alt="サイトのプレビュー画像" onerror="this.onerror=null;this.src='img/icon.png';">
                </div>
                <div class="ogp-card-content">
                    <h4 class="ogp-card-title">${title}</h4>
                    <p class="ogp-card-description">${description}</p>
                    <span class="ogp-card-url">${displayUrl}</span>
                </div>
            </a>
        `;
    placeholderElement.innerHTML = cardHtml;
  } catch (error) {
    console.error("OGP取得エラー:", url, error);
    const displayUrl = new URL(url).hostname;
    const errorHtml = `
            <a href="${url}" target="_blank" rel="noopener noreferrer">
                <div class="ogp-card-image">
                    <img src="img/icon.png" alt="サイトのプレビュー画像">
                </div>
                <div class="ogp-card-content">
                    <h4 class="ogp-card-title">${displayUrl}</h4>
                    <p class="ogp-card-description">情報の取得に失敗しました。</p>
                    <span class="ogp-card-url">${displayUrl}</span>
                </div>
            </a>
        `;
    placeholderElement.innerHTML = errorHtml;
  }
}

const canvas = document.getElementById("particleCanvas");
if (canvas) {
  const ctx = canvas.getContext("2d");
  let particles = [];
  let animationFrameId = null;
  const particleCount = window.matchMedia("(max-width: 768px)").matches ? 48 : 80,
    particleSize = 1.5,
    particleColor = "rgba(255, 255, 255, 0.4)";
  function resizeCanvas() {
    ((canvas.width = window.innerWidth),
      (canvas.height = window.innerHeight),
      initParticles());
  }
  class Particle {
    constructor() {
      ((this.x = Math.random() * canvas.width),
        (this.y = Math.random() * canvas.height),
        (this.size =
          Math.random() * (2 * particleSize - particleSize / 2) +
          particleSize / 2),
        (this.speedX = 0.4 * Math.random() - 0.2),
        (this.speedY = 0.4 * Math.random() - 0.2));
    }
    update() {
      ((this.x += this.speedX),
        (this.y += this.speedY),
        this.x > canvas.width + this.size
          ? (this.x = -this.size)
          : this.x < -this.size && (this.x = canvas.width + this.size),
        this.y > canvas.height + this.size
          ? (this.y = -this.size)
          : this.y < -this.size && (this.y = canvas.height + this.size));
    }
    draw() {
      ((ctx.fillStyle = particleColor),
        ctx.beginPath(),
        ctx.arc(this.x, this.y, this.size, 0, 2 * Math.PI),
        ctx.fill());
    }
  }
  function initParticles() {
    particles = [];
    for (let i = 0; i < particleCount; i++) particles.push(new Particle());
  }
  function animateParticles() {
    if (document.hidden) {
      animationFrameId = null;
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < particles.length; i++)
      (particles[i].update(), particles[i].draw());
    animationFrameId = requestAnimationFrame(animateParticles);
  }
  (window.addEventListener("load", () => {
    (resizeCanvas(), animateParticles());
  }),
    window.addEventListener("resize", resizeCanvas),
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && animationFrameId === null) animateParticles();
    }));
}

