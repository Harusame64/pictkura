/**
 * UI文字列の多言語対応。
 *
 * 方針:
 * - ランタイムを増やさない（i18nライブラリを入れない）。辞書は素のオブジェクトで、
 *   バンドルに乗るのは選ばれた言語ではなく全言語だが、UI文字列は数KBなので
 *   起動時間には響かない（＝分割ロードの複雑さを買う理由がない）。
 * - **辞書は言語ごとに1ファイル**（`ja.ts` / `en.ts` …）。言語の追加は
 *   **ファイルを1つ足し、このファイルの `DICTS` と `LOCALES` に1行ずつ**。
 *   キーの型は `ja.ts` から導出しているので、抜けても余ってもコンパイルエラーになる。
 *   **`LOCALES` への追加を忘れると、OSの言語がそれだったときは出るのに
 *   設定からは選べない**という半端な状態になる。
 * - **取扱説明書は前提条件ではない**。`Settings.tsx` の `manualDoc` は
 *   ja 以外なら英語版を先に探すので、`docs/manual.<言語>.html` が無くても
 *   説明書ボタンは英語版を開く（404にも死んだボタンにもならない）。
 *   置けば配布物にはグロブで入る（CIが「リポジトリにある分が全部入っているか」を見る）。
 * - **字形が日本語と違う言語は `tokens.css` の `--font-ui` も足す**（`:lang()` で上書き）。
 *   既定の並びは日本語の書体しか挙げていないので、中国語は**1つの単語が2書体**で組まれる。
 * - **macOSは `src-tauri/Info.plist` にも足す**（`CFBundleLocalizations`）。
 *   保存・フォルダ選択・削除確認の枠は AppKit のもので、この辞書は届かない。
 *   辞書だけ足すと**枠だけ英語**のままになる。綴りは AppKit の言語IDなので
 *   辞書のコードと同じとは限らない（`zh` → `zh-Hans`、`zh-hant` → `zh-Hant`、`pt` → `pt-BR`）。
 *   対応は `src-tauri/src/appkit_lang.rs` の `appkit_id` の1か所。**辞書1つで国を2つ覆う言語は、
 *   もう1つの国の ID も枠のために載せる**（`pt-PT`。載せないと `pt-PT, en` の Mac で AppKit が
 *   国をまたがずに英語を選ぶ。同じファイルの `ALIASES`）。
 * - **Windows の Store 版は `src-tauri/windows/msix/AppxManifest.xml` の `<Resources>` にも足す**。
 *   Store が「対応言語」に出すのはここに書いた言語だけ（1.0.1 まで日英の2つだけだった）。綴りは Store の
 *   一覧にあるもの。`ui/scripts/i18n.test.ts` が DICTS と突き合わせる。**掲載ページは日英だけ**
 *   （2026-11-04 利用者）——提出のときに Partner Center で、ほかの言語の掲載を Remove する
 * - **Rust側にも表が3つある**（画面が立つ前・画面の外で語を出す場所）。
 *   `src-tauri/src/os_dict.rs` の `DICT_CODES`（言語選択の保存と AppKit の上書きもこれを引く）、
 *   `menu.rs` のメニューバーの語（`tools/menu-strings.py` で Apple の訳から引く。手で訳さない）、
 *   `webview2_check.rs` の WebView2 が無いときの案内。**`cargo test` が DICTS との食い違いを見張る**
 *   が、`webview2_check` は Windows でしかコンパイルされない。2026-11-03 の仏・伊で
 *   この3つを丸ごと足し忘れ、ゲート2が拾った。
 * - **`confirmCancel` は AppKit のその言語の Cancel と同じ語にする**（`Common.loctable`）。違うと macOS の
 *   確認画面で Esc が効かない（2026-11-03 の露語で `Отмена` ≠ `Отменить`）。`i18n.test.ts` の
 *   `APPKIT_CANCEL` に写すと試験が見張る
 * - 日付・数値の書式は辞書に持たず `Intl` に任せる（全ロケールが無料で正しくなる）。
 *   **例外は週の始まり**——これだけはタグに映らない設定なので、Rustが
 *   OSで効いている値を渡す（`weekday.ts`）。`Intl` はそれが無いときの近似。
 * - **言葉のコードと書式のコードは別**（`locale` と `formatLocale`）。辞書は
 *   地域を落として選ぶが（`ja-JP` → `ja`）、**その丸めを書式に持ち込まない**。
 *   持ち込むと**辞書の都合の丸めが日付や桁区切りまで巻き込む**。
 *   **例外は中南米のスペイン語**——`es-MX` は地域を落とさず `es-419` へ寄る（`match.ts`）。
 *   地域つきのタグは **Rustが起動時に渡す**（WebViewは地域を落とす）。
 * - 話者数の多い言語を優先。
 * - **右→左の言語（アラビア語・ヘブライ語）**: 画面は `<html dir>` で鏡になる（`direction.ts`、
 *   App.css の論理プロパティ）。**辞書の ← → は入れ替える**——右→左では ← が「次」なので、
 *   `viewerPrev`（前 →）・`viewerNext`（次 ←）と、ショートカット表の「← / →」の並びを直す。
 *   ← → は鏡像文字ではないので、ブラウザは裏返さない。
 */

