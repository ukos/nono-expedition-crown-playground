/* EXPEDITION CROWN v0.1 脚本プレイ検証
   実行: node test/verify.mjs （expedition-crown/ から） */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const E = require("../engine.js");

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log("PASS  " + name + (detail ? "  [" + detail + "]" : "")); }
  else { fail++; console.log("FAIL  " + name + (detail ? "  [" + detail + "]" : "")); }
}

/* (a) 安全寄り（全行程 safe_detour、乱数は遭難しない値）で完走 → 完全勝利 */
{
  const eng = E.createGame(() => 0.999);
  for (let i = 0; i < 10; i++) E.stepRoute(eng, "safe_detour");
  const s = eng.state;
  check("(a) 10行程で終了", s.status === "finished" && s.turn === 10, "turn=" + s.turn);
  check("(a) 測量標が設置されている", s.crownPlanted === true);
  check("(a) 生存者6名以上", E.aliveCount(s) >= 6, "alive=" + E.aliveCount(s));
  check("(a) 完全勝利", s.outcome === "victory", "outcome=" + s.outcome);
  check("(a) gearは安全迂回-3×10で30", s.supplies.gear === 30, "gear=" + s.supplies.gear);
}

/* (a2) シード付き乱数でも完走できるシードが存在し、再現性があること */
{
  const run = (seed) => {
    const eng = E.createGame(seed);
    const routes = ["safe_detour", "survey_priority", "safe_detour", "ridge_direct", "safe_detour",
                    "survey_priority", "safe_detour", "safe_detour", "survey_priority", "safe_detour"];
    for (const r of routes) E.stepRoute(eng, r);
    return eng.state;
  };
  const s1 = run(42), s2 = run(42);
  check("(a2) 同一シードで同一結果（再現性）",
    s1.outcome === s2.outcome && E.aliveCount(s1) === E.aliveCount(s2) && s1.surveyProgress === s2.surveyProgress,
    "seed42 outcome=" + s1.outcome + " alive=" + E.aliveCount(s1) + " survey=" + s1.surveyProgress);
}

/* (b) 生存者6名未満で帰還 → 完全勝利にならない
   行程1で先頭4名だけが遭難する脚本乱数（呼び出し順に 0 を4回、その後 0.999） */
{
  let calls = 0;
  const rng = () => (calls++ < 4 ? 0 : 0.999);
  const eng = E.createGame(rng);
  for (let i = 0; i < 10; i++) E.stepRoute(eng, "safe_detour");
  const s = eng.state;
  check("(b) 生存者5名で帰還", E.aliveCount(s) === 5, "alive=" + E.aliveCount(s));
  check("(b) 測量標は設置されている", s.crownPlanted === true);
  check("(b) 完全勝利ではない", s.outcome !== "victory", "outcome=" + s.outcome);
  check("(b) 帰還（条件未達）として終了", s.outcome === "returned_short", "outcome=" + s.outcome);
}

/* (c) 撤退 → 案2＋到達条件（進捗50以上＋クララ生存＋ノード6到達）で部分達成が成立する
   観測優先×2＋尾根直登＋安全迂回×2＝5行程：進捗 20+25+25+10+10+10=100、クララ生存、turn=5 */
{
  const eng = E.createGame(() => 0.999);
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "ridge_direct");
  E.stepRoute(eng, "safe_detour");
  E.stepRoute(eng, "safe_detour");
  E.retreat(eng);
  const s = eng.state;
  check("(c) 撤退で終了", s.status === "finished" && s.outcome === "retreated", "outcome=" + s.outcome);
  check("(c) ノード6到達＋進捗50以上＋クララ生存で記録保持", E.hasSurveyRecord(s) === true && s.surveyRecord === true,
    "survey=" + s.surveyProgress);
  check("(c) 結果文に「部分達成」を含む", E.outcomeDetail(s).includes("部分達成"), E.outcomeDetail(s));
  check("(c) 見出しが「途中撤退（部分達成）」", E.outcomeLabel(s) === "途中撤退（部分達成）", E.outcomeLabel(s));
  check("(c) 完全勝利扱いにはなっていない", s.outcome !== "victory");
}

