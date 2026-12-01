/**
 * Serverless API: /api/koma-maker
 * - Vercel: module.exports = handler
 * - Netlify: exports.handler
 */

function decodeHtml(s) {
  return String(s || "")
    .replace(/&hellip;/g, "…")
    .replace(/&rdquo;/g, "”")
    .replace(/&ldquo;/g, "“")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&times;/g, "×")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function escRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toInt(v, defVal = 0) {
  const n = parseInt(String(v ?? "").replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(n) ? n : defVal;
}

function extractFirst(html, regex, defVal = "") {
  const m = html.match(regex);
  return m && m[1] !== undefined ? decodeHtml(m[1]) : defVal;
}

function extractAll(html, regex) {
  const out = [];
  let m;
  while ((m = regex.exec(html)) !== null) {
    out.push(decodeHtml(m[1] || ""));
  }
  return out;
}

function pickInputByName(html, name, defVal = "") {
  const n = escRe(name);
  // 属性順が value→name のケースにも対応する
  return (
    extractFirst(
      html,
      new RegExp(`name=["']${n}["'][^>]*value=["']([^"']*)["']`, "i"),
      "",
    ) ||
    extractFirst(
      html,
      new RegExp(`value=["']([^"']*)["'][^>]*name=["']${n}["']`, "i"),
      defVal,
    )
  );
}

function pickInputById(html, id, defVal = "") {
  const n = escRe(id);
  // 属性順が value→id のケースにも対応する
  return (
    extractFirst(
      html,
      new RegExp(`id=["']${n}["'][^>]*value=["']([^"']*)["']`, "i"),
      "",
    ) ||
    extractFirst(
      html,
      new RegExp(`value=["']([^"']*)["'][^>]*id=["']${n}["']`, "i"),
      defVal,
    )
  );
}

function pickAllByName(html, name) {
  const n = escRe(name);
  return extractAll(
    html,
    new RegExp(`name=["']${n}["'][^>]*value=["']([^"']*)["']`, "gi"),
  );
}

function pickAllFieldsByName(html, name) {
  const n = escRe(name);
  const nodes = [];

  const inputRe = new RegExp(
    `<input\\b(?=[^>]*\\bname=["']${n}["'])[^>]*>`,
    "gi",
  );
  let m;
  while ((m = inputRe.exec(html)) !== null) {
    const tag = String(m[0] || "");
    const v = extractFirst(tag, /value=["']([^"']*)["']/i, "");
    nodes.push({ idx: m.index, value: v });
  }

  const selectRe = new RegExp(
    `<select\\b(?=[^>]*\\bname=["']${n}["'])[^>]*>([\\s\\S]*?)<\\/select>`,
    "gi",
  );
  while ((m = selectRe.exec(html)) !== null) {
    const body = String(m[1] || "");
    const selectedWithValue = extractFirst(
      body,
      /<option\b[^>]*\bselected\b[^>]*value=["']([^"']*)["'][^>]*>/i,
      "",
    );
    const selectedText = extractFirst(
      body,
      /<option\b[^>]*\bselected\b[^>]*>([\s\S]*?)<\/option>/i,
      "",
    ).replace(/<[^>]+>/g, "");
    const firstWithValue = extractFirst(
      body,
      /<option\b[^>]*value=["']([^"']*)["'][^>]*>/i,
      "",
    );
    const firstText = extractFirst(
      body,
      /<option\b[^>]*>([\s\S]*?)<\/option>/i,
      "",
    )
      .replace(/<[^>]+>/g, "")
      .trim();
    const value =
      selectedWithValue || selectedText || firstWithValue || firstText;
    nodes.push({ idx: m.index, value });
  }

  const textareaRe = new RegExp(
    `<textarea\\b(?=[^>]*\\bname=["']${n}["'])[^>]*>([\\s\\S]*?)<\\/textarea>`,
    "gi",
  );
  while ((m = textareaRe.exec(html)) !== null) {
    nodes.push({ idx: m.index, value: decodeHtml(String(m[1] || "")) });
  }

  return nodes
    .sort((a, b) => a.idx - b.idx)
    .map((x) => decodeHtml(String(x.value || "")).trim());
}

function parseTitle(html) {
  return extractFirst(html, /<title>([\s\S]*?)<\/title>/i, "").trim();
}

function normalizeSheetUrl(url) {
  return String(url || "")
    .trim()
    .replace(/\/+$/, "");
}

const DX3_COMBO_GAS_WEBAPP_URL =
  "https://script.google.com/macros/s/AKfycbxMR7f_pOi14SsAuKvu7YxKVBQZ69dn-TeQpMBxyYzo_pwZmICNZ06cSb8BKQYCM0GuGg/exec";

const comboPaletteCache = new Map();
const comboDataCache = new Map();

// -----------------------------------------------------------------------------
// SW2.5 吸収済みマスタ群
// - 旧 [`js/sw_output.js`](js/sw_output.js) の主要データを API 側に移植
// - 将来的に [`js/sw_output.js`](js/sw_output.js) を削除しても
//   SW2.5 の変換/チャットパレット生成が壊れないための定義
// -----------------------------------------------------------------------------
const SW25_SKILL_MASTER = [
  { id: 1, name: "ファイター", isMagic: false },
  { id: 2, name: "グラップラー", isMagic: false },
  { id: 3, name: "フェンサー", isMagic: false },
  { id: 4, name: "シューター", isMagic: false },
  { id: 5, name: "ソーサラー", isMagic: true },
  { id: 6, name: "コンジャラー", isMagic: true },
  { id: 7, name: "プリースト", isMagic: true },
  { id: 8, name: "フェアリーテイマー", isMagic: true },
  { id: 9, name: "マギテック", isMagic: true },
  { id: 10, name: "スカウト", isMagic: false },
  { id: 11, name: "レンジャー", isMagic: false },
  { id: 12, name: "セージ", isMagic: false },
  { id: 13, name: "エンハンサー", isMagic: false },
  { id: 14, name: "バード", isMagic: false },
  { id: 15, name: "アルケミスト", isMagic: false },
  { id: 16, name: "ライダー", isMagic: false },
  { id: 17, name: "デーモンルーラー", isMagic: true },
  { id: 18, name: "ウォーリーダー", isMagic: false },
  { id: 19, name: "ミスティック", isMagic: false },
  { id: 20, name: "フィジカルマスター", isMagic: false },
  { id: 21, name: "グリモワール", isMagic: false },
  { id: 22, name: "アーティザン", isMagic: false },
  { id: 23, name: "アリストクラシー", isMagic: false },
  { id: 24, name: "ドルイド", isMagic: true },
  { id: 25, name: "ジオマンサー", isMagic: false },
  { id: 26, name: "バトルダンサー", isMagic: false },
  { id: 27, name: "アビスゲイザー", isMagic: true },
  { id: 28, name: "ダークハンター", isMagic: false },
  { id: 29, name: "ビブリオマンサー", isMagic: true },
];

const SW25_SKILL_ORDER = [
  "ファイター",
  "グラップラー",
  "フェンサー",
  "シューター",
  "ソーサラー",
  "コンジャラー",
  "プリースト",
  "フェアリーテイマー",
  "マギテック",
  "スカウト",
  "レンジャー",
  "セージ",
  "バード",
  "アルケミスト",
  "ライダー",
  "デーモンルーラー",
  "ウォーリーダー",
  "ミスティック",
  "フィジカルマスター",
  "グリモワール",
  "アーティザン",
  "アリストクラシー",
  "ドルイド",
  "ジオマンサー",
  "バトルダンサー",
  "アビスゲイザー",
  "ダークハンター",
  "ビブリオマンサー",
];

const SW25_AUTO_FEAT_RULES = [
  { feat: "タフネス", skill: "ファイター", level: 7 },
  { feat: "追加攻撃", skill: "グラップラー", level: 1 },
  { feat: "カウンター", skill: "グラップラー", level: 7 },
  {
    feat: "バトルマスター",
    anyOf: [
      { skill: "ファイター", level: 13 },
      { skill: "グラップラー", level: 13 },
    ],
  },
  { feat: "ルーンマスター", anyMagic: 11 },
  { feat: "トレジャーハント", skill: "スカウト", level: 5 },
  { feat: "ファストアクション", skill: "スカウト", level: 7 },
  { feat: "影走り", skill: "スカウト", level: 9 },
  { feat: "トレジャーマスター", skill: "スカウト", level: 12 },
  { feat: "匠の技", skill: "スカウト", level: 15 },
  { feat: "サバイバビリティ", skill: "レンジャー", level: 5 },
  { feat: "不屈", skill: "レンジャー", level: 7 },
  { feat: "ポーションマスター", skill: "レンジャー", level: 9 },
  { feat: "縮地", skill: "レンジャー", level: 12 },
  { feat: "ランアンドガン", skill: "レンジャー", level: 15 },
  { feat: "鋭い目", skill: "セージ", level: 5 },
  { feat: "弱点看破", skill: "セージ", level: 7 },
  { feat: "マナセーブ", skill: "セージ", level: 9 },
  { feat: "マナ耐性", skill: "セージ", level: 12 },
  { feat: "賢人の知恵", skill: "セージ", level: 15 },
];

const SW25_DAM_SOR = [
  ["10"],
  ["10"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30", "40"],
  ["0", "10", "20", "30", "40"],
  ["0", "10", "20", "30", "40"],
  ["0", "10", "20", "30", "40", "50"],
  ["0", "10", "20", "30", "40", "50"],
  ["0", "10", "20", "30", "40", "50"],
  ["0", "10", "20", "30", "40", "50", "60"],
  ["0", "10", "20", "30", "40", "50", "60", "100"],
  ["0", "10", "20", "30", "40", "50", "60", "100"],
  ["0", "10", "20", "30", "40", "50", "60", "100"],
];

const SW25_DAM_CON = [
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0", "10"],
  ["0", "10", "20"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30", "60"],
  ["0", "10", "20", "30", "60"],
  ["0", "10", "20", "30", "60"],
];

const SW25_HEAL_CON = [
  [],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
];

const SW25_DAM_WIZ = [
  [],
  [],
  [],
  ["20"],
  ["20"],
  ["20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20", "25", "30"],
  ["10", "20", "25", "30"],
  ["10", "20", "25", "30"],
  ["0", "10", "20", "25", "30"],
  ["0", "10", "20", "25", "30", "70"],
  ["0", "10", "20", "25", "30", "70"],
  ["0", "10", "20", "25", "30", "70"],
  ["0", "10", "20", "25", "30", "70"],
  ["0", "10", "20", "25", "30", "70"],
];

const SW25_DAM_PRI = [
  ["5"],
  ["5", "10"],
  ["5", "10", "15"],
  ["5", "10", "15", "20"],
  ["5", "10", "15", "20", "25"],
  ["5", "10", "15", "20", "25", "30"],
  ["5", "10", "15", "20", "25", "30"],
  ["5", "10", "15", "20", "25", "30", "40"],
  ["5", "10", "15", "20", "25", "30", "40"],
  ["5", "10", "15", "20", "25", "30", "40"],
  ["5", "10", "15", "20", "25", "30", "40", "50"],
  ["5", "10", "15", "20", "25", "30", "40", "50"],
  ["5", "10", "15", "20", "25", "30", "40", "50", "70", "80", "90"],
  ["5", "10", "15", "20", "25", "30", "40", "50", "70", "80", "90"],
  ["5", "10", "15", "20", "25", "30", "40", "50", "70", "80", "90"],
  ["5", "10", "15", "20", "25", "30", "40", "50", "70", "80", "90"],
  ["5", "10", "15", "20", "25", "30", "40", "50", "70", "80", "90"],
];

const SW25_HEAL_PRI = [
  [],
  ["10"],
  ["10"],
  ["10"],
  ["10", "30"],
  ["10", "30"],
  ["10", "30"],
  ["10", "30"],
  ["10", "30"],
  ["10", "30", "50"],
  ["10", "30", "50"],
  ["10", "30", "50"],
  ["10", "30", "50", "70"],
  ["10", "30", "50", "70"],
  ["10", "30", "50", "70"],
  ["10", "30", "50", "70"],
  ["10", "30", "50", "70"],
];

const SW25_DAM_BULLET = [
  ["20"],
  ["20"],
  ["20"],
  ["20"],
  ["20"],
  ["20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30", "40"],
  ["10", "20", "30", "40"],
  ["10", "20", "30", "40"],
  ["10", "20", "30", "40", "70"],
  ["10", "20", "30", "40", "70"],
  ["10", "20", "30", "40", "70"],
];

const SW25_HEAL_BULLET = [
  [],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
  ["0", "30"],
];

const SW25_DAM_MAG = [
  [],
  [],
  [],
  [],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30"],
  ["30", "90"],
  ["30", "90"],
  ["30", "90"],
];

const SW25_HEAL_MAG = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  ["50"],
  ["50"],
  ["50"],
  ["50"],
  ["50"],
  ["50"],
  ["50"],
  ["50"],
  ["50"],
];

const SW25_DAM_FAI = [
  [],
  ["10"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30", "40"],
  ["10", "20", "30", "40", "50"],
  ["10", "20", "30", "40", "50"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60", "80"],
  ["10", "20", "30", "40", "50", "60", "80"],
  ["10", "20", "30", "40", "50", "60", "80"],
];

const SW25_DAM_DRU = [
  [],
  [],
  [],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30", "50"],
  ["10", "20", "30", "50"],
  ["10", "20", "30", "50"],
];

const SW25_PHY_DRU = [
  ["0,3,6"],
  ["0,3,6"],
  ["0,3,6", "4,7,13"],
  ["0,3,6", "4,7,13"],
  ["0,3,6", "4,7,13"],
  ["0,3,6", "4,7,13"],
  ["0,3,6", "4,7,13", "12,15,18"],
  ["0,3,6", "4,7,13", "12,15,18"],
  ["0,3,6", "4,7,13", "12,15,18", "13,16,19"],
  ["0,3,6", "4,7,13", "12,15,18", "13,16,19", "18,21,24"],
  ["0,3,6", "4,7,13", "12,15,18", "13,16,19", "18,21,24"],
  ["0,3,6", "4,7,13", "12,15,18", "13,16,19", "18,21,24"],
  ["0,3,6", "4,7,13", "12,15,18", "13,16,19", "18,21,24", "18,21,36"],
  ["0,3,6", "4,7,13", "12,15,18", "13,16,19", "18,21,24", "18,21,36"],
  [
    "0,3,6",
    "4,7,13",
    "12,15,18",
    "13,16,19",
    "18,21,24",
    "18,21,36",
    "24,27,30",
  ],
  [
    "0,3,6",
    "4,7,13",
    "12,15,18",
    "13,16,19",
    "18,21,24",
    "18,21,36",
    "24,27,30",
  ],
  [
    "0,3,6",
    "4,7,13",
    "12,15,18",
    "13,16,19",
    "18,21,24",
    "18,21,36",
    "24,27,30",
  ],
];

const SW25_DAM_DEM = [
  [],
  ["20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20", "40"],
  ["10", "20", "40"],
  ["10", "20", "40"],
  ["10", "20", "40"],
  ["10", "20", "40"],
  ["10", "20", "40", "70"],
  ["10", "20", "30", "40", "70"],
  ["10", "20", "30", "40", "70"],
  ["10", "20", "30", "40", "70"],
];

const SW25_DAM_ABYSS = [
  ["0", "20"],
  ["0", "20"],
  ["0", "10", "20"],
  ["0", "10", "20"],
  ["0", "10", "20"],
  ["0", "10", "20"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30"],
  ["0", "10", "20", "30", "40"],
  ["0", "10", "20", "30", "40"],
  ["0", "10", "20", "30", "40", "60"],
  ["0", "10", "20", "30", "40", "60"],
  ["0", "10", "20", "30", "40", "50", "60", "70"],
  ["0", "10", "20", "30", "40", "50", "60", "70"],
  ["0", "10", "20", "30", "40", "50", "60", "70"],
  ["0", "10", "20", "30", "40", "50", "60", "70"],
  ["0", "10", "20", "30", "40", "50", "60", "70"],
];

const SW25_HEAL_ABYSS = [
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0"],
  ["0", "20", "40"],
  ["0", "20", "40"],
  ["0", "20", "40"],
  ["0", "20", "40"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
  ["0", "20", "40", "70"],
];

const SW25_DAM_BIB = [
  ["10", "20"],
  ["10", "20"],
  ["10", "20"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30"],
  ["10", "20", "30", "40", "50"],
  ["10", "20", "30", "40", "50"],
  ["10", "20", "30", "40", "50"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60"],
  ["10", "20", "30", "40", "50", "60", "80", "100"],
  ["10", "20", "30", "40", "50", "60", "80", "100"],
  ["10", "20", "30", "40", "50", "60", "80", "100"],
  ["10", "20", "30", "40", "50", "60", "80", "100"],
  ["10", "20", "30", "40", "50", "60", "80", "100"],
];

const SW25_HEAL_BIB = [
  ["20"],
  ["20"],
  ["20"],
  ["20"],
  ["20"],
  ["20"],
  ["20", "40"],
  ["20", "40"],
  ["20", "40"],
  ["20", "40"],
  ["20", "40"],
  ["20", "40"],
  ["20", "40", "100"],
  ["20", "40", "100"],
  ["20", "40", "100"],
  ["20", "40", "100"],
  ["20", "40", "100"],
];

// 戦闘特技の表示タグ付け用（未該当は [常] 扱い）
const SW25_FEAT_DECLARE_SET = new Set([
  "インファイトⅠ",
  "インファイトⅡ",
  "囮攻撃Ⅰ",
  "囮攻撃Ⅱ",
  "カード軽減",
  "楽素転換",
  "影矢",
  "カニングキャストⅠ",
  "カニングキャストⅡ",
  "かばうⅠ",
  "かばうⅡ",
  "斬り返しⅠ",
  "斬り返しⅡ",
  "牙折り",
  "クイックキャスト",
  "クリティカルキャストⅠ",
  "クリティカルキャストⅡ",
  "牽制攻撃Ⅰ",
  "牽制攻撃Ⅱ",
  "牽制攻撃Ⅲ",
  "高度な柔軟性",
  "シールドバッシュⅠ",
  "シールドバッシュⅡ",
  "シャドウステップⅠ",
  "シャドウステップⅡ",
  "シュアパフォーマー",
  "スキルフルプレイ",
  "捨て身攻撃Ⅰ",
  "捨て身攻撃Ⅱ",
  "捨て身攻撃Ⅲ",
  "先陣の才覚",
  "全力攻撃Ⅰ",
  "全力攻撃Ⅱ",
  "全力攻撃Ⅲ",
  "ダブルキャスト",
  "挑発攻撃Ⅰ",
  "挑発攻撃Ⅱ",
  "露払い",
  "ディフェンススタンス",
  "テイルスイングⅠ",
  "テイルスイングⅡ",
  "薙ぎ払いⅠ",
  "薙ぎ払いⅡ",
  "バイオレントキャストⅠ",
  "バイオレントキャストⅡ",
  "必殺攻撃Ⅰ",
  "必殺攻撃Ⅱ",
  "必殺攻撃Ⅲ",
  "魔法拡大／威力確実化",
  "魔法拡大／確実化",
  "魔法拡大／数",
  "魔法拡大／距離",
  "魔法拡大／時間",
  "魔法拡大／範囲",
  "魔法拡大すべて",
  "魔法収束",
  "魔法制御",
  "魔力撃",
  "マルチアクション",
  "鎧貫きⅠ",
  "鎧貫きⅡ",
  "鎧貫きⅢ",
  "乱撃Ⅰ",
  "乱撃Ⅱ",
  "双占瞳",
  "痛撃",
  "跳躍攻撃",
  "封印撃",
  "ヒットアンドアウェイ",
  "曲射",
  "デュアルアクション",
]);

const SW25_FEAT_MAIN_SET = new Set(["狙撃", "ワードブレイク"]);

function getSw25AutoFeats(skills) {
  // `skills` は { 技能名: レベル } の連想配列
  // ここで「自動習得特技」を機械的に算出する
  const magicSkillNames = SW25_SKILL_MASTER.filter((s) => s.isMagic).map(
    (s) => s.name,
  );

  return SW25_AUTO_FEAT_RULES.filter((rule) => {
    if (rule.anyMagic) {
      return magicSkillNames.some(
        (name) => (skills[name] || 0) >= rule.anyMagic,
      );
    }
    if (rule.anyOf) {
      return rule.anyOf.some((c) => (skills[c.skill] || 0) >= c.level);
    }
    return (skills[rule.skill] || 0) >= rule.level;
  }).map((rule) => rule.feat);
}

function sw25Plus(v) {
  // 文字列連結で使うため、常に +N / -N の形に正規化
  const n = toInt(v, 0);
  return n >= 0 ? `+${n}` : `${n}`;
}

function sw25GetTableByLevel(table, level) {
  // SW2.5 の旧実装互換: テーブルは 1〜17 レベル想定
  // 17 を超えた場合も 17 段目を使う
  if (!Array.isArray(table) || level <= 0) return [];
  return table[Math.min(level, 17) - 1] || [];
}

function createSw25Commands(ctx) {
  // SW2.5 チャットパレット本体
  // 旧 [`js/sw_output.js`](js/sw_output.js:880)〜[`js/sw_output.js`](js/sw_output.js:1880)
  // 相当の処理を API 向けに再構築したもの
  const {
    skills,
    skillEntries,
    dex,
    agi,
    str,
    vit,
    int,
    mnd,
    dexB,
    agiB,
    strB,
    vitB,
    intB,
    mndB,
    advLv,
    lifeResist,
    mentalResist,
    evasion,
    move,
    senseiMod,
    mamonoChishikiMod,
    ejukaHitExtend,
    armsHitTokugi,
    armsMaryokuSum,
    mmTokugi,
    mm5,
    mm6,
    mm7,
    mm8,
    mm9,
    mm17,
    mm24,
    mm27,
    armsName,
    armsHit,
    armsDamage,
    armsCritical,
    armsIryoku,
    armsCate,
    esNames,
    jkNames,
    kgNames,
    hjNames,
    hoNames,
    selectedFeats,
    itemNames,
  } = ctx;

  const lv = (name) => toInt(skills[name], 0);
  const capLv = (name) => Math.min(lv(name), 17);
  const wizMin =
    lv("ソーサラー") > 0 && lv("コンジャラー") > 0
      ? Math.min(lv("ソーサラー"), lv("コンジャラー"))
      : 0;
  const B_DEX = "{器用B}";
  const B_AGI = "{敏捷B}";
  const B_STR = "{筋力B}";
  const B_VIT = "{生命B}";
  const B_INT = "{知力B}";
  const B_MND = "{精神B}";
  const S = (name) => `{${name}}`;
  const ownedItems = Array.isArray(itemNames) ? itemNames : [];
  const hasItem = (keyword) =>
    ownedItems.some((n) => String(n || "").includes(keyword));
  const tagFeat = (name) => {
    if (SW25_FEAT_MAIN_SET.has(name)) return `[主]《${name}》`;
    if (SW25_FEAT_DECLARE_SET.has(name)) return `[宣]《${name}》`;
    return `[常]《${name}》`;
  };

  const lines = [];
  lines.push("### ■非戦闘系・先制");
  lines.push(`2D+{冒険者レベル}+${B_DEX} 冒険者＋器用`);
  lines.push(`2D+{冒険者レベル}+${B_AGI} 冒険者＋敏捷`);
  lines.push(`2D+{冒険者レベル}+${B_STR} 冒険者＋筋力`);
  lines.push(`2D+{冒険者レベル}+${B_VIT} 冒険者＋生命`);
  lines.push(`2D+{冒険者レベル}+${B_INT} 冒険者＋知力`);
  lines.push(`2D+{冒険者レベル}+${B_MND} 冒険者＋精神`);
  if (lv("スカウト") > 0) {
    lines.push(`2D+${S("スカウト")}+${B_DEX} スカウト技巧`);
    lines.push(`2D+${S("スカウト")}+${B_AGI} スカウト運動`);
    lines.push(`2D+${S("スカウト")}+${B_INT} スカウト観察`);
    lines.push(
      `2D+${S("スカウト")}+${B_AGI}${sw25Plus(senseiMod)} スカウト先制力`,
    );
  }
  if (lv("レンジャー") > 0) {
    lines.push(`2D+${S("レンジャー")}+${B_DEX} レンジャー技巧`);
    lines.push(`2D+${S("レンジャー")}+${B_AGI} レンジャー運動`);
    lines.push(`2D+${S("レンジャー")}+${B_INT} レンジャー観察`);
  }
  if (lv("セージ") > 0)
    lines.push(
      `2D+${S("セージ")}+${B_INT}${sw25Plus(mamonoChishikiMod)} セージ知識`,
    );
  if (lv("バード") > 0) lines.push(`2D+${S("バード")}+${B_INT} バード知識`);
  if (lv("ライダー") > 0) {
    lines.push(`2D+${S("ライダー")}+${B_AGI} ライダー運動`);
    lines.push(`2D+${S("ライダー")}+${B_INT} ライダー知識`);
    lines.push(`2D+${S("ライダー")}+${B_INT} ライダー観察`);
    lines.push(
      `2D+${S("ライダー")}+${B_INT}${sw25Plus(mamonoChishikiMod)} ライダー魔物知識`,
    );
  }
  if (lv("アルケミスト") > 0)
    lines.push(`2D+${S("アルケミスト")}+${B_INT} アルケミスト知識`);
  if (lv("ジオマンサー") > 0)
    lines.push(`2D+${S("ジオマンサー")}+${B_INT} ジオマンサー観察`);
  if (lv("ウォーリーダー") > 0) {
    lines.push(
      `2D+${S("ウォーリーダー")}+${B_AGI}${sw25Plus(senseiMod)} ウォーリーダー先制力`,
    );
    lines.push(
      `2D+${S("ウォーリーダー")}+${B_INT}+1${sw25Plus(senseiMod)} ウォーリーダー先制力(軍師の知略)`,
    );
  }

  lines.push("");
  lines.push("### ■薬草");
  if (hasItem("救命草"))
    lines.push(`k10[13]+${S("レンジャー")}+${B_DEX} 〈救命草〉`);
  if (hasItem("救難草"))
    lines.push(`k50[13]+${S("レンジャー")}+${B_DEX} 〈救難草〉`);
  if (hasItem("魔香草"))
    lines.push(`k0[13]+${S("レンジャー")}+${B_DEX} 〈魔香草〉`);
  if (hasItem("魔海草"))
    lines.push(`k10[13]+${S("レンジャー")}+${B_DEX} 〈魔海草〉`);
  if (hasItem("ヒーリングポーション"))
    lines.push(`k20[13]+${S("レンジャー")}+${B_INT} 〈ヒーリングポーション〉`);
  if (hasItem("ヒーリングポーション+1"))
    lines.push(
      `k20[13]+${S("レンジャー")}+${B_INT}+1 〈ヒーリングポーション+1〉`,
    );
  if (hasItem("トリートポーション"))
    lines.push(`k30[13]+${S("レンジャー")}+${B_INT} 〈トリートポーション〉`);
  if (hasItem("魔香水"))
    lines.push(`k0[13]+${S("レンジャー")}+${B_INT} 〈魔香水〉`);

  lines.push("");
  lines.push("### ■宣言特技");
  const featLines = (Array.isArray(selectedFeats) ? selectedFeats : [])
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .map(tagFeat);
  if (featLines.length) featLines.forEach((f) => lines.push(f));
  else lines.push("[宣]《魔法拡大／数》");

  lines.push("");
  lines.push("### ■技能判定");
  if (lv("バード") > 0) {
    lines.push(
      `2D+${S("バード")}+${B_MND}${sw25Plus(ejukaHitExtend)} 呪歌演奏`,
    );
    [10, 20, 30].forEach((k) => {
      if ((k === 20 && lv("バード") < 5) || (k === 30 && lv("バード") < 10))
        return;
      lines.push(
        `k${k}[10]+${S("バード")}+${B_MND}${sw25Plus(ejukaHitExtend)} ダメージ／呪歌`,
      );
      lines.push(
        `k${k}[10]+${S("バード")}+${B_MND}${sw25Plus(ejukaHitExtend)}H+0 半減／呪歌`,
      );
    });
    [0, 10, 20, 30, 40].forEach((k, idx) => {
      if (idx >= 3 && lv("バード") < 5) return;
      if (k === 40 && lv("バード") < 10) return;
      lines.push(
        `k${k}[13]+${S("バード")}+${B_MND}${sw25Plus(ejukaHitExtend)} 回復量／呪歌`,
      );
    });
  }
  if (lv("アルケミスト") > 0) lines.push(`2D+${S("アルケミスト")} 賦術`);

  lines.push("");
  lines.push("### ■魔法系");
  lines.push("//魔力修正=0");
  lines.push("//行使修正=0");
  lines.push("//魔法C=10");
  lines.push("//魔法D修正=0");
  lines.push("//回復量修正=0");

  for (let i = 0; i < armsName.length; i++) {
    const name = (armsName[i] || "").trim();
    if (!name) continue;
    const hit = toInt(armsHit[i], 0);
    const dam = toInt(armsDamage[i], 0);
    const cri = toInt(armsCritical[i], 12);
    const rate = toInt(armsIryoku[i], 0);
    const cate = (armsCate[i] || "").trim();
    if (!cate) continue;
    lines.push(`2D+${hit} ${name}命中`);
    if (cate === "ガン") {
      sw25GetTableByLevel(SW25_DAM_BULLET, capLv("マギテック")).forEach((k) => {
        lines.push(`k${k}[${cri}]+${dam} ${name}ダメージ`);
      });
      sw25GetTableByLevel(SW25_HEAL_BULLET, capLv("マギテック")).forEach(
        (k) => {
          lines.push(`k${k}[13]+${dam} ${name}回復量`);
        },
      );
    } else {
      lines.push(`k${rate}@${cri}+${dam} ${name}ダメージ`);
    }
  }

  const addMagicSet = (title, skillName, level, mmx, damTable, healTable) => {
    if (level <= 0) return;
    const lvVar = S(skillName);
    lines.push(
      `2D+${lvVar}+${B_INT}+{魔力修正}+{行使修正}${sw25Plus(mmx)} ${title}行使`,
    );
    sw25GetTableByLevel(damTable, level).forEach((k) => {
      lines.push(
        `k${k}[({魔法C})]+${lvVar}+${B_INT}+{魔力修正}+{魔法D修正} ダメージ／${title}`,
      );
      lines.push(
        `hk${k}[13]+${lvVar}+${B_INT}+{魔力修正}+{魔法D修正} 半減／${title}`,
      );
    });
    sw25GetTableByLevel(healTable, level).forEach((k) => {
      lines.push(`k${k}[13]+${lvVar}+${B_INT}+{魔力修正}+{回復量修正} 回復量`);
    });
    lines.push("");
  };

  addMagicSet(
    "真語魔法",
    "ソーサラー",
    capLv("ソーサラー"),
    mm5,
    SW25_DAM_SOR,
    [],
  );
  addMagicSet(
    "操霊魔法",
    "コンジャラー",
    capLv("コンジャラー"),
    mm6,
    SW25_DAM_CON,
    SW25_HEAL_CON,
  );
  addMagicSet(
    "神聖魔法",
    "プリースト",
    capLv("プリースト"),
    mm7,
    SW25_DAM_PRI,
    SW25_HEAL_PRI,
  );
  addMagicSet(
    "魔動機術",
    "マギテック",
    capLv("マギテック"),
    mm9,
    SW25_DAM_MAG,
    SW25_HEAL_MAG,
  );
  addMagicSet(
    "妖精魔法",
    "フェアリーテイマー",
    capLv("フェアリーテイマー"),
    mm8,
    SW25_DAM_FAI,
    [],
  );
  addMagicSet(
    "森羅魔法",
    "ドルイド",
    capLv("ドルイド"),
    mm24,
    SW25_DAM_DRU,
    [],
  );
  sw25GetTableByLevel(SW25_PHY_DRU, capLv("ドルイド")).forEach((k) => {
    lines.push(
      `Dru[${k}]+{ドルイド}+${B_INT}${sw25Plus(armsMaryokuSum)}${sw25Plus(mmTokugi)}${sw25Plus(mm24)} ダメージ／森羅魔法`,
    );
  });
  if (capLv("ドルイド") >= 2)
    lines.push("k10@13 【ナチュラルパワー】／森羅魔法");
  if (capLv("ドルイド") >= 12)
    lines.push("k30@13 【ナチュラルパワーⅡ】／森羅魔法");

  addMagicSet(
    "召異魔法",
    "デーモンルーラー",
    capLv("デーモンルーラー"),
    mm17,
    SW25_DAM_DEM,
    [],
  );
  addMagicSet(
    "奈落魔法",
    "アビスゲイザー",
    capLv("アビスゲイザー"),
    mm27,
    SW25_DAM_ABYSS,
    SW25_HEAL_ABYSS,
  );
  addMagicSet(
    "秘奥魔法",
    "ビブリオマンサー",
    capLv("ビブリオマンサー"),
    0,
    SW25_DAM_BIB,
    SW25_HEAL_BIB,
  );

  if (wizMin > 0) {
    lines.push(`2D+{ウィザード}+${B_INT}+{魔力修正}+{行使修正} 深智魔法行使`);
    sw25GetTableByLevel(SW25_DAM_WIZ, wizMin).forEach((k) => {
      lines.push(
        `k${k}[({魔法C})]+{ウィザード}+${B_INT}+{魔力修正}+{魔法D修正} ダメージ／深智魔法`,
      );
      lines.push(
        `hk${k}[13]+{ウィザード}+${B_INT}+{魔力修正}+{魔法D修正} 半減／深智魔法`,
      );
    });
    lines.push("");
  }

  lines.push("### ■武器攻撃系");
  lines.push("//命中修正=0");
  lines.push("//C修正=0");
  lines.push("//追加D修正=0");
  lines.push("//必殺効果=0");
  lines.push("//クリレイ=0");
  for (let i = 0; i < armsName.length; i++) {
    const name = (armsName[i] || "").trim();
    if (!name) continue;
    const hit = toInt(armsHit[i], 0);
    const dam = toInt(armsDamage[i], 0);
    const cri = toInt(armsCritical[i], 12);
    const rate = toInt(armsIryoku[i], 0);
    const cate = (armsCate[i] || "").trim();
    lines.push(
      `2D+${hit}+{命中修正} 命中力／${name}${cate ? `〈${cate}〉` : ""}`,
    );
    lines.push(
      `k${rate || 0}[(${cri}+{C修正})]+${dam}+{追加D修正}{出目修正} ダメージ／${name}`,
    );
  }
  lines.push("//出目修正=$+{クリレイ}#{必殺効果}");

  lines.push("");
  lines.push("### ■抵抗回避");
  lines.push("//生命抵抗修正=0");
  lines.push("//精神抵抗修正=0");
  lines.push("//回避修正=0");
  lines.push(`2D+${lifeResist}+{生命抵抗修正} 生命抵抗力`);
  lines.push(`2D+${mentalResist}+{精神抵抗修正} 精神抵抗力`);
  lines.push(`2D+${evasion}+{回避修正} 回避力`);

  lines.push("");
  lines.push("### ■代入パラメータ");
  if (wizMin > 0) lines.push(`//ウィザード=${wizMin}`);

  const appendNamedSection = (title, list) => {
    const valid = list.map((x) => String(x || "").trim()).filter(Boolean);
    if (!valid.length) return;
    lines.push("");
    lines.push(`＝＝＝＝＝${title}＝＝＝＝＝`);
    valid.forEach((v) => lines.push(v));
  };
  appendNamedSection("練技", esNames);
  appendNamedSection("呪歌", jkNames);
  appendNamedSection("騎芸", kgNames);
  appendNamedSection("賦術", hjNames);
  appendNamedSection("鼓咆／陣率", hoNames);

  return lines.join("\n");
}

function createComboPaletteFromData(comboData) {
  if (!comboData || !Array.isArray(comboData.combos)) return "";

  const allEffects = [
    ...(Array.isArray(comboData.effects) ? comboData.effects : []),
    ...(Array.isArray(comboData.easyEffects) ? comboData.easyEffects : []),
  ];

  const skillToAbilityMap = {
    白兵: "肉体",
    射撃: "感覚",
    RC: "精神",
    交渉: "社会",
  };

  const normalizeSkillName = (v) => {
    const s = String(v || "")
      .replace(/[〈〉【】]/g, "")
      .replace(/\s+/g, "")
      .trim();
    if (!s || s === "-" || s === "シンドローム") return "-";
    if (s.includes("白兵")) return "白兵";
    if (s.includes("射撃")) return "射撃";
    if (s.includes("RC")) return "RC";
    if (s.includes("交渉")) return "交渉";
    return s;
  };

  const pickLevel = (src) => {
    const lv = Number(src && src.level);
    return Number.isFinite(lv) && lv > 0 ? lv : 1;
  };

  const pickDiceFormula = (src, fallbackSkill = "白兵") => {
    const normalizedSkill = normalizeSkillName(fallbackSkill);
    const skill = normalizedSkill === "-" ? "白兵" : normalizedSkill;
    const ability = skillToAbilityMap[skill] || "肉体";
    const raw = String(
      (src &&
        (src.diceFormulaTextarea ||
          src.diceFormulaTextArea ||
          src.dice_formula_textarea ||
          src.diceFormula ||
          src.dice_formula)) ||
        "",
    ).trim();
    return raw || `({${ability}}+{侵蝕率D})DX+{${skill}}`;
  };

  const buildDiceFormulaFromComputed = (combo, skill, computed) => {
    const baseSkill = normalizeSkillName(skill);
    const skillForFormula = baseSkill === "-" ? "" : baseSkill;
    const attributeName =
      (combo && combo.baseAbility && combo.baseAbility.statOverride) ||
      skillToAbilityMap[baseSkill] ||
      "肉体";

    const finalDice = Number(computed && computed.totalDice) || 0;
    const finalCrit = Number(computed && computed.finalCrit) || 10;
    const finalAchieve = Number(computed && computed.totalAchieve) || 0;

    let diceFormula = `({${attributeName}}+{侵蝕率D}${
      finalDice >= 0 ? "+" : ""
    }${finalDice})DX${finalCrit}`;

    if (skillForFormula) {
      diceFormula += `+{${skillForFormula}}`;
    }
    if (finalAchieve !== 0) {
      diceFormula += `${finalAchieve >= 0 ? "+" : ""}${finalAchieve}`;
    }
    diceFormula += ` ◆${normalizeComboName(combo)}`;
    return diceFormula;
  };

  const pickVal = (v, defVal = "-") => {
    if (v === null || v === undefined) return defVal;
    const s = String(v).trim();
    return s ? s : defVal;
  };

  const normalizeComboName = (combo) => {
    const name = String((combo && combo.name) || "").trim();
    return name || "コンボ名入れて！！！！";
  };

  const toCocofoliaCommandPart = (value) =>
    String(value || "")
      .replace(/\r?\n/g, "\\n")
      .trim();

  const joinCocofoliaCommandParts = (parts) =>
    parts
      .map(toCocofoliaCommandPart)
      .filter(Boolean)
      .join("\\n");

  const normalizeTiming = (t) => {
    if (!t) return "-";
    let norm = String(t).replace(/[\s　]+/g, "");
    if (norm === "リアクション") return "リアクション";
    norm = norm.replace("アクション", "").replace("プロセス", "");
    if (norm.includes("メジャー") && norm.includes("リア")) {
      return "メジャー／リア";
    }
    return norm || "-";
  };

  const getPriorityValue = (sources, prop, defaultValue = "-") => {
    const priorityOrder = {
      timing: [
        "メジャー／リア",
        "メジャー",
        "リアクション",
        "マイナー",
        "セットアップ",
        "イニシアチブ",
        "クリンナップ",
        "オート",
        "常時",
      ],
      range: ["視界", "武器", "至近"],
      target: [
        "自身",
        "単体",
        "2体",
        "3体",
        "[LV+1]体",
        "範囲(選択)",
        "範囲",
        "シーン(選択)",
        "シーン",
      ],
    };

    for (const p of priorityOrder[prop] || []) {
      const found = sources.some((s) => {
        const raw = s && s[prop];
        const val =
          prop === "timing" ? normalizeTiming(raw) : String(raw || "");
        return val === p;
      });
      if (found) return p;
    }

    const firstValid = sources.find((s) => {
      if (!s) return false;
      const raw = s[prop];
      if (raw === null || raw === undefined) return false;
      const v = String(raw).trim();
      return v && v !== "-";
    });
    if (!firstValid) return defaultValue;
    return prop === "timing"
      ? normalizeTiming(firstValid[prop])
      : String(firstValid[prop]);
  };

  const normalizeSkill = (combo, mainEffect) => {
    return normalizeSkillName(
      (combo && combo.baseAbility && combo.baseAbility.skill) ||
        (mainEffect && mainEffect.skill) ||
        "-",
    );
  };

  const evaluateDiceString = (str, level = 0) => {
    if (typeof str !== "string" && typeof str !== "number") {
      return { dice: 0, fixed: 0 };
    }
    let expression = String(str).trim();
    if (expression === "") {
      return { dice: 0, fixed: 0 };
    }
    expression = expression.replace(/lv/gi, String(level));
    try {
      if (!/^[0-9dD\s\-+*/().]+$/.test(expression)) {
        if (!/[dD]/.test(expression)) {
          const fixedValue = Number(expression);
          return { dice: 0, fixed: Number.isNaN(fixedValue) ? 0 : fixedValue };
        }
      }
      expression = String(new Function(`return ${expression}`)());
    } catch (_) {}

    let dice = 0;
    let fixed = 0;
    const diceMatch = expression.match(/(\d+)d/i);
    if (diceMatch) {
      dice = parseInt(diceMatch[1], 10);
      expression = expression.replace(/(\d+)d/i, "");
    }
    expression = expression.replace(/\s/g, "");
    if (expression) {
      try {
        const remainingValue = new Function(`return ${expression}`)();
        if (!Number.isNaN(remainingValue)) fixed = Number(remainingValue) || 0;
      } catch (_) {}
    }
    return { dice, fixed };
  };

  const formatDiceString = ({ dice, fixed }) => {
    const d = Number(dice) || 0;
    const f = Number(fixed) || 0;
    const dicePart = d > 0 ? `${d}D` : "";
    const fixedPart = f > 0 ? `${f}` : f < 0 ? `${f}` : "";
    if (dicePart && fixedPart) {
      return f > 0 ? `${dicePart}+${fixedPart}` : `${dicePart}${fixedPart}`;
    }
    return dicePart || fixedPart || "0";
  };

  const getRelevantEffects = (combo) => {
    const names = Array.isArray(combo && combo.effectNames)
      ? combo.effectNames
      : [];
    return names
      .map((nameOrObj) => {
        const effectName =
          typeof nameOrObj === "string"
            ? nameOrObj
            : String(nameOrObj && nameOrObj.name ? nameOrObj.name : "");
        return allEffects.find((e) => e && e.name === effectName);
      })
      .filter(Boolean);
  };

  const getRelevantItems = (combo) => {
    const items = Array.isArray(comboData.items) ? comboData.items : [];
    const names = Array.isArray(combo && combo.itemNames)
      ? combo.itemNames
      : [];
    return names
      .map((nameOrObj) => {
        const itemName =
          typeof nameOrObj === "string"
            ? nameOrObj
            : String(nameOrObj && nameOrObj.name ? nameOrObj.name : "");
        const item = items.find((i) => i && i.name === itemName);
        return item ? { ...item, sourceType: "item" } : null;
      })
      .filter(Boolean);
  };

  const getAllSelectedSources = (combo, relevantEffects) => {
    const effects = relevantEffects.map((e) => ({
      ...e,
      sourceType: "effect",
    }));
    const items = getRelevantItems(combo);
    const merged = [...effects, ...items];
    const seen = new Set();
    return merged.filter((s) => {
      const key = `${s.sourceType}:${s.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const calcValueResult = (valueKey, sources, comboLevelBonus) => {
    let totalDice = 0;
    let totalFixed = 0;
    sources.forEach((source) => {
      if (!source || !source.values || !source.values[valueKey]) return;
      const effectiveLevel =
        (Number(source.level) || 0) + (comboLevelBonus || 0);

      if (valueKey === "dice") {
        const baseDice = Number(source.values.dice.base) || 0;
        const perLevelDice = Number(source.values.dice.perLevel) || 0;
        totalDice += baseDice + effectiveLevel * perLevelDice;
        return;
      }

      const baseParsed = evaluateDiceString(
        String(source.values[valueKey].base || "0"),
        effectiveLevel,
      );
      const perLevelParsed = evaluateDiceString(
        String(source.values[valueKey].perLevel || "0"),
        effectiveLevel,
      );
      totalDice += baseParsed.dice + effectiveLevel * perLevelParsed.dice;
      totalFixed += baseParsed.fixed + effectiveLevel * perLevelParsed.fixed;
    });

    return { dice: totalDice, fixed: totalFixed };
  };

  const calculateFromValues = (combo, sourceList) => {
    const comboLevelBonus = Number(combo && combo.comboLevelBonus) || 0;
    const relevantEffects = sourceList.filter((s) => s.sourceType === "effect");
    const relevantItems = sourceList.filter((s) => s.sourceType === "item");

    const diceResult = calcValueResult(
      "dice",
      relevantEffects,
      comboLevelBonus,
    );
    const achieveResult = calcValueResult(
      "achieve",
      relevantEffects,
      comboLevelBonus,
    );
    const atkResult = calcValueResult("attack", sourceList, comboLevelBonus);
    const accuracyResult = calcValueResult(
      "accuracy",
      relevantItems,
      comboLevelBonus,
    );

    let critCorrectionTotal = 0;
    let critMinLimit = 10;
    sourceList.forEach((source) => {
      if (!source || !source.values || !source.values.crit) return;
      const crit = source.values.crit;
      const effectiveLevel =
        source.level !== undefined
          ? (Number(source.level) || 0) + comboLevelBonus
          : 0;
      let base = Number(crit.base) || 0;
      let perLevel = Number(crit.perLevel) || 0;
      const min = Number(crit.min) || 10;

      // 旧コンボDB互換: base=10/perLevel=1 のような「C値そのもの」形式を、
      // v64以降の「C値補正」形式へ読み替える。
      if (base >= 2 || perLevel > 0) {
        base = base - 10;
        if (perLevel > 0) perLevel = -Math.abs(perLevel);
      }

      const correction = base + effectiveLevel * perLevel;
      if (correction !== 0) {
        critCorrectionTotal += correction;
        if (correction < 0) critMinLimit = Math.min(critMinLimit, min);
      }
    });
    const critTotal = Math.max(10 + critCorrectionTotal, critMinLimit);

    const weaponAtk = evaluateDiceString(
      String((combo && combo.atk_weapon) || "0"),
      comboLevelBonus,
    );
    const totalAtk = {
      dice: weaponAtk.dice + atkResult.dice,
      fixed: weaponAtk.fixed + atkResult.fixed,
    };

    return {
      totalDice:
        (Number(diceResult.dice) || 0) + (Number(accuracyResult.dice) || 0),
      totalAchieve:
        (Number(achieveResult.fixed) || 0) +
        (Number(accuracyResult.fixed) || 0),
      totalAtk: formatDiceString(totalAtk),
      finalCrit: critTotal,
    };
  };

  const buildFromCombo = (combo, preferCompositionText = "") => {
    if (!combo) return "";

    const comboName = normalizeComboName(combo);
    const relevantEffects = getRelevantEffects(combo);
    const sourceList =
      Array.isArray(combo.allSelectedSources) && combo.allSelectedSources.length
        ? combo.allSelectedSources
        : getAllSelectedSources(combo, relevantEffects);

    const computed = calculateFromValues(combo, sourceList);
    const compositionText =
      String(preferCompositionText || "").trim() ||
      relevantEffects.map((e) => `《${e.name}》Lv${pickLevel(e)}`).join("+");
    const flavorText = combo.flavor ? `『${combo.flavor}』` : "";
    const timingFromSources = getPriorityValue(sourceList, "timing", "-");
    const rangeFromSources = getPriorityValue(sourceList, "range", "-");
    const targetFromSources = getPriorityValue(sourceList, "target", "-");

    const mainEffect =
      sourceList.find((e) =>
        ["メジャー", "リアクション", "メジャー／リア"].includes(
          normalizeTiming(e && e.timing),
        ),
      ) || sourceList[0];

    const isMajorAction = [
      "メジャー",
      "リアクション",
      "メジャー／リア",
    ].includes(timingFromSources);
    const skill = normalizeSkill(combo, mainEffect);
    const manualDiceFormula = pickDiceFormula(
      combo,
      skill === "-" ? "白兵" : skill,
    );
    const computedDiceFormula = buildDiceFormulaFromComputed(
      combo,
      skill,
      computed,
    );
    const diceFormula =
      String(
        combo && combo.diceFormulaTextarea ? combo.diceFormulaTextarea : "",
      ).trim() ||
      String(
        combo && combo.diceFormulaTextArea ? combo.diceFormulaTextArea : "",
      ).trim() ||
      String(
        combo && combo.dice_formula_textarea ? combo.dice_formula_textarea : "",
      ).trim() ||
      computedDiceFormula ||
      manualDiceFormula;

    const totalCostFromSources = sourceList.reduce(
      (acc, s) => acc + (Number((s && s.cost) || 0) || 0),
      0,
    );

    const timingFinal =
      pickVal(combo.timing, "-") !== "-" ? combo.timing : timingFromSources;
    const rangeFinal =
      pickVal(combo.range, "-") !== "-" ? combo.range : rangeFromSources;
    const targetFinal =
      pickVal(combo.target, "-") !== "-" ? combo.target : targetFromSources;
    const difficultyFinal =
      pickVal(mainEffect && mainEffect.difficulty, "-") !== "-"
        ? mainEffect.difficulty
        : isMajorAction
          ? "自動"
          : pickVal(sourceList[0] && sourceList[0].difficulty, "自動");
    const costFinal =
      pickVal(combo.totalCost || combo.cost, "-") !== "-"
        ? combo.totalCost || combo.cost
        : totalCostFromSources;

    const details = [
      `侵蝕値:${pickVal(costFinal, "0")}`,
      `タイミング:${pickVal(timingFinal)}`,
      `技能:${pickVal(skill)}`,
      `難易度:${pickVal(difficultyFinal, "自動")}`,
      `対象:${pickVal(targetFinal)}`,
      `射程:${pickVal(rangeFinal)}`,
      `攻撃力:${pickVal(combo.totalAtk || combo.attack || computed.totalAtk)}`,
      `達成値:${pickVal(
        combo.totalAchieve || combo.achieve || computed.totalAchieve,
        "0",
      )}`,
      `C値:${pickVal(combo.finalCrit || combo.critical || computed.finalCrit, "10")}`,
    ].join("　");

    const effectDescription =
      String(combo.effectDescriptionMode || "auto") === "manual"
        ? String(combo.manualEffectDescription || "").trim()
        : sourceList
            .map((s) => String((s && (s.effect || s.notes)) || "").trim())
            .filter(Boolean)
            .join("\n");

    // ココフォリアのコマcommandsでは、宣言コマンド内の改行を
    // 「\n」という文字列でつなぐ。判定式は別コマンドとして実改行で分ける。
    const declarationCommand = joinCocofoliaCommandParts([
      `◆${comboName}`,
      compositionText,
      flavorText,
      details,
      effectDescription,
    ]);
    return [declarationCommand, diceFormula].filter(Boolean);
  };

  if (
    Array.isArray(comboData.processedCombos) &&
    comboData.processedCombos.length
  ) {
    const p = ["//▼コンボデータ"];
    comboData.processedCombos.forEach((pc) => {
      if (!pc) return;
      const lines = buildFromCombo(pc, pc.compositionText || "");
      if (Array.isArray(lines) && lines.length) {
        p.push(...lines);
        p.push("");
      }
    });
    return p.join("\n").trim();
  }

  let palette = "//▼コンボデータ\n";
  for (const combo of comboData.combos) {
    const text = buildFromCombo(combo);
    if (!text) continue;
    palette += `${text}\n\n`;
  }

  return palette.trim();
}

async function getComboDataByUrl(sheetUrl) {
  const key = normalizeSheetUrl(sheetUrl);
  if (!key) return null;
  if (comboDataCache.has(key)) return comboDataCache.get(key);

  try {
    const u = new URL(DX3_COMBO_GAS_WEBAPP_URL);
    u.searchParams.set("id", key);

    const res = await fetch(u.toString(), {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      },
    });

    if (!res.ok) {
      comboDataCache.set(key, null);
      return null;
    }

    const json = await res.json();
    if (!json || json.status !== "success" || !json.data) {
      comboDataCache.set(key, null);
      return null;
    }

    comboDataCache.set(key, json.data);
    return json.data;
  } catch (_) {
    comboDataCache.set(key, null);
    return null;
  }
}

function getPcScenarioStatusesFromComboData(comboData) {
  const rows = comboData && Array.isArray(comboData.pcScenarioStatuses)
    ? comboData.pcScenarioStatuses
    : [];
  const standardLabels = new Set(["HP", "侵蝕率", "ロイス", "侵蝕率D", "財産点"]);
  const seen = new Set();
  const statuses = [];

  rows.forEach((row) => {
    const src = row && typeof row === "object" ? row : {};
    const label = cleanText(src.label || src.name);
    if (!label || standardLabels.has(label) || seen.has(label)) return;

    const rawValue = src.value ?? src.current ?? src.max ?? src.count;
    let value = toInt(rawValue, 1);
    if (!Number.isFinite(value) || value <= 0) value = 1;

    // コンボジェネレーター側で保存した回数だけを採用する。
    // 効果文からの再検出はしない。ココフォリアstatus形式では value/max が必要なので、回数/回数で出す。
    statuses.push({ label, value, max: value });
    seen.add(label);
  });

  return statuses;
}

async function getComboPaletteByUrl(sheetUrl) {
  const key = normalizeSheetUrl(sheetUrl);
  if (!key) return "";
  if (comboPaletteCache.has(key)) return comboPaletteCache.get(key);

  const comboData = await getComboDataByUrl(sheetUrl);
  const palette = createComboPaletteFromData(comboData);
  comboPaletteCache.set(key, palette || "");
  return palette || "";
}
async function fetchRawHtml(url) {
  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    },
  });
  if (!res.ok) {
    throw new Error(`URLへのアクセスに失敗したぞ (HTTP ${res.status})`);
  }
  return await res.text();
}

async function fetchViaPhantom(url) {
  const key = process.env.PHANTOMJSCLOUD_ID;
  if (!key) {
    throw new Error(
      "PHANTOMJSCLOUD_ID が未設定のためJSレンダリング取得できない。",
    );
  }
  const option = { url, renderType: "HTML", outputAsJson: true };
  const payload = encodeURIComponent(JSON.stringify(option));
  const apiUrl = `https://phantomjscloud.com/api/browser/v2/${key}/?request=${payload}`;
  const res = await fetch(apiUrl);
  if (!res.ok) {
    throw new Error(`PhantomJSCloud API Error: HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json && json.content && json.content.data) return json.content.data;
  throw new Error("PhantomJSCloudからのHTML取得に失敗しました。");
}

async function fetchAppspotDisplayJson(sheetUrl, systemPath) {
  try {
    const u = new URL(sheetUrl);
    const key = u.searchParams.get("key");
    if (!key) return null;

    const api = new URL(
      `https://character-sheets.appspot.com/${systemPath}/display`,
    );
    api.searchParams.set("key", key);
    api.searchParams.set("ajax", "1");

    const res = await fetch(api.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "application/json,text/plain,*/*",
      },
    });
    if (!res.ok) return null;

    const text = await res.text();
    if (!text) return null;
    const data = JSON.parse(text);
    return data && typeof data === "object" ? data : null;
  } catch (_) {
    return null;
  }
}

function cleanText(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
}

function toZeroString(value) {
  const s = cleanText(value);
  return s === "" ? "0" : s;
}

function firstText() {
  for (let i = 0; i < arguments.length; i++) {
    const s = cleanText(arguments[i]);
    if (s) return s;
  }
  return "";
}

function arrayOrEmpty(value) {
  return Array.isArray(value) ? value : [];
}

function dedupeParams(params) {
  const seen = {};
  const result = [];
  params.forEach((p) => {
    if (!p || !p.label) return;
    if (seen[p.label]) return;
    seen[p.label] = true;
    result.push(p);
  });
  return result;
}

function toCharasheetJsonUrl(url) {
  const m = String(url).match(/charasheet\.vampire-blood\.net\/(\d+)/);
  if (!m) throw new Error("キャラクター保管所のIDを取得できません。");
  return `https://charasheet.vampire-blood.net/${m[1]}.js`;
}

function parseMaybeJsonp(text) {
  let s = String(text || "").trim();
  if (!s) throw new Error("JSONの取得結果が空です。");
  const firstBrace = s.indexOf("{");
  const lastBrace = s.lastIndexOf("}");
  if (firstBrace > 0 && lastBrace > firstBrace) {
    s = s.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(s);
}

async function fetchDxJsonFromUrl(url) {
  const jsonUrl = toCharasheetJsonUrl(url);
  const res = await fetch(jsonUrl, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      Accept: "application/json,text/plain,*/*",
    },
  });
  if (!res.ok) throw new Error(`DX3 JSON取得に失敗したぞ (HTTP ${res.status})`);
  return parseMaybeJsonp(await res.text());
}

function isYutorizeSw25Url(url) {
  try {
    const u = new URL(String(url || ""));
    return (
      /(^|\.)yutorize\.(?:work|2-d\.jp)$/i.test(u.hostname) &&
      /\/ytsheet\/sw2\.5\/?$/i.test(u.pathname)
    );
  } catch (_) {
    return false;
  }
}

function buildYutorizeSw25Url(sheetUrl, mode, extraParams = {}) {
  const u = new URL(String(sheetUrl || ""));
  if (!isYutorizeSw25Url(u.toString()) || !u.searchParams.get("id")) {
    throw new Error("ゆとシートSW2.5のURL形式ではないようだ。");
  }
  ["mode", "callback", "tool", "propertiesall"].forEach((key) =>
    u.searchParams.delete(key),
  );
  if (mode) u.searchParams.set("mode", mode);
  Object.entries(extraParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      u.searchParams.set(key, String(value));
    }
  });
  return u.toString();
}

async function fetchYutorizeSw25Json(sheetUrl) {
  const jsonUrl = buildYutorizeSw25Url(sheetUrl, "json");
  const res = await fetch(jsonUrl, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      Accept: "application/json,text/plain,*/*",
    },
  });
  if (!res.ok) {
    throw new Error(`ゆとシートJSON取得に失敗したぞ (HTTP ${res.status})`);
  }
  const data = JSON.parse(await res.text());
  if (!data || typeof data !== "object") {
    throw new Error("ゆとシートJSONの内容を読み取れなかったぞ。");
  }
  return data;
}

async function fetchYutorizeSw25Palette(sheetUrl) {
  const paletteUrl = buildYutorizeSw25Url(sheetUrl, "palette", {
    propertiesall: "1",
    tool: "bcdice",
  });
  const res = await fetch(paletteUrl, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      Accept: "text/plain,*/*",
    },
  });
  if (!res.ok) {
    throw new Error(
      `ゆとシートのチャットパレット取得に失敗したぞ (HTTP ${res.status})`,
    );
  }
  return await res.text();
}

async function fetchAndIdentifySystem(url) {
  const lower = String(url || "").toLowerCase();

  if (isYutorizeSw25Url(url)) {
    const [yutorizeData, yutorizePalette] = await Promise.all([
      fetchYutorizeSw25Json(url),
      fetchYutorizeSw25Palette(url),
    ]);
    return {
      system: "YutorizeSW25",
      html: "",
      yutorizeData,
      yutorizePalette,
    };
  }

  // appspot系キャラクターシートは共通の display?ajax=1 を使う。
  if (lower.includes("character-sheets.appspot.com/stellar/")) {
    const stellarData = await fetchAppspotDisplayJson(url, "stellar");
    if (!stellarData) {
      throw new Error("銀剣のステラナイツのJSON取得に失敗したぞ。");
    }
    return { system: "Stellar", html: "", stellarData };
  }

  if (lower.includes("character-sheets.appspot.com/shinobigami/")) {
    const shinobigamiData = await fetchAppspotDisplayJson(url, "shinobigami");
    if (!shinobigamiData) {
      throw new Error("シノビガミのJSON取得に失敗したぞ。");
    }
    return { system: "Shinobigami", html: "", shinobigamiData };
  }

  if (lower.includes("character-sheets.appspot.com/satasupe/")) {
    const [html, satasupeData] = await Promise.all([
      fetchViaPhantom(url).catch(() => fetchRawHtml(url)),
      fetchAppspotDisplayJson(url, "satasupe"),
    ]);
    return { system: "Satasupe", html, satasupeData };
  }

  // キャラクター保管所は .js JSON の game を最優先で見る。
  // NP1 などはSW2.5にも存在するため、DX3判定に使わない。
  if (lower.includes("charasheet.vampire-blood.net")) {
    try {
      const sheetData = await fetchDxJsonFromUrl(url);
      const game = cleanText(sheetData && sheetData.game).toLowerCase();

      // キャラクター保管所のシステム判定は game を正とする。
      // 例: "dx3", "swordworld2", "nechro"
      if (game === "dx3") {
        return { system: "DX3", html: "", dx3Data: sheetData };
      }

      if (game === "swordworld2") {
        const html = await fetchRawHtml(url);
        return { system: "SW25", html };
      }

      if (game === "nechro") {
        const html = await fetchRawHtml(url);
        return { system: "Nechronica", html };
      }

      // game があるのに上記と一致しない場合は、NP1 等でDX3扱いしない。
      if (game) {
        return { system: "Unknown", html: "" };
      }

      // game が空の古いDX3 JSONだけ、DX3固有項目で判定する。
      if (
        sheetData.effect_name !== undefined ||
        sheetData.roice_name !== undefined ||
        sheetData.works_name !== undefined
      ) {
        return { system: "DX3", html: "", dx3Data: sheetData };
      }

      // game が空の古いネクロニカJSON用の保険。
      if (sheetData.Power_name !== undefined || sheetData.Act_Total !== undefined) {
        const html = await fetchRawHtml(url);
        return { system: "Nechronica", html };
      }
    } catch (_) {
      // JSON取得に失敗した場合だけHTMLパースへフォールバックする。
    }
  }

  // URLベースの判定。JSONが取れない形式や旧URL用。
  if (lower.includes("swordworld") || lower.includes("sw2") || lower.includes("sw25")) {
    const html = await fetchRawHtml(url);
    return { system: "SW25", html };
  }

  if (lower.includes("nechronica") || lower.includes("necro") || lower.includes("nechronicle")) {
    const html = await fetchRawHtml(url);
    if (html.includes("Power_name[]") || html.includes("V_Power_hantei[]")) {
      return { system: "Nechronica", html };
    }
    try {
      return { system: "Nechronica", html: await fetchViaPhantom(url) };
    } catch (_) {
      return { system: "Nechronica", html };
    }
  }

  const html = await fetchRawHtml(url);
  if (html.includes("ダブルクロス")) return { system: "DX3", html };
  if (html.includes("ネクロニカ") && (html.includes("Power_name[]") || html.includes("V_Power_hantei[]"))) {
    return { system: "Nechronica", html };
  }
  if (html.includes("ソードワールド") || html.includes("swordworld")) {
    return { system: "SW25", html };
  }
  return { system: "Unknown", html };
}

function getNameBySystem(html, system) {
  let name = parseTitle(html);
  if (!name) return "(名前取得失敗)";
  if (system === "DX3" || system === "Nechronica" || system === "SW25") {
    name = name.replace(/\s*-\s*キャラクター保管所/, "");
  } else if (system === "Satasupe") {
    name = name.replace(/\s*サタスペキャラクターシート/, "").trim();
  }
  return name || "(名前取得失敗)";
}

function getEffectDX(source) {
  if (source && typeof source === "object") {
    const names = arrayOrEmpty(source.effect_name).map(cleanText).filter(Boolean);
    const levels = arrayOrEmpty(source.effect_lv).map(cleanText).filter((v) => v !== "");
    return [names, levels];
  }

  const html = String(source || "");
  const names = pickAllByName(html, "effect_name[]");
  const levels = pickAllByName(html, "effect_lv[]");
  const hyou = [
    "★",
    "1",
    "2",
    "3",
    "4",
    "5",
    "○",
    "1",
    "2",
    "3",
    "◇",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "11",
    "12",
  ];
  const formatted = levels.map((lv) => {
    const idx = parseInt(lv, 10);
    if (!Number.isNaN(idx) && idx >= 0 && idx < hyou.length) return hyou[idx];
    return lv;
  });
  return [names, formatted];
}

function getDxName(sheetData) {
  return firstText(sheetData.pc_name, sheetData.koma_name, sheetData.data_title, "(名前未設定)");
}

function getDxSkillParamsFromJson(sheetData, namedSkills = getDxNamedSkillsFromJson(sheetData)) {
  const tokugi = arrayOrEmpty(sheetData.skill_tokugi);
  const hasNamed = {};
  namedSkills.forEach((skill) => {
    hasNamed[skill.kind] = true;
  });

  const params = [
    { label: "白兵", value: toZeroString(tokugi[0]) },
    { label: "回避", value: toZeroString(tokugi[1]) },
    ...(hasNamed["運転"] ? [] : [{ label: "運転", value: toZeroString(tokugi[2]) }]),
    { label: "射撃", value: toZeroString(tokugi[3]) },
    { label: "知覚", value: toZeroString(tokugi[4]) },
    ...(hasNamed["芸術"] ? [] : [{ label: "芸術", value: toZeroString(tokugi[5]) }]),
    { label: "RC", value: toZeroString(tokugi[6]) },
    { label: "意志", value: toZeroString(tokugi[7]) },
    ...(hasNamed["知識"] ? [] : [{ label: "知識", value: toZeroString(tokugi[8]) }]),
    { label: "交渉", value: toZeroString(tokugi[9]) },
    { label: "調達", value: toZeroString(tokugi[10]) },
    ...(hasNamed["情報"] ? [] : [{ label: "情報", value: toZeroString(tokugi[11]) }]),
  ];

  namedSkills.forEach((skill) => {
    params.push({ label: skill.label, value: skill.value });
  });

  return dedupeParams(params);
}

function getDxNamedSkillsFromJson(sheetData) {
  const tokugi = arrayOrEmpty(sheetData.skill_tokugi);
  const memo = arrayOrEmpty(sheetData.skill_memo);
  const skillIds = Array.isArray(sheetData.V_skill_id)
    ? sheetData.V_skill_id
    : Array.isArray(sheetData.skill_id)
      ? sheetData.skill_id
      : [];

  const result = [];
  const baseNamedIndexes = { 2: "運転", 5: "芸術", 8: "知識", 11: "情報" };
  Object.keys(baseNamedIndexes).forEach((indexText) => {
    const i = Number(indexText);
    const kind = baseNamedIndexes[i];
    const name = cleanText(memo[i]);
    if (!name) return;
    result.push({ kind, label: `${kind}:${name}`, value: toZeroString(tokugi[i]) });
  });

  const skillKindMap = { "1": "運転", "2": "芸術", "3": "知識", "4": "情報" };
  const baseSkillCount = 12;
  for (let i = baseSkillCount; i < tokugi.length; i++) {
    const kindId = cleanText(skillIds[i - baseSkillCount]);
    const kind = skillKindMap[kindId];
    const name = cleanText(memo[i]);
    if (!kind || !name) continue;
    result.push({ kind, label: `${kind}:${name}`, value: toZeroString(tokugi[i]) });
  }
  return result;
}

function groupDxNamedSkillsByKind(sheetData, namedSkills = getDxNamedSkillsFromJson(sheetData)) {
  const grouped = { "運転": [], "芸術": [], "知識": [], "情報": [] };
  namedSkills.forEach((skill) => {
    if (grouped[skill.kind]) grouped[skill.kind].push(skill);
  });
  return grouped;
}

function createDxBaseOrZeroLine(ability, kind, namedSkills) {
  const hasNamed = namedSkills[kind] && namedSkills[kind].length;
  const mod = hasNamed ? "0" : `{${kind}}`;
  return `({${ability}}+{侵蝕率D})DX+${mod} ${ability}〈${kind}〉`;
}

function createDxNamedSkillLines(ability, kind, namedSkills) {
  const list = namedSkills[kind] || [];
  return list.map((skill) => `({${ability}}+{侵蝕率D})DX+{${skill.label}} ${ability}〈${skill.label}〉`);
}

function createDxChapaleFromJson(sheetData, namedSkillEntries = getDxNamedSkillsFromJson(sheetData)) {
  const namedSkills = groupDxNamedSkillsByKind(sheetData, namedSkillEntries);
  return [
    "ステータス 肉体:{肉体} 感覚:{感覚} 精神:{精神} 社会:{社会}",
    "({肉体}+{侵蝕率D})DX+{白兵} 肉体〈白兵〉",
    "({肉体}+{侵蝕率D})DX+{回避} 肉体〈回避〉",
    createDxBaseOrZeroLine("肉体", "運転", namedSkills),
    ...createDxNamedSkillLines("肉体", "運転", namedSkills),
    "({感覚}+{侵蝕率D})DX+{射撃} 感覚〈射撃〉",
    "({感覚}+{侵蝕率D})DX+{知覚} 感覚〈知覚〉",
    createDxBaseOrZeroLine("感覚", "芸術", namedSkills),
    ...createDxNamedSkillLines("感覚", "芸術", namedSkills),
    "({精神}+{侵蝕率D})DX+{RC} 精神〈RC〉",
    "({精神}+{侵蝕率D})DX+{意志} 精神〈意志〉",
    createDxBaseOrZeroLine("精神", "知識", namedSkills),
    ...createDxNamedSkillLines("精神", "知識", namedSkills),
    "({社会}+{侵蝕率D})DX+{交渉} 社会〈交渉〉",
    "({社会}+{侵蝕率D})DX+{調達} 社会〈調達〉",
    createDxBaseOrZeroLine("社会", "情報", namedSkills),
    ...createDxNamedSkillLines("社会", "情報", namedSkills),
    "1D リザレクト",
  ].join("\n");
}

function createDxChapale() {
  return [
    "【ステータス】肉体:{肉体} 感覚:{感覚} 精神:{精神} 社会:{社会}",
    "({肉体}+{侵蝕率D})DX+{白兵} 【肉体】〈白兵〉",
    "({感覚}+{侵蝕率D})DX+{射撃} 【感覚】〈射撃〉",
    "({精神}+{侵蝕率D})DX+{RC} 【精神】〈RC〉",
    "({社会}+{侵蝕率D})DX+{交渉} 【社会】〈交渉〉",
    "1D リザレクト",
  ].join("\n");
}

function normalizeDxRoiceEmotion(value, id) {
  const text = cleanText(value);
  const emotionId = cleanText(id);
  if (!text) return "";
  if (emotionId === "0") return "";
  if (text === "←自由選択") return "";
  if (text.includes("自由選択")) return "";
  return text;
}

function formatDxRoiceEmotionText(posText, negText, posChecked, negChecked) {
  const pos = cleanText(posText);
  const neg = cleanText(negText);
  if (!pos && !neg) return "";
  let posOut = pos;
  let negOut = neg;
  if (pos && posChecked) posOut = `◯${pos}`;
  if (neg && negChecked) negOut = `◯${neg}`;
  if (posOut && negOut) return `${posOut}/${negOut}`;
  return posOut || negOut;
}

function detectDxRoiceMainEmotionFromMemo(memoText, posText, negText) {
  const memo = cleanText(memoText);
  const pos = cleanText(posText);
  const neg = cleanText(negText);
  if (!memo) return "";
  const normalizedMemo = memo
    .replace(/[〇○]/g, "◯")
    .replace(/[：]/g, ":")
    .replace(/\s+/g, "");
  const posHit = pos ? isDxRoiceEmotionMainInMemo(normalizedMemo, pos) : false;
  const negHit = neg ? isDxRoiceEmotionMainInMemo(normalizedMemo, neg) : false;
  if (posHit && !negHit) return "pos";
  if (negHit && !posHit) return "neg";
  return "";
}

function isDxRoiceEmotionMainInMemo(normalizedMemo, emotion) {
  const e = escapeRegExpForDxRoice(cleanText(emotion));
  if (!e) return false;
  const patterns = [
    new RegExp(`表[:：]?${e}`),
    new RegExp(`${e}が表`),
    new RegExp(`${e}を表`),
    new RegExp(`${e}表`),
    new RegExp(`${e}が強い`),
    new RegExp(`${e}のほうが強い`),
    new RegExp(`${e}の方が強い`),
    new RegExp(`${e}寄り`),
    new RegExp(`◯${e}`),
  ];
  return patterns.some((re) => re.test(normalizedMemo));
}

function escapeRegExpForDxRoice(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDxRoiceEmotionChecked(sheetData, side, index) {
  const keys =
    side === "pos"
      ? ["roice_pos_input", "roice_pos_checked", "roice_pos_main", "roice_pos_omote"]
      : ["roice_neg_input", "roice_neg_checked", "roice_neg_main", "roice_neg_omote"];
  for (let i = 0; i < keys.length; i++) {
    if (isDxRoiceCheckValueAt(sheetData && sheetData[keys[i]], index)) return true;
  }
  return false;
}

function isDxRoiceCheckValueAt(value, index) {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return isTruthyCheckValue(value[index]);
  if (typeof value === "object") {
    return isTruthyCheckValue(value[index]) || isTruthyCheckValue(value[String(index)]);
  }
  const text = cleanText(value);
  if (!text) return false;
  if (isTruthyCheckValue(text)) return true;
  const tokens = text.split(/[,\s|/]+/).map((x) => x.trim()).filter(Boolean);
  return tokens.includes(String(index));
}

function isTruthyCheckValue(value) {
  const text = cleanText(value).toLowerCase();
  return text === "1" || text === "true" || text === "checked" || text === "on";
}

function createDxRoiceFromJson(sheetData) {
  const types = arrayOrEmpty(sheetData.roice_type);
  const names = arrayOrEmpty(sheetData.roice_name);
  const pos = arrayOrEmpty(sheetData.roice_pos);
  const neg = arrayOrEmpty(sheetData.roice_neg);
  const posIds = arrayOrEmpty(sheetData.roice_pos_id);
  const negIds = arrayOrEmpty(sheetData.roice_neg_id);
  const memos = arrayOrEmpty(sheetData.roice_memo);

  let roiceMemo = "😀 ロイス/😡 タイタス/💥 Dロイス/💕 Sロイス\n";
  let roiceCount = 0;
  let roiceMax = 7;

  names.forEach((nameRaw, index) => {
    const name = cleanText(nameRaw);
    if (!name) return;
    roiceCount++;

    let icon = "😀";
    const type = cleanText(types[index]);
    if (type === "1") {
      icon = "💥";
      roiceMax--;
      if(sheetData.draftYutorize)roiceCount--;
    } else if (type === "2") {
      icon = "💕";
    } else if (type === "3" && sheetData.draftYutorize) {
      icon = "😡";
      roiceCount--;
    }

    const posText = normalizeDxRoiceEmotion(pos[index], posIds[index]);
    const negText = normalizeDxRoiceEmotion(neg[index], negIds[index]);
    const memoText = cleanText(memos[index]);
    const memoMainSide = detectDxRoiceMainEmotionFromMemo(memoText, posText, negText);
    const posChecked =
      memoMainSide === "pos" ? true : memoMainSide === "neg" ? false : isDxRoiceEmotionChecked(sheetData, "pos", index);
    const negChecked =
      memoMainSide === "neg" ? true : memoMainSide === "pos" ? false : isDxRoiceEmotionChecked(sheetData, "neg", index);
    const emotionText = formatDxRoiceEmotionText(posText, negText, posChecked, negChecked);

    roiceMemo += `${index + 1}. ${icon}：${name}`;
    if (emotionText) roiceMemo += `　${emotionText}`;
    roiceMemo += "\n";
  });

  return { memo: roiceMemo.trim(), value: roiceCount, max: roiceMax };
}

function createDxMemoFromJson(sheetData, roiceData) {
  const lines = [];
  lines.push(`コードネーム：${cleanText(sheetData.pc_codename)}`);
  lines.push(`ワークス：${cleanText(sheetData.works_name)}　カヴァー：${cleanText(sheetData.cover_name)}`);
  const syndrome = [cleanText(sheetData.class1_name), cleanText(sheetData.class2_name), cleanText(sheetData.class3_name)]
    .filter(Boolean)
    .join("/");
  if (syndrome) lines.push(`シンドローム：${syndrome}`);
  const ageSex = [cleanText(sheetData.age), cleanText(sheetData.sex)].filter(Boolean).join(" / ");
  if (ageSex) lines.push(`年齢/性別：${ageSex}`);
  if (cleanText(sheetData.pc_making_memo)) {
    lines.push("");
    lines.push(cleanText(sheetData.pc_making_memo));
  }
  lines.push("");
  lines.push(roiceData.memo);
  return lines.join("\n");
}

async function getDataDX(source, url, img, opt, additionalPalette, comboPalette, comboStatuses = []) {
  if (source && typeof source === "object") {
    const sheetData = source;
    const roice = createDxRoiceFromJson(sheetData);
    const namedSkills = getDxNamedSkillsFromJson(sheetData);
    let commands = opt[1] ? createDxChapaleFromJson(sheetData, namedSkills) : "";
    if (opt[1] && comboPalette) commands += (commands ? "\n" : "") + comboPalette;
    if (additionalPalette) commands += (commands ? "\n" : "") + additionalPalette;

    const out = {
      kind: "character",
      data: {
        name: getDxName(sheetData),
        memo: opt[0] ? createDxMemoFromJson(sheetData, roice) : "",
        initiative: toInt(sheetData.NP7),
        externalUrl: url,
        status: [
          { label: "HP", value: toInt(sheetData.NP5), max: toInt(sheetData.NP5) },
          { label: "侵蝕率", value: toInt(sheetData.NP6), max: 100 },
          { label: "侵蝕率D", value: 0, max: 3 },
          { label: "ロイス", value: roice.value, max: roice.max },
          { label: "財産点", value: toInt(sheetData.money), max: toInt(sheetData.money) },
          ...comboStatuses,
        ],
        params: [
          { label: "肉体", value: toZeroString(sheetData.NP1) },
          { label: "感覚", value: toZeroString(sheetData.NP2) },
          { label: "精神", value: toZeroString(sheetData.NP3) },
          { label: "社会", value: toZeroString(sheetData.NP4) },
          ...getDxSkillParamsFromJson(sheetData, namedSkills),
        ],
        commands,
      },
    };
    if (img) out.data.iconUrl = img;
    return out;
  }

  const html = String(source || "");
  const data = {
    name: pickInputById(
      html,
      "pc_name",
      parseTitle(html).replace(/\s*-\s*キャラクター保管所/, ""),
    ),
    initiative: toInt(pickInputById(html, "NP7", "0")),
    hp: toInt(pickInputById(html, "NP5", "0")),
    erosion: toInt(pickInputById(html, "NP6", "0")),
    body: pickInputById(html, "NP1", "0"),
    sense: pickInputById(html, "NP2", "0"),
    mind: pickInputById(html, "NP3", "0"),
    social: pickInputById(html, "NP4", "0"),
  };

  const roice = createDxRoice(html);
  let commands = opt[1] ? createDxChapale() : "";
  if (opt[1] && comboPalette) commands += (commands ? "\n" : "") + comboPalette;
  if (additionalPalette) commands += (commands ? "\n" : "") + additionalPalette;

  const memo = opt[0]
    ? `コードネーム：${pickInputById(html, "pc_codename", "")}\nワークス：${pickInputByName(html, "works_name", "")}　カヴァー：${pickInputByName(html, "cover_name", "")}\n${roice.memo}`
    : "";

  const out = {
    kind: "character",
    data: {
      name: data.name,
      memo,
      initiative: data.initiative,
      externalUrl: url,
      status: [
        { label: "HP", value: data.hp, max: data.hp },
        { label: "侵蝕率", value: data.erosion, max: 100 },
        { label: "ロイス", value: roice.value, max: roice.max },
        { label: "財産点", value: toInt(pickInputById(html, "money", "0")), max: toInt(pickInputById(html, "money", "0")) },
        ...comboStatuses,
      ],
      params: [
        { label: "肉体", value: data.body },
        { label: "感覚", value: data.sense },
        { label: "精神", value: data.mind },
        { label: "社会", value: data.social },
      ],
      commands,
    },
  };
  if (img) out.data.iconUrl = img;
  return out;
}

function separateYutorizeSw25Palette(chatPalette) {
  const parameters = [];
  const paletteLines = [];
  const parameterPattern = /^\/\/(.+)=([0-9+\-/*]+)?$/;
  String(chatPalette || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .forEach((line) => {
      const matched = parameterPattern.exec(line);
      if (!matched) {
        paletteLines.push(line);
        return;
      }
      parameters.push({
        label: matched[1],
        value: matched[2] !== undefined ? matched[2] : "",
      });
    });
  return {
    palette: paletteLines.join("\n"),
    parameters,
  };
}

function getYutorizeSw25ExternalUrl(sheetUrl) {
  const u = new URL(buildYutorizeSw25Url(sheetUrl, ""));
  u.searchParams.set("f", "1");
  return u.toString();
}

function buildYutorizeSw25Memo(data, playerName) {
  const characterName = cleanText(data && data.characterName);
  const aka = cleanText(data && data.aka);
  const akaRuby = cleanText(data && data.akaRuby);
  const namePlate = cleanText(data && data.namePlate);
  let memo = "";
  if (characterName && aka) memo += `“${aka}”`;
  if (characterName && aka && akaRuby) memo += ` (${akaRuby})`;
  if (namePlate && characterName) memo += `${characterName}\n`;
  memo += `PL: ${playerName || "PL情報無し"}\n`;
  memo += `${cleanText(data && data.race) || "種族不明"}／${cleanText(data && data.gender) || "性別不明"}／${cleanText(data && data.age) || "年齢不明"}\n`;
  memo += `穢れ: ${cleanText(data && data.sin) || "0"}　信仰: ${cleanText(data && data.faith) || "―"}\n`;
  memo += `ランク: ${cleanText(data && data.rank) || "―"}\n\n`;
  if (cleanText(data && data.imageURL)) {
    memo += `立ち絵: ${cleanText(data && data.imageCopyright) || "権利情報なし"}`;
  }
  return memo;
}

function buildYutorizeSw25BaseCharacter(
  data,
  sheetUrl,
  paletteText,
  img,
  opt,
  additionalPalette,
  playerNameOverride,
) {
  const paletteData = separateYutorizeSw25Palette(paletteText);
  const status = [];
  const originalParams = [];
  arrayOrEmpty(data && data.unitStatus).forEach((unitData) => {
    Object.entries(unitData || {}).forEach(([label, rawValue]) => {
      const value = String(rawValue ?? "");
      if (/^[0-9/]+$/.test(value)) {
        const parts = value.split("/");
        const entry = { label, value: parts[0] };
        if (parts[1] !== undefined) entry.max = parts[1];
        status.push(entry);
      } else {
        originalParams.push({ label, value });
      }
    });
  });

  let paletteParams = paletteData.parameters.filter(
    (item) => !/^(威力|C値|防護)[0-9]$/.test(item.label),
  );
  paletteParams = paletteParams.filter(
    (item) => !/^最大[MH]P$/.test(item.label),
  );
  if (!toInt(data && data.lvCaster, 0)) {
    paletteParams = paletteParams.filter(
      (item) => !/^(魔力修正|行使修正)$/.test(item.label),
    );
    if (!toInt(data && data.lvBar, 0)) {
      paletteParams = paletteParams.filter(
        (item) => !/^(魔法C|魔法D修正)$/.test(item.label),
      );
    }
  }

  const playerName =
    cleanText(playerNameOverride) || cleanText(data && data.playerName);
  let commands = opt[1] ? paletteData.palette : "";
  if (commands && additionalPalette) commands += `\n${additionalPalette}`;
  else if (opt[1] && additionalPalette) commands = additionalPalette;

  const out = {
    kind: "character",
    data: {
      playerName,
      externalUrl: getYutorizeSw25ExternalUrl(sheetUrl),
      status,
      initiative: 0,
      params: originalParams.concat(paletteParams),
      faces: [],
      x: 0,
      y: 0,
      z: 0,
      angle: 0,
      width: 4,
      height: 4,
      active: true,
      secret: false,
      invisible: false,
      hideStatus: false,
      color: cleanText(data && data.nameColor).split(",")[0],
      roomId: null,
      commands,
      speaking: true,
      name:
        cleanText(data && data.namePlate) ||
        cleanText(data && data.characterName) ||
        cleanText(data && data.aka) ||
        "名称未設定",
      memo: opt[0] ? buildYutorizeSw25Memo(data, playerName) : "",
    },
  };
  if (img) out.data.iconUrl = img;
  return out;
}

const YUTORIZE_SW25_FELLOW_SLOTS = [
  { key: "1", roll: 7 },
  { key: "1-2", roll: 6 },
  { key: "3", roll: 8 },
  { key: "3-2", roll: 5 },
  { key: "5", roll: 9 },
  { key: "5-2", roll: 4 },
  { key: "6", roll: 10 },
  { key: "6-2", roll: 3 },
];

const YUTORIZE_SW25_FELLOW_GROUPS = [
  { dice: "1・2", keys: ["1", "1-2"] },
  { dice: "3・4", keys: ["3", "3-2"] },
  { dice: "5", keys: ["5", "5-2"] },
  { dice: "6", keys: ["6", "6-2"] },
];

function cleanYutorizeRichText(value) {
  return decodeHtml(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();
}

function getYutorizeSw25FellowEntries(data) {
  return YUTORIZE_SW25_FELLOW_SLOTS.map(({ key, roll }) => {
    const action = cleanYutorizeRichText(data && data[`fellow${key}Action`]);
    if (!action) return null;
    const words = cleanYutorizeRichText(data && data[`fellow${key}Words`]);
    const target = cleanYutorizeRichText(data && data[`fellow${key}Num`]);
    const note = cleanYutorizeRichText(data && data[`fellow${key}Note`]);
    const parts = [
      `【${roll}】${action}`,
      words,
      target ? `達成値：${target}` : "",
      note ? `効果：${note}` : "",
    ]
      .filter(Boolean)
      .flatMap((part) => String(part).split("\n"))
      .map((part) => part.trim())
      .filter(Boolean);
    return {
      key,
      roll,
      action,
      words,
      target,
      note,
      command: parts.join("\\n"),
    };
  }).filter(Boolean);
}

function sanitizeYutorizeSw25ChoiceItem(value) {
  return String(value || "")
    .replace(/,/g, "，")
    .replace(/\(/g, "（")
    .replace(/\)/g, "）");
}

function getYutorizeSw25FellowActionLabel(entry) {
  return String(entry && entry.action ? entry.action : "")
    .split(/\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join("／");
}

function buildYutorizeSw25FellowEffectCommands(entries) {
  const commands = [];
  const seen = new Set();
  const addCommand = (command) => {
    if (!command || seen.has(command)) return;
    commands.push(command);
    seen.add(command);
  };
  entries.forEach((entry) => {
    const note = String(entry && entry.note ? entry.note : "");
    const actionLabel = getYutorizeSw25FellowActionLabel(entry);
    const commandLabel = actionLabel ? `（${actionLabel}）` : "";
    let match;
    const hasRateEffect =
      /k\d+(?:\[[^\]\r\n]+\])?(?:(?:\+|-)(?:魔力点?|[0-9]+))*/i.test(
        note,
      ) || /威力\s*\d+/i.test(note);
    if (!hasRateEffect) {
      const fixedDamagePattern = /確定\s*(\d+)\s*ダメージ/g;
      while ((match = fixedDamagePattern.exec(note)) !== null) {
        addCommand(`C(${match[1]}) 確定ダメージ${commandLabel}`);
      }
    }

    const japaneseRatePattern =
      /威力\s*(\d+)(?:\s*C値\s*(\d+))?((?:\s*(?:\+|-)\s*(?:魔力点?|\d+))*)/gi;
    while ((match = japaneseRatePattern.exec(note)) !== null) {
      const rate = match[1];
      const critical = match[2] ? `[${match[2]}]` : "";
      const modifier = String(match[3] || "")
        .replace(/\s+/g, "")
        .replace(/魔力点?/g, "{魔力}");
      const after = note.slice(match.index + String(match[0] || "").length);
      const effectLabel = /^\s*[」』】]?\s*点?\s*回復/.test(after)
        ? "回復"
        : /^\s*[」』】]?\s*点?\s*物理ダメージ/.test(after)
          ? "物理ダメージ"
          : /^\s*[」』】]?\s*点?\s*魔法ダメージ/.test(after)
            ? "魔法ダメージ"
            : "ダメージ";
      addCommand(
        `k${rate}${critical}${modifier} ${effectLabel}${commandLabel}`,
      );
    }

    const fixedRecoveryPattern =
      /[「『【]?\s*(\d+(?:\s*(?:\+|-|\*|\/)\s*\d+)*)\s*[」』】]?\s*点\s*回復/g;
    while ((match = fixedRecoveryPattern.exec(note)) !== null) {
      const formula = String(match[1] || "").replace(/\s+/g, "");
      addCommand(`C(${formula}) 回復${commandLabel}`);
    }

    const temporaryHpPattern =
      /(?:体力|HP)[^「『【\d]{0,12}[「『【]?\s*(\d+(?:\s*(?:\+|-|\*|\/)\s*\d+)*)\s*[」』】]?\s*点\s*追加/gi;
    while ((match = temporaryHpPattern.exec(note)) !== null) {
      const formula = String(match[1] || "").replace(/\s+/g, "");
      addCommand(`C(${formula}) HP追加${commandLabel}`);
    }

    const ratePattern =
      /k\d+(?:\[[^\]\r\n]+\])?(?:(?:\+|-)(?:魔力点?|[0-9]+))*(?:[@＠]\d+)?/gi;
    while ((match = ratePattern.exec(note)) !== null) {
      const rawFormula = String(match[0] || "");
      if (!rawFormula) continue;
      const formula = rawFormula
        .replace(/魔力点?/g, "{魔力}")
        .replace(/＠/g, "@");
      const after = note.slice(match.index + rawFormula.length);
      const effectLabel = /^\s*(?:の)?\s*回復/.test(after)
        ? "回復"
        : "ダメージ";
      addCommand(`${formula} ${effectLabel}${commandLabel}`);
    }
  });
  return commands;
}

function buildYutorizeSw25FellowCommands(data) {
  const entries = getYutorizeSw25FellowEntries(data);
  if (!entries.length) return "";

  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const choiceItems = [];
  YUTORIZE_SW25_FELLOW_GROUPS.forEach((group) => {
    const candidates = group.keys
      .map((key) => byKey.get(key))
      .filter(Boolean);
    const actionChoice =
      candidates
        .map((entry) => getYutorizeSw25FellowActionLabel(entry))
        .filter(Boolean)
        .join("／") || "行動なし";
    const sanitizedChoice = sanitizeYutorizeSw25ChoiceItem(actionChoice);
    const outcomeCount = group.dice.split("・").length;
    for (let i = 0; i < outcomeCount; i += 1) {
      choiceItems.push(sanitizedChoice);
    }
  });
  const commands = [
    "### ■フェロー行動表",
    "1D6 フェロー行動表",
    `choice(${choiceItems.join(",")}) フェロー行動表`,
  ];

  const actionDeclarationCommands = [];
  YUTORIZE_SW25_FELLOW_GROUPS.forEach((group) => {
    const groupEntries = group.keys
      .map((key) => byKey.get(key))
      .filter(Boolean);
    if (!groupEntries.length) return;
    actionDeclarationCommands.push(
      `### ${group.dice.replace(/・/g, ",")}：`,
    );
    groupEntries.forEach((entry) => {
      const declaration = [
        entry.action,
        entry.words,
        entry.target ? `達成値：${entry.target}` : "",
        entry.note,
      ]
        .filter(Boolean)
        .flatMap((part) => String(part).split(/\r?\n/))
        .map((part) => part.trim())
        .filter(Boolean)
        .join("\\n");
      if (declaration) actionDeclarationCommands.push(declaration);
      actionDeclarationCommands.push(
        ...buildYutorizeSw25FellowEffectCommands([entry]),
      );
    });
  });
  if (actionDeclarationCommands.length) {
    commands.push(
      "",
      "### ■フェロー行動宣言",
      ...actionDeclarationCommands,
    );
  }
  return commands.join("\n");
}

function getYutorizeSw25MagicPower(data) {
  return Object.entries(data || {}).reduce((max, [key, value]) => {
    if (
      !/^magicPower[A-Z]/.test(key) ||
      /^magicPower(?:Add|Own|Equip|Enhance)/.test(key)
    ) {
      return max;
    }
    return Math.max(max, toInt(value, 0));
  }, 0);
}

function getDataYutorizeSw25Fellow(data, baseCharacter, opt) {
  const magicPower = getYutorizeSw25MagicPower(data);
  const fellowCommands = opt[1]
    ? buildYutorizeSw25FellowCommands(data)
    : "";
  if (!fellowCommands) return null;
  const out = JSON.parse(JSON.stringify(baseCharacter));
  if (
    magicPower > 0 &&
    !out.data.params.some((item) => item && item.label === "魔力")
  ) {
    out.data.params.push({ label: "魔力", value: String(magicPower) });
  }
  out.data.commands = fellowCommands;
  return out;
}

function getDataSW25(html, url, img) {
  // SW2.5 変換エントリポイント
  // 1) シート値を抽出
  // 2) params/memo を生成
  // 3) [`createSw25Commands()`](api/koma-maker.js:1) でチャットパレット生成
  const pick = (regexList, defVal = "") => {
    for (const r of regexList) {
      const m = html.match(r);
      if (m && m[1] !== undefined) return decodeHtml(m[1]);
    }
    return defVal;
  };
  const pickNum = (regexList, defVal = 0) => toInt(pick(regexList, ""), defVal);

  const name =
    getNameBySystem(html, "SW25") ||
    pick([/name="pc_name"[^>]*value="([^"]*)"/i], "PC");
  const shuzoku = pick([/name="shuzoku_name"[^>]*value="([^"]*)"/i], "");
  const sex = pick([/name="sex"[^>]*value="([^"]*)"/i], "");
  const age = pick([/name="age"[^>]*value="([^"]*)"/i], "");
  const hp = pickNum([/name="HP"[^>]*value="([^"]*)"/i], 0);
  const mp = pickNum([/name="MP"[^>]*value="([^"]*)"/i], 0);
  const def = pickNum([/name="bougo"[^>]*value="([^"]*)"/i], 0);
  const lifeResist = pickNum([/name="life_resist"[^>]*value="([^"]*)"/i], 0);
  const mentalResist = pickNum(
    [/name="mental_resist"[^>]*value="([^"]*)"/i],
    0,
  );
  const evasion = pickNum([/name="kaihi"[^>]*value="([^"]*)"/i], 0);
  const move = pickNum([/name="ido"[^>]*value="([^"]*)"/i], 0);
  // SW2.5 は先制力ではなく移動力(id=ido)を initiative に採用する
  const initiative = move;

  const dexB = pickNum([/name="NB1"[^>]*value="([^"]*)"/i], 0);
  const agiB = pickNum([/name="NB2"[^>]*value="([^"]*)"/i], 0);
  const strB = pickNum([/name="NB3"[^>]*value="([^"]*)"/i], 0);
  const vitB = pickNum([/name="NB4"[^>]*value="([^"]*)"/i], 0);
  const intB = pickNum([/name="NB5"[^>]*value="([^"]*)"/i], 0);
  const mndB = pickNum([/name="NB6"[^>]*value="([^"]*)"/i], 0);

  const nWaza = pickNum([/name="N_waza"[^>]*value="([^"]*)"/i], 0);
  const nKarada = pickNum([/name="N_karada"[^>]*value="([^"]*)"/i], 0);
  const nKokoro = pickNum([/name="N_kokoro"[^>]*value="([^"]*)"/i], 0);
  const vNc1 = pickNum([/name="V_NC1"[^>]*value="([^"]*)"/i], 0);
  const vNc2 = pickNum([/name="V_NC2"[^>]*value="([^"]*)"/i], 0);
  const vNc3 = pickNum([/name="V_NC3"[^>]*value="([^"]*)"/i], 0);
  const vNc4 = pickNum([/name="V_NC4"[^>]*value="([^"]*)"/i], 0);
  const vNc5 = pickNum([/name="V_NC5"[^>]*value="([^"]*)"/i], 0);
  const vNc6 = pickNum([/name="V_NC6"[^>]*value="([^"]*)"/i], 0);
  const ns1 = pickNum([/name="NS1"[^>]*value="([^"]*)"/i], 0);
  const ns2 = pickNum([/name="NS2"[^>]*value="([^"]*)"/i], 0);
  const ns3 = pickNum([/name="NS3"[^>]*value="([^"]*)"/i], 0);
  const ns4 = pickNum([/name="NS4"[^>]*value="([^"]*)"/i], 0);
  const ns5 = pickNum([/name="NS5"[^>]*value="([^"]*)"/i], 0);
  const ns6 = pickNum([/name="NS6"[^>]*value="([^"]*)"/i], 0);
  const nm1 = pickNum([/name="NM1"[^>]*value="([^"]*)"/i], 0);
  const nm2 = pickNum([/name="NM2"[^>]*value="([^"]*)"/i], 0);
  const nm3 = pickNum([/name="NM3"[^>]*value="([^"]*)"/i], 0);
  const nm4 = pickNum([/name="NM4"[^>]*value="([^"]*)"/i], 0);
  const nm5 = pickNum([/name="NM5"[^>]*value="([^"]*)"/i], 0);
  const nm6 = pickNum([/name="NM6"[^>]*value="([^"]*)"/i], 0);

  const dex = nWaza + vNc1 + ns1 + nm1;
  const agi = nWaza + vNc2 + ns2 + nm2;
  const str = nKarada + vNc3 + ns3 + nm3;
  const vit = nKarada + vNc4 + ns4 + nm4;
  const int = nKokoro + vNc5 + ns5 + nm5;
  const mnd = nKokoro + vNc6 + ns6 + nm6;

  const skills = {};
  SW25_SKILL_MASTER.forEach(({ id, name }) => {
    const lv = pickNum([
      new RegExp(`name="V_GLv${id}"[^>]*value="([^"]*)"`, "i"),
      new RegExp(`name="GLv${id}"[^>]*value="([^"]*)"`, "i"),
    ]);
    if (lv > 0) skills[name] = lv;
  });
  const advLv = Object.keys(skills).reduce(
    (max, k) => Math.max(max, Number(skills[k]) || 0),
    0,
  );

  const selectedFeats = [];
  const featRe = /name="ST_name\[\]"[^>]*value="([^"]*)"/gi;
  let fm;
  while ((fm = featRe.exec(html)) !== null) {
    const feat = decodeHtml(fm[1]).trim();
    if (feat) selectedFeats.push(feat);
  }
  const autoFeats = getSw25AutoFeats(skills);

  const money = pickNum([/name="money"[^>]*value="([^"]*)"/i], 0);
  const itemNames = pickAllByName(html, "item_name[]").map((s) => s.trim());
  const itemNums = pickAllByName(html, "item_num[]").map((s) => toInt(s, 0));
  const itemMemos = pickAllByName(html, "item_memo[]").map((s) => s.trim());
  const items = [];
  for (let i = 0; i < itemNames.length; i++) {
    if (!itemNames[i]) continue;
    items.push({
      name: itemNames[i],
      num: itemNums[i] || 1,
      memo: itemMemos[i] || "",
    });
  }

  const skillEntries = [];
  SW25_SKILL_ORDER.forEach((n) => {
    if (skills[n]) skillEntries.push(`${n}：${skills[n]}`);
  });
  Object.keys(skills).forEach((n) => {
    if (!SW25_SKILL_ORDER.includes(n)) skillEntries.push(`${n}：${skills[n]}`);
  });

  // 旧実装で散らばっていた各種補正値・配列をまとめて渡す
  const commands = createSw25Commands({
    skills,
    skillEntries,
    dex,
    agi,
    str,
    vit,
    int,
    mnd,
    dexB,
    agiB,
    strB,
    vitB,
    intB,
    mndB,
    advLv,
    lifeResist,
    mentalResist,
    evasion,
    move,
    senseiMod: pickInputByName(html, "sensei_mod", "0"),
    mamonoChishikiMod: pickInputByName(html, "mamono_chishiki_mod", "0"),
    ejukaHitExtend: pickInputByName(html, "ejuka_hit_extend", "0"),
    armsHitTokugi: pickInputByName(html, "arms_hit_tokugi", "0"),
    armsMaryokuSum: pickInputByName(html, "arms_maryoku_sum", "0"),
    mmTokugi: pickInputByName(html, "MM_Tokugi", "0"),
    mm5: pickInputByName(html, "MM5", "0"),
    mm6: pickInputByName(html, "MM6", "0"),
    mm7: pickInputByName(html, "MM7", "0"),
    mm8: pickInputByName(html, "MM8", "0"),
    mm9: pickInputByName(html, "MM9", "0"),
    mm17: pickInputByName(html, "MM17", "0"),
    mm24: pickInputByName(html, "MM24", "0"),
    mm27: pickInputByName(html, "MM27", "0"),
    armsName: pickAllByName(html, "arms_name[]"),
    armsHit: pickAllByName(html, "arms_hit[]"),
    armsDamage: pickAllByName(html, "arms_damage[]"),
    armsCritical: pickAllByName(html, "arms_critical[]"),
    armsIryoku: pickAllByName(html, "arms_iryoku[]"),
    armsCate: pickAllByName(html, "arms_cate[]"),
    esNames: pickAllByName(html, "ES_name[]"),
    jkNames: pickAllByName(html, "JK_name[]"),
    kgNames: pickAllByName(html, "KG_name[]"),
    hjNames: pickAllByName(html, "HJ_name[]"),
    hoNames: pickAllByName(html, "HO_name[]"),
    selectedFeats,
    itemNames,
  });

  const memoParts = [];
  memoParts.push("PL：○○");
  memoParts.push(`種族：${shuzoku}　性別：${sex}　年齢：${age}`);
  memoParts.push("＝＝＝＝＝技能＝＝＝＝＝");
  memoParts.push((skillEntries.join(" ") || "") + " ");
  memoParts.push("＝＝＝＝＝選択習得の戦闘特技＝＝＝＝＝");
  memoParts.push((selectedFeats.join(" ") || "") + " ");
  memoParts.push("＝＝＝＝＝自動習得の戦闘特技＝＝＝＝＝");
  memoParts.push((autoFeats.join(" ") || "") + " ");
  memoParts.push("＝＝＝＝＝所持品＝＝＝＝＝");
  memoParts.push(`所持金:${money}G`);
  items.forEach((it) => {
    const line = `${it.name} ${it.num}個${it.memo ? ` ${it.memo}` : ""}`;
    memoParts.push(line.trim());
  });

  const params = [
    { label: "器用B", value: String(dexB) },
    { label: "敏捷B", value: String(agiB) },
    { label: "筋力B", value: String(strB) },
    { label: "生命B", value: String(vitB) },
    { label: "知力B", value: String(intB) },
    { label: "精神B", value: String(mndB) },
    { label: "冒険者レベル", value: String(advLv) },
    { label: "生命抵抗", value: String(lifeResist) },
    { label: "精神抵抗", value: String(mentalResist) },
    ...SW25_SKILL_ORDER.map((name2) => ({
      label: name2,
      value: String(skills[name2] || 0),
    })),
    { label: "回避", value: String(evasion) },
    { label: "移動力", value: String(move) },
  ].filter((p) => p.label === "回避" || p.value !== "0");

  const out = {
    kind: "character",
    data: {
      name,
      memo: `${memoParts.join("\n")}\n`,
      initiative,
      externalUrl: url,
      status: [
        { label: "HP", value: String(hp), max: String(hp) },
        { label: "MP", value: String(mp), max: String(mp) },
        { label: "防護点", value: String(def), max: String(def) },
      ],
      params,
      commands,
    },
  };
  if (img) out.data.iconUrl = img;
  return out;
}