import { ja, type Dict } from "./ja.ts";
import { en } from "./en.ts";
import { de } from "./de.ts";
import { es } from "./es.ts";
import { es419 } from "./es-419.ts";
import { zh } from "./zh.ts";
import { zhHant } from "./zh-hant.ts";
import { fr } from "./fr.ts";
import { it } from "./it.ts";
import { ru } from "./ru.ts";
import { pt } from "./pt.ts";
import { ko } from "./ko.ts";
import { ar } from "./ar.ts";
import { he } from "./he.ts";
import { vi } from "./vi.ts";
import { hu } from "./hu.ts";
import { th } from "./th.ts";
import { clockPart, num, setNumberLocale } from "./plural.ts";
import { matchLocale } from "./match.ts";
import { firstWeekdayFromOs } from "./weekday.ts";

export type { Dict };

/** 対応言語。**ここと `LOCALES` の両方**に足すこと（片方だけだと半端になる） */
const DICTS: Record<string, Dict> = {
  ja,
  en,
  de,
  es,
  "es-419": es419,
  zh,
  "zh-hant": zhHant,
  fr,
  it,
  ru,
  pt,
  ko,
  ar,
  he,
  vi,
  hu,
  th,
};

/**
 * 選択肢に出す言語（コードと、その言語自身での呼び名）。
 *
 * **呼び名はその言語で書く**。英語しか読めない画面になってしまった人が
 * 日本語へ戻れるように、「日本語」は日本語のまま出す（"Japanese" にしない）。
 */
export const LOCALES: { code: string; label: string }[] = [
  { code: "ja", label: "日本語" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "it", label: "Italiano" },
  { code: "ru", label: "Русский" },
  { code: "hu", label: "Magyar" },
  { code: "pt", label: "Português (Brasil)" },
  // **本国と中南米を分けたので、どちらも地域まで名乗る**。`Español` が2つ並ぶと
  // 選べない（Appleの綴りに合わせている）
  { code: "es", label: "Español (España)" },
  { code: "es-419", label: "Español (Latinoamérica)" },
  { code: "zh", label: "简体中文" },
  { code: "zh-hant", label: "繁體中文" },
  { code: "ko", label: "한국어" },
  { code: "vi", label: "Tiếng Việt" },
  { code: "th", label: "ไทย" },
  { code: "ar", label: "العربية" },
  { code: "he", label: "עברית" },
];

/** 言語の指定を置く場所（テーマと同じくlocalStorage） */
const LOCALE_KEY = "pictkura.locale";

