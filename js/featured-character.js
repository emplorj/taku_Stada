// ==================================================================
// グローバル定義：スクリプト全体で使う定数と共通関数
// ==================================================================

// CSVファイルのURLをスクリプトの最上部に定義
const CHARACTER_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQhgIEZ9Z_LX8WIuXqb-95vBhYp5-lorvN7EByIaX9krIk1pHUC-253fRW3kFcLeB2nF4MIuvSnOT_H/pub?gid=1980715564&single=true&output=csv";
const SWINFO_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQhgIEZ9Z_LX8WIuXqb-95vBhYp5-lorvN7EByIaX9krIk1pHUC-253fRW3kFcLeB2nF4MIuvSnOT_H/pub?gid=1134936986&single=true&output=csv";
const CHARACTER_CSV_PROXY_BUILDERS = [
  (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
];

// システム名からCSS変数を取得する関数
function getSystemColor(tableName) {
  const systemMap = {
    CoC: "--color-coc",
    "SW2.5": "--color-sw",
    DX3: "--color-dx3",
    ネクロニカ: "--color-nechronica",
    サタスペ: "--color-satasupe",
    マモブル: "--color-mamoburu",
    銀剣: "--color-stellar",
    ウマ娘TRPG: "--color-umamusume",
    シノビガミ: "--color-shinobigami",
    "アリアンロッドRPG 2E": "--color-ar",
  };
  for (const key in systemMap) {
    if (tableName.startsWith(key)) {
      const color = getComputedStyle(document.documentElement)
        .getPropertyValue(systemMap[key])
        .trim();
      return (
        color ||
        getComputedStyle(document.documentElement)
          .getPropertyValue("--color-default")
          .trim()
      );
    }
  }
  return getComputedStyle(document.documentElement)
    .getPropertyValue("--color-default")
    .trim();
}

// 名前の長さに応じてCSSクラスを返す共通関数
function getCharacterNameClass(name) {
  const nameLength = name ? name.length : 0;
  let nameClass = "character-name";

  if (nameLength >= 17) {
    nameClass += " name-xxl";
  } else if (nameLength >= 12) {
    nameClass += " name-xl";
  } else if (nameLength > 8) {
    nameClass += " name-l";
  } else {
    nameClass += " name-m";
  }
  return nameClass;
}

// キャラクターカードを生成してHTML要素を作成する関数
function createMainPageCharacterCard(character, { catalogCsv = "" } = {}) {
  const card = document.createElement("div");
  card.className = "member-card";

  const quoteHtml = character.quote
    ? character.quote.replace(/\\n/g, "<br>")
    : "";
  const systemColor = getSystemColor(character.tableName);

  // 性別アイコンの決定
  let genderIcon = "fa-genderless";
  if (character.gender === "男") {
    genderIcon = "fa-mars";
  } else if (character.gender === "女") {
    genderIcon = "fa-venus";
  }

  // 年齢表示の整形
  let ageText = "年齢不明";
  if (character.age) {
    const isNumeric = /^\d+$/.test(character.age);
    ageText = isNumeric ? character.age + "歳" : character.age;
  }

  // 身長表示の整形
  let heightText = "身長不明";
  if (character.height) {
    const isNumeric = /^\d+$/.test(character.height);
    heightText = isNumeric ? character.height + "cm" : character.height;
  }

  // 登場回数表示のロジック
  let appearanceCountHtml = "";
  const count = parseInt(character.appearanceCount, 10);
  if (!isNaN(count)) {
    let tier = "1";
    if (count >= 5) {
      tier = "4";
    } else if (count >= 3) {
      tier = "3";
    } else if (count >= 2) {
      tier = "2";
    }
    appearanceCountHtml = `<button type="button" class="character-appearance-count" data-count-tier="${tier}" aria-haspopup="dialog" aria-expanded="false">${count}回</button>`;
  }

  // 冒険者レベル表示のHTML
  const adventurerLevelHtml = character.adventurerLevel
    ? `<div class="adventurer-level">Lv${character.adventurerLevel}</div>`
    : "";

  const nameClass = getCharacterNameClass(character.pcName);

  const currentPath = window.location.pathname;
  const isGuildPage =
    currentPath.endsWith("247_guild/") ||
    currentPath.endsWith("/247_guild") ||
    currentPath.endsWith("247_guild/index") ||
    currentPath.endsWith("247_guild/index.html");

  const jobOrRaceHtml = isGuildPage
    ? `<p class="character-job">${character.race || "種族不明"} / ${
        character.birth || "生まれ不明"
      }</p>`
    : `<p class="character-job">${character.job || "ジョブ不明"}</p>`;

  // 立ち絵背景（存在する場合）
  let tachieBgHtml = "";
  if (character.tachieUrl) {
    tachieBgHtml = `<div class="character-tachie-bg" style="
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-image: url('${character.tachieUrl}');
        background-size: auto 150%;
        background-position: 10% 0%;
        background-repeat: no-repeat;
        opacity: 0.25;
        pointer-events: none;
        z-index: 0;
        border-radius: 8px;
        "></div>`;
  }

  // カードのHTMLを組み立て
  // コンテンツ要素（h3以降）には position: relative; z-index: 1; を付与して背景の上に表示させる
  card.innerHTML = `
        ${tachieBgHtml}
        ${appearanceCountHtml}
        ${adventurerLevelHtml}
        ${
          isGuildPage
            ? ""
            : `<div class="character-system-tag" style="background-color: ${systemColor};">${character.tableName}</div>`
        }
        <h3 class="${nameClass}" style="position: relative; z-index: 1;">${character.pcName}</h3>
        <div class="character-meta" style="position: relative; z-index: 1;">
            <span class="meta-item">
                <i class="fa-solid ${genderIcon}"></i>
                <span>${character.gender}</span>
            </span>
            <span class="meta-item">
                <i class="fa-solid fa-cake-candles"></i>
                <span>${ageText}</span>
            </span>
            <span class="meta-item">
                <i class="fa-solid fa-ruler-vertical"></i>
                <span>${heightText}</span>
            </span>
        </div>
        <div style="position: relative; z-index: 1; width: 100%; display: flex; justify-content: center;">
             ${jobOrRaceHtml}
        </div>
        <p class="character-quote member-desc" style="position: relative; z-index: 1;">${quoteHtml}</p>
        <p class="pl-name" style="position: relative; z-index: 1;">PL: ${character.pl}</p>
    `;
  const badge = card.querySelector("button.character-appearance-count");
  if (badge) {
    badge.setAttribute("aria-label", `${character.pcName}の参加履歴を見る（${count}回）`);
    badge.setAttribute("title", "参加したシナリオを見る");
    bindAppearanceHistory(badge, character, catalogCsv);
  }
  card.dataset.characterId = character.characterId || "";
  return card;
}

let appearanceHistoryRequest, appearanceHistoryModule;
function getAppearanceHistoryModule() {
  if (!appearanceHistoryRequest) appearanceHistoryRequest = import("./featured-character-history.js").then(module => {
    appearanceHistoryModule = module; return module;
  }).catch(error => { appearanceHistoryRequest = null; throw error; });
  return appearanceHistoryRequest;
}
function bindAppearanceHistory(badge, character, catalogCsv) {
  let timer, hovering = false;
  const options = { catalogCsv };
  const failed = () => { badge.title = "履歴を読み込めませんでした。もう一度お試しください。"; };
  badge.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    hovering = true;
    timer = setTimeout(() => getAppearanceHistoryModule().then(module => {
      if (hovering && badge.isConnected) module.showHistory(badge, character, options);
    }).catch(failed), 150);
  });
  badge.addEventListener("pointerleave", () => {
    hovering = false; clearTimeout(timer); appearanceHistoryModule?.leaveHistory(badge);
  });
  badge.addEventListener("click", () => {
    clearTimeout(timer);
    getAppearanceHistoryModule().then(module => module.toggleHistory(badge, character, options)).catch(failed);
  });
}

