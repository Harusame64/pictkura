/**
 * ベトナム語の辞書。キーの正は `ja.ts`——抜けや余りがあればコンパイルエラーになる。
 *
 * **ベトナムの標準語（vi-VN）で書く。** 語は発明せず、既にベトナムで使われているものへ合わせる
 * （独・西・仏・葡・韓と同じ方針）:
 *
 * - **声調記号は Apple と Microsoft の vi と同じ置き方**（`xóa`・`hòa`・`hủy`・`tùy`。正書法の呼び名では
 *   旧式＝kiểu cũ。新式の `xoá`・`hoà` にしない）。
 *   字は合成済みの1字（NFC）で書く——分解した形だと、検索や比べる処理で同じ語にならない
 * - **文体は Windows・macOS の vi と同じ、主語を省いた丁寧な命令形**。頼む文は `Hãy …`、
 *   確認の問いは `Bạn có muốn … không?`。釦とメニューの項目は動詞の短い形（`Xóa`・`Hủy`・`Lưu`）。
 *   **マウスは `bấm`、キーは `nhấn`**（Microsoft の vi の書き分け）
 * - **⚑ は `gắn cờ`**（旗を付ける。Lightroom の Flag の通り名）。**⚑ に `chọn` を使わない**——
 *   複数選択が `chọn` / `bỏ chọn` なので、西語の `indicador`・韓国語の `플래그` と同じ理由で分ける。
 *   ✕ は **`định bỏ`**（捨てるつもり＝ボツの候補）。`loại` は種類の絞り込み（`Loại`）と同じ語になるので、
 *   ✕ 側には使わない。⚑ と ✕ の両方を覆う文字列（`judgeUnflag`、ショートカットの U の行）は、
 *   日本語の「判定」と同じ中立の `đánh giá` にする
 * - **アプリの蔵書は `thư viện`、写真アプリは Apple の vi の名前 `Ảnh`**（`ứng dụng Ảnh`）。
 *   写真アプリの蔵書は `thư viện của ứng dụng Ảnh` と、持ち主を付けて言い分ける
 * - **OSの用語は引いてくる**。Apple の vi（loctable で確認）: `Hủy`・`Xóa`・`Thùng rác`・`Cài đặt…`・
 *   `Lưu`・`Sao chép`・`Toàn màn hình`・`Mở bằng`・`Tài liệu`・macOS の
 *   `Cài đặt hệ thống → Quyền riêng tư & Bảo mật`。Windows の vi: `Tự động phát`（自動再生）・
 *   `Hiển thị thêm tùy chọn`（Windows 11 のエクスプローラー）・`File Explorer`（vi でも英語名のまま）・
 *   `hình thu nhỏ`（サムネイル）・Microsoft Store の `Phần mở rộng hình ảnh HEIF` /
 *   `Phần mở rộng video HEVC`（vi-VN の店のページで確かめた。ブラウザの拡張の `Tiện ích mở rộng` ではない）
 * - **送り出しは `thư mục gửi đi`、書き出しは `xuất`**——ja が「送り出し」と「書き出し」を分けるのと同じく割る
 * - **取り込みは `nhập`**（Apple の Photos の Import と同じ）
 * - **ゴミ箱は `Thùng rác`**——Windows も macOS も同じ語なので、OSで割れない
 * - **金額は言わない**（`trả phí (giá thấp)`）。ストアの値段は国と時期で動くので、ja の「数百円」をドンに直さない
 * - **確認画面の取消は `Hủy`**（AppKit の Cancel。違うと macOS で Esc が効かない）
 *
 * **単複は無い**（ja・zh・ko と同じ）。`one()` を使わない。数は類別詞の前に置く
 * （`5 ảnh`・`3 mục`・`2 video`・`4 tệp`）。数のすぐ後ろに名詞が来るだけで、形は変わらない。
 */
import { folderExample } from "./folderExample.ts";
import { num } from "./plural.ts";
import type { Dict } from "./ja.ts";

