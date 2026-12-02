//! macOSのメニューバーを、**アプリの言語で組む**（Issue #14）。
//!
//! ## なぜ要るのか
//!
//! Tauriの既定のメニューは**項目名を英語で決め打ち**している。#13 で足した
//! `Info.plist` の `CFBundleLocalizations` は**OSが出す枠**（保存パネル・
//! フォルダ選択・削除の確認）には効くが、**Tauriが自分で組む項目名には届かない**。
//! 日本語のMacでも `File / Edit / View / Window / Help` のまま出ていた。
//!
//! ## 語は**macOS自身の訳から引く。こちらで訳さない**
//!
//! `ファイル` / `ほかを非表示` / `拡大/縮小` は**OSの語**であって、こちらの言葉ではない。
//! 6言語ぶん手で書けば、どこかで**他のMacアプリと違う語**になる——利用者から見れば
//! それは「訳が下手」ではなく「**このアプリだけ違う**」に見える。
//! 独語の `„%@“ ausblenden`（かぎ括弧つき）のような綴りは、手では出てこない。
//!
//! 下の表は **`tools/menu-strings.py`** が
//! `SwiftUI.framework` の `MainMenu.loctable` と `AppKit.framework` の
//! `MenuCommands.loctable` から引いて作る。**手で直さない。**
//!
//! ## どの言語で組むかを決めるのは**画面側**
//!
//! 言語は localStorage の指定が最優先で、その規則は
//! `ui/src/i18n/index.ts` の `pickLocale()` **にしかない**。**ここで作り直さない**
//! ——同じ規則を2か所に置くと、片方だけ直したときに黙ってずれる。
//! 画面が読み込まれた時点で [`crate::set_menu_locale`] が教えてくる。
//!
//! **起動の一瞬だけ、OSの言語から当てておく**（[`provisional`]）。
//! これは規則の写しではなく**画面が確定するまでの繋ぎ**で、
//! 食い違っても**ページが読み込まれた時点で直る**（数百ミリ秒）。
//! 当てずに英語のまま出すと、**日本語のMacで毎回英語のメニューが一瞬見える**。
//!
//! ## 言語を1つ足すときは、ここも足す
//!
//! `ui/src/i18n/` の辞書・`index.ts` の `DICTS` と `LOCALES`・`Info.plist` の
//! `CFBundleLocalizations`・**この表**の4か所。`tools/menu-strings.py` の `LOCALES` に
//! 1行足して回し直せば、この表は自動で出る。

use tauri::menu::{
    AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu, HELP_SUBMENU_ID, WINDOW_SUBMENU_ID,
};
use tauri::{AppHandle, Runtime};

/// メニュー1枚ぶんの語。**全部 macOS の訳**（上のとおり手で書かない）。
struct MenuText {
    about: &'static str,
    /// **設定への2本目の道**（2026-09-07）。**画面の歯車は、狭いツールバーから
    /// 落ちることがある**——**macOS の独語で 1072px 未満**（2026-09-07 実測）。
    /// **Windows では同じ幅で落ちない**（2026-09-08・win が全7言語で実測。
    /// 切れ始めるのは 620 付近。**差は字体と見ているが、測っていない**）。
    /// **設定への入口はあの1つだけ**だったので、**幅に依らない道が要る**
    /// ——この理由は、歯車が見えている台でも成り立つ。
    settings: &'static str,
    services: &'static str,
    hide: &'static str,
    hide_others: &'static str,
    quit: &'static str,
    file: &'static str,
    close_window: &'static str,
    edit: &'static str,
    undo: &'static str,
    redo: &'static str,
    cut: &'static str,
    copy: &'static str,
    paste: &'static str,
    select_all: &'static str,
    view: &'static str,
    fullscreen: &'static str,
    window: &'static str,
    minimize: &'static str,
    zoom: &'static str,
    help: &'static str,
}

// **ここから下は `tools/menu-strings.py` が作る。手で直さない。**
// 出どころは macOS 自身の訳（SwiftUI の MainMenu.loctable と
// AppKit の MenuCommands.loctable）。**OSの語なので、こちらで訳さない。**

static EN: MenuText = MenuText {
    about: "About %@",
    settings: "Settings…",
    services: "Services",
    hide: "Hide %@",
    hide_others: "Hide Others",
    quit: "Quit %@",
    file: "File",
    close_window: "Close Window",
    edit: "Edit",
    undo: "Undo",
    redo: "Redo",
    cut: "Cut",
    copy: "Copy",
    paste: "Paste",
    select_all: "Select All",
    view: "View",
    fullscreen: "Enter Full Screen",
    window: "Window",
    minimize: "Minimize",
    zoom: "Zoom",
    help: "Help",
};

