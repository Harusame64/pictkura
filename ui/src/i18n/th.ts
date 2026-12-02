/**
 * タイ語の辞書。キーの正は `ja.ts`——抜けや余りがあればコンパイルエラーになる。
 *
 * **タイの標準語で書く。** 語は発明せず、既にタイで使われているものへ合わせる:
 *
 * - **文体は Windows・macOS のタイ語と同じ、文末詞（ครับ / ค่ะ）を付けない中立の書き言葉**。
 *   釦は動詞だけ（`ลบ`・`บันทึก`・`ยกเลิก`）。お願いは `โปรด` を付けずに動詞から始める
 * - **⚑ は `ปักธง`**（旗を立てる）、**複数選択は `เลือก`**（Windows・Apple の Select）。
 *   ✕ は **`คัดทิ้ง`**（捨てる側へ選り分ける＝ボツの候補）。種類の絞り込みは Apple の `ชนิด`
 * - **OSの用語は引いてくる**。Apple の th（loctable で確認）: `ยกเลิก`・`ลบ`・`การตั้งค่า…`・`บันทึก`・
 *   `คัดลอก`・`เต็มหน้าจอ`・`เปิดด้วย`・`เอกสาร`・`นำเข้า`・`ส่งออก`・`รายการโปรด`・`สไลด์โชว์`・
 *   `เลือกทั้งหมด`・`หมุนซ้าย` / `หมุนขวา`・`หน้าต่างลอย`（PiP）・`เล่นวน`・macOS の
 *   `การตั้งค่าระบบ → ความเป็นส่วนตัวและความปลอดภัย`。Windows の th: `ถังรีไซเคิล`・`การเล่นอัตโนมัติ`・
 *   `ตัวสำรวจไฟล์`・`ภาพขนาดย่อ`・`เปิดตำแหน่งไฟล์`・OneDrive の `ออนไลน์เท่านั้น`。
 *   Microsoft Store の名（th-TH の店のページで確かめた）: `ส่วนขยายรูปภาพ HEIF`・`ส่วนขยายวิดีโอ HEVC`
 * - **ゴミ箱は Windows の `ถังรีไซเคิล`**——macOS は `ถังขยะ` だが、配布の主戦場が Windows なので1つの語に揃える
 *   （韓国語の `인쇄`・ハンガリー語の `Lomtár` と同じ判断）
 * - **送り出しは `โฟลเดอร์ขาออก`、書き出しは `ส่งออก`**——Apple の Export が `ส่งออก` なので、送り出しに
 *   `ส่งออก` を使うと2つがぶつかる。ja が「送り出し」と「書き出し」を分けるのと同じく割る
 * - **金額は言わない**（`แบบเสียเงิน`）。ja の「数百円」をバーツに直さない
 * - **確認画面の取消は `ยกเลิก`**（AppKit の Cancel。違うと macOS で Esc が効かない）
 * - 引用符は `“…”`
 *
 * **単複は無い**（`NO_PLURAL`）。数は類別詞と並べる: 写真は `${n} รูป`、件は `${n} รายการ`。
 *
 * **語の間に空白を置かない。** 空白は句や文の切れ目にだけ置く（タイ語の書き方）。折り返しは WebView が
 * 辞書（ICU）で語の境を探すので、長い文でも語の途中では切れない。
 *
 * **年は仏暦**（2019 年 → 2562）。日付は `Intl` が、帯や検索の候補の年は `plural.ts` の `year()` が仏暦で書く。
 * 検索はどちらの年も受ける（`year:2562` も `year:2019` も同じ日に当たる）ので、案内は仏暦で書く。
 * ファイル名・取り込みのフォルダ名は西暦のまま（ファイルはどの言語でも同じ名前にする）。
 */
import { folderExample } from "./folderExample.ts";
import { num } from "./plural.ts";
import type { Dict } from "./ja.ts";

