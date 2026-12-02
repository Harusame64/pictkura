// **`window.confirm` は使えない**。TauriのWebViewでは何も出さずに true を返すので、
// 「確認したつもり」で消えてしまう。プラグインの confirm は本物のダイアログを出す
import {
  laterKey,
  mergeMissing,
  missingTotal,
  rootMark,
  ROOT_MARK_VIEW,
  type MissingRoot,
} from "./missingRoots";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save } from "@tauri-apps/plugin-dialog";
import Calendar from "./Calendar";
import { Icon, driveIconName, type IconName } from "./Icon";
import { navLabel } from "./navLabel";
import { BlankWaiters, GRID_SLOT_TIMEOUT_MS, GRID_TILE_READS, RecentThumbs } from "./gridThumbs";
import { GridThumb } from "./GridThumb";
import { TinyCanvas } from "./TinyCanvas";
import { rememberTiny, tinyPixels } from "./tinyPx";
import { changesLightLayout, decodeLightIndex, usableLightDays, withPicked, type LightIndex } from "./lightIndex";
import { useTileLoader } from "./useTileQueue";
import { ScrubRail } from "./ScrubRail";
import { anchoredScrollTop } from "./scrubRailMath";
import { applySuggestion, isBareKey, suggest, tokenAt, yearsOf, type Suggestion } from "./searchSuggest";
import { keepsWhileRefetching, pickStaleDays, type AskedFor } from "./staleDays";
import Palette, { type PaletteItem } from "./Palette";
import ContextMenu, { type MenuItem, type MenuPos } from "./ContextMenu";
import { FileInfoDialog, FileInfoRows, useChangedCount, useFileInfos } from "./FileInfoView";
import { PrintDialog } from "./PrintDialog";
import { printPhoto, type PrintFit } from "./printPhoto";
import { printSheet, printSides, type SheetItem, type SheetLayout } from "./printSheet";
import { pressable } from "./pressable";
import { openWithId } from "./automationIds";
import { rankOsApps, suitsFile } from "./openWithApps";
import { useWindowEvent } from "./useWindowEvent";
import { openShellMenu } from "./shellMenu";
import { isSilent, loadVideoVolume, saveVideoVolume } from "./videoVolume";
import {
  afterVideoEnded,
  isVideoOnlyFullscreen,
  nextScopeIndex,
  scopeStartIndex,
  type ViewerDir,
  wrapScopeIndex,
  wrapsOntoItself,
} from "./videoPlayOn";
import { effectiveRepeat, loadVideoRepeat, nextRepeat, saveVideoRepeat, type VideoRepeat } from "./videoRepeat";
import { SEEK_KEY_SECONDS, VOLUME_STEP, afterMuteToggle, afterVolumeKey, seekTarget } from "./videoControls";
import { VideoBar } from "./VideoBar";
import { IDLE_HIT_TARGETS, pointInAnyRect } from "./idleHit";
import { idleLine, withProgressLine, writeProgress, type ProgressLine } from "./progressLine";
import { quitAfterFileOp } from "./quitAfterFileOp";
import { CELL_SIZE_MAX, CELL_SIZE_MIN, CELL_SIZE_STEP, loadCellSize, saveCellSize } from "./cellSize";
import { loadPackDays, planDayRows, savePackDays, type DayFit } from "./packDays";
import { stripDockWidth, stripRadiusFor } from "./stripSeats";
import { formatSize, sizeBaseFor, splitPath } from "./fileInfo";
import SettingsDialog from "./Settings";
import ImportWizard from "./ImportWizard";
import {
  addLibraryRoot,
  checkUpdate,
  withKind,
  cloudOnlyMedia,
  copyDisplayImage,
  rotateMedia,
  rotationRestorable,
  extractSuggestedPath,
  deleteMedia,
  openDownloadPage,
  fullSrc,
  printSrc,
  saveDisplayImage,
  setPairView,
  videoSrc,
  videoStatus,
  originalStatus,
  getConfig,
  getExifInfo,
  getFilesSize,
  getFilesInfo,
  getIndexProgress,
  getDecoderStatus,
  getEmptyLibraryReason,
  countMediaUnder,
  startupScanFinished,
  getStats,
  listCameras,
  listDay,
  listDays,
  lightIndex,
  openDecoderHelp,
  listDrives,
  scanRootsOnDrives,
  listMemories,
  modKey,
  modKeyLabel,
  openDefault,
  takePendingImport,
  openWith,
  openOutside,
  takePendingOpen,
  appDisplayNames,
  appKeys,
  isMac,
  isWindows,
  setViewerFullscreen,
  viewerFullscreen,
  titleBarDoubleClick,
  osAppsFor,
  openWithOs,
  type OsApp,
  removeLibraryRoot,
  revealInFolder,
  setFavorite,
  setFavorites,
  setPicked,
  setPickeds,
  exportMedia,
  listMediaIds,
  listMediaIdsBetween,
  scopeMedia,
  visibleMediaIds,
  setVisiblePriority,
  demoteThumbnails,
  syncNow,
  thumbSrc,
  timelineSummary,
  type Camera,
  type DaySummary,
  type DriveInfo,
  type ExifInfo,
  type AppConfig,
  TRANSITION_DEFAULTS,
  type DeleteProgress,
  type ExportProgress,
  type UpdateCheck,
  type ExternalApp,
  type ImportStats,
  type IndexProgress,
  type LibraryStats,
  type MediaFilter,
  type MediaKind,
  type MediaItem,
  type Memory,
  type ScopeItem,
  type EmptyLibraryReason,
  temporaryLibraryRoots,
  burstGapOf,
  googleChosenSummary,
  googleSendChosen,
  googleAddPickedFrames,
  googleRemoveChosen,
  type ChosenForGoogle,
  googleLocation,
  googleFolders,
} from "./api";
import { OutgoingFolderActions } from "./OutgoingFolderActions";
import { BackgroundWork } from "./BackgroundWork";
import { useConfirmedPlatform, usePlatform } from "./usePlatform";
import { answerKey } from "./useWindowEvent";
import type { GooglePlaced, VideoStatus } from "./api";
import {
  closeOverStacks,
  countPhotos,
  filesOf,
  selectRangeOverTiles,
  selectionTilesOf,
  dropVanished,
  vanishedOf,
  stackMembersIndex,
  pairAwareScope,
  spreadStacks,
  stacksOfDay,
  unpairedBySpread,
  viewerWalk,
  type PairView,
  type Stack,
} from "./stacks";
import {
  originalTrouble,
  TROUBLE_TEXT,
  type OriginalTrouble,
} from "./originalTrouble";
import {
  formatDateTime,
  formatDayKey,
  UNREAD_DAY,
  formatDuration,
  formatLocale,
  formatNumber,
  t,
} from "./i18n";
import { errText } from "./i18n/err.ts";
import { year } from "./i18n/plural.ts";
// パレットの操作は英語の名前でも当たる（IME で変換する言語で、英語のまま打てるように）
import { en } from "./i18n/en.ts";
import { filterConditions, joinConditions } from "./filterEmpty";
import { asciiDateTokens, hasRtlText, inlineSign, isolateEach, isRtl, stepOfArrow } from "./direction";
import { digitOf, letterOf, modDigitOf } from "./keyLetter";
import { chooseBadges, PAIR_ICON_WIDTH } from "./stackBadges";
import { ViewerZoom, ZOOM_MS, zoomAllowed, type Zoom } from "./ViewerZoom";
import {
  boxOf,
  containBox,
  fitScaleFor,
  viewerPad,
  viewerBox,
  type Box,
} from "./viewerZoomBox";
import { confirmAction as confirmActionIn, confirmIfTemporary } from "./confirm";

const GAP = 4;
const HEADER_HEIGHT = 40;
/** 並べた日（`pack` の行）どうしの間。同じ日の写真の間（`GAP`）より広くして、日の切れ目を見せる */
const PACK_DAY_GAP = 28;
/**
 * グリッドの左右の余白の和（`.grid-scroll` の CSS と一致させる）: 行の始まりの側 8px（`--sp-2`）＋
 * 行の終わりの側の帯の幅 48px（`--scrub-rail-width`。写真は帯の手前まで）。帯を入れたとき 16 のままで、
 * 行の最後の写真が帯の下へ 40px 潜った（/code-review）
 */
const GRID_PADDING = 8 + 48;
/** 日キャッシュの上限（超えたら可視範囲外の古い日から間引く） */
const DAY_CACHE_MAX = 150;
const DAY_CACHE_TRIM_TO = 120;
/** 左ペインに常時見せるカメラの台数（多い人は畳んでおく） */
const CAMERAS_COLLAPSED = 3;

/**
 * 原寸の先読みが抱えてよい総画素（バイト）。
 *
 * 隠し `<img>` が保持するデコード済み画素には**総量の崖**がある。上限は枚数
 * ではなく総画素で、**崖は全か無か**——1枚でも超えると先読み機構がまるごと
 * 無効になる。だからぎりぎりを狙わず下で止める。
 *
 * **崖の位置は機械と版で動く。だからこの値は実測の最小値より下に置く**:
 *
 * | 測った日・どこで | 生存 | 全滅 |
 * |---|---|---|
 * | 2026-08-17 Chrome/Windows（CDP経由） | 641MiB | 687MiB |
 * | 2026-08-30 Chrome/macOS（M1 Pro・16GB） | 1328MiB | 1373MiB |
 * | 2026-08-30 Chrome・WebView2/Windows（Ryzen 7 5700X・32GB） | 1282MiB | 1373MiB |
 *
 * 8/17の約660MiBは**同じWindowsの機械でも再現しなかった**（2026-08-30は
 * 2エンジンとも1282MiB生存）。CDP経由だったこと・Chromeの版が違うこと・
 * 機械の空きメモリのどれが効いたのかは追っていない。**下限として8/17の値を
 * 信じ、400MiBのまま据え置く**——上げれば刺さる機械が出うるので、動かすなら
 * 手持ちの機械1台ではなく複数の実測が要る。
 *
 * 道具と生データ: `dev/cliff-tools/`（`results-2026-08-30-windows/`）
 */
const PRELOAD_BUDGET_BYTES = 400 * 1024 * 1024;
/** DBに寸法が無い行（メタデータ未抽出）の見積り。多めに数える側へ倒す */
const PRELOAD_UNKNOWN_PIXELS = 24_000_000;
/** 前後それぞれ何枚まで候補にするか（たいていは上の予算が先に効く） */
const PRELOAD_MAX_ITEMS = 8;
/**
 * 裏で走らせてよい詰め直し（HEIC/RAW/TIFF）の枚数。
 * HEICは実測1枚0.6〜1秒（`bench --display-dir`）で、OSのWICデコードが
 * 1スレッドを持っていく。何枚も撒くと**表示中の1枚が飢える**ので、隣の1枚だけにする。
 * （RAWは横位置なら18msだが、縦位置は詰め直しに落ちるので同じ扱いにしてある）
 */
const PRELOAD_MAX_TRANSCODES = 1;
/**
 * 先読み済みの画素を触り直す間隔（0.2 ③）。
 *
 * デコード済み画素には**総量の崖とは別に時間の崖**がある。24MP×8枚（732MiB）を
 * 放置すると、**60秒で8枚とも消えた**——予算の半分以下（24MP×2枚・183MiB）でも
 * 同じで、総量とは無関係。時計は「作ってから」ではなく**「最後に使ってから」**で、
 * `decode()` し直すと戻る。
 *
 * 間隔をこの値にした理由（2026-08-30・WebView2/Windowsの実測。120秒放置）:
 *
 * | 触り直し | 生存 |
 * |---|---|
 * | 15秒ごと | 8/8 |
 * | 30秒ごと | 8/8 |
 * | 45秒ごと | **7/8**（欠けるのは**いちばん古い1枚**） |
 * | 触らない | 0/8 |
 *
 * 30秒でも保ったが、**45秒で欠け始める**ので余裕を取って15秒にする。値段は
 * ほぼ無い——既にデコード済みの絵への `decode()` は実測0.05〜0.1msで返る。
 */
const PRELOAD_TOUCH_MS = 15_000;
/** 一度にクラウド判定を聞ける件数（Rust側 `cloud_only_media` の上限と一致） */
const CLOUD_ASK_MAX = 64;
/**
 * 「ローカルにある」という答えの寿命。
 *
 * OneDriveの「空き容量を増やす」は、**中身を退避しても更新日時も大きさも
 * 変えない**。監視は更新日時と大きさの変化でしか `library-updated` を出さない
 * ので、ビューアを開いたままだと古い答えを信じ続け、先読みが
 * プレースホルダを触ってダウンロードを起こしうる。だから聞き直す
 */
const CLOUD_ANSWER_TTL_MS = 20_000;
/**
 * 帯のクラウド判定を、**進みの無いまま聞き直してよい回数**。
 *
 * 聞き直しは「ローカルにある」が残っているあいだ回るが、**絵の出ない写真は
 * いつまでも残る**。`thumbs.rs` は `MAX_FAILURES` で諦め、そのとき
 * `thumb_state` は 0 のまま——**壊れた1枚が帯に居ると、セッション中ずっと
 * 20秒ごとに属性読みが走る**（ゲート2の指摘）。日付が動いた行も同じ形になる
 * （`media-updated` の patch は `day_key` が一致する行にしか当たらない）。
 *
 * **進みがあれば `bandPendingKey` が変わり、この effect は作り直される**。
 * つまり**作り直されないまま N 回**は「もう何も来ない」と同義でよい。
 * 半分の間隔で回すので、30回でおよそ5分。帯はキューの先頭に積まれ、
 * 実測では36秒で埋まっている（`plan.md` 2026-09-03）ので、十分に長い
 */
const BAND_CLOUD_MAX_ROUNDS = 30;
/**
 * 仕掛かり中の詰め直しの画素を手放したとき、印を降ろすまでの待ち。
 * 変換の終わりが観測できなくなるので、時間で見切る（詰め直しは1枚0.6〜1秒。
 * mozjpeg化の前は最大1.1秒だったので、この4秒には余裕がある）
 */
const PENDING_WATCHDOG_MS = 4000;
/** 詰め直しの出力は長辺がここへ丸められる（`thumbs::display_jpeg` と一致） */
const DISPLAY_MAX_EDGE = 4096;
/**
 * 「連打で送っている最中」と見なす間隔。
 *
 * この速さで次の絵へ行っているあいだは、**詰め直しの要る形式の原寸を
 * すぐには取りに行かない**（0.2 ②の測り直し）。HEICは1枚0.6〜1秒かかり、
 * Rust側は要求のたびに**並列で**詰め直すので、通り過ぎた絵のぶんまで投げると
 * 止まった1枚がその競争に巻き込まれる。
 *
 * ゆっくり見ているとき（前の送りからこの時間より後）は今までどおり
 * すぐ取りに行く——1枚ずつ見る人に待ちを足さないため。
 *
 * **門が開くのは `settledId` と同じ250msの時計**なので、実効的に守れるのは
 * 250ms未満の連打だけ。250〜400msの間隔では「250ms遅れて要求が出る」形になる
 * （その速さなら見ている側なので、出してよい）。時計を2つ持たないための割り切り
 */
const FAST_FLIP_MS = 400;
/** 読めなかった日を取り直すまで（ms） */
const DAY_RETRY_MS = 2000;
/**
 * 軽い索引を読み直すまでの待ち（`scheduleLightReload`）と、続けて読む間隔の下限。取り込み・撮影日の読み込みの間は
 * 骨組みが2秒ごとに読み直され、差分も写真ごとに届くので、そのたびに全件を読まない——ずれた日は読み直すまで
 * 仮の行で並ぶだけ（/code-review）
 */
const LIGHT_RELOAD_MS = 5000;
const LIGHT_RELOAD_GAP_MS = 30_000;
/**
 * 一覧のサムネイルを浮かべる（2026-09-27 の利用者の要望「スクロール中動作をどうにかごまかせると良い」）。
 *
 * 勢いよくスクロールすると、絵の届く前のタイルが灰色の四角で並んで見えた（win の実測: 30,000px 飛ぶと 127〜191ms）。
 * **タイルは隠さない**——地に近い色（`--cell-pending`）の四角として置いておき、`<img>` だけを届くまで透明にする。
 * 届いたら浮かべる。サムネイルが無いタイル（透明な1x1）は、そこで今までどおりの灰色になる。
 *
 * タイルごと隠す形は捨てた（ゲート2）: 画質の差し替え（1→2）で出ていた絵が消える、1x1 は `no-store` なので
 * 組み直しのたびに消えて出直す、止まった要求が穴になる、押せる透明なタイルが残る。
 *
 * 印は React の外の `data-shown`。`src` だけが替わる（画質の差し替え）ときは同じ要素のまま印が残るので、
 * ブラウザが新しい絵を描けるまで前の絵を出し続ける（今までと同じ）
 */
function revealThumb(e: { currentTarget: HTMLImageElement }) {
  e.currentTarget.setAttribute("data-shown", "");
}
/**
 * 送りの動きの長さ（ミリ秒）。手の送りは短く——判定のあとの自動送りで連写を
 * 見ていくときに、動きが待ち時間にならないように。スライドショーは眺める速さで
 */
const TRANSITION_MS = {
  hand: { slide: 250, fade: 200 },
  slideshow: { slide: 500, fade: 600 },
} as const;
/**
 * 送ったと名乗ってから、次の絵が決まるまで待つ上限。まだ読めていない日へ送ったときは、
 * 日を取り寄せる間だけ遅れて決まる。これを過ぎたら動かさずに差し替える
 * ——長く待たされた後で流れ込むと、押した操作との結び付きが切れて見える
 */
const NAV_INTENT_MS = 1500;
/**
 * 送った先の絵が出せるようになるまで、動きを止めて待つ上限。先読みの効いた絵は
 * 数msで出るので待たない。冷えた JPEG（下敷きを敷かない形式）はここで待つ
 */
const TRANSITION_WAIT_MS = 400;
/**
 * ビューア下部のフィルムストリップに出す**片側の枚数**（0.2 ②）。
 *
 * 出しているのは一覧と同じWebPサムネイル（長辺512px）なので、
 * 15枚でもデコード済み画素は約11MB——原寸の先読み予算
 * （[`PRELOAD_BUDGET_BYTES`]）に対して桁が2つ小さい。
 * 送るたびに端の1枚が増えるだけで、残りは要素ごと使い回される
 */
// 前後 7 枚まで（15 席・約 900px）。10 枚（21 席）だと、1280 の窓で台が写真より左右にはみ出して黒い地まで伸び、
// 写真の端と台の端がずれて見えた（win2）。窓が狭ければ `stripSeats.ts` がさらに減らす
const STRIP_RADIUS = 7;

/**
 * その配信URLが、このidの絵か。
 *
 * **前方一致で見ない**——`full/1` は `full/12` にも当たるので、送った直後に
 * 遅れて届いた前の絵の完了を、新しい絵のものと取り違える。
 *
 * **`pathname` をそのまま比べてはいけない**。`convertFileSrc` は経路を
 * `encodeURIComponent` で包むので、`full/8132` は
 * `http://media.localhost/full%2F8132` として届く。素の `pathname` は
 * `/full%2F8132` で、`/full/8132` とは**永遠に一致しない**
 * （Rust側の `parse_media_url` も `percent_decode` してから見ている）。
 */
function isSrcOf(
  src: string,
  id: number,
  kind: "full" | "thumb" = "full",
): boolean {
  try {
    return decodeURIComponent(new URL(src).pathname) === `/${kind}/${id}`;
  } catch {
    // 壊れたパーセント記法は decodeURIComponent が投げる。ここも false 側へ
    return false;
  }
}

/** 拡張子がTIFFか（配信時に長辺を丸められる唯一の形式） */
const isTiffName = (name: string) => /\.tiff?$/i.test(name);

/**
 * **配信される絵の寸法**（原本の寸法とは限らない）。
 *
 * 原本と違うのは2通りある:
 *
 * - **RAW**は配るのが埋め込みプレビューで、原本より小さいことが多い
 *   （HDR PQのCR3は 6000x4000 に対して 1620x1080）。寸法はRust側が
 *   `preview_width`/`preview_height` に入れてくれる。ただし**見当**で、
 *   原寸プレビューを後ろに置く形式では届く絵のほうが大きい（下の `decodedBytes`）
 * - **TIFF**は長辺 [`DISPLAY_MAX_EDGE`] へ丸められる（`thumbs::display_jpeg`）。
 *   こちらは丸め方が決まっているのでここで計算する
 *
 * 下敷きの枠に原本の寸法を名乗らせると、**上限より大きな画面**では
 * 下敷きだけが大きく描かれ、差し替えで絵が縮む。
 */
function servedSize(item: MediaItem): [number, number] {
  const w = item.preview_width ?? item.width;
  const h = item.preview_height ?? item.height;
  const long = Math.max(w, h);
  if (!isTiffName(item.file_name) || long <= DISPLAY_MAX_EDGE) {
    return [w, h];
  }
  const k = DISPLAY_MAX_EDGE / long;
  return [Math.round(w * k), Math.round(h * k)];
}

/**
 * 先読みで抱えるデコード済み画素のバイト数（幅×高さ×4）。
 *
 * **デコード済み画素はOSのメモリ計に現れない**（10枚≒916MiB保持しても
 * WorkingSetは+19.5MB。discardable/GPUプロセス側にある）ので、崖を避けるには
 * 自前で数えるしかない。寸法はDBの値を使い、**ファイルには触らない**。
 */
function decodedBytes(it: MediaItem, measured?: [number, number]): number {
  // **一度でも実物が届いた絵は、その実寸で数える**。DBの寸法は当てにならない
  // ことがある——一覧が掴むのは「そのとき見つかった一番大きいプレビュー」で、
  // ファイル後方に原寸を置く形式（Ricoh GR IIIのDNG）では720x480が
  // 記録される一方、ビューアへ配信されるのは6000x4000＝95MiB。DBの値だけで
  // 数えると1.4MiBと見積もり、崖（実測660MiB）へ近づく（ゲート2のP3）
  if (measured && measured[0] > 0 && measured[1] > 0) {
    return measured[0] * measured[1] * 4;
  }
  // **数えるのは配信される絵**。RAWは原本（6000x4000）ではなく埋め込み
  // プレビュー（1620x1080）が届くので、原本で数えると予算を14倍に見積もって
  // 先読みの枚数が減る
  let w = it.preview_width ?? it.width;
  let h = it.preview_height ?? it.height;
  if (w <= 0 || h <= 0) return PRELOAD_UNKNOWN_PIXELS * 4;
  // 詰め直しの要る形式は**配信後の寸法**で数える。TIFFは `display_jpeg` が
  // 長辺4096へ丸めるので、24MPでも実画素は4096×2731＝44.7MiBしかない。
  // HEICは原寸で詰め直されるのでDBの寸法のまま
  const long = Math.max(w, h);
  if (isTiffName(it.file_name) && long > DISPLAY_MAX_EDGE) {
    const s = DISPLAY_MAX_EDGE / long;
    w = Math.round(w * s);
    h = Math.round(h * s);
  }
  return w * h * 4;
}

/**
 * justifiedレイアウト済みのセル（表示px確定済み）。
 * `item` は一覧に出る1枚（重ねの表紙）、`files` は重ねのファイルぜんぶ（dev #32。
 * 重なっていなければ `[item]`）。**★・⚑・削除・選択は `files` に効く**
 */
type Cell = {
  /**
   * 軽い索引から並べたタイル（pictkura-dev #76）。中身がまだ来ていない日のもので、地の色と絵だけを出す——印・選択・
   * 押す口は、その日の中身（`listDays`）が届いて本番のタイルに替わってから
   */
  light?: boolean;
  item: MediaItem;
  files: MediaItem[];
  /**
   * 一覧の右クリックで ★・⚑ が効くファイル。**連写では表紙のコマだけ**（他のコマはビューアで。
   * 2026-09-25 の利用者の選択——連写は別々の写真から1枚を選ぶためのもの）。それ以外は `files`
   */
  markFiles: MediaItem[];
  /** 連写のコマ数（連写でなければ 1） */
  frames: number;
  /** RAW+JPEG のコマを含むか（`RAW+JPEG` の印） */
  rawPair: boolean;
  /** 連写の最初のコマから最後のコマまで（ミリ秒。連写でなければ 0） */
  spanMs: number;
  /** 広げる・たたむときのファイル（広げる前の重ねのファイルぜんぶ。dev #51） */
  groupIds: number[];
  /**
   * 広げた重ねの1枚なら、何枚目か。`join` は同じ行の右隣も同じ重ねか（下線を隙間までつなぐ。行の端では切る）
   */
  spread?: { index: number; join: boolean };
  w: number;
  h: number;
};

/**
 * 仮想スクロール用の行モデル。
 * スパースタイムライン: 全日付の骨組み（header）は常にあり、
 * 未取得の日は枚数から高さを見積もった placeholder 1行で表す。
 */
type Row =
  | { kind: "header"; dayKey: number; label: string; count: number }
  | { kind: "cells"; dayKey: number; cells: Cell[]; height: number; light?: boolean }
  | { kind: "placeholder"; dayKey: number; height: number }
  /**
   * 写真の少ない日（その日の写真が1行に収まる日）を、同じ月の中で横に並べた行。日ごとに見出しを上に置く
   * （デザインレビュー: 1枚の日が縦に積まれ、右が大きく空いていた）。`dayKey` は先頭の日
   */
  | { kind: "pack"; dayKey: number; segs: PackSeg[]; height: number };
type PackSeg = { dayKey: number; label: string; count: number; cells: Cell[]; width: number; light?: boolean };

/** ビューアの位置。日をまたぐ移動先が未取得でも指せるよう "first"/"last" を許す */
type ViewerPos = { dayKey: number; id: number | "first" | "last" };
/** ライブラリの外の写真の番兵の日（Rust の `OUTSIDE_DAY_KEY` と同じ） */
const OUTSIDE_DAY = -1;

/**
 * ビューアの情報パネル（I）の幅。パネルは行の終わりの側（左→右なら右、右→左なら左）に開く。開いている間は、
 * 写真・「次へ」・フィルムストリップ・字幕と、絵の中央に出すもの（判定の印・読み込み中・原本が無い帯）を、
 * パネルの手前まで寄せて横に並べる（pictkura-dev #48。パネルが「次へ」と写真の端を覆っていた）。
 * CSS はこの値を `--exif-panel-width` / `--info-reserve` で受ける——倍率の計算と1か所で揃える
 */
const EXIF_PANEL_WIDTH = 260;
/** パネルと窓の端の間（CSS の `inset-inline-end: var(--sp-4)`）。空ける幅はパネルの内側の縁まで——「次へ」はその内側に `--sp-4` で付く */
const EXIF_PANEL_INSET = 16;
/** 一覧に問い合わせた絞り込み（棚・種類・検索語）。`summaryFor` を見よ */
type Asked = { filter: MediaFilter; kind: MediaKind; query: string };

/**
 * ビューアで**何かが起きた**ときに一瞬出す合図の種類。
 *
 * 元は判定（★⚑✕）だけだったが、抽出（Issue #13）のコピーもここに乗せた
 * ——絵の上で一度だけ膨らんで消える形が、ビューアで「効いた」を伝える
 * 唯一の場所である。**見た目を増やさない**ためにも入口は1つに保つ。
 */
type ViewerFlashKind =
  | "fav"
  | "unfav"
  | "pick"
  | "unflag"
  | "reject"
  | "copied"
  | "saved"
  | "extractFailed"
  | "extractSameFile";

/** その合図の見た目と文言（**1つにつき1行**。増えたらここへ足す） */
const VIEWER_FLASH: Record<ViewerFlashKind, { icon: IconName; filled?: boolean; word: () => string }> =
  {
    // 印は道具の帯と同じ線のアイコン。付けた＝塗り、外した＝線だけ
    fav: { icon: "star", filled: true, word: () => t.judgeFav },
    unfav: { icon: "star", word: () => t.judgeUnfav },
    pick: { icon: "flag", filled: true, word: () => t.judgePick },
    unflag: { icon: "flag", word: () => t.judgeUnflag },
    reject: { icon: "close", word: () => t.viewerRejected },
    copied: { icon: "copy", word: () => t.extractCopied },
    saved: { icon: "save", word: () => t.extractSaved },
    extractFailed: { icon: "warning", word: () => t.extractFailed },
    extractSameFile: { icon: "warning", word: () => t.extractSameFile },
  };

/**
 * 「保存先が原本そのものだった」の合言葉（`src-tauri/src/lib.rs` の
 * `EXTRACT_DEST_IS_SOURCE`）。**文言はこちらで選ぶ**ので、Rustは理由だけ返す。
 * **両方を同時に直すこと**——片方だけ変えると、静かに一般の失敗に落ちる
 */
const EXTRACT_DEST_IS_SOURCE = "extract:dest-is-source";

/**
 * 画面左に並べる種類（[`MediaKind`] の "all" 以外）。**この順で出す**
 * ——枚数の多い順。RAW を撮る人は動画も撮るが、逆は少ない
 */
const KINDS = ["photo", "raw", "video"] as const satisfies readonly MediaKind[];

/** 種類の名前（辞書は読み込み時に決まるので、[`VIEWER_FLASH`] と同じく遅らせて引く） */
const KIND_LABEL: Record<(typeof KINDS)[number], () => string> = {
  photo: () => t.kindPhoto,
  raw: () => t.kindRaw,
  video: () => t.kindVideo,
};

/**
 * 右クリックの「<名前>で開く」の名前。OS の表示名を使い、引けなければ覚えたファイル名。
 * 表示名が重なる（gimp-2.10 と gimp-3.0 がどちらも「GNU Image Manipulation Program」）ときは、
 * 見分けられるようファイル名を括弧で添える（/code-review）
 */
function editorLabel(app: ExternalApp, all: readonly ExternalApp[], names: Record<string, string>): string {
  const shown = (a: ExternalApp) => names[a.path] ?? a.name;
  const label = shown(app);
  const same = all.filter((a) => shown(a) === label).length > 1;
  return same && label !== app.name ? `${label} (${app.name})` : label;
}

/**
 * 重ねの印（`.cell-chip`）の文字の幅を測る（[`chooseBadges`] に渡す）。字体は `body` の
 * 実際の値（言語で替わる `--font-ui`）、大きさと字間は `.cell-chip` と同じ（11px・600・0.02em）。
 * 測った値は覚えておく——描画のたびにタイルの数だけ呼ばれる
 */
const chipWidthCache = new Map<string, number>();
/**
 * 字の幅を測る canvas（札と日付の見出しで共用）。**字体の指定が効いたかを確かめる**——受け付けられないと、canvas は
 * 黙って既定（`10px sans-serif`）のままで、幅を小さく測り、入らない形を選ぶ（#167 のゲート2）。
 * 効かなければ総称の `sans-serif` で試し、それも駄目なら測らない（`null`）。体の字体は一度だけ読む
 */
let measureCtx: CanvasRenderingContext2D | null | undefined;
let bodyFamily: string | undefined;
function measureText(weight: number, px: number, text: string): number | null {
  if (measureCtx === undefined) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return null;
  bodyFamily ??= getComputedStyle(document.body).fontFamily;
  for (const family of [bodyFamily, "sans-serif"]) {
    measureCtx.font = `${weight} ${px}px ${family}`;
    if (new RegExp(`\\b${px}px\\b`).test(measureCtx.font) && (weight < 600 || /\b(600|700|bold)\b/.test(measureCtx.font))) {
      return measureCtx.measureText(text).width;
    }
  }
  return null;
}
function measureChipText(text: string): number {
  const hit = chipWidthCache.get(text);
  if (hit !== undefined) return hit;
  const measured = measureText(600, 11, text);
  // 測れないときは大きめに見積もる——入らない側に倒せば、短い形になるだけ。
  // 1文字 12px は、11px の漢字（`連写`）や `▤` の全角幅より広い（#167 のゲート2: 8px では漢字で足りない）
  const w =
    measured !== null
      ? Math.ceil(measured + 0.22 * [...text].length) + 1
      : 12 * [...text].length;
  chipWidthCache.set(text, w);
  return w;
}

/**
 * 日付の見出し（`.date-header`: 日付は太字の `--fs-title-section`、枚数は `--fs-sm`、間は `--sp-2`）の幅。
 * 少ない日を並べる行（`pack`）で、写真より見出しが長い日（縦位置の1枚など）の幅を見出しに合わせる。
 * 測れないときは大きめに見積もる（広く取れば並ぶ日が減るだけで、見出しが隣の日に重ならない）。
 * 字の大きさと間は一度だけ読む（行を組むたびに日の数だけ呼ばれる。/code-review）
 */
const dayHeaderWidthCache = new Map<string, number>();
let dayHeaderTokens: { title: number; small: number; gap: number } | undefined;
function measureDayHeader(label: string, count: string): number {
  const key = label + "\u0000" + count;
  const hit = dayHeaderWidthCache.get(key);
  if (hit !== undefined) return hit;
  if (!dayHeaderTokens) {
    const root = getComputedStyle(document.documentElement);
    const px = (name: string, fallback: number) => parseFloat(root.getPropertyValue(name)) || fallback;
    dayHeaderTokens = { title: px("--fs-title-section", 16), small: px("--fs-sm", 12), gap: px("--sp-2", 8) };
  }
  const { title, small, gap } = dayHeaderTokens;
  const a = measureText(700, title, label);
  const b = measureText(400, small, count);
  const w =
    a !== null && b !== null
      ? Math.ceil(a + gap + b) + 8
      : (title + 2) * [...label].length + gap + small * [...count].length;
  dayHeaderWidthCache.set(key, w);
  return w;
}

/**
 * 絵をクリップボードへ載せられるか（抽出 Issue #13・右クリック ADR B-1 の**共通の判定**。2か所に写すと片方が
 * 遅れた——#207 のゲート2）。
 *
 * - 動画は取り出す「1枚の絵」が無い
 * - SVG は画素に起こすラスタライザを積んでいない（`crates/pictkura-core/src/svg.rs`）ので、貼れる絵を作れない
 * - ビューアが絵を出せなかった1枚（`fullFailedId`）は、押しても何も起きないボタンより無い方がよい
 */
function canCopyToClipboard(item: MediaItem, fullFailedId: number | null): boolean {
  return !item.is_video && !/\.svg$/i.test(item.file_name) && item.id !== fullFailedId;
}

/**
 * 一覧で選んで送るとき、確認なしで置いてよい枚数の上限（`dev/plan.google-photos-from-library.md` §4。
 * 2026-10-06 利用者決定）。すべて選択・範囲選択・新しいフォルダを作るときは枚数に関係なく確かめる
 */
const SEND_WITHOUT_ASKING = 100;

/**
 * 取り込みの1行に足す、送り出し（Google フォト用のフォルダ）へ置いた枚数。切っていれば空。
 * **置けなかったことはここに書かない**（[`googleFailure`]。状態の1行は 32ch で切れる・ゲート2）。
 * 保留（あとで置き直す分・クラウドのみ）は出さない——次の取り込みか起動で置き直すので、
 * 利用者にできることが無い（2026-10-06 利用者）。済み（同じ実体が在った）も出さない
 */
function googleSummary(g: GooglePlaced | null): string {
  return g && !g.error && g.placed > 0 ? t.importGoogle(g.placed) : "";
}

/**
 * 送り出しへ置けなかったこと・新しくフォルダを作ったこと。失敗の一本道（`fail`）へ流す文。無ければ `null`。
 * 新しいフォルダは Google フォトへ登録しないと上がらないので、取り込みのたびに見落とさない所へ出す
 * （取り込み先を別のドライブへ変えたあとの最初の取り込みで作る。黙って作らない）
 */
function googleFailure(g: GooglePlaced | null): string | null {
  if (!g) return null;
  const notes: string[] = [];
  if (g.error) notes.push(t.importGoogleError(errText(g.error)));
  else if (g.failed > 0) notes.push(t.importGoogleFailed(g.failed));
  for (const f of g.new_folders) notes.push(t.googleFolderCreated(f));
  return notes.length > 0 ? notes.join(" ") : null;
}

/**
 * ★・⚑ と種類の絞り込みで、その項目が一覧に並ぶか（差分の当て方とビューアの追いかけが同じ規則で見る）。
 * 種類は拡張子で決まる（`MediaKind::from_path`）ので、項目の `is_raw`・`is_video` から判定できる
 */
function shownUnder(filter: MediaFilter, kind: MediaKind, p: MediaItem): boolean {
  const marked = filter === "fav" ? p.favorite : filter === "picked" ? p.picked : true;
  const kindOk =
    kind === "all"
      ? true
      : kind === "video"
        ? p.is_video
        : kind === "raw"
          ? p.is_raw
          : !p.is_video && !p.is_raw;
  return marked && kindOk;
}

/** アスペクト比（幅/高さ）。未抽出は4:3、極端なパノラマ等はレイアウト崩壊しない範囲に制限 */
function aspectOf(item: MediaItem): number {
  if (item.width > 0 && item.height > 0) {
    return Math.min(5, Math.max(0.33, item.width / item.height));
  }
  return 4 / 3;
}

/** 「今後表示しない」を覚えておく先（案内は毎回出すと邪魔になる） */
const DECODER_NOTICE_KEY = "pictkura.decoderNotice";

/**
 * **字を打てない `<input>` の型**（2026-09-08）。
 *
 * キーの受け口は「入力中なら1文字ショートカットを止める」を `tagName` で見ていたが、
 * **チェックボックスも `INPUT`** である。**押しても字は入らない**ので、
 * ここを「入力中」に数えると、**その焦点のあいだショートカットが全部死ぬ**。
 */
const NON_TEXT_INPUT_TYPES = new Set([
  "checkbox",
  "radio",
  "button",
  "submit",
  "reset",
  "file",
  "range",
  "color",
  "image",
]);

/** ライブラリのフォルダの表示名（末尾の区切りを落とした最後の要素）。サイドバーと知らせで同じ名前を使う */
const rootName = (r: string) =>
  r.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || r;

/** 手入力のパスを整える（前後の空白と、「パスのコピー」の前後の引用符を外す。dev #34） */
function folderPathOf(input: string): string {
  return input.trim().replace(/^"(.*)"$/, "$1").trim();
}

export default function App({ openAtStart = null }: { openAtStart?: string[] | null } = {}) {
  /**
   * ビューアだけの窓（「プログラムから開く」で写真を渡されて起動した。2026-11-15 利用者の決定）。一覧・左の欄・
   * 上の帯は出さず、ビューアを閉じたら窓ごと閉じる。「一覧で見る」でふつうの窓に戻る
   */
  const [viewerOnly, setViewerOnly] = useState(openAtStart !== null);
  /** タイムラインの骨組み（日付→枚数、新しい日付順）。全件レコードは持たない */
  const [summary, setSummary] = useState<DaySummary[]>([]);
  /**
   * いまの `summary` が、いまの絞り込みに対する**確定した答え**か。
   *
   * `reloadAll` の入口で偽に戻す。**0件の検索を消した直後**のように、
   * 絞り込みだけ先に変わって `summary` が古いままの瞬間があり、そこで
   * 「まだ写真がありません」と出すと**数千枚あるライブラリの上に**出る
   */
  const [settled, setSettled] = useState(false);
  /**
   * 直前の `reloadAll` が**落ちた**か。
   *
   * `settled` を `finally` で立てるのは**仕掛けを詰まらせない**ため
   * （立てないと、呼び出し側がリトライしないので起動中ずっと偽のまま固まる）。
   * だがそれだけだと、**取得に失敗しただけの一覧の上に**「まだ写真がありません」が
   * 出る——検索を消した直後に一度転べば、5万枚のライブラリに向かって
   * 「カードから取り込んでください」と言うことになる。
   * **2つを分ける**: `settled` は仕掛けのため、これは名乗ってよいかの判断のため。
   * 失敗そのものは上部の帯に出たまま残るので、黙ってはいない
   */
  const [loadFailed, setLoadFailed] = useState(false);
  /**
   * 一覧が読めなかった**理由**。**旗と同じだけ生きる**（PRのcodex）。
   *
   * 前はこれを `status` に流していて、パネルの本文が「上の帯に理由が出ています」と
   * 案内していた。**面へ移した時点で、その案内は8秒で嘘になる**
   * ——`loadFailed` はいつまでも立つのに、指し示す先が消える。
   * **パネルの中に置けば、寿命がそろう。**
   */
  const [loadError, setLoadError] = useState<string | null>(null);
  /**
   * 骨組みが**最後に取れた**のは何回目か。
   *
   * `reloadAll` と `refreshSummary` は同じ骨組みを取り直す別の口で、
   * 世代（`generationRef`）は共有している——`refreshSummary` は追い越しを
   * 起こさないよう番号を進めない。そのため「先に `refreshSummary` が成功して、
   * あとから同じ世代の `reloadAll` が転ぶ」順があり、**取れたばかりのデータの
   * 上に「出せませんでした」が出て居座る**（ゲート2の指摘）。
   * 転んだ側は、自分が走り出したあとに誰かが成功していないかをこれで見る
   */
  const gotSummaryRef = useRef(0);
  /**
   * [`settled`] の**同じ瞬間に読める写し**。
   *
   * 絞り込みが変わった直後の1描画では、`filtering` はもう偽なのに
   * `summary` は前の絞り込みのまま——`settled` の `false` はまだ描画に
   * 反映されていないので、そこで走る効果は「空だ」と読んでしまう。
   * 画面には出ない（`emptyReason` がまだ無い）が、**ルート直下を全部
   * `read_dir` する問い合わせが1回無駄に飛ぶ**——ネットワークのルートなら
   * ブロッキングのスレッドをマウントのタイムアウトぶん占める（ゲート2の指摘）。
   * 効果は発火の瞬間にこちらを見る
   */
  const settledRef = useRef(false);
  /**
   * 起動時の走査が報告を出したか。**出るまで「空です」と言わない**。
   *
   * 走査は別スレッドで走り、終わってから `library-updated` を出す。最初の `reloadAll` はそれより前にDBを読むので、
   * **初回起動では正しく `[]` が返る**——そこで理由を出すと、索引中のライブラリに
   * 「扱える画像がありません」と言うことになる（ゲート2の指摘）。
   *
   * **時間で見切らない。** 初回のNASや10万枚のフォルダは走査だけで
   * 数十秒かかる——そこで待つのをやめると、索引の最中に「空です」と
   * 言うことになり、この旗を足した意味が消える（同）
   */
  const [scanSettled, setScanSettled] = useState(false);
  /** 起動時の同期が**転んで終わった**。空に見えても「まだ写真がありません」と
   *  言えない——取り込めていないだけかもしれない */
  const [startupFailed, setStartupFailed] = useState(false);
  /** **手で走らせた同期がもう通った**か。合図の取りこぼし用の問い合わせは
   *  古い旗を持ってくることがあるので、通ったあとは立て直させない */
  const syncSucceededRef = useRef(false);
  /** `library-updated` の登録に**成功したことが確かめられている**か。
   *  偽のまま走査が終わったら、一覧を自分で取り直す（登録が転んでいると
   *  イベントが二度と来ないため） */
  const libraryListenerRef = useRef(false);
  /** 取得済みの日 → その日のレコード（可視範囲＋α だけを保持） */
  const [dayItems, setDayItems] = useState<Map<number, MediaItem[]>>(
    () => new Map(),
  );
  const [stats, setStats] = useState<LibraryStats>({
    total: 0,
    favorites: 0,
    picked: 0,
    outgoing: 0,
  });
  const [memories, setMemories] = useState<Memory[]>([]);
  /**
   * いまの `summary` が**どの絞り込みへの答えか**。0件の案内（`filterEmpty`）の見出しは、
   * 画面の今の絞り込みではなく**これ**から組む——絞り込みを変えた直後の `summary` は前の答えで、
   * 今の条件の名前を付けると前の0件を新しい条件の答えとして見せる（ゲート2）。答えを待つ間も
   * 前の答えの案内を出し続けられるので、0件から0件へ移るときに案内が1コマ消えない（win2 の実機 W51）
   */
  const [summaryFor, setSummaryFor] = useState<Asked | null>(null);
  // タイルの大きさは起動をまたいで覚える（毎回 180 に戻っていた）。読めない・壊れた値は既定へ
  const [cellSize, setCellSize] = useState(loadCellSize);
  /** 写真の少ない日を1行に並べるか（`packDays.ts`。上の帯のボタン） */
  const [packDays, setPackDays] = useState(loadPackDays);
  /** 成功と進捗の一行（ツールバー）。**失敗はここへ流さない**——[`fail`] を使う */
  const [status, setStatus] = useState("");
  /**
   * **失敗の一本道**（2026-09-07・週の台紙）。
   *
   * 前はここも `status` だった。あの一行は `max-width: 32ch` の `nowrap` で、
   * `z-index` が scrim より下——**設定や取り込みを開いている間は隠れていた**。
   * 数えたら `setStatus` の 35 回中 30 回が失敗で、**実質エラー欄**になっていた。
   */
  /**
   * **回ごとに別物として持つ。** 文字列だけだと、**同じ失敗が続いたときに
   * React が更新を捨てる**——描き直しも、動きも、読み上げも起きない。
   * 「もう一度押したのに、また駄目だった」が**押しても何も起きない**に見える
   * ——**この工事が塞いだはずの症状そのもの**である（PRのcodex）。
   */
  const [failure, setFailure] = useState<{ text: string; seq: number } | null>(
    null,
  );
  /**
   * 読み上げに渡す文。**面とは別に持つ。**
   *
   * `aria-live` が読むのは**中身が変わったとき**なので、同じ文を入れ直しても
   * DOM は動かず、**黙る**。**いったん空にしてから入れる**ことで、
   * 「また同じ失敗が起きた」を**変化として**渡す。
   */
  const [live, setLive] = useState("");
  const failureTimer = useRef<number | null>(null);
  const liveTimer = useRef<number | null>(null);
  const clearFailureTimers = useCallback(() => {
    if (failureTimer.current !== null) clearTimeout(failureTimer.current);
    if (liveTimer.current !== null) clearTimeout(liveTimer.current);
    failureTimer.current = null;
    liveTimer.current = null;
  }, []);
  /**
   * 失敗を、利用者に見える所へ出す。
   *
   * **8秒で引っ込む。** 押した物が動かなかったことが伝われば用は済むし、
   * **不具合なら記録にも残っている**（`errs.rs` の `from_err`）ので、
   * 消えても追う道は閉じない。**押せばすぐ消える**——待たせない。
   */
  const fail = useCallback(
    (message: string) => {
      clearFailureTimers();
      // **同じ文でも出し直す。** `seq` が変わるので面は描き直され、
      // `key` で組み直されて動きもやり直す
      setFailure((prev) => ({ text: message, seq: (prev?.seq ?? 0) + 1 }));
      // **読み上げには「変化」を渡す。** 空にしてから入れ直す
      setLive("");
      liveTimer.current = window.setTimeout(() => {
        setLive(message);
        liveTimer.current = null;
      }, 0);
      failureTimer.current = window.setTimeout(() => {
        setFailure(null);
        setLive("");
        failureTimer.current = null;
      }, 8000);
    },
    [clearFailureTimers],
  );
  const dismissFailure = useCallback(() => {
    clearFailureTimers();
    setFailure(null);
    setLive("");
  }, [clearFailureTimers]);
  useEffect(() => clearFailureTimers, [clearFailureTimers]);
  const [folderInput, setFolderInput] = useState("");
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [roots, setRoots] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"grid" | "calendar">("grid");
  const [filter, setFilter] = useState<MediaFilter>("all");
  /**
   * 一覧が空のときだけ聞く「なぜ空か」。
   *
   * **無言で `0 件` を出さない**ための説明で、`null` は「まだ聞いていない」。
   * 常時聞かないのは、ルートの直下を1回読むため——空でないときに払う理由が無い
   */
  const [emptyReason, setEmptyReason] = useState<EmptyLibraryReason | null>(
    null,
  );
  /**
   * 種類の絞り込み（画像 / RAW / 動画）。**★ / ⚑ とは別の軸**なので重ねて効く。
   * 送るときは検索語の `kind:` に畳む（[`withKind`]）
   */
  const [kind, setKind] = useState<MediaKind>("all");
  /**
   * 選択中のID。**空なら選択モードではない**——モードを別の状態で持つと、
   * 「選択が0なのにモードだけ残る」というずれ方をする。
   */
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  /** Shift+クリックの起点。最後に単独で触ったもの */
  const [anchorId, setAnchorId] = useState<number | null>(null);
  /** 検索ボックスの入力（打鍵ごとの値） */
  const [queryInput, setQueryInput] = useState("");
  /** 検索欄の候補（`searchSuggest.ts`）: カーソルの位置・開いているか・選んでいる行（-1 は選んでいない） */
  const [searchCaret, setSearchCaret] = useState(0);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestActive, setSuggestActive] = useState(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);
  /** 絞っていない一覧の年ごとの枚数（`year:` の候補）。検索中の骨組みは結果に合わせて変わるので、絞っていない時に控える */
  const [libraryYears, setLibraryYears] = useState<{ year: number; count: number }[]>([]);
  /** 実際にバックエンドへ投げている検索クエリ（入力のデバウンス後） */
  const [query, setQuery] = useState("");
  /**
   * 何かで絞り込んでいるか（★ / ⚑ / 種類 / 検索語のどれか）。
   * 絞っているあいだは「N年前の今日」を出さない——絞り込みの外から
   * 拾ってきた写真が混じって見え、いま見ている列と食い違う
   */
  const filtering = filter !== "all" || kind !== "all" || query !== "";
  /** カメラ別の枚数（左ペインとコマンドパレットの候補） */
  const [cameras, setCameras] = useState<Camera[]>([]);
  const searchSuggestions: Suggestion[] = useMemo(
    () =>
      suggestOpen && tokenAt(queryInput, searchCaret).end === searchCaret
        ? // 候補は、カーソルが語の終わりにあるときだけ（語の途中へ戻ったとき、残りを飲み込まないように）
          suggest(tokenAt(queryInput, searchCaret).text, { years: libraryYears, cameras })
        : [],
    [suggestOpen, queryInput, searchCaret, libraryYears, cameras],
  );
  useEffect(() => {
    if (summaryFor && summaryFor.query === "" && summaryFor.filter === "all" && summaryFor.kind === "all") {
      setLibraryYears(yearsOf(summary));
    }
  }, [summary, summaryFor]);
  // 候補の顔ぶれが変わったら（カーソルが動いた・カメラの一覧が並び直った）選んでいる行を外す——同じ番号が別の行を指す
  const suggestKey = searchSuggestions.map((s) => s.insert).join("\n");
  useEffect(() => setSuggestActive(-1), [suggestKey]);
  /** 候補を差し込む（カーソルのある語を置き換え、カーソルを後ろへ。値の候補が続くキーなら開いたまま） */
  const pickSuggestion = (s: Suggestion | undefined) => {
    if (!s) return;
    const el = searchInputRef.current;
    const caret = el?.selectionStart ?? queryInput.length;
    const next = applySuggestion(queryInput, caret, s);
    setQueryInput(next.value);
    setSearchCaret(next.caret);
    setSuggestActive(-1);
    setSuggestOpen(s.type === "key");
    window.requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(next.caret, next.caret);
    });
  };
  /** カメラ一覧を全部見せるか（既定は上位数台だけ） */
  const [camerasExpanded, setCamerasExpanded] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  /** ショートカット一覧（`?` / `F1`）。ビューアの上にも出す */
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  /** 右クリックメニューの表示位置と対象（nullで非表示） */
  const [menu, setMenu] = useState<{
    pos: MenuPos;
    item: MediaItem;
    /** 重ねのファイルぜんぶ（dev #32）。無ければ `[item]` */
    files?: MediaItem[];
    /** ★・⚑ が効くファイル（連写では表紙のコマだけ。`Cell.markFiles`）。無ければ `files` */
    markFiles?: MediaItem[];
    /**
     * あれば「他のアプリで開く…」の候補のメニュー（OS が挙げたアプリ）。**同じ menu の状態に載せる**——
     * 別の状態にすると、メニューが開いている間はキーを止める・幕が上がったら閉じる、の確かめから漏れた
     * （/code-review: Esc でビューアごと閉じる、★ のキーが後ろの写真に効く）
     */
    apps?: OsApp[];
  } | null>(null);
  /** 「他のアプリで開く…」の問い合わせの番号。待つ間に別のメニューを開いた・写真を替えたら、古い答えは捨てる */
  const openWithReq = useRef(0);
  /**
   * 右クリックした写真が「向きを元に戻す」を出せるか（pictkura が回した写真だけ。ADR B-2 の R3）。
   * メニューを開くたびに Rust へ訊く——控えは DB にしか無い。答えが来るまでは出さない（出してから消すより
   * 後から出るほうが押し間違えない）。id で持つのは、答えが遅れて別の写真のメニューに乗らないため
   */
  const [restorableId, setRestorableId] = useState<number | null>(null);
  /**
   * 回すたびに進む番号。メニューを開いて訊いた答えが、その間に済んだ回転より古ければ捨てる——戻した直後に開き直すと、
   * 戻す前の DB を読んだ「戻せる」が後から届いて項目が蘇った（PR のゲート2）
   */
  const rotationSeqRef = useRef(0);
  /** 回している最中か。二度押しは受けない（2本目は「調べています」「ほかで変更」と事実と違う知らせになる） */
  const rotatingRef = useRef(false);
  const menuItemId = menu?.item.is_jpeg ? menu.item.id : null;
  useEffect(() => {
    setRestorableId(null);
    if (menuItemId === null) return;
    let cancelled = false;
    const seq = rotationSeqRef.current;
    rotationRestorable(menuItemId)
      .then((yes) => {
        if (!cancelled && yes && seq === rotationSeqRef.current) setRestorableId(menuItemId);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [menuItemId]);
  /** カレンダーの月の見出しの右クリック（送り出しへ。設計 ② §9）。
   * 上の幕が開くときは、タイルの `menu` と一緒に畳む（ゲート1） */
  const [calMenu, setCalMenu] = useState<{
    pos: { x: number; y: number };
    year: number;
    month: number;
  } | null>(null);
  /** 登録済みの外部編集アプリ（設定から読む） */
  const [editors, setEditors] = useState<ExternalApp[]>([]);
  /** 覚えたアプリの画面の名前（パス → OS の表示名）。言語が替わっても追えるよう、設定には書かずに引く */
  const [editorNames, setEditorNames] = useState<Record<string, string>>({});
  /** 覚えたアプリの名簿の鍵（パス → 束 ID か exe のファイル名）。mac は .app の名前では名簿に当たらない（codex） */
  const [editorKeys, setEditorKeys] = useState<Record<string, string>>({});
  /** 設定ダイアログの表示と、その中身になる設定スナップショット */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 設定を開いたら見せる節（上の帯の「サムネイル 残り n」から開いたとき）。閉じたら忘れる */
  const [settingsFocus, setSettingsFocus] = useState<"thumbnails" | null>(null);
  useEffect(() => {
    if (!settingsOpen) setSettingsFocus(null);
  }, [settingsOpen]);
  // 取り込みウィザード（第5部 段階E）。startPathはドライブから開いたときの初期フォルダ
  const [wizardOpen, setWizardOpen] = useState(false);
  /**
   * **この面が「待たされて出た」ものか**（2026-09-08）。
   * **`Esc` の耳栓（400ms）を、その道にだけ掛ける**ため。`ImportWizard` の項を見ること。
   */
  const [wizardFromPending, setWizardFromPending] = useState(false);
  const [wizardStart, setWizardStart] = useState<string | undefined>(undefined);
  const [wizardNonce, setWizardNonce] = useState(0);
  const [config, setConfig] = useState<AppConfig | null>(null);
  /** ビューアの撮影情報パネル（iキーで開閉） */
  const [showExif, setShowExif] = useState(false);
  const [exif, setExif] = useState<ExifInfo | null>(null);
  /** 右クリックの「情報」で見ているファイル（タイルの重ねぜんぶ）。ADR の A */
  const [infoFor, setInfoFor] = useState<number[] | null>(null);
  // 右クリックの「印刷…」で載せ方を選んでいる写真（ADR B-3）
  const [printFor, setPrintFor] = useState<MediaItem | null>(null);
  /**
   * 選んだ写真をまとめて刷る（dev #55）。並べ方を選ぶ画面を出している間だけ値がある。`left` は刷る前に外した
   * 動画の数（刷った後の「外しました」に足す）
   */
  const [printSheetFor, setPrintSheetFor] = useState<{ items: SheetItem[]; left: number } | null>(
    null,
  );
  /** カレンダーの日クリックでグリッドのこの日付見出しへスクロールする */
  const [pendingScrollDay, setPendingScrollDay] = useState<number | null>(null);
  /** 詳細ビューアの位置（nullで非表示） */
  const [viewer, setViewer] = useState<ViewerPos | null>(null);
  /**
   * ビューアの**選択スコープ**（0.2 ②）。複数選択から開いたときだけ入り、
   * 送りも分母もこの列の中だけになる（連写の集中選別のため）。
   *
   * 中身は開く瞬間にRust側で「いま並んでいるものだけ」へ絞って並べたもの
   * （`scopeMedia`）。**あとから作り直さない**——見ている最中に一覧が
   * 変わっても、選んだ範囲を歩き切れるほうが選別の道具として正しい
   */
  const [viewerScopeFiles, setViewerScope] = useState<ScopeItem[] | null>(null);
  /**
   * ボツの候補（0.2 ③）。`X` で付く印で、**ファイルは1バイトも動かさない**。
   *
   * 判定のたびにゴミ箱へ入れる形は測って捨てた（1件あたり中央20ms・最悪215msの
   * 固定費が判定のリズムに刺さる。`dev/plan.0.2.research.md` §2-1）。
   * 印だけなら判定の追加コストは0で、確定するまで何も失われない。
   *
   * **idの集合ではなく写真そのものを持つ**。関所（確認のモーダル）で
   * サムネイルと名前を出すのに要るが、日をまたいで印を付けたあと
   * その日のキャッシュが間引かれると、idからは引き直せなくなる。
   *
   * 不変条件: **ビューアが閉じている間は常に空**（確定・破棄のどちらでも
   * 空にしてから閉じる）。閉じたまま印だけが残ると、次に開いたときに
   * 身に覚えのない✕が並ぶ
   */
  const [rejected, setRejected] = useState<Map<number, MediaItem>>(new Map());
  /**
   * 関所（ボツをゴミ箱へ入れる前の確認）。`closeAfter` は
   * **ビューアを閉じようとして開いた**か（true）、チップからの途中確認か（false）。
   * `quitAfter` は**窓の×から開いた**——片付いたら窓ごと閉じる（利用者の元の意思は
   * 「アプリを終わる」なので、ビューアだけ閉じて残ると×が効かないように見える）。
   */
  const [rejectGate, setRejectGate] = useState<{
    closeAfter: boolean;
    quitAfter?: boolean;
  } | null>(null);
  /** 窓の×の受け口（登録は一度きり）から、いま関所が出ているかを見るための控え */
  const rejectGateRef = useRef(rejectGate);
  useEffect(() => {
    rejectGateRef.current = rejectGate;
  }, [rejectGate]);
  /** ゴミ箱へ移動している最中か（**実機の500件で約4.9秒**・2026-08-19の実測） */
  const [trashing, setTrashing] = useState(false);
  /**
   * **ファイルを動かす操作が走っているか**（関所の削除・一覧とビューアからの削除・書き出しと移動。dev #69）。
   * **同時に1本だけ**走らせる——重なりを許すと、×をどの操作の終わりに結ぶか・失敗をどの×に効かせるかの境目が
   * 尽きなかった（#69 のゲートが3周とも新しい穴を出した。2026-10-17 利用者の選択）。走っている間に押された次の
   * 操作は始めず、そう言う。**始める手で同期に立てる**——state から写す控えは1フレーム遅れて、その隙の×を
   * 素通りさせた
   */
  const fileOpRef = useRef(false);
  /** 上の写し（ボタンを押せなくする・「移動中…」を出すため） */
  const [fileOpRunning, setFileOpRunning] = useState(false);
  /**
   * 移動中に×が押されたら、ここに控えて**終わってから**閉じる。
   * 途中で窓を壊すと、ゴミ箱へ入れ終えたぶんがDBから落ちないまま残る
   * （ゲート1の指摘）。次の起動の同期で拾い直せるとはいえ、
   * **自分から不整合を作る道は塞ぐ**
   */
  const quitAfterTrashRef = useRef(false);
  /** 控えた×が、関所が出ている間に押されたものか。それは「2度目の×」——終わったら印を見ずに閉じる（dev #69） */
  const quitPastGateRef = useRef(false);
  /**
   * その4.9秒のあいだの進み具合（`delete-progress`）。**待たせる時間が3秒を
   * 超えたら件数を出す**——「動いている」ことを、止まっていない証拠として見せる
   * （`dev/plan.0.2.rev.md` 3-3）。始まる前は `null`
   */
  const [trashProgress, setTrashProgress] = useState<DeleteProgress | null>(
    null,
  );
  /** 窓を閉じる要求など、**登録が1回きりの経路**から今の印を見るための控え */
  const rejectedRef = useRef(rejected);
  useEffect(() => {
    rejectedRef.current = rejected;
  }, [rejected]);
  /** ビューアのズーム・パン・スライドショー。zoomは「画面に収めた状態」を1とする倍率 */
  const [zoom, setZoom] = useState(1);
  /**
   * 等倍(100%)を選んだ写真のid。倍率そのものではなく「選んだ」を覚える。
   *
   * 分母（[`fitScale`]）は後から変わる——絵が届いて実寸が分かったときと、
   * ウィンドウの大きさが変わったとき。倍率だけを覚えていると、そのたびに
   * 100%から外れる（絵が出る前に等倍へ切り替えると、DBの寸法で決めた倍率が
   * そのまま残る。ゲート1のP2）。
   *
   * **真偽値ではなくidで持つ**のが要点。写真を送ると「ズームのリセット」と
   * 「分母が変わったので取り直す」が同じ描画で走り、後者が勝って**次の写真が
   * 100%で開く**（ゲート2のP2）。idなら送った時点で持ち主が変わるので、
   * 取り直しは自分の写真にしか効かない
   */
  const [pinnedActualId, setPinnedActualId] = useState<number | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [playing, setPlaying] = useState(false);
  /** ビューアのUI（キャプション・ツール・矢印）を隠しているか（マウス静止で自動） */
  const [viewerIdle, setViewerIdle] = useState(false);
  // カーソルを隠しているか（ビューア）。道具を隠す `viewerIdle` とは別: キーで送る間は道具を出し、カーソルは隠す
  const [pointerIdle, setPointerIdle] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  /**
   * ウィンドウの全画面。Windows ではビューアの全画面はいつもこれ（枠を外して画面ぴったり。`win_fullscreen.rs`、#295）。
   * ほかの OS では、動画の再生バーの全画面ボタンから入ったときと、頁の全画面が無い WebView で使う（dev #75）。
   * 頁の全画面（`isFullscreen`）とは別に持ち、⛶・F11・Esc・ビューアを閉じる、のどれでも抜ける
   */
  /** mac の、窓の題の帯を消した見た目か（main.tsx がビルドの OS から付ける） */
  const macOverlay = document.documentElement.classList.contains("mac-overlay");
  /** 帯のダブルクリック（mac）。ボタン・入力欄の上では何もしない。何をするかはシステム設定（Rust が読む） */
  const onTitleBarDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (!macOverlay) return;
      if ((e.target as Element).closest("button, input, select, textarea, a, [role='button']")) return;
      void titleBarDoubleClick().catch(() => {});
    },
    [macOverlay],
  );
  const [winFullscreen, setWinFullscreen] = useState(false);
  const winFullscreenRef = useRef(false);
  /** こちらが窓の全画面を頼んだか。macOS の出入りはアニメーションで、途中の読みで記録が偽になっても、終わりの知らせで読み直す */
  const winFullscreenWantedRef = useRef(false);
  /** ビューアが開いているか（約束の後で見る用） */
  const viewerOpenRef = useRef(false);
  /** 頁か窓のどちらかで全画面（⛶ の表示） */
  const anyFullscreen = isFullscreen || winFullscreen;
  // 全画面では信号のボタンが消えるので、mac の左の空きもやめる（App.css の html.mac-fullscreen）。**窓が実際に全画面か**
  // で決める——winFullscreen はアプリから入った全画面だけを数える（緑のボタンの全画面は数えない作り）ので使えない
  useEffect(() => {
    if (!macOverlay) return;
    const sync = () =>
      void getCurrentWindow()
        .isFullscreen()
        .then((on) => document.documentElement.classList.toggle("mac-fullscreen", on))
        .catch(() => {});
    sync();
    // 出入りのアニメーションが終わったとき（mac_fullscreen.rs が知らせる）と、窓の大きさが変わったときに読み直す
    const un1 = listen("window-fullscreen-changed", sync);
    const un2 = getCurrentWindow().onResized(sync);
    return () => {
      void un1.then((f) => f());
      void un2.then((f) => f());
    };
  }, [macOverlay]);
  /** ウィンドウサイズ。表示倍率（実ピクセル比）の計算に使う */
  const [windowSize, setWindowSize] = useState({
    w: window.innerWidth,
    h: window.innerHeight,
  });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  // イベントリスナーから最新のfilter/query状態を参照するためのref
  const filterRef = useRef<MediaFilter>("all");
  /**
   * Shift+クリックの土台。**範囲を始めた時点の選択**を覚える。
   *
   * 同じ起点から選び直すときは、前の範囲を消して新しい範囲を足す——のではなく、
   * **土台に新しい範囲を足し直す**。前の範囲をIDごと引くと、
   * **範囲より前に選んでいたもの**まで巻き添えで消える（範囲の中にたまたま
   * 入っていた場合）。
   */
  const lastRangeRef = useRef<{
    anchor: number;
    base: ReadonlySet<number>;
  } | null>(null);
  /**
   * 選択操作の世代。**解除するたびに進める**。
   *
   * 検索条件やライブラリの世代とは別に要る——Escで解除しても条件は変わらないので、
   * それだけでは「待っている最中に解除されたか」を見分けられず、
   * `listMediaIds` の応答が**消したはずの選択を作り直す**。
   */
  const selectEpochRef = useRef(0);
  /** 書き出しが走っている印。**ダイアログを開く前**に立てて二度押しを断る */
  const exportingRef = useRef(false);
  /**
   * ⚑ を付けたコマを送り出しへ足す（連写の表紙だけ送った束。設計 §3b の案B）。中身は送り出しの関数が
   * そろったところで入れる——⚑ を付ける関数（`setMark`・`markIds`）はそれより前に組まれるので、ref で渡す
   */
  const addPickedToGoogleRef = useRef<(ids: readonly number[]) => void>(() => {});
  /** 送り出しへ置いている最中（二度押しで2本走らせない。`exportingRef` と同じ理由で ref） */
  const sendingRef = useRef(false);
  /**
   * いまの選択に「すべて選択」か範囲選択が混ざっているか。中身が見えにくい選び方なので、送り出しでは
   * 枚数に関係なく確かめる（設計 ② §1。案C）。選択を解くと下ろす
   */
  const wideSelectRef = useRef(false);
  /**
   * いま走っている書き出しの種類。**`exportMedia` を待っている間だけ**値を持つ。
   * 進捗の文言を「書き出し中」と「移動中」で分け、**終わったあとに遅れて届いた進捗が
   * 結果の文を上書きしない**よう、`null` の間は進捗を捨てる（#159 のゲート2。いまは `exportLineRef` も
   * 同じ寿命で同じことをする——こちらは文言を選ぶために残る）。
   * `exportingRef` は二度押しの鍵で、確認とフォルダ選択の間も立っている——寿命が違う
   */
  const exportKindRef = useRef<"copy" | "move" | null>(null);
  /**
   * ゴミ箱への移動が走っているか。**一覧からの削除と1枚の削除で共有する**
   * ——別スレッドへ出したぶん、走っている最中も画面は動く（ゲート1の指摘）
   */
  const deletingRef = useRef(false);
  /**
   * 一覧・ビューアからの削除と書き出しの、ステータス行の持ち分（`progressLine.ts`、dev #68）。返事を待っている間だけ
   * 進み具合を書き、転んだ回は自分の文だけを消す——「移動中… (n / N)」が残らず、隣の操作の行も消さない
   */
  const trashLineRef = useRef<ProgressLine>(idleLine());
  const exportLineRef = useRef<ProgressLine>(idleLine());
  /** もう一覧に無い写真を、ボツの印から外す（関所に幽霊を並べない。削除・移動の後） */
  const unmark = useCallback((gone: ReadonlySet<number>) => {
    setRejected((prev) => {
      if (![...gone].some((id) => prev.has(id))) return prev;
      const next = new Map(prev);
      for (const id of gone) next.delete(id);
      return next;
    });
  }, []);

  /**
   * 一覧・ビューアからの削除と書き出し・移動を、**1本だけ**走らせる（dev #69。関所の削除は自分で鍵を取る）。
   * 何か走っていれば始めずに `null` を返し、そう言う。終わったとき、その間に×が押されていれば閉じ方を決める:
   * 転んだ・残した回は閉じない（関所と同じ）。関所の上で押された×なら閉じる。ボツの印が（片付いた `gone` を
   * 除いて）残っていれば関所を出し、無ければ閉じる
   */
  const runFileOp = useCallback(
    async <T,>(
      op: () => Promise<T>,
      /** 返事から「全部片付いたか」と「片付いた（もう一覧に無い）id」を読む。移動は一部が残っても成功で返る */
      settled: (result: T) => { ok: boolean; gone: readonly number[] },
    ): Promise<T | null> => {
      if (fileOpRef.current) {
        fail(t.fileOpBusy);
        return null;
      }
      fileOpRef.current = true;
      setFileOpRunning(true);
      let ok = false;
      let gone: readonly number[] = [];
      try {
        const result = await op();
        ({ ok, gone } = settled(result));
        return result;
      } finally {
        // **ここで return しない**——finally の return は op の返り値を上書きする
        if (!quitAfterTrashRef.current) {
          fileOpRef.current = false;
          setFileOpRunning(false);
        } else {
          // ×を待たせた回は、**閉じ方が決まるまで鍵を放さない**——先に放すと、確認やフォルダ選択を待っていた次の
          // 操作がその隙に鍵を取り、下で窓を壊すとその操作の途中で閉じる（PR の codex）。
          // **呼んだ側の後片付けの後で決める**——後片付けがビューアを閉じると印は捨てられる。次の描画まで待ち、
          // そのときの印で決める。読み直しがもっと後でビューアを閉じても、閉じる側の片付けが×から出た関所を
          // 見て閉じる（ゲート2・PR 前の codex）
          window.setTimeout(() => {
            const pastGate = quitPastGateRef.current;
            quitAfterTrashRef.current = false;
            quitPastGateRef.current = false;
            const next = quitAfterFileOp({
              ok,
              pastGate,
              marks: rejectedRef.current.keys(),
              gone: new Set(gone),
            });
            if (next === "destroy") {
              // 窓を壊す道（`finishGate` の quitAfter と同じ）。待たせていた取り込みは捨てる。鍵は持ったまま
              setPendingWizard(null);
              void getCurrentWindow().destroy();
              return;
            }
            fileOpRef.current = false;
            setFileOpRunning(false);
            if (next === "gate") setRejectGate({ closeAfter: true, quitAfter: true });
            // "stay": 閉じない。結果の文を読める場所に残す（関所の削除と同じ）
          }, 0);
        }
      }
    },
    [fail],
  );
  /**
   * 選択操作を1つ始める。**世代を進めて、待っている古い応答を無効にする**。
   *
   * 解除だけでなく**あらゆる選択操作**で進めるのが要点。3万件のライブラリで
   * Ctrl+Aの応答を待つ間にタイルを1枚触ると、あとから返ってきた全選択が
   * **新しい方の選択を上書きする**。
   */
  const beginSelectOp = () => (selectEpochRef.current += 1);
  /**
   * キー操作のハンドラから読む最新の値。
   * 依存に入れるとキーを押すたびにリスナーを張り替えることになる。
   */
  const selectedRef = useRef<ReadonlySet<number>>(new Set());
  /** Shift+クリックの起点（`anchorId`）の最新の値。外で消えたかを訊くときに読む（dev #45） */
  const anchorRef = useRef<number | null>(null);
  const selectAllRef = useRef<() => Promise<void>>(async () => {});
  const clearSelectionRef = useRef<() => void>(() => {});
  /**
   * **いま「手前に幕」が在るか**（関所・ウィザード・設定・一覧・パレット・メニュー）。
   *
   * **常時のハンドラ（`[]` で張る）から読む**ためだけに在る。
   * **キーで出す軽い幕（パレット・ショートカット一覧）を、この上に重ねない**
   * ——重ねると **`Esc` の1押しを2つが食う**（片方は利用者が閉じたつもりの
   * 無いものまで畳む）。関所（`z-index: 350`）に至っては**軽い幕のほうが
   * 下に生まれる**ので、**見えない面に入力の焦点だけが移る**。
   */
  const curtainRef = useRef(false);
  /**
   * **関所（ごみ箱の直前の確認）が立っているか**。`curtainRef` と分けてあるのは、
   * **待たせる相手が関所のときだけ**だからである（設定やウィザードの上に
   * ウィザードが重なるのは、少なくとも見える）。
   */
  const gateUpRef = useRef(false);
  /**
   * **設定が開いているか**。`curtainRef` と分けてあるのは、
   * **ここも「待たせる」相手**だからである（下の `openWizard`）。
   */
  const settingsOpenRef = useRef(false);
  /**
   * **関所が閉じるまで待たせた取り込みの要求**（AutoPlay と2重起動の道）。
   *
   * **黙って捨てない**——カードを挿した人には、**関所を片付けたあとで
   * ウィザードが出る**。関所の裏に開くと、**見えない面が `Esc` を食う**。
   *
   * **覚えるのは1つだけ**（後から来たほうが残る）。**ウィザードは1枚しか無い**ので、
   * 関所の最中に2枚挿されたら**どちらか片方しか開けない**——
   * **最後に挿したカードのほうが、その人の用である見込みが高い**。
   */
  const pendingWizardRef = useRef<{ startPath?: string } | null>(null);
  /**
   * **設定の裏で待っている取り込みを、設定の中に知らせるための写し**（pictkura-dev #71）。
   * 待たせるだけだと、カードを挿した人には**何も起きていないように見える**（黙る口）。
   * 値は待っている取り込みの場所（場所の無い要求は `""`）、待っていなければ `null`
   */
  const [importWaiting, setImportWaiting] = useState<string | null>(null);
  /**
   * 待たせる要求を書き換える道はこれ1本——ref（`openWizard` が読む）と、設定の知らせ（state）を一緒に動かす。
   * 片方だけ消すと、窓を閉じ損ねたあとの設定に、もう無い取り込みが「待っている」と出る（ゲート2）
   */
  const setPendingWizard = useCallback((v: { startPath?: string } | null) => {
    pendingWizardRef.current = v;
    setImportWaiting(v === null ? null : (v.startPath ?? ""));
  }, []);
  /**
   * **2本目の道（`⌘/Ctrl + ,` と macOS のメニュー）から設定を開く**。
   *
   * **常時のハンドラと Rust からの環は依存を持てない**（どちらも `[]` で
   * 張りっぱなしにする）ので、**いまの画面を見る仕事は ref 越しに渡す**。
   */
  const openSettingsRef = useRef<() => void>(() => {});
  const queryRef = useRef("");
  /** 次に問い合わせる絞り込み（`summaryFor` に写す。見出しの条件の名前に要る生の形） */
  const askedRef = useRef<Asked>({ filter: "all", kind: "all", query: "" });
  /** フィルタ切替・全体再読込のたびに増える世代番号。古い応答を捨てる */
  const generationRef = useRef(0);
  /** 取得中の日（重複リクエスト防止） */
  const inflightRef = useRef(new Set<number>());
  /** 現在可視の日（キャッシュ間引きから保護する） */
  const visibleDaysRef = useRef(new Set<number>());
  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(0);

  // グリッド幅の変化（ウィンドウリサイズ・ビュー切替）を追跡して行組みを再計算する
  useEffect(() => {
    if (view !== "grid") return;
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewportWidth(el.clientWidth));
    ro.observe(el);
    setViewportWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [view]);

  /**
   * 外で消えたファイルを、選択と Shift+クリックの起点・範囲の土台から外す（dev #45）。残すと選択の帯が、
   * もう一覧に無いタイルを数え続けて閉じない。**一覧を取り直せたたびに**（`reloadAll` の終わりで）呼ぶ
   * ——見張りの `library-updated` だけでなく、フォルダを外した等でも行は消える（ゲート2）。
   *
   * **行を消す道ごとに ID を知らせてもらう形にはしない**: 消す道は Rust に6つあり、1つ抜けると黙って
   * 残る。DB に今あるかを訊けば、道の数に依らない。
   *
   * 絞り込みなしで訊く——★を外した等で今の絞り込みから外れただけのものは選択に残す（一括操作の直前の
   * 確認が受け持つ）。選択に入っていない起点も訊く（選んでから外した写真が起点のまま残る）。
   * 訊いている間に選び足したものには触らない
   */
  const pruneVanished = useCallback(async () => {
    const asked = [...selectedRef.current];
    const anchor = anchorRef.current;
    if (anchor !== null && !selectedRef.current.has(anchor)) asked.push(anchor);
    if (asked.length === 0) return;
    let alive: number[];
    try {
      alive = await visibleMediaIds("", "all", asked);
    } catch {
      // **ここは黙る**（ゲート2 の2周目と3周目で反対の指摘が出たので、理由を書いて決める）。これは
      // 一覧の後片付けで、外せなくても残るのは帯の数だけ——一括操作は走る直前に自分で確かめ直す
      // （`visibleSelection`）ので、消えたファイルに手は出ない。背景の確認の失敗を、利用者がいま押した
      // 操作とは関係のない帯に出さない。次の読み直しでまた訊く
      return;
    }
    const gone = vanishedOf(asked, alive);
    if (gone.size === 0) return;
    setSelected((prev) => dropVanished(prev, gone));
    // 起点と範囲の土台も、消えたものに触れているときだけ忘れる（単独削除と同じ）。古い土台のまま
    // Shift+クリックすると、消えたものを選び直す。
    //
    // **走っている選択の操作は止めない**（`beginSelectOp` を呼ばない）。止めると、確認の間に押された
    // 削除・書き出し・★ が黙って取りやめになる（3周目のゲート2）。消える前に数えた全選択の答えが
    // 消えたものを戻すことはあるが、次の読み直しで外れる
    setAnchorId((a) => (a !== null && gone.has(a) ? null : a));
    if ([...gone].some((id) => lastRangeRef.current?.base.has(id))) {
      lastRangeRef.current = null;
    }
  }, []);

  /**
   * ビューアで開いている位置の最新の値（`reloadAll` は依存を持たないので ref 越しに読む。dev #49）
   */
  const viewerPosRef = useRef<ViewerPos | null>(null);
  /** `refreshSummary` は `reloadAll` より後ろで作るので、`reloadAll` からは ref 越しに呼ぶ */
  const refreshSummaryRef = useRef<() => Promise<void>>(async () => {});
  /** 選択から開いた列の最新の値（同じ理由で ref 越しに読む） */
  const viewerScopeRef = useRef<ScopeItem[] | null>(null);
  /**
   * ビューアの寄せ直し（隣へ・閉じる）を、この写真について**しばらく待たせる**印（dev #49）。
   *
   * 外で上書きして撮影日が変わると、日は2段で移る: 見張りの読み直しで更新日時の日へ、約10ms 後の抽出で
   * 撮影日の日へ。読み直しで日の中身を取り直す時点では DB はもう撮影日の日になっていて、ビューアの居る日
   * から写真が消えて見える。撮影日の日を知らせる差分はその後に届く（win の証人、spikes/pr218-results）。
   * だから読み直しで**まだ一覧に居る**と分かった写真と、追いかけて日を移った写真は、寄せ直す前に待つ。
   * U で印を外した・消えた写真は読み直しで見つからないので待たない（選別の本線は今までどおりすぐ寄る）。
   *
   * 待つのは期限まで。サマリの取り直しが落ちる等で並ばないと「読み込み中…」のまま固まる（ゲート1）ので、
   * 過ぎたら印を外し、寄せ直しの効果を回し直す
   */
  const viewerHoldRef = useRef<{ id: number; until: number } | null>(null);
  /**
   * 差分を当てた回数と、写真ごとの最後に当てた回（dev #49、PR の codex）。読み直しの答えは、問い合わせが
   * 全部そろってから当たるので、その間に差分が撮影日の日へ移した写真を、古い一時の日（更新日時の日）へ
   * 引き戻しうる。**読み直しを始めた後に差分が当たった写真は、読み直しの答えでは動かさない**
   */
  const patchSeqRef = useRef(0);
  const patchedAtRef = useRef(new Map<number, number>());
  /** 走っている読み直しが始めた回（古い回の印を捨てるとき、これより後は残す） */
  const activeReloadSeqsRef = useRef(new Set<number>());
  const [viewerHoldExpired, setViewerHoldExpired] = useState(0);
  const holdViewer = useCallback((id: number, ms: number) => {
    const until = Date.now() + ms;
    const now = viewerHoldRef.current;
    if (now && now.id === id && now.until >= until) return;
    const mark = { id, until };
    viewerHoldRef.current = mark;
    window.setTimeout(() => {
      if (viewerHoldRef.current !== mark) return;
      viewerHoldRef.current = null;
      setViewerHoldExpired((n) => n + 1);
    }, ms);
  }, []);
  /**
   * 開いている写真が別の日へ移ったとき、ビューアをその日へ付いていかせる（dev #49）。外で上書きして撮影日が
   * 変わると、行はそのまま（id も ★ も同じ）別の日へ移る。付いていかないと、ビューアは「居なくなった」と
   * 読んで隣へ飛ぶか閉じる（win の実測、spikes/49-results）。日が移ったと分かる場所は2つで、どちらも
   * ここを呼ぶ: 見張りの読み直し（`reloadAll`）と、抽出の差分（`applyPatches`）。`moves` は id → 新しい日。
   * 選択から開いた列の日も移す（移さないと、送って戻ったときに古い日で探して飛ばす）。
   * ビューアを動かしたら真を返す。
   *
   * **見失ってから DB に訊く形にはしない**（一度そう作って戻した）: 訊いている間ビューアが止まり、⚑ で絞って
   * `U` を続けて押す選別でキーが落ちた。日が移ったと分かる場所で動かす
   */
  const followViewerTo = useCallback((moves: ReadonlyMap<number, number>): boolean => {
    if (moves.size === 0) return false;
    let moved = false;
    // 印を立てるのは状態の更新関数の外で（更新関数は描画中に2回走ることがある）
    // 日をまたいで送った直後は位置が "first"・"last" のまま——そのとき見えている写真の id で追う（PR の codex）
    const v = viewerPosRef.current;
    const shownId = v ? (typeof v.id === "number" ? v.id : viewerItemIdRef.current) : null;
    if (v && shownId !== null) {
      const to = moves.get(shownId);
      if (to !== undefined && to !== v.dayKey) {
        const id = shownId;
        const { id: posId, dayKey: from } = v;
        // 移った先の日がサマリに並ぶまで（すぐ取り直す）待たせる
        holdViewer(id, 5000);
        setViewer((cur) =>
          cur && cur.id === posId && cur.dayKey === from ? { dayKey: to, id } : cur,
        );
        moved = true;
      }
    }
    setViewerScope((sc) => {
      if (!sc) return sc;
      let changed = false;
      const out = sc.map((x) => {
        const to = moves.get(x.id);
        if (to === undefined || to === x.day_key) return x;
        changed = true;
        return { ...x, day_key: to };
      });
      return changed ? out : sc;
    });
    return moved;
  }, [holdViewer]);

  /**
   * 一覧の軽い索引（pictkura-dev #76、`lightIndex.ts`）。中身の来ていない日を、仮の行ではなく本番と同じ形の行で
   * 並べ、地の色を敷く。骨組みを読み直すたびに読む（検索・絞り込みが替われば中身も替わる）
   */
  const [light, setLight] = useState<LightIndex | null>(null);
  const lightRef = useRef<LightIndex | null>(null);
  lightRef.current = light;
  const lightTimerRef = useRef<number | null>(null);
  /** 頼んだ順の番号と、当てた最後の番号（遅れて届いた古い索引で、新しい索引を上書きしない。/code-review） */
  const lightSeqRef = useRef({ asked: 0, applied: 0 });
  /** 最後に読み始めた時刻（続けて読む間隔の下限を数える） */
  const lightAskedAtRef = useRef(0);
  /** 読んでいる最中の数（索引がまだ無いのが「読めなかった」のか「届く前」なのかを分ける） */
  const lightInflightRef = useRef(0);
  /**
   * 軽い索引を読む。世代が替わっていた・後から頼んだ分が先に当たっていたら捨てる。落ちても黙る（索引は飾り——仮の行で
   * 今までどおり並ぶ。読めないままなら、骨組みの読み直しがまた頼む）
   */
  const loadLight = useCallback((gen: number) => {
    const seq = ++lightSeqRef.current.asked;
    lightAskedAtRef.current = Date.now();
    lightInflightRef.current += 1;
    lightIndex(queryRef.current, filterRef.current)
      .then((buf) => {
        if (generationRef.current !== gen || seq < lightSeqRef.current.applied) return;
        lightSeqRef.current.applied = seq;
        setLight(decodeLightIndex(buf));
      })
      .catch(() => {})
      .finally(() => {
        lightInflightRef.current -= 1;
      });
  }, []);
  /**
   * 骨組みや差分と合わなくなった索引を読み直す（まとめて数秒に 1 回まで）。合わない日は、読み直すまで仮の行で並ぶ
   * （`usableLightDays`）
   */
  const scheduleLightReload = useCallback(() => {
    if (lightTimerRef.current != null) return;
    const wait = Math.max(LIGHT_RELOAD_MS, lightAskedAtRef.current + LIGHT_RELOAD_GAP_MS - Date.now());
    lightTimerRef.current = window.setTimeout(() => {
      lightTimerRef.current = null;
      loadLight(generationRef.current);
    }, wait);
  }, [loadLight]);
  useEffect(
    () => () => {
      if (lightTimerRef.current != null) window.clearTimeout(lightTimerRef.current);
    },
    [],
  );

  /** 骨組み（サマリ・件数・思い出）を取り直し、日キャッシュを捨てる。
   * 可視範囲の日は placeholder になった瞬間に自動で再取得される。
   *
   * **落ちても `settled` は立てる**（`finally`）。立てないと、
   * 呼び出し側は例外を `status` へ流すだけでリトライしないので、
   * `settled` が**その起動のあいだ偽のまま固まり**、この機能が丸ごと出なくなる。
   * ただし立てるだけだと今度は**失敗を「空」と読む**ので、
   * 落ちたことは [`loadFailed`] に分けて持つ */
  const reloadAll = useCallback(async () => {
    const gen = ++generationRef.current;
    failedDaysRef.current.clear();
    // 前の検索・絞り込みの索引は使わない（枚数が偶然合った日に、別の写真が並ぶ）。待っている読み直しも捨てる
    // （この後すぐ読む）
    setLight(null);
    if (lightTimerRef.current != null) {
      window.clearTimeout(lightTimerRef.current);
      lightTimerRef.current = null;
    }
    const askedFor = askedRef.current;
    const wasGotAt = gotSummaryRef.current;
    inflightRef.current.clear();
    // **同期で倒す。** 効果は同じ描画の中で順に走るので、状態の更新を待つと
    // 後ろの効果が古い値を見る
    settledRef.current = false;
    setSettled(false);
    // **骨組みと飾りを分けて受ける。** 件数と思い出が落ちただけで
    // `loadFailed` を立てると、**一覧は正しく取れているのに**
    // 「一覧を読み込めませんでした」が本当の理由（写真.appのライブラリしか
    // 無い等）を覆い隠す。`Promise.all` は最初の1つで諦めるので使わない
    // （ゲート2の指摘）
    let gotSummary = false;
    // 開いている写真の今の日も同じ束で訊く——読み直しで別の日へ移っていたら、日の中身を捨てるのと同じ
    // 描画でビューアを付いていかせる（後から訊くと、古い日を読み終えたビューアが先に隣へ飛ぶ。dev #49）
    // 選択から開いた列の写真も同じ問い合わせで日を取り直す（開いている1枚だけだと、列の残りが古い日のまま）
    const patchSeqAtStart = patchSeqRef.current;
    activeReloadSeqsRef.current.add(patchSeqAtStart);
    const open = viewerPosRef.current;
    const followIds = new Set<number>();
    if (open) {
      const shownId = typeof open.id === "number" ? open.id : viewerItemIdRef.current;
      if (shownId !== null) followIds.add(shownId);
      for (const x of viewerScopeRef.current ?? []) followIds.add(x.id);
    }
    try {
      const [sumR, statsR, memR, openR] = await Promise.allSettled([
        timelineSummary(queryRef.current, filterRef.current),
        getStats(),
        listMemories(),
        followIds.size === 0
          ? Promise.resolve<ScopeItem[]>([])
          : scopeMedia(queryRef.current, filterRef.current, [...followIds]),
      ]);
      // 応答待ちの間に次のリロード（フィルタ切替等）が始まっていたら、古い応答は捨てる
      if (generationRef.current !== gen) return;
      if (statsR.status === "fulfilled") setStats(statsR.value);
      if (memR.status === "fulfilled") {
        setMemories(memR.value);
      } else {
        // **取り直せなかった飾りは捨てる。** ルートを外した直後に
        // `listMemories` だけ転ぶと、**消したはずの写真が並び続ける**
        // ——押せてしまうし、ライブラリの中身について嘘をつく（ゲート1の指摘）。
        //
        // **「一覧が空のときだけ」では足りない**（ゲート2の指摘）: ルートが
        // 2本あって片方を外したなら一覧は空にならないし、`sumR` は
        // **絞り込み後**の一覧なので、検索が0件の回に一度転ぶだけで
        // 中身のあるライブラリの思い出まで消える。転んだら消す、が一番素直
        // ——次に取り直せたときに戻る
        setMemories([]);
      }
      if (sumR.status === "rejected") throw sumR.reason;
      gotSummary = true;
      setSummary(sumR.value);
      setSummaryFor(askedFor);
      setDayItems(new Map());
      loadLight(gen);
      if (openR.status === "fulfilled") {
        // 始めた後に差分が当たった写真は、差分のほうが新しい
        const moves = new Map(
          openR.value
            .filter((x) => (patchedAtRef.current.get(x.id) ?? -1) <= patchSeqAtStart)
            .map((x) => [x.id, x.day_key]),
        );
        // サマリと日の問い合わせは別の読み取りなので、移った先の日がこのサマリにまだ無いことがある。
        // そのときはすぐ取り直す（待たせると、追っていったビューアが5秒後に閉じる。ゲート2）
        const at = viewerPosRef.current;
        const atId = at ? (typeof at.id === "number" ? at.id : viewerItemIdRef.current) : null;
        const to = atId !== null ? moves.get(atId) : undefined;
        if (followViewerTo(moves) && to !== undefined && !sumR.value.some((d) => d.day_key === to)) {
          refreshSummaryRef.current().catch(() => {});
        }
        // まだ一覧に居る写真は、撮影日の差分が届くまで寄せ直さない（上の `viewerHoldRef`）。位置が
        // "first"・"last" のままだと、日の中身が戻った時点で端の写真へ解決してしまうので、見えている写真の
        // id に固定してから待たせる（PR の codex）
        if (to !== undefined && atId !== null) {
          if (at && typeof at.id !== "number") {
            const { dayKey: atDay, id: sentinel } = at;
            setViewer((cur) =>
              cur && cur.dayKey === atDay && cur.id === sentinel ? { dayKey: atDay, id: atId } : cur,
            );
          }
          holdViewer(atId, 1500);
        }
      }
      gotSummaryRef.current += 1;
      setLoadFailed(false);
      setLoadError(null);
      // 飾りが落ちたことも黙らない。ただし**一覧は正しい**ので旗は立てない
      if (statsR.status === "rejected") throw statsR.reason;
      if (memR.status === "rejected") throw memR.reason;
    } catch (err) {
      // **自分が走っている間に誰かが成功していたら、失敗を名乗らない**
      if (
        !gotSummary &&
        generationRef.current === gen &&
        gotSummaryRef.current === wasGotAt
      ) {
        setLoadFailed(true);
        setLoadError(errText(err));
      }
      throw err;
    } finally {
      activeReloadSeqsRef.current.delete(patchSeqAtStart);
      // **追い越されていたら立てない**——新しい方がまだ走っている
      if (generationRef.current === gen) {
        settledRef.current = true;
        setSettled(true);
        // 一覧を取り直せたときだけ（落ちた知らせはもう出ている。二重に言わない）
        if (gotSummary) void pruneVanished();
      }
    }
  }, [pruneVanished, followViewerTo, holdViewer, loadLight]);

  /** サマリ・件数だけを取り直す（日キャッシュは基本的に維持。部分更新の整合回復用）。
   *
   * 取り直したサマリの枚数と、キャッシュ済みの日の実際の件数がズレていたら、
   * その日だけキャッシュを捨てて取り直させる。ズレは
   * 「撮影日が確定して別の日から移ってきた」「メタデータ抽出で検索条件に
   * 合致するようになった」等で起きる。listDayは常にその日の全件を返すので、
   * 「枚数が違う＝キャッシュが古い」は確実に成り立つ */
  const refreshSummary = useCallback(async () => {
    const gen = generationRef.current;
    const askedFor = askedRef.current;
    const [sum, st] = await Promise.all([
      timelineSummary(queryRef.current, filterRef.current),
      getStats(),
    ]);
    if (generationRef.current !== gen) return; // リロードが割り込んだら捨てる
    setSummary(sum);
    setSummaryFor(askedFor);
    // **成功したら失敗の表示を下ろす。** ここは `reloadAll` と同じ骨組みを
    // 取り直している。下ろさないと、1回転んだあと部分更新が何度成功しても
    // 「一覧を出せませんでした」が居座る——次の `reloadAll` まで固まる
    // （ゲート1の指摘）
    gotSummaryRef.current += 1;
    setLoadFailed(false);
    setLoadError(null);
    setStats(st);
    // 枚数の合わない日が出たら、索引を読み直す（写真が入った・移った。「読み込み中の写真」の束は数が動き続けるので見ない）
    // 索引が無い（読めなかった）ときも頼み直す。読んでいる最中なら頼まない——起動の直後、索引が届く前のこの読み直しが
    // 予約して、30 秒後に変わっていない索引をもう一度読んでいた（win2 の実機、PR #367）
    const li = lightRef.current;
    if (
      (!li && lightInflightRef.current === 0) ||
      (li && sum.some((d) => d.day_key !== UNREAD_DAY && (li.days.get(d.day_key)?.length ?? 0) !== d.count))
    ) {
      scheduleLightReload();
    }
    setDayItems((prev) => {
      if (prev.size === 0) return prev;
      const counts = new Map(sum.map((d) => [d.day_key, d.count]));
      let next: Map<number, MediaItem[]> | null = null;
      for (const [dayKey, items] of prev) {
        // **見えている「読み込み中の写真」の束だけは捨てない**。読み込み中は写真が束から出ていくので、この取り直し
        // （2秒ごと）のたびに枚数がずれ、捨てると取り直しが届くまでの1コマ、束が見積もりの枠だけになってタイルが
        // 0枚になった（win2: 束を見ている間 2 秒ごと、PR #352）。取り直しは描画の後の「見えている日」の処理が頼む
        // （`pickStaleDays`）。ほかの日はこれまでどおり捨てる——一覧全体で捨てない形にすると、ビューアや選択の
        // 送りが「読み込み済みの日に無い＝消えた」と読む所と食い違った
        if (keepsWhileRefetching(dayKey, UNREAD_DAY, visibleDaysRef.current, counts.has(dayKey))) continue;
        if (counts.get(dayKey) !== items.length) {
          if (!next) next = new Map(prev);
          next.delete(dayKey);
        }
      }
      return next ?? prev;
    });
  }, [scheduleLightReload]);
  const summaryRefreshTimer = useRef<number | null>(null);
  // サムネイル一括生成中はパッチが大量に届くため、骨組みの再取得は2秒デバウンス
  // （最後のパッチの2秒後に必ず1回走り、最終状態には確実に追従する）
  const scheduleSummaryRefresh = useCallback(() => {
    if (summaryRefreshTimer.current != null) return;
    summaryRefreshTimer.current = window.setTimeout(() => {
      summaryRefreshTimer.current = null;
      refreshSummary().catch(() => {});
    }, 2000);
  }, [refreshSummary]);

  /** ビューアが開いている間、その表示日をキャッシュ間引きから保護する */
  const viewerDayRef = useRef<number | null>(null);

  /** 読めなかった日と、次に頼んでよい時刻（`loadDays`） */
  const failedDaysRef = useRef(new Map<number, number>());

  /**
   * 日の一覧をまとめて取る（`list_days`。1日ずつ取ると、帯を動かしたとき1回の操作で約230回呼んだ）。
   * 重複・世代違いは無視し、キャッシュは見えている日・ビューアの表示日を残して間引く。
   * 読めなかった日は、見えているかに関わらず少し待って2回まで取り直す（ビューアの表示日と前後の先読みの日は
   * 一覧では見えていない）
   */
  const loadDays = useCallback((keys: readonly number[], attempt = 0): void => {
    const now = Date.now();
    // 読めなかった日は、取り直しの時計に任せる（スクロールのたびに頼み直さない）
    // 同じ日は1回だけ（1日が画面に何行も出ていると、行の数だけ並ぶ。日の中身を何度も送らない。PR #367 の codex）
    const want = [...new Set(keys)].filter(
      (d) => !inflightRef.current.has(d) && (failedDaysRef.current.get(d) ?? 0) <= now,
    );
    if (want.length === 0) return;
    for (const d of want) inflightRef.current.add(d);
    const gen = generationRef.current;
    listDays(want, queryRef.current, filterRef.current)
      .then((pairs) => {
        // 世代が替わっていれば何も触らない——読み途中の印は新しい世代の要求のものになっている
        if (generationRef.current !== gen) return; // フィルタ切替等で無効化済み
        for (const d of want) inflightRef.current.delete(d);
        const got = new Set(want);
        // 読めなかった日だけを、まだ見えていれば少し待って取り直す（ほかの日は出す）。理由は1回だけ出す
        const failed = pairs.filter((p) => p.items === null);
        if (failed.length > 0) {
          const firstError = failed.find((p) => p.error)?.error;
          if (firstError) fail(errText(firstError));
          const until = Date.now() + DAY_RETRY_MS;
          for (const p of failed) failedDaysRef.current.set(p.day_key, until);
          if (attempt < 2) {
            window.setTimeout(() => {
              if (generationRef.current !== gen) return;
              // 見えている日に限らず取り直す（ビューアの表示日と前後の先読みの日は、一覧では見えていない）
              const still = failed.map((p) => p.day_key);
              for (const d of still) failedDaysRef.current.delete(d);
              if (still.length > 0) loadDays(still, attempt + 1);
            }, DAY_RETRY_MS);
          }
        }
        // 全部読めなかったなら一覧を組み直さない
        if (pairs.every((p) => p.items === null)) return;
        setDayItems((prev) => {
          const next = new Map(prev);
          for (const p of pairs) if (p.items !== null) next.set(p.day_key, p.items);
          if (next.size > DAY_CACHE_MAX) {
            for (const key of next.keys()) {
              if (next.size <= DAY_CACHE_TRIM_TO) break;
              if (!got.has(key) && key !== viewerDayRef.current && !visibleDaysRef.current.has(key)) {
                next.delete(key);
              }
            }
          }
          return next;
        });
      })
      .catch((e) => {
        if (generationRef.current !== gen) return;
        fail(errText(e));
        // 呼び出しごと失敗した。すぐ頼み直さず（スクロールのたびに同じ失敗を重ねない）、時計が切れたら
        // まだ見えている日とビューアの表示日だけを取り直す（通り過ぎた日は、見えたときに頼む）
        const until = Date.now() + DAY_RETRY_MS;
        for (const d of want) {
          inflightRef.current.delete(d);
          failedDaysRef.current.set(d, until);
        }
        if (attempt < 2) {
          window.setTimeout(() => {
            if (generationRef.current !== gen) return;
            for (const d of want) failedDaysRef.current.delete(d);
            const still = want.filter((d) => visibleDaysRef.current.has(d) || d === viewerDayRef.current);
            if (still.length > 0) loadDays(still, attempt + 1);
          }, DAY_RETRY_MS);
        }
      });
  }, []);
  /** 1日分（ビューアの表示日など）。中身は `loadDays` と同じ道 */
  const loadDay = useCallback((dayKey: number) => loadDays([dayKey]), [loadDays]);

  /** カメラ別の枚数（左ペイン＋パレットの候補）。メタデータ抽出が進むと
   * 増えるため、ライブラリ更新のたびに取り直す */
  /**
   * カメラ一覧の問い合わせの番号（訊いた数と、画面に載せた返事の番号）。先に訊いた返事が
   * 後から着いて、新しい一覧を上書きしないように。**載せた番号より新しければ載せる**——
   * 「最後に訊いたものだけ」にすると、最後の問い合わせが失敗したときに先の成功まで捨てる（PRのcodex）
   */
  const camerasAskRef = useRef(0);
  const camerasShownRef = useRef(0);
  const refreshCameras = useCallback(async () => {
    const asked = ++camerasAskRef.current;
    try {
      const list = await listCameras();
      if (asked > camerasShownRef.current) {
        camerasShownRef.current = asked;
        setCameras(list);
      }
    } catch {
      /* カメラ集計の失敗は無視（次の更新で再試行される） */
    }
  }, []);

  const refreshRoots = useCallback(async () => {
    try {
      const config = await getConfig();
      setConfig(config);
      setRoots(config.library.roots);
      setEditors(config.editors?.apps ?? []);
    } catch {
      /* 設定取得失敗は無視 */
    }
  }, []);

  useEffect(() => {
    refreshRoots();
  }, [refreshRoots]);

  // ライブラリ更新（起動時同期・取り込み・ファイル監視）で骨組みを取り直す。
  // リスナー登録を先に済ませてから初回取得する（登録前にイベントが
  // 発火して取りこぼす競合を防ぐ）。クリーンアップが登録完了より先に走った場合
  // （StrictModeの二重マウント等）もリスナーを漏らさない
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    (async () => {
      // **登録が転んでも下の初回取得へ進む。** ここで例外が上がると
      // `reloadAll` に届かず、`settled` がその起動のあいだ偽のまま固まる——
      // **データも説明も出ない完全な無言**になる（ゲート1の指摘。
      // 隣のリスナーには入れてあるのに、こちらだけ抜けていた）
      const f = await listen("library-updated", () => {
        reloadAll().catch((e) => fail(errText(e)));
        refreshCameras();
        // クラウド判定の覚えも捨てる。OneDriveは「空き容量を増やす」で
        // 実体を後から退避するので、古い「ローカルにある」を信じない
        cloudOnlyRef.current.clear();
      }).catch(() => null);
      if (cancelled) {
        f?.();
        return;
      }
      unlisten = f ?? undefined;
      libraryListenerRef.current = f != null;
      await reloadAll().catch((e) => fail(errText(e)));
    })();
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [reloadAll, refreshCameras]);


  // 起動時の同期が**終わった**合図。`library-updated` とは別に要る——
  // 走査が落ちればそれは一度も出ないので、来ないことを「まだ走っている」と
  // 読むと**永久に無言**になる（ゲート2の指摘）。バックエンドは成功でも失敗でも
  // これを出し、取りこぼした側が後から聞けるよう旗も立てている
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    let poll: number | undefined;
    // **もう落ち着いたか**を、ポーリングを積む側からも読めるように持つ。
    // `poll` を見るだけでは足りない——合図が「登録の直後・問い合わせの応答前」
    // に着くと、`settle` が走った時点で `poll` はまだ `undefined` で、
    // その後に**止める相手のいないポーリングが据えられる**（ゲート2の指摘）
    let done = false;
    /** 走査が**どう終わったか**まで見る。転んだなら「空です」とは言えない */
    const settle = (failed = false) => {
      if (cancelled) return;
      done = true;
      if (poll != null) window.clearInterval(poll);
      poll = undefined;
      // **押せと言った操作が通ったあとは、立て直さない**（ゲート2の指摘）。
      // 合図と旗はバックエンドにも残っていて、遅れて届くことがある
      if (failed && !syncSucceededRef.current) setStartupFailed(true);
      setScanSettled(true);
      // **合図が来たのに一覧を取り直していない筋がある。**
      // `library-updated` の登録が転んでいると、初回の `reloadAll` は走査より
      // 前にDBを読んだきりで、**入ったばかりの写真が画面に出ない**
      // ——空でもないのに空のパネルが出る（ゲート1の指摘）。
      // 登録できたことが確かめられていないときだけ取り直す
      if (!libraryListenerRef.current) {
        reloadAll().catch((e) => fail(errText(e)));
      }
    };
    (async () => {
      // **登録が転んでも先へ進む。** ここで例外が上がると下の問い合わせに
      // 届かず、`scanSettled` がその起動のあいだ偽のまま固まる——
      // つまり**この機能が丸ごと出なくなる**。
      const f = await listen<{ failed?: boolean } | null>(
        "startup-scan-finished",
        (ev) => settle(ev.payload?.failed === true),
      ).catch(() => null);
      if (cancelled) {
        f?.();
        return;
      }
      unlisten = f ?? undefined;
      // **転んだら「終わっていない」に倒す。** 一律に「終わった」と言うと
      // 走査の最中にパネルが出て `scanSettled` の目的が崩れる。
      // リスナーの有無で分けるのも駄目——登録とこの問い合わせは**同じ経路**
      // なので、一度の不調で両方転ぶ。そこで「終わった」に倒すと、
      // **下のポーリングごと飛ばして**索引中のライブラリに
      // 「扱える画像がありません」と言う（ゲート2の指摘）。
      // 偽なら必ず下のポーリングが拾う
      const startup = await startupScanFinished().catch(() => null);
      if (cancelled) return;
      if (startup?.finished) {
        settle(startup.failed);
        return;
      }
      // 応答を待つ間に合図が着いていたら、もう据えない
      if (done) return;
      // **まだ終わっていない。ここから先は必ず自分でも聞きに行く。**
      // リスナーの有無で分けてはいけない——合図は**一度きり**で、
      // 空のライブラリなら数msで出る。登録が間に合わず、しかもこの
      // 問い合わせが転ぶと、`false` を掴んだまま二度と来ない合図を待つ
      // ことになり、この機能が丸ごと出ない（ゲート2の指摘）。
      // 合図が先に来ていれば上で抜けている
      poll = window.setInterval(() => {
        void startupScanFinished()
          // **転んだ1回で「終わった」と言わない。** ここで倒すと、
          // NASの初回走査の最中に一度失敗しただけでパネルが出る。
          // 次の2秒後にもう一度聞けばよい
          .catch(() => null)
          .then((r) => {
            // **終わったら止める。** 片付けはAppのunmountでしか走らないので、
            // 止めないとプロセスの一生ぶん2秒ごとに叩き続ける
            if (r?.finished) settle(r.failed);
          });
      }, 2000);
    })();
    return () => {
      cancelled = true;
      unlisten?.();
      if (poll != null) window.clearInterval(poll);
    };
  }, [reloadAll]);

  // この環境で開けない形式の案内（第7部 段階G-6）。
  //
  // AVIFはデコーダを同梱しているので常に出せるが、HEIC（HEVC）は特許の都合で
  // 同梱していないためOSのデコーダが要る。無い環境ではサムネイルが付かないので、
  // **黙って空欄にせず理由を伝える**。ライブラリにHEICが1枚も無ければ出さない。
  const [heifMissing, setHeifMissing] = useState<number | null>(null);
  const [decoderHelp, setDecoderHelp] = useState(false);
  const platform = usePlatform();
  /** 確認ダイアログ（`confirm.ts`）。開けなかったら知らせて、取り消しと同じに扱う */
  const confirmAction = useCallback(
    (message: string, okLabel: string, kind: "warning" | "info" = "warning"): Promise<boolean> =>
      confirmActionIn(platform, message, okLabel, fail, kind),
    [platform, fail],
  );
  /**
   * 先読みの触り直し（下の [`PRELOAD_TOUCH_MS`] のeffect）を**回してよいか**。
   *
   * **Blinkだけ。** 時間の崖があるのはあちらだけで、WebKitでは同じ `decode()` が
   * 漏れる（理由と実測はeffectのところ）。Tauriで載るBlinkは
   * **WindowsのWebView2だけ**——macOSはWKWebView、LinuxはWebKitGTK。
   *
   * **推測では回さない**（[`useConfirmedPlatform`]）。windows側へ外したときだけ
   * 代償が桁違いに大きいので、答えが来るまでは動かさない
   */
  const touchesPreload = useConfirmedPlatform() === "windows";
  // 動画（第9部）。コンテナはWebViewが扱えても、中のコーデック（HEVC）が
  // OSに無ければ再生は失敗する。しかも `canPlayType` は当てにならない
  // （実測: hvc1 に空を返しながら普通に再生した）ので、**実際に失敗してから**
  // 逃げ道を出す
  const [videoError, setVideoError] = useState(false);
  // 動画を開いた瞬間に1回だけ聞く「これは再生できるか」。
  // クラウドのみ・ファイル欠けを**開く前に**知るためで、これが返るまで
  // `<video>` は出さない（出すと実ファイルを取りに行ってしまう）
  const [videoInfo, setVideoInfo] = useState<VideoStatus | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // 自作の再生バー（VideoBar.tsx）が見る動画。ref だけでは描き直しが起きないので、付け替えのたびに state にも置く
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  /** 動画の音が出ない（消音・音量 0）。ビューアに小さな印を出す（dev #54） */
  const [videoSilent, setVideoSilent] = useState(() => isSilent(loadVideoVolume()));
  // 覚えた音量で始める（dev #54）。`<video>` は動画ごとに作り直され、そのたび既定の最大音量へ戻るので、
  // 付いた時点（自動再生が鳴り出す前）で当てる。**関数は1つに固定する**——描くたびに新しい関数だと
  // React が毎回付け直し、つまみを動かした直後に古い値で上書きしてしまう（ゲート2）
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    setVideoEl(el);
    if (!el) return;
    const v = loadVideoVolume();
    el.volume = v.volume;
    el.muted = v.muted;
    setVideoSilent(isSilent(v));
  }, []);
  // ライブラリの中身は取り込みやルート追加で増える。起動時に1回だけ見ると、
  // 「最初は空だったので黙っていた」まま次の起動まで案内が出ない
  const checkDecoders = useCallback(() => {
    if (localStorage.getItem(DECODER_NOTICE_KEY) === "off") return;
    getDecoderStatus()
      .then((s) => {
        setDecoderHelp(s.help_available);
        setHeifMissing(!s.heif_ok && s.heif_total > 0 ? s.heif_total : null);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    checkDecoders();
  }, [checkDecoders]);


  // 検索ボックスの入力をデバウンスして実クエリへ落とす。
  // 打鍵のたびにIPCを撃たないが、体感で待たされない間隔にする
  useEffect(() => {
    const trimmed = queryInput.trim();
    if (asciiDateTokens(trimmed) === query) return;
    // カーソルの語が値の無いキー（候補で値を選んでいる途中）なら、まだ流さない（`isBareKey`）。**語全体で見る**——
    // カーソルの手前だけで見ると、左の欄やパレットが検索語を `camera:"…"` へ差し替えたのにカーソルが古い位置に
    // 残っていて、まだ `camera:` だと読んで流さなかった（PR #353 の codex）
    const tk = tokenAt(queryInput, searchCaret);
    if (isBareKey(queryInput.slice(tk.start, tk.end))) return;
    // アラビア語の配列の数字（`٢٠١٩`）は、数だけの語に限って ASCII に揃えて渡す——日付として読ませる（direction.ts）
    const t = window.setTimeout(() => setQuery(asciiDateTokens(trimmed)), 160);
    return () => window.clearTimeout(t);
  }, [queryInput, query, searchCaret]);

  // フィルタ・検索クエリの変更で骨組みを読み込み直す（初回はマウント時のeffectが行う）
  const filterInitRef = useRef(true);
  useEffect(() => {
    filterRef.current = filter;
    // **種類は検索語に畳んで持つ**。バックエンドへ渡る経路が一本になるので、
    // 一覧・サマリ・全選択・範囲選択・削除前の確認のどれも取りこぼさない。
    // 「絞り込み中はサムネイル完成の差分でその日を捨て直さない」判断
    // （`applyPatches`）も、種類で絞っているあいだは検索と同じ扱いになる
    queryRef.current = withKind(query, kind);
    askedRef.current = { filter, kind, query };
    if (filterInitRef.current) {
      filterInitRef.current = false;
      return;
    }
    reloadAll().catch((e) => fail(errText(e)));
  }, [filter, query, kind, reloadAll]);

  useEffect(() => {
    refreshCameras();
  }, [refreshCameras]);

  // 検索インデックスの初期構築（既存ライブラリの後追い索引化）の進捗。
  // 構築中は検索結果が不完全になりうるので、その旨をUIに出す
  const [indexProgress, setIndexProgress] = useState<IndexProgress | null>(null);
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    let unlistenCameras: (() => void) | undefined;
    let unlistenOutgoing: (() => void) | undefined;
    let unlistenExport: (() => void) | undefined;
    let unlistenDelete: (() => void) | undefined;
    /** 届いた進捗の知らせの数。下の取り直しの返事が、それより新しい知らせを上書きしないように */
    let progressEvents = 0;
    (async () => {
      const f = await listen<IndexProgress>("index-progress", (ev) => {
        progressEvents += 1;
        // 中断した場合は「終わった」と誤解させないよう表示を残す
        const p = ev.payload;
        if (!cancelled) setIndexProgress(p.building || p.incomplete ? p : null);
      });
      // 書き出しの進捗はステータス行に出す（枚数が多いと数分かかる）
      const exportProgress = await listen<ExportProgress>(
        "export-progress",
        (ev) => {
          const kind = exportKindRef.current;
          if (kind === null) return;
          writeProgress(
            exportLineRef,
            setStatus,
            (kind === "move" ? t.moving : t.exporting)(
              ev.payload.done,
              ev.payload.total,
              ev.payload.name,
            ),
          );
        },
      );
      if (cancelled) exportProgress();
      else unlistenExport = exportProgress;
      // ゴミ箱への移動の進捗。関所が出ているならボタンの文字が受けるので、
      // ここでは触らない。**一覧からのまとめて削除には関所が無い**ので、
      // そのときだけステータス行に出す（数千枚選べる以上、待つ間の手掛かりが要る）
      const deleteProgress = await listen<DeleteProgress>(
        "delete-progress",
        (ev) => {
          if (cancelled) return;
          // 一覧・ビューアからの削除を待っている間の知らせは関所のボタンへ流さない（ゲート2、dev #68）。
          // 返事の後に遅れて届いたぶんは通るが、関所は移動を始めるときに `null` から数え直す
          if (!trashLineRef.current.active) setTrashProgress(ev.payload);
          // 返事の後に届いた知らせは `writeProgress` が落とす（完了の文を上書きしない）。
          // 最後の束のぶんを書かないのは、完了の文までの一瞬「(n / n)」を見せないため
          if (!rejectGateRef.current && ev.payload.done < ev.payload.total) {
            writeProgress(
              trashLineRef,
              setStatus,
              t.rejectGateTrashing(ev.payload.done, ev.payload.total),
            );
          }
        },
      );
      if (cancelled) deleteProgress();
      else unlistenDelete = deleteProgress;
      // 起動のあと、保留の置き直しと突き合わせが送り出しを動かした（§3c）。走査の知らせより後に来る
      const outgoingDone = await listen("outgoing-changed", () => {
        refreshSummary().catch(() => {});
      });
      if (cancelled) outgoingDone();
      else {
        unlistenOutgoing = outgoingDone;
        // 登録の前に出た知らせ（起動の置き直しが速く終わった）は届いていない。一度取り直す
        refreshSummary().catch(() => {});
      }
      const camerasDone = await listen("cameras-updated", () => refreshCameras());
      if (cancelled) camerasDone();
      else {
        unlistenCameras = camerasDone;
        // 開いたときの一覧（上の effect）とこの登録の間に出た数え直しの合図は
        // 届いていない。サムネイルの流れは同じ行を二度は言わないので、
        // 登録できたところで一度取り直す（下の索引の進捗と同じ形。PRのcodex）
        refreshCameras();
      }
      if (cancelled) {
        f();
        return;
      }
      unlisten = f;
      // 構築が速すぎてリスナー登録前に終わる／始まる場合に備えて一度取りに行く。
      // **訊いている間に知らせが届いたら、返事は捨てる**——返事は訊いた時点の状態で、
      // 後から届いた「終わった」より古いことがある。上書きすると、終わったのに
      // 「読み取り中… 0%」が消えなくなる（win の実機で3回中2回。2026-09-27）
      const asked = progressEvents;
      const now = await getIndexProgress().catch(() => null);
      if (
        (now?.building || now?.incomplete) &&
        !cancelled &&
        progressEvents === asked
      )
        setIndexProgress(now);
    })();
    return () => {
      cancelled = true;
      unlisten?.();
      unlistenCameras?.();
      unlistenOutgoing?.();
      unlistenExport?.();
      unlistenDelete?.();
    };
  }, [refreshCameras, refreshSummary]);
  /**
   * 新しい版が出ていないかの知らせ（0.2）。**アプリで唯一の外向き通信**で、
   * 設定で切れる（既定はON・24時間に1回）。
   *
   * 起動の瞬間には走らせない——最初の数秒は起動時同期とサムネイル生成で
   * いちばん忙しく、体感の速さがこのアプリの看板だから。落ちた（繋がらない・
   * 弾かれた・形が違う）ときは**黙って諦める**: 見に行けなかったことは
   * 利用者の用事ではない。
   */
  const [updateFound, setUpdateFound] = useState<UpdateCheck | null>(null);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      checkUpdate(false)
        .then((r) => {
          if (!cancelled && r.newer) setUpdateFound(r);
        })
        .catch(() => {});
    }, 4000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // 索引の構築が終わったらカメラ一覧も揃うので取り直す
  const wasBuilding = useRef(false);
  useEffect(() => {
    const building = indexProgress !== null;
    if (wasBuilding.current && !building) {
      refreshCameras();
      // **握り潰さない。** ここだけ例外を捨てていた。この経路は絞り込み中に
      // しか走らず、そこで転ぶと「一覧を出せませんでした／上の帯に理由が
      // 出ています」が**空の帯**を指すことになる（ゲート1の指摘）
      if (queryRef.current) reloadAll().catch((e) => fail(errText(e)));
    }
    wasBuilding.current = building;
  }, [indexProgress, refreshCameras, reloadAll]);

  // サムネイル完成・メタデータ抽出はレコード単位のpushで届く。
  // バッファにためて150ms間隔でまとめて反映する（イベントの嵐でも再描画は最小限）
  const patchBuffer = useRef<MediaItem[]>([]);
  const patchTimer = useRef<number | null>(null);
  /** 差分を当てる予約の時刻（`performance.now()`。早い予約へ詰めるため） */
  const patchDue = useRef(0);
  /** いま画面で頼んでいる写真（`visibleMissing`）。画面から去ったタイルの写真を降ろすとき、これは外す */
  const visibleAskRef = useRef<ReadonlySet<number>>(new Set());
  // 空のタイルの待ち合わせ（`gridThumbs.ts`）。働き手の知らせ（`media-updated`）で起こす
  // 画面から去ったタイルの写真を降ろす。**いま画面で頼んでいる写真は外す**——同じ写真のタイルが作り直された・
  // 上の「◯年前の今日」の帯に出ている（帯はタイルの待ち合わせを使わない。PR #356 の /code-review）
  const [gridWaiters] = useState(
    () =>
      new BlankWaiters((ids) => {
        const keep = visibleAskRef.current;
        const drop = ids.filter((id) => !keep.has(id));
        if (drop.length > 0) demoteThumbnails(drop).catch(() => {});
      }),
  );
  const applyPatches = useCallback(
    (patches: MediaItem[]) => {
      // 待っている空のタイルを起こす（URL が変わらない終わり方でも問い直させる）。検索中に日が動いて下の差し替えが
      // 当たらない写真も、id で起こすので問い直せる
      gridWaiters.notify(patches.map((p) => p.id));
      // どの写真の差分をいつ当てたか（`reloadAll` が古い答えで引き戻さないように）。覚えるのはビューアで
      // 追う写真だけで足りるが、見分けるより全部書くほうが安い。表が育ちすぎたら古い回だけ捨てる——
      // 走っている読み直しが見るのは、それぞれが始めた回より後だけ。**いちばん古い読み直しの回より前**を
      // 捨てる（回の数で切ると、長い読み直しの最中に要る印まで捨てうる。PR の codex）
      const seq = ++patchSeqRef.current;
      if (patchedAtRef.current.size > 5000) {
        const keepFrom = Math.min(seq, ...activeReloadSeqsRef.current);
        for (const [id, at] of patchedAtRef.current) {
          if (at <= keepFrom) patchedAtRef.current.delete(id);
        }
      }
      for (const p of patches) patchedAtRef.current.set(p.id, seq);
      const filter = filterRef.current;
      // 検索中は「その項目が結果に含まれるか」をフロント側で判定できない。
      // 表示中の項目の差し替え（サムネイル完成）だけを行い、日の捨て直しはしない
      // （判定できないまま捨てると、生成のたびにシマー→再取得を繰り返す）。
      // 件数・日付の骨組みはデバウンスされたサマリ再取得が追従させる
      // 送り出し（§3c）も同じ: 置いてあるかは項目に載っていない
      // 種類の絞り込み（`kind:` として検索語に畳まれる）はここでは検索に数えない——種類は項目から判定できる
      // （`shownUnder`）。数えると、日が移った項目が古い日に残り、ビューアが追っていった先に居ない（PR の codex）
      const kind = askedRef.current.kind;
      const searching = askedRef.current.query !== "" || filter === "outgoing";
      setDayItems((prev) => {
        let next: Map<number, MediaItem[]> | null = null;
        const current = () => next ?? prev;
        for (const p of patches) {
          if (searching) {
            const arr = current().get(p.day_key);
            const idx = arr?.findIndex((it) => it.id === p.id) ?? -1;
            if (arr && idx >= 0) {
              if (!next) next = new Map(prev);
              const copy = arr.slice();
              copy[idx] = p;
              next.set(p.day_key, copy);
            }
            continue;
          }
          // ★（または⚑）のみ表示中、その印が無い項目は表示対象外。
          // 読み込み済みの日に古い姿が残っていれば外すだけで、日の再取得はしない
          // （サムネイル完成イベントは印の有無に関わらず届くため、ここで日を
          //  捨てると可視日が生成のたびにシマー→再取得を繰り返してしまう）
          const shown = shownUnder(filter, kind, p);
          const arr = current().get(p.day_key);
          const idx = arr?.findIndex((it) => it.id === p.id) ?? -1;
          if (arr && idx >= 0 && shown) {
            // その日に載っている: 差し替えるだけ
            if (!next) next = new Map(prev);
            const copy = arr.slice();
            copy[idx] = p;
            next.set(p.day_key, copy);
            continue;
          }
          // 旧い日（または表示対象外になった項目）の残骸があれば除去する
          for (const [key, items] of current()) {
            if (key === p.day_key && idx >= 0 && shown) continue;
            const i = items.findIndex((it) => it.id === p.id);
            if (i >= 0) {
              if (!next) next = new Map(prev);
              const copy = items.slice();
              copy.splice(i, 1);
              next.set(key, copy);
              break;
            }
          }
          // 宛先の日が読み込み済みなのに載っていない（日付が移ってきた）:
          // その日を捨てて再取得させる
          // 束が見えている間は、新しく入った写真（外からのコピー）で束を捨てない（1コマ空くので。PR #352）。
          // 骨組みの取り直しで枚数がずれれば、描画の後の「見えている日」の処理が取り直す
          if (
            shown &&
            arr &&
            idx < 0 &&
            !keepsWhileRefetching(p.day_key, UNREAD_DAY, visibleDaysRef.current, true)
          ) {
            if (!next) next = new Map(prev);
            next.delete(p.day_key);
          }
        }
        return next ?? prev;
      });
      // 開いている写真の日が移ったら、ビューアも付いていく（dev #49）。検索中・送り出しでは、移った先で
      // 結果に入るかをここで判定できないので追わない（今までどおり寄せる）。★・⚑ で絞っていて印が無いなら
      // 一覧から外れるのが正しい
      // 検索語と送り出しでは、移った先で結果に入るかをここで判定できないので追わない
      if (!searching) {
        const moves = new Map<number, number>();
        for (const p of patches) if (shownUnder(filter, kind, p)) moves.set(p.id, p.day_key);
        // 追っていった先の日をすぐ並べる。2秒待つと、その間ビューアは何も出せない（動画なら止まる）
        if (followViewerTo(moves)) refreshSummary().catch(() => {});
      }
      // 思い出バナーのサムネイル品質も追従させる
      setMemories((prev) => {
        const byId = new Map(patches.map((p) => [p.id, p]));
        let changed = false;
        const out = prev.map((m) => {
          const p = byId.get(m.item.id);
          if (p && p.day_key === m.item.day_key) {
            changed = true;
            return { ...m, item: p };
          }
          return m;
        });
        return changed ? out : prev;
      });
      // 骨組み（日ごとの枚数・カレンダーの代表サムネイル品質）をデバウンス追従させる。
      // 日移動の検知に加え、代表サムネイルのキャッシュバスティングにも必要
      scheduleSummaryRefresh();
    },
    [scheduleSummaryRefresh, followViewerTo, refreshSummary],
  );

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    const flush = () => {
      if (patchTimer.current != null) window.clearTimeout(patchTimer.current);
      patchTimer.current = null;
      const patches = patchBuffer.current;
      patchBuffer.current = [];
      if (patches.length > 0) applyPatches(patches);
    };
    // `ms` 後に当てる。もう予約があって、それより早ければそのまま（遅い予約は早いほうへ詰める）
    const schedule = (ms: number) => {
      const due = performance.now() + ms;
      if (patchTimer.current != null && patchDue.current <= due) return;
      if (patchTimer.current != null) window.clearTimeout(patchTimer.current);
      patchDue.current = due;
      patchTimer.current = window.setTimeout(flush, ms);
    };
    listen<MediaItem>("media-updated", (ev) => {
      // サムネイルが出来た知らせは、その写真の 4x4 の色も運ぶ（日の一覧は読み直されない。`tinyPx.ts`）
      rememberTiny(ev.payload.id, ev.payload.rev, ev.payload.tiny);
      // 回した・撮影日が動いた写真は、索引の形と合わなくなる（`changesLightLayout`）
      if (changesLightLayout(lightRef.current, ev.payload)) scheduleLightReload();
      patchBuffer.current.push(ev.payload);
      // ビューアで見ている写真の差分は、まとめずにすぐ当てる——撮影日が変わったなら、待っている
      // ビューアをすぐ付いていかせる（150ms まとめると、その間ビューアは「読み込み中…」。dev #49）
      if (ev.payload.id === viewerItemIdRef.current || ev.payload.id === viewerHoldRef.current?.id) {
        flush();
        return;
      }
      // **空のタイルが待っている写真なら 32ms で当てる**（150ms まとめると、出来たサムネイルを頼み直すまで平均
      // 約100ms 灰色のまま待った。win2 の内訳: 1枚の灰色 約220ms のうち約100ms）。起こすのは差し替えと同じ
      // 描画で（`applyPatches`）——先に起こすと、タイルは古い URL・古い日で頼み直し、1枚を2回読んだり、撮影日が
      // 動いた写真で頼み直しが回り続けた。次のコマ（rAF）にすると、最小化した窓では止まって知らせが溜まり続け、
      // 動いていると1秒に60回一覧を組み直した（PR #356 の /code-review）。タイマーなら背景でも進み、約30回まで
      schedule(gridWaiters.isWaited(ev.payload.id) ? 32 : 150);
    }).then((f) => {
      // クリーンアップが先に走っていたら即解除する（リスナーの取り残し防止）
      if (cancelled) {
        f();
      } else {
        unlisten = f;
      }
    });
    return () => {
      cancelled = true;
      unlisten?.();
      // 溜まった差分は捨てずに当てる（待っている空のタイルを起こし損ねない。PR #356 の /code-review）
      flush();
    };
  }, [applyPatches, gridWaiters, scheduleLightReload]);

  // 埋め役が前の版のサムネイルに 4x4 の色を埋めた（`tinyPx.ts`）。先に読んで覚えた日は読み直されないので、
  // 届いた色を覚えて一覧を描き直す（PR #366 の codex）。知らせは 64 枚ずつ、多くても 1 秒に 1〜2 回
  const [, setTinyGen] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    listen<{ id: number; rev: number; tiny: string }[]>("tiny-filled", (ev) => {
      for (const it of ev.payload) rememberTiny(it.id, it.rev, it.tiny);
      setTinyGen((g) => g + 1);
    }).then((f) => {
      if (cancelled) f();
      else unlisten = f;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const onSync = useCallback(async () => {
    setBusy(true);
    try {
      const stats = await syncNow();
      // **走査が通った時点で下ろす。** ここより後ろに置くと、件数や思い出の
      // 取り直しが転んだだけで（`reloadAll` はそれを投げ直す）下ろす行に
      // 届かず、**成功した再スキャンの後も案内が居座る**（ゲート1の指摘）。
      // 起動時の同期が転んだ話を出し続けると、本当の理由（写真.appの
      // ライブラリしか無い等）に一生辿り着けない
      syncSucceededRef.current = true;
      setStartupFailed(false);
      // 見つからないフォルダを訊き直す（USB メモリを差し込んでから押した、が典型）。
      // **飛んでいる問い合わせには相乗りしない**——再スキャンより前に出た問いの答えは、
      // 差し込む前の「無い」かもしれない。
      // **「あとで」は新しい答えが来てから忘れる**——押した再スキャンの答えは、同じ
      // 顔ぶれでも言い直す（戻ってまた消えたフォルダが黙ったままにならないように）
      emptyReasonInFlight.current = null;
      forgetLaterOnNextAnswer.current = true;
      setScanGeneration((g) => g + 1);
      await reloadAll();
      setStatus(t.syncDone(stats.added, stats.changed, stats.removed));
    } catch (e) {
      fail(errText(e));
    } finally {
      setBusy(false);
    }
  }, [reloadAll]);

  /**
   * 新しく現れたドライブを受ける口（dev #36）。ポーリングの effect は1回しか張らないので、
   * 最新の `reloadAll` などを掴むために ref 越しに呼ぶ
   */
  const onDrivesAddedRef = useRef<(paths: string[]) => Promise<boolean>>(
    async () => false,
  );
  /** 返すのは「まだ見えないフォルダがあったか」（見張りが次の回に訊き直す） */
  onDrivesAddedRef.current = (paths) =>
    scanRootsOnDrives(paths)
      .then(async (r) => {
        if (r.roots > 0) {
          // 手動の再スキャンと同じ後始末: 見つからないフォルダを訊き直し、一覧を取り直す
          emptyReasonInFlight.current = null;
          forgetLaterOnNextAnswer.current = true;
          setScanGeneration((g) => g + 1);
          await reloadAll();
          // **何か変わったときだけ言う**——差すたびに「0 件」と言うと、同じ時に終わった
          // 再スキャンや取り込みの知らせを上書きしてしまう（#162 のゲート2）
          if (r.added + r.changed > 0)
            setStatus(t.drivesReturnedScanned(r.added, r.changed));
        }
        return r.pending > 0;
      })
      // 読めなかったら黙る（再スキャンを押せば同じことができる）
      .catch(() => false);

  // ドライブ一覧を5秒間隔でポーリング（USB挿抜をOS固有APIなしで検知）
  useEffect(() => {
    let stopped = false;
    /**
     * 前に見たドライブ。**最初の一覧は基準にするだけ**——起動した時に挿さっていたドライブは
     * 起動時の走査が読むので、ここで「新しく現れた」と言わない
     */
    let seen: Set<string> | null = null;
    /**
     * 訊くドライブの待ち行列: 新しく現れたドライブ → 残りの回数。**回数に上限を持つ**（見えないまま
     * 差さっているドライブを、ずっと訊き続けない）。**1度に1つの問いしか出さない**——FAT32・exFAT は
     * 中を全部読むので5秒を超えることがあり、重ねて出すと同じ全走査が走査の鍵の後ろに並ぶ
     * （#162 の codex、7周目）
     */
    const queue = new Map<string, number>();
    let inFlight = false;
    const load = async () => {
      try {
        const list = await listDrives();
        const now = new Set(list.map((d) => d.path));
        for (const p of queue.keys()) if (!now.has(p)) queue.delete(p);
        if (seen !== null && !stopped) {
          // **ネットワークのドライブは渡さない**（つながり直すたびに全部を読み直さない。
          // 取り込み元の一覧もネットワークには勝手に触らない）
          for (const d of list)
            if (d.kind !== "network" && !seen.has(d.path) && !queue.has(d.path))
              queue.set(d.path, 3);
          if (!inFlight && queue.size > 0) {
            const ask = [...queue.keys()];
            inFlight = true;
            void onDrivesAddedRef.current(ask).then((pending) => {
              inFlight = false;
              // どのドライブが見えなかったかは分からないので、訊いたもの全部を同じに扱う。
              // **全部見えたら行列から外す**——読み直しはフォルダの更新時刻を記録しないので、
              // 続けると同じフォルダを毎回列挙し直す（#162 の codex、3周目）
              for (const p of ask) {
                const left = (queue.get(p) ?? 1) - 1;
                if (pending && left > 0) queue.set(p, left);
                else queue.delete(p);
              }
            });
          }
        }
        seen = now;
        // 中身が同じなら参照を変えない。5秒ごとに新しい配列を入れると
        // アプリ全体が再描画され、取り込みウィザードの状態まで揺れる
        if (!stopped)
          setDrives((prev) =>
            prev.length === list.length &&
            prev.every(
              (d, i) =>
                d.path === list[i].path &&
                d.label === list[i].label &&
                d.kind === list[i].kind &&
                d.dcim_path === list[i].dcim_path,
            )
              ? prev
              : list,
          );
      } catch {
        /* ドライブ列挙失敗は無視（次のポーリングで再試行） */
      }
    };
    load();
    const timer = window.setInterval(load, 5000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  /** ウィザードからのエラー通知。毎レンダで作り直すと向こうのeffectが再実行される */
  // **ウィザードの失敗も同じ道へ。** 前は `status` だったので、
  // **ウィザード自身が張る scrim の下**に出ていた——言っても届かない
  const onWizardError = useCallback((message: string) => fail(message), [fail]);

  /**
   * 「まだ写真がありません」と言ってよい状態か。
   *
   * 絞り込みの結果0件・読み込み途中・起動時の走査の途中は**どれも違う**。
   * 判定は**ここ1か所**に置く——出す条件と聞く条件がずれると、
   * 古い理由が新しい一覧の上に出る
   */
  const canSayEmpty =
    settled &&
    !loadFailed &&
    scanSettled &&
    // **`busy` の間は言わない。** `scanSettled` が覆うのは**起動時の走査だけ**
    // （旗は一度きり）。フォルダの追加・再スキャン・ルートの削除は同期で
    // 走査するので、20万件のNASを足した人は、その数分のあいだ
    // 「フォルダがまだ設定されていません…写真のあるフォルダを選んでください」
    // を見続けることになる——**いま選んだところ**なのに（ゲート2の指摘）
    !busy &&
    !filtering &&
    summary.length === 0;
  /**
   * 一覧が空で、しかも**なぜ空かをまだ言えない**か。
   *
   * 起動時の走査の最中、理由を聞いている最中、読み込みに失敗したとき。
   * カレンダーは自前で「写真がありません」と出すので、ここで止めないと
   * **索引の途中のライブラリに向かって断定する**——グリッド側には同じ文言が
   * 無いので、カレンダーだけが元の無言（に見える断定）へ戻る（ゲート2の指摘）。
   * 絞り込んで0件は**正当に**「写真がありません」なので、そちらは残す
   */
  const unsureWhyEmpty =
    summary.length === 0 &&
    // `busy` もここで見る。`canSayEmpty` が偽になる描画では `emptyReason` が
    // まだ残っている（消すのは描画の後の効果）ので、両方偽になる1フレームだけ
    // カレンダー自前の「写真がありません」が出てしまう（ゲート2の指摘）。
    // **`!filtering` の内側に置く**——絞り込んで0件は正当に「写真がありません」
    // なので、走査中でもそちらを消さない（上の規則。ゲート1の指摘）
    (loadFailed ||
      (!filtering &&
        (busy || !settled || !scanSettled || emptyReason == null)));
  /**
   * 一覧の代わりに何か言う枠を出してよいか。
   *
   * **失敗も黙らない**——ただし言うことが違う。空だと分かっているなら理由、
   * 読めなかっただけなら「出せませんでした」。`0 件` だけの画面に
   * 戻さないのがこのPRの主題なので、失敗でパネルごと消すのは筋が違う
   * （ゲート1の指摘）
   */
  const showEmptyPanel =
    (canSayEmpty && emptyReason != null) ||
    // **「一覧が空」は要る**——5万枚が並んでいる最中に取り込みの
    // `library-updated` で走った `reloadAll` が1回転んでも、`summary` は
    // 正しいまま残っているので、一覧を消して差し替えてはいけない。
    // **絞り込み中かどうかは要らない**——「出せませんでした」はライブラリが
    // 空かどうかとは別の話で、絞り込みを理由に黙る筋が無い。付けていたせいで、
    // 絞り込み中に読み込みが転ぶと、カレンダーも消えパネルも出ない
    // **文字が1つも無い枠**になっていた（どちらもゲート2の指摘）
    (settled && loadFailed && summary.length === 0);
  /**
   * **絞り込んで0件**で、そう言ってよいか（pictkura-dev `plan.filter-empty.md`、案B）。
   *
   * `canSayEmpty` とは**別の旗**にする——あちらは「ライブラリが空」の断定で、理由の問い合わせ
   * （`emptyReason`）と見つからないフォルダの知らせの抑止がそれに乗っている。混ぜると、
   * 絞り込んだだけで空のライブラリの理由を聞きに行き、知らせも消える。
   *
   * `settled` は見ない——見出しは `summaryFor`（いま出ている答えが問うた絞り込み）から組むので、
   * 次の答えを待つ間も、出ている答えについて正しいことしか言わない。読み込みの失敗は上の
   * 「出せませんでした」に任せる。取り込み・走査・索引の途中は、あとで増えうるので一言添える
   * （`busy` は見ない。削除・書き出しでも立つ）
   */
  const filterEmpty =
    !showEmptyPanel &&
    !loadFailed &&
    summary.length === 0 &&
    summaryFor !== null &&
    (summaryFor.filter !== "all" || summaryFor.kind !== "all" || summaryFor.query !== "");
  // 一言は取り込み・索引の合図だけで決める——`busy` は削除・書き出しでも立つ（ゲート2）
  const filterEmptyMayGrow = !scanSettled || indexProgress?.building === true;
  /**
   * パネルの見出し。**本文と食い違わせない。**
   *
   * 「まだ写真がありません」は**空だという断定**なので、
   * 「見つからない」「開けない」——つまり**写真は在るかもしれないのに
   * 場所に届いていない**——ときに出すと嘘になる。TCCで `~/Pictures` を
   * 拒否されている人は、1万枚あって許可を1つ与えるだけなのに
   * 「空です」と言われることになる（ゲート2の指摘）
   */
  const emptyTitle = () => {
    if (loadFailed) return t.emptyTitleFailed;
    // **転んで終わった走査の後ろでは、空だと断定しない**（本文と揃える）
    if (startupFailed) return t.emptyTitleStartupFailed;
    const r = emptyReason;
    if (r == null) return t.emptyTitleChecking;
    // **諦めた場所は「確かめています」より先に言う。** あちらは放っておけば
    // 変わるが、こちらは変わらない——利用者が動かない限り戻らない
    if (r.stalled.length > 0) return t.emptyTitleStalled;
    if (r.checking) return t.emptyTitleChecking;
    if (r.missing.length > 0) return t.emptyTitleMissing;
    if (r.unreadable.length > 0) return t.emptyTitleUnreadable;
    return t.emptyTitle;
  };

  /** パネルに出す本文。旗の優先順は「利用者が次に何をするか」の順 */
  const emptyMessage = () => {
    if (loadFailed) return t.emptyLoadFailed;
    // **同期が最後まで終わっていない。** 理由の旗より先に言う——
    // 走査が落ちたなら、直下を読んだ結果が何であれ**一覧は当てにならない**
    if (startupFailed) return t.emptyStartupFailed;
    // **見出しと揃える。** 理由がまだ無いのに「無い」と断定しない
    // （見出しは `emptyTitleChecking` に落ちる。ゲート1の指摘）
    if (emptyReason == null) return t.emptyChecking;
    const r = emptyReason;
    // **返事が来ないまま見切った場所は名指しする。** ここまで来ると
    // バックエンドはそのフォルダをもう探らないので、「確かめている途中です」は
    // 見てもいないことを言い続けることになる（`root_probes` を見よ）
    if (r.stalled.length > 0) return t.emptyStalled(nameList(r.stalled));
    // **確かめ終わっていないなら、まずそれを言う。** 旗が1つも立って
    // いないのは「何も無い」ではなく「まだ見ていない」
    if (r.checking) return t.emptyChecking;
    if (r.noRoots) return t.emptyNoRoots;
    if (r.missing.length > 0) return t.emptyMissing(nameList(r.missing));
    if (r.unreadable.length > 0) {
      const say =
        platform === "macos"
          ? t.emptyUnreadableMac
          : platform === "windows"
            ? t.emptyUnreadableWin
            : t.emptyUnreadableOther;
      // **切ったぶんは数で言う**（走査は先頭3件しか控えていない）
      return say(nameList(r.unreadable, r.unreadableTotal));
    }
    // **ルートそのものがライブラリ**なら、そちらが先。覆らない事実で、
    // しかも直せるのは利用者だけ（フォルダを選び直す）
    // **どのアプリのライブラリかで案内が変わる。** iCloudの話が本当なのは
    // 現行の写真.appのときだけで、iPhoto・Apertureのライブラリは中身が手元に
    // ある——持ち出すと在りかを取り違えさせる（ゲート1の指摘）
    if (r.rootIsPackage)
      return r.rootPackageLegacy
        ? t.emptyRootIsManagedLibrary
        : t.emptyRootIsPackage;
    // **除外が先。** 「写真.appのライブラリのほかに見つかりません」は
    // **排他の主張**なので、除外で飛ばしたものがあるなら嘘になる——
    // `~/Pictures` に写真ライブラリと `.秘密写真/`（中身はJPEG）が並ぶと、
    // 写真は在るのに「ほかに無い」と言い、`pictkura.toml` の話にも
    // 辿り着けない（ゲート2の指摘）。除外の文言なら名前を挙げて設定へ導ける
    if (r.excluded.length > 0)
      return t.emptyAllExcluded(nameList(r.excluded, r.excludedTotal));
    if (r.photoLibrary)
      return r.photoLibraryLegacy
        ? t.emptyManagedLibrary
        : t.emptyPhotoLibrary;
    return t.emptyNothingHere;
  };
  /**
   * 名前の一覧を1文へ。**3件で切って、切ったことを言う**。
   *
   * 外付けを4台ぶらさげている人が全部外して起動すると、一番効くはずの文が
   * パスの羅列で読めなくなる（ゲート2の指摘）。**黙って落とさない**のが条件で、
   * 落としたぶんは「ほか2件」と数で言う。
   *
   * `total` は**手元の名前より多いことがある**——除外の一覧はバックエンドが
   * 3件で切って持ってくるので、数だけ別に受け取る（同）
   */
  const nameList = useCallback(
    (names: string[], total = names.length) => {
      // つなぎ方は `joinConditions` に1つだけ置く。**引くのは「出した数」**——
      // `3` を引くと、名前が畳まれて1件しか来ていない（6つのルートの
      // `Lightroom Catalog/` など）ときに数が合わない（ゲート2の指摘）
      return joinConditions(isolateEach(names), t.listSeparator, t.listLastSeparator, t.andMore, total);
    },
    [t],
  );

  /**
   * **まだ返ってきていない問い合わせ**。次の問い合わせはこれに相乗りする。
   *
   * バックエンドは**ルートごとに独立して探る**ようになった（`lib.rs` の
   * `root_probes`）ので、刺さった1本が他のルートの答えを止めることはない。
   * それでも相乗りは要る——飛んだ `invoke` は取り消せず（effectのcleanupは
   * `alive` を倒すだけ）、同じ状況を何度も聞けば**そのたびに往復が増える**。
   *
   * 相乗りにすれば、**同じ状況を何度聞いても飛ぶのは1本**。刺さったルートの
   * ぶんはバックエンド側でも1本に畳まれている（同じ場所へ2本目を飛ばさない）。
   */
  const emptyReasonInFlight = useRef<Promise<EmptyLibraryReason> | null>(null);
  /** 相乗りつきの問い合わせ。飛んでいるものがあれば、それを待つ */
  const askEmptyReason = useCallback(() => {
    const flying = emptyReasonInFlight.current;
    if (flying) return flying;
    const asked = getEmptyLibraryReason();
    emptyReasonInFlight.current = asked;
    // **転んだときも忘れる。** ここで `finally` を継ぐと、その派生した約束が
    // 誰にも掴まれずに転んで unhandled rejection になる
    const forget = () => {
      if (emptyReasonInFlight.current === asked) emptyReasonInFlight.current = null;
    };
    void asked.then(forget, forget);
    return asked;
  }, []);

  /**
   * **ルートの顔ぶれが変わったら、刺さったままの問い合わせを忘れる。**
   *
   * 相乗りだけだと、返ってこない約束にぶら下がり続けて画面が「確認しています」の
   * まま固まる。バックエンドは3秒で見切って返すので普段は起きないが、
   * **問い合わせそのものが返らない筋**（プールが詰まる等）では効く。
   *
   * 見るのは**ルートそのものの変化**。死んだルートを外せばここが動くので、
   * そのときちょうど1本飛ぶ。外していないなら聞き直しても答えは変わらないし、
   * 落ちていた共有が戻ったのなら**刺さっていた `read_dir` の方が返ってくる**
   * ——バックエンドの印がそこで消え、次の1本が本当の理由を持ってくる。
   *
   * **この effect は下の問い合わせより前に置くこと。** Reactは宣言順に走るので、
   * 同じコミットでルートが変わって `canSayEmpty` が立つとき、先に忘れておかないと
   * 下の `ask` が古い約束に相乗りしてしまう。
   */
  const askedForRoots = useRef<string | null>(null);
  useEffect(() => {
    const now = roots.join("\u0000");
    if (askedForRoots.current === now) return;
    askedForRoots.current = now;
    emptyReasonInFlight.current = null;
  }, [roots]);

  // 一覧が空になったときだけ理由を聞く。空でなくなったら忘れる
  useEffect(() => {
    if (!canSayEmpty) {
      setEmptyReason(null);
      return;
    }
    // **発火の瞬間にもう一度見る。** `canSayEmpty` はこの描画の値で、
    // 絞り込みが変わった直後は既に古い（上の `settledRef` の説明）
    if (!settledRef.current) return;
    let alive = true;
    let retry: number | undefined;
    /** 何回目の問い合わせか。**古い応答に新しい答えを上書きさせない** */
    let attempt = 0;
    /** 確かな答え（`checking` でないもの）が届いた。もう聞き直さない */
    let finished = false;
    /** 旗が1つも立っていない＝「まだ確かめている途中」。**「無い」ではない** */
    const stillChecking = {
      noRoots: false,
      missing: [],
      unreadable: [],
      unreadableTotal: 0,
      excluded: [],
      excludedTotal: 0,
      photoLibrary: false,
      photoLibraryLegacy: false,
      rootIsPackage: false,
      rootPackageLegacy: false,
      checking: true,
      stalled: [],
      checkingRoots: [],
    };
    /**
     * 理由を1回聞く。**「確かめている途中」で終わらせない。**
     *
     * バックエンドは探りを3秒で見切って `checking` を返すが、その返事の後ろには
     * **待っている問い合わせが無い**ので、放っておくとその文言のまま固まる
     * ——先に走っていた探りが1秒後に返っても、画面は直らない（ゲート2の指摘）。
     * 数回だけ聞き直す。回数を切るのは、本当に刺さっているときに
     * 永久に叩き続けないため。
     *
     * **ただし「応答がありません」で終わらせない。** そちらは確かな答えだが
     * **変わりうる**——共有が戻れば刺さっていた探りが返り、印が消える。
     * 聞き直さないと、直ったのに画面が「応答がありません」のまま残る
     * （ゲート2の指摘）。刺さっているルートは触りに行かず数ミリ秒で返って
     * くるので、**間を空けて聞き続けても安い**
     */
    const ask = (left: number) => {
      if (!alive || finished) return;
      const mine = ++attempt;
      /** この回の応答・見切りが、いまも画面に反映してよいものか */
      const fresh = () => alive && !finished && mine === attempt;
      // **この1回から積む聞き直しは1本まで。** 応答が5秒の見切りより後に
      // 届くと（サムネイル生成で本流が詰まると起きる）、見切りと応答の
      // **両方**が次を積み、`retry` は最後の1本しか覚えていないので
      // 取りこぼした側が片付けをすり抜けて、効果を畳んだ後に1回叩く
      // （ゲート2の指摘）
      let continued = false;
      /** ゆっくり聞き直す側（「応答がありません」が消えるのを待つ） */
      let watching = false;
      const again = () => {
        if (continued || !fresh()) return;
        // **見張りは回数を減らさない。** 共有が戻るまで何分かかるかは
        // 分からないし、刺さったルートは触らずに返ってくる（実測2ms）
        if (watching) {
          continued = true;
          retry = window.setTimeout(() => ask(left), 15000);
          return;
        }
        if (left <= 0) return;
        continued = true;
        retry = window.setTimeout(() => ask(left - 1), 2000);
      };
      // **返ってこない筋にも答えを出す。** 切れたSMB/NFSのルートでは
      // `read_dir` がマウントのタイムアウトぶん返らず、`catch` は呼ばれない
      // ——`emptyReason` が `null` のままなので、**無言の `0 件` に逆戻り**する。
      // ネットワークのフォルダこそ、この機能が説明したい相手。
      //
      // **見切りは「文言を出す」だけ。次は投げない。**
      // 投げると、前の問い合わせが返る前にもう1本が飛ぶ——往復が増えるだけで
      // 答えは早くならない。次を投げるかは**前のが返ってから**決める
      const giveUp = window.setTimeout(() => {
        if (!fresh()) return;
        setEmptyReason(stillChecking);
      }, 5000);
      // 次を投げるかどうかは、**前のが返ってから**決める
      let wantMore = false;

      askEmptyReason()
        .then((r) => {
          if (!alive || finished) return;
          if (!r.checking && r.stalled.length > 0) {
            // **応答が無いと分かった。ただし、それは変わりうる。**
            // 共有が戻れば刺さっていた探りが返り、印が消える——次の1本が
            // 本当の理由を持ってくる。文言は出しつつ、ゆっくり見張り続ける
            setEmptyReason(r);
            watching = true;
            wantMore = true;
            return;
          }
          if (!r.checking) {
            // **確かな答えは、古い回のものでも捨てない。**
            // 連鎖は6回・約30秒で尽きるが、切れたSMB共有では1本目が
            // それより後に `unreadable` を返してくる——**それが唯一の答え**
            // なのに、回番号で切ると「確認しています」のまま固まる
            // （ゲート1の指摘）。新しい確かな答えが先に着けば `finished` が
            // 立っているので、上書きの向きは狂わない。
            //
            // **連鎖も畳む**: 積んである聞き直しを残すと、その5秒の見切りが
            // いま出したばかりの本当の理由を塗り潰す（ゲート2の指摘）
            setEmptyReason(r);
            finished = true;
            if (retry != null) window.clearTimeout(retry);
            retry = undefined;
            return;
          }
          // 「まだ確かめている途中」を塗るのは、自分の回のときだけ
          if (!fresh()) return;
          setEmptyReason(r);
          wantMore = true;
        })
        // **聞けなくても無言に戻らない。** 表示は `emptyReason` が入って
        // いることを条件にしているので、ここで捨てると `0 件` だけの画面へ
        // 逆戻りする——このPRが消そうとしている当のもの。
        // 転んだ1回で終わらせないのも同じ理由で、健康な `~/Pictures` でも
        // 呼び出しが一度失敗しただけで「確かめている途中です」に固まる
        .catch(() => {
          if (!fresh()) return;
          setEmptyReason(stillChecking);
          wantMore = true;
        })
        .finally(() => {
          window.clearTimeout(giveUp);
          // **返ってきてから次を投げる。** 返ってこないまま連鎖が終われば
          // 「確認しています」で止まるが、それは正直な状態で、
          // 「再スキャン」やルートの追加・削除で効果ごと張り直される
          if (wantMore) again();
        });
    };
    ask(5);
    return () => {
      alive = false;
      if (retry != null) window.clearTimeout(retry);
    };
  }, [canSayEmpty, askEmptyReason]);

  // ウィザードを開く。startPath指定時（ドライブクリック）はそのフォルダから始める。
  // 同じパスで開き直されても中身を読み直せるよう、要求ごとに番号を進める
  const openWizard = useCallback((startPath?: string, fromPending = false) => {
    // **関所（ごみ箱の直前の確認）の裏には開かない**（2026-09-08）。
    // 関所は `z-index: 350`、ウィザードは 200 なので、**開いても見えない面が
    // 生まれ、`Esc` の1押しをそちらが食う**——押した人には「関所が閉じない」に見える。
    //
    // **要求は覚えておく。** カードを挿した人に何も起きないのは**黙る口**なので、
    // **関所が片付いた時点で開く**（下の効果）。この道は AutoPlay と2重起動から来る。
    //
    // **設定の手前でも同じく待たせる**（2026-09-08）。あちらは畳ませない
    // （打ちかけの自由記述を確定してしまう）と決めたので、**開くと設定の下に
    // 見えない面が生まれる**——`Esc` を2回押した人は、**見たこともないウィザードを
    // 閉じることになる**（`Esc` の長押しは毎秒30回ほど届く）。
    //
    // **待たせても、それだけでは足りない**——`Esc` で設定を閉じた**その瞬間に
    // ここが走る**ので、**2打目にはもう面が在る**。だから
    // **繰り返しは `answerKey` が弾き**、**出たばかりの面は自分で受けない**
    // （`ImportWizard` の 400ms）。**3つ揃って初めて塞がる。**
    if (gateUpRef.current || settingsOpenRef.current) {
      setPendingWizard({ startPath });
      return;
    }
    // **開く前に、軽い幕を畳む**（[`openSettingsBySecondDoor`] と同じ作法）。
    // **この道はキーではなく出来事から来る**——AutoPlay と2重起動——ので、
    // **一覧（400）やメニュー（300）が開いている最中に飛んでくる**。
    // 畳まないと**ウィザード（200）がその下に生まれ**、`Esc` の1押しで
    // **上の幕とウィザードが同時に閉じる**（＝挿したカードの用が黙って消える）。
    //
    // **設定は畳まない**（打ちかけの自由記述を確定してしまうため）。
    // **代わりに上で待たせる**ので、ここへ来た時点で設定は開いていない
    setPaletteOpen(false);
    setShortcutsOpen(false);
    setMenu(null);
    setCalMenu(null);
    // **待たされて出た面かどうか**を渡す（`ImportWizard` の `graceOnOpen`）。
    // **耳栓が要るのはその道だけ**——自分でボタンを押して開けた人の `Esc` は、
    // **すぐ効かないと「効かない」**である
    setWizardFromPending(fromPending);
    setWizardStart(startPath);
    setWizardNonce((n) => n + 1);
    setWizardOpen(true);
  }, [setPendingWizard]);

  // **関所が立ったら、関所より下の軽い幕は畳む**（2026-09-08）。
  //
  // 右クリックのメニュー（`z-index: 300`）とパレット（200）は**関所（350）より下**
  // なので、開いたままだと**見えない物が `Esc` を食う**——押した人には
  // 「関所で Esc が効かない」に見える。**どちらも覚えている物が無い**
  // （メニューは項目だけ、パレットは打ち直せる検索語）ので、**畳んでよい**。
  // **設定は畳まずに「畳め」と言う**（打ちかけの自由記述があるため。`dismiss` の項）。
  //
  // **ショートカット一覧（400）は畳まない**——**関所より手前に出る**ので、
  // あれが `Esc` を取るのが正しい。
  useEffect(() => {
    if (rejectGate === null) return;
    setMenu(null);
    setCalMenu(null);
    setPaletteOpen(false);
  }, [rejectGate]);

  // **関所と設定が片付いたら、待たせていた取り込みを開く**（上の `openWizard`）
  useEffect(() => {
    if (rejectGate !== null || settingsOpen) return;
    const pending = pendingWizardRef.current;
    if (pending === null) return;
    setPendingWizard(null);
    openWizard(pending.startPath, true);
  }, [rejectGate, settingsOpen, openWizard]);

  // USB/SDカードの自動起動（AutoPlay）で「pictkuraで取り込む」が選ばれたとき、
  // そのドライブで取り込みウィザードを開く。2重起動はバックエンドが
  // open-import-drive イベントで届け、冷起動はマウント後に take_pending_import で拾う。
  // バックエンドは2重起動ぶんも必ず置き場へ積んでから通知してくる（起動途中や
  // WebViewの再読み込み中は聞き手が居ないため）。受け取れたらこちらで消す——
  // 消さないと、次にマウントしたときに同じ要求でもう一度ウィザードが開く
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    (async () => {
      const f = await listen<string>("open-import-drive", (ev) => {
        if (!ev.payload) return;
        void takePendingImport().catch(() => null);
        openWizard(ev.payload);
      });
      if (cancelled) {
        f();
        return;
      }
      unlisten = f;
      const pending = await takePendingImport().catch(() => null);
      if (!cancelled && pending) openWizard(pending);
    })();
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [openWizard]);

  // ウィザードの取り込み結果をグリッドへ反映する（コピー先の走査は
  // バックエンド側で済んでおり、ここではルート一覧と表示の更新だけ）
  const onImported = useCallback(
    async (stats: ImportStats) => {
      setStatus(
        t.importDone(stats.copied, stats.skipped) +
          (stats.failed > 0 ? t.importFailed(stats.failed) : "") +
          (stats.scan_incomplete ? t.importIncomplete : "") +
          googleSummary(stats.google),
      );
      const googleFailed = googleFailure(stats.google);
      if (googleFailed) fail(googleFailed);
      await refreshRoots();
      // 送り出しの件数と一覧は、取り込みのあとの `outgoing-changed` が取り直させる
      checkDecoders();
    },
    [refreshRoots, checkDecoders, fail],
  );

  // ライブラリのルート追加の本体。手入力（onAddFolder）と
  // ネイティブのフォルダ選択（onBrowseFolder）の両方から呼ぶ
  const addFolder = async (path: string) => {
    // **busy は判定より先に立てる**——判定（眠った NAS なら数十秒）と確認を待つあいだに
    // もう一度押せると、確認が2つ開いて走査も2本走る（#149 の2ゲート目）
    setBusy(true);
    try {
      // **一時フォルダなら、足す前に確かめる**（dev #23）。断りはしない——置き場所は利用者の
      // 選択。報告の形は、Claude の作業フォルダから取り込んだ写真が原本ごと消えたもの。
      // **判定できなければ確かめずに足す**（従来どおり）。**確認が開けなかったら知らせて
      // 足さない**（`confirmAction` が取り消しと同じに扱う——黙って足すよりはよい）
      // **名前ではなく場所を出す**——どこの一時フォルダかが分からないと、利用者は
      // 危なさを量れずに「追加する」を押すことを覚える（#149 の2ゲート目2周目）
      if (
        !(await confirmIfTemporary(
          platform,
          path,
          t.rootTempConfirm,
          t.rootTempConfirmOk,
          fail,
        ))
      )
        return false;
      await addLibraryRoot(path);
      // ルートの追加もライブラリ全体を走査し直す（`scan_and_apply`）ので、
      // 起動時に転んだ話はここで終わり。**取り直しより前に下ろす**
      // （後ろだと、飾りの取り直しが転んだだけで届かない）
      syncSucceededRef.current = true;
      setStartupFailed(false);
      await reloadAll();
      await refreshRoots();
      checkDecoders();
      return true;
    } catch (e) {
      fail(errText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const folderInputRef = useRef<HTMLInputElement>(null);
  const onAddFolder = () => {
    // ボタンは disabled になるが Enter キーは素通りするので、ここでも弾く
    if (busy) return;
    // 「パスのコピー」の前後の引用符は外す（一時フォルダの確かめも、同じ綴りで見るため。dev #34）
    const path = folderPathOf(folderInput);
    // 入力欄を空にするのは手入力から追加できたときだけ。「参照…」からの
    // 追加でここを消すと、打ちかけのパスが黙って消える
    if (path)
      void addFolder(path).then((ok) => {
        if (ok) {
          setFolderInput("");
          // 押した「追加」は空になると押せなくなるので、手を入力欄へ戻す（キーボードの位置を失わない）
          folderInputRef.current?.focus();
        }
      });
  };

  // 「参照…」。取り込みウィザードや設定と同じネイティブのフォルダ選択を使う。
  // ここだけ手入力のままだったのを揃える（選んだら即追加する）
  const onBrowseFolder = async () => {
    if (busy) return;
    try {
      const picked = await open({ directory: true, title: t.pickLibraryFolder });
      if (typeof picked === "string") await addFolder(picked);
    } catch (e) {
      // 握りつぶすと「押したのに何も起きない」になる（onOpenWithOther と同じ扱い）
      fail(errText(e));
    }
  };

  // ===== 見つからないライブラリのフォルダ（dev #23）=====
  //
  // フォルダごと消えたルートの行は、再スキャンが**わざと残す**（外付けを抜いた
  // だけの人の蔵書を消さない。`db.rs` の `root_case_sql`）。残すのは正しいが、
  // **何も言わないと、一覧は出るのに開けない写真が永遠に並ぶ**。
  // 起動チェックと再スキャンのあとに訊き、**自動では外さない**——知らせと
  // サイドバーの印で伝え、外すかどうかは利用者が選ぶ（2026-09-25 の選択）。
  //
  // 判定は空の一覧の理由と同じ `empty_library_reason`（ルートごとに独立して探り、
  // 刺さったマウントは締め切りで見切る）。数は DB だけを数える（フォルダに触らない）。
  const [missingRoots, setMissingRoots] = useState<MissingRoot[]>([]);
  /** 「あとで」を押した時点の顔ぶれ。**顔ぶれが変わったら、また出す** */
  const [missingNoticeLaterFor, setMissingNoticeLaterFor] = useState<
    string | null
  >(null);
  /** 再スキャンが通るたびに進む。訊き直しの合図 */
  const [scanGeneration, setScanGeneration] = useState(0);
  /**
   * 「まだ確認中」と返ったときの訊き直しの回数。**上限を持つ**——刺さったままの
   * マウントで永遠に訊き続けない。**どの状況の回数か**を鍵で持つ——再スキャンや
   * ルートの増減で状況が変われば 0 から数え直す（使い切ったまま次の状況へ持ち越さない）
   */
  const [missingRecheck, setMissingRecheck] = useState({ key: "", n: 0 });
  /**
   * 押した再スキャンの**答えが来てから**「あとで」を忘れる。押した瞬間に忘れると、
   * 新しい答えが来るまで古い知らせが一瞬出る——直した直後に「まだ無い」と言う
   */
  const forgetLaterOnNextAnswer = useRef(false);
  /** 配列が作り直されるだけ（中身は同じ）では訊き直さない */
  const rootsKey = roots.join("\u0000");
  const recheckKey = `${scanGeneration}\u0001${rootsKey}`;
  const rechecksUsed =
    missingRecheck.key === recheckKey ? missingRecheck.n : 0;
  useEffect(() => {
    // 起動チェックが終わるまでは訊かない（走査の最中の「無い」は答えではない）
    if (!scanSettled) return;
    let cancelled = false;
    let recheck: number | undefined;
    askEmptyReason()
      .then(async (r) => {
        const found = await Promise.all(
          r.missing.map(async (root) => ({
            root,
            // 数えられなかったら 0 として言う（「中の N 枚」を省くだけ）
            count: await countMediaUnder(root).catch(() => 0),
          })),
        );
        if (cancelled) return;
        // **答えが揃わなかったルートだけ、前の答えを持ち越す**——「確認中」「見切った」を
        // 「在る」と読んで、出ていた知らせを消さない。**答えたルートは持ち越さない**
        // ——差し込んで「在る」と答えたフォルダを、隣の刺さったフォルダのせいで
        // 「見つかりません」と言い続けない（#146 の2ゲート目。だから DTO にルートごとの
        // `checkingRoots` を足した）
        const unanswered = new Set([...r.checkingRoots, ...r.stalled]);
        setMissingRoots((prev) => mergeMissing(prev, found, unanswered));
        if (forgetLaterOnNextAnswer.current) {
          forgetLaterOnNextAnswer.current = false;
          setMissingNoticeLaterFor(null);
        }
        if (r.checking && rechecksUsed < 3) {
          recheck = window.setTimeout(
            () => setMissingRecheck({ key: recheckKey, n: rechecksUsed + 1 }),
            5000,
          );
        }
      })
      // 訊けなかったら前の答えのまま（黙って消さない・黙って足さない）
      .catch(() => {});
    return () => {
      cancelled = true;
      if (recheck !== undefined) window.clearTimeout(recheck);
    };
  }, [
    scanSettled,
    scanGeneration,
    rechecksUsed,
    recheckKey,
    rootsKey,
    askEmptyReason,
  ]);
  /**
   * **いまのルートに在るものだけ**を見せる——外した直後、次の答えが来るまで
   * 外したフォルダの知らせ（と、もう一度押せる「外す」）が残らないように
   */
  const missingShown = missingRoots.filter((m) => roots.includes(m.root));
  /** 「あとで」の鍵。**並べ替えてから作る**——答えの届く順で並びが変わっても、同じ顔ぶれなら同じ鍵 */
  const missingKey = laterKey(missingShown);
  const missingRootSet = new Set(missingShown.map((m) => m.root));
  // 前から一時フォルダの中にあるライブラリのフォルダ（dev #23）。足すときの確認（#149）は
  // それより前に足したフォルダには効かないので、一覧でも印を付ける。
  // **綴りだけで比べる問い**なので待たない。フォルダの一覧が変わったら訊き直し、
  // **訊けなかったら前の答えのまま**（黙って消さない。見つからないフォルダの印と同じ）
  const [temporaryRoots, setTemporaryRoots] = useState<string[]>([]);
  useEffect(() => {
    // フォルダが無ければ訊かない（起動直後、設定を読む前の空の一覧も）
    if (rootsKey === "") {
      setTemporaryRoots([]);
      return;
    }
    let cancelled = false;
    temporaryLibraryRoots()
      .then((found) => {
        if (!cancelled) setTemporaryRoots(found);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [rootsKey]);
  const temporaryRootSet = new Set(temporaryRoots);
  /**
   * 合計の枚数。**入れ子のルートは外側に含まれている**（`count_by_prefix` は
   * 差し引かない）ので、別の見つからないルートの配下にあるものは足さない
   */
  // 入れ子は外側だけを足す。綴り（区切り・大小）をそろえてから比べる（`missingRoots.ts`）
  const missingTotalCount = missingTotal(missingShown, platform === "windows");

  /** 確認ダイアログを待っているあいだ、次の「外す」を受けない（二度押しで2つ開き、2回外さない） */
  const removingRootRef = useRef(false);
  const onRemoveRoot = async (path: string) => {
    if (removingRootRef.current) return;
    removingRootRef.current = true;
    try {
      await removeRootConfirmed(path);
    } finally {
      removingRootRef.current = false;
    }
  };
  const removeRootConfirmed = async (path: string) => {
    // **外す前に確かめる**（利用者の選択・2026-09-25）。ファイルは消えないが、行と一緒に
    // ★ と ⚑ の印が消える——戻しても印は戻らない。知らせのボタンは「あとで」の隣にある
    const ok = await confirmAction(t.rootRemoveConfirm(rootName(path)), t.rootRemoveConfirmOk);
    if (!ok) return;
    setBusy(true);
    try {
      await removeLibraryRoot(path);
      // 削除も全ルートを走査し直すので、起動時に転んだ話はここで終わり
      syncSucceededRef.current = true;
      setStartupFailed(false);
      await reloadAll();
      await refreshRoots();
    } catch (e) {
      fail(errText(e));
    } finally {
      setBusy(false);
    }
  };

  /**
   * 写真に付ける印の種類。★（お気に入り）と ⚑（選別）は**同じ仕組みの別の棚**
   * （0.2 ②）。「あとで見返したい写真」と「この連写から残す1枚」を混ぜない
   */
  type MarkKind = "favorite" | "picked";

  /**
   * 印を付ける・外す（楽観的更新: 先にUIへ反映してからバックエンドへ）。
   *
   * **その印で絞り込んでいる最中は、外したものが画面から消える**。消えるものを
   * 選択に残すと、見えていない写真へ一括操作が効いてしまうので、選択・起点・
   * 範囲の土台もそこで忘れる
   */
  const setMark = useCallback(
    async (item: MediaItem, kind: MarkKind, next: boolean) => {
      if (item[kind] === next) return; // 既にその向きなら触らない
      const patch = (on: boolean) => {
        setDayItems((prev) => {
          const arr = prev.get(item.day_key);
          if (!arr) return prev;
          const out = new Map(prev);
          out.set(
            item.day_key,
            arr.map((it) => (it.id === item.id ? { ...it, [kind]: on } : it)),
          );
          return out;
        });
        setStats((s) =>
          kind === "favorite"
            ? { ...s, favorites: s.favorites + (on ? 1 : -1) }
            : { ...s, picked: s.picked + (on ? 1 : -1) },
        );
      };
      patch(next);
      // **印を付ける失敗と、骨組みを取り直す失敗を分ける。**
      // まとめて `catch` すると、**付いた印を戻して**しまい、しかも
      // `reloadAll` の失敗が `loadFailed` を立てるので、
      // 「上の帯に理由が出ています」が空の帯を指す（ゲート2の指摘）
      try {
        if (kind === "favorite") await setFavorite(item.id, next);
        else await setPicked(item.id, next);
      } catch (e) {
        patch(!next); // 印そのものが付かなかったので戻す
        fail(errText(e));
        return;
      }
      if (kind === "picked" && next) addPickedToGoogleRef.current([item.id]);
      // 軽い索引にも写す（連写の表紙が替わる。⚑ には Rust の差分の知らせが来ない。`withPicked`）
      if (kind === "picked") setLight((li) => li && withPicked(li, [item.id], next));
      {
        // その印で絞り込み中は骨組み（枚数・日の有無）が変わる
        if (filterRef.current === (kind === "favorite" ? "fav" : "picked")) {
          setSelected((prev) => {
            if (!prev.has(item.id)) return prev;
            const s2 = new Set(prev);
            s2.delete(item.id);
            return s2;
          });
          // **起点と範囲の土台も忘れる**（単独削除と同じ）。居なくなったものを
          // 起点にしたまま Shift+クリックを続けると、古い土台が
          // 「もう画面に無いもの」を選び直し、間の写真のほうが外れる
          setAnchorId((a) => (a === item.id ? null : a));
          lastRangeRef.current = null;
          // **ここで転んでも印は戻さない**——印は付いている。
          // 取り直しに失敗しただけなので、黙らずに帯へ出す
          await reloadAll().catch((e) => fail(errText(e)));
        }
      }
    },
    [reloadAll],
  );

  /** 現在のフィルタでの総枚数（ヘッダ表示用） */
  const totalShown = useMemo(
    () => summary.reduce((n, d) => n + d.count, 0),
    [summary],
  );
  /** 各日の先頭までの累積枚数（ビューアの「n / 総数」表示用） */
  const prefixCounts = useMemo(() => {
    const out = new Array<number>(summary.length);
    let acc = 0;
    for (let i = 0; i < summary.length; i++) {
      out[i] = acc;
      acc += summary[i].count;
    }
    return out;
  }, [summary]);
  /**
   * ライブラリの外の写真（「プログラムから開く」で渡されたフォルダ。負の id）。ビューアは番兵の日
   * `OUTSIDE_DAY` の列としてこれを歩く（選択スコープの道。dev/plan.md 2026-11-15 の設計 A、spike）
   */
  const [outsideItems, setOutsideItems] = useState<MediaItem[] | null>(null);
  /** 外の写真の列が、複数を選んで開いたもの（再生リスト）か。1 枚から並べたフォルダなら false */
  const [outsidePlaylist, setOutsidePlaylist] = useState(false);
  const dayIdxByKey = useMemo(() => {
    const map = new Map<number, number>();
    summary.forEach((d, i) => map.set(d.day_key, i));
    if (outsideItems) map.set(OUTSIDE_DAY, -1);
    return map;
  }, [summary, outsideItems]);

  // 日付の骨組み＋取得済みの日のjustifiedレイアウトを行モデルへフラット化する。
  // 未取得の日は平均アスペクト4:3で高さを見積もった placeholder 1行になる
  // 一覧で RAW+JPEG を1枚に重ねるか（dev #32）。配ったあとに足した節なので既定は ON
  const stackRawJpeg = config?.grid?.stack_raw_jpeg ?? true;
  // 連写も既定で重ねる。間隔は既定1秒（ADR の設定表）
  const stackBursts = config?.grid?.stack_bursts ?? true;
  const burstGapMs = burstGapOf(config);
  /**
   * 読み込み済みの日ごとの重ね（dev #32）。**日と設定が変わったときだけ**組む——
   * 一覧の行（窓の幅・サイズのつまみで組み直る）と索引の両方がこれを使う
   */
  const groupedStacks = useMemo(() => {
    const out = new Map<number, Stack<MediaItem>[]>();
    for (const [dayKey, items] of dayItems) {
      out.set(
        dayKey,
        stacksOfDay(items, {
          rawJpeg: stackRawJpeg,
          bursts: stackBursts,
          burstGapMs,
        }),
      );
    }
    return out;
  }, [dayItems, stackRawJpeg, stackBursts, burstGapMs]);
  /**
   * 広げた重ね（dev #51）。**ファイルの id で覚える**——重ねのどれか1つでも入っていれば広げる（`spreadStacks`）。
   * 広げた後のタイルは**普通のタイル**として一覧・索引・選択に乗るので、広げた形を `dayStacks` にする
   * （組んだままの形は `groupedStacks`）
   */
  const [spreadIds, setSpreadIds] = useState<ReadonlySet<number>>(new Set());
  // 組み方の設定や、一覧に出す範囲（絞り込み・検索・種類）が変わったら、広げた重ねは忘れる。覚えたままだと、別の
  // 組み方で同じファイルを含む別の重ね（連写を切った後の組など）が、押していないのに広がって出る（ゲート2）
  useEffect(() => {
    setSpreadIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, [stackRawJpeg, stackBursts, burstGapMs, filter, kind, query]);
  const dayStacks = useMemo(() => {
    if (spreadIds.size === 0) return groupedStacks;
    const out = new Map<number, Stack<MediaItem>[]>();
    for (const [dayKey, stacks] of groupedStacks) {
      out.set(dayKey, spreadStacks(stacks, spreadIds, !stackRawJpeg));
    }
    return out;
  }, [groupedStacks, spreadIds, stackRawJpeg]);
  /**
   * 軽い索引で並べる日の重ね（pictkura-dev #76）。**組み方・広げ方は本番（`dayStacks`）と同じ**——違えば、本番の行が
   * 届いたときにタイルが跳ねる。骨組みと枚数の合う日だけ（`usableLightDays`）
   */
  // 組むのは索引・組み方・広げ方が替わったときだけ（骨組みは2秒ごとに読み直されるので、それでは組み直さない。
  // /code-review）。骨組みで決めるのは、どの日を使うかだけ
  const lightGrouped = useMemo(() => {
    const out = new Map<number, Stack<MediaItem>[]>();
    if (!light) return out;
    for (const [dayKey, items] of light.days) {
      const stacks = stacksOfDay(items, {
        rawJpeg: stackRawJpeg,
        bursts: stackBursts,
        burstGapMs,
      });
      out.set(dayKey, spreadIds.size === 0 ? stacks : spreadStacks(stacks, spreadIds, !stackRawJpeg));
    }
    return out;
  }, [light, stackRawJpeg, stackBursts, burstGapMs, spreadIds]);
  const lightStacks = useMemo(() => {
    const out = new Map<number, Stack<MediaItem>[]>();
    if (!light) return out;
    for (const dayKey of usableLightDays(light.days, summary)) {
      const stacks = lightGrouped.get(dayKey);
      if (stacks && dayKey !== UNREAD_DAY) out.set(dayKey, stacks);
    }
    return out;
  }, [light, lightGrouped, summary]);
  /** 重ねを広げる（印を押したとき）。`ids` は重ねのファイルぜんぶ */
  const spreadStack = useCallback((ids: readonly number[]) => {
    setSpreadIds((prev) => new Set([...prev, ...ids]));
  }, []);
  /**
   * 広げた重ねをたたむ。**半端に選んでいた分は選択から外す**——たたむと選択は重ねぜんぶへ閉じ直される
   * （`closeOverStacks`）ので、広げて1コマだけ選んでから たたむと、選んでいないコマまで消す・動かす対象に入る（ゲート2）
   */
  const foldStack = useCallback((ids: readonly number[]) => {
    setSpreadIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    const picked = ids.filter((id) => selectedRef.current.has(id));
    if (picked.length === 0 || picked.length === ids.length) return;
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of picked) next.delete(id);
      return next;
    });
    // 外したコマが範囲選択の起点なら、起点も外す——残すと次の Shift クリックが、たたんだ重ねから押した
    // タイルまでを選ぶ（PR の codex）
    if (anchorRef.current !== null && ids.includes(anchorRef.current)) {
      setAnchorId(null);
      lastRangeRef.current = null;
    }
  }, []);
  /**
   * 広げて別々のタイルにした組のファイル（ビューアでも組にしない）。**中身が同じなら前の Set を返す**——連写を
   * 広げるたびにビューアの列を作り直さない
   */
  const unpairedRef = useRef<ReadonlySet<number>>(new Set());
  const unpaired = useMemo(() => {
    const next = new Set<number>();
    for (const stacks of dayStacks.values()) {
      for (const id of unpairedBySpread(stacks)) next.add(id);
    }
    const prev = unpairedRef.current;
    if (next.size === prev.size && [...next].every((id) => prev.has(id))) return prev;
    unpairedRef.current = next;
    return next;
  }, [dayStacks]);
  /**
   * ビューアでの RAW+JPEG の組の歩き方（2026-09-26 の利用者の選択。既定は JPEG だけ）。
   * **一覧で組を重ねていないときは効かない**（`null`）——一覧で2枚に見えているものは2枚とも歩く
   */
  const pairView: PairView | null = stackRawJpeg ? (config?.viewer?.pair_view ?? "jpeg") : null;
  /**
   * ビューアが歩く日ごとの列と、組の相手（`viewerWalk`）。`pairView` が `null` なら
   * 一覧の並び（`list_day` の順）そのまま。**ビューアの送り・先読み・帯・端の判定はこれを歩く**
   */
  const { viewerDayItems, pairOf } = useMemo(() => {
    const pairs = new Map<number, MediaItem[]>();
    if (pairView === null) {
      if (!outsideItems) return { viewerDayItems: dayItems, pairOf: pairs };
      const withOutside = new Map(dayItems);
      withOutside.set(OUTSIDE_DAY, outsideItems);
      return { viewerDayItems: withOutside, pairOf: pairs };
    }
    const out = new Map<number, MediaItem[]>();
    if (outsideItems) out.set(OUTSIDE_DAY, outsideItems);
    for (const [dayKey, items] of dayItems) {
      const { walk, pairOf: p } = viewerWalk(items, pairView, unpaired);
      out.set(dayKey, walk);
      for (const [id, files] of p) pairs.set(id, files);
    }
    return { viewerDayItems: out, pairOf: pairs };
  }, [dayItems, pairView, unpaired, outsideItems]);
  /**
   * 選択スコープを組の歩き方にそろえたもの（`pairAwareScope`）。**ビューアはこちらを歩く**——
   * 送り・端・分母・隣の先読みがみな同じ列を見るように、ここで1回だけ作る
   */
  const viewerScope = useMemo(
    () =>
      viewerScopeFiles && pairView !== null
        ? pairAwareScope(viewerScopeFiles, pairOf, pairView)
        : viewerScopeFiles,
    [viewerScopeFiles, pairOf, pairView],
  );
  /**
   * 動画の再生リスト（終わったら次の動画へ続ける所。videoPlayOn.ts）。動画の終わり（`onEnded`）と繰り返しのボタンが
   * ここ1か所を読む（写すと、ボタンが「すべて」を見せるのに続かない、が起きる。#372 の /code-review）。
   * - 動画の絞り込み中（`videosOnly`）。**「このアプリで開く」の外のフォルダは数えない**——ビューアはそのフォルダを
   *   歩くので、絞り込みが動画でも写真が並ぶ（#372 の /code-review。前から写真へ続いて止まっていた）
   * - 選んだものだけで開いている（`videoInScope`）。外のフォルダは、複数を選んで開いたとき（`outsidePlaylist`）だけ
   */
  const videosOnlyList = kind === "video" && outsideItems === null;
  const videoInScope = viewerScope !== null && (outsideItems === null || outsidePlaylist);
  const videoPlaylist = videosOnlyList || videoInScope;
  /** 動画の繰り返し（videoRepeat.ts）。覚えた値と、いま効いている値（再生リストが無ければ「すべて」はオフ） */
  const [videoRepeatMode, setVideoRepeatMode] = useState<VideoRepeat>(() => loadVideoRepeat());
  const videoRepeat = effectiveRepeat(videoRepeatMode, videoPlaylist);
  const cycleVideoRepeat = useCallback(() => {
    setVideoRepeatMode((m) => {
      const next = nextRepeat(m, videoPlaylist);
      saveVideoRepeat(next);
      return next;
    });
  }, [videoPlaylist]);
  /**
   * 列の中で `id` が居る位置。**列に居ない組の片方なら、列に居る相手の位置**
   * ——一覧のタイルは表紙の JPEG の id で開くので、RAW だけのときはそこから RAW へ寄せる。
   * 切り替えボタンで側を替えたときも、いま見ている組の反対側へ寄る
   */
  const walkIndexOf = useCallback(
    (items: readonly MediaItem[], id: number) => {
      const at = items.findIndex((it) => it.id === id);
      if (at >= 0) return at;
      const pair = pairOf.get(id);
      return pair ? items.findIndex((it) => pair.includes(it)) : -1;
    },
    [pairOf],
  );
  /**
   * ビューアの ★・⚑・✕・削除が効くファイル。**片方だけ見せている間は組の両方**
   * （隠れた側だけ印が付かずに残らないように。2026-09-26 の利用者の選択）。
   * 両方を歩いているときは、見ているファイルだけ（今までどおり）
   */
  const viewerTargets = useCallback(
    (item: MediaItem): MediaItem[] => {
      if (pairView !== "jpeg" && pairView !== "raw") return [item];
      const pair = pairOf.get(item.id);
      if (!pair) return [item];
      // **見ているファイルと、隠れた側だけ**。同じ側にもう1つあれば（CR3 と書き出した DNG）、
      // それは列に別の写真として出ている——まだ見ていないものに ✕・削除を効かせない（#168 のゲート2）
      return [item, ...pair.filter((f) => f.is_raw !== (pairView === "raw"))];
    },
    [pairView, pairOf],
  );
  /**
   * 一覧のタイル・選択から**開く**ときの id。「両方」のときは組の先頭（RAW）から始める
   * ——タイルは表紙の JPEG の id で開くので、そのままだと RAW を飛ばして2つ目から始まる（#168 のゲート2）。
   * 送りの途中では使わない（JPEG へ進んだのに RAW へ引き戻される）
   */
  const openIdOf = useCallback(
    (id: number) => {
      if (pairView !== "both") return id;
      const first = pairOf.get(id)?.[0]?.id;
      // **その日がまだ読めていなければ、組が分からない**（選択を開いた直後など）。読めたときに
      // 組の先頭へ寄せ直すよう控えておく（下の effect。#168 の codex）
      if (first === undefined) pendingOpenIdRef.current = { id, dir: 1 };
      return first ?? id;
    },
    [pairView, pairOf],
  );
  /**
   * 組が分からないまま着いた id と、来た向き。「両方」で、まだ読めていない日の写真へ
   * 開いた（`openIdOf`）・選択の列を送った（`moveViewer`）とき。その日が読めたら、
   * 前へ来たなら組の先頭（RAW）へ、後ろへ来たなら組の最後へ寄せ直す（#168 の codex）
   */
  const pendingOpenIdRef = useRef<{ id: number; dir: 1 | -1 } | null>(null);
  useEffect(() => {
    const pending = pendingOpenIdRef.current;
    if (pending === null) return;
    // 送ったあと・閉じたあと・側を替えたあとは寄せない——着いた1枚をまだ見ているときだけ
    if (!viewer || viewer.id !== pending.id || pairView !== "both") {
      pendingOpenIdRef.current = null;
      return;
    }
    const pair = pairOf.get(pending.id);
    if (!pair) return; // まだ読めていない（組でなければ、読めても入らない——次の送りで外れる）
    pendingOpenIdRef.current = null;
    const to = pending.dir === 1 ? pair[0] : pair[pair.length - 1];
    if (to.id !== pending.id) setViewer({ dayKey: to.day_key, id: to.id });
  }, [viewer, pairView, pairOf]);
  /**
   * 重ねの印をまとめて書く道（`markStack`）。**あちらは後ろで作る**（`markIds` の隣）ので、
   * 前に居るビューアの判定からは ref で呼ぶ
   */
  const markStackRef = useRef<(files: readonly MediaItem[], kind: MarkKind, on: boolean) => void>(
    () => {},
  );
  /**
   * ビューアの RAW / JPEG ボタン。**設定を書き換える**（次に開いたときも同じ側で見られる）。
   * 先に手元の設定を替えて絵を寄せ、保存に失敗したら設定を読み直して戻す
   */
  const pairViewSaves = useRef<Promise<unknown>>(Promise.resolve());
  const pairViewLatest = useRef(0);
  const choosePairView = useCallback(
    (view: PairView) => {
      setConfig((c) => (c ? { ...c, viewer: { auto_advance: true, ...c.viewer, pair_view: view } } : c));
      const seq = ++pairViewLatest.current;
      // **保存は押した順に1つずつ**。続けて押した2つが並んで走ると、後で押した側が先に
      // 書き終わり、画面と保存された設定が食い違うことがある（#168 のゲート2）
      pairViewSaves.current = pairViewSaves.current.then(() =>
        setPairView(view).catch((e) => {
          fail(errText(e));
          // 保存できなかった——**これが最後に押したものなら**、画面の値を保存されている値へ戻す。
          // 後から押したものが控えていれば、そちらが画面の値を保存する（戻すと後の選択を消す。#168 の codex）
          if (seq !== pairViewLatest.current) return;
          return getConfig()
            .then(setConfig)
            .catch(() => {});
        }),
      );
    },
    [fail],
  );
  /**
   * 読み込み済みの日の「id → 重ねのファイルの id ぜんぶ」と、読み込み済みの id。
   * 範囲選択を重ねの単位へ閉じるのに使う（dev #32、`closeOverStacks` の論証）。選択の**枚数はファイルで**数える
   * （dev #42、2026-10-17 利用者決定）
   */
  const { stackIndex, loadedIds, tilePos } = useMemo(() => {
    const index = new Map<number, number[]>();
    const loaded = new Set<number>();
    // 一覧でのタイルの通し番号（範囲選択をタイルの並びで切る。`selectRangeOverTiles`）。
    // **日の並びは見出しの順**（`summary`）——`dayStacks` の挿入順は読み込んだ順
    const pos = new Map<number, number>();
    let tile = 0;
    for (const day of summary) {
      const stacks = dayStacks.get(day.day_key);
      if (!stacks) continue;
      for (const [id, ids] of stackMembersIndex(stacks)) index.set(id, ids);
      for (const st of stacks) {
        for (const f of filesOf(st)) {
          loaded.add(f.id);
          pos.set(f.id, tile);
        }
        tile++;
      }
    }
    return { stackIndex: index, loadedIds: loaded, tilePos: pos };
  }, [dayStacks, summary]);
  const tilePosRef = useRef(tilePos);
  tilePosRef.current = tilePos;
  const stackIndexRef = useRef(stackIndex);
  stackIndexRef.current = stackIndex;
  // **組み方が変わったら、今の選択を組ぜんぶへ広げる**（PRのcodex）。重ねになる前に片方だけ
  // 選んでいた（設定を入れた・撮影日時が読めて組ができた）と、タイルは選択中に見えるのに
  // 操作は1ファイルにしか掛からない——消すと片方だけが消える
  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const closed = closeOverStacks(prev, stackIndex);
      return closed.size === prev.size ? prev : closed;
    });
  }, [stackIndex]);
  /**
   * 選んだ写真ごとの、選んだ時点のタイル（`selectionTilesOf`）。**1タイルだけ選んでいるか**（帯の下に名前を
   * 出すか）をこれで見る——選んだ日が一覧から間引かれても、組のタイル1つは1つのまま。枚数はファイルで数える（dev #42）
   */
  const selectionTilesRef = useRef<ReadonlyMap<number, readonly number[]>>(new Map());
  // **重ね方の設定が変わったら、覚えたタイルを捨てる**。間引かれた日の写真は新しい組み方を
  // 知らないので、古い組のまま「1枚」と数え続ける——知らない（ファイルの数で言う）ほうが正しい（#169 のゲート2）
  const tilesGroupingRef = useRef("");
  const selectionTiles = useMemo(() => {
    const grouping = JSON.stringify([stackRawJpeg, stackBursts, burstGapMs]);
    const prev = tilesGroupingRef.current === grouping ? selectionTilesRef.current : new Map();
    tilesGroupingRef.current = grouping;
    const next = selectionTilesOf(selected, stackIndex, loadedIds, prev);
    selectionTilesRef.current = next;
    return next;
  }, [selected, stackIndex, loadedIds, stackRawJpeg, stackBursts, burstGapMs]);

  const rows = useMemo<Row[]>(() => {
    const usable = Math.max(120, viewportWidth - GRID_PADDING);
    const target = cellSize;
    const out: Row[] = [];

    /** 重ねの列を、高さ `h` のタイルに起こす（広げた重ねの下線を、同じ行で右隣も同じ重ねのときだけつなぐ） */
    const toCells = (items: Stack<MediaItem>[], h: number, light: boolean): Cell[] => {
      const cells = items.map((st): Cell => {
        const frames = st.shots.length;
        return {
          light,
          item: st.cover.lead,
          files: filesOf(st),
          markFiles: frames > 1 ? st.cover.files : filesOf(st),
          frames,
          rawPair: st.shots.some(
            (sh) => sh.files.length > 1 && sh.files.some((f) => f.is_raw),
          ),
          // 連写の長さは束ね役が鎖に使った時刻で出したもの（ここで数え直さない。#160 のゲート2）
          spanMs: st.spanMs ?? 0,
          groupIds: st.spread?.ids ?? filesOf(st).map((f) => f.id),
          spread: st.spread && { index: st.spread.index, join: false },
          w: Math.floor(aspectOf(st.cover.lead) * h),
          h: Math.round(h),
        };
      });
      for (let i = 0; i + 1 < cells.length; i++) {
        const here = cells[i].spread;
        if (here && cells[i + 1].spread && items[i].spread?.key === items[i + 1].spread?.key) {
          here.join = true;
        }
      }
      return cells;
    };

    // **写真の少ない日を1行に並べる**（`packDays.ts`。並べるかは上の帯のボタンで切り替える）。
    // 右の帯には、並べた行を日ごとに開いて渡す（`dayRows`）ので、月の目盛りは欠けない
    const fits: DayFit[] = summary.map((day) => {
      // 「読み込み中」の束は、ほかの日と1行に並べない（日付の行ではない）
      if (day.day_key === UNREAD_DAY) return { dayKey: day.day_key, width: null };
      // 中身の来ていない日も、索引があれば同じ規則で並べる（並べ方が替わると、中身が届いたときに行が跳ねる）
      const stacks = !packDays
        ? undefined
        : dayItems.get(day.day_key)
          ? dayStacks.get(day.day_key)
          : lightStacks.get(day.day_key);
      if (!stacks || stacks.length === 0) return { dayKey: day.day_key, width: null };
      const photosWidth =
        stacks.reduce((w, st) => w + Math.floor(aspectOf(st.cover.lead) * target), 0) +
        GAP * (stacks.length - 1);
      if (photosWidth > usable) return { dayKey: day.day_key, width: null };
      const header = measureDayHeader(formatDayKey(day.day_key), t.photosCount(day.count));
      return { dayKey: day.day_key, width: Math.min(usable, Math.max(photosWidth, header)) };
    });

    for (const unit of planDayRows(fits, usable, PACK_DAY_GAP)) {
      if (unit.length > 1) {
        out.push({
          kind: "pack",
          dayKey: summary[unit[0]].day_key,
          segs: unit.map((i): PackSeg => {
            const day = summary[i];
            const light = !dayItems.get(day.day_key);
            return {
              dayKey: day.day_key,
              label: formatDayKey(day.day_key),
              count: day.count,
              cells: toCells(
                (light ? lightStacks.get(day.day_key) : dayStacks.get(day.day_key)) ?? [],
                target,
                light,
              ),
              width: fits[i].width ?? 0,
              light,
            };
          }),
          height: HEADER_HEIGHT + Math.round(target) + GAP,
        });
        continue;
      }
      const day = summary[unit[0]];
      const label = formatDayKey(day.day_key);
      const items = dayItems.get(day.day_key);
      // 中身がまだ無い日は、軽い索引で並べる（pictkura-dev #76）。索引も無ければ仮の行
      const light = !items;
      const stacks = items ? (dayStacks.get(day.day_key) ?? []) : (lightStacks.get(day.day_key) ?? null);
      out.push({
        kind: "header",
        dayKey: day.day_key,
        label,
        count: day.count,
      });
      if (!stacks) {
        const perRow = Math.max(
          1,
          Math.floor((usable + GAP) / (target * (4 / 3) + GAP)),
        );
        const nRows = Math.ceil(day.count / perRow);
        out.push({
          kind: "placeholder",
          dayKey: day.day_key,
          height: nRows * (target + GAP),
        });
        continue;
      }
      // justifiedレイアウト: 行の高さはスライダー(cellSize)基準、
      // 各写真はアスペクト比どおりの幅（切り抜きなし）。行ごとに幅ピッタリへ伸縮
      // RAW+JPEG の組は1枚のタイルに重ねる（dev #32）。**並びは `dayItems` のまま**
      // ——ビューアの歩き方は別に組む（`viewerWalk`。組の片方だけ・RAW→JPEG）
      let rowItems: Stack<MediaItem>[] = [];
      let sumAspect = 0;
      const flushRow = (justify: boolean) => {
        if (rowItems.length === 0) return;
        const gaps = GAP * (rowItems.length - 1);
        let h = justify ? (usable - gaps) / sumAspect : target;
        // 最終行や1枚パノラマ行が巨大化しないよう上限を設ける
        h = Math.min(h, target * 1.3);
        out.push({
          kind: "cells",
          dayKey: day.day_key,
          cells: toCells(rowItems, h, light),
          height: Math.round(h) + GAP,
          light,
        });
        rowItems = [];
        sumAspect = 0;
      };
      for (const st of stacks) {
        rowItems.push(st);
        sumAspect += aspectOf(st.cover.lead);
        // 基準高さで並べて幅が埋まったら、その行を幅ピッタリに伸縮して確定
        if (sumAspect * target + GAP * (rowItems.length - 1) >= usable) {
          flushRow(true);
        }
      }
      flushRow(false); // 端数の最終行は基準高さのまま（右側は空ける）
    }
    return out;
  }, [summary, dayItems, dayStacks, lightStacks, cellSize, viewportWidth, packDays]);

  /**
   * 各行の上端オフセットの累積（末尾は総高さ）。
   * 行の高さは `rows` から決まるので、仮想スクローラの実測を待たずに計算できる。
   * タイムライン・スクラバーの目盛り位置に使う
   */
  const rowTops = useMemo(() => {
    const tops = new Array<number>(rows.length + 1);
    let acc = 0;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      tops[i] = acc;
      acc += row.kind === "header" ? HEADER_HEIGHT : row.height;
    }
    tops[rows.length] = acc;
    return tops;
  }, [rows]);

  /**
   * 日ごとの位置（帯の月・年・吹き出しを引く。行の高さが変わったときに上端の日を留める）。並べた行（`pack`）は日ごとに開き、
   * **行の高さを日の数で割って、上から順に置く**（`tops`）。同じ上端を並べると、帯の計算（`makeRailMap`・`dayKeyAt`）が
   * 長さ 0 の月を作り、現在地はいつも行の最後の日を指した（/code-review）。
   * 帯から飛ぶ先と、上端の日の留め置きは、ずらした位置ではなく行の上端（`jumpTops`）——行の途中で切れて着かないように
   */
  const dayRows = useMemo(() => {
    const days: number[] = [];
    const tops: number[] = [];
    const jumpTops: number[] = [];
    // 末尾の「読み込み中」の束（日付ではない）が始まる所（`days` の番号と、その行の上端）。束が無ければ null
    let railEnd: { n: number; top: number } | null = null;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (row.dayKey === UNREAD_DAY && railEnd === null) railEnd = { n: days.length, top: rowTops[i] };
      if (row.kind === "pack") {
        const h = rowTops[i + 1] - rowTops[i];
        row.segs.forEach((seg, k) => {
          days.push(seg.dayKey);
          tops.push(rowTops[i] + (k * h) / row.segs.length);
          jumpTops.push(rowTops[i]);
        });
      } else {
        days.push(row.dayKey);
        tops.push(rowTops[i]);
        jumpTops.push(rowTops[i]);
      }
    }
    tops.push(rowTops[rows.length]);
    jumpTops.push(rowTops[rows.length]);
    // 右の帯は**読めた写真の範囲だけ**を受け持つ。束の行を日付として渡すと、年 -1 の札・月のカードが出たり、何万枚もの
    // 未読がいちばん古い月として帯を占めたりした（PR #351 の /code-review）。束へはホイールで行ける。
    // **上端の日の留め置き（下の `anchoredScrollTop`）には束も含めて渡す**——束を外すと、束を見ている間に上の行の高さが
    // 変わったとき、いちばん古い日へ留めようとして束の外へ跳ばされる（PR #351 の codex）。留め置きは日を一致で比べる
    // だけで、日付として計算しない
    const rail =
      railEnd === null
        ? { days, tops, jumpTops }
        : {
            days: days.slice(0, railEnd.n),
            tops: [...tops.slice(0, railEnd.n), railEnd.top],
            jumpTops: [...jumpTops.slice(0, railEnd.n), railEnd.top],
          };
    return { days, jumpTops, rail };
  }, [rows, rowTops]);
  /** 月（yyyymm）ごとの枚数（帯の月の一覧が、押す先の月に添える）。日の見出しの枚数を足す */
  const monthCounts = useMemo(() => {
    const m = new Map<number, number>();
    const add = (dayKey: number, count: number) => {
      if (dayKey <= 0) return; // 「読み込み中」の束は月に数えない
      const k = Math.floor(dayKey / 100);
      m.set(k, (m.get(k) ?? 0) + count);
    };
    for (const r of rows) {
      if (r.kind === "header") add(r.dayKey, r.count);
      else if (r.kind === "pack") for (const seg of r.segs) add(seg.dayKey, seg.count);
    }
    return m;
  }, [rows]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => {
      const row = rows[i];
      if (!row) return HEADER_HEIGHT;
      return row.kind === "header" ? HEADER_HEIGHT : row.height;
    },
    overscan: 6,
  });

  // 行モデルが変わったら行の高さを測り直す
  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, rows]);

  // **行の高さが変わっても、画面の上端に同じ日を留める**（`anchoredScrollTop`）。見積もりの行が実際の写真に
  // 置き換わるたびに上の行の高さが変わり、上端の写真がずれていった（帯で飛んだ先が 1,000px 手前に着いて 3 秒かけて
  // 落ち着く、帯の横線と現在地の印がずれる。win2 の実測と利用者 2026-11-15）。中身の高さは `rowTops` で描くので、
  // ここ（描いた直後）で位置を直せる
  const prevLayoutRef = useRef<{ tops: number[]; days: number[] } | null>(null);
  // 描き替える前のスクロール位置。描き替えた後に読むと、中身が縮んだ分だけブラウザが位置を詰めた後の値になり、
  // 下の方を見ていた人が遠い日へ飛ばされた（/code-review）。スクロールのたびに控えておく
  const lastScrollTopRef = useRef(0);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      lastScrollTopRef.current = el.scrollTop;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [view]);
  useLayoutEffect(() => {
    const prev = prevLayoutRef.current;
    // 留め置きは行の本当の上端で（`jumpTops`。並べた行の日は同じ上端に並ぶ）。帯のためにずらした `tops` で留めると、
    // 並べた行の途中に着いて見出しが隠れた（PR の codex）
    prevLayoutRef.current = { tops: dayRows.jumpTops, days: dayRows.days };
    const el = scrollRef.current;
    const before = lastScrollTopRef.current;
    if (!prev || !el || before <= 0) return;
    const next = anchoredScrollTop(before, prev.tops, prev.days, dayRows.jumpTops, dayRows.days);
    if (next !== null && Math.abs(next - el.scrollTop) >= 1) {
      el.scrollTop = next;
      lastScrollTopRef.current = el.scrollTop;
    }
  }, [dayRows]);

  // カレンダーの日クリック → グリッドへ切り替えて該当日付の見出しへスクロール
  useEffect(() => {
    if (view !== "grid" || pendingScrollDay === null) return;
    const idx = rows.findIndex(
      (r) =>
        (r.kind === "header" && r.dayKey === pendingScrollDay) ||
        (r.kind === "pack" && r.segs.some((seg) => seg.dayKey === pendingScrollDay)),
    );
    if (idx >= 0) {
      // 行の上端（`rowTops`）へ直に置く（帯と同じ。仮想スクローラの測りは描き替えの後まで古いことがある）
      if (scrollRef.current) scrollRef.current.scrollTop = rowTops[idx];
      setPendingScrollDay(null);
    }
  }, [view, pendingScrollDay, rows, rowTops]);

  /** 骨組みごとに、束の取り直しを頼んだか（同じ骨組みでは1回まで。`pickStaleDays`） */
  const refetchedForRef = useRef<AskedFor<DaySummary[]>>({ summary: null, days: new Set() });

  const virtualItems = virtualizer.getVirtualItems();
  /** 一覧のサムネイルの列（`gridThumbs.ts`。同時に4枚、見えているものから、外れたら捨てる） */
  const gridLoader = useTileLoader(scrollRef, view === "grid", GRID_TILE_READS, {
    slotTimeoutMs: GRID_SLOT_TIMEOUT_MS,
    coveredBy: null,
  });
  const [recentThumbs] = useState(() => new RecentThumbs());

  // 可視範囲の日を追跡し、未取得（placeholder）の日をオンデマンドで取得する
  useEffect(() => {
    const visible = new Set<number>();
    const wanted: number[] = [];
    for (const vr of virtualItems) {
      const row = rows[vr.index];
      if (!row) continue;
      visible.add(row.dayKey);
      // 並べた行は日ぜんぶ（頭の日だけだと、画面に出ている2日目以降が控えの整理で捨てられ、行がほどけて
      // 読み直す、を繰り返した。/code-review）
      if (row.kind === "pack") for (const seg of row.segs) visible.add(seg.dayKey);
      if (row.kind === "placeholder") wanted.push(row.dayKey);
      // 索引で並べた日も、中身を取りに行く（届けば本番のタイルに替わる）
      if (row.kind === "cells" && row.light) wanted.push(row.dayKey);
      if (row.kind === "pack") for (const seg of row.segs) if (seg.light) wanted.push(seg.dayKey);
    }
    visibleDaysRef.current = visible;
    // 見えている「読み込み中の写真」の束の枚数がずれていたら、出したまま取り直す（上の `refreshSummary` で捨てない
    // 代わり。同じ骨組みには1回、読み途中なら届いた後にまた見る。`staleDays.ts`）
    if (visible.has(UNREAD_DAY)) {
      const items = dayItems.get(UNREAD_DAY);
      // 束は骨組みの最後に居る（並びの鍵が最も小さい）。全体を走査しない
      const last = summary[summary.length - 1];
      wanted.push(
        ...pickStaleDays(
          summary,
          new Map(last?.day_key === UNREAD_DAY ? [[UNREAD_DAY, last.count]] : []),
          new Map(items ? [[UNREAD_DAY, items.length]] : []),
          [UNREAD_DAY],
          null,
          inflightRef.current,
          refetchedForRef.current,
        ),
      );
    }
    // 1回の呼び出しにまとめる（見えている日と控えの日で分けると載せる回数が倍になり、帯を動かす間の描画が
    // 重くなった。win2）
    loadDays(wanted);
  }, [virtualItems, rows, loadDays, summary, dayItems]);

  /**
   * 帯のうち、**まだ絵の無い写真のid**（並びで見る。`memories` は絵が出来るたびに
   * 作り直されるので、配列の同一性では見られない）。
   *
   * **顔ぶれ全部ではなく、未生成のぶんだけを鍵にする**（PRのcodexの指摘）。
   * クラウドのみの写真は**永久に `thumb_state` が 2 にならない**——こちらから
   * 頼まないのだから当然で、「帯が埋まりきったら止める」では**その1枚のせいで
   * 止まらない**。プレースホルダが3割あるライブラリでは常時それになる
   */
  const bandPendingKey = useMemo(
    () =>
      memories
        .filter((m) => m.item.thumb_state < 2)
        .map((m) => m.item.id)
        .join(","),
    [memories],
  );
  /**
   * 帯のうち、**優先要求に載せてよいid**（実体がローカルにあるもの）。
   *
   * 生成の門は「自動パスではクラウドのみを開かない、**可視要求なら開く**」
   * （`thumbs.rs` の `want_final`）。帯を可視要求に載せると、
   * **「3年前の今日」＝いちばん実体が退避されやすい写真**を取りに行くことになる。
   * しかも帯はグリッドを開けば**勝手に出る**もので、利用者がスクロールして
   * 辿り着いたセルとは違う。ビューアの先読みと同じ理由で、クラウドのみは外す。
   * 判定（`cloud_only_media`）は属性を読むだけで、ダウンロードは起こさない。
   *
   * **答えが返るまでは頼まない**（空集合）。分からないものを頼む側へ倒すと、
   * 起動直後の一瞬だけ門が開く。帯を出していないときも聞かない——見えない絵の
   * ために属性読みを撒かないためで、**グリッドへ戻るたびに聞き直す**ことにもなる。
   * 開いたまま置かれた場合も [`CLOUD_ANSWER_TTL_MS`] で聞き直す——OneDriveの
   * 「空き容量を増やす」は更新日時も大きさも変えないので、古い「ローカルにある」を
   * 信じ続けると、そのままダウンロードを起こしうる。
   *
   * **聞き直しの最中も、古い答えは使わない**（ゲート1のP2）。答えに `at` を
   * 添えて、**読むときに寿命を見る**（ビューアの `cloudAnswer` と同じ形）。
   * 聞き直しのたびに空へ落とす手もあるが、それだと20秒ごとに帯のidが
   * 出たり消えたりして、優先要求が揺れる。**古ければその場で使わない**が素直
   */
  const [bandAskableIds, setBandAskableIds] = useState<ReadonlySet<number>>(
    new Set(),
  );
  /**
   * 直近の答えが**返った時刻**。状態ではなく ref に置く（ゲート2の指摘）。
   *
   * 状態に混ぜると、**中身が同じでも聞き直すたびに新しいオブジェクトになり**、
   * [`visibleMissing`] が作り直されて**可視領域の全idを送り直す**——
   * 利用者が何もしていないのに、20秒ごとに `get_by_id` が100件超。
   * 時刻は**読むときにしか要らない**ので、再計算を誘発しない置き場が正しい
   */
  const bandAnswerAtRef = useRef(0);
  /** 同じ顔ぶれなら**同じオブジェクトを返す**（先読みの `apply()` と同じ形） */
  const sameIds = (prev: ReadonlySet<number>, next: number[]) =>
    prev.size === next.length && next.every((id) => prev.has(id));
  useEffect(() => {
    if (view !== "grid" || filtering || bandPendingKey === "") {
      bandAnswerAtRef.current = 0;
      setBandAskableIds((prev) => (prev.size === 0 ? prev : new Set()));
      return;
    }
    // 帯は最大24枚なので上限には当たらないが、増やしたときに黙って断られない
    // ように切る（`cloud_only_media` は上限を超えるとエラーを返す）。
    // **聞いたぶんだけを答えに使う**（ゲート2の指摘）——切り落とした側を
    // 鍵のまま濾すと、**聞いてもいないidが「ローカルにある」として通る**。
    // 帯が24枚を超えた日に、いちばん開いてほしくない側へ倒れる
    const asked = bandPendingKey.split(",").map(Number).slice(0, CLOUD_ASK_MAX);
    let cancelled = false;
    let timer = 0;
    // **走ってよい問い合わせは常に1本**（ゲート1の指摘）。`focus` が飛行中に
    // 来ると、時計を止めても**答えを待っている側は生きている**ので、両方が
    // それぞれ次の時計を仕掛けて**ループが二重になる**（`timer` は片方しか
    // 掴めないので、後片付けでも止められない）。古い答えが新しい答えを
    // 上書きする道も同じところから来る
    let gen = 0;
    let inFlight = false;
    let rounds = 0;
    // **飛行中に来た焦点は、捨てずに積む**（ゲート2の指摘）。「待っている答えが
    // ループを続けるはず」は成り立たない——**その答えこそがループを止める**回が
    // ある（全部クラウドのみ、あるいは回数の上限）。しかもその答えは、
    // 利用者が実体を落とす**前**に読んだ属性で出来ている。取りこぼすと、
    // まさにこのリスナーが在る理由の場面で、帯が最後まで四角のまま残る
    let wantRestart = false;
    /** 答えが返った後の仕切り直し。焦点が待っていればそちらを優先する */
    const rearm = (armed: boolean) => {
      if (wantRestart) {
        wantRestart = false;
        rounds = 0;
        ask();
        return;
      }
      if (armed) {
        timer = window.setTimeout(ask, CLOUD_ANSWER_TTL_MS / 2);
        return;
      }
      // **止めるなら、答えも捨てる**（ゲート1のP2）。持ったまま止めると、
      // 「ローカルにある」がいつまでも残る——寿命は読むときにしか見ないので、
      // 誰も再計算しなければ古い答えのままである。**更新し続けているあいだだけ
      // 答えを持つ**、という形にすれば、その道は残らない。
      // 捨てた側の代償は「帯が埋まらない」だけで、開いて困る側へは倒れない
      bandAnswerAtRef.current = 0;
      setBandAskableIds((prev) => (prev.size === 0 ? prev : new Set()));
    };
    const ask = () => {
      const mine = ++gen;
      inFlight = true;
      cloudOnlyMedia(asked)
        .then((cloud) => {
          inFlight = false;
          if (cancelled || mine !== gen) return;
          const drop = new Set(cloud);
          const local = asked.filter((id) => !drop.has(id));
          // **古びたまま同じ答えが返ったら、作り直して再計算を起こす**（ゲート2の指摘）。
          // 同じ顔ぶれで `prev` を返すと React は描き直さず、[`visibleMissing`] の
          // memo も依存が変わらないので**寿命を読み直さない**。往復が寿命を越えた回に
          // 画面が動いていると、**帯を外したまま固まる**——ref の時刻だけ新しくなって、
          // 誰もそれを見ない。**古びていた回だけ**新しい集合にすればよく、
          // 間に合っている普段は `prev` のままで揺れない
          const wasStale =
            Date.now() - bandAnswerAtRef.current > CLOUD_ANSWER_TTL_MS;
          bandAnswerAtRef.current = Date.now();
          setBandAskableIds((prev) =>
            !wasStale && sameIds(prev, local) ? prev : new Set(local),
          );
          // **聞き直すのは「ローカルにある」が残っているあいだだけ。**
          // 答えには寿命がある（ゲート1のP2）——グリッドを開いたまま置くと
          // 聞き直す機会が来ず、その間に「空き容量を増やす」が走れば、古い
          // 「ローカルにある」を信じてプレースホルダを開きに行く。
          // 逆に**全部クラウドのみなら、こちらからは何も頼まない**ので、
          // 答えが古びても倒れるのは「絵が出ない」側だけ。**そこで止める**
          // **寿命より短い間隔で聞き直す**（ゲート2の指摘）。同じ長さだと、
          // 聞き直しの往復のあいだ必ず古い扱いになり、その隙に画面が動くと
          // 帯を外したまま `set_visible_priority` を投げる——`prioritize` は
          // 渡したidで先頭を作り直すので、**帯がグリッドの後ろへ落ちて、
          // 次の答えでまた前に出る**。半分にすれば途切れない
          rearm(local.length > 0 && ++rounds < BAND_CLOUD_MAX_ROUNDS);
        })
        // 聞けなかったら**頼まない**。ここは開いて困る側なので、迷ったら触らない。
        // 何も頼んでいない状態なので、分かるまで聞き直してよい
        .catch(() => {
          inFlight = false;
          if (cancelled || mine !== gen) return;
          bandAnswerAtRef.current = 0;
          setBandAskableIds((prev) => (prev.size === 0 ? prev : new Set()));
          rearm(++rounds < BAND_CLOUD_MAX_ROUNDS);
        });
    };
    ask();
    // **止めたぶんは、窓に戻ってきたときに聞き直す。**
    // 全部クラウドのみで時計を止めると、利用者がエクスプローラ側で実体を
    // 落としてきても気づけない（実体化は更新日時も大きさも変えないので
    // `library-updated` も出ない）。**手で落としてきた人は、必ずアプリへ戻ってくる**
    // ——そこが自然な聞き直しの機会で、放っておくあいだの値段は0
    const onFocus = () => {
      // **飛行中なら何もしない**（ゲート2の指摘）。焦点は連打されうる
      // （alt+tab、OSのダイアログが閉じた跳ね返り）。そのたびに世代を進めると
      // **どの答えも着地する前に捨てられ**、`at` が古いまま帯が要求から落ちる。
      // 待っている答えはもう返ってくるので、任せればよい
      if (inFlight) {
        wantRestart = true;
        return;
      }
      window.clearTimeout(timer);
      rounds = 0;
      ask();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [bandPendingKey, view, filtering]);

  // 差し替え（`applyPatches`）が写真を新しい日へ動かす表示か。検索中・送り出しは動かさないので、日で古さを
  // 見分けない（タイルの `day` も、`set_visible_priority` の `days` も。見分けると、動かないまま灰色で残る）
  const patchesMoveDays = askedRef.current.query === "" && filter !== "outgoing";
  // 可視領域のサムネイル未生成IDをバックエンドへ通知し、生成を優先させる
  const visibleMissing = useMemo(() => {
    const ids: number[] = [];
    // それぞれを並べていた日。撮影日が読まれて別の日へ移った写真は Rust が頼まない（新しいライブラリで、
    // 画面から去った写真の本番を作らない）
    // 帯（`memories`）の写真は日が動いても差し替わらないので null（見ない）
    const days: (number | null)[] = [];
    const seen = new Set<number>();
    // 高品質サムネイル未生成（なし or 即席のみ）を優先対象にする
    const want = (item: MediaItem, checkDay = true) => {
      if (item.thumb_state >= 2 || seen.has(item.id)) return;
      seen.add(item.id);
      ids.push(item.id);
      days.push(checkDay && patchesMoveDays ? item.day_key : null);
    };
    // **帯は `rows` に居ない。** 「3年前の今日」は `memories` として別に描いて
    // いるので、下の `rows` を歩くだけでは生成を頼まないまま**灰色の四角が残る**。
    // 段階B-3 で全件の事前生成をやめてから、帯だけが誰にも頼まれていなかった。
    // `prioritize` は引数順を保つので、画面のいちばん上にある帯を先に積む。
    // 出す条件は描画側と揃える——出していない帯の生成を頼むと、見えない絵に
    // キューを使う（`filtering` 中は帯そのものを隠している）。
    // **クラウドにしか実体が無いものは外す**（[`bandAskableIds`]。頼めば落ちてくる）。
    // 答えが古ければ、聞き直しが返るまで**帯には何も頼まない**
    const bandFresh =
      Date.now() - bandAnswerAtRef.current <= CLOUD_ANSWER_TTL_MS;
    if (view === "grid" && !filtering && bandFresh) {
      for (const m of memories) {
        if (bandAskableIds.has(m.item.id)) want(m.item, false);
      }
    }
    for (const vr of virtualItems) {
      const row = rows[vr.index];
      // 索引で並べたタイルは頼まない（中身が届いて本番のタイルになってから。今までと同じ時に頼む——速く動かす間に
      // 通り過ぎた写真の生成を積まない）
      if (row?.kind === "cells") {
        for (const cell of row.cells) if (!cell.light) want(cell.item);
      } else if (row?.kind === "pack") {
        for (const seg of row.segs) for (const cell of seg.cells) if (!cell.light) want(cell.item);
      }
    }
    return { ids, days };
  }, [virtualItems, rows, memories, view, filtering, bandAskableIds, patchesMoveDays]);
  useLayoutEffect(() => {
    visibleAskRef.current = new Set(visibleMissing.ids);
  }, [visibleMissing]);
  useEffect(() => {
    if (visibleMissing.ids.length === 0) return;
    const t = window.setTimeout(() => {
      setVisiblePriority(visibleMissing.ids, visibleMissing.days).catch(() => {});
    }, 150);
    return () => window.clearTimeout(t);
  }, [visibleMissing]);

  // 詳細ビューア: 位置 {dayKey, id} を実レコードへ解決する
  const viewerInfo = useMemo(() => {
    if (!viewer) return null;
    const dayIdx = dayIdxByKey.get(viewer.dayKey);
    if (dayIdx === undefined) return null;
    const items = viewerDayItems.get(viewer.dayKey);
    if (!items || items.length === 0) return null;
    const itemIdx =
      viewer.id === "first"
        ? 0
        : viewer.id === "last"
          ? items.length - 1
          : walkIndexOf(items, viewer.id);
    if (itemIdx < 0) return null;
    return { item: items[itemIdx], dayIdx, itemIdx, dayLength: items.length };
  }, [viewer, viewerDayItems, dayIdxByKey, walkIndexOf]);

  /** スコープのid → 列の中での位置。送りのたびに端から探さないため */
  const scopeIndexById = useMemo(() => {
    const map = new Map<number, number>();
    viewerScope?.forEach((e, i) => map.set(e.id, i));
    return map;
  }, [viewerScope]);
  /**
   * いまの絵がスコープの何番目か。**スコープなし・列の外なら `undefined`**。
   *
   * 列の外に出るのは、見ている最中に★を外した等で選んだものが一覧から
   * 消えたとき。そのときは一覧の歩き方へ落ちる（送りが利かなくなるより良い）
   */
  const scopeIdx =
    viewerScope && viewerInfo
      ? scopeIndexById.get(viewerInfo.item.id)
      : undefined;

  // ビューアの表示日をキャッシュ間引きの保護対象として共有する
  useEffect(() => {
    viewerDayRef.current = viewer?.dayKey ?? null;
  }, [viewer]);

  // ビューアの表示日と前後の日を先読みする（日またぎ移動を途切れさせない）
  useEffect(() => {
    if (!viewer || viewer.dayKey === OUTSIDE_DAY) return;
    if (!dayItems.has(viewer.dayKey)) loadDay(viewer.dayKey);
    const dayIdx = dayIdxByKey.get(viewer.dayKey);
    if (dayIdx === undefined) return;
    for (const nd of [dayIdx - 1, dayIdx + 1]) {
      const key = summary[nd]?.day_key;
      if (key !== undefined && !dayItems.has(key)) loadDay(key);
    }
  }, [viewer, dayItems, dayIdxByKey, summary, loadDay]);

  /**
   * いま見ている絵が、その日の中で何番目だったか。
   *
   * **居なくなったときの寄せ先**に使う。同じ番号には、いま繰り上がってきた
   * 次の1枚が居る（`U` で外した写真が一覧から消えたときの自然な着地点）
   */
  const lastViewerIdxRef = useRef(0);
  useEffect(() => {
    if (viewerInfo) lastViewerIdxRef.current = viewerInfo.itemIdx;
  }, [viewerInfo]);

  // 位置が解決不能になったとき（⚑や★を外して絞り込みから外れた、削除された、
  // 撮影日確定で別の日へ移った、サマリ更新でその日が消えた等）の後始末。
  //
  // **閉じずに隣へ寄せる**（0.2 ②・ゲート2のP2）。⚑で絞り込みながら `U` で
  // 外していくのは選別の本線の使い方で、そのたびにビューアが消えると
  // 選別が続けられない。寄せ先が無いときだけ閉じる（「読み込み中…」のまま
  // 操作不能で固まるのは防ぐ、という元の目的はそのまま）
  useEffect(() => {
    if (!viewer) {
      viewerHoldRef.current = null;
      return;
    }
    const items = viewerDayItems.get(viewer.dayKey);
    if (!items) return; // 未取得: ロード完了待ち（スタックではない）
    const resolvable =
      viewer.id === "first" || viewer.id === "last"
        ? items.length > 0
        : walkIndexOf(items, viewer.id) >= 0;
    // 待たせる印は、その写真を見ている間だけ効かせる（離れたら外す）
    const hold = viewerHoldRef.current;
    if (hold && hold.id !== viewer.id) viewerHoldRef.current = null;
    if (resolvable && dayIdxByKey.has(viewer.dayKey)) {
      viewerHoldRef.current = null;
      return;
    }
    // 日が移っている途中の写真（上の `viewerHoldRef`）。差分かサマリの取り直しが届けば上で解決する。
    // 期限が来れば印が外れて、ここを素通りする
    if (viewerHoldRef.current && viewerHoldRef.current.id === viewer.id) return;

    // スコープで開いているなら、列の**次**（無ければ前）で、いま一覧に
    // 居るものへ寄せる。列は作り直さない設計なので、消えたidも席は残っている
    if (viewerScope && typeof viewer.id === "number") {
      const idx = scopeIndexById.get(viewer.id);
      if (idx !== undefined) {
        for (const dir of [1, -1] as const) {
          for (let k = idx + dir; k >= 0 && k < viewerScope.length; k += dir) {
            const at = viewerScope[k];
            const dayList = viewerDayItems.get(at.day_key);
            // 未取得の日は「居るかもしれない」側に倒す（行けば取りに行く）
            if (dayList && !dayList.some((x) => x.id === at.id)) continue;
            setViewer({ dayKey: at.day_key, id: at.id });
            return;
          }
        }
      }
    }
    // 通常オープン: **同じ日の同じ番号**へ寄せる（繰り上がってきた1枚）
    if (items.length > 0 && dayIdxByKey.has(viewer.dayKey)) {
      const i = Math.min(lastViewerIdxRef.current, items.length - 1);
      setViewer({ dayKey: viewer.dayKey, id: items[i].id });
      return;
    }
    setViewer(null); // その日ごと消えた
  }, [
    viewer,
    viewerDayItems,
    dayIdxByKey,
    viewerScope,
    scopeIndexById,
    walkIndexOf,
    viewerHoldExpired,
  ]);

  /**
   * 送りの動き（2026-09-27 の利用者の選択: なし／スライド／フェード、既定はスライド。
   * スライドショーは別に選び、既定はフェード）。
   *
   * **動かすのは、送った側が「送った」と名乗ったときだけ**——`moveViewer` と下の帯。
   * 開いた直後・消えた絵の寄せ直し・組の先頭への寄せ直しは名乗らないので、その場で差し替わる。
   * 名乗るときに**いま見えている絵**（原寸か下敷き）の URL と位置を控え、次の絵が出た描画で
   * それを残像として送り出す。**控えるのは送る直前**——次の絵へ移ったあとでは、原寸の
   * `<img>` はもう新しい絵を指している
   */
  const navIntentRef = useRef<{
    fromId: number;
    dir: 1 | -1;
    slideshow: boolean;
    /** OS のキーの繰り返し（押しっぱなし）で送ったか */
    repeat: boolean;
    at: number;
    ghost: { src: string; rect: DOMRect } | null;
  } | null>(null);
  /**
   * いま処理しているキーが OS の繰り返しか。キーの受け口がその場で立て、同じ処理の中で
   * 呼ばれた送りだけが読む（処理が終わると下ろす）——クリックの送りや、送らないキーの
   * 押しっぱなしには効かない（ゲート2）
   */
  const keyRepeatRef = useRef(false);
  /** 絵を載せる台（送りの動きで動かす箱）。原寸・下敷き・動画・逃げ道がこの中に居る */
  const stageRef = useRef<HTMLDivElement>(null);
  /** いま見えているのが原寸か下敷きか（描画のたびに下で書く。`markNav` が読む） */
  const visibleRef = useRef<{ id: number; which: "full" | "thumb" | null } | null>(null);
  /** いま見えている絵の要素（原寸か下敷き）。動画・逃げ道・まだ何も無いときは null */
  const shownImageEl = useCallback((): HTMLImageElement | null => {
    const which = visibleRef.current?.which;
    const sel =
      which === "full"
        ? "img.viewer-image"
        : which === "thumb"
          ? "img.viewer-thumb"
          : null;
    return sel ? (stageRef.current?.querySelector<HTMLImageElement>(sel) ?? null) : null;
  }, []);
  const markNav = useCallback((dir: 1 | -1, slideshow: boolean) => {
    const shown = visibleRef.current;
    if (!shown) return;
    // タイルから広がる途中なら、見えているのはその箱（台は隠れている）。残像は箱から作る——隠れた原寸から作ると、
    // 1コマだけ全開の大きさに跳ねる（#229 の win の実機）
    const growing = document.querySelector<HTMLElement>(".tile-zoom-box");
    const growingImg = growing?.querySelector("img");
    // 動画は残像を作らない（台だけが入ってくる）
    const el = growing && growingImg ? growingImg : shownImageEl();
    const src = el?.currentSrc;
    navIntentRef.current = {
      fromId: shown.id,
      dir,
      slideshow,
      repeat: keyRepeatRef.current,
      at: Date.now(),
      ghost:
        el && src
          ? { src, rect: (growing && growingImg ? growing : el).getBoundingClientRect() }
          : null,
    };
  }, [shownImageEl]);
  /**
   * ビューアで利用者が最後に自分で動かした向き（dev #75）。動画のフィルター中と、選んだものだけで開いているときは、
   * 動画が終わったらこの向きへ続ける（`afterVideoEnded`）。-1 はひとつ新しい項目（グリッドは新しい順なので撮った順の
   * 向き）、1 はひとつ古い項目。キー・前後のボタン・帯で実際に動いたときだけ覚え、判定の後の自動送り・スライドショー・
   * 続けて再生の送りでは変えない（`moveViewer` の `remember`）。開き直したら・閉じたら忘れる（null は撮った順＝-1 と
   * 同じ扱い。2026-11-16 利用者の選択）
   */
  const lastMoveDirRef = useRef<ViewerDir | null>(null);
  /** 選んだものの列の席 `k` が、一覧から消えているか（読めた日に居ない。未取得の日は居る側。`nextScopeIndex`） */
  const scopeGone = useCallback(
    (k: number) => {
      const at = viewerScope?.[k];
      if (!at) return true;
      const dayList = viewerDayItems.get(at.day_key);
      return !!dayList && !dayList.some((x) => x.id === at.id);
    },
    [viewerScope, viewerDayItems],
  );
  /** 選んだものの列で、動画だけを歩くときに飛ばす席（消えた席と写真）。すべての動画を繰り返すとき（#372） */
  const scopeVideoGone = useCallback(
    (k: number) => scopeGone(k) || !viewerScope?.[k]?.is_video,
    [scopeGone, viewerScope],
  );
  /**
   * ビューアを1枚進める(+1)/戻す(-1)。wrapは末尾→先頭のループ。
   * `slideshow` はスライドショーが送ったとき（送りの動きをスライドショーの設定で選ぶ）
   */
  const moveViewer = useCallback(
    (
      dir: 1 | -1,
      wrap = false,
      slideshow = false,
      remember = !slideshow,
      // 選んだものの列で写真を飛ばし、動画だけを歩く（すべての動画を繰り返す。次へも端から戻るのも動画へ着く。
      // #372 の win の実機: 戻る先の端が写真だと止まった）。スライドショーと手の送りは写真にも着くので偽
      videosOnlyWalk = false,
    ) => {
      if (!viewerInfo) return;
      // 送るときは向きを名乗る（送りの動き）。端で送れなかったときは名乗らない
      const go = (to: ViewerPos) => {
        markNav(dir, slideshow);
        //実際に動いたときだけ、利用者の向きとして覚える（端で何も動かなかったキーでは覚えない。dev #75）
        if (remember) lastMoveDirRef.current = dir;
        setViewer(to);
      };
      // 選択スコープで開いているあいだは、その列の中だけを歩く（0.2 ②）。
      // 日をまたいでも列の順に進む——選んだ範囲が一覧の並びで固定してある
      if (viewerScope && scopeIdx !== undefined) {
        // **一覧から消えた席は飛ばす**（ゲート2のP2）。⚑を外した・消したものが
        // 列には残っているので、そこへ歩くと行き止まりになる。
        // 未取得の日は「居るかもしれない」側に倒す（行けば取りに行く）
        const skip = videosOnlyWalk ? scopeVideoGone : scopeGone;
        const k = nextScopeIndex(viewerScope.length, scopeIdx, dir, skip);
        if (k >= 0) {
          const at = viewerScope[k];
          // まだ読めていない日へ入る: 組の順が分からない。読めたら来た向きの端へ寄せる
          if (!viewerDayItems.get(at.day_key) && pairView === "both") pendingOpenIdRef.current = { id: at.id, dir };
          go({ dayKey: at.day_key, id: at.id });
          return;
        }
        // 端から戻る: 向きの最初へ（スライドショーの一周は 1＝先頭、すべてを繰り返す動画は撮った順なら -1＝末尾）。
        // 消えた席は飛ばす（送りと同じ歩き方。`wrapScopeIndex`）
        const w = wrap ? wrapScopeIndex(viewerScope.length, dir, skip) : -1;
        if (w >= 0) {
          const at = viewerScope[w];
          // 戻るときも、その日が読めていなければ組の来た向きの端へ寄せ直す（#168 の codex）
          if (!viewerDayItems.has(at.day_key) && pairView === "both") pendingOpenIdRef.current = { id: at.id, dir };
          go({ dayKey: at.day_key, id: at.id });
        }
        return;
      }
      const { dayIdx, itemIdx } = viewerInfo;
      const items = viewerDayItems.get(summary[dayIdx].day_key);
      if (!items) return;
      const ni = itemIdx + dir;
      if (ni >= 0 && ni < items.length) {
        go({ dayKey: summary[dayIdx].day_key, id: items[ni].id });
        return;
      }
      const nd = dayIdx + dir;
      if (nd >= 0 && nd < summary.length) {
        go({
          dayKey: summary[nd].day_key,
          id: dir === 1 ? "first" : "last",
        });
      } else if (wrap && summary.length > 0) {
        // 向きの最初へ（スライドショーは 1＝いちばん新しい日の頭、撮った順の繰り返しは -1＝いちばん古い日の尻）
        if (dir === 1) go({ dayKey: summary[0].day_key, id: "first" });
        else go({ dayKey: summary[summary.length - 1].day_key, id: "last" });
      }
    },
    [viewerInfo, viewerDayItems, summary, viewerScope, scopeIdx, pairView, markNav, scopeGone, scopeVideoGone],
  );

  /** 判定キーのあと次の絵へ送るか（設定・既定ON）。古い設定ファイルには無い */
  const autoAdvance = config?.viewer?.auto_advance ?? true;
  /**
   * 選別の判定（0.2 ②）。`P` で選び（⚑を付け）、`U` で選び直す（⚑を外す）。
   *
   * **★とは別の棚**に印を付ける。★は「あとで見返したい写真」、⚑は
   * 「この連写から残す1枚」で、混ぜると選別のたびに★の棚が荒れる
   * （2026-08-18の利用者判断）。
   *
   * トグルの `f` と違い**押した向きに決める**ので、連写を見ながら `P` を
   * 連打しても付けたり外したりにならない。自動送りがONなら続けて次の絵へ。
   * 印の反映は楽観的更新なので、書き込みを待たずに送ってよい
   */
  /**
   * ボツの候補に入れる・戻す（0.2 ③）。**印だけでファイルは触らない**。
   * 実際にゴミ箱へ入るのは関所で確定したときの1回だけ。
   */
  const markReject = useCallback((item: MediaItem, on: boolean) => {
    setRejected((prev) => {
      if (on === prev.has(item.id)) return prev;
      const next = new Map(prev);
      if (on) next.set(item.id, item);
      else next.delete(item.id);
      return next;
    });
  }, []);

  /**
   * 判定した合図を絵の上に一瞬出す（2026-08-19の利用者指摘）。
   *
   * **自動送りがONだと、押した相手はもう画面に居ない**。道具の帯の★や⚑は
   * 1.8秒で消えるので、押したそばから「いま何をしたのか」の手掛かりが
   * 無くなっていた。ここは*何をしたか*を短く出す係で、*いまの絵がどうなって
   * いるか*は絵の上の常設バッジが受け持つ。
   *
   * `seq` を毎回変えるのは、同じ判定を連打したときに**アニメーションを
   * 掛け直す**ため（Reactはkeyが同じだと要素を作り直さない）。
   */
  const [viewerFlash, setViewerFlash] = useState<{
    kind: ViewerFlashKind;
    seq: number;
  } | null>(null);
  const flashSeq = useRef(0);
  const flashTimer = useRef<number | undefined>(undefined);
  const flashViewer = useCallback((kind: ViewerFlashKind) => {
    flashSeq.current += 1;
    setViewerFlash({ kind, seq: flashSeq.current });
    window.clearTimeout(flashTimer.current);
    // CSSの表示時間より少しだけ長く置く（消え際で要素を抜くとちらつく）
    flashTimer.current = window.setTimeout(() => setViewerFlash(null), 900);
  }, []);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  /**
   * ★・⚑ を**付けた**瞬間の弾み（デザインレビュー）。付けた写真の id を持つ——自動送りで隣の写真へ移ったとき、
   * 既に付いている写真で弾まないように（/code-review）。外したとき・付いている写真で P を押し直したときは呼ばない。
   * 動き（200ms）が済んだら消す（消さないと、行って戻ったときに作り直されてまた弾む）
   */
  const [toolPop, setToolPop] = useState<{ kind: "fav" | "pick"; id: number; seq: number } | null>(null);
  const toolPopTimer = useRef<number | undefined>(undefined);
  const popTool = useCallback((kind: "fav" | "pick", id: number) => {
    setToolPop({ kind, id, seq: Date.now() });
    window.clearTimeout(toolPopTimer.current);
    toolPopTimer.current = window.setTimeout(() => setToolPop(null), 300);
  }, []);
  useEffect(() => () => window.clearTimeout(toolPopTimer.current), []);

  /** ビューアの `F`・☆ボタン。トグルなので、**どちらに転んだか**を合図に出す */
  const favoriteViewer = useCallback(
    (item: MediaItem) => {
      // ライブラリの外の写真（負の id）には印を付けない（記録が無い。ビューアだけの窓で開いたもの）
      if (item.id < 0) return;
      flashViewer(item.favorite ? "unfav" : "fav");
      if (!item.favorite) popTool("fav", item.id);
      // 組の両方を**見ている側の向き**にそろえる（片方ずつトグルすると、ずれた組が逆向きにずれる）
      markStackRef.current(viewerTargets(item), "favorite", !item.favorite);
    },
    [flashViewer, viewerTargets, popTool],
  );

  /**
   * ビューアの✕ボタン。キーの `X` と違って**トグル**で、**送らない**
   * ——マウスで押す人は、押した1枚がその場でどうなったかを見たい
   */
  const rejectTool = useCallback(
    (item: MediaItem) => {
      // ライブラリの外の写真（負の id）には印を付けない（記録が無い。ビューアだけの窓で開いたもの）
      if (item.id < 0) return;
      const on = !rejectedRef.current.has(item.id);
      const targets = viewerTargets(item);
      for (const f of targets) markReject(f, on);
      const picked = targets.filter((f) => f.picked);
      if (on && picked.length > 0) markStackRef.current(picked, "picked", false);
      flashViewer(on ? "reject" : "unflag");
    },
    [markReject, flashViewer, viewerTargets],
  );

  /** ビューアの⚑ボタン。**送らない**——押した相手を見たままにする */
  const pickViewer = useCallback(
    (item: MediaItem, pick: boolean) => {
      // ライブラリの外の写真（負の id）には印を付けない（記録が無い。ビューアだけの窓で開いたもの）
      if (item.id < 0) return;
      flashViewer(pick ? "pick" : "unflag");
      if (pick && !item.picked) popTool("pick", item.id);
      markStackRef.current(viewerTargets(item), "picked", pick);
    },
    [flashViewer, viewerTargets, popTool],
  );

  const judgeViewer = useCallback(
    (item: MediaItem, pick: boolean) => {
      // ライブラリの外の写真（負の id）には印を付けない（記録が無い。ビューアだけの窓で開いたもの）
      if (item.id < 0) return;
      const targets = viewerTargets(item);
      if (pick && !item.picked) popTool("pick", item.id);
      markStackRef.current(targets, "picked", pick);
      // **判定は1枚につき1つ**。⚑を付けた写真がボツの候補に残っていると、
      // 関所で「選んだはずの1枚」がゴミ箱の列に並ぶ。`U` は両方を外す
      for (const f of targets) markReject(f, false);
      flashViewer(pick ? "pick" : "unflag");
      if (autoAdvance) moveViewer(1, false, false, false); //判定の後の自動送りは利用者の向きにしない（dev #75）
    },
    [markReject, flashViewer, autoAdvance, moveViewer, viewerTargets, popTool],
  );

  /**
   * `X` の判定（0.2 ③）。`P` と同じく**押した向きに決める**ので、
   * 連写を見ながら連打してもトグルにならない。自動送りがONなら続けて次へ。
   */
  const rejectViewer = useCallback(
    (item: MediaItem) => {
      // ライブラリの外の写真（負の id）には印を付けない（記録が無い。ビューアだけの窓で開いたもの）
      if (item.id < 0) return;
      const targets = viewerTargets(item);
      for (const f of targets) markReject(f, true);
      // **判定は1枚につき1つ**（`judgeViewer` の逆向き）。⚑を付けた1枚を
      // あとで✕にしたとき、⚑が残っていると「入れずに閉じる」で戻ったあとに
      // **最後の判定と逆の印だけが残る**（ゲート1の指摘）
      const picked = targets.filter((f) => f.picked);
      if (picked.length > 0) markStackRef.current(picked, "picked", false);
      flashViewer("reject");
      if (autoAdvance) moveViewer(1, false, false, false); //判定の後の自動送りは利用者の向きにしない（dev #75）
    },
    [markReject, flashViewer, autoAdvance, moveViewer, viewerTargets],
  );

  /**
   * 抽出（Issue #13）が走っている最中か。
   *
   * **押しっぱなしを止めるために要る**。HEICは詰め直しに実測0.6〜1秒
   * かかるので（`servedSize` の項）、押しても何も起きない時間がそれだけ
   * ある。二度押しでその倍を待たせない
   */
  const [extracting, setExtracting] = useState(false);
  /**
   * いま出ている絵のid。**待っている間に送られたかを見るためだけ**に持つ
   * （下の `flashExtract`）。`viewerItem` はこれより後で決まるので、
   * 中身を入れるのはあちらの隣のeffect
   */
  const viewerItemIdRef = useRef<number | null>(null);

  /**
   * 抽出の合図を出す。**送った先の絵の上には出さない**。
   *
   * 合図は絵の真ん中に出るので、押したあと隣へ送っていると
   * 「コピーしました」が**コピーしていない写真の上**に乗る。HEICは詰め直しに
   * 0.6〜1秒かかるので、間に合う（RAWは実測65msなので、まず起きない）。
   *
   * 出さないだけで**取り出しそのものは済んでいる**——クリップボードにも
   * ファイルにも入っている。嘘の合図を出すよりは黙るほうを採る
   */
  const flashExtract = useCallback(
    (item: MediaItem, kind: ViewerFlashKind) => {
      if (viewerItemIdRef.current === item.id) flashViewer(kind);
    },
    [flashViewer],
  );

  /**
   * 抽出（Issue #13）: いま出ている絵をファイルへ保存する。
   *
   * 名前の既定は**元の名前の拡張子だけ替えたもの**（`IMG_0001.CR3` →
   * `IMG_0001.jpg`）。詰め直さない形式は綴りもそのまま——渡すのは原本の
   * コピーなので、中身と拡張子が食い違わない。
   *
   * 置き場所は**前回保存した先**（無ければ「ピクチャ」）。同じ場所へ何枚も
   * 取り出す使い方で、毎回たどり直させないため（`extract_suggested_path`）。
   */
  /**
   * 抽出（保存・コピー）が走っているか。**描画を待たずに読める印**——`extracting` の state は次の描画まで古く、
   * 右クリックの「コピー」は帯のボタンの伏せ方を通らないので、保存の途中に割り込めた（#207 の PR codex）
   */
  const extractingRef = useRef(false);
  const saveViewerImage = useCallback(
    async (item: MediaItem) => {
      if (extractingRef.current) return;
      extractingRef.current = true;
      setExtracting(true);
      // **ダイアログを出すところまで囲う**。`extractSuggestedPath` も `save` も
      // 転ぶことがある（行が消えている・OSがダイアログを出せない）。外に置くと
      // `void` が握り潰して、**押しても何も起きないボタン**になる
      try {
        // 綴りはRustが組む（フォルダの区切りも拡張子もあちらの知識）
        const defaultPath = await extractSuggestedPath(item.id);
        const dot = defaultPath.lastIndexOf(".");
        // **小文字にする**。GTKの絞り込みは大小を区別するので、`IMG_0001.JPG`
        // から作った `*.JPG` を渡すと、Linuxの保存ダイアログでは `.jpg` が
        // 並ぶフォルダが**空に見える**。書く名前のほうは原本の綴りのまま
        const ext = (dot > 0 ? defaultPath.slice(dot + 1) : "jpg").toLowerCase();
        const dest = await save({
          title: t.extractSaveTitle,
          defaultPath,
          filters: [{ name: t.extractFilter, extensions: [ext] }],
        });
        // 選ばずに閉じた。**何も起きていないので合図も出さない**
        if (!dest) return;
        await saveDisplayImage(item.id, dest);
        flashExtract(item, "saved");
      } catch (e) {
        // 原本の上に書こうとした（Rustが名指しで返す唯一の理由）。
        // 「保存できませんでした」では、次に何をすればよいか分からない
        flashExtract(
          item,
          errText(e).includes(EXTRACT_DEST_IS_SOURCE)
            ? "extractSameFile"
            : "extractFailed",
        );
      } finally {
        extractingRef.current = false;
        setExtracting(false);
      }
    },
    [flashExtract],
  );

  /** 抽出（Issue #13）: いま出ている絵をクリップボードへ載せる。 */
  /**
   * 絵をクリップボードへ（ビューアの帯・`Ctrl+C`・右クリック。ADR の B-1）。**1本の道にする**——右クリックだけ
   * 別に呼ぶと、二度押しの守りと知らせ方がずれた（#207 のゲート2）。
   *
   * - 走っている間は受け付けない（HEIC・大きな TIFF は起こすのに1秒前後かかり、二度押しで2本走る）
   * - 知らせはビューアに出ているならその絵の上（`flashExtract`）、一覧からなら状態の1行／失敗の面
   */
  const copyViewerImage = useCallback(
    async (item: MediaItem) => {
      if (extractingRef.current) return;
      extractingRef.current = true;
      setExtracting(true);
      const onViewer = viewerItemIdRef.current === item.id;
      // 一覧からは進んでいることを先に言う。大きな RAW や HEIC は起こすのに数秒〜十数秒かかり、その間は前の
      // 「コピーしました」が残って、済んだのか進んでいるのか見分けられなかった（win の実機、2026-10-16）
      if (!onViewer) setStatus(t.extractCopying);
      try {
        await copyDisplayImage(item.id);
        if (onViewer) flashExtract(item, "copied");
        else setStatus(t.extractCopied);
      } catch (e) {
        if (onViewer) flashExtract(item, "extractFailed");
        else {
          // 「コピーしています…」を残さない（失敗の面が消えた後に、まだ進んでいるように見える。PR の codex）
          setStatus("");
          fail(errText(e));
        }
      } finally {
        extractingRef.current = false;
        setExtracting(false);
      }
    },
    [flashExtract, fail],
  );

  /**
   * ビューアを閉じる要求（0.2 ③）。**✕の印が残っていれば関所を出す**。
   *
   * 印はファイルを動かしていないので、ここを素通しすると
   * 「ボツにしたのに何も起きていない」に見える。逆に、関所を出せずに
   * 落ちた場合も**何も消えない側**に倒れる
   */
  const requestCloseViewer = useCallback(() => {
    if (rejectedRef.current.size > 0) setRejectGate({ closeAfter: true });
    else closeViewerRef.current();
  }, []);

  const viewerItem = viewerInfo?.item ?? null;
  /**
   * 手前に幕（ビューア・設定・取り込み・パレット・一覧・印刷・情報・ボツの確認）がある間は、後ろの一覧と帯を
   * **inert** にする——UI Automation や読み上げに後ろの「選択」ボタンが並び、手前の幕と区別が付かなかった
   * （pictkura-dev #65 の基準線、win の実測）。右クリックのメニューは幕ではないので含めない
   */
  /**
   * ビューアより手前に出る幕（ビューアの上でも開く）。`curtainRef`（キーを幕へ渡すか）もこれを使う——幕の一覧を
   * 何か所にも写すと、足したときに片方だけ漏れる（ゲート2）
   */
  const curtainUp =
    wizardOpen ||
    settingsOpen ||
    shortcutsOpen ||
    paletteOpen ||
    rejectGate !== null ||
    infoFor !== null ||
    printFor !== null ||
    printSheetFor !== null;
  const backgroundInert = viewer !== null || curtainUp;
  /**
   * React 18 は `inert` を知らないので、文字列の属性として渡す（無いときは付けない）。**React 19 に上げたら**
   * `inert={真偽}` に替える——19 は `inert` を真偽で読むので、空文字は「付けない」になって黙って効かなくなる
   */
  const inertWhen = (on: boolean) =>
    (on ? { inert: "" } : {}) as React.HTMLAttributes<HTMLElement>;
  const inertProps = inertWhen(backgroundInert);
  // 幕を開いたときにフォーカスを持っていた後ろの要素（inert にするとフォーカスが外れる）。閉じたら戻す——戻さないと
  // フォーカスが <body> へ落ち、Tab が先頭からになる（ゲート2）
  const focusBeforeCurtainRef = useRef<HTMLElement | null>(null);
  /** 後ろ（幕・メニューの外）で最後にフォーカスを持った要素。幕を閉じたときの戻り先 */
  const lastBackgroundFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target;
      if (el instanceof HTMLElement && !el.closest('[role="dialog"], [role="menu"], [inert]')) {
        lastBackgroundFocusRef.current = el;
      }
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, []);
  /**
   * ビューアの外枠。開いたとき・上の幕（情報・ボツの確認…）を閉じてビューアへ戻ったときに、フォーカスをここへ
   * 移す——後ろは inert なので、移さないと <body> に残り、読み上げがビューアの名前を読まない（win の実測、
   * pictkura-dev #65）
   */
  const viewerRootRef = useRef<HTMLDivElement>(null);
  const viewerOpen = viewer !== null;
  useEffect(() => {
    if (!viewerOpen || curtainUp) return;
    const active = document.activeElement;
    const root = viewerRootRef.current;
    if (root && (!active || active === document.body || !root.contains(active))) {
      root.focus({ preventScroll: true });
    }
  }, [viewerOpen, curtainUp]);
  useLayoutEffect(() => {
    if (backgroundInert) {
      if (focusBeforeCurtainRef.current === null) {
        // **いまの activeElement は使わない**——幕の中の部品が autoFocus で先に取っている（情報の「閉じる」。
        // win の追跡、#234）か、メニューの項目が消えて <body> に落ちている。後ろで最後にフォーカスを持った要素へ戻す
        focusBeforeCurtainRef.current = lastBackgroundFocusRef.current;
      }
      return;
    }
    const el = focusBeforeCurtainRef.current;
    focusBeforeCurtainRef.current = null;
    if (el?.isConnected && !el.closest("[inert]")) el.focus({ preventScroll: true });
  }, [backgroundInert]);

  /**
   * グリッドとビューアの間の動き（dev #52）。開くときはタイルから、閉じるときはいまの写真のタイルへ。
   * 動きを減らす設定・カレンダー・動画・絵がまだ無いときは動かさず、これまでどおりその場で切り替える
   */
  const [tileZoom, setTileZoom] = useState<Zoom | null>(null);
  /** 閉じる（動きつき）。`requestCloseViewer` は依存を持たないので、描画が確定するたびに差し替えるこの口を呼ぶ */
  const closeViewerRef = useRef<() => void>(() => setViewer(null));
  /** タイルとの間を動かすか。動きを減らす OS と、送りの動きを「なし」にした設定では動かさない */
  const tileZoomOn = () => zoomAllowed() && handTransition !== "none";
  const closeViewerWithZoom = () => {
    const shown = visibleRef.current;
    const el = shownImageEl();
    const src = el?.currentSrc;
    if (!shown || !el || !src || view !== "grid" || !tileZoomOn()) {
      // 開く途中の動きが残っていれば一緒に消す（空のグリッドの上で広がり続けない）
      setTileZoom(null);
      setViewer(null);
      return;
    }
    const id = shown.id;
    // 開く途中なら、見えているのは広がっている箱。そこから縮め、地もそのときの濃さから薄める——全開の絵から
    // 始めると、1コマだけ写真が大きくなり暗い地がパッと出る（#229 の win の実機）
    const growing =
      tileZoom?.kind === "open"
        ? document.querySelector<HTMLElement>(".tile-zoom-box")
        : null;
    const viewerEl = document.querySelector<HTMLElement>(".viewer");
    // 絵が描かれている部分から縮める（下敷きの箱は絵より横長・縦長になりうる）
    const from = growing
      ? boxOf(growing.getBoundingClientRect())
      : containBox(boxOf(el.getBoundingClientRect()), el.naturalWidth, el.naturalHeight);
    const backFrom =
      growing && viewerEl ? Number(getComputedStyle(viewerEl).opacity) : undefined;
    setViewer(null);
    // 戻る先を測るまで、写真はいまの場所に止めて描く（消してから縮めると一瞬グリッドだけが見える）
    const zoomSrc = growing && tileZoom ? tileZoom.src : src;
    setTileZoom({
      kind: "close",
      src: zoomSrc,
      from,
      to: null,
      backFrom,
    });
    /** 戻る先のタイル。グリッドの見えている範囲に**丸ごと**入っているときだけ */
    const tileBox = (): Box | null => {
      const scroller = scrollRef.current;
      const img = scroller?.querySelector<HTMLImageElement>(
        `[data-ids~="${id}"] img.cell`,
      );
      if (!scroller || !img) return null;
      const r = img.getBoundingClientRect();
      const v = scroller.getBoundingClientRect();
      if (r.width === 0 || r.top < v.top || r.bottom > v.bottom) return null;
      return boxOf(r);
    };
    // 送った先の写真は、グリッドでは画面の外に居ることがある。そのときはそこまで送る
    if (!tileBox()) {
      const idx = rows.findIndex(
        (r) =>
          (r.kind === "cells" && r.cells.some((c) => c.files.some((f) => f.id === id))) ||
          (r.kind === "pack" &&
            r.segs.some((seg) => seg.cells.some((c) => c.files.some((f) => f.id === id)))),
      );
      // 行の中央を画面の中央へ。位置は `rowTops` で引く（帯・カレンダーと同じ）
      const el = scrollRef.current;
      if (idx >= 0 && el) {
        const h = (rowTops[idx + 1] ?? rowTops[idx]) - rowTops[idx];
        el.scrollTop = Math.max(0, rowTops[idx] + h / 2 - el.clientHeight / 2);
      }
    }
    // 送った分の行が描かれてから測る
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const to = tileBox();
        setTileZoom((z) =>
          z && z.kind === "close" && z.src === zoomSrc && z.to === null && !z.lost
            ? to
              ? { ...z, to }
              : { ...z, lost: true }
            : z,
        );
      }),
    );
  };
  useLayoutEffect(() => {
    closeViewerRef.current = closeViewerWithZoom;
  });
  // 残った動きを止める: 開く動きの途中で別の写真へ送った・閉じた、閉じる動きの途中で開き直した（動きのない道でも）
  useEffect(() => {
    if (!tileZoom) return;
    const stale =
      tileZoom.kind === "close" ? viewer !== null : viewer?.id !== tileZoom.id;
    if (stale) setTileZoom(null);
  }, [viewer, tileZoom]);
  /** 情報パネルを描くか・ファイルの節を読むか */
  const infoOpen = showExif && viewerItem !== null;
  /**
   * 写真の側から空ける幅（px）。**I を押しているかだけで決める**——表示中の1枚で決めると、まだ読んでいない日へ
   * 送った間だけ 0 に戻り、絵と「次へ」が横に跳ねる（ゲート2）
   */
  const infoReserve = showExif ? EXIF_PANEL_WIDTH + EXIF_PANEL_INSET : 0;
  // 抽出の合図が「送った先の絵」に乗らないように控える（`flashExtract`）
  useEffect(() => {
    viewerItemIdRef.current = viewerItem?.id ?? null;
  }, [viewerItem]);

  // 動画を開いたら、絵を出す前に**1回だけ**状態を聞く。
  // クラウドのみのファイルは開いた瞬間にダウンロードが始まってしまうので、
  // `<video>` を出す前に知る必要がある
  const viewerVideoId = viewerItem?.is_video ? viewerItem.id : undefined;
  useEffect(() => {
    if (viewerVideoId === undefined) return;
    let cancelled = false;
    videoStatus(viewerVideoId)
      .then((info) => {
        if (!cancelled) setVideoInfo(info);
      })
      .catch(() => {
        // 聞けなかったら今までどおり再生を試みる（黙って止めない）
        if (!cancelled)
          setVideoInfo({
            plays_in_app: true,
            cloud_only: false,
            exists: true,
            presence: "present",
            path: "",
          });
      });
    return () => {
      cancelled = true;
    };
  }, [viewerVideoId]);

  // ===== 原寸の先読み（0.2 ①）=====
  //
  // 送りで隣へ行ったとき「もう出ている」状態を作る。実測で24MP JPEGの
  // デコードは `<img>.decode()` 経由で130ms、**先読み済みなら0.0〜0.5ms**。
  // 守るべき制約が3つある:
  //
  // - **総画素の崖**（[`PRELOAD_BUDGET_BYTES`]）。踏むと全滅するので下で止める
  // - **クラウドのみのファイルは触らない**。先読みは利用者の意思ではないので、
  //   裏でOneDriveのダウンロードを走らせてはいけない
  // - **詰め直しの要る形式は隣の1枚だけ**（HEICは1枚0.6〜1秒）

  // 以下の印は**真偽値ではなくidで持つ**。送った直後の1コミットでは、
  // 状態を戻すeffectがまだ走っておらず、真偽値だと「前の絵が出ている」を
  // 新しい絵の判定に使ってしまう（ゲート2のP2-1）。idなら一致しないので、
  // 1コミット目から正しく閉じる

  /**
   * 原寸が**実際に出た**絵のid（0.2 ②）。
   *
   * 下の [`loadedId`] と分けてあるのは、原本が消えている・取り寄せられない・
   * 詰め直せないときに `onError` が走るから。あちらで下敷きを外すと、
   * **出ていたサムネイルまで消えて真っ黒になる**（ゲート1のP2）
   */
  const [fullShownId, setFullShownId] = useState<number | null>(null);
  /**
   * 原寸の**デコードまで済んだ**絵のid（送りの動きが待つ印）。`load` は画素を描ける前に来る
   * ——24MP の JPEG では load から約0.1秒、台が空のまま流れた（win の実機、#171）
   */
  const [fullDecodedId, setFullDecodedId] = useState<number | null>(null);
  /** 下敷きのサムネイルが出た絵のid（0.2 ②） */
  const [thumbShownId, setThumbShownId] = useState<number | null>(null);
  /** 原寸が**出せなかった**絵のid（0.2 ②）。壊れた <img> の見せ方を変えるため */
  const [fullFailedId, setFullFailedId] = useState<number | null>(null);
  /**
   * 原寸の失敗が**いまの絵の URL を持った error** だった絵のid（dev #23）。
   * `currentSrc` が空の error は後で本命の load が来ることがあるので、在ると分かった
   * 原本を「表示できない」と言う根拠にしない（`originalTrouble` の注記）
   */
  const [failedWithSrcId, setFailedWithSrcId] = useState<number | null>(null);
  /** 送りが落ち着いた（250ms動かなかった）絵のid */
  const [settledId, setSettledId] = useState<number | null>(null);
  /**
   * **原寸を取りに行ってよい**絵のid（0.2 ②）。
   *
   * 詰め直しの要る形式を連打で通り過ぎているあいだは閉じておく
   * （[`FAST_FLIP_MS`]）。開くのは送りが止まった250ms後
   */
  const [fullGateId, setFullGateId] = useState<number | null>(null);
  /** 直前に絵が変わった時刻（連打かどうかの判定に使う） */
  const lastViewerChangeRef = useRef(0);
  /** 「読み込み中」を出してよい絵のid（詰め直しの要る形式だけ・300ms超） */
  const [slowId, setSlowId] = useState<number | null>(null);
  const viewerItemId = viewerItem?.id;
  /**
   * **待つのをやめてよい**絵のid。原寸が届いたときと、届かないと分かったとき
   * （`onError`）の両方で立つ——「読み込み中」を畳み、裏の詰め直しを始めてよい
   * 合図であって、**絵が出たという意味ではない**。
   *
   * 上の2つから**導く**（別の印として持たない）。持っていたころは
   * 「出た／出せなかった」を立てるたびにこちらも立てる必要があり、
   * 置き忘れると「読み込み中」が消えなくなった（PR #22 のゲート2 P2-1がそれ）。
   *
   * **いまの絵に一致する印だけを見る**。`fullShownId ?? fullFailedId` と書くと、
   * 送った直後に**前の絵の「出た」が残っている**あいだは、新しい絵が失敗しても
   * 前の絵のidを答えてしまう（印を捨てるeffectとイベントの前後関係に賭ける形に
   * なる。PR #23 のゲート1 P2）。ここは順序に依らない形で書く
   */
  const loadedId =
    viewerItemId !== undefined &&
    (fullShownId === viewerItemId || fullFailedId === viewerItemId)
      ? viewerItemId
      : null;
  /** 表示に詰め直しが要るか（HEIC 0.6〜1秒 / TIFF 約300ms） */
  const viewerTranscoding = Boolean(
    viewerItem && !viewerItem.is_video && viewerItem.needs_transcode,
  );
  useEffect(() => {
    // 前の絵に立てた印は**5つとも**捨てる。残しておくと、A→B→Aと戻ったときに
    // 「Aはもう出ている・落ち着いている」が最初から成立し、**まだ動いている
    // 最中なのに裏の詰め直しが始まる**（門の意味が消える）。
    // nullへ戻すのは安全な向き——古いidが新しいidと一致して門が開くことは無い
    setSlowId(null);
    setSettledId(null);
    setThumbShownId(null);
    setFullShownId(null);
    setFullDecodedId(null);
    setFullFailedId(null);
    setFailedWithSrcId(null);
    if (viewerItemId === undefined) {
      setFullGateId(null);
      return;
    }
    // 連打で送っている最中は、詰め直しの要る形式の原寸を**まだ取りに行かない**。
    // 通り過ぎた絵の変換が積み上がると、止まった1枚がその後ろに並ぶ
    const now = Date.now();
    const flipping = now - lastViewerChangeRef.current < FAST_FLIP_MS;
    lastViewerChangeRef.current = now;
    setFullGateId(viewerTranscoding && flipping ? null : viewerItemId);
    const settle = window.setTimeout(() => {
      setSettledId(viewerItemId);
      // 止まった。ここで初めて取りに行く（上で閉じていた場合）
      setFullGateId(viewerItemId);
    }, 250);
    // 待たせないもの（JPEG/PNG/AVIF）に読み込み中は出さない。先読みが
    // 効いていれば詰め直しの要る形式も数msで出るので、少し待ってから出す
    const slow = viewerTranscoding
      ? window.setTimeout(() => setSlowId(viewerItemId), 300)
      : undefined;
    return () => {
      window.clearTimeout(settle);
      if (slow !== undefined) window.clearTimeout(slow);
    };
  }, [viewerItemId, viewerTranscoding]);

  // 写真の原寸が出なかったら、**原本がそこに在るかを1回だけ訊く**（dev #23）。
  // 配信口は「無い」も「読めない」も同じ 404 で返すので、絵の失敗だけでは
  // 区別がつかない。**無いなら無いと名乗り、探した場所を出す**——黙って黒い面を
  // 見せると、利用者はいちばんありふれた原因（「アプリが変」）に倒す。
  // 訊くのは失敗したときだけ（開くたびにファイル属性を読まない）。
  //
  // **在ると答えても黙らない**（dev #23 の残り）。在って開けるのに出なかった
  // （壊れている・読めない形式）、クラウドにしか無くて取り寄せられなかった——
  // どちらも「開けている」と読まれないよう、理由を名乗る
  const [missingOriginal, setMissingOriginal] = useState<{
    id: number;
    path: string;
    reason: OriginalTrouble;
  } | null>(null);
  const failedPhotoId =
    viewerItem && !viewerItem.is_video && fullFailedId === viewerItem.id
      ? viewerItem.id
      : undefined;
  const failedWithSrc =
    failedPhotoId !== undefined && failedWithSrcId === failedPhotoId;
  useEffect(() => {
    // **訊くたびに、前の答えを先に消す**——前に見た「無い」を、新しい答えが
    // 来るまで（あるいは訊けなかったまま）出し続けない
    setMissingOriginal(null);
    if (failedPhotoId === undefined) return;
    let cancelled = false;
    // 動画の `videoStatus` ではなく写真用の問い: **在るなら開けるかまで**見る
    originalStatus(failedPhotoId)
      // 外付けを挿し直して開き直した1枚は、原寸が出れば `onLoad` が失敗の印ごと
      // 消すので、前に見た「無い」は残らない
      .then((info) => {
        if (cancelled) return;
        const reason = originalTrouble(
          info.presence,
          info.cloud_only,
          failedWithSrc,
        );
        setMissingOriginal(
          reason === null ? null : { id: failedPhotoId, path: info.path, reason },
        );
      })
      // 聞けなかったら今までどおり（名乗れないだけで、壊れはしない）
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [failedPhotoId, failedWithSrc]);

  /**
   * 原寸が出せず、下敷きのサムネイルが唯一の絵になっているか（0.2 ②）。
   *
   * このとき原寸の `<img>` は**中身の無い絵の枠**として残す（当たり判定と
   * 拡大・移動・右クリックのため）。
   */
  const fallbackToThumb =
    viewerItem !== null &&
    fullFailedId === viewerItem.id &&
    thumbShownId === viewerItem.id;
  // 描き上がった状態だけを控える（描画の途中で書くと、捨てられた描画の値が残りうる）
  useLayoutEffect(() => {
    visibleRef.current =
      viewerItem === null
        ? null
        : {
            id: viewerItem.id,
            which: viewerItem.is_video
              ? null
              : fullShownId === viewerItem.id && !fallbackToThumb
                ? "full"
                : thumbShownId === viewerItem.id
                  ? "thumb"
                  : null,
          };
  }, [viewerItem, fullShownId, thumbShownId, fallbackToThumb]);
  const handTransition = config?.viewer?.transition ?? TRANSITION_DEFAULTS.transition;
  const showTransition =
    config?.viewer?.slideshow_transition ?? TRANSITION_DEFAULTS.slideshow_transition;
  /** 送り出す残像。`seq` は掛け直しのたび変える（同じ絵へ戻っても動かし直す） */
  const [ghost, setGhost] = useState<{
    seq: number;
    kind: "slide" | "fade";
    dir: 1 | -1;
    ms: number;
    img: { src: string; rect: DOMRect } | null;
  } | null>(null);
  const ghostRef = useRef<HTMLImageElement>(null);
  /** 送りの動きの最中か（次の絵を待っている間も含む）。スライドショーの3秒はこの後から数える */
  const transitioning = ghost !== null;
  /** 動きを最後まで飛ばす。残像は `finished` の返事で片付く */
  const settleTransition = useCallback(() => {
    for (const a of transitionAnimsRef.current) a.finish();
  }, []);
  /** 動きを終わらせた押下の、後に来るクリックを1回だけ受け止める印 */
  const swallowClickRef = useRef(false);
  /** 止めたクリックが、消えた UI の上だったか（そのクリックで UI を出す。dev #75） */
  const hiddenUiClickRef = useRef(false);
  /**
   * 押下の時点で止めると決めたクリックなら、ここで受け止めて真を返す（消えた UI の上なら UI を出す）。地のクリックと、
   * 地へ届かない動画の箱のクリックの両方が使う——箱で止めずに素通しすると印が残り、次に地を押しても閉じなかった
   * （#378 の /code-review）
   */
  const consumeSwallowedClick = useCallback(() => {
    if (!swallowClickRef.current) return false;
    swallowClickRef.current = false;
    //消えた UI の上のクリックは、UI を出すだけ。押した瞬間に出すと当たり判定が離す前に戻り、
    //動画のつまみを押した手が帯の上で離れて、クリックが別の所へ行く（ゲート2）
    if (hiddenUiClickRef.current) {
      hiddenUiClickRef.current = false;
      setViewerIdle(false);
    }
    return true;
  }, []);
  const transitionAnimsRef = useRef<Animation[]>([]);
  /**
   * 次の絵が**描ける**か——原寸のデコードが済んだ（か出せないと分かった）、または下敷きが出た。
   * 動画は枠がすぐ出るので待たない
   */
  const incomingReady =
    viewerItem !== null &&
    (viewerItem.is_video ||
      fullDecodedId === viewerItem.id ||
      fullFailedId === viewerItem.id ||
      thumbShownId === viewerItem.id);
  /** 残像の通し番号（動きごとに1つ。`finished` の返事がどの動きのものかを見分ける） */
  const ghostSeqRef = useRef(0);
  /**
   * 原寸の `<img>` を作り直す印。**動かす送りのときだけ**進める——`src` の差し替えだと、新しい絵の
   * 最初のフレームが出るまで前の絵が描かれ続け、それが流れ込んでくる。動かさない差し替え
   * （開く・消した後の寄せ直し・動きを減らす設定）は、今までどおり同じ要素のまま
   */
  const [stageKey, setStageKey] = useState(0);
  useLayoutEffect(() => {
    if (viewerItemId === undefined) {
      // まだ解けていない（読めていない日へ送った直後）。台はもう「読み込み中」で前の絵は消えている
      // ——読めてから前の絵を残像で出し直すと、消えた絵がもう一度現れて流れていく（ゲート2）。
      // 名乗りは残し（次の絵は入ってくる）、残像だけ捨てる
      if (navIntentRef.current) navIntentRef.current.ghost = null;
      return;
    }
    const intent = navIntentRef.current;
    navIntentRef.current = null;
    // 名乗らない差し替え（組の側への寄せ直し・消した後の寄せ直し）は、動いている最中の動きに
    // 触らない——台の中身だけが替わり、動きはそのまま終わる（ゲート2）。ただし絵は作り直す
    // （`src` の差し替えだと前の絵のフレームが台に残ったまま流れる）
    if (!intent || intent.fromId === viewerItemId) {
      if (!intent && transitioning) setStageKey((k) => k + 1);
      return;
    }
    const kind = intent.slideshow ? showTransition : handTransition;
    // **動いている最中（次の絵を待っている間も）にまた送られたら、動きを畳んでその場で差し替える**
    // （連打）。掛け直すと、途中まで流れた台が毎回端から出直して、絵がぶれて見える。
    // **押しっぱなし（OS の繰り返し）で送ったときも動かさない**——最初の1枚だけ動く
    const busy = transitioning;
    for (const a of transitionAnimsRef.current) a.cancel();
    transitionAnimsRef.current = [];
    if (
      busy ||
      intent.repeat ||
      Date.now() - intent.at > NAV_INTENT_MS ||
      kind === "none" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setGhost(null);
      return;
    }
    const ms = TRANSITION_MS[intent.slideshow ? "slideshow" : "hand"][kind];
    setStageKey((k) => k + 1);
    ghostSeqRef.current += 1;
    setGhost({
      seq: ghostSeqRef.current,
      kind,
      dir: intent.dir,
      ms,
      img: intent.ghost,
    });
    // 設定は送った瞬間のものを使う（動いている途中で設定が変わっても掛け直さない）
  }, [viewerItemId]);
  // 送ったのに同じ絵に留まった（1枚だけの列のスライドショー）ときの名乗りは、ここで捨てる。
  // 残すと、後の関係ない差し替え（組の RAW / JPEG・消した後）が動いてしまう（ゲート2）。
  // 絵が替わった送りは、上の layout effect が先に（描く前に）受け取っている
  useEffect(() => {
    if (viewerItemId !== undefined) navIntentRef.current = null;
  }, [viewer, viewerItemId]);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!ghost || !stage) return;
    // 次の絵は読む向きの先から入ってくる。右→左では左から
    const w = window.innerWidth * inlineSign();
    const slide = ghost.kind === "slide";
    const timing: KeyframeAnimationOptions = {
      duration: ghost.ms,
      easing: slide ? "cubic-bezier(0.2, 0, 0, 1)" : "ease-in-out",
    };
    const anims = [
      stage.animate(
        slide
          ? [{ transform: `translateX(${ghost.dir * w}px)` }, { transform: "none" }]
          : // 新しい絵は前半で不透明になりきる。前の絵は後半だけ薄れる——同時に薄めると、
            // 地が透けて途中で暗く沈む（ゲート2、win の実機で中央の明るさが約9%下がった）
            [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }],
        timing,
      ),
    ];
    if (ghostRef.current)
      anims.push(
        ghostRef.current.animate(
          slide
            ? [{ transform: "none" }, { transform: `translateX(${-ghost.dir * w}px)` }]
            : // 前半は不透明のまま新しい絵の下に居て、後半で薄れる（新しい絵と形が違うとき、
              // はみ出した縁だけがここで消える）
              [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }],
          { ...timing, fill: "forwards" },
        ),
      );
    // 次の絵が**まだ出せない**なら、最初の形のまま止めて待つ（下の effect が動かす）。
    // 空の台を流し込むと、残像が消えたあとで絵がポンと出る——選んだ動きにならない
    if (!incomingReady) for (const a of anims) a.pause();
    transitionAnimsRef.current = anims;
    const seq = ghost.seq;
    anims[0].finished.then(
      () => setGhost((g) => (g?.seq === seq ? null : g)),
      () => {}, // 畳まれた（次の送り・閉じた）。残像は畳んだ側が片付ける
    );
    // 待つかどうかは残像を出した瞬間に決める（出せるようになったら下の effect が動かす）
  }, [ghost]);
  useEffect(() => {
    if (!ghost) return;
    const play = () => {
      for (const a of transitionAnimsRef.current)
        if (a.playState === "paused") a.play();
    };
    if (incomingReady) {
      play();
      return;
    }
    // 届かない絵のために残像を出し続けない。待ちきれなければ、空のまま動かす
    const t = window.setTimeout(play, TRANSITION_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [ghost, incomingReady]);
  useEffect(() => {
    if (viewer !== null) return;
    // 閉じたら残像も名乗りも捨てる——次に開いたとき、前の残像が一瞬出ないように
    for (const a of transitionAnimsRef.current) a.cancel();
    transitionAnimsRef.current = [];
    navIntentRef.current = null;
    setGhost(null);
  }, [viewer]);
  /**
   * 抽出（Issue #13）の道具を出してよいか。
   *
   * **出せなかった絵は取り出せない。** 抽出は配信とまったく同じ経路
   * （`thumbs::display_jpeg`）を通るので、原寸が届かなかった1枚は抽出でも
   * 必ず失敗する——プレビューを持たないRAW（Hasselblad の `.fff`・
   * Blackmagic の CinemaDNG・Panasonic の古い `.raw`）と、原本が消えた行が
   * それ。**押せるのに何も起きないボタンより、無い方がよい**。
   *
   * 下敷きのサムネイルが出ているだけの状態（[`fallbackToThumb`]）も同じく
   * 伏せる。あれは**別の絵**で、「見えているものを取り出す」にならない。
   *
   * 動画には出さない——取り出す「1枚の絵」が無い。
   */
  const canExtract =
    viewerItem !== null &&
    !viewerItem.is_video &&
    fullFailedId !== viewerItem.id;
  /**
   * クリップボードへ載せられるか。
   *
   * SVGだけ外す。**画素に起こすラスタライザを積んでいない**ので
   * （`crates/pictkura-core/src/svg.rs`)、絵として貼れるものを作れない。
   * 保存の方は原本のコピーで済むので、あちらには出したままにする
   */
  const canCopyImage = viewerItem !== null && canCopyToClipboard(viewerItem, fullFailedId);
  /** 配信される絵の寸法（TIFFだけ長辺が丸められる） */
  const [servedW, servedH] = viewerItem ? servedSize(viewerItem) : [0, 0];
  /**
   * いま出ている絵の**実寸**（届いてから分かる）。等倍100%の較正に使う。
   *
   * DBの寸法で較正すると、配信される絵と食い違う形式で**100%が100%でなくなる**
   * ——RAWはDBに埋め込みプレビューの寸法が入っており、ファイル後方に原寸を置く
   * 形式（Ricoh GR IIIのDNG）では720x480と6000x4000ほど離れる。
   * TIFFの長辺丸めも同じ形（ゲート2のP3）
   */
  const [servedNatural, setServedNatural] = useState<{
    id: number;
    w: number;
    h: number;
  } | null>(null);

  /** 先読みする隣接画像（表示順に 次1→前1→次2→…） */
  const [preload, setPreload] = useState<MediaItem[]>([]);
  /**
   * id → 実体がクラウドにしか無いか。答えは覚えておくが、**寿命がある**
   * （[`CLOUD_ANSWER_TTL_MS`]）。「ローカルにある」は後から嘘になるため
   */
  const cloudOnlyRef = useRef(new Map<number, { cloud: boolean; at: number }>());
  /** 覚えている答えを引く。古い「ローカルにある」は忘れて聞き直させる */
  const cloudAnswer = useCallback((id: number): boolean | undefined => {
    const a = cloudOnlyRef.current.get(id);
    if (a === undefined) return undefined;
    // 「クラウドにしか無い」側は寝かせてよい——先読みしない方向の答えなので、
    // 古くても危なくない。危ないのは「ローカルにある」が古びたときだけ
    if (!a.cloud && Date.now() - a.at > CLOUD_ANSWER_TTL_MS) {
      cloudOnlyRef.current.delete(id);
      return undefined;
    }
    return a.cloud;
  }, []);
  /** 先読みの `<img>` 実体。decodeを表示順にかけるために持つ */
  const preloadElsRef = useRef(new Map<number, HTMLImageElement>());
  /**
   * id → **実際に届いた絵の実寸**（`naturalWidth`/`naturalHeight`）。
   *
   * DBの寸法は「配信される絵の寸法」とは限らない（[`decodedBytes`] の説明）。
   * 一度読めた絵は実寸が分かるので、先読みの予算はそちらで数える。
   * 見た絵のぶんだけ増えるので、**溜まったらまとめて捨てる**——捨てても
   * DBの値へ戻るだけで、次に読めばまた入る
   */
  const naturalRef = useRef(new Map<number, [number, number]>());
  const rememberNatural = useCallback((id: number, w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    if (naturalRef.current.size >= 4096) naturalRef.current.clear();
    naturalRef.current.set(id, [w, h]);
  }, []);
  /**
   * 裏で作らせている詰め直し（HEIC/RAW/TIFF）の1枚。**始めたら終わるまで手放さない**。
   *
   * 隠し `<img>` を外しても、Rust側で走り出した変換は取り消せない。送るたびに
   * 隣へ乗り換えると、**捨てた変換だけが積み上がってCPUを食い、あとで開いた
   * 1枚がその陰で遅くなる**（ゲート1のP1）。裏で走るのは常にこの1枚だけにする
   */
  const pendingTranscodeRef = useRef<MediaItem | null>(null);
  /** 仕掛かりの画素を手放したときの見張り（終わりを観測できなくなるため） */
  const pendingWatchdogRef = useRef<number | null>(null);
  /** 上の1枚が終わったことを、先読みの選び直しへ伝える目印 */
  const [transcodeTick, setTranscodeTick] = useState(0);
  // ビューアを閉じたらクラウド判定の覚えを捨てる。OneDriveは後から実体を
  // 落としたり空けたりするので、古い答えをいつまでも信じない
  useEffect(() => {
    if (viewer === null) {
      cloudOnlyRef.current.clear();
      // **仕掛かりの印は消さない**。閉じても走り出した変換は取り消せないので、
      // 消すと開き直すたびに新しい変換を始められてしまう。終わりを観測する
      // 隠し `<img>` はもう無いので、見張り時計に委ねる
      if (
        pendingTranscodeRef.current !== null &&
        pendingWatchdogRef.current === null
      ) {
        pendingWatchdogRef.current = window.setTimeout(() => {
          pendingWatchdogRef.current = null;
          pendingTranscodeRef.current = null;
          setTranscodeTick((t) => t + 1);
        }, PENDING_WATCHDOG_MS);
      }
    }
  }, [viewer]);

  /**
   * 一覧の並びで**1つ隣の位置**へ（`moveViewer` と同じ歩き方）。
   * 端と**未取得の日**で止まる（届けば呼び直される）。
   *
   * 先読み（0.2 ①）とフィルムストリップ（0.2 ②）が同じ歩き方を使う
   */
  const stepPos = useCallback(
    (
      pos: { d: number; i: number },
      dir: 1 | -1,
    ): { d: number; i: number } | null => {
      const items = viewerDayItems.get(summary[pos.d]?.day_key);
      if (!items) return null;
      const ni = pos.i + dir;
      if (ni >= 0 && ni < items.length) return { d: pos.d, i: ni };
      const nd = pos.d + dir;
      const next =
        nd >= 0 && nd < summary.length
          ? viewerDayItems.get(summary[nd].day_key)
          : undefined;
      if (!next || next.length === 0) return null;
      return { d: nd, i: dir === 1 ? 0 : next.length - 1 };
    },
    [viewerDayItems, summary],
  );

  /**
   * スコープで開いていれば列の、そうでなければ一覧の**隣の絵**を1枚返す。
   * `k` は正で次、負で前（`k = 0` はいまの絵）。取れなければ null
   */
  const neighborItem = useCallback(
    (k: number): MediaItem | null => {
      if (!viewerInfo) return null;
      if (k === 0) return viewerInfo.item;
      if (viewerScope && scopeIdx !== undefined) {
        const at = viewerScope[scopeIdx + k];
        if (!at) return null;
        return viewerDayItems.get(at.day_key)?.find((x) => x.id === at.id) ?? null;
      }
      const dir: 1 | -1 = k > 0 ? 1 : -1;
      let cur: { d: number; i: number } | null = {
        d: viewerInfo.dayIdx,
        i: viewerInfo.itemIdx,
      };
      for (let n = 0; n < Math.abs(k); n++) {
        cur = stepPos(cur, dir);
        if (!cur) return null;
      }
      return viewerDayItems.get(summary[cur.d].day_key)?.[cur.i] ?? null;
    },
    [viewerInfo, viewerScope, scopeIdx, viewerDayItems, summary, stepPos],
  );

  /**
   * ビューア下部に出す前後の絵（0.2 ②）。いまの絵を真ん中に、
   * 前後 [`STRIP_RADIUS`] 枚ずつ。
   *
   * **取れないもの（端・未取得の日）の席は空けておく**ので、いまの絵はいつも台の真ん中に居る。反対側から余計に
   * 取って枚数を揃えることはしない——「前後に何があるか」を見せる帯で、左右の距離感を偽らないため。
   * 席の数は窓に丸ごと入る数まで（`stripSeats.ts`。台の幅を固定して、送っても台が動かないように）
   */
  const stripRadius = stripRadiusFor(windowSize.w, infoReserve, STRIP_RADIUS);
  const strip = useMemo(() => {
    if (!viewerItem) return [];
    const out: { item: MediaItem | null; offset: number }[] = [];
    for (let k = -stripRadius; k <= stripRadius; k++) {
      out.push({ item: neighborItem(k) ?? null, offset: k });
    }
    return out;
  }, [viewerItem, neighborItem, stripRadius]);

  useEffect(() => {
    if (!viewerInfo) {
      setPreload([]);
      return;
    }
    const start = { d: viewerInfo.dayIdx, i: viewerInfo.itemIdx };
    const step = stepPos;
    /**
     * 送る向きの隣を近い順に集める。**スコープで開いていればその列を歩く**
     * （0.2 ②）——一覧の隣ではなく、送りが実際に行く先を先読みするため
     */
    const walk = (dir: 1 | -1) => {
      const out: MediaItem[] = [];
      if (viewerScope && scopeIdx !== undefined) {
        for (let k = 1; k <= PRELOAD_MAX_ITEMS; k++) {
          const at = viewerScope[scopeIdx + dir * k];
          if (!at) break;
          const it = viewerDayItems.get(at.day_key)?.find((x) => x.id === at.id);
          // 未取得の日は諦める（送って行けば取りに行く。届けば再実行される）
          if (!it) break;
          out.push(it);
        }
        return out;
      }
      let cur = start;
      for (let k = 0; k < PRELOAD_MAX_ITEMS; k++) {
        const next = step(cur, dir);
        if (!next) break;
        cur = next;
        const it = viewerDayItems.get(summary[cur.d].day_key)?.[cur.i];
        if (!it) break;
        out.push(it);
      }
      return out;
    };
    const fwd = walk(1);
    const back = walk(-1);
    // 順番は 次1 → 前1 → 次2 → …。送りは前へ進むほうが多い
    const ordered: MediaItem[] = [];
    for (let k = 0; k < PRELOAD_MAX_ITEMS; k++) {
      if (fwd[k]) ordered.push(fwd[k]);
      if (back[k]) ordered.push(back[k]);
    }

    /**
     * 候補から実際に先読みする分を選ぶ。**クラウド判定の答えが返るたびに
     * 選び直す**——判定待ちの1枚を予算に数えたままにすると、結局読まない
     * プレースホルダが、その先の近所を予算から押し出してしまう（ゲート1のP2）。
     */
    const select = () => {
      // 予算は**表示中の1枚と、裏で作らせている1枚**を含めて数える
      // （崖は全体の総量で来る）
      const started = pendingTranscodeRef.current;
      /** 実物が届いたことのある絵は、その実寸で数える */
      const bytesOf = (it: MediaItem) =>
        decodedBytes(it, naturalRef.current.get(it.id));
      // 仕掛かりを抱えたままでは予算を割るなら、**画素のほうを手放す**。
      // 崖は全か無かなので、1枚のために先読み全部を捨てられるほうが高くつく。
      // 変換自体は取り消せないから、印は見張り時計で降ろす（それまで次の
      // 詰め直しは始めない）
      const pending =
        started !== null &&
        bytesOf(viewerInfo.item) + bytesOf(started) <= PRELOAD_BUDGET_BYTES
          ? started
          : null;
      if (started !== null && pending === null && pendingWatchdogRef.current === null) {
        pendingWatchdogRef.current = window.setTimeout(() => {
          pendingWatchdogRef.current = null;
          pendingTranscodeRef.current = null;
          setTranscodeTick((t) => t + 1);
        }, PENDING_WATCHDOG_MS);
      }
      let bytes = bytesOf(viewerInfo.item) + (pending ? bytesOf(pending) : 0);
      let transcodes = 0;
      const out: MediaItem[] = [];
      for (const it of ordered) {
        // 動画は先読みしない。Range配信で待ちが小さく、予算の桁も違う
        if (it.is_video) continue;
        // **クラウドにしか無いものと、まだ聞いていないものは数にも入れない**。
        // 聞いていないものを先読みしないのは、プレースホルダを裏で読んで
        // ダウンロードを起こさないため（答えが返ったら選び直す）
        if (cloudAnswer(it.id) !== false) continue;
        // 詰め直しの要る形式は、**表示中の1枚が出てから**しか裏で作らない。
        // 1枚1秒級なので、出る前に投げると取り消せない変換が
        // 積み上がり、CPUも通信も見ていない絵に取られる——実測で送りが3.0秒に
        // なったのがこの形（当時は錠があり、見ている側がその後ろで待った）
        const current = viewerInfo.item;
        if (
          it.needs_transcode &&
          // 仕掛かり中の1枚があるなら、終わるまで次の詰め直しは始めない
          (started !== null ||
            settledId !== current.id ||
            !(loadedId === current.id || current.is_video) ||
            transcodes >= PRELOAD_MAX_TRANSCODES)
        )
          continue;
        const b = bytesOf(it);
        // 入らない1枚が出たら、そこで打ち切る（近い順に並んでいる）
        if (bytes + b > PRELOAD_BUDGET_BYTES) break;
        bytes += b;
        if (it.needs_transcode) transcodes++;
        out.push(it);
      }
      // 仕掛かり中の1枚は、いま隣でなくても持ち続ける（外すと、取り消せない
      // 変換だけが宙に浮く）。**列の最後**に置く——decodeを待つ順で先頭に来ると、
      // 速いJPEGの先読みが1秒級の変換の後ろに並んでしまう
      if (pending) out.push(pending);
      return out;
    };

    let cancelled = false;
    const apply = (items: MediaItem[]) => {
      if (cancelled) return;
      setPreload((prev) =>
        prev.length === items.length &&
        prev.every(
          // mtime と版まで見る。差し替わったファイルを古い `?v=` で先読みしない
          (x, i) =>
            x.id === items[i].id &&
            x.mtime_ms === items[i].mtime_ms &&
            x.rev === items[i].rev,
        )
          ? prev // 中身が同じなら参照を変えない（decodeのやり直しを防ぐ）
          : items,
      );
    };
    apply(select());
    // 聞くのは候補ぜんぶ（多くても前後8枚ずつ）。判定はファイル属性を見るだけで
    // 中身は開かないので、ダウンロードは起きない
    const unknown = ordered
      .filter((it) => !it.is_video && cloudAnswer(it.id) === undefined)
      .map((it) => it.id)
      .slice(0, CLOUD_ASK_MAX);
    if (unknown.length > 0) {
      cloudOnlyMedia(unknown)
        .then((cloud) => {
          const at = Date.now();
          for (const id of unknown)
            cloudOnlyRef.current.set(id, { cloud: false, at });
          for (const id of cloud) cloudOnlyRef.current.set(id, { cloud: true, at });
          apply(select());
        })
        .catch(() => {
          // 聞けなかったら先読みしない（勝手にダウンロードを起こさない）
        });
    }
    return () => {
      cancelled = true;
    };
  }, [
    viewerInfo,
    viewerDayItems,
    summary,
    settledId,
    loadedId,
    transcodeTick,
    viewerScope,
    scopeIdx,
    stepPos,
  ]);

  // 先読みは**表示順に1枚ずつ**取りに行かせる。`src` をまとめて置くと
  // ブラウザは全部を同時に取りに行き、decodeを順に待っても
  // **いちばん要る「次の1枚」が最後に仕上がる**ことがある（ゲート1の指摘）。
  // だから `src` はここで1枚ずつ入れる——JSX側は空の `<img>` を置くだけ
  useEffect(() => {
    if (preload.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const it of preload) {
        if (cancelled) return;
        const el = preloadElsRef.current.get(it.id);
        if (!el) continue;
        const src = fullSrc(it.id, it.mtime_ms, it.rev);
        // 既に読んだものは触らない（同じ値を入れ直すと読み込みが起き直る）
        if (el.getAttribute("src") !== src) {
          // Rust側の変換はここで始まる。**始めた1枚を控えておく**
          if (it.needs_transcode) pendingTranscodeRef.current = it;
          el.setAttribute("src", src);
        }
        let underEstimated = false;
        try {
          await el.decode();
          // **届いた絵の実寸を控える**。DBの寸法で見積もった量より大きければ、
          // その場で選び直させる——予算は崖を避けるためのものなので、
          // 過小に数えたまま近所を抱え続けると意味が無い（ゲート2のP3）
          const before = decodedBytes(it, naturalRef.current.get(it.id));
          rememberNatural(it.id, el.naturalWidth, el.naturalHeight);
          // 逆（見積もりより小さかった）では選び直さない。予算が空くだけで
          // 崖には近づかないので、次の契機（変換の完了・送り）まで待てばよい
          underEstimated =
            decodedBytes(it, naturalRef.current.get(it.id)) > before;
        } catch {
          // 読めない絵（壊れている・消えた）は諦める。実際に開いたときに出る
        }
        // 仕掛かりが終わった。次の1枚を選び直させる
        if (pendingTranscodeRef.current?.id === it.id) {
          pendingTranscodeRef.current = null;
          if (pendingWatchdogRef.current !== null) {
            window.clearTimeout(pendingWatchdogRef.current);
            pendingWatchdogRef.current = null;
          }
          setTranscodeTick((t) => t + 1);
        } else if (underEstimated) {
          // 見積もりより大きかった。予算を数え直させる
          setTranscodeTick((t) => t + 1);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [preload, rememberNatural]);

  // 先読みした画素を**定期的に触り直す**（0.2 ③・[`PRELOAD_TOUCH_MS`]）。
  //
  // 触らないと約60秒で全部捨てられ、**ビューアを開いたまま1分手を止めるだけで
  // 次の送りが先読み無しの値段に戻る**。Chromium（Chrome・WebView2）の性質。
  //
  // **買えるもの**（Windows 11・Ryzen 7 5700X・WebView2 151・24MPのJPEG。
  // 1ビルド48送り。`keydown` から Element Timing の `renderTime` まで）:
  //
  // | 送り | main | このeffectあり |
  // |---|---|---|
  // | 連続（<15秒・n=31） | p50 61.7ms | p50 **39.4ms** |
  // | 放置後（≧65秒・n=17） | p50 172.7ms / p90 218.5ms | p50 **58.4ms** / p90 **62.3ms** |
  //
  // **値段はWindowsで88MB**（放置中に抱えたまま）。CPUは雑音に埋もれた。
  //
  // **ただしこの差は、利用者の持ち物で決まる。** 効くのは原寸のデコードなので、
  // 放置後の再decodeは 24MP=120〜146ms / 12.4MP=23.8ms / 1MP=4.5ms /
  // 0.1MP=0.8ms。**RAWの原寸は埋め込みプレビューの大きさ**なので、小さい
  // プレビューしか積まないカメラでは差が雑音まで落ちる。上の+111msは**上限**。
  //
  // **⚠ WebKitでは走らせない**（[`touchesPreload`]）。
  // 「WebKitには時間の崖が無いので空振りするだけ、害は無い」と最初は書いていたが、
  // **測ったら逆だった**（2026-08-30・`dev/pr78-decide/results-2026-08-30-macos/`）:
  //
  // | 5分放置 | RSS | CPU |
  // |---|---|---|
  // | このeffectあり・ビューア開 | 1,053MB → **2,766MB**（単調増加） | 4.86s |
  // | このeffectあり・ビューア閉（時計が止まる） | 1,031MB → 1,031MB | 1.85s |
  // | effect無し・ビューア開 | 1,005MB → 1,005MB | 1.84s |
  //
  // **1ティックにつき90,163KB**——24MPのRGBA（93,750KB）ちょうど1枚ぶんが
  // 積まれて解放されない。CPUも差引158ms/tickで、WebKitの24MP初回デコード
  // （80〜110ms）と同じ桁。つまりWebKitの `decode()` は**デコード済みの絵でも
  // 毎回作り直し、古いバッファを手放さない**。
  //
  // **Blinkは逆**（15分・5秒ごとに追跡）: 傾きは **+76KB/分**＝雑音（全体では
  // むしろ下向き）で、15分放置した後の3枚が **0.1 / 0.1 / 0.2ms** で返る
  // ——生きた画素を触れている。mainは70秒放置で 120 / 120 / 146ms。
  // **0.05〜0.1msという値段はBlinkのもので、WebKitには当てはまらない。**
  //
  // - **触るのは `preload` に入っている分だけ**。あの列は総量の予算
  //   （[`PRELOAD_BUDGET_BYTES`]）を守って選ばれているので、延命しても
  //   崖には近づかない。予算から外れた絵はそのまま時計に任せて消えてよい
  // - **手が止まっているときだけ動く**。送っていれば `preload` が入れ替わり、
  //   この時計はそのたびに貼り直される（＝発火しない）。送りの最中に
  //   decodeを足して、いちばん要る「次の1枚」と競わせないため
  // - ビューアを閉じると `preload` は空になるので**勝手に止まる**
  //
  // **窓を隠している間は、この時計を止める**（ゲート1のP2・ゲート2）。Chromiumは
  // 隠れたページの時計を、5分を過ぎたところで**1分に1回まで**落とす
  // （intensive throttling・Chrome 88以降。条件は「隠れて5分」「連鎖5回以上」
  // 「無音30秒」で、`setInterval` の繰り返しは連鎖に数えるので15秒間隔なら
  // 75秒で条件に入る）。https://developer.chrome.com/blog/timer-throttling-in-chrome-88
  //
  // その1分は**上で45秒から欠け始めた時計とほぼ同じ**——つまり隠れて5分を過ぎると、
  // 落とされた発火は毎回「もう全部消えた後」に来て、**誰にも見えない絵の
  // decodeを8枚ぶん焼き直しては、また消される**。裏に回したまま1時間置けば
  // それを60回。予算いっぱい（[`PRELOAD_BUDGET_BYTES`]）の画素を、
  // OSが回収したがっている裏側で抱え直すことにもなる。**得るものが無い。**
  //
  // **ただしWindowsでは、この節は実測で一度も発火しない。** 窓を最小化して
  // （`IsIconic` が真）75秒置いても `document.visibilityState` は `visible` の
  // まま、`visibilitychange` も飛ばず、2秒の `setInterval` の最大間隔は2.003秒
  // ＝**絞られてすらいない**（DevToolsを外して計測——繋いだままだとChromiumが
  // 遮蔽の追跡を止める）。WebView2の `IsVisible` は載せる側が立てるもので、
  // **Tauriは窓の最小化をそこへ繋いでいない**。
  //
  // つまりここは**無害だが空振り**である。**残すのは保険**——ページが実際に
  // 隠れる道（将来Tauriが繋ぐ・`window.hide()` を使う）ができた瞬間、上の3つの
  // 性質が黙って戻ってくるので、そのとき書き直したくない。最小化のあいだ止め
  // たいなら、ページ側ではなくTauriの窓のイベント（`onResized`/`isMinimized()`）
  // から駆動するしかない。**入れていない**——ビューアを開いたまま最小化している
  // 時間が実際どれだけあるかを測っていないので、引き合うかが分からない。
  //
  // 代わりに `visibilitychange` で、**見えるようになった瞬間に触り直して時計を
  // 貼り直す**。隠れている間に消えたぶんはここで読み直すが、それは
  // **どのみち次の送りで払う値段を、送る前へ前倒ししただけ**である。
  //
  // - **時計は貼り直す**（`disarm` → `arm`）。触るだけだと次の発火が最大で
  //   15秒ずれたまま残り、戻った直後の1回が空くことがある
  // - **焦点（`focus`）は見ていない。** 窓が見えたまま裏へ回っただけならページは
  //   「隠れて」おらず、時計はそのまま15秒で回っている。焦点で足すと、
  //   alt-tabのたびに空振りのdecodeが増えるだけ
  //
  // 触り直しは**近い順に1枚ずつ待つ**。上の読み込みと同じ理由で、まとめて投げると
  // **いちばん要る「次の1枚」が最後に仕上がる**——生きている画素なら誤差だが、
  // 戻ってきた直後は8枚とも死んでいて、しかも**利用者がいちばん送りそうな瞬間**
  // なので、ここだけは順番が効く
  useEffect(() => {
    if (!touchesPreload || preload.length === 0) return;
    let cancelled = false;
    /**
     * 走っている回の世代。**隠れているあいだ止まったままの回を降ろす**ために要る。
     *
     * 隠れたページでは `decode()` が進まないので、隠れる瞬間に `await` していた
     * 回は**返らないまま止まる**。戻ったときに新しい回を始めると、止まっていた
     * 回がやがて**その先から**再開して重なり、いちばん近い1枚が2枚ぶんの
     * decodeの後ろに回りうる（ゲート2の4巡目）。`visibilitychange` でここを
     * 進めれば、古い回は次の `await` から戻ったところで自分で降りる。
     *
     * **門（`running`）ではこれができない**——門は「戻ってきたときの触り直し」
     * ごと止めてしまう（3巡目に外した理由）。降ろすのと止めるのは別のこと
     */
    let generation = 0;
    // **重なりを止める門は置かない**（ゲート2の3巡目）。隠れたページでは
    // Chromiumが `decode()` を進めないので、**隠れる瞬間に走っていた回は
    // 返らないまま止まる**。門を置くと、その札が隠れているあいだじゅう立ち
    // っぱなしになり、**戻ってきたときの触り直し——このeffectがいちばん
    // 効かせたい1回——が黙って空振りする**（しかも止まった回はその先から
    // 再開するので、いちばん近い数枚が次の発火まで死んだまま残る）。
    //
    // 重なりを許すほうが安い。走り出すのは**見えている間だけ・15秒に1回**で、
    // 1回は生きた画素なら1msに満たず、死んでいても8枚の読み直しで済む
    // （届いていない絵は下で飛ばすので、ここで待ちが伸びることはない）。
    // 同じ絵への `decode()` が二重に走っても、同じ絵が返るだけ。
    // **止まったままの回は `generation` で降ろす**——門で止めるのとは別の話
    const touch = async () => {
      const mine = generation;
      for (const it of preload) {
        if (cancelled || generation !== mine || document.hidden) return;
        const el = preloadElsRef.current.get(it.id);
        // `src` を入れる前の空の枠は触らない（読み込みを起こさない）
        if (!el || !el.getAttribute("src")) continue;
        // **まだ届いていない絵は飛ばす**（ゲート2）。`decode()` は絵が届くまで
        // 返らないので、遅い置き場の大きな1枚をここで待つと**この回が丸ごと
        // そこで止まる**。読み込み中の絵はそもそも時計に近くないし、
        // 上の読み込みが既に待っている
        if (!el.complete) continue;
        // 読めない絵（壊れている・消えた）はここでも黙って諦める。
        // `decode()` が無いエンジンでの同期throwも同じ扱い（上の読み込みと同じ形）
        try {
          await el.decode();
        } catch {
          /* 諦める */
        }
      }
    };
    let timer: number | null = null;
    const arm = () => {
      if (timer === null) timer = window.setInterval(touch, PRELOAD_TOUCH_MS);
    };
    const disarm = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      disarm();
      if (document.hidden) return;
      // 隠れているあいだ止まったままの回を降ろしてから、新しい回を始める
      generation += 1;
      void touch();
      arm();
    };
    if (!document.hidden) arm();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      disarm();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [preload, touchesPreload]);

  /** いま `<video>` を出している（＝最後まで見せたい）か */
  const playingVideo = Boolean(
    viewerItem?.is_video &&
      !videoError &&
      (videoInfo === null ||
        (videoInfo.exists && videoInfo.plays_in_app && !videoInfo.cloud_only)),
  );

  // 写真が切り替わったらズーム・パンをリセット。ビューアを閉じたら停止
  useEffect(() => {
    setZoom(1);
    setPinnedActualId(null);
    setPan({ x: 0, y: 0 });
    setVideoError(false);
    setVideoInfo(null);
    // `viewerItem?.id` も見る——RAW / JPEG のボタンは `viewer.id` を変えずに見せるファイルを替える
    // （前のファイルの拡大と位置を引きずらない。#168 のゲート2）
  }, [viewer?.dayKey, viewer?.id, viewerItem?.id]);

  // ウィンドウサイズを追う（表示倍率の分母になる）
  useEffect(() => {
    const onResize = () =>
      setWindowSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /**
   * 画面に収めたときの表示倍率（実ピクセル比）。
   * CSSの max-width/max-height（.viewer-image と一致させること）で縮小され、
   * 元画像より大きくは表示されない。zoom=1 のときの実倍率がこれ。
   */
  const fitScale = useMemo(() => {
    if (!viewerItem) return 1;
    // 分母は**配信された絵の実寸**。届く前はDBの寸法で見当を付ける
    // （等倍は「選んだ」を [`pinnedActualId`] で覚えているので、届いた時点で
    // 正しい倍率に取り直される）
    const [w, h] =
      servedNatural && servedNatural.id === viewerItem.id
        ? [servedNatural.w, servedNatural.h]
        : servedSize(viewerItem);
    if (w <= 0 || h <= 0) return 1;
    // CSS の `--viewer-fit-w` / `--viewer-fit-h` と同じ枠。窓でも全画面でも空きを取らない（`VIEWER_PAD`）
    return fitScaleFor(
      w,
      h,
      infoReserve,
      windowSize.w,
      windowSize.h,
      // 動画は字幕の帯の分だけ下を空ける（win の実機: 引かないと札が 96% の絵に「100%」と出た）
      viewerPad(viewerItem.is_video),
    );
  }, [viewerItem, servedNatural, windowSize, infoReserve]);
  /** 実ピクセルに対する表示倍率（100%＝等倍） */
  const displayScale = fitScale * zoom;
  const isActualSize = Math.abs(displayScale - 1) < 0.005;

  /** 等倍（100%）と画面に合わせる表示を切り替える */
  const toggleActualSize = useCallback(() => {
    setPan({ x: 0, y: 0 });
    setPinnedActualId(isActualSize ? null : (viewerItem?.id ?? null));
    setZoom(isActualSize ? 1 : 1 / fitScale);
  }, [fitScale, isActualSize, viewerItem?.id]);

  // 等倍を選んでいるあいだは、分母が変わるたびに倍率を取り直す。
  // 絵が届いて実寸が分かったときと、ウィンドウの大きさが変わったときに効く。
  // **選んだ写真を見ているときだけ**（送った先へは持ち込まない）
  useEffect(() => {
    if (pinnedActualId === null || pinnedActualId !== viewerItem?.id) return;
    setZoom(1 / fitScale);
  }, [pinnedActualId, viewerItem?.id, fitScale]);

  // フルスクリーン（F11）。Webviewの標準APIで、ウィンドウ枠ごと消す。
  //
  // **これも「押しても何も起きない」だった**（台紙の12か所には数えていないが、
  // 同じ形である）。ここの失敗は WebView が投げる `DOMException` で、
  // **こちらの言葉ではない**——それでも黙るよりはよい。
  // **押した物が動かなかったことは、必ず伝わるようにする。**
  /** 窓の全画面の記録を、実際の窓に合わせる。緑のボタン・Ctrl+Cmd+F など、こちらを通らずに抜けても食い違わない */
  const syncWindowFullscreen = useCallback(() => {
    // Windows はビューアの全画面を本体が自分で作る（枠を外して画面ぴったり。`win_fullscreen.rs`、#295）ので、記録も本体に訊く
    (isWindows ? viewerFullscreen() : getCurrentWindow().isFullscreen())
      .then((on) => {
        winFullscreenRef.current = on;
        setWinFullscreen(on);
      })
      .catch(() => {});
  }, []);
  const setWindowFullscreen = useCallback(
    (on: boolean) => {
      winFullscreenRef.current = on;
      winFullscreenWantedRef.current = on;
      setWinFullscreen(on);
      // Windows は tao の全画面を使わない: 一部の AMD の機械で、tao の全画面（シェルへの「全画面の窓」の印つき）と頁の全画面の
      // 中では、押せる物の上でカーソルが止まった。枠を外して画面ぴったりに広げただけの窓では止まらなかった（#295、win の実機）
      (isWindows ? setViewerFullscreen(on) : getCurrentWindow().setFullscreen(on))
        .catch((e) => fail(errText(e)))
        //失敗しても、効いても、実際の窓の状態を読み直す（記録だけが先に進まないように）
        .finally(syncWindowFullscreen);
    },
    [fail, syncWindowFullscreen],
  );
  //窓の大きさが変わったら（全画面の出入りを含む）記録を合わせる。頁の全画面のときは記録を使わないので害は無い
  useEffect(() => {
    const un = getCurrentWindow().onResized(() => {
      if (winFullscreenRef.current) syncWindowFullscreen();
    });
    //macOS は窓の全画面の出入りがアニメーションで、途中の読みは外れうる（入った直後に偽と読んで記録が偽に
    //固まると、Esc がビューアだけを閉じ、一覧が全画面に残る）。終わったときに本体が知らせるので、そこで読み直す
    //（`mac_fullscreen.rs`。抜けたときのキーの受け手もそこで WebView に戻している）
    //読み直すのは、こちらが窓の全画面に入れた（または記録がそう言う）ときだけ。緑のボタンで一覧ごと入った全画面は
    //利用者の見方で、ビューアの記録には取り込まない（取り込むと、ビューアの Esc・閉じるがアプリの全画面まで解いた）
    //知らせはアニメーションの終わりなので、そこで抜けていたら頼みも下ろす（緑のボタンで抜けたときも）
    const unMac = listen("window-fullscreen-changed", () => {
      if (!winFullscreenWantedRef.current && !winFullscreenRef.current) return;
      getCurrentWindow()
        .isFullscreen()
        .then((on) => {
          winFullscreenRef.current = on;
          if (!on) winFullscreenWantedRef.current = false;
          setWinFullscreen(on);
        })
        .catch(() => {});
    });
    return () => {
      void un.then((f) => f());
      void unMac.then((f) => f());
    };
  }, [syncWindowFullscreen]);
  const toggleFullscreen = useCallback(() => {
    //動画の再生バーのボタンから入った全画面は、ウィンドウの全画面（下）。そこから抜けるのもウィンドウの側
    if (winFullscreenRef.current) {
      setWindowFullscreen(false);
      return;
    }
    //頁の全画面に居れば、まずそこから抜ける（Windows でも、動画の再生バーのボタンが頁の全画面に入れて、ウィンドウの
    //全画面へ移し損ねたとき。下の Windows の分岐より先に見ないと、⛶ が「抜ける」の絵のまま抜けられない。/code-review）
    if (document.fullscreenElement) {
      document.exitFullscreen().catch((e) => fail(errText(e)));
      return;
    }
    //頁の全画面が無い WebView（macOS 12.3 より前、または頁が設定より先に建った起動）では、ウィンドウの全画面で
    //同じ見え方にする。`requestFullscreen` が無いと、呼んだ時点で投げて黙って何も起きなかった
    //
    //**Windows では頁の全画面を使わない**（#295）。頁の全画面（WebView2）と tao の全画面の中では、一部の AMD の機械で、
    //押せる物の上にカーソルが乗る・文字を選び始めると、その場でカーソルが止まった（1.0.2 でも 1.1.0 でも毎回）。
    //`setWindowFullscreen` が Windows では枠を外して画面ぴったりに広げる（`win_fullscreen.rs`）。見え方は同じ
    //（ビューアは窓いっぱい）。Esc はビューアのキーの受け手が先に全画面を抜ける（下の Escape）
    if (!document.fullscreenEnabled || isWindows) {
      setWindowFullscreen(true);
      return;
    }
    document.documentElement.requestFullscreen().catch((e) => fail(errText(e)));
  }, [fail, setWindowFullscreen]);
  useEffect(() => {
    const onChange = () => {
      const el = document.fullscreenElement;
      setIsFullscreen(el !== null);
      // 動画の再生バーの全画面ボタン（右下）は、動画だけを全画面にする。そこではビューアの前後の矢印も ←/→ も届かず、
      // 次の動画へ送ると要素が作り直されて全画面も解ける（dev #75）。動画だけの全画面は抜けて、ウィンドウを全画面にする。
      // 頁の requestFullscreen は使えない——押した手の中でないので、WebView2 が「Permissions check failed」で断った
      // （win の実測 2026-11-07）。ウィンドウの全画面（Tauri）はその制限を受けない。ビューアは窓いっぱいなので見え方は同じ
      if (isVideoOnlyFullscreen(el)) {
        document
          .exitFullscreen()
          .then(() => {
            //アプリの全画面の中で押したときは、抜けた後もアプリの全画面のまま。抜ける間にビューアを閉じていたら入らない
            //（閉じたときの片付けは先に済んでいるので、一覧が全画面に残り、出る手が無くなる）
            if (!document.fullscreenElement && viewerOpenRef.current) setWindowFullscreen(true);
            //フォーカスは動画の全画面ボタンに残り、最初の ←/→・F11 が動画に取られる（win の実測）。ビューアへ戻す
            viewerRootRef.current?.focus();
          })
          .catch((e) => fail(errText(e)));
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [fail, setWindowFullscreen]);
  // ビューアを閉じたら全画面も解く（2026-08-22）。
  //
  // **全画面はビューアの見方であって、一覧の見方ではない**。一覧に戻ったあとも
  // 枠が消えたままだと、そこから出る手が無い——全画面の切り替えはビューアの
  // 道具バーとF11にしかなく、そのどちらもビューアが開いているあいだしか効かない。
  // 地をクリックして閉じたときにここへ来る（閉じ方が増えても取りこぼさないよう、
  // 閉じる処理ではなく「閉じている」状態を見る）
  useEffect(() => {
    viewerOpenRef.current = viewer !== null;
    if (viewer !== null) return;
    lastMoveDirRef.current = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (winFullscreenRef.current) setWindowFullscreen(false);
  }, [viewer, setWindowFullscreen]);

  // ビューアのUIはマウスを止めると消す（写真だけが残るのが現代の標準）。
  // スライドショー中も同じ扱いで、鑑賞の邪魔をしない
  useEffect(() => {
    if (viewer === null) {
      setViewerIdle(false);
      setPointerIdle(false);
      return;
    }
    let timer = window.setTimeout(() => setViewerIdle(true), 1800);
    let pointerTimer = window.setTimeout(() => setPointerIdle(true), 1800);
    const wake = () => {
      setViewerIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setViewerIdle(true), 1800);
    };
    // カーソルはマウスの動き（移動・押す・ホイール）でだけ戻す。キーで送っている間は、写真の上に矢印を
    // 出し直さず、すぐ隠す（/code-review: ←/→ のたびにカーソルが 1.8 秒戻った・ホイールで拡大すると出なかった）
    const wakePointer = () => {
      wake();
      setPointerIdle(false);
      window.clearTimeout(pointerTimer);
      pointerTimer = window.setTimeout(() => setPointerIdle(true), 1800);
    };
    const onKey = () => {
      wake();
      window.clearTimeout(pointerTimer);
      setPointerIdle(true);
    };
    window.addEventListener("mousemove", wakePointer);
    window.addEventListener("pointerdown", wakePointer);
    window.addEventListener("wheel", wakePointer, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(pointerTimer);
      window.removeEventListener("mousemove", wakePointer);
      window.removeEventListener("pointerdown", wakePointer);
      window.removeEventListener("wheel", wakePointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [viewer]);
  useEffect(() => {
    if (viewer === null) {
      setPlaying(false);
      // スコープは**閉じたら捨てる**。次にタイルから開いたときに、
      // 前の選択の列を歩き続けてしまわないように
      setViewerScope(null);
      // ボツの印も捨てる（0.2 ③の不変条件）。関所を通さずに閉じる経路
      // （その日ごと消えた等）でも、**何も消えない側**へ倒れる
      setRejected((prev) => (prev.size === 0 ? prev : new Map()));
      const gate = rejectGateRef.current;
      setRejectGate(null);
      // **×から出た関所をここで畳んだなら、×の意思どおり閉じる**（dev #69）。削除・移動のあと読み直しでビューアが
      // 閉じると、待たせた×で出した関所がここで消え、×ごと失われた（PR 前の codex）。印はもう捨てたので確かめる物は無い
      if (gate?.quitAfter) {
        if (fileOpRef.current) {
          quitAfterTrashRef.current = true;
          quitPastGateRef.current = true;
        } else {
          setPendingWizard(null);
          void getCurrentWindow().destroy();
        }
      }
    }
  }, [viewer]);

  /**
   * 窓の×で閉じようとしたとき（0.2 ③）。**ボツの印が残っていれば止めて
   * 関所を出す**——「✕を付けたのに何も消えていない」という誤解を塞ぐ。
   *
   * 出せずに落ちる経路（OSのシャットダウン等）が残っても、印はファイルを
   * 触っていないので**何も消えない側**へ倒れる。
   *
   * 登録は一度きりなので、印は [`rejectedRef`] から見る。
   */
  useEffect(() => {
    const un = getCurrentWindow().onCloseRequested((e) => {
      // **移動中の1度目は通さない**。ここを通すと、ゴミ箱へ入れ終えたぶんが
      // DBに残ったまま窓が消える。押した意思は控えておき、移動が終わった時点で
      // 閉じる（500件で約5秒）。
      //
      // **2度目は通す**。ゴミ箱側が詰まって戻ってこない機械があったときに、
      // また「閉じられない窓」を作らないため。そのとき残る不整合
      // （実体はゴミ箱・行はDBに残る）は、次の起動の同期が拾って消す
      // 一覧・ビューアからの削除と、書き出し・移動も同じ（dev #69）。前は関所の削除だけを見ていた
      if (fileOpRef.current) {
        if (quitAfterTrashRef.current) return;
        e.preventDefault();
        quitAfterTrashRef.current = true;
        quitPastGateRef.current = rejectGateRef.current !== null;
        return;
      }
      if (rejectedRef.current.size === 0) return;
      // **2度目の×は通す**。1度目で関所を出しているので、それでも×を押すのは
      // 「終わる」という意思表示。印はファイルを1バイトも触っていないので、
      // ここで落としても失うものは無い——**止め続ける方が危ない**
      // （2026-08-19の利用者報告: ×で落ちず、タスクマネージャで落とすことになった）
      if (rejectGateRef.current) return;
      e.preventDefault();
      setRejectGate({ closeAfter: true, quitAfter: true });
    });
    return () => {
      void un.then((off) => off()).catch(() => {});
    };
  }, []);

  // スライドショー: 3秒ごとに次へ（末尾までいったら先頭へループ）。
  //
  // **再生中の動画の間は送らない**。3秒で切り替えては見られたものではないし、
  // スペースは動画の再生/一時停止に取られているので止める手も無くなる。
  // 代わりに動画が終わったら次へ進む（`onEnded`）。再生できない動画
  // （コンテナ違い・クラウド）は絵が出ないので、今までどおり3秒で送る
  //
  // **3秒は写真が替わるたびに数え直す**（いまの写真に替わった時点から3秒。絵の読み込みは待たない
  // ——今までと同じ）。`moveViewer` の作り直しで張り直すと、裏でサムネイルや RAW の読み直しが
  // 走っている間は `media-updated` のたびに `dayItems` が書き換わって作り直され、3秒が数え直しに
  // なり続けて次へ進まない（Windows の実機で 19.3 秒。2026-09-26）。送る関数は ref で最新のものを呼ぶ。
  // `slideTick` は、送っても同じ写真に戻ったとき（1枚だけの列）にも張り直すため。
  //
  // **切り替えの動き（#171）が済むまでは数え始めない。** フェードの 0.6 秒と、冷えた絵を待つ
  // 最大 0.4 秒を3秒から差し引くと、見えている時間が形式によって 2〜3 秒にばらつく
  const moveViewerRef = useRef(moveViewer);
  moveViewerRef.current = moveViewer;
  const [slideTick, setSlideTick] = useState(0);
  useEffect(() => {
    if (!playing || playingVideo || viewerItemId === undefined || transitioning) return;
    const t = window.setTimeout(() => {
      moveViewerRef.current(1, true, true);
      setSlideTick((n) => n + 1);
    }, 3000);
    return () => window.clearTimeout(t);
  }, [playing, playingVideo, viewerItemId, slideTick, transitioning]);

  useEffect(() => {
    if (viewer === null) return;
    /**
     * 写真の状態を書き換える1文字キーか（0.2 ②）。**修飾キーと一緒なら見送る**——
     * `Ctrl` + `P` はブラウザ由来の印刷、`Ctrl` + `F` は頁内検索の手癖で、
     * **押した人に⚑や★を付ける気は無い**。他の1文字キーと違い、
     * ここは写真の状態を書き換えるので念を入れる。
     *
     * **見送るだけで、食べてはいない。** `Ctrl+S` は
     * [`browser_accelerator_keys`] の既定が `true` なので**常時のハンドラで食べている**が、
     * `Ctrl+F` と `Ctrl+P` は素通しである。**Windows で実測した**（2026-09-08・win）:
     *
     * - **`Ctrl+F`**: WebView2 の検索バーが窓の右上に出て、**焦点を持っていく**
     *   ——そのあと `→` も `i` もビューアに届かない。`Esc` の1打目は検索バーを閉じるだけ
     * - **`Ctrl+P`**: 印刷プレビューが全面に出て、**「合計: 1242 枚の用紙」**
     *   ——**一覧ごと紙に流し込もうとする**
     *
     * **どちらも★も⚑も付かない**（この門は効いている）。**食べるのは別の直しにする。**
     * **`PrintWindow` では検索バーが写らない**ので、**画で「出ていない」と読まないこと**
     */
    const judging = (e: KeyboardEvent, key: string) =>
      letterOf(e) === key && !e.ctrlKey && !e.metaKey && !e.altKey;
    const onKey = (e: KeyboardEvent) => {
      // 文字入力中はビューアの1文字ショートカットを効かせない。
      // パレットはビューアの上にも開けるので、"family" と打つと f で★が
      // トグルされ i で撮影情報が開き、スペースでスライドショーが始まってしまう。
      //
      // **`<input>` なら何でも「入力中」ではない**（2026-09-08）。
      // ウィザードのチェックボックスも `tagName === "INPUT"` なので、
      // **関所がウィザードの上に立っているとき、焦点がチェックに在ると
      // `Esc` がどこにも届かなくなっていた**——ここで「入力中」として弾かれ、
      // ウィザードのほうは関所に譲っているため。**字を打てる口だけを数える。**
      const target = e.target as HTMLElement | null;
      const typing =
        (target?.tagName === "INPUT" &&
          !NON_TEXT_INPUT_TYPES.has((target as HTMLInputElement).type)) ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable === true;
      // 押しっぱなし（OS の繰り返し）で送るときは動かさない——矢印も、自動送りの付いた
      // P・U・X も。最初の繰り返しは OS の待ち（Windows 既定で約0.5秒）の後に来るので、
      // 動きの最中かどうかでは捕まらない。繰り返しかどうかをそのまま送りに渡す（ゲート2）
      keyRepeatRef.current = e.repeat;
      // 送り以外のキー（判定・★・コピー・削除…）は、動きを終わらせてから効かせる（利用者の選択）
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") settleTransition();
      queueMicrotask(() => {
        keyRepeatRef.current = false;
      });
      // **手前に幕が在るあいだは、1つも通さない。**
      //
      // **設定**（2026-09-08・#136）——`⌘/Ctrl + ,` とメニューで
      // **ビューアの上から開けるようになった**。歯車はビューアの幕の下なので、
      // この組み合わせは**それまで作れなかった**。
      //
      // **ウィザードと右クリックのメニュー**（2026-09-08・win が実機で捕まえた）——
      // **こちらは前から在った穴**である。ビューアの上にウィザードを出す道は2つ実在する:
      // **パレット（`Ctrl+K`）の「USBから取り込み」**と、**USB/SD を挿したときの AutoPlay**。
      // その状態で `Esc` を1回押すと、**ウィザードは残ったままビューアだけが閉じ**、
      // **✕の印が在れば関所がウィザードの裏に立つ**（3回とも再現）。
      // **見えない場所に、ごみ箱の確認が立つ**——設定について塞いだのと同じ形が、
      // こちらには残っていた。
      //
      // **一覧側の受け口（下）は、いまこの並びである**——ただし
      // **最初からそうだったのではない**（`ef235f8` は3つ、`46c8e78` で
      // ウィザードとメニュー、`40e370f` で一覧が足された）。
      // **どれも門の指摘で1つずつ足された**もので、**ここも同じ道を通った。**
      // **並びは `z-index` の順である**（2026-09-08）。**`Esc` は、いちばん手前の
      // 物が取る**——ここで関所より手前の幕を先に落とし、次に関所を見て、
      // **関所より下の幕（ウィザード・右クリックのメニュー）はそのあと**に落とす。
      //
      // パレット（200）と設定（200）は**関所が立つと畳まれる／開かない**ので、
      // ここに残るのは実質**ショートカット一覧（400）**である。あれは
      // **関所より手前に出る**ので、あの `Esc` はあれのものでよい。
      if (paletteOpen || shortcutsOpen || settingsOpen || typing) return;
      // 関所が開いているあいだは、下のキーを一切通さない（0.2 ③）。
      // Escapeは「関所を閉じる」＝ビューアへ戻る（印はそのまま）。
      //
      // **ウィザードが開いていても、ここへ来る**（関所のほうが手前だから）
      // ——**あちらは `gateUp` を見て `Esc` を譲る**ので、二重に閉じない。
      // 右クリックのメニューは、関所が立った時点で畳んである（下の効果）
      if (rejectGate) {
        // **同じ押しに二度答えない**（`answerKey` の項）——関所の手前では
        // 幕を畳んである（下）ので普段は競らないが、**規則は揃えておく**
        if (e.key === "Escape" && !trashing && answerKey(e)) setRejectGate(null);
        return;
      }
      // 情報の幕（ADR の A）はビューアの右クリックからも開く。開いている間は `Esc`・送り・判定を通さない
      // ——通すと `Esc` の1押しで幕とビューアが両方閉じ、裏で写真が替わる（PR のゲート1）。印刷の幕（B-3）も同じ
      if (wizardOpen || menu !== null || infoFor !== null || printFor !== null || printSheetFor !== null) return;
      // 抽出（Issue #13）。**修飾キーを見る枝はここが先**——下の1文字キーは
      // `Ctrl`/`⌘` を見ないものが混じっており、先に落とすと `⌘C` が
      // 素の `c` として通ってしまう
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        const saving = letterOf(e) === "s";
        const copying = letterOf(e) === "c";
        // 印刷（ADR B-3）。右クリックの「印刷…」と同じ幕を開く。食べるのは常時のハンドラ（上の `Ctrl+S` と同じ）
        if (letterOf(e) === "p" && viewerItem && canCopyToClipboard(viewerItem, fullFailedId)) {
          setPrintFor(viewerItem);
          return;
        }
        if (saving || copying) {
          // **`Ctrl+S` を食べるのはここではない。** 画面に関わらず食べる
          // 必要があるので、パレットと同じ常時のハンドラでやっている
          // （あちらの `browser_accelerator_keys` の項）。ここは取り出すだけ。
          //
          // **ボタンと同じ条件でしか効かない**（`canExtract` /
          // `canCopyImage`）。帯で伏せている1枚がキーだけ通ると、押せない
          // はずのものが押せる。走っている間も同じ——ボタンは伏せているのに
          // キーだけ通ると、二度押しで2本走る（`extracting`）
          if (!extracting && viewerItem) {
            if (saving && canExtract) void saveViewerImage(viewerItem);
            // **文字を選んでいるなら譲る**（`Ctrl+C` を食べない）。撮影情報
            // （`I`）のカメラ名やGPSは選んでコピーできる文字で、そこで絵を
            // 横取りすると**貼りたかった文字列の代わりに写真が貼られる**。
            // 入力欄は上の `typing` が弾いているが、選択だけなら弾かれない
            if (
              copying &&
              canCopyImage &&
              window.getSelection()?.isCollapsed !== false
            ) {
              e.preventDefault();
              void copyViewerImage(viewerItem);
            }
          }
          return;
        }
      }
      //ウィンドウの全画面（Windows のビューアの全画面と、動画の再生バーのボタンから）では、Esc はまず全画面を抜ける。頁の全画面と同じ順
      //（頁の全画面は WebView が Esc を先に取って抜ける。2 回目で閉じる）
      // 自作の再生バー（VideoBar.tsx）の部品に Tab で来ているときは、その部品のキーを効かせる: つまみの矢印
      // （シーク・音量）と、ボタンの Space / Enter。ここで送りや再生の切り替えまで走らせると二重に効く
      const inBar = (e.target as HTMLElement | null)?.closest?.(".viewer-vbar");
      if (inBar) {
        const range = (e.target as HTMLElement).tagName === "INPUT";
        if (range && e.key.startsWith("Arrow")) return;
        // 速度の一覧の中では矢印を音量や送りに回さない（一覧は Tab で回る）
        if ((e.target as HTMLElement).closest(".vbar-menu") && e.key.startsWith("Arrow")) return;
        if (!range && (e.key === " " || e.key === "Enter")) return;
      }
      const video = viewerItem?.is_video ? videoRef.current : null;
      // 動画のシーク（Shift+← →、5 秒）と音量（↑ ↓、5%）・ミュート（M）。利用者の選択（dev/plan.video-controls.md）。
      // ← → だけはいつでも送り（説明書どおり）。右→左の画面でも、時間は左が戻る（再生バーは左→右で描く）
      if (video && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        video.currentTime = seekTarget(
          video.currentTime,
          e.key === "ArrowLeft" ? -SEEK_KEY_SECONDS : SEEK_KEY_SECONDS,
          video.duration,
        );
        return;
      }
      if (video && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const next = afterVolumeKey(
          { volume: video.volume, muted: video.muted },
          e.key === "ArrowUp" ? VOLUME_STEP : -VOLUME_STEP,
        );
        video.volume = next.volume;
        video.muted = next.muted;
        return;
      }
      if (video && judging(e, "m")) {
        const next = afterMuteToggle({ volume: video.volume, muted: video.muted });
        video.volume = next.volume;
        video.muted = next.muted;
        return;
      }
      if (e.key === "Escape" && winFullscreenRef.current) setWindowFullscreen(false);
      else if (e.key === "Escape") requestCloseViewer();
      // 右→左の画面では左が「次」（direction.ts）
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") moveViewer(stepOfArrow(e.key, isRtl()));
      // **`F` も判定と同じ扱いにする**（2026-09-08）。★も**写真の状態を書き換える**のに、
      // ここだけ修飾キーを見ていなかった——**`⌘F` / `Ctrl+F`（頁内検索の手癖）で
      // 黙って★が付く**。Windows では WebView2 の検索バーがその上に出る
      else if (judging(e, "f")) {
        if (viewerItem) favoriteViewer(viewerItem);
      } else if (judging(e, "p")) {
        if (viewerItem) judgeViewer(viewerItem, true);
      } else if (judging(e, "x")) {
        if (viewerItem) rejectViewer(viewerItem);
      } else if (judging(e, "u")) {
        if (viewerItem) judgeViewer(viewerItem, false);
      } else if (judging(e, "i")) {
        setShowExif((s) => !s);
      } else if (judging(e, "l")) {
        // 動画の繰り返し（オフ → すべて → 1本）。動画を見ているときだけ
        if (viewerItem?.is_video) cycleVideoRepeat();
      } else if (e.key === "F11") {
        e.preventDefault();
        toggleFullscreen();
      // 数字は `digitOf()`（keyLetter.ts）——アラビア・インド数字と、仏語の AZERTY の `&`（1 の位置）も拾う
      } else if (digitOf(e) === 1) {
        toggleActualSize();
      } else if (digitOf(e) === 0) {
        setZoom(1);
        setPinnedActualId(null);
        setPan({ x: 0, y: 0 });
      } else if (e.key === " ") {
        e.preventDefault();
        // 動画を開いている間のスペースは再生/一時停止（スライドショーではなく）。
        // `<video controls>` にフォーカスが無くても効くようにここで拾う
        const video = videoRef.current;
        if (viewerItem?.is_video && video) {
          if (video.paused) void video.play().catch(() => {});
          else video.pause();
        } else {
          setPlaying((p) => !p);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    viewer,
    viewerItem,
    moveViewer,
    favoriteViewer,
    judgeViewer,
    rejectViewer,
    requestCloseViewer,
    rejectGate,
    trashing,
    paletteOpen,
    shortcutsOpen,
    settingsOpen,
    wizardOpen,
    menu,
    infoFor,
    printFor,
    printSheetFor,
    toggleFullscreen,
    setWindowFullscreen,
    cycleVideoRepeat,
    toggleActualSize,
    canExtract,
    canCopyImage,
    copyViewerImage,
    saveViewerImage,
    extracting,
    fullFailedId,
  ]);

  // 撮影情報は**パネルを開いている間だけ**、表示中の1枚について実ファイルから読む。
  // DBに列を持たないので常に実物と一致し、1000万件でもDBは1バイトも増えない
  // （`viewerItemId` は先読みの節で作ったものを使い回す）
  useEffect(() => {
    if (!showExif || viewerItemId === undefined) {
      setExif(null);
      return;
    }
    let cancelled = false;
    setExif(null);
    getExifInfo(viewerItemId)
      .then((info) => {
        if (!cancelled) setExif(info);
      })
      .catch(() => {
        /* EXIFが読めない画像（PNG等）はパネルに「情報なし」を出す */
      });
    return () => {
      cancelled = true;
    };
  }, [showExif, viewerItemId]);

  // ビューアを閉じたら撮影情報パネルも畳む
  useEffect(() => {
    if (viewer === null) setShowExif(false);
  }, [viewer]);

  // メニューの「設定…」（macOS だけ）。**開くのは画面の仕事**——
  // Rust 側は「押された」しか知らない
  useEffect(() => {
    const un = listen("open-settings", () => openSettingsRef.current());
    return () => {
      void un.then((off) => off()).catch(() => {});
    };
  }, []);

  // コマンドパレット（Ctrl+K / ⌘K）とショートカット一覧（`?` / `F1`）と
  // 設定（`Ctrl+,` / `⌘,`）。**どれもビューア表示中でも開ける**
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && letterOf(e) === "k") {
        e.preventDefault();
        // **手前に幕が在るときは開かない**（`curtainRef` の項）。**閉じるのは通す**
        // ——開いている物を畳む道まで塞ぐ理由は無い
        setPaletteOpen((p) => (p ? false : !curtainRef.current));
        return;
      }
      // **設定への2本目の道**（2026-09-07）。
      //
      // 入口は**ツールバーの歯車1つだけ**だった。`.search-box` は 160px まで
      // 縮むが、**文字の入ったボタンは縮まない**ので、溢れれば**必ず右端
      // （歯車・サイズ・件数）から落ちる**。
      //
      // **落ち始める幅は台で違う。** **macOS の独語では 1072px 未満**で歯車が
      // 消える（2026-09-07 実測。960 でも 1024 でも消える）が、**Windows では
      // 960 で溢れない**（2026-09-08・win が同梱の全7言語で実測。切れ始めるのは
      // 620 付近。**差は字体と見ているが、どちらも測っていない**）。
      // **だからこの道の理由は「幅」ではなく「入口が1つしか無いこと」**である。
      //
      // **`Cmd/Ctrl + ,` は両方の台で効く。** macOS にはメニューの
      // 「設定…」も足したが、**メニューを組むのは macOS だけ**なので、
      // **Windows ではこれが唯一の2本目**である。
      //
      // **開けてよい画面かは [`openSettingsBySecondDoor`] が見る**——
      // 関所とウィザードの手前では開かない。ここは押されたことだけを渡す。
      //
      // **`Alt` が混じっていたら見送る**（`Ctrl+S` の枝と同じ作法）。
      // Windows の **AltGr は `Ctrl` + `Alt`** として届くので、
      // **AltGr で `,` を出す配列があると、打った読点を食べたうえに設定が開く**。
      // **見送れば、その配列でも読点はただの読点として入る。**
      //
      // **`Shift` は見ない**——ロシア語配列のように **`,` が Shift 側に在る**
      // 言語があり、そこでは `Ctrl+Shift` が正しい押し方になる
      if ((e.ctrlKey || e.metaKey) && !e.altKey && letterOf(e) === ",") {
        e.preventDefault();
        openSettingsRef.current();
        return;
      }
      // **`Ctrl+S` はアプリのものにする**（抽出。Issue #13）。
      //
      // 実際に取り出すのはビューアの担当だが、**食べるのはここ**——wry は
      // WebView2 のブラウザ用ショートカットを既定で生かしたままなので
      // （`browser_accelerator_keys` は `true`）、素通しすると**ページの
      // 保存ダイアログ**が開く。「ビューアで `Ctrl+S`」を覚えた人が一覧へ
      // 戻って同じ手癖で押すと、アプリのHTMLを保存しますかと聞かれることに
      // なる。ここは開いている画面に関わらず走るので、穴が残らない
      const saveKey = letterOf(e) === "s";
      if ((e.ctrlKey || e.metaKey) && !e.altKey && saveKey) {
        e.preventDefault();
        return;
      }
      // **`Ctrl+P` も同じ理由で食べる**（ADR B-3）。素通しすると WebView2 のページの印刷が開き、ビューアの
      // `full/`——**原本の JPEG を EXIF・GPS ごと**——刷る・PDF に保存する（#213 のゲート2）。ビューアは
      // 自分の受け口で印刷の幕を開く
      const printKey = letterOf(e) === "p";
      if ((e.ctrlKey || e.metaKey) && !e.altKey && printKey) {
        e.preventDefault();
        return;
      }
      // 文字入力中は効かせない（検索欄に「?」と打てなくなる）
      const el = e.target as HTMLElement | null;
      const typing =
        el?.tagName === "INPUT" ||
        el?.tagName === "TEXTAREA" ||
        el?.isContentEditable === true;
      if (typing) return;
      // アラビア語の配列の Shift+/ は `؟`（アラビア語の疑問符）を送る
      if (e.key === "?" || e.key === "؟" || e.key === "F1") {
        e.preventDefault();
        // パレットと同じ——**手前に幕が在るときは開かない。閉じるのは通す**。
        // 一覧は `z-index: 400` で**関所より手前に出る**ので見えはするが、
        // **`Esc` の1押しをこちらとウィザード（や設定）が同時に食う**
        // ——**畳んだつもりの無いものが畳まれる**（選びかけの取り込みが消える）
        setShortcutsOpen((v) => (v ? false : !curtainRef.current));
      } else if (e.key === "Escape") {
        // **開いていたら閉じるだけ**。他のEsc（ビューアを閉じる・選択解除）は
        // それぞれの担当が見ているので、ここでは畳むだけにして横取りしない
        setShortcutsOpen((v) => (v ? false : v));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 複数選択のキー操作。**入力欄では効かせない**（検索中のCtrl+Aは文字の全選択）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      // 何かが手前に出ているときは、そちらのEscを邪魔しない。
      // **取り込みウィザードと右クリックメニューも含める**——これが抜けていると、
      // モーダルの裏でグリッドが全選択されたり、Escの1押しで
      // 「メニューを閉じる」と「選択を解除」が同時に起きたりする。
      // 一覧を出していないカレンダー表示でも、選択だけ作られても仕方がない
      if (
        viewer !== null ||
        paletteOpen ||
        shortcutsOpen ||
        settingsOpen ||
        wizardOpen ||
        menu !== null ||
        infoFor !== null ||
        printFor !== null ||
        printSheetFor !== null ||
        view !== "grid"
      )
        return;
      if ((e.ctrlKey || e.metaKey) && letterOf(e) === "a") {
        e.preventDefault();
        selectAllRef.current().catch((e) => fail(errText(e)));
        return;
      }
      if (e.key === "Escape" && selectedRef.current.size > 0) {
        e.preventDefault();
        clearSelectionRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, paletteOpen, shortcutsOpen, settingsOpen, wizardOpen, menu, infoFor, printFor, printSheetFor, view]);

  // 検索条件が変わったら選択を捨てる。
  // **見えていないものを選んだまま**にすると、一括操作が思わぬ範囲に効く。
  // **種類（画像 / RAW / 動画）も並べる**——一覧に出るものが変わる条件は
  // すべてここを通す必要がある。世代（`selectEpochRef`）を進めるのも要点で、
  // 前の条件で走っていたCtrl+Aや範囲選択の返事が、切り替えた後の一覧へ
  // 遅れて流れ込むのを止める
  useEffect(() => {
    lastRangeRef.current = null;
    selectEpochRef.current += 1;
    setSelected(new Set());
    setAnchorId(null);
    wideSelectRef.current = false;
  }, [query, filter, kind]);

  // 選択が空になったら「広い選び方」の印も下ろす（1枚ずつ外して空にした後の選択へ持ち越さない。ゲート2）
  useEffect(() => {
    if (selected.size === 0) wideSelectRef.current = false;
  }, [selected]);

  /** 選択中かどうか。**選択が0なら選択モードではない** */
  const selecting = selected.size > 0;

  // 情報の幕は軽い幕。**重い幕（関所・取り込み・設定）が立ったら畳む**——下に残すと
  // `Esc` の1押しを先に取ってしまう（`useWindowEvent` の項。受け口は開いた順に呼ばれる）。
  // ビューアでは畳まない——ビューアの右クリックから開く幕である
  useEffect(() => {
    if (rejectGate !== null || wizardOpen || settingsOpen) {
      setInfoFor(null);
      setPrintFor(null);
    }
  }, [rejectGate, wizardOpen, settingsOpen]);

  /**
   * 選んだときの帯（ADR の A）。**合計は選んだファイルぜんぶ**（重ねなら組と連写のファイルも）の大きさ。
   * 選択が変わるたびに投げるので 200ms 待ち、**遅れて届いた答えは捨てる**。待つ間は前の値を出さない
   * （別の選択の合計を、いまの枚数の隣に見せない）
   */
  const [selectionSize, setSelectionSize] = useState<{ count: number; total: number } | string | null>(null);
  // 選んだファイルが外で変わった・消えたら合計も聞き直す（PR の codex）
  const selectionChanged = useChangedCount(selected.size === 0 ? null : selected);
  useEffect(() => {
    setSelectionSize(null);
    if (selected.size === 0) return;
    const ids = [...selected];
    let cancelled = false;
    const timer = window.setTimeout(() => {
      getFilesSize(ids)
        .then((r) => !cancelled && setSelectionSize(r))
        // 失敗は理由を出す（黙って空けない。PR のゲート2）
        .catch((e) => !cancelled && setSelectionSize(errText(e)));
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selected, selectionChanged]);
  const selectionTileCount = countPhotos(selected, selectionTiles, selectionTiles);
  /** 1タイルだけ選んでいるときの代表（名前と撮影日時を出す）。1タイルかは**タイルで**見る（`countPhotos`）。帯の枚数はファイルの数（dev #42） */
  const singleSelected =
    selectionTileCount === 1 ? (selectionTiles.get(selected.values().next().value ?? -1)?.[0] ?? null) : null;
  const singleInfos = useFileInfos(singleSelected === null ? null : [singleSelected]);
  const singleInfo = singleSelected === null ? undefined : singleInfos.get(singleSelected);
  /** ビューアの撮影情報パネルの「ファイル」の節。表示中の1ファイル */
  // ライブラリの外の写真（負の id）は記録が無いので訊かない（訊くと「見つかりません」が出た。/code-review）
  const viewerFileInfos = useFileInfos(infoOpen && viewerItem.id >= 0 ? [viewerItem.id] : null);

  /** 選択をやめる */
  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setAnchorId(null);
    lastRangeRef.current = null;
    wideSelectRef.current = false;
    // 待っている選択の応答を無効にする（Escの直後に範囲が復活しないように）
    beginSelectOp();
  }, []);

  // **一覧から離れたら選択をやめる**。カレンダーには写真が並ばないのに選択バーだけ
  // 残ると、画面に出ていないものへ一括削除が効いてしまう。
  // `clearSelection` は選択の世代も進めるので、待っている全選択・範囲選択の応答も落ちる
  useEffect(() => {
    if (view !== "grid") clearSelection();
  }, [view, clearSelection]);

  /** 1枚の選択を入れ替える */
  const toggleOne = useCallback((id: number) => {
    beginSelectOp();
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    setAnchorId(id);
    lastRangeRef.current = null; // 起点が動くので、前の範囲は忘れる
  }, []);

  /**
   * 重ねのタイル（dev #32）をまとめて選ぶ・外す。**全部入っているときだけ外す**
   * （半端なら足す）。重なっていないタイルでは `toggleOne` と同じ
   */
  const toggleMany = useCallback((ids: readonly number[]) => {
    if (ids.length === 0) return;
    beginSelectOp();
    setSelected((prev) => {
      const next = new Set(prev);
      if (ids.every((id) => prev.has(id))) {
        for (const id of ids) next.delete(id);
      } else {
        for (const id of ids) next.add(id);
      }
      return next;
    });
    // 起点は**組の先頭**＝タイルが描かれている位置（表紙の JPEG ではない）。表紙を起点・終点に
    // すると、DB の並びで RAW と JPEG の間に居る別の写真が、見た目の範囲の外なのに選ばれる
    // （PRのcodex）。範囲の端は `closeOverStacks` が組ぜんぶへ広げるので、組は割れない
    setAnchorId(ids[0]);
    lastRangeRef.current = null;
  }, []);

  /**
   * 起点から今のものまでをまとめて選ぶ（Shift+クリック）。
   *
   * **画面に出ているものだけで決めない**。間に未読み込みの日が挟まると、
   * その日の写真が黙って外れる。並びの切り出しはDB側でやり、
   * **範囲のぶんだけ**を受け取る。
   */
  const selectRange = useCallback(
    async (fromId: number, toId: number) => {
      beginSelectOp();
      const epoch = selectEpochRef.current;
      // **範囲のぶんだけ**をDBから受け取る。切り出しはSQL側の仕事で、
      // 隣り合う2枚のために全IDを送らせない
      const range = await listMediaIdsBetween(
        queryRef.current,
        filterRef.current,
        fromId,
        toId,
      );
      // 待っている間に解除・別の選択・条件変更が入ったら、古い並びで選択を作らない
      if (selectEpochRef.current !== epoch) return;
      if (range.length === 0) {
        // 条件が変わって両端とも消えている等。単独の選択に落とす
        toggleOne(toId);
        return;
      }
      // 同じ起点で選び直すなら土台は据え置き。初回なら「いまの選択」が土台
      const base =
        lastRangeRef.current?.anchor === fromId
          ? lastRangeRef.current.base
          : selectedRef.current;
      lastRangeRef.current = { anchor: fromId, base };
      // **土台に範囲を足し直す**。前の範囲をIDごと引く形にすると、範囲の中に
      // たまたま入っていた「前から選んでいたもの」まで消える
      const next = new Set(base);
      // **重ねの単位へ閉じる**（dev #32）。範囲は DB の id の並びなので、両端で RAW+JPEG の
      // 組が割れうる——割れたまま消すと RAW が独りで残る。割れるのは両端だけで、両端は
      // 読み込み済みの日に在る（`closeOverStacks` の論証）
      // **タイルの並びで切ってから**閉じる——連写は一覧で飛び飛びに並ぶので、ファイルの並びの
      // 範囲には、範囲の外に置かれたタイルのコマが混ざる（#160 の codex の P2）
      for (const id of selectRangeOverTiles(
        range,
        fromId,
        toId,
        tilePosRef.current,
        stackIndexRef.current,
      ))
        next.add(id);
      setSelected(next);
      wideSelectRef.current = true;
      // 起点は動かさない（続けてShift+クリックすると範囲を伸縮できる）
    },
    [toggleOne],
  );

  /** その日をまとめて選ぶ／外す（日付の見出しを押したとき） */
  const toggleDay = useCallback(
    async (dayKey: number) => {
      beginSelectOp();
      const epoch = selectEpochRef.current;
      const loaded = dayItems.get(dayKey);
      const items =
        loaded ??
        (await listDay(dayKey, queryRef.current, filterRef.current));
      // 待っている間に解除・別の選択・条件変更が入っていたら捨てる
      // （条件の変更も選択の世代を進める）
      if (selectEpochRef.current !== epoch) return;
      const ids = items.map((it) => it.id);
      if (ids.length === 0) return;
      setSelected((prev) => {
        const next = new Set(prev);
        // **全部入っているときだけ外す**。半端に入っているなら足す方が素直
        if (ids.every((id) => prev.has(id))) {
          for (const id of ids) next.delete(id);
        } else {
          for (const id of ids) next.add(id);
        }
        return next;
      });
      setAnchorId(ids[0]);
      lastRangeRef.current = null;
      // 日ごと選んだのは、見えていない写真まで入りうる選び方（送り出しでは確かめる。ゲート2）
      wideSelectRef.current = true;
    },
    [dayItems],
  );

  /** 表示中の条件に一致する全部を選ぶ（Ctrl+A） */
  const selectAll = useCallback(async () => {
    beginSelectOp();
    const epoch = selectEpochRef.current;
    // ここだけは全IDを引く（「全部」を選ぶ操作なので、件数ぶんの選択が要る）
    const ids = await listMediaIds(
      queryRef.current,
      filterRef.current,
    );
    if (selectEpochRef.current !== epoch) return;
    setSelected(new Set(ids));
    setAnchorId(ids[0] ?? null);
    lastRangeRef.current = null;
    wideSelectRef.current = true;
  }, []);

  /**
   * 一括操作に掛ける前に、**いまの条件で本当に出ているものだけへ絞る**。
   *
   * 選択したあとに条件が変わらなくても、中身が変わることがある——★表示中に
   * 右クリックからお気に入りを外すと、その写真は画面から消えるのに選択には残る。
   * そのまま削除すると**画面に出ていない写真がゴミ箱へ行く**。
   * 絞った結果が減っていたら、選択の表示もそこへ合わせる。
   */
  const visibleSelection = useCallback(async () => {
    const current = selectedRef.current;
    if (current.size === 0) return [];
    const epoch = selectEpochRef.current;
    // **選んだIDだけを渡して確かめる**。全IDを引いて突き合わせると、
    // 数枚の確認のために一覧の全件がIPCを渡ることになる
    const kept = await visibleMediaIds(
      queryRef.current,
      filterRef.current,
      [...current],
    );
    if (selectEpochRef.current !== epoch) return [];
    if (kept.length !== current.size) setSelected(new Set(kept));
    return kept;
  }, []);

  /**
   * 選んだぶんだけをビューアで見る（0.2 ②）。連写ゾーンの集中選別の入口。
   *
   * 並べ直しと「いま並んでいるものだけ」への絞り込みは**Rust側で1回**やる
   * （`scopeMedia`）。選択はJS側では集合なので、こちらで並べると一覧とずれる
   * ——まだ読んでいない日の写真は、そもそも順番が分からない
   */
  const openSelectionInViewer = useCallback(async () => {
    const ids = [...selectedRef.current];
    if (ids.length === 0) return;
    const epoch = selectEpochRef.current;
    const scope = await scopeMedia(
      queryRef.current,
      filterRef.current,
      ids,
    );
    // 待っている間に選択が変わっていたら開かない（一括操作と同じ守り）
    if (selectEpochRef.current !== epoch) return;
    if (scope.length === 0) return;
    setViewerScope(scope);
    lastMoveDirRef.current = null; //開き直したら、向きは覚え直す（dev #75）
    // 選んだのが動画だけなら、いちばん古いものから開く（撮った順に続けて流す。`scopeStartIndex`）
    const start = scope[scopeStartIndex(scope)];
    setViewer({ dayKey: start.day_key, id: openIdOf(start.id) });
  }, [openIdOf]);

  /**
   * **2本目の道から設定を開く**（`⌘/Ctrl + ,`・macOS のメニューの「設定…」）。
   *
   * **手前に「途中の仕事」があるときは開かない。**
   *
   * - **関所**（ごみ箱へ送る直前の確認）は `z-index: 350` で**設定より手前**なので、
   *   開いても**見えないまま Esc の受け口だけが増える**。関所を自分のボタンで
   *   閉じた人の前に、**押した覚えのない設定**が現れることになる
   * - **取り込みウィザード**は同じ幕の上に重なり、**`Esc` の1押しが両方に届く**
   *   ——設定が閉じるついでに、**途中まで作ったウィザードの状態が消える**
   *
   * 軽い幕（パレット・ショートカット一覧・**右クリックのメニュー**）は
   * **畳んでから開く**。あれは押して出したものなので、**次の操作で畳むほうが素直**である。
   * **右クリックのメニューは畳まないと危ない**——あれは `z-index: 300` で
   * **設定より手前**、しかも `.settings` が `stopPropagation` するので
   * **面の中を押しても消えない**。開いたままにすると、`Esc` の1押しが
   * 「メニューを閉じる」と「設定を閉じる」の両方に届く。
   *
   * **開いていても閉じない**（トグルにしない）——`⌘,` を2回押して設定が
   * 消えるのは、どのアプリの作法でもない。
   */
  const openSettingsBySecondDoor = () => {
    if (rejectGate !== null || wizardOpen) return;
    setPaletteOpen(false);
    setShortcutsOpen(false);
    setMenu(null);
    setCalMenu(null);
    setSettingsOpen(true);
  };

  // **レンダー中にrefを書き換えない**（レンダーは純粋であるべきで、破棄された
  // レンダーの値が残りうる）。描画が確定してから差し替える
  useLayoutEffect(() => {
    curtainRef.current = curtainUp || menu !== null || calMenu !== null;
    gateUpRef.current = rejectGate !== null;
    settingsOpenRef.current = settingsOpen;
    openSettingsRef.current = openSettingsBySecondDoor;
    selectedRef.current = selected;
    viewerPosRef.current = viewer;
    refreshSummaryRef.current = refreshSummary;
    viewerScopeRef.current = viewerScopeFiles;
    anchorRef.current = anchorId;
    selectAllRef.current = selectAll;
    clearSelectionRef.current = clearSelection;
  });

  /** タイルを押したときの振り分け */
  const onCellClick = useCallback(
    (
      item: MediaItem,
      dayKey: number,
      e: React.MouseEvent,
      files: readonly MediaItem[] = [item],
    ) => {
      if (e.shiftKey && anchorId !== null) {
        e.preventDefault();
        // 終点はタイルの位置（組の先頭）。`toggleMany` の起点と同じ理由
        selectRange(anchorId, files[0].id).catch((err) => fail(errText(err)));
        return;
      }
      if (e.ctrlKey || e.metaKey || selecting) {
        toggleMany(files.map((f) => f.id));
        return;
      }
      const id = openIdOf(item.id);
      // 押したタイルから広げる（dev #52）。タイルの絵が届いていないとき・動画は動かさない
      const opened = files.find((f) => f.id === id) ?? item;
      const img = e.currentTarget.querySelector<HTMLImageElement>("img.cell");
      if (
        zoomAllowed() &&
        handTransition !== "none" &&
        !opened.is_video &&
        img &&
        img.complete &&
        img.naturalWidth > 0
      ) {
        // 一度見た写真は届いた絵の実寸で（DB の寸法が小さい形式がある。GR III の DNG は 720x480 と名乗って 6000x4000）。
        // **縦横が DB と食い違う実寸は使わない**——覚えた実寸は id でしか引かないので、見た後に回すと回す前の
        // 縦横が残り、縦になった写真が横の箱へ広がってから跳ねる（PR の codex）
        const known = naturalRef.current.get(opened.id);
        const db = servedSize(opened);
        const size = known && known[0] > known[1] === db[0] > db[1] ? known : db;
        const to = viewerBox(
          size,
          infoReserve,
          isRtl(),
          window.innerWidth,
          window.innerHeight,
          viewerPad(opened.is_video),
        );
        setTileZoom(
          to
            ? {
                kind: "open",
                id,
                src: img.currentSrc,
                from: boxOf(img.getBoundingClientRect()),
                to,
              }
            : null,
        );
      } else {
        setTileZoom(null);
      }
      lastMoveDirRef.current = null; //開き直したら、向きは覚え直す（dev #75）
      setViewer({ dayKey, id });
    },
    [
      anchorId,
      selecting,
      selectRange,
      toggleMany,
      openIdOf,
      infoReserve,
      handTransition,
    ],
  );

  /**
   * 1枚（重ねのタイルならその組ぜんぶ、dev #32）をゴミ箱へ移動する（確認あり）。
   * 写真は取り返しがつかないのでOSのゴミ箱経由
   */
  const onDelete = useCallback(
    async (items: readonly MediaItem[]) => {
      if (items.length === 0) return;
      const ids = new Set(items.map((it) => it.id));
      // 一覧からのまとめて削除と**同じ鍵**を使う。1枚と数千枚が同時に走ると、
      // 進捗イベントもステータスも混ざる（ゲート1の指摘）
      // 別の削除・移動が走っていれば、確かめる前に断る（同時に1本だけ。確かめさせてから断らない）。
      // **二度押しの鍵より先に見る**——一覧の削除の最中は鍵も立っていて、先に見ると黙って何も起きなかった（win）
      if (fileOpRef.current) {
        fail(t.fileOpBusy);
        return;
      }
      if (deletingRef.current) return;
      deletingRef.current = true;
      try {
        // 数は**ファイルの数**（dev #42、2026-10-17 利用者決定）。重ねのタイル1枚は、組のファイルの数だけ数える
        const ok = await confirmAction(t.deleteConfirm(ids.size), t.deleteConfirmOk);
        if (!ok) return;
        // 転んだら「移動中… (n / N)」を残さない（dev #68）。消すのは移動そのものが転んだときだけ——後の取り直しで
        // 転んだときは、結果の文がもう出ている
        // 返事が来たなら、選んだものは全部片付いている（移せなかった1枚があれば投げる）
        const result = await runFileOp(
          () => withProgressLine(trashLineRef, setStatus, () => deleteMedia([...ids])),
          () => ({ ok: true, gone: [...ids] }),
        );
        if (result === null) return;
        const { deleted: n, missing } = result;
        // 無くなっていたぶんは黙って減らさない（dev #41）。数はファイルの数（dev #42）
        setStatus(missing > 0 ? t.deletedMissing(n, missing) : t.deleted(n));
        // 削除された日だけを捨てて取り直す（骨組みの件数も変わる）
        const days = new Set(items.map((it) => it.day_key));
        setDayItems((prev) => {
          if (![...days].some((d) => prev.has(d))) return prev;
          const next = new Map(prev);
          for (const d of days) next.delete(d);
          return next;
        });
        // **ビューアは閉じない**（ゲート2のP2）。ここで閉じると、閉じたときの
        // 後始末が走って**✕の印が全部黙って消える**——30枚に印を付けた途中で
        // 1枚だけ🗑を使うと、残り29枚を付け直すことになる。居なくなった1枚からは
        // 「隣へ寄せる」効果が勝手に動くので、閉じる必要がそもそも無い。
        // **消した1枚は候補から外す**（関所に幽霊を並べない）
        unmark(ids);
        // **選択からも外す**。残すと、操作バーの枚数と次の確認文言が実際より
        // 多く出て、居ないIDに一括操作を掛けることになる
        setSelected((prev) => {
          if (![...ids].some((id) => prev.has(id))) return prev;
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
        setAnchorId((a) => (a !== null && ids.has(a) ? null : a));
        lastRangeRef.current = null;
        await refreshSummary();
      } catch (e) {
        // **一部だけ成功していることがある**（重ねのタイルで RAW は消せて JPEG は断られた等）。
        // バックエンドは消せたぶんを DB から落としてからエラーを返すので、触った日を捨てて
        // 取り直す——そのままだと、消えた JPEG が表紙のまま残る（PRのcodex。まとめて削除と同じ形）
        fail(errText(e));
        const days = new Set(items.map((it) => it.day_key));
        setDayItems((prev) => {
          const next = new Map(prev);
          for (const d of days) next.delete(d);
          return next;
        });
        // 選択と起点からも外す（成功のときと同じ）。消えたかもしれない id を数えたり、
        // そこから Shift を走らせたりしない（PRのcodex）
        setSelected((prev) => {
          if (![...ids].some((id) => prev.has(id))) return prev;
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
        setAnchorId((a) => (a !== null && ids.has(a) ? null : a));
        lastRangeRef.current = null;
        await refreshSummary().catch(() => {});
      } finally {
        deletingRef.current = false;
      }
    },
    [refreshSummary, confirmAction, runFileOp, unmark, fail],
  );

  /**
   * 渡した id ぜんぶに印を付ける・外す（`onBulkMark` と、重ねのタイルの右クリック——dev #32）。
   * 画面は先に書き換え、失敗したら触った日を取り直す。**付いた件数**を返す（失敗は `null`）。
   * 骨組みの取り直しは呼ぶ側（ステータスを出したあとにする）
   */
  const markIds = useCallback(
    async (
      kind: MarkKind,
      on: boolean,
      ids: readonly number[],
    ): Promise<number | null> => {
      // **絞ったあとのIDで画面も触る**。`visibleSelection` が落としたぶん
      // （もう画面に出ていないもの）まで印を付け替えると、表示だけが嘘になる
      const touched = new Set(ids);
      const patch = (value: boolean) => {
        setDayItems((prev) => {
          const next = new Map(prev);
          for (const [dayKey, items] of prev) {
            if (!items.some((it) => touched.has(it.id))) continue;
            next.set(
              dayKey,
              items.map((it) =>
                touched.has(it.id) ? { ...it, [kind]: value } : it,
              ),
            );
          }
          return next;
        });
      };
      patch(on);
      try {
        const n =
          kind === "favorite"
            ? await setFavorites([...ids], on)
            : await setPickeds([...ids], on);
        if (kind === "picked" && on) addPickedToGoogleRef.current(ids);
        // 軽い索引にも写す（`setMark` と同じ）
        if (kind === "picked") setLight((li) => li && withPicked(li, ids, on));
        return n;
      } catch (e) {
        // **反転で戻さない**。選択に付いている・付いていないが混ざっていると、
        // 反転では元に戻らない（付ける操作の失敗で、全部が「外れた」表示になる）。
        // 触った日を捨ててDBから引き直すのが確実
        setDayItems((prev) => {
          const next = new Map(prev);
          for (const [dayKey, items] of prev) {
            if (items.some((it) => touched.has(it.id))) next.delete(dayKey);
          }
          return next;
        });
        fail(errText(e));
        return null;
      }
    },
    [],
  );
  /** その印で絞り込み中なら、外したものが画面から消える＝骨組みが変わる */
  const reloadAfterMark = useCallback(
    async (kind: MarkKind) => {
      if (filterRef.current === (kind === "favorite" ? "fav" : "picked"))
        await reloadAll();
      else await refreshSummary();
    },
    [reloadAll, refreshSummary],
  );
  /**
   * 重ね（組・連写の表紙）の印を**1回の書き込みで**付ける・外す（#156 から一覧の右クリックが通る道）。
   * 1ファイルずつ書くと、片方だけ失敗したときに組がずれる。全画面で片方だけ見せている間の
   * 印もここを通す（#168 のゲート2）
   */
  const markStack = useCallback(
    (all: readonly MediaItem[], kind: MarkKind, on: boolean) => {
      // 既にその向きのファイルは書かない（1枚の `setMark` と同じ。全画面で P を連打する選別で、
      // 付いている組に毎回書き込みと取り直しを走らせない。#168 のゲート2）
      const files = all.filter((f) => f[kind] !== on);
      if (files.length === 0) return;
      if (files.length === 1) {
        void setMark(files[0], kind, on);
        return;
      }
      const ids = files.map((f) => f.id);
      void markIds(kind, on, ids).then((n) => {
        if (n === null) return;
        // その印で絞り込み中は、タイルが画面から消える——選択と起点も片づける
        // （1枚の `setMark` と同じ。残すと選択の帯が残り、Shift が居ない起点から走る）
        if (filterRef.current === (kind === "favorite" ? "fav" : "picked")) {
          setSelected((prev) => {
            if (!ids.some((id) => prev.has(id))) return prev;
            const next = new Set(prev);
            for (const id of ids) next.delete(id);
            return next;
          });
          setAnchorId((a) => (a !== null && ids.includes(a) ? null : a));
          lastRangeRef.current = null;
        }
        return reloadAfterMark(kind);
      });
    },
    [setMark, markIds, reloadAfterMark],
  );
  markStackRef.current = markStack;
  /**
   * 選んだものをまとめて印を付ける／外す（★も⚑も同じ道を通る）。
   *
   * 画面は先に書き換えて、失敗したら戻す（1枚のときと同じ流儀）。
   * **その印で絞り込み中は骨組みが変わる**ので取り直す。
   */
  const onBulkMark = useCallback(
    async (kind: MarkKind, on: boolean) => {
      const ids = await visibleSelection();
      if (ids.length === 0) return;
      // 報告はファイルの数（dev #42、2026-10-17 利用者決定。帯・確認・結果をそろえる）
      const n = await markIds(kind, on, ids);
      if (n === null) return;
      setStatus(
        kind === "favorite"
          ? on
            ? t.bulkFavoriteDone(n)
            : t.bulkUnfavoriteDone(n)
          : on
            ? t.bulkPickDone(n)
            : t.bulkUnpickDone(n),
      );
      clearSelection();
      // ここから先が転んでも、DBは既に正しい。画面の巻き戻しはしない
      await reloadAfterMark(kind);
    },
    [visibleSelection, markIds, reloadAfterMark, clearSelection],
  );

  /**
   * 消したあとの後始末（0.2 ③で括り出した。`onBulkDelete` と関所で同じ形）。
   *
   * **消えた日を丸ごと捨てて取り直す**——枚数も骨組みも変わるので、
   * 行を1つずつ抜くより取り直すほうが確か。
   *
   * **スコープの席は抜かない**。0.2 ②で「消えたidの席は残し、送りでは飛ばす」
   * 形にしてあり（ゲート2のP2）、寄せ先を探すときの目印にもなっている。
   * 抜くと、いま見ている1枚を消したときに**隣がどこか分からなくなる**
   */
  const forgetDeleted = useCallback((touched: Set<number>) => {
    setDayItems((prev) => {
      const next = new Map(prev);
      for (const [dayKey, items] of prev) {
        if (items.some((it) => touched.has(it.id))) next.delete(dayKey);
      }
      return next;
    });
  }, []);

  /**
   * 選んだものをまとめてゴミ箱へ（確認あり）。
   *
   * **確認ダイアログを待つ前に鍵を掛ける**（書き出しと同じ形・ゲート1の指摘）。
   * ゴミ箱への移動は別スレッドへ出したので、走っているあいだも画面は動く
   * ——2回押せば2本ともダイアログまで進み、同じIDに二重の操作が掛かって
   * 進捗とステータスが混ざる。ボタンの非活性（`busy`）は次のレンダーを待つので、
   * **即座に効くのはrefだけ**。
   */
  const onBulkDelete = useCallback(async () => {
    if (fileOpRef.current) {
      fail(t.fileOpBusy);
      return;
    }
    if (deletingRef.current) return;
    deletingRef.current = true;
    setBusy(true);
    try {
      const ids = await visibleSelection();
      if (ids.length === 0) return;
      // 消すのは絞ったあとのIDだけ。画面の巻き取りも同じ顔ぶれで見る
      const touched = new Set(ids);
      // 数はファイルの数（dev #42、2026-10-17 利用者決定）。帯・確認・結果で同じ数を言う
      const ok = await confirmAction(t.deleteConfirm(ids.length), t.deleteConfirmOk);
      if (!ok) return;
      try {
        // 転んだら「移動中… (n / N)」を残さない（dev #68。1枚の削除と同じ）
        const result = await runFileOp(
          () => withProgressLine(trashLineRef, setStatus, () => deleteMedia(ids)),
          () => ({ ok: true, gone: ids }),
        );
        if (result === null) return;
        const { deleted: n, missing } = result;
        // 無くなっていたぶんは黙って減らさない（dev #41）。確かめたときと同じくファイルの数（dev #42）
        setStatus(missing > 0 ? t.deletedMissing(n, missing) : t.deleted(n));
        forgetDeleted(touched);
        // **消えた写真はボツの印からも外す**（ビューアの🗑と同じ）。残すと、関所にもう無い写真が並ぶ（#69 のゲート2）
        unmark(touched);
        setViewer((v) => (v && touched.has(v.id as number) ? null : v));
        clearSelection();
        await refreshSummary();
      } catch (e) {
        // **一部だけ成功していることがある**。バックエンドは消せたぶんをDBから
        // 落としてからエラーを返すので、画面をそのままにすると
        // 「もう無い写真が並んだまま、選択にも残る」状態になる。取り直す
        fail(errText(e));
        forgetDeleted(touched);
        clearSelection();
        await refreshSummary().catch(() => {});
      }
    } finally {
      deletingRef.current = false;
      setBusy(false);
    }
  }, [
    visibleSelection,
    refreshSummary,
    clearSelection,
    forgetDeleted,
    confirmAction,
    runFileOp,
    unmark,
    fail,
  ]);

  /**
   * 関所が片付いたあとの行き先。**開いた理由のところまで戻す**——
   * 窓の×から来たなら窓ごと閉じ、ビューアを閉じようとして来たならビューアだけ、
   * チップからの途中確認なら何も閉じない。
   *
   * 窓は `close()` ではなく `destroy()` で閉じる。`close()` は「閉じる要求」から
   * やり直すので、上の受け口をもう一度通る——**関所を通ったあとに、また関所の
   * 判断をさせない**。
   */
  const finishGate = useCallback(
    (gate: { closeAfter: boolean; quitAfter?: boolean }) => {
      if (gate.quitAfter) {
        // **待たせていた取り込みは捨てる**（2026-09-08）。ここは**窓を壊す道**で、
        // 開いても**死につつある窓の上**にしか出ない
        setPendingWizard(null);
        void getCurrentWindow().destroy();
        return;
      }
      if (gate.closeAfter) setViewer(null);
    },
    [],
  );

  /**
   * 関所で確定して、ボツの候補をまとめてゴミ箱へ（0.2 ③）。
   *
   * **待ちはここ1回だけ**。判定のたびに消す形（1件20ms〜215ms）を避けた
   * 眼目がこれで、200件917ms・**実機の500件で約4.9秒**を1回にまとめて払う。
   */
  const confirmTrash = useCallback(async () => {
    const gate = rejectGate;
    if (!gate || trashing) return;
    const ids = [...rejected.keys()];
    if (ids.length === 0) return;
    // ほかの削除・移動が走っていれば始めない（同時に1本だけ。dev #69）。**絞り込みを待つ間から鍵を持つ**——
    // その間に押された×も待たせる（state の写しを待つと1フレーム素通りした）
    if (fileOpRef.current) {
      fail(t.fileOpBusy);
      return;
    }
    fileOpRef.current = true;
    setFileOpRunning(true);
    setTrashing(true);
    setTrashProgress(null);
    try {
      // **実行直前に、まだ在るものだけへ絞る**（一括操作の作法・PR #18）。
      // `media.id` の使い回し（既知のP3）への安い緩和でもある。
      //
      // **ただし ★ / ⚑ の絞り込みは掛けない**（"all" を渡す。ゲート2の指摘）。
      // 関所に並んだ顔がそのまま約束なのに、絞り込みを掛けると
      // **自分の操作で棚から外れた1枚が黙って残る**——⚑の棚で選別しながら
      // `X` を押すと、その場で⚑が外れて⚑の絞り込みから落ちる。検索語は残す
      // （別の言葉で探し直したなら、それは見ていた列ではない）
      const kept = await visibleMediaIds(queryRef.current, "all", ids);
      if (kept.length > 0) {
        const { deleted: n, missing } = await deleteMedia(kept);
        // **数が合わないときは黙らない**（ゲート2のP3）。もう無い・検索語から
        // 外れた等でここまで来られなかったぶんを、そのまま件数で言う。無くなっていただけなら、ほかの
        // 削除と同じ言い方にする（dev #41）
        const left = ids.length - n;
        setStatus(
          left === 0
            ? t.deleted(n)
            : left === missing
              ? t.deletedMissing(n, missing)
              : t.deletedSomeLeft(n, left),
        );
        forgetDeleted(new Set(kept));
        await refreshSummary();
      }
      setRejected(new Map());
      setRejectGate(null);
      // 移動中に×が押されていたなら、**その意思のとおり**ここで閉じる
      finishGate(
        quitAfterTrashRef.current ? { closeAfter: true, quitAfter: true } : gate,
      );
    } catch (e) {
      // **一部だけ成功していることがある**（消せたぶんはDBから落ちている）。
      // 画面は取り直し、**印は残す**——残っている写真をもう一度確かめられる
      // ようにする。閉じようとして開いた関所でも、ここでは閉じない
      fail(errText(e));
      forgetDeleted(new Set(ids));
      await refreshSummary().catch(() => {});
      setRejectGate(null);
    } finally {
      fileOpRef.current = false;
      setFileOpRunning(false);
      setTrashing(false);
      setTrashProgress(null);
      // **失敗した回は閉じない**。何が起きたかを読める場所に残す
      // （もう一度×を押せば、そのときは通る）
      quitAfterTrashRef.current = false;
      quitPastGateRef.current = false;
    }
  }, [
    rejectGate,
    trashing,
    rejected,
    forgetDeleted,
    refreshSummary,
    finishGate,
    fail,
  ]);

  /**
   * 印を全部「戻す」と、確かめるものが無くなる。関所は畳む——
   * 開いた理由のところまで戻す（窓の×から来ていたなら、窓ごと閉じる）
   */
  useEffect(() => {
    if (!rejectGate || rejected.size > 0 || trashing) return;
    const gate = rejectGate;
    setRejectGate(null);
    finishGate(gate);
  }, [rejectGate, rejected, trashing, finishGate]);

  /**
   * 選んだ写真をまとめて刷る（dev #55）。**いま並んでいるものだけを一覧と同じ並びで**（`scopeMedia`。選択の中の
   * 隠れた写真を刷らない・未読の日も一覧の順に）。動画は外し、RAW+JPEG の組は大きく見るときと同じ側だけ
   * （`printSides`。まだ読んでいない日の組もファイル情報で見分ける）
   */
  const onBulkPrint = useCallback(async () => {
    const ids = [...selectedRef.current];
    if (ids.length === 0) return;
    const epoch = selectEpochRef.current;
    const scope = await scopeMedia(queryRef.current, filterRef.current, ids);
    if (selectEpochRef.current !== epoch) return;
    const infos = await getFilesInfo(scope.map((x) => x.id));
    if (selectEpochRef.current !== epoch) return;
    const byId = new Map(infos.map((i) => [i.id, i]));
    const ordered = scope.flatMap((x) => {
      const i = byId.get(x.id);
      return i ? [i] : [];
    });
    const stills = ordered.filter((i) => !i.is_video);
    const items = printSides(stills, pairView, unpaired).map((i) => ({
      id: i.id,
      caption:
        splitPath(i.path).name +
        (i.taken_at_ms !== null ? ` · ${formatDateTime(i.taken_at_ms)}` : ""),
    }));
    if (items.length === 0) {
      fail(t.printSkipped(ordered.length));
      return;
    }
    setPrintSheetFor({ items, left: ordered.length - stills.length });
  }, [pairView, unpaired]);

  /**
   * 選んだものを、フォルダへコピー／移動する。
   *
   * **一括操作の作法は削除と同じ**——先に `visibleSelection` でいま出ているものへ
   * 絞ってから渡す。移動は元の場所から無くなるので確認を取る。
   */
  const onBulkExport = useCallback(
    async (moveFiles: boolean) => {
      // **確認とフォルダ選択を待つ前に鍵を掛ける**。ボタンの非活性は
      // `busy` の反映（次のレンダー）を待つので、続けて2回押されると
      // 2本ともダイアログまで進んでしまう。refなら即座に効く
      if (fileOpRef.current) {
        fail(t.fileOpBusy);
        return;
      }
      if (exportingRef.current) return;
      exportingRef.current = true;
      setBusy(true);
      try {
        const ids = await visibleSelection();
        if (ids.length === 0) return;
        if (moveFiles) {
          // ファイルの数で言う（結果と同じ数え方。dev #42、2026-10-17 利用者決定）
          const ok = await confirmAction(t.moveConfirm(ids.length), t.moveConfirmOk);
          if (!ok) return;
        }
        const dest = await open({
          directory: true,
          title: moveFiles ? t.pickMoveFolder : t.pickExportFolder,
        });
        if (typeof dest !== "string") return;
        exportKindRef.current = moveFiles ? "move" : "copy";
        // 移動で「全部が元の場所から無くなった」か。×の畳み方とボツの印の片付けが、同じ式で決める
        const movedAll = (r: { moved: number; missing: number }) =>
          r.moved + r.missing === ids.length;
        let st;
        try {
          // 転んだら「書き出し中…」「移動中…」を残さない（dev #68。削除と同じ穴）
          // 書き出しは1枚ずつの失敗を返事の数で返す（投げない）。移動は全部が元の場所から無くなったときだけ、
          // コピーは失敗が無いときだけ「片付いた」——そうでない回に×で閉じると、結果の文を読めないまま消える
          // （PR 前の codex）。コピーはどれも元に残るので、ボツの印は片付かない
          const done = await runFileOp(
            () => withProgressLine(exportLineRef, setStatus, () => exportMedia(ids, dest, moveFiles)),
            (r) =>
              moveFiles
                ? { ok: movedAll(r), gone: movedAll(r) ? ids : [] }
                : { ok: r.failed === 0, gone: [] },
          );
          if (done === null) return;
          st = done;
        } finally {
          exportKindRef.current = null;
        }
        setStatus(
          moveFiles
            ? t.moveDone(st.moved, st.skipped, st.failed, st.left_behind, st.missing)
            : t.exportDone(st.done, st.skipped, st.failed, st.missing),
        );
        if (moveFiles) {
          // 移動したぶんはライブラリから外れている。選択も画面も取り直す
          clearSelection();
          // 全部が元の場所から無くなったなら、ボツの印からも外す（削除と同じ）。一部が残った回は、どれが残ったかが
          // 返事に無いので触らない
          if (movedAll(st)) unmark(new Set(ids));
          await reloadAll();
        }
      } catch (e) {
        // **一部だけ動いていることがある**（DBへの反映で転んだ場合など）。
        // 画面をそのままにすると、もう別の場所にある写真が並んだまま残る
        fail(errText(e));
        if (moveFiles) {
          clearSelection();
          await reloadAll().catch(() => {});
        }
      } finally {
        exportingRef.current = false;
        setBusy(false);
      }
    },
    [visibleSelection, clearSelection, reloadAll, confirmAction, runFileOp, unmark, fail],
  );

  /** 「他のアプリで開く…」: 実行ファイルを選ばせ、選んだアプリは設定に覚える */
  useEffect(() => {
    if (editors.length === 0) return;
    let cancelled = false;
    appKeys(editors.map((e) => e.path))
      .then((keys) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        editors.forEach((e, i) => {
          if (keys[i]) next[e.path] = keys[i];
        });
        setEditorKeys(next);
      })
      .catch(() => {});
    appDisplayNames(editors.map((e) => e.path))
      .then((names) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        editors.forEach((e, i) => {
          if (names[i]) next[e.path] = names[i];
        });
        setEditorNames(next);
      })
      // 引けなければファイル名（設定の name）のまま出す
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // 言語を替えると頁ごと読み直すので、そのとき引き直される
  }, [editors]);

  /** ファイルを選ぶ画面でアプリを選ばせ、そのアプリで開いて覚える（「別のアプリを選ぶ…」） */
  const pickOtherApp = useCallback(
    async (item: MediaItem) => {
      try {
        // アプリだけを選ばせる（前は何でも選べた。利用者「雑」2026-11-15）。Windows は起動の包み（.bat・.cmd）も
        // 選べたので残す。最初の場所はアプリの置き場——ただし Windows は、一度選んだあとは前回の場所を OS が
        // 覚えているので、まだ 1 つも覚えていないときだけ Program Files から始める（/code-review）
        const appFilter =
          platform === "windows"
            ? {
                filters: [{ name: t.appFilter, extensions: ["exe", "bat", "cmd", "com"] }],
                ...(editors.length === 0 ? { defaultPath: "C:\\Program Files" } : {}),
              }
            : platform === "macos"
              ? { filters: [{ name: t.appFilter, extensions: ["app"] }], defaultPath: "/Applications" }
              : {};
        const app = await open({
          title: t.pickEditor,
          multiple: false,
          directory: false,
          ...appFilter,
        });
        if (typeof app !== "string") return;
        await openWith(item.id, app, true);
        await refreshRoots();
      } catch (e) {
        fail(errText(e));
      }
    },
    [refreshRoots, platform, editors.length],
  );

  /**
   * 「他のアプリで開く…」: OS がその写真に挙げるアプリを、名簿で並べ替えて同じ場所にメニューで出す
   * （名簿の順・OS の推奨 → 区切り → 雑音 → 区切り → 別のアプリを選ぶ…）。OS が何も挙げなければ選ぶ画面へ
   */
  /**
   * OS の候補を、拡張子ごとに 5 分だけ覚える（右クリックのたび・Ctrl+1〜3 のたびに OS へ訊かない）。**問い合わせ中の
   * 約束ごと覚える**（同じ問いを重ねない）。**空・失敗は覚えない**——抜いたドライブの 1 枚で失敗した答えが、同じ形式の
   * ほかの写真の候補を 5 分消していた（/code-review）。RAW の拾いは Rust 側でも 5 分覚えている
   */
  const osAppsCache = useRef(new Map<string, { at: number; apps: Promise<OsApp[]>; done?: OsApp[] }>());
  const extOf = (item: MediaItem) => (item.file_name.split(".").pop() ?? "").toLowerCase();
  const osAppsOf = useCallback((item: MediaItem): Promise<OsApp[]> => {
    const ext = extOf(item);
    const hit = osAppsCache.current.get(ext);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.apps;
    const entry: { at: number; apps: Promise<OsApp[]>; done?: OsApp[] } = { at: Date.now(), apps: Promise.resolve([]) };
    entry.apps = osAppsFor(item.id)
      .then((apps) => {
        if (apps.length > 0) entry.done = apps;
        else osAppsCache.current.delete(ext);
        return apps;
      })
      .catch(() => {
        osAppsCache.current.delete(ext);
        return [] as OsApp[];
      });
    osAppsCache.current.set(ext, entry);
    return entry.apps;
  }, []);
  /** 届いている答えだけを今すぐ返す（無ければ undefined） */
  const cachedOsApps = (item: MediaItem): OsApp[] | undefined => {
    const hit = osAppsCache.current.get(extOf(item));
    return hit && Date.now() - hit.at < 5 * 60_000 ? hit.done : undefined;
  };
  // 「プログラムから開く」で渡された写真を開く: ライブラリの中ならライブラリのビューアでその位置（絞り込みは外す——
  // 隠れていると開けない）、外ならフォルダを外の写真として並べ、渡された 1 枚から（←→ でフォルダを送る）。
  // 起動時の写真（`openAtStart`）も、起動中に届いた写真（`open-file`）も同じ道
  /** 開く要求の番号。続けて 2 つ届いたら、後の答えだけを当てる（先の答えが後から届いても捨てる。/code-review） */
  const openFileReq = useRef(0);
  /**
   * 直前に開いた束（複数を選んで開いたとき）。遅れて届いた残り（Windows は選んだ数だけ別の起動で渡すので、遅い台では
   * 束が途切れて 2 回に分かれる）を、今の列に**足して**開き直す——後の束だけで開き直すと、先の分が列から消えた
   * （/code-review）。3 秒より後に届いたものは、新しく開いたものとして扱う
   */
  const lastOpenBatch = useRef<{ paths: string[]; at: number } | null>(null);
  // `openFile` は起動時の写真の effect が依存に持つので、作り直さない（作り直すと同じ写真を開き直す）。組の頭は ref で引く
  const openIdOfRef = useRef(openIdOf);
  openIdOfRef.current = openIdOf;
  const platformRef = useRef(platform);
  platformRef.current = platform;
  const openFile = useCallback((given: string[], atStart: boolean) => {
    const prev = lastOpenBatch.current;
    const paths =
      // 先の束が 1 つだけでも足す——2 つ目が 0.3 秒より遅れて届くと、先の束は 1 つになる（PR の codex）。
      // **Windows だけ**——macOS の Finder は選んだ分を 1 回で渡すので、3 秒以内に別々に開いたものは別々の要求
      !atStart && platformRef.current === "windows" && prev && Date.now() - prev.at < 3000
        ? [...prev.paths, ...given.filter((p) => !prev.paths.includes(p))]
        : given;
    lastOpenBatch.current = { paths, at: Date.now() };
    const req = ++openFileReq.current;
    // 待っていた前のライブラリの写真は取り消す——後から一覧が届いたときに、新しい写真を古い写真で上書きした（codex）
    setPendingLibraryOpen(null);
    void openOutside(paths)
      .then(({ items, index, library, playlist, library_scope }) => {
        if (req !== openFileReq.current) return;
        setOutsidePlaylist(playlist);
        // 複数を選んで開いた: みなライブラリの中なら、選んで開いたのと同じ列（★ 等が効く）。動画だけなら、
        // いちばん古いものから（撮った順に続けて流す。`scopeStartIndex`）
        if (library_scope && library_scope.length > 0) {
          setOutsideItems(null);
          setFilter("all");
          setKind("all");
          setQueryInput("");
          setViewerScope(library_scope);
          lastMoveDirRef.current = null;
          const start = library_scope[scopeStartIndex(library_scope)];
          // 組（RAW+JPEG）なら組の頭へ（アプリの中で選んで開くのと同じ。`openIdOf`）
          setPendingLibraryOpen({ dayKey: start.day_key, id: openIdOfRef.current(start.id) });
          return;
        }
        if (library) {
          // 外の写真を見ていたなら、その列を下ろす（ライブラリの写真はライブラリの道で歩く）
          setOutsideItems(null);
          setViewerScope(null);
          setFilter("all");
          setKind("all");
          setQueryInput("");
          // 日の骨組み（summary）が届いてから開く——先に開くと「位置が解けない」の片付けがビューアを閉じ、
          // ビューアだけの窓ごと消えた（/code-review・codex）
          setPendingLibraryOpen({ dayKey: library.day_key, id: library.id });
          return;
        }
        // 並べる写真が無ければ（読めないフォルダ等）ふつうの窓に戻す——黒い窓のまま何も出ない、にしない
        if (items.length === 0) {
          if (atStart) setViewerOnly(false);
          // 起動中に届いたものは、窓が前に出たのに何も起きない、にしない
          else fail(errText("errNotFound"));
          return;
        }
        setOutsideItems(items);
        const scope = items.map((i) => ({ id: i.id, day_key: OUTSIDE_DAY, is_video: i.is_video }));
        setViewerScope(scope);
        lastMoveDirRef.current = null;
        // 選んだものだけ（再生リスト）なら、動画だけのときいちばん古いものから。フォルダを並べたときは渡された 1 枚
        setViewer({ dayKey: OUTSIDE_DAY, id: items[playlist ? scopeStartIndex(scope) : index].id });
      })
      .catch((e) => {
        // 開けなければふつうの窓に戻す（黒い窓のまま何も出ない、にしない）
        if (atStart) setViewerOnly(false);
        fail(errText(e));
      });
  }, []);
  useEffect(() => {
    if (openAtStart) openFile(openAtStart, true);
  }, [openAtStart, openFile]);
  /**
   * 起動中に届いた写真（Windows の二重起動・macOS の「このアプリで開く」）。**今の窓で**開く（2026-11-15 利用者）。
   * 設定・取り込み・ボツの確認などの幕が出ている間は、閉じてから開く（書きかけを壊さない）
   */
  const [openWhenFree, setOpenWhenFree] = useState<string[] | null>(null);
  /** 待たせている束を最後に足した時刻（Windows の分かれて届く束を、待たせている間も 1 つにまとめる） */
  const openWhenFreeAt = useRef(0);
  useEffect(() => {
    const take = () =>
      void takePendingOpen().then((paths) => {
        if (paths.length === 0) return;
        // 幕の間に分かれて届いた束（Windows は選んだ数だけ別の起動で渡す）は、待たせている分に**足す**——上書き
        // すると、幕を閉じたときに後の分だけで開いた（PR の codex）。足すのは `openFile` と同じく 3 秒以内・Windows だけ
        const now = Date.now();
        const merge = platformRef.current === "windows" && now - openWhenFreeAt.current < 3000;
        openWhenFreeAt.current = now;
        setOpenWhenFree((prev) => (merge && prev ? [...prev, ...paths.filter((p) => !prev.includes(p))] : paths));
      });
    // 受け口ができる前に届いた写真も拾う（取り込みの `open-import-drive` と同じ、聞いてから一度取りに行く）
    const un = listen("open-file", take);
    void un.then(take);
    return () => {
      void un.then((off) => off()).catch(() => {});
    };
  }, []);
  useEffect(() => {
    // 幕の間とファイルの操作（削除・書き出し）の間は待つ（書きかけ・途中の仕事を壊さない）
    if (!openWhenFree || curtainUp || fileOpRunning) return;
    setOpenWhenFree(null);
    // 開いていた右クリックのメニューは閉じる——残ると、新しい写真の上で前の写真への操作（削除・印・Ctrl+1〜3）が
    // 効いた（codex）
    setMenu(null);
    openFile(openWhenFree, false);
  }, [openWhenFree, curtainUp, fileOpRunning, openFile]);
  const [pendingLibraryOpen, setPendingLibraryOpen] = useState<{ dayKey: number; id: number } | null>(null);
  // 絞り込みを外した一覧の読み直しが**済んでから**開く——外す前の一覧の日に当てると、その日の列に写真が居ず、
  // 隣の写真へ寄るか閉じた（起動中の窓で絞り込みをしていたとき。/code-review）
  useEffect(() => {
    if (
      pendingLibraryOpen &&
      settled &&
      filter === "all" &&
      kind === "all" &&
      query === "" &&
      dayIdxByKey.has(pendingLibraryOpen.dayKey)
    ) {
      setViewer(pendingLibraryOpen);
      setPendingLibraryOpen(null);
    }
  }, [pendingLibraryOpen, settled, filter, kind, query, dayIdxByKey]);
  // ビューアだけの窓は、ビューアを閉じたら窓ごと閉じる（一度ビューアが出たあとだけ）
  const viewerShownRef = useRef(false);
  useEffect(() => {
    if (viewer !== null) viewerShownRef.current = true;
    else if (viewerOnly && viewerShownRef.current) {
      // ×と同じ終わり方（`destroy`。`close` は権限に無く、閉じる判断は JS が持つ）。ファイルの操作（削除・書き出し）の
      // 途中なら、終わってから閉じる（×の 1 度目と同じ印。終わった側が窓を壊す）
      if (fileOpRef.current) quitAfterTrashRef.current = true;
      else void getCurrentWindow().destroy();
    }
  }, [viewer, viewerOnly]);
  useEffect(() => {
    document.documentElement.classList.toggle("viewer-only", viewerOnly);
  }, [viewerOnly]);
  // ビューアを閉じたら外の写真を捨てる（一覧には混ぜない）
  useEffect(() => {
    if (viewer === null && outsideItems) setOutsideItems(null);
  }, [viewer, outsideItems]);

  // 答えを待つ間に、別の写真で右クリックした・ビューアの写真が替わったら、古い答えでメニューを出さない
  // （出すと、選んだアプリが前の写真を開く。/code-review）
  useEffect(() => {
    if (menu && !menu.apps) openWithReq.current++;
  }, [menu]);
  useEffect(() => {
    openWithReq.current++;
  }, [viewerItemId]);
  // 幕（設定・取り込み・確かめの画面など）が上がったら、待っている答えも捨てる——上に候補のメニューが出ていた（codex）
  useEffect(() => {
    if (curtainUp) openWithReq.current++;
  }, [curtainUp]);
  const onOpenWithOther = useCallback(
    async (item: MediaItem, pos?: MenuPos) => {
      const req = ++openWithReq.current;
      const apps = pos ? await osAppsOf(item) : [];
      if (req !== openWithReq.current) return;
      if (!pos || apps.length === 0) {
        void pickOtherApp(item);
        return;
      }
      setMenu({ pos, item, apps });
    },
    [pickOtherApp, osAppsOf],
  );
  /**
   * 「開く」の次に並ぶアプリと、Ctrl+1〜3 の割り当て（2026-11-15 利用者「メジャー扱いのアプリを 3 つくらい
   * ショートカットで」「抜けてもユーザー指定でメジャー扱いに」）。**覚えたアプリ（別のアプリを選ぶ…で選んだもの）が
   * 先**——ただし名簿が「この形式は開けない」と知っているものは外す（Paint.NET で mp4 等）。足りないぶんを OS の候補の
   * 上の段（名簿の順）から足す。**同じアプリは重ねない**（パス・ファイル名・表示名のどれかが同じなら同じアプリ）
   */
  const quickApps = useCallback(
    (item: MediaItem, apps: readonly OsApp[]): { key: string; label: string; run: () => void }[] => {
      const baseOf = (p: string) => (p.split(/[\\/]/).pop() ?? p).toLowerCase();
      const keyOf = (p: string) => editorKeys[p] ?? baseOf(p);
      const remembered = editors
        .map((app, i) => ({ app, i }))
        .filter(({ app }) => suitsFile(keyOf(app.path), item.is_raw, item.is_video))
        .map(({ app, i }) => ({
          key: openWithId(app.name, i, editors.map((e) => e.name)),
          label: editorLabel(app, editors, editorNames),
          path: app.path.toLowerCase(),
          base: keyOf(app.path),
          run: () => void openWith(item.id, app.path, false).catch((e) => fail(errText(e))),
        }));
      const same = (a: OsApp) =>
        remembered.some(
          (r) => r.path === a.id.toLowerCase() || r.base === a.key || r.label.toLowerCase() === a.name.toLowerCase(),
        );
      const { top } = rankOsApps(apps, item.is_video, item.is_raw);
      const keys = top.map((a) => a.key);
      // 名前は絞り込む前の上の段での番号で付ける（「他のアプリで開く…」の一覧と同じ名前になるように）
      const suggested = top
        .map((a, i) => ({ a, id: `os-${openWithId(a.key, i, keys)}` }))
        .filter(({ a }) => !same(a))
        .slice(0, Math.max(0, 3 - remembered.length))
        .map(({ a, id }) => ({
          key: id,
          label: a.name,
          run: () => void openWithOs(item.id, a.id, a.via).catch((e) => fail(errText(e))),
        }));
      return [...remembered, ...suggested];
    },
    [editors, editorNames, editorKeys],
  );
  /**
   * 右クリックした写真の OS の候補。**開いてすぐ（0.25 秒以内）に届いたときだけメニューに足す**——遅れて足すと、
   * 狙っている下の項目がずれて押し間違える（/code-review）。間に合わなければ覚えるだけで、次の右クリックから出る
   */
  const [menuOsApps, setMenuOsApps] = useState<{ id: number; apps: OsApp[] } | null>(null);
  useEffect(() => {
    if (!menu || menu.apps) return;
    const item = menu.item;
    const opened = Date.now();
    let live = true;
    void osAppsOf(item).then((apps) => {
      if (live && Date.now() - opened < 250) setMenuOsApps({ id: item.id, apps });
    });
    return () => {
      live = false;
    };
  }, [menu, osAppsOf]);
  // ビューアの写真が替わったら、その形式の候補を先に訊いておく（Ctrl+1〜3 をすぐ効かせる）
  useEffect(() => {
    if (viewerItem) void osAppsOf(viewerItem);
  }, [viewerItem, osAppsOf]);
  /** Ctrl+1〜3（mac は ⌘1〜3）の表示と、読み上げに渡す名前 */
  const quickHint = (n: number) => (isMac ? `⌘${n}` : `${t.keyCtrl}+${n}`);
  const quickKeys = (n: number) => (isMac ? `Meta+${n}` : `Control+${n}`);
  /** Ctrl+1〜3 で起動を待っている間（二度押しで 2 本起こさない） */
  const quickBusy = useRef(false);
  // 右クリックのメニューかビューアが出ているとき、Ctrl+1〜3 でその写真を上から n 番目のアプリで開く
  useWindowEvent("keydown", (menu !== null && !menu.apps) || viewer !== null, (e) => {
    // 押しっぱなしの繰り返しでは開かない（1 回の押下で外部アプリを何本も起こさない。codex）
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat) return;
    const n = modDigitOf(e);
    if (n === null || n < 1 || n > 3 || curtainUp) return;
    // 字を打てる口だけを「打っている」と数える（ビューアのキーと同じ規則）
    const target = e.target as HTMLElement | null;
    const typing =
      (target?.tagName === "INPUT" && !NON_TEXT_INPUT_TYPES.has((target as HTMLInputElement).type)) ||
      target?.tagName === "TEXTAREA" ||
      target?.isContentEditable === true;
    if (typing) return;
    const item = menu && !menu.apps ? menu.item : viewerItem;
    if (!item) return;
    e.preventDefault();
    if (quickBusy.current) return;
    const launch = (apps: readonly OsApp[]) => {
      const slot = quickApps(item, apps)[n - 1];
      // 割り当ての無い番号は何もしない（メニューも閉じない。押したのに消えて何も起きない、にしない）
      if (!slot) return;
      setMenu(null);
      slot.run();
    };
    const now = cachedOsApps(item);
    if (now) {
      launch(now);
      return;
    }
    // 答えを待つ間に、別の写真へ移った・幕が上がったら開かない（「他のアプリで開く…」と同じ印）
    const req = ++openWithReq.current;
    quickBusy.current = true;
    void osAppsOf(item)
      .then((apps) => {
        if (req === openWithReq.current) launch(apps);
      })
      .finally(() => {
        quickBusy.current = false;
      });
  });

  /** 候補のメニューの項目（名簿の順・OS の推奨 → 区切り → 雑音 → 区切り → 別のアプリを選ぶ…） */
  const appMenuItems = useCallback(
    (item: MediaItem, apps: readonly OsApp[]): MenuItem[] => {
      const { top, rest } = rankOsApps(apps, item.is_video, item.is_raw);
      const all = [...top, ...rest];
      const keys = all.map((a) => a.key);
      const toItem = (a: OsApp, i: number, separator: boolean): MenuItem => ({
        // 並びの番号ではなく鍵で名付ける（台や OS の順で別のアプリを指さないように。openWithId と同じ理由）
        id: `os-${openWithId(a.key, i, keys)}`,
        label: a.name,
        separator,
        run: () => openWithOs(item.id, a.id, a.via).catch((e) => fail(errText(e))),
      });
      return [
        ...top.map((a, i) => toItem(a, i, false)),
        ...rest.map((a, i) => toItem(a, top.length + i, i === 0 && top.length > 0)),
        { id: "open-with-pick", label: t.pickAnotherApp, separator: true, run: () => void pickOtherApp(item) },
      ];
    },
    [pickOtherApp],
  );

  /** 送り出し（Google フォト用のフォルダ）を入れているか。切っているときは入口を出さない（設計 ② §1） */
  const googleOn = config?.google_mirror?.enabled ?? false;
  /**
   * 送り出しの画面の案内（pictkura-dev #40、利用者 2026-10-15）:「送り出し画面には、送り出しフォルダを開くがほしい」
   * 「写真サービスへ送り出しフォルダを選ぶようメッセージを出しておく」。入れていて、送り出しを見ているときだけ場所を聞く。
   *
   * **場所の決め方に効く設定が変わったときだけ聞く**（設定の `googleKey` と同じ材料）。画面を切り替えるたびに聞くと、
   * 眠った外付けを毎回起こす（#205 のゲート2）。変わったら**先に古い答えを消す**——聞き直している数秒のあいだ、
   * 前のドライブのパスを写せてしまう（同）。前のドライブのフォルダも並べる——どれも写真サービスへの登録が要る
   * （設定の一覧と同じ。2026-10-06 利用者決定）
   */
  const outgoingKey = JSON.stringify([config?.routing.destination, config?.library.roots, config?.google_mirror]);
  const [outgoingLoc, setOutgoingLoc] = useState<{ key: string; path: string | null; error: string | null } | null>(null);
  const [outgoingDirs, setOutgoingDirs] = useState<string[]>([]);
  /** いちばん最近に聞いた材料。答えの側を依存に入れると、場所が先に届いた時点で一覧の問い合わせが取り消される（PR の codex） */
  const outgoingAskedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!googleOn || filter !== "outgoing") return;
    if (outgoingAskedKey.current === outgoingKey) return;
    outgoingAskedKey.current = outgoingKey;
    let cancelled = false;
    setOutgoingLoc(null);
    setOutgoingDirs([]);
    googleLocation()
      .then((l) => !cancelled && setOutgoingLoc({ key: outgoingKey, path: l.path ?? null, error: l.error ?? null }))
      .catch((e) => !cancelled && setOutgoingLoc({ key: outgoingKey, path: null, error: errText(e) }));
    googleFolders()
      .then((d) => !cancelled && setOutgoingDirs(d))
      .catch(() => {});
    return () => {
      cancelled = true;
      // 答えが届く前に取り消されたら、次に来たときに聞き直す
      if (outgoingAskedKey.current === outgoingKey) outgoingAskedKey.current = null;
    };
  }, [googleOn, filter, outgoingKey]);

  /**
   * 選んだものを送り出しへ置く（設計 ②。`dev/plan.google-photos-from-library.md`）。
   *
   * 先に見積もりを取り、**100枚を超える・すべて選択／範囲選択・新しいフォルダを作る**ときは確かめる
   * （2026-10-06 利用者決定）。置けるものが無ければ、置かない理由だけを言って終える。
   * `fromSelection` なら終わったあと選択を解く（ほかの一括操作と同じ）
   */
  const sendToGoogle = useCallback(
    async (chosen: ChosenForGoogle, photos: number, wide: boolean, fromSelection: boolean) => {
      if (sendingRef.current || (chosen.kind === "ids" && chosen.ids.length === 0)) return;
      // **全体の `busy` は触らない**——右クリックからも呼ばれ、再スキャン等の最中に下ろすと、
      // 走っている操作のボタンが押せるようになる（ゲート2）。二度押しは `sendingRef` で止める
      sendingRef.current = true;
      // 送り始めたときの選択（終わったときに同じなら解く。途中で選び直した分は残す。ゲート1）
      const selectionAtStart = selectedRef.current;
      try {
        const s = await googleChosenSummary(chosen);
        const placeable = s.photos + s.videos + s.raw_only;
        // 置き先が決まらないだけ（ドライブ丸ごとのルート等）なら、送る側まで進めて理由を出す（ゲート1）
        if (placeable === 0 && s.unplaceable === 0) {
          fail(
            [t.googleSendNothing, s.left_out > 0 ? t.googleSendLeftOut(s.left_out) : ""]
              .filter(Boolean)
              .join(" "),
          );
          return;
        }
        // 枚数は見積もりの実数でも見る——連写の束は1タイルで何百コマにもなる（ゲート2）
        const ask =
          placeable > 0 &&
          (wide ||
            Math.max(photos, placeable) > SEND_WITHOUT_ASKING ||
            s.new_folders.length > 0);
        if (ask) {
          const lines = [
            t.googleSendSummary(
              s.photos,
              s.videos,
              s.raw_only,
              // 1024 で切り捨てるのはエクスプローラーだけ。macOS・Linux のファイルの一覧は 1000 で丸める（ゲート2）
              s.bytes > 0 ? formatSize(s.bytes, sizeBaseFor(platform), formatLocale) : "",
            ),
          ];
          if (s.left_out > 0) lines.push(t.googleSendLeftOut(s.left_out));
          if (s.folders.length > 1) lines.push(t.googleSendFolders(isolateEach(s.folders).join(t.listSeparator)));
          // 新しいフォルダは、Google フォトの説明より**先に**言う（登録しないと上がらない。win の実機）
          for (const f of s.new_folders) lines.push(t.googleSendNewFolder(f));
          lines.push(s.new_folders.length > 0 ? t.googleSendGoogleNoteNew : t.googleSendGoogleNote);
          // 取り返しのつく操作なので警告のアイコンは付けない（win の実機）
          if (!(await confirmAction(lines.join("\n\n"), t.googleSendConfirmOk, "info"))) return;
        }
        const r = await googleSendChosen(chosen);
        if (!r) return;
        const total = r.placed + r.already;
        if (total > 0) setStatus(t.googleSent(total, r.already));
        // 左の「送り出し」の件数と、送り出しを表示中なら並びも追わせる
        // 置き済みでも取り直す——外せずに残った行へ送り直すと「置き済み」と数えられ、印が下りて一覧に戻る
        if (total > 0) refreshSummary().catch(() => {});
        // 置けなかったこと・置かなかったことは失敗の一本道へ（状態の1行は 32ch で切れる）。
        // 置かないもの（`left_out`）は、確認で見せた回には繰り返さない
        const notes: string[] = [];
        if (r.error) notes.push(t.importGoogleError(errText(r.error)));
        else if (r.failed > 0) notes.push(t.importGoogleFailed(r.failed));
        if (r.cloud_only > 0) notes.push(t.googleSentCloudOnly(r.cloud_only));
        if (!ask && r.left_out > 0) notes.push(t.googleSentLeftOut(r.left_out));
        // 確認で「作ります」と言わなかったフォルダを作っていたら知らせる（親から作った・確認のあとに消された等。ゲート2）
        for (const f of r.new_folders) {
          if (!ask || !s.new_folders.includes(f)) notes.push(t.googleFolderCreated(f));
        }
        if (notes.length > 0) fail(notes.join(" "));
        // 何も置けなかったときは選択を残す——送り直すのに選び直させない（ゲート2）
        if (fromSelection && total > 0 && selectedRef.current === selectionAtStart) {
          clearSelection();
        }
      } catch (e) {
        fail(errText(e));
      } finally {
        sendingRef.current = false;
      }
    },
    [confirmAction, fail, clearSelection, platform, refreshSummary],
  );

  /**
   * 選んだものを送り出しから外す（設計書 §3c。2026-10-06 利用者決定: 確認は出さず、外したあとに知らせる）。
   * Google フォトからは消えない。入口は送り出しを表示中の選択バーと右クリックだけ
   */
  const removeFromGoogle = useCallback(
    async (ids: readonly number[], fromSelection: boolean) => {
      if (ids.length === 0 || sendingRef.current) return;
      sendingRef.current = true;
      // 外す間に選び直した選択は消さない（送るときと同じ。PR の codex）
      const selectionAtStart = selectedRef.current;
      try {
        const r = await googleRemoveChosen([...ids]);
        // 1件も外せなかった回は、前の操作の文（「置きました」等）を残さない（win の実機 W37）
        setStatus(r.removed > 0 ? t.googleRemoved(r.removed) : "");
        if (r.failed > 0) fail(t.googleRemoveFailed(r.failed));
        // 外せなかったものも一覧からは消える（外すと決まった印が付く）ので、選択は残さない
        if (fromSelection && selectedRef.current === selectionAtStart) clearSelection();
      } catch (e) {
        fail(errText(e));
      } finally {
        sendingRef.current = false;
        // 途中で転んでも取り直す——印は付いているかもしれず、そのときは一覧の対象から外れている
        refreshSummary().catch(() => {});
      }
    },
    [fail, clearSelection, refreshSummary],
  );

  // 送り出しを切った・カレンダーを離れたら、月のメニューを畳む（古い項目を押させない。ゲート2）
  useEffect(() => {
    if (!googleOn || view !== "calendar") setCalMenu(null);
  }, [googleOn, view]);

  /**
   * カレンダーの月・年を送り出しへ置く。**いまの検索・絞り込みで見えているもの**だけ（カレンダーの数と
   * 同じ）。中身が見えにくい選び方なので、いつも確かめる（`wide`）
   */
  const sendDaysToGoogle = useCallback(
    async (from: number, to: number) => {
      // 範囲のまま渡す（年まるごとの ID を画面へ持ってこない）。空なら見積もりが「置けるものがありません」と言う
      await sendToGoogle(
        { kind: "days", query: queryRef.current, filter: filterRef.current, from, to },
        0,
        true,
        false,
      );
    },
    [sendToGoogle],
  );

  // ⚑ を付けたコマのうち、重ね（連写）に入っているものを渡す。足すかどうかは Rust が決める
  // （同じ束のほかのコマが送り出しに置いてあるときだけ）。黙って足し、置けたときだけ状態の1行で知らせる
  addPickedToGoogleRef.current = (ids) => {
    if (!googleOn) return;
    const picked = new Set(ids);
    const frames = ids
      .map((id) => ({
        id,
        siblings: (stackIndexRef.current.get(id) ?? []).filter((x) => x !== id),
      }))
      // 重ねのコマが**全部いっぺんに** ⚑ になったもの（選択バーで連写のタイルごと ⚑ にした）は足さない
      // ——足すと連写が全部並び、取り込みのときに1枚にした意味が無くなる（ゲート2）。足すのは、選んで
      // 1コマずつ ⚑ を付けたときだけ
      .filter((f) => f.siblings.length > 0 && !f.siblings.every((x) => picked.has(x)));
    if (frames.length === 0) return;
    googleAddPickedFrames(frames)
      .then((r) => {
        if (r && r.placed > 0) setStatus(t.googleSent(r.placed, 0));
        // 置き済みでも取り直す——外せずに印が残ったコマは、置けたと確かめた時点で一覧に戻る
        if (r && r.placed + r.already > 0) refreshSummary().catch(() => {});
        if (r) {
          const notes: string[] = [];
          if (r.error) notes.push(t.importGoogleError(errText(r.error)));
          else if (r.failed > 0) notes.push(t.importGoogleFailed(r.failed));
          // クラウドにしか無いコマは黙らない（⚑ を付け直さない限り、あとで置き直さない。PR の codex）
          if (r.cloud_only > 0) notes.push(t.googleSentCloudOnly(r.cloud_only));
          for (const f of r.new_folders) notes.push(t.googleFolderCreated(f));
          if (notes.length > 0) fail(notes.join(" "));
        }
      })
      .catch((e) => fail(errText(e)));
  };

  /** 選択バーの「送り出しへ」。確かめずに送る上限は見えているタイルで数える（重ねのタイルは1枚） */
  const onBulkSendGoogle = useCallback(async () => {
    const ids = await visibleSelection();
    if (ids.length === 0) return;
    // この数は画面に出ず、確かめずに送る上限（`SEND_WITHOUT_ASKING`）にだけ効く。送るのは組の JPEG だけなので
    // **見えているタイル**で数える（右クリックの1枚と同じ）。表示の枚数をファイルにそろえた dev #42 の外
    const photos =
      countPhotos(ids, selectionTilesRef.current, selectionTilesRef.current) ?? ids.length;
    await sendToGoogle({ kind: "ids", ids }, photos, wideSelectRef.current, true);
  }, [visibleSelection, sendToGoogle]);

  /** 選択バーの「送り出しから外す」（送り出しを表示中だけ。§3c） */
  const onBulkRemoveGoogle = useCallback(async () => {
    await removeFromGoogle(await visibleSelection(), true);
  }, [visibleSelection, removeFromGoogle]);

  /** 写真を回す・向きを元に戻す（ADR B-2 の R3）。失敗は理由を1行で（済んだときは絵が回るので黙る） */
  const rotate = useCallback(
    (item: MediaItem, turn: "right" | "left" | "restore") => {
      if (rotatingRef.current) return;
      rotatingRef.current = true;
      rotationSeqRef.current += 1;
      rotateMedia(item.id, turn)
        .then((restorable) => setRestorableId(restorable ? item.id : null))
        .catch((e) => fail(errText(e)))
        .finally(() => {
          rotationSeqRef.current += 1;
          rotatingRef.current = false;
        });
    },
    [fail],
  );

  /** 対象1枚に対する右クリックメニューの項目 */
  const menuItemsFor = useCallback(
    (
      item: MediaItem,
      files: readonly MediaItem[] = [item],
      markFiles: readonly MediaItem[] = files,
      pos?: MenuPos,
    ): MenuItem[] => [
      { id: "open", label: t.menuOpen, run: () => openDefault(item.id).catch((e) => fail(errText(e))) },
      // 編集アプリは何本でも並ぶので、アプリの名前で分ける（並びの番号だと台や一覧の順で別のアプリを指す。
      // ゲート2）。名前が英数字にならない・重なるときだけ番号を添える
      // 覚えたアプリ → OS の候補の上位（3 つまで Ctrl+1〜3）。覚えたアプリが 4 つ以上あれば全部出す
      ...quickApps(item, menuOsApps?.id === item.id ? menuOsApps.apps : []).map((q, i) => ({
        id: q.key,
        label: t.menuOpenWith(q.label),
        hint: i < 3 ? quickHint(i + 1) : undefined,
        keys: i < 3 ? quickKeys(i + 1) : undefined,
        run: q.run,
      })),
      { id: "open-with-other", label: t.menuOpenWithOther, run: () => void onOpenWithOther(item, pos) },
      {
        id: "reveal", label: t.menuReveal,
        separator: true,
        run: () => revealInFolder(item.id).catch((e) => fail(errText(e))),
      },
      // エクスプローラーと同じメニュー（ADR B-4。Windows だけ）。対象は削除と同じ重ねのファイルぜんぶ、
      // 出す場所は右クリックした点（この行を押した点ではない）
      ...(platform === "windows" && pos
        ? [
            {
              id: "more-options", label: t.menuMoreOptions,
              run: () =>
                // 押した写真を先頭に——フォルダをまたぐ束は、それと同じフォルダのものだけになる
                openShellMenu(
                  [item.id, ...files.filter((f) => f.id !== item.id).map((f) => f.id)],
                  pos.x,
                  pos.y,
                ).catch((e) => fail(errText(e))),
            },
          ]
        : []),
      // 画像そのものをクリップボードへ（ADR の B-1。ビューアの「抽出」と同じ道——向きを直した絵、RAW・HEIC も
      // 貼れる）。対象は表紙の1枚。出す条件もビューアと同じ（`canCopyToClipboard`）。クラウドにだけ在るファイルは
      // 実体を落としてから載せる——押したのは利用者で、ビューアで開くのと同じ扱い
      ...(canCopyToClipboard(item, fullFailedId)
        ? [{ id: "copy-image", label: t.menuCopyImage, separator: true, run: () => void copyViewerImage(item) }]
        : []),
      // 回転（ADR B-2 の R3）。ファイルの EXIF の向きだけを書き換える。対象は表紙の1枚——RAW+JPEG の組では
      // JPEG（表紙は RAW でないほう）、連写では表紙のコマ。JPEG でなければ出さない。回せない理由（向きの情報が
      // 無い・カードの上・クラウドだけ等）は Rust が名指しで返す。済んだ行は `media-updated` で届く
      ...(item.is_jpeg
        ? [
            {
              id: "rotate-right", label: t.menuRotateRight,
              // コピーが出ていれば同じまとまり、出ていなければここで区切る
              separator: !canCopyToClipboard(item, fullFailedId),
              run: () => rotate(item, "right"),
            },
            { id: "rotate-left", label: t.menuRotateLeft, run: () => rotate(item, "left") },
          ]
        : []),
      ...(item.is_jpeg && restorableId === item.id
        ? [{ id: "rotate-restore", label: t.menuRotateRestore, run: () => rotate(item, "restore") }]
        : []),
      // 印刷（ADR B-3）。対象は表紙の1枚、出す条件はコピーと同じ（絵に起こせるもの）。載せ方を選ぶ画面を先に出す
      ...(canCopyToClipboard(item, fullFailedId)
        ? [{ id: "print", label: t.menuPrint, run: () => setPrintFor(item) }]
        : []),
      // ★・⚑ は `markFiles`、削除は**重ねのファイルぜんぶ**に効く（dev #32）。RAW+JPEG は組の
      // 両方（2026-09-08 の利用者の選択）、**連写は表紙のコマだけ**（2026-09-25 の利用者の選択）。
      // どれか1つに付いていれば「付いている」と見せる（タイルの ★/⚑ と同じ規則）
      // 重ねのタイルは**まとめて1回で**書く（1ファイルずつ投げると、絞り込み中は取り直しが
      // 並んで競り、片方だけ失敗すると組の印が割れる——#156 のゲート2）。1枚は今までどおり
      ...(["favorite", "picked"] as const).map((kind) => {
        const marked = markFiles.some((f) => f[kind]);
        return {
          // ★・⚑ は印のまとまり（コピーとは分ける。#207 のゲート2）
          separator: kind === "favorite",
          label:
            kind === "favorite"
              ? marked
                ? t.menuFavoriteOff
                : t.menuFavoriteOn
              : marked
                ? t.bulkPickOff
                : t.bulkPickOn,
          // ビューアの道具と同じ名前（viewer-favorite・viewer-pick）。入り切りは aria-checked で言う
          id: kind === "picked" ? "pick" : "favorite",
          checked: marked,
          run: () => markStack(markFiles, kind, !marked),
        };
      }),
      // 送り出しを表示中は「外す」（§3c）。並んでいるのは置いてあるものだけなので、重ねのファイル
      // ぜんぶを渡してよい——記録の無いもの（組の RAW）は何もされない
      ...(filter === "outgoing"
        ? [
            {
              id: "outgoing-remove", label: t.bulkRemoveGoogle,
              separator: true,
              run: () => void removeFromGoogle(files.map((f) => f.id), false),
            },
          ]
        : // 送り出し（設計 ②）。タイルの重ねぜんぶを渡す——組は JPEG だけ置かれる（中核の規則）
          googleOn
        ? [
            {
              id: "outgoing-send", label: t.bulkSendGoogle,
              separator: true,
              run: () => {
                // ★・⚑ と同じ `markFiles` を送る: 連写は表紙のコマだけ、RAW+JPEG は組の両方（JPEG だけ
                // 置かれる）。1タイル＝1枚の約束（2026-09-25 の利用者の選択）に揃える（ゲート2）
                void sendToGoogle(
                  { kind: "ids", ids: markFiles.map((f) => f.id) },
                  1,
                  false,
                  false,
                );
              },
            },
          ]
        : []),
      // 情報は**重ねのファイルぜんぶ**（RAW と JPEG の大きさが両方見える。ADR の A）
      {
        id: "info", label: t.menuInfo,
        separator: true,
        run: () => setInfoFor(files.map((f) => f.id)),
      },
      {
        id: "delete", label: t.menuDelete,
        danger: true,
        separator: true,
        run: () => onDelete(files),
      },
    ],
    [
      editors,
      editorNames,
      quickApps,
      menuOsApps,
      onOpenWithOther,
      onDelete,
      markStack,
      fullFailedId,
      copyViewerImage,
      rotate,
      restorableId,
      googleOn,
      sendToGoogle,
      filter,
      removeFromGoogle,
      platform,
    ],
  );

  const openDay = useCallback((dayKey: number) => {
    setView("grid");
    setPendingScrollDay(dayKey);
  }, []);

  /** パレットから検索を実行する（検索ボックスへ流し込んで通常の検索経路に乗せる） */
  const runSearch = useCallback((q: string) => {
    setView("grid");
    setQueryInput(q);
  }, []);

  /** コマンドパレットのアプリ操作 */
  const paletteActions = useMemo<PaletteItem[]>(
    () => [
      {
        group: t.paletteGroupActions,
        icon: "usb",
        label: t.importFromUsb,
        alias: en.importFromUsb,
        run: () => openWizard(),
      },
      {
        group: t.paletteGroupActions,
        icon: "refresh",
        label: t.rescan,
        alias: en.rescan,
        run: () => onSync(),
      },
      {
        group: t.paletteGroupActions,
        icon: "star",
        iconFilled: true,
        label: t.actionShowFavorites,
        alias: en.actionShowFavorites,
        run: () => setFilter("fav"),
      },
      {
        group: t.paletteGroupActions,
        icon: "flag",
        iconFilled: true,
        label: t.actionShowPicked,
        alias: en.actionShowPicked,
        run: () => setFilter("picked"),
      },
      {
        group: t.paletteGroupActions,
        icon: "keyboard",
        label: t.actionShortcuts,
        alias: en.actionShortcuts,
        run: () => setShortcutsOpen(true),
      },
      {
        group: t.paletteGroupActions,
        icon: "image",
        label: t.actionShowAll,
        alias: en.actionShowAll,
        run: () => {
          // 種類（画像・RAW・動画）も戻す——棚と検索語だけ外すと、種類の絞り込みが残る
          setFilter("all");
          setKind("all");
          setQueryInput("");
        },
      },
      {
        group: t.paletteGroupActions,
        icon: "calendar",
        label: t.actionCalendar,
        alias: en.actionCalendar,
        run: () => setView("calendar"),
      },
      {
        group: t.paletteGroupActions,
        icon: "grid",
        label: t.actionThumbnails,
        alias: en.actionThumbnails,
        run: () => setView("grid"),
      },
    ],
    [openWizard, onSync],
  );

  // 選択スコープで開いているあいだは、端も分母も**その列**で決まる（0.2 ②）
  const hasPrev =
    scopeIdx !== undefined
      ? scopeIdx > 0
      : viewerInfo !== null &&
        !(viewerInfo.dayIdx === 0 && viewerInfo.itemIdx === 0);
  const hasNext =
    scopeIdx !== undefined
      ? scopeIdx < (viewerScope?.length ?? 0) - 1
      : viewerInfo !== null &&
        !(
          viewerInfo.dayIdx === summary.length - 1 &&
          viewerInfo.itemIdx === viewerInfo.dayLength - 1
        );
  const viewerFileIdx = (() => {
    if (!viewerInfo || pairView === null || pairView === "both" || viewerInfo.dayIdx < 0) {
      return viewerInfo?.itemIdx ?? 0;
    }
    const files = dayItems.get(summary[viewerInfo.dayIdx].day_key);
    if (!files) return viewerInfo.itemIdx;
    // **組の席**（組の最初のファイルの番号）で数える。列は組を最初の席に置くので、送るほど必ず増える
    // ——見せている側のファイル自身の番号だと、後ろに居た RAW で数が戻る（#168 の codex）
    const seat = (pairOf.get(viewerInfo.item.id) ?? [viewerInfo.item])
      .map((f) => files.indexOf(f))
      .filter((i) => i >= 0);
    return seat.length > 0 ? Math.min(...seat) : viewerInfo.itemIdx;
  })();
  const viewerPos =
    scopeIdx !== undefined
      ? scopeIdx + 1
      : viewerInfo !== null
        ? // 分母の `totalShown` は**ファイルの数**。組の片方だけを歩いているときは、歩く列の位置で
          // 数えると分母と食い違うので**ファイルの通し番号**で数える（隠れた側のぶん飛ぶ）。
          // 両方を歩くとき（と、組を重ねていないとき）は列＝全ファイルなので列の位置——
          // RAW→JPEG へ並べ替えた列でファイルの番号を使うと、進んだのに数が戻る（#168 のゲート2）
          prefixCounts[viewerInfo.dayIdx] + viewerFileIdx + 1
        : 0;
  /** カウンターの分母。スコープで開いていれば選んだ枚数 */
  const viewerTotal =
    scopeIdx !== undefined ? (viewerScope?.length ?? 0) : totalShown;

  return (
    <div className="app">
      {selecting && (
        <div className="select-bar" data-tauri-drag-region={macOverlay ? "deep" : undefined} onDoubleClick={onTitleBarDoubleClick} {...inertProps}>
          <button
            className="select-bar-close"
            title={t.clearSelection} id="pk-select-clear" data-testid="select-clear"
            onClick={clearSelection}
          >
            <span aria-hidden="true">✕</span>
          </button>
          <span className="select-bar-count">
            {/* ファイルの数（dev #42、2026-10-17 利用者決定。確認・結果と同じ数） */}
            {t.selectedCount(selected.size)}
          </span>
          <button
            disabled={busy}
            onClick={() => selectAll().catch((e) => fail(errText(e)))}
          >
            {t.selectAll}
          </button>
          <button
            disabled={busy}
            onClick={() =>
              openSelectionInViewer().catch((e) => fail(errText(e)))
            }
          >
            {t.bulkViewer}
          </button>
          {/* 操作の塊。入らないときは塊ごと次の行へ回り、右に寄る（1 行目の途中に空きが残って、2 行目だけ左に寄る
              不揃いを作らない。win2 の画面） */}
          <div className="select-actions">
            <button
              disabled={busy}
              onClick={() =>
                onBulkMark("picked", true).catch((e) => fail(errText(e)))
              }
            >
              <span aria-hidden="true">⚑ </span>{t.bulkPickOn}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                onBulkMark("picked", false).catch((e) => fail(errText(e)))
              }
            >
              {t.bulkPickOff}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                onBulkMark("favorite", true).catch((e) => fail(errText(e)))
              }
            >
              <span aria-hidden="true">★ </span>{t.bulkFavoriteOn}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                onBulkMark("favorite", false).catch((e) => fail(errText(e)))
              }
            >
              {t.bulkFavoriteOff}
            </button>
            <button
              disabled={busy}
              onClick={() => onBulkExport(false).catch((e) => fail(errText(e)))}
            >
              {t.bulkCopy}
            </button>
            <button
              disabled={busy}
              onClick={() => onBulkExport(true).catch((e) => fail(errText(e)))}
            >
              {t.bulkMove}
            </button>
            <button
              disabled={busy}
              onClick={() => onBulkPrint().catch((e) => fail(errText(e)))}
            >
              {t.menuPrint}
            </button>
            {filter === "outgoing" ? (
              <button
                disabled={busy}
                onClick={() => onBulkRemoveGoogle().catch((e) => fail(errText(e)))}
              >
                {t.bulkRemoveGoogle}
              </button>
            ) : (
              googleOn && (
                <button
                  disabled={busy}
                  onClick={() => onBulkSendGoogle().catch((e) => fail(errText(e)))}
                >
                  {t.bulkSendGoogle}
                </button>
              )
            )}
            <button
              className="danger"
              disabled={busy}
              onClick={() => onBulkDelete().catch((e) => fail(errText(e)))}
            >
              <Icon name="trash" className="btn-icon" />{t.bulkDelete}
            </button>
          </div>
        </div>
      )}
      {/* 選択バーの下に1行（バーの中は操作のボタンで埋まっていて、名前が読めるだけの幅が残らない）。
          1タイルなら名前・撮影日時・大きさ、複数なら合計（ADR の A）。大きさは OS のファイル管理と同じ数え方 */}
      {/* 答えを待つ間も行は出しておく（届いた時に一覧が1行ぶん下へずれないように） */}
      {selecting && (
        <div className="select-info" {...inertProps}>
          {"\u00a0"}
          {/* 1タイルは代表のファイル自身の大きさ。重ね（組・連写）でファイルが2つ以上なら、全体を「合計」と添える
              ——代表の名前の隣に組ぜんぶの大きさだけを置くと、その1ファイルの大きさに読める（PR のゲート2） */}
          {singleInfo !== undefined && typeof singleInfo !== "string" && (
            // 右から左の画面では1つずつ閉じる——閉じないと、ラテン文字の名前の後ろで日時と大きさまで左から右の
            // 1つの塊になり、右から読むと逆順になる（`selectionTotal` と同じ理由。#284 のゲート2）
            isolateEach([
              splitPath(singleInfo.path).name,
              ...(singleInfo.taken_at_ms !== null ? [formatDateTime(singleInfo.taken_at_ms)] : []),
              formatSize(singleInfo.size, sizeBaseFor(platform), formatLocale),
            ]).join(" · ")
          )}
          {typeof selectionSize === "string" && <span className="file-info-error">{selectionSize}</span>}
          {selectionSize !== null &&
            typeof selectionSize !== "string" &&
            (singleSelected === null || selectionSize.count > 1) &&
            `${singleSelected !== null ? " · " : ""}${t.selectionTotal(
              formatSize(selectionSize.total, sizeBaseFor(platform), formatLocale),
            )}`}
        </div>
      )}
      {/* data-tauri-drag-region="deep": 帯をつかむと窓が動く（ボタン・入力欄は除く。mac だけ——窓の題の帯が無いので、
          ここが代わり。Windows は OS の題の帯があるので付けない）。ダブルクリックはシステム設定に従う（onTitleBarDoubleClick） */}
      <header className="topbar" data-tauri-drag-region={macOverlay ? "deep" : undefined} onDoubleClick={onTitleBarDoubleClick} {...inertProps}>
        <span className="logo">{t.appName}</span>
        <div className="view-switch">
          <button
            className={view === "grid" ? "active" : ""}
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            {t.viewThumbnails}
          </button>
          <button
            className={view === "calendar" ? "active" : ""}
            aria-pressed={view === "calendar"}
            onClick={() => setView("calendar")}
          >
            {t.viewCalendar}
          </button>
        </div>
        <div className="search-box">
          <span className="search-icon"><Icon name="search" size={15} /></span>
          <input
            type="search"
            placeholder={t.searchPlaceholder}
            id="pk-search" data-testid="search"
            ref={searchInputRef}
            value={queryInput}
            role="combobox"
            aria-expanded={searchSuggestions.length > 0}
            aria-controls="pk-search-suggest"
            aria-autocomplete="list"
            aria-activedescendant={suggestActive >= 0 ? `pk-search-suggest-${suggestActive}` : undefined}
            onChange={(e) => {
              setQueryInput(e.target.value);
              setSearchCaret(e.target.selectionStart ?? e.target.value.length);
              setSuggestActive(-1);
              setSuggestOpen(true);
            }}
            onSelect={(e) => setSearchCaret((e.target as HTMLInputElement).selectionStart ?? 0)}
            onBlur={() => setSuggestOpen(false)}
            onKeyDown={(e) => {
              // 日本語入力の変換中は、↑↓・Enter・Esc は変換の操作。候補で横取りしない
              // macOS の WebView は確定の Enter の前に変換を終えるので `isComposing` だけでは足りない（Palette.tsx と同じ）
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              const list = searchSuggestions;
              if (list.length > 0) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  // 選んでいない（-1）→ 先頭 → … → 末尾 → 選んでいない、を巡る
                  setSuggestActive((i) => {
                    const next = i + step;
                    if (next >= list.length) return -1;
                    if (next < -1) return list.length - 1;
                    return next;
                  });
                  return;
                }
                // Tab と Enter は、↑↓ で行を選んでいるときだけ差し込む。選んでいなければ今までどおり（Tab は欄を出る、
                // Enter は検索）——1〜2文字打って Tab で出ようとした人の語を、キーへ置き換えてしまった（PR #353 の /code-review）
                if (e.key === "Tab" && !e.shiftKey && suggestActive >= 0) {
                  e.preventDefault();
                  pickSuggestion(list[suggestActive]);
                  return;
                }
                if (e.key === "Enter" && suggestActive >= 0) {
                  e.preventDefault();
                  pickSuggestion(list[suggestActive]);
                  return;
                }
                // Esc は候補だけを閉じる（手前の幕が取る）。もう一度押せば今までどおり欄を空にする
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setSuggestOpen(false);
                  setSuggestActive(-1);
                  return;
                }
              }
              if (e.key === "Escape") {
                setQueryInput("");
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
          {searchSuggestions.length > 0 && (
            <ul className="search-suggest" id="pk-search-suggest" data-testid="search-suggest" role="listbox">
              {searchSuggestions.map((s, i) => (
                <li
                  key={s.insert}
                  id={`pk-search-suggest-${i}`}
                  role="option"
                  aria-selected={i === suggestActive}
                  className={i === suggestActive ? "active" : ""}
                  // 押しても欄から焦点を外さない（外すと閉じてしまう）
                  onMouseDown={(e) => e.preventDefault()}
                  // マウスを乗せても「選んでいる行」は動かさない（キーで選んだ行を奪わない。乗せた行は薄い面だけ＝App.css）。
                  // 押せばその行を差し込む
                  onClick={() => pickSuggestion(s)}
                >
                  {/* 名前の枠は左から右（長い名前は尻尾の側を省略する——頭のメーカー名を残す）。右から左の画面では右へ寄せて、
                      行の頭（右）に置く（App.css。デザインの統一性チェック 3 周目） */}
                  <span className="search-suggest-main" dir="ltr">
                    {s.type === "key" ? s.insert : s.type === "year" ? String(s.year) : s.type === "camera" ? s.name : s.kind}
                  </span>
                  <span className="search-suggest-hint">
                    {s.type === "key"
                      ? t.searchKeyHint[s.key]
                      : s.type === "kind"
                        ? { photo: t.kindPhoto, raw: t.kindRaw, video: t.kindVideo }[s.kind]
                        : t.photosCount(s.count)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {queryInput ? (
            <button
              className="search-clear"
              title={t.searchClear} id="pk-search-clear" data-testid="search-clear"
              onClick={() => setQueryInput("")}
            >
              <span aria-hidden="true">✕</span>
            </button>
          ) : (
            <span className="search-kbd" title={t.commandPalette}>
              {modKeyLabel}
            </span>
          )}
        </div>
        {/* 帯が狭いときは字を隠して絵だけになる（字は読み上げに残る。App.css の @container topbar） */}
        <button className="primary" onClick={() => openWizard()} disabled={busy} id="pk-import" data-testid="import" title={t.importFromUsb}>
          <Icon name="usb" className="topbar-icon" />
          <span className="topbar-label">{t.importFromUsb}</span>
        </button>
        <button onClick={onSync} disabled={busy} id="pk-rescan" data-testid="rescan" title={t.rescan}>
          <Icon name="refresh" className="topbar-icon" />
          <span className="topbar-label">{t.rescan}</span>
        </button>
        {/* 設定。**文字の ⚙ ではなく絵にする**——字は他のボタンと同じ 13px で小さく、
            OS とフォントで形も大きさも変わった（2026-09-25 利用者「歯車がちっちゃい」）。
            歯は太い点線の円で描く（外から借りた図形ではない） */}
        <button
          className="settings-btn"
          title={t.settings}
          aria-label={t.settings}
          id="pk-settings" data-testid="settings"
          onClick={() => setSettingsOpen(true)}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="8.4" strokeWidth="3.2" strokeDasharray="3.3 3.3" />
            <circle cx="12" cy="12" r="6.2" strokeWidth="2" />
            <circle cx="12" cy="12" r="2.4" strokeWidth="2" />
          </svg>
        </button>
        <label className="slider">
          <span className="slider-label">{t.size}</span>
          <input
            type="range"
            min={CELL_SIZE_MIN}
            max={CELL_SIZE_MAX}
            step={CELL_SIZE_STEP}
            value={cellSize}
            // 自前で描いたつまみの「左の濃い側」の長さ（App.css の .slider）
            style={{ "--fill": `${((cellSize - CELL_SIZE_MIN) / (CELL_SIZE_MAX - CELL_SIZE_MIN)) * 100}%` } as React.CSSProperties}
            onChange={(e) => {
              const v = Number(e.target.value);
              setCellSize(v);
              saveCellSize(v);
            }}
          />
        </label>
        {/* 少ない日を1行に並べる（`packDays.ts`）。押されている＝並べる。並べ方の好みなので、大きさのつまみの隣 */}
        <button
          type="button"
          className={"pack-days-btn" + (packDays ? " on" : "")}
          title={t.packDays}
          aria-label={t.packDays}
          aria-pressed={packDays}
          id="pk-pack-days" data-testid="pack-days"
          onClick={() => {
            const next = !packDays;
            setPackDays(next);
            savePackDays(next);
          }}
        >
          <Icon name="packDays" size={18} />
        </button>
        {/* 32ch で省略されるので、全文はホバーで読めるようにする */}
        <span className="status" title={status}>
          {status}
        </span>
        {/* 裏で走っている仕事（dev #64）。取り込みの面を開いている間は黙る */}
        <BackgroundWork
          quiet={wizardOpen}
          onOpenSettings={() => {
            setSettingsFocus("thumbnails");
            openSettingsRef.current();
          }}
          onError={fail}
        />
        <span className={"count" + (query ? " searching" : "")}>
          {query && <Icon name="search" className="btn-icon" />}
          {t.itemsCount(totalShown)}
        </span>
      </header>
      {/* **読み上げの区域は、いつも在る。**
          `aria-live` の付いた要素を**中身ごと挿す**と、読み上げはたいてい黙る
          ——あちらが約束しているのは「**登録済みの区域の中身が変わったとき**」で
          あって、生まれたての中身ではない（PRのcodex）。**外すと、この属性が
          向いている相手にだけ届かない面**になる。だから**空のまま置いて、
          中身だけ差し替える**。目には見えないが、読み上げには届く。 */}
      <div className="sr-only" aria-live="assertive">
        {live}
      </div>
      {/* **失敗はいちばん上に出す**（`z-index: 500`）。開いている物の下に隠れない */}
      {failure !== null && (
        /* **`button` にする。** `div` に `onClick` を付けただけだと、
           **キーボードだけの人が消せない**（焦点も当たらない・ゲート2）。
           `button` なら Enter も Space も、焦点の輪も、標準で付く。

           **`role="alert"` も `aria-live` も、ここには付けない**——前者は
           `button` の役割を**上書きして**「ボタン」と言われなくなり、後者は
           **上の区域と二重に読ませる**。読み上げは上の区域の仕事で、
           ここは**押して消せること**だけを引き受ける。 */
        <button
          type="button"
          className="failure-toast"
          // **回ごとに組み直す。** 同じ文が続いたときに、`speed-toast-in` の
          // 動きがもう一度走る——**見ている人にも「また起きた」が伝わる**
          key={failure.seq}
          onClick={dismissFailure}
        >
          {failure.text}
        </button>
      )}
      {/* 画面下の知らせは**1つの箱に積む**（2026-09-27、win の実機）。前は1つずつ `bottom` の高さを
          決め打ちしていたので、文が折り返して背が伸びると上の段にかぶり、しかも幅が画面の半分までしか
          取れず細い列に押し込まれた（見つからないフォルダと HEIC の知らせが同じ場所に重なった）。
          上から: 索引の進み具合 → 見つからないフォルダ → 新しい版 → HEIC/HEIF。**出たり消えたりする索引の
          帯をいちばん上に置く**——下に置くと、出入りのたびにボタンを持つ知らせが1段ずれて、押そうとした手が
          別の知らせのボタンに当たる（ゲート2） */}
      {/* 幕の間は知らせも後ろ（ビューアの下に隠れたボタンへ Tab で出ないように。ゲート2） */}
      <div className="notice-stack" {...inertProps}>
        {/* 見つからないライブラリのフォルダ（dev #23）。**外すボタンはフォルダが1つのときだけ**
            ——複数なら、どれを外すかはサイドバーの ✕ で選んでもらう */}
        {/* 空の一覧の画面が同じ理由を言っているあいだは出さない（二重に言わない） */}
        {missingShown.length > 0 &&
          missingKey !== missingNoticeLaterFor &&
          !canSayEmpty && (
          <div
            className="speed-toast index warn decoder-notice root-missing-notice"
            role="status"
          >
            <span>
              {missingShown.length === 1
                ? t.rootMissingNotice(
                    rootName(missingShown[0].root),
                    missingShown[0].count,
                  )
                : t.rootsMissingNotice(
                    nameList(missingShown.map((m) => rootName(m.root))),
                    missingTotalCount,
                  )}
            </span>
            {missingShown.length === 1 && (
              <button
                title={t.rootRemoveKeepsFiles}
                disabled={busy}
                onClick={() => onRemoveRoot(missingShown[0].root)}
              >
                {t.rootRemoveFromLibrary}
              </button>
            )}
            {/* 文言は新しい版の知らせと共用（「あとで」） */}
            <button onClick={() => setMissingNoticeLaterFor(missingKey)}>
              {t.updateLater}
            </button>
          </div>
        )}
        {/* 新しい版の知らせ（0.2）。**押さなければ何も起きない**——
            落として入れ替えるのはブラウザとインストーラの仕事で、ここは
            「出ていますよ」と言うだけ */}
        {updateFound && (
          <div className="speed-toast index decoder-notice update-notice">
            <span>{t.updateFound(updateFound.latest ?? "")}</span>
            <button onClick={() => openDownloadPage().catch((e) => fail(errText(e)))}>
              {t.updateOpenPage}
            </button>
            <button onClick={() => setUpdateFound(null)}>{t.updateLater}</button>
          </div>
        )}
        {heifMissing != null && (
          <div className="speed-toast index warn decoder-notice">
            <span>
              {/* **件数は生のまま渡す**（2026-09-02）。桁区切りは辞書の中の `num()` が
                  付ける。整形済みの文字列を渡していたときは、辞書から件数が見えず
                  独語で `Für 1 HEIC/HEIF-Fotos` と出ていた（`plural.ts` の冒頭） */}
              {platform === "windows"
                ? t.decoderHeifNotice(heifMissing)
                : platform === "macos"
                  ? t.decoderHeifNoticeMac(heifMissing)
                  : t.decoderHeifNoticeOther(heifMissing)}
            </span>
            {/* **文言と同じ判定に揃える。** 片方が先に届いた瞬間に
                「デコーダが無いのかも」と「拡張機能を買え」が同時に出うる
                ——2つの往復に順番の保証は無い（ゲート2の指摘） */}
            {platform === "windows" && decoderHelp && (
              <>
                <button onClick={() => openDecoderHelp("heif").catch((e) => fail(errText(e)))}>
                  {t.decoderHeifHow}
                </button>
                <button onClick={() => openDecoderHelp("hevc").catch((e) => fail(errText(e)))}>
                  {t.decoderHevcHow}
                </button>
              </>
            )}
            <button
              onClick={() => {
                localStorage.setItem(DECODER_NOTICE_KEY, "off");
                setHeifMissing(null);
              }}
            >
              {t.decoderNoticeDismiss}
            </button>
          </div>
        )}
        {indexProgress &&
          (indexProgress.building ? (
            <div className="speed-toast index index-progress">
              {/* 絵と文を同じ判定から取る（片方だけ直して食い違わないように） */}
              {indexProgress.phase === "camera" ? (
                <>
                  <Icon name="camera" /> {t.cameraScanning}
                </>
              ) : (
                <>
                  <Icon name="search" /> {t.indexBuilding}
                </>
              )}
              {Math.min(
                99,
                Math.floor(
                  (indexProgress.done / (indexProgress.total || 1)) * 100,
                ),
              )}
              {t.indexProgressSuffix}
            </div>
          ) : (
            <div
              className="speed-toast index warn index-progress"
              {...pressable(() => setIndexProgress(null))}
            >
              {t.indexIncompleteWarning}
            </div>
          ))}
      </div>
      <div className="body" {...inertProps}>
        <nav className="sidebar">
          <div className="nav-section">{t.navPlaces}</div>
          <div
            className={"nav-item" + (filter === "all" ? " active" : "")}
            {...pressable(() => setFilter("all"))}
            aria-pressed={filter === "all"}
          >
            <span className="nav-icon" aria-hidden="true"><Icon name="image" /></span>
            {t.navAllPhotos}
          </div>
          <div
            className={"nav-item" + (filter === "fav" ? " active" : "")}
            {...pressable(() => setFilter("fav"))}
            aria-pressed={filter === "fav"}
          >
            <span className="nav-icon" aria-hidden="true"><Icon name="star" /></span>
            {navLabel(t.navFavorites)}
            {stats.favorites > 0 && (
              <span className="fav-count">{formatNumber(stats.favorites)}</span>
            )}
          </div>
          {/* 選別で選んだもの（⚑。0.2 ②）。★とは別の棚なので入口も分ける */}
          <div
            className={"nav-item" + (filter === "picked" ? " active" : "")}
            {...pressable(() => setFilter("picked"))}
            aria-pressed={filter === "picked"}
          >
            <span className="nav-icon" aria-hidden="true"><Icon name="flag" /></span>
            {navLabel(t.navPicked)}
            {stats.picked > 0 && (
              <span className="fav-count">{formatNumber(stats.picked)}</span>
            )}
          </div>
          {/* 送り出しに置いたもの（設計書 §3c）。使っていない人の目次は増やさない——入れているか、
              置いたものが残っているか、いま開いているときだけ出す */}
          {(googleOn || stats.outgoing > 0 || filter === "outgoing") && (
            <div
              className={"nav-item" + (filter === "outgoing" ? " active" : "")}
              {...pressable(() => setFilter("outgoing"))}
              aria-pressed={filter === "outgoing"}
            >
              <span className="nav-icon" aria-hidden="true"><Icon name="outgoing" /></span>
              {t.navOutgoing}
              {stats.outgoing > 0 && (
                <span className="fav-count">{formatNumber(stats.outgoing)}</span>
              )}
            </div>
          )}
          {/* 種類（画像 / RAW / 動画）。**★ / ⚑ とは別の軸**なので節を分ける。場所の一覧と同じ行の見た目だと
              「移る先」に見えて、重ねて効く絞り込みだと分からなかった（利用者 2026-11-15）ので、上の
              「サムネイル｜カレンダー」と同じ切り替えの一列にする。「すべて」を入れて、必ずどれか1つが選ばれて見える */}
          <div className="nav-section" id="nav-kinds-label">{t.navKinds}</div>
          {/* 役割は上の表示の切り替えと揃えて aria-pressed のボタン（radio にすると矢印キーの移動を約束して
              しまう。/code-review）。札は data-label に太字の幅を取っておき、選んで太字になっても切れない・動かない */}
          <div className="view-switch kind-switch" role="group" aria-labelledby="nav-kinds-label">
            {(["all", ...KINDS] as const).map((k) => {
              const label = k === "all" ? t.kindAll : KIND_LABEL[k]();
              return (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  className={kind === k ? "active" : ""}
                  data-label={label}
                  title={label}
                  onClick={() => setKind(k)}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {cameras.length > 0 && (
            <>
              {/* 開け閉めは**見出しの横に置いて動かさない**（2026-11-03 利用者）。一覧の末尾へ移すと
                  押すたびにボタンが数千px動き、ダブルクリックの2回目が別の行を押す・フォーカスが
                  画面の外へ出る、と穴が続いた（ゲート2を2巡）。並ばないときは字の途中で折らず、
                  ボタンだけが下の行へ丸ごと降りる（`.has-toggle` の `flex-wrap`）。
                  **2つの文言を重ねて、幅を長いほうに固定する**——幅が状態で変わると、伊・西・独では
                  閉じると横に並び開くと降りる、と押すたびに1行ぶん動いた（ゲート2・3巡目）。
                  状態は文言が言うので `aria-expanded` は付けない（読み上げで二重になる） */}
              <div className="nav-section has-toggle">
                <span>{t.navCameras}</span>
                {cameras.length > CAMERAS_COLLAPSED && (
                  <button
                    className="nav-more"
                    onClick={() => setCamerasExpanded((v) => !v)}
                  >
                    <span className="nav-more-labels">
                      <span className={camerasExpanded ? "nav-more-off" : undefined}>
                        {t.showMore(cameras.length - CAMERAS_COLLAPSED)}
                      </span>
                      <span className={camerasExpanded ? undefined : "nav-more-off"}>
                        {t.collapse}
                      </span>
                    </span>
                  </button>
                )}
              </div>
              {(camerasExpanded
                ? cameras
                : cameras.slice(0, CAMERAS_COLLAPSED)
              ).map((cam) => {
                const term = `camera:"${cam.name}"`;
                const active = queryInput.includes(term);
                return (
                  <div
                    key={cam.name}
                    className={"nav-item camera" + (active ? " active" : "")}
                    title={t.filterByCamera(cam.name)}
                    {...pressable(() => setQueryInput(active ? "" : term))}
                    aria-pressed={active}
                  >
                    <span className="camera-icon" aria-hidden="true"><Icon name="camera" /></span>
                    <span className="camera-name">{cam.name}</span>
                    <span className="fav-count">{formatNumber(cam.count)}</span>
                  </div>
                );
              })}
            </>
          )}
          <div className="nav-section">{t.navLibraryFolders}</div>
          {roots.map((r) => {
            const mark = rootMark(r, missingRootSet, temporaryRootSet);
            const view = mark === null ? null : ROOT_MARK_VIEW[mark];
            return (
              <div
                key={r}
                className={`nav-item root${view ? ` ${view.cls}` : ""}`}
                title={view ? t[view.tip](r) : r}
              >
                <span className="root-name">
                  {mark !== null && "⚠︎ "}
                  <span className="name">{rootName(r)}</span>
                </span>
                <button
                  className="root-remove"
                  title={t.removeRoot(r)}
                  disabled={busy}
                  onClick={() => onRemoveRoot(r)}
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
            );
          })}
          <div className="nav-section">{t.navDrives}</div>
          {drives.map((d) => (
            <div
              key={d.path}
              className={"nav-item drive" + (d.removable ? " removable" : "")}
              title={t.importFrom(d.path)}
              {...pressable(() => !busy && openWizard(d.dcim_path ?? d.path))}
              aria-disabled={busy || undefined}
            >
              <span className="drive-icon" aria-hidden="true"><Icon name={driveIconName(d)} /></span>
              {d.label}
              {d.dcim_path && <span className="dcim-badge">DCIM</span>}
            </div>
          ))}
          <div className="nav-section">{t.navAddFolder}</div>
          <div className="add-folder">
            {/* 左欄のほかの行と同じ形（枠の箱にしない。デザインレビュー: 参照・入力・追加の 3 つの箱が常に出ていて、
                設定画面の一部に見えた） */}
            <button
              className="browse-folder nav-item"
              onClick={onBrowseFolder}
              disabled={busy}
            >
              <span className="drive-icon" aria-hidden="true"><Icon name="folderOpen" /></span>
              {t.browse}
            </button>
            <div className="add-folder-manual">
              <input
                type="text"
                /* **置き字と同じものを `title` にも置く**。サイドバーは220px固定で、
                   OSの設定次第では古い形のスクロールバーが幅を食う。そのとき
                   置き字は削られるが、**例そのものは読めなくならない**ようにする */
                title={t.addFolderPlaceholder}
                placeholder={t.addFolderPlaceholder}
                ref={folderInputRef}
                value={folderInput}
                onChange={(e) => setFolderInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onAddFolder()}
              />
              {/* 「追加」は常に置き、足せるパスが無い間は押せない（出し入れすると左欄の高さが打つたびに変わった。
                  判定は onAddFolder と同じ整え方——引用符だけの欄で押せて何も起きない、を作らない） */}
              <button onClick={onAddFolder} disabled={busy || folderPathOf(folderInput) === ""}>
                {t.add}
              </button>
            </div>
          </div>
        </nav>
        <div className="main">
          {/* 送り出しの案内（pictkura-dev #40）。写真サービスでこのフォルダを選ぶよう言い、開く・写すを置く。
              ボタンは設定と同じ部品（`OutgoingFolderActions`） */}
          {googleOn && filter === "outgoing" && (
            <div className="outgoing-guide">
              <p>{t.outgoingGuide}</p>
              {outgoingLoc?.path && (
                <div className="outgoing-guide-folder">
                  <code>{outgoingLoc.path}</code>
                  <OutgoingFolderActions path={outgoingLoc.path} current />
                </div>
              )}
              {/* 場所を求められなかった理由（取り込み先が無い・ドライブを外した等）。名指せないのに「このフォルダ」と
                  言うだけにしない（#205 のゲート2） */}
              {outgoingLoc && !outgoingLoc.path && outgoingLoc.error && (
                <p className="outgoing-guide-error">{errText(outgoingLoc.error)}</p>
              )}
              {outgoingDirs.some((d) => d !== outgoingLoc?.path) && (
                <>
                  <p>{t.settingsGoogleFoldersNote}</p>
                  {outgoingDirs
                    .filter((d) => d !== outgoingLoc?.path)
                    .map((d) => (
                      <div key={d} className="outgoing-guide-folder">
                        <code>{d}</code>
                        <OutgoingFolderActions path={d} current={false} />
                      </div>
                    ))}
                </>
              )}
            </div>
          )}
          {/* 検索中は隠す: 思い出は検索条件を無視して取っているため、結果と
              無関係な写真が混ざるうえ、開いてもタイムライン上に居場所がなく
              ビューアがすぐ閉じてしまう */}
          {view === "grid" && !filtering && memories.length > 0 && (
            <div className="memories">
              <span className="memories-title">
                <Icon name="film" /> {t.memoriesTitle(memories[0].years_ago)}
              </span>
              <div className="memories-strip">
                {memories.map(({ years_ago, item }) => (
                  <img
                    key={item.id}
                    src={thumbSrc(item)}
                    title={`${t.memoriesTitle(years_ago)} — ${item.file_name}`}
                    alt={`${t.memoriesTitle(years_ago)} — ${item.file_name}`}
                    {...pressable(() => {
                      lastMoveDirRef.current = null; //開き直したら、向きは覚え直す（dev #75）
                      setViewer({ dayKey: item.day_key, id: item.id });
                    })}
                  />
                ))}
              </div>
            </div>
          )}
          {/* **無言で `0 件` を出さない。** 全部正しく動いたうえで空になることが
              ある——macOSの `~/Pictures` は写真.appのライブラリしか持たず、
              それは既定の除外に入っている。理由が出ないと「壊れている」と読まれる。
              **サムネイルでもカレンダーでも出す**（片方だけだと、切り替えた
              とたんに無言へ戻る。ゲート1の指摘） */}
          {showEmptyPanel && (
            <div className="empty-library">
              {/* **見出しも本文と揃える。** 「まだ写真がありません」の下に
                  「確かめている途中です」を置くと、見出しの側だけが断定して
                  いることになる（ゲート2の指摘） */}
              <h2>{emptyTitle()}</h2>
              <p>{emptyMessage()}</p>
              {/* **理由はここに置く。** 面（8秒で消える）に頼ると、
                  **本文の案内が指す先が無くなる**——`loadFailed` は
                  利用者が動くまで下りない（PRのcodex） */}
              {loadFailed && loadError !== null && (
                <p className="empty-reason">{loadError}</p>
              )}
              <div className="empty-actions">
                {/* 取り込みを先に置く——macOSでは**そちらが本来の入口** */}
                <button
                  className="primary"
                  onClick={() => !busy && openWizard()}
                  disabled={busy}
                  id="pk-empty-import"
                  data-testid="empty-import"
                >
                  {t.importFromUsb}
                </button>
                <button onClick={onBrowseFolder} disabled={busy}>
                  <Icon name="folderOpen" className="btn-icon" />{t.browse}
                </button>
              </div>
            </div>
          )}
          {/* **理由をまだ言えないあいだの一言。** 断定しない。
              `.main`（縦のflex）の直下に1つだけ置く——グリッド側の
              `.grid-wrap` は行方向のflexで、その中に入れると
              `.grid-scroll` と幅を分け合って左に寄る（ゲート2の指摘）。
              カレンダーは自前で「写真がありません」と出すので、
              こちらが出ているあいだは `Calendar` ごと止める */}
          {/* 絞り込んだ最初の答えを待つ間（前の答えが絞り込み無しの0件）も、空白にしない（PR の codex） */}
          {!showEmptyPanel &&
            !filterEmpty &&
            (unsureWhyEmpty || (filtering && summary.length === 0)) && (
              <div className="calendar-empty">{t.calendarChecking}</div>
            )}
          {/* **絞り込んで0件**（plan.filter-empty.md、案B）。一覧もカレンダーも同じ案内——
              カレンダーの自前の「写真がありません」は止める（並べると空の知らせが2つになる）。
              ツールバーの「（虫眼鏡）0件」はそのまま残す */}
          {filterEmpty && summaryFor && (
            <div className="empty-library filter-empty">
              <h2>
                {t.filterEmptyTitle(
                  joinConditions(
                    filterConditions(summaryFor.filter, summaryFor.kind, summaryFor.query, {
                      shelf: {
                        fav: t.navFavorites,
                        picked: t.navPicked,
                        outgoing: t.navOutgoing,
                      },
                      kind: { photo: t.kindPhoto, raw: t.kindRaw, video: t.kindVideo },
                      query: t.filterCondQuery,
                      camera: t.filterCondCamera,
                    }),
                    t.listSeparator,
                    t.listLastSeparator,
                    t.andMore,
                  ),
                )}
              </h2>
              <p>{t.filterEmptyMessage}</p>
              {filterEmptyMayGrow && <p>{t.filterEmptyStillIndexing}</p>}
              {/* 起動の同期が終わっていなければ、合う写真がまだ一覧に入っていないだけかもしれない。
                  空のライブラリの案内と同じ文で、再スキャンへ導く（PR の codex） */}
              {startupFailed && <p>{t.emptyStartupFailed}</p>}
              <div className="empty-actions">
                {/* 検索語を消す。左のカメラも検索語なので、これで外れる */}
                {/* 見出しと同じ答えに揃える（検索語を名指ししているときだけ出す） */}
                {summaryFor.query !== "" && (
                  <button onClick={() => setQueryInput("")}>{t.filterEmptyClearSearch}</button>
                )}
                <button
                  className="primary"
                  onClick={() => {
                    setFilter("all");
                    setKind("all");
                    setQueryInput("");
                  }}
                >
                  {t.actionShowAll}
                </button>
              </div>
            </div>
          )}
          {view === "calendar" ? (
            <div className="calendar-scroll">
              {/* パネルが出ているなら、カレンダー側の「写真がありません」は
                  出さない。**同じ画面に空の知らせが2つ並ぶ**（ゲート1の指摘） */}
              {/* カレンダーは自前で「写真がありません」と出すので、
                  **パネルが出ているなら黙らせる**——並べると、説明の直下に
                  元の断定が残る（このPRの主役の画面がそれ）。
                  **順番が要**: 理由つきでパネルが出るとき `unsureWhyEmpty` は
                  偽なので、内側で見ていたときは一番出る筋で効いていなかった
                  （ゲート1の指摘）。
                  理由をまだ言えないときは**代わりに何か置く**——止めるだけだと、
                  起動時の走査の最中（NASなら数十秒）や絞り込みを消した直後が、
                  **文字が1つも無い枠**になる（ゲート2の指摘） */}
              {/* 絞り込んで0件のときは、答えを待つ間もカレンダー自前の「写真がありません」を出さない
                  ——案内と交互に出て、空の知らせが2種類ちらつく（ゲート2） */}
              {!showEmptyPanel && !unsureWhyEmpty && !filterEmpty && !(filtering && summary.length === 0) && (
                <Calendar
                  summary={summary}
                  onOpenDay={openDay}
                  onMonthMenu={
                    googleOn
                      ? (pos, year, month) => setCalMenu({ pos, year, month })
                      : undefined
                  }
                />
              )}
            </div>
          ) : (
            <div className="grid-wrap">
              {/* 帯（普通のスクロールバーの代わり。年の目盛りを載せ、掴んで動かせる。`ScrubRail.tsx`） */}
              {/* まだ1枚も撮影日を読めていない間（新しいライブラリの最初の数秒）は帯を出さない——日付の範囲が無い */}
              {dayRows.rail.days.length > 0 && (
              <ScrubRail
                scrollRef={scrollRef}
                rowTops={dayRows.rail.tops}
                dayKeys={dayRows.rail.days}
                jumpTops={dayRows.rail.jumpTops}
                monthCounts={monthCounts}
                // 行の上端（`rowTops`）へ直に置く。帯の目盛りも中身の高さも同じ `rowTops` で描いているので食い違わない
                // ——仮想スクローラの `scrollToIndex` では 2023 だけ 873px 手前の日に着いた（win2 の実測）
                onJumpToRow={(i) => {
                  const el = scrollRef.current;
                  // 帯の「掴んで送る」と同じく、底より先へは置かない（現在地の印が離した所から跳ねないように）
                  if (el) el.scrollTop = Math.min(dayRows.rail.jumpTops[i], Math.max(0, rowTops[rows.length] - el.clientHeight));
                }}
              />
              )}
              {/* まだ1枚も撮影日を読めていない間（新しいライブラリの最初の1〜2秒）だけ、ふつうのスクロールバーを出す——帯が
                  無い。束がある間ずっと出すと、帯の下に隠れて掴めず、Windows では出入りのたびに幅が変わって一覧が
                  並べ直された（PR #351 の /code-review） */}
              <div className={"grid-scroll" + (dayRows.rail.days.length > 0 ? "" : " no-rail")} ref={scrollRef}>
              <div
                style={{
                  // 行の高さの和そのもの（仮想スクローラの合計と同じ値だが、測り直しを待たずに今の描画で決まる。
                  // 上の「同じ日を留める」が、伸びた中身の上でスクロール位置を直せるように）
                  height: rowTops[rows.length],
                  position: "relative",
                }}
              >
                {virtualItems.map((vr) => {
                  const row = rows[vr.index];
                  if (!row) return null;
                  /** 日付の見出し（押すとその日をまとめて選ぶ）。普通の行と、少ない日を並べた行（`pack`）の両方で使う */
                  const dayHeader = (dayKey: number, label: string, count: number) => (
                        <div className="date-header">
                          {/*
                            日付を押すとその日をまとめて選ぶ。**全部入っているときだけ
                            外す**——半端に入っている状態から押したら足す方が素直。
                          */}
                          <button
                            className="date-header-btn"
                            title={t.selectDay}
                            onClick={() => {
                              const key = dayKey;
                              toggleDay(key).catch((e) => fail(errText(e)));
                            }}
                          >
                            {label}
                            <span className="date-count">
                              {t.photosCount(count)}
                            </span>
                          </button>
                        </div>
                  );
                  const tile = (cell: Cell, dayKey: number) => {
                    // 軽い索引から並べたタイル（pictkura-dev #76）: 地の色と、サムネイルがもうある写真の絵だけ。原本は
                    // 読まない（クラウドにしか無いファイルを落とさない）し、生成も頼まない。中身が届けば下の本番の
                    // タイルに替わる——同じ鍵・同じ URL なので、絵は出たまま
                    if (cell.light) {
                      const ready = cell.item.thumb_state === 1 || cell.item.thumb_state === 2;
                      return (
                        <div
                          key={cell.item.id}
                          className={"cell-wrap" + (cell.spread ? " spread" + (cell.spread.join ? " spread-join" : "") : "")}
                          style={{ width: cell.w, height: cell.h }}
                        >
                          <TinyCanvas
                            px={tinyPixels(cell.item.id, cell.item.rev) ?? light?.tiny.get(cell.item.id)}
                          />
                          {ready && (
                            <GridThumb
                              url={thumbSrc(cell.item)}
                              ready
                              // 列に積んでいないので、去るときに降ろさない（`quick` は降ろす印。一気送りで何百回の空振りになる）
                              quick={false}
                              // 索引の段階が古く絵が無かったら、列の道（原本を読み、生成を積む）へ回らず地の色のまま
                              lightOnly
                              label=""
                              loader={gridLoader}
                              recent={recentThumbs}
                              waiters={gridWaiters}
                              id={cell.item.id}
                              day={patchesMoveDays ? cell.item.day_key : undefined}
                              onDone={revealThumb}
                            />
                          )}
                        </div>
                      );
                    }
                            // 重ねのタイル（dev #32）: 印も選択も**組のどれか**で見せる
                            const stacked = cell.files.length > 1;
                            const burst = cell.frames > 1;
                            const cellSelected = cell.files.some((f) =>
                              selected.has(f.id),
                            );
                            return (
                            <div
                              key={cell.item.id}
                              className={
                                "cell-wrap" +
                                (cellSelected ? " picked" : "") +
                                (cell.spread
                                  ? " spread" + (cell.spread.join ? " spread-join" : "")
                                  : "")
                              }
                              style={{ width: cell.w, height: cell.h }}
                              // 閉じるときに戻る先を引く（dev #52）。組のどれを見ていても同じタイルへ
                              data-ids={cell.files.map((f) => f.id).join(" ")}
                              data-testid="tile"
                              title={
                                burst
                                  ? `${cell.item.file_name}\n${(cell.rawPair ? t.burstTitleRawJpeg : t.burstTitle)(cell.frames, cell.spanMs, cell.files.length)}`
                                  : stacked
                                    ? `${cell.item.file_name}\n${t.stackRawChipTitle(cell.files.length)}`
                                    : cell.item.file_name
                              }
                              // **押す口はタイル全体**（写真ではなく）。タイルの上には印（★・⚑・▶・重ねの印）が
                              // 重なるので、写真だけに付けると印の縁で押し損ねる（#156 の codex の P3 から）
                              onClick={(e) =>
                                onCellClick(cell.item, dayKey, e, cell.files)
                              }
                              onContextMenu={(e) => {
                                e.preventDefault();
                                setMenu({
                                  pos: { x: e.clientX, y: e.clientY },
                                  item: cell.item,
                                  files: cell.files,
                                  markFiles: cell.markFiles,
                                });
                              }}
                            >
                              {/* 絵が届くまでの地: その写真の 4x4 の色をぼかして敷く（pictkura-dev #76） */}
                              <TinyCanvas px={tinyPixels(cell.item.id, cell.item.rev)} />
                              <GridThumb
                                // サムネイルがあればすぐ読む。まだ無い写真（原本を読む）は列で読む（`gridThumbs.ts`。同時に4枚、
                                // 見えているものから、外れたら捨てる）
                                url={thumbSrc(cell.item)}
                                // 即席（1）か本番（2）があるときだけ。作らない写真（SVG・プレビューの無い RAW）は列で読む
                                ready={cell.item.thumb_state === 1 || cell.item.thumb_state === 2}
                                quick={cell.item.thumb_state === 1}
                                label={cell.item.file_name}
                                loader={gridLoader}
                                recent={recentThumbs}
                                waiters={gridWaiters}
                                id={cell.item.id}
                                day={patchesMoveDays ? cell.item.day_key : undefined}
                                onDone={revealThumb}
                              />
                              {cell.item.is_video && (
                                <span className="cell-video">
                                  ▶
                                  {cell.item.duration_ms != null && (
                                    <span className="cell-duration">
                                      {formatDuration(cell.item.duration_ms)}
                                    </span>
                                  )}
                                </span>
                              )}
                              {cell.files.some((f) => f.favorite) && (
                                <span className="cell-fav" role="img" aria-label={t.favoriteMark}>
                                  ★
                                </span>
                              )}
                              {/* 重ねたタイルの印（dev #32）。2026-09-26 の利用者の選択「E」で、これが重ねの唯一の目印（紙は描かない）。
                                  `RAW` だけだと RAW のファイルと読める。連写とコマの組は独立なので両方出ることがある。
                                  **形はタイルの幅に入るものを選ぶ**（`stackBadges.ts`。切って見せない） */}
                              {(cell.rawPair || burst) &&
                                (() => {
                                  // 広げた先頭は左下に「たたむ」が居るので、その幅を空ける。**組の記号すら入らない細い
                                  // タイル（縦位置の組）では、組の印を出さない**——「たたむ」の下に隠れて重なる（#230 の
                                  // win の実機。組であることはタイルの title が言う）
                                  const room =
                                    cell.w -
                                    8 -
                                    (cell.spread?.index === 0
                                      ? measureChipText(t.foldStack) + 12 + 4
                                      : 0);
                                  if (cell.spread && room < PAIR_ICON_WIDTH + 6) return null;
                                  const badges = chooseBadges(
                                    room,
                                    {
                                      pair: cell.rawPair,
                                      burst: burst
                                        ? {
                                            long: t.burstChip(cell.frames),
                                            short: t.burstChipShort(cell.frames),
                                          }
                                        : undefined,
                                    },
                                    measureChipText,
                                  );
                                  const parts = badges.parts.map((p) =>
                                        p.kind === "pair-text" ? (
                                          <span key="pair" className="cell-chip">
                                            RAW+JPEG
                                          </span>
                                        ) : p.kind === "pair-icon" ? (
                                          // 細いタイルでの組の形: 四角が2枚重なった記号（2026-09-26 の利用者の選択）
                                          <span key="pair" className="cell-chip chip-icon">
                                            <svg width={PAIR_ICON_WIDTH} height="11" viewBox="0 0 13 11" role="img" aria-label="RAW+JPEG">
                                              <rect x="0.75" y="0.75" width="8" height="6.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.3" />
                                              <rect x="4.25" y="3.75" width="8" height="6.5" rx="1" fill="currentColor" stroke="currentColor" strokeWidth="1.3" />
                                            </svg>
                                          </span>
                                        ) : (
                                          <span key="burst" className="cell-chip">
                                            {p.text}
                                          </span>
                                        ),
                                      );
                                  const cls = "cell-chips" + (badges.tight ? " tight" : "");
                                  // **印を押すと広がる**（dev #51、2026-10-18 利用者の選択）。タイルの本体は今どおりビューア。
                                  // 広げた後の1枚に残る組の印は押せない（押すとたたむ、では組の印の意味とずれる）
                                  return cell.spread ? (
                                    <span className={cls}>{parts}</span>
                                  ) : (
                                    <button
                                      type="button"
                                      className={cls + " cell-chips-btn"}
                                      title={t.spreadStack}
                                      aria-label={t.spreadStack}
                                      onClick={(e) => {
                                        // 選ぶ操作（Shift・Ctrl/⌘・選択中）は印の上でもタイルへ通す
                                        if (e.shiftKey || e.ctrlKey || e.metaKey || selecting) return;
                                        e.stopPropagation();
                                        spreadStack(cell.groupIds);
                                      }}
                                    >
                                      {parts}
                                    </button>
                                  );
                                })()}
                              {/* 広げた重ねの先頭に、たたむ印（左下）。広げた枚数ぶんの下線がひとまとまりを示す */}
                              {cell.spread?.index === 0 && (
                                <button
                                  type="button"
                                  className="cell-fold"
                                  title={t.foldStack}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    foldStack(cell.groupIds);
                                  }}
                                >
                                  {t.foldStack}
                                </button>
                              )}
                              {/* 選別の印。`cell-pick` は複数選択の丸なので
                                  名前を分ける（`cell-flag`） */}
                              {cell.files.some((f) => f.picked) && (
                                <span className="cell-flag" title={t.viewerPicked} role="img" aria-label={t.viewerPicked}>
                                  ⚑
                                </span>
                              )}
                              {/*
                                選択の丸。ホバーで出て、選択中は出しっぱなし。
                                タイルのクリックとは別扱いにする（**選択モードに
                                入っていなくてもここからは選べる**）
                              */}
                              <button
                                className="cell-pick"
                                title={t.selectItem}
                                // 未選択のときは中身が空なので、名前を明示する
                                aria-label={t.selectItem}
                                aria-pressed={cellSelected}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (e.shiftKey && anchorId !== null) {
                                    selectRange(anchorId, cell.files[0].id).catch(
                                      (err) => fail(errText(err)),
                                    );
                                    return;
                                  }
                                  toggleMany(cell.files.map((f) => f.id));
                                }}
                              >
                                {cellSelected ? "✓" : ""}
                              </button>
                            </div>
                            );
                  };
                  return (
                    <div
                      key={vr.key}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: vr.size,
                        // 位置は `rowTops` で（中身の高さ・帯・上端の日の留め置きと同じ和）。仮想スクローラの
                        // 測りは描き替えの後の effect まで古く、1 コマだけ行がずれて見えた（/code-review）
                        transform: `translateY(${rowTops[vr.index] ?? vr.start}px)`,
                      }}
                    >
                      {row.kind === "header" ? (
                        dayHeader(row.dayKey, row.label, row.count)
                      ) : row.kind === "placeholder" ? (
                        <div
                          className="placeholder-row"
                          style={{ height: row.height - GAP }}
                        />
                      ) : row.kind === "pack" ? (
                        // 写真の少ない日を1行に並べる（デザインレビュー）。日ごとに見出しを上に置く
                        <div className="pack-row" style={{ columnGap: PACK_DAY_GAP }}>
                          {row.segs.map((seg) => (
                            <div key={seg.dayKey} className="pack-seg" style={{ width: seg.width }}>
                              {dayHeader(seg.dayKey, seg.label, seg.count)}
                              <div className="cell-row" style={{ gap: GAP }}>
                                {seg.cells.map((cell) => tile(cell, seg.dayKey))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="cell-row" style={{ gap: GAP }}>
                          {row.cells.map((cell) => tile(cell, row.dayKey))}
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {tileZoom && (
        <ViewerZoom zoom={tileZoom} onDone={() => setTileZoom(null)} />
      )}
      {viewer && (
        <div
          className={
            "viewer" +
            (viewerIdle ? " idle" : "") +
            (pointerIdle ? " pointer-idle" : "") +
            (tileZoom?.kind === "open" ? " opening" : "")
          }
          // 名前のある窓として見せる（pictkura-dev #65）。名前は見ている写真。上に幕（情報・印刷・一覧…）が
          // 出たら、ビューアも後ろとして inert にする
          {...inertWhen(curtainUp)}
          ref={viewerRootRef}
          id="pk-viewer" data-testid="viewer"
          tabIndex={-1}
          role="dialog"
          aria-label={viewerItem?.file_name ?? t.appName}
          style={
            {
              "--exif-panel-width": `${EXIF_PANEL_WIDTH}px`,
              "--info-reserve": `${infoReserve}px`,
              "--zoom-ms": `${ZOOM_MS}ms`,
            } as React.CSSProperties
          }
          // **動いている間は、地のクリックで閉じない。** 見えている写真（残像）は当たり判定を
          // 持たず、台は画面の外から入ってくる途中か透明なので、写真を押した手は地に落ちる
          // （ゲート2・codex）。残像で受け止める形は、フェードでは上に居る台に先を取られた
          onClick={() => {
            if (consumeSwallowedClick()) return;
            if (!transitioning) requestCloseViewer();
          }}
          // **動いている最中に押したら、動きを即座に終わらせてから効かせる**（2026-09-27 の
          // 利用者の選択）。見えている写真と、★・⚑・削除・右クリックが効く写真を必ず一致させる。
          // 終わらせたクリックそのものは地に落ちても閉じない——押した手は前の写真を狙っていた
          onPointerDownCapture={(e) => {
            // UI が消えている間に、道具バー・←・矢印・帯の描かれていた所を押したときも閉じない。UI を出すだけ
            // （消えると当たり判定も無くなり、手が地に落ちて閉じていた。dev #75、win の実測）
            const onHiddenUi =
              viewerIdle &&
              pointInAnyRect(
                e.clientX,
                e.clientY,
                IDLE_HIT_TARGETS.flatMap((sel) =>
                  [...(viewerRootRef.current?.querySelectorAll(sel) ?? [])].map((el) => el.getBoundingClientRect()),
                ),
              );
            swallowClickRef.current = transitioning || onHiddenUi;
            hiddenUiClickRef.current = onHiddenUi;
            if (transitioning) settleTransition();
          }}
          onWheelCapture={() => {
            if (transitioning) settleTransition();
          }}
        >
          {/* 送り出す残像（送りの動き）。台より前に置く——フェードでは新しい絵が上に浮かぶ */}
          {ghost?.img && (
            <div className="viewer-ghost" aria-hidden>
              <img
                key={ghost.seq}
                ref={ghostRef}
                src={ghost.img.src}
                alt=""
                draggable={false}
                style={{
                  left: ghost.img.rect.left,
                  top: ghost.img.rect.top,
                  width: ghost.img.rect.width,
                  height: ghost.img.rect.height,
                }}
              />
            </div>
          )}
          {/* 絵を載せる台。送りの動きではこの箱ごと動かす——原寸の <img> の transform は
              拡大・移動が使っているので、そこには掛けない */}
          <div className="viewer-stage" ref={stageRef}>
          {viewerItem && viewerItem.is_video ? (
            // 動画（第9部）。`<img>` ではなく `<video>` に渡す。
            // 実体は `media://video/<id>` から**Rangeで刻んで**届くので、
            // 2GBのファイルでもメモリに載るのは4MiBずつ
            !videoInfo ? (
              <div className="viewer-loading">{t.loading}</div>
            ) : playingVideo ? (
              // 動画と自作の再生バーを1つの箱に。バーは動画の下端に重ねる（VideoBar.tsx。標準の `controls` は使わない）
              <div
                className="viewer-video-box"
                // 地へは届けない（閉じない）。動画の本体を押すと再生／一時停止（標準のバーのときと同じ）。ただし動きの最中・
                // 消えた UI の上の押下は、それだけで済ませる（地と同じ決まり。`consumeSwallowedClick`）
                onClick={(e) => {
                  e.stopPropagation();
                  if (consumeSwallowedClick()) return;
                  const v = videoRef.current;
                  if (!v || e.target !== v) return;
                  if (v.paused) void v.play().catch(() => {});
                  else v.pause();
                }}
                // 二度押しで全画面（標準のバーのときと同じ）
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (e.target === videoRef.current) toggleFullscreen();
                }}
              >
              <video
                // idをkeyにして、次の動画へ進んだときに要素を作り直す
                // （src差し替えだけだと前の再生位置やバッファが残る）
                key={viewerItem.id}
                ref={attachVideo}
                onVolumeChange={(e) => {
                  const v = { volume: e.currentTarget.volume, muted: e.currentTarget.muted };
                  saveVideoVolume(v);
                  setVideoSilent(isSilent(v));
                }}
                className="viewer-video"
                src={videoSrc(viewerItem.id, viewerItem.mtime_ms, viewerItem.rev)}
                autoPlay
                // 1本を繰り返す（videoRepeat.ts）。繰り返している間は終わりが来ないので `onEnded` は走らない。
                // **スライドショー中は繰り返さない**——送りは動画の終わり（`onEnded`）を待つので、その動画で止まり続ける
                // （#372 の /code-review）
                loop={videoRepeat === "one" && !playing}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMenu({
                    pos: { x: e.clientX, y: e.clientY },
                    item: viewerItem,
                  });
                }}
                // スライドショー中は最後まで見せてから次へ送る。動画のフィルター中と、選んだものだけで開いているときは、
                // スライドショーでなくても、終わったら最後に動かした向き（まだなら撮った順）へ続ける（dev #75）
                onEnded={(e) => {
                  const next = afterVideoEnded({
                    playing,
                    lastDir: lastMoveDirRef.current,
                    // 再生リストの決め方は `videoPlaylist` の所に1か所だけ
                    videosOnly: videosOnlyList,
                    inScope: videoInScope,
                    curtainUp,
                    // 送りと同じ歩き方で着く先を見る（消えた席は飛ばす。`nextScopeIndex`）
                    nextIsVideo: (dir) => {
                      if (!viewerScope || scopeIdx === undefined) return false;
                      const k = nextScopeIndex(viewerScope.length, scopeIdx, dir, scopeGone);
                      return k >= 0 && viewerScope[k].is_video;
                    },
                    // すべてを繰り返す（videoRepeat.ts）。選んだものでは写真を飛ばして動画だけを歩き、端では最初の動画へ
                    repeatAll: videoRepeat === "all",
                    hasVideo: () =>
                      !!viewerScope && wrapScopeIndex(viewerScope.length, 1, scopeVideoGone) >= 0,
                  });
                  if (!next) return;
                  // すべてを繰り返す端で、戻る先が今の動画そのもの（再生リストの動画が1本）なら、送っても同じ席で
                  // 何も作り直されず止まる——頭から流し直す（#372 の /code-review）
                  // 端に着いたときだけ見る（`wrapsOntoItself`）。スライドショーも同じ: 動画1本だけを選んで回すと、一周の
                  // 戻る先が自分で止まった（#373）。スライドショーは写真にも着くので、すべての席を歩く
                  if (next.wrap) {
                    const scope = viewerScope;
                    const same = wrapsOntoItself({
                      scope: scope ? { length: scope.length, idAt: (k) => scope[k].id } : null,
                      from: scopeIdx,
                      dir: next.dir,
                      // 送りと同じ歩き方: すべてを繰り返すなら動画だけ（`videosOnlyWalk`）、スライドショーはすべての席
                      gone: next.slideshow ? scopeGone : scopeVideoGone,
                      currentId: viewerItem.id,
                      total: totalShown,
                    });
                    if (same) {
                      e.currentTarget.currentTime = 0;
                      void e.currentTarget.play().catch(() => {});
                      return;
                    }
                  }
                  // すべてを繰り返すときは動画だけを歩く（写真で止まらない）。**スライドショーは写真にも着く**——動画だけを
                  // 歩くと写真を見せず、動画が1本なら同じ席へ戻って止まった（#372 の codex）
                  moveViewer(next.dir, next.wrap, next.slideshow, false, videoRepeat === "all" && !next.slideshow);
                }}
                // コンテナは扱えてもコーデック（HEVC）がOSに無ければここへ来る
                onError={() => setVideoError(true)}
              />
              <VideoBar
                video={videoEl}
                fullscreen={anyFullscreen}
                onFullscreen={toggleFullscreen}
                onReturnFocus={() => viewerRootRef.current?.focus({ preventScroll: true })}
              />
              </div>
            ) : (
              <div
                className="viewer-fallback"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="fallback-title">
                  {videoInfo.presence === "missing"
                    ? t.fileMissing
                    : videoInfo.presence === "unreachable"
                      ? t.fileUnreachable
                      : videoInfo.cloud_only
                      ? t.videoCloudOnly
                      : videoInfo.plays_in_app
                        ? t.videoFailed
                        : t.videoUnsupported}
                </p>
                {!videoInfo.exists && (
                  <p className="fallback-note fallback-path">
                    <span className="path">{videoInfo.path}</span>
                  </p>
                )}
                {/* 拡張機能の案内を出すのは「コンテナは扱えるのに再生できなかった」
                    ときだけ。ファイルが無い・コンテナが違う・クラウドにしか無いのを
                    コーデック不足と取り違えて、有料の拡張機能を勧めてしまわない */}
                {videoInfo.cloud_only && (
                  <p className="fallback-note">{t.videoCloudOnlyNote}</p>
                )}
                {/* 文言は3つに分ける。Windowsは拡張機能を買う話、macOSは最初から
                    再生できる、Linuxは**デコーダがあるとは言い切れない**
                    （ディストリ次第。HEVCは同梱しない方針＝`video.rs`） */}
                {videoInfo.exists &&
                  !videoInfo.cloud_only &&
                  videoInfo.plays_in_app && (
                    <p className="fallback-note">
                      {platform === "windows"
                        ? t.videoCodecNote
                        : platform === "macos"
                          ? t.videoCodecNoteMac
                          : t.videoCodecNoteOther}
                    </p>
                  )}
                <div className="fallback-actions">
                  {videoInfo.exists && (
                    <button
                      onClick={() => openDefault(viewerItem.id).catch((e) => fail(errText(e)))}
                    >
                      {t.videoOpenExternal}
                    </button>
                  )}
                  {videoInfo.exists &&
                    !videoInfo.cloud_only &&
                    videoInfo.plays_in_app &&
                    platform === "windows" && (
                      <button
                        onClick={() => openDecoderHelp("hevc").catch((e) => fail(errText(e)))}
                      >
                        {t.videoCodecHelp}
                      </button>
                    )}
                </div>
              </div>
            )
          ) : viewerItem ? (
            <img
              // 送りを動かすときだけ作り直す（`stageKey` の注記）
              key={stageKey}
              className="viewer-image"
              // 門が開くまで `src` を置かない＝要求そのものを出さない。
              // 置いてから消しても、Rust側で走り出した変換は取り消せない
              src={
                fullGateId === viewerItem.id
                  ? fullSrc(viewerItem.id, viewerItem.mtime_ms, viewerItem.rev)
                  : undefined
              }
              // 絵が出ていないあいだ（門が閉じている・原寸が出せなかった）は
              // 代替テキストを黙らせる——絵の真ん中にファイル名が浮くと、
              // 情報ではなくゴミに見える
              alt={
                fallbackToThumb ||
                fullGateId !== viewerItem.id ||
                missingOriginal?.id === viewerItem.id
                  ? ""
                  : viewerItem.file_name
              }
              draggable={false}
              // 読み込み中表示をここで畳む。失敗（onError）でも畳む——
              // 出ない絵のために「読み込み中」を出し続けない。
              // **どの絵のloadか要素側で確かめる**: 送った直後は前の絵の
              // 完了が遅れて届くことがあり、そのまま信じると「まだ出ていない
              // 新しい絵」を出たものとして扱ってしまう
              onLoad={(e) => {
                if (isSrcOf(e.currentTarget.currentSrc, viewerItem.id)) {
                  // 届いた絵の実寸を控える（等倍100%の較正と先読みの予算）
                  const { naturalWidth: nw, naturalHeight: nh } =
                    e.currentTarget;
                  if (nw > 0 && nh > 0) {
                    setServedNatural({ id: viewerItem.id, w: nw, h: nh });
                    rememberNatural(viewerItem.id, nw, nh);
                  }
                  // 下敷きを外してよいのは**ここだけ**（onErrorでは外さない）。
                  // `loadedId` はこれから導かれるので、別に立てるものは無い
                  setFullShownId(viewerItem.id);
                  // 送りの動きは画素が描けるまで待つ（`fullDecodedId`）。デコードに失敗しても
                  // 待たせ続けない
                  // **返事はこの要素がまだこの絵を出しているときだけ受ける**——作り直された
                  // 要素や、別の絵へ移った後に遅れて来た返事で「済んだ」を立てない
                  // （A→B→A と戻ったとき、1回目の A の返事が2回目の A を待たずに動かす）
                  const decodedId = viewerItem.id;
                  const el = e.currentTarget;
                  // 待っている動きが無ければデコードを急かさない（24MP で約 96MB を余計に起こす）。
                  // decode が同期で投げても onLoad の残り（失敗の印を消す）は必ず走らせる
                  if (transitioning) {
                    Promise.resolve()
                      .then(() => el.decode())
                      .catch(() => {})
                      .then(() => {
                        if (el.isConnected && isSrcOf(el.currentSrc, decodedId))
                          setFullDecodedId(decodedId);
                      });
                  }
                  setFailedWithSrcId(null);
                  // **失敗の印は必ず消す**。`currentSrc` が空のまま error が
                  // 来ることがあり（下のonError参照）、その後で本命の load が
                  // 成功する。印を残すと「原寸は隠す・下敷きは外す」が同時に
                  // 成立して**何も映らない**（ゲート2のP2）
                  setFullFailedId(null);
                }
              }}
              onError={(e) => {
                // 失敗したのが**いまの絵**のときだけ畳む。ただし `currentSrc` が
                // 空のまま失敗することもあるので、そのときは畳む側に倒す
                // （出ない絵のために「読み込み中」を出し続けないため）
                const src = e.currentTarget.currentSrc;
                if (!src || isSrcOf(src, viewerItem.id)) {
                  setFullFailedId(viewerItem.id);
                }
                // 本物の失敗（いまの絵の URL を持った error）だけを印にする。
                // 「在るのに表示できない」と言う根拠はこちら（dev #23）
                if (src && isSrcOf(src, viewerItem.id)) {
                  setFailedWithSrcId(viewerItem.id);
                }
              }}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                cursor: zoom > 1 ? "grab" : "zoom-in",
                // 原寸が出せず下敷きが唯一の絵になったときも、**この <img> は
                // 消さずに絵の枠として残す**。消すと拡大・移動・右クリックが
                // 効かない絵になり、写真をクリックしただけでビューアが閉じる
                // （下敷きは `pointer-events: none` なので、当たり判定はここ）。
                // **透明にするだけで消さない**——寸法を持つ失敗画像には、
                // Chromiumが枠と壊れアイコンを描く（`alt` を空にしても消えない）。
                // `opacity: 0` なら何も描かれず、当たり判定だけが残る
                ...(fallbackToThumb
                  ? { width: servedW, height: servedH, opacity: 0 }
                  : null),
                // 原寸が出なかった理由を帯が言っているとき（dev #23: 無い・開けない・
                // まだダウンロードされていない・表示できない）も同じ手で壊れアイコンを
                // 描かせない——理由は帯が言っている。**帯と同じ条件で**（いま失敗している
                // 間だけ）。load が来たら印ごと外れ、絵がすぐ見える
                ...(missingOriginal !== null && missingOriginal.id === failedPhotoId
                  ? { opacity: 0 }
                  : null),
              }}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                // 片方だけ見せている間は、右クリックの ★・⚑・削除も組の両方に（道具の帯と同じ。#168 の codex）
                const targets = viewerTargets(viewerItem);
                setMenu({
                  pos: { x: e.clientX, y: e.clientY },
                  item: viewerItem,
                  files: targets,
                  markFiles: targets,
                });
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                // ダブルクリックは「画面に合わせる」と「等倍(100%)」の行き来。
                // 中途半端な倍率にせず、今どちらを見ているかが常に分かるようにする
                toggleActualSize();
              }}
              onWheel={(e) => {
                const next = Math.min(
                  8,
                  Math.max(1, zoom * (e.deltaY < 0 ? 1.25 : 0.8)),
                );
                setZoom(next);
                // 自分で倍率を動かしたら、等倍を選んでいた状態は解ける
                setPinnedActualId(null);
                if (next === 1) setPan({ x: 0, y: 0 });
              }}
              onPointerDown={(e) => {
                if (zoom <= 1) return;
                e.preventDefault();
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                dragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  panX: pan.x,
                  panY: pan.y,
                };
              }}
              onPointerMove={(e) => {
                const d = dragRef.current;
                if (!d) return;
                setPan({
                  x: d.panX + e.clientX - d.startX,
                  y: d.panY + e.clientY - d.startY,
                });
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
            />
          ) : (
            <div className="viewer-loading">{t.loading}</div>
          )}
          {/* 原寸が届くまで、グリッドで既に描いたサムネイルを下に敷く（0.2 ②）。
              クリックした瞬間、その絵の512pxはブラウザにデコード済みで載っている
              ＝**待ち時間ゼロで絵が出る**。原寸は詰め直しに約0.6秒かかる
              （HEIC実測: 24.5MP。大半はOSのWICデコード）ので、その間を埋める。

              詰め直しの要る形式（HEIC・RAW・TIFF）だけに敷く——JPEGは6msで
              出るので、敷いても一瞬ぼやけた絵が見えるだけ損。

              **原寸の <img> より後に置くこと**。ブラウザは `src` を差し替えても
              新しい絵の最初のフレームが出るまで**前の絵を描き続ける**ので、
              送りで冷えた1枚へ行くと約1秒「前の写真」が残る。位置指定つきの
              こちらを後に置くと、その残像の上に新しい絵の下敷きが載る
              （ゲート2のP2）。字幕・送りボタン・読み込み中はさらに後ろにあるので
              こちらより前に描かれる */}
          {viewerItem &&
            viewerTranscoding &&
            viewerItem.has_thumb &&
            viewerItem.width > 0 &&
            viewerItem.height > 0 &&
            fullShownId !== viewerItem.id && (
              <img
                className="viewer-thumb"
                src={thumbSrc(viewerItem)}
                // ふだんは原寸の下に敷くだけの飾り。**原寸が出せなかったときは
                // これが唯一見えている絵**になるので、そのときだけ名前を名乗る
                alt={fullFailedId === viewerItem.id ? viewerItem.file_name : ""}
                aria-hidden={fullFailedId !== viewerItem.id}
                draggable={false}
                onLoad={(e) => {
                  if (
                    isSrcOf(e.currentTarget.currentSrc, viewerItem.id, "thumb")
                  )
                    setThumbShownId(viewerItem.id);
                }}
                // **原寸と同じ場所に同じ大きさで描く**。枠には配られる絵の寸法
                // （`servedSize`）を名乗らせ、`object-fit: contain` で中に収める
                // ——こうすると
                // 原寸の <img>（`max-width`/`max-height` で縮む）と描画結果が
                // ぴったり一致し、差し替わるときに絵が動かない
                style={{
                  width: servedW,
                  height: servedH,
                  transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              />
            )}
          </div>
          {/* 先読み（0.2 ①）。`display:none` でも画素は保持される（実測で
              opacity:0・画面外配置と同じ。小細工は要らない）。クリックも
              受けないので、地をクリックして閉じる操作の邪魔にならない */}
          {preload.map((it) => (
            <img
              key={`${it.id}-${it.mtime_ms}-${it.rev}`}
              ref={(el) => {
                if (el) preloadElsRef.current.set(it.id, el);
                else preloadElsRef.current.delete(it.id);
              }}
              alt=""
              aria-hidden
              style={{ display: "none" }}
            />
          ))}
          {/* 粗い絵（下敷きのサムネイル）を見ているあいだの細い線（0.2 ②）。
              **原寸が出た瞬間に消える**ので、切り替わりがそのまま見える。
              CSSで140ms待ってから現れるので、先読み済みの絵（6ms）では
              一度も光らない。動画には出さない（Rangeで刻んで届くので、
              「粗い絵を見ている」状態が無い） */}
          {viewerItem && !viewerItem.is_video && loadedId !== viewerItem.id && (
            <div className="viewer-progress" aria-hidden />
          )}
          {/* いま見ている1枚に付いている印を、写真の上に小さく出す（0.2 ③）。
              下の帯にも出ているが、**見ている絵そのもの**に付いていないと
              「どっちだったか」を帯で数え直すことになる。
              ★と⚑を並べたのは2026-08-19——道具の帯は1.8秒で消えるので、
              それまで「いまの1枚がどうなっているか」を出す場所が無かった */}
          {viewerItem &&
            (viewerItem.favorite ||
              viewerItem.picked ||
              rejected.has(viewerItem.id) ||
              (playingVideo && videoInfo && videoSilent)) && (
              <div className="viewer-badges">
                {/* 音が出ない動画の印（dev #54）。覚えた消音で始まると、操作の帯が隠れている間は
                    気づけないので。押すと音を出す（音量 0 なら半分へ） */}
                {/* `videoInfo` が来るまでは `<video>` が無い（読み込み中の字だけ）——押しても効かない */}
                {playingVideo && videoInfo && videoSilent && (
                  <button
                    className="viewer-badge muted"
                    title={t.viewerMutedHint}
                    aria-label={t.viewerMutedHint}
                    onClick={(e) => {
                      // 地へは届けないので、動きを終わらせた押下の「次のクリックを飲む」印もここで外す
                      // （ゲート2。外さないと、次に地を押して閉じようとしたクリックが飲まれる）
                      e.stopPropagation();
                      swallowClickRef.current = false;
                      const video = videoRef.current;
                      if (!video) return;
                      video.muted = false;
                      if (video.volume === 0) video.volume = 0.5;
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor" />
                      <path
                        d="M11 6l4 4M15 6l-4 4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
                {viewerItem.favorite && (
                  <span className="viewer-badge fav"><Icon name="star" className="btn-icon filled" />{t.judgeFav}</span>
                )}
                {viewerItem.picked && (
                  <span className="viewer-badge pick"><Icon name="flag" className="btn-icon filled" />{t.judgePick}</span>
                )}
                {rejected.has(viewerItem.id) && (
                  <span className="viewer-badge reject">
                    <Icon name="close" className="btn-icon" />
                    {t.viewerRejected}
                  </span>
                )}
              </div>
            )}
          {/* 判定した合図（2026-08-19）。**絵の真ん中で一度だけ膨らんで消える**。
              印そのものは上のバッジと下の帯に残るので、ここは残らなくてよい */}
          {viewerFlash && (
            <div
              key={viewerFlash.seq}
              className={"viewer-flash " + viewerFlash.kind}
              aria-live="polite"
            >
              <span className="viewer-flash-mark">
                <Icon
                  name={VIEWER_FLASH[viewerFlash.kind].icon}
                  size={44}
                  className={VIEWER_FLASH[viewerFlash.kind].filled ? "filled" : undefined}
                />
              </span>
              <span className="viewer-flash-word">
                {VIEWER_FLASH[viewerFlash.kind].word()}
              </span>
            </div>
          )}
          {/* 絵が何も見えていないときだけ「読み込み中」を出す。下敷きの
              サムネイルが出ているなら、待たせている合図はもう要らない（0.2 ②） */}
          {viewerItem &&
            slowId === viewerItem.id &&
            loadedId !== viewerItem.id &&
            thumbShownId !== viewerItem.id && (
              <div className="viewer-loading viewer-loading-overlay">
                {t.loading}
              </div>
            )}
          {/* 原寸が出なかった理由（dev #23）: 原本が無い／開けない／まだダウンロード
              されていない／在って開けるのに表示できない。**下敷きのサムネイルが出ていても出す**
              ——あれは原本ではないので、黙って見せると「開けている」と読まれる。
              **絵の上端の帯にする**（利用者の選択・2026-09-25）: 中央に置くと、
              下敷きの絵の右クリック（削除・フォルダを開く）と拡大を塞ぐ。
              **原寸がいま失敗している間だけ**——戻ってきた原本が読めたら
              `onLoad` が失敗の印を消し、この帯も一緒に消える（実機で、フォルダを
              戻して開き直した NEF に面が残ったのを見てから足した条件） */}
          {/* `missingOriginal?.id === failedPhotoId` だけにしない——両方が無いとき
              `undefined === undefined` で真になる（tsc が止めた） */}
          {missingOriginal !== null && missingOriginal.id === failedPhotoId && (
            <div
              className="viewer-missing-band"
              role="alert"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="viewer-missing-title">
                {t[TROUBLE_TEXT[missingOriginal.reason]]}
              </p>
              <p className="fallback-path">
                <span className="path">{missingOriginal.path}</span>
              </p>
            </div>
          )}
          {/* 前後に何があるか（0.2 ②）。送りが速いので、次に何が来るかが
              見えていると選別が進む。クリックでそこへ飛ぶ。

              **動画には出さない**（2026-08-22）。動画の操作バーは絵の下端に
              重なって出るので、その上に帯を敷くと音量つまみと再生位置が
              隠れて押せない。帯の分だけ絵を持ち上げる手もあるが、縦長の動画が
              目に見えて縮んで窮屈になる——動画は「送って選ぶ」より「見る」ものなので、
              見ているあいだは帯を畳むほうを採った。何枚目かは字幕に出ているし、
              送りは ‹ › とキーでできる */}
          {viewerItem && !viewerItem.is_video && strip.filter((s) => s.item).length > 1 && (
            <div
              className="viewer-strip"
              style={{ width: stripDockWidth(stripRadius) }}
              onClick={(e) => e.stopPropagation()}
            >
              {strip.map(({ item, offset }) =>
                !item ? (
                  // 写真の無い席（端・未取得の日）。空けておくだけ
                  <span key={`empty${offset}`} className="strip-cell strip-empty" aria-hidden="true" />
                ) : (
                <button
                  key={item.id}
                  data-testid="viewer-strip-cell"
                  className={
                    "strip-cell" +
                    (offset === 0 ? " current" : "") +
                    (rejected.has(item.id) ? " rejected" : "")
                  }
                  title={item.file_name}
                  // 名前はファイル名と印（中の ⚑・★・✕ の記号を名前にしない。✕ の足あとは巻き添えに気付くための
                  // ものなので、名前から落とさない。pictkura-dev #65）
                  aria-label={[
                    item.file_name,
                    item.picked ? t.viewerPicked : null,
                    item.favorite ? t.favoriteMark : null,
                    rejected.has(item.id) ? t.viewerRejected : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  aria-current={offset === 0 ? "true" : undefined}
                  onClick={() => {
                    // 帯で選んだ絵も、押した側から流れてくる（今の絵を押したときは名乗らない）
                    if (offset !== 0) {
                      markNav(offset > 0 ? 1 : -1, false);
                      lastMoveDirRef.current = offset > 0 ? 1 : -1; //帯で選んだ向きも利用者の向き（dev #75）
                    }
                    setViewer({ dayKey: item.day_key, id: item.id });
                  }}
                >
                  {item.has_thumb ? (
                    <img src={thumbSrc(item)} alt="" draggable={false} />
                  ) : (
                    <span className="strip-blank" />
                  )}
                  {item.picked && <span className="strip-flag">⚑</span>}
                  {item.favorite && <span className="strip-fav">★</span>}
                  {/* ✕の足あと（0.2 ③）。ここに残るので、連打で巻き添えに
                      したときも数枚のうちに気付ける */}
                  {rejected.has(item.id) && (
                    <span className="strip-reject">✕</span>
                  )}
                </button>
                ),
              )}
            </div>
          )}
          {viewerItem && (
            <div
              className="viewer-caption"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="name">{viewerItem.file_name}</span>
              <span className="viewer-date">
                {formatDateTime(viewerItem.taken_at_ms)}
              </span>
              <span className="viewer-pos">
                {formatNumber(viewerPos)} / {formatNumber(viewerTotal)}
              </span>
              {/* ボツの候補の数（0.2 ③）。押すといつでも関所で顔を見られる。
                  0件のときは出さない——選別中に面を1つも増やさないため */}
              {rejected.size > 0 && (
                <button
                  className="viewer-reject-chip"
                  title={t.rejectChipTitle} id="pk-viewer-reject-chip" data-testid="viewer-reject-chip"
                  // 名前は「✕ 3」ではなく役目と数（記号を名前にしない。pictkura-dev #65）
                  aria-label={`${t.rejectChipTitle} (${rejected.size})`}
                  onClick={() => setRejectGate({ closeAfter: false })}
                >
                  {t.rejectChip(rejected.size)}
                </button>
              )}
            </div>
          )}
          {infoOpen && (
            <div className="exif-panel" onClick={(e) => e.stopPropagation()}>
              {/* **撮影情報を先に、露出の 4 つを大きく 2×2 に**（2026-11-16 デザインレビュー: 写真好きがいちばん見たい
                  焦点距離・絞り・シャッター・ISO が表の下半分に埋もれていた。カメラの液晶のように上に並べる）。
                  ファイルの節は後ろ。値は DB（ADR の A）。撮影情報は今どおり開くたびにファイルを読む */}
              <div className="exif-title">{t.exifTitle}</div>
              {exif === null ? (
                <div className="exif-row">{t.loading}</div>
              ) : (
                <>
                  {(exif.focal || exif.aperture || exif.shutter || exif.iso) && (
                    <div className="exif-hero" role="group">
                      {(
                        [
                          ["focal", t.exifFocal, exif.focal, false],
                          ["aperture", t.exifAperture, exif.aperture, false],
                          ["shutter", t.exifShutter, exif.shutter, false],
                          ["iso", t.exifIso, exif.iso, true],
                        ] as const
                      )
                        // 段（焦点距離・絞り／シャッター・ISO）ごと値が無ければ、その段は出さない——ISO だけの写真で
                        // 「–」が 3 つ並んで空の升だらけに見えた（win2）。段の中の欠けは「–」で位置を保つ
                        .filter((_, i, all) => {
                          const row = i < 2 ? all.slice(0, 2) : all.slice(2, 4);
                          return row.some(([, , v]) => v);
                        })
                        .map(([id, label, value, showLabel]) => (
                        // 欠けた値も升は残す（–）——写真を送るたびに値が別の升へ跳ばないように。単位の付く 3 つは数だけで
                        // 読める。ISO は数だけだと何の数か分からないので、札を小さく前に置く。ほかの札は読み上げだけに
                        <span className={"exif-hero-item" + (value ? "" : " missing")} key={id}>
                          {/* 札と値をひと続きの左→右に閉じ込める（右→左の画面で「400 ISO」と入れ替わった。win2） */}
                          <bdi dir="ltr">
                            {showLabel ? (
                              <span className="exif-hero-unit">{label} </span>
                            ) : (
                              <span className="sr-only">{label} </span>
                            )}
                            <span title={value ?? undefined}>{value ?? "–"}</span>
                          </bdi>
                        </span>
                      ))}
                    </div>
                  )}
                  {(
                    [
                      [t.exifCamera, exif.camera],
                      [t.exifLens, exif.lens],
                    ] as const
                  ).map(([label, value]) =>
                    value ? (
                      <div className="exif-row" key={label}>
                        <span className="exif-key">{label}</span>
                        {/* 値は数と単位か名前。中の文字列が自分の向きを決める（`.name`）——段落ごとに
                            決めると揃えが左右にばらつく。折るのは語と語の間（空白）だけ——「F5-6.3」がハイフンの後で
                            割れた（win2）。語ごとに折れない箱に包む（コピーされる字は変えない） */}
                        <span className="exif-value">
                          <span className="name">
                            {value.split(/(\s+)/).map((w, i) =>
                              /\s/.test(w) ? w : <span className="nobreak" key={i}>{w}</span>,
                            )}
                          </span>
                        </span>
                      </div>
                    ) : null,
                  )}
                  {exif.gps && (
                    <div className="exif-row">
                      <span className="exif-key">{t.exifLocation}</span>
                      <a
                        className="exif-value link"
                        href={`https://www.openstreetmap.org/?mlat=${exif.gps[0]}&mlon=${exif.gps[1]}#map=15/${exif.gps[0]}/${exif.gps[1]}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {/* 緯度と経度は左→右の組（右→左の画面で順が入れ替わらない） */}
                        <Icon name="pin" size={14} /> <span className="path">{exif.gps[0].toFixed(4)}, {exif.gps[1].toFixed(4)}</span>
                      </a>
                    </div>
                  )}
                  {!exif.camera &&
                    !exif.lens &&
                    !exif.focal &&
                    !exif.aperture &&
                    !exif.shutter &&
                    !exif.iso &&
                    !exif.gps && (
                      <div className="exif-row">{t.exifNone}</div>
                    )}
                </>
              )}
              {/* ライブラリの外の写真（負の id）は記録が無いので、ファイルの節を出さない（「読み込み中」のまま止まっていた。codex） */}
              {viewerItem.id >= 0 && <div className="exif-title">{t.fileInfoTitle}</div>}
              {viewerItem.id >= 0 && (() => {
                const v = viewerFileInfos.get(viewerItem.id);
                if (v === undefined) return <div className="exif-row">{t.loading}</div>;
                if (typeof v === "string") return <div className="exif-row file-info-error">{v}</div>;
                return <FileInfoRows info={v} />;
              })()}
            </div>
          )}
          {/* mac: ビューアの間も窓をつかんで動かせる上の細い帯（窓の題の帯が無いので）。写真より上・道具より下に置く
              ——DOM で写真の台の後、道具の前。押しても閉じない（地のクリックで閉じるのを止める）。
              **拡大している間は置かない**——窓でも余白なしにしたので、写真の上端 52px がこの帯の下に入り、つかんで
              動かすと写真ではなく窓が動いた（#377 の /code-review）。収めて見ている間は、上端は窓の題の帯として働く */}
          {macOverlay && zoom <= 1 && (
            <div
              className="viewer-drag-strip"
              data-tauri-drag-region="deep"
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={onTitleBarDoubleClick}
            />
          )}
          {/* **閉じるは左上の ←**（2026-11-03 利用者「抜けるボタンとボツボタンが一緒で怖い」）。
              右上の帯にあったときは字も ✕ でボツ（✕、X キー・札と同じ印）と並び、押し違えると
              写真がボツの候補になる。抜け道は帯から離して反対の角へ置き、字も変える。
              **DOM では道具の帯より前**——帯の中を Tab で回る前に ← に着く。ビューア全体で最初とは
              限らない（下の帯のセルや音なしの印のほうが DOM で前に在る） */}
          <button
            className="viewer-tool viewer-back"
            title={t.viewerClose} id="pk-viewer-close" data-testid="viewer-close"
            onClick={(e) => {
              // 地へは届けないので、動きを終わらせた押下の「次のクリックを飲む」印もここで外す
              // （音なしの印と同じ。ゲート2）
              e.stopPropagation();
              swallowClickRef.current = false;
              requestCloseViewer();
            }}
          >
            {/* 字の ← は書体の矢印で細く小さく、隣の ★・📋 より弱く見えた（利用者）。帯の道具と同じ線の絵で、
                太さも揃える（.viewer-tool .icon） */}
            <Icon name="back" size={22} className="flip-rtl" />
          </button>
          <div className="viewer-tools" onClick={(e) => e.stopPropagation()}>
            {/* RAW+JPEG の組のどちらを見るか（2026-09-26 の利用者の要望）。片方だけ見せている
                ときの、組の写真にだけ出す。押すと設定も替わる（次に開いたときも同じ側） */}
            {viewerItem && (pairView === "jpeg" || pairView === "raw") && pairOf.has(viewerItem.id) && (
              <span className="viewer-pair-side" role="group" title={t.viewerPairSide}>
                {(["raw", "jpeg"] as const).map((v) => (
                  <button
                    key={v}
                    className={"viewer-tool" + (pairView === v ? " on" : "")}
                    aria-pressed={pairView === v}
                    onClick={() => choosePairView(v)}
                  >
                    {v === "raw" ? "RAW" : "JPEG"}
                  </button>
                ))}
              </span>
            )}
            {viewerItem && (
              <button
                className={"viewer-zoom" + (isActualSize ? " actual" : "")}
                id="pk-viewer-zoom" data-testid="viewer-zoom"
                aria-pressed={isActualSize}
                title={
                  isActualSize
                    ? t.viewerFitToScreen
                    : t.viewerActualSize
                }
                onClick={toggleActualSize}
              >
                {Math.round(displayScale * 100)}%
                {isActualSize ? ` ${t.actualSizeBadge}` : ""}
              </button>
            )}
            {/* 道具は役割ごとの塊に分ける（2026-11-16 デザインレビュー: 同じ丸 12 個が等間隔で並び、役割が読めなかった）。
                判定（★⚑✕）がこの画面の主役で 1 本のカプセル。見る道具（情報・再生・全画面）がもう 1 本。
                ファイルの道具・ごみ箱・キーの一覧は地を持たない控えめな丸——使う回数が少ない */}
            {viewerItem && viewerItem.id >= 0 && (
              <span className="tool-group">
                <button
                  className={"viewer-tool fav-tool" + (viewerItem.favorite ? " on" : "")}
                  title={t.viewerFavorite} id="pk-viewer-favorite" data-testid="viewer-favorite"
                  aria-pressed={viewerItem.favorite}
                  onClick={() => favoriteViewer(viewerItem)}
                >
                  {/* 付けた瞬間だけ弾む（toolPop。付けた写真の id と番号で作り直して、動きを1回だけ走らせる） */}
                  <Icon
                    key={toolPop?.kind === "fav" && toolPop.id === viewerItem.id ? toolPop.seq : "rest"}
                    name="star"
                    size={20}
                    className={
                      viewerItem.favorite
                        ? "filled" + (toolPop?.kind === "fav" && toolPop.id === viewerItem.id ? " pop" : "")
                        : undefined
                    }
                  />
                </button>
                <button
                  className={"viewer-tool" + (viewerItem.picked ? " picked" : "")}
                  title={viewerItem.picked ? t.viewerUnpick : t.viewerPick} id="pk-viewer-pick" data-testid="viewer-pick"
                  onClick={() => pickViewer(viewerItem, !viewerItem.picked)}
                >
                  <Icon
                    key={toolPop?.kind === "pick" && toolPop.id === viewerItem.id ? toolPop.seq : "rest"}
                    name="flag"
                    size={20}
                    className={
                      viewerItem.picked
                        ? "filled" + (toolPop?.kind === "pick" && toolPop.id === viewerItem.id ? " pop" : "")
                        : undefined
                    }
                  />
                </button>
                {/* マウスだけで選別する人の✕（ゲート2のP3）。隣の🗑と違って
                    **この場では何も消えない**——閉じるときに関所へ集まる */}
                <button
                  className={
                    "viewer-tool reject-tool" +
                    (rejected.has(viewerItem.id) ? " rejecting" : "")
                  }
                  title={t.viewerReject} id="pk-viewer-reject" data-testid="viewer-reject"
                  aria-pressed={rejected.has(viewerItem.id)}
                  onClick={() => rejectTool(viewerItem)}
                >
                  <Icon name="close" size={20} />
                </button>
              </span>
            )}
            <span className="tool-group">
              <button
                className={"viewer-tool" + (showExif ? " on" : "")}
                title={t.viewerExif} id="pk-viewer-info" data-testid="viewer-info"
                aria-pressed={showExif}
                onClick={() => setShowExif((s) => !s)}
              >
                <Icon name="info" size={20} />
              </button>
              <button
                className={"viewer-tool" + (playing ? " on" : "")}
                title={t.viewerSlideshow} id="pk-viewer-slideshow" data-testid="viewer-slideshow"
                aria-pressed={playing}
                onClick={() => setPlaying((p) => !p)}
              >
                <Icon name={playing ? "pause" : "play"} size={20} className={playing ? undefined : "filled"} />
              </button>
              {/* 動画の繰り返し（videoRepeat.ts）。押すたびに オフ → すべて → 1本。再生リストが無いと オフ ⇔ 1本 */}
              {viewerItem?.is_video && (
                <button
                  className={"viewer-tool" + (videoRepeat !== "off" ? " on" : "")}
                  title={
                    videoRepeat === "all"
                      ? t.viewerRepeatAll
                      : videoRepeat === "one"
                        ? t.viewerRepeatOne
                        : t.viewerRepeatOff
                  }
                  id="pk-viewer-repeat" data-testid="viewer-repeat"
                  aria-pressed={videoRepeat !== "off"}
                  onClick={cycleVideoRepeat}
                >
                  <Icon name={videoRepeat === "one" ? "repeatOne" : "repeat"} size={20} />
                </button>
              )}
              <button
                className={"viewer-tool" + (anyFullscreen ? " on" : "")}
                title={t.viewerFullscreen} id="pk-viewer-fullscreen" data-testid="viewer-fullscreen"
                aria-pressed={anyFullscreen}
                onClick={toggleFullscreen}
              >
                <Icon name={anyFullscreen ? "fullscreenExit" : "fullscreen"} size={20} />
              </button>
            </span>
            {/* 控えめな道具は狭く並べる（塊どうしの間より詰める） */}
            <span className="quiet-tools">
              {/* 抽出（Issue #13）。**「書き出し」の隣ではなくここに置く**——
                  書き出しは選んだぶんをフォルダへ運ぶ一覧側の機能で、これは
                  「いま見えている1枚」の道具である。出るのは絵が出ているときだけ
                  （[`canExtract`]） */}
              {viewerItem && canCopyImage && (
                <button
                  className="viewer-tool quiet"
                  title={t.extractCopy(modKey("C"))} id="pk-viewer-copy" data-testid="viewer-copy"
                  disabled={extracting}
                  onClick={() => void copyViewerImage(viewerItem)}
                >
                  <Icon name="copy" size={20} />
                </button>
              )}
              {viewerItem && canExtract && (
                <button
                  className="viewer-tool quiet"
                  title={t.extractSave(modKey("S"))} id="pk-viewer-save" data-testid="viewer-save"
                  disabled={extracting}
                  onClick={() => void saveViewerImage(viewerItem)}
                >
                  <Icon name="save" size={20} />
                </button>
              )}
              {viewerItem && (
                <button
                  className="viewer-tool quiet"
                  title={t.menuReveal} id="pk-viewer-reveal" data-testid="viewer-reveal"
                  onClick={() => revealInFolder(viewerItem.id).catch((e) => fail(errText(e)))}
                >
                  <Icon name="folder" size={20} />
                </button>
              )}
              {/* ビューアだけの窓から、ふつうの窓（一覧）へ（2026-11-15 利用者「一覧も起動できるように」） */}
              {viewerOnly && (
                <button
                  className="viewer-tool quiet"
                  title={t.viewerShowLibrary} id="pk-viewer-show-library" data-testid="viewer-show-library"
                  onClick={() => {
                    setViewerOnly(false);
                    requestCloseViewer();
                  }}
                >
                  <Icon name="grid" size={20} />
                </button>
              )}
              {viewerItem && viewerItem.id >= 0 && (
                <button
                  className="viewer-tool quiet danger"
                  title={t.menuDelete} id="pk-viewer-delete" data-testid="viewer-delete"
                  onClick={() => onDelete(viewerTargets(viewerItem))}
                >
                  <Icon name="trash" size={20} />
                </button>
              )}
              <button
                className="viewer-tool quiet"
                title={t.shortcutsTitle} id="pk-viewer-shortcuts" data-testid="viewer-shortcuts"
                onClick={() => setShortcutsOpen(true)}
              >
                <Icon name="help" size={20} />
              </button>
            </span>
          </div>
          {hasPrev && (
            <button
              className="viewer-nav prev"
              title={t.viewerPrev} id="pk-viewer-prev" data-testid="viewer-prev"
              onClick={(e) => {
                e.stopPropagation();
                moveViewer(-1);
              }}
            >
              <Icon name="chevronPrev" size={24} className="flip-rtl" />
            </button>
          )}
          {hasNext && (
            <button
              className="viewer-nav next"
              title={t.viewerNext} id="pk-viewer-next" data-testid="viewer-next"
              onClick={(e) => {
                e.stopPropagation();
                moveViewer(1);
              }}
            >
              <Icon name="chevronNext" size={24} className="flip-rtl" />
            </button>
          )}
        </div>
      )}
      <ImportWizard
        open={wizardOpen}
        // **待たされて出た面だけ、出た直後の `Esc` を受けない**（あちらのキーの節）
        graceOnOpen={wizardFromPending}
        // **`Esc` を、手前の物へ譲らせる**（あちらのキーの節）。
        //
        // 関所（350）はこの面より手前。**設定も手前である**——同じ 200 だが、
        // **描かれる順でこの面より後**なので上に乗る。
        //
        // **設定を畳ませるのではなく、ウィザードに譲らせる**（2026-09-08）。
        // 畳ませると**設定の閉じる道が走り、打ちかけの自由記述が確定してしまう**
        // ——**カードを挿しただけで、書きかけのフォルダ構成が保存される**のは
        // 行き過ぎである（あれは数千枚の行き先を決める設定で、後から直しにくい）
        yieldEsc={rejectGate !== null || settingsOpen}
        onClose={() => setWizardOpen(false)}
        drives={drives}
        config={config}
        startPath={wizardStart}
        startNonce={wizardNonce}
        onImported={onImported}
        onError={onWizardError}
        onConfigChanged={refreshRoots}
      />
      <SettingsDialog
        open={settingsOpen}
        focusSection={settingsFocus}
        // **関所が立ったら畳ませる**（2026-09-08）。開けない向きは
        // [`openSettingsBySecondDoor`] が見ているが、**逆向きがある**——
        // **設定を開いたまま窓の × を押す**と、✕の印が残っていれば関所が立つ。
        // 関所は `z-index: 350` で**設定より手前**なので、面は見えない場所に残り、
        // **`Esc` の1押し目がその面に吸われて関所に届かない**（押した人には
        // 「Esc が効かない」に見える）。
        //
        // **`settingsOpen` をこちらで倒さない**のは、**閉じる道が向こうに1本ある**
        // からである（自由記述の確定がぶら下がっている）。**畳めと言うだけにする。**
        dismiss={rejectGate !== null}
        importWaiting={importWaiting}
        onClose={() => setSettingsOpen(false)}
        config={config}
        onConfigChanged={refreshRoots}
        onError={onWizardError}
      />
      <ContextMenu
        pos={menu?.pos ?? null}
        items={
          menu
            ? menu.apps
              ? appMenuItems(menu.item, menu.apps)
              : menuItemsFor(menu.item, menu.files, menu.markFiles, menu.pos).filter(
                  // ライブラリの外の写真（負の id）は、ファイルだけで済むものに限る（印・回転・削除・情報は記録が要る）
                  (m) =>
                    menu.item.id >= 0 ||
                    /^(open|open-with-.*|os-.*|reveal|more-options|copy-image|print)$/.test(m.id ?? ""),
                )
            : []
        }
        onClose={() => setMenu(null)}
      />
      {infoFor !== null && <FileInfoDialog ids={infoFor} onClose={() => setInfoFor(null)} />}
      {printFor !== null && (
        <PrintDialog
          onClose={() => setPrintFor(null)}
          onPrint={(fit: PrintFit) => {
            const item = printFor;
            setPrintFor(null);
            // 一覧からは状態の1行でも言う（「コピーしています…」と同じ。ビューアはカーソルだけ）
            const fromGrid = viewerItemIdRef.current !== item.id;
            if (fromGrid) setStatus(t.printPreparing);
            printPhoto(printSrc(item.id, item.mtime_ms, item.rev), fit)
              .catch((e) => fail(errText(e instanceof Error ? e.message : e)))
              .finally(() => {
                if (fromGrid) setStatus((s) => (s === t.printPreparing ? "" : s));
              });
          }}
        />
      )}
      {printSheetFor !== null && (
        <PrintDialog
          sheetCount={printSheetFor.items.length}
          onClose={() => setPrintSheetFor(null)}
          onPrint={(fit: PrintFit, layout?: SheetLayout) => {
            const { items, left } = printSheetFor;
            setPrintSheetFor(null);
            if (!layout) return;
            printSheet(items, fit, layout, (done, total) =>
              setStatus(t.printPreparingN(done, total)),
            )
              .then((done) => {
                // ほかの印刷を準備中で受け付けなかった（その印刷の進み具合の行は消さない）
                if (done === null) return;
                setStatus("");
                const skipped = done.skipped + left;
                if (skipped > 0) fail(t.printSkipped(skipped));
              })
              .catch((e) => {
                setStatus("");
                fail(errText(e instanceof Error ? e.message : e));
              });
          }}
        />
      )}
      <ContextMenu
        pos={calMenu?.pos ?? null}
        items={
          calMenu
            ? [
                {
                  id: "calendar-send-month",
                  label: t.calendarSendMonth,
                  run: () => {
                    const base = calMenu.year * 10000 + calMenu.month * 100;
                    sendDaysToGoogle(base + 1, base + 31).catch((e) => fail(errText(e)));
                  },
                },
                {
                  id: "calendar-send-year",
                  label: t.calendarSendYear(year(calMenu.year)),
                  run: () => {
                    const base = calMenu.year * 10000;
                    sendDaysToGoogle(base + 101, base + 1231).catch((e) => fail(errText(e)));
                  },
                },
              ]
            : []
        }
        onClose={() => setCalMenu(null)}
      />
      {/* ショートカット一覧（`?` / `F1`）。キーを覚えていなくても、
          いま押せるものがその場で分かるように出す */}
      {/* 関所（0.2 ③）。**顔を見てから確定する**——文字だけの
          「200枚をゴミ箱へ移動しますか？」では、何が消えるのか押す瞬間に
          確かめられない。ここは自前のDOMなので、`window.confirm` が無言で
          trueを返す罠（2026-08-16）には当たらない */}
      {rejectGate && (
        <div
          className="reject-gate-backdrop"
          onClick={() => {
            if (!trashing) setRejectGate(null);
          }}
        >
          <div
            className="reject-gate"
            role="dialog"
            aria-label={t.rejectGateTitle(rejected.size)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reject-gate-head">
              <h2>{t.rejectGateTitle(rejected.size)}</h2>
              {/* 逃げ道が見えていることが、不安感を消す要 */}
              <p>{t.rejectGateNote}</p>
            </div>
            <div className="reject-gate-grid">
              {[...rejected.values()].map((item) => (
                <div className="reject-cell" key={item.id}>
                  {item.has_thumb ? (
                    <img
                      src={thumbSrc(item)}
                      alt={item.file_name}
                      title={item.file_name}
                      // **飾りではなく崖対策**（0.2 ①の予算）。96pxで出しても
                      // デコードは512pxの実寸で走るので、200枚を一度に開くと
                      // 約140MiB。見えているぶんだけに絞る
                      loading="lazy"
                      draggable={false}
                    />
                  ) : (
                    <span className="strip-blank" />
                  )}
                  <button
                    className="reject-restore"
                    onClick={() => markReject(item, false)}
                    disabled={trashing}
                  >
                    {t.rejectGateRestore}
                  </button>
                </div>
              ))}
            </div>
            <div className="reject-gate-actions">
              {/* 初期フォーカスは**安全側**。Enter連打は「戻る」に落ちる */}
              <button autoFocus onClick={() => setRejectGate(null)} disabled={trashing}>
                {t.rejectGateBack}
              </button>
              {rejectGate.closeAfter && (
                <button
                  className="quiet"
                  onClick={() => {
                    setRejected(new Map());
                    setRejectGate(null);
                    finishGate(rejectGate);
                  }}
                  disabled={trashing}
                >
                  {t.rejectGateDiscard}
                </button>
              )}
              <button
                className="danger"
                onClick={() => void confirmTrash()}
                disabled={trashing || fileOpRunning}
              >
                {trashing
                  ? t.rejectGateTrashing(
                      trashProgress?.done ?? 0,
                      trashProgress?.total ?? rejected.size,
                    )
                  : t.rejectGateConfirm(rejected.size)}
              </button>
            </div>
          </div>
        </div>
      )}
      {shortcutsOpen && (
        <div
          className="shortcuts-backdrop"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="shortcuts"
            role="dialog"
            aria-label={t.shortcutsTitle}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shortcuts-head">
              <h2>{t.shortcutsTitle}</h2>
              <button
                className="shortcuts-close"
                title={t.close}
                onClick={() => setShortcutsOpen(false)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
            <div className="shortcuts-cols">
              {t.shortcutGroups.map((group) => (
                <section key={group.title}>
                  <h3>{group.title}</h3>
                  <dl>
                    {group.keys.map(([key, what]) => (
                      <div key={key + what}>
                        <dt>
                          {key.split(" / ").map((k, i) => (
                            <span key={k}>
                              {i > 0 && <span className="shortcut-or"> / </span>}
                              {/* 札は左→右（`⌘K`・`Ctrl+,`）。訳した語が混ざる札（`Shift + نقر`）だけ、
                                  右→左の言語の文字があればそちらの向きで読む（App.css の kbd） */}
                              <kbd dir={hasRtlText(k) ? "rtl" : undefined}>{k}</kbd>
                            </span>
                          ))}
                        </dt>
                        <dd>{what}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
      <Palette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        summary={summary}
        cameras={cameras}
        onJumpDay={openDay}
        onSearch={runSearch}
        actions={paletteActions}
      />
    </div>
  );
}