static JA: MenuText = MenuText {
    about: "%@について",
    settings: "設定…",
    services: "サービス",
    hide: "%@を非表示",
    hide_others: "ほかを非表示",
    quit: "%@を終了",
    file: "ファイル",
    close_window: "ウインドウを閉じる",
    edit: "編集",
    undo: "取り消す",
    redo: "やり直す",
    cut: "カット",
    copy: "コピー",
    paste: "ペースト",
    select_all: "すべてを選択",
    view: "表示",
    fullscreen: "フルスクリーンにする",
    window: "ウインドウ",
    minimize: "しまう",
    zoom: "拡大/縮小",
    help: "ヘルプ",
};

static DE: MenuText = MenuText {
    about: "Über „%@“",
    settings: "Einstellungen …",
    services: "Dienste",
    hide: "„%@“ ausblenden",
    hide_others: "Andere ausblenden",
    quit: "„%@“ beenden",
    file: "Ablage",
    close_window: "Fenster schließen",
    edit: "Bearbeiten",
    undo: "Widerrufen",
    redo: "Wiederholen",
    cut: "Ausschneiden",
    copy: "Kopieren",
    paste: "Einsetzen",
    select_all: "Alles auswählen",
    view: "Darstellung",
    fullscreen: "Vollbildmodus",
    window: "Fenster",
    minimize: "Im Dock ablegen",
    zoom: "Zoomen",
    help: "Hilfe",
};

static ES: MenuText = MenuText {
    about: "Acerca de %@",
    settings: "Ajustes…",
    services: "Servicios",
    hide: "Ocultar %@",
    hide_others: "Ocultar otras apps",
    quit: "Salir de %@",
    file: "Archivo",
    close_window: "Cerrar ventana",
    edit: "Edición",
    undo: "Deshacer",
    redo: "Rehacer",
    cut: "Cortar",
    copy: "Copiar",
    paste: "Pegar",
    select_all: "Seleccionar todo",
    view: "Visualización",
    fullscreen: "Usar pantalla completa",
    window: "Ventana",
    minimize: "Minimizar",
    zoom: "Zoom",
    help: "Ayuda",
};

static ES_419: MenuText = MenuText {
    about: "Acerca de %@",
    settings: "Configuración…",
    services: "Servicios",
    hide: "Ocultar %@",
    hide_others: "Ocultar otros",
    quit: "Salir de %@",
    file: "Archivo",
    close_window: "Cerrar ventana",
    edit: "Edición",
    undo: "Deshacer",
    redo: "Rehacer",
    cut: "Cortar",
    copy: "Copiar",
    paste: "Pegar",
    select_all: "Seleccionar todo",
    view: "Visualización",
    fullscreen: "Ver en pantalla completa",
    window: "Ventana",
    minimize: "Minimizar",
    zoom: "Maximizar",
    help: "Ayuda",
};

static ZH: MenuText = MenuText {
    about: "关于%@",
    settings: "设置…",
    services: "服务",
    hide: "隐藏%@",
    hide_others: "隐藏其他",
    quit: "退出%@",
    file: "文件",
    close_window: "关闭窗口",
    edit: "编辑",
    undo: "撤销",
    redo: "重做",
    cut: "剪切",
    copy: "拷贝",
    paste: "粘贴",
    select_all: "全选",
    view: "显示",
    fullscreen: "进入全屏幕",
    window: "窗口",
    minimize: "最小化",
    zoom: "缩放",
    help: "帮助",
};

static ZH_HANT: MenuText = MenuText {
    about: "關於%@",
    settings: "設定⋯",
    services: "服務",
    hide: "隱藏%@",
    hide_others: "隱藏其他",
    quit: "結束%@",
    file: "檔案",
    close_window: "關閉視窗",
    edit: "編輯",
    undo: "還原",
    redo: "重做",
    cut: "剪下",
    copy: "拷貝",
    paste: "貼上",
    select_all: "全選",
    view: "顯示方式",
    fullscreen: "進入全螢幕",
    window: "視窗",
    minimize: "縮到最小",
    zoom: "縮放",
    help: "輔助說明",
};

