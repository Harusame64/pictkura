//! アプリ全体の設定。TOMLファイルと相互変換する。
//!
//! 4つのドメインを持つ:
//! - `[import]`      : USB等からの取り込み動作
//! - `[routing]`     : 取り込んだファイルのコピー先の決定ルール
//! - `[library]`     : ライブラリ（スキャン対象）の場所と除外パターン
//! - `[performance]` : サムネイルサイズやワーカー数などの性能パラメータ
//! - `[viewer]`      : 全画面ビューアの操作
//! - `[update]`      : 新しい版が出ていないかの確認（唯一の外向き通信）
//! - `[ui]`          : 画面の言語の選択の控え（macOS の枠を合わせるため。pictkura-dev #27）

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("設定ファイルの読み込みに失敗: {0}")]
    Io(#[from] std::io::Error),
    #[error("設定ファイルのパースに失敗: {0}")]
    Parse(#[from] toml::de::Error),
    #[error("設定ファイルのシリアライズに失敗: {0}")]
    Serialize(#[from] toml::ser::Error),
}

/// アプリ全体の設定ルート。
///
/// すべてのフィールドに `#[serde(default)]` を付けているため、
/// 部分的なTOML（空ファイルを含む）でも常にデフォルト値で補完されて読み込める。
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Config {
    pub import: ImportConfig,
    pub routing: RoutingConfig,
    pub library: LibraryConfig,
    pub performance: PerformanceConfig,
    pub editors: EditorsConfig,
    pub viewer: ViewerConfig,
    pub update: UpdateConfig,
    pub grid: GridConfig,
    pub google_mirror: GoogleMirrorConfig,
    pub ui: UiConfig,
}

/// `[ui]` 画面の言語の選択の**控え**（pictkura-dev #27）。
///
/// **選択の正は画面の localStorage**（`ui/src/i18n/index.ts` の `pickLocale()`）で、ここは写しである。
/// 写しを持つのは、**macOS の枠（確認ダイアログ・保存パネルなど）を、起動の頭で同じ言語に合わせる**ため
/// ——AppKit は窓が立つ前に言語を決めるので、画面の localStorage はまだ読めない。
/// **`None` は「OS に合わせる」**（何も上書きしない）。画面は起動のたびに今の選択を送ってくるので、
/// 食い違っても次の起動で揃う。
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct UiConfig {
    /// 画面の辞書のコード（`ja` / `de` / `zh-hant` …）。
    pub locale: Option<String>,
}

/// `[editors]` 外部の編集アプリ。
///
/// Lightroom / digiKam と同じ流儀: 一度「他のアプリで開く」で選んだアプリを
/// 覚えてメニューへ足していく。特定アプリを決め打ちで探しに行くことはしない
/// （利用者が実際に使うのがPhotoshopとは限らないため）。
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct EditorsConfig {
    /// 登録済みの編集アプリ（表示名と実行ファイルのパス）。
    pub apps: Vec<ExternalApp>,
}

/// 外部の編集アプリ1つ。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExternalApp {
    /// メニューに出す名前（既定は実行ファイル名から作る）
    pub name: String,
    pub path: PathBuf,
}

impl EditorsConfig {
    /// アプリを登録する（同じパスが既にあれば何もしない）。登録済みなら false。
    /// `name` はファイル名（拡張子なし）。画面に出す名前は、出すときに OS から引く（言語が替わっても追う。
    /// src-tauri の `app_name.rs`）。ここに書くのは、自動化の印（`openWithId`）と、引けなかったときの名前
    pub fn remember(&mut self, path: &Path) -> bool {
        if self.apps.iter().any(|a| a.path == path) {
            return false;
        }
        let name = path
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| path.to_string_lossy().into_owned());
        self.apps.push(ExternalApp {
            name,
            path: path.to_path_buf(),
        });
        true
    }
}

/// `[import]` USB等からの取り込み動作。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ImportConfig {
    /// 前回選択した取り込み元フォルダ（次回のダイアログ初期位置に使う）。
    pub last_source_dir: Option<PathBuf>,
    /// コピー後にファイルサイズを比較して検証するか。
    pub verify_after_copy: bool,
    /// 取り込み対象とする拡張子（小文字で比較）。
    pub extensions: Vec<String>,
    /// 写真と**一緒に運ぶ**サイドカーの拡張子（`.xmp` など）。
    ///
    /// ここに書いたものは一覧には出ず、同じ名前の写真の影として付いて回る
    /// （取り込みでコピーされ、ゴミ箱へ入れるときも一緒に入る）。
    /// 既定と、入れなかったものの理由は [`crate::sidecar::DEFAULT_SIDECAR_EXTENSIONS`]。
    /// **空にすれば一切運ばない**。
    pub sidecar_extensions: Vec<String>,
    /// **もう使っていない**（2026-10-18、pictkura-dev #53）。自動再生の候補はインストーラーと Store のマニフェストが
    /// 登録するようになり、アプリからは入り切りしない。書いてあっても無視する——項目を残すのは、版を戻した人の
    /// 設定を黙って捨てないため
    pub register_autoplay: Option<bool>,
}

impl ImportConfig {
    /// サイドカーの並びから、**一覧に出る拡張子**を落とす。
    ///
    /// `sidecar_extensions = ["jpg"]` と書かれると、`IMG_0001.CR3` を消したときに
    /// 隣の `IMG_0001.jpg`（ライブラリの実写真）まで影として道連れになる。
    /// 影はDBの行を持たない前提なので**一覧には幽霊が残る**——写真として
    /// 運びたいものは [`Self::extensions`] の側に書く。
    ///
    /// ついでに重複も畳む（同じファイルを2回statしないため）。
    fn drop_photo_sidecars(&mut self) {
        let photos: Vec<String> = self
            .extensions
            .iter()
            .map(|e| e.trim().trim_start_matches('.').to_lowercase())
            .collect();
        let mut kept: Vec<String> = Vec::with_capacity(self.sidecar_extensions.len());
        for ext in std::mem::take(&mut self.sidecar_extensions) {
            let key = ext.trim().trim_start_matches('.').to_lowercase();
            if key.is_empty() || photos.contains(&key) {
                continue;
            }
            if kept
                .iter()
                .any(|k| k.trim().trim_start_matches('.').eq_ignore_ascii_case(&key))
            {
                continue;
            }
            kept.push(ext);
        }
        self.sidecar_extensions = kept;
    }
}

impl Default for ImportConfig {
    fn default() -> Self {
        Self {
            last_source_dir: None,
            verify_after_copy: true,
            extensions: DEFAULT_EXTENSIONS
                .iter()
                .map(|e| (*e).to_string())
                .collect(),
            sidecar_extensions: crate::sidecar::DEFAULT_SIDECAR_EXTENSIONS
                .iter()
                .map(|e| (*e).to_string())
                .collect(),
            register_autoplay: None,
        }
    }
}

