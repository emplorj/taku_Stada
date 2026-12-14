// 名鑑IDを参照する手動登録台帳。データのみを保持する。
// 同一性と所属は独立。所属による共演回数の加算は禁止。
export const conversions = [
  // 既存（維持）
  { id: "sherry-rachel", name: "シェリー／レイチェル", player: "エンJ", members: ["pc:319", "pc:840"] },
  { id: "liyu-meiyou", name: "リ・ユウ／没有理由", player: "エンJ", members: ["pc:643", "pc:733"] },
  // 新規：コンバート・別名・別時期
  { id: "rei-serizawa", name: "レイ・セリザワ／芹沢 玲", player: "阿畑", members: ["pc:708", "pc:719"] },
  { id: "kairi", name: "灰離／カイリ", player: "くろみうむ", members: ["pc:287", "pc:669"] },
  { id: "domina", name: "ドミナ／フォルティドミナ", player: "ハイドロ", members: ["pc:855", "pc:1095"] },
  { id: "chel", name: "チェルヴィー／伝法 チェル", player: "viw", members: ["pc:419", "pc:705"] },
  { id: "nanahou-kuromu", name: "七鳳 黒夢", player: "くろみうむ", members: ["pc:81", "pc:762", "pc:792"] },
  { id: "marble-dairi", name: "マーブル／一二 大理", player: "デルカ", members: ["pc:259", "pc:836"] },
  { id: "renko-yubiregiri", name: "以津神 レン子／ユビレギリ", player: "END", members: ["pc:741", "pc:1048"] },
  { id: "nishina-arisa", name: "仁科アリサ／人斬りセーラー", player: "エンJ", members: ["pc:102", "pc:199"] },
  // 新規：季節・衣装バリエーション
  { id: "traudl", name: "トラウドル・アーレンス", player: "まいまい", members: ["pc:804", "pc:1052"] },
  { id: "yuvelka", name: "ユーヴェルカ・フォルトアイゼン", player: "ハイドロ", members: ["pc:972", "pc:1053"] },
  { id: "roms", name: "ロムス・サンクトリード", player: "ROM", members: ["pc:704", "pc:1054"] },
  { id: "kofi", name: "コフィ・ディンレイカー", player: "アンパー", members: ["pc:638", "pc:1055"] },
  { id: "hanna", name: "ハンナ", player: "くろみうむ", members: ["pc:29", "pc:1056"] },
];