function convertTim(x) {
  switch (String(x)) {
    case "0":
      return "オート";
    case "1":
      return "アクション";
    case "2":
      return "ジャッジ";
    case "3":
      return "ダメージ";
    case "4":
      return "ラピッド";
    default:
      return "";
  }
}

function readNechronicaHtml(html) {
  const names = pickAllFieldsByName(html, "Power_name[]");
  const timings = pickAllFieldsByName(html, "V_Power_timing[]");
  const costs = pickAllFieldsByName(html, "Power_cost[]");
  const ranges = pickAllFieldsByName(html, "Power_range[]");
  const memos = pickAllFieldsByName(html, "Power_memo[]");
  const positionCandidates = [
    pickAllFieldsByName(html, "Power_position[]"),
    pickAllFieldsByName(html, "V_Power_position[]"),
    pickAllFieldsByName(html, "Power_bui[]"),
    pickAllFieldsByName(html, "Power_part[]"),
    pickAllFieldsByName(html, "V_Power_hantei[]"),
  ];
  const positions = positionCandidates
    .map((arr) => {
      const len = Array.isArray(arr) ? arr.length : 0;
      const partScore = (arr || []).filter((v) =>
        /^(4|5|6|7)$/.test(String(v)),
      ).length;
      const rangeScore = (arr || []).filter((v) =>
        /^(1|2|3|4|5|6|7)$/.test(String(v)),
      ).length;
      return { arr: arr || [], len, partScore, rangeScore };
    })
    .sort((a, b) => {
      if (b.partScore !== a.partScore) return b.partScore - a.partScore;
      if (b.rangeScore !== a.rangeScore) return b.rangeScore - a.rangeScore;
      return Math.abs(b.len - names.length) - Math.abs(a.len - names.length);
    })[0].arr;

  const mirenNames = pickAllByName(html, "roice_name[]");
  const mirenPos = pickAllByName(html, "roice_pos[]");
  const mirenDmg = pickAllByName(html, "roice_damage[]");
  return {
    name: getNameBySystem(html, "Nechronica"),
    initiative: pickInputByName(html, "Act_Total", pickInputById(html, "Act_Total", "0")),
    carma: pickInputById(html, "pc_carma", ""), age: pickInputById(html, "age", ""),
    position: pickInputByName(html, "Position_Name", ""), main: pickInputByName(html, "MCLS_Name", ""),
    sub: pickInputByName(html, "SCLS_Name", ""), initial: pickInputByName(html, "sex", ""),
    memories: pickAllByName(html, "kakera_name[]"),
    maneuvers: names.map((name,i)=>({name,body:String(positions[i]||""),timing:convertTim(timings[i]),cost:costs[i]||"",range:ranges[i]||"",effect:memos[i]||""})),
    miren: mirenNames.map((name,i)=>({name,kind:mirenPos[i]||"",madness:mirenDmg[i]||""})),
  };
}

