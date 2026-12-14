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
  check("(a) gearは消費されていない（規則未決）", s.supplies.gear === 60, "gear=" + s.supplies.gear);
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

/* (c) 撤退 → 部分達成を勝手に成立させず「判定条件は確定待ち」 */
{
  const eng = E.createGame(() => 0.999);
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "survey_priority");
  E.stepRoute(eng, "ridge_direct");
  E.retreat(eng);
  const s = eng.state;
  check("(c) 撤退で終了", s.status === "finished" && s.outcome === "retreated", "outcome=" + s.outcome);
  check("(c) hasSurveyRecord は null（未確定）", E.hasSurveyRecord(s) === null && s.surveyRecord === null);
  check("(c) 結果文に「判定条件は確定待ち」を含む", E.outcomeDetail(s).includes("判定条件は確定待ち"), E.outcomeDetail(s));
  check("(c) 勝利扱いになっていない", s.outcome !== "victory");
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

console.log("\n=== " + pass + " passed, " + fail + " failed ===");
process.exit(fail ? 1 : 0);