export const th: Dict = {
  appName: "pictkura",
  viewThumbnails: "ภาพขนาดย่อ",
  viewCalendar: "ปฏิทิน",
  searchPlaceholder: "ค้นหา (ชื่อไฟล์ โฟลเดอร์ กล้อง 2562-08 year:2562)",
  searchClear: "ล้างการค้นหา (Esc)",
  commandPalette: "จานคำสั่ง",
  importFromUsb: "นำเข้าจาก USB",
  rescan: "อ่านใหม่",
  size: "ขนาด",
  packDays: "รวมวันที่มีรูปน้อยไว้ในแถวเดียว",
  itemsCount: (n: number) => `${num(n)} รายการ`,
  navPlaces: "ตำแหน่งของรูปภาพ",
  navAllPhotos: "รูปภาพทั้งหมด",
  navFavorites: "★ รายการโปรด",
  navPicked: "⚑ ที่ปักธงไว้",
  navOutgoing: "โฟลเดอร์ขาออก",
  outgoingGuide:
    "ระบุโฟลเดอร์ขาออกนี้ในแอปของบริการรูปภาพ ให้เป็นโฟลเดอร์ที่จะสำรองข้อมูล (ซิงค์) หลังจากนั้นทุกครั้งที่นำเข้า บริการจะรับรูปภาพที่วางไว้ที่นี่ไป หากใช้ Google Photos: เพิ่มโฟลเดอร์นี้ด้วย “สำรองข้อมูลโฟลเดอร์” ใน Google Photos",
  navKinds: "ชนิด",
  kindAll: "ทั้งหมด",
  kindPhoto: "รูปภาพ",
  kindRaw: "RAW",
  kindVideo: "วิดีโอ",
  shortcutsTitle: "แป้นพิมพ์ลัด (?)",
  keyCtrl: "Ctrl",
  actionShortcuts: "แสดงแป้นพิมพ์ลัด",
  shortcutGroups: [
    {
      title: "รายการ",
      keys: [
        ["Ctrl+K / ⌘K", "จานคำสั่ง (ไปยังวันที่หรือกล้อง ค้นหา นำเข้า)"],
        ["Ctrl+, / ⌘,", "เปิดการตั้งค่า (เหมือนปุ่มเฟืองบนแถบเครื่องมือ)"],
        ["Ctrl+A / ⌘A", "เลือกทุกรูปที่ตรงกับการค้นหาและตัวกรอง"],
        ["Shift + คลิก", "เลือกตั้งแต่รูปที่คลิกล่าสุดถึงรูปนี้"],
        ["Ctrl + คลิก", "เลือกหรือเลิกเลือกทีละรูป (บน macOS ใช้ ⌘ + คลิก)"],
        ["คลิกที่วันที่", "เลือกทั้งวัน (คลิกอีกครั้งเพื่อเลิกเลือก)"],
        ["Esc", "เลิกเลือก"],
      ],
    },
    {
      title: "ดูรูปแบบเต็ม",
      keys: [
        ["← / →", "รูปก่อนหน้า / ถัดไป"],
        ["P", "ปักธง (⚑) ตามค่าเริ่มต้นจะไปยังรูปถัดไป"],
        ["X", "ทำเครื่องหมายคัดทิ้ง (✕) เมื่อปิดจะย้ายไปถังรีไซเคิลพร้อมกัน"],
        ["U", "ยกเลิกการคัด (เอา ⚑ และ ✕ ออก)"],
        ["Ctrl+C / ⌘C", "คัดลอกภาพที่แสดงอยู่ไปยังคลิปบอร์ด"],
        ["Ctrl+S / ⌘S", "บันทึกภาพที่แสดงอยู่เป็นไฟล์"],
        ["Ctrl+P / ⌘P", "พิมพ์รูปที่แสดงอยู่"],
        ["Ctrl+1–3 / ⌘1–3", "เปิดด้วยแอปลำดับที่ 1–3 ใน “เปิดด้วย” ของเมนูคลิกขวา"],
        ["F", "เพิ่มหรือเอาออกจากรายการโปรด (★)"],
        ["I", "ข้อมูลไฟล์และการถ่าย (กล้อง เลนส์ รูรับแสง ความเร็วชัตเตอร์ ISO ทางยาวโฟกัส GPS)"],
        ["Space", "สไลด์โชว์ สำหรับวิดีโอคือเล่น / หยุดพัก"],
        ["1 / 0", "1 สลับระหว่างขนาดจริง 100% ⇔ พอดีหน้าจอ ส่วน 0 กลับไปพอดีหน้าจอเสมอ"],
        ["L", "เล่นวนวิดีโอ (ปิด → ทุกวิดีโอ → วิดีโอนี้)"],
        ["Shift+← / →", "วิดีโอ: ย้อนกลับหรือข้ามไป 5 วินาที"],
        ["↑ / ↓", "วิดีโอ: เพิ่มหรือลดระดับเสียง"],
        ["M", "วิดีโอ: ปิดหรือเปิดเสียง"],
        ["F11", "เต็มหน้าจอ"],
        ["Esc", "ปิด"],
      ],
    },
    {
      title: "เมาส์ (ดูรูปแบบเต็ม)",
      keys: [
        ["ดับเบิลคลิก", "ขนาดจริง 100% ⇔ พอดีหน้าจอ"],
        ["ล้อเมาส์", "ขยาย / ย่อ"],
        ["ลาก", "เลื่อนภาพขณะขยาย"],
        ["คลิกขวา", "เมนู (เปิด คัดลอก หมุน พิมพ์ ข้อมูล ลบ ฯลฯ)"],
        ["คลิกแถบด้านล่าง", "ข้ามไปยังรูปก่อนหน้าหรือถัดไป"],
      ],
    },
  ] as { title: string; keys: [string, string][] }[],
  navCameras: "กล้องและสื่อ",
  navLibraryFolders: "โฟลเดอร์คลังภาพ",
  navDrives: "ไดรฟ์",
  navAddFolder: "เพิ่มโฟลเดอร์",
  add: "เพิ่ม",
  browse: "เลือกหา…",
  addFolderPlaceholder: folderExample("ตัวอย่าง: ", "user"),
  pickLibraryFolder: "เลือกโฟลเดอร์ที่จะเพิ่มลงในคลังภาพ",
  showMore: (n: number) => `อีก ${num(n)}`,
  collapse: "แสดงน้อยลง",
  photosCount: (n: number) => `${num(n)} รูป`,
  memoriesTitle: (years: number) => `วันนี้เมื่อ ${num(years)} ปีก่อน`,
  viewerFavorite: "รายการโปรด (F)",
  viewerShowLibrary: "แสดงในรายการ",
  viewerPick: "ปักธง (P)",
  viewerUnpick: "เอาธงออก (U)",
  viewerPicked: "รูปที่ปักธงไว้",
  judgeFav: "รายการโปรด",
  judgeUnfav: "เอาออกจากรายการโปรดแล้ว",
  judgePick: "ปักธงแล้ว",
  judgeUnflag: "ยกเลิกการคัดแล้ว",
  viewerReject: "คัดทิ้ง (X)",
  viewerRejected: "คัดทิ้งไว้",
  favoriteMark: "รายการโปรด",
  viewerMutedHint: "ปิดเสียงอยู่ — คลิกเพื่อเปิดเสียง",
  rejectChip: (n: number) => `✕ ${num(n)}`,
  rejectChipTitle: "ตรวจดูรูปที่คัดทิ้ง",
  rejectGateTitle: (n: number) => `ย้าย ${num(n)} รูปไปยังถังรีไซเคิล`,
  rejectGateNote: "กู้คืนได้จากถังรีไซเคิล (เมื่อกู้คืนแล้ว รูปจะกลับมาในรายการด้วย)",
  rejectGateRestore: "เก็บไว้",
  rejectGateBack: "ย้อนกลับ",
  rejectGateDiscard: "ปิดโดยไม่ย้าย",
  rejectGateConfirm: (n: number) => `ย้าย ${num(n)} รูปไปถังรีไซเคิล`,
  rejectGateTrashing: (done: number, total: number) =>
    `กำลังย้าย… (${num(done)} / ${num(total)})`,
  updateFound: (v: string) => `มีเวอร์ชันใหม่: ${v}`,
  updateOpenPage: "เปิดหน้าดาวน์โหลด",
  updateLater: "ภายหลัง",
  updateCheckNow: "ตรวจหาการอัปเดต",
  updateChecking: "กำลังตรวจสอบ…",
  updateUpToDate: "นี่คือเวอร์ชันล่าสุดแล้ว",
  updateFailed: "ตรวจสอบไม่สำเร็จ",
  updateOnStart: "ตรวจหาเวอร์ชันใหม่เมื่อเริ่มแอป",
  updateOnStartNote:
    "ถามชื่อเวอร์ชันล่าสุดจาก GitHub (วันละครั้ง) ไม่ส่งรูปภาพหรือชื่อไฟล์ใดๆ ถ้าปิดไว้ แอปจะไม่ใช้เครือข่ายเลย ยกเว้นเมื่อคลิก “ตรวจหาการอัปเดต” ด้านบน",
  viewerSlideshow: "สไลด์โชว์ (Space)",
  extractSave: (key: string) => `บันทึกภาพเป็นไฟล์ (${key})`,
  extractCopy: (key: string) => `คัดลอกภาพไปยังคลิปบอร์ด (${key})`,
  extractSaveTitle: "ตำแหน่งที่จะบันทึกภาพ",
  extractFilter: "ภาพ",
  extractSaved: "บันทึกแล้ว",
  extractCopied: "คัดลอกแล้ว",
  extractCopying: "กำลังคัดลอก…",
  extractFailed: "ดึงภาพออกมาไม่ได้",
  extractSameFile: "เขียนทับไฟล์ต้นฉบับไม่ได้",
  viewerExif: "ข้อมูลการถ่าย (I)",
  viewerFullscreen: "เต็มหน้าจอ (F11)",
  viewerRepeatOff: "เล่นวน: ปิด (L)",
  viewerRepeatAll: "เล่นวน: ทุกวิดีโอ (L)",
  viewerRepeatOne: "เล่นวน: วิดีโอนี้ (L)",
  videoPlay: "เล่น (Space)",
  videoPause: "หยุดพัก (Space)",
  videoBack: (n: number) => `ย้อนกลับ ${num(n)} วินาที`,
  videoForward: (n: number) => `ข้ามไป ${num(n)} วินาที`,
  videoSeek: "ตำแหน่งการเล่น",
  videoMute: "ปิดเสียง (M)",
  videoUnmute: "เปิดเสียง (M)",
  videoVolume: "ระดับเสียง (↑ / ↓)",
  videoSpeed: "ความเร็วในการเล่น",
  videoSpeedNormal: "ปกติ",
  videoPip: "หน้าต่างลอย",
  viewerClose: "ปิด (Esc)",
  viewerPrev: "ก่อนหน้า (←)",
  viewerNext: "ถัดไป (→)",
  viewerFitToScreen: "พอดีหน้าจอ (0)",
  viewerActualSize: "ขนาดจริง 100% (1) — หรือดับเบิลคลิก",
  actualSizeBadge: "1:1",
  videoUnsupported: "เล่นรูปแบบนี้ในแอปไม่ได้",
  fileMissing: "ไม่พบไฟล์นี้ (อาจถอดไดรฟ์ USB หรือการ์ด SD ออก หรือไฟล์ถูกย้ายหรือลบไปแล้ว)",
  fileUnreachable: "เปิดไฟล์นี้ไม่ได้ (ไดรฟ์ยังไม่พร้อม หรือไม่ได้รับสิทธิ์เข้าถึง)",
  fileNotShown: "แสดงไฟล์นี้ไม่ได้ (ไฟล์เสียหาย หรือ pictkura อ่านรูปแบบนี้ไม่ได้)",
  fileNotDownloaded: "ไฟล์นี้ยังไม่ได้ดาวน์โหลด (เปิดอีกครั้งเมื่อออนไลน์)",
  videoCloudOnly: "วิดีโอนี้อยู่บนคลาวด์",
  videoCloudOnlyNote:
    "ถ้าเล่นในแอป การดาวน์โหลดจะเริ่มขึ้น และจะไม่มีอะไรแสดงจนกว่าจะดาวน์โหลดเสร็จ ถ้าเปิดในแอปเริ่มต้น จะเห็นความคืบหน้าของการดาวน์โหลด",
  videoFailed: "เล่นวิดีโอไม่ได้",
  videoOpenExternal: "เปิดในแอปเริ่มต้น",
  videoCodecNote:
    "วิดีโอจาก iPhone และอุปกรณ์อื่นๆ อยู่ในรูปแบบ HEVC (H.265) การเล่นต้องใช้ตัวถอดรหัสของระบบปฏิบัติการ บน Windows ตัวถอดรหัสนี้เป็นส่วนขยายแบบเสียเงินใน Microsoft Store",
  videoCodecNoteMac:
    "macOS เล่น HEVC ได้อยู่แล้ว จึงอาจเป็นรูปแบบการบันทึกที่ไม่รองรับ",
  videoCodecNoteOther:
    "สภาพแวดล้อมนี้อาจไม่มีตัวถอดรหัสสำหรับรูปแบบการบันทึกนี้",
  videoCodecHelp: "ดูส่วนขยายวิดีโอ HEVC (แบบเสียเงิน)",
  loading: "กำลังโหลด…",
  exifTitle: "ข้อมูลการถ่าย",
  exifCamera: "กล้อง",
  exifLens: "เลนส์",
  exifAperture: "รูรับแสง",
  exifShutter: "ความเร็วชัตเตอร์",
  exifIso: "ISO",
  exifFocal: "ทางยาวโฟกัส",
  exifLocation: "ตำแหน่งที่ตั้ง",
  exifNone: "ไม่มีข้อมูล EXIF",
  paletteInput: "วันที่ กล้อง คำค้น การทำงาน…",
  paletteNoResults: "ไม่พบผลลัพธ์",
  paletteGroupJumpDate: "ไปยังวันที่",
  paletteGroupRecentDays: "วันล่าสุด",
  paletteGroupCameras: "กรองตามกล้อง",
  paletteGroupSearch: "ค้นหา",
  paletteGroupActions: "การทำงาน",
  paletteSearchFor: (q: string) => `ค้นหา “${q}”`,
  paletteSearchHint: "ชื่อไฟล์ โฟลเดอร์ กล้อง",
  paletteSelect: "เลือก",
  paletteRun: "เรียกใช้",
  paletteCloseHint: "ปิด",
  actionShowFavorites: "แสดงเฉพาะรายการโปรด",
  actionShowPicked: "แสดงเฉพาะที่ปักธงไว้",
  actionShowAll: "แสดงรูปภาพทั้งหมด",
  actionCalendar: "มุมมองปฏิทิน",
  actionThumbnails: "มุมมองภาพขนาดย่อ",
  indexBuilding: "กำลังสร้างดัชนีการค้นหา… ",
  bgScanning: "กำลังอัปเดตคลังภาพ…",
  bgThumbs: (n: number) => `กำลังอ่านรูปภาพ (เหลืออีก ${num(n)})`,
  bgScanningShort: "กำลังอัปเดต",
  bgThumbsShort: (n: number) => `เหลือ ${num(n)}`,
  cameraScanning: "กำลังอ่านข้อมูลกล้อง… ",
  indexIncompleteWarning:
    "⚠︎ การสร้างดัชนีการค้นหาถูกขัดจังหวะ — ผลการค้นหายังไม่ครบ (จะทำต่อเมื่อเริ่มแอปครั้งถัดไป)",
  indexProgressSuffix: "% — ผลการค้นหายังไม่ครบจนกว่าจะเสร็จ",
  removeRoot: (path: string) => `เอาออกจากคลังภาพ: ${path}`,
  rootMissingNotice: (name: string, count: number) =>
    `ไม่พบโฟลเดอร์ “${name}”${count > 0 ? ` (เปิด ${num(count)} รูปในนั้นไม่ได้)` : ""} ถ้าอยู่ในไดรฟ์ USB หรือการ์ด SD ให้เสียบไว้ แล้วคลิก “อ่านใหม่”`,
  rootsMissingNotice: (names: string, count: number) =>
    `ไม่พบบางโฟลเดอร์: ${names}${count > 0 ? ` (เปิดไม่ได้รวม ${num(count)} รูป)` : ""} ถ้าอยู่ในไดรฟ์ USB หรือการ์ด SD ให้เสียบไว้ แล้วคลิก “อ่านใหม่” โฟลเดอร์ที่ไม่ใช้แล้ว เอาออกจากคลังภาพได้ด้วยปุ่ม ✕ ในรายการด้านซ้าย (ไฟล์รูปภาพจะไม่ถูกลบ)`,
  rootRemoveFromLibrary: "เอาออกจากคลังภาพ",
  rootRemoveKeepsFiles: "เอาออกจากรายการของคลังภาพเท่านั้น ไฟล์รูปภาพจะไม่ถูกลบ",
  rootRemoveConfirm: (name: string) =>
    `ต้องการเอาโฟลเดอร์ “${name}” ออกจากคลังภาพหรือไม่\nไฟล์รูปภาพจะไม่ถูกลบ แต่ ★ และ ⚑ ของรูปในโฟลเดอร์นั้นจะหายไป`,
  rootTempConfirm: (path: string) =>
    `“${path}” อยู่ในโฟลเดอร์ชั่วคราว\nระบบปฏิบัติการหรือแอปอื่นอาจลบไฟล์ในนั้นโดยไม่แจ้ง ยังต้องการเพิ่มลงในคลังภาพหรือไม่`,
  rootTempConfirmOk: "เพิ่ม",
  destTempConfirm: (path: string) =>
    `“${path}” อยู่ในโฟลเดอร์ชั่วคราว\nระบบปฏิบัติการหรือแอปอื่นอาจลบรูปที่นำเข้ามาไว้ที่นี่โดยไม่แจ้ง และหลังจากล้างการ์ดแล้ว รูปเหล่านั้นจะไม่เหลืออยู่ที่ใดอีก ยังต้องการใช้เป็นปลายทางหรือไม่`,
  destTempConfirmOk: "ใช้เป็นปลายทาง",
  destTempWarning:
    "⚠︎ ปลายทางอยู่ในโฟลเดอร์ชั่วคราว รูปที่นำเข้าอาจหายไปโดยไม่มีการเตือน",
  rootTempTip: (path: string) =>
    `${path} — อยู่ในโฟลเดอร์ชั่วคราว ระบบปฏิบัติการหรือแอปอื่นอาจลบไฟล์ในนั้นโดยไม่แจ้ง`,
  rootMissingTempTip: (path: string) =>
    `${path} — ไม่พบ เดิมอยู่ในโฟลเดอร์ชั่วคราว จึงอาจถูกระบบปฏิบัติการหรือแอปอื่นลบไปแล้ว`,
  rootMissingTip: (path: string) =>
    `${path} — ไม่พบ ถ้าอยู่ในไดรฟ์ USB หรือการ์ด SD ให้เสียบไว้ แล้วคลิก “อ่านใหม่”`,
  importFrom: (path: string) => `นำเข้าจาก: ${path}`,
  filterByCamera: (name: string) => `แสดงเฉพาะรูปที่ถ่ายด้วย ${name}`,
  scrubRailLabel: "เส้นเวลา (ลากเพื่อเลื่อน)",
  importing: (done: number, total: number) => `กำลังนำเข้า… ${num(done)}/${num(total)}`,
  importDone: (copied: number, skipped: number) =>
    `นำเข้าเสร็จแล้ว: คัดลอก ${num(copied)} ข้าม ${num(skipped)}`,
  importFailed: (n: number) => ` ไม่สำเร็จ ${num(n)}`,
  importIncomplete: " ⚠︎ อ่านบางโฟลเดอร์ไม่ได้ (อย่าเพิ่งล้างการ์ด)",
  syncDone: (added: number, changed: number, removed: number) =>
    `เพิ่ม ${num(added)} เปลี่ยนแปลง ${num(changed)} เอาออก ${num(removed)}`,
  drivesReturnedScanned: (added: number, changed: number) =>
    `อ่านโฟลเดอร์ในไดรฟ์ที่เสียบกลับเข้ามาอีกครั้งแล้ว (เพิ่ม ${num(added)} เปลี่ยนแปลง ${num(changed)})`,
  pickSource: "เลือกโฟลเดอร์ที่จะนำเข้า (USB / DCIM)",
  pickDestination: "เลือกโฟลเดอร์ปลายทาง",
  wizardTitle: "นำเข้า",
  wizardSources: "ต้นทาง",
  wizardOtherFolder: "โฟลเดอร์อื่น…",
  wizardRefresh: "ค้นหาไดรฟ์อีกครั้ง",
  wizardRemovable: "ถอดได้",
  wizardNoDrives: "ไม่พบไดรฟ์",
  emptyTitle: "ยังไม่มีรูปภาพ",
  emptyTitleFailed: "แสดงรายการไม่ได้",
  emptyTitleChecking: "กำลังตรวจสอบ",
  emptyTitleStartupFailed: "การซิงค์ตอนเริ่มแอปไม่เสร็จสมบูรณ์",
  emptyStartupFailed:
    "การซิงค์ที่ทำตอนเริ่มแอปไม่เสร็จสมบูรณ์ อาจมีรูปที่ยังไม่อยู่ในรายการ คลิก “อ่านใหม่” ถ้ายังไม่ได้ ให้เปิดแอปอีกครั้ง",
  emptyTitleMissing: "ไม่พบบางตำแหน่ง",
  emptyTitleUnreadable: "เปิดบางตำแหน่งไม่ได้",
  emptyNoRoots:
    "ยังไม่ได้ตั้งค่าโฟลเดอร์คลังภาพ นำเข้าจากการ์ด หรือเลือกโฟลเดอร์ที่มีรูปภาพ",
  emptyMissing: (names: string) =>
    `ไม่พบตำแหน่งต่อไปนี้: ${names} ถ้าอยู่ในไดรฟ์ USB หรือการ์ด SD ให้เสียบไว้ แล้วคลิก “อ่านใหม่”`,
  emptyUnreadableMac: (names: string) =>
    `เปิดตำแหน่งต่อไปนี้ไม่ได้: ${names} อนุญาตให้ pictkura เข้าถึงโฟลเดอร์ (เดสก์ท็อป เอกสาร ไดรฟ์ภายนอก ฯลฯ) ใน “การตั้งค่าระบบ → ความเป็นส่วนตัวและความปลอดภัย” ถ้าเป็นโฟลเดอร์บนเครือข่าย ให้ตรวจสอบการเชื่อมต่อ แล้วคลิก “อ่านใหม่”`,
  emptyUnreadableWin: (names: string) =>
    `เปิดตำแหน่งต่อไปนี้ไม่ได้: ${names} ตรวจสอบสิทธิ์การเข้าถึงโฟลเดอร์ ถ้าเป็นไดรฟ์บนเครือข่าย ให้ตรวจสอบการเชื่อมต่อ แล้วคลิก “อ่านใหม่”`,
  emptyUnreadableOther: (names: string) =>
    `เปิดตำแหน่งต่อไปนี้ไม่ได้: ${names} ตรวจสอบว่ามีสิทธิ์อ่าน แล้วคลิก “อ่านใหม่”`,
  /** 並べるのは名前（フォルダ名・カメラ名）で、名前の中に空白がありうるので、空白ではなくカンマで区切る。
   *  `andMore` は `และ` で始まるので、その前は空白だけ */
  listSeparator: ", ",
  listLastSeparator: " ",
  andMore: (n: number) => `และอีก ${num(n)} รายการ`,
  emptyRootIsPackage:
    "หนึ่งในโฟลเดอร์คลังภาพที่ระบุไว้คือตัวคลังของแอป “รูปภาพ” เอง pictkura ไม่อ่านภายในคลังนั้น จึงไม่มีอะไรแสดงจากโฟลเดอร์นั้น เลือกโฟลเดอร์อื่นที่มีรูปภาพ หรือนำเข้าจากการ์ด",
  emptyPhotoLibrary:
    "นอกจากคลังของแอป “รูปภาพ” แล้ว ไม่พบสิ่งที่ pictkura ใช้ได้ ตามค่าเริ่มต้น pictkura ไม่อ่านภายในคลังของแอป “รูปภาพ” (ต้นฉบับส่วนใหญ่อยู่บน iCloud ไม่ได้อยู่ในเครื่องนี้) นำเข้าจากการ์ด หรือเลือกโฟลเดอร์ที่มีรูปภาพ",
  emptyManagedLibrary:
    "นอกจากคลังของแอปจัดการรูปภาพ (แอป “รูปภาพ”, iPhoto, Aperture ฯลฯ) แล้ว ไม่พบสิ่งที่ pictkura ใช้ได้ pictkura ไม่อ่านภายในคลังเหล่านั้น (ถึงจะสร้างดัชนีไว้ การเปลี่ยนแปลงภายหลังก็จะไม่มาถึง และดัชนีจะล้าสมัย) นำเข้าจากการ์ด หรือเลือกโฟลเดอร์ที่มีรูปภาพ",
  emptyRootIsManagedLibrary:
    "หนึ่งในโฟลเดอร์คลังภาพที่ระบุไว้คือตัวคลังของแอปจัดการรูปภาพเอง (แอป “รูปภาพ”, iPhoto, Aperture ฯลฯ) pictkura ไม่อ่านภายในคลังนั้น จึงไม่มีอะไรแสดงจากโฟลเดอร์นั้น เลือกโฟลเดอร์อื่นที่มีรูปภาพ หรือนำเข้าจากการ์ด",
  emptyAllExcluded: (names: string) =>
    `ทุกอย่างที่พบถูกข้ามตามการตั้งค่าการยกเว้น (เช่น ${names}) เปลี่ยนได้ในไฟล์ pictkura.toml ในโฟลเดอร์การตั้งค่า`,
  emptyNothingHere:
    "ยังไม่พบภาพที่ pictkura ใช้ได้ นำเข้าจากการ์ด หรือเลือกโฟลเดอร์ที่มีรูปภาพ",
  calendarChecking: "กำลังตรวจสอบ…",
  emptyTitleStalled: "บางตำแหน่งไม่ตอบสนอง",
  emptyStalled: (names: string) =>
    `ตำแหน่งต่อไปนี้ไม่ตอบสนอง: ${names} ถ้าเป็นโฟลเดอร์บนเครือข่าย ให้ตรวจสอบการเชื่อมต่อ แล้วคลิก “อ่านใหม่” ถ้าจะปล่อยไว้โดยไม่เชื่อมต่อ ให้เอาออกจากโฟลเดอร์คลังภาพ แล้วผลจากตำแหน่งอื่นจะแสดงขึ้นมา`,
  emptyChecking:
    "กำลังตรวจสอบโฟลเดอร์ ถ้าเป็นโฟลเดอร์บนเครือข่าย ให้ตรวจสอบการเชื่อมต่อ แล้วคลิก “อ่านใหม่”",
  emptyLoadFailed:
    "โหลดรายการไม่ได้ คลิก “อ่านใหม่” หรือเปิดแอปอีกครั้ง",
  wizardPickFolderHint: "เลือกโฟลเดอร์ทางด้านซ้าย แล้วภาพในโฟลเดอร์นั้นจะแสดงที่นี่",
  wizardNoImages: "ไม่มีภาพในโฟลเดอร์นี้",
  wizardUnreadable: "อ่านโฟลเดอร์ไม่ได้ (อาจถูกถอดออกแล้ว)",
  wizardCounting: "กำลังโหลด…",
  wizardSelectAll: "เลือกทั้งหมด",
  wizardSelectNew: "เลือกที่ยังไม่นำเข้า",
  wizardClearSelection: "เลิกเลือก",
  wizardSelected: (n: number) => `เลือกแล้ว ${num(n)}`,
  wizardImportedBadge: "✓",
  wizardImportedTitle: "นำเข้าแล้ว (มีไฟล์เดียวกันอยู่ในปลายทาง)",
  wizardUnsureBadge: "?",
  wizardUnsureTitle:
    "มีชื่อนี้อยู่หลายไฟล์ในการ์ด ไฟล์ในปลายทางเป็นรูปนี้หรือไม่ จะรู้ได้หลังจากอ่านเนื้อหาแล้วเท่านั้น (จะตรวจตอนนำเข้า ถ้าเหมือนกันจะไม่สร้างสำเนาที่สอง)",
  wizardDestination: "ปลายทาง",
  wizardChangeDestination: "เปลี่ยน",
  wizardStructure: "การจัดโฟลเดอร์",
  wizardImportButton: (n: number) => `นำเข้า ${num(n)} รูป`,
  wizardImportAll: "นำเข้าทั้งโฟลเดอร์ (รวมโฟลเดอร์ย่อย)",
  wizardImportAllShort: "ทั้งโฟลเดอร์",
  wizardDeep: "รวมโฟลเดอร์ย่อย",
  wizardDeepHint: "ค้นหาทั่วทั้งสื่อ ไม่ต้องรู้ว่ารูปอยู่ที่ใด",
  wizardScanning: "กำลังค้นหาในสื่อ…",
  wizardTruncated: (n: number) =>
    `มีมากเกินไป จึงแสดงเพียง ${num(n)} รูปแรก ถ้าจะนำเข้าทั้งหมด ให้ใช้ “ทั้งโฟลเดอร์”`,
  wizardScanIncomplete: "⚠︎ อ่านบางโฟลเดอร์ไม่ได้ (อาจมีรูปที่ตกหล่น)",
  decoderHeifNotice: (n: number) =>
    `⚠︎ สร้างภาพขนาดย่อของรูป HEIC/HEIF ${num(n)} รูปในสภาพแวดล้อมนี้ไม่ได้ (เปิดดูก็ไม่แสดง) นอกจาก “ส่วนขยายรูปภาพ HEIF” ที่ไม่มีค่าใช้จ่าย การถอดรหัสพิกเซลยังต้องใช้ “ส่วนขยายวิดีโอ HEVC” แบบเสียเงินด้วย`,
  decoderHeifNoticeMac: (n: number) =>
    `⚠︎ สร้างภาพขนาดย่อของรูป HEIC/HEIF ${num(n)} รูปในสภาพแวดล้อมนี้ไม่ได้ (เปิดดูก็ไม่แสดง)`,
  decoderHeifNoticeOther: (n: number) =>
    `⚠︎ สร้างภาพขนาดย่อของรูป HEIC/HEIF ${num(n)} รูปในสภาพแวดล้อมนี้ไม่ได้ (เปิดดูก็ไม่แสดง) อาจไม่ได้ติดตั้งตัวถอดรหัส HEIC/HEVC`,
  decoderHeifHow: "ส่วนขยายรูปภาพ HEIF (ไม่มีค่าใช้จ่าย)",
  decoderHevcHow: "ส่วนขยายวิดีโอ HEVC (แบบเสียเงิน)",
  decoderNoticeDismiss: "ไม่ต้องแสดงอีก",
  wizardOfflineTitle:
    "ไฟล์นี้อยู่บนคลาวด์ (ไม่แสดงตัวอย่างที่นี่ จะดาวน์โหลดตอนนำเข้า)",
  wizardHideImported: "ซ่อนที่นำเข้าแล้ว",
  wizardAllImported: "ไม่มีรูปใหม่ (ทุกรูปในโฟลเดอร์นี้นำเข้าแล้ว)",
  wizardHiddenCount: (n: number) => `ซ่อนรูปที่นำเข้าแล้ว ${num(n)} รูป`,
  wizardEtaSeconds: (n: number) => `เหลืออีกประมาณ ${num(n)} วินาที`,
  wizardEtaMinutes: (n: number) => `เหลืออีกประมาณ ${num(n)} นาที`,
  wizardEtaCalculating: "กำลังประมาณเวลาที่เหลือ…",
  wizardCapped: (n: number) => `${num(n)}+`,
  wizardMoreFiles: (n: number) => `อีก ${num(n)} รูป (เลื่อนเพื่อแสดง)`,
  menuOpen: "เปิด",
  menuOpenWith: (name: string) => `เปิดด้วย ${name}`,
  menuOpenWithOther: "เปิดด้วยแอปอื่น…",
  pickAnotherApp: "เลือกแอปอื่น…",
  menuReveal: "เปิดตำแหน่งไฟล์",
  menuMoreOptions: "แสดงตัวเลือกเพิ่มเติม",
  menuCopyImage: "คัดลอกภาพไปยังคลิปบอร์ด",
  menuRotateRight: "หมุนขวา",
  menuRotateLeft: "หมุนซ้าย",
  menuRotateRestore: "กลับไปทิศทางเดิม",
  menuPrint: "พิมพ์…",
  printTitle: "พิมพ์",
  printFitContain: "พอดีกับกระดาษ",
  printFitContainHint: "เห็นรูปทั้งหมด ถ้าสัดส่วนของรูปกับกระดาษต่างกัน จะเหลือพื้นที่ว่าง",
  printFitCover: "ครอบตัดให้เต็ม",
  printFitCoverHint: "ไม่มีพื้นที่ว่าง แต่ส่วนของรูปที่เกินกระดาษจะถูกตัดออก",
  printFitStretch: "เต็มกระดาษโดยยืด (ไม่รักษาสัดส่วน)",
  printFitStretchHint: "ไม่มีพื้นที่ว่างและไม่ตัด แต่รูปจะถูกยืดในแนวตั้งหรือแนวนอน",
  printBorderless: "ถ้าจะพิมพ์แบบไร้ขอบ ให้เลือกขนาดกระดาษแบบไร้ขอบในหน้าต่างพิมพ์ถัดไป",
  printGo: "พิมพ์…",
  printPreparing: "กำลังเตรียมพิมพ์…",
  printSheetTitle: (n: number) => `พิมพ์ ${num(n)} รูป`,
  printPerPage: "จำนวนรูปต่อหน้า",
  printCaptions: "ใส่ชื่อไฟล์และวันที่ถ่าย",
  printTooMany: (max: number) =>
    `ด้วยจำนวนรูปต่อหน้าแบบนี้ พิมพ์ได้ครั้งละไม่เกิน ${num(max)} รูป เพิ่มจำนวนรูปต่อหน้า หรือเลือกรูปให้น้อยลง`,
  printPreparingN: (done: number, total: number) => `กำลังเตรียมพิมพ์… ${num(done)}/${num(total)}`,
  printSkipped: (n: number) => `พิมพ์ ${num(n)} รายการไม่ได้ (วิดีโอ ฯลฯ) จึงข้ามไป`,
  errPrint: "เตรียมภาพสำหรับพิมพ์ไม่ได้",
  errShellMenu: "แสดงเมนูของตัวสำรวจไฟล์ไม่ได้",
  menuDelete: "ลบ (ไปยังถังรีไซเคิล)",
  menuInfo: "ข้อมูล",
  fileInfoTitle: "ไฟล์",
  fileInfoName: "ชื่อ",
  fileInfoFolder: "ตำแหน่ง",
  fileInfoSize: "ขนาด",
  fileInfoTaken: "วันที่ถ่าย",
  fileInfoTakenUnknown: "ไม่ทราบ",
  fileInfoModified: "วันที่แก้ไข",
  fileInfoDimensions: "ขนาดภาพ",
  fileInfoDuration: "ระยะเวลา",
  fileInfoType: "รูปแบบ",
  selectionTotal: (size: string) => `รวม ${size}`,
  menuFavoriteOn: "เพิ่มในรายการโปรด",
  menuFavoriteOff: "เอาออกจากรายการโปรด",
  pickEditor: "เลือกแอปที่จะใช้แก้ไข",
  appFilter: "แอป",
  deleteConfirm: (n: number) =>
    n === 1 ? "ต้องการย้ายรูปนี้ไปยังถังรีไซเคิลหรือไม่" : `ต้องการย้าย ${num(n)} รูปไปยังถังรีไซเคิลหรือไม่`,
  deleted: (n: number) => `ย้าย ${num(n)} รูปไปยังถังรีไซเคิลแล้ว`,
  deletedSomeLeft: (n: number, left: number) =>
    `ย้าย ${num(n)} รูปไปยังถังรีไซเคิลแล้ว (ไม่พบ ${num(left)} รูป จึงคงไว้ตามเดิม)`,
  deletedMissing: (n: number, missing: number) =>
    `ย้าย ${num(n)} รูปไปยังถังรีไซเคิลแล้ว (${num(missing)} รูปไม่อยู่ในคลังภาพแล้ว จึงไม่ได้ย้าย)`,
  selectItem: "เลือก",
  selectedCount: (n: number) => `เลือกแล้ว ${num(n)}`,
  selectAll: "เลือกทั้งหมด",
  clearSelection: "เลิกเลือก (Esc)",
  selectDay: "เลือกทั้งวัน",
  bulkFavoriteOn: "เพิ่มในรายการโปรด",
  bulkFavoriteOff: "เอาออกจากรายการโปรด",
  bulkDelete: "ย้ายไปยังถังรีไซเคิล",
  bulkCopy: "คัดลอกไปยังโฟลเดอร์",
  bulkMove: "ย้ายไปยังโฟลเดอร์",
  bulkViewer: "ดูรูปที่เลือก",
  pickExportFolder: "เลือกโฟลเดอร์ปลายทางของการส่งออก",
  pickMoveFolder: "เลือกโฟลเดอร์ปลายทางของการย้าย",
  moveConfirm: (n: number) =>
    n === 1
      ? "ต้องการย้ายรูปนี้ไปยังโฟลเดอร์ที่จะเลือกในขั้นถัดไปหรือไม่\nรูปจะหายไปจากที่เดิม และออกจากคลังภาพด้วย\n★ และ ⚑ จะไม่ย้ายตามไป"
      : `ต้องการย้าย ${num(n)} รูปไปยังโฟลเดอร์ที่จะเลือกในขั้นถัดไปหรือไม่\nรูปจะหายไปจากที่เดิม และออกจากคลังภาพด้วย\n★ และ ⚑ จะไม่ย้ายตามไป`,
  confirmCancel: "ยกเลิก",
  deleteConfirmOk: "ย้ายไปยังถังรีไซเคิล",
  moveConfirmOk: "เลือกปลายทาง",
  rootRemoveConfirmOk: "เอาออก",
  exporting: (done: number, total: number, name: string) =>
    `กำลังส่งออก… ${num(done)}/${num(total)} ${name}`,
  exportDone: (done: number, skipped: number, failed: number, missing: number) => {
    const parts: string[] = [];
    // 書き出すものが無かったときに「0枚を書き出しました」から始めない（pictkura-dev #33）
    if (done > 0 || skipped + failed + missing === 0) parts.push(`ส่งออก ${num(done)} รูปแล้ว`);
    if (skipped > 0) parts.push(`มีอยู่แล้ว ${num(skipped)} รูป`);
    if (failed > 0) parts.push(`ไม่สำเร็จ ${num(failed)} รูป`);
    if (missing > 0) parts.push(`${num(missing)} รูปไม่อยู่ในคลังภาพแล้ว จึงไม่ได้ส่งออก`);
    return parts.join(" · ");
  },
  moving: (done: number, total: number, name: string) =>
    `กำลังย้าย… ${num(done)}/${num(total)} ${name}`,
  moveDone: (moved: number, skipped: number, failed: number, leftBehind: number, missing: number) => {
    const parts: string[] = [];
    if (moved > 0 || skipped + failed + leftBehind + missing === 0) parts.push(`ย้าย ${num(moved)} รูปแล้ว`);
    if (skipped > 0) parts.push(`${num(skipped)} รูปมีอยู่แล้วที่ปลายทาง จึงยังอยู่ที่เดิม`);
    if (failed > 0) parts.push(`ย้าย ${num(failed)} รูปไม่ได้ จึงยังอยู่ที่เดิม`);
    if (leftBehind > 0) parts.push(`คัดลอก ${num(leftBehind)} รูปไปยังปลายทางแล้ว แต่ลบต้นฉบับไม่ได้`);
    if (missing > 0) parts.push(`${num(missing)} รูปไม่อยู่ในคลังภาพแล้ว จึงไม่ได้ย้าย`);
    return parts.join(" · ");
  },
  bulkPickOn: "ปักธง",
  bulkPickOff: "เอาธงออก",
  bulkPickDone: (n: number) => `ปักธง ${num(n)} รูปแล้ว`,
  bulkUnpickDone: (n: number) => `เอาธงออกจาก ${num(n)} รูปแล้ว`,
  bulkFavoriteDone: (n: number) => `เพิ่ม ${num(n)} รูปในรายการโปรดแล้ว`,
  bulkUnfavoriteDone: (n: number) => `เอา ${num(n)} รูปออกจากรายการโปรดแล้ว`,
  settings: "การตั้งค่า",
  close: "ปิด",
  settingsTitle: "การตั้งค่า",
  settingsImportStructure: "โครงสร้างโฟลเดอร์เมื่อนำเข้า",
  settingsImportStructureNote:
    "วิธีที่ pictkura จัดรูปที่นำเข้าจาก USB ตามวันที่ถ่าย มีผลกับไฟล์หลายพันไฟล์ จึงเปลี่ยนภายหลังได้ยาก ชื่อโฟลเดอร์ที่มีวันที่จะเรียงเป็นปี-เดือน-วันแบบคริสต์ศักราชในทุกภาษา การเรียงตามชื่อจึงเป็นการเรียงตามเวลาด้วย",
  settingsDestination: "ปลายทาง",
  settingsDestinationUnset: "(ยังไม่ได้ตั้ง — เลือกตอนนำเข้าครั้งแรก)",
  settingsFlatExample: "IMG_0001.JPG (ไม่มีโฟลเดอร์ย่อย)",
  settingsCustomPattern: "กำหนดเอง",
  settingsCustomPatternNote:
    "{year} {month} {day} จะถูกแทนด้วยวันที่ (ปีเป็นคริสต์ศักราช) ใช้ / เพื่อสร้างโฟลเดอร์ย่อย อักขระที่ใช้ไม่ได้และการขึ้นไปยังโฟลเดอร์แม่ (..) จะถูกตัดออกโดยอัตโนมัติ",
  settingsCustomPatternResult: "โฟลเดอร์ที่จะได้",
  settingsGrid: "รายการ",
  settingsStackRawJpegToggle: "รวมคู่ RAW+JPEG เป็นช่องเดียว",
  settingsStackRawJpegNote:
    "RAW และ JPEG ที่มีชื่อเดียวกันในโฟลเดอร์เดียวกัน จะแสดงในรายการเป็นช่องเดียวด้วย JPEG การติด ★, ⚑, การลบ และการเลือกในรายการ จะมีผลกับทั้งสองไฟล์ของคู่ ไฟล์ไหนจะแสดงเมื่อดูแบบเต็ม เลือกได้ที่ “ดูรูปแบบเต็ม”",
  stackRawChipTitle: (files: number) => `RAW และ JPEG ในช่องเดียว (${num(files)} ไฟล์)`,
  settingsStackBurstsToggle: "รวมภาพถ่ายต่อเนื่องเป็นช่องเดียว",
  settingsStackBurstsNote:
    "รูปที่ถ่ายติดๆ กันด้วยกล้องตัวเดียวกัน จะแสดงในรายการเป็นช่องเดียว ใช้ได้เฉพาะรูปที่บันทึกเวลาถ่ายละเอียดถึงเศษของวินาที (กล้องบางรุ่นไม่บันทึก) ในรายการ ★ และ ⚑ จากเมนูคลิกขวาจะติดเฉพาะรูปหน้าปก ส่วนการลบและการเลือกมีผลกับทั้งชุด เมื่อดูแบบเต็มจะไม่รวมชุด รูปจะเรียงต่อกันทีละรูป",
  settingsBurstGap: "ช่วงห่างสูงสุดภายในชุด",
  settingsOutgoing: "โฟลเดอร์ขาออก",
  settingsGoogleToggle: "วางรูปที่นำเข้าในโฟลเดอร์ขาออกด้วย",
  settingsGoogleNote:
    "ทุกครั้งที่นำเข้า รูปจะถูกวางในโฟลเดอร์ขาออกด้วย (ไม่ใช้พื้นที่ดิสก์เพิ่ม) สำหรับคู่ RAW+JPEG จะวางเฉพาะ JPEG หากใช้ Google Photos: เพิ่มโฟลเดอร์นี้ด้วย “สำรองข้อมูลโฟลเดอร์” ใน Google Photos",
  settingsGoogleFolder: "โฟลเดอร์",
  settingsGoogleOpenFolder: "เปิดโฟลเดอร์",
  settingsGoogleCopyPath: "คัดลอกเส้นทาง",
  settingsGoogleCopied: "คัดลอกแล้ว",
  settingsGoogleCopyFailed: "คัดลอกไม่ได้ เลือกเส้นทางแล้วคัดลอกเอง",
  settingsGoogleFolderNote:
    "อยู่ในไดรฟ์เดียวกับปลายทางการนำเข้า เลือกตำแหน่งที่การสำรองข้อมูลอื่น (NAS, Amazon Photos ฯลฯ) ไม่ได้เฝ้าดูอยู่",
  settingsGoogleFoldersNote:
    "โฟลเดอร์ขาออกที่ pictkura เคยวางรูปไว้ (ไดรฟ์ละหนึ่งโฟลเดอร์) หากใช้ Google Photos: เพิ่มทุกโฟลเดอร์ที่ใช้ด้วย “สำรองข้อมูลโฟลเดอร์”",
  settingsGoogleVideo: "วางวิดีโอด้วย",
  settingsGoogleRawOnly: "รูปที่ถ่ายเป็น RAW อย่างเดียว",
  googleRawOnlyNone: "ไม่วาง",
  googleRawOnlyEmbedded: "วาง JPEG ที่ฝังอยู่",
  settingsGoogleRawOnlyNote:
    "วิธีจัดการไฟล์ RAW ที่ถ่ายโดยไม่มี JPEG “JPEG ที่ฝังอยู่” คือดึงภาพตัวอย่างที่กล้องบันทึกไว้ในไฟล์ RAW ออกมา แล้ววางในโฟลเดอร์พร้อมวันที่ถ่าย JPEG ที่ดึงออกมาเป็นไฟล์แยก จึงใช้พื้นที่ดิสก์",
  settingsGoogleOneDrive: "วางรูปที่อยู่ใน OneDrive ด้วย",
  settingsGoogleOneDriveNote: "ถ้าวางไว้ OneDrive จะทำให้รูปเหล่านี้เป็น “ออนไลน์เท่านั้น” ไม่ได้อีก",
  settingsGoogleAfterNote:
    "ถ้าย้ายรูปไปยังถังรีไซเคิลใน pictkura รูปจะออกจากโฟลเดอร์ขาออกด้วย หากใช้ Google Photos: รูปจะไม่ถูกลบจาก Google Photos การอัปโหลดทำโดยเว็บไซต์ Google Photos (photos.google.com) จึงคืบหน้าเฉพาะขณะเปิดหน้านั้นในเบราว์เซอร์",
  pickGoogleFolder: "เลือกโฟลเดอร์ขาออก",
  importGoogle: (n: number) => ` · วางในโฟลเดอร์ขาออก ${num(n)}`,
  importGoogleFailed: (n: number) => `วาง ${num(n)} รายการในโฟลเดอร์ขาออกไม่ได้ (ดูบันทึก)`,
  importGoogleError: (why: string) => `วางในโฟลเดอร์ขาออกไม่ได้: ${why}`,
  bulkSendGoogle: "วางในโฟลเดอร์ขาออก",
  bulkRemoveGoogle: "เอาออกจากโฟลเดอร์ขาออก",
  calendarSendMonth: "วางเดือนนี้ในโฟลเดอร์ขาออก",
  /** 年は数ではなく名前（`year()` が仏暦で書いて渡す）——文字列で受ける */
  calendarSendYear: (year: string) => `วางทั้งปี ${year} ในโฟลเดอร์ขาออก`,
  googleSendSummary: (photos: number, videos: number, rawOnly: number, size: string) => {
    const parts: string[] = [];
    if (photos > 0) parts.push(`รูปภาพ ${num(photos)} รูป`);
    if (videos > 0) parts.push(`วิดีโอ ${num(videos)} รายการ`);
    const items: string[] = [];
    if (parts.length > 0) items.push(`${parts.join(" ")}${size ? ` (${size})` : ""}`);
    if (rawOnly > 0) items.push(`JPEG ที่ดึงจาก RAW ${num(rawOnly)} รูป`);
    return `จะวางในโฟลเดอร์ขาออก: ${items.join(" และ ")}`;
  },
  googleSendLeftOut: (n: number) =>
    `จากที่เลือกไว้ จะไม่วาง ${num(n)} รายการ (ไฟล์ RAW ของคู่ RAW+JPEG, ไฟล์ใน OneDrive ฯลฯ)`,
  googleSendFolders: (list: string) => `ปลายทาง: ${list}`,
  googleSendNewFolder: (path: string) => `จะสร้างโฟลเดอร์ใหม่: ${path}`,
  googleSendGoogleNote:
    "หากใช้ Google Photos: การอัปโหลดทำโดยเว็บไซต์ Google Photos (photos.google.com) จึงทยอยคืบหน้าขณะเปิดหน้านั้นในเบราว์เซอร์",
  googleSendGoogleNoteNew:
    "หากใช้ Google Photos: เพิ่มโฟลเดอร์ใหม่ทุกโฟลเดอร์ด้วย “สำรองข้อมูลโฟลเดอร์” ใน Google Photos การอัปโหลดทำโดยเว็บไซต์ Google Photos (photos.google.com) จึงทยอยคืบหน้าขณะเปิดหน้านั้นในเบราว์เซอร์",
  googleFolderCreated: (path: string) =>
    `สร้างโฟลเดอร์ใหม่แล้ว: ${path} หากใช้ Google Photos: เพิ่มโฟลเดอร์นี้ใน “สำรองข้อมูลโฟลเดอร์” ด้วย`,
  googleSendNothing: "ไม่มีอะไรที่จะวาง",
  googleSendConfirmOk: "วาง",
  googleSent: (total: number, already: number) =>
    `วาง ${num(total)} รายการในโฟลเดอร์ขาออกแล้ว${already > 0 ? ` (ในจำนวนนี้มีอยู่แล้ว ${num(already)} รายการ)` : ""}`,
  googleSentCloudOnly: (n: number) =>
    `${num(n)} รายการอยู่บนคลาวด์เท่านั้น จึงวางไม่ได้ ดาวน์โหลดมาไว้ในเครื่องก่อน แล้วส่งอีกครั้ง`,
  googleRemoved: (n: number) => `เอา ${num(n)} รายการออกจากโฟลเดอร์ขาออกแล้ว`,
  googleRemoveFailed: (n: number) =>
    `ตอนนี้เอา ${num(n)} รายการออกไม่ได้ (เช่น ไม่ได้เสียบไดรฟ์) pictkura จะลองอีกครั้งเมื่อเริ่มแอปครั้งถัดไป`,
  googleSentLeftOut: (n: number) =>
    `ไม่ได้วาง ${num(n)} รายการ (ไฟล์ RAW ของคู่ RAW+JPEG, ไฟล์ใน OneDrive ฯลฯ)`,
  burstGapOption: (seconds: number) => `${num(seconds)} วินาที`,
  burstChip: (frames: number) => `▤ ต่อเนื่อง ${num(frames)}`,
  burstChipShort: (frames: number) => `▤ ${num(frames)}`,
  spreadStack: "กางออกเพื่อดูทีละรูป",
  foldStack: "พับรวม",
  burstTitle: (frames: number, spanMs: number, files: number) =>
    `ภาพถ่ายต่อเนื่อง: ${num(frames)} ภาพใน ${num(Math.round(spanMs / 100) / 10)} วินาที (${num(files)} ไฟล์)`,
  burstTitleRawJpeg: (frames: number, spanMs: number, files: number) =>
    `ภาพถ่ายต่อเนื่อง: ${num(frames)} ภาพใน ${num(Math.round(spanMs / 100) / 10)} วินาที RAW+JPEG (${num(files)} ไฟล์)`,
  settingsViewer: "ดูรูปแบบเต็ม",
  settingsAutoAdvanceToggle: "ไปยังรูปถัดไปหลังกด P / U",
  settingsAutoAdvanceNote:
    "ขณะดูแบบเต็ม P จะปักธง ⚑ ให้รูป (แยกจากรายการโปรด ★) U จะเอาออก ถ้าเปิดไว้ จะไปยังรูปถัดไปทันที คัดรูปได้ด้วยการกดแป้นเดียวต่อรูป ถ้าปิดไว้ จะอยู่ที่รูปเดิม",
  settingsPairView: "ส่วนใดของคู่ RAW+JPEG ที่จะแสดง",
  pairViewJpeg: "JPEG เท่านั้น",
  pairViewRaw: "RAW เท่านั้น",
  pairViewBoth: "ทั้งสอง (RAW ก่อน แล้ว JPEG)",
  settingsPairViewNote:
    "วิธีเลื่อนผ่านคู่ที่รวมเป็นช่องเดียวในรายการ เมื่อดูแบบเต็ม ถ้าแสดงไฟล์เดียว ★ ⚑ ✕ และการลบ มีผลกับทั้งสองไฟล์ของคู่ ถ้าแสดงทั้งสอง จะมีผลเฉพาะไฟล์ที่กำลังดู สลับได้ด้วยปุ่ม RAW / JPEG ขณะดูแบบเต็มด้วย ถ้าไม่ได้รวมคู่ในรายการ จะแสดงทั้งสองไฟล์",
  viewerPairSide: "ไฟล์ของคู่ที่จะแสดง (บันทึกในการตั้งค่าด้วย)",
  settingsTransition: "การเปลี่ยนไปรูปถัดไป",
  settingsSlideshowTransition: "การเปลี่ยนภาพของสไลด์โชว์",
  transitionNone: "ไม่มี",
  transitionSlide: "เลื่อน",
  transitionFade: "จาง",
  settingsTransitionNote:
    "วิธีที่การดูแบบเต็มเปลี่ยนไปรูปถัดไป (แป้นลูกศร ปุ่มเลื่อน แถบด้านล่าง การไปต่อหลังคัดรูป) และวิธีที่สไลด์โชว์เปลี่ยนภาพ การเลื่อนจะไปตามทิศทางที่เลื่อน ถ้าเปิดการลดการเคลื่อนไหวในระบบไว้ รูปจะเปลี่ยนโดยไม่มีภาพเคลื่อนไหว ไม่ว่าจะเลือกอะไรที่นี่",
  settingsAutoplay: "เมื่อเสียบไดรฟ์ USB หรือการ์ด SD",
  settingsAutoplayNote:
    "สำหรับ pictkura ที่ติดตั้งด้วยตัวติดตั้งหรือจาก Microsoft Store เมื่อเสียบจะมี “pictkura で写真を取り込む” (นำเข้ารูปภาพด้วย pictkura) ในตัวเลือก ชื่อรายการแสดงเป็นภาษาญี่ปุ่น ยกเว้น MSI ภาษาอังกฤษที่แสดงเป็น “Import photos with pictkura” รุ่นพกพาจะไม่มีรายการนี้ pictkura จะไม่เริ่มทำงานจนกว่าจะเลือก ถ้าเลือกครั้งหนึ่ง Windows จะจำไว้เป็นการกระทำเริ่มต้นของอุปกรณ์ชนิดนั้น (การ์ดหน่วยความจำและไดรฟ์ USB ตั้งค่าแยกกัน) และจะเปิดหน้าต่างนำเข้าทุกครั้งที่เสียบ เปลี่ยนการกระทำเริ่มต้นได้ในการตั้งค่า “การเล่นอัตโนมัติ” ของ Windows",
  settingsAutoplayOpenWindows: "เปิดการตั้งค่าการเล่นอัตโนมัติของ Windows",
  settingsGraphics: "กราฟิก",
  settingsHardwareAccelerationToggle: "ใช้การเร่งความเร็วกราฟิก",
  bgAutoThumbs: (n: number) => `กำลังสร้างภาพขนาดย่ออัตโนมัติ (เหลืออีก ${num(n)})`,
  bgAutoThumbsShort: (n: number) => `ภาพขนาดย่อ: เหลืออีก ${num(n)}`,
  bgAutoThumbsPaused: (n: number) => `หยุดพักการสร้างภาพขนาดย่ออยู่ (เหลืออีก ${num(n)})`,
  bgAutoThumbsPausedShort: (n: number) => `หยุดพัก: เหลืออีก ${num(n)}`,
  autoThumbsHeading: "กำลังสร้างภาพขนาดย่ออัตโนมัติ",
  autoThumbsPausedHeading: "หยุดพักการสร้างภาพขนาดย่ออยู่",
  autoThumbsBody: (n: number) =>
    `เหลืออีก ${num(n)} รูป ทำให้รูปแสดงได้ลื่นแม้จะเลื่อนเส้นเวลาเร็วๆ รูปที่อยู่บนคลาวด์เท่านั้นจะไม่ถูกสร้างภาพขนาดย่อ`,
  autoThumbsPause: "หยุดพัก",
  autoThumbsResume: "ทำต่อ",
  autoThumbsOpenSettings: "เปิดการตั้งค่า",
  settingsThumbnails: "ภาพขนาดย่อ",
  settingsAutoThumbsToggle: "สร้างภาพขนาดย่ออัตโนมัติ",
  settingsAutoThumbsNote:
    "สร้างภาพขนาดย่อของทั้งคลังภาพในเบื้องหลัง เริ่มจากรูปล่าสุด ทำให้รูปแสดงได้ลื่นแม้จะเลื่อนเร็วๆ ไปยังปีที่ยังไม่เคยเปิด ระหว่างนั้นจะใช้ CPU และดิสก์ รูปที่อยู่บนคลาวด์เท่านั้น (เช่น ไฟล์ “ออนไลน์เท่านั้น” ของ OneDrive) จะไม่ถูกดาวน์โหลดและไม่ถูกสร้างภาพขนาดย่อ ถ้าปิดไว้ จะสร้างภาพขนาดย่อเฉพาะรูปที่แสดงบนหน้าจอ",
  settingsAutoThumbsAtCap: "พื้นที่เก็บภาพขนาดย่อถึง 80% ของขีดจำกัดแล้ว จึงหยุดการสร้างอัตโนมัติ",
  settingsThumbCap: "ขีดจำกัดพื้นที่เก็บภาพขนาดย่อ",
  settingsThumbCapUnlimited: "ไม่จำกัด",
  settingsThumbCapUsage: (size: string, n: number) => `ตอนนี้ใช้อยู่ ${size} (ภาพขนาดย่อ ${num(n)} รูป) `,
  settingsThumbCapFits: (n: number) =>
    `ขีดจำกัดนี้พอสำหรับภาพขนาดย่อประมาณ ${num(n)} รูป ถ้าเกิน ภาพขนาดย่อของรูปที่ไม่ได้ดูนานจะถูกลบก่อน (ไฟล์รูปต้นฉบับไม่ถูกลบ)`,
  settingsThumbCapNoLimit: "ไม่มีขีดจำกัด ภาพขนาดย่อจะไม่ถูกลบโดยอัตโนมัติ",
  settingsRebuildThumbs: "สร้างภาพขนาดย่อใหม่",
  settingsRebuildThumbsNote:
    "ใช้เมื่อภาพขนาดย่อแสดงผิด หรือทิศทางของรูปไม่ถูกต้อง จะลบภาพขนาดย่อที่มีอยู่ทั้งหมดแล้วสร้างใหม่ (ไฟล์รูปต้นฉบับไม่ถูกลบ)",
  settingsRebuildThumbsButton: "สร้างใหม่…",
  rebuildThumbsConfirm:
    "ต้องการลบภาพขนาดย่อที่มีอยู่ทั้งหมดแล้วสร้างใหม่หรือไม่ ไฟล์รูปต้นฉบับไม่ถูกลบ ภาพขนาดย่อจะถูกสร้างตามลำดับเมื่อรูปแสดงบนหน้าจอ",
  rebuildThumbsOk: "สร้างใหม่",
  dayUnread: "รูปที่กำลังอ่าน",
  calendarUnread: (n: number) =>
    `มีรูป ${num(n)} รูปที่กำลังอ่านวันที่ถ่าย เมื่ออ่านเสร็จจะแสดงที่นี่`,
  searchKeyHint: {
    year: "กรองตามปีที่ถ่าย (พุทธศักราชหรือคริสต์ศักราช)",
    camera: "กรองตามกล้อง",
    kind: "กรองตามชนิด (photo, raw, video)",
    folder: "กรองตามชื่อโฟลเดอร์",
    fav: "เฉพาะรายการโปรด (★)",
    pick: "เฉพาะที่ปักธงไว้ (⚑)",
  },
  settingsHardwareAccelerationNote:
    "โดยปกติให้เปิดไว้ ถ้ามีบางอย่างแสดงผิดบนหน้าจอ ลองปิดดูได้ เมื่อปิด การเล่นวิดีโอจะใช้ CPU มากขึ้น การเปลี่ยนจะมีผลเมื่อเริ่ม pictkura ครั้งถัดไป",
  settingsImportWaitingFrom: (path: string) =>
    `มีการนำเข้าจาก ${path} รออยู่ จะเปิดเมื่อปิดการตั้งค่า`,
  settingsImportWaiting: "มีการนำเข้ารออยู่ จะเปิดเมื่อปิดการตั้งค่า",
  settingsImportWaitingOpen: "ปิดแล้วนำเข้า",
  settingsAbout: "เกี่ยวกับ",
  settingsAboutLicense: "เผยแพร่ภายใต้สัญญาอนุญาต MIT",
  settingsManual: "คู่มือ",
  settingsOssLicenses: "โอเพนซอร์สที่ใช้",
  settingsDocNotBundled: "(ไม่ได้แนบมาเมื่อรันแบบพัฒนา)",
  settingsLog: "เปิดบันทึก",
  settingsLogNone: "(ยังไม่มีรายการบันทึก)",
  settingsOpenFailed: "เปิดไม่ได้",
  settingsLogNote:
    "เขียนทีละหนึ่งบรรทัดเฉพาะเมื่อเกิดข้อผิดพลาด และเก็บไว้ในเครื่องนี้เท่านั้น ไม่ส่งไปที่ใด",
  settingsLanguage: "ภาษา",
  settingsLanguageSystem: "ตามระบบ",
  settingsLanguageNote:
    "เมื่อเลือก หน้าต่างจะโหลดใหม่ การคัดลอกจะทำต่อในเบื้องหลัง แต่หน้าต่างนำเข้าจะปิดและจะไม่เห็นความคืบหน้า ถ้ากำลังนำเข้า ให้รอจนเสร็จก่อนเปลี่ยนภาษา",
  settingsLanguageMacNote:
    "หน้าต่างของ macOS เช่น หน้าต่างบันทึกและกล่องยืนยัน จะเป็นภาษานี้ตั้งแต่เริ่ม pictkura ครั้งถัดไป",
  settingsTheme: "ธีม",
  themeSystem: "ตามระบบ",
  themeLight: "สว่าง",
  themeDark: "มืด",
  settingsEditors: "แอปแก้ไข",
  settingsEditorsNote: "แอปที่เลือกจาก “เปิดด้วยแอปอื่น…”",
  settingsForgetEditor: "เอาออกจากรายการ",
  calendarEmpty: "ไม่มีรูปภาพ",
  filterEmptyTitle: (conds: string) => `ไม่มีรูปที่ตรงกับตัวกรองนี้: ${conds}`,
  filterEmptyMessage: "ล้างการค้นหาหรือตัวกรองที่เลือกไว้ด้านซ้าย แล้วรูปอื่นจะแสดงด้วย",
  filterEmptyStillIndexing: "การนำเข้าหรือการสร้างดัชนียังไม่เสร็จ อาจมีรูปเพิ่มขึ้นในภายหลัง",
  filterCondQuery: (q: string) => `การค้นหา “${q}”`,
  filterCondCamera: (name: string) => `กล้อง ${name}`,
  filterEmptyClearSearch: "ล้างการค้นหา",
  errGoogleOverlapsRoot: "เลือกโฟลเดอร์คลังภาพ โฟลเดอร์ที่อยู่ข้างใน หรือโฟลเดอร์ที่ครอบอยู่ไม่ได้",
  errGoogleInsideSync: "เลือกตำแหน่งในโฟลเดอร์ที่ซิงค์ (OneDrive, Google Drive, Dropbox, iCloud Drive ฯลฯ) ไม่ได้",
  errGoogleNoHardLinks: "วางในไดรฟ์นี้ไม่ได้ (exFAT, FAT และระบบไฟล์อื่นๆ ที่สร้างฮาร์ดลิงก์ไม่ได้)",
  errGoogleWholeVolume: "ปลายทางการนำเข้าคือทั้งไดรฟ์ จึงไม่มีที่สำหรับวางโฟลเดอร์ขาออก เปลี่ยนปลายทางการนำเข้า",
  errGoogleNoName: "เลือกตัวไดรฟ์เองไม่ได้ เลือกโฟลเดอร์ในไดรฟ์",
  errGoogleLinkInTheWay: "โฟลเดอร์ขาออกเป็นลิงก์สัญลักษณ์ เลือกตำแหน่งอื่น",
  errGoogleIo: "อ่านหรือเขียนโฟลเดอร์ขาออกไม่ได้",
  errGoogleOtherDrive: "เลือกโฟลเดอร์ในไดรฟ์เดียวกับปลายทางการนำเข้า",
  errNotFound: "ไม่พบรายการของรูปนี้",
  errAppGone: "แอปนี้ไม่อยู่ในตัวเลือกการเปิดของรูปนี้แล้ว ลองอีกครั้ง",
  errOpenWith: "เปิดด้วยแอปนี้ไม่ได้",
  errRotateNoOrientation: "รูปนี้ไม่มีข้อมูลทิศทาง จึงหมุนไม่ได้",
  errRotateXmp: "ขัดแย้งกับข้อมูลทิศทางที่แอปแต่งรูปใช้ (XMP) จึงหมุนรูปไม่ได้",
  errRotateCloudOnly: "รูปนี้อยู่บนคลาวด์เท่านั้น จึงหมุนไม่ได้ ดาวน์โหลดก่อนแล้วลองอีกครั้ง",
  errRotateCameraCard: "รูปในการ์ดของกล้องถูกป้องกันไม่ให้แก้ไขในฐานะต้นทางการนำเข้า จึงหมุนไม่ได้ นำเข้าก่อนแล้วจึงหมุน",
  errRotateNotReady: "กำลังอ่านข้อมูลของรูป รอสักครู่แล้วลองอีกครั้ง",
  errRotateChanged: "ไฟล์ถูกเปลี่ยนจากที่อื่นระหว่างหมุน ลองอีกครั้ง",
  errRotateBusy: "กำลังตรวจสอบโฟลเดอร์ รอสักครู่แล้วลองอีกครั้ง",
  errRotateWrite: "เขียนไฟล์ไม่ได้ จึงไม่ได้หมุน ตรวจสอบว่าไม่ได้เปิดอยู่ในแอปอื่น และไม่ได้เป็นแบบอ่านอย่างเดียว",
  errRotateLeftChanged: "เกิดข้อผิดพลาดหลังเขียนไฟล์ใหม่และเปลี่ยนกลับตามเดิมไม่ได้ รูปจึงอาจอยู่ในทิศทางที่หมุนไปแล้ว ดูรายละเอียดในบันทึก",
  errRotateCannotRestore: "ไม่อาจเปลี่ยนรูปนี้กลับเป็นทิศทางก่อนที่ pictkura จะหมุนได้แล้ว เช่น เพราะแอปอื่นแก้ไขไป",
  errDb: "อ่านหรือเขียนดัชนีไม่ได้",
  errConfigIo: "อ่านหรือเขียนไฟล์การตั้งค่าไม่ได้",
  errConfigFormat: "อ่านเนื้อหาของไฟล์การตั้งค่าไม่ได้",
  errNoDestination: "ยังไม่ได้เลือกปลายทาง",
  errRootManaged:
    "เพิ่มคลังที่แอปอื่นจัดการเป็นโฟลเดอร์ไม่ได้ (ข้างในเป็นไฟล์ภายในของแอปนั้น)",
  errDestManaged:
    "ใช้คลังที่แอปอื่นจัดการเป็นปลายทางไม่ได้ (ข้างในเป็นไฟล์ภายในของแอปนั้น)",
  errNoImageToExtract: "ไม่มีภาพที่ดึงออกมาได้ในไฟล์นี้",
  errSourceUnreadable: "อ่านโฟลเดอร์ต้นทางไม่ได้",
  errSourceManaged:
    "นำเข้าจากภายในคลังที่แอปอื่นจัดการไม่ได้ เอานามสกุล (.photoslibrary ฯลฯ) ออกจากชื่อโฟลเดอร์ แล้วเลือกอีกครั้ง",
  errExportDest: "สร้างโฟลเดอร์ปลายทางของการส่งออกไม่ได้",
  errExportManaged: "ส่งออกไปที่นี่ไม่ได้ (เป็นแพ็กเกจที่แอปอื่นจัดการ)",
  errFolderMissing: "ไม่พบโฟลเดอร์",
  fileOpBusy: "รอให้การทำงานก่อนหน้าเสร็จ แล้วลองอีกครั้ง",
  errFolderNotAbsolute: "ระบุเส้นทางเต็มของโฟลเดอร์",
  errTrashFailed: "ย้ายไปยังถังรีไซเคิลไม่ได้",
  errTrashUnreachable: "ไม่พบไดรฟ์หรือโฟลเดอร์ จึงย้ายไปยังถังรีไซเคิลไม่ได้",
  errTrashPartly: (n: number) =>
    `ย้าย ${num(n)} รูปไปยังถังรีไซเคิลแล้ว ที่เหลือย้ายไม่ได้`,
  errNoLogYet: "ยังไม่มีรายการบันทึก",
  errOutgoingFolderMissing:
    "ไม่พบโฟลเดอร์ขาออก จะถูกสร้างเมื่อเปิดการวางในโฟลเดอร์ขาออก (ถ้าเปิดอยู่แล้ว ให้ปิดแล้วเปิดใหม่)",
  errOpenOutgoingFailed:
    "เปิดโฟลเดอร์ขาออกไม่ได้ คัดลอกตำแหน่งด้วย “คัดลอกเส้นทาง” แล้วเปิดจากที่นั่น",
  errNotBundled: "ไม่ได้แนบมาในสภาพแวดล้อมนี้",
  errNoStoreLink: "ไม่มีที่ดาวน์โหลดสำหรับระบบปฏิบัติการนี้",
  errBadKind: "ไม่ทราบว่าจะเปิดอย่างไร",
  errTooManyIds: (n: number) => `ทำได้ครั้งละไม่เกิน ${num(n)} รายการ`,
};