function getDataNC(html, url, img, opt, additionalPalette, draft = null) {
  const snapshot = draft || readNechronicaHtml(html);
  const cfg = snapshot.options || {};
  const reflectDamage = cfg.damaged === true;
  const headers = ["【マニューバ名】 《タイミング / コスト / 射程》","👧頭","💪腕","🧍胴","🦵脚"];
  const bui = headers.map(x=>[x]);
  const paletteParts = headers.map(x=>[x]);
  const bodies = ["頭","腕","胴","脚"];
  const status = bodies.map(label=>({label,value:0,max:0}));
  for (const row of snapshot.maneuvers) {
    if (!row.name || row.name.includes("Power_id")) continue;
    const pos = String(row.body || "");
    const group = (["1","2","3"].includes(pos) || (draft && pos==="0")) ? 0 : ["4","5","6","7"].includes(pos) ? Number(pos)-3 : -1;
    if(group<0) continue;
    const lost = reflectDamage && row.damaged === true;
    const normalizedRange = String(row.range || "").replace(/~/g,"～");
    const normalizedMemo = cfg.effects === false ? "" : String(row.effect || "").replace(/[\r\n]+/g,"\\n").trim();
    const name = String(row.name).replace(/[\r\n]+/g," ");
    const txt = `【${name}】《${row.timing || ""}/${row.cost || ""}/${normalizedRange}》${normalizedMemo ? `\\n${normalizedMemo}` : ""}`;
    const icon = lost ? "❌" : group===0 ? (reflectDamage && row.used ? "✅" : "🟩") : "⭕";
    bui[group].push(icon+txt);
    if(!lost) paletteParts[group].push((group===0?"🟩":"")+txt);
    if(group>0){status[group-1].max++; if(!lost)status[group-1].value++;}
  }
  const buiList = "未使用：🟩、使用：✅、無事：⭕、損傷：❌\n"+bui.map(lines=>lines.join("\n")).join("\n");
  const commandPalette = paletteParts.map(lines=>lines.join("\n")).join("\n").replace(/⭕/g,"");
  const used = new Set(bodies);
  for(const row of snapshot.miren){
    if(!row.name || String(row.kind).includes("roice_id"))continue;
    const base = `${row.name}(${row.kind || ""})`;
    let label=base,i=2;
    if(draft){while(used.has(label))label=base+" "+i++;used.add(label);}
    status.push({label,value:draft?Math.max(0,Math.min(4,toInt(row.madness,0))):toInt(row.madness,0),max:4});
  }
  const initiative = toInt(snapshot.initiative,0);
  const hanyou =
    "\n◆汎用\nnm 未練表\nnmn 中立者への未練表\nnme 敵への未練表\nNC+1 対話判定：\nNC 対話判定：\nNC-1 対話判定：\nNC+2 狂気判定\nNC+1 狂気判定\nNC 狂気判定\nNC-1 狂気判定\nNC-2 狂気判定\nNC+2 行動判定\nNC+1 行動判定\nNC 行動判定\nNC-1 行動判定\nNC-2 行動判定\nNA+2 攻撃判定\nNA+1 攻撃判定\nNA 攻撃判定\nNA-1 攻撃判定\nNA-2 攻撃判定\n◆行動値操作\n:initiative-1\n:initiative-2\n:initiative-3";

  let memo = "";
  if (opt[0]) {
    memo = `${buiList}\n\n基礎データ:\n暗示：${snapshot.carma}　享年：${snapshot.age}\nポジション：${snapshot.position}\nクラス：${snapshot.main}/${snapshot.sub}\n初期配置：${snapshot.initial}`;
    if(cfg.memories !== false) memo += `\n[記憶のカケラ]\n${snapshot.memories.join("、")}`;
    if(cfg.notes === true && snapshot.notes) memo += "\n\n"+snapshot.notes;
  }
  let commands = opt[1] ? `${commandPalette}${hanyou}\n:initiative=${initiative}` : "";
  if (additionalPalette) commands += `\n${additionalPalette}`;
  const out = {
    kind: "character",
    data: {
      name: snapshot.name || "名称未設定",
      memo,
      initiative,
      externalUrl: url,
      status,
      commands,
    },
  };
  if (img) out.data.iconUrl = img;
  if(draft && /^#[\da-f]{6}$/i.test(cfg.color || ""))out.data.color=cfg.color;
  return out;
}

const SATASUPE_HOBBY_NAMES = [
  ["イベント", "アブノーマル", "カワイイ", "トンデモ", "マニア", "ヲタク"],
  ["音楽", "好きなタグ", "トレンド", "読書", "パフォーマンス", "美術"],
  ["アラサガシ", "おせっかい", "好きなタグ", "家事", "ガリ勉", "健康"],
  ["アウトドア", "工作", "スポーツ", "同一のタグ", "ハイソ", "旅行"],
  ["育成", "サビシガリヤ", "ヒマツブシ", "宗教", "同一のタグ", "ワビサビ"],
  ["アダルト", "飲食", "ギャンブル", "ゴシップ", "ファッション", "ハプニング"],
];

function chapareSata(satasupeData) {
  const base = (satasupeData && satasupeData.base) || {};
  const power = base.power || {};
  const weapons = Array.isArray(satasupeData && satasupeData.weapons)
    ? satasupeData.weapons
    : [];
  const karma = Array.isArray(satasupeData && satasupeData.karma)
    ? satasupeData.karma
    : [];
  const fmtKarmaName = (name) => {
    const s = String(name || "").trim();
    if (!s) return "";
    const core = s.replace(/^【+|】+$/g, "");
    return `【${core}】`;
  };

  const lines = [];
  lines.push("＠基本");
  lines.push("SR({性業値}) 性業値判定");
  lines.push("({犯罪})R>=X[,1,13] 犯罪判定");
  lines.push("({生活})R>=X[,1,13] 生活判定");
  lines.push("({恋愛})R>=X[,1,13] 恋愛判定");
  lines.push("({教養})R>=X[,1,13] 教養判定");
  lines.push("({戦闘})R>=X[,1,13] 戦闘判定");
  lines.push("({肉体})R>=X[,1,13] 肉体判定");
  lines.push("({精神})R>=X[,1,13] 精神判定");

  lines.push("＠汎用");
  lines.push("({肉体})R>=X[,1,13] セーブ判定");
  lines.push("({肉体})R>=X[1,2,13] 跳ぶ");
  lines.push("({教養})R>=X[4,1,13] リンク判定");
  lines.push("CultureIET イベント表");
  lines.push("CultureIHT ハプニング表");
  lines.push("({肉体})R>=7[1,1,13] BT(酒)");

  lines.push("＠武器");
  const noWeaponDamage = toInt(String(power.destroy ?? "").normalize("NFKC"), 0) - 1;
  lines.push(
    `({攻撃力})R>=6[,1,13] 武器なし 破壊力:${noWeaponDamage} ※成功度加算不可`,
  );
  weapons.forEach((w) => {
    const name = String((w && w.name) || "").trim();
    if (!name) return;
    const aim = String((w && w.aim) || "").trim();
    const damage = String((w && w.damage) || "").trim();
    if (aim)
      lines.push(`({攻撃力})R>=${aim}[,1,13] ${name}　破壊力:${damage || "?"}`);
    else lines.push(`${name}　破壊力:${damage || "?"}`);
  });
  lines.push("({攻撃力})R>=X[,1,13] 攻撃力判定");

  lines.push("＠判定");
  lines.push("");

  lines.push("＠異能/代償");
  karma.forEach((k) => {
    const t = (k && k.talent) || {};
    const p = (k && k.price) || {};
    if (t.name) {
      const effectStr = t.effect
        ? `\\n${String(t.effect).replace(/\r?\n/g, "\\n")}`
        : "";
      lines.push(
        `${fmtKarmaName(t.name)}${t.use || "常駐"}・${t.target || "自分"}・${t.judge || "なし"}${effectStr}`,
      );
    }
    if (p.name) {
      const effectStr = p.effect
        ? `\\n${String(p.effect).replace(/\r?\n/g, "\\n")}`
        : "";
      lines.push(
        `${fmtKarmaName(p.name)}${p.use || "常駐"}・${p.target || "自分"}・${p.judge || "なし"}${effectStr}`,
      );
    }
  });

  lines.push("");
  lines.push("各種表");
  lines.push("TAGT 情報タグ決定表");
  lines.push("FumbleT 命中判定ファンブル表");
  lines.push("FatalT 14番表");
  lines.push("FatalT 致命傷表");
  lines.push("FatalVT 乗物致命傷表");
  lines.push("RomanceFT ロマンスファンブル表");
  lines.push("AccidentT ケチャップアクシデント表");
  lines.push("GeneralAT 汎用アクシデント表");
  lines.push("AfterT その後表");
  lines.push("KusaiMT 臭い飯表");
  lines.push("EnterT 登場表");
  lines.push("BudTT バッドトリップ表");
  lines.push("GetgT ガラクタ表");
  lines.push("GetzT 実用品表");
  lines.push("GetnT 値打ち物表");
  lines.push("GetkT 奇天烈表");
  lines.push("CrimeIET 犯罪イベント表");
  lines.push("LifeIET 生活イベント表");
  lines.push("LoveIET 恋愛イベント表");
  lines.push("CultureIET 教養イベント表");
  lines.push("CombatIET 戦闘イベント表");
  lines.push("CrimeIHT 犯罪ハプニング表");
  lines.push("LifeIHT 生活ハプニング表");
  lines.push("LoveIHT 恋愛ハプニング表");
  lines.push("CultureIHT 教養ハプニング表");
  lines.push("CombatIHT 戦闘ハプニング表");
  lines.push("MinamiRET ミナミ遭遇表");
  lines.push("ChinatownRET 中華街遭遇表");
  lines.push("WarshipLandRET 軍艦島遭遇表");
  lines.push("CivicCenterRET 官庁街遭遇表");
  lines.push("DowntownRET 十三遭遇表");
  lines.push("ShaokinRET 沙京遭遇表");
  lines.push("LoveLoveRET らぶらぶ遭遇表");
  lines.push("AjitoRET アジト遭遇表");
  lines.push("JigokuSpaRET 地獄湯遭遇表");
  lines.push("JailHouseRET JAIL HOUSE遭遇表");
  lines.push("TreatmentIT 治療イベント表");
  lines.push("CollegeIT 大学イベント表");

  return lines.join("\n");
}

function buildSatasupeMemo(satasupeData, plName = "") {
  const base = (satasupeData && satasupeData.base) || {};
  const abl = base.abl || {};
  const gift = base.gift || {};
  const power = base.power || {};
  const karmaList = Array.isArray(satasupeData && satasupeData.karma)
    ? satasupeData.karma
    : [];
  const learned = Array.isArray(satasupeData && satasupeData.learned)
    ? satasupeData.learned
    : [];
  const outfits = Array.isArray(satasupeData && satasupeData.outfits)
    ? satasupeData.outfits
    : [];
  const weapons = Array.isArray(satasupeData && satasupeData.weapons)
    ? satasupeData.weapons
    : [];
  const vehicles = Array.isArray(satasupeData && satasupeData.vehicles)
    ? satasupeData.vehicles
    : [];

  const p = (v) => (v === null || v === undefined || v === "" ? "" : String(v));
  const v = (obj, key) =>
    obj && obj[key] && obj[key].value !== undefined
      ? String(obj[key].value)
      : "";

  const hobbyNames = Array.isArray(satasupeData?.hobbyLabels)
    ? satasupeData.hobbyLabels
    : learned
    .map((x) => String((x && x.id) || ""))
    .filter((id) => /^hobby\.\d+_\d+$/.test(id))
    .map((id) => {
      const m = id.match(/^hobby\.(\d+)_(\d+)$/);
      if (!m) return "";
      const r = Math.max(1, Number(m[1])) - 1;
      const c = Math.max(1, Number(m[2])) - 1;
      return (SATASUPE_HOBBY_NAMES[r] && SATASUPE_HOBBY_NAMES[r][c]) || "";
    })
    .filter(Boolean);

  const wrapKarmaName = (name) => {
    const s = p(name).trim();
    if (!s) return "";
    if (/^【.*】$/.test(s)) return s;
    return `【${s.replace(/^【|】$/g, "")}】`;
  };
  const talentNames = karmaList
    .map((k) => wrapKarmaName(k && k.talent && k.talent.name))
    .filter(Boolean);
  const priceNames = karmaList
    .map((k) => wrapKarmaName(k && k.price && k.price.name))
    .filter(Boolean);

  const itemLines = [];
  const ajitoItemLines = [];
  const norimonoItemLines = [];
  const pushItem = (name, opts = {}) => {
    const nm = p(name).trim();
    if (!nm) return;
    if (["武器なし", "乗り物なし", "乗物なし"].includes(nm)) return;
    const place = p(opts.place).trim();
    const isAjito = place.includes("アジト");
    const isNorimono = place.includes("乗物");

    let line = nm;
    if (place && !isAjito && !isNorimono) line += `（${place}に）`;
    if (isAjito) ajitoItemLines.push(line);
    else if (isNorimono) norimonoItemLines.push(line);
    else itemLines.push(line);
  };
  outfits.forEach((o) =>
    pushItem(o && o.name, {
      num: o && o.num,
      use: o && o.use,
      notes: o && o.notes,
      place: o && o.place,
    }),
  );
  weapons.forEach((w) => {
    pushItem(w && w.name, {
      num: w && w.num,
      use: w && w.use,
      notes: w && w.notes,
      place: w && w.place,
    });
  });
  vehicles.forEach((w) => {
    pushItem(w && w.name, {
      num: w && w.num,
      use: w && w.use,
      notes: w && w.notes,
      place: w && w.place,
    });
  });

  const lines = [];
  lines.push("───");
  lines.push(`【PL名】${plName || "○○"}`);
  lines.push(`【PC名】${p(base.name)}`);
  if (p(base.age) || p(base.sex)) {
    lines.push(`年齢：${p(base.age)}　性別：${p(base.sex)}`);
  }
  if (p(base.favorites)) lines.push(`好み：${p(base.favorites)}`);
  lines.push(
    `【犯罪】${v(abl, "crime")}【生活】${v(abl, "life")}【恋愛】${v(abl, "love")}【教養】${v(abl, "culture")}【戦闘】${v(abl, "combat")}`,
  );
  lines.push(`【肉体】${v(gift, "body")}【精神】${v(gift, "mind")}`);
  lines.push(`【性業値】${p(base.emotion)}`);
  lines.push(
    `【反応力】${p(power.initiative)}【攻撃力】${p(power.attack)}【破壊力】${p(power.destroy)}`,
  );

  lines.push("");
  lines.push(`趣味：${hobbyNames.join("、")}`);
  lines.push(`異能：${talentNames.join("")}`);
  lines.push(`代償：${priceNames.join("")}`);

  const carryLimit = toInt(v(abl, "crime"), 0) + toInt(v(gift, "body"), 0);
  const ajitoLimit = 10;
  const norimonoLimit = vehicles.reduce(
    (max, veh) => Math.max(max, toInt(veh && veh.burden, 0)),
    0,
  );

  if (base.memo) {
    lines.push("");
    lines.push(String(base.memo));
  }

  lines.push("───");

  return lines.join("\n");
}

function getDataSata(
  html,
  url,
  img,
  opt,
  additionalPalette,
  satasupeData = null,
  plName = "",
) {
  let commands = opt[1] ? chapareSata(satasupeData) : "";
  if (additionalPalette) commands += (commands ? "\n" : "") + additionalPalette;
  const base = (satasupeData && satasupeData.base) || {};
  const cond = (satasupeData && satasupeData.cond) || {};
  const abl = base.abl || {};
  const readAbl = (key, fallbackId) => {
    const fromJson =
      abl && abl[key] && abl[key].value !== undefined
        ? String(abl[key].value)
        : "";
    return fromJson || pickInputById(html, fallbackId, "");
  };
  const satasupeName =
    String(base.name || "") ||
    pickInputById(html, "base.name", "") ||
    (html ? getNameBySystem(html, "Satasupe") : "");

  const sataInt = (v) => toInt(String(v ?? "").normalize("NFKC"), 0);
  const lifeMax = Math.max(0, sataInt(readAbl("life", "base.abl.life.value")));
  const bodyDamage = sataInt(cond && cond.body && cond.body.value);
  const mentalDamage = sataInt(cond && cond.mental && cond.mental.value);
  const walletDamage = sataInt(cond && cond.wallet && cond.wallet.value);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const bodyNow = clamp(10 - bodyDamage, 0, 10);
  const mentalNow = clamp(10 - mentalDamage, 0, 10);
  const walletNow = clamp(lifeMax - walletDamage, 0, lifeMax);

  const out = {
    kind: "character",
    data: {
      name: satasupeName,
      memo: opt[0] ? buildSatasupeMemo(satasupeData, plName) : "",
      initiative: sataInt(
        (base.power && base.power.initiative) ||
          pickInputById(html, "base.power.initiative", "0"),
      ),
      externalUrl: url,
      status: [
        {
          label: "肉体点",
          value: bodyNow,
          max: 10,
        },
        {
          label: "精神点",
          value: mentalNow,
          max: 10,
        },
        {
          label: "サイフ",
          value: walletNow,
          max: lifeMax,
        },
        {
          label: "性業値",
          value: sataInt(
            base.emotion || pickInputById(html, "base.emotion", "0"),
          ),
          max: 13,
        },
      ],
      params: [
        {
          label: "犯罪",
          value: readAbl("crime", "base.abl.crime.value"),
        },
        {
          label: "生活",
          value: readAbl("life", "base.abl.life.value"),
        },
        {
          label: "恋愛",
          value: readAbl("love", "base.abl.love.value"),
        },
        {
          label: "教養",
          value: readAbl("culture", "base.abl.culture.value"),
        },
        {
          label: "戦闘",
          value: readAbl("combat", "base.abl.combat.value"),
        },
        {
          label: "肉体",
          value:
            String(
              (base.gift && base.gift.body && base.gift.body.value) || "",
            ) || pickInputById(html, "base.gift.body.value", ""),
        },
        {
          label: "精神",
          value:
            String(
              (base.gift && base.gift.mind && base.gift.mind.value) || "",
            ) || pickInputById(html, "base.gift.mind.value", ""),
        },
        {
          label: "反応力",
          value:
            String((base.power && base.power.initiative) || "") ||
            pickInputById(html, "base.power.initiative", ""),
        },
        {
          label: "攻撃力",
          value:
            String((base.power && base.power.attack) || "") ||
            pickInputById(html, "base.power.attack", ""),
        },
        {
          label: "破壊力",
          value:
            String((base.power && base.power.destroy) || "") ||
            pickInputById(html, "base.power.destroy", ""),
        },
      ],
      commands,
    },
  };
  if (img) out.data.iconUrl = img;
  return out;
}

function getStellarFlowerLabel(stellarData) {
  const base = (stellarData && stellarData.base) || {};
  const flower = base.personalflower || {};
  return [
    cleanText(flower.color) ? `${cleanText(flower.color)}色` : "",
    cleanText(flower.essence),
  ]
    .filter(Boolean)
    .join("の");
}

function buildStellarMemo(stellarData) {
  const base = (stellarData && stellarData.base) || {};
  const character = base.character || {};
  const hopeDespair = base.hopedespair || {};
  const knight = base.knight || {};
  const lines = [];

  lines.push(`PL：${cleanText(base.player) || "○○"}`);

  const knightLabel = [cleanText(hopeDespair.choice), cleanText(knight.type)]
    .filter(Boolean)
    .join("の");
  if (knightLabel) lines.push(knightLabel);
  if (cleanText(hopeDespair.detail)) {
    lines.push(`希望表：${cleanText(hopeDespair.detail)}`);
  }
  if (cleanText(base.yourstory)) {
    lines.push(`あなたの物語：${cleanText(base.yourstory)}`);
  }
  if (cleanText(base.wish)) lines.push(`願い表：${cleanText(base.wish)}`);

  const personality = [
    cleanText(character["1st"]),
    cleanText(character["2nd"]),
  ].filter(Boolean);
  if (personality.length) {
    lines.push(`性格表${personality.join("にして")}`);
  }
  if (cleanText(base.organization)) {
    lines.push(`所属組織：${cleanText(base.organization)}`);
  }

  const flowerLabel = getStellarFlowerLabel(stellarData);
  if (flowerLabel) lines.push(`花章：${flowerLabel}`);

  return `${lines.join("\n")}\n`;
}

function buildStellarCommands(stellarData) {
  const skills = Array.isArray(stellarData && stellarData.skills)
    ? stellarData.skills
    : [];
  const lines = [
    "＝＝＝＝＝ステータス＝＝＝＝＝ ",
    "{耐久値} 【耐久値】",
    "{防御力} 【防御力】",
    "{ブーケ} 【ブーケ】",
    "{ラウンド数} 【ラウンド数】",
    "＝＝＝＝＝パラメータ＝＝＝＝＝ ",
    "{チャージダイス} 【初期チャージダイス】",
    "＝＝＝＝各種表＝＝＝＝",
    "STA シチュエーションA表",
    "STB シチュエーションB表",
    "STC シチュエーションC表",
    "TT お題表",
    "",
    "＝＝＝＝＝ステラバトル＝＝＝＝＝",
    "({チャージ}+{ラウンド数})b6 チャージ",
    "",
    "プチラッキー(3*n)〇を×に",
    "ダイスブースト(4*n)アタック判定に+1~3ダイス",
    "リロール(5)判定振り直し",
    "",
    "＝＝＝＝＝スキル＝＝＝＝＝",
  ];

  skills.forEach((skill, index) => {
    const name = cleanText(skill && skill.name);
    const effect = cleanText(skill && skill.effect);
    lines.push(
      effect
        ? `No${index + 1}.${name}\\n${effect}`
        : `No${index + 1}.${name}`,
    );
  });

  return `${lines.join("\n")}\n`;
}

function getDataStellar(stellarData, url, img, opt, additionalPalette) {
  const base = (stellarData && stellarData.base) || {};
  const status = (stellarData && stellarData.status) || {};
  let commands = opt[1] ? buildStellarCommands(stellarData) : "";
  if (additionalPalette) {
    commands += (commands ? "\n" : "") + additionalPalette;
  }

  const out = {
    kind: "character",
    data: {
      name: cleanText(base.name) || "(名前未設定)",
      memo: opt[0] ? buildStellarMemo(stellarData) : "",
      externalUrl: url,
      status: [
        { label: "耐久値", value: cleanText(status.hp), max: "" },
        { label: "防御力", value: cleanText(status.defense), max: "6" },
        { label: "ブーケ", value: "0", max: "200" },
        { label: "ラウンド数", value: "1", max: "1" },
      ],
      params: [
        { label: "チャージダイス", value: cleanText(status.charge) },
      ],
      active: true,
      secret: false,
      invisible: false,
      hideStatus: false,
      commands,
    },
  };
  if (img) out.data.iconUrl = img;
  return out;
}

function getDataStellarSheath(stellarData, url) {
  const sheath = (stellarData && stellarData.sheath) || {};
  const name = cleanText(sheath.name);
  if (!name) return null;

  return {
    kind: "character",
    data: {
      name,
      memo: "",
      externalUrl: url,
      status: [
        { label: "投げブーケ", value: "0", max: "0" },
      ],
      params: [],
      active: true,
      secret: false,
      invisible: false,
      hideStatus: false,
      commands: [
        ":投げブーケ+1",
        ":投げブーケ+2",
        ":投げブーケ+3",
        ":投げブーケ=0",
      ].join("\n"),
    },
  };
}

const SHINOBIGAMI_SKILL_TABLE = [
  ["絡繰術", "騎乗術", "生存術", "医術", "兵糧術", "異形化"],
  ["火術", "砲術", "潜伏術", "毒術", "鳥獣術", "召喚術"],
  ["水術", "手裏剣術", "遁走術", "罠術", "野戦術", "死霊術"],
  ["針術", "手練", "盗聴術", "調査術", "地の利", "結界術"],
  ["仕込み", "身体操術", "腹話術", "詐術", "意気", "封術"],
  ["衣装術", "歩法", "隠形術", "対人術", "用兵術", "言霊術"],
  ["縄術", "走法", "変装術", "遊芸", "記憶術", "幻術"],
  ["登術", "飛術", "香術", "九ノ一の術", "見敵術", "瞳術"],
  ["拷問術", "骨法術", "分身の術", "傀儡の術", "暗号術", "千里眼の術"],
  ["壊器術", "刀術", "隠蔽術", "流言の術", "伝達術", "憑依術"],
  ["掘削術", "怪力", "第六感", "経済力", "人脈", "呪術"],
];

const SHINOBIGAMI_GENERIC_COMMANDS = [
  "＝＝＝＝＝汎用ダイス＝＝＝＝＝",
  "d66",
  "1d6",
  "2d6",
  "",
  "＝＝＝＝＝各種表＝＝＝＝＝",
  "ST 【シーン表】",
  "ET 【感情表】",
  "BT 【戦場表】",
  "BNT 【新戦場表】",
  "FT 【ファンブル表】",
  "WT 【変調表】",
  "GWT 【戦国変調表】",
  "YWT 【妖術変調対応表】",
  "YWT1 【妖術変調対応表-現代】",
  "YWT2 【妖術変調対応表-戦国】",
  "MT 【異形表一括】",
  "MTR 【異形表】",
  "DSA 【妖魔忍法表A】",
  "DSB 【妖魔忍法表B】",
  "DSC 【妖魔忍法表C】",
  "NMT 【新異形表一括】",
  "NMTR 【新異形表】",
  "DSN1 【妖魔忍法表-異霊】",
  "DSN2 【妖魔忍法表-凶身】",
  "DSN3 【妖魔忍法表-神化】",
  "DSN4 【妖魔忍法表-攻激】",
  "OTAT 【覚醒表】",
  "NCT1 【忍法授業シーン表-攻撃系】",
  "NCT2 【忍法授業シーン表-防御系】",
  "NCT3 【忍法授業シーン表-戦略系】",
  "HRPT 【パニック表】",
  "ONDT 【出物表】",
  "RCT 【ランダム分野決定表】",
  "RTT1 【ランダム特技決定(器術)】",
  "RTT2 【ランダム特技決定(体術)】",
  "RTT3 【ランダム特技決定(忍術)】",
  "RTT4 【ランダム特技決定(謀術)】",
  "RTT5 【ランダム特技決定(戦術)】",
  "RTT6 【ランダム特技決定(妖術)】",
  "OTS 【数奇効果表】",
  "PT 【プライズ効果表】",
];

const SHINOBIGAMI_SCENE_COMMANDS = [
  "＝＝＝＝＝各種シーン表＝＝＝＝＝",
  "ST 【シーン表】",
  "CST 【都市シーン表】",
  "MST 【館シーン表】",
  "DST 【出島シーン表】",
  "TST 【トラブルシーン表】",
  "NST 【日常シーン表】",
  "KST 【回想シーン表】",
  "TKST 【東京シーン表】",
  "GST 【戦国シーン表】",
  "GAST 【学校シーン表】",
  "KYST 【京都シーン表】",
  "JBST 【神社仏閣シーン表】",
  "AKST 【秋空に雪舞えばシーン表】",
  "CLST 【災厄シーン表】",
  "DXST 【出島EXシーン表】",
  "HLST 【斜歯ラボシーン表】",
  "NTST 【夏の終わりシーン表】",
  "PLST 【培養プラントシーン表】",
  "HC 【中忍試験シーン表】",
  "HT 【滅びの塔シーン表】",
  "HK 【影の街でシーン表】",
  "HY 【夜行列車シーン表】",
  "HO 【病院シーン表】",
  "HR 【龍動シーン表】",
  "HM 【密室シーン表】",
  "HS 【催眠シーン表】",
  "TC 【カジノシーン表】",
  "TRM 【ロードムービーシーン表】",
  "TMC 【マスカレイド・キャッスルシーン表】",
  "TGS 【月天に死の咲くシーン表】",
  "TKH 【恋人との日々シーン表】",
  "TKG 【学校（黒星祭）シーン表】",
  "TMG 【魔都学園シーン表】",
  "TMT 【魔都東京シーン表】",
  "OTFK 【不良高校シーン表】",
];

function getShinobigamiSkillName(learnedSkill) {
  const hiddenSkill = cleanText(learnedSkill && learnedSkill.hiddenSkill);
  if (hiddenSkill) return hiddenSkill;

  const id = cleanText(learnedSkill && learnedSkill.id);
  const match = id.match(/^skills\.row(\d+)\.name(\d+)$/);
  if (!match) return "";
  const row = Number(match[1]);
  const column = Number(match[2]);
  return (
    (SHINOBIGAMI_SKILL_TABLE[row] &&
      SHINOBIGAMI_SKILL_TABLE[row][column]) ||
    ""
  );
}

function padShinobigamiMemoCell(value, width) {
  const text = String(value || "");
  const missing = Math.max(0, Number(width) - Array.from(text).length);
  return `${text}${"　".repeat(missing)}`;
}

function toFullWidthShinobigamiDigits(value) {
  return String(value || "").replace(/[0-9]/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) + 0xfee0),
  );
}