// ヘッダー行を特定し、データをオブジェクトの配列に変換する共通関数
function parseCsvWithDynamicHeader(csvText, headerIdentifier) {
  const parseResults = Papa.parse(csvText, { skipEmptyLines: true });
  const allRows = parseResults.data;

  let headerRowIndex = -1;
  let headerRow;
  for (let i = 0; i < allRows.length; i++) {
    if (allRows[i].includes(headerIdentifier)) {
      headerRowIndex = i;
      headerRow = allRows[i];
      break;
    }
  }

  if (headerRowIndex === -1) {
    throw new Error(
      `CSVにヘッダー行（'${headerIdentifier}'を含む行）が見つかりません。`,
    );
  }

  const dataRows = allRows.slice(headerRowIndex + 1);
  const getIndex = (name) => headerRow.indexOf(name);

  return { getIndex, dataRows };
}

// ==================================================================
// メインの実行ロジック：ページが読み込まれたら処理を開始する
// ==================================================================
document.addEventListener("DOMContentLoaded", async function () {
  const currentPath = window.location.pathname;
  let containerSelector;

  if (
    currentPath.endsWith("247_guild/") ||
    currentPath.endsWith("/247_guild") ||
    currentPath.endsWith("247_guild/index") ||
    currentPath.endsWith("247_guild/index.html")
  ) {
    containerSelector = "#members .member-list";
    loadAndDisplayGuildCharacters(containerSelector);
  } else if (
    currentPath.endsWith("/") ||
    currentPath.endsWith("/index") ||
    currentPath.endsWith("/index.html") ||
    currentPath.endsWith("/taku_Stada/")
  ) {
    containerSelector = "#featured-adventurers .member-list";
    loadAndDisplayTopPageCharacters(containerSelector);
  }
});