static FR: MenuText = MenuText {
    about: "À propos de %@",
    settings: "Réglages…",
    services: "Services",
    hide: "Masquer %@",
    hide_others: "Masquer les autres",
    quit: "Quitter %@",
    file: "Fichier",
    close_window: "Fermer la fenêtre",
    edit: "Édition",
    undo: "Annuler",
    redo: "Rétablir",
    cut: "Couper",
    copy: "Copier",
    paste: "Coller",
    select_all: "Tout sélectionner",
    view: "Présentation",
    fullscreen: "Activer le mode plein écran",
    window: "Fenêtre",
    minimize: "Minimiser",
    zoom: "Réduire/agrandir",
    help: "Aide",
};

static IT: MenuText = MenuText {
    about: "Informazioni su %@",
    settings: "Impostazioni…",
    services: "Servizi",
    hide: "Nascondi %@",
    hide_others: "Nascondi altre",
    quit: "Esci da %@",
    file: "File",
    close_window: "Chiudi finestra",
    edit: "Modifica",
    undo: "Annulla",
    redo: "Ripristina",
    cut: "Taglia",
    copy: "Copia",
    paste: "Incolla",
    select_all: "Seleziona tutto",
    view: "Vista",
    fullscreen: "Attiva modalità a tutto schermo",
    window: "Finestra",
    minimize: "Contrai",
    zoom: "Ridimensiona",
    help: "Aiuto",
};

static RU: MenuText = MenuText {
    about: "О приложении «%@»",
    settings: "Настройки…",
    services: "Службы",
    hide: "Скрыть %@",
    hide_others: "Скрыть остальные",
    quit: "Завершить %@",
    file: "Файл",
    close_window: "Закрыть окно",
    edit: "Правка",
    undo: "Отменить",
    redo: "Повторить",
    cut: "Вырезать",
    copy: "Скопировать",
    paste: "Вставить",
    select_all: "Выбрать все",
    view: "Вид",
    fullscreen: "Перейти в полноэкранный режим",
    window: "Окно",
    minimize: "Убрать в Dock",
    zoom: "Изменить масштаб",
    help: "Справка",
};

static PT: MenuText = MenuText {
    about: "Sobre o App %@",
    settings: "Ajustes…",
    services: "Serviços",
    hide: "Ocultar %@",
    hide_others: "Ocultar Outros",
    quit: "Encerrar %@",
    file: "Arquivo",
    close_window: "Fechar Janela",
    edit: "Editar",
    undo: "Desfazer",
    redo: "Refazer",
    cut: "Cortar",
    copy: "Copiar",
    paste: "Colar",
    select_all: "Selecionar Tudo",
    view: "Visualizar",
    fullscreen: "Entrar em Tela Cheia",
    window: "Janela",
    minimize: "Minimizar",
    zoom: "Zoom",
    help: "Ajuda",
};

static KO: MenuText = MenuText {
    about: "%@에 관하여",
    settings: "설정…",
    services: "서비스",
    hide: "%@ 가리기",
    hide_others: "기타 가리기",
    quit: "%@ 종료",
    file: "파일",
    close_window: "윈도우 닫기",
    edit: "편집",
    undo: "실행 취소",
    redo: "실행 복귀",
    cut: "오려두기",
    copy: "복사",
    paste: "붙여넣기",
    select_all: "전체 선택",
    view: "보기",
    fullscreen: "전체 화면 시작",
    window: "윈도우",
    minimize: "최소화",
    zoom: "확대/축소",
    help: "도움말",
};

static AR: MenuText = MenuText {
    about: "حول %@",
    settings: "الإعدادات…",
    services: "خدمات",
    hide: "إخفاء %@\u{200e}",
    hide_others: "إخفاء الأخرى",
    quit: "إنهاء %@\u{200e}",
    file: "ملف",
    close_window: "إغلاق النافذة",
    edit: "تعديل",
    undo: "تراجع",
    redo: "إعادة",
    cut: "قص",
    copy: "نسخ",
    paste: "لصق",
    select_all: "تحديد الكل",
    view: "عرض",
    fullscreen: "الدخول إلى وضع ملء الشاشة",
    window: "نافذة",
    minimize: "تصغير",
    zoom: "تكبير",
    help: "مساعدة",
};

static HE: MenuText = MenuText {
    about: "מידע על ״%@״",
    settings: "הגדרות…",
    services: "שירותים",
    hide: "הסתרת ״\u{2068}%@\u{2069}״",
    hide_others: "הסתרת יישומים אחרים",
    quit: "סיום ״%@״",
    file: "קובץ",
    close_window: "סגירת החלון",
    edit: "עריכה",
    undo: "ביטול הפעולה האחרונה",
    redo: "שחזור הפעולה האחרונה",
    cut: "גזירה",
    copy: "העתקה",
    paste: "הדבקה",
    select_all: "בחירת הכול",
    view: "תצוגה",
    fullscreen: "מעבר למסך מלא",
    window: "חלון",
    minimize: "מזעור",
    zoom: "זום",
    help: "עזרה",
};