function buildDefaultShinobigamiInfoLines() {
  const lines = [
    "【取得済み情報】",
    `${padShinobigamiMemoCell("", 4)}${padShinobigamiMemoCell("感情", 5)}${padShinobigamiMemoCell("秘密", 3)}${padShinobigamiMemoCell("居所", 3)}奥義`,
  ];
  for (let index = 1; index <= 4; index += 1) {
    lines.push(
      `${padShinobigamiMemoCell(`ＰＣ${toFullWidthShinobigamiDigits(index)}`, 4)}${padShinobigamiMemoCell("なし", 5)}${padShinobigamiMemoCell("✕", 3)}${padShinobigamiMemoCell("✕", 3)}✕`,
    );
  }
  return lines;
}

function buildShinobigamiMemo(shinobigamiData) {
  const base = (shinobigamiData && shinobigamiData.base) || {};
  const scenario = (shinobigamiData && shinobigamiData.scenario) || {};
  const lines = [];
  const kana = cleanText(base.nameKana);
  const baseMemo = cleanText(base.memo);
  const mission = cleanText(scenario.mission);
  if (kana) lines.push(kana);
  lines.push(`PL：${cleanText(base.player) || "○○"}`);
  lines.push(
    `流儀：${cleanText(base.stylerule) || "-"}`,
    `仇敵：${cleanText(base.foe) || "-"}　信念：${cleanText(base.belief) || "-"}`,
    "【表の使命】",
  );
  if (mission) lines.push(mission);
  lines.push("", ...buildDefaultShinobigamiInfoLines(), "", "───");
  if (baseMemo) lines.push(baseMemo, "───");
  return lines.join("\n");
}