/// 取り込み・走査の対象にする拡張子の既定値。
///
/// RAWは「現像せず埋め込みプレビューを見せる」方針なので、
/// 普通の画像と同じ扱いで一覧に出せる（第6部 段階F）。
pub const DEFAULT_EXTENSIONS: &[&str] = &[
    // 普通の画像
    "jpg", "jpeg", "png",
    "webp", // RAW（カメラが書いた表示用JPEGを取り出して扱う）。
    // ここと [`crate::raw::is_raw_extension`] は歯止めのテストで突き合わせている
    "cr2", "cr3", "crw", "nef", "nrw", "arw", "srf", "sr2", "arq", "raf", "orf", "ori", "rw2",
    "pef", "ptx", "srw", "dng", "raw", "rwl", "3fr", "fff", "iiq", "erf", "mrw", "x3f", "dcr",
    "kdc", "mos",
    // HEIF（iPhoneの既定形式。画素はOSのデコーダで展開する）
    "heic", "heif", "hif",
    // その他のよくある形式。bmp/gif/tiff は image クレートが読み、
    // svg はブラウザがそのまま描く。avif は HEIF と同じ入れ物
    "bmp", "gif", "tif", "tiff", "svg", "avif",
    // 動画（第9部）。画素はOSのサムネイル機構から借り、再生はWebViewに任せる。
    // 一覧に出せることと再生できることは別で、mts/avi は再生だけ外部アプリになる
    "mp4", "m4v", "mov", "webm", "avi", "mts", "m2ts", "mkv", "3gp", "wmv", "mpg", "mpeg",
];

/// 既定の拡張子にRAWが漏れなく入っているか。
///
/// `DEFAULT_EXTENSIONS` と [`crate::raw::is_raw_extension`] も別々に書いてある。
/// 走査側に無いRAWは、コードがその形式を知っていても**一覧に出ない**
/// （0.2 で `crw`・`srf`・`ptx`・`raw`・`fff`・`mos` の6つが漏れていた）。
#[cfg(test)]
fn raw_extensions_are_all_scanned() -> Result<(), String> {
    for ext in crate::raw::RAW_EXTENSIONS {
        if !DEFAULT_EXTENSIONS.contains(ext) {
            return Err(format!("走査対象に入っていないRAWの拡張子: {ext}"));
        }
    }
    Ok(())
}

/// 既定の拡張子に動画が漏れなく入っているか。
///
/// `DEFAULT_EXTENSIONS` と [`crate::video::VIDEO_EXTENSIONS`] は別々に書いてある。
/// 片方だけに足すとどちらの向きでも黙って壊れる:
/// - 走査側に無い → そのファイルは**見つからない**
/// - `video` 側に無い → 画像として扱われ、`preview_dimensions` が失敗するうえ
///   `can_serve_original` が真を返して**動画本体を丸ごと配りかねない**
#[cfg(test)]
fn video_extensions_are_all_scanned() -> Result<(), String> {
    for ext in crate::video::VIDEO_EXTENSIONS {
        if !DEFAULT_EXTENSIONS.contains(ext) {
            return Err(format!("走査対象に入っていない動画の拡張子: {ext}"));
        }
    }
    Ok(())
}

/// これまで配った既定の拡張子一覧。**どれかと完全一致なら「触っていない」と判断できる。**
///
/// **`DEFAULT_EXTENSIONS` を増やしたら、増やす前の一覧をここへ足すこと。**
/// 足し忘れると、上げた利用者の設定には旧一覧が残り、
/// `RAW_EXTENSIONS` に足しただけの拡張子は**走査対象に入らないので一覧に出ない**。
/// 歯止めは `changing_the_default_extensions_forces_recording_the_old_one`。
const LEGACY_DEFAULTS: &[&[&str]] = &[
    // 第6部より前（RAW対応なし）
    &["jpg", "jpeg", "png"],
    // 第6部（RAW対応。HEIFはまだ無い）
    &[
        "jpg", "jpeg", "png", "webp", "cr2", "cr3", "nef", "nrw", "arw", "sr2", "raf", "orf",
        "rw2", "pef", "srw", "dng", "rwl", "3fr", "iiq", "erf", "mrw", "x3f", "dcr", "kdc",
    ],
    // 第7部 段階G（HEIF対応。bmp/gif/tiff/svg/avif はまだ無い）
    &[
        "jpg", "jpeg", "png", "webp", "cr2", "cr3", "nef", "nrw", "arw", "sr2", "raf", "orf",
        "rw2", "pef", "srw", "dng", "rwl", "3fr", "iiq", "erf", "mrw", "x3f", "dcr", "kdc", "heic",
        "heif", "hif",
    ],
    // 第9部より前（bmp/gif/tiff/svg/avif まで。動画はまだ無い）
    &[
        "jpg", "jpeg", "png", "webp", "cr2", "cr3", "nef", "nrw", "arw", "sr2", "raf", "orf",
        "rw2", "pef", "srw", "dng", "rwl", "3fr", "iiq", "erf", "mrw", "x3f", "dcr", "kdc", "heic",
        "heif", "hif", "bmp", "gif", "tif", "tiff", "svg", "avif",
    ],
    // 0.2でRAWを6つ足す前（動画まで入った版）
    &[
        "jpg", "jpeg", "png", "webp", "cr2", "cr3", "nef", "nrw", "arw", "sr2", "raf", "orf",
        "rw2", "pef", "srw", "dng", "rwl", "3fr", "iiq", "erf", "mrw", "x3f", "dcr", "kdc", "heic",
        "heif", "hif", "bmp", "gif", "tif", "tiff", "svg", "avif", "mp4", "m4v", "mov", "webm",
        "avi", "mts", "m2ts", "mkv", "3gp", "wmv", "mpg", "mpeg",
    ],
    // 0.2.0〜0.2.7 の既定（`ori`・`arq` を足す前）。**これが抜けていた**
    // ——0.2系を配ったあとに既定を増やしたのは今回が初めてで、上げた人の設定には
    // 旧一覧がそのまま残る（2026-09-04・ゲート1の指摘）
    &[
        "jpg", "jpeg", "png", "webp", "cr2", "cr3", "crw", "nef", "nrw", "arw", "srf", "sr2",
        "raf", "orf", "rw2", "pef", "ptx", "srw", "dng", "raw", "rwl", "3fr", "fff", "iiq", "erf",
        "mrw", "x3f", "dcr", "kdc", "mos", "heic", "heif", "hif", "bmp", "gif", "tif", "tiff",
        "svg", "avif", "mp4", "m4v", "mov", "webm", "avi", "mts", "m2ts", "mkv", "3gp", "wmv",
        "mpg", "mpeg",
    ],
];

/// 拡張子の設定を新しい既定へ引き上げるべきか。
///
/// RAW対応で既定の一覧が増えたが、**ユーザーが自分で編集した設定は尊重する**。
/// 「旧バージョンの既定そのまま」のときだけ差し替える（判別できるのはこの形だけ）。
fn upgrade_extensions(current: &[String]) -> Option<Vec<String>> {
    let normalized: Vec<String> = current.iter().map(|e| e.to_ascii_lowercase()).collect();
    LEGACY_DEFAULTS
        .iter()
        .any(|legacy| normalized == *legacy)
        .then(|| {
            DEFAULT_EXTENSIONS
                .iter()
                .map(|e| (*e).to_string())
                .collect()
        })
}