// トップページ用のキャラクター表示関数
// ユニヴァースの静的CSVフォールバックからも、取得中の名鑑を参照できるようにする。
function loadFeaturedCatalogCsv() {
  if (!window.takuFeaturedCatalogCsv) {
    window.takuFeaturedCatalogCsv = fetchCsvWithFallback(CHARACTER_CSV_URL)
      .then(response => response.text())
      .catch(error => {
        window.takuFeaturedCatalogCsv = null;
        throw error;
      });
  }
  return window.takuFeaturedCatalogCsv;
}

async function loadAndDisplayTopPageCharacters(containerSelector) {
  const container = document.querySelector(containerSelector);
  if (!container) return;
  container.innerHTML =
    '<p style="text-align: center; width: 100%;">キャラクター情報を読み込んでいます...</p>';

  try {
    const csvText = await loadFeaturedCatalogCsv();

    const { getIndex, dataRows } = parseCsvWithDynamicHeader(csvText, "PC名");

    const characters = dataRows
      .map((row) => {
        const pcName = row[getIndex("PC名")]
          ? row[getIndex("PC名")].trim()
          : "";
        if (!pcName) return null;

        let genderDisplay = "性別不明";
        const rawGender = row[getIndex("性別")]
          ? String(row[getIndex("性別")]).trim().toUpperCase()
          : "";
        if (rawGender === "TRUE") genderDisplay = "男";
        else if (rawGender === "FALSE") genderDisplay = "女";

        return {
          characterId: row[getIndex("ID")] ? "pc:" + String(row[getIndex("ID")]).trim() : "",
          pcName: pcName,
          pl: row[getIndex("PL")] ? row[getIndex("PL")].trim() : "PL不明",
          gender: genderDisplay,
          age: row[getIndex("年齢")]
            ? String(row[getIndex("年齢")]).trim()
            : "",
          height: row[getIndex("身長")]
            ? String(row[getIndex("身長")]).trim()
            : "",
          job: row[getIndex("ジョブ")] ? row[getIndex("ジョブ")].trim() : "",
          quote: row[getIndex("セリフ")] ? row[getIndex("セリフ")].trim() : "",
          appearanceCount: row[getIndex("登場数")]
            ? String(row[getIndex("登場数")]).trim()
            : "0",
          adventurerLevel: row[getIndex("冒険者レベル")] || "",
          tableName: row[getIndex("卓名")]
            ? row[getIndex("卓名")].trim().normalize("NFKC")
            : "システム不明",
          race: "",
          birth: "", // トップページでは不要
          tachieUrl: row[getIndex("立ち絵URL")]
            ? row[getIndex("立ち絵URL")].trim()
            : "",
        };
      })
      .filter(Boolean);

    if (characters.length === 0) {
      container.innerHTML = "<p>現在、注目のキャラクターはいません。</p>";
      return;
    }

    const shuffled = characters.sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, Math.min(5, shuffled.length));

    container.innerHTML = "";
    selected.forEach((char) =>
      container.appendChild(createMainPageCharacterCard(char, { catalogCsv: csvText })),
    );
  } catch (error) {
    console.error("トップページキャラクター機能でエラー:", error);
    container.innerHTML =
      "<p>情報の読み込みに失敗しました。管理者にご確認ください。</p>";
  }
}