function buildShinobigamiCommands(shinobigamiData) {
  const learned = Array.isArray(shinobigamiData && shinobigamiData.learned)
    ? shinobigamiData.learned
    : [];
  const ninpou = Array.isArray(shinobigamiData && shinobigamiData.ninpou)
    ? shinobigamiData.ninpou
    : [];
  const lines = learned
    .map(getShinobigamiSkillName)
    .filter(Boolean)
    .map((name) => `SG＠12#2>=5 行為判定(特技：${name})`);

  lines.push("", ...SHINOBIGAMI_GENERIC_COMMANDS, "", "＝＝＝＝＝忍法＝＝＝＝＝");
  ninpou.forEach((item) => {
    const name = cleanText(item && item.name);
    if (!name) return;
    const type = cleanText(item && item.type);
    const typeLabel = type ? `${type}忍法` : "忍法";
    const targetSkill = cleanText(item && item.targetSkill) || "-";
    const cost = cleanText(item && item.cost) || "-";
    const range = cleanText(item && item.range) || "-";
    lines.push(
      `${name}　${typeLabel}　指定特技：${targetSkill}　コスト：${cost}　間合：${range}`,
    );
  });
  lines.push("", ...SHINOBIGAMI_SCENE_COMMANDS);
  return `${lines.join("\n")}\n`;
}

