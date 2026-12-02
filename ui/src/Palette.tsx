import { useEffect, useMemo, useRef, useState } from "react";
import { calendarYear } from "./i18n/plural.ts";
import { type Camera, type DaySummary } from "./api";
import { formatDayKey, t } from "./i18n";
import { actionMatch, exactlyIn, orderSearchAndActions } from "./paletteOrder";
import { fold } from "./textFold";
import { asciiDigits } from "./direction";
import { Icon, type IconName } from "./Icon";

/** パレットの1候補。実行するとパレットは閉じる */
export type PaletteItem = {
  /** 種別ごとの見出し（グループ表示用） */
  group: string;
  label: string;
  hint?: string;
  icon: IconName;
  /** 塗りの形で描く（★・⚑ の棚は「付いている」もの。輪郭だけは「付いていない」の意味になる） */
  iconFilled?: boolean;
  /** 英語の名前（操作だけ。今の言語が英語でなくても、英語で打てば当たる。`paletteOrder.ts`） */
  alias?: string;
  run: () => void;
};

export type PaletteProps = {
  open: boolean;
  onClose: () => void;
  /** タイムラインの骨組み（日付ジャンプの候補元） */
  summary: DaySummary[];
  cameras: Camera[];
  /** 日付ジャンプ */
  onJumpDay: (dayKey: number) => void;
  /** 検索を実行する（検索ボックスへ流し込む） */
  onSearch: (query: string) => void;
  /** アプリ操作（再スキャン等） */
  actions: PaletteItem[];
};

/** 候補の最大件数（種別ごと）。多すぎると選ぶのが遅くなる */
const MAX_PER_GROUP = 6;

/**
 * ⌘K / Ctrl+K のコマンドパレット。
 *
 * 「打ちながら決める」ための入口をひとつにまとめる:
 * 日付ジャンプ・カメラ絞り込み・全文検索・アプリ操作を同じ場所から実行できる。
 * 候補はすべて**すでにメモリにある骨組み（summary / cameras）**から作るので、
 * 打鍵ごとのIPCは発生しない（＝止まらない）。
 */
