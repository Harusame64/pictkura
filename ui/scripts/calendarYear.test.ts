import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarYear, setNumberLocale, year } from "../src/i18n/plural.ts";
import { suggest } from "../src/searchSuggest.ts";

// 書式ロケールは1プロセスで1つ（`index.ts` が1度だけ渡す）。このファイルは独り立ちで走るので、ここで切り替えてよい

test("タイの書式ロケールでは、画面の年を仏暦で書くこと（Intl の日付の見出しと揃う）", () => {
  setNumberLocale("th-TH");
  assert.equal(calendarYear(2019), 2562);
  assert.equal(year(2019), "2562");
  assert.equal(year("2019"), "2562");
  // Intl の日付の見出しも同じ年を書く（揃っていることが要点）
  assert.match(new Intl.DateTimeFormat("th-TH", { year: "numeric" }).format(new Date(2019, 6, 1)), /2562/);
});

test("検索の候補は画面の暦の年で出して、その年を差し込むこと", () => {
  setNumberLocale("th-TH");
  const data = { years: [{ year: 2019, count: 3 }], cameras: [] };
  const got = suggest("year:25", data);
  assert.deepEqual(
    got.map((s) => (s.type === "year" ? s.insert : "")),
    ["year:2562 "],
  );
});

test("仏暦でない地域では年をずらさないこと", () => {
  for (const tag of ["ja-JP", "en-US", "ar-SA", "hu-HU", "vi-VN"]) {
    setNumberLocale(tag);
    assert.equal(calendarYear(2019), 2019, tag);
  }
});

test("検索の候補は、差し込んだ年を検索が同じ年と読むものだけを出すこと", () => {
  const data = { years: [{ year: 2019, count: 3 }, { year: 1890, count: 1 }, { year: 2600, count: 1 }], cameras: [] };
  // タイ語: 1890 年は仏暦 2433 で、検索はそれを西暦と読むので出さない
  setNumberLocale("th-TH");
  assert.deepEqual(
    suggest("year:2", data).map((s) => (s.type === "year" ? s.insert : "")),
    ["year:2562 "],
  );
  // 仏暦でない言語: 壊れた日付の 2600 年は、検索が仏暦と読む（西暦 2057）ので出さない
  setNumberLocale("en-US");
  assert.deepEqual(
    suggest("year:", data).map((s) => (s.type === "year" ? s.insert : "")),
    ["year:2019 ", "year:1890 "],
  );
});