function getDataShinobigami(
  shinobigamiData,
  url,
  img,
  opt,
  additionalPalette,
) {
  const base = (shinobigamiData && shinobigamiData.base) || {};
  const skills = (shinobigamiData && shinobigamiData.skills) || {};
  const damage = skills.damage || {};
  const lifeLabels = ["器術", "体術", "忍術", "謀術", "戦術", "妖術"];
  let commands = opt[1] ? buildShinobigamiCommands(shinobigamiData) : "";
  if (additionalPalette) {
    commands += (commands ? "\n" : "") + additionalPalette;
  }

  const out = {
    kind: "character",
    data: {
      name: cleanText(base.name) || "(名前未設定)",
      memo: opt[0] ? buildShinobigamiMemo(shinobigamiData) : "",
      externalUrl: String(url || "").replace(/^https:/i, "http:"),
      status: [
        ...lifeLabels.map((label, index) => ({
          label,
          value: damage[`check${index}`] ? "0" : "1",
          max: "1",
        })),
        { label: "追加生命力", value: 0, max: 0 },
      ],
      params: [],
      active: true,
      secret: false,
      invisible: false,
      hideStatus: false,
      commands,
    },
  };
  if (img) out.data.iconUrl = img;
  return out;
}

function getSatasupeItemLimits(satasupeData) {
  const base = (satasupeData && satasupeData.base) || {};
  const abl = base.abl || {};
  const gift = base.gift || {};
  const handMax =
    toInt(abl && abl.crime && abl.crime.value, 0) +
    toInt(gift && gift.body && gift.body.value, 0);
  const ajitoMax = 10;
  const vehicleMax = Array.isArray(satasupeData && satasupeData.vehicles)
    ? satasupeData.vehicles.reduce(
        (max, v) => Math.max(max, toInt(v && v.burden, 0)),
        0,
      )
    : 0;
  return { handMax, ajitoMax, vehicleMax };
}