export const vi: Dict = {
  appName: "pictkura",
  viewThumbnails: "Hình thu nhỏ",
  viewCalendar: "Lịch",
  searchPlaceholder: "Tìm kiếm (tên tệp, thư mục, máy ảnh, 2019-08, year:2019)",
  searchClear: "Xóa tìm kiếm (Esc)",
  commandPalette: "Bảng lệnh",
  importFromUsb: "Nhập từ USB",
  rescan: "Quét lại",
  size: "Kích thước",
  packDays: "Xếp các ngày có ít ảnh trên một hàng",
  itemsCount: (n: number) => `${num(n)} mục`,
  navPlaces: "Vị trí ảnh",
  navAllPhotos: "Tất cả ảnh",
  navFavorites: "★ Yêu thích",
  navPicked: "⚑ Đã gắn cờ",
  navOutgoing: "Thư mục gửi đi",
  outgoingGuide:
    "Hãy chọn thư mục gửi đi này làm thư mục sao lưu (đồng bộ) trong ứng dụng của dịch vụ ảnh. Kể từ đó, mỗi lần nhập, ảnh được xếp vào đây và dịch vụ sẽ tự lấy. Nếu dùng Google Photos: hãy thêm thư mục này vào mục “Sao lưu thư mục” của Google Photos.",
  navKinds: "Loại",
  kindAll: "Tất cả",
  kindPhoto: "Ảnh",
  kindRaw: "RAW",
  kindVideo: "Video",
  shortcutsTitle: "Phím tắt (?)",
  keyCtrl: "Ctrl",
  actionShortcuts: "Hiển thị danh sách phím tắt",
  shortcutGroups: [
    {
      title: "Danh sách",
      keys: [
        ["Ctrl+K / ⌘K", "Bảng lệnh (đến một ngày hoặc máy ảnh, tìm kiếm, nhập)"],
        ["Ctrl+, / ⌘,", "Mở Cài đặt (giống bánh răng trên thanh công cụ)"],
        ["Ctrl+A / ⌘A", "Chọn tất cả những gì khớp với tìm kiếm và bộ lọc hiện tại"],
        ["Shift + bấm", "Chọn từ ô bấm lần trước đến ô này"],
        ["Ctrl + bấm", "Chọn hoặc bỏ chọn một ảnh (trên macOS là ⌘ + bấm)"],
        ["Bấm tiêu đề ngày", "Chọn cả ngày đó (bấm lần nữa để bỏ chọn)"],
        ["Esc", "Bỏ chọn"],
      ],
    },
    {
      title: "Xem ảnh lớn",
      keys: [
        ["← / →", "Ảnh trước / ảnh sau"],
        ["P", "Gắn cờ (⚑). Mặc định sẽ chuyển ngay sang ảnh sau"],
        ["X", "Đánh dấu định bỏ (✕). Khi đóng, các ảnh này được chuyển vào Thùng rác cùng lúc"],
        ["U", "Hủy đánh giá của ảnh này (bỏ ⚑ và ✕)"],
        ["Ctrl+C / ⌘C", "Sao chép hình đang hiển thị vào bảng tạm"],
        ["Ctrl+S / ⌘S", "Lưu hình đang hiển thị thành tệp"],
        ["Ctrl+P / ⌘P", "In ảnh đang hiển thị"],
        ["Ctrl+1–3 / ⌘1–3", "Mở bằng ứng dụng thứ 1–3 trong mục “Mở bằng” của menu chuột phải"],
        ["F", "Thêm hoặc bỏ yêu thích (★)"],
        ["I", "Thông tin tệp và thông tin chụp (máy ảnh, ống kính, khẩu độ, tốc độ màn trập, ISO, tiêu cự, GPS)"],
        ["Space", "Trình chiếu. Với video: phát / tạm dừng"],
        ["1 / 0", "1 chuyển giữa kích thước thực 100% ⇔ vừa màn hình, 0 luôn vừa màn hình"],
        ["L", "Lặp video (tắt → tất cả video → video này)"],
        ["Shift+← / →", "Video: lùi hoặc tới 5 giây"],
        ["↑ / ↓", "Video: tăng hoặc giảm âm lượng"],
        ["M", "Video: bật hoặc tắt tiếng"],
        ["F11", "Toàn màn hình"],
        ["Esc", "Đóng"],
      ],
    },
    {
      title: "Chuột (khi đang xem ảnh lớn)",
      keys: [
        ["Bấm đúp", "Kích thước thực 100% ⇔ vừa màn hình"],
        ["Con lăn", "Phóng to / thu nhỏ"],
        ["Kéo", "Di chuyển khi đang phóng to"],
        ["Bấm chuột phải", "Mở menu (mở, sao chép, xoay, in, thông tin, xóa…)"],
        ["Bấm dải ảnh bên dưới", "Chuyển đến các ảnh trước hoặc sau"],
      ],
    },
  ] as { title: string; keys: [string, string][] }[],
  /** 「và」でなく「&」: 横の「N thiết bị khác」と1行に収まらず 3px 足りなかった（win の実機、#385） */
  navCameras: "Máy ảnh & thẻ nhớ",
  navLibraryFolders: "Thư mục thư viện",
  navDrives: "Ổ đĩa",
  navAddFolder: "Thêm thư mục",
  add: "Thêm",
  browse: "Duyệt…",
  addFolderPlaceholder: folderExample("Ví dụ: ", "ten-ban"),
  pickLibraryFolder: "Chọn thư mục để thêm vào thư viện",
  /** 見出し「Máy ảnh & thẻ nhớ」の横に1行で収める。`N thiết bị khác` は2台以上で 0.6px 足りなかった（win の実機、#385） */
  showMore: (n: number) => `${num(n)} khác`,
  collapse: "Thu gọn",
  photosCount: (n: number) => `${num(n)} ảnh`,
  memoriesTitle: (years: number) => `Ngày này ${num(years)} năm trước`,
  viewerFavorite: "Yêu thích (F)",
  viewerShowLibrary: "Xem trong danh sách",
  viewerPick: "Gắn cờ (P)",
  viewerUnpick: "Bỏ cờ (U)",
  viewerPicked: "Ảnh đã gắn cờ",
  judgeFav: "Yêu thích",
  judgeUnfav: "Đã bỏ yêu thích",
  judgePick: "Đã gắn cờ",
  judgeUnflag: "Đã hủy đánh giá",
  viewerReject: "Đánh dấu định bỏ (X)",
  viewerRejected: "Ảnh định bỏ",
  favoriteMark: "Yêu thích",
  viewerMutedHint: "Đang tắt tiếng — bấm để bật âm thanh",
  rejectChip: (n: number) => `✕ ${num(n)}`,
  rejectChipTitle: "Xem lại các ảnh định bỏ",
  rejectGateTitle: (n: number) => `Chuyển ${num(n)} ảnh vào Thùng rác`,
  rejectGateNote: "Có thể khôi phục từ Thùng rác (khi khôi phục, ảnh cũng trở lại danh sách)",
  rejectGateRestore: "Giữ lại",
  rejectGateBack: "Quay lại",
  rejectGateDiscard: "Đóng mà không xóa",
  rejectGateConfirm: (n: number) => `Chuyển ${num(n)} ảnh vào Thùng rác`,
  rejectGateTrashing: (done: number, total: number) =>
    `Đang chuyển… (${num(done)} / ${num(total)})`,
  updateFound: (v: string) => `Đã có phiên bản mới ${v}`,
  updateOpenPage: "Mở trang tải về",
  updateLater: "Để sau",
  updateCheckNow: "Kiểm tra cập nhật",
  updateChecking: "Đang kiểm tra…",
  updateUpToDate: "Đã là phiên bản mới nhất",
  updateFailed: "Không kiểm tra được",
  updateOnStart: "Kiểm tra phiên bản mới khi khởi động",
  updateOnStartNote:
    "Hỏi GitHub tên phiên bản mới nhất (mỗi ngày một lần). Không gửi ảnh hay tên tệp nào. Nếu tắt, ứng dụng hoàn toàn không kết nối mạng, trừ khi bạn bấm “Kiểm tra cập nhật” ở trên",
  viewerSlideshow: "Trình chiếu (Space)",
  extractSave: (key: string) => `Lưu hình này thành tệp (${key})`,
  extractCopy: (key: string) => `Sao chép hình này vào bảng tạm (${key})`,
  extractSaveTitle: "Nơi lưu hình",
  extractFilter: "Hình ảnh",
  extractSaved: "Đã lưu",
  extractCopied: "Đã sao chép",
  extractCopying: "Đang sao chép…",
  extractFailed: "Không lấy được hình",
  extractSameFile: "Không thể ghi đè lên tệp gốc",
  viewerExif: "Thông tin chụp (I)",
  viewerFullscreen: "Toàn màn hình (F11)",
  viewerRepeatOff: "Lặp lại: tắt (L)",
  viewerRepeatAll: "Lặp lại: tất cả video (L)",
  viewerRepeatOne: "Lặp lại: video này (L)",
  videoPlay: "Phát (Space)",
  videoPause: "Tạm dừng (Space)",
  videoBack: (n: number) => `Lùi ${num(n)} giây`,
  videoForward: (n: number) => `Tới ${num(n)} giây`,
  videoSeek: "Vị trí phát",
  videoMute: "Tắt tiếng (M)",
  videoUnmute: "Bật tiếng (M)",
  videoVolume: "Âm lượng (↑ / ↓)",
  videoSpeed: "Tốc độ phát",
  videoSpeedNormal: "Bình thường",
  videoPip: "Hình trong hình",
  viewerClose: "Đóng (Esc)",
  viewerPrev: "Trước (←)",
  viewerNext: "Sau (→)",
  viewerFitToScreen: "Vừa màn hình (0)",
  viewerActualSize: "Kích thước thực 100% (1) — hoặc bấm đúp",
  actualSizeBadge: "1:1",
  videoUnsupported: "Không thể phát định dạng này trong ứng dụng",
  fileMissing: "Không tìm thấy tệp này (có thể USB hoặc thẻ SD đã bị rút ra, hoặc tệp đã bị di chuyển hay xóa)",
  fileUnreachable: "Không mở được tệp này (ổ đĩa chưa sẵn sàng, hoặc không có quyền truy cập)",
  fileNotShown: "Không hiển thị được tệp này (tệp bị hỏng, hoặc pictkura không đọc được định dạng này)",
  fileNotDownloaded: "Tệp này chưa được tải về (hãy mở lại khi đã có mạng)",
  videoCloudOnly: "Video này nằm trên đám mây",
  videoCloudOnlyNote:
    "Nếu phát trong ứng dụng, video sẽ bắt đầu tải về và không hiện gì cho đến khi tải xong. Mở bằng ứng dụng mặc định thì có thể vừa xem tiến độ vừa tải.",
  videoFailed: "Không phát được video này",
  videoOpenExternal: "Mở bằng ứng dụng mặc định",
  videoCodecNote:
    "Video từ iPhone và các máy tương tự được ghi bằng HEVC (H.265). Để phát cần bộ giải mã của hệ điều hành; trên Windows, đó là một phần mở rộng trả phí (giá thấp) trên Microsoft Store.",
  videoCodecNoteMac:
    "macOS phát được HEVC sẵn, nên có lẽ đây là định dạng ghi hình mà máy không hỗ trợ.",
  videoCodecNoteOther:
    "Có thể hệ thống này chưa cài bộ giải mã cho định dạng ghi hình này.",
  videoCodecHelp: "Xem Phần mở rộng video HEVC (trả phí)",
  loading: "Đang tải…",
  exifTitle: "Thông tin chụp",
  exifCamera: "Máy ảnh",
  exifLens: "Ống kính",
  exifAperture: "Khẩu độ",
  exifShutter: "Tốc độ màn trập",
  exifIso: "ISO",
  exifFocal: "Tiêu cự",
  exifLocation: "Nơi chụp",
  exifNone: "Không có thông tin EXIF",
  paletteInput: "Ngày, máy ảnh, từ khóa, thao tác…",
  paletteNoResults: "Không có kết quả",
  paletteGroupJumpDate: "Đến ngày",
  paletteGroupRecentDays: "Những ngày gần đây",
  paletteGroupCameras: "Lọc theo máy ảnh",
  paletteGroupSearch: "Tìm kiếm",
  paletteGroupActions: "Thao tác",
  paletteSearchFor: (q: string) => `Tìm “${q}”`,
  paletteSearchHint: "Tên tệp, thư mục, máy ảnh",
  paletteSelect: "Chọn",
  paletteRun: "Thực hiện",
  paletteCloseHint: "Đóng",
  actionShowFavorites: "Chỉ hiển thị ảnh yêu thích",
  actionShowPicked: "Chỉ hiển thị ảnh đã gắn cờ",
  actionShowAll: "Hiển thị tất cả ảnh",
  actionCalendar: "Xem theo lịch",
  actionThumbnails: "Xem hình thu nhỏ",
  indexBuilding: "Đang tạo chỉ mục tìm kiếm… ",
  bgScanning: "Đang cập nhật thư viện…",
  bgThumbs: (n: number) => `Đang đọc ảnh (còn ${num(n)} ảnh)`,
  bgScanningShort: "Đang cập nhật",
  bgThumbsShort: (n: number) => `Còn ${num(n)}`,
  cameraScanning: "Đang đọc thông tin máy ảnh… ",
  indexIncompleteWarning:
    "⚠︎ Việc tạo chỉ mục tìm kiếm đã bị ngắt — kết quả tìm kiếm đang thiếu một phần (lần khởi động sau sẽ làm tiếp)",
  indexProgressSuffix: "% — cho đến khi xong, kết quả tìm kiếm sẽ thiếu một phần",
  removeRoot: (path: string) => `Gỡ ${path} khỏi thư viện`,
  rootMissingNotice: (name: string, count: number) =>
    `Không tìm thấy thư mục “${name}”${count > 0 ? ` (không mở được ${num(count)} ảnh trong đó)` : ""}. Nếu thư mục nằm trên USB hoặc thẻ SD, hãy cắm vào rồi bấm “Quét lại”.`,
  rootsMissingNotice: (names: string, count: number) =>
    `Có thư mục không tìm thấy: ${names}${count > 0 ? ` (tổng cộng không mở được ${num(count)} ảnh)` : ""}. Nếu chúng nằm trên USB hoặc thẻ SD, hãy cắm vào rồi bấm “Quét lại”. Thư mục không dùng nữa có thể gỡ khỏi thư viện bằng nút ✕ trong danh sách bên trái (tệp ảnh không bị xóa).`,
  rootRemoveFromLibrary: "Gỡ khỏi thư viện",
  rootRemoveKeepsFiles: "Chỉ gỡ khỏi danh sách thư viện. Tệp ảnh không bị xóa",
  rootRemoveConfirm: (name: string) =>
    `Bạn có muốn gỡ “${name}” khỏi thư viện không?\nTệp ảnh không bị xóa, nhưng các dấu ★ và ⚑ đã gắn cho ảnh trong đó sẽ mất.`,
  rootTempConfirm: (path: string) =>
    `“${path}” nằm trong một thư mục tạm.\nHệ điều hành hoặc ứng dụng khác có thể xóa tệp trong đó mà bạn không biết. Bạn vẫn muốn thêm vào thư viện chứ?`,
  rootTempConfirmOk: "Vẫn thêm",
  destTempConfirm: (path: string) =>
    `“${path}” nằm trong một thư mục tạm.\nẢnh nhập vào đây có thể bị hệ điều hành hoặc ứng dụng khác xóa mà bạn không biết. Sau khi xóa thẻ, những ảnh đó sẽ không còn ở đâu nữa. Bạn vẫn muốn dùng làm nơi sao chép đến chứ?`,
  destTempConfirmOk: "Dùng làm nơi sao chép đến",
  destTempWarning:
    "⚠︎ Nơi sao chép đến nằm trong một thư mục tạm. Ảnh đã nhập có thể biến mất mà bạn không biết.",
  rootTempTip: (path: string) =>
    `${path} — nằm trong một thư mục tạm. Hệ điều hành hoặc ứng dụng khác có thể xóa tệp trong đó mà bạn không biết`,
  rootMissingTempTip: (path: string) =>
    `${path} — không tìm thấy. Thư mục này nằm trong một thư mục tạm, nên có thể đã bị hệ điều hành hoặc ứng dụng khác xóa`,
  rootMissingTip: (path: string) =>
    `${path} — không tìm thấy. Nếu nằm trên USB hoặc thẻ SD, hãy cắm vào rồi bấm “Quét lại”`,
  importFrom: (path: string) => `Nhập từ ${path}`,
  filterByCamera: (name: string) => `Chỉ hiển thị ảnh chụp bằng ${name}`,
  scrubRailLabel: "Dòng thời gian (kéo để di chuyển)",
  importing: (done: number, total: number) => `Đang nhập… ${num(done)}/${num(total)}`,
  importDone: (copied: number, skipped: number) =>
    `Đã nhập xong: sao chép ${num(copied)}, bỏ qua ${num(skipped)}`,
  importFailed: (n: number) => `, lỗi ${num(n)}`,
  importIncomplete: " ⚠︎ Có thư mục không đọc được (đừng xóa thẻ)",
  syncDone: (added: number, changed: number, removed: number) =>
    `Thêm ${num(added)}, thay đổi ${num(changed)}, xóa ${num(removed)}`,
  drivesReturnedScanned: (added: number, changed: number) =>
    `Đã đọc lại các thư mục trên ổ vừa cắm vào (thêm ${num(added)}, thay đổi ${num(changed)})`,
  pickSource: "Chọn thư mục để nhập (USB / DCIM)",
  pickDestination: "Chọn thư mục sao chép đến",
  wizardTitle: "Nhập",
  wizardSources: "Nguồn",
  wizardOtherFolder: "Thư mục khác…",
  wizardRefresh: "Tìm lại ổ đĩa",
  wizardRemovable: "Ổ di động",
  wizardNoDrives: "Không tìm thấy ổ đĩa",
  emptyTitle: "Chưa có ảnh nào",
  emptyTitleFailed: "Không hiển thị được danh sách",
  emptyTitleChecking: "Đang kiểm tra",
  emptyTitleStartupFailed: "Đồng bộ khi khởi động không hoàn tất",
  emptyStartupFailed:
    "Việc đồng bộ khi khởi động không hoàn tất. Dù có ảnh, chúng có thể chưa vào danh sách. Hãy bấm “Quét lại”. Nếu vẫn không được, hãy mở lại ứng dụng.",
  emptyTitleMissing: "Có vị trí không tìm thấy",
  emptyTitleUnreadable: "Có vị trí không mở được",
  emptyNoRoots:
    "Chưa thiết lập thư mục thư viện nào. Hãy nhập từ thẻ, hoặc chọn một thư mục có ảnh.",
  emptyMissing: (names: string) =>
    `Không tìm thấy các vị trí sau: ${names}. Nếu chúng nằm trên USB hoặc thẻ SD, hãy cắm vào rồi bấm “Quét lại”.`,
  emptyUnreadableMac: (names: string) =>
    `Không mở được các vị trí sau: ${names}. Hãy cho phép pictkura truy cập thư mục đó (Màn hình nền, Tài liệu, ổ ngoài…) trong “Cài đặt hệ thống → Quyền riêng tư & Bảo mật”. Nếu là thư mục mạng, hãy kiểm tra kết nối rồi bấm “Quét lại”.`,
  emptyUnreadableWin: (names: string) =>
    `Không mở được các vị trí sau: ${names}. Hãy kiểm tra quyền truy cập thư mục. Nếu là ổ mạng, hãy kiểm tra kết nối rồi bấm “Quét lại”.`,
  emptyUnreadableOther: (names: string) =>
    `Không mở được các vị trí sau: ${names}. Hãy kiểm tra xem bạn có quyền đọc không, rồi bấm “Quét lại”.`,
  listSeparator: ", ",
  /** `andMore` が `và` で始まるので、その前は空白だけ（ベトナム語は `và` の前にカンマを打たない） */
  listLastSeparator: " ",
  andMore: (n: number) => `và ${num(n)} mục khác`,
  emptyRootIsPackage:
    "Trong các thư mục thư viện, có một mục đặt vào chính thư viện của ứng dụng Ảnh. pictkura không đọc bên trong thư viện đó, nên sẽ không có gì hiện ra từ mục này. Hãy chọn lại một thư mục có ảnh, hoặc nhập từ thẻ.",
  emptyPhotoLibrary:
    "Ngoài thư viện của ứng dụng Ảnh, không tìm thấy gì pictkura đọc được. Mặc định, pictkura không đọc bên trong ứng dụng Ảnh (phần lớn ảnh gốc nằm trên iCloud, không có trên máy). Hãy nhập từ thẻ, hoặc chọn một thư mục có ảnh.",
  emptyManagedLibrary:
    "Ngoài thư viện của các ứng dụng quản lý ảnh (Ảnh, iPhoto, Aperture…), không tìm thấy gì pictkura đọc được. pictkura không đọc bên trong các thư viện đó (vì dù có lập chỉ mục, những thay đổi về sau cũng không được cập nhật và chỉ mục sẽ bị cũ). Hãy nhập từ thẻ, hoặc chọn một thư mục có ảnh.",
  emptyRootIsManagedLibrary:
    "Trong các thư mục thư viện, có một mục đặt vào chính thư viện của một ứng dụng quản lý ảnh (Ảnh, iPhoto, Aperture…). pictkura không đọc bên trong thư viện đó, nên sẽ không có gì hiện ra từ mục này. Hãy chọn lại một thư mục có ảnh, hoặc nhập từ thẻ.",
  emptyAllExcluded: (names: string) =>
    `Mọi thứ tìm thấy đều bị bỏ qua theo cài đặt loại trừ (ví dụ: ${names}). Có thể thay đổi trong tệp pictkura.toml ở thư mục cài đặt.`,
  emptyNothingHere:
    "Chưa tìm thấy hình ảnh nào pictkura đọc được. Hãy nhập từ thẻ, hoặc chọn một thư mục có ảnh.",
  calendarChecking: "Đang kiểm tra…",
  emptyTitleStalled: "Có vị trí không phản hồi",
  emptyStalled: (names: string) =>
    `Các vị trí sau không phản hồi: ${names}. Nếu là thư mục mạng, hãy kiểm tra kết nối rồi bấm “Quét lại”. Nếu cứ để chúng ngắt kết nối, hãy gỡ chúng khỏi thư mục thư viện để kết quả của các vị trí còn lại hiện ra.`,
  emptyChecking:
    "Đang kiểm tra các thư mục. Nếu là thư mục mạng, hãy kiểm tra kết nối rồi bấm “Quét lại”.",
  emptyLoadFailed:
    "Không tải được danh sách. Hãy bấm “Quét lại”, hoặc mở lại ứng dụng.",
  wizardPickFolderHint: "Chọn một thư mục bên trái để xem ảnh trong đó",
  wizardNoImages: "Không có ảnh trong thư mục này",
  wizardUnreadable: "Không đọc được thư mục (có thể đã bị tháo ra)",
  wizardCounting: "Đang tải…",
  wizardSelectAll: "Chọn tất cả",
  wizardSelectNew: "Chỉ chọn ảnh chưa nhập",
  wizardClearSelection: "Bỏ chọn",
  wizardSelected: (n: number) => `Đã chọn ${num(n)} ảnh`,
  wizardImportedBadge: "✓",
  wizardImportedTitle: "Đã nhập (nơi sao chép đến đã có tệp giống hệt)",
  wizardUnsureBadge: "?",
  wizardUnsureTitle:
    "Trên thẻ có từ hai tệp trở lên cùng tên. Chưa đọc nội dung thì chưa biết tệp ở nơi sao chép đến có phải là ảnh này không (khi nhập sẽ kiểm tra; nếu giống nhau thì không tạo thêm bản sao)",
  wizardDestination: "Nơi sao chép đến",
  wizardChangeDestination: "Đổi",
  wizardStructure: "Cách xếp",
  wizardImportButton: (n: number) => `Nhập ${num(n)} ảnh`,
  wizardImportAll: "Nhập cả thư mục này (gồm cả thư mục con)",
  wizardImportAllShort: "Cả thư mục",
  wizardDeep: "Gồm cả thư mục con",
  wizardDeepHint: "Quét toàn bộ thẻ nhớ và liệt kê ra (không cần biết ảnh nằm ở đâu)",
  wizardScanning: "Đang tìm trong thẻ nhớ…",
  wizardTruncated: (n: number) =>
    `Quá nhiều nên chỉ hiển thị ${num(n)} ảnh đầu tiên. Muốn nhập hết, hãy dùng “Cả thư mục”`,
  wizardScanIncomplete: "⚠︎ Có thư mục không đọc được (có thể bị sót ảnh)",
  decoderHeifNotice: (n: number) =>
    `⚠︎ Không tạo được hình thu nhỏ cho ${num(n)} ảnh HEIC/HEIF trên máy này (mở ra cũng không hiển thị được). Ngoài “Phần mở rộng hình ảnh HEIF” miễn phí, cần thêm “Phần mở rộng video HEVC” trả phí (giá thấp) để giải mã điểm ảnh`,
  decoderHeifNoticeMac: (n: number) =>
    `⚠︎ Không tạo được hình thu nhỏ cho ${num(n)} ảnh HEIC/HEIF trên máy này (mở ra cũng không hiển thị được)`,
  decoderHeifNoticeOther: (n: number) =>
    `⚠︎ Không tạo được hình thu nhỏ cho ${num(n)} ảnh HEIC/HEIF trên máy này (mở ra cũng không hiển thị được). Có thể hệ thống chưa cài bộ giải mã HEIC/HEVC`,
  decoderHeifHow: "Phần mở rộng hình ảnh HEIF (miễn phí)",
  decoderHevcHow: "Phần mở rộng video HEVC (trả phí)",
  decoderNoticeDismiss: "Không hiển thị lại",
  wizardOfflineTitle:
    "Tệp này nằm trên đám mây (không hiển thị hình ở đây; khi nhập, tệp sẽ được tải về)",
  wizardHideImported: "Ẩn ảnh đã nhập",
  wizardAllImported: "Không có ảnh mới (mọi ảnh trong thư mục này đều đã nhập)",
  wizardHiddenCount: (n: number) => `Đang ẩn ${num(n)} ảnh đã nhập`,
  wizardEtaSeconds: (n: number) => `còn khoảng ${num(n)} giây`,
  wizardEtaMinutes: (n: number) => `còn khoảng ${num(n)} phút`,
  wizardEtaCalculating: "đang ước tính thời gian còn lại…",
  wizardCapped: (n: number) => `${num(n)}+ ảnh`,
  wizardMoreFiles: (n: number) => `${num(n)} ảnh khác (cuộn để hiển thị)`,
  menuOpen: "Mở",
  menuOpenWith: (name: string) => `Mở bằng ${name}`,
  menuOpenWithOther: "Mở bằng ứng dụng khác…",
  pickAnotherApp: "Chọn ứng dụng khác…",
  menuReveal: "Mở vị trí tệp",
  menuMoreOptions: "Hiển thị thêm tùy chọn",
  menuCopyImage: "Sao chép hình vào bảng tạm",
  menuRotateRight: "Xoay phải",
  menuRotateLeft: "Xoay trái",
  menuRotateRestore: "Trả lại hướng ban đầu",
  menuPrint: "In…",
  printTitle: "In",
  printFitContain: "Vừa khổ giấy",
  printFitContainHint: "Toàn bộ ảnh được in. Nếu tỉ lệ ảnh khác tỉ lệ giấy, sẽ còn lề trắng.",
  printFitCover: "Cắt cho đầy (không lề)",
  printFitCoverHint: "Không có lề, nhưng phần ảnh tràn ra ngoài giấy sẽ bị cắt.",
  printFitStretch: "Kéo giãn đầy giấy (bỏ qua tỉ lệ)",
  printFitStretchHint: "Không có lề và không bị cắt, nhưng ảnh bị kéo giãn theo chiều dọc hoặc ngang.",
  printBorderless: "Để in không lề, hãy chọn khổ giấy không lề trong hộp thoại in tiếp theo.",
  printGo: "Tiếp tục in…",
  printPreparing: "Đang chuẩn bị in…",
  printSheetTitle: (n: number) => `In ${num(n)} ảnh`,
  printPerPage: "Số ảnh mỗi trang",
  printCaptions: "In tên tệp và ngày chụp",
  printTooMany: (max: number) =>
    `Với số ảnh mỗi trang này, mỗi lần chỉ in được tối đa ${num(max)} ảnh. Hãy tăng số ảnh mỗi trang, hoặc chọn ít ảnh hơn.`,
  printPreparingN: (done: number, total: number) => `Đang chuẩn bị in… ${num(done)}/${num(total)}`,
  printSkipped: (n: number) => `Đã bỏ qua ${num(n)} mục không in được (video…).`,
  errPrint: "Không chuẩn bị được hình để in.",
  errShellMenu: "Không mở được menu của File Explorer.",
  menuDelete: "Xóa (chuyển vào Thùng rác)",
  menuInfo: "Thông tin",
  fileInfoTitle: "Tệp",
  fileInfoName: "Tên",
  fileInfoFolder: "Vị trí",
  fileInfoSize: "Dung lượng",
  fileInfoTaken: "Ngày giờ chụp",
  fileInfoTakenUnknown: "Không rõ",
  fileInfoModified: "Ngày giờ sửa đổi",
  fileInfoDimensions: "Kích thước ảnh",
  fileInfoDuration: "Thời lượng",
  fileInfoType: "Định dạng",
  selectionTotal: (size: string) => `Tổng cộng ${size}`,
  menuFavoriteOn: "Thêm vào yêu thích",
  menuFavoriteOff: "Bỏ yêu thích",
  pickEditor: "Chọn ứng dụng để chỉnh sửa",
  appFilter: "Ứng dụng",
  deleteConfirm: (n: number) =>
    n === 1
      ? "Bạn có muốn chuyển ảnh này vào Thùng rác không?"
      : `Bạn có muốn chuyển ${num(n)} ảnh vào Thùng rác không?`,
  deleted: (n: number) => `Đã chuyển ${num(n)} ảnh vào Thùng rác`,
  deletedSomeLeft: (n: number, left: number) =>
    `Đã chuyển ${num(n)} ảnh vào Thùng rác (${num(left)} ảnh không tìm thấy nên được để nguyên)`,
  deletedMissing: (n: number, missing: number) =>
    `Đã chuyển ${num(n)} ảnh vào Thùng rác (${num(missing)} ảnh không còn trong thư viện nên không chuyển)`,
  selectItem: "Chọn",
  selectedCount: (n: number) => `Đã chọn ${num(n)} ảnh`,
  selectAll: "Chọn tất cả",
  clearSelection: "Bỏ chọn (Esc)",
  selectDay: "Chọn cả ngày này",
  bulkFavoriteOn: "Thêm vào yêu thích",
  bulkFavoriteOff: "Bỏ yêu thích",
  bulkDelete: "Chuyển vào Thùng rác",
  bulkCopy: "Sao chép vào thư mục",
  bulkMove: "Di chuyển vào thư mục",
  bulkViewer: "Xem các ảnh đã chọn",
  pickExportFolder: "Chọn thư mục để xuất",
  pickMoveFolder: "Chọn thư mục để di chuyển đến",
  moveConfirm: (n: number) =>
    n === 1
      ? "Bạn có muốn di chuyển ảnh này vào thư mục sẽ chọn tiếp theo không?\nẢnh sẽ không còn ở vị trí cũ và cũng bị gỡ khỏi thư viện.\nCác dấu ★ và ⚑ không được giữ lại."
      : `Bạn có muốn di chuyển ${num(n)} ảnh vào thư mục sẽ chọn tiếp theo không?\nẢnh sẽ không còn ở vị trí cũ và cũng bị gỡ khỏi thư viện.\nCác dấu ★ và ⚑ không được giữ lại.`,
  confirmCancel: "Hủy",
  deleteConfirmOk: "Chuyển vào Thùng rác",
  moveConfirmOk: "Chọn nơi chuyển đến",
  rootRemoveConfirmOk: "Gỡ",
  exporting: (done: number, total: number, name: string) =>
    `Đang xuất… ${num(done)}/${num(total)} ${name}`,
  exportDone: (done: number, skipped: number, failed: number, missing: number) => {
    const parts: string[] = [];
    // 書き出すものが無かったときに「0枚を書き出しました」から始めない（pictkura-dev #33）
    if (done > 0 || skipped + failed + missing === 0) parts.push(`Đã xuất ${num(done)} ảnh`);
    if (skipped > 0) parts.push(`${num(skipped)} ảnh đã có sẵn`);
    if (failed > 0) parts.push(`${num(failed)} ảnh bị lỗi`);
    if (missing > 0) parts.push(`${num(missing)} ảnh không còn trong thư viện nên không xuất`);
    return parts.join(". ") + ".";
  },
  moving: (done: number, total: number, name: string) =>
    `Đang di chuyển… ${num(done)}/${num(total)} ${name}`,
  moveDone: (moved: number, skipped: number, failed: number, leftBehind: number, missing: number) => {
    const parts: string[] = [];
    if (moved > 0 || skipped + failed + leftBehind + missing === 0) parts.push(`Đã di chuyển ${num(moved)} ảnh`);
    if (skipped > 0) parts.push(`${num(skipped)} ảnh đã có sẵn ở nơi đến nên được giữ ở vị trí cũ`);
    if (failed > 0) parts.push(`${num(failed)} ảnh không di chuyển được và vẫn ở vị trí cũ`);
    if (leftBehind > 0) parts.push(`${num(leftBehind)} ảnh đã sao chép sang nơi đến nhưng không xóa được bản gốc`);
    if (missing > 0) parts.push(`${num(missing)} ảnh không còn trong thư viện nên không di chuyển`);
    return parts.join(". ") + ".";
  },
  bulkPickOn: "Gắn cờ",
  bulkPickOff: "Bỏ cờ",
  bulkPickDone: (n: number) => `Đã gắn cờ ${num(n)} ảnh`,
  bulkUnpickDone: (n: number) => `Đã bỏ cờ ${num(n)} ảnh`,
  bulkFavoriteDone: (n: number) => `Đã thêm ${num(n)} ảnh vào yêu thích`,
  bulkUnfavoriteDone: (n: number) => `Đã bỏ yêu thích ${num(n)} ảnh`,
  settings: "Cài đặt",
  close: "Đóng",
  settingsTitle: "Cài đặt",
  settingsImportStructure: "Cấu trúc thư mục khi nhập",
  settingsImportStructureNote:
    "Cách xếp ảnh nhập từ USB theo ngày chụp. Thiết lập này áp dụng cho hàng nghìn ảnh, nên đổi về sau sẽ rất tốn công. Khi tên thư mục có ngày, ngày luôn được viết theo thứ tự năm-tháng-ngày ở mọi ngôn ngữ — để khi sắp xếp theo tên, thư mục cũng theo đúng thứ tự thời gian.",
  settingsDestination: "Nơi sao chép đến",
  settingsDestinationUnset: "(chưa đặt — sẽ chọn ở lần nhập đầu tiên)",
  settingsFlatExample: "IMG_0001.JPG (không chia thư mục)",
  settingsCustomPattern: "Tự đặt",
  settingsCustomPatternNote:
    "{year} {month} {day} được thay bằng ngày. Dùng / để tạo thư mục con. Ký tự không dùng được và việc đi lên thư mục cha (..) sẽ tự động bị bỏ.",
  settingsCustomPatternResult: "Thư mục sẽ tạo",
  settingsGrid: "Danh sách",
  settingsStackRawJpegToggle: "Gộp cặp RAW và JPEG thành một ảnh",
  settingsStackRawJpegNote:
    "Tệp RAW và JPEG cùng tên trong cùng một thư mục được gộp thành một ảnh JPEG trong danh sách. Trong danh sách, ★, ⚑, xóa và chọn áp dụng cho cả hai tệp của cặp. Khi xem ảnh lớn, tệp nào được hiển thị thì chọn ở mục “Khi xem ảnh lớn”.",
  stackRawChipTitle: (files: number) => `Đã gộp RAW và JPEG thành một ảnh (${num(files)} tệp)`,
  settingsStackBurstsToggle: "Gộp ảnh chụp liên tiếp thành một ảnh",
  settingsStackBurstsNote:
    "Các ảnh chụp liên tiếp bằng cùng một máy ảnh được gộp thành một ảnh trong danh sách. Chỉ áp dụng cho ảnh có thời điểm chụp được ghi chính xác đến phần lẻ của giây (có máy ảnh không ghi). Trong danh sách, ★ và ⚑ từ menu chuột phải chỉ gắn cho ảnh bìa; xóa và chọn áp dụng cho cả loạt. Khi xem ảnh lớn, ảnh chụp liên tiếp không bị gộp mà được xem lần lượt từng ảnh.",
  settingsBurstGap: "Khoảng cách tối đa giữa các ảnh liên tiếp",
  settingsOutgoing: "Gửi đi",
  settingsGoogleToggle: "Đặt ảnh đã nhập vào cả thư mục gửi đi",
  settingsGoogleNote:
    "Mỗi lần nhập, ảnh cũng được xếp vào thư mục gửi đi (không tốn thêm dung lượng ổ đĩa). Với cặp RAW và JPEG, chỉ đặt JPEG. Nếu dùng Google Photos: hãy thêm thư mục này vào mục “Sao lưu thư mục” của Google Photos.",
  settingsGoogleFolder: "Thư mục",
  settingsGoogleOpenFolder: "Mở thư mục",
  settingsGoogleCopyPath: "Sao chép đường dẫn",
  settingsGoogleCopied: "Đã sao chép",
  settingsGoogleCopyFailed: "Không sao chép được. Hãy chọn đường dẫn rồi tự sao chép.",
  settingsGoogleFolderNote:
    "Thư mục được đặt trên cùng ổ đĩa với nơi sao chép đến. Hãy chọn một nơi nằm ngoài các thư mục mà dịch vụ sao lưu khác (NAS, Amazon Photos…) đang theo dõi.",
  settingsGoogleFoldersNote:
    "Các thư mục gửi đi mà pictkura đã đặt ảnh vào (mỗi ổ đĩa một thư mục). Nếu dùng Google Photos: hãy thêm mọi thư mục bạn dùng vào “Sao lưu thư mục”.",
  settingsGoogleVideo: "Đặt cả video",
  settingsGoogleRawOnly: "Ảnh chỉ có RAW",
  googleRawOnlyNone: "Không đặt",
  googleRawOnlyEmbedded: "Đặt JPEG nhúng",
  settingsGoogleRawOnlyNote:
    "Cách xử lý ảnh RAW không chụp kèm JPEG. “JPEG nhúng” là lấy hình xem trước mà máy ảnh lưu sẵn bên trong tệp RAW, gắn ngày giờ chụp rồi đặt vào. JPEG lấy ra là một tệp riêng, nên sẽ tốn thêm dung lượng ổ đĩa.",
  settingsGoogleOneDrive: "Đặt cả ảnh nằm trong OneDrive",
  settingsGoogleOneDriveNote: "Nếu đặt, OneDrive sẽ không thể chuyển những ảnh đó sang “Chỉ trực tuyến” được nữa.",
  settingsGoogleAfterNote:
    "Khi bạn chuyển ảnh vào Thùng rác trong pictkura, ảnh cũng được gỡ khỏi thư mục gửi đi. Nếu dùng Google Photos: ảnh không bị xóa khỏi Google Photos. Việc tải lên do trang web Google Photos (photos.google.com) thực hiện, nên chỉ chạy khi trang đó đang mở trong trình duyệt.",
  pickGoogleFolder: "Chọn thư mục gửi đi",
  importGoogle: (n: number) => ` · ${num(n)} mục vào thư mục gửi đi`,
  importGoogleFailed: (n: number) => `Không đặt được ${num(n)} mục vào thư mục gửi đi (xem nhật ký)`,
  importGoogleError: (why: string) => `Không đặt được vào thư mục gửi đi: ${why}`,
  bulkSendGoogle: "Đưa vào thư mục gửi đi",
  bulkRemoveGoogle: "Gỡ khỏi thư mục gửi đi",
  calendarSendMonth: "Đưa tháng này vào thư mục gửi đi",
  /** 年は数ではなく名前（2.010 にしない）——文字列で受ける */
  calendarSendYear: (year: string) => `Đưa cả năm ${year} vào thư mục gửi đi`,
  googleSendSummary: (photos: number, videos: number, rawOnly: number, size: string) => {
    const parts: string[] = [];
    if (photos > 0) parts.push(`${num(photos)} ảnh`);
    if (videos > 0) parts.push(`${num(videos)} video`);
    const items: string[] = [];
    if (parts.length > 0) items.push(`${parts.join(", ")}${size ? ` (${size})` : ""}`);
    if (rawOnly > 0) items.push(`${num(rawOnly)} JPEG lấy ra từ RAW`);
    return `Sẽ đặt vào thư mục gửi đi: ${items.join("; ")}.`;
  },
  googleSendLeftOut: (n: number) =>
    `Trong số đã chọn, ${num(n)} mục sẽ không được đặt (tệp RAW của cặp RAW và JPEG, tệp trong OneDrive…).`,
  googleSendFolders: (list: string) => `Đặt vào: ${list}`,
  googleSendNewFolder: (path: string) => `Sẽ tạo mới ${path}.`,
  googleSendGoogleNote:
    "Nếu dùng Google Photos: việc tải lên do trang web Google Photos (photos.google.com) thực hiện, nên sẽ lần lượt chạy trong lúc trang đó đang mở trong trình duyệt.",
  googleSendGoogleNoteNew:
    "Nếu dùng Google Photos: hãy thêm mọi thư mục mới vào “Sao lưu thư mục” của Google Photos. Việc tải lên do trang web Google Photos (photos.google.com) thực hiện, nên sẽ lần lượt chạy trong lúc trang đó đang mở trong trình duyệt.",
  googleFolderCreated: (path: string) =>
    `Đã tạo mới ${path}. Nếu dùng Google Photos: hãy thêm cả thư mục này vào “Sao lưu thư mục”.`,
  googleSendNothing: "Không có gì đặt được.",
  googleSendConfirmOk: "Đặt",
  googleSent: (total: number, already: number) =>
    `Đã đặt ${num(total)} mục vào thư mục gửi đi${already > 0 ? ` (trong đó ${num(already)} mục đã có sẵn)` : ""}`,
  googleSentCloudOnly: (n: number) =>
    `${num(n)} mục chỉ có trên đám mây nên không đặt được. Hãy tải về máy rồi gửi lại.`,
  googleRemoved: (n: number) => `Đã gỡ ${num(n)} mục khỏi thư mục gửi đi`,
  googleRemoveFailed: (n: number) =>
    `Hiện chưa gỡ được ${num(n)} mục (ví dụ ổ đĩa chưa được kết nối). Lần sau khi khởi động pictkura sẽ gỡ lại.`,
  googleSentLeftOut: (n: number) =>
    `${num(n)} mục đã không được đặt (tệp RAW của cặp RAW và JPEG, tệp trong OneDrive…).`,
  burstGapOption: (seconds: number) => `Trong vòng ${num(seconds)} giây`,
  burstChip: (frames: number) => `▤ Liên tiếp ${num(frames)}`,
  burstChipShort: (frames: number) => `▤ ${num(frames)}`,
  spreadStack: "Mở ra để xem từng ảnh",
  foldStack: "Gộp lại",
  burstTitle: (frames: number, spanMs: number, files: number) =>
    `Chụp liên tiếp ${num(frames)} ảnh trong ${num(Math.round(spanMs / 100) / 10)} giây (${num(files)} tệp)`,
  burstTitleRawJpeg: (frames: number, spanMs: number, files: number) =>
    `Chụp liên tiếp ${num(frames)} ảnh trong ${num(Math.round(spanMs / 100) / 10)} giây, RAW+JPEG (${num(files)} tệp)`,
  settingsViewer: "Khi xem ảnh lớn",
  settingsAutoAdvanceToggle: "Chuyển sang ảnh tiếp theo sau khi đánh giá bằng P / U",
  settingsAutoAdvanceNote:
    "Khi xem toàn màn hình, nhấn P để gắn cờ ⚑ (khác với ★ yêu thích) và U để bỏ. Nếu bật, ảnh sau sẽ hiện ngay (mỗi ảnh chỉ cần một thao tác để sàng lọc). Nếu tắt, bạn vẫn ở lại ảnh đó.",
  settingsPairView: "Hiển thị gì với cặp RAW+JPEG",
  pairViewJpeg: "Chỉ JPEG",
  pairViewRaw: "Chỉ RAW",
  pairViewBoth: "Cả hai (RAW rồi đến JPEG)",
  settingsPairViewNote:
    "Cách xem lần lượt một cặp đã được gộp thành một ảnh trong danh sách khi xem ảnh lớn. Khi chỉ hiển thị một bên, ★, ⚑, ✕ và xóa áp dụng cho cả hai tệp của cặp. Khi hiển thị cả hai, chúng chỉ áp dụng cho tệp đang xem. Cũng có thể chuyển bằng nút RAW / JPEG khi xem ảnh lớn. Nếu cặp không được gộp trong danh sách, cả hai tệp đều hiện ra.",
  viewerPairSide: "Xem tệp nào của cặp (cũng được lưu vào cài đặt)",
  settingsTransition: "Hiệu ứng khi chuyển sang ảnh sau",
  settingsSlideshowTransition: "Hiệu ứng chuyển cảnh của trình chiếu",
  transitionNone: "Không",
  transitionSlide: "Trượt",
  transitionFade: "Mờ dần",
  settingsTransitionNote:
    "Hiệu ứng khi chuyển sang ảnh sau lúc xem ảnh lớn (phím mũi tên, nút chuyển, dải ảnh bên dưới, tự chuyển sau khi đánh giá) và khi trình chiếu chuyển ảnh. “Trượt” chạy theo hướng bạn chuyển. Nếu hệ điều hành được đặt giảm chuyển động, ảnh sẽ đổi ngay mà không có hiệu ứng, dù bạn chọn gì.",
  settingsAutoplay: "Khi cắm USB hoặc thẻ SD",
  settingsAutoplayNote:
    "Với pictkura bản cài đặt và bản Microsoft Store, khi cắm vào sẽ có lựa chọn “pictkura で写真を取り込む” (nhập ảnh bằng pictkura; tên mục hiển thị bằng tiếng Nhật, riêng bản MSI tiếng Anh hiển thị là “Import photos with pictkura”). Bản portable (chạy không cần cài đặt) không có lựa chọn này. Ứng dụng không khởi động cho đến khi bạn chọn. Khi đã chọn một lần, Windows sẽ ghi nhớ đó là thao tác mặc định cho loại thiết bị ấy (thẻ nhớ và ổ USB được đặt riêng), và từ lần sau mỗi khi cắm cùng loại, màn hình nhập sẽ mở ra. Có thể đổi thao tác mặc định trong cài đặt “Tự động phát” của Windows.",
  settingsAutoplayOpenWindows: "Mở cài đặt Tự động phát của Windows",
  settingsGraphics: "Đồ họa",
  settingsHardwareAccelerationToggle: "Dùng tăng tốc đồ họa",
  bgAutoThumbs: (n: number) => `Đang tự tạo hình thu nhỏ (còn ${num(n)} ảnh)`,
  bgAutoThumbsShort: (n: number) => `Hình thu nhỏ: còn ${num(n)}`,
  bgAutoThumbsPaused: (n: number) => `Đã tạm dừng tự tạo hình thu nhỏ (còn ${num(n)} ảnh)`,
  bgAutoThumbsPausedShort: (n: number) => `Tạm dừng: còn ${num(n)}`,
  autoThumbsHeading: "Đang tự tạo hình thu nhỏ",
  autoThumbsPausedHeading: "Đã tạm dừng tự tạo hình thu nhỏ",
  autoThumbsBody: (n: number) =>
    `Còn ${num(n)} ảnh. Dù kéo dòng thời gian thật nhanh, ảnh vẫn sẽ hiện ra mượt mà. Không tạo hình thu nhỏ cho ảnh chỉ có trên đám mây.`,
  autoThumbsPause: "Tạm dừng",
  autoThumbsResume: "Tiếp tục",
  autoThumbsOpenSettings: "Mở Cài đặt",
  settingsThumbnails: "Hình thu nhỏ",
  settingsAutoThumbsToggle: "Tự tạo hình thu nhỏ",
  settingsAutoThumbsNote:
    "Tạo hình thu nhỏ cho toàn bộ thư viện ở chế độ nền, bắt đầu từ ảnh mới nhất. Dù kéo nhanh dòng thời gian qua những năm chưa từng mở, ảnh vẫn hiện ra mượt mà. Trong lúc tạo sẽ dùng CPU và ổ đĩa. Ảnh chỉ có trên đám mây (như tệp “Chỉ trực tuyến” của OneDrive) không bị tải về và cũng không được tạo hình thu nhỏ. Khi tắt, chỉ tạo hình thu nhỏ cho ảnh đã hiển thị trên màn hình.",
  settingsAutoThumbsAtCap: "Vùng lưu hình thu nhỏ đã đầy 80% giới hạn, nên việc tự tạo đã dừng.",
  settingsThumbCap: "Giới hạn vùng lưu hình thu nhỏ",
  settingsThumbCapUnlimited: "Không giới hạn",
  settingsThumbCapUsage: (size: string, n: number) => `Hiện đang dùng ${size} (${num(n)} hình thu nhỏ). `,
  settingsThumbCapFits: (n: number) =>
    `Giới hạn này chứa được khoảng ${num(n)} hình thu nhỏ. Khi vượt quá, hình thu nhỏ của những ảnh lâu không xem sẽ bị xóa trước (tệp ảnh gốc không bị xóa).`,
  settingsThumbCapNoLimit: "Không có giới hạn; hình thu nhỏ không tự động bị xóa.",
  settingsRebuildThumbs: "Tạo lại hình thu nhỏ",
  settingsRebuildThumbsNote:
    "Dùng khi hình thu nhỏ hiển thị bị lỗi, hoặc hướng của ảnh không được cập nhật đúng. Xóa toàn bộ hình thu nhỏ hiện có rồi tạo lại (tệp ảnh gốc không bị xóa).",
  settingsRebuildThumbsButton: "Tạo lại…",
  rebuildThumbsConfirm:
    "Bạn có muốn xóa toàn bộ hình thu nhỏ hiện có rồi tạo lại không? Tệp ảnh gốc không bị xóa. Hình thu nhỏ sẽ được tạo lần lượt từ những ảnh bạn xem.",
  rebuildThumbsOk: "Tạo lại",
  dayUnread: "Ảnh đang đọc",
  calendarUnread: (n: number) =>
    `Có ${num(n)} ảnh đang được đọc ngày chụp. Khi đọc xong, ảnh sẽ hiện ở đây.`,
  searchKeyHint: {
    year: "Lọc theo năm chụp",
    camera: "Lọc theo máy ảnh",
    kind: "Lọc theo loại (photo, raw, video)",
    folder: "Lọc theo tên thư mục",
    fav: "Chỉ ảnh yêu thích (★)",
    pick: "Chỉ ảnh đã gắn cờ (⚑)",
  },
  settingsHardwareAccelerationNote:
    "Thông thường hãy để bật. Nếu màn hình hiển thị bất thường, có thể thử tắt. Khi tắt, CPU sẽ làm việc nhiều hơn lúc phát video. Thay đổi có hiệu lực từ lần khởi động pictkura tiếp theo.",
  settingsImportWaitingFrom: (path: string) =>
    `Việc nhập từ ${path} đang chờ. Sẽ mở ra khi bạn đóng Cài đặt.`,
  settingsImportWaiting: "Việc nhập đang chờ. Sẽ mở ra khi bạn đóng Cài đặt.",
  settingsImportWaitingOpen: "Đóng và nhập",
  settingsAbout: "Giới thiệu",
  settingsAboutLicense: "Phân phối theo giấy phép MIT.",
  settingsManual: "Hướng dẫn sử dụng",
  settingsOssLicenses: "Phần mềm nguồn mở được dùng",
  settingsDocNotBundled: "(không kèm theo trong bản chạy thử khi phát triển)",
  settingsLog: "Mở nhật ký",
  settingsLogNone: "(chưa có ghi chép nào)",
  settingsOpenFailed: "Không mở được.",
  settingsLogNote:
    "Chỉ khi có lỗi mới ghi lại từng dòng, và chỉ lưu trên máy này. Không gửi đi đâu.",
  settingsLanguage: "Ngôn ngữ",
  settingsLanguageSystem: "Theo hệ điều hành",
  settingsLanguageNote:
    "Khi chọn, cửa sổ sẽ được tải lại. Việc sao chép vẫn tiếp tục ở chế độ nền, nhưng màn hình nhập sẽ đóng và bạn không còn thấy tiến độ, nên nếu đang nhập thì hãy đợi xong rồi mới đổi.",
  settingsLanguageMacNote:
    "Các cửa sổ của macOS như bảng lưu tệp hay hộp thoại xác nhận sẽ chuyển sang ngôn ngữ này từ lần khởi động pictkura tiếp theo.",
  settingsTheme: "Chủ đề",
  themeSystem: "Theo hệ thống",
  themeLight: "Sáng",
  themeDark: "Tối",
  settingsEditors: "Ứng dụng dùng để chỉnh sửa",
  settingsEditorsNote: "Ghi nhớ các ứng dụng bạn đã chọn trong “Mở bằng ứng dụng khác…”.",
  settingsForgetEditor: "Gỡ khỏi danh sách",
  calendarEmpty: "Không có ảnh",
  filterEmptyTitle: (conds: string) => `Không có ảnh nào khớp với bộ lọc này: ${conds}`,
  filterEmptyMessage: "Khi xóa tìm kiếm hoặc bỏ bộ lọc đang chọn ở danh sách bên trái, các ảnh khác sẽ hiện ra.",
  filterEmptyStillIndexing: "Việc nhập hoặc lập chỉ mục vẫn đang chạy, nên có thể sẽ có thêm ảnh hiện ra sau.",
  filterCondQuery: (q: string) => `từ tìm kiếm “${q}”`,
  filterCondCamera: (name: string) => `chụp bằng ${name}`,
  filterEmptyClearSearch: "Xóa tìm kiếm",
  errGoogleOverlapsRoot: "Không thể chọn thư mục thư viện, thư mục nằm bên trong nó, hoặc thư mục chứa nó.",
  errGoogleInsideSync: "Không thể chọn nơi nằm trong thư mục đồng bộ (OneDrive, Google Drive, Dropbox, iCloud Drive…).",
  errGoogleNoHardLinks: "Không thể đặt trên ổ đĩa này (exFAT, FAT… không tạo được liên kết cứng).",
  errGoogleWholeVolume: "Nơi sao chép đến là cả một ổ đĩa, nên trên ổ đĩa đó không có vị trí nào để đặt thư mục gửi đi. Hãy đổi nơi sao chép đến.",
  errGoogleNoName: "Không thể chọn chính ổ đĩa. Hãy chọn một thư mục bên trong.",
  errGoogleLinkInTheWay: "Thư mục gửi đi đang là một liên kết tượng trưng. Hãy chọn nơi khác.",
  errGoogleIo: "Không đọc hoặc ghi được thư mục gửi đi.",
  errGoogleOtherDrive: "Hãy chọn một thư mục trên cùng ổ đĩa với nơi sao chép đến.",
  errNotFound: "Không tìm thấy bản ghi của ảnh đó.",
  errAppGone: "Ứng dụng đó không còn nằm trong danh sách mở ảnh này. Hãy thử lại.",
  errOpenWith: "Không mở được bằng ứng dụng này.",
  errRotateNoOrientation: "Ảnh này không có thông tin về hướng, nên không xoay được.",
  errRotateXmp: "Xoay ảnh sẽ mâu thuẫn với thông tin hướng mà phần mềm chỉnh ảnh dùng (XMP), nên không xoay được.",
  errRotateCloudOnly: "Ảnh chỉ có trên đám mây, nên không xoay được. Hãy tải về rồi thử lại.",
  errRotateCameraCard: "Ảnh trên thẻ của máy ảnh được giữ nguyên vì là nguồn để nhập, nên không xoay được. Hãy nhập rồi xoay.",
  errRotateNotReady: "Đang đọc thông tin ảnh. Hãy đợi một chút rồi thử lại.",
  errRotateChanged: "Tệp đã bị thay đổi ở nơi khác trong lúc đang xoay. Hãy thử lại.",
  errRotateBusy: "Đang kiểm tra các thư mục. Hãy đợi một chút rồi thử lại.",
  errRotateWrite: "Không ghi được vào tệp nên chưa xoay. Hãy kiểm tra xem tệp có đang mở trong ứng dụng khác, hoặc có đang ở chế độ chỉ đọc không.",
  errRotateLeftChanged: "Có lỗi xảy ra sau khi ghi lại tệp và không khôi phục được, nên ảnh có thể vẫn ở hướng đã xoay. Hãy xem nhật ký để biết chi tiết.",
  errRotateCannotRestore: "Do bị thay đổi bởi ứng dụng khác hoặc lý do tương tự, ảnh không thể trở về hướng trước khi được xoay bằng pictkura.",
  errDb: "Không đọc hoặc ghi được chỉ mục.",
  errConfigIo: "Không đọc hoặc ghi được tệp cài đặt.",
  errConfigFormat: "Không đọc được nội dung tệp cài đặt.",
  errNoDestination: "Chưa chọn thư mục sao chép đến.",
  errRootManaged:
    "Không thể thêm thư viện do ứng dụng khác quản lý làm thư mục thư viện (bên trong là tệp nội bộ của ứng dụng đó).",
  errDestManaged:
    "Không thể dùng thư viện do ứng dụng khác quản lý làm nơi sao chép đến (bên trong là tệp nội bộ của ứng dụng đó).",
  errNoImageToExtract: "Không có hình nào lấy ra được từ ảnh này.",
  errSourceUnreadable: "Không đọc được thư mục nguồn.",
  errSourceManaged:
    "Không thể nhập từ bên trong thư viện do ứng dụng khác quản lý. Hãy bỏ phần mở rộng (.photoslibrary…) khỏi tên thư mục rồi chọn lại.",
  errExportDest: "Không tạo được thư mục để xuất.",
  errExportManaged: "Không thể xuất vào đây (đây là gói do ứng dụng khác quản lý).",
  errFolderMissing: "Không tìm thấy thư mục.",
  fileOpBusy: "Hãy đợi thao tác trước xong rồi bấm lại.",
  errFolderNotAbsolute: "Hãy nhập đường dẫn đầy đủ của thư mục.",
  errTrashFailed: "Không chuyển được vào Thùng rác.",
  errTrashUnreachable: "Không tìm thấy ổ đĩa hoặc thư mục, nên không chuyển được vào Thùng rác.",
  errTrashPartly: (n: number) =>
    `Đã chuyển ${num(n)} ảnh vào Thùng rác. Phần còn lại không chuyển được.`,
  errNoLogYet: "Chưa có ghi chép nào.",
  errOutgoingFolderMissing:
    "Không tìm thấy thư mục gửi đi. Khi bật “Gửi đi” (nếu đang bật thì tắt rồi bật lại), thư mục sẽ được tạo.",
  errOpenOutgoingFailed:
    "Không mở được thư mục gửi đi. Hãy dùng “Sao chép đường dẫn” để lấy vị trí rồi tự mở.",
  errNotBundled: "Không kèm theo trong môi trường chạy này.",
  errNoStoreLink: "Trên hệ điều hành này không có nơi tải nào để chỉ dẫn.",
  errBadKind: "Không xác định được cách mở.",
  errTooManyIds: (n: number) => `Mỗi lần chỉ xử lý được tối đa ${num(n)} mục.`,
};
