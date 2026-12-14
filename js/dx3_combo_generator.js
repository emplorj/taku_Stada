// dx3_combo_generator.js
const dx3ListCollator = new Intl.Collator("ja", { numeric: true, sensitivity: "base" });

Vue.component("input-with-dropdown", {
  template: "#input-with-dropdown-template",
  props: {
    value: String,
    options: {
      type: Array,
      default: () => [],
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      isOpen: false,
      dropdownStyle: {},
    };
  },
  methods: {

    toggleDropdown(event) {
      if (this.disabled || this.options.length === 0) {
        return;
      }
      this.isOpen = !this.isOpen;
      if (this.isOpen) {
        const inputElement = this.$el.querySelector('input[type="text"]');
        if (inputElement) {
          const inputRect = inputElement.getBoundingClientRect();
          this.dropdownStyle = {
            position: "fixed",
            top: `${inputRect.bottom}px`,
            left: `${inputRect.left}px`,
            width: `${inputRect.width}px`,
            zIndex: 9999,
          };
        } else {
          this.isOpen = false;
        }
      } else {
        this.dropdownStyle = {};
      }
    },
    selectOption(option) {
      this.$emit("input", option);
      this.isOpen = false;
      this.dropdownStyle = {};
    },
    handleInput(event) {
      this.$emit("input", event.target.value);
    },
    closeDropdown() {
      if (this.isOpen) {
        this.isOpen = false;
        this.dropdownStyle = {};
      }
    },
  },
  mounted() {
    document.addEventListener("click", this.closeDropdown);
    this.$el.addEventListener("click", (e) => e.stopPropagation());
  },
  beforeDestroy() {
    document.removeEventListener("click", this.closeDropdown);
  },
});