/**
 * **OSが持っている言語タグ（地域つき）。Rustが起動時にここへ置く**
 * （`src-tauri/src/lib.rs` の `os_locale_plugin`）。
 *
 * **WebViewの `navigator.languages` は地域を落とす。** 同じ画面・同じ瞬間の実測
 * （2026-09-01、macOS）:
 *
 * ```
 * __PICTKURA_OS_LOCALES__ = ["ja-JP"]   ← 地域あり
 * navigator.languages     = ["ja"]      ← 裸
 * Intl の既定             = ja          ← 裸
 * ```
 *
 * Windowsでは `Intl` の既定に地域が乗ることがあるが、**表示言語と地域が食い違うと
 * そこも裸に落ちる**（`Set-Culture es-MX` で確認）。**地域が要るのはまさにその人たち**
 * なので、噛み合っているときだけ効く経路は当てにしない。
 *
 * **無いことがある**——開発中に `vite` の画面をブラウザで開いたとき、
 * Rustが値を置く前の版で動かしたとき。**そのときは `navigator` に落ちる**（従来動作）。
 */
const osLocales: string[] = (() => {
  const raw = (window as unknown as { __PICTKURA_OS_LOCALES__?: unknown })
    .__PICTKURA_OS_LOCALES__;
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
})();

/**
 * **地域書式の設定**（数字の桁区切り・日付の並び・週の始まり）。Rustが置く。
 *
 * **上の言語リストとは別の設定**。表示言語と地域を食い違わせている人
 * ——Windowsで表示は日本語のまま `Set-Culture es-MX` にした場合など——では
 * 両者が別の値になり、**書式に要るのはこちら**。
 * 取れないOS（Linux）や古い版では `null`。そのときは言語リストへ倒す。
 */
const osRegion: string | null = (() => {
  const raw = (window as unknown as { __PICTKURA_OS_REGION__?: unknown })
    .__PICTKURA_OS_REGION__;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
})();

/**
 * 照合に使う優先リスト。**Rustが渡したものを先に見る**（地域が落ちていない）。
 * 後ろに `navigator` を繋いでおくのは、Rustが無い場面でも今までどおり動かすため。
 */
const preferredLocales: string[] = [
  ...osLocales,
  ...(navigator.languages ?? [navigator.language]),
];

/**
 * その言語コードの辞書を持っているか。
 *
 * **`DICTS[code]` で判定してはいけない**。`DICTS` は素のオブジェクトなので
 * `"constructor"` や `"toString"` が真になり、辞書のつもりで**関数**を掴む。
 * そうなると画面じゅうが `undefined` になる（localStorageを直に書き換えた場合に届く）。
 *
 * `Object.hasOwn` はES2022なので、この設定（ES2021）では使えない。
 */
const hasDict = (code: string) =>
  Object.prototype.hasOwnProperty.call(DICTS, code);

/**
 * localStorageの読み書き。**失敗しても落とさない**。
 *
 * `locale` はモジュールを読んだ時点で決まるので、ここで例外が飛ぶと
 * i18nを読み込む画面すべてが真っ白になる。言語の指定は無くても既定で動く類の
 * 情報なので、読めない・書けないときは黙って諦める。
 */
function readStored(): string | null {
  try {
    return localStorage.getItem(LOCALE_KEY);
  } catch {
    return null;
  }
}
function writeStored(code: string | null): boolean {
  try {
    if (code === null) localStorage.removeItem(LOCALE_KEY);
    else localStorage.setItem(LOCALE_KEY, code);
    return true;
  } catch {
    return false;
  }
}

/**
 * 表示に使う言語コードを決める。
 *
 * **設定で選んだ言語 → OSの優先言語 → 英語** の順。設定を先に見るのは、
 * OSが日本語でも英語で使いたい人がいるため（説明書のスクリーンショットを
 * 撮るときにも要る）。
 */
function pickLocale(): string {
  const chosen = readStored();
  if (chosen && hasDict(chosen)) return chosen;
  // **梯子は `match.ts` にある**（`window` を触らないので、テストから直に呼べる）
  return matchLocale(preferredLocales, hasDict) ?? "en";
}

/** 現在の言語コード（"ja" / "en" …） */
export const locale = pickLocale();