export default function Palette({
  open,
  onClose,
  summary,
  cameras,
  onJumpDay,
  onSearch,
  actions,
}: PaletteProps) {
  const [input, setInput] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 開くたびに入力を空へ戻し、フォーカスを当てる
  useEffect(() => {
    if (!open) return;
    setInput("");
    setCursor(0);
    // マウント直後はまだ描画されていないので次フレームで当てる
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = input.trim();
    // アラビア語の配列の数字（`٢٠١٩`）も日付として読む（direction.ts）。打った字はそのまま残す——
    // 見出し（地域の数字）との照合と、検索に渡す語には元の字を使う
    const dateQ = asciiDigits(q);
    const folded = fold(q);
    const out: PaletteItem[] = [];

    // 1. 日付ジャンプ: 「2019」「2019年8」「8月11」等の部分一致
    if (q) {
      // 数字と年月日だけを含む入力を日付候補として扱う（"沖縄"では日付を出さない）
      const dateish = /^[0-9年月日/\-. ]+$/.test(dateQ);
      if (dateish) {
        const digits = dateQ.replace(/[^0-9]/g, "");
        for (const day of summary) {
          if (out.length >= MAX_PER_GROUP) break;
          if (day.day_key <= 0) continue; // 「読み込み中」の束は日付ではない
          const key = String(day.day_key);
          // 画面の暦の年でも引く（タイ語は仏暦: `2562-08` を打つ。`plural.ts` の `calendarYear`）
          const shownKey = String(calendarYear(Math.floor(day.day_key / 10000))) + key.slice(4);
          const label = formatDayKey(day.day_key);
          if (key.startsWith(digits) || shownKey.startsWith(digits) || label.includes(q)) {
            out.push({
              group: t.paletteGroupJumpDate,
              icon: "calendar",
              label,
              hint: t.photosCount(day.count),
              run: () => onJumpDay(day.day_key),
            });
          }
        }
      }
    } else {
      // 入力前は直近の日を出す（「とりあえず開く」を最短にする）
      for (const day of summary.filter((d) => d.day_key > 0).slice(0, 3)) {
        out.push({
          group: t.paletteGroupRecentDays,
          icon: "calendar",
          label: formatDayKey(day.day_key),
          hint: t.photosCount(day.count),
          run: () => onJumpDay(day.day_key),
        });
      }
    }

    // 2. カメラで絞り込む
    const cameraHits = cameras
      .filter((c) => !q || fold(c.name).includes(folded))
      .slice(0, MAX_PER_GROUP);
    for (const cam of cameraHits) {
      out.push({
        group: t.paletteGroupCameras,
        icon: "camera",
        label: cam.name,
        hint: t.photosCount(cam.count),
        // 名前に空白を含むので引用符でくくる
        run: () => onSearch(`camera:"${cam.name}"`),
      });
    }

    // 3・4. 全文検索（入力があれば必ず候補に出す）とアプリ操作。打った語が操作の名前に
    // 当たれば操作を検索より上に出す（`paletteOrder.ts`。2026-10-07 利用者決定）
    const search: PaletteItem | null = q
      ? {
          group: t.paletteGroupSearch,
          icon: "search",
          label: t.paletteSearchFor(q),
          hint: t.paletteSearchHint,
          run: () => onSearch(q),
        }
      : null;
    out.push(
      ...orderSearchAndActions(
        search,
        actions,
        (a) => actionMatch(a.label, q, a.alias),
        (a) => exactlyIn(a.label, q, a.alias),
      ),
    );
    return out;
  }, [input, summary, cameras, actions, onJumpDay, onSearch]);

  // 候補が入れ替わったら選択位置を範囲内へ収める
  useEffect(() => {
    setCursor((c) => Math.min(c, Math.max(0, items.length - 1)));
  }, [items.length]);

  // 選択中の候補を可視範囲へスクロールする
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-idx="${cursor}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  // 候補の並びの id は固定（`useId` の「:r2:」は開いた順で番号が変わり、AutomationId に出る。pictkura-dev #65）
  const listId = "pk-palette-list";
  if (!open) return null;

  const run = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  let lastGroup = "";
  return (
    <div className="palette-backdrop" onClick={onClose}>
      <div
        className="palette"
        role="dialog"
        aria-label={t.commandPalette}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 入力欄と候補の並びは combobox と listbox（矢印で動かす候補を、読み上げにも今の1つとして渡す） */}
        <input
          ref={inputRef}
          className="palette-input"
          id="pk-palette-input"
          data-testid="palette-input"
          placeholder={t.paletteInput}
          role="combobox"
          aria-label={t.paletteInput}
          aria-expanded={items.length > 0}
          aria-controls={listId}
          aria-activedescendant={items.length > 0 ? `${listId}-${cursor}` : undefined}
          aria-autocomplete="list"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            // 打ち直したら先頭へ戻す——候補の並びが変わるので、前の位置のままだと Enter が
            // 別の候補（検索のつもりが操作）を走らせる（ゲート2）
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCursor((c) => (items.length ? (c + 1) % items.length : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setCursor((c) =>
                items.length ? (c - 1 + items.length) % items.length : 0,
              );
            } else if (e.key === "Enter") {
              // 変換の確定の Enter では走らせない（日本語入力。先頭が操作になりうるので。ゲート2）
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              run(items[cursor]);
            } else if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
        />
        <div className="palette-list" ref={listRef} role="listbox" id={listId} aria-label={t.commandPalette}>
          {items.length === 0 && (
            <div className="palette-empty">{t.paletteNoResults}</div>
          )}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <div key={`${item.group}-${item.label}-${i}`}>
                {header && (
                  <div className="palette-group" role="presentation">
                    {header}
                  </div>
                )}
                <div
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === cursor}
                  data-idx={i}
                  className={"palette-item" + (i === cursor ? " active" : "")}
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => run(item)}
                >
                  <span className="palette-icon" aria-hidden="true"><Icon name={item.icon} className={item.iconFilled ? "filled" : undefined} /></span>
                  <span className="palette-label">{item.label}</span>
                  {item.hint && <span className="palette-hint">{item.hint}</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <kbd>↑</kbd>
          <kbd>↓</kbd> {t.paletteSelect}　<kbd>Enter</kbd> {t.paletteRun}　<kbd>Esc</kbd>{" "}
          {t.paletteCloseHint}
        </div>
      </div>
    </div>
  );
}
