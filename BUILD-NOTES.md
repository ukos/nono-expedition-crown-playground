# EXPEDITION CROWN ― The Royal Survey　BUILD-NOTES（v0.1）

作成：2026-12-14／作業場所：`~/workspace/expedition-crown/`（GitHub へは未 push）

## 構成
- `index.html` ― 画面（タイトル／ゲーム／結果の3画面分離、縦持ち・最大幅480px）
- `engine.js` ― ゲームロジック（ブラウザ／Node 両対応、乱数はシード注入可能）
- `nono-sfx.js` ＋ `assets/sfx/*.mp3` ― 効果音（下記）
- `assets/` ― 画像素材（ローカル正本からコピー）
- `test/verify.mjs` ― Node 脚本プレイ検証

## 数値の出典
| 項目 | 出典 |
|---|---|
| 隊員9名（氏名・役割・班・5軸初期値） | 企画書 `six-titles-design-data-2026-12-14.md` 第3節 |
| 初期物資 food 100 / fuel 80 / gear 60、測量進捗 初期値20 | 企画書第3節／試作 `expedition_crown_prototype.js` |
| ノード10件（名称・phase・weatherRisk） | 試作 `expedition_crown_prototype.js` |
| 経路3種の物資消費・感情増減・測量加算・リスク補正（safe_detour −0.06／ridge_direct +0.08／survey_priority 0） | 試作 同上 |
| 遭難判定：`rng() < computeRebellionRisk(actor, weatherRisk*0.45 + routeRiskMod + shortagePenalty) * 0.25`、物資枯渇ペナルティ各0.14（枯渇時 wrath+6/fear+7） | 試作 同上 |
| `clampStat`／`applyActorDelta`／`computeRebellionRisk`（0.25 + ambition*0.28 + wrath*0.25 − loyalty*0.22 − respect*0.12 + fear*0.04、0.05〜0.9にクランプ） | `standalone_adapter.js`（個別ZIP版の組を正本として採用） |
| 勝敗判定 | 企画書第3節のみ（下記） |

## 企画書どおりに直した点（試作との差分）
- **完全勝利**：ノード6で測量標を設置し、生存者6名以上でノード10へ帰還した場合のみ。試作の `PARTIAL_SURVEY`（測量標なし・生存者2/9でも victory）は採用していない。生存者6名未満の帰還は `returned_short`（帰還・完全勝利ならず）として勝利と区別する。
- **測量標設置**：ノード6到達で設置する。試作の「surveyProgress>=50 でノード6以降いつでも自動設置」は採用していない（測量進捗は表示と記録のみで、設置・勝敗の条件には使わない）。
- **敗北**：生存者0名で即終了。
- **撤退**：試作に無かった撤退アクションを新規実装（いつでも選べ、帰還扱いで終了）。

## 未決事項の扱い
1. **gear の消費規則（決定済み・2026-12-14 ユーザーが nono 提案を採用）**：経路ごとの装備消費は 安全迂回-3／観測優先-5／尾根直登-8（尾根直登で大きく減る）。枯渇時の効果は、食料・燃料の枯渇と同じ方式で、装備が0になると遭難リスクへの加算（+0.14）と隊の動揺（怒り+6・恐怖+7）が発生する。
2. **「測量記録を保持」の条件（決定済み・2026-12-14 ユーザーが案2を採用）**：測量進捗50以上、かつ記録係クララ・ベネットが生存していること。判定は `hasSurveyRecord(state)` の1関数に実装。撤退時の結果見出しは、成立すれば「途中撤退（部分達成）」、不成立なら「途中撤退」とし、本文に条件と実測値（進捗／クララ生存）を表示する。ノード6で測量標を設置した後の撤退でも、条件を満たせば部分達成が上限（完全勝利はノード10帰還が条件）。