static VI: MenuText = MenuText {
    about: "Giới thiệu về %@",
    settings: "Cài đặt…",
    services: "Dịch vụ",
    hide: "Ẩn %@",
    hide_others: "Ẩn các mục khác",
    quit: "Thoát %@",
    file: "Tệp",
    close_window: "Đóng Cửa sổ",
    edit: "Sửa",
    undo: "Hoàn tác",
    redo: "Làm lại",
    cut: "Cắt",
    copy: "Sao chép",
    paste: "Dán",
    select_all: "Chọn tất cả",
    view: "Xem",
    fullscreen: "Chuyển sang toàn màn hình",
    window: "Cửa sổ",
    minimize: "Thu nhỏ",
    zoom: "Thu phóng",
    help: "Trợ giúp",
};

static HU: MenuText = MenuText {
    about: "A(z) %@ névjegye",
    settings: "Beállítások…",
    services: "Szolgáltatások",
    hide: "A(z) %@ elrejtése",
    hide_others: "Többi elrejtése",
    quit: "Kilépés a(z) %@ appból",
    file: "Fájl",
    close_window: "Ablak bezárása",
    edit: "Szerkesztés",
    undo: "Visszavonás",
    redo: "Ismétlés",
    cut: "Kivágás",
    copy: "Másolás",
    paste: "Beillesztés",
    select_all: "Összes kijelölése",
    view: "Nézet",
    fullscreen: "Váltás teljes képernyőre",
    window: "Ablak",
    minimize: "Kis méret",
    zoom: "Nagyítás",
    help: "Súgó",
};

static TH: MenuText = MenuText {
    about: "เกี่ยวกับ%@",
    settings: "การตั้งค่า…",
    services: "บริการ",
    hide: "ซ่อน%@",
    hide_others: "ซ่อนอื่นๆ",
    quit: "ออกจาก%@",
    file: "ไฟล์",
    close_window: "ปิดหน้าต่าง",
    edit: "แก้ไข",
    undo: "เลิกทำ",
    redo: "ทำกลับมาใหม่",
    cut: "ตัด",
    copy: "คัดลอก",
    paste: "วาง",
    select_all: "เลือกทั้งหมด",
    view: "มุมมอง",
    fullscreen: "เข้าสู่โหมดเต็มหน้าจอ",
    window: "หน้าต่าง",
    minimize: "ย่อ",
    zoom: "ซูม",
    help: "วิธีใช้",
};

/// 辞書のコードと、その語。**`ui/src/i18n/index.ts` の `DICTS` と同じ顔ぶれ**
static TEXTS: &[(&str, &MenuText)] = &[
    ("en", &EN),
    ("ja", &JA),
    ("de", &DE),
    ("es", &ES),
    ("es-419", &ES_419),
    ("zh", &ZH),
    ("zh-hant", &ZH_HANT),
    ("fr", &FR),
    ("it", &IT),
    ("ru", &RU),
    ("pt", &PT),
    ("ko", &KO),
    ("ar", &AR),
    ("he", &HE),
    ("vi", &VI),
    ("hu", &HU),
    ("th", &TH),
];

/// 辞書のコードに対応する語を返す。**知らないコードは英語へ倒す**
/// （画面側が知らない言語を送ってくることは無いが、倒す先を決めておく）。
fn text_for(code: &str) -> &'static MenuText {
    TEXTS
        .iter()
        .find(|(c, _)| *c == code)
        .map(|(_, t)| *t)
        .unwrap_or(&EN)
}

/// **OSの言語から、繋ぎの1つを当てる。**
///
/// **これは `pickLocale()` の写しではない。** 画面が `set_menu_locale` を呼ぶまでの
/// 数百ミリ秒を埋めるためだけの当て推量で、**食い違っても直る**。規則は
/// [`crate::os_dict::guess`]（WebView2 が無いときの案内と同じ当て方）。
fn provisional(os_locales: &[String]) -> &'static str {
    crate::os_dict::guess(os_locales)
}