// 除外パターンには拡張子のような「引き上げ」を**置かない**。
//
// 一度は入れたが、`upgrade_extensions` と同じLEGACY_DEFAULTS方式では
// **利用者が自分で消した除外を毎回復活させてしまう**。新しい既定は
// 旧既定＋1件なので、`*.photoslibrary` を消した設定は旧既定と同じ形になり、
// 起動のたびに書き戻される。除外を編集するUIは無く、TOMLの手編集が
// 唯一の逃げ道なので、それを塞ぐと直す手段が無くなる。
//
// v0.1はまだ配っていないため、引き上げが要る既存の環境は開発機だけ
// （TOMLを消せば済む）。**配ったあとに既定を変える必要が出たら、
// 中身から推測するのではなく設定にスキーマ版を持たせること。**

/// `[routing]` 取り込んだファイルのコピー先の決定ルール。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct RoutingConfig {
    /// コピー先のルートフォルダ。ユーザーが任意に指定する。
    pub destination: Option<PathBuf>,
    /// コピー先のサブフォルダ構成。`{year}` `{month}` `{day}` を撮影日で置換する。
    pub folder_pattern: String,
}

impl Default for RoutingConfig {
    fn default() -> Self {
        Self {
            destination: None,
            folder_pattern: "{year}/{year}-{month}-{day}".into(),
        }
    }
}

/// `[library]` ライブラリ（スキャン対象）の場所と除外パターン。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct LibraryConfig {
    /// スキャン対象のルートフォルダ群。
    pub roots: Vec<PathBuf>,
    /// スキャン時に枝刈りするディレクトリ名・ファイル名のパターン。
    /// （フェーズ2のスキャナーがこのパターンで丸ごとスキップする）
    pub exclude_patterns: Vec<String>,
}

impl Default for LibraryConfig {
    fn default() -> Self {
        Self {
            roots: Vec::new(),
            // アプリが管理するパッケージ（`*.photoslibrary` など）は
            // 見た目こそフォルダなので走査が素通りし、中のUUID名の内部ファイルを
            // 索引してしまう（実測: 14,938件・サムネイル5,399枚・84MB）。
            // `.*` はドットで始まる名前が対象なので、この名前には当たらない。
            // **Windowsでも効かせる**——Macから移った人が外付けHDDやNASへ
            // コピーしていれば、ただのフォルダとして同じ事故が起きる。
            // 一覧は取り込み元と共有する（`MANAGED_PACKAGE_PATTERNS`）
            exclude_patterns: [".*", "Thumbs.db", "$RECYCLE.BIN"]
                .iter()
                .chain(crate::scanner::MANAGED_PACKAGE_PATTERNS)
                .map(|p| (*p).to_string())
                .collect(),
        }
    }
}

/// `[performance]` 性能パラメータ。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct PerformanceConfig {
    /// 生成するサムネイルの長辺ピクセル数。
    pub thumbnail_size: u32,
    /// サムネイル生成ワーカー数。0 = CPUコア数から自動決定。
    pub worker_threads: usize,
    /// 高品質サムネイルのディスクキャッシュ上限（MB）。0 = 無制限。
    /// 超過分は利用時刻の古い順にLRU削除される（段階B-3）。
    pub thumb_cache_mb: u64,
    /// 画面の描き出しに GPU の合成（DirectComposition）を使うか。**Windows だけ効く**、既定はオン。
    ///
    /// オフにすると、起動時に WebView2 へ `--disable-direct-composition` を渡す（`src-tauri` の
    /// `webview_args`）。AMD のハードウェアカーソルで、全画面のビューアのカーソルの絵が止まる台の
    /// 逃げ道（2026-11-15 win2 の実測: 位置も入力も正常で、絵だけが止まる。オフで止まらない）。
    /// 代わりに動画の再生が重くなる（同じ実測で CPU 2%→17%）ので、既定はオン。
    /// 窓を作るときにしか渡せないので、**切り替えは次の起動から効く**
    pub hardware_acceleration: bool,
    /// 設定「サムネイルを自動生成」。本番のサムネイルが無い写真を、新しい順に前もって作る。**既定はオフ**
    /// （どの版も。ポータブル版の利用者に断りなくディスクと CPU を使わせない。2026-11-18 利用者）。
    /// クラウドにしか無い写真は開かない。置き場の上限の 8 割で止まる
    pub auto_thumbnails: bool,
}

impl Default for PerformanceConfig {
    fn default() -> Self {
        Self {
            thumbnail_size: 512,
            worker_threads: 0,
            thumb_cache_mb: 4096,
            hardware_acceleration: true,
            auto_thumbnails: false,
        }
    }
}

/// `[viewer]` 全画面ビューアの操作（0.2 ②）。
///
/// キーバインドは**既定の1種だけ**を持ち、プリセット機構は作らない
/// （`dev/plan.0.2.rev.md` 決定事項3）。設定に出すのは自動送りの入切だけ。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ViewerConfig {
    /// 選別のキー（`P`＝★を付ける / `U`＝外す）を押したとき、
    /// 続けて次の絵へ送るか。既定はON（判定1回＝1アクションで進む）。
    /// OFFにすると★だけ変えてその絵に留まる。
    pub auto_advance: bool,
    /// 抽出（Issue #13）で**前回保存した先のフォルダ**。次のダイアログの
    /// 初期位置に使う（[`ImportConfig::last_source_dir`] と同じ流儀）。
    ///
    /// **設定画面には出さない。** 利用者が決める設定ではなく、
    /// 同じ場所へ何枚も取り出す使い方で毎回たどり直させないための控えである。
    /// 初回と、覚えた場所がもう無いとき（外したUSB等）は「ピクチャ」へ戻す
    pub last_extract_dir: Option<PathBuf>,
    /// 一覧で重ねた RAW+JPEG の組を、ビューアでどう歩くか（2026-09-26 の利用者の選択）。
    /// 一覧で組を重ねていないとき（`[grid] stack_raw_jpeg = false`）は効かない——2枚とも歩く
    pub pair_view: PairView,
    /// 手で送る（矢印・送りボタン・下の帯・判定のあとの自動送り）ときの動き。
    /// **既定はスライド**（2026-09-27 の利用者の選択）
    #[serde(deserialize_with = "transition_or_slide")]
    pub transition: ViewerTransition,
    /// スライドショーが次へ送るときの動き。手の送りとは**別に選ぶ**（同日の利用者の選択）。
    /// 既定はフェード
    #[serde(deserialize_with = "transition_or_fade")]
    pub slideshow_transition: ViewerTransition,
}

impl Default for ViewerConfig {
    fn default() -> Self {
        Self {
            auto_advance: true,
            last_extract_dir: None,
            pair_view: PairView::default(),
            transition: ViewerTransition::Slide,
            slideshow_transition: ViewerTransition::Fade,
        }
    }
}