export const teams = [
  // マモノスクランブル（8クラン）
  { id: "ryuin-teien", name: "竜隠庭谷", system: "マモブル", type: "clan", members: ["pc:305", "pc:306", "pc:307", "pc:308", "pc:309"], leader: "pc:305" },
  { id: "ikea", name: "創作フレンチ “尹家屋”", system: "マモブル", type: "clan", members: ["pc:310", "pc:311", "pc:312", "pc:313", "pc:314"], leader: "pc:311" },
  { id: "dokidoki-multicultural", name: "ドキドキ多文化部", system: "マモブル", type: "clan", members: ["pc:327", "pc:328", "pc:329", "pc:330", "pc:331"], leader: "pc:327" },
  { id: "baby-yggdrasil", name: "ベイビィ・ユグドラシル", system: "マモブル", type: "clan", members: ["pc:332", "pc:333", "pc:334", "pc:335", "pc:336", "pc:337", "pc:338"], leader: "pc:332" },
  { id: "d100", name: "d100番街調査隊", system: "マモブル", type: "clan", members: ["pc:364", "pc:365", "pc:366", "pc:367", "pc:368", "pc:369"], leader: "pc:364" },
  { id: "misogi", name: "禊事務所", system: "マモブル", type: "clan", members: ["pc:328", "pc:419", "pc:420", "pc:421"], leader: "pc:420" },
  { id: "okaita", name: "オカ板", system: "マモブル", type: "clan", members: ["pc:453", "pc:454", "pc:455", "pc:456", "pc:457", "pc:458"], leader: "pc:458" },
  { id: "tabletop-center", name: "卓上遊戯ふれあいセンター", system: "マモブル", type: "clan", members: ["pc:478", "pc:479", "pc:480", "pc:481", "pc:482"] },
  // サタスペ（10チーム）
  { id: "imperial-beast", name: "帝国野獣師団", system: "サタスペ", type: "team", members: ["pc:154", "pc:155", "pc:156", "pc:157", "pc:158"] },
  { id: "hardcore-gentlemen", name: "ハードコア紳士党", system: "サタスペ", type: "team", members: ["pc:294", "pc:295", "pc:296", "pc:297", "pc:298", "pc:505", "pc:506", "pc:507", "pc:1049"], memberNotes: {"pc:505": "第2話から登場", "pc:506": "第2話から登場", "pc:507": "第2話から登場", "pc:1049": "第3話でスカウト加入"} },
  { id: "zettai-sexy", name: "ぜったいセクシー！ぷろじぇくとっ", system: "サタスペ", type: "team", members: ["pc:349", "pc:350", "pc:351", "pc:352", "pc:353"] },
  { id: "juso", name: "大阪国際詩人旅団『十三』", system: "サタスペ", type: "team", members: ["pc:540", "pc:541", "pc:542", "pc:543"] },
  { id: "aozora", name: "青空教室", system: "サタスペ", type: "team", members: ["pc:589", "pc:590", "pc:591", "pc:592", "pc:593"] },
  { id: "projekt-kvii", name: "Projekt KVII", system: "サタスペ", type: "team", members: ["pc:688", "pc:689", "pc:690", "pc:691"] },
  { id: "onna", name: "女", system: "サタスペ", type: "team", members: ["pc:652", "pc:747", "pc:748", "pc:749", "pc:750"] },
  { id: "super-dragon", name: "超龍強盗団", system: "サタスペ", type: "team", members: ["pc:808", "pc:809", "pc:810", "pc:811"] },
  { id: "kurozu", name: "黒渦組", system: "サタスペ", type: "team", members: ["pc:842", "pc:843", "pc:844", "pc:845"] },
  { id: "little-thunder", name: "極小電撃隊", system: "サタスペ", type: "team", members: ["pc:943", "pc:944", "pc:945", "pc:946", "pc:947", "pc:1099", "pc:1100"], leader: "pc:943", memberNotes: {"pc:1099": "第2話に助っ人として参加（登録対象）", "pc:1100": "第2話に助っ人として参加（登録対象）"} },
  // CoC（11グループ）
  { id: "wav", name: ".wav", system: "CoC", type: "band", members: ["pc:72", "pc:73", "pc:74", "pc:75"] },
  { id: "capricorn", name: "Capricorn", system: "CoC", type: "band", members: ["pc:116", "pc:117", "pc:118", "pc:119"], memberNotes: {"pc:118": "過去所属"} },
  { id: "azsa", name: "AZsA", system: "CoC", type: "band", members: ["pc:288", "pc:289"] },
  { id: "cosmic-king-salmon", name: "大宇宙キングサーモン", system: "CoC", type: "band", members: ["pc:499", "pc:500", "pc:501", "pc:502"] },
  { id: "hear", name: "heAR", system: "CoC", type: "band", members: ["pc:544", "pc:545", "pc:546", "pc:547"] },
  { id: "hacks", name: "HACKS", system: "CoC", type: "band", members: ["pc:714", "pc:715", "pc:716", "pc:717"] },
  { id: "specter", name: "SPECTER", system: "CoC", type: "group", members: ["pc:631", "pc:632", "pc:633", "pc:634"] },
  { id: "grims", name: "Grims", system: "CoC", type: "group", members: ["pc:850", "pc:851", "pc:852", "pc:853"] },
  { id: "kaimaho-2", name: "かいマホ2陣", system: "CoC", type: "group", members: ["pc:900", "pc:901", "pc:902", "pc:903"] },
  { id: "angels", name: "アンヘルズ", system: "CoC", type: "group", members: ["pc:398", "pc:399"] },
  { id: "rodeo-drive", name: "ロデオドライブ", system: "CoC", type: "group", members: ["pc:962", "pc:963"] },
];