/** 設定で選ばれている言語（未指定なら `null` ＝ OSに合わせる） */
export function readLocaleChoice(): string | null {
  const chosen = readStored();
  return chosen && hasDict(chosen) ? chosen : null;
}

/**
 * 言語を切り替える。`null` を渡すとOSの優先言語に戻る。
 *
 * **画面を読み込み直す**のが要点。辞書 `t` はモジュールを読んだ時点で
 * 決まる定数で、画面のあちこちが直接それを読んでいる。差し替えて回るより、
 * 読み直したほうが取りこぼしが無い（ローカルのWebViewなので一瞬で、
 * 表示中の内容はバックエンドから引き直される）。
 *
 * **切り替わったかを返す**。保存できなければ言語は変わらないので、
 * 呼び出し側が「その言語になっている」と表示してしまわないようにする。
 * 保存が効かない状態でメモリ上だけ切り替えても、読み込み直した先で
 * 元に戻るだけで、かえって分からなくなる。
 *
 * **`beforeReload` は、保存できたあと・読み込み直す前に待つ**（dev #27）。macOS の枠の言語の控えを
 * Rust へ送るのに使う——保存より先に送ると、保存に失敗したとき控えだけが進む（ゲート2）。
 * 読み込み直したあとでは届かないことがある。失敗しても切り替えは進める
 */
export async function setLocaleChoice(
  code: string | null,
  beforeReload?: () => Promise<unknown>,
): Promise<boolean> {
  if (code !== null && !hasDict(code)) return false;
  if (!writeStored(code)) return false;
  await beforeReload?.().catch(() => {});
  // **書いたあとで決め直す**。「OSに合わせる」を選んだ結果いまと同じ言語に
  // なることもあるので、指定そのものではなく**結果**を見て判断する
  if (pickLocale() !== locale) location.reload();
  return true;
}

/** 現在の辞書。`t.searchPlaceholder` のように使う */
export const t: Dict = DICTS[locale] ?? en;

/**
 * **AppKit の言語の辞書**。持っていない言語なら `null`。
 *
 * **macOS の確認ダイアログのキャンセルに使う。** 枠は AppKit のもので、AppKit が解決した言語で出る
 * （`src-tauri/Info.plist` の `CFBundleLocalizations`）。**AppKit が Esc を割り当てるのは、
 * 題が AppKit の言語の「キャンセル」か英語の `Cancel` のボタンだけ**——アプリだけドイツ語にした
 * 日本語の Mac で `Abbrechen` を渡すと、Esc で閉じない（2026-09-25 実機、#147 の2ゲート目）。
 *
 * **AppKit の言語は、起動の頭で控えの選択に合わせる**（`src-tauri/src/appkit_lang.rs`、dev #27）。だから
 * ふつうは画面の言語と同じだが、**言語を選び直した起動の中だけは前の言語のまま**（AppKit は1回しか
 * 解決しない）。Rust が解決の結果を置くので、それを見る。置かれていなければ（開発中のブラウザ・
 * 古い版）、OS の言語から推し量る（従来の動き）。
 */
export const osT: Dict | null = (() => {
  // **AppKit が実際に解決した言語を先に見る**（Rust が置く。dev #27）。起動の頭で選んだ言語を AppKit に
  // 置くようになったので、OS の言語から推し量ると食い違う——置いた起動では枠は選んだ言語で出る
  const appkit = (window as unknown as { __PICTKURA_APPKIT_LOCALE__?: unknown })
    .__PICTKURA_APPKIT_LOCALE__;
  if (typeof appkit === "string" && hasDict(appkit)) return DICTS[appkit];
  const code = matchLocale(preferredLocales, hasDict);
  return code ? DICTS[code] : null;
})();

/**
 * **書式の土台。辞書のコードに書き言葉が無いときは補う**（2026-09-01、ゲート1の指摘）。
 *
 * 辞書の `zh` は書き言葉を省いた綴りなので、`Intl.Locale("zh", { region: "TW" })` は
 * **`zh-TW`** になり、`Intl` はそれを**繁体字と解釈する**。実測:
 *
 * ```
 * zh-TW      → 週日   （繁体字）
 * zh-Hans-TW → 周日   （簡体字）
 * ```
 *
 * つまり**簡体字を選んでいる台湾・香港の人の画面で、曜日だけ繁体字**になっていた。
 * `pickLocale()` が `Hans` を尊重するようにしたのと同じ穴が、書式側に残っていた。
 */