new Vue({
  el: "#dx3-app",
  data: {
    isGuideOpen: false,
    appMode: "pc",
    dx3EnemyViewMode: false,
    dx3EnemyViewWide: false,
    dx3EnemyViewChatOpen: false,
    dx3EnemyViewLoading: false,
    dx3EnemyViewError: "",
    enemySheet: { ID: "", author: "", name: "", class_type: "DX3", is_public: true, memo: "", icon_url: "", time: "" },
    enemyData: {
      nameKana: "",
      codename: "",
      codenameKana: "",
      breed: "",
      syndromes: ["", "", ""],
      explanation: "",
      tactics: "",
      hp: 30,
      initiative: 5,
      armor: 0,
      guard: 0,
      move: 10,
      erosion: 100,
      erosionDice: 3,
      addErosionDiceToAbilityTotal: false,
      hideStatus: false,
      secret: false,
      hpAsDamage: false,
      abilities: { body: 3, sense: 3, mind: 3, social: 3 },
      abilityAdds: { body: 0, sense: 0, mind: 0, social: 0 },
      abilityGrowth: { body: 0, sense: 0, mind: 0, social: 0 },
      abilityOther: { body: 0, sense: 0, mind: 0, social: 0 },
      statBase: { hp: 30, erosion: 100, initiative: 5, armor: 0, move: 10 },
      statGrowth: { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 },
      statOther: { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 },
      skills: { "白兵": 0, "射撃": 0, RC: 0, "交渉": 0 },
      skillRows: [
        { name: "白兵", spec: "", ability: "肉体", level: 0, dice: 0, mod: 0, note: "" },
        { name: "回避", spec: "", ability: "肉体", level: 0, dice: 0, mod: 0, note: "" },
        { name: "射撃", spec: "", ability: "感覚", level: 0, dice: 0, mod: 0, note: "" },
        { name: "知覚", spec: "", ability: "感覚", level: 0, dice: 0, mod: 0, note: "" },
        { name: "RC", spec: "", ability: "精神", level: 0, dice: 0, mod: 0, note: "" },
        { name: "意志", spec: "", ability: "精神", level: 0, dice: 0, mod: 0, note: "" },
        { name: "知識", spec: "", ability: "精神", level: 0, dice: 0, mod: 0, note: "" },
        { name: "交渉", spec: "", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
        { name: "調達", spec: "", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
        { name: "情報", spec: "裏社会", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
      ],
    },
    dx3EnemyList: [],
    enemySearch: "",
    enemySearchField: "all",
    dx3EnemySortKey: "time",
    dx3EnemySortOrder: "desc",
    dx3EnemyPage: 1,
    dx3EnemyPageSize: 10,
    gasWebAppUrl:
      "https://script.google.com/macros/s/AKfycbxMR7f_pOi14SsAuKvu7YxKVBQZ69dn-TeQpMBxyYzo_pwZmICNZ06cSb8BKQYCM0GuGg/exec",
    characterSheetUrl: "",
    isBusy: false,
    shareUrl: "",
    isDirty: false,
    isInitializing: true,
    characterName: "",
    characterSyndromes: [],
    characterAbilities: { body: 0, sense: 0, mind: 0, social: 0 },
    characterSkills: [],
    loisRows: [],
    loisImportText: "",
    pcScenarioCounterValues: {},
    pcScenarioManualCounters: [],
    pcScenarioCounterOverrides: {},
    pcScenarioRefreshModal: { show: false, selections: {} },
    loisStatusOptions: [
      { key: "lois", label: "ロイス", icon: "😀" },
      { key: "scenarioLois", label: "シナリオロイス", icon: "📖" },
      { key: "dlois", label: "Dロイス", icon: "💥" },
      { key: "titus", label: "タイタス", icon: "😡" },
      { key: "sublimation", label: "昇華", icon: "⚫" },
      { key: "slois", label: "Sロイス", icon: "💕" },
    ],
    loisPositiveOptions: [
      "傾倒",
      "好奇心",
      "憧憬",
      "尊敬",
      "連帯感",
      "慈愛",
      "感服",
      "純愛",
      "友情",
      "慕情",
      "同情",
      "遺志",
      "庇護",
      "幸福感",
      "信頼",
      "執着",
      "親近感",
      "誠意",
      "好意",
      "有為",
      "尽力",
      "懐旧",
    ],
    loisNegativeOptions: [
      "侮蔑",
      "食傷",
      "脅威",
      "嫉妬",
      "悔悟",
      "恐怖",
      "不安",
      "劣等感",
      "疎外感",
      "恥辱",
      "憐憫",
      "偏愛",
      "憎悪",
      "隔意",
      "嫌悪",
      "猜疑心",
      "嫌気",
      "不信感",
      "不快感",
      "憤懣",
      "敵愾心",
      "無関心",
    ],
    loisMaxRows: 7,
    totalXp: 130,
    otherXp: 0,
    effects: [],
    easyEffects: [],
    items: [],
    combos: [],
    isPanelOpen: false,
    panelStyle: {},
    editingEffect: null,
    editingEffectType: "",
    editingEffectIndex: -1,
    activeModalTab: "dice",
    modalTabs: [],
    isEffectSelectModalOpen: false,
    effectDragState: { listName: "", index: -1 },
    editingComboIndex: -1,
    tempSelectedEffects: [],
    tempSelectedItems: [],
    tempSelectedBuffs: [],
    skillToAbilityMap: {
      白兵: "肉体",
      回避: "肉体",
      運転: "肉体",
      射撃: "感覚",
      知覚: "感覚",
      芸術: "感覚",
      RC: "精神",
      意志: "精神",
      知識: "精神",
      交渉: "社会",
      情報: "社会",
      調達: "社会",
    },
    enemySkillNameOptions: [
      "運転:",
      "運転:二輪",
      "運転:四輪",
      "運転:船舶",
      "運転:航空機",
      "運転:馬",
      "運転:多脚戦車",
      "運転:宇宙船",
      "芸術:",
      "芸術:音楽",
      "芸術:歌唱",
      "芸術:演技",
      "芸術:絵画",
      "芸術:写真",
      "芸術:彫刻",
      "芸術:ゲーム",
      "知識:",
      "知識:レネゲイド",
      "知識:医療",
      "知識:心理",
      "知識:機械工学",
      "知識:機械操作",
      "知識:オカルト",
      "知識:遺産",
      "情報:",
      "情報:UGN",
      "情報:FH",
      "情報:ゼノス",
      "情報:噂話",
      "情報:裏社会",
      "情報:警察",
      "情報:軍事",
      "情報:学問",
      "情報:ウェブ",
      "情報:メディア",
      "情報:ビジネス",
    ],
    enemySkillSpecDefaults: {
      運転: "四輪",
      芸術: "音楽",
      知識: "レネゲイド",
      情報: "裏社会",
    },
    dropdownOptions: {
      difficulty: ["-", "自動成功", "対決", "効果参照"],
      skill: [
        "-",
        "シンドローム",
        "白兵",
        "射撃",
        "RC",
        "交渉",
        "白兵／射撃",
        "白兵／RC",
        "回避",
        "知覚",
        "意志",
        "調達",
        "【肉体】",
        "【感覚】",
        "【精神】",
        "【社会】",
        "運転",
        "芸術",
        "知識",
        "情報",
        "効果参照",
      ],

      baseSkillSelect: ["-", "白兵", "射撃", "RC", "交渉"],
      abilitySelect: ["肉体", "感覚", "精神", "社会"],
      timing: [
        "オート",
        "マイナー",
        "メジャー",
        "メジャー／リア",
        "リアクション",
        "セットアップ",
        "イニシアチブ",
        "クリンナップ",
        "常時",
        "効果参照",
      ],
      target: [
        "自身",
        "単体",
        "範囲(選択)",
        "シーン(選択)",
        "範囲",
        "シーン",
        "効果参照",
        "[LV+1]体",
        "2体",
        "3体",
      ],
      range: ["-", "至近", "武器", "視界", "効果参照"],
      limit: [
        "-",
        "ピュア",
        "80%",
        "100%",
        "120%",
        "Dロイス",
        "リミット",
        "RB",
        "従者専用",
      ],
    },
    confirmation: {
      show: false,
      title: "",
      message: "",
      resolve: null,
      reject: null,
    },
    updateOptions: {
      show: false,
      title: "",
      message: "",
      resolve: null,
    },
    toast: {
      show: false,
      message: "",
      isError: false,
    },
    isBuffSectionOpen: true,
    isSyncingComboLevel: false,
    effectFieldsEditable: false,
    effectDisplayMode: "combo",
    pendingInference: {
      show: false,
      target: null,
      targetName: "",
      overwrite: false,
      suggestions: {},
    },
  },
  created() {
    try {
      const params = new URLSearchParams(window.location.search);
      const mode = String(params.get("mode") || "").trim().toLowerCase();
      if (mode === "enemy") this.appMode = "enemy";
      const enemyId = params.get("id") || params.get("enemy") || params.get("enemyId");
      if (enemyId) {
        this.appMode = "enemy";
        this.enemySheet.ID = String(enemyId);
        this.dx3EnemyViewMode = mode !== "edit";
        this.dx3EnemyViewChatOpen = false;
        this.dx3EnemyViewLoading = mode !== "edit";
      }
      const rememberedAuthor = localStorage.getItem("dx3EnemiesAuthor") || "";
      if (rememberedAuthor) this.enemySheet.author = rememberedAuthor;
    } catch (_e) {}
    this.effects = [
      {
        name: "ワーディング",
        level: 1,
        maxLevel: 1,
        timing: "オート",
        skill: "-",
        difficulty: "自動成功",
        target: "シーン",
        range: "視界",
        cost: "0",
        limit: "-",
        effect:
          "いつでも使用できる。シーンに登場している非オーヴァードのキャラクターは全員エキストラとなる。逆に登場しているオーヴァードは使用されたことが自動的に分かるものとする。このエフェクトの効果は、シーン中持続する。",
        notes: "",
        values: this.createDefaultValues(),
      },
      {
        name: "リザレクト",
        level: 1,
        maxLevel: 1,
        timing: "オート",
        skill: "-",
        difficulty: "自動成功",
        target: "自身",
        range: "至近",
        cost: "効果参照",
        limit: "100%↓",
        effect:
          "重圧を受けていても使用可能。あなたが戦闘不能になった時か、シーンの終了時に使用する。あなたは戦闘不能を回復し、HPを(LV)D点回復する。回復したHPと同じだけ、あなたの侵蝕率が上昇する。このエフェクトは侵触率100%以上では使用できない。",
        notes: "",
        values: this.createDefaultValues(),
      },
    ];
    this.addEffect();
    this.addEasyEffect();
    this.addItem();
    this.addCombo();
    if (this.appMode === "enemy") {
      this.setupEnemyModeDefaults(true);
    }
    this.$nextTick(() => {
      this.isDirty = false;
      const urlParams = new URLSearchParams(window.location.search);
      const shortUrl = urlParams.get("url");
      if (shortUrl) {
        let fullUrl = "";
        if (shortUrl.startsWith("v-")) {
          fullUrl = `https://charasheet.vampire-blood.net/${shortUrl.substring(
            2
          )}`;
        } else if (shortUrl.startsWith("y-")) {
          fullUrl = `https://yutorize.work/ytsheet/dx3rd/?id=${shortUrl.substring(
            2
          )}`;
        }
        this.characterSheetUrl = fullUrl;
        this.loadFromDb(true);
      }
      this.generateShareUrl();
      if (this.appMode === "enemy") {
        this.ensureEnemiesShared().then(() => this.loadDx3EnemyList()).then(() => {
          if (this.enemySheet.ID) {
            const found = this.dx3EnemyList.find((enemy) => String(enemy.ID) === String(this.enemySheet.ID));
            if (found) this.loadDx3Enemy(found);
            else if (this.dx3EnemyViewMode) this.dx3EnemyViewError = "指定されたエネミーデータが見つかりません。";
          }
        }).catch((error) => {
          if (this.dx3EnemyViewMode) this.dx3EnemyViewError = `エネミーデータの読み込みに失敗しました。${error && error.message ? error.message : ""}`;
        }).finally(() => {
          this.dx3EnemyViewLoading = false;
        });
      }
      this.$nextTick(() => {
        this.isInitializing = false;
        this.isDirty = false;
      });
    });
  },
  mounted() {
    window.addEventListener("beforeunload", this.handleBeforeUnload);
    document.addEventListener("toggle", this.handleDx3EnemyViewDetailsToggle, true);
    this.applyDx3EnemyViewMode();
  },
  beforeDestroy() {
    window.removeEventListener("beforeunload", this.handleBeforeUnload);
    document.removeEventListener("toggle", this.handleDx3EnemyViewDetailsToggle, true);
  },
  computed: {
    dx3EnemyAbilityDefs() {
      return [
        { key: "body", label: "肉体" },
        { key: "sense", label: "感覚" },
        { key: "mind", label: "精神" },
        { key: "social", label: "社会" },
      ];
    },
    dx3EnemyStatDefs() {
      return [
        { key: "hp", label: "HP" },
        { key: "erosion", label: "侵蝕" },
        { key: "initiative", label: "行動" },
        { key: "armor", label: "装甲" },
        { key: "move", label: "移動" },
      ];
    },
    dx3SyndromeNames() {
      return [
        "エンジェルハィロゥ",
        "バロール",
        "ブラックドッグ",
        "ブラム＝ストーカー",
        "キュマイラ",
        "エグザイル",
        "ハヌマーン",
        "モルフェウス",
        "ノイマン",
        "オルクス",
        "サラマンダー",
        "ソラリス",
        "ウロボロス",
        "ミストルティン",
        "グレイプニル",
        "アザトース",
      ];
    },
    dx3EnemyAutoBreedLabel() {
      return this.getDx3EnemyBreedLabel(this.enemyData);
    },
    dx3EnemySyndromeAbilityBase() {
      return this.getDx3EnemySyndromeAbilityBase(this.enemyData);
    },
    dx3EnemySyndromeRows() {
      return this.getDx3EnemySyndromeRows(this.enemyData);
    },
    dx3EnemyTotalAbilities() {
      return this.getDx3EnemyTotalAbilities(this.enemyData);
    },
    dx3EnemyFinalStats() {
      return this.getDx3EnemyFinalStats(this.enemyData);
    },
    dx3EnemyDisplayAbilities() {
      return this.getDx3EnemyTotalAbilities(this.enemyData);
    },
    dx3EnemyXpConversion() {
      return this.getDx3EnemyXpConversion();
    },
    dx3EnemyErosionDice() {
      const stats = this.getDx3EnemyFinalStats(this.enemyData);
      return this.getErosionDice(stats.erosion);
    },
    characterSyndromeTags() {
      const saved = Array.isArray(this.characterSyndromes)
        ? this.characterSyndromes.map((name) => String(name || "").trim()).filter(Boolean)
        : [];
      return saved.length ? this.normalizeDx3SyndromeList(saved) : this.inferCharacterSyndromesFromCurrentSources();
    },
    activeDx3SyndromeThemeKeys() {
      const source = this.appMode === "enemy"
        ? (this.enemyData && Array.isArray(this.enemyData.syndromes) ? this.enemyData.syndromes : [])
        : this.characterSyndromeTags;
      return this.normalizeDx3SyndromeList(source)
        .map((name) => this.dx3SyndromeColorKey(name))
        .filter((key) => key && key !== "unknown")
        .filter((key, index, list) => list.indexOf(key) === index)
        .slice(0, 3);
    },
    dx3SyndromeThemeStyle() {
      const palette = {
        "angel-halo": ["rgba(255,252,232,0.26)", "rgba(174,151,95,0.18)", "rgba(255,255,246,0.46)"],
        balor: ["rgba(95,61,171,0.28)", "rgba(25,18,73,0.34)", "rgba(176,143,255,0.42)"],
        "black-dog": ["rgba(255,235,0,0.24)", "rgba(18,18,16,0.30)", "rgba(255,249,78,0.46)"],
        "bram-stoker": ["rgba(177,21,54,0.30)", "rgba(62,5,22,0.34)", "rgba(255,112,133,0.42)"],
        chimera: ["rgba(187,113,35,0.28)", "rgba(78,41,13,0.32)", "rgba(255,181,90,0.42)"],
        exile: ["rgba(250,247,232,0.30)", "rgba(165,153,124,0.22)", "rgba(255,252,235,0.48)"],
        hanuman: ["rgba(174,237,54,0.24)", "rgba(29,141,123,0.26)", "rgba(211,255,112,0.42)"],
        morpheus: ["rgba(219,184,85,0.25)", "rgba(91,70,25,0.28)", "rgba(255,218,116,0.42)"],
        neumann: ["rgba(72,149,232,0.26)", "rgba(22,54,118,0.30)", "rgba(146,207,255,0.42)"],
        orcus: ["rgba(67,156,91,0.26)", "rgba(25,79,44,0.30)", "rgba(132,228,151,0.40)"],
        salamandra: ["rgba(226,70,46,0.28)", "rgba(88,19,13,0.32)", "rgba(255,132,92,0.42)"],
        solaris: ["rgba(101,222,45,0.24)", "rgba(48,102,35,0.30)", "rgba(181,255,126,0.40)"],
        ouroboros: ["rgba(81,51,120,0.30)", "rgba(16,13,29,0.36)", "rgba(170,135,230,0.38)"],
        azathoth: ["rgba(125,35,153,0.30)", "rgba(32,7,53,0.36)", "rgba(212,118,255,0.38)"],
        mistilteinn: ["rgba(50,170,142,0.26)", "rgba(16,84,71,0.30)", "rgba(118,235,205,0.40)"],
        gleipnir: ["rgba(95,112,133,0.28)", "rgba(34,43,58,0.34)", "rgba(176,193,213,0.40)"],
      };
      const keys = this.activeDx3SyndromeThemeKeys;
      if (!keys.length) return {};
      const colors = keys.map((key) => palette[key] || palette.gleipnir);
      const primary = colors[0];
      const stops = colors.map((set, index) => {
        const pos = keys.length === 1 ? 50 : Math.round((index / Math.max(keys.length - 1, 1)) * 100);
        return `${set[0]} ${pos}%`;
      }).join(", ");
      return {
        "--dx3-active-syndrome-a": primary[0],
        "--dx3-active-syndrome-b": primary[1],
        "--dx3-active-syndrome-border": primary[2],
        "--dx3-active-syndrome-gradient": `linear-gradient(135deg, ${stops})`,
      };
    },
    characterAbilitySummary() {
      const values = this.normalizeDx3AbilitySet(this.characterAbilities);
      return this.dx3EnemyAbilityDefs.map((def) => ({ ...def, value: values[def.key] }));
    },
    loisCounts() {
      const counts = { lois: 0, scenarioLois: 0, dlois: 0, titus: 0, sublimation: 0, slois: 0 };
      (Array.isArray(this.loisRows) ? this.loisRows : []).forEach((row) => {
        const name = String((row && row.name) || "").trim();
        const status = String((row && row.status) || "lois");
        if (!name || counts[status] === undefined) return;
        counts[status] += 1;
      });
      return counts;
    },
    loisLineOutputText() {
      const rows = (Array.isArray(this.loisRows) ? this.loisRows : [])
        .slice(0, this.loisMaxRows || 7)
        .map((row) => this.normalizeLoisRow(row))
        .filter((row) => row.name);
      return rows.map((row, index) => this.formatLoisLineText(row, index)).join("\n");
    },
    loisOutputText() {
      const header = "😀 ロイス/📖 シナリオロイス/💥 Dロイス/😡 タイタス/⚫ 昇華/💕 Sロイス";
      if (!this.loisLineOutputText) return header;
      return [header, this.loisLineOutputText].join("\n");
    },
    pcScenarioCounters() {
      const counters = [];
      this.getDetectedPcScenarioCounters().forEach((counter, index) => {
        const override = this.getPcScenarioCounterOverride(counter.key);
        if (override.hidden) return;
        const count = this.getPcScenarioCounterCount({ ...counter, manual: false });
        counters.push({
          ...counter,
          name: override.name || counter.name,
          max: count,
          value: count,
          memo: override.memo !== undefined ? override.memo : counter.memo,
          order: this.getPcScenarioCounterOrder(counter.key, index),
        });
      });
      (Array.isArray(this.pcScenarioManualCounters) ? this.pcScenarioManualCounters : []).forEach((row, index) => {
        const normalized = this.normalizePcScenarioManualCounter(row, index);
        const order = this.getPcScenarioCounterOrder(normalized.id || `manual:${index}`, 10000 + index);
        counters.push({
          key: normalized.id || `manual:${index}`,
          type: "manual",
          sourceLabel: "手動",
          sourceIndex: index,
          name: normalized.name,
          level: "",
          max: normalized.max,
          value: normalized.max,
          memo: normalized.memo,
          manual: true,
          order,
        });
      });
      return counters.sort((a, b) => {
        const ao = Number(a.order);
        const bo = Number(b.order);
        if (Number.isFinite(ao) && Number.isFinite(bo) && ao !== bo) return ao - bo;
        return dx3ListCollator.compare(String(a.key || ""), String(b.key || ""));
      });
    },
    pcKomaStatusRows() {
      return this.buildPcKomaStatusRows();
    },
    pcKomaStatusOutputText() {
      const rows = this.pcKomaStatusRows;
      return rows.length ? rows.map((row) => `${row.label}[${row.value}/${row.value}]`).join("\n") : "";
    },
    filteredDx3EnemyList() {
      const q = String(this.enemySearch || "").trim().toLowerCase();
      const myAuthor = String((this.enemySheet && this.enemySheet.author) || "").trim();
      const list = (Array.isArray(this.dx3EnemyList) ? this.dx3EnemyList : []).filter((enemy) => {
        if (!enemy) return false;
        if (this.isDx3EnemyPublic(enemy.is_public)) return true;
        return myAuthor && String(enemy.author || "") === myAuthor;
      });
      if (!q) return list;
      const fieldMap = {
        name: ["name"],
        author: ["author"],
        class: ["class_type"],
        memo: ["memo"],
        id: ["ID"],
        all: ["name", "author", "class_type", "memo", "ID"],
      };
      const fields = fieldMap[this.enemySearchField] || fieldMap.all;
      return list.filter((enemy) => fields.some((key) => String((enemy && enemy[key]) || "").toLowerCase().includes(q)));
    },
    sortedDx3EnemyList() {
      const list = [...this.filteredDx3EnemyList];
      const key = this.dx3EnemySortKey || "time";
      const order = this.dx3EnemySortOrder === "asc" ? 1 : -1;
      const read = (enemy) => {
        if (!enemy) return "";
        if (key === "id") return Number(enemy.ID) || String(enemy.ID || "");
        if (key === "class") return String(enemy.class_type || "");
        if (key === "time") return String(enemy.time || "");
        return String(enemy[key] || "");
      };
      return list.sort((a, b) => {
        const av = read(a);
        const bv = read(b);
        if (typeof av === "number" && typeof bv === "number") return (av - bv) * order;
        return dx3ListCollator.compare(String(av), String(bv)) * order;
      });
    },
    dx3EnemyTotalPages() {
      const size = Number(this.dx3EnemyPageSize) || 0;
      if (size <= 0) return 1;
      return Math.max(1, Math.ceil(this.sortedDx3EnemyList.length / size));
    },
    dx3EnemyCurrentPage() {
      return Math.min(Math.max(1, Number(this.dx3EnemyPage) || 1), this.dx3EnemyTotalPages);
    },
    dx3EnemyVisibleList() {
      const size = Number(this.dx3EnemyPageSize) || 0;
      if (size <= 0) return this.sortedDx3EnemyList;
      const start = (this.dx3EnemyCurrentPage - 1) * size;
      return this.sortedDx3EnemyList.slice(start, start + size);
    },
    dx3EnemyPagerInfo() {
      const total = this.sortedDx3EnemyList.length;
      if (!total) return "0件";
      const size = Number(this.dx3EnemyPageSize) || 0;
      if (size <= 0) return `全${total}件`;
      const from = (this.dx3EnemyCurrentPage - 1) * size + 1;
      const to = Math.min(total, from + size - 1);
      return `${from}-${to} / ${total}件`;
    },
    dx3EnemyViewCanExport() {
      const shared = this.getEnemiesSharedApi();
      if (shared && typeof shared.canUseEnemyViewExportByVisibility === "function") {
        return shared.canUseEnemyViewExportByVisibility({
          viewMode: this.dx3EnemyViewMode,
          isPublic: this.enemySheet && this.enemySheet.is_public,
          loading: this.dx3EnemyViewLoading,
          error: this.dx3EnemyViewError,
          hasId: !!(this.enemySheet && this.enemySheet.ID),
        });
      }
      if (!this.dx3EnemyViewMode) return true;
      return !!(this.enemySheet && this.enemySheet.ID) &&
        !this.dx3EnemyViewLoading &&
        !this.dx3EnemyViewError &&
        this.isDx3EnemyPublic(this.enemySheet && this.enemySheet.is_public);
    },
    dx3EnemyViewExportDisabledTitle() {
      if (this.dx3EnemyViewLoading) return "読み込み中です";
      if (this.dx3EnemyViewError) return "閲覧できないため出力できません";
      if (!this.enemySheet || !this.enemySheet.ID) return "エネミーデータを読み込み中です";
      if (!this.isDx3EnemyPublic(this.enemySheet.is_public)) return "非公開エネミーのチャパレ/駒出力は閲覧ページからは使えません";
      return "";
    },
    dx3EnemyViewCommands() {
      return this.dx3EnemyViewCanExport ? this.buildDx3EnemyCommands() : "";
    },
    dx3EnemyViewHtml() {
      return this.buildDx3EnemyViewHtml();
    },
    availableBulkTimingOptions() {
      const options = [
        { key: "major", label: "メジャー" },
        { key: "minor", label: "マイナー" },
        { key: "reaction", label: "リアクション" },
        { key: "setup", label: "セットアップ" },
        { key: "initiative", label: "イニシアチブ" },
        { key: "auto", label: "オート" },
        { key: "constant", label: "常時" },
      ];
      const allEffects = [...this.effects, ...this.easyEffects].filter((effect) => effect && effect.name);
      return options.filter((option) =>
        allEffects.some(
          (effect) =>
            this.normalizeTimingForBulkSelect(effect.timing) === option.key &&
            !this.isEffectDisabled(effect)
        )
      );
    },
    effectXp() {
      return this.effects.reduce((t, e) => {
        if (e.level > 0 && !this.isEssentialEffect(e.name)) {
          return (
            t + (Number(e.level) === 1 ? 15 : 15 + (Number(e.level) - 1) * 5)
          );
        }
        return t;
      }, 0);
    },
    easyEffectXp() {
      return this.easyEffects.reduce(
        (t, e) => (e.level > 0 ? t + Number(e.level) * 2 : t),
        0
      );
    },
    itemXp() {
      return this.items.reduce(
        (total, item) => total + (Number(item.xp) || 0),
        0
      );
    },
    usedXp() {
      return this.effectXp + this.easyEffectXp + this.itemXp;
    },
    processedCombos() {
      // 同名が複数あるときは従来の find と同じく先頭を採用する。
      const indexByName = (rows) => {
        const index = new Map();
        for (const row of rows) {
          if (row && !index.has(row.name)) index.set(row.name, row);
        }
        return index;
      };
      const effectsByName = indexByName([...this.effects, ...this.easyEffects]);
      const itemsByName = indexByName(this.items);

      const calculateBaseCombo = (combo) => {
        const comboLevelBonus = combo.comboLevelBonus || 0;

        const getSourcesFromCombo = (c) => {
          const sources = [];
          const names = new Set();
          (c.effectNames || []).forEach((effectData) => {
            const name =
              typeof effectData === "string" ? effectData : effectData.name;
            if (name && !names.has(name)) {
              const effect = effectsByName.get(name);
              if (effect) {
                sources.push({ ...effect, sourceType: "effect" });
                names.add(name);
              }
            }
          });
          (c.itemNames || []).forEach((itemData) => {
            const name =
              typeof itemData === "string" ? itemData : itemData.name;
            if (name && !names.has(name)) {
              const item = itemsByName.get(name);
              if (item) {
                sources.push({ ...item, sourceType: "item" });
                names.add(name);
              }
            }
          });
          return sources;
        };

        const allSelectedSources = getSourcesFromCombo(combo);

        // ★★★ 追加: リミット(侵蝕率制限)の計算ロジック ★★★
        let maxLimitVal = 0;
        allSelectedSources.forEach((s) => {
          if (!s.limit) return;
          // "↓"や"下"を含まず、数字+"%"を含むものを抽出 (例: 80%, 100%)
          if (
            s.limit.includes("%") &&
            !s.limit.includes("↓") &&
            !s.limit.includes("下")
          ) {
            const match = s.limit.match(/(\d+)%/);
            if (match) {
              const val = parseInt(match[1], 10);
              if (!isNaN(val) && val > maxLimitVal) {
                maxLimitVal = val;
              }
            }
          }
        });
        const maxLimit = maxLimitVal > 0 ? `${maxLimitVal}%` : null;
        // ★★★ 追加終わり ★★★

        const relevantEffects = allSelectedSources.filter(
          (s) => s.sourceType === "effect"
        );
        const relevantItems = allSelectedSources.filter(
          (s) => s.sourceType === "item"
        );

        const calcResult = (valueKey, sources) => {
          let totalDice = 0;
          let totalFixed = 0;
          const breakdown = [];

          const processSource = (source) => {
            if (!source.values?.[valueKey]) return;
            const effectiveLevel =
              (Number(source.level) || 0) + comboLevelBonus;

            let finalValue;
            if (valueKey === "dice") {
              const baseDice = Number(source.values.dice.base) || 0;
              const perLevelDice = Number(source.values.dice.perLevel) || 0;
              finalValue = {
                dice: baseDice + effectiveLevel * perLevelDice,
                fixed: 0,
              };
            } else {
              const baseParsed = this.evaluateDiceString(
                String(source.values[valueKey].base || "0")
              );
              const perLevelParsed = this.evaluateDiceString(
                String(source.values[valueKey].perLevel || "0")
              );
              finalValue = {
                dice: baseParsed.dice + effectiveLevel * perLevelParsed.dice,
                fixed: baseParsed.fixed + effectiveLevel * perLevelParsed.fixed,
              };
            }

            if (valueKey === "attack" && source.values.attack && !this.isZeroLike(source.values.attack.max)) {
              const maxValue = Number(source.values.attack.max);
              if (Number.isFinite(maxValue) && finalValue.dice === 0 && finalValue.fixed > maxValue) {
                finalValue.fixed = maxValue;
              }
            }

            if (finalValue.dice !== 0 || finalValue.fixed !== 0) {
              totalDice += finalValue.dice;
              totalFixed += finalValue.fixed;
              breakdown.push(
                `${source.name}(Lv${effectiveLevel}): ${this.formatDiceString(
                  finalValue
                )}`
              );
            }
          };

          sources.forEach(processSource);

          return {
            dice: totalDice,
            fixed: totalFixed,
            breakdown: breakdown.join("\n"),
          };
        };

        const diceResult = calcResult("dice", relevantEffects);
        const achieveResult = calcResult("achieve", relevantEffects);
        const atkResult = calcResult("attack", allSelectedSources);
        const accuracyResult = calcResult("accuracy", relevantItems);

        let critCorrectionTotal = 0;
        let critMinLimit = 10;
        const critBreakdown = [];
        allSelectedSources.forEach((source) => {
          this.migrateLegacyCritValue(source);
          if (!source.values?.crit) return;
          const effectiveLevel = source.level
            ? (Number(source.level) || 0) + comboLevelBonus
            : 0;
          const base = Number(source.values.crit.base) || 0;
          const perLevel = Number(source.values.crit.perLevel) || 0;
          const min = Number(source.values.crit.min) || 10;
          const correction = base + effectiveLevel * perLevel;
          if (correction !== 0) {
            critCorrectionTotal += correction;
            if (correction < 0) critMinLimit = Math.min(critMinLimit, min);
            const sourceValue = Math.max(10 + correction, min);
            critBreakdown.push(`${source.name}: ${correction >= 0 ? "+" : ""}${correction}（単体C${sourceValue} / 下限${min}）`);
          }
        });
        const critTotal = Math.max(10 + critCorrectionTotal, critMinLimit);

        const weaponAtk = this.evaluateDiceString(combo.atk_weapon || "0");
        const totalAtkDice = weaponAtk.dice + atkResult.dice;
        const totalAtkFixed = weaponAtk.fixed + atkResult.fixed;
        const atkBreakdown = [
          `武器ATK: ${this.formatDiceString(weaponAtk)}`,
          atkResult.breakdown,
        ].filter(Boolean);

        const totalDice = diceResult.dice + accuracyResult.dice;
        const totalAchieve = achieveResult.fixed + accuracyResult.fixed;

        return {
          ...combo,
          allSelectedSources: allSelectedSources, // ★これを追加
          maxLimit: maxLimit,
          baseValues: {
            dice: totalDice,
            achieve: totalAchieve,
            atkDice: totalAtkDice,
            atkFixed: totalAtkFixed,
            crit: critTotal,
            critCorrection: critCorrectionTotal,
            critMin: critMinLimit,
          },
          breakdowns: {
            dice: [diceResult.breakdown, accuracyResult.breakdown]
              .filter(Boolean)
              .join("\n"),
            achieve: [achieveResult.breakdown, accuracyResult.breakdown]
              .filter(Boolean)
              .join("\n"),
            atk: atkBreakdown.join("\n"),
            crit: critBreakdown.join("\n"),
          },
        };
      };

      const baseCombos = this.combos.map(calculateBaseCombo);
      const combosByName = indexByName(baseCombos);

      return baseCombos.map((comboData, index) => {
        const currentCombo = this.combos[index];
        const comboLevelBonus = currentCombo.comboLevelBonus || 0;

        let finalDice = comboData.baseValues.dice;
        let finalAchieve = comboData.baseValues.achieve;
        let finalAtkDice = comboData.baseValues.atkDice;
        let finalAtkFixed = comboData.baseValues.atkFixed;
        let finalCritCorrection = comboData.baseValues.critCorrection || 0;
        let finalCritMin = comboData.baseValues.critMin || 10;
        let finalCrit = Math.max(10 + finalCritCorrection, finalCritMin);

        let diceBreakdown = [comboData.breakdowns.dice];
        let achieveBreakdown = [comboData.breakdowns.achieve];
        let atkBreakdown = [comboData.breakdowns.atk];
        let critBreakdown = [comboData.breakdowns.crit];

        if (currentCombo.appliedBuffs) {
          currentCombo.appliedBuffs.forEach((buffName) => {
            const buffComboData = combosByName.get(buffName);
            if (buffComboData) {
              finalDice += buffComboData.baseValues.dice;
              finalAchieve += buffComboData.baseValues.achieve;
              finalAtkDice += buffComboData.baseValues.atkDice;
              finalAtkFixed += buffComboData.baseValues.atkFixed;
              finalCritCorrection += buffComboData.baseValues.critCorrection || 0;
              finalCritMin = Math.min(finalCritMin, buffComboData.baseValues.critMin || 10);
              finalCrit = Math.max(10 + finalCritCorrection, finalCritMin);
              diceBreakdown.push(buffComboData.breakdowns.dice);
              achieveBreakdown.push(buffComboData.breakdowns.achieve);
              atkBreakdown.push(buffComboData.breakdowns.atk);
              critBreakdown.push(buffComboData.breakdowns.crit);
            }
          });
        }
        // ここで最終的な表示用の値を計算
        // const allSelectedSources = this._getRelevantEffects(currentCombo.effectNames); // ★この行を削除またはコメントアウト

        const allSelectedSources = comboData.allSelectedSources; // ★これを追加

        const normalizeTiming = (t) => {
          if (!t) return "-";
          let norm = t.replace(/[\s　]+/g, "");
          // "リアクション" が "リ" になってしまうのを防ぐ
          if (norm === "リアクション") return "リアクション";

          norm = norm.replace("アクション", "").replace("プロセス", "");
          if (norm.includes("メジャー") && norm.includes("リア")) {
            return "メジャー／リア";
          }
          return norm;
        };

        const getPriorityValue = (prop, defaultValue) => {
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
            if (
              allSelectedSources.some((s) => {
                const val = s[prop];
                return (prop === "timing" ? normalizeTiming(val) : val) === p;
              })
            )
              return p;
          }
          const firstValid = allSelectedSources.find(
            (s) => s[prop] && s[prop] !== "-"
          );
          if (!firstValid) return defaultValue;

          const val = firstValid[prop];
          return prop === "timing" ? normalizeTiming(val) : val;
        };

        const timing =
          currentCombo.timingMode === "auto"
            ? getPriorityValue("timing", "-")
            : normalizeTiming(currentCombo.manualTiming);
        const range =
          currentCombo.rangeMode === "auto"
            ? getPriorityValue("range", "-")
            : currentCombo.manualRange;
        const target =
          currentCombo.targetMode === "auto"
            ? getPriorityValue("target", "-")
            : currentCombo.manualTarget;

        const totalCost = allSelectedSources.reduce(
          (acc, s) => acc + (Number(s.cost) || 0),
          Number(currentCombo.cost_manual) || 0
        );
        const costBreakdown = allSelectedSources
          .map((s) => `${s.name}: ${s.cost || 0}`)
          .join("\n");

        const isMajorAction = [
          "メジャー",
          "メジャー／リア",
          "リアクション",
        ].includes(timing);

        const compositionText = allSelectedSources
          .map((s) => {
            const effectiveLevel =
              (Number(s.level) || 0) + (comboLevelBonus || 0);
            if (s.sourceType === "effect") {
              return `《${s.name}》Lv${effectiveLevel}`;
            } else if (s.sourceType === "item") {
              return `「${s.name}」`;
            }
            return s.name; // フォールバック
          })
          .join("、");

        // バフの表記を追加
        let fullCompositionText = compositionText;
        if (currentCombo.appliedBuffs && currentCombo.appliedBuffs.length > 0) {
          const buffText = currentCombo.appliedBuffs
            .map((b) => `[${b}]`)
            .join("+");
          fullCompositionText += (fullCompositionText ? "+" : "") + buffText;
        }

        const autoEffectText = allSelectedSources
          .map((s) => {
            // まずテキストを取得
            let rawText = s.effect || s.notes;

            // ★簡略化処理を実行
            let simplified = this.simplifyEffectText(rawText);

            // その後、[LV]などの計算処理を実行
            return this.evaluateEffectText(
              simplified,
              s.level,
              currentCombo.comboLevelBonus,
              currentCombo.enableAdvancedParsing
            );
          })
          .filter(Boolean)
          .join("\n");

        // --- チャットパレット生成ロジックを修正 ---

        const comboDisplayName = String(currentCombo.name || "").trim() || "コンボ名入れて！！！！";
        const line1 = `◆${comboDisplayName}`;
        const line2 = allSelectedSources
          .map((s) => {
            const baseLevel = Number(s.level) || 1;
            const bonusPart = comboLevelBonus > 0 ? `+${comboLevelBonus}` : "";
            return `《${s.name}》Lv${baseLevel}${bonusPart}`;
          })
          .join("+");
        const flavorText = String(currentCombo.flavor || "").trim();
        const line3 = flavorText ? `『${flavorText}』` : "";

        const mainEffect =
          allSelectedSources.find((s) =>
            ["メジャー", "リアクション", "メジャー／リア"].includes(s.timing)
          ) || allSelectedSources[0];
        const difficulty = mainEffect ? mainEffect.difficulty : "自動";
        const skill =
          currentCombo.baseAbility.skill ||
          (mainEffect ? mainEffect.skill : "-");

        // ▼▼▼ 変更: 能力値の決定ロジック (手動指定 > 技能からのマップ) ▼▼▼
        // 手動で指定されていればそれを、なければ技能から自動判別、それもなければデフォルト(肉体)
        const attributeName =
          currentCombo.baseAbility.statOverride ||
          this.getAbilityBySkill(skill) ||
          "肉体";
        const enemySkillDisplay = this.appMode === "enemy" && skill === "-" ? attributeName : skill;

        // 詳細情報（ヘッダー用）には計算結果を残す。
        // エネミー出力ではCSVテンプレートに合わせ、侵蝕値/難易度/達成値は省いて簡潔にする。
        const attackText = this.formatDiceString({
          dice: finalAtkDice,
          fixed: finalAtkFixed,
        });
        const details = this.appMode === "enemy"
          ? [
              `タイミング:${timing}`,
              `技能:${skill}`,
              `対象:${target}`,
              `射程:${range}`,
              `ATK:${attackText}`,
              `C値:${finalCrit}`,
            ].join("　")
          : [
              `侵蝕値:${totalCost}`,
              `タイミング:${timing}`,
              `技能:${enemySkillDisplay}`,
              `難易度:${difficulty}`,
              `対象:${target}`,
              `射程:${range}`,
              `攻撃力:${attackText}`,
              `達成値:${finalAchieve}`,
              `C値:${finalCrit}`,
            ].join("　");

        const effectDescription =
          currentCombo.effectDescriptionMode === "manual"
            ? currentCombo.manualEffectDescription
            : autoEffectText;

        const header = [line1, line2, line3, details, effectDescription]
          .filter(Boolean)
          .join("\n");

        // --- ダイス式の生成 ---
        // 要望: ({能力}+X)DX@C+{技能}+Y ◆コンボ名

        // 1. (能力値+侵蝕率D+ダイスボーナス)DX(C値)
        // ユーザー要望: ({精神}+{侵蝕率D}+0)DX7 の形式
        const commandVariable = (name) => {
          const value = String(name || "").trim();
          return value ? `{${value}}` : "";
        };

        let diceFormula = `(${commandVariable(attributeName)}+${commandVariable("侵蝕率D")}${
          finalDice >= 0 ? "+" : ""
        }${finalDice})DX${finalCrit}`;

        // 3. +{技能}
        if (skill !== "-") {
          diceFormula += this.appMode !== "enemy" && this.shouldUseZeroForBaseSkill(skill) ? "+0" : `+${commandVariable(skill)}`;
        }

        // 4. +達成値ボーナス
        if (finalAchieve !== 0) {
          diceFormula += `${finalAchieve >= 0 ? "+" : ""}${finalAchieve}`;
        }

        // 5. ◆コンボ名 (攻撃力などは含めない)
        diceFormula += this.appMode === "enemy" ? ` ${comboDisplayName}` : ` ◆${comboDisplayName}`;

        const comboEffects = indexByName(currentCombo.effectNames || []);
        const hiddenNames = allSelectedSources
          .filter(source => comboEffects.get(source.name)?.showInComboName === false)
          .map(source => source.name);
        const hasHiddenBuffs = hiddenNames.length > 0;
        const hiddenBuffsTooltip = hiddenNames.join(", ");


        return {
          ...comboData,
          totalDice: finalDice,
          totalAchieve: finalAchieve,
          totalAtk: this.formatDiceString({
            dice: finalAtkDice,
            fixed: finalAtkFixed,
          }),
          finalCrit: finalCrit,
          diceBreakdown: diceBreakdown.filter(Boolean).join("\n"),
          achieveBreakdown: achieveBreakdown.filter(Boolean).join("\n"),
          atkBreakdown: atkBreakdown.filter(Boolean).join("\n"),
          critBreakdown: critBreakdown.filter(Boolean).join("\n"),
          // 不足していたプロパティを追加
          timing,
          range,
          target,
          totalCost,
          costBreakdown,
          isMajorAction,
          compositionText: fullCompositionText,
          autoEffectText,
          hasHiddenBuffs,
          hiddenBuffsTooltip,
          chatPalette: {
            header,
            diceFormula,
          },
        };
      });
    },
    activeModalTabLabel() {
      const activeTab = this.modalTabs.find(
        (tab) => tab.key === this.activeModalTab
      );
      return activeTab ? activeTab.label : "";
    },
  },
  watch: {
    appMode(value) {
      if (value === "enemy") this.setupEnemyModeDefaults(false);
      if (value === "pc") this.effectFieldsEditable = false;
      this.$nextTick(() => {
        this.applyDx3EnemyViewMode();
        this.updateDocumentMetadata();
      });
    },
    dx3EnemyViewMode() {
      this.$nextTick(() => this.applyDx3EnemyViewMode());
    },
    dx3EnemyViewWide() {
      this.$nextTick(() => this.applyDx3EnemyViewMode());
    },
    dx3EnemyViewChatOpen() {
      this.$nextTick(() => this.applyDx3EnemyViewMode());
    },
    enemySheet: {
      handler() {
        this.setDataDirty();
        try { localStorage.setItem("dx3EnemiesAuthor", String(this.enemySheet.author || "").trim()); } catch (_e) {}
        this.updateDocumentMetadata();
      },
      deep: true,
    },
    "enemySheet.author"() {
      this.dx3EnemyPage = 1;
    },
    enemyData: { handler: "setDataDirty", deep: true },
    characterName() {
      this.setDataDirty();
      this.updateDocumentMetadata();
    },
    characterSyndromes: { handler: "setDataDirty", deep: true },
    characterAbilities: { handler: "setDataDirty", deep: true },
    pcScenarioCounterValues: { handler: "setDataDirty", deep: true },
    pcScenarioManualCounters: { handler: "setDataDirty", deep: true },
    pcScenarioCounterOverrides: { handler: "setDataDirty", deep: true },
    totalXp: { handler: "setDataDirty", deep: true },
    otherXp: { handler: "setDataDirty", deep: true },
    effects: {
      handler: function (newVal, oldVal) {
        this.handleEffectChange(newVal, oldVal);
        this.setDataDirty();
        this.syncAllData("effects", newVal);
      },
      deep: true,
    },
    easyEffects: {
      handler: function (newVal, oldVal) {
        this.handleEffectChange(newVal, oldVal);
        this.setDataDirty();
        this.syncAllData("easyEffects", newVal);
      },
      deep: true,
    },
    items: {
      handler: function (newVal, oldVal) {
        this.setDataDirty();
        this.syncAllData("items", newVal);
      },
      deep: true,
    },
    combos: {
      handler: function (newVal, oldVal) {
        this.setDataDirty();

        // 同期処理中であれば、再トリガーを防ぐ
        if (this.isSyncingComboLevel) return;

        // コンボの追加/削除時は同期処理を行わない
        if (!oldVal || newVal.length !== oldVal.length) return;

        let changedBonusValue = null;

        // 変更された comboLevelBonus を見つける
        for (let i = 0; i < newVal.length; i++) {
          if (newVal[i].comboLevelBonus !== oldVal[i].comboLevelBonus) {
            changedBonusValue = newVal[i].comboLevelBonus;
            break;
          }
        }

        // 変更が見つかった場合、他の全てのコンボにその値を適用する
        if (changedBonusValue !== null) {
          this.isSyncingComboLevel = true; // 同期処理開始
          this.$nextTick(() => {
            this.combos.forEach((combo, index) => {
              if (combo.comboLevelBonus !== changedBonusValue) {
                this.$set(
                  this.combos[index],
                  "comboLevelBonus",
                  changedBonusValue
                );
              }
            });
            this.isSyncingComboLevel = false; // 同期処理終了
          });
        }
      },
      deep: true,
    },
    characterSheetUrl: {
      handler: function (newVal, oldVal) {
        const normalizedUrl = this.normalizeCharacterSheetUrl(newVal);
        if (normalizedUrl && newVal !== normalizedUrl) {
          this.characterSheetUrl = normalizedUrl;
          return;
        }
        this.setDataDirty();
        this.generateShareUrl();
      },
    },
    enemySearch() {
      this.dx3EnemyPage = 1;
    },
    enemySearchField() {
      this.dx3EnemyPage = 1;
    },
    dx3EnemyPageSize() {
      this.dx3EnemyPage = 1;
    },
    "editingEffect.values.attack": {
      handler(newValue, oldValue) {
        if (
          this.editingEffectType === "item" &&
          this.editingEffect &&
          newValue
        ) {
          this.updateAttackFormula(this.editingEffect);
        }
      },
      deep: true,
    },
    "editingEffect.values.accuracy": {
      handler(newValue, oldValue) {
        if (
          this.editingEffectType === "item" &&
          this.editingEffect &&
          newValue
        ) {
          this.updateAccuracyFormula(this.editingEffect);
        }
      },
      deep: true,
    },
    "editingEffect.values.guard": {
      handler(newValue, oldValue) {
        if (
          this.editingEffectType === "item" &&
          this.editingEffect &&
          newValue
        ) {
          this.updateGuardFormula(this.editingEffect);
        }
      },
      deep: true,
    },
  },
  updated() {
    this.$nextTick(() => {
      this.adjustAllTextareaHeights();
    });
  },
  methods: {
    updateDocumentMetadata() {
      if (typeof document === "undefined") return;
      const isEnemy = this.appMode === "enemy";
      const name = String(isEnemy ? this.enemySheet?.name : this.characterName || "").trim();
      const baseTitle = isEnemy ? "DX3 エネミーシート - 卓スタダ" : "DX3 コンボジェネレーター - 卓スタダ";
      const title = name ? `${name} - ${baseTitle}` : baseTitle;
      document.title = title;
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute("content", title);
      const ogDescription = document.querySelector('meta[property="og:description"]');
      if (ogDescription && name) {
        ogDescription.setAttribute("content", isEnemy ? `${name}のDX3エネミーシートです。` : `${name}のDX3コンボジェネレーターです。`);
      }
    },
    getEnemiesSharedApi() {
      return (typeof window !== "undefined" && (window.EnemiesShared || window.NechronicaShared)) || {};
    },
    ensureEnemiesShared() {
      if (this.getEnemiesSharedApi().buildApiUrl) return Promise.resolve();
      if (window.__dx3EnemiesSharedPromise) return window.__dx3EnemiesSharedPromise;
      window.__dx3EnemiesSharedPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "js/enemies-shared.js";
        script.async = true;
        script.addEventListener("load", resolve, { once: true });
        script.addEventListener("error", () => reject(new Error("共有エネミー機能の読み込みに失敗しました。")), { once: true });
        document.head.appendChild(script);
      });
      return window.__dx3EnemiesSharedPromise;
    },
    formatDx3EnemyListTime(value) {
      const shared = this.getEnemiesSharedApi();
      return shared && typeof shared.formatDateTime === "function"
        ? shared.formatDateTime(value, { emptyValue: "-", fallbackRawOnInvalid: false })
        : String(value || "-").replace(/\sGMT[\s\S]*$/, "");
    },
    isDx3EnemyPublic(value) {
      const shared = this.getEnemiesSharedApi();
      return shared && typeof shared.normalizePublicFlag === "function"
        ? shared.normalizePublicFlag(value, true)
        : !(value === false || String(value).toLowerCase() === "false" || String(value) === "0");
    },
    showDx3EnemyToast(message, kind = "info") {
      const shared = this.getEnemiesSharedApi();
      if (shared && typeof shared.showToast === "function") {
        shared.showToast(String(message || ""), {
          kind,
          id: "copyToast",
          className: "copy-toast",
          errorClass: "is-error",
          showClass: "is-show",
          duration: 1800,
        });
        return;
      }
      if (message) console[kind === "error" ? "warn" : "log"](message);
    },
    escapeHtml(value) {
      return String(value == null ? "" : value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    },
    nl2br(value) {
      return this.escapeHtml(value).replace(/\r?\n/g, "<br>");
    },
    getDx3EnemyUrlId() {
      try {
        const params = new URLSearchParams(window.location.search);
        return String(params.get("id") || params.get("enemy") || params.get("enemyId") || "").trim();
      } catch (_e) {
        return "";
      }
    },
    buildDx3EnemyViewUrl(enemyId, edit = false) {
      const id = String(enemyId || "").trim();
      if (!id) return "";
      const url = new URL(window.location.href);
      url.searchParams.set("id", id);
      url.searchParams.delete("enemy");
      url.searchParams.delete("enemyId");
      if (edit) url.searchParams.set("mode", "edit");
      else url.searchParams.delete("mode");
      url.hash = "";
      return url.toString();
    },
    applyDx3EnemyViewMode() {
      const active = !!this.dx3EnemyViewMode;
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("is-dx3-enemy-view-boot", active);
        document.body.classList.toggle("is-enemy-view-mode", active);
        document.body.classList.toggle("is-enemy-view-wide", active && !!this.dx3EnemyViewWide);
        document.body.classList.toggle("is-enemy-view-chat-open", active && !!this.dx3EnemyViewChatOpen);
        if (active) document.body.dataset.noSidemenu = "1";
        else if (document.body.dataset.noSidemenu === "1") delete document.body.dataset.noSidemenu;
      }
    },
    switchAppMode(mode) {
      if (mode !== "pc" && mode !== "enemy") return;
      this.appMode = mode;
      if (mode === "enemy") {
        this.setupEnemyModeDefaults(false);
        this.ensureEnemiesShared().then(() => this.loadDx3EnemyList()).catch((error) => {
          console.warn("DX3 enemy list load failed", error);
        });
      } else {
        this.effectFieldsEditable = false;
        this.generateShareUrl();
      }
    },
    getErosionDice(erosion) {
      const n = Number(erosion);
      if (!Number.isFinite(n)) return 0;
      if (n < 60) return 0;
      if (n < 80) return 1;
      if (n < 100) return 2;
      if (n < 130) return 3;
      if (n < 160) return 4;
      if (n < 190) return 4;
      if (n < 220) return 5;
      if (n < 260) return 5;
      if (n < 300) return 6;
      return 7;
    },
    createDefaultLoisRow(status = "lois") {
      return { status, name: "", pos: "", neg: "", primary: "none" };
    },
    normalizeLoisRows(rows = []) {
      return (Array.isArray(rows) ? rows : [])
        .map((row) => this.normalizeLoisRow(row))
        .filter((row) => row.name)
        .slice(0, this.loisMaxRows || 7);
    },
    normalizeLoisRow(row = {}) {
      return {
        status: this.normalizeLoisStatus((row && row.status) || "lois"),
        name: String((row && row.name) || "").trim(),
        pos: String((row && (row.pos || row.positive || row.roicePos)) || "").trim(),
        neg: String((row && (row.neg || row.negative || row.roiceNeg)) || "").trim(),
        primary: this.normalizeLoisPrimary(row && (row.primary || row.mainEmotion || row.stronger)),
      };
    },
    isEmotionlessLoisStatus(status) {
      return this.normalizeLoisStatus(status) === "dlois";
    },
    visibleLoisStatusOptions() {
      return (Array.isArray(this.loisStatusOptions) ? this.loisStatusOptions : [])
        .filter((option) => Number(this.loisCounts[option.key] || 0) > 0);
    },
    normalizeLoisStatus(status) {
      const raw = String(status || "").trim().replace(/\ufe0f/g, "");
      const byIcon = {
        "😀": "lois",
        "📖": "scenarioLois",
        "💥": "dlois",
        "😡": "titus",
        "⚫": "sublimation",
        "●": "sublimation",
        "💕": "slois",
        "❤": "slois",
        "♥": "slois",
      };
      if (byIcon[raw]) return byIcon[raw];
      const compact = raw.toLowerCase().replace(/[\s　／/・:：]+/g, "");
      if (compact.includes("シナリオロイス") || compact.includes("ｼﾅﾘｵﾛｲｽ") || compact === "scenariolois") return "scenarioLois";
      if (compact.includes("dロイス") || compact.includes("ｄロイス") || compact === "dlois") return "dlois";
      if (compact.includes("タイタス") || compact === "titus") return "titus";
      if (compact.includes("昇華") || compact === "sublimation") return "sublimation";
      if (compact.includes("sロイス") || compact.includes("ｓロイス") || compact === "slois") return "slois";
      return "lois";
    },
    normalizeLoisPrimary(value) {
      const raw = String(value || "").trim().toLowerCase();
      if (["pos", "positive", "p", "表", "ポジティブ", "陽", "〇pos", "○pos", "◯pos"].includes(raw)) return "pos";
      if (["neg", "negative", "n", "裏", "ネガティブ", "陰", "〇neg", "○neg", "◯neg"].includes(raw)) return "neg";
      return "none";
    },
    loisStatusIcon(status, primary = "none") {
      const normalized = this.normalizeLoisStatus(status);
      const option = this.loisStatusOptions.find((item) => item.key === normalized) || this.loisStatusOptions[0];
      return option.icon;
    },
    loisStatusLabel(status) {
      const option = this.loisStatusOptions.find((item) => item.key === this.normalizeLoisStatus(status));
      return option ? `${option.icon} ${option.label}` : "😀 ロイス";
    },
    formatLoisEmotionText(row = {}) {
      if (this.isEmotionlessLoisStatus(row.status)) return "";
      const pos = String(row.pos || "").trim();
      const neg = String(row.neg || "").trim();
      if (!pos && !neg) return "";
      const primary = this.normalizeLoisPrimary(row.primary);
      const posText = pos ? `${primary === "pos" ? "〇" : ""}${pos}` : "";
      const negText = neg ? `${primary === "neg" ? "〇" : ""}${neg}` : "";
      if (posText && negText) return `${posText}/${negText}`;
      return posText || negText;
    },
    formatLoisRowText(row = {}) {
      const normalized = this.normalizeLoisRow(row);
      const icon = this.loisStatusIcon(normalized.status, normalized.primary);
      const emotion = this.formatLoisEmotionText(normalized);
      return `${icon}：${normalized.name}${emotion ? `　${emotion}` : ""}`;
    },
    formatLoisLineText(row = {}, index = 0) {
      return `${Number(index) + 1}. ${this.formatLoisRowText(row)}`;
    },
    addLoisRow(status = "lois") {
      if (!Array.isArray(this.loisRows)) this.loisRows = [];
      if (this.loisRows.length >= (this.loisMaxRows || 7)) {
        this.showStatus("ロイス枠は最大7枠です。", true);
        return;
      }
      this.loisRows.push(this.createDefaultLoisRow(status));
    },
    removeLoisRow(index) {
      this.loisRows.splice(index, 1);
    },
    applyLoisEmotion(row, key, value) {
      if (!row) return;
      this.$set(row, key, String(value || ""));
    },
    escapeLoisRegExp(value) {
      return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    },
    parseLoisNameAndEmotions(raw = "", fallbackPrimary = "none") {
      let text = String(raw || "").trim();
      let primary = this.normalizeLoisPrimary(fallbackPrimary);
      let pos = "";
      let neg = "";
      if (!/[／/]/.test(text)) return { name: text, pos, neg, primary };

      const parts = text.split(/[／/]/);
      const negRaw = parts.pop().trim();
      const left = parts.join("/").trim();
      const posOptions = [...(this.loisPositiveOptions || [])].sort((a, b) => String(b).length - String(a).length);
      const negOptions = [...(this.loisNegativeOptions || [])].sort((a, b) => String(b).length - String(a).length);
      const posPattern = posOptions.map((value) => this.escapeLoisRegExp(value)).join("|");
      const negPattern = negOptions.map((value) => this.escapeLoisRegExp(value)).join("|");

      let name = left;
      if (posPattern) {
        const posMatch = left.match(new RegExp(`^(.*?)[\\s　]+([〇○◯]?\\s*(?:${posPattern}))$`));
        if (posMatch) {
          name = String(posMatch[1] || "").trim();
          pos = String(posMatch[2] || "").trim();
        }
      }
      if (!pos) {
        const fallbackPosMatch = left.match(/^(.*?)[\s　]+([〇○◯]?\s*[^／/]+)$/);
        if (fallbackPosMatch) {
          name = String(fallbackPosMatch[1] || "").trim();
          pos = String(fallbackPosMatch[2] || "").trim();
        }
      }

      if (negPattern) {
        const negMatch = negRaw.match(new RegExp(`^([〇○◯]?\\s*(?:${negPattern}))$`));
        if (negMatch) neg = String(negMatch[1] || "").trim();
      }
      if (!neg) neg = negRaw;

      if (/^[〇○◯]/.test(pos)) {
        primary = "pos";
        pos = pos.replace(/^[〇○◯]\s*/, "");
      }
      if (/^[〇○◯]/.test(neg)) {
        primary = "neg";
        neg = neg.replace(/^[〇○◯]\s*/, "");
      }
      return { name: name || text, pos, neg, primary };
    },
    importLoisText() {
      const lines = String(this.loisImportText || "").split(/\r?\n/);
      const parsed = [];
      const maxRows = this.loisMaxRows || 7;
      const iconPattern = "😀|📖|💥|😡|⚫|●|💕|❤|♥|😈";
      const statusWordPattern = "シナリオロイス|ｼﾅﾘｵﾛｲｽ|Dロイス|Ｄロイス|タイタス|昇華|Sロイス|Ｓロイス|Eロイス|Ｅロイス|ロイス";
      lines.forEach((line) => {
        if (parsed.length >= maxRows) return;
        let text = String(line || "").trim();
        if (!text) return;
        text = text.replace(/\ufe0f/g, "");
        if (/コードネーム|ワークス|カヴァー|カバー/.test(text)) return;
        if (/ロイス\s*[／/]/.test(text) && /タイタス/.test(text)) return;

        let match = text.match(new RegExp(`^(?:\\d+[\\.．]\\s*)?(${iconPattern})\\s*[：:：]\\s*(.+)$`));
        if (!match) {
          match = text.match(new RegExp(`^(?:\\d+[\\.．]\\s*)?(${statusWordPattern})\\s*[：:：]\\s*(.+)$`, "i"));
        }
        if (!match) {
          match = text.match(new RegExp(`^(?:\\d+[\\.．]\\s*)?(${iconPattern})\\s+(.+)$`));
        }
        if (!match) return;

        const statusRaw = match[1];
        const parsedBody = this.parseLoisNameAndEmotions(match[2], "none");
        if (!parsedBody.name) return;
        parsed.push({
          status: this.normalizeLoisStatus(statusRaw),
          name: parsedBody.name,
          pos: parsedBody.pos,
          neg: parsedBody.neg,
          primary: parsedBody.primary,
        });
      });
      if (!parsed.length) {
        this.showStatus("ロイス行を読み取れませんでした。", true);
        return;
      }
      this.loisRows = parsed.slice(0, maxRows);
      this.showStatus(`ロイス欄を${this.loisRows.length}件取り込みました。`);
    },
    getScenarioCounterKey(type, source, index) {
      const name = String((source && source.name) || "").trim() || `row${index + 1}`;
      return `${type}:${name}:${index}`;
    },
    toFullWidthKana(value) {
      const map = {
        "ｱ": "ア", "ｲ": "イ", "ｳ": "ウ", "ｴ": "エ", "ｵ": "オ",
        "ｶ": "カ", "ｷ": "キ", "ｸ": "ク", "ｹ": "ケ", "ｺ": "コ",
        "ｻ": "サ", "ｼ": "シ", "ｽ": "ス", "ｾ": "セ", "ｿ": "ソ",
        "ﾀ": "タ", "ﾁ": "チ", "ﾂ": "ツ", "ﾃ": "テ", "ﾄ": "ト",
        "ﾅ": "ナ", "ﾆ": "ニ", "ﾇ": "ヌ", "ﾈ": "ネ", "ﾉ": "ノ",
        "ﾊ": "ハ", "ﾋ": "ヒ", "ﾌ": "フ", "ﾍ": "ヘ", "ﾎ": "ホ",
        "ﾏ": "マ", "ﾐ": "ミ", "ﾑ": "ム", "ﾒ": "メ", "ﾓ": "モ",
        "ﾔ": "ヤ", "ﾕ": "ユ", "ﾖ": "ヨ",
        "ﾗ": "ラ", "ﾘ": "リ", "ﾙ": "ル", "ﾚ": "レ", "ﾛ": "ロ",
        "ﾜ": "ワ", "ｦ": "ヲ", "ﾝ": "ン",
        "ｧ": "ァ", "ｨ": "ィ", "ｩ": "ゥ", "ｪ": "ェ", "ｫ": "ォ",
        "ｯ": "ッ", "ｬ": "ャ", "ｭ": "ュ", "ｮ": "ョ",
        "ｰ": "ー", "･": "・",
      };
      let text = String(value || "");
      text = text.replace(/[ｦ-ﾟ]/g, (ch) => map[ch] || ch);
      text = text
        .replace(/カﾞ/g, "ガ").replace(/キﾞ/g, "ギ").replace(/クﾞ/g, "グ").replace(/ケﾞ/g, "ゲ").replace(/コﾞ/g, "ゴ")
        .replace(/サﾞ/g, "ザ").replace(/シﾞ/g, "ジ").replace(/スﾞ/g, "ズ").replace(/セﾞ/g, "ゼ").replace(/ソﾞ/g, "ゾ")
        .replace(/タﾞ/g, "ダ").replace(/チﾞ/g, "ヂ").replace(/ツﾞ/g, "ヅ").replace(/テﾞ/g, "デ").replace(/トﾞ/g, "ド")
        .replace(/ハﾞ/g, "バ").replace(/ヒﾞ/g, "ビ").replace(/フﾞ/g, "ブ").replace(/ヘﾞ/g, "ベ").replace(/ホﾞ/g, "ボ")
        .replace(/ハﾟ/g, "パ").replace(/ヒﾟ/g, "ピ").replace(/フﾟ/g, "プ").replace(/ヘﾟ/g, "ペ").replace(/ホﾟ/g, "ポ")
        .replace(/ウﾞ/g, "ヴ");
      return text;
    },
    getScenarioCounterMax(source) {
      if (!source) return 0;
      const rawText = [source.limit, source.effect, source.notes, source.source]
        .map((value) => String(value || ""))
        .filter(Boolean)
        .join(" ");
      const text = this.toFullWidthKana(rawText);
      if (!text || !/シナリオ/.test(text)) return 0;
      const level = Math.max(0, Number(source.level) || 0);
      if (/(?:\[?\s*L[Vv]\s*\]?|ＬＶ|Lv|LV|レベル)\s*回/.test(text)) {
        return Math.max(1, level);
      }
      const match = text.match(/(?:シナリオ[^0-9０-９]{0,12}|1シナリオ[^0-9０-９]{0,12})([0-9０-９]+)\s*回|([0-9０-９]+)\s*回[^。\n]{0,12}シナリオ/);
      const raw = match ? (match[1] || match[2]) : "";
      if (raw) {
        const n = Number(String(raw).replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)));
        if (Number.isFinite(n) && n > 0) return Math.trunc(n);
      }
      return 0;
    },
    getDetectedPcScenarioCounters() {
      const lists = [
        { type: "effect", label: "エフェクト", rows: Array.isArray(this.effects) ? this.effects : [] },
        { type: "easyEffect", label: "イージー", rows: Array.isArray(this.easyEffects) ? this.easyEffects : [] },
        { type: "item", label: "アイテム", rows: Array.isArray(this.items) ? this.items : [] },
      ];
      const detected = [];
      lists.forEach((listInfo) => {
        listInfo.rows.forEach((source, index) => {
          const max = this.getScenarioCounterMax(source);
          const name = String((source && source.name) || "").trim();
          if (!name || !max) return;
          const key = this.getScenarioCounterKey(listInfo.type, source, index);
          detected.push({
            key,
            type: listInfo.type,
            sourceLabel: listInfo.label,
            sourceIndex: index,
            name,
            level: Number((source && source.level) || 0),
            max,
            value: this.pcScenarioCounterCurrent(key, max),
            memo: `${listInfo.label} Lv${Number((source && source.level) || 0)}`,
            manual: false,
          });
        });
      });
      return detected;
    },
    normalizePcScenarioCounterOverrides(value = {}) {
      const src = value && typeof value === "object" ? value : {};
      const result = {};
      Object.keys(src).forEach((key) => {
        const row = src[key] && typeof src[key] === "object" ? src[key] : {};
        const maxRaw = Number(row.max ?? row.count);
        result[key] = {
          hidden: !!row.hidden,
          memo: row.memo === undefined ? undefined : String(row.memo || ""),
          name: row.name === undefined ? undefined : String(row.name || ""),
          max: Number.isFinite(maxRaw) && maxRaw > 0 ? Math.trunc(maxRaw) : undefined,
          order: Number.isFinite(Number(row.order)) ? Number(row.order) : undefined,
        };
      });
      return result;
    },
    getPcScenarioCounterOverride(key) {
      const map = this.pcScenarioCounterOverrides && typeof this.pcScenarioCounterOverrides === "object"
        ? this.pcScenarioCounterOverrides
        : {};
      return map[String(key || "")] || {};
    },
    setPcScenarioCounterOverride(key, patch = {}) {
      const k = String(key || "");
      if (!k) return;
      if (!this.pcScenarioCounterOverrides || typeof this.pcScenarioCounterOverrides !== "object") {
        this.pcScenarioCounterOverrides = {};
      }
      const current = this.getPcScenarioCounterOverride(k);
      this.$set(this.pcScenarioCounterOverrides, k, { ...current, ...patch });
    },
    getPcScenarioCounterOrder(key, fallback = 0) {
      const order = Number(this.getPcScenarioCounterOverride(key).order);
      return Number.isFinite(order) ? order : fallback;
    },
    getPcScenarioCounterName(counter = {}) {
      if (counter.manual) {
        const row = this.pcScenarioManualCounters[counter.sourceIndex];
        return String((row && row.name) || "");
      }
      const override = this.getPcScenarioCounterOverride(counter.key);
      return override.name !== undefined ? String(override.name || "") : String(counter.name || "");
    },
    setPcScenarioCounterName(counter = {}, value = "") {
      if (counter.manual) {
        const row = this.pcScenarioManualCounters[counter.sourceIndex];
        if (row) this.$set(row, "name", String(value || ""));
        return;
      }
      this.setPcScenarioCounterOverride(counter.key, { name: String(value || "") });
    },
    getPcScenarioCounterCount(counter = {}) {
      if (counter.manual) {
        const row = this.pcScenarioManualCounters[counter.sourceIndex];
        return this.normalizePcScenarioManualCounter(row, counter.sourceIndex).max;
      }
      const override = this.getPcScenarioCounterOverride(counter.key);
      const overrideMax = Number(override.max);
      if (Number.isFinite(overrideMax) && overrideMax > 0) return Math.trunc(overrideMax);
      const raw = Number(counter.max ?? counter.value ?? 1);
      return Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : 1;
    },
    setPcScenarioCounterCount(counter = {}, value = "") {
      const raw = Number(value);
      const n = Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : 1;
      if (counter.manual) {
        const row = this.pcScenarioManualCounters[counter.sourceIndex];
        if (row) {
          this.$set(row, "max", n);
          this.$set(row, "current", n);
        }
        return;
      }
      this.setPcScenarioCounterOverride(counter.key, { max: n });
      this.$set(this.pcScenarioCounterValues, counter.key, n);
    },
    getPcScenarioCounterMemo(counter = {}) {
      if (counter.manual) {
        const row = this.pcScenarioManualCounters[counter.sourceIndex];
        return String((row && row.memo) || "");
      }
      const override = this.getPcScenarioCounterOverride(counter.key);
      return override.memo !== undefined ? String(override.memo || "") : String(counter.memo || "");
    },
    setPcScenarioCounterMemo(counter = {}, value = "") {
      if (counter.manual) {
        const row = this.pcScenarioManualCounters[counter.sourceIndex];
        if (row) this.$set(row, "memo", String(value || ""));
        return;
      }
      this.setPcScenarioCounterOverride(counter.key, { memo: String(value || "") });
    },
    createDefaultPcScenarioManualCounter() {
      const id = `manual:${Date.now()}:${Math.floor(Math.random() * 1000)}`;
      return { id, name: "", current: 1, max: 1, memo: "" };
    },
    normalizePcScenarioManualCounter(row = {}, index = 0) {
      const maxRaw = Number((row && (row.max ?? row.count ?? row.current)));
      const max = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.trunc(maxRaw) : 1;
      return {
        id: String((row && row.id) || `manual:${index}`),
        name: String((row && row.name) || "").trim(),
        current: max,
        max,
        memo: String((row && row.memo) || "").trim(),
      };
    },
    normalizePcScenarioManualCounters(rows = []) {
      return (Array.isArray(rows) ? rows : [])
        .map((row, index) => this.normalizePcScenarioManualCounter(row, index))
        .filter((row) => row.name || row.memo || row.max || row.current);
    },
    addPcScenarioManualCounter() {
      if (!Array.isArray(this.pcScenarioManualCounters)) this.pcScenarioManualCounters = [];
      this.pcScenarioManualCounters.push(this.createDefaultPcScenarioManualCounter());
      this.$nextTick(() => {
        const rows = this.$el ? this.$el.querySelectorAll("#pcScenarioResourcesTable tr.is-manual-counter input[type='text']") : [];
        const last = rows && rows.length ? rows[rows.length - 1] : null;
        if (last && typeof last.focus === "function") last.focus();
      });
    },
    removePcScenarioManualCounter(index) {
      this.pcScenarioManualCounters.splice(index, 1);
    },
    removePcScenarioCounter(counter = {}) {
      if (counter.manual) {
        this.removePcScenarioManualCounter(counter.sourceIndex);
        return;
      }
      this.setPcScenarioCounterOverride(counter.key, { hidden: true });
    },
    pcScenarioCounterCurrent(counterOrKey, max) {
      if (counterOrKey && typeof counterOrKey === "object") {
        return this.getPcScenarioCounterCount(counterOrKey);
      }
      const key = String(counterOrKey || "");
      const override = this.getPcScenarioCounterOverride(key);
      const overrideMax = Number(override.max);
      if (Number.isFinite(overrideMax) && overrideMax > 0) return Math.trunc(overrideMax);
      const raw = this.pcScenarioCounterValues && this.pcScenarioCounterValues[key];
      const value = raw === undefined || raw === null || raw === "" ? Number(max) : Number(raw);
      if (!Number.isFinite(value) || value <= 0) return Number(max) || 1;
      return Math.trunc(value);
    },
    setPcScenarioCounterValue(counterOrKey, value, max) {
      const counter = counterOrKey && typeof counterOrKey === "object" ? counterOrKey : null;
      if (counter) {
        this.setPcScenarioCounterCount(counter, value);
        return;
      }
      const key = String(counterOrKey || "");
      const raw = Number(value);
      const n = Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : 1;
      this.setPcScenarioCounterOverride(key, { max: n });
      this.$set(this.pcScenarioCounterValues, key, n);
    },
    normalizeManualCounterMax(index) {
      const row = this.pcScenarioManualCounters[index];
      if (!row) return;
      const normalized = this.normalizePcScenarioManualCounter(row, index);
      this.$set(row, "max", normalized.max);
      this.$set(row, "current", normalized.max);
    },
    movePcScenarioCounter(counter = {}, direction = 0) {
      const rows = this.pcScenarioCounters;
      const keys = rows.map((row) => row.key);
      const currentIndex = keys.indexOf(counter.key);
      const nextIndex = currentIndex + Number(direction || 0);
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= keys.length) return;
      const moved = [...keys];
      const [item] = moved.splice(currentIndex, 1);
      moved.splice(nextIndex, 0, item);
      moved.forEach((key, index) => this.setPcScenarioCounterOverride(key, { order: index }));
    },
    startPcScenarioCounterDrag(event, index) {
      const counter = this.pcScenarioCounters[Number(index)];
      if (!counter || !counter.manual) return;
      this.pcScenarioCounterDragState = { index: Number(index) };
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.add("is-dragging");
      if (event && event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(index));
      }
    },
    dragOverPcScenarioCounterRow(event) {
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.add("is-drag-over");
    },
    dragLeavePcScenarioCounterRow(event) {
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.remove("is-drag-over");
    },
    dropPcScenarioCounterRow(event, toIndex) {
      const drag = this.pcScenarioCounterDragState || {};
      const fromIndex = Number(drag.index);
      const destIndex = Number(toIndex);
      const draggedCounter = this.pcScenarioCounters[fromIndex];
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.remove("is-drag-over");
      if (!draggedCounter || !draggedCounter.manual || !Number.isInteger(fromIndex) || !Number.isInteger(destIndex) || fromIndex === destIndex) {
        this.endPcScenarioCounterDrag();
        return;
      }
      const keys = this.pcScenarioCounters.map((counter) => counter.key);
      const moved = [...keys];
      const [item] = moved.splice(fromIndex, 1);
      moved.splice(destIndex, 0, item);
      moved.forEach((key, index) => this.setPcScenarioCounterOverride(key, { order: index }));
      this.endPcScenarioCounterDrag();
    },
    endPcScenarioCounterDrag() {
      this.pcScenarioCounterDragState = null;
      this.$nextTick(() => {
        const root = this.$el || document;
        root.querySelectorAll(".pc-scenario-resource-table tr.is-dragging, .pc-scenario-resource-table tr.is-drag-over")
          .forEach((row) => row.classList.remove("is-dragging", "is-drag-over"));
      });
    },
    pcScenarioRefreshCandidates() {
      return this.getDetectedPcScenarioCounters().map((counter, index) => ({
        ...counter,
        hidden: !!this.getPcScenarioCounterOverride(counter.key).hidden,
        order: this.getPcScenarioCounterOrder(counter.key, index),
      })).sort((a, b) => {
        const ao = Number(a.order);
        const bo = Number(b.order);
        if (Number.isFinite(ao) && Number.isFinite(bo) && ao !== bo) return ao - bo;
        return dx3ListCollator.compare(String(a.key || ""), String(b.key || ""));
      });
    },
    openPcScenarioRefreshModal() {
      const selections = {};
      this.pcScenarioRefreshCandidates().forEach((counter) => {
        selections[counter.key] = !counter.hidden;
      });
      this.pcScenarioRefreshModal = { show: true, selections };
    },
    closePcScenarioRefreshModal() {
      this.pcScenarioRefreshModal = { show: false, selections: {} };
    },
    applyPcScenarioRefreshSelection() {
      const selected = this.pcScenarioRefreshModal && this.pcScenarioRefreshModal.selections
        ? this.pcScenarioRefreshModal.selections
        : {};
      this.getDetectedPcScenarioCounters().forEach((counter, index) => {
        const checked = !!selected[counter.key];
        this.setPcScenarioCounterOverride(counter.key, {
          hidden: !checked,
          order: this.getPcScenarioCounterOrder(counter.key, index),
        });
        if (checked && this.pcScenarioCounterValues[counter.key] === undefined) {
          this.$set(this.pcScenarioCounterValues, counter.key, this.getPcScenarioCounterCount(counter));
        }
      });
      this.closePcScenarioRefreshModal();
    },
    buildPcKomaStatusRows() {
      const rows = [];
      this.pcScenarioCounters.forEach((counter) => {
        const name = String(this.getPcScenarioCounterName(counter) || counter.name || "").trim();
        if (!name) return;
        const count = this.getPcScenarioCounterCount(counter);
        rows.push({
          label: name,
          value: count,
          max: count,
        });
      });
      return rows;
    },
    getDx3SyndromeAbilityMap() {
      return {
        "エンジェルハィロゥ": { body: 0, sense: 3, mind: 1, social: 0 },
        "エンジェルハイロゥ": { body: 0, sense: 3, mind: 1, social: 0 },
        "バロール": { body: 0, sense: 1, mind: 2, social: 1 },
        "ブラックドッグ": { body: 2, sense: 1, mind: 1, social: 0 },
        "ブラム＝ストーカー": { body: 1, sense: 2, mind: 1, social: 0 },
        "ブラム=ストーカー": { body: 1, sense: 2, mind: 1, social: 0 },
        "ブラムストーカー": { body: 1, sense: 2, mind: 1, social: 0 },
        "プラム＝ストーカー": { body: 1, sense: 2, mind: 1, social: 0 },
        "プラムストーカー": { body: 1, sense: 2, mind: 1, social: 0 },
        "キュマイラ": { body: 3, sense: 0, mind: 0, social: 1 },
        "エグザイル": { body: 2, sense: 1, mind: 0, social: 1 },
        "ハヌマーン": { body: 1, sense: 1, mind: 1, social: 1 },
        "モルフェウス": { body: 1, sense: 2, mind: 0, social: 1 },
        "ノイマン": { body: 0, sense: 0, mind: 3, social: 1 },
        "オルクス": { body: 0, sense: 1, mind: 1, social: 2 },
        "サラマンダー": { body: 2, sense: 0, mind: 1, social: 1 },
        "ソラリス": { body: 0, sense: 0, mind: 1, social: 3 },
        "ウロボロス": { body: 1, sense: 1, mind: 2, social: 0 },
        "アザトース": { body: 1, sense: 0, mind: 3, social: 0 },
        "ミストルティン": { body: 2, sense: 2, mind: 0, social: 0 },
        "グレイプニル": { body: 1, sense: 0, mind: 2, social: 1 },
      };
    },
    normalizeSyndromeName(name) {
      const raw = String(name || "").trim().replace(/=/g, "＝");
      const compact = raw.replace(/[\s　・･＝=ー－-]/g, "");
      const aliases = {
        "エンジェルハイロゥ": "エンジェルハィロゥ",
        "エンジェルハィロゥ": "エンジェルハィロゥ",
        "ブラムストーカー": "ブラム＝ストーカー",
        "プラムストーカー": "ブラム＝ストーカー",
        "ブラム＝ストーカー": "ブラム＝ストーカー",
        "プラム＝ストーカー": "ブラム＝ストーカー",
      };
      return aliases[raw] || aliases[compact] || raw;
    },
    getDx3EnemyBreedLabel(data = null) {
      const src = data || this.enemyData || {};
      const names = Array.isArray(src.syndromes)
        ? src.syndromes.map((name) => this.normalizeSyndromeName(name)).filter(Boolean)
        : [];
      if (names.length >= 3) return "トライブリード";
      if (names.length === 2) return "クロスブリード";
      if (names.length === 1) return "ピュアブリード";
      return "";
    },
    getDx3EnemySyndromeRow(name) {
      const map = this.getDx3SyndromeAbilityMap();
      const row = map[this.normalizeSyndromeName(name)] || {};
      return {
        body: Number(row.body) || 0,
        sense: Number(row.sense) || 0,
        mind: Number(row.mind) || 0,
        social: Number(row.social) || 0,
      };
    },
    getDx3EnemySyndromeRows(data = null) {
      const src = data || this.enemyData || {};
      const names = Array.isArray(src.syndromes) ? src.syndromes : ["", "", ""];
      const normalized = [0, 1, 2].map((index) => this.normalizeSyndromeName(names[index] || ""));
      const rows = [0, 1, 2].map((index) => this.getDx3EnemySyndromeRow(normalized[index] || ""));
      // ピュアブリード時は、能力値計算と同じくシンドローム①を2回分扱う。
      // 表示上もシンドローム②行に同じ値を出し、なぜ2倍になるかを見えるようにする。
      if (normalized[0] && !normalized[1]) {
        rows[1] = { ...rows[0] };
      }
      return rows;
    },
    getDx3EnemySyndromeAbilityBase(data = null) {
      const src = data || this.enemyData || {};
      const rows = this.getDx3EnemySyndromeRows(src);
      const names = Array.isArray(src.syndromes) ? src.syndromes.map((name) => this.normalizeSyndromeName(name)).filter(Boolean) : [];
      const useRows = names.length === 1 ? [rows[0], rows[0]] : rows.slice(0, 2);
      const total = { body: 0, sense: 0, mind: 0, social: 0 };
      useRows.forEach((row) => {
        total.body += Number(row.body) || 0;
        total.sense += Number(row.sense) || 0;
        total.mind += Number(row.mind) || 0;
        total.social += Number(row.social) || 0;
      });
      return total;
    },
    getDx3EnemyAbilityAdds(data = null) {
      const src = data || this.enemyData || {};
      const defaults = { body: 0, sense: 0, mind: 0, social: 0 };
      return { ...defaults, ...(src.abilityAdds || {}) };
    },
    getDx3EnemyAbilityGrowth(data = null) {
      const src = data || this.enemyData || {};
      const defaults = { body: 0, sense: 0, mind: 0, social: 0 };
      return { ...defaults, ...(src.abilityGrowth || {}) };
    },
    getDx3EnemyAbilityOther(data = null) {
      const src = data || this.enemyData || {};
      const defaults = { body: 0, sense: 0, mind: 0, social: 0 };
      return { ...defaults, ...(src.abilityOther || {}) };
    },
    getDx3EnemyTotalAbilities(data = null) {
      const base = this.getDx3EnemySyndromeAbilityBase(data);
      const other = this.getDx3EnemyAbilityOther(data);
      return {
        body: (Number(base.body) || 0) + (Number(other.body) || 0),
        sense: (Number(base.sense) || 0) + (Number(other.sense) || 0),
        mind: (Number(base.mind) || 0) + (Number(other.mind) || 0),
        social: (Number(base.social) || 0) + (Number(other.social) || 0),
      };
    },
    getDx3EnemyAbilityXp(data = null) {
      const base = this.getDx3EnemySyndromeAbilityBase(data);
      const total = this.getDx3EnemyTotalAbilities(data);
      return ["body", "sense", "mind", "social"].reduce((sum, key) => {
        const diff = (Number(total[key]) || 0) - (Number(base[key]) || 0);
        if (diff <= 0) return sum;
        const start = Number(base[key]) || 0;
        let cost = 0;
        for (let i = 0; i < diff; i += 1) {
          cost += this.getDx3EnemyAbilityLevelUpCost(start + i);
        }
        return sum + cost;
      }, 0);
    },
    getDx3EnemyAbilityLevelUpCost(currentLevel) {
      const level = Math.max(0, Math.trunc(Number(currentLevel) || 0));
      if (level <= 10) return 10;
      if (level <= 20) return 20;
      return 30;
    },
    isDx3EnemyCheapSkill(row) {
      const name = String(row && row.name || "").trim();
      return ["運転", "芸術", "知識", "情報"].some((prefix) => name === prefix || name.startsWith(`${prefix}:`) || name.startsWith(`${prefix}：`));
    },
    getDx3EnemySkillLevelUpCost(currentLevel, row = null) {
      const level = Math.max(0, Math.trunc(Number(currentLevel) || 0));
      if (level <= 5) return this.isDx3EnemyCheapSkill(row) ? 1 : 2;
      if (level <= 10) return 3;
      if (level <= 20) return 5;
      return 10;
    },
    getDx3EnemySkillXp(data = null) {
      const src = data || this.enemyData || {};
      const rows = Array.isArray(src.skillRows) ? src.skillRows : [];
      return rows.reduce((sum, row) => {
        const level = Math.max(0, Math.trunc(Number(row && row.level) || 0));
        let cost = 0;
        for (let current = 0; current < level; current += 1) {
          cost += this.getDx3EnemySkillLevelUpCost(current, row);
        }
        return sum + cost;
      }, -9);
    },
    getDx3EnemyEffectXp() {
      const calc = (list, isEasy = false) => (Array.isArray(list) ? list : []).reduce((sum, effect) => {
        const name = String(effect && effect.name || "").trim();
        const level = Math.max(0, Math.trunc(Number(effect && effect.level) || 0));
        if (!name || level <= 0 || this.isEssentialEffect(name)) return sum;
        return sum + (isEasy ? level * 2 : 15 + Math.max(0, level - 1) * 5);
      }, 0);
      return calc(this.effects, false) + calc(this.easyEffects, true);
    },
    getDx3EnemyEffectXpFromData(data = null) {
      const src = data || {};
      const calc = (list, isEasy = false) => (Array.isArray(list) ? list : []).reduce((sum, effect) => {
        const name = String(effect && effect.name || "").trim();
        const level = Math.max(0, Math.trunc(Number(effect && effect.level) || 0));
        if (!name || level <= 0 || this.isEssentialEffect(name)) return sum;
        return sum + (isEasy ? level * 2 : 15 + Math.max(0, level - 1) * 5);
      }, 0);
      return calc(src.effects, false) + calc(src.easyEffects, true);
    },
    getDx3EnemyXpConversion(data = null) {
      const ability = this.getDx3EnemyAbilityXp(data || this.enemyData);
      const skill = this.getDx3EnemySkillXp(data || this.enemyData);
      const effect = data ? this.getDx3EnemyEffectXpFromData(data) : this.getDx3EnemyEffectXp();
      return {
        ability,
        skill,
        effect,
        total: ability + skill + effect,
      };
    },
    getDx3EnemyStatSet(data = null, key = "statBase") {
      const src = data || this.enemyData || {};
      const defaults = key === "statBase"
        ? { hp: 30, erosion: 100, initiative: 5, armor: 0, move: 10 }
        : { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 };
      return { ...defaults, ...((src && src[key]) || {}) };
    },
    isDx3EnemyDerivedStatBase(key) {
      return ["hp", "initiative", "move"].includes(String(key || ""));
    },
    getDx3EnemyStatFormulaLabel(key) {
      const labels = {
        hp: "HP = 肉体×2 + 精神 + 20",
        initiative: "行動値 = 感覚×2 + 精神 + 補正",
        move: "移動力 = 行動値 + 5 + 補正",
        erosion: "侵蝕率 = 入力値（加算なし）",
        armor: "装甲 = 初期値 + 成長 + その他",
      };
      return labels[String(key || "")] || "初期値";
    },
    getDx3EnemyDerivedStatBase(key, data = null) {
      const abilities = this.getDx3EnemyTotalAbilities(data || this.enemyData);
      const statBase = this.getDx3EnemyStatSet(data, "statBase");
      const statOther = this.getDx3EnemyStatSet(data, "statOther");
      const body = Number(abilities.body) || 0;
      const sense = Number(abilities.sense) || 0;
      const mind = Number(abilities.mind) || 0;
      const initiativeBase = sense * 2 + mind;
      const initiative = initiativeBase + (Number(statOther.initiative) || 0);
      if (key === "hp") return body * 2 + mind + 20;
      if (key === "initiative") return initiativeBase;
      if (key === "move") return initiative + 5;
      return Number(statBase[key]) || 0;
    },
    parseDx3SignedNumber(value, fallback = 0) {
      const raw = String(value == null ? "" : value)
        .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
        .replace(/[＋]/g, "+")
        .replace(/[－ー―]/g, "-")
        .replace(/[，,]/g, "")
        .replace(/\s+/g, "");
      if (!raw) return fallback;
      const parts = raw.match(/[+-]?\d+(?:\.\d+)?/g);
      if (!parts || parts.join("") !== raw) {
        const n = Number(raw);
        return Number.isFinite(n) ? Math.trunc(n) : fallback;
      }
      const total = parts.reduce((sum, part) => sum + Number(part || 0), 0);
      return Number.isFinite(total) ? Math.trunc(total) : fallback;
    },
    getDx3EnemyFinalStats(data = null) {
      const base = this.getDx3EnemyStatSet(data, "statBase");
      const other = this.getDx3EnemyStatSet(data, "statOther");
      const hpBase = this.getDx3EnemyDerivedStatBase("hp", data);
      const initiativeBase = this.getDx3EnemyDerivedStatBase("initiative", data);
      const initiative = initiativeBase + (Number(other.initiative) || 0);
      const moveBase = initiative + 5;
      return {
        hp: hpBase + (Number(other.hp) || 0),
        erosion: this.parseDx3SignedNumber(base.erosion, 0),
        initiative,
        armor: (Number(base.armor) || 0) + (Number(other.armor) || 0),
        move: moveBase + (Number(other.move) || 0),
      };
    },
    createDefaultDx3EnemySkillRows() {
      return [
        { name: "白兵", spec: "", ability: "肉体", level: 0, dice: 0, mod: 0, note: "" },
        { name: "回避", spec: "", ability: "肉体", level: 0, dice: 0, mod: 0, note: "" },
        { name: "射撃", spec: "", ability: "感覚", level: 0, dice: 0, mod: 0, note: "" },
        { name: "知覚", spec: "", ability: "感覚", level: 0, dice: 0, mod: 0, note: "" },
        { name: "RC", spec: "", ability: "精神", level: 0, dice: 0, mod: 0, note: "" },
        { name: "意志", spec: "", ability: "精神", level: 0, dice: 0, mod: 0, note: "" },
        { name: "知識", spec: "", ability: "精神", level: 0, dice: 0, mod: 0, note: "" },
        { name: "交渉", spec: "", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
        { name: "調達", spec: "", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
        { name: "情報", spec: "裏社会", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
      ];
    },
    mergeDx3EnemySkillRowsWithDefaults(rows = []) {
      const sourceRows = Array.isArray(rows) ? rows : [];
      const used = new Set();
      const rowKey = (row) => {
        const name = String((row && row.name) || "").trim();
        const spec = String((row && row.spec) || "").trim();
        return `${name}::${spec}`;
      };
      const merged = this.createDefaultDx3EnemySkillRows().map((base) => {
        const exactKey = rowKey(base);
        let idx = sourceRows.findIndex((row, i) => !used.has(i) && rowKey(row) === exactKey);
        if (idx < 0 && this.isDx3EnemyFixedNoSpecSkill(base)) {
          idx = sourceRows.findIndex((row, i) => !used.has(i) && String((row && row.name) || "").trim() === base.name);
        }
        if (idx < 0) return { ...base };
        used.add(idx);
        return { ...base, ...sourceRows[idx], isCustom: false };
      });
      sourceRows.forEach((row, index) => {
        if (used.has(index)) return;
        if (!row || !String(row.name || "").trim()) return;
        merged.push({ ...row, isCustom: row.isCustom !== false });
      });
      return merged;
    },
    createDefaultDx3EnemyData() {
      return {
        nameKana: "",
        codename: "",
        codenameKana: "",
        breed: "",
        syndromes: ["", "", ""],
        explanation: "",
        tactics: "",
        hp: 30,
        initiative: 5,
        armor: 0,
        guard: 0,
        move: 10,
        erosion: 100,
        erosionDice: 3,
        addErosionDiceToAbilityTotal: false,
        hideStatus: false,
        secret: false,
        hpAsDamage: false,
        abilities: { body: 0, sense: 0, mind: 0, social: 0 },
        abilityAdds: { body: 0, sense: 0, mind: 0, social: 0 },
        abilityGrowth: { body: 0, sense: 0, mind: 0, social: 0 },
        abilityOther: { body: 1, sense: 1, mind: 8, social: 0 },
        statBase: { hp: 30, erosion: 100, initiative: 5, armor: 0, move: 10 },
        statGrowth: { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 },
        statOther: { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 },
        skills: { "白兵": 0, "射撃": 0, RC: 0, "交渉": 0 },
        skillRows: this.createDefaultDx3EnemySkillRows(),
      };
    },
    createDx3EnemySampleEffect({
      name = "",
      level = 1,
      maxLevel = 1,
      timing = "",
      skill = "",
      difficulty = "対決",
      target = "",
      range = "",
      cost = "",
      limit = "",
      effect = "",
      notes = "",
      diceBase = 0,
      dicePerLevel = 0,
      attackBase = 0,
      attackPerLevel = 0,
      achieveBase = 0,
      achievePerLevel = 0,
      critBase = 0,
      critPerLevel = 0,
      critMin = 10,
    } = {}) {
      const effectRow = {
        ...this.createDefaultEffect(),
        name,
        level,
        maxLevel,
        timing,
        skill,
        difficulty,
        target,
        range,
        cost,
        limit,
        effect,
        notes,
      };
      effectRow.values.dice.base = diceBase;
      effectRow.values.dice.perLevel = dicePerLevel;
      effectRow.values.attack.base = attackBase;
      effectRow.values.attack.perLevel = attackPerLevel;
      effectRow.values.achieve.base = achieveBase;
      effectRow.values.achieve.perLevel = achievePerLevel;
      effectRow.values.crit.base = critBase;
      effectRow.values.crit.perLevel = critPerLevel;
      effectRow.values.crit.min = critMin;
      return effectRow;
    },
    createSpringKyojiSampleSet() {
      const effects = [
        this.createDx3EnemySampleEffect({
          name: "渇きの主",
          level: 2,
          maxLevel: 5,
          timing: "メジャー",
          skill: "白兵",
          target: "単体",
          range: "至近",
          effect: "このエフェクトを組み合わせた白兵攻撃では、対象の装甲値を無視してダメージを算出する。命中した場合、あなたのHPを[LV×4]点回復する。ただし、この攻撃は素手か《赫き剣》によるものでなければならない。",
        }),
        this.createDx3EnemySampleEffect({
          name: "吸収",
          level: 2,
          maxLevel: 3,
          timing: "メジャー",
          skill: "白兵/射撃",
          target: "-",
          range: "武器",
          effect: "このエフェクトを組み合わせた攻撃で1点でもHPダメージを与えた場合、そのラウンドの間、対象が行なうあらゆる判定のダイスを-LV個する。",
        }),
        this.createDx3EnemySampleEffect({
          name: "オールレンジ",
          level: 2,
          maxLevel: 5,
          timing: "メジャー",
          skill: "白兵/射撃",
          target: "-",
          range: "武器",
          effect: "このエフェクトを組み合わせた判定のダイスを+LV個する。",
          dicePerLevel: 1,
        }),
        this.createDx3EnemySampleEffect({
          name: "イージスの盾",
          level: 2,
          maxLevel: 3,
          timing: "オート",
          skill: "-",
          target: "-",
          range: "至近",
          effect: "あなたがガードを行なう際に宣言する。このガードの間、あなたのガード値を+(LV)Dする。",
        }),
        this.createDx3EnemySampleEffect({
          name: "獣の力",
          level: 2,
          maxLevel: 5,
          timing: "メジャー",
          skill: "白兵",
          target: "-",
          range: "武器",
          effect: "このエフェクトを組み合わせた白兵攻撃の攻撃力を+[LV×2]する。",
          attackPerLevel: 2,
        }),
        this.createDx3EnemySampleEffect({
          name: "破壊の爪",
          level: 2,
          maxLevel: 5,
          timing: "マイナー",
          skill: "-",
          target: "自身",
          range: "至近",
          effect: "そのシーンの間あなたの素手のデータを以下のように変更する。\n種別：白兵　技能：＜白兵＞\n命中：0　攻撃力：[LV×2+8]\nガード値：1　射程：至近",
        }),
        this.createDx3EnemySampleEffect({
          name: "ハンティングスタイル",
          level: 2,
          maxLevel: 3,
          timing: "マイナー",
          skill: "-",
          target: "自身",
          range: "至近",
          effect: "あなたは戦闘移動を行なう。この移動では、離脱を行なえる。また、移動中に他のエンゲージに接触しても移動を終える必要はなく、封鎖の影響も受けない。このエフェクトは1シーンにLV回まで使用できる。",
        }),
        this.createDx3EnemySampleEffect({
          name: "コンセントレイト：キュマイラ",
          level: 3,
          maxLevel: 3,
          timing: "メジャー",
          skill: "シンドローム",
          target: "-",
          range: "-",
          effect: "組み合わせた判定のクリティカル値を-LVする(下限値7)。",
          critPerLevel: -1,
          critMin: 7,
        }),
        this.createDx3EnemySampleEffect({
          name: "蘇生復活",
          level: 1,
          maxLevel: 1,
          timing: "オート",
          skill: "-",
          target: "自身",
          range: "至近",
          effect: "重圧を受けていても使用可能。このエネミーが戦闘不能、死亡となった時に使用する。戦闘不能、死亡を回復し、このエネミーのHPを1点まで回復する。このエフェクトは1シナリオに1回まで使用できる。",
        }),
        this.createDx3EnemySampleEffect({
          name: "瞬間退場",
          level: 1,
          maxLevel: 3,
          timing: "オート",
          skill: "-",
          target: "自身",
          range: "至近",
          effect: "いつでも使用できる。このエフェクトを使用することで、このエネミーはシーンから退場する。このエフェクトは侵蝕率でレベルアップせず、1シナリオにLV回まで使用できる。",
        }),
      ];
      const combos = [
        {
          ...this.createDefaultCombo(),
          name: "不屈の一撃",
          effectNames: [
            { name: "吸収", showInComboName: true },
            { name: "オールレンジ", showInComboName: true },
            { name: "イージスの盾", showInComboName: true },
            { name: "破壊の爪", showInComboName: true },
            { name: "渇きの主", showInComboName: true },
          ],
          atk_weapon: 14,
          baseAbility: { skill: "白兵", statOverride: "肉体" },
          flavor: "ふははは！ 受けるダメージを減らしたいなら装甲値を上げるのが一番楽だぞ！ もっとも、私の《渇きの主》のように装甲値を無視する手段を持つ者も多いがなぁ！",
          manualEffectDescription: "《破壊の爪》による白兵攻撃。装甲値を無視してダメージを与える。命中した場合、自身のHPを[Lv×4]点回復。1点でもHPダメージを与えた場合、そのラウンドの間、対象の行なうあらゆる判定のダイスを2個する。",
          effectDescriptionMode: "manual",
          manualTiming: "メジャー",
          timingMode: "manual",
          manualTarget: "単体",
          targetMode: "manual",
          manualRange: "至近",
          rangeMode: "manual",
        },
      ];
      return { effects, combos };
    },
    loadDx3EnemySpringKyojiSample() {
      const hasExisting =
        String(this.enemySheet.name || "").trim() ||
        (Array.isArray(this.effects) && this.effects.some((effect) => effect && String(effect.name || "").trim())) ||
        (Array.isArray(this.combos) && this.combos.some((combo) => combo && String(combo.name || "").trim()));
      if (hasExisting && !window.confirm("現在のエネミーデータを春日恭二サンプルで上書きする？")) return;

      const rememberedAuthor = String(this.enemySheet.author || "").trim();
      const sample = this.createSpringKyojiSampleSet();
      this.enemySheet = {
        ID: "",
        author: rememberedAuthor,
        name: "春日恭二（作例）",
        class_type: "トライブリード",
        is_public: true,
        memo: "kasuga.csv由来のサンプルデータ",
        icon_url: "https://storage.ccfolia-cdn.net/users/kdAUSi9vTpPfd45w6r6mUySCu4A3/files/660ee8f2c902d5d80ae94ae923243f27b5afcd19bbd3b69d18d0f15dfd5d82a8",
        time: "",
      };
      this.enemyData = this.normalizeDx3EnemyData({
        nameKana: "カスガ　キョウジ",
        codename: "ディアボロス",
        codenameKana: "",
        breed: "トライブリード",
        syndromes: ["キュマイラ", "エグザイル", "ブラム＝ストーカー"],
        explanation: "悪魔の名を持つFHエージェント。N市にいるオーヴァード候補者を選別し、FHに連れて帰る任務の途中。",
        tactics: "最初のマイナーで《破壊の爪》+《ハンティングスタイル》を使用。白兵武器を作りつつ、PCの人数がもっとも多いエンゲージへ移動する。\nメジャーでは「不屈の一撃」を使用して、射程内にいるPCの中から、ランダムに1体を選択して攻撃する。\n攻撃に対しては、《イージスの盾》を使用してガードを行なう。《破壊の爪》を使用してからのガード値は1+2Dである。\nミドルの戦闘では一度HPが0になったら《蘇生復活》を使用し、即座に《瞬間退場》でいなくなる。",
        hp: 40,
        initiative: 12,
        armor: 0,
        guard: 1,
        move: 17,
        erosion: 120,
        statBase: { hp: 30, erosion: 120, initiative: 5, armor: 0, move: 10 },
        statGrowth: { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 },
        statOther: { hp: 0, erosion: 0, initiative: 0, armor: 0, move: 0 },
        addErosionDiceToAbilityTotal: false,
        abilityAdds: { body: 0, sense: 0, mind: 0, social: 0 },
        abilityGrowth: { body: 0, sense: 0, mind: 0, social: 0 },
        abilityOther: { body: 0, sense: 0, mind: 0, social: 0 },
        skillRows: [
          { name: "白兵", spec: "", ability: "肉体", level: 4, dice: 0, mod: 0, note: "" },
          { name: "回避", spec: "", ability: "肉体", level: 3, dice: 0, mod: 0, note: "" },
          { name: "射撃", spec: "", ability: "感覚", level: 0, dice: 0, mod: 0, note: "" },
          { name: "知覚", spec: "", ability: "感覚", level: 3, dice: 0, mod: 0, note: "" },
          { name: "RC", spec: "", ability: "精神", level: 4, dice: 0, mod: 0, note: "" },
          { name: "意志", spec: "", ability: "精神", level: 3, dice: 0, mod: 0, note: "" },
          { name: "交渉", spec: "", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
          { name: "調達", spec: "", ability: "社会", level: 0, dice: 0, mod: 0, note: "" },
          { name: "情報", spec: "裏社会", ability: "社会", level: 1, dice: 0, mod: 0, note: "" },
        ],
      });
      this.effects = sample.effects;
      this.easyEffects = [];
      this.items = [];
      this.combos = sample.combos;
      this.effectFieldsEditable = true;
      this.effectDisplayMode = "combo";
      this.syncDx3EnemySkillMap();
      this.generateShareUrl();
      this.isDirty = true;
      this.showDx3EnemyToast("春日恭二サンプルを入れた", "info");
    },
    normalizeDx3EnemyData(data = {}) {
      const src = data && typeof data === "object" ? data : {};
      const defaults = this.createDefaultDx3EnemyData();
      const skillRows = Array.isArray(src.skillRows) && src.skillRows.length
        ? this.mergeDx3EnemySkillRowsWithDefaults(src.skillRows.map((row) => ({
            name: String((row && row.name) || ""),
            spec: String((row && row.spec) || ""),
            ability: String((row && row.ability) || "肉体"),
            level: Number((row && row.level) || 0),
            dice: Number((row && row.dice) || 0),
            mod: Number((row && row.mod) || 0),
            note: String((row && row.note) || ""),
            isCustom: !!(row && row.isCustom),
          })))
        : this.createDefaultDx3EnemySkillRows();
      return {
        ...defaults,
        ...src,
        nameKana: String(src.nameKana || ""),
        codename: String(src.codename || ""),
        codenameKana: String(src.codenameKana || ""),
        breed: String(src.breed || ""),
        syndromes: Array.isArray(src.syndromes) ? [src.syndromes[0] || "", src.syndromes[1] || "", src.syndromes[2] || ""] : ["", "", ""],
        explanation: String(src.explanation || src.memoForKoma || ""),
        tactics: String(src.tactics || src.gmMemo || ""),
        hp: Number(src.hp ?? defaults.hp) || 0,
        initiative: Number(src.initiative ?? defaults.initiative) || 0,
        armor: Number(src.armor ?? defaults.armor) || 0,
        guard: Number(src.guard ?? defaults.guard) || 0,
        move: Number(src.move ?? defaults.move) || 0,
        erosion: Number(src.erosion ?? defaults.erosion) || 0,
        erosionDice: this.getErosionDice(src.erosion ?? defaults.erosion),
        addErosionDiceToAbilityTotal: false,
        hideStatus: !!src.hideStatus,
        secret: !!src.secret,
        hpAsDamage: !!src.hpAsDamage,
        statBase: {
          ...defaults.statBase,
          ...((src.statBase && typeof src.statBase === "object") ? src.statBase : {
            hp: src.hp ?? defaults.statBase.hp,
            erosion: src.erosion ?? defaults.statBase.erosion,
            initiative: src.initiative ?? defaults.statBase.initiative,
            armor: src.armor ?? defaults.statBase.armor,
            move: src.move ?? defaults.statBase.move,
          }),
        },
        statGrowth: { ...defaults.statGrowth, ...((src.statGrowth && typeof src.statGrowth === "object") ? src.statGrowth : {}) },
        statOther: { ...defaults.statOther, ...((src.statOther && typeof src.statOther === "object") ? src.statOther : {}) },
        abilityAdds: { ...defaults.abilityAdds },
        abilityGrowth: { ...defaults.abilityGrowth },
        abilityOther: (() => {
          const other = { ...defaults.abilityOther, ...((src.abilityOther && typeof src.abilityOther === "object") ? src.abilityOther : {}) };
          const add = src.abilityAdds && typeof src.abilityAdds === "object" ? src.abilityAdds : null;
          const growth = src.abilityGrowth && typeof src.abilityGrowth === "object" ? src.abilityGrowth : null;
          [add, growth].forEach((obj) => {
            if (!obj) return;
            ["body", "sense", "mind", "social"].forEach((key) => {
              other[key] = (Number(other[key]) || 0) + (Number(obj[key]) || 0);
            });
          });
          const hasManualRows = !!(src.abilityOther || src.abilityAdds || src.abilityGrowth);
          const oldAbilities = src.abilities && typeof src.abilities === "object" ? src.abilities : null;
          if (!hasManualRows && oldAbilities) {
            const temp = { ...defaults, ...src };
            const base = this.getDx3EnemySyndromeAbilityBase(temp);
            ["body", "sense", "mind", "social"].forEach((key) => {
              other[key] = Math.max(0, (Number(oldAbilities[key]) || 0) - (Number(base[key]) || 0));
            });
          }
          return other;
        })(),
        abilities: { ...defaults.abilities },
        skills: { ...defaults.skills, ...(src.skills || {}) },
        skillRows,
      };
    },
    setupEnemyModeDefaults(forceReset = false) {
      this.effectFieldsEditable = true;
      this.effectDisplayMode = "combo";
      const hasOnlyInitialPcEffects =
        Array.isArray(this.effects) &&
        this.effects.length <= 3 &&
        this.effects.some((e) => e && e.name === "ワーディング") &&
        this.effects.some((e) => e && e.name === "リザレクト");
      if (forceReset || hasOnlyInitialPcEffects || !Array.isArray(this.effects) || this.effects.length === 0) {
        this.effects = [this.createDefaultEffect()];
      }
      if (!Array.isArray(this.easyEffects) || forceReset) this.easyEffects = [];
      if (!Array.isArray(this.items) || forceReset) this.items = [];
      if (!Array.isArray(this.combos) || this.combos.length === 0 || forceReset) this.combos = [this.createDefaultCombo()];
      if (!this.enemySheet || typeof this.enemySheet !== "object") {
        this.enemySheet = { ID: "", author: "", name: "", class_type: "DX3", is_public: true, memo: "", icon_url: "", time: "" };
      }
      this.enemyData = this.normalizeDx3EnemyData(this.enemyData);
      this.syncDx3EnemySkillMap();
      this.generateShareUrl();
    },
    syncDx3EnemySkillMap() {
      if (!this.enemyData || typeof this.enemyData !== "object") return;
      const nextSkills = {};
      (this.enemyData.skillRows || []).forEach((row) => {
        const key = this.getDx3EnemySkillLabel(row);
        if (!key) return;
        nextSkills[key] = (Number(row.level) || 0) + (Number(row.mod) || 0);
      });
      this.$set(this.enemyData, "skills", nextSkills);
    },
    addDx3EnemySkillRow() {
      if (!this.enemyData.skillRows) this.$set(this.enemyData, "skillRows", []);
      this.enemyData.skillRows.push({
        name: "",
        spec: "",
        ability: "肉体",
        level: 0,
        dice: 0,
        mod: 0,
        note: "",
        isCustom: true,
      });
    },
    canRemoveDx3EnemySkillRow(index, row) {
      const baseCount = this.createDefaultDx3EnemySkillRows().length;
      return Number(index) >= baseCount || !!(row && row.isCustom);
    },
    removeDx3EnemySkillRow(index) {
      if (!Array.isArray(this.enemyData.skillRows)) return;
      this.enemyData.skillRows.splice(index, 1);
      this.syncDx3EnemySkillMap();
    },
    handleDx3EnemySkillNameChange(row) {
      if (!row || !row.isCustom) return;
      const rawName = String(row.name || "").trim();
      const parts = rawName.split(/[：:]/);
      const name = String(parts[0] || "").trim();
      const selectedSpec = parts.length > 1 ? String(parts.slice(1).join(":") || "").trim() : "";
      const ability = this.skillToAbilityMap && this.skillToAbilityMap[name];
      const spec = this.enemySkillSpecDefaults && this.enemySkillSpecDefaults[name];
      if (name && name !== rawName) this.$set(row, "name", name);
      if (ability) this.$set(row, "ability", ability);
      if (parts.length > 1) {
        this.$set(row, "spec", selectedSpec);
      } else if (spec) {
        this.$set(row, "spec", spec);
      }
      this.syncDx3EnemySkillMap();
    },
    isDx3EnemyFixedNoSpecSkill(row) {
      const name = String((row && row.name) || "").trim();
      if (!name || (row && row.isCustom)) return false;
      return ["白兵", "射撃", "RC", "交渉", "回避", "知覚", "意志", "調達"].includes(name);
    },
    getDx3EnemySkillColorKey(row) {
      const ability = String((row && row.ability) || "").trim();
      if (ability === "肉体") return "body";
      if (ability === "感覚") return "sense";
      if (ability === "精神") return "mind";
      if (ability === "社会") return "social";
      return "other";
    },
    getDx3EnemySkillLabel(row) {
      const name = String((row && row.name) || "").trim();
      const spec = String((row && row.spec) || "").trim();
      if (!name) return "";
      return spec ? `${name}：${spec}` : name;
    },
    formatDx3EnemySkillOutput(row) {
      const ability = String((row && row.ability) || "肉体");
      const label = this.getDx3EnemySkillLabel(row);
      if (!label) return "";
      const dice = Number((row && row.dice) || 0);
      const mod = Number((row && row.mod) || 0);
      const dicePart = dice ? `${dice > 0 ? "+" : ""}${dice}` : "";
      const modPart = mod ? `${mod > 0 ? "+" : ""}${mod}` : "";
      return `({${ability}}+{侵蝕率D}${dicePart})DX+{${label}}${modPart}`;
    },
    buildDx3EnemySkillParams(data = null) {
      const src = data || this.enemyData || {};
      const skillRows = Array.isArray(src.skillRows) ? src.skillRows : [];
      const seen = new Set();
      const params = [];
      skillRows.forEach((row) => {
        const label = this.getDx3EnemySkillLabel(row);
        if (!label || seen.has(label)) return;
        seen.add(label);
        params.push({ label, value: String(Number((row && row.level) || 0) || 0) });
      });
      return params;
    },
    async copyDx3EnemyClipboardText(text) {
      const value = String(text == null ? "" : text);
      const shared = this.getEnemiesSharedApi();
      if (shared && typeof shared.writeClipboardText === "function") {
        await shared.writeClipboardText(value);
        return;
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
        return;
      }
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "readonly");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      if (!ok) throw new Error("clipboard unavailable");
    },
    async copyDx3EnemySkillOutput(row, event) {
      const shared = this.getEnemiesSharedApi();
      const getMessage = (key, fallback) =>
        shared && typeof shared.getMessage === "function" ? shared.getMessage(key) : fallback;
      const text = this.formatDx3EnemySkillOutput(row);
      if (!text) {
        this.showDx3EnemyToast(getMessage("skillOutputCopyEmpty", "コピーする技能出力がない"), "error");
        return;
      }
      const button = event && event.currentTarget;
      const originalHtml = button ? button.innerHTML : "";
      try {
        await this.copyDx3EnemyClipboardText(text);
        if (button) {
          button.innerHTML = '<i class="fa-solid fa-check"></i>';
          button.disabled = true;
          setTimeout(() => {
            button.innerHTML = originalHtml;
            button.disabled = false;
          }, 900);
        }
        this.showDx3EnemyToast(getMessage("skillOutputCopySuccess", "技能出力をコピーした"), "info");
      } catch (_error) {
        console.log(text);
        this.showDx3EnemyToast(getMessage("skillOutputCopyFailedConsole", "技能出力コピーに失敗。コンソールに出力する"), "error");
      }
    },
    buildDx3EnemyApiUrl(action, params = {}) {
      const shared = this.getEnemiesSharedApi();
      if (shared && typeof shared.buildApiUrl === "function") {
        return shared.buildApiUrl({
          baseUrl: this.gasWebAppUrl,
          tool: "dx3enemy",
          action,
          params,
        });
      }
      const base = String(this.gasWebAppUrl || "").replace(/\/+$/, "");
      if (!base) throw new Error("GAS API URLが未設定");
      const url = new URL(base);
      url.searchParams.set("tool", "dx3enemy");
      url.searchParams.set("action", action);
      Object.entries(params || {}).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        const text = String(value).trim();
        if (!text) return;
        url.searchParams.set(key, text);
      });
      return url.toString();
    },
    async fetchDx3EnemyJson(url, init = null) {
      const shared = this.getEnemiesSharedApi();
      if (shared && typeof shared.fetchApiJson === "function") {
        return shared.fetchApiJson(url, init);
      }
      const response = await fetch(url, init || undefined);
      const data = await this.readJsonResponse(response, "DX3エネミーAPI");
      if (!data || data.status === "error") {
        throw new Error((data && data.message) || "API応答が不正");
      }
      return data;
    },
    async readJsonResponse(response, label = "API") {
      const text = await response.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch (parseError) {
        const preview = String(text || "").replace(/[\r\n\t ]+/g, " ").trim().slice(0, 260);
        const responseUrl = String(response && response.url ? response.url : "");
        const gasEchoHint = responseUrl.includes("script.googleusercontent.com/macros/echo")
          ? "GASの実行結果URLにリダイレクトされています。デプロイ権限、例外ページ、またはHTML応答を確認してください。"
          : "JSONではなくHTML/テキストが返っている可能性があります。";
        throw new Error(`${label}がJSONを返しませんでした。${gasEchoHint}${preview ? ` 応答先頭: ${preview}` : ""}`);
      }
      if (!response.ok) {
        throw new Error((data && data.message) || `${label} HTTP ${response.status}`);
      }
      return data;
    },
    async loadDx3EnemyList() {
      const url = this.buildDx3EnemyApiUrl("listDX3Enemies", { includePrivate: "true" });
      const data = await this.fetchDx3EnemyJson(url);
      this.dx3EnemyList = Array.isArray(data.enemies) ? data.enemies.map((enemy) => this.normalizeDx3EnemyRecord(enemy)) : [];
      this.dx3EnemyPage = Math.min(this.dx3EnemyCurrentPage, this.dx3EnemyTotalPages);
      return this.dx3EnemyList;
    },
    setDx3EnemySort(key) {
      const normalizedKey = String(key || "time");
      if (this.dx3EnemySortKey === normalizedKey) {
        this.dx3EnemySortOrder = this.dx3EnemySortOrder === "asc" ? "desc" : "asc";
      } else {
        this.dx3EnemySortKey = normalizedKey;
        this.dx3EnemySortOrder = normalizedKey === "time" || normalizedKey === "id" ? "desc" : "asc";
      }
      this.dx3EnemyPage = 1;
    },
    dx3EnemySortButtonClass(key) {
      if (this.dx3EnemySortKey !== key) return "";
      return this.dx3EnemySortOrder === "asc" ? "is-active is-asc" : "is-active is-desc";
    },
    normalizeDx3EnemyPageSize() {
      const raw = Number(this.dx3EnemyPageSize);
      this.dx3EnemyPageSize = Number.isFinite(raw) && raw >= 0 ? Math.trunc(raw) : 10;
      this.dx3EnemyPage = 1;
    },
    setDx3EnemyPageSize(size) {
      this.dx3EnemyPageSize = Number(size) || 0;
      this.dx3EnemyPage = 1;
    },
    moveDx3EnemyPage(delta) {
      const next = this.dx3EnemyCurrentPage + Number(delta || 0);
      this.dx3EnemyPage = Math.min(Math.max(1, next), this.dx3EnemyTotalPages);
    },
    normalizeDx3EnemyRecord(enemy) {
      const src = enemy && typeof enemy === "object" ? enemy : {};
      let data = {};
      if (src.data && typeof src.data === "object") {
        data = src.data;
      } else if (typeof src.data === "string") {
        try {
          const parsed = JSON.parse(src.data);
          data = parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
          console.warn("DX3 enemy data parse failed", src.ID || src.name || "", error);
          data = {};
        }
      }
      return {
        ID: String(src.ID || "").trim(),
        author: String(src.author || "").trim(),
        name: String(src.name || "").trim(),
        class_type: String(src.class_type || "ジャーム").trim() || "ジャーム",
        is_public: this.isDx3EnemyPublic(src.is_public),
        memo: String(src.memo || ""),
        icon_url: String(src.icon_url || "").trim(),
        time: String(src.time || "").trim(),
        data,
      };
    },
    dx3EnemyListValue(enemy, key, fallback = "-") {
      const data = enemy && enemy.data && typeof enemy.data === "object" ? enemy.data : {};
      const value = data[key];
      if (value === null || value === undefined || value === "") return fallback;
      return value;
    },
    dx3EnemyListErosion(enemy) {
      const value = this.dx3EnemyListValue(enemy, "erosion", "-");
      return String(value || "-").replace(/%$/, "");
    },
    dx3EnemyListXpTotal(enemy) {
      const data = enemy && enemy.data && typeof enemy.data === "object" ? enemy.data : {};
      return this.getDx3EnemyXpConversion(data).total;
    },
    dx3EnemyListSyndromes(enemy) {
      const data = enemy && enemy.data && typeof enemy.data === "object" ? enemy.data : {};
      const syndromes = Array.isArray(data.syndromes)
        ? data.syndromes.map((name) => String(name || "").trim()).filter(Boolean)
        : [];
      return syndromes.length ? syndromes : ["シンドローム未設定"];
    },
    dx3SyndromeColorKey(name) {
      const normalized = this.normalizeSyndromeName(name);
      const compact = String(normalized || "").replace(/[\s　・･＝=ー－-]/g, "");
      const keyMap = {
        "エンジェルハィロゥ": "angel-halo",
        "エンジェルハイロゥ": "angel-halo",
        "バロール": "balor",
        "ブラックドッグ": "black-dog",
        "ブラムストーカー": "bram-stoker",
        "ブラム＝ストーカー": "bram-stoker",
        "キュマイラ": "chimera",
        "エグザイル": "exile",
        "ハヌマーン": "hanuman",
        "モルフェウス": "morpheus",
        "ノイマン": "neumann",
        "オルクス": "orcus",
        "サラマンダー": "salamandra",
        "ソラリス": "solaris",
        "ウロボロス": "ouroboros",
        "アザトース": "azathoth",
        "ミストルティン": "mistilteinn",
        "グレイプニル": "gleipnir",
      };
      return keyMap[normalized] || keyMap[compact] || "unknown";
    },
    dx3EnemyCreditLabel(author) {
      const text = String(author || "").trim();
      return /^公式(?:[-－ー]|$)/.test(text) ? "出典" : "作者";
    },
    viewDx3EnemyFromList(enemy) {
      this.loadDx3Enemy(enemy);
      this.$nextTick(() => this.openDx3EnemyView());
    },
    exportDx3EnemyFromList(enemy) {
      this.loadDx3Enemy(enemy);
      this.$nextTick(() => this.exportDx3EnemyKomaJson());
    },
    loadDx3Enemy(enemy) {
      const normalized = this.normalizeDx3EnemyRecord(enemy);
      this.enemySheet = {
        ID: normalized.ID,
        author: normalized.author,
        name: normalized.name,
        class_type: normalized.class_type,
        is_public: normalized.is_public,
        memo: normalized.memo,
        icon_url: normalized.icon_url,
        time: normalized.time,
      };
      this.enemyData = this.normalizeDx3EnemyData(normalized.data || {});
      this.syncDx3EnemySkillMap();
      this.effects = Array.isArray(this.enemyData.effects) && this.enemyData.effects.length ? this.enemyData.effects : (Array.isArray(normalized.data.effects) && normalized.data.effects.length ? normalized.data.effects : [this.createDefaultEffect()]);
      this.easyEffects = Array.isArray(normalized.data.easyEffects) ? normalized.data.easyEffects : [];
      this.items = Array.isArray(normalized.data.items) ? normalized.data.items : [];
      this.combos = Array.isArray(normalized.data.combos) && normalized.data.combos.length ? normalized.data.combos : [this.createDefaultCombo()];
      [...this.effects, ...this.easyEffects, ...this.items].forEach((source) => this.ensureCoefficientValues(source));
      this.effectFieldsEditable = true;
      this.isDirty = false;
      this.showDx3EnemyToast("読み込んだ", "info");
    },
    newDx3Enemy() {
      this.enemySheet = { ID: "", author: this.enemySheet.author || "", name: "", class_type: "DX3", is_public: true, memo: "", icon_url: "", time: "" };
      this.enemyData = this.createDefaultDx3EnemyData();
      this.effects = [this.createDefaultEffect()];
      this.easyEffects = [];
      this.items = [];
      this.combos = [this.createDefaultCombo()];
      this.effectFieldsEditable = true;
      this.isDirty = false;
    },
    buildDx3EnemyPayload() {
      this.syncDx3EnemySkillMap();
      const finalStats = this.getDx3EnemyFinalStats(this.enemyData);
      const normalizedEnemyData = this.normalizeDx3EnemyData(this.enemyData);
      const data = {
        ...normalizedEnemyData,
        breed: this.getDx3EnemyBreedLabel(normalizedEnemyData),
        ...finalStats,
        erosionDice: this.getErosionDice(finalStats.erosion),
        abilities: this.getDx3EnemyTotalAbilities(this.enemyData),
        effects: this.effects || [],
        easyEffects: this.easyEffects || [],
        items: this.items || [],
        combos: this.combos || [],
      };
      return {
        ID: this.enemySheet.ID || "",
        author: this.enemySheet.author || "",
        name: this.enemySheet.name || "DX3エネミー",
        class_type: this.getDx3EnemyBreedLabel(data) || "DX3",
        is_public: this.enemySheet.is_public !== false,
        memo: data.tactics || this.enemySheet.memo || "",
        icon_url: this.enemySheet.icon_url || "",
        data,
      };
    },
    async saveDx3Enemy(saveAs = false) {
      try {
        this.isBusy = true;
        const enemy = this.buildDx3EnemyPayload();
        if (saveAs) enemy.ID = "";
        const requestId = `dx3-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        const data = await this.fetchDx3EnemyJson(this.buildDx3EnemyApiUrl("saveDX3Enemy"), {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          // 同じrequestIdを使うことで、通信だけ失敗した場合にも二重保存せず再試行できる。
          apiMaxAttempts: 2,
          body: JSON.stringify({ tool: "dx3enemy", action: "saveDX3Enemy", requestId, enemy }),
        });
        if (data.enemy) this.loadDx3Enemy(data.enemy);
        await this.loadDx3EnemyList();
        this.showDx3EnemyToast("保存した", "info");
      } catch (error) {
        console.error(error);
        this.showDx3EnemyToast(`保存失敗: ${error.message}`, "error");
      } finally {
        this.isBusy = false;
      }
    },
    async deleteDx3Enemy() {
      const id = String(this.enemySheet.ID || "").trim();
      if (!id) return;
      if (!window.confirm("このDX3エネミーを削除する？")) return;
      try {
        this.isBusy = true;
        const data = await this.fetchDx3EnemyJson(this.buildDx3EnemyApiUrl("deleteDX3Enemy", { id }));
        this.showDx3EnemyToast(data.message || "削除した", "info");
        this.newDx3Enemy();
        await this.loadDx3EnemyList();
      } catch (error) {
        console.error(error);
        this.showDx3EnemyToast(`削除失敗: ${error.message}`, "error");
      } finally {
        this.isBusy = false;
      }
    },
    shareDx3Enemy() {
      if (!this.enemySheet.ID) return;
      const url = this.buildDx3EnemyViewUrl(this.enemySheet.ID, false);
      navigator.clipboard.writeText(url).then(
        () => this.showDx3EnemyToast("共有URLをコピーした", "info"),
        () => this.showDx3EnemyToast("共有URLコピーに失敗", "error"),
      );
    },
    openDx3EnemyView() {
      if (!this.enemySheet.ID) return;
      const url = this.buildDx3EnemyViewUrl(this.enemySheet.ID, false);
      window.open(url, "_blank", "noopener,noreferrer");
    },
    canUseDx3EnemyViewExport(showMessage = false) {
      if (!this.dx3EnemyViewMode || this.dx3EnemyViewCanExport) return true;
      if (showMessage) {
        this.showDx3EnemyToast(this.dx3EnemyViewExportDisabledTitle || "この閲覧ページでは出力できません", "error");
      }
      return false;
    },
    toggleDx3EnemyViewChat() {
      if (!this.canUseDx3EnemyViewExport(true)) {
        this.dx3EnemyViewChatOpen = false;
        return;
      }
      this.dx3EnemyViewChatOpen = !this.dx3EnemyViewChatOpen;
    },
    async copyDx3EnemyViewCommands() {
      if (!this.canUseDx3EnemyViewExport(true)) return;
      const text = this.buildDx3EnemyCommands();
      if (!String(text || "").trim()) return;
      try {
        await this.copyDx3EnemyClipboardText(text);
        this.showDx3EnemyToast("チャパレをコピーした", "info");
      } catch (_error) {
        this.showDx3EnemyToast("チャパレコピーに失敗", "error");
      }
    },
    async copyDx3EnemyViewKomaJson() {
      if (!this.canUseDx3EnemyViewExport(true)) return;
      await this.exportDx3EnemyKomaJson();
    },
    formatDx3EffectNameForView(name) {
      const text = String(name || "").trim().replace(/^《+|》+$/g, "");
      return text ? `《${text}》` : "《名称未設定》";
    },
    handleDx3EnemyViewDetailsToggle(event) {
      const target = event && event.target;
      if (!target || !target.open || !target.matches || !target.matches(".dx3-enemy-view-content details[data-accordion-group]")) return;
      const group = target.getAttribute("data-accordion-group") || "";
      if (!group) return;
      const root = target.closest(".dx3-enemy-view-content");
      if (!root) return;
      root.querySelectorAll("details[data-accordion-group]").forEach((node) => {
        if (node !== target && node.getAttribute("data-accordion-group") === group) node.open = false;
      });
    },
    buildDx3EnemyViewHtml() {
      const esc = (value) => this.escapeHtml(value);
      const br = (value) => this.nl2br(value);
      const compactText = (value, fallback = "-") => {
        const text = String(value == null ? "" : value).trim();
        return text || fallback;
      };
      const formatSigned = (value) => {
        const n = Number(value) || 0;
        return n > 0 ? `+${n}` : String(n);
      };
      const metaChip = (label, value, extraClass = "") => `<span class="dx3-view-meta-chip ${extraClass}"><em>${esc(label)}</em><strong>${esc(compactText(value))}</strong></span>`;
      const rowCell = (label, value, extraClass = "") => `<span class="dx3-sheet-cell ${extraClass}"><em>${esc(label)}</em><strong>${esc(compactText(value))}</strong></span>`;
      const rowCellHtml = (label, html, extraClass = "") => `<span class="dx3-sheet-cell ${extraClass}"><em>${esc(label)}</em><strong>${html}</strong></span>`;

      if (this.dx3EnemyViewLoading) {
        return `<section class="enemy-view-block enemy-view-loading dx3-enemy-view-loading"><h2>DX3エネミーを読み込み中...</h2><p>保存済みデータを取得しています。</p></section>`;
      }
      if (this.dx3EnemyViewError) {
        return `<section class="enemy-view-block enemy-view-loading"><h2>閲覧できません</h2><p>${esc(this.dx3EnemyViewError)}</p></section>`;
      }
      if (!this.enemySheet.ID) {
        return `<section class="enemy-view-block enemy-view-loading">エネミー情報を読み込み中...</section>`;
      }
      // v100: URL共有された非公開エネミーも閲覧本文は表示する。
      // チャパレ/駒出力は dx3EnemyViewCanExport 側で従来通り公開データに限定する。

      const data = this.normalizeDx3EnemyData(this.enemyData || {});
      const nameText = String(this.enemySheet.name || "DX3エネミー").trim();
      const nameKana = String(data.nameKana || "").trim();
      const codeText = String(data.codename || "").trim();
      const codeKana = String(data.codenameKana || "").trim();
      const nameLength = Array.from(nameText).length;
      const codeLength = Array.from(codeText).length;
      const nameLengthClass = nameLength >= 15 ? " is-very-long" : nameLength >= 10 ? " is-long" : "";
      const codeLengthClass = codeLength >= 13 ? " is-long" : "";
      const name = `<span class="dx3-view-name-wrap${nameLengthClass}" title="${esc(nameText)}">${nameKana ? `<span class="dx3-view-ruby">${esc(nameKana)}</span>` : ""}<span class="dx3-view-name-main">${esc(nameText)}</span></span>`;
      const code = codeText ? `<span class="dx3-view-codename-wrap${codeLengthClass}" title="${esc(codeText)}">${codeKana ? `<span class="dx3-view-ruby">${esc(codeKana)}</span>` : ""}<span class="dx3-view-codename-main">“${esc(codeText)}”</span></span>` : "";
      const breedText = this.getDx3EnemyBreedLabel(data) || this.enemySheet.class_type || "";
      const breed = esc(breedText || "DX3");
      const finalStats = this.getDx3EnemyFinalStats(data);
      const abilities = this.getDx3EnemyTotalAbilities(data);
      const erosionDice = this.getErosionDice(finalStats.erosion);
      const xp = this.getDx3EnemyXpConversion(data);
      const syndromes = (Array.isArray(data.syndromes) ? data.syndromes : [])
        .map((x) => String(x || "").trim())
        .filter(Boolean);
      const iconUrl = String(this.enemySheet.icon_url || "").trim();
      const syndromeTags = syndromes.length
        ? syndromes.map((syndrome) => `<span class="enemy-list-class-tag dx3-syndrome-tag" data-syndrome="${esc(this.dx3SyndromeColorKey(syndrome))}">${esc(syndrome)}</span>`).join("")
        : `<span class="enemy-list-class-tag dx3-syndrome-tag" data-syndrome="unknown">シンドローム未設定</span>`;
      const breedTag = breedText ? `<span class="dx3-breed-tag">${esc(breedText)}</span>` : "";

      const erosionDiceNote = erosionDice > 0
        ? `<span class="dx3-erosion-value"><span class="dx3-sheet-num">${esc(finalStats.erosion)}</span><span class="dx3-erosion-extra">%（+ダイス<span class="dx3-sheet-num">${esc(erosionDice)}</span>個）</span></span>`
        : `<span class="dx3-erosion-value"><span class="dx3-sheet-num">${esc(finalStats.erosion)}</span><span class="dx3-erosion-extra">%</span></span>`;
      const combatCells = [
        rowCell("HP", finalStats.hp, "is-hp"),
        rowCell("行動値", finalStats.initiative, "is-initiative"),
        rowCell("装甲", finalStats.armor, "is-armor"),
        rowCell("ガード", data.guard, "is-guard"),
        rowCell("移動", finalStats.move, "is-move"),
        rowCell("経験点換算", xp.total, "is-xp"),
        rowCellHtml("侵蝕率", erosionDiceNote, "is-erosion is-mixed-value is-full-row"),
      ].join("");
      const skillRows = (Array.isArray(data.skillRows) ? data.skillRows : [])
        .filter((row) => row && (Number(row.level) || Number(row.dice) || Number(row.mod) || String(row.note || "").trim()));
      const abilityGroups = [
        { key: "body", label: "肉体", value: abilities.body, cls: "is-body" },
        { key: "sense", label: "感覚", value: abilities.sense, cls: "is-sense" },
        { key: "mind", label: "精神", value: abilities.mind, cls: "is-mind" },
        { key: "social", label: "社会", value: abilities.social, cls: "is-social" },
      ];
      const abilitySkillRows = abilityGroups.map((group) => {
        const skills = skillRows
          .filter((row) => String(row.ability || "").trim() === group.label)
          .map((row) => {
            const rawName = compactText(row.name, "");
            if (!rawName) return "";
            const rawSpec = String(row.spec || "").trim();
            const skillName = rawSpec ? `${rawName}:${rawSpec}` : rawName;
            const pieces = [`〈${skillName}〉${Number(row.level) || 0}`];
            if (Number(row.dice)) pieces.push(`D${formatSigned(row.dice)}`);
            if (Number(row.mod)) pieces.push(`達成${formatSigned(row.mod)}`);
            return pieces.join(" ");
          })
          .filter(Boolean);
        const skillText = skills.length ? skills.join(" / ") : "";
        const skillClass = skillText ? "" : " is-empty";
        return `<span class="dx3-sheet-cell ${group.cls}"><em>${esc(group.label)}</em><strong>${esc(group.value)}</strong><small class="dx3-sheet-skill-list${skillClass}">${esc(skillText)}</small></span>`;
      }).join("");

      const effects = (Array.isArray(this.effects) ? this.effects : [])
        .filter((effect) => effect && String(effect.name || "").trim());
      const majorEffects = effects.filter((effect) => /メジャー|マイナー|リアクション|オート|セットアップ|イニシアチブ|クリンナップ|常時/.test(String(effect.timing || "")));
      const effectCards = majorEffects
        .map((effect) => {
          const nameText = this.formatDx3EffectNameForView(effect.name);
          const metaText = [
            `LV ${compactText(effect.level || 1)}`,
            effect.maxLevel ? `最大 ${effect.maxLevel}` : "",
            compactText(effect.timing),
            compactText(effect.skill),
            compactText(effect.difficulty),
            compactText(effect.target),
            compactText(effect.range),
          ].filter((text) => text && text !== "-").join(" / ");
          const headerCells = [
            `<span class="dx3-effect-table-name">${esc(nameText)}</span>`,
            `<span class="dx3-sheet-num">LV ${esc(effect.level || 1)}</span>`,
            `<span>${esc(effect.timing || "-")}</span>`,
            `<span>${esc(effect.skill || "-")}</span>`,
            `<span>${esc(effect.difficulty || "-")}</span>`,
            `<span>${esc(effect.target || "-")}</span>`,
            `<span>${esc(effect.range || "-")}</span>`,
          ].join("");
          return `<details class="dx3-enemy-effect-card dx3-sheet-row-card" data-accordion-group="dx3-effects"><summary><span class="dx3-sheet-row-main">${headerCells}</span></summary>${effect.effect ? `<p class="dx3-effect-description">${br(effect.effect)}</p>` : ""}${effect.notes ? `<p class="dx3-effect-note">${br(effect.notes)}</p>` : ""}</details>`;
        })
        .join("") || `<p class="enemy-view-empty">表示するエフェクトなし</p>`;

      const combos = (Array.isArray(this.processedCombos) ? this.processedCombos : [])
        .filter((combo) => combo && String(combo.name || "").trim());
      const comboCards = combos
        .map((combo) => {
          const sourceCombo = (Array.isArray(this.combos) ? this.combos : []).find((raw) => raw && String(raw.name || "").trim() === String(combo.name || "").trim()) || {};
          const header = String((combo.chatPalette && combo.chatPalette.header) || "").trim();
          const diceFormula = String((combo.chatPalette && combo.chatPalette.diceFormula) || "").trim();
          const declaration = [header, diceFormula].filter(Boolean).join("\n");
          const description = String(sourceCombo.manualEffectDescription || combo.effectDescription || "").trim();
          const flavor = String(sourceCombo.flavor || "").trim();
          const skillName = (combo.baseAbility && combo.baseAbility.skill) || (sourceCombo.baseAbility && sourceCombo.baseAbility.skill) || "-";
          const comboLevelBonus = Number(sourceCombo.comboLevelBonus) || 0;
          const formatComboCompositionEntry = (entry) => {
            const rawName = typeof entry === "string" ? entry : entry && entry.name;
            const name = String(rawName || "").trim();
            if (!name) return "";
            const allEffects = [
              ...(Array.isArray(this.effects) ? this.effects : []),
              ...(Array.isArray(this.easyEffects) ? this.easyEffects : []),
            ];
            const matched = allEffects.find((effect) => String(effect && effect.name || "").trim() === name);
            const baseLevel = Number((matched && matched.level) || (entry && entry.level) || 0);
            const level = baseLevel > 0 ? baseLevel + comboLevelBonus : 0;
            const levelText = level > 0 ? ` Lv${level}` : "";
            return `${this.formatDx3EffectNameForView(name)}${levelText}`;
          };
          const composition = Array.isArray(sourceCombo.effectNames)
            ? sourceCombo.effectNames.map(formatComboCompositionEntry).filter(Boolean).join(" + ")
            : compactText(combo.compositionText, "");
          const headerCells = [
            `<span class="dx3-combo-table-name">${esc(combo.name)}</span>`,
            `<span>${esc(combo.timing || "-")}</span>`,
            `<span>${esc(skillName)}</span>`,
            `<span>${esc(combo.target || "-")}</span>`,
            `<span>${esc(combo.range || "-")}</span>`,
            `<span class="dx3-sheet-num">${esc(combo.finalCrit)}</span>`,
            `<span class="dx3-sheet-num">ATK ${esc(combo.totalAtk)}</span>`,
          ].join("");
          return `<details class="dx3-enemy-view-combo-card dx3-sheet-row-card" data-accordion-group="dx3-combos" open><summary><span class="dx3-sheet-row-main">${headerCells}</span></summary>${composition ? `<p class="dx3-combo-composition">${esc(composition)}</p>` : ""}${description ? `<p class="dx3-combo-description">${br(description)}</p>` : ""}${flavor ? `<blockquote class="dx3-combo-flavor">${br(flavor)}</blockquote>` : ""}</details>`;
        })
        .join("");

      return `
        <div class="dx3-enemy-view-profile-head">
          <div class="dx3-enemy-view-profile-title">
            <h2>${code}${name}</h2>
          </div>
        </div>
        <div class="dx3-enemy-view-sheet-layout">
          <div class="dx3-enemy-view-main-column">
            <section class="enemy-view-hero dx3-enemy-view-hero ${iconUrl ? "has-image" : "has-no-image"}">
              ${iconUrl ? `<div class="enemy-view-portrait"><img src="${esc(iconUrl)}" alt=""></div>` : ""}
              <div class="dx3-enemy-view-left-meta" aria-label="シンドロームとブリード">
                <div class="enemy-view-tag-row">${syndromeTags}</div>
                ${breedTag ? `<div class="dx3-breed-row">${breedTag}</div>` : ""}

              </div>
              <aside class="dx3-enemy-view-hero-stats" aria-label="主要データ">
                <div class="dx3-sheet-mini-table is-combat">${combatCells}</div>
                <div class="dx3-sheet-mini-table is-ability-skills">${abilitySkillRows}</div>
              </aside>
            </section>
            ${data.explanation ? `<section class="enemy-view-block dx3-enemy-view-summary"><h3><span>解説</span>${this.enemySheet.author ? `<span class="dx3-view-author-badge">${esc(this.dx3EnemyCreditLabel(this.enemySheet.author))}: ${esc(this.enemySheet.author)}</span>` : ""}</h3><p>${br(data.explanation)}</p></section>` : ""}
          </div>
          <div class="dx3-enemy-view-data-column">
            ${comboCards ? `<section class="enemy-view-block dx3-enemy-view-combos"><h3>コンボ</h3><div class="dx3-sheet-row-head is-combo"><span>名称</span><span>タイミング</span><span>技能</span><span>対象</span><span>射程</span><span>C値</span><span>ATK</span></div><div class="dx3-enemy-view-combo-list">${comboCards}</div></section>` : ""}
            <section class="enemy-view-block dx3-enemy-view-effects"><h3>エフェクト</h3><div class="dx3-sheet-row-head is-effect"><span>名称</span><span>LV</span><span>タイミング</span><span>技能</span><span>難易度</span><span>対象</span><span>射程</span></div><div class="dx3-enemy-effect-card-list">${effectCards}</div></section>
          </div>
        </div>
      `;
    },
    buildDx3EnemyCommands() {
      this.syncDx3EnemySkillMap();
      const lines = [];
      const skillRows = Array.isArray(this.enemyData.skillRows) ? this.enemyData.skillRows : [];
      skillRows.forEach((row) => {
        const output = this.formatDx3EnemySkillOutput(row);
        if (output) lines.push(output);
      });
      const combos = Array.isArray(this.processedCombos) ? this.processedCombos : [];
      if (combos.length && lines.length) lines.push("");
      combos.forEach((combo) => {
        const header = String((combo.chatPalette && combo.chatPalette.header) || "")
          .split(/\r?\n/)
          .filter(Boolean)
          .join("\\n");
        const dice = String((combo.chatPalette && combo.chatPalette.diceFormula) || "").trim();
        if (header) lines.push(header);
        if (dice && combo.isMajorAction) lines.push(dice);
      });
      return lines.join("\n");
    },
    buildDx3EnemyKomaJson() {
      this.syncDx3EnemySkillMap();
      const name = String(this.enemySheet.name || "DX3エネミー").trim() || "DX3エネミー";
      const data = this.normalizeDx3EnemyData(this.enemyData || {});
      const breedLabel = this.getDx3EnemyBreedLabel(data);
      const abilities = this.getDx3EnemyTotalAbilities(data);
      const finalStats = this.getDx3EnemyFinalStats(data);
      const syndromes = (data.syndromes || []).map((x) => String(x || "").trim()).filter(Boolean);
      const memoParts = [];
      memoParts.push("", "───");
      if (data.nameKana) memoParts.push(`(${data.nameKana})`);
      if (data.codename) memoParts.push(`コードネーム：${data.codename}${data.codenameKana ? `(${data.codenameKana})` : ""}`);
      if (syndromes.length) memoParts.push(`シンドローム：${syndromes.join("、")}`);
      if (data.explanation) memoParts.push(String(data.explanation));
      const hp = Number(finalStats.hp) || 0;
      const status = data.hpAsDamage
        ? [{ label: "与ダメ", value: "0", max: String(hp) }]
        : [{ label: "HP", value: String(hp), max: String(hp) }];
      const charJson = {
        kind: "character",
        data: {
          name,
          memo: memoParts.join("\n"),
          initiative: Number(finalStats.initiative) || 0,
          status,
          params: [
            { label: "肉体", value: String(Number(abilities.body) || 0) },
            { label: "感覚", value: String(Number(abilities.sense) || 0) },
            { label: "精神", value: String(Number(abilities.mind) || 0) },
            { label: "社会", value: String(Number(abilities.social) || 0) },
            { label: "装甲", value: String(Number(finalStats.armor) || 0) },
            { label: "侵蝕率D", value: String(this.getErosionDice(finalStats.erosion)) },
            ...this.buildDx3EnemySkillParams(data),
            { label: "移動力", value: String(Number(finalStats.move) || 0) },
            { label: "全力移動", value: String((Number(finalStats.move) || 0) * 2) },
          ],
          faces: [],
          color: "",
          secret: !!data.secret,
          hideStatus: !!data.hideStatus,
          commands: this.buildDx3EnemyCommands(),
        },
      };
      if (this.enemySheet.icon_url) charJson.data.iconUrl = this.enemySheet.icon_url;
      return charJson;
    },
    async exportDx3EnemyKomaJson() {
      if (this.dx3EnemyViewMode && !this.canUseDx3EnemyViewExport(true)) return;
      const shared = this.getEnemiesSharedApi();
      const getMessage = (key, fallback) =>
        shared && typeof shared.getMessage === "function" ? shared.getMessage(key) : fallback;
      const text = JSON.stringify(this.buildDx3EnemyKomaJson());
      try {
        await this.copyDx3EnemyClipboardText(text);
        this.showDx3EnemyToast(getMessage("komaJsonCopySuccess", "komaJsonCopySuccess"), "info");
      } catch (_error) {
        console.log(text);
        this.showDx3EnemyToast(getMessage("komaJsonCopyFailedConsole", "コマ出力コピーに失敗。コンソールに出力する"), "error");
      }
    },
    setEffectDisplayMode(mode) {
      if (mode !== "combo" && mode !== "detail") return;
      this.effectDisplayMode = mode;
    },
    comboPlaceholderName(index) {
      return `コンボ${Number(index) + 1}`;
    },
    toggleEffectDisplayMode() {
      this.effectDisplayMode = this.effectDisplayMode === "combo" ? "detail" : "combo";
    },
    effectSourceText(source) {
      if (!source) return "";
      const parts = [];
      if (source.effect && String(source.effect).trim()) parts.push(String(source.effect).trim());
      if (source.notes && String(source.notes).trim()) parts.push(String(source.notes).trim());
      return parts.join("\n");
    },
    ensureCoefficientValues(source) {
      if (!source.values) {
        this.$set(source, "values", this.createDefaultValues());
      }
      const defaults = this.createDefaultValues();
      ["dice", "achieve", "attack", "accuracy", "guard"].forEach((key) => {
        if (!source.values[key]) {
          this.$set(source.values, key, JSON.parse(JSON.stringify(defaults[key])));
        }
        if (key === "attack" && source.values[key].max === undefined) {
          this.$set(source.values[key], "max", "");
        }
      });
      if (!source.values.crit) {
        this.$set(source.values, "crit", JSON.parse(JSON.stringify(defaults.crit)));
      }
      this.migrateLegacyCritValue(source);
    },
    migrateLegacyCritValue(source) {
      if (!source || !source.values || !source.values.crit) return;
      const crit = source.values.crit;
      const base = Number(crit.base) || 0;
      const perLevel = Number(crit.perLevel) || 0;
      // 旧形式: base=10/perLevel=1 など「C値そのもの」を持つ形式。
      // 新形式: base=0/perLevel=-1 など「C値補正」を持つ形式。
      if (base >= 2 || perLevel > 0) {
        this.$set(crit, "base", base - 10);
        this.$set(crit, "perLevel", perLevel > 0 ? -Math.abs(perLevel) : perLevel);
        if (crit.min === undefined || crit.min === null || crit.min === "") this.$set(crit, "min", 10);
      }
    },
    isZeroLike(value) {
      if (value === null || value === undefined || value === "") return true;
      if (typeof value === "string") {
        const cleaned = value.trim().toUpperCase();
        return cleaned === "0" || cleaned === "0D";
      }
      return Number(value) === 0;
    },
    formatCoefficientTerm(base, perLevel, options = {}) {
      const parts = [];
      const addTerm = (value, text) => {
        if (this.isZeroLike(value)) return;
        const sign = String(value).trim().startsWith("-") ? "" : parts.length ? "+" : "";
        parts.push(`${sign}${text}`);
      };
      const baseText = String(base ?? "0").trim();
      addTerm(base, baseText);

      if (!this.isZeroLike(perLevel)) {
        const n = Number(perLevel);
        let text;
        if (!isNaN(n)) {
          const abs = Math.abs(n);
          text = abs === 1 ? "LV" : `LV*${abs}`;
          if (n < 0) text = `-${text}`;
          else if (parts.length) text = `+${text}`;
        } else {
          text = parts.length ? `+LV*${perLevel}` : `LV*${perLevel}`;
        }
        parts.push(text);
      }
      return parts.join("") || (options.blankAsDash ? "-" : "0");
    },
    coefficientSummary(source) {
      if (!source || !source.values) return "-";
      const v = source.values;
      const parts = [];
      const addNormal = (label, key) => {
        if (!v[key]) return;
        if (this.isZeroLike(v[key].base) && this.isZeroLike(v[key].perLevel)) return;
        parts.push(`${label}:${this.formatCoefficientTerm(v[key].base, v[key].perLevel)}`);
      };
      addNormal("ダイス", "dice");
      addNormal("達成値", "achieve");
      addNormal("ATK", "attack");
      if (v.attack && !this.isZeroLike(v.attack.max)) {
        const idx = parts.findIndex((p) => p.startsWith("ATK:"));
        if (idx >= 0) parts[idx] += `/最大${v.attack.max}`;
        else parts.push(`ATK:最大${v.attack.max}`);
      }
      if (v.crit) {
        this.migrateLegacyCritValue(source);
        const base = Number(v.crit.base) || 0;
        const per = Number(v.crit.perLevel) || 0;
        const min = v.crit.min ?? 10;
        if (base !== 0 || per !== 0 || Number(min) !== 10) {
          const terms = [];
          if (base !== 0) terms.push(`${base >= 0 ? "+" : ""}${base}`);
          if (per !== 0) terms.push(`${per >= 0 ? "+" : ""}${Math.abs(per) === 1 ? "LV" : `LV*${Math.abs(per)}`}${per < 0 ? "低下" : "上昇"}`);
          const text = `${terms.join(" ") || "0"}/下限${min}`;
          parts.push(`C値補正:${text}`);
        }
      }
      return parts.length ? parts.join(" / ") : "-";
    },

    coefficientCurrentValue(source, key) {
      if (!source || !source.values) return "-";
      const level = Number(source.level) || 0;
      if (key === "crit") {
        this.migrateLegacyCritValue(source);
        const crit = source.values.crit || {};
        const base = Number(crit.base) || 0;
        const perLevel = Number(crit.perLevel) || 0;
        const min = this.isZeroLike(crit.min) ? 10 : Number(crit.min);
        const correction = base + level * perLevel;
        const value = Math.max(10 + correction, Number.isFinite(min) ? min : 10);
        return String(value);
      }
      const value = source.values[key];
      if (!value) return "0";
      const baseParsed = this.evaluateDiceString(String(value.base || "0"));
      const perLevelParsed = this.evaluateDiceString(String(value.perLevel || "0"));
      const result = {
        dice: baseParsed.dice + level * perLevelParsed.dice,
        fixed: baseParsed.fixed + level * perLevelParsed.fixed,
      };
      if (key === "attack" && source.values.attack && !this.isZeroLike(source.values.attack.max)) {
        const maxValue = Number(source.values.attack.max);
        if (Number.isFinite(maxValue) && result.dice === 0 && result.fixed > maxValue) {
          result.fixed = maxValue;
        }
      }
      return this.formatDiceString(result);
    },
    safeEvalLinearFormula(formulaText) {
      if (!formulaText) return null;
      const normalized = String(formulaText)
        .replace(/[Ｌｌ]/g, "L")
        .replace(/[Ｖｖ]/g, "V")
        .replace(/[＋]/g, "+")
        .replace(/[－]/g, "-")
        .replace(/[×]/g, "*")
        .replace(/[÷]/g, "/")
        .replace(/\s+/g, "")
        .toUpperCase()
        .replace(/SL/g, "LV");
      if (!/^[0-9+\-*/().LV]+$/.test(normalized)) return null;
      try {
        const evalAt = (lv) => {
          const expr = normalized.replace(/LV/g, String(lv));
          // 入力は上のホワイトリストで四則演算と数値とLVだけに制限している。
          return Function(`"use strict"; return (${expr});`)();
        };
        const val0 = Number(evalAt(0));
        const val100 = Number(evalAt(100));
        if (!Number.isFinite(val0) || !Number.isFinite(val100)) return null;
        return { base: val0, perLevel: (val100 - val0) / 100 };
      } catch (e) {
        return null;
      }
    },
    inferEffectTextCoefficients(source) {
      const rawText = `${source?.effect || ""}\n${source?.notes || ""}`;
      const suggestions = {};
      const setSuggestion = (key, data) => {
        if (!key || !data) return;
        suggestions[key] = { ...(suggestions[key] || {}), ...data };
      };
      const normalizeText = (text) =>
        String(text || "")
          .replace(/[＋]/g, "+")
          .replace(/[－−ーｰ]/g, "-")
          .replace(/[×]/g, "*")
          .replace(/[÷]/g, "/")
          .replace(/[Ｌｌ]/g, "L")
          .replace(/[Ｖｖ]/g, "V")
          .replace(/[Ｓｓ]/g, "S")
          .replace(/[Ｄｄ]/g, "D");
      const normalizeFormula = (text) =>
        normalizeText(text)
          .replace(/ＳＬ|SL/gi, "LV")
          .replace(/ＬＶ|LV/gi, "LV")
          .replace(/^\((.*)\)$/u, "$1")
          .replace(/^[\[［](.*)[\]］]$/u, "$1")
          .trim();
      const parseLinearTerm = (text) => {
        const formula = normalizeFormula(text);
        if (!formula) return null;
        const parsed = this.safeEvalLinearFormula(formula);
        if (!parsed) return null;
        return {
          base: Number(parsed.base) || 0,
          perLevel: Number(parsed.perLevel) || 0,
        };
      };
      const applySignedTerm = (key, sign, term, extra = {}) => {
        const parsed = parseLinearTerm(term);
        if (!parsed) return false;
        const mult = sign === "-" ? -1 : 1;
        setSuggestion(key, {
          base: parsed.base * mult,
          perLevel: parsed.perLevel * mult,
          ...extra,
        });
        return true;
      };
      const applySignedTermWithOptionalDice = (key, sign, term, extra = {}) => {
        const normalizedTerm = normalizeText(term).trim();
        const diceLike = /(?:DX|D)\s*$/i.test(normalizedTerm);
        const termBody = diceLike ? normalizedTerm.replace(/(?:DX|D)\s*$/i, "") : normalizedTerm;
        const parsed = parseLinearTerm(termBody);
        if (!parsed) return false;
        const mult = sign === "-" ? -1 : 1;
        const toCoefValue = (value) => {
          const n = Number(value) * mult;
          if (!diceLike || key === "dice") return n;
          if (n === 0) return 0;
          const abs = Math.abs(n);
          return `${n < 0 ? "-" : ""}${abs === 1 ? "1" : abs}D`;
        };
        setSuggestion(key, {
          base: toCoefValue(parsed.base),
          perLevel: toCoefValue(parsed.perLevel),
          ...(diceLike && key !== "dice" ? { isDiceInput: true, isPerLevelDiceInput: true } : {}),
          ...extra,
        });
        return true;
      };
      const classifyTarget = (context, suffix = "") => {
        const c = String(context || "").toUpperCase();
        const sfx = String(suffix || "").toUpperCase();
        if (/シナリオ|シーン|ラウンド|回まで|回使用|使用回数|回復|HP|ＨＰ/.test(context)) return null;
        // 「命中した場合」「命中時」は条件文であって、命中修正ではない。
        // 例: 《渇きの主》の「命中した場合、HPを[LV×4]点回復する」を
        // 「命中+[LV×4]」として誤推定しないようにする。
        if (/命中(?:した|時|時に|した場合|した時|すれば|すると|後)/.test(context)) return null;
        if (/C値|Ｃ値|クリティカル|コンセントレイト|リフレックス/.test(context)) return "crit";
        if (/攻撃力|ATK|ＡＴＫ|ダメージ|攻撃の/.test(context)) return "attack";
        if (/達成値|命中達成値|判定値/.test(context)) return "achieve";
        if (/ダイス|判定のダイス/.test(context)) return "dice";
        if (/命中(?:修正|値|判定|達成値|[+\-＋－]|を|に|:|：)/.test(context)) return "accuracy";
        if (/ガード|装甲/.test(context)) return "guard";
        if (/DX|個/.test(sfx)) return "dice";
        return null;
      };

      const normalizedRaw = normalizeText(rawText);
      const lines = normalizedRaw.split(/[\n。]/).map((line) => line.trim()).filter(Boolean);

      // コンセントレイト/リフレックスは効果文が省略されがちなので、名称・備考込みで強めに補正する。
      const nameAndNotes = normalizeText(`${source?.name || ""}\n${source?.notes || ""}\n${source?.effect || ""}`);
      if (/コンセントレイト|リフレックス/.test(nameAndNotes)) {
        setSuggestion("crit", { base: 0, perLevel: -1, min: 7 });
      }

      // [LV×2] / -[5-LV] / +[Lv+1]DX 形式。
      const bracketRegex = /([+\-]?)\s*[\[［](.*?)[\]］]\s*((?:DX|D|個|点)?)?/gi;
      let match;
      while ((match = bracketRegex.exec(normalizedRaw)) !== null) {
        const signStr = match[1] || "+";
        const formulaInner = match[2];
        const suffix = match[3] || "";
        const precedingText = normalizedRaw.substring(Math.max(0, match.index - 34), match.index);
        const targetType = classifyTarget(precedingText, suffix);
        if (!targetType) continue;
        if (targetType === "crit") {
          const parsed = parseLinearTerm(formulaInner);
          const per = parsed ? Math.abs(parsed.perLevel || parsed.base || 1) : 1;
          setSuggestion("crit", { base: 0, perLevel: -Math.abs(per || 1), min: 7 });
        } else {
          const isDiceMode = targetType !== "dice" && /D|DX/i.test(String(suffix));
          applySignedTerm(targetType, signStr === "-" ? "-" : "+", formulaInner, {
            ...(isDiceMode ? { isDiceInput: true, isPerLevelDiceInput: true } : {}),
          });
        }
      }

      lines.forEach((line) => {
        const maxMatch = line.match(/(?:最大|MAX|Max|max)\s*([+\-]?\d+)/);
        if (maxMatch && classifyTarget(line) === "attack") {
          setSuggestion("attack", { max: Number(maxMatch[1]) });
        }

        // 略記: ATK+Lv / ATK+10 / 攻撃力+SL*3 / 攻撃力+(SL×2)
        const attackRegex = /(?:ATK|攻撃力|攻撃の攻撃力)\s*(?:を|に|:)??\s*([+\-])\s*(\([^)]*\)\s*(?:DX|D)?|[\[［][^\]］]+[\]］]\s*(?:DX|D)?|(?:LV|SL)(?:\s*[*]\s*\d+)?\s*(?:DX|D)?|\d+\s*(?:DX|D)?)/gi;
        let attackMatch;
        while ((attackMatch = attackRegex.exec(line)) !== null) {
          applySignedTermWithOptionalDice("attack", attackMatch[1], attackMatch[2]);
        }

        // 略記: 命中達成値+[Lv+2] / 達成値+Lv*2
        const achieveRegex = /(?:命中達成値|達成値|判定値)\s*(?:を|に|:)??\s*([+\-])\s*(\([^)]*\)\s*(?:DX|D)?|[\[［][^\]］]+[\]］]\s*(?:DX|D)?|(?:LV|SL)(?:\s*[*]\s*\d+)?\s*(?:DX|D)?|\d+\s*(?:DX|D)?)/gi;
        let achieveMatch;
        while ((achieveMatch = achieveRegex.exec(line)) !== null) {
          applySignedTermWithOptionalDice("achieve", achieveMatch[1], achieveMatch[2]);
        }

        // 略記: +[Lv+1]DX / -1DX / ダイス+Lv個 / ダイスを-Lv個
        const diceRegex = /(?:ダイス|判定のダイス|判定ダイス|DX)\s*(?:を|に)?\s*([+\-])\s*(\([^)]*\)|[\[［][^\]］]+[\]］]|(?:LV|SL)(?:\s*[*]\s*\d+)?|\d+)\s*(?:DX|D|個)?|([+\-])\s*(\([^)]*\)|[\[［][^\]］]+[\]］]|(?:LV|SL)(?:\s*[*]\s*\d+)?|\d+)\s*(DX)/gi;
        let diceMatch;
        while ((diceMatch = diceRegex.exec(line)) !== null) {
          const sign = diceMatch[1] || diceMatch[3];
          const term = diceMatch[2] || diceMatch[4];
          applySignedTerm("dice", sign, term);
        }

        // C値-LV / C値-1 / クリティカル値を-LVする / 下限値6
        const cMatch = line.match(/(?:C値|Ｃ値|クリティカル値?|コンセントレイト|リフレックス).*?[-]\s*(LV|SL|\d+)/i);
        if (cMatch) {
          const token = cMatch[1].toUpperCase().replace("SL", "LV");
          const minMatch = line.match(/(?:下限値?|下限)\s*([0-9]+)/i);
          const minValue = minMatch ? Number(minMatch[1]) : 7;
          if (token === "LV") setSuggestion("crit", { base: 0, perLevel: -1, min: minValue });
          else setSuggestion("crit", { base: -Number(token || 0), perLevel: 0, min: minValue });
        }
      });
      return suggestions;
    },
    applyInferredCoefficientsToEffect(target, overwrite = false) {
      if (!target) return {};
      this.ensureCoefficientValues(target);
      const suggestions = this.inferEffectTextCoefficients(target);
      const updatedTabs = {};
      Object.keys(suggestions).forEach((key) => {
        const suggestion = suggestions[key];
        if (key === "crit") {
          const current = target.values.crit;
          const isEmpty = this.isZeroLike(current.base) && this.isZeroLike(current.perLevel);
          if (overwrite || isEmpty) {
            this.$set(current, "base", suggestion.base ?? 0);
            this.$set(current, "perLevel", suggestion.perLevel ?? -1);
            this.$set(current, "min", suggestion.min ?? 7);
            updatedTabs[key] = true;
          }
          return;
        }
        const current = target.values[key];
        if (!current) return;
        const isEmpty = this.isZeroLike(current.base) && this.isZeroLike(current.perLevel);
        if (overwrite || isEmpty) {
          this.$set(current, "base", suggestion.base ?? 0);
          this.$set(current, "perLevel", suggestion.perLevel ?? 0);
          if (suggestion.isDiceInput !== undefined) this.$set(current, "isDiceInput", suggestion.isDiceInput);
          if (suggestion.isPerLevelDiceInput !== undefined) this.$set(current, "isPerLevelDiceInput", suggestion.isPerLevelDiceInput);
          if (suggestion.max !== undefined && key === "attack") this.$set(current, "max", suggestion.max);
          updatedTabs[key] = true;
        }
      });
      return updatedTabs;
    },
    applyEffectTextInference(overwrite = false) {
      if (!this.editingEffect) return;
      const suggestions = this.inferEffectTextCoefficients(this.editingEffect);
      const suggestionKeys = Object.keys(suggestions);
      const updatedTabs = this.applyInferredCoefficientsToEffect(this.editingEffect, overwrite);
      const updatedKeys = Object.keys(updatedTabs);
      this.modalTabs.forEach((tab) => {
        if (updatedTabs[tab.key]) this.$set(tab, "isAutoDetected", true);
      });
      if (updatedKeys.length > 0) {
        this.activeModalTab = updatedKeys[0];
        this.showStatus(overwrite ? "係数を上書き推定しました。" : "未設定の係数を推定しました。");
      } else if (suggestionKeys.length > 0 && !overwrite) {
        this.showStatus("推定候補はありますが、既存の係数を上書きしませんでした。必要なら『上書き推定』を使ってください。", true);
      } else {
        this.showStatus("反映できる係数候補がありません。ATK+Lv、+[Lv+1]DX、達成値+[Lv+2] などは手動入力できます。", true);
      }
    },
    inferencePreviewRows(suggestions = {}) {
      const labels = {
        dice: "ダイス",
        achieve: "達成値",
        attack: "ATK",
        crit: "C値",
        accuracy: "命中",
        guard: "ガード",
      };
      return Object.keys(suggestions).map((key) => {
        const s = suggestions[key] || {};
        let text;
        if (key === "crit") {
          const base = s.base ?? 0;
          const perLevel = s.perLevel ?? 0;
          const min = s.min ?? 7;
          text = `固定補正 ${base} / Lv毎 ${perLevel} / 下限 ${min}`;
        } else {
          const parts = [`固定値 ${s.base ?? 0}`, `Lv毎 ${s.perLevel ?? 0}`];
          if (key === "attack" && s.max !== undefined) parts.push(`最大 ${s.max}`);
          text = parts.join(" / ");
        }
        return { key, label: labels[key] || key, text };
      });
    },
    cloneCoefficientValues(values) {
      return JSON.parse(JSON.stringify(values || this.createDefaultValues()));
    },
    hasInferenceCandidate(target) {
      if (!target) return false;
      const suggestions = this.inferEffectTextCoefficients(target);
      return Object.keys(suggestions).length > 0;
    },
    getActionableInferenceKeys(target) {
      if (!target) return [];
      if (target._inferenceAccepted) return [];
      this.ensureCoefficientValues(target);
      const suggestions = this.inferEffectTextCoefficients(target);
      return Object.keys(suggestions).filter((key) => {
        const suggestion = suggestions[key] || {};
        if (key === "crit") {
          const current = target.values.crit || {};
          return this.isZeroLike(current.base) && this.isZeroLike(current.perLevel);
        }
        const current = target.values[key];
        if (!current) return true;
        if (this.isZeroLike(current.base) && this.isZeroLike(current.perLevel)) return true;
        if (key === "attack" && suggestion.max !== undefined && this.isZeroLike(current.max)) return true;
        return false;
      });
    },
    hasActionableInferenceCandidate(target) {
      return this.getActionableInferenceKeys(target).length > 0;
    },
    restoreLastInference(target) {
      if (!target || !target._lastInferenceBackup) {
        this.showStatus("戻せる推定履歴がありません。", true);
        return;
      }
      this.$set(target, "values", this.cloneCoefficientValues(target._lastInferenceBackup));
      this.$delete(target, "_lastInferenceBackup");
      this.$set(target, "_hasAutoUpdate", false);
      this.$set(target, "_inferenceAccepted", false);
      this.showStatus(`${target.name || "この行"} の係数を推定前に戻しました。`);
    },
    openRowEffectInference(target, overwrite = false) {
      if (!target) return;
      this.ensureCoefficientValues(target);
      const suggestions = this.inferEffectTextCoefficients(target);
      const suggestionKeys = Object.keys(suggestions);
      if (suggestionKeys.length === 0) {
        this.showStatus(`${target.name || "この行"} から反映できる係数候補がありません。`, true);
        return;
      }
      if (target._inferenceAccepted && !overwrite) {
        overwrite = true;
      }
      if (!overwrite && this.getActionableInferenceKeys(target).length === 0) {
        this.showStatus(`${target.name || "この行"} は既に反映済み、または未設定推定では変更不要です。`, true);
        return;
      }
      if (this.pendingInference.target) {
        this.$set(this.pendingInference.target, "_inferenceCandidate", false);
      }
      this.$set(target, "_inferenceCandidate", true);
      this.pendingInference = {
        show: true,
        target,
        targetName: target.name || "この行",
        overwrite,
        suggestions,
      };
    },
    acceptPendingInferenceCurrentValues() {
      const target = this.pendingInference.target;
      if (!target) {
        this.cancelRowEffectInference();
        return;
      }
      this.$set(target, "_inferenceCandidate", false);
      this.$set(target, "_inferenceAccepted", true);
      this.showStatus(`${target.name || "この行"} は現在の係数を正として扱います。必要なら「再推定」できます。`);
      this.pendingInference = {
        show: false,
        target: null,
        targetName: "",
        overwrite: false,
        suggestions: {},
      };
    },
    cancelRowEffectInference() {
      if (this.pendingInference.target) {
        this.$set(this.pendingInference.target, "_inferenceCandidate", false);
      }
      this.pendingInference = {
        show: false,
        target: null,
        targetName: "",
        overwrite: false,
        suggestions: {},
      };
    },
    confirmRowEffectInference() {
      const target = this.pendingInference.target;
      if (!target) {
        this.cancelRowEffectInference();
        return;
      }
      const backup = this.cloneCoefficientValues(target.values);
      const updatedTabs = this.applyInferredCoefficientsToEffect(target, this.pendingInference.overwrite);
      const updatedKeys = Object.keys(updatedTabs);
      this.$set(target, "_inferenceCandidate", false);
      if (updatedKeys.length > 0) {
        this.$set(target, "_lastInferenceBackup", backup);
        this.$set(target, "_hasAutoUpdate", true);
        this.$set(target, "_inferenceAccepted", false);
        this.showStatus(`${target.name || "この行"} の係数を推定しました。違う場合は「戻す」で推定前に戻せます。`);
      } else {
        this.showStatus(`${target.name || "この行"} は推定候補がありますが、既存の係数を上書きしませんでした。`, true);
      }
      this.pendingInference = {
        show: false,
        target: null,
        targetName: "",
        overwrite: false,
        suggestions: {},
      };
    },
    applyAllEffectTextInference(overwrite = false) {
      const targets = [...(this.effects || []), ...(this.easyEffects || [])].filter(Boolean);
      if (targets.length === 0) {
        this.showStatus("推定対象のエフェクトがありません。", true);
        return;
      }
      let updatedEffectCount = 0;
      let updatedFieldCount = 0;
      let candidateEffectCount = 0;
      targets.forEach((target) => {
        this.ensureCoefficientValues(target);
        const suggestions = this.inferEffectTextCoefficients(target);
        const suggestionKeys = Object.keys(suggestions);
        if (suggestionKeys.length > 0) candidateEffectCount += 1;
        const updatedTabs = this.applyInferredCoefficientsToEffect(target, overwrite);
        const updatedKeys = Object.keys(updatedTabs);
        if (updatedKeys.length > 0) {
          this.$set(target, "_inferenceAccepted", false);
          updatedEffectCount += 1;
          updatedFieldCount += updatedKeys.length;
        }
      });
      if (updatedEffectCount > 0) {
        this.showStatus(
          overwrite
            ? `係数を上書き推定しました（${updatedEffectCount}件 / ${updatedFieldCount}項目）。`
            : `未設定の係数を推定しました（${updatedEffectCount}件 / ${updatedFieldCount}項目）。`
        );
      } else if (candidateEffectCount > 0 && !overwrite) {
        this.showStatus("推定候補はありますが、既存の係数を上書きしませんでした。必要なら『上書き推定』を使ってください。", true);
      } else {
        this.showStatus("反映できる係数候補がありません。ATK+Lv、+[Lv+1]DX、達成値+[Lv+2] などは手動入力できます。", true);
      }
    },
    updateComboAbility(index) {
      const combo = this.combos[index];
      const skill = combo.baseAbility.skill;
      const ability = this.getAbilityBySkill(skill);
      this.$set(combo.baseAbility, "statOverride", ability || "");
    },
    normalizeDx3TimingText(value) {
      return this.toFullWidthKana(String(value || ""))
        .replace(/[\s　・･／/：:]+/g, "")
        .trim();
    },
    isMajorActionTiming(value) {
      const text = this.normalizeDx3TimingText(value);
      return text.indexOf("メジャー") >= 0;
    },
    shouldWarnComboSkill(index, processedCombo = null) {
      const combo = this.combos[index] || {};
      const skill = String((combo.baseAbility && combo.baseAbility.skill) || "").trim();
      if (skill && skill !== "-") return false;
      const timing = processedCombo && processedCombo.timing !== undefined
        ? processedCombo.timing
        : (combo.timingMode === "manual" ? combo.manualTiming : "");
      return this.isMajorActionTiming(timing);
    },
    getAbilityBySkill(skill) {
      const s = String(skill || "")
        .replace(/[〈〉【】]/g, "")
        .replace(/\s+/g, "")
        .trim();
      if (!s || s === "-" || s === "シンドローム" || s === "効果参照") return "";
      if (s.indexOf("白兵") === 0 || s.indexOf("回避") === 0 || s.indexOf("運転") === 0) return "肉体";
      if (s.indexOf("射撃") === 0 || s.indexOf("知覚") === 0 || s.indexOf("芸術") === 0) return "感覚";
      if (s.indexOf("RC") === 0 || s.indexOf("意志") === 0 || s.indexOf("知識") === 0) return "精神";
      if (s.indexOf("交渉") === 0 || s.indexOf("調達") === 0 || s.indexOf("情報") === 0) return "社会";
      return "";
    },
    getBaseSkillKind(skill) {
      const s = String(skill || "").replace(/[〈〉【】]/g, "").trim();
      const base = s.split(":")[0].split("：")[0].trim();
      return ["運転", "芸術", "知識", "情報"].includes(base) ? base : "";
    },
    hasNamedSkillForBase(skill) {
      const base = this.getBaseSkillKind(skill);
      if (!base || String(skill || "").includes(":") || String(skill || "").includes("：")) return false;
      return (Array.isArray(this.characterSkills) ? this.characterSkills : []).some((entry) => {
        const label = String((entry && entry.label) || "").trim();
        return label.indexOf(base + ":") === 0 || label.indexOf(base + "：") === 0;
      });
    },
    shouldUseZeroForBaseSkill(skill) {
      return this.hasNamedSkillForBase(skill);
    },
    normalizeDx3CharacterSkills(source = []) {
      const result = [];
      const push = (label, value = "0", kind = "") => {
        const cleanLabel = String(label || "").trim();
        if (!cleanLabel || cleanLabel === "-") return;
        if (result.some((row) => row.label === cleanLabel)) return;
        result.push({
          label: cleanLabel,
          value: this.toDx3ZeroString(value),
          kind: kind || this.getBaseSkillKind(cleanLabel) || cleanLabel.split(":")[0] || cleanLabel,
          ability: this.getAbilityBySkill(cleanLabel),
        });
      };

      if (Array.isArray(source)) {
        source.forEach((row) => {
          if (typeof row === "string") {
            push(row, "0");
          } else if (row && typeof row === "object") {
            push(row.label || row.name || row.skill, row.value ?? row.level ?? row.lv ?? "0", row.kind || "");
          }
        });
      } else if (source && typeof source === "object") {
        Object.keys(source).forEach((key) => push(key, source[key]));
      }

      return result;
    },
    toDx3ZeroString(value) {
      const s = String(value ?? "").trim();
      return s === "" ? "0" : s;
    },
    getDefaultDx3ComboSkillOptions() {
      return ["-", "白兵", "射撃", "RC", "交渉", "回避", "知覚", "意志", "調達", "運転", "芸術", "知識", "情報"];
    },
    refreshDx3SkillOptions() {
      const baseCombo = this.getDefaultDx3ComboSkillOptions();
      const detailed = (Array.isArray(this.characterSkills) ? this.characterSkills : [])
        .map((entry) => String((entry && entry.label) || "").trim())
        .filter((label) => label && !baseCombo.includes(label));
      const comboOptions = [...new Set([...baseCombo, ...detailed])];

      this.$set(this.dropdownOptions, "baseSkillSelect", comboOptions);

      const effectBase = Array.isArray(this.dropdownOptions.skill) ? this.dropdownOptions.skill : [];
      const effectOptions = [...new Set([...effectBase, ...detailed])];
      this.$set(this.dropdownOptions, "skill", effectOptions);
    },
    normalizeDx3AbilitySet(source = {}) {
      const src = source && typeof source === "object" ? source : {};
      const read = (key, label) => {
        const value = src[key] ?? src[label];
        const numberValue = Number(value);
        return Number.isFinite(numberValue) ? numberValue : 0;
      };
      return {
        body: read("body", "肉体"),
        sense: read("sense", "感覚"),
        mind: read("mind", "精神"),
        social: read("social", "社会"),
      };
    },
    normalizeDx3SyndromeList(source) {
      const rawList = Array.isArray(source) ? source : [source];
      const list = rawList
        .flatMap((value) => String(value || "").split(/[／/、，,\n\r]+/))
        .map((name) => this.normalizeSyndromeName(String(name || "").trim()))
        .filter((name) => name && name !== "free" && name !== "その他（自由記入）");
      return [...new Set(list)];
    },
    extractDx3SyndromesFromText(text) {
      const raw = String(text || "");
      if (!raw) return [];
      const compactRaw = raw.replace(/[\s　・･＝=ー－-]/g, "");
      const found = [];
      this.dx3SyndromeNames.forEach((name) => {
        const normalized = this.normalizeSyndromeName(name);
        const compact = String(normalized || "").replace(/[\s　・･＝=ー－-]/g, "");
        if (raw.includes(normalized) || compactRaw.includes(compact)) found.push(normalized);
      });
      return this.normalizeDx3SyndromeList(found);
    },
    inferCharacterSyndromesFromCurrentSources() {
      const rows = [
        ...(Array.isArray(this.effects) ? this.effects : []),
        ...(Array.isArray(this.easyEffects) ? this.easyEffects : []),
      ];
      const sourceText = rows
        .map((source) => [source && source.name, source && source.effect, source && source.notes].filter(Boolean).join("\n"))
        .join("\n");
      return this.extractDx3SyndromesFromText(sourceText);
    },
    pickImportedSyndromes(data = {}) {
      const src = data && typeof data === "object" ? data : {};
      const candidates = [];

      if (Array.isArray(src.syndromes)) {
        candidates.push(...src.syndromes);
      } else if (src.syndromes || src.syndrome || src.syndromesText) {
        candidates.push(src.syndromes || src.syndrome || src.syndromesText);
      }

      candidates.push(
        src.syndrome1,
        src.syndrome01,
        src.Syndrome1,
        src.syndromeA,
        src.class1_name,
        src.syndrome2,
        src.syndrome02,
        src.Syndrome2,
        src.syndromeB,
        src.class2_name,
        src.syndrome3,
        src.syndrome03,
        src.Syndrome3,
        src.syndromeC,
        src.class3_name,
      );

      const fromImported = this.normalizeDx3SyndromeList(candidates);
      if (fromImported.length) return fromImported;

      // 旧保存データ向けの軽い保険。HTML再取得・HTML解析はGAS側へ寄せる。
      const sourceRows = [
        ...(Array.isArray(src.effects) ? src.effects : []),
        ...(Array.isArray(src.easyEffects) ? src.easyEffects : []),
      ];
      const sourceText = sourceRows
        .map((source) => [source && source.name, source && source.effect, source && source.notes].filter(Boolean).join("\n"))
        .join("\n");
      const textSources = [src.breed, src.class_type, src.characterType, src.profile, src.memo, src.sheetDescriptionM, src.sheetDescriptionS, sourceText]
        .map((value) => String(value || ""))
        .filter(Boolean)
        .join("\n");
      if (!textSources) return [];
      return this.extractDx3SyndromesFromText(textSources);
    },
    pickImportedAbilities(data = {}) {
      const src = data && typeof data === "object" ? data : {};
      const direct = src.abilities || src.ability || src.params || {};
      const abilities = this.normalizeDx3AbilitySet(direct);
      [
        ["body", "肉体", "Body", ["sttTotalBody", "NP1"]],
        ["sense", "感覚", "Sense", ["sttTotalSense", "NP2"]],
        ["mind", "精神", "Mind", ["sttTotalMind", "NP3"]],
        ["social", "社会", "Social", ["sttTotalSocial", "NP4"]],
      ].forEach(([key, label, en, aliases]) => {
        const aliasValue = aliases.map((alias) => src[alias]).find((value) => value !== undefined && value !== null && value !== "");
        const value = src[key] ?? src[label] ?? src[`base${en}`] ?? src[`ability${en}`] ?? aliasValue;
        const numberValue = Number(value);
        if (Number.isFinite(numberValue)) abilities[key] = numberValue;
      });
      return abilities;
    },
    applyImportedCharacterProfile(importedData = {}) {
      this.characterSyndromes = this.pickImportedSyndromes(importedData);
      this.characterAbilities = this.pickImportedAbilities(importedData);
      this.characterSkills = this.normalizeDx3CharacterSkills(
        importedData.characterSkills ||
          importedData.skills ||
          importedData.skillParams ||
          importedData.params ||
          [],
      );
      this.refreshDx3SkillOptions();
    },
    syncAllData(sourceType, sourceList) {
      if (this.isInitializing) return;

      const allLists = {
        effects: this.effects,
        easyEffects: this.easyEffects,
        items: this.items,
      };

      sourceList.forEach((sourceItem) => {
        if (!sourceItem.name) return;

        for (const targetType in allLists) {
          if (sourceType === targetType) continue;

          allLists[targetType].forEach((targetItem) => {
            if (targetItem.name === sourceItem.name) {
              const sourceValues = JSON.stringify(sourceItem.values);
              const targetValues = JSON.stringify(targetItem.values);
              if (sourceValues !== targetValues) {
                this.$set(targetItem, "values", JSON.parse(sourceValues));
              }
              if (targetItem.level !== sourceItem.level) {
                this.$set(targetItem, "level", sourceItem.level);
              }
            }
          });
        }
      });
    },
    updateAndSyncLevel(sourceType, index, value) {
      const newLevel = Number(value);
      if (isNaN(newLevel)) return;
      const item = this[sourceType][index];
      if (!item || Number(item.level) === newLevel) return;
      this.$set(item, "level", newLevel);
      this.syncEffectAndItemLevels(item.name, newLevel);
    },
    syncEffectAndItemLevels(changedName, newLevel) {
      if (!changedName || isNaN(newLevel)) return;
      const listsToSync = {
        effects: this.effects,
        easyEffects: this.easyEffects,
        items: this.items,
      };
      for (const listName in listsToSync) {
        listsToSync[listName].forEach((item) => {
          if (item.name === changedName && Number(item.level) !== newLevel) {
            this.$set(item, "level", newLevel);
          }
        });
      }
    },
    updateNameAndSync(sourceType, index, newName) {
      const item = this[sourceType][index];
      if (!item || item.name === newName) return;
      const oldName = item.name;
      this.$set(item, "name", newName);

      // oldNameが空文字列の場合は、同期処理を行わない
      if (oldName === "") {
        return;
      }

      const listsToUpdate = {
        effects: this.effects,
        easyEffects: this.easyEffects,
        items: this.items,
      };
      for (const listName in listsToUpdate) {
        listsToUpdate[listName].forEach((i) => {
          if (i !== item && i.name === oldName) {
            this.$set(i, "name", newName);
          }
        });
      }
      this.combos.forEach((combo) => {
        const updateNameInList = (list) => {
          if (!list) return null;
          const index = list.indexOf(oldName);
          if (index > -1) {
            const newList = [...list];
            newList[index] = newName;
            return newList;
          }
          return null;
        };
        const newEffectNames = updateNameInList(combo.effectNames);
        if (newEffectNames) {
          this.$set(combo, "effectNames", newEffectNames);
        }
        if (combo.itemNames) {
          const itemIndex = combo.itemNames.findIndex(
            (i) => i.name === oldName
          );
          if (itemIndex > -1) {
            this.$set(combo.itemNames[itemIndex], "name", newName);
          }
        }
      });
    },
    setDataDirty() {
      if (this.isInitializing) return;
      this.isDirty = true;
    },
    _parseItemFormula(formulaStr) {
      if (typeof formulaStr !== "string") return { base: "0", perLevel: "0" };
      const formula = formulaStr.replace(/\s/g, "");
      if (formula === "") return { base: "0", perLevel: "0" };

      const baseValue = this.evaluateDiceString(formula, 0);
      const valueAtLv1 = this.evaluateDiceString(formula, 1);

      const perLevelValue = {
        dice: valueAtLv1.dice - baseValue.dice,
        fixed: valueAtLv1.fixed - baseValue.fixed,
      };

      return {
        base: this.formatDiceString(baseValue),
        perLevel: this.formatDiceString(perLevelValue),
      };
    },
    parseAttackFormula(item) {
      if (!item || typeof item.attack !== "string") return;
      const parsed = this._parseItemFormula(item.attack);
      if (item.values.attack.base !== parsed.base) {
        this.$set(item.values.attack, "base", parsed.base);
      }
      if (item.values.attack.perLevel !== parsed.perLevel) {
        this.$set(item.values.attack, "perLevel", parsed.perLevel);
      }
    },
    parseAccuracyFormula(item) {
      if (!item || typeof item.accuracy !== "string") return;
      const parsed = this._parseItemFormula(item.accuracy);
      if (item.values.accuracy.base !== parsed.base) {
        this.$set(item.values.accuracy, "base", parsed.base);
      }
      if (item.values.accuracy.perLevel !== parsed.perLevel) {
        this.$set(item.values.accuracy, "perLevel", parsed.perLevel);
      }
    },
    parseGuardFormula(item) {
      if (!item || typeof item.guard !== "string") return;
      const parsed = this._parseItemFormula(item.guard);
      if (item.values.guard.base !== parsed.base) {
        this.$set(item.values.guard, "base", parsed.base);
      }
      if (item.values.guard.perLevel !== parsed.perLevel) {
        this.$set(item.values.guard, "perLevel", parsed.perLevel);
      }
    },
    updateAttackFormula(item) {
      if (!item || !item.values || !item.values.attack) return;
      const { base, perLevel } = item.values.attack;
      let formula = "";
      if (perLevel !== 0) {
        if (perLevel === 1) formula += "LV";
        else if (perLevel === -1) formula += "-LV";
        else formula += `LV*${perLevel}`;
      }
      if (base !== 0) {
        if (formula !== "" && base > 0) {
          formula += `+${base}`;
        } else {
          formula += `${base}`;
        }
      }
      if (item.attack !== formula) {
        this.$set(item, "attack", formula);
      }
    },
    updateAccuracyFormula(item) {
      if (!item || !item.values || !item.values.accuracy) return;
      const { base, perLevel } = item.values.accuracy;
      let formula = "";
      if (perLevel !== 0) {
        if (perLevel === 1) formula += "LV";
        else if (perLevel === -1) formula += "-LV";
        else formula += `LV*${perLevel}`;
      }
      if (base !== 0) {
        if (formula !== "" && base > 0) {
          formula += `+${base}`;
        } else {
          formula += `${base}`;
        }
      }
      if (item.accuracy !== formula) {
        this.$set(item, "accuracy", formula);
      }
    },
    updateGuardFormula(item) {
      if (!item || !item.values || !item.values.guard) return;
      const { base, perLevel } = item.values.guard;
      let formula = "";
      if (perLevel !== 0) {
        if (perLevel === 1) formula += "LV";
        else if (perLevel === -1) formula += "-LV";
        else formula += `LV*${perLevel}`;
      }
      if (base !== 0) {
        if (formula !== "" && base > 0) {
          formula += `+${base}`;
        } else {
          formula += `${base}`;
        }
      }
      if (item.guard !== formula) {
        this.$set(item, "guard", formula);
      }
    },
    handleEffectChange(newEffects, oldEffects) {
      if (!newEffects) return;
      newEffects.forEach((effect, index) => {
        const oldName = oldEffects?.[index]?.name;
        const newName = effect.name;
        if (newName !== oldName) {
          const name = (newName || "").toLowerCase();
          const isConcentrate =
            name.includes("コンセントレイト") ||
            name.includes("ｺﾝｾﾝﾄﾚｲﾄ") ||
            name.includes("コンセ") ||
            name.includes("リフレックス");
          if (isConcentrate) {
            effect.values.crit.base = 0;
            effect.values.crit.perLevel = -1;
            effect.values.crit.min = 7;
          }
        }
      });
    },
    addItem() {
      const newItem = {
        name: "",
        level: 1,
        type: "その他",
        skill: "-",
        accuracy: "",
        attack: "",
        guard: "",
        range: "至近",
        cost: "",
        xp: 0,
        notes: "",
        values: this.createDefaultValues(),
      };
      this.items.push(newItem);
    },
    removeItem(index) {
      this.items.splice(index, 1);
    },
    _getRelevantEffects(effectNames) {
      const allEffects = [...this.effects, ...this.easyEffects];
      if (!effectNames || !Array.isArray(effectNames)) {
        return [];
      }
      return effectNames
        .map((effectData) => {
          const name =
            typeof effectData === "string" ? effectData : effectData.name;
          if (!name || typeof name !== "string" || !name.trim()) return null;
          const trimmedName = name.trim();
          return allEffects.find(
            (effect) =>
              effect.name &&
              typeof effect.name === "string" &&
              effect.name.trim() === trimmedName
          );
        })
        .filter(Boolean);
    },
    showStatus(message, isError = false, duration = 2000) {
      this.toast.message = message;
      this.toast.isError = isError;
      this.toast.show = true;
      setTimeout(() => {
        this.toast.show = false;
      }, duration);
    },

    normalizeCharacterSheetUrl(urlText) {
      const raw = String(urlText || "").trim();
      if (!raw) return "";
      try {
        const url = new URL(raw.split("#")[0]);
        if (url.hostname.includes("charasheet.vampire-blood.net")) {
          const id = url.pathname.split("/").filter(Boolean).pop();
          return id ? `https://charasheet.vampire-blood.net/${id}` : raw.split("#")[0];
        }
        // yutorize系はDB側の移行に合わせ、ドメインを勝手に変換しない。
        return url.toString().split("#")[0];
      } catch (e) {
        return raw.split("#")[0];
      }
    },
    getCharacterSheetDbIds(urlText) {
      const canonical = this.normalizeCharacterSheetUrl(urlText);
      return canonical ? [canonical] : [];
    },
    normalizeCurrentCharacterSheetUrl() {
      const normalized = this.normalizeCharacterSheetUrl(this.characterSheetUrl);
      if (normalized && this.characterSheetUrl !== normalized) {
        this.characterSheetUrl = normalized;
      }
      return normalized;
    },
    async refreshSheetData() {
      if (!this.characterSheetUrl) {
        this.showStatus("キャラクターシートURLを入力してください。", true);
        return;
      }
      this.normalizeCurrentCharacterSheetUrl();
      await this.importFromSheet(true, false, "all");
    },
    validateInputs() {
      if (!this.characterSheetUrl) {
        this.showStatus("キャラクターシートのURLを入力してください。", true);
        return false;
      }
      return true;
    },
    async overwriteSave() {
      const confirmed = await this.showConfirmation(
        "データの上書き保存",
        "現在の内容でデータを上書き保存しますか？<br>（このURLのデータがなければ新規作成されます）"
      );
      if (
        !this.validateInputs() ||
        !this.gasWebAppUrl.startsWith("https://script.google.com/") ||
        !confirmed
      ) {
        if (!confirmed) this.showStatus("保存をキャンセルしました。");
        return;
      }
      this.normalizeCurrentCharacterSheetUrl();
      const dbId = this.normalizeCharacterSheetUrl(this.characterSheetUrl);
      this.isBusy = true;
      this.showStatus("保存中...", false, 0);
      this.generateShareUrl();
      const normalizedSyndromes = this.normalizeDx3SyndromeList(this.characterSyndromes || []);
      const dataToSave = {
        characterName: this.characterName,
        characterSyndromes: normalizedSyndromes,
        syndromes: normalizedSyndromes,
        syndrome1: normalizedSyndromes[0] || "",
        syndrome2: normalizedSyndromes[1] || "",
        syndrome3: normalizedSyndromes[2] || "",
        class1_name: normalizedSyndromes[0] || "",
        class2_name: normalizedSyndromes[1] || "",
        class3_name: normalizedSyndromes[2] || "",
        characterAbilities: this.characterAbilities,
        characterSkills: this.normalizeDx3CharacterSkills(this.characterSkills || []),
        pcScenarioCounterValues: this.pcScenarioCounterValues || {},
        pcScenarioManualCounters: this.normalizePcScenarioManualCounters(this.pcScenarioManualCounters || []),
        pcScenarioCounterOverrides: this.normalizePcScenarioCounterOverrides(this.pcScenarioCounterOverrides || {}),
        pcScenarioStatuses: this.buildPcKomaStatusRows(),
        totalXp: this.totalXp,
        otherXp: this.otherXp,
        effects: this.effects,
        easyEffects: this.easyEffects,
        items: this.items,
        combos: this.combos,
      };
      try {
        const response = await fetch(this.gasWebAppUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            // ▼▼▼ ここから修正 ▼▼▼
            tool: "comboGenerator", // どのツールからのリクエストかを示す
            action: "save", // 実行したいアクション
            // ▲▲▲ ここまで修正 ▲▲▲
            id: dbId,
            data: dataToSave,
            shareUrl: this.shareUrl,
          }),
        });
        const result = await this.readJsonResponse(response, "GAS保存API");
        if (result.status !== "success")
          throw new Error(result.message || "不明なエラー");
        this.showStatus("保存が完了しました！");
        this.isDirty = false;
      } catch (error) {
        console.error("Save Error:", error);
        this.showStatus(`保存エラー: ${error.message}`, true);
      } finally {
        this.isBusy = false;
      }
    },
    handleBeforeUnload(e) {
      if (this.dx3EnemyViewMode) return;
      if (this.isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    },
    async deleteFromDb() {
      // ▼▼▼ 修正箇所: 未保存時のメッセージ追加 ▼▼▼
      let warning = "";
      if (this.isDirty) {
        warning =
          "<br><br>⚠️ <strong>注意: 現在の編集内容は保存されていません。</strong>";
      }

      const confirmed = await this.showConfirmation(
        "データの削除",
        `本当にこのURLのデータを削除しますか？<br>この操作は元に戻せません。<br><br>URL: ${this.characterSheetUrl}${warning}`
      );
      if (
        !this.validateInputs() ||
        !this.gasWebAppUrl.startsWith("https://script.google.com/") ||
        !confirmed
      ) {
        if (!confirmed) this.showStatus("削除をキャンセルしました。");
        return;
      }
      this.normalizeCurrentCharacterSheetUrl();
      const dbId = this.normalizeCharacterSheetUrl(this.characterSheetUrl);
      this.isBusy = true;
      this.showStatus("削除中...", false, 0);
      try {
        const response = await fetch(this.gasWebAppUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            // ▼▼▼ ここから修正 ▼▼▼
            tool: "comboGenerator", // どのツールからのリクエストかを示す
            action: "delete", // 実行したいアクション
            // ▲▲▲ ここまで修正 ▲▲▲
            id: dbId,
          }),
        });
        const result = await this.readJsonResponse(response, "GAS削除API");
        if (result.status === "success") {
          this.showStatus("削除しました。");
        } else if (result.status === "not_found") {
          this.showStatus("削除対象のデータは見つかりませんでした。", true);
        } else {
          throw new Error(result.message || "不明なエラー");
        }
      } catch (error) {
        console.error("Delete Error:", error);
        this.showStatus(`削除エラー: ${error.message}`, true);
      } finally {
        this.isBusy = false;
      }
    },
    async loadFromDb(skipConfirm = false) {
      if (!this.validateInputs()) return;
      this.normalizeCurrentCharacterSheetUrl();

      // ▼▼▼ 修正箇所: 未保存時のメッセージ分岐 ▼▼▼
      let confirmMsg =
        "現在の表示内容は破棄されます。DBからデータを読み込みますか？";
      if (this.isDirty) {
        confirmMsg =
          "⚠️ <strong>編集中のデータは保存されていません！</strong><br>読み込むと変更が失われます。<br>本当に読み込みますか？";
      }

      if (
        !skipConfirm &&
        !(await this.showConfirmation("DBからの読み込み", confirmMsg))
      ) {
        // ▲▲▲ 修正ここまで ▲▲▲
        this.showStatus("読み込みをキャンセルしました。");
        return;
      }
      const loadAbortSnapshot = {
        characterName: this.characterName,
        characterSyndromes: JSON.parse(JSON.stringify(this.characterSyndromes || [])),
        characterAbilities: JSON.parse(JSON.stringify(this.characterAbilities || {})),
        characterSkills: JSON.parse(JSON.stringify(this.characterSkills || [])),
        pcScenarioCounterValues: JSON.parse(JSON.stringify(this.pcScenarioCounterValues || {})),
        pcScenarioManualCounters: JSON.parse(JSON.stringify(this.pcScenarioManualCounters || [])),
        pcScenarioCounterOverrides: JSON.parse(JSON.stringify(this.pcScenarioCounterOverrides || {})),
        totalXp: this.totalXp,
        otherXp: this.otherXp,
        effects: JSON.parse(JSON.stringify(this.effects || [])),
        easyEffects: JSON.parse(JSON.stringify(this.easyEffects || [])),
        items: JSON.parse(JSON.stringify(this.items || [])),
        combos: JSON.parse(JSON.stringify(this.combos || [])),
        isDirty: this.isDirty,
      };

      this.isBusy = true;
      this.showStatus("DBにアクセス中...", false, 0);
      try {
        const candidateIds = this.getCharacterSheetDbIds(this.characterSheetUrl);
        let result = null;
        for (const id of candidateIds) {
          const url = new URL(this.gasWebAppUrl);
          url.searchParams.append("id", id);
          const response = await fetch(url);
          result = await this.readJsonResponse(response, "GAS読込API");
          if (result.status === "success") {
            if (this.characterSheetUrl !== id) this.characterSheetUrl = id;
            break;
          }
        }
        result = result || { status: "not_found" };
        if (result.status === "success") {
          const d = result.data;
          this.characterName = d.characterName || "名称未設定";
          this.characterSyndromes = this.pickImportedSyndromes(d);
          this.characterAbilities = this.normalizeDx3AbilitySet(d.characterAbilities || d.abilities || {});
          this.characterSkills = this.normalizeDx3CharacterSkills(d.characterSkills || d.skills || d.params || []);
          this.refreshDx3SkillOptions();
          this.pcScenarioCounterValues = { ...((d.pcScenarioCounterValues && typeof d.pcScenarioCounterValues === "object") ? d.pcScenarioCounterValues : {}) };
          this.pcScenarioManualCounters = this.normalizePcScenarioManualCounters(d.pcScenarioManualCounters || d.pcScenarioCounters || []);
          this.pcScenarioCounterOverrides = this.normalizePcScenarioCounterOverrides(d.pcScenarioCounterOverrides || {});
          this.totalXp = d.totalXp || 130;
          this.otherXp = d.otherXp || 0;
          this.effects = (d.effects || []).map((e) => ({
            ...this.createDefaultEffect(),
            ...e,
            level: Number(e.level) || 1,
            values: { ...this.createDefaultValues(), ...(e.values || {}) },
          }));
          this.easyEffects = (d.easyEffects || []).map((e) => ({
            ...this.createDefaultEffect(),
            ...e,
            level: Number(e.level) || 1,
            values: { ...this.createDefaultValues(), ...(e.values || {}) },
          }));
          this.items = (d.items || []).map((i) => ({
            ...i,
            level: Number(i.level) || 1,
            values: { ...this.createDefaultValues(), ...(i.values || {}) },
          }));
          [...this.effects, ...this.easyEffects, ...this.items].forEach((source) => {
            this.ensureCoefficientValues(source);
          });
          this.items.forEach((item) => {
            this.parseAttackFormula(item);
            this.parseAccuracyFormula(item);
            this.parseGuardFormula(item);
          });
          this.combos = (d.combos || []).map((c) => ({
            ...this.createDefaultCombo(),
            ...c,
          }));

          // ▼▼▼ 追加: 読み込みデータに能力値設定がない場合、技能から補完する ▼▼▼
          this.combos.forEach((combo) => {
            if (!combo.baseAbility.statOverride) {
              const skill = combo.baseAbility.skill || "白兵";
              combo.baseAbility.statOverride =
                this.skillToAbilityMap[skill] || "肉体";
            }
          });
          if (this.combos.length === 0) {
            this.addCombo();
          }
          this.isDirty = false;
          const updateType = await this.showUpdateOptions(
            "保存データの読み込み完了",
            "保存済みデータを読み込みました。<br>キャラクターシート側の最新内容も取り込む場合は、更新範囲を選んでください。<br><br><strong>どの選択でも、現在保存されているコンボデータは維持されます。</strong>"
          );

          if (updateType === "abort") {
            this.characterName = loadAbortSnapshot.characterName;
            this.characterSyndromes = loadAbortSnapshot.characterSyndromes;
            this.characterAbilities = loadAbortSnapshot.characterAbilities;
            this.characterSkills = loadAbortSnapshot.characterSkills;
            this.refreshDx3SkillOptions();
            this.pcScenarioCounterValues = loadAbortSnapshot.pcScenarioCounterValues;
            this.pcScenarioManualCounters = loadAbortSnapshot.pcScenarioManualCounters;
            this.pcScenarioCounterOverrides = loadAbortSnapshot.pcScenarioCounterOverrides;
            this.totalXp = loadAbortSnapshot.totalXp;
            this.otherXp = loadAbortSnapshot.otherXp;
            this.effects = loadAbortSnapshot.effects;
            this.easyEffects = loadAbortSnapshot.easyEffects;
            this.items = loadAbortSnapshot.items;
            this.combos = loadAbortSnapshot.combos;
            this.isDirty = loadAbortSnapshot.isDirty;
            this.showStatus("読み込みをキャンセルしました。");
            return;
          }

          if (updateType === "all") {
            await this.importFromSheet(true, true, "all");
          } else if (updateType === "effects") {
            await this.importFromSheet(true, true, "effects");
          } else {
            this.showStatus("DBからデータを読み込みました。");
          }
          this.$nextTick(() => {
            this.detectAutoUpdateAvailable();
          });
        } else if (result.status === "not_found") {
          if (
            await this.showConfirmation(
              "新規データ引用",
              "DBにデータがありません。<br>キャラクターシートから新規にデータを引用しますか？"
            )
          ) {
            this.otherXp = 0;
            await this.importFromSheet(false, true);
          } else {
            this.showStatus("操作をキャンセルしました。");
          }
        } else {
          throw new Error(result.message || "不明なエラー");
        }
      } catch (error) {
        console.error("Load/Import Error:", error);
        this.showStatus(`エラー: ${error.message}`, true);
      } finally {
        this.isBusy = false;
      }
    },
    isYutoSheetUrl(url) {
      try {
        const u = new URL(url);
        return u.hostname.includes("yutorize.2-d.jp") || u.hostname.includes("yutorize.work");
      } catch (e) {
        return String(url || "").includes("yutorize.2-d.jp") || String(url || "").includes("yutorize.work");
      }
    },
    buildImportSummary(importedData, effectsCount, easyEffectsCount, itemsCount) {
      const xpLines = [];
      const total = importedData.expTotal ?? importedData.totalXp;
      const used = importedData.expUsed ?? importedData.usedXp;
      const rest = importedData.expRest ?? importedData.restXp;
      if (total !== undefined && total !== null && total !== "") xpLines.push(`・総経験点: ${total}`);
      if (used !== undefined && used !== null && used !== "") xpLines.push(`・使用経験点: ${used}`);
      if (rest !== undefined && rest !== null && rest !== "") xpLines.push(`・残経験点: ${rest}`);
      if (xpLines.length === 0 && importedData.totalXp !== undefined) xpLines.push(`・経験点: ${importedData.totalXp}`);
      return [
        ...xpLines,
        `・エフェクト: ${effectsCount}件`,
        `・イージーエフェクト: ${easyEffectsCount}件`,
        `・アイテム: ${itemsCount}件`,
      ].join("<br>");
    },
    async importFromSheet(
      mergeMode = false,
      skipConfirmation = false,
      importType = "all"
    ) {
      if (!this.characterSheetUrl) {
        this.showStatus("キャラクターシートのURLを入力してください。", true);
        return;
      }
      this.isBusy = true;
      this.showStatus("キャラシから引用中...", false, 0);
      const existingValues = new Map();
      if (mergeMode) {
        [...this.effects, ...this.easyEffects, ...this.items].forEach(
          (item) => {
            if (item.name) {
              existingValues.set(item.name, item.values);
            }
          }
        );
      }
      try {
        let importedData;
        if (this.isYutoSheetUrl(this.characterSheetUrl)) {
          importedData = await this.importFromYutoSheet_direct(
            this.characterSheetUrl
          );
        } else if (
          this.characterSheetUrl.includes("charasheet.vampire-blood.net")
        ) {
          importedData = await this.importFromHokanjo_gas(
            this.characterSheetUrl
          );
        } else {
          throw new Error("サポートされていないURLです。");
        }
        const effectsCount = (importedData.effects || []).length;
        const easyEffectsCount = (importedData.easyEffects || []).length;
        const itemsCount = (importedData.items || []).length;
        const confirmMessage = mergeMode
          ? `以下の内容でキャラクター名、経験点、エフェクト、アイテムを更新しますか？\n（コンボデータは維持されます）\n\n`
          : `「${importedData.characterName}」のデータを新規に引用しますか？\n（現在のデータは全て上書きされます）\n\n`;
        if (
          !skipConfirmation &&
          !(await this.showConfirmation(
            mergeMode ? "データ更新の確認" : "新規引用の確認",
            confirmMessage +
              this.buildImportSummary(importedData, effectsCount, easyEffectsCount, itemsCount)
          ))
        ) {
          this.showStatus("引用をキャンセルしました。");
          this.isBusy = false;
          return;
        }
        this.characterName = importedData.characterName;
        this.applyImportedCharacterProfile(importedData);
        this.totalXp = importedData.totalXp;
        if (!mergeMode) {
          this.otherXp = 0;
          this.combos = (importedData.combos && importedData.combos.length)
            ? importedData.combos.map((c) => ({ ...this.createDefaultCombo(), ...c }))
            : [];
          if (this.combos.length === 0) this.addCombo();
        }
        const defaultEffects = this.effects.filter((e) =>
          this.isEssentialEffect(e.name)
        );
        const importedEffects = (importedData.effects || []).map((e) => ({
          ...this.createDefaultEffect(),
          ...e,
          values:
            mergeMode && existingValues.get(e.name)
              ? { ...this.createDefaultValues(), ...existingValues.get(e.name) }
              : this.createDefaultValues(),
        }));
        const mergedEffects = [...defaultEffects];
        importedEffects.forEach((imported) => {
          const existingIndex = mergedEffects.findIndex(
            (e) => e.name === imported.name
          );
          if (existingIndex > -1) {
            mergedEffects[existingIndex] = imported;
          } else {
            mergedEffects.push(imported);
          }
        });
        this.effects = mergedEffects;
        this.easyEffects = (importedData.easyEffects || []).map((e) => ({
          ...this.createDefaultEffect(),
          ...e,
          values:
            mergeMode && existingValues.get(e.name)
              ? { ...this.createDefaultValues(), ...existingValues.get(e.name) }
              : this.createDefaultValues(),
        }));
        const defaultItem = {
          name: "",
          level: 1,
          type: "その他",
          skill: "-",
          accuracy: "",
          attack: "",
          guard: "",
          range: "至近",
          cost: "",
          xp: 0,
          notes: "",
        };
        if (importType === "all") {
          this.items = (importedData.items || []).map((i) => ({
            ...defaultItem,
            ...i,
            values:
              mergeMode && existingValues.get(i.name)
                ? {
                    ...this.createDefaultValues(),
                    ...existingValues.get(i.name),
                  }
                : this.createDefaultValues(),
          }));
          this.items.forEach((item) => {
            this.parseAttackFormula(item);
            this.parseAccuracyFormula(item);
            this.parseGuardFormula(item);
          });
        }
        let statusMessage = "キャラクターシートからデータを引用しました！";
        if (mergeMode) {
          if (importType === "all") {
            statusMessage = "エフェクトとアイテムを更新しました！";
          } else {
            statusMessage = "エフェクトを更新しました！";
          }
        }
        this.showStatus(statusMessage);
        this.isDirty = false;
        this.$nextTick(() => {
          this.detectAutoUpdateAvailable();
        });
      } catch (error) {
        console.error("Import Error:", error);
        this.showStatus(`引用エラー: ${error.message}`, true, 6000);
      } finally {
        this.isBusy = false;
      }
    },
    async fetchYutoJson(yutoJsonUrl) {
      const fetchJson = async (fetchUrl, label) => {
        const response = await fetch(fetchUrl, { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`${label} ステータス: ${response.status}`);
        }
        return await this.readJsonResponse(response, label);
      };
      try {
        return await fetchJson(yutoJsonUrl, "直接取得");
      } catch (directError) {
        console.warn("YutoSheet direct fetch failed. Trying CORS proxy.", directError);
      }
      const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(yutoJsonUrl)}`;
      try {
        return await fetchJson(proxyUrl, "プロキシ取得");
      } catch (proxyError) {
        console.error("YutoSheet proxy fetch failed.", proxyError);
        throw new Error(
          "ゆとシートJSONを取得できませんでした。CORS制限、プロキシ不調、またはシートの公開設定を確認してください。"
        );
      }
    },
    async importFromYutoSheet_direct(url) {
      const yutoUrl = new URL(url);
      yutoUrl.searchParams.set("mode", "json");
      const jsonData = await this.fetchYutoJson(yutoUrl.toString());
      const effects = [];
      const easyEffects = [];
      const items = [];
      const effectNum = parseInt(jsonData.effectNum, 10) || 0;
      for (let i = 1; i <= effectNum; i++) {
        const nameKey = `effect${i}Name`;
        if (jsonData[nameKey]) {
          const effect = {
            name: this.normalizeImportedString(jsonData[nameKey]),
            level: parseInt(jsonData[`effect${i}Lv`], 10) || 1,
            maxLevel: 5,
            timing: this.normalizeSkillName(
              this.normalizeImportedString(jsonData[`effect${i}Timing`])
            ),
            skill: this.normalizeSkillName(
              this.normalizeImportedString(jsonData[`effect${i}Skill`])
            ),
            difficulty:
              this.normalizeImportedString(jsonData[`effect${i}Dfclty`]) ||
              "自動",
            target:
              this.normalizeImportedString(jsonData[`effect${i}Target`]) || "",
            range:
              this.normalizeImportedString(jsonData[`effect${i}Range`]) || "",
            cost:
              this.normalizeImportedString(jsonData[`effect${i}Encroach`]) ||
              "",
            limit:
              this.normalizeImportedString(jsonData[`effect${i}Restrict`]) ||
              "",
            effect:
              this.normalizeImportedString(jsonData[`effect${i}Note`]) || "",
          };
          if (jsonData[`effect${i}Type`] === "easy") {
            easyEffects.push(effect);
          } else if (jsonData[`effect${i}Type`] !== "auto") {
            effects.push(effect);
          }
        }
      }
      const itemNum = parseInt(jsonData.itemNum, 10) || 0;
      for (let i = 1; i <= itemNum; i++) {
        items.push({
          name: this.normalizeImportedString(jsonData[`item${i}Name`]) || "",
          level: 1,
          type: this.normalizeSkillName(
            this.normalizeImportedString(jsonData[`item${i}Type`])
          ),
          skill: "-",
          accuracy: "",
          attack: "",
          guard: "",
          range: "",
          cost: "",
          xp: 0,
          notes: this.normalizeImportedString(jsonData[`item${i}Note`]) || "",
        });
      }
      const weaponNum = parseInt(jsonData.weaponNum, 10) || 0;
      for (let i = 1; i <= weaponNum; i++) {
        items.push({
          name: this.normalizeImportedString(jsonData[`weapon${i}Name`]) || "",
          level: 1,
          type: "武器",
          skill: this.normalizeSkillName(
            this.normalizeImportedString(jsonData[`weapon${i}Skill`])
          ),
          accuracy: jsonData[`weapon${i}Acc`] || "0",
          attack: jsonData[`weapon${i}Atk`] || "0",
          guard: jsonData[`weapon${i}Guard`] || "0",
          range: jsonData[`weapon${i}Range`] || "至近",
          cost: "",
          xp: 0,
          notes: this.normalizeImportedString(jsonData[`weapon${i}Note`]) || "",
        });
      }
      const armorNum = parseInt(jsonData.armorNum, 10) || 0;
      for (let i = 1; i <= armorNum; i++) {
        items.push({
          name: this.normalizeImportedString(jsonData[`armor${i}Name`]) || "",
          level: 1,
          type: "防具",
          skill: "-",
          accuracy: "",
          attack: "",
          guard: jsonData[`armor${i}Def`] || "0",
          range: "",
          cost: "",
          xp: 0,
          notes: this.normalizeImportedString(jsonData[`armor${i}Note`]) || "",
        });
      }

      const combos = [];
      const comboNum = parseInt(jsonData.comboNum, 10) || 0;
      for (let i = 1; i <= comboNum; i++) {
        const comboName = this.normalizeImportedString(jsonData[`combo${i}Name`]) || "";
        const comboText = this.normalizeImportedString(jsonData[`combo${i}Combo`]) || "";
        if (!comboName && !comboText) continue;
        const effectNames = comboText
          .split(/[+＋]/)
          .map((name) => this.normalizeImportedString(name).trim())
          .filter(Boolean)
          .map((name) => ({ name, showInComboName: true }));
        combos.push({
          ...this.createDefaultCombo(),
          name: comboName || "",
          effectNames,
          baseAbility: {
            skill: this.normalizeSkillName(this.normalizeImportedString(jsonData[`combo${i}Skill`])) || "-",
            statOverride: "",
          },
          manualTarget: this.normalizeImportedString(jsonData[`combo${i}Target`]) || "",
          targetMode: jsonData[`combo${i}Target`] ? "manual" : "auto",
          manualRange: this.normalizeImportedString(jsonData[`combo${i}Range`]) || "",
          rangeMode: jsonData[`combo${i}Range`] ? "manual" : "auto",
          manualTiming: this.normalizeSkillName(this.normalizeImportedString(jsonData[`combo${i}Timing`])) || "",
          timingMode: jsonData[`combo${i}Timing`] ? "manual" : "auto",
          cost_manual: Number(jsonData[`combo${i}Encroach`]) || 0,
        });
      }
      return {
        characterName: this.normalizeImportedString(
          jsonData.characterName || jsonData.pc_name
        ),
        syndromes: this.pickImportedSyndromes(jsonData),
        abilities: this.pickImportedAbilities(jsonData),
        characterSkills: this.normalizeDx3CharacterSkills(jsonData.characterSkills || jsonData.skills || []),
        totalXp: parseInt(jsonData.expTotal, 10) || 130,
        expTotal: parseInt(jsonData.expTotal, 10) || undefined,
        expUsed: parseInt(jsonData.expUsed, 10) || undefined,
        expRest: parseInt(jsonData.expRest, 10) || undefined,
        effects: effects,
        easyEffects: easyEffects,
        items: items,
        combos: combos,
      };
    },
    async importFromHokanjo_gas(url) {
      const gasUrl = new URL(this.gasWebAppUrl);
      gasUrl.searchParams.append("action", "import");
      gasUrl.searchParams.append("url", url);
      const response = await fetch(gasUrl);
      const result = await this.readJsonResponse(response, "キャラクター保管所引用API");
      if (result.status === "success") {
        const normalizeRecursively = (obj) => {
          if (typeof obj === "string") {
            return this.normalizeImportedString(obj);
          }
          if (Array.isArray(obj)) {
            return obj.map((item) => normalizeRecursively(item));
          }
          if (typeof obj === "object" && obj !== null) {
            const newObj = {};
            for (const key in obj) {
              if (Object.prototype.hasOwnProperty.call(obj, key)) {
                newObj[key] = normalizeRecursively(obj[key]);
              }
            }
            return newObj;
          }
          return obj;
        };
        const data = normalizeRecursively(result.data);
        const syndromes = this.pickImportedSyndromes(data);
        if (syndromes.length) {
          data.syndromes = syndromes;
        }
        data.characterSkills = this.normalizeDx3CharacterSkills(
          data.characterSkills || data.skills || data.skillParams || data.params || [],
        );
        return data;
      } else {
        throw new Error(
          result.message || "キャラクター保管所の解析に失敗しました。"
        );
      }
    },
    isEssentialEffect(effectName) {
      const essentialEffects = ["ワーディング", "リザレクト"];
      return essentialEffects.includes(effectName);
    },
    createDefaultEffect() {
      return {
        name: "",
        level: 1,
        maxLevel: 1,
        timing: "",
        skill: "",
        difficulty: "",
        target: "",
        range: "",
        cost: "",
        limit: "",
        effect: "",
        notes: "",
        values: this.createDefaultValues(),
      };
    },
    createDefaultValues() {
      const values = {};
      const tabKeys = [
        "dice",
        "achieve",
        "attack",
        "accuracy",
        "guard",
        "crit",
      ];
      tabKeys.forEach((key) => {
        values[key] = {
          base: 0,
          perLevel: 0,
          isDiceInput: false,
          isPerLevelDiceInput: false,
        };
      });
      values.attack.max = "";
      values.crit.min = 10;
      // isDiceInputはcritには不要なので削除
      delete values.crit.isDiceInput;
      delete values.crit.isPerLevelDiceInput;
      return values;
    },
    isEffectExcluded(effect) {
      if (!this.isEffectSelectModalOpen) return false;
      const combo = this.combos[this.editingComboIndex];
      if (!combo) return false;

      const effectData = (combo.effectNames || []).find(
        (e) => e.name === effect.name
      );
      const showInComboName = effectData ? effectData.showInComboName : true;

      return effect.timing === "マイナー" && !showInComboName;
    },
    isEffectDisabled(source) {
      if (!source || !source.timing) return false;

      const isCurrentlySelected = this.tempSelectedEffects.some(
        (e) => e.name === source.name
      );
      if (isCurrentlySelected) {
        return false; // 選択解除は常に許可
      }

      const ignoreTimings = ["オート", "常時", "効果参照", "-"];
      if (ignoreTimings.includes(source.timing)) {
        return false;
      }

      const coreEffects = this.tempSelectedEffects.filter(
        (e) => !ignoreTimings.includes(e.timing)
      );

      if (coreEffects.length === 0) {
        return false;
      }

      const allProposedTimings = [
        ...coreEffects.map((e) => e.timing),
        source.timing,
      ];

      const isMajor = (timing) => timing.includes("メジャー");
      const isReaction = (timing) => timing.includes("リア");

      const hasPureMajor = allProposedTimings.some(
        (t) => isMajor(t) && !isReaction(t)
      );
      const hasPureReaction = allProposedTimings.some(
        (t) => isReaction(t) && !isMajor(t)
      );

      // 純粋なメジャーと純粋なリアクションは共存できない
      if (hasPureMajor && hasPureReaction) {
        return true;
      }

      // メジャー/リアクション系と、それ以外のタイミング(マイナーなど)は共存できない
      const hasMainAction = allProposedTimings.some(
        (t) => isMajor(t) || isReaction(t)
      );
      const hasOtherAction = allProposedTimings.some(
        (t) => !isMajor(t) && !isReaction(t) && !ignoreTimings.includes(t)
      );

      if (hasMainAction && hasOtherAction) {
        return true;
      }

      // マイナーアクションなどが複数種類ある場合は共存できない
      const otherActions = allProposedTimings.filter(
        (t) => !isMajor(t) && !isReaction(t) && !ignoreTimings.includes(t)
      );
      if (otherActions.length > 1) {
        const firstOtherAction = otherActions[0];
        if (otherActions.some((t) => t !== firstOtherAction)) {
          return true;
        }
      }

      return false;
    },

    getEffectDragList(listName) {
      if (listName === "effects") return this.effects;
      if (listName === "easyEffects") return this.easyEffects;
      return null;
    },
    startEffectDrag(event, listName, index) {
      const list = this.getEffectDragList(listName);
      const fromIndex = Number(index);
      if (!Array.isArray(list) || fromIndex < 0 || fromIndex >= list.length) return;
      this.effectDragState = { listName, index: fromIndex };
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.add("is-dragging");
      if (event && event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", `${listName}:${fromIndex}`);
        if (row) event.dataTransfer.setDragImage(row, 24, 12);
      }
    },
    dragOverEffectRow(event) {
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.add("is-drag-over");
    },
    dragLeaveEffectRow(event) {
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.remove("is-drag-over");
    },
    dropEffectRow(event, listName, toIndex) {
      const drag = this.effectDragState || {};
      const fromIndex = Number(drag.index);
      const destIndex = Number(toIndex);
      const row = event && event.currentTarget ? event.currentTarget.closest("tr") : null;
      if (row) row.classList.remove("is-drag-over");
      if (drag.listName !== listName) {
        this.endEffectDrag();
        return;
      }
      this.moveEffectRow(listName, fromIndex, destIndex);
      this.endEffectDrag();
    },
    endEffectDrag() {
      this.effectDragState = { listName: "", index: -1 };
      this.$nextTick(() => {
        const root = this.$el || document;
        root.querySelectorAll(".effects-table tr.is-dragging, .combo-source-table tr.is-dragging")
          .forEach((row) => row.classList.remove("is-dragging"));
        root.querySelectorAll(".effects-table tr.is-drag-over, .combo-source-table tr.is-drag-over")
          .forEach((row) => row.classList.remove("is-drag-over"));
      });
    },
    moveEffectRow(listName, fromIndex, toIndex) {
      const list = this.getEffectDragList(listName);
      const from = Number(fromIndex);
      const to = Number(toIndex);
      if (!Array.isArray(list) || !Number.isInteger(from) || !Number.isInteger(to)) return false;
      if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return false;
      const item = list.splice(from, 1)[0];
      list.splice(to, 0, item);
      this.setDataDirty();
      return true;
    },
    addEffect() {
      this.effects.push(this.createDefaultEffect());
    },
    removeEffect(index) {
      this.effects.splice(index, 1);
    },
    addEasyEffect() {
      this.easyEffects.push(this.createDefaultEffect());
    },
    removeEasyEffect(index) {
      this.easyEffects.splice(index, 1);
    },
    createDefaultCombo() {
      return {
        name: "",
        effectNames: [],
        itemNames: [],
        atk_weapon: 0,
        cost_manual: 0,
        comboLevelBonus: 0,
        flavor: "",
        effectDescriptionMode: "auto",
        manualEffectDescription: "",
        enableAdvancedParsing: false,
        baseAbility: { skill: "白兵", statOverride: "肉体" },
        appliedBuffs: [],
        manualTarget: "",
        targetMode: "auto",
        manualRange: "",
        rangeMode: "auto",
        timingMode: "auto",
        manualTiming: "",
      };
    },
    addCombo() {
      this.combos.push(this.createDefaultCombo());
    },
    copyCombo(index) {
      const originalCombo = this.combos[index];
      const copiedCombo = JSON.parse(JSON.stringify(originalCombo));
      copiedCombo.name = `${originalCombo.name}(コピー)`;
      this.combos.splice(index + 1, 0, copiedCombo);
      this.setDataDirty();
    },
    removeCombo(index) {
      this.combos.splice(index, 1);
      this.setDataDirty();
    },
    moveComboUp(index) {
      if (index > 0) {
        const combo = this.combos[index];
        this.combos.splice(index, 1);
        this.combos.splice(index - 1, 0, combo);
        this.setDataDirty();
      }
    },
    moveComboDown(index) {
      if (index < this.combos.length - 1) {
        const combo = this.combos[index];
        this.combos.splice(index, 1);
        this.combos.splice(index + 1, 0, combo);
        this.setDataDirty();
      }
    },
    evaluateDiceString(str, level = 0) {
      if (typeof str !== "string" && typeof str !== "number") {
        return { dice: 0, fixed: 0 };
      }
      let expression = String(str).trim();
      if (expression === "") {
        return { dice: 0, fixed: 0 };
      }
      expression = expression.replace(/lv/gi, level);
      try {
        if (!/^[0-9dD\s\-\+\*\/\(\)\.]+$/.test(expression)) {
          if (!/[dD]/.test(expression)) {
            const fixedValue = Number(expression);
            return { dice: 0, fixed: isNaN(fixedValue) ? 0 : fixedValue };
          }
        }
        expression = new Function("return " + expression)();
        expression = String(expression);
      } catch (e) {}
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
          const remainingValue = new Function("return " + expression)();
          if (!isNaN(remainingValue)) {
            fixed = remainingValue;
          }
        } catch (e) {}
      }
      return { dice, fixed };
    },
    formatDiceString({ dice, fixed }) {
      const dicePart = dice > 0 ? `${dice}D` : "";
      const fixedPart = fixed > 0 ? `${fixed}` : fixed < 0 ? `${fixed}` : "";
      if (dicePart && fixedPart) {
        return fixed > 0
          ? `${dicePart}+${fixedPart}`
          : `${dicePart}${fixedPart}`;
      }
      return dicePart || fixedPart || "0";
    },
    evaluateValue(str, level) {
      const result = this.evaluateDiceString(str, level);
      return result.dice * 3.5 + result.fixed;
    },
    // 自動入力可能な項目があるかチェックし、フラグを立てる
    detectAutoUpdateAvailable() {
      const allLists = [...this.effects, ...this.easyEffects, ...this.items];
      allLists.forEach((item) => {
        if (this.isEssentialEffect(item.name)) return;
        this.ensureCoefficientValues(item);
        const suggestions = this.inferEffectTextCoefficients(item);
        const hasUpdate = Object.keys(suggestions).some((key) => {
          if (key === "crit") {
            const c = item.values.crit || {};
            return this.isZeroLike(c.base) && this.isZeroLike(c.perLevel);
          }
          const v = item.values[key];
          return !v || (this.isZeroLike(v.base) && this.isZeroLike(v.perLevel));
        });
        if (hasUpdate) this.$set(item, "_hasAutoUpdate", true);
      });
    },
    openEffectPanel(event, source, type, index) {
      // ★追加: 開いた瞬間に通知フラグを消す (Vueのリアクティブシステムに反映させるため$set/$deleteを使用)
      if (source._hasAutoUpdate) {
        this.$delete(source, "_hasAutoUpdate");
      }

      this.editingEffect = JSON.parse(JSON.stringify(source));

      const textToAnalyze = (
        (source.effect || "") +
        "\n" +
        (source.notes || "") +
        "\n" +
        (source.name || "")
      ).toUpperCase();
      const inferredPreview = this.inferEffectTextCoefficients(this.editingEffect);
      const autoUpdatedTabs = {};

      const checkRelevance = (keywords, key) =>
        Boolean(inferredPreview[key]) || keywords.some((kw) => textToAnalyze.includes(kw));

      if (type === "item") {
        this.modalTabs = [
          {
            key: "accuracy",
            label: "命中",
            isRelevant: checkRelevance(["命中"], "accuracy"),
            isAutoDetected: autoUpdatedTabs["accuracy"],
          },
          {
            key: "attack",
            label: "攻撃力",
            isRelevant: checkRelevance(["攻撃力", "ATK", "ダメージ", "攻撃の"], "attack"),
            isAutoDetected: autoUpdatedTabs["attack"],
          },
          {
            key: "guard",
            label: "ガード値",
            isRelevant: checkRelevance(["ガード", "装甲"], "guard"),
            isAutoDetected: autoUpdatedTabs["guard"],
          },
          {
            key: "crit",
            label: "C値",
            isRelevant: checkRelevance(["クリティカル", "C値", "Ｃ値", "@"], "crit"),
            isAutoDetected: false,
          },
        ];
        this.activeModalTab = "accuracy";
      } else {
        this.modalTabs = [
          {
            key: "dice",
            label: "ダイス",
            isRelevant: checkRelevance(["ダイス", "DX", "ＤＸ", "個"], "dice"),
            isAutoDetected: autoUpdatedTabs["dice"],
          },
          {
            key: "achieve",
            label: "達成値",
            isRelevant: checkRelevance(["達成値"], "achieve"),
            isAutoDetected: autoUpdatedTabs["achieve"],
          },
          {
            key: "attack",
            label: "ATK",
            isRelevant: checkRelevance(["攻撃力", "ATK", "ダメージ", "攻撃の"], "attack"),
            isAutoDetected: autoUpdatedTabs["attack"],
          },
          {
            key: "crit",
            label: "C値",
            isRelevant: checkRelevance(["クリティカル", "C値", "Ｃ値", "@"], "crit"),
            isAutoDetected: false,
          },
        ];
        this.activeModalTab = "dice";
      }

      const priorityOrder = [
        "crit",
        "attack",
        "achieve",
        "dice",
        "guard",
        "accuracy",
      ];
      let found = this.modalTabs.find((t) => t.isAutoDetected);
      if (!found) {
        for (const key of priorityOrder) {
          const rel = this.modalTabs.find((t) => t.key === key && t.isRelevant);
          if (rel) {
            found = rel;
            break;
          }
        }
      }
      if (found) this.activeModalTab = found.key;

      this.modalTabs.forEach((tab) => {
        if (tab.key !== "crit") {
          const tabKey = tab.key;
          if (!this.editingEffect.values[tabKey]) {
            this.$set(this.editingEffect.values, tabKey, {
              base: 0,
              perLevel: 0,
              isDiceInput: false,
              isPerLevelDiceInput: false,
            });
          }
          // 係数パネルでは ATK / 達成値 / 命中修正などに「2D」のような
          // 直接D表記を許可する。旧データの isDiceInput フラグは表示用に文字列へ戻す。
          const normalizePanelValue = (value, isDice) => {
            if (value === null || value === undefined || value === "") return "0";
            const str = String(value).trim();
            if (str.toUpperCase().includes("D")) return str.toUpperCase();
            if (isDice && tabKey !== "dice") return `${Number(str) || 0}D`;
            return String(Number(str) || 0);
          };
          this.editingEffect.values[tabKey].base = normalizePanelValue(
            this.editingEffect.values[tabKey].base,
            this.editingEffect.values[tabKey].isDiceInput
          );
          this.editingEffect.values[tabKey].perLevel = normalizePanelValue(
            this.editingEffect.values[tabKey].perLevel,
            this.editingEffect.values[tabKey].isPerLevelDiceInput
          );
        }
      });
      this.editingEffectType = type;
      this.editingEffectIndex = index;
      // 係数パネルはボタン位置に追従させると、画面下部で開いた時だけ
      // 縦スクロールが出やすい。常に画面中央へ出して、表示位置による差をなくす。
      const panelWidth = Math.min(560, window.innerWidth - 32);
      this.panelStyle = {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: `${panelWidth}px`,
        maxHeight: "calc(100vh - 32px)",
      };
      this.isPanelOpen = true;
    },
    closeEffectPanel() {
      if (this.editingEffect) {
        this.modalTabs.forEach((tab) => {
          const tabKey = tab.key;
          if (tabKey !== "crit") {
            if (tabKey === "dice") {
              // ダイス補正そのものは個数入力なのでD表記にはしない
              this.editingEffect.values.dice.base =
                Number(this.editingEffect.values.dice.base) || 0;
              this.editingEffect.values.dice.perLevel =
                Number(this.editingEffect.values.dice.perLevel) || 0;
            } else {
              const normalizeStoredCoef = (value) => {
                if (value === null || value === undefined || value === "") return 0;
                const str = String(value).trim().replace(/ｄ/gi, "D").replace(/Ｄ/g, "D");
                if (str.toUpperCase().includes("D")) return str.toUpperCase();
                return Number(str) || 0;
              };
              this.editingEffect.values[tabKey].base = normalizeStoredCoef(
                this.editingEffect.values[tabKey].base
              );
              this.editingEffect.values[tabKey].perLevel = normalizeStoredCoef(
                this.editingEffect.values[tabKey].perLevel
              );
              this.editingEffect.values[tabKey].isDiceInput = String(
                this.editingEffect.values[tabKey].base
              ).toUpperCase().includes("D");
              this.editingEffect.values[tabKey].isPerLevelDiceInput = String(
                this.editingEffect.values[tabKey].perLevel
              ).toUpperCase().includes("D");
              if (tabKey === "attack") {
                const maxValue = this.editingEffect.values.attack.max;
                this.editingEffect.values.attack.max =
                  maxValue === "" || maxValue === null || maxValue === undefined
                    ? ""
                    : Number(maxValue);
              }
            }
          }
        });
        if (this.editingEffectType === "effect") {
          this.$set(this.effects, this.editingEffectIndex, this.editingEffect);
        } else if (this.editingEffectType === "easy") {
          this.$set(
            this.easyEffects,
            this.editingEffectIndex,
            this.editingEffect
          );
        } else if (this.editingEffectType === "item") {
          this.$set(this.items, this.editingEffectIndex, this.editingEffect);
        }

        // ▼▼▼ 修正: syncAllData は editingEffect が null になる前に呼ぶ ▼▼▼
        this.syncAllData(this.editingEffectType, [this.editingEffect]);
      }
      this.isPanelOpen = false;
      this.editingEffect = null;
      // 元々ここにあった syncAllData の呼び出しを削除
    },
    cancelEffectPanel() {
      this.isPanelOpen = false;
      this.editingEffect = null;
      this.editingEffectType = "";
      this.editingEffectIndex = -1;
    },
    openEffectSelectModal(comboIndex) {
      this.editingComboIndex = comboIndex;
      const combo = this.combos[comboIndex];

      const effectNamesData = (combo.effectNames || []).map((item) =>
        typeof item === "string" ? { name: item, showInComboName: true } : item
      );
      this.$set(combo, "effectNames", effectNamesData);

      const itemNamesData = (combo.itemNames || []).map((item) =>
        typeof item === "string" ? { name: item, showInComboName: true } : item
      );
      this.$set(combo, "itemNames", itemNamesData);

      const selectedEffectNames = new Set(effectNamesData.map((e) => e.name));
      const selectedItemNames = new Set(itemNamesData.map((i) => i.name));

      // 相互選択
      selectedEffectNames.forEach((name) => selectedItemNames.add(name));
      selectedItemNames.forEach((name) => selectedEffectNames.add(name));

      this.tempSelectedEffects = [...this.effects, ...this.easyEffects].filter(
        (e) => selectedEffectNames.has(e.name)
      );
      this.tempSelectedItems = this.items.filter((i) =>
        selectedItemNames.has(i.name)
      );
      this.tempSelectedBuffs = [...(combo.appliedBuffs || [])]; // 適用中のバフをセット

      this.isEffectSelectModalOpen = true;
    },

    normalizeTimingForBulkSelect(timing) {
      const raw = String(timing || "").replace(/[\s　]/g, "");
      if (!raw || raw === "-" || raw === "ー") return "other";
      if (raw.includes("メジャ") || raw.includes("ﾒｼﾞｬ") || raw.includes("メイン")) return "major";
      if (raw.includes("マイナー") || raw.includes("ﾏｲﾅｰ")) return "minor";
      if (raw.includes("リア") || raw.includes("ﾘｱ") || raw === "リ") return "reaction";
      if (raw.includes("セット") || raw.includes("ｾｯﾄ")) return "setup";
      if (raw.includes("イニシ") || raw.includes("ｲﾆｼ")) return "initiative";
      if (raw.includes("オート") || raw.includes("ｵｰﾄ")) return "auto";
      if (raw.includes("常時")) return "constant";
      return "other";
    },
    selectEffectsByTiming(timingKey) {
      if (!this.isEffectSelectModalOpen) return;
      const candidates = [...this.effects, ...this.easyEffects].filter(
        (effect) => this.normalizeTimingForBulkSelect(effect.timing) === timingKey
      );

      candidates.forEach((effect) => {
        if (!effect || !effect.name) return;
        if (this.isEffectDisabled(effect)) return;
        if (!this.tempSelectedEffects.some((selected) => selected.name === effect.name)) {
          this.tempSelectedEffects.push(effect);
        }
      });
    },
    clearTempEffectSelection() {
      this.tempSelectedEffects = [];
      this.tempSelectedItems = [];
    },
    getTempSourceSelectionList() {
      const rows = [];
      (this.tempSelectedEffects || []).forEach((effect) => {
        if (effect && effect.name) rows.push({ type: "effect", name: effect.name, source: effect });
      });
      (this.tempSelectedItems || []).forEach((item) => {
        if (item && item.name) rows.push({ type: "item", name: item.name, source: item });
      });
      return rows;
    },
    getTempSourceSelectionLabel(row) {
      if (!row || !row.source) return "";
      const source = row.source;
      if (row.type === "item") return `${source.name} (${source.type || "アイテム"})`;
      return `${source.name} (${source.timing || "-"})`;
    },
    moveTempSourceSelection(row, direction) {
      if (!row || !row.name) return;
      const list = row.type === "item" ? this.tempSelectedItems : this.tempSelectedEffects;
      if (!Array.isArray(list)) return;
      const index = list.findIndex((source) => source && source.name === row.name);
      const nextIndex = index + Number(direction || 0);
      if (index < 0 || nextIndex < 0 || nextIndex >= list.length) return;
      const moved = list.splice(index, 1)[0];
      list.splice(nextIndex, 0, moved);
    },
    confirmEffectSelection() {
      if (this.editingComboIndex !== -1) {
        const combo = this.combos[this.editingComboIndex];

        // エフェクトとアイテムの選択を更新
        const effectNames = this.tempSelectedEffects.map((effect) => {
          const previous = (combo.effectNames || []).find((item) => item && item.name === effect.name);
          return {
            name: effect.name,
            showInComboName: previous && previous.showInComboName === false ? false : true,
          };
        });
        const itemNames = this.tempSelectedItems.map((item) => {
          const previous = (combo.itemNames || []).find((data) => data && data.name === item.name);
          return {
            name: item.name,
            showInComboName: previous && previous.showInComboName === false ? false : true,
          };
        });
        this.$set(combo, "effectNames", effectNames);
        this.$set(combo, "itemNames", itemNames);
        this.$set(combo, "appliedBuffs", this.tempSelectedBuffs); // バフの選択を更新

        // 主要な技能を自動設定
        const skillCounts = this.tempSelectedEffects.reduce((acc, effect) => {
          if (effect.skill && effect.skill !== "-") {
            acc[effect.skill] = (acc[effect.skill] || 0) + 1;
          }
          return acc;
        }, {});
        let mostFrequentSkill = "-";
        let maxCount = 0;
        for (const skill in skillCounts) {
          if (skillCounts[skill] > maxCount) {
            mostFrequentSkill = skill;
            maxCount = skillCounts[skill];
          }
        }
        if (this.dropdownOptions.baseSkillSelect.includes(mostFrequentSkill)) {
          this.$set(combo.baseAbility, "skill", mostFrequentSkill);
        } else {
          this.$set(combo.baseAbility, "skill", "-");
        }
      }
      this.isEffectSelectModalOpen = false;
    },
    cancelEffectSelection() {
      this.isEffectSelectModalOpen = false;
    },
    switchToManualMode(combo, index) {
      if (combo.effectDescriptionMode === "auto") {
        const relevantEffects = this._getRelevantEffects(combo.effectNames);
        const relevantItems = (combo.itemNames || [])
          .map((itemData) => this.items.find((i) => i.name === itemData.name))
          .filter(Boolean);
        const autoEffectText = [...relevantEffects, ...relevantItems]
          .map((source) =>
            this.evaluateEffectText(
              source.effect || source.notes,
              source.level,
              combo.comboLevelBonus,
              combo.enableAdvancedParsing
            )
          )
          .filter(Boolean)
          .join("\n");
        combo.manualEffectDescription = autoEffectText;
      }
      combo.effectDescriptionMode = "manual";
    },
    closeAllDropdowns() {
      if (this.isPanelOpen) {
        this.closeEffectPanel();
      }
      if (this.isEffectSelectModalOpen) {
        this.cancelEffectSelection();
      }
    },
    copyToClipboard(text, event) {
      if (!text) return;
      navigator.clipboard
        .writeText(text)
        .then(() => {
          const button = event.target.closest("button");
          const originalIcon = button.innerHTML;
          button.innerHTML = '<i class="fa-solid fa-check"></i>';
          button.disabled = true;
          setTimeout(() => {
            button.innerHTML = originalIcon;
            button.disabled = false;
          }, 1500);
        })
        .catch((err) => {
          console.error("コピーに失敗しました", err);
        });
    },
    isEffectSelected(effectName) {
      if (!this.isEffectSelectModalOpen) return false;
      return this.tempSelectedEffects.some(
        (effect) => effect.name === effectName
      );
    },
    handleEffectSelectionChange(item, isSelected) {
      if (!item.name) return;

      const allEffectsAndItems = [
        ...this.effects,
        ...this.easyEffects,
        ...this.items,
      ];
      const sameNameItems = allEffectsAndItems.filter(
        (i) => i.name === item.name
      );

      if (isSelected) {
        sameNameItems.forEach((linkedItem) => {
          const isEffect = linkedItem.hasOwnProperty("difficulty");
          const list = isEffect
            ? this.tempSelectedEffects
            : this.tempSelectedItems;
          const exists = list.some((i) => i.name === linkedItem.name);
          if (!exists) {
            list.push(linkedItem);
          }
        });
      } else {
        this.tempSelectedEffects = this.tempSelectedEffects.filter(
          (e) => e.name !== item.name
        );
        this.tempSelectedItems = this.tempSelectedItems.filter(
          (i) => i.name !== item.name
        );
      }
    },
    isItemSelected(itemName) {
      if (!this.isEffectSelectModalOpen) return false;
      return this.tempSelectedItems.some((item) => item.name === itemName);
    },
    normalizeImportedString(str) {
      if (typeof str !== "string" || !str) return str;
      let text = str;
      if (typeof document !== "undefined") {
        const textarea = document.createElement("textarea");
        textarea.innerHTML = text;
        text = textarea.value;
      } else {
        text = text
          .replace(/&darr;/gi, "↓")
          .replace(/&uarr;/gi, "↑")
          .replace(/&times;/gi, "×")
          .replace(/&divide;/gi, "÷")
          .replace(/&nbsp;/gi, " ")
          .replace(/&quot;/gi, '\"')
          .replace(/&#039;|&apos;/gi, "'")
          .replace(/&lt;/gi, "<")
          .replace(/&gt;/gi, ">")
          .replace(/&amp;/gi, "&");
      }
      return text
        .replace(/<br\s*\/?\s*>/gi, "\n")
        .replace(/―/g, "-");
    },
    normalizeSkillName(str) {
      if (!str) return "";
      const fullWidthStr = this.toFullWidthKana(str);
      return fullWidthStr.replace(/[〈〉]/g, "").replace(/\//g, "／");
    },
    toFullWidthKana(str) {
      if (!str) return "";
      const kanaMap = {
        ｶﾞ: "ガ",
        ｷﾞ: "ギ",
        ｸﾞ: "グ",
        ｹﾞ: "ゲ",
        ｺﾞ: "ゴ",
        ｻﾞ: "ザ",
        ｼﾞ: "ジ",
        ｽﾞ: "ズ",
        ｾﾞ: "ゼ",
        ｿﾞ: "ゾ",
        ﾀﾞ: "ダ",
        ﾁﾞ: "ヂ",
        ﾂﾞ: "ヅ",
        ﾃﾞ: "デ",
        ﾄﾞ: "ド",
        ﾊﾞ: "バ",
        ﾋﾞ: "ビ",
        ﾌﾞ: "ブ",
        ﾍﾞ: "ベ",
        ﾎﾞ: "ボ",
        ﾊﾟ: "パ",
        ﾋﾟ: "ピ",
        ﾌﾟ: "プ",
        ﾍﾟ: "ペ",
        ﾎﾟ: "ポ",
        ｳﾞ: "ヴ",
        ﾜﾞ: "ヷ",
        ｦﾞ: "ヺ",
        ｱ: "ア",
        ｲ: "イ",
        ｳ: "ウ",
        ｴ: "エ",
        ｵ: "オ",
        ｶ: "カ",
        ｷ: "キ",
        ｸ: "ク",
        ｹ: "ケ",
        ｺ: "コ",
        ｻ: "サ",
        ｼ: "シ",
        ｽ: "ス",
        ｾ: "セ",
        ｿ: "ソ",
        ﾀ: "タ",
        ﾁ: "チ",
        ﾂ: "ツ",
        ﾃ: "テ",
        ﾄ: "ト",
        ﾅ: "ナ",
        ﾆ: "ニ",
        ﾇ: "ヌ",
        ﾈ: "ネ",
        ﾉ: "ノ",
        ﾊ: "ハ",
        ﾋ: "ヒ",
        ﾌ: "フ",
        ﾍ: "ヘ",
        ﾎ: "ホ",
        ﾏ: "マ",
        ﾐ: "ミ",
        ﾑ: "ム",
        ﾒ: "メ",
        ﾓ: "モ",
        ﾔ: "ヤ",
        ﾕ: "ユ",
        ﾖ: "ヨ",
        ﾗ: "ラ",
        ﾘ: "リ",
        ﾙ: "ル",
        ﾚ: "レ",
        ﾛ: "ロ",
        ﾜ: "ワ",
        ｦ: "ヲ",
        ﾝ: "ン",
        ｧ: "ァ",
        ｨ: "ィ",
        ｩ: "ゥ",
        ｪ: "ェ",
        ｫ: "ォ",
        ｯ: "ッ",
        ｬ: "ャ",
        ｭ: "ュ",
        ｮ: "ョ",
        "｡": "。",
        "､": "、",
        ｰ: "ー",
        "｢": "「",
        "｣": "」",
        "･": "・",
      };
      const reg = new RegExp("(" + Object.keys(kanaMap).join("|") + ")", "g");
      return str.replace(reg, (match) => kanaMap[match]).replace(/\//g, "／");
    },
    simplifyEffectText(text) {
      if (!text) return "";
      let t = text;

      // 1. 「このエフェクトを組み合わせた～」系
      t = t.replace(
        /このエフェクトを組み合わせた(?:判定|攻撃|射撃攻撃|白兵攻撃)(?:の|で|において|に対する|に対して|、)*/g,
        ""
      );
      t = t.replace(/このエフェクトを組み合わせた/g, "");

      // 2. 「あなたがガード/ドッジを行なう際に～」系
      t = t.replace(
        /あなたが(?:ガード|ドッジ)を行なう際に宣言する。(?:この(?:ガード|ドッジ)の間、)?/g,
        ""
      );

      // 3. 「あなたの～」系 (文脈によるが、パラメータ増加系は削っても通じる)
      // 例: "あなたの攻撃力を..." -> "攻撃力を..."
      t = t.replace(
        /あなたの((?:攻撃力|判定|ダイス|達成値|ガード値|HP))/g,
        "$1"
      );
      t = t.replace(/あなたが行なう/g, "");

      // 4. 非重要フレーズ
      t = t.replace(/このエフェクトの効果は、/g, "");

      // 5. 常時エフェクトの「レベルアップしない」などの注釈削除
      t = t.replace(
        /このエフェクトは侵触率でレベルアップしない、このエフェクトを取得した場合、侵触率基本値を\+\d+する。/g,
        ""
      );

      // 6. 文頭の不要な読点やスペース削除
      t = t.replace(/^[、\s]+/, "");

      return t.trim();
    },
    evaluateEffectText(text, level, comboLevelBonus, enableAdvancedParsing) {
      if (!enableAdvancedParsing || !text) {
        return text;
      }
      const effectiveLevel = (level || 0) + (comboLevelBonus || 0);
      const replacer = (match, expression) => {
        try {
          return this.evaluateValue(expression, effectiveLevel);
        } catch (e) {
          return match;
        }
      };
      const regex = /\[(.*?)\]/g;
      return text.replace(regex, replacer);
    },
    adjustAllTextareaHeights() {
      const textareas = this.$el.querySelectorAll(".copy-container textarea");
      textareas.forEach(this.adjustTextareaHeight);
    },
    adjustTextareaHeight(textarea) {
      if (!textarea) return;
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight}px`;
    },
    adjustBlockHeights() {
      this.$nextTick(() => {
        const characterInfoGrid = this.$el.querySelector(
          ".character-info-grid"
        );
        const dbSyncBlock = this.$el.querySelector(".db-sync-block");
        if (characterInfoGrid && dbSyncBlock) {
          const gridHeight = characterInfoGrid.offsetHeight;
          dbSyncBlock.style.minHeight = `${gridHeight}px`;
        }
      });
    },
    generateShareUrl() {
      if (this.characterSheetUrl) {
        let shortUrl = "";
        try {
          const url = new URL(this.characterSheetUrl);
          if (url.hostname.includes("charasheet.vampire-blood.net")) {
            const pathId = url.pathname.split("/").pop();
            shortUrl = `v-${pathId}`;
          } else if (url.hostname.includes("yutorize.2-d.jp") || url.hostname.includes("yutorize.work")) {
            const queryId = url.searchParams.get("id");
            shortUrl = `y-${queryId}`;
          }
        } catch (e) {
          shortUrl = encodeURIComponent(this.characterSheetUrl);
        }
        const shareParams = new URLSearchParams({
          tool: "comboGenerator",
          url: shortUrl,
        });
        const savedId = this.normalizeCharacterSheetUrl(this.characterSheetUrl);
        if (savedId) shareParams.set("id", savedId);
        this.shareUrl = `https://taku-stada.vercel.app/api/share?${shareParams.toString()}`;
      } else {
        this.shareUrl = "";
      }
    },
    showConfirmation(title, message) {
      return new Promise((resolve, reject) => {
        this.confirmation.title = title;
        this.confirmation.message = message;
        this.confirmation.show = true;
        this.confirmation.resolve = resolve;
        this.confirmation.reject = reject;
      });
    },
    confirmConfirmation() {
      this.confirmation.show = false;
      if (this.confirmation.resolve) {
        this.confirmation.resolve(true);
      }
    },
    cancelConfirmation() {
      this.confirmation.show = false;
      if (this.confirmation.resolve) {
        this.confirmation.resolve(false);
      }
    },
    showUpdateOptions(title, message) {
      return new Promise((resolve) => {
        this.updateOptions.title = title;
        this.updateOptions.message = message;
        this.updateOptions.show = true;
        this.updateOptions.resolve = resolve;
      });
    },
    resolveUpdateOptions(decision) {
      this.updateOptions.show = false;
      if (this.updateOptions.resolve) {
        this.updateOptions.resolve(decision);
      }
    },
    availableBuffs(currentIndex) {
      // processedCombosが存在しない場合は空配列を返す（初期化時など）
      if (!this.processedCombos) return [];
      return this.processedCombos.filter((_, index) => index !== currentIndex);
    },
  },
});