function getSatasupeItemSections(satasupeData) {
  const outfits = Array.isArray(satasupeData && satasupeData.outfits)
    ? satasupeData.outfits
    : [];
  const weapons = Array.isArray(satasupeData && satasupeData.weapons)
    ? satasupeData.weapons
    : [];
  const vehicles = Array.isArray(satasupeData && satasupeData.vehicles)
    ? satasupeData.vehicles
    : [];

  const out = { hand: [], ajito: [], vehicle: [] };
  const pushItem = (name, opts = {}) => {
    const nm = String(name || "").trim();
    if (!nm) return;
    if (["武器なし", "乗り物なし", "乗物なし"].includes(nm)) return;

    const place = String(opts.place || "").trim();
    const isAjito = place.includes("アジト");
    const isVehicle = place.includes("乗物") || place.includes("乗り物");

    let line = nm;
    if (place && !isAjito && !isVehicle) line += `（${place}に）`;

    if (isAjito) out.ajito.push(line);
    else if (isVehicle) out.vehicle.push(line);
    else out.hand.push(line);
  };

  outfits.forEach((o) => pushItem(o && o.name, { place: o && o.place }));
  weapons.forEach((w) => pushItem(w && w.name, { place: w && w.place }));
  vehicles.forEach((v) => pushItem(v && v.name, { place: v && v.place }));

  return out;
}