/// ビューアで次の絵へ送るときの動き（[`ViewerConfig::transition`]・[`ViewerConfig::slideshow_transition`]）。
///
/// 画面から書くとき（Tauri のコマンド）は3つのどれかしか受けない。設定ファイルから読むときは
/// 欄ごとの既定へ倒す（[`PairView`] と同じ理由——動き1つのために設定ファイルごと読めなくしない）
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ViewerTransition {
    /// 動かさない（その場で差し替わる）。**名前は `Off`**——`None` だと `Option::None` と取り違える
    #[serde(rename = "none")]
    Off,
    /// 押した向きへ、前の絵が出ていき次の絵が入ってくる
    Slide,
    /// 前の絵が薄れながら次の絵が浮かぶ
    Fade,
}

/// 選択肢の設定を読む土台（[`PairView`]・[`ViewerTransition`]）。**何の値でも受け取る**——
/// 文字列でない値（`true`・`1`）でも設定ごと落ちない。文字列なら小文字にして返し、それ以外は `None`
fn lenient_word<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Option<String>, D::Error> {
    Ok(toml::Value::deserialize(d)?
        .as_str()
        .map(str::to_ascii_lowercase))
}

/// 設定ファイルの値を読む。知らない値・文字列でない値は `fallback`。大小は区別しない
fn transition_or<'de, D: serde::Deserializer<'de>>(
    d: D,
    fallback: ViewerTransition,
) -> Result<ViewerTransition, D::Error> {
    Ok(match lenient_word(d)?.as_deref() {
        Some("none") => ViewerTransition::Off,
        Some("slide") => ViewerTransition::Slide,
        Some("fade") => ViewerTransition::Fade,
        _ => fallback,
    })
}

fn transition_or_slide<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> Result<ViewerTransition, D::Error> {
    transition_or(d, ViewerTransition::Slide)
}

fn transition_or_fade<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> Result<ViewerTransition, D::Error> {
    transition_or(d, ViewerTransition::Fade)
}

/// ビューアでの RAW+JPEG の組の歩き方（[`ViewerConfig::pair_view`]）。
///
/// **既定は JPEG だけ**（2026-09-26 の利用者）。RAW で撮る人が Google フォトへ上げるとき
/// JPEG で見たい、という動機。片方だけ見せている間は、ビューアの ★・⚑・✕・削除は
/// **組の両方**に効く（隠れた側だけ印が付かずに残らないように。同日の利用者の選択）
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum PairView {
    /// JPEG だけを歩く
    #[default]
    Jpeg,
    /// RAW だけを歩く
    Raw,
    /// 両方を RAW → JPEG の順に歩く（印は見ているファイルだけ）
    Both,
}

/// **知らない値は既定（JPEG だけ）として読む。** 手で書き間違えた・新しい版が書いた値で
/// 設定ファイルごと読めなくなると、ライブラリの場所まで失う（ビューアの歩き方1つのために）
impl<'de> Deserialize<'de> for PairView {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        Ok(match lenient_word(d)?.as_deref() {
            Some("raw") => Self::Raw,
            Some("both") => Self::Both,
            _ => Self::Jpeg,
        })
    }
}

/// `[grid]` 一覧の描き方（dev #32、`dev/adr.grid-stacks.md`）。
///
/// **配ったあとに足した節**なので、古い設定ファイルには無い——`serde(default)` で
/// 既定（重ねる）として読む。UI も `?? true` で受ける
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct GridConfig {
    /// 同じフォルダ・同じ名前の RAW+JPEG を1枚に重ねるか。既定は ON——組を持たない人には
    /// 1画素も変わらないので、切っておく理由が無い（2026-09-25 利用者も既定 ON を選んだ）
    pub stack_raw_jpeg: bool,
    /// 同じ機体で続けて撮ったコマ（連写）を1枚に重ねるか。既定は ON（2026-09-25 の利用者）
    pub stack_bursts: bool,
    /// 連写とみなす、同じ機体の直前のコマとの間隔の上限（ミリ秒）。**[`BURST_GAPS_MS`] のどれか**
    /// ——3択にしたのは、それぞれを見本の実測で升にできるから（ADR）。既定は 1000
    pub burst_gap_ms: u32,
}

/// 連写とみなす間隔の選択肢（ミリ秒）。設定の画面もこの3つだけを出す
pub const BURST_GAPS_MS: [u32; 3] = [500, 1000, 2000];

impl Default for GridConfig {
    fn default() -> Self {
        Self {
            stack_raw_jpeg: true,
            stack_bursts: true,
            burst_gap_ms: 1000,
        }
    }
}

/// `[google_mirror]` Google フォト用のフォルダ（`dev/plan.google-photos-at-import.md`）。
/// 取り込みのときに、ここで決めた規則で原本のリンクを置く（[`crate::mirror`]）。
///
/// **配ったあとに足した節**なので、古い設定ファイルには無い——`serde(default)` で
/// 既定（切）として読む。節の名前は #179 の窓口フォルダのときのまま
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct GoogleMirrorConfig {
    /// 窓口を保つか。既定は切——入れると利用者のドライブにフォルダが出来るので、
    /// 本人が入れるまで何もしない
    pub enabled: bool,
    /// RAW を窓口に置かないか。既定は入（窓口を作る理由そのもの）
    pub exclude_raw: bool,
    /// 動画を窓口に置かないか。既定は切
    pub exclude_video: bool,
    /// RAW だけのカット（同じフォルダ・同じ名前の写真が無い RAW）をどうするか。
    /// `exclude_raw` が入のときだけ効く（2026-10-05 利用者: 2択。[`RawOnly`]）
    pub raw_only: RawOnly,
    /// 利用者が選んだ窓口の場所（ボリュームごとに1つ）。無いボリュームは既定の場所
    /// （[`crate::mirror::location_for_root`]）
    pub locations: Vec<PathBuf>,
    /// OneDrive の中の原本も置くか。既定は切——置くと OneDrive がその原本を
    /// 「オンラインのみ」にできず、空き容量を増やせなくなる（2026-10-05 利用者）
    pub include_onedrive: bool,
}

impl Default for GoogleMirrorConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            exclude_raw: true,
            exclude_video: false,
            raw_only: RawOnly::None,
            locations: Vec::new(),
            include_onedrive: false,
        }
    }
}

/// RAW だけのカット（同じフォルダ・同じ名前の写真が無い RAW）の扱い。
///
/// **2択（2026-10-05 利用者決定）。** #179 のときの「★のみ／全部」は採らない——★は取り込みの
/// 時点では付いておらず、RAW そのものは Google が節約画質の JPEG に詰め直す（win の S9）。
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RawOnly {
    /// 上げない
    #[default]
    None,
    /// カメラが埋め込んだ JPEG を取り出して上げる
    EmbeddedJpeg,
}

/// **知らない値は既定（送らない）として読む**（[`PairView`] と同じ理由——窓口を使って
/// いない人まで、この1欄の書き間違いや新しい版の値で設定ごと読めなくしない。PR の codex）
impl<'de> Deserialize<'de> for RawOnly {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        // 前の3択の値（`starred`・`all`）は「上げない」として読む。設定画面に出る前の
        // 値なので、入れていた人は居ない
        Ok(match lenient_word(d)?.as_deref() {
            Some("embedded_jpeg") => Self::EmbeddedJpeg,
            _ => Self::None,
        })
    }
}