/// そのコードでメニューを1枚組む。
fn build<R: Runtime>(app: &AppHandle<R>, code: &str) -> tauri::Result<Menu<R>> {
    let t = text_for(code);
    let pkg = app.package_info();
    let name = pkg.name.clone();
    let config = app.config();
    let about_metadata = AboutMetadata {
        name: Some(name.clone()),
        version: Some(pkg.version.to_string()),
        copyright: config.bundle.copyright.clone(),
        authors: config.bundle.publisher.clone().map(|p| vec![p]),
        ..Default::default()
    };
    // **`%@` はアプリ名が入る場所**（Appleの綴りのまま持ってきている）。
    // 独語は `„%@“ ausblenden` のようにかぎ括弧ごと入るので、**前後を足さない**
    let with_name = |s: &str| s.replace("%@", &name);

    Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                &name,
                true,
                &[
                    &PredefinedMenuItem::about(
                        app,
                        Some(&with_name(t.about)),
                        Some(about_metadata),
                    )?,
                    &PredefinedMenuItem::separator(app)?,
                    // **設定への2本目の道。** **設定への入口は歯車1つだけ**だったので、
                    // **窓の幅に依らない道を1本足す**。
                    //
                    // **歯車が落ちる幅は台で違う**——**macOS の独語では 1072px 未満**で
                    // 押し出される（2026-09-07 実測。960 でも 1024 でも消える）が、
                    // **Windows では 960 で溢れない**（2026-09-08・win の実測）。
                    // **「幅で消えるから要る」ではなく「入口が1つしか無いから要る」**
                    // ——後者はどちらの台でも成り立つ。
                    //
                    // **押されたことは画面へ渡す**（受けるのは `lib.rs` の
                    // `on_menu_event`）。設定の窓は React が持っているので、
                    // こちらで開くものが無い。**id は `crate` 側にある**
                    // ——**このモジュールは macOS でしかコンパイルされない**が、
                    // **受け口は台に依らず組まれる**ので、字をここに置くと
                    // Windows のビルドが落ちる。
                    //
                    // **`Cmd+,` は macOS の作法**。Tauri の加速キーは
                    // `CmdOrCtrl` と書けるが、**この枝は macOS でしか組まれない**
                    // ので、ここでは `Cmd` でよい（Windows 側はショートカットが
                    // 画面の `keydown` に入っている）
                    &MenuItem::with_id(
                        app,
                        crate::SETTINGS_MENU_ID,
                        t.settings,
                        true,
                        Some("Cmd+,"),
                    )?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::services(app, Some(t.services))?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::hide(app, Some(&with_name(t.hide)))?,
                    &PredefinedMenuItem::hide_others(app, Some(t.hide_others))?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::quit(app, Some(&with_name(t.quit)))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                t.file,
                true,
                &[&PredefinedMenuItem::close_window(
                    app,
                    Some(t.close_window),
                )?],
            )?,
            &Submenu::with_items(
                app,
                t.edit,
                true,
                &[
                    &PredefinedMenuItem::undo(app, Some(t.undo))?,
                    &PredefinedMenuItem::redo(app, Some(t.redo))?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::cut(app, Some(t.cut))?,
                    &PredefinedMenuItem::copy(app, Some(t.copy))?,
                    &PredefinedMenuItem::paste(app, Some(t.paste))?,
                    &PredefinedMenuItem::select_all(app, Some(t.select_all))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                t.view,
                true,
                &[&PredefinedMenuItem::fullscreen(app, Some(t.fullscreen))?],
            )?,
            // **`WINDOW_SUBMENU_ID` でなければならない**（ゲート1の指摘）。
            // Tauri はこのIDの submenu だけを `set_as_windows_menu_for_nsapp` へ渡す。
            // 名前を訳すついでにIDを落とすと、**開いている窓の一覧も
            // 「すべてを手前に移動」もOSが足さなくなる**——訳したせいで
            // 標準の振る舞いが減る、といういちばん avoid したい形になる
            &Submenu::with_id_and_items(
                app,
                WINDOW_SUBMENU_ID,
                t.window,
                true,
                &[
                    &PredefinedMenuItem::minimize(app, Some(t.minimize))?,
                    // **macOSでは `maximize` が「拡大/縮小」（zoom:）になる。**
                    // 既定は `Maximize` と出るが、**それはmacOSの語ではない**
                    &PredefinedMenuItem::maximize(app, Some(t.zoom))?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::close_window(app, Some(t.close_window))?,
                ],
            )?,
            // **中身は空のまま**（Tauriの既定と同じ）。macOSはヘルプメニューに
            // **検索欄を自前で足す**——ただし `HELP_SUBMENU_ID` のときだけである。
            // 空の枠に見えて、IDを落とすと本当にただの空の枠になる
            &Submenu::with_id_and_items(app, HELP_SUBMENU_ID, t.help, true, &[])?,
        ],
    )
}

