/* EXPEDITION CROWN ― The Royal Survey: engine.js (v0.2.5)
方式B（独自計算）。数値の出典は BUILD-NOTES.md を参照。
- 隊員・初期物資・ノード・経路効果・遭難リスク: 個別ZIP版試作
expedition_crown_prototype.js + standalone_adapter.js（正本の組）
- 勝敗判定: 企画書 six-titles-design-data-2026-12-14.md 第3節
（試作の PARTIAL_SURVEY 判定は採用しない）
ブラウザ (window.ExpeditionEngine) と Node (module.exports) の両対応。 */
(function (global) {
"use strict";

var SAVE_KEY = "expedition_crown_save_v1";
var VERSION = "0.2.5";

/* ---------- standalone_adapter.js 由来の基本関数（数値そのまま） ---------- */
function clampStat(v, min, max) {
min = min === undefined? 0: min;
max = max === undefined? 100: max;
return Math.max(min, Math.min(max, Math.round(Number.isFinite(v)? v: min)));
}

var STAT_KEYS = ["wrath", "fear", "respect", "loyalty", "ambition"];

function applyActorDelta(actor, delta) {
delta = delta || {};
for (var i = 0; i < STAT_KEYS.length; i++) {
var key = STAT_KEYS[i];
if (typeof delta[key] === "number") {
actor.stats[key] = clampStat(actor.stats[key] + delta[key]);
}
}
}

function computeRebellionRisk(actor, extraWeight) {
extraWeight = extraWeight || 0;
var s = actor.stats;
var raw =
0.25 +
(s.ambition / 100) * 0.28 +
(s.wrath / 100) * 0.25 -
(s.loyalty / 100) * 0.22 -
(s.respect / 100) * 0.12 +
(s.fear / 100) * 0.04 +
extraWeight;
return Math.max(0.05, Math.min(0.9, Number(raw.toFixed(3))));
}

/* ---------- シード付き乱数（mulberry32） ---------- */
function createSeededRng(seed) {
var a = (seed >>> 0) || 1;
return function () {
a |= 0; a = (a + 0x6D2B79F5) | 0;
var t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}

/* ---------- データ（企画書第3節＝隊員・物資／試作＝ノード・経路数値） ---------- */
var SQUADS = [
{ id: "squad_survey", name: "測量班"},
{ id: "squad_porter", name: "運搬班"},
{ id: "squad_escort", name: "護衛・案内班"}
];

var ACTORS = [
{ id: "arthur", name: "アーサー・ヘイル", role: "主任測量士", factionId: "squad_survey", stats: { wrath: 20, fear: 35, respect: 70, loyalty: 65, ambition: 75}},
{ id: "clara", name: "クララ・ベネット", role: "記録係", factionId: "squad_survey", stats: { wrath: 15, fear: 45, respect: 65, loyalty: 75, ambition: 40}},
{ id: "theo", name: "テオ・マーティン", role: "観測助手", factionId: "squad_survey", stats: { wrath: 25, fear: 40, respect: 55, loyalty: 70, ambition: 55}},
{ id: "gaspard", name: "ガスパール・ロッシュ", role: "荷頭", factionId: "squad_porter", stats: { wrath: 40, fear: 30, respect: 60, loyalty: 65, ambition: 35}},
{ id: "nora", name: "ノラ・リンド", role: "装備係", factionId: "squad_porter", stats: { wrath: 30, fear: 35, respect: 65, loyalty: 70, ambition: 30}},
{ id: "emil", name: "エミル・コスタ", role: "調理・配給", factionId: "squad_porter", stats: { wrath: 35, fear: 40, respect: 55, loyalty: 65, ambition: 25}},
{ id: "viktor", name: "ヴィクトル・クラウス", role: "山案内", factionId: "squad_escort", stats: { wrath: 25, fear: 20, respect: 75, loyalty: 60, ambition: 50}},
{ id: "ines", name: "イネス・モラレス", role: "斥候", factionId: "squad_escort", stats: { wrath: 30, fear: 25, respect: 65, loyalty: 65, ambition: 60}},
{ id: "hugo", name: "ヒューゴ・リード", role: "スポンサー代理", factionId: "squad_escort", stats: { wrath: 45, fear: 50, respect: 40, loyalty: 45, ambition: 85}}
];

var NODES = [
{ nodeId: 1, name: "麓の集落", phase: "outbound", weatherRisk: 0.12},
{ nodeId: 2, name: "針葉樹の沢", phase: "outbound", weatherRisk: 0.18},
{ nodeId: 3, name: "氷河の取り付き", phase: "outbound", weatherRisk: 0.24},
{ nodeId: 4, name: "風衝の岩棚", phase: "outbound", weatherRisk: 0.30},
{ nodeId: 5, name: "最終ベースキャンプ", phase: "outbound", weatherRisk: 0.26},
{ nodeId: 6, name: "王冠峰・頂上稜線", phase: "summit", weatherRisk: 0.36},
{ nodeId: 7, name: "風衝の岩棚（帰路）", phase: "return", weatherRisk: 0.30},
{ nodeId: 8, name: "氷河の取り付き（帰路）", phase: "return", weatherRisk: 0.22},
{ nodeId: 9, name: "針葉樹の沢（帰路）", phase: "return", weatherRisk: 0.16},
{ nodeId: 10, name: "帰還ベースキャンプ", phase: "return", weatherRisk: 0.10}
];

var ROUTES = {
safe_detour: { id: "safe_detour", name: "安全迂回", iconIndex: 3, food: -10, fuel: -8, gear: -3, survey: 0, delta: { fear: -4, wrath: -2}, riskMod: -0.06, desc: "食料-10・燃料-8・装備-3／恐怖-4・怒り-2／危険低"},
ridge_direct: { id: "ridge_direct", name: "尾根直登", iconIndex: 4, food: -7, fuel: -5, gear: -8, survey: 10, delta: { fear: 4, ambition: 3}, riskMod: 0.08, desc: "食料-7・燃料-5・装備-8／測量+10・恐怖+4／危険高"},
survey_priority:{ id: "survey_priority", name: "観測優先", iconIndex: 5, food: -9, fuel: -7, gear: -5, survey: 25, delta: { respect: 3}, riskMod: 0.0, desc: "食料-9・燃料-7・装備-5／測量+25・信頼+3"}
};
var ROUTE_ORDER = ["safe_detour", "ridge_direct", "survey_priority"];

function deepClone(o) { return JSON.parse(JSON.stringify(o));}

function aliveCount(state) {
return state.actors.filter(function (a) { return a.alive;}).length;
}

function currentNode(state) {
return state.status === "running"? NODES[state.turn]: null;
}

/* ---------- 測量記録の保持条件（2026-12-14 ユーザー決定・案2＋到達条件） ----------
部分達成の成立条件：測量進捗50以上、かつ記録係クララ・ベネットが生存していること、
かつノード6（王冠峰の測量地点）に到達していること（完了行程5以上）。
到達条件は早期撤退の抜け道（観測優先×2で進捗70→即撤退で部分達成89%）への
手当てとして、2026-12-14 にユーザーが係数調整とあわせて承認した追加条件。
ノード6で測量標を設置した後の撤退でも、この条件を満たせば部分達成とする
（完全勝利はノード10帰還が条件のため、撤退の上限は部分達成）。 */
var PARTIAL_MIN_TURN = 5;
function hasSurveyRecord(state) {
var clara = null;
for (var i = 0; i < state.actors.length; i++) {
if (state.actors[i].id === "clara") clara = state.actors[i];
}
return state.turn >= PARTIAL_MIN_TURN && state.surveyProgress >= 50 && !!clara && clara.alive;
}

function createGame(seedOrRng) {
var rng;
if (typeof seedOrRng === "function") rng = seedOrRng;
else if (typeof seedOrRng === "number") rng = createSeededRng(seedOrRng);
else rng = Math.random;

var state = {
appId: "expedition_crown",
saveKey: SAVE_KEY,
version: VERSION,
turn: 0, // 完了した行程数。次は NODES[turn]
maxTurns: 10,
status: "running", // running | finished
outcome: null, // victory | returned_short | defeat | retreated
actors: ACTORS.map(function (a) {
var c = deepClone(a); c.alive = true; return c;
}),
supplies: { food: 100, fuel: 80, gear: 60},
surveyProgress: 20,
crownPlanted: false,
retreatedEarly: false,
surveyRecord: null, // hasSurveyRecord() の結果（撤退時に true/false を確定）
logs: ["王立測量隊、出発準備完了。王冠峰を目指す。"]
};
// rng は保存対象外。復元時は呼び出し側が新しい rng を渡す。
return { state: state, rng: rng};
}

/* 1行程進める。routeKey は ROUTES のキー。engine = createGame() の返り値。 */
function stepRoute(engine, routeKey) {
var state = engine.state;
if (state.status!== "running") return state;
var rng = engine.rng || Math.random;
var node = NODES[state.turn];
var route = ROUTES[routeKey] || ROUTES.safe_detour;

state.logs.push("" + node.name + " ― 経路： " + route.name);

/* 物資消費（food / fuel は試作どおり。
gear は 2026-12-14 ユーザー採用の提案：尾根直登で大きく減る
（安全迂回-3／観測優先-5／尾根直登-8） */
state.supplies.food = Math.max(0, state.supplies.food + route.food);
state.supplies.fuel = Math.max(0, state.supplies.fuel + route.fuel);
state.supplies.gear = Math.max(0, state.supplies.gear + route.gear);
if (route.survey) state.surveyProgress = clampStat(state.surveyProgress + route.survey);

for (var i = 0; i < state.actors.length; i++) {
if (state.actors[i].alive) applyActorDelta(state.actors[i], route.delta);
}

/* 天候・物資不足による遭難判定（試作どおり。
gear 枯渇時の効果も同方式で 2026-12-14 ユーザー採用：装備が0になると
食料・燃料の枯渇と同じく遭難リスクが上がり、隊の動揺（怒り+6・恐怖+7）が広がる） */
var shortagePenalty = (state.supplies.food === 0? 0.14: 0) + (state.supplies.fuel === 0? 0.14: 0) + (state.supplies.gear === 0? 0.14: 0);
if (shortagePenalty > 0) {
for (var j = 0; j < state.actors.length; j++) {
if (state.actors[j].alive) applyActorDelta(state.actors[j], { wrath: 6, fear: 7});
}
state.logs.push("　物資が底を突いた。隊の動揺が広がる。");
}
for (var k = 0; k < state.actors.length; k++) {
var a = state.actors[k];
if (!a.alive) continue;
var risk = computeRebellionRisk(a, node.weatherRisk * 0.45 + route.riskMod + shortagePenalty);
if (rng() < risk * 0.175) { /* 遭難係数：試作 0.25 → 0.175（2026-12-14 ユーザー決定のバランス調整。各20,000回実測で最良経路の完全勝利 約24%→約5割が目安） */
a.alive = false;
state.logs.push("　アクシデント：" + a.name + "（" + a.role + "）が離脱・遭難した。");
}
}

state.turn += 1;

/* ノード6到達で測量標を設置（企画書どおり。試作の進捗閾値方式は使わない） */
if (node.nodeId === 6 && aliveCount(state) > 0) {
state.crownPlanted = true;
state.logs.push("　王冠峰に測量標を設置した。");
}

/* 終了判定（企画書どおり） */
if (aliveCount(state) === 0) {
state.status = "finished";
state.outcome = "defeat";
state.logs.push("生存者0名。遠征は失敗に終わった。");
return state;
}
if (state.turn >= state.maxTurns) {
state.status = "finished";
if (state.crownPlanted && aliveCount(state) >= 6) {
state.outcome = "victory";
state.logs.push("測量標を設置し、生存者" + aliveCount(state) + "名で帰還。完全勝利。");
} else {
state.outcome = "returned_short";
state.logs.push("帰還したが、完全勝利の条件（測量標設置＋生存者6名以上）を満たさなかった。");
}
}
return state;
}

/* 途中撤退：帰還扱いで終了する。部分達成の成立は hasSurveyRecord() の
hasSurveyRecord()（案2：進捗50以上＋クララ生存）で部分達成を判定する。 */
function retreat(engine) {
var state = engine.state;
if (state.status!== "running") return state;
state.retreatedEarly = true;
state.surveyRecord = hasSurveyRecord(state);
state.status = "finished";
state.outcome = "retreated";
state.logs.push("途中撤退を決断し、ベースキャンプへ帰還した。");
return state;
}

function outcomeLabel(state) {
switch (state.outcome) {
case "victory": return "完全勝利";
case "returned_short": return "帰還（完全勝利ならず）";
case "defeat": return "敗北";
case "retreated": return state.surveyRecord? "途中撤退（部分達成）": "途中撤退";
default: return "";
}
}

function outcomeDetail(state) {
var alive = aliveCount(state);
switch (state.outcome) {
case "victory":
return "測量標を設置し、生存者" + alive + "名でベースキャンプへ帰還しました。";
case "returned_short":
return "生存者" + alive + "名で帰還しましたが、完全勝利の条件（測量標設置＋生存者6名以上）を満たしませんでした。";
case "defeat":
return "生存者0名となり、遠征は失敗に終わりました。";
case "retreated":
return state.surveyRecord
? "測量記録を保持して帰還しました（測量進捗" + state.surveyProgress + "／記録係クララ生存／ノード6到達）。部分達成です。"
: "測量記録を保持できず、部分達成には至りませんでした（条件：ノード6到達、測量進捗50以上、記録係クララの生存）。";
default: return "";
}
}

var api = {
SAVE_KEY: SAVE_KEY,
VERSION: VERSION,
SQUADS: SQUADS,
ACTORS: ACTORS,
NODES: NODES,
ROUTES: ROUTES,
ROUTE_ORDER: ROUTE_ORDER,
clampStat: clampStat,
applyActorDelta: applyActorDelta,
computeRebellionRisk: computeRebellionRisk,
createSeededRng: createSeededRng,
createGame: createGame,
stepRoute: stepRoute,
retreat: retreat,
aliveCount: aliveCount,
currentNode: currentNode,
hasSurveyRecord: hasSurveyRecord,
outcomeLabel: outcomeLabel,
outcomeDetail: outcomeDetail
};

if (typeof module!== "undefined" && module.exports) module.exports = api;
global.ExpeditionEngine = api;
})(typeof window!== "undefined"? window: globalThis);