/// `[update]` 新しい版が出ていないかの確認（0.2）。
///
/// **このアプリが外へ出す唯一の通信**。写真もファイル名も送らず、GitHubの
/// Releasesを見て版の名前を1つ受け取るだけで、結果はダウンロードページを
/// 開くリンクとして出す（落として入れ替えるところまではやらない）。
/// 気に入らなければ `check_on_start = false` で完全に黙る。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct UpdateConfig {
    /// 起動したときに1回だけ確認しにいくか。既定はON。
    pub check_on_start: bool,
    /// 最後に確認しにいった時刻（UNIXミリ秒）。**間隔を空けるためだけ**に持つ。
    /// 1日に何度も起動する使い方でも、問い合わせは1日1回で足りる。
    pub last_check_ms: i64,
}

impl Default for UpdateConfig {
    fn default() -> Self {
        Self {
            check_on_start: true,
            last_check_ms: 0,
        }
    }
}

impl UpdateConfig {
    /// 次に確認しにいくまでの間隔（24時間）。
    pub const INTERVAL_MS: i64 = 24 * 60 * 60 * 1000;

    /// `now_ms` の時点で、自動の確認をしにいってよいか。
    ///
    /// 未来の時刻が入っていたら（時計を戻した・別の機械の設定を持ってきた）
    /// **確認する側に倒す**——黙り続けるより、1回多く聞く方が害が小さい。
    pub fn due(&self, now_ms: i64) -> bool {
        if !self.check_on_start {
            return false;
        }
        self.last_check_ms <= 0
            || now_ms < self.last_check_ms
            || now_ms - self.last_check_ms >= Self::INTERVAL_MS
    }
}

impl Config {
    /// TOML文字列からパースする。欠けているフィールドはデフォルト値で補完される。
    pub fn from_toml_str(s: &str) -> Result<Self, ConfigError> {
        let mut config: Self = toml::from_str(s)?;
        config.import.drop_photo_sidecars();
        Ok(config)
    }

    /// TOML文字列にシリアライズする。
    pub fn to_toml_string(&self) -> Result<String, ConfigError> {
        Ok(toml::to_string_pretty(self)?)
    }

    /// ファイルから読み込む。ファイルが存在しない場合はデフォルト設定を返す。
    ///
    /// 読み込み時に**設定の引き上げ**を行う: 対象拡張子が旧バージョンの既定
    /// そのままなら、新しい既定（RAWを含む）へ差し替える。
    /// 自分で編集した設定は触らない。
    pub fn load(path: &Path) -> Result<Self, ConfigError> {
        match std::fs::read_to_string(path) {
            Ok(s) => {
                let mut config = Self::from_toml_str(&s)?;
                if let Some(upgraded) = upgrade_extensions(&config.import.extensions) {
                    config.import.extensions = upgraded;
                }
                Ok(config)
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(e.into()),
        }
    }

    /// ファイルへ保存する。親ディレクトリがなければ作成する。
    ///
    /// **設定ファイルを直接開かない。** 隣に書いて、ディスクまで降ろしてから名前を付け替える
    /// （`extract::write_to` と同じ形）。直接書くと、保存の途中で電源が落ちたときに
    /// 半端な設定が残る（pictkura-dev #84）:
    /// - 読めない中身なら、起動が `Config::load` で止まって何も出ない
    /// - 0 バイトなら既定値で読まれ、ルートが空のまま起動時の走査が**ライブラリの行を全部消す**
    ///
    /// 付け替えなら、残るのは前の設定か新しい設定のどちらかだけになる。
    pub fn save(&self, path: &Path) -> Result<(), ConfigError> {
        use std::io::Write;
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let text = self.to_toml_string()?;
        let tmp = part_file_beside(path);
        let written = (|| -> std::io::Result<()> {
            let mut f = std::fs::File::create(&tmp)?;
            f.write_all(text.as_bytes())?;
            f.sync_all()?;
            drop(f);
            std::fs::rename(&tmp, path)
        })();
        if let Err(e) = written {
            // 半端なものを置き去りにしない（付け替えに失敗した場合も）
            let _ = std::fs::remove_file(&tmp);
            return Err(e.into());
        }
        Ok(())
    }
}

/// 設定ファイルの隣に置く作業用の名前（`extract::part_file_beside` と同じ形）。
/// プロセスと回数を名前に入れるので、同時の保存でも互いの書きかけを踏まない。
fn part_file_beside(dest: &Path) -> std::path::PathBuf {
    static NEXT: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
    let n = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let mut name = dest.file_name().unwrap_or_default().to_os_string();
    name.push(format!(".{}-{n}.pk-part", std::process::id()));
    dest.with_file_name(name)
}

#[cfg(test)]
mod tests {
    /// 動画の拡張子が走査対象から漏れていないこと（二重管理の歯止め）
    #[test]
    fn every_video_extension_is_in_the_scan_set() {
        super::video_extensions_are_all_scanned().unwrap();
    }

    /// RAWの拡張子が走査対象から漏れていないこと（二重管理の歯止め）
    #[test]
    fn every_raw_extension_is_in_the_scan_set() {
        super::raw_extensions_are_all_scanned().unwrap();
    }

    /// 一覧の重ね（dev #32）は、`[grid]` 節の無い古い設定でも ON として読む
    #[test]
    fn stacking_reads_as_on_even_without_a_grid_section() {
        let config = Config::from_toml_str(
            "[import]
verify_after_copy = true
",
        )
        .unwrap();
        assert!(config.grid.stack_raw_jpeg);
        // 節だけ在って値が無い（手で書きかけた等）も既定で補う
        let empty = Config::from_toml_str("[grid]\n").unwrap();
        assert!(empty.grid.stack_raw_jpeg);
        let mut off = Config::default();
        off.grid.stack_raw_jpeg = false;
        let back = Config::from_toml_str(&off.to_toml_string().unwrap()).unwrap();
        assert!(!back.grid.stack_raw_jpeg);
    }

    /// 連写の2項目は #159 のあとに足した——**RAW+JPEG の項目だけを持つ設定**（前の版が書いたもの）でも
    /// 既定（重ねる・1秒）で読む。書いた値は読み戻せる
    #[test]
    fn burst_stacking_reads_as_on_at_one_second_in_an_older_grid_section() {
        let older = Config::from_toml_str("[grid]\nstack_raw_jpeg = false\n").unwrap();
        assert!(!older.grid.stack_raw_jpeg);
        assert!(older.grid.stack_bursts);
        assert_eq!(older.grid.burst_gap_ms, 1000);
        assert!(BURST_GAPS_MS.contains(&GridConfig::default().burst_gap_ms));

        let mut set = Config::default();
        set.grid.stack_bursts = false;
        set.grid.burst_gap_ms = 2000;
        let back = Config::from_toml_str(&set.to_toml_string().unwrap()).unwrap();
        assert_eq!(
            (back.grid.stack_bursts, back.grid.burst_gap_ms),
            (false, 2000)
        );
    }