/// 起動時に1枚組んで掛ける。**OSの言語からの当て推量**（画面が後で直す）。
pub fn install<R: Runtime>(app: &AppHandle<R>, os_locales: &[String]) -> tauri::Result<()> {
    apply(app, provisional(os_locales))
}

/// 画面が決めた言語で組み直す。
pub fn apply<R: Runtime>(app: &AppHandle<R>, code: &str) -> tauri::Result<()> {
    let menu = build(app, code)?;
    app.set_menu(menu)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{provisional, text_for, TEXTS};
    use crate::os_dict::tests::dict_codes;

    /// **表の顔ぶれは `DICTS` と揃っていること。**
    /// 片方だけ足すと、その言語だけメニューが英語で出る
    #[test]
    fn the_menu_knows_every_language_the_app_ships() {
        let codes = dict_codes();
        assert!(codes.len() >= 2, "DICTS を読めていない: {codes:?}");
        for code in &codes {
            assert!(
                TEXTS.iter().any(|(c, _)| c == code),
                "{code} の語がこの表に無い。tools/menu-strings.py を回すこと"
            );
        }
        for (code, _) in TEXTS {
            assert!(
                codes.iter().any(|c| c == code),
                "{code} が DICTS に無い（辞書を消したなら、この表からも消すこと）"
            );
        }
    }

    /// **繋ぎの当て推量（[`crate::os_dict::DICT_CODES`]）が返すコードは、全部この表に在ること**
    /// ——言語の一覧は2つあるので、互いに見張る（ゲート2）
    #[test]
    fn the_menu_has_every_code_the_guess_can_return() {
        for code in crate::os_dict::DICT_CODES {
            assert!(
                TEXTS.iter().any(|(c, _)| c == code),
                "{code} の語がこの表に無い"
            );
        }
        assert_eq!(TEXTS.len(), crate::os_dict::DICT_CODES.len());
    }

    /// **`Info.plist` の `CFBundleLocalizations` も同じ顔ぶれであること。**
    ///
    /// **一度忘れている**——独語と西語の辞書（#94 / #95）を足したとき、あちらは
    /// そのままだった。書き忘れると**保存パネルとフォルダ選択だけ英語**という
    /// 混ざり方になり、画面を見ているだけでは気づきにくい。
    /// **綴りはAppKitの言語IDなので、辞書のコードと違う言語がある**（中国語・葡語）。
    /// 対応は [`crate::appkit_lang::appkit_id`] の1か所だけに置き、ここはそれを呼ぶ
    #[test]
    fn the_bundle_declares_every_language_the_app_ships() {
        let plist = include_str!("../Info.plist");
        for code in dict_codes() {
            let appkit = crate::appkit_lang::appkit_id(&code)
                .unwrap_or_else(|| panic!("{code} に AppKit の ID が無い"));
            assert!(
                plist.contains(&format!("<string>{appkit}</string>")),
                "{appkit} が Info.plist の CFBundleLocalizations に無い"
            );
        }
    }

    /// 繋ぎは [`crate::os_dict::guess`] の答えをそのまま使う（規則の升はあちら）
    #[test]
    fn the_provisional_guess_is_the_shared_rule() {
        assert_eq!(provisional(&["zh-TW".into()]), "zh-hant");
        assert_eq!(provisional(&["pl-PL".into()]), "en");
    }

    /// **アプリ名の入る3つは、どの言語も素の `%@` を持つ**——`with_name` は `%@` しか差し替えないので、
    /// Apple の `%[tt]@`（タイ語の文法の印）のような綴りが残ると、メニューに印がそのまま出る（ゲート2）
    #[test]
    fn every_language_names_the_app_with_a_plain_placeholder() {
        for (code, t) in TEXTS {
            for s in [t.about, t.hide, t.quit] {
                assert!(s.contains("%@"), "{code}: {s}");
                assert!(!s.replace("%@", "").contains('%'), "{code}: {s}");
            }
        }
    }

    /// 知らないコードは英語へ倒す（画面から来ることは無いが、倒す先を決めておく）
    #[test]
    fn an_unknown_code_falls_back_to_english() {
        assert_eq!(text_for("pl").file, "File");
        assert_eq!(text_for("ja").file, "ファイル");
    }
}