const formatBase = locale === "zh" ? "zh-Hans" : locale;

/**
 * **書式に使うロケール。辞書のコード（`locale`）とは別物。**
 *
 * `locale` は**辞書を選ぶために地域を落とした**コード（`ja-JP` → `ja`。
 * スペイン語だけは `es-MX` → `es-419` と、地域の側へ寄る）。
 * これを `Intl` にも渡していたので、**辞書の都合の丸めが書式まで巻き込んでいた**
 * ——メキシコの人に本国スペインの桁区切り（`12.345,6`）と月曜始まりが出る。
 * イギリスの人も `en` に落ちて**日曜始まり（米国式）**になっていた。
 *
 * 分けたので、**言葉は一番近い辞書・数字と日付は自分の地域**になる。
 * これはWindows / macOS の流儀と同じ（表示言語と地域は別の設定）。
 * 日本語のPCで `Español` を選ぶと、言葉はスペイン語・日付は日本のままになる。
 * **辞書の選択に連動させないこと**——連動させると、言語を選び直した瞬間に
 * 日付の書き方まで変わって、地域の設定が無視される。
 *
 * `locale` へ落ちるのは、OSが何も渡してこなかったとき（開発中のブラウザなど）。
 * そのときは今までどおりの挙動になる。
 */
export const formatLocale: string = (() => {
  // **OSのタグをそのまま使ってはいけない。** `Intl` は言語副タグを見て
  // **月名・曜日名・数字の字形・暦**まで決める。タイ語のOSで辞書が英語に落ちた人に
  // `th-TH` を渡すと、英語の画面に `สิงหาคม 2569`（タイ文字＋仏暦）が出る。
  // アラビア語のOSなら `١٢٬٣٤٥`。**言葉は辞書、地域だけOS**が正しい組み合わせ。
  for (const tag of [osRegion, ...preferredLocales]) {
    if (!tag) continue;
    try {
      const region = new Intl.Locale(tag).region;
      if (!region) continue;
      // `Intl.Locale` は綴りが不正だと `RangeError` を投げる。ここで例外が飛ぶと
      // i18nを読む画面が全部真っ白になるので、投げた候補は飛ばして次を見る
      return new Intl.Locale(formatBase, { region }).toString();
    } catch {
      // 次の候補へ
    }
  }
  return formatBase;
})();

/**
 * 日付・時刻の書式はIntlに任せる（全ロケールが自動的に正しくなる）。書式器は使い回す（`cachedFormat`）——
 * ビューアの字幕は描くたびに呼ぶ。オプションは `toLocaleString` の既定と同じ（年月日と時分秒、数字）
 */
export const formatDateTime = (ms: number) => dateTimeFormat(new Date(ms));

/**
 * 書式器は1つ作って使い回す。`toLocaleDateString(locale, opts)` は呼ぶたびに書式器を作り、一覧の見出し 999 日を
 * 作り直すたびに 2 秒かかっていた（win2 の実測 2026-11-15: 帯を掴んで送るときの CPU の首位。3,000 件で 147ms と
 * 2.9ms）。出力は同じ（`toLocaleDateString` は内部で同じ書式器を作って `format` する）
 */
const cachedFormat = (opts: Intl.DateTimeFormatOptions) => {
  let f: Intl.DateTimeFormat | null = null;
  // 不正な日時は `toLocaleString` と同じく "Invalid Date" を返す（Intl は投げるので、壊れた値 1 つで画面が白くなる）
  return (d: Date) =>
    Number.isNaN(d.getTime()) ? "Invalid Date" : (f ??= new Intl.DateTimeFormat(formatLocale, opts)).format(d);
};
const dayFormat = cachedFormat({ year: "numeric", month: "long", day: "numeric" });
const dateTimeFormat = cachedFormat({
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});
const monthFormat = cachedFormat({ year: "numeric", month: "long" });
const monthOnlyFormat = cachedFormat({ month: "long" });

