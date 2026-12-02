/**
 * パレットの「（を）検索」と操作の並べ方（`src/paletteOrder.ts`。2026-10-07 利用者決定）。`npm --prefix ui test`。
 * 名前は実際の辞書（ja・en・zh）から取る——写しの名前で緑にしない
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { actionMatch, exactlyIn, orderSearchAndActions } from "../src/paletteOrder.ts";
import { ja } from "../src/i18n/ja.ts";
import { en } from "../src/i18n/en.ts";
import { zh } from "../src/i18n/zh.ts";
import { vi } from "../src/i18n/vi.ts";
import { fr } from "../src/i18n/fr.ts";
import { hu } from "../src/i18n/hu.ts";
import { th } from "../src/i18n/th.ts";
import { fold } from "../src/textFold.ts";

const KEYS = [
  "importFromUsb",
  "rescan",
  "actionShowFavorites",
  "actionShowPicked",
  "actionShortcuts",
  "actionShowAll",
  "actionCalendar",
  "actionThumbnails",
] as const;
type Dict = typeof ja;
/** 画面の言語 `d` で、英語の名前を別名に持たせた操作（`App.tsx` の `paletteActions` と同じ組み方） */
const actionsIn = (d: Dict) => KEYS.map((k) => ({ label: d[k] as string, alias: en[k] as string }));
/** 検索の行は名前「検索」の操作の形で置き、並びを名前だけにして比べる */
const order = (d: Dict, q: string) =>
  orderSearchAndActions<{ label: string; alias?: string }>(
    q.trim() ? { label: "検索" } : null,
    actionsIn(d),
    (a) => actionMatch(a.label, q, a.alias),
  ).map((a) => a.label);

test("名前の頭に当たれば、操作が検索より上（win2 の実機: Enter で検索になっていた）", () => {
  assert.deepEqual(order(ja, "すべての画像"), [ja.actionShowAll, "検索"]);
  assert.deepEqual(order(ja, "再スキャン"), [ja.rescan, "検索"]);
});

test("名前の途中に当たるだけなら、検索が先頭。操作は消さずに検索の下（ゲート2）", () => {
  assert.deepEqual(order(ja, "画像"), ["検索", ja.actionShowAll], "Enter は検索");
  assert.deepEqual(order(en, "scan"), ["検索", en.rescan], "Rescan の途中");
  assert.deepEqual(order(zh, "收藏"), ["検索", zh.actionShowFavorites], "中国語の名詞は名前の途中にある");
  assert.deepEqual(order(ja, "表示"), [
    "検索",
    ja.actionShowFavorites,
    ja.actionShowPicked,
    ja.actionShowAll,
    ja.actionCalendar,
    ja.actionThumbnails,
  ]);
  assert.deepEqual(order(ja, "海"), ["検索"], "どこにも当たらない語は検索だけ");
});

test("英語の名前でも当たる——日本語・中国語の画面で、英語のまま打てる（利用者 10-07）", () => {
  assert.deepEqual(order(ja, "all"), [ja.actionShowAll, "検索"], "語の頭（Show all photos の all）");
  assert.deepEqual(order(ja, "show all"), [ja.actionShowAll, "検索"], "2語でも");
  assert.deepEqual(order(zh, "cal"), [zh.actionCalendar, "検索"]);
  assert.deepEqual(order(ja, "resc"), [ja.rescan, "検索"]);
});

test("当たる操作がいくつもあれば、全部を検索より上に（並びは操作の並びのまま）", () => {
  assert.deepEqual(order(en, "show"), [
    en.actionShowFavorites,
    en.actionShowPicked,
    en.actionShortcuts,
    en.actionShowAll,
    "検索",
  ]);
});

test("大文字小文字・前後と途中の空白は畳む", () => {
  assert.deepEqual(order(en, "  SHOW   all "), [en.actionShowAll, "検索"]);
});

test("入力が空なら検索は出さず、操作は全部", () => {
  assert.deepEqual(order(ja, ""), KEYS.map((k) => ja[k]));
  assert.deepEqual(order(ja, "   "), KEYS.map((k) => ja[k]));
});