// キャラシUtl：未保存のフォームをURL取得なしで変換するバージョン付き入力。
function processSatasupeDraft(formData) {
  const input = formData.snapshot;
  const invalid = () => {
    throw new Error("サタスペの入力データ形式が不正です");
  };
  const isRecord = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!isRecord(input) || !isRecord(input.base) || JSON.stringify(input).length > 240000) invalid();
  const value = (v) => {
    if (v === null || v === undefined) return "";
    if (typeof v !== "string" || v.length > 32000) invalid();
    return v;
  };
  const object = (v) => {
    if (v === null || v === undefined) return {};
    if (!isRecord(v)) invalid();
    return v;
  };
  const fields = (v, keys) => {
    const obj = object(v);
    return Object.fromEntries(keys.map((key) => [key, value(obj[key])]));
  };
  const values = (v, keys) => {
    const obj = object(v);
    return Object.fromEntries(keys.map((key) => [key, fields(obj[key], ["value"])]));
  };
  const rows = (v, map, max = 200) => {
    if (v === null || v === undefined) return [];
    if (!Array.isArray(v) || v.length > max) invalid();
    return v.map(map);
  };

  // 入力されたシートのうち、変換に関係する項目だけを許可する。
  const sourceBase = input.base;
  const base = {
    ...fields(sourceBase, ["name", "player", "nameKana", "age", "sex", "homeland", "style", "surface", "team", "likes", "dislikes", "favorites", "langueges", "emotion", "memo"]),
    abl: values(sourceBase.abl, ["crime", "life", "love", "culture", "combat"]),
    gift: values(sourceBase.gift, ["body", "mind"]),
    power: fields(sourceBase.power, ["initiative", "attack", "destroy"]),
  };
  const karmaKeys = ["name", "use", "target", "judge", "effect"];
  const snapshot = {
    base,
    home: fields(input.home, ["place", "comfortable", "security"]),
    cond: values(input.cond, ["body", "mental", "wallet"]),
    hobbyLabels: rows(input.hobbies, (v) => value(v).trim(), 36).filter(Boolean),
    weapons: rows(input.weapons, (v) => fields(v, ["name", "aim", "damage", "range", "notes", "place"])),
    outfits: rows(input.outfits, (v) => fields(v, ["name", "use", "effect", "notes", "place"])),
    vehicles: rows(input.vehicles, (v) => fields(v, ["name", "speed", "frame", "burden", "notes", "place"])),
    karma: rows(input.karma, (v) => {
      const row = object(v);
      return { name: value(row.name), talent: fields(row.talent, karmaKeys), price: fields(row.price, karmaKeys) };
    }),
  };
  // 任意URLの取得やパスワードの受理はしない。未登録なら外部URLを省略する。
  const key = value(formData.sheetKey);
  if (key && !/^[a-zA-Z0-9_-]{1,200}$/.test(key)) invalid();
  const url = key ? "https://character-sheets.appspot.com/satasupe/edit.html?key=" + encodeURIComponent(key) : undefined;
  const character = getDataSata("", url, "", [true, true], "", snapshot, base.player.trim());
  return {
    message: "駒データを生成しました",
    out: JSON.stringify(character),
    eff: [[1, 2]],
    itemLimits: getSatasupeItemLimits(snapshot),
    itemSections: getSatasupeItemSections(snapshot),
  };
}

// キャラシUtl：入力を限定し、保存先へのアクセスやURLの取得は行わない。
const DRAFT_MODES = ["satasupe-draft-v1", "nechro-draft-v1", "dx3rd-draft-v1"];
const isDraftMode = mode => DRAFT_MODES.includes(mode);
function draftReader(input, label) {
  const invalid = () => { throw new Error(label + "の入力データ形式が不正です"); };
  const isRecord = v => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!isRecord(input) || JSON.stringify(input).length > 240000) invalid();
  const obj = v => { if(v == null) return {}; if(!isRecord(v)) invalid();return v; };
  const val = v => {if(v == null)return "";if(typeof v !=="string"||v.length>32000)invalid();return v;};
  const fields = (v, keys) => {const o=obj(v);return Object.fromEntries(keys.map(k=>[k,val(o[k])]));};
  const rows = (v,fn,max=200) => {if(v==null)return [];if(!Array.isArray(v)||v.length>max)invalid();return v.map(fn);};
  const bool = (v,fallback=false) => {if(v==null)return fallback;if(typeof v!=="boolean")invalid();return v;};
  const color = v => { const c=val(v);if(c&&!/^#?[\da-f]{6}$/i.test(c))invalid();return c?"#"+c.replace(/^#/,""):""; };
  return {invalid,obj,val,fields,rows,bool,color};
}

function processNechronicaDraft(formData) {
  const input=formData.snapshot;
  const {invalid,obj,val,fields,rows,bool,color}=draftReader(input,"ネクロニカ");
  const opt=obj(input.options);
  const options={damaged:bool(opt.damaged,true),effects:bool(opt.effects,true),memories:bool(opt.memories,true),notes:bool(opt.notes),color:color(opt.color)};
  const snapshot={
    ...fields(input,["name","initiative","carma","age","position","main","sub","initial"]),
    memories:options.memories?rows(input.memories,val):[],
    notes:options.notes?val(input.notes):"",
    maneuvers:rows(input.maneuvers,v=>{
      const o=obj(v),r=fields(o,["name","body","timing","cost","range","effect"]);
      if(!/^[0-7]$/.test(r.body))invalid();
      if(!options.effects)r.effect="";
      return {...r,damaged:bool(o.damaged),used:bool(o.used)};
    }),
    miren:rows(input.miren,v=>fields(v,["name","kind","madness"])),
    options,
  };
  const id=val(formData.sheetId);
  if(id&&!/^\d{1,30}$/.test(id))invalid();
  const url=id?"https://charasheet.vampire-blood.net/"+id:undefined;
  const character=getDataNC("",url,"",[true,true],val(input.additionalPalette),snapshot);
  return {message:"駒データを生成しました",out:JSON.stringify(character),eff:[[1,2]]};
}

// DX3rdの編集フォーム（ゆとシート）の計算値を既存のDX JSON変換へ渡す。
// 保存済みシート用の外部コンボデータは問い合わせず、入力済みコンボを使用する。
function createDxDraftComboPalette(combos) {
  const int=(s,defaultValue)=>{const v=String(s||"").normalize("NFKC").trim();return v===""?defaultValue:/^[+-]?\d+$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;};
  const signed=n=>n>=0?"+"+n:String(n);
  const single=s=>String(s||"").replace(/[\r\n]+/g," ").trim();
  const lines=[];
  for(const combo of combos){
    if(!combo.name)continue;
    const label=[single(combo.name),single(combo.condition)].filter(Boolean).join("／");
    const desc=[combo.timing,combo.skill,combo.target,combo.range,combo.encroach? "侵蝕："+combo.encroach:"",combo.combination].map(single).filter(Boolean).join(" / ");
    if(desc)lines.push("【"+label+"】 "+desc);
    const base=int(combo.baseDice,0),add=int(combo.diceAdd,0),lv=int(combo.skillLv,0),fixed=int(combo.fixedAdd,0),crit=int(combo.crit,10);
    if([base,add,lv,fixed,crit].every(x=>x!==null)&&crit>=2&&crit<=10&&base+add>=0&&(combo.baseDice!==""||combo.diceAdd!=="")){
      lines.push("("+String(base+add)+"+{侵蝕率D})DX"+crit+signed(lv+fixed)+" "+label);
    }
    else if(combo.baseDice||combo.diceAdd||combo.skillLv||combo.fixedAdd||combo.crit)lines.push("ダイス："+[combo.baseDice,combo.diceAdd].filter(Boolean).join(" / ")+"　C値："+combo.crit+"　達成値："+[combo.skillLv,combo.fixedAdd].filter(Boolean).join(" / ")+" "+label);
    if(combo.atk)lines.push("攻撃力："+single(combo.atk)+" "+label);
  }
  return lines.length?"◆コンボ\n"+lines.join("\n"):"";
}

async function processDx3rdDraft(formData) {
  const input=formData.snapshot;
  const {invalid,obj,val,fields,rows,bool,color}=draftReader(input,"DX3rd");
  const opt=obj(input.options);
  const notes=bool(opt.notes);
  const source=fields(input,["pc_name","pc_codename","works_name","cover_name","class1_name","class2_name","class3_name","age","sex","NP1","NP2","NP3","NP4","NP5","NP6","NP7","money"]);
  for(const key of ["skill_tokugi","skill_memo","V_skill_id","effect_name","effect_lv","roice_type","roice_name","roice_pos","roice_neg","roice_pos_input","roice_neg_input"]){
    source[key]=rows(input[key],val);
  }
  source.draftYutorize=true;
  source.pc_making_memo=notes?val(input.pc_making_memo):"";
  const combos=rows(input.combos,v=>fields(v,["name","condition","timing","skill","target","range","encroach","combination","baseDice","diceAdd","skillLv","fixedAdd","crit","atk"]),400);
  const id=val(formData.sheetId);
  if(id&&!/^[a-zA-Z0-9_-]{1,200}$/.test(id))invalid();
  const url=id?"https://yutorize.work/ytsheet/dx3rd/?id="+encodeURIComponent(id):undefined;
  const character=await getDataDX(source,url,"",[true,true],val(input.additionalPalette),createDxDraftComboPalette(combos));
  const c=color(opt.color);if(c)character.data.color=c;
  return {message:"駒データを生成しました",out:JSON.stringify(character),eff:getEffectDX(source)};
}

async function processSheetData(formData) {
  if (formData && formData.mode === "satasupe-draft-v1") return processSatasupeDraft(formData);
  if (formData && formData.mode === "nechro-draft-v1") return processNechronicaDraft(formData);
  if (formData && formData.mode === "dx3rd-draft-v1") return processDx3rdDraft(formData);
  const url = formData.sheet;
  const img = formData.img;
  const plName = String(formData.plName || "").trim();
  const isTrueOption = (value) => value === true || String(value || "").toLowerCase() === "true";
  const opt = [!isTrueOption(formData.nomemo), !isTrueOption(formData.nochp)];
  const additionalPalette = formData.additionalPalette || "";

  if (!url || !String(url).trim()) {
    return {
      message: "URLが入力されていない…だと…？",
      out: "URL未入力",
      eff: [[1, 2]],
    };
  }

  const {
    system,
    html,
    satasupeData,
    stellarData,
    shinobigamiData,
    dx3Data,
    yutorizeData,
    yutorizePalette,
  } =
    await fetchAndIdentifySystem(url);
  if (system === "Unknown") {
    return {
      message:
        "対応していないキャラクターシート形式か、URLが間違っているようだ。",
      out: "対応していないキャラクターシート形式か、システムの判別に失敗した。",
      eff: [[1, 2]],
    };
  }

  const dx3Source = dx3Data || html;
  const charName =
    system === "DX3" && dx3Data
      ? getDxName(dx3Data)
      : system === "YutorizeSW25"
        ? cleanText(yutorizeData && yutorizeData.characterName)
      : getNameBySystem(html, system);
  let outObj;
  let message = "";
  let eff = [[1, 2]];
  let itemLimits = null;
  let itemSections = null;
  let stellarSheathOut = null;
  let sw25FellowOut = null;
  let comboFound = false;

  if (system === "DX3") {
    const comboData = await getComboDataByUrl(url);
    const comboPalette = createComboPaletteFromData(comboData);
    const comboStatuses = getPcScenarioStatusesFromComboData(comboData);
    outObj = await getDataDX(
      dx3Source,
      url,
      img,
      opt,
      additionalPalette,
      comboPalette || "",
      comboStatuses,
    );
    comboFound = !!(comboPalette || comboStatuses.length);
    message = comboFound
      ? `ククク、${charName}よ。任務に向かえ。コンボデータもcommands/statusに追加したぞ。`
      : `ククク、${charName}よ。任務に向かえ。`;
    eff = getEffectDX(dx3Source);
  } else if (system === "SW25") {
    outObj = getDataSW25(html, url, img);
    message = `${charName}、帝国の鉢巻へようこそ！`;
  } else if (system === "YutorizeSW25") {
    outObj = buildYutorizeSw25BaseCharacter(
      yutorizeData,
      url,
      yutorizePalette,
      img,
      opt,
      additionalPalette,
      plName,
    );
    const fellowObj = getDataYutorizeSw25Fellow(
      yutorizeData,
      outObj,
      opt,
    );
    sw25FellowOut = fellowObj ? JSON.stringify(fellowObj) : null;
    message = `${(outObj && outObj.data && outObj.data.name) || charName}、冒険の支度は整ったぞ！`;
  } else if (system === "Nechronica") {
    outObj = getDataNC(html, url, img, opt, additionalPalette);
    message = `${charName}、きみも、心を…取り戻したんだね`;
  } else if (system === "Satasupe") {
    outObj = getDataSata(
      html,
      url,
      img,
      opt,
      additionalPalette,
      satasupeData,
      plName,
    );
    itemLimits = getSatasupeItemLimits(satasupeData);
    itemSections = getSatasupeItemSections(satasupeData);
    message = `ククク、${(outObj && outObj.data && outObj.data.name) || charName}よ。涅槃で待つ`;
  } else if (system === "Stellar") {
    outObj = getDataStellar(
      stellarData,
      url,
      img,
      opt,
      additionalPalette,
    );
    const stellarSheathObj = getDataStellarSheath(stellarData, url);
    stellarSheathOut = stellarSheathObj
      ? JSON.stringify(stellarSheathObj)
      : null;
    const stellarName =
      (outObj && outObj.data && outObj.data.name) || "ステラナイト";
    const flowerLabel =
      getStellarFlowerLabel(stellarData) || "名もなき花";
    message = `願いの決闘場に咲き誇るのは${flowerLabel}　指命を遂げよ、${stellarName}よ`;
  } else if (system === "Shinobigami") {
    outObj = getDataShinobigami(
      shinobigamiData,
      url,
      img,
      opt,
      additionalPalette,
    );
    message = `忍務を遂行せよ、${(outObj && outObj.data && outObj.data.name) || "忍び"}。`;
  }

  if (
    outObj &&
    outObj.kind === "character" &&
    outObj.data &&
    outObj.data.memo
  ) {
    outObj.data.memo = String(outObj.data.memo).replace(
      /^PL：.*$/m,
      `PL：${plName || "○○"}`,
    );
  }

  return {
    message,
    out: JSON.stringify(outObj),
    eff,
    itemLimits,
    itemSections,
    stellarSheathOut,
    sw25FellowOut,
    comboFound,
  };
}

async function handler(req, res) {
  try {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === "GET") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          message: "koma-maker API is running. Use POST with JSON body.",
          modes: DRAFT_MODES,
        }),
      );
      return;
    }

    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ message: "Method Not Allowed" }));
      return;
    }

    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : req.body || {};

    if (isDraftMode(body.mode)) res.setHeader("Cache-Control", "no-store");
    const result = await processSheetData(body);
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(result));
  } catch (error) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        message: `処理中にエラーが発生したぞ: ${error.message || error}`,
        out: "エラー発生",
        eff: [[1, 2]],
      }),
    );
  }
}

module.exports = handler;

exports.handler = async (event) => {
  const corsHeaders = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: corsHeaders,
      body: "",
    };
  }

  if (event.httpMethod === "GET") {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        message: "koma-maker API is running. Use POST with JSON body.",
        modes: DRAFT_MODES,
      }),
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ message: "Method Not Allowed" }),
    };
  }
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const result = await processSheetData(body);
    return {
      statusCode: 200,
      headers: isDraftMode(body.mode) ? { ...corsHeaders, "Cache-Control": "no-store" } : corsHeaders,
      body: JSON.stringify(result),
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        message: `処理中にエラーが発生したぞ: ${error.message || error}`,
        out: "エラー発生",
        eff: [[1, 2]],
      }),
    };
  }
};