/**
 * **まだ撮影日を読んでいない新しい写真の日**（一覧の末尾の「読み込み中」の束）。Rust の `db::UNREAD_DAY_KEY` と同じ値。
 * 日付ではないので、日付として描く所（帯の年・月、カレンダー、パレットの日）には混ぜない
 */
export const UNREAD_DAY = -2;

/** day_key（YYYYMMDD整数）を、その言語の日付表記にする */
export const formatDayKey = (dayKey: number) => {
  if (dayKey === UNREAD_DAY) return t.dayUnread;
  const y = Math.floor(dayKey / 10000);
  const m = Math.floor(dayKey / 100) % 100;
  const d = dayKey % 100;
  return dayFormat(new Date(y, m - 1, d));
};

/** 「2026年8月」等の月見出し */
export const formatMonth = (year: number, month: number) => monthFormat(new Date(year, month - 1, 1));

/** 「8月」等、年の無い月 */
export const formatMonthOnly = (year: number, month: number) =>
  monthOnlyFormat(new Date(year, month - 1, 1));

/**
 * 週の始まり（`Date.getDay()` と同じ 0=日曜 … 6=土曜）。
 *
 * **まずOSで効いている値を見る**（`weekday.ts`。Rustが `os_first_weekday()` で読む）。
 * **タグからは分からない設定だから**である——Windowsで週の始まりを木曜にしても
 * ロケール名は `ja-JP` のままで、下の `Intl` は既定の日曜を答える
 * （2026-09-04 の実測。dev #18 残件(b)）。ここは書式の中で唯一、
 * 地域のタグで正しくならない値である。
 *
 * 以下は**それが取れなかったとき**の近似（Rustの居ない開発中のブラウザ、値を置く前の版、
 * 読めなかったOS）。**近似は既定値であって、利用者の設定ではない。**
 *
 * **辞書に持たない**——曜日名と同じく `Intl` から取る（辞書の冒頭の方針どおり）。
 * 日曜始まりは日本・北米などの習慣で、**ヨーロッパのほとんどとISO 8601は月曜始まり**。
 * ここを固定したままドイツ語だけ足すと、訳は正しいのに**カレンダーが外国のもの**に見える。
 *
 * `getWeekInfo()` が新しい綴りで、`weekInfo` が古い綴り。**両方見る**——
 * WebViewの実体はWindowsがWebView2、macOSがWKWebViewで、後者はOSの版に縛られる。
 *
 * **どちらも無い環境では、地域を見ていても週の始まりは直らない**（ゲート2の指摘）。
 * 下の最後の行は言語しか見ていないので、`en-GB` は `en` で始まるぶん日曜始まりに倒れる
 * ——Safari 17 より前の WKWebView がこれに当たる。**それでも表を手書きしない**：
 * どの地域が日曜始まりかはCLDRのデータで、辞書に持ち込むと**`Intl` に任せるという
 * この file の方針を崩す**うえ、手で写した時点で古びる。ここは
 * **いま出している挙動を変えない**側へ倒したまま置く（日本語と英語は日曜始まり）。
 * 直すなら `Intl` が使える環境かどうかではなく、**データをどこから持つか**の判断が先。
 */
