/**
 * 辞書の中で数を扱うための道具。**辞書から呼べる唯一の書式**。
 *
 * - `num()`: 桁区切り（書式ロケールで）
 * - `one()`: 1 とそれ以外（英・独・西・葡など）
 * - `oneFewMany()`: 1／2〜4／5〜（露語）
 * - `arabic()`: 0／1／2／3〜10／11〜99／その他（アラビア語）
 * - `year()`: 年（桁区切り無し、数字の書き方は地域に従う）
 * - `clockPart()`: 時計表記の時・分・秒（2桁に揃えるかを選ぶ）
 *
 * ## なぜ辞書の中で整形するのか
 *
 * もとは逆だった——**呼ぶ側で `formatNumber(n)` を通してから文字列で渡す**、と
 * `ja.ts` に書いてあった。理由は循環参照で、`index.ts` は辞書を import するので
 * 辞書から `formatLocale` は引けない。
 *
 * **その規約が単複を壊した**（2026-09-02）。整形済みの `string` を受け取った辞書からは
 * **件数が見えない**ので、`n === 1` の場合分けができない。実際
 * `decoderHeifNotice` は独語で `Für 1 HEIC/HEIF-Fotos`、西語で `1 fotos HEIC/HEIF`
 * と出ていた。**単数形は辞書にしか書けないのに、その材料を取り上げていた。**
 *
 * しかも規約が守られていたのは**アプリ全体で3か所だけ**で、数を取る36キーのうち
 * 残り全部が生の `${n}` を埋めていた——独語で12,000枚あると `12000 Fotos`。
 *
 * ## 循環参照は「注入」で解く
 *
 * この file は `index.ts` を **import しない**。逆に `index.ts` が
 * `formatLocale` を決めた直後に `setNumberLocale()` を呼んで**渡してくる**。
 * 辞書が評価される時点では関数を組み立てているだけで、`num()` が実際に走るのは
 * 画面を描くとき——**そのときには `index.ts` は読み終わっている**。
 *
 * `n.toLocaleString()` を裸で呼ぶ道は採らない。**WebViewの既定ロケール**で
 * 整形されるので、`formatLocale`（OSの地域）と**同じ画面で食い違う**
 * ——OSが `es-MX` だと `12,345` と `12.345` が並ぶ。
 */

/**
 * `index.ts` が渡してくるまでは `null`。**そのときは桁区切りを付けない**
 * （`String(n)`）——ここで `toLocaleString()` に落ちると、上に書いた食い違いが
 * 起きたことにさえ気づけない。アプリでは必ず渡ってくるので、この枝に来るのは
 * 辞書だけを単体で読んだとき（`ui/scripts/i18n.test.ts`）。
 */
let format: Intl.NumberFormat | null = null;
/** 年（桁区切りを付けない。数字の書き方だけ書式ロケールに従う） */
let yearFormat: Intl.NumberFormat | null = null;
/** 時計表記の2桁（`05`） */
let pad2Format: Intl.NumberFormat | null = null;
/**
 * **暦の年のずれ**。タイ（`th`）の `Intl` は日付を仏暦で書く（2019 年 → 2562）。日付の見出し・カレンダーは
 * `Intl` が書くので仏暦になるが、帯の年・検索の候補・「この年を送り出しへ」は年を数で持って `year()` で書く
 * ——ここで同じだけずらさないと、同じ画面に 2562 と 2019 が並ぶ（2026-12-02、タイ語を足したとき）。
 * ずらすのは画面に出す年だけ。ファイル名・取り込みのフォルダ・EXIF は西暦のまま（検索はどちらの年も受ける。
 * `search.rs` の `BUDDHIST_ERA_FROM`）。仏暦以外の暦（ペルシア暦など）は年の境が西暦とずれるので、
 * 足し算では写せない——辞書を足すときに考える
 */
let eraOffset = 0;

/** 桁区切りに使うロケールを渡す。`index.ts` が `formatLocale` を決めた直後に1度だけ呼ぶ */
export function setNumberLocale(tag: string): void {
  try {
    format = new Intl.NumberFormat(tag);
    yearFormat = new Intl.NumberFormat(tag, { useGrouping: false });
    pad2Format = new Intl.NumberFormat(tag, { useGrouping: false, minimumIntegerDigits: 2 });
    eraOffset = new Intl.DateTimeFormat(tag).resolvedOptions().calendar === "buddhist" ? 543 : 0;
  } catch {
    // 綴りを受け付けないロケール。桁区切り無しで出す（画面は落とさない）
    format = null;
    yearFormat = null;
    pad2Format = null;
    eraOffset = 0;
  }
}

/** 画面に出す暦の年（数）。西暦の `y` を、書式ロケールの暦へ（タイは仏暦で +543） */
export const calendarYear = (y: number): number => y + eraOffset;