    /// 組の歩き方（2026-09-26）は `[viewer]` に後から足した——無ければ JPEG だけ。
    /// 書いた値は小文字で読み戻せ、知らない値でも設定ごと落ちずに既定で読む
    #[test]
    fn pair_view_defaults_to_jpeg_and_survives_unknown_values() {
        let older = Config::from_toml_str("[viewer]\nauto_advance = false\n").unwrap();
        assert_eq!(older.viewer.pair_view, PairView::Jpeg);
        assert!(!older.viewer.auto_advance);
        for view in [PairView::Jpeg, PairView::Raw, PairView::Both] {
            let mut set = Config::default();
            set.viewer.pair_view = view;
            let text = set.to_toml_string().unwrap();
            assert_eq!(
                Config::from_toml_str(&text).unwrap().viewer.pair_view,
                view,
                "{text}"
            );
        }
        let mut raw = Config::default();
        raw.viewer.pair_view = PairView::Raw;
        assert!(raw
            .to_toml_string()
            .unwrap()
            .contains("pair_view = \"raw\""));
        let odd =
            Config::from_toml_str("[viewer]\npair_view = \"sideways\"\nauto_advance = false\n")
                .unwrap();
        assert_eq!(odd.viewer.pair_view, PairView::Jpeg);
        assert!(
            !odd.viewer.auto_advance,
            "the rest of the section still reads"
        );
        // 文字列でない値・大文字でも、設定ごと落ちない（#168 のゲート2）
        for (text, want) in [
            ("pair_view = true", PairView::Jpeg),
            ("pair_view = 1", PairView::Jpeg),
            ("pair_view = [\"raw\"]", PairView::Jpeg),
            ("pair_view = \"RAW\"", PairView::Raw),
            ("pair_view = \"Both\"", PairView::Both),
        ] {
            let c = Config::from_toml_str(&format!("[viewer]\n{text}\nauto_advance = false\n"))
                .unwrap_or_else(|e| panic!("{text}: {e}"));
            assert_eq!(c.viewer.pair_view, want, "{text}");
            assert!(!c.viewer.auto_advance, "{text}");
        }
    }

    #[test]
    fn an_unknown_raw_only_value_falls_back_instead_of_failing_the_file() {
        for (text, want) in [
            ("embedded_jpeg", RawOnly::EmbeddedJpeg),
            ("EMBEDDED_JPEG", RawOnly::EmbeddedJpeg),
            ("starred", RawOnly::None),
            ("all", RawOnly::None),
            ("none", RawOnly::None),
            ("everything", RawOnly::None),
        ] {
            let c: Config =
                toml::from_str(&format!("[google_mirror]\nraw_only = \"{text}\"\n")).unwrap();
            assert_eq!(c.google_mirror.raw_only, want, "{text}");
        }
        let c: Config = toml::from_str("[google_mirror]\nraw_only = 3\n").unwrap();
        assert_eq!(c.google_mirror.raw_only, RawOnly::None);
        // 書いたものは読み戻せる
        let mut c = Config::default();
        c.google_mirror.raw_only = RawOnly::EmbeddedJpeg;
        let back: Config = toml::from_str(&toml::to_string(&c).unwrap()).unwrap();
        assert_eq!(back.google_mirror.raw_only, RawOnly::EmbeddedJpeg);
    }

    /// 送りの動き（2026-09-27）も `[viewer]` に後から足した——無ければ手はスライド・ショーはフェード。
    /// 知らない値は**その欄の**既定へ倒す（2つの欄で既定が違うので、取り違えると入れ替わる）
    #[test]
    fn transitions_default_per_field_and_survive_unknown_values() {
        use ViewerTransition::{Fade, Off, Slide};
        let older = Config::from_toml_str("[viewer]\nauto_advance = false\n").unwrap();
        assert_eq!(
            (older.viewer.transition, older.viewer.slideshow_transition),
            (Slide, Fade)
        );
        for (hand, show) in [(Off, Off), (Fade, Slide), (Slide, Off)] {
            let mut set = Config::default();
            set.viewer.transition = hand;
            set.viewer.slideshow_transition = show;
            let text = set.to_toml_string().unwrap();
            let back = Config::from_toml_str(&text).unwrap();
            assert_eq!(
                (back.viewer.transition, back.viewer.slideshow_transition),
                (hand, show),
                "{text}"
            );
        }
        let mut none = Config::default();
        none.viewer.transition = Off;
        assert!(none
            .to_toml_string()
            .unwrap()
            .contains("transition = \"none\""));
        for (text, want) in [
            (
                "transition = \"sideways\"\nslideshow_transition = \"sideways\"",
                (Slide, Fade),
            ),
            ("transition = 1\nslideshow_transition = true", (Slide, Fade)),
            (
                "transition = \"FADE\"\nslideshow_transition = \"Slide\"",
                (Fade, Slide),
            ),
            (
                "transition = \"None\"\nslideshow_transition = \"none\"",
                (Off, Off),
            ),
        ] {
            let c = Config::from_toml_str(&format!("[viewer]\n{text}\nauto_advance = false\n"))
                .unwrap_or_else(|e| panic!("{text}: {e}"));
            assert_eq!(
                (c.viewer.transition, c.viewer.slideshow_transition),
                want,
                "{text}"
            );
            assert!(!c.viewer.auto_advance, "{text}");
        }
    }

    /// 配ったあとに足した節（0.2 ②）。**古い設定ファイルには `[viewer]` が無い**
    /// ので、既定で補われること＝自動送りがONで始まることを固定しておく。
    #[test]
    fn auto_advance_reads_as_on_even_without_a_viewer_section() {
        let config = Config::from_toml_str(
            "[import]
verify_after_copy = true
",
        )
        .unwrap();
        assert!(config.viewer.auto_advance);

        // 切ったら切ったまま往復する
        let mut off = Config::default();
        off.viewer.auto_advance = false;
        let back = Config::from_toml_str(&off.to_toml_string().unwrap()).unwrap();
        assert!(!back.viewer.auto_advance);
    }

    #[test]
    fn the_old_default_extensions_are_lifted_to_the_new_default() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");
        std::fs::write(
            &path,
            "[import]
extensions = [\"jpg\", \"jpeg\", \"png\"]
",
        )
        .unwrap();

        let config = Config::load(&path).unwrap();
        assert!(
            config.import.extensions.iter().any(|e| e == "cr3"),
            "RAWが対象に加わる"
        );
        assert!(
            config.import.extensions.iter().any(|e| e == "heic"),
            "HEIFが対象に加わる"
        );
    }

    /// RAW対応の版から上げた人にもHEIFが届くこと（第7部 段階G）。
    #[test]
    fn the_raw_era_default_is_lifted_to_heif_as_well() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");
        let legacy = "[import]
extensions = [\"jpg\", \"jpeg\", \"png\", \"webp\", \"cr2\", \"cr3\", \"nef\", \"nrw\", \"arw\", \"sr2\", \"raf\", \"orf\", \"rw2\", \"pef\", \"srw\", \"dng\", \"rwl\", \"3fr\", \"iiq\", \"erf\", \"mrw\", \"x3f\", \"dcr\", \"kdc\"]
";
        std::fs::write(&path, legacy).unwrap();

        let config = Config::load(&path).unwrap();
        assert!(
            config.import.extensions.iter().any(|e| e == "heic"),
            "HEIFが対象に加わる"
        );
        assert!(
            config.import.extensions.iter().any(|e| e == "cr3"),
            "RAWは残る"
        );
    }