// ギルドページ用のキャラクター表示関数（データマージ機能付き）
async function loadAndDisplayGuildCharacters(containerSelector) {
  const container = document.querySelector(containerSelector);
  if (!container) return;
  container.innerHTML =
    '<p style="text-align: center; width: 100%;">キャラクター情報を読み込んでいます...</p>';

  try {
    const [charNameCsvText, swInfoResponse] = await Promise.all([
      loadFeaturedCatalogCsv(),
      fetchCsvWithFallback(SWINFO_CSV_URL),
    ]);

    if (!swInfoResponse.ok) {
      throw new Error("CSVファイルの片方または両方の取得に失敗しました。");
    }

    const swInfoCsvText = await swInfoResponse.text();

    const charDetailsMap = new Map();
    const { getIndex: getCharIndex, dataRows: charDataRows } =
      parseCsvWithDynamicHeader(charNameCsvText, "PC名");
    charDataRows.forEach((row) => {
      const id = row[getCharIndex("ID")]
        ? row[getCharIndex("ID")].trim()
        : null;
      if (id) {
        let genderDisplay = "性別不明";
        const rawGender = row[getCharIndex("性別")]
          ? String(row[getCharIndex("性別")]).trim().toUpperCase()
          : "";
        if (rawGender === "TRUE") genderDisplay = "男";
        else if (rawGender === "FALSE") genderDisplay = "女";

        charDetailsMap.set(id, {
          age: row[getCharIndex("年齢")]
            ? String(row[getCharIndex("年齢")]).trim()
            : "",
          height: row[getCharIndex("身長")]
            ? String(row[getCharIndex("身長")]).trim()
            : "",
          gender: genderDisplay,
          tachieUrl: row[getCharIndex("立ち絵URL")]
            ? row[getCharIndex("立ち絵URL")].trim()
            : "",
        });
      }
    });

    const { getIndex: getSwIndex, dataRows: swDataRows } =
      parseCsvWithDynamicHeader(swInfoCsvText, "キャラ名");
    const characters = swDataRows
      .map((row) => {
        const pcName = row[getSwIndex("キャラ名")]
          ? row[getSwIndex("キャラ名")].trim()
          : "";
        if (!pcName) return null;

        const id = row[getSwIndex("ID")] ? row[getSwIndex("ID")].trim() : null;
        const details = charDetailsMap.get(id) || {
          age: "",
          height: "",
          gender: "性別不明",
          tachieUrl: "",
        };

        return {
          characterId: id ? "pc:" + id : "",
          pcName: pcName,
          pl: row[getSwIndex("PL")] ? row[getSwIndex("PL")].trim() : "PL不明",
          race: row[getSwIndex("種族")] ? row[getSwIndex("種族")].trim() : "",
          birth: row[getSwIndex("生まれ")]
            ? row[getSwIndex("生まれ")].trim()
            : "",
          appearanceCount: row[getSwIndex("登場数")]
            ? String(row[getSwIndex("登場数")]).trim()
            : "0",
          adventurerLevel: row[getSwIndex("CL")] || "",
          tableName: row[getSwIndex("卓名")]
            ? row[getSwIndex("卓名")].trim().normalize("NFKC")
            : "システム不明",
          age: details.age,
          height: details.height,
          gender: details.gender,
          tachieUrl: details.tachieUrl,
          job: "",
          quote: "",
        };
      })
      .filter(Boolean);

    if (characters.length === 0) {
      container.innerHTML = "<p>現在、注目のキャラクターはいません。</p>";
      return;
    }

    const shuffled = characters.sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, Math.min(5, shuffled.length));

    container.innerHTML = "";
    selected.forEach((char) =>
      container.appendChild(createMainPageCharacterCard(char, { catalogCsv: charNameCsvText })),
    );
  } catch (error) {
    console.error("ギルドページキャラクター機能でエラー:", error);
    container.innerHTML =
      "<p>情報の読み込みに失敗しました。管理者にご確認ください。</p>";
  }
}

async function fetchCsvWithFallback(url) {
  const candidates = [url, ...CHARACTER_CSV_PROXY_BUILDERS.map((build) => build(url))];
  let lastError = null;
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) {
        console.warn(`CSV取得失敗: ${candidate} (HTTP ${response.status})`);
        continue;
      }
      if (/text\/html/i.test(response.headers.get("content-type") || "")) continue;
      return response;
    } catch (error) {
      lastError = error;
      console.warn(`CSV取得失敗: ${candidate}`, error);
    }
  }
  throw lastError || new Error("CSV取得に失敗しました");
}