/**
 * **年**。`num()` を通すと `2,026` になるので年は `String(year)` で書いてきたが、それだと
 * アラビア・インド数字の地域（ar-EG・ar-SA）で年だけラテン数字に残る（ゲート2）。桁区切りを付けずに
 * 数字の書き方だけ揃える。年が数字の文字列で来るときも受ける
 */
export const year = (y: number | string): string => {
  const n = typeof y === "string" ? Number(y) : y;
  if (!Number.isFinite(n)) return String(y);
  const shown = calendarYear(n);
  return yearFormat ? yearFormat.format(shown) : String(shown);
};

/**
 * 件数などの数値。**辞書の中の `${n}` は、原則これを通す。**
 *
 * **通さないのは暦の年だけ**——年を `num()` に通すと独語で `2.019` になる。
 */
export const num = (n: number): string => (format ? format.format(n) : String(n));

/**
 * **数詞1のあとは単数**（2026-09-01、遡ってのゲート2）。`1 Dateien` は目に付く。
 * スペイン語は分詞まで性数が一致するので、`1 movidas` のように
 * **1枚消すたびに文法が崩れる**。
 *
 * 独語・西語それぞれの辞書に同じものが書いてあったのを、ここへ出した
 * （3つ目の言語が写す前に片付ける）。**日本語・中国語は単複が無いので使わない。**
 *
 * 英語も要る——`full scan (1 files)` は誰も直していなかった。
 */
export const one = (n: number, singular: string, plural: string): string =>
  n === 1 ? singular : plural;

/**
 * **1／2〜4／5〜 の3形**（東スラヴ語。露語のための用意、2026-11-03）。`one()` は「1か、それ以外か」の
 * 2つしか言い分けないので、露語では `2 файла`（2〜4 の形）と `5 файлов`（5〜 の形）を分けられない。
 *
 * 規則は CLDR の `ru` と同じ（下の1の位・下2桁で決まる）:
 * - **one**: 1の位が 1、ただし 11 は除く（1・21・101…）
 * - **few**: 1の位が 2〜4、ただし 12〜14 は除く（2・22・104…）
 * - **many**: それ以外（0・5〜20・25・111…）
 *
 * `Intl.PluralRules` に任せずに手で書く——辞書の文は画面を描くたびに組み立てるので、
 * エンジンや版（ICU のデータ）で答えが揺れる余地を残さない。上の `one()`・仏語の `un()` も手書きの規則。
 * 引数の名前を `one` にしないのは、上の `one()` を隠さないため。
 * 0〜100000 の整数で `Intl.PluralRules("ru")` と一致することを確かめてある（`scripts/plural.test.ts`）。
 * 件数にしか使わないので、小数の形（CLDR の `other`）は持たない。
 */
export const oneFewMany = (n: number, singular: string, few: string, many: string): string => {
  const d = Math.abs(n) % 10;
  const h = Math.abs(n) % 100;
  if (d === 1 && h !== 11) return singular;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
};

/** アラビア語の数の6形（下の `arabic()` に渡す） */
export type ArabicForms = { zero: string; one: string; two: string; few: string; many: string; other: string };

/**
 * **アラビア語の6形**（2026-11-04。アラビア語の辞書のための用意）。名詞は数で6通りに形を変える:
 * - **zero**: 0（`لا توجد صور` のように「無い」と言う）
 * - **one**: 1（単数。数詞を付けずに名詞だけで言うのが普通）
 * - **two**: 2（双数。これも数詞を付けずに `صورتان` と言う）
 * - **few**: 下2桁が 3〜10（複数の属格。`3 صور`・`103 صور`）
 * - **many**: 下2桁が 11〜99（単数の対格。`11 صورة`・`99 صورة`）
 * - **other**: それ以外（100・101・102・200…。単数の属格。`100 صورة`）
 *
 * 規則は CLDR の `ar` と同じ。`oneFewMany()` と同じ理由で `Intl.PluralRules` に任せずに手で書き、
 * 0〜100000 の整数で `Intl.PluralRules("ar")` と一致することを確かめてある（`scripts/plural.test.ts`）。
 * 形が6つあって位置で渡すと取り違えるので、名前で渡す
 */
export const arabic = (n: number, forms: ArabicForms): string => {
  const a = Math.abs(n);
  // 件数にしか使わないが、小数が来たら CLDR と同じく other（`3.5` を few にしない）
  if (!Number.isInteger(a)) return forms.other;
  const h = a % 100;
  if (a === 0) return forms.zero;
  if (a === 1) return forms.one;
  if (a === 2) return forms.two;
  if (h >= 3 && h <= 10) return forms.few;
  if (h >= 11 && h <= 99) return forms.many;
  return forms.other;
};

/** 時計表記の一部（`1:02:03` の時・分・秒）。数字の書き方は地域に従う（ar-SA なら `١:٠٢`） */
export const clockPart = (n: number, pad: boolean): string => {
  const f = pad ? pad2Format : yearFormat;
  return f ? f.format(n) : pad ? String(n).padStart(2, "0") : String(n);
};