## 効果音について
- NONO GAMES 標準の効果音モジュール `nono-sfx.js` がローカルに存在したため、その実物をコピーして組み込んだ（新規の合成音への代替ではない）。素材は Kenney CC0 の Interface Sounds から click／confirmation×2／error／back／drop の6ファイルを `assets/sfx/` にコピーし、`SFX_FILES` に登録した。
- AudioContext は click／touchend のハンドラ内でのみ生成・resume する。タイトル画面の最初のタップで音を開始し、開始ボタン（Tap to Start）は2タップ目で効く統一仕様。♪ボタンで ON/OFF（OFF 時は効果音を止める）。

## 画面仕様
- タイトル画面＝ロゴ＋Tap to Start のみ（セーブがある場合は「つづきから／はじめから」を表示）。ゲーム画面・結果画面と分離。
- ボタンは統一高さ56px・枠いっぱい・折り返しなし・左寄せ。
- 隊員シート（1170×1170、3列×3行）は CSS の background-position で9名を切り出し（並びは指示書の指定表どおり＝企画書の班順）。アイコンシート（1170×196、6種横並び）も同様に切り出し。JPG のマゼンタは純色ではないためキー抜きは行わず、シートのまま切り出し表示。
- 背景：行程1〜5・8〜10は氷河（bg-glacier）、行程6〜7とタイトルは王冠峰（bg-peak）。
- アプリアイコン：favicon（32／192／512）、apple-touch-icon（180）を設定し、`manifest.webmanifest`（アプリ名 EXPEDITION CROWN ― The Royal Survey、short_name EXPEDITION CROWN、standalone 表示、テーマ色 #0d1520、アイコン192／512）も設定。ホーム画面に追加したとき、このアイコンと名前で起動できる。アイコン画像の実寸は 32／192／180／512 px で確認済み。
- 保存：localStorage キー `expedition_crown_save_v1` に状態を保存し、復元できる（乱数生成器自体は保存対象外）。
- バージョン表示 v0.1（画面右下）。

## 検証結果（Node 脚本プレイ、`node test/verify.mjs`、実測）
**27件すべて合格（27 passed, 0 failed。gear 規則と記録保持条件・案2の採用に伴い再検証）**
- (a) 全行程 safe_detour＋遭難しない乱数：turn=10 で終了、測量標設置済み、生存者9名、outcome=victory（完全勝利）。gear は安全迂回-3×10 で 30 になることを確認。
- (f) 装備の消費と枯渇：尾根直登1回で gear 52、観測優先で 47、その後尾根直登を続けると 0 で止まり（マイナスにならない）、枯渇後も完走できることを確認。
- (a2) シード再現性：seed=42・混合経路で2回実行し outcome／生存者数／測量進捗が完全一致（実測値：outcome=returned_short、生存者2名、測量進捗100）。
- (b) 行程1で4名遭難する脚本乱数：生存者5名・測量標設置済みで帰還し、outcome=returned_short（完全勝利にならない）。
- (c) 観測優先×2＋尾根直登（進捗80・クララ生存）で撤退：outcome=retreated、`hasSurveyRecord` は true、見出し「途中撤退（部分達成）」で、完全勝利扱いにはならない。(c2) 安全迂回のみ（進捗20）では不成立。(c3) 進捗80でもクララが遭難していれば不成立。
- (d) 乱数常時0：行程1で生存者0名となり outcome=defeat で即終了。
- (e) 生存者2名帰還ケース：outcome=returned_short で、試作の問題判定（PARTIAL_SURVEY 的な勝利）が混入していないことを確認。
- 追加確認：`index.html` のインラインスクリプト2本・`engine.js`・`nono-sfx.js` の構文チェック（node --check）合格。HTML から参照するローカルファイル（アイコン・ロゴ・各JS）の存在を全件確認。

## 既知の所見（数値は正本どおりのため v0.1 では変更していない）
- 試作の遭難率は高めで、混合経路＋seed=42 では生存者2名まで減った。バランス調整が必要な場合は、試作数値そのものの見直しとして別途判断が要る。