    /// **一番新しく記録した既定**から上げた人に、新しい拡張子が届くこと。
    ///
    /// `LEGACY_DEFAULTS` の末尾を読むので、次に既定を増やしたときも
    /// 「1つ前から上がるか」を試し続ける。書き換えるのは `expected` だけでよい。
    ///
    /// **ゲート1（codex）が拾った穴**（2026-09-04）。`RAW_EXTENSIONS` に足しても、
    /// 設定に残っている旧一覧が走査を決めるので、上げた利用者には**何も起きない**。
    /// 0.2系を配ったあとに既定を増やしたのは今回が初めてで、そこを踏んだ。
    #[test]
    fn the_newest_recorded_default_is_lifted() {
        let legacy = LEGACY_DEFAULTS.last().expect("記録された旧既定がある");
        let listed = legacy
            .iter()
            .map(|e| format!("\"{e}\""))
            .collect::<Vec<_>>()
            .join(", ");
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");
        std::fs::write(&path, format!("[import]\nextensions = [{listed}]\n")).unwrap();

        let config = Config::load(&path).unwrap();
        let expected = ["ori", "arq"];
        for ext in expected {
            assert!(
                !legacy.contains(&ext),
                "{ext} は旧既定に無いはず（無いから引き上げが要る）"
            );
            assert!(
                config.import.extensions.iter().any(|e| e == ext),
                "1つ前の既定から上げたら {ext} が走査対象に入る"
            );
        }
        assert!(
            config.import.extensions.iter().any(|e| e == "mp4"),
            "元から入っていたものは残る"
        );
    }

    /// `LEGACY_DEFAULTS` が「これまで配った既定」として成り立っているか。
    ///
    /// 記録の**漏れ**は機械には見えない（コードは「1つ前に配った既定」を知らない）。
    /// 見えるのは**誤り**のほうなので、そちらだけを見る。
    #[test]
    fn every_recorded_default_is_a_smaller_version_of_the_current_one() {
        for (i, legacy) in LEGACY_DEFAULTS.iter().enumerate() {
            for ext in legacy.iter() {
                assert!(
                    DEFAULT_EXTENSIONS.contains(ext),
                    "旧既定[{i}] の {ext} が今の既定に無い。減らしたのなら、\
                     引き上げは「昔の設定を今の既定で上書きする」ので**外した拡張子が戻る**"
                );
            }
            assert!(
                legacy.len() < DEFAULT_EXTENSIONS.len(),
                "旧既定[{i}] が今の既定と同じ大きさ。今の既定を記録してはいけない\
                 （手で書いた設定と見分けが付かなくなる）"
            );
        }
        for (i, a) in LEGACY_DEFAULTS.iter().enumerate() {
            for b in &LEGACY_DEFAULTS[i + 1..] {
                assert_ne!(a, b, "旧既定[{i}] と同じものが2度記録されている");
            }
        }
    }

    /// **既定を増やしたら、増やす前の一覧を `LEGACY_DEFAULTS` へ記録すること。**
    ///
    /// これは**強制ではなく足止め**である。「1つ前に配った既定」はコードのどこにも
    /// 無いので、記録し忘れたことを機械が見抜くことはできない
    /// （ゲート2の指摘・2026-09-04）。できるのは、`DEFAULT_EXTENSIONS` を触った人を
    /// **必ずここで1度止めて、この文を読ませる**ことだけ。
    ///
    /// 止まったら**まず旧一覧を `LEGACY_DEFAULTS` に足し**、それから写しを直す。
    /// 順番を逆にすると、配ったあとの利用者に新しい拡張子が一生届かない
    /// ——2026-09-04にその穴を1つ塞いだ。
    #[test]
    fn changing_the_default_extensions_stops_here_first() {
        assert_eq!(
            DEFAULT_EXTENSIONS.join(" "),
            "jpg jpeg png webp cr2 cr3 crw nef nrw arw srf sr2 arq raf orf ori rw2 pef ptx srw dng raw rwl 3fr fff iiq erf mrw x3f dcr kdc mos heic heif hif bmp gif tif tiff svg avif mp4 m4v mov webm avi mts m2ts mkv 3gp wmv mpg mpeg",
            "既定が変わった。**変える前の一覧を LEGACY_DEFAULTS に足してから**この写しを直すこと"
        );
    }

    #[test]
    fn hand_edited_extensions_are_respected() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");
        std::fs::write(
            &path,
            "[import]
extensions = [\"jpg\"]
",
        )
        .unwrap();

        let config = Config::load(&path).unwrap();
        assert_eq!(config.import.extensions, vec!["jpg".to_string()]);
    }

    use super::*;

    #[test]
    fn the_default_settings_round_trip() {
        let config = Config::default();
        let toml = config.to_toml_string().unwrap();
        let parsed = Config::from_toml_str(&toml).unwrap();
        assert_eq!(config, parsed);
    }

    #[test]
    fn an_empty_toml_yields_the_defaults() {
        let parsed = Config::from_toml_str("").unwrap();
        assert_eq!(parsed, Config::default());
    }

    #[test]
    fn a_partial_toml_has_its_missing_fields_filled_with_defaults() {
        let toml = r#"
[performance]
thumbnail_size = 512
"#;
        let parsed = Config::from_toml_str(toml).unwrap();
        assert_eq!(parsed.performance.thumbnail_size, 512);
        // 指定していないフィールドはデフォルト
        assert_eq!(parsed.performance.worker_threads, 0);
        // 配ったあとに足した項目。古い設定ファイルでは既定（オン）になる
        assert!(parsed.performance.hardware_acceleration);
        assert!(parsed.import.verify_after_copy);
        assert_eq!(parsed.routing.folder_pattern, "{year}/{year}-{month}-{day}");
    }

    #[test]
    fn a_toml_naming_every_domain_reads() {
        let toml = r#"
[import]
last_source_dir = "E:/DCIM"
verify_after_copy = false
extensions = ["jpg", "arw"]

[routing]
destination = "D:/Pictures"
folder_pattern = "{year}/{month}"

[library]
roots = ["D:/Pictures", "D:/OldPhotos"]
exclude_patterns = ["backup"]

[performance]
thumbnail_size = 256
worker_threads = 4
"#;
        let parsed = Config::from_toml_str(toml).unwrap();
        assert_eq!(
            parsed.import.last_source_dir,
            Some(PathBuf::from("E:/DCIM"))
        );
        assert!(!parsed.import.verify_after_copy);
        assert_eq!(parsed.import.extensions, vec!["jpg", "arw"]);
        assert_eq!(
            parsed.routing.destination,
            Some(PathBuf::from("D:/Pictures"))
        );
        assert_eq!(parsed.routing.folder_pattern, "{year}/{month}");
        assert_eq!(parsed.library.roots.len(), 2);
        assert_eq!(parsed.library.exclude_patterns, vec!["backup"]);
        assert_eq!(parsed.performance.thumbnail_size, 256);
        assert_eq!(parsed.performance.worker_threads, 4);
    }