export const firstWeekday: number = (() => {
  const fromOs = firstWeekdayFromOs(
    (window as unknown as { __PICTKURA_FIRST_WEEKDAY__?: unknown })
      .__PICTKURA_FIRST_WEEKDAY__,
  );
  if (fromOs !== null) return fromOs;
  try {
    const l = new Intl.Locale(formatLocale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    // ISO の 1=月曜 … 7=日曜。`% 7` で 0=日曜 … 6=土曜へ移す
    const firstDay = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
    if (typeof firstDay === "number") return firstDay % 7;
  } catch {
    // Intl.Locale が無い・ロケール名を受け付けない。下のフォールバックへ
  }
  // **繁体字は日曜始まり**（2026-09-01、ゲート2の指摘を実測して確かめた）。
  // `Intl` の `firstDay`: `zh-Hant-TW` = 7・`zh-HK` = 7（日曜）／**`zh-CN` = 1（月曜）**
  // ——ゲート2は「中国も日曜」と書いていたが、CLDRはそうなっていない。
  // **だから `zh` でひとまとめにしない。** 繁体字を足す前は、台湾の人は英語の辞書へ
  // 落ちて `en-TW` になり、ここで日曜が出ていた。書き言葉を足した拍子に
  // **月曜へ変わってしまう**のを止めるのがこの1語（この節が効くのは
  // `getWeekInfo` を持たない古いWKWebViewだけ）。
  // **残る食い違いは受け入れる**——簡体字の辞書のまま**香港・シンガポール・台湾**に
  // 居る人（`zh-Hans-HK` / `zh-SG` / `zh-Hans-TW`）は `Intl` なら日曜、ここでは月曜。
  // `en-GB` と同じ粗さで、**地域の表を持ち込まない**というこの節の方針のほうを優先する
  // （直すなら「どの地域が日曜か」をCLDRから写すことになり、写した時点で古びる）
  const tag = formatLocale.toLowerCase();
  // ヘブライ語も日曜（話されているのはほぼイスラエルで、週は日曜に始まる）。タイも日曜（CLDR）
  return tag.startsWith("ja") || tag.startsWith("en") || tag.startsWith("zh-hant") || tag.startsWith("he") || tag.startsWith("th")
    ? 0
    : 1;
})();

/**
 * 曜日の見出し7つ。**週の始まりから並べる**ので、先頭が日曜とは限らない。
 *
 * 基準日には**日曜だと分かっている実在の日付**（2024-01-07）を使い、
 * 書式化も `UTC` で固定する。ローカル時刻のままだと、負のオフセットの地域で
 * **1日ずれた曜日名が出る**。
 */
export const weekdayLabels: string[] = (() => {
  const fmt = new Intl.DateTimeFormat(formatLocale, {
    weekday: "short",
    timeZone: "UTC",
  });
  // 2024-01-07 は日曜。そこから firstWeekday ぶんずらして7日ぶん
  return Array.from({ length: 7 }, (_, i) =>
    fmt.format(new Date(Date.UTC(2024, 0, 7 + ((firstWeekday + i) % 7)))),
  );
})();

/**
 * 動画の長さ（ミリ秒）を `0:12` / `1:02:03` にする（第9部）。
 *
 * Intlの `DurationFormat` は「1時間2分3秒」のように綴るので一覧のバッジには
 * 長すぎる。時計表記はどの言語でも同じ形なので、辞書にも入れない。
 */
export const formatDuration = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  // 数字は書式ロケールの数字で（ar-SA ならアラビア・インド数字。寸法や件数と揃える。`plural.ts`）
  const mm = clockPart(m, h > 0);
  return `${h > 0 ? `${clockPart(h, false)}:` : ""}${mm}:${clockPart(s, true)}`;
};

/**
 * **辞書へ書式ロケールを渡す**（2026-09-02）。
 *
 * `plural.ts` の `num()` がこれを使って桁区切りを付ける。**注入なのは循環を避けるため**
 * ——`formatLocale` は `locale` の下流、`locale` は辞書の下流なので、
 * 辞書が `index.ts` を import することはできない。理由は `plural.ts` の冒頭に書いた。
 *
 * **`formatLocale` を決めた直後・辞書を使う前に呼ぶこと。** 辞書が評価される時点では
 * 関数を組み立てているだけなので、この行が後でも間に合う。
 */
setNumberLocale(formatLocale);

/**
 * 件数などの数値（桁区切りをロケールに合わせる）。
 *
 * **辞書の中からは `plural.ts` の `num()` を呼ぶ**（同じもの）。こちらは
 * 辞書を通さずに数字だけを出す画面（件数バッジなど）のための入口。
 */
export const formatNumber = num;