/* (c2) 進捗不足で撤退 → 部分達成にならない（安全迂回のみ：進捗20のまま） */
{
  const eng = E.createGame(() => 0.999);
  E.stepRoute(eng, "safe_detour");
  E.stepRoute(eng, "safe_detour");
  E.retreat(eng);
  const s = eng.state;
  check("(c2) 進捗不足では記録保持にならない", E.hasSurveyRecord(s) === false && s.surveyRecord === false,
    "survey=" + s.surveyProgress);
  check("(c2) 結果文が部分達成でない", !E.outcomeDetail(s).includes("部分達成です"), E.outcomeDetail(s));
}

/* (c3) 進捗は足りてもクララが遭難していれば部分達成にならない
   行程1の遭難判定で2番目（クララ）だけが落ちる脚本乱数 */
{
  let calls = 0;
  const rng = () => (calls++ === 1 ? 0 : 0.999);
  const eng = E.createGame(rng);
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "ridge_direct");
  E.stepRoute(eng, "safe_detour");
  E.stepRoute(eng, "safe_detour");
  const clara = eng.state.actors.find((a) => a.id === "clara");
  check("(c3) クララが遭難している", clara.alive === false);
  check("(c3) 進捗は50以上でノード6到達済み", eng.state.surveyProgress >= 50 && eng.state.turn >= 5, "survey=" + eng.state.surveyProgress);
  E.retreat(eng);
  const s = eng.state;
  check("(c3) クララ不在では記録保持にならない", E.hasSurveyRecord(s) === false && s.surveyRecord === false);
}

/* (c4) 早期撤退の抜け道が塞がれていること：
   観測優先×2（進捗70・クララ生存）でも、ノード6未到達（turn=2）なら部分達成にならない */
{
  const eng = E.createGame(() => 0.999);
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "survey_priority");
  check("(c4) 進捗は50以上でクララも生存", eng.state.surveyProgress >= 50 &&
    eng.state.actors.find((a) => a.id === "clara").alive === true, "survey=" + eng.state.surveyProgress);
  E.retreat(eng);
  const s = eng.state;
  check("(c4) ノード6未到達では記録保持にならない", E.hasSurveyRecord(s) === false && s.surveyRecord === false,
    "turn=" + s.turn);
  check("(c4) 見出しが「途中撤退」（部分達成なし）", E.outcomeLabel(s) === "途中撤退", E.outcomeLabel(s));
}

/* (d) 乱数固定（常に0）で遭難多発 → 生存者0で敗北 */
{
  const eng = E.createGame(() => 0);
  E.stepRoute(eng, "ridge_direct");
  const s = eng.state;
  check("(d) 生存者0", E.aliveCount(s) === 0, "alive=" + E.aliveCount(s) + " turn=" + s.turn);
  check("(d) 敗北で即終了", s.status === "finished" && s.outcome === "defeat", "outcome=" + s.outcome);
}

/* (e) 試作の問題判定が混入していないこと：生存者2名帰還でも victory にならない */
{
  let calls = 0;
  const rng = () => (calls++ < 7 ? 0 : 0.999); // 行程1で7名遭難 → 生存者2名
  const eng = E.createGame(rng);
  for (let i = 0; i < 10 && eng.state.status === "running"; i++) E.stepRoute(eng, "safe_detour");
  const s = eng.state;
  check("(e) 生存者2名帰還でも完全勝利ではない", s.outcome !== "victory",
    "alive=" + E.aliveCount(s) + " outcome=" + s.outcome);
}

/* (f) 装備の消費と枯渇効果（2026-12-14 ユーザー採用の提案）
   尾根直登-8を続けると装備は0になり、枯渇後は遭難判定のリスクが上がる */
{
  const eng = E.createGame(() => 0.999);
  E.stepRoute(eng, "ridge_direct");
  check("(f) 尾根直登1回で装備-8", eng.state.supplies.gear === 52, "gear=" + eng.state.supplies.gear);
  E.stepRoute(eng, "survey_priority");
  check("(f) 観測優先で装備-5", eng.state.supplies.gear === 47, "gear=" + eng.state.supplies.gear);
  for (let i = 0; i < 8 && eng.state.status === "running"; i++) E.stepRoute(eng, "ridge_direct");
  const s = eng.state;
  check("(f) 装備は0で止まる（マイナスにならない）", s.supplies.gear === 0, "gear=" + s.supplies.gear);
  check("(f) 装備枯渇後も行程は完走できる（乱数0.999）", s.status === "finished" && s.turn === 10, "turn=" + s.turn + " outcome=" + s.outcome);
}

console.log("\n=== " + pass + " passed, " + fail + " failed ===");
process.exit(fail ? 1 : 0);