    /// 監視・USN側も同じ既定で弾くこと（走査側の試験は scanner.rs にある）。
    #[test]
    fn the_default_excludes_keep_photo_libraries_out_of_the_watcher_too() {
        let patterns = LibraryConfig::default().exclude_patterns;
        let excluded = |p: &str| crate::scanner::is_excluded_path(Path::new(p), &patterns);

        assert!(excluded(
            "/Users/me/Pictures/写真ライブラリ.photoslibrary/originals/0/x.heic"
        ));
        assert!(!excluded("/Users/me/Pictures/2020/a.jpg"));
    }

    /// 除外パターンは**書いてあるとおりに読む**。拡張子のような引き上げをすると、
    /// 利用者が消した除外を毎回復活させてしまう（除外を編集するUIは無く、
    /// TOMLの手編集が唯一の逃げ道なので、塞ぐと直す手段が無くなる）。
    #[test]
    fn exclude_patterns_are_read_exactly_as_written() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");

        // 新しい既定から `*.photoslibrary` を消した設定
        std::fs::write(
            &path,
            "[library]\nexclude_patterns = [\".*\", \"Thumbs.db\", \"$RECYCLE.BIN\"]\n",
        )
        .unwrap();
        let config = Config::load(&path).unwrap();
        assert_eq!(
            config.library.exclude_patterns,
            vec![".*", "Thumbs.db", "$RECYCLE.BIN"],
            "消したものが書き戻されない"
        );
    }

    #[test]
    fn loading_a_file_that_does_not_exist_returns_the_defaults() {
        let path = Path::new("Z:/definitely/does/not/exist/pictkura.toml");
        let config = Config::load(path).unwrap();
        assert_eq!(config, Config::default());
    }

    #[test]
    fn a_broken_toml_is_an_error() {
        let result = Config::from_toml_str("this is not toml [[[");
        assert!(matches!(result, Err(ConfigError::Parse(_))));
    }

    /// 配ったあとに足した節（0.2）。**古い設定ファイルには `[update]` が無い**ので、
    /// 既定で補われること＝確認がONで始まることを固定しておく。
    #[test]
    fn the_update_check_reads_as_on_even_without_an_update_section() {
        let config = Config::from_toml_str(
            "[import]
verify_after_copy = true
",
        )
        .unwrap();
        assert!(config.update.check_on_start);
        assert_eq!(config.update.last_check_ms, 0);

        // 切ったら切ったまま往復する
        let mut off = Config::default();
        off.update.check_on_start = false;
        let back = Config::from_toml_str(&off.to_toml_string().unwrap()).unwrap();
        assert!(!back.update.check_on_start);
    }

    /// 一覧に出る拡張子をサイドカーに書かれたら落とす（ゲート1のP3）。
    /// 残すと、隣の実写真を影として道連れにしてDBに幽霊行が残る。
    #[test]
    fn photo_extensions_are_dropped_from_the_sidecar_list() {
        let config = Config::from_toml_str(
            "[import]
extensions = [\"jpg\", \"cr3\"]
sidecar_extensions = [\"xmp\", \".JPG\", \"xmp\", \"\"]
",
        )
        .unwrap();
        assert_eq!(config.import.sidecar_extensions, vec!["xmp".to_string()]);
    }

    /// 配ったあとに足した項目（0.2）。**古い設定ファイルには無い**ので、
    /// 既定で補われること＝`.xmp` が運ばれる状態で始まることを固定しておく。
    #[test]
    fn a_missing_sidecar_setting_is_filled_from_the_default() {
        let config = Config::from_toml_str(
            "[import]
verify_after_copy = true
",
        )
        .unwrap();
        assert!(config.import.sidecar_extensions.iter().any(|e| e == "xmp"));

        // **空にできる**（一切運ばない）ことも往復で固定する
        let mut none = Config::default();
        none.import.sidecar_extensions.clear();
        let back = Config::from_toml_str(&none.to_toml_string().unwrap()).unwrap();
        assert!(back.import.sidecar_extensions.is_empty());
    }

    #[test]
    fn the_check_interval_is_24_hours_and_none_arrives_when_it_is_off() {
        let day = UpdateConfig::INTERVAL_MS;
        let mut u = UpdateConfig::default();
        // 一度も確認していないなら、いつでも行く
        assert!(u.due(0));
        assert!(u.due(day * 100));

        u.last_check_ms = day * 100;
        assert!(!u.due(day * 100 + 1), "直後には行かない");
        assert!(!u.due(day * 101 - 1), "24時間ちょうどの手前は行かない");
        assert!(u.due(day * 101), "24時間経ったら行く");

        // **時計が戻っていたら行く**。黙り続けるより1回多く聞く方が害が小さい
        assert!(u.due(day * 99));

        u.check_on_start = false;
        assert!(!u.due(day * 200), "切ってあれば何があっても行かない");
    }

    /// pictkura-dev #84: 保存は**前のファイルを書き換えずに、名前を付け替える**。
    /// 停電そのものは試験で起こせないので、付け替えたことを別名（ハードリンク）で見る:
    /// 直接書くと別名の側も新しい中身になり、付け替えなら前の中身のまま残る。
    #[test]
    fn save_replaces_the_file_instead_of_writing_into_it() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");
        let mut old = Config::default();
        old.library.roots = vec![PathBuf::from("D:/old")];
        old.save(&path).unwrap();
        let alias = dir.path().join("alias.toml");
        std::fs::hard_link(&path, &alias).unwrap();

        let mut new = Config::default();
        new.library.roots = vec![PathBuf::from("D:/new")];
        new.save(&path).unwrap();

        assert_eq!(
            Config::load(&path).unwrap().library.roots,
            vec![PathBuf::from("D:/new")]
        );
        assert_eq!(
            Config::load(&alias).unwrap().library.roots,
            vec![PathBuf::from("D:/old")],
            "前のファイルの中身が書き換わった＝付け替えていない"
        );
        let left: Vec<_> = std::fs::read_dir(dir.path())
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .filter(|n| n.ends_with(".pk-part"))
            .collect();
        assert!(left.is_empty(), "書きかけが残った: {left:?}");
    }

    /// 付け替えに失敗したら、前の設定に触らず、書きかけも残さない（行き先がフォルダで付け替えられない場合）。
    #[test]
    fn a_failed_save_leaves_no_part_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pictkura.toml");
        std::fs::create_dir(&path).unwrap();
        std::fs::write(path.join("keep"), "x").unwrap();

        assert!(Config::default().save(&path).is_err());
        assert!(path.join("keep").exists());
        let left: Vec<_> = std::fs::read_dir(dir.path())
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .filter(|n| n.ends_with(".pk-part"))
            .collect();
        assert!(left.is_empty(), "書きかけが残った: {left:?}");
    }
}