test("声調記号・アクセントを打たなくても当たる（#386: ベトナム語の「nhap」）", () => {
  assert.deepEqual(order(vi, "nhap"), [vi.importFromUsb, "検索"], "Nhập từ USB の頭");
  assert.deepEqual(order(vi, "nhap tu"), [vi.importFromUsb, "検索"], "2語でも");
  assert.deepEqual(order(vi, "quet"), [vi.rescan, "検索"], "Quét lại");
  assert.deepEqual(order(vi, "lich"), [vi.actionCalendar, "検索"], "語の頭（Xem theo lịch の lịch）");
  assert.deepEqual(order(vi, "ich"), ["検索", vi.actionShowFavorites, vi.actionCalendar], "途中（thích・lịch）");
  assert.deepEqual(order(fr, "reanalyser"), [fr.rescan, "検索"], "仏の é");
  assert.deepEqual(order(hu, "ujraolvasas"), [hu.rescan, "検索"], "洪の Ú・á");
});

test("記号を打ったときも、打ちかけの記号でも当たる（Telex は 1 字ずつ記号が付く）", () => {
  assert.deepEqual(order(vi, "nhập"), [vi.importFromUsb, "検索"]);
  assert.deepEqual(order(vi, "nhâp"), [vi.importFromUsb, "検索"], "声調だけまだ");
  assert.deepEqual(order(fr, "Réana"), [fr.rescan, "検索"]);
});

test("đ は d と読む（結合記号ではない別の字）", () => {
  assert.equal(fold("Đã nhập"), "da nhap");
  assert.equal(actionMatch("Đã nhập", "da"), "start");
});

test("外すのはラテン文字に付いた記号だけ: 露語の й・日本語の濁点は別の字として残す", () => {
  assert.equal(fold("Найти"), "найти", "й は и ではない（同じ U+0306 でも、キリル文字には付けたまま）");
  assert.equal(actionMatch("Найти", "наи"), null, "й を含む語に и で当てない");
  assert.equal(fold("が"), "が", "か と が は別の語");
  assert.equal(actionMatch("ガイド", "カイ"), null, "濁点を外して当てない");
  assert.equal(actionMatch(th.importFromUsb, th.importFromUsb.slice(0, 3)), "start", "タイ語は打ったとおりに当たる");
});

test("記号ではない独立した字も素の字と読む（đ・ø・ł・ß）", () => {
  assert.equal(fold("Đã"), "da");
  assert.equal(fold("Ø"), "o");
  assert.equal(fold("Łódź"), "lodz");
  assert.equal(fold("Straße"), "strasse");
});

test("分解形（NFD）で打たれても、記号まで合う名前を先にする", () => {
  assert.equal(exactlyIn("Bàn", "bàn".normalize("NFD")), true);
});

test("英語の名前（alias）は先に並べる理由にしない", () => {
  // 英語の名前が「ban」そのものの Bàn より、今の言語の名前が「Ban」の操作を先に
  const acts = [{ label: "Bàn", alias: "Ban" }, { label: "Ban nhạc", alias: "Band" }];
  const by = (q: string) =>
    orderSearchAndActions<{ label: string; alias: string }>(
      null,
      acts,
      (a) => actionMatch(a.label, q, a.alias),
      (a) => exactlyIn(a.label, q),
    ).map((a) => a.label);
  assert.deepEqual(by("ban"), ["Ban nhạc", "Bàn"]);
});

test("同じ組の中では、記号まで打ったとおりに合う操作を先に", () => {
  const acts = [{ label: "Bàn" }, { label: "Bán" }, { label: "Ban" }];
  const by = (q: string) =>
    orderSearchAndActions<{ label: string }>(
      null,
      acts,
      (a) => actionMatch(a.label, q),
      (a) => exactlyIn(a.label, q),
    ).map((a) => a.label);
  assert.deepEqual(by("bán"), ["Bán", "Bàn", "Ban"], "打った記号に合うものが先、残りは元の並び");
  assert.deepEqual(by("ban"), ["Ban", "Bàn", "Bán"], "記号なしで打てば、記号なしの名前が先");
});
