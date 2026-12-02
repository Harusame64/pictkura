//! 爆速サムネイル生成。
//!
//! 爆速の原則:
//! - EXIF埋め込みサムネイルがあれば**再エンコードせずそのまま保存**（フルデコード回避）
//! - なければ `image` クレートでデコード＋縮小（バックグラウンドワーカーで実行）
//! - 可視領域のIDを優先処理するジョブキュー
//! - ついでにEXIF撮影日時と画像サイズ（幅・高さ）も抽出してDBへ書く

use std::collections::{HashMap, HashSet, VecDeque};
use std::io::BufReader;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex};

use chrono::TimeZone;
use exif::{In, Tag};

use crate::db::{Db, DbError, TakenAt, TakenSource};

#[derive(Debug, thiserror::Error)]
pub enum ThumbError {
    #[error("DB操作に失敗: {0}")]
    Db(#[from] DbError),
    #[error("I/O失敗: {0}")]
    Io(#[from] std::io::Error),
    #[error("画像処理に失敗: {0}")]
    Image(#[from] image::ImageError),
    #[error("レコードが見つからない: id={0}")]
    NotFound(i64),
    /// 解読器がパニックで知らせてきた（`dev/loadmap.md` 1.3）。
    /// **1枚の失敗として数える**——ワーカーは生かしたまま次へ進む
    #[error("読み取りの途中で落ちた（壊れたファイルの可能性）: id={0}")]
    Panicked(i64),
}

/// EXIFから抽出したメタデータ。
#[derive(Debug)]
pub struct ExifData {
    /// 撮影日時（Unixエポックミリ秒）。EXIFにタイムゾーンはないため、
    /// **ローカルタイムゾーンの壁時計時刻**として解釈する（表示側の `new Date()` と一致させる）
    pub taken_at_ms: Option<i64>,
    /// `taken_at_ms` に**秒未満**（`SubSecTimeOriginal`）が入っているか（dev #32。連写を間隔で切る）
    pub taken_subsec: bool,
    /// `taken_at_ms` が `DateTimeOriginal`（撮影した瞬間）から来たか。偽なら `DateTime`
    /// （書き換えた時刻のことがある）。置き場所をまたいで合わせるとき、こちらを先に見る
    pub taken_from_original: bool,
    /// 本体シリアル（EXIF `BodySerialNumber`。dev #32。同じ機種の2台を分ける）
    pub body_serial: Option<String>,
    /// 埋め込みサムネイルのJPEGバイナリ
    pub thumbnail: Option<Vec<u8>>,
    /// `thumbnail` が空のとき、**ファイルを最後まで見たうえでの空振り**か。
    ///
    /// これは素性ではなく `thumbnail` を探した結果の一部で、RAWでしか真にならない。
    /// [`process_one`] がこれを見て「この行に絵は無い」の印
    /// （[`THUMB_STATE_NO_PREVIEW`]）を書く。確かめずに印を書くと、
    /// 読めなかっただけの行やHEVCを起こせなかっただけの行まで永久に諦める
    /// （[`crate::raw::PreviewSearch`]）
    pub preview_exhausted: bool,
    /// EXIF Orientation（1〜8、1=回転なし）
    pub orientation: u8,
    /// カメラ名（メーカー＋機種）。検索とファセットのためDBへ正規化保存する
    pub camera: Option<String>,
    /// 原本（センサー）の寸法。**RAWでEXIFが申告しているときだけ**入る
    /// （読み方と当たる社は [`crate::raw::exif_declared_dimensions`] の表）。
    ///
    /// **向きは当てていない**。`orientation` と同じく、回すのは呼び出し側。
    /// RAW以外では常に `None`——編集で縮めた写真は申告が古いまま残ることがあり、
    /// 実物と食い違う
    pub original: Option<(u32, u32)>,
}

impl Default for ExifData {
    fn default() -> Self {
        Self {
            taken_at_ms: None,
            taken_subsec: false,
            taken_from_original: false,
            body_serial: None,
            thumbnail: None,
            preview_exhausted: false,
            orientation: 1,
            camera: None,
            original: None,
        }
    }
}

/// 詳細ビューアに出す撮影情報（第4部 段階D）。
///
/// **DBの列には持たない**。1000万件に数十バイトずつの列を足すとDBが数百MB膨らむ一方、
/// 表示するのは常に1枚だけなので、ビューアを開いた瞬間に実ファイルのEXIFヘッダを
/// 読む（数百µs）。常に最新で、スキーマも増えない。
#[derive(Debug, Default, Clone, serde::Serialize)]
pub struct ExifInfo {
    pub camera: Option<String>,
    pub lens: Option<String>,
    /// "f/2.8" 等、単位付きの表示用文字列
    pub aperture: Option<String>,
    /// "1/250 s"
    pub shutter: Option<String>,
    /// "ISO 100"
    pub iso: Option<String>,
    /// "24 mm"
    pub focal: Option<String>,
    /// 撮影地（緯度・経度）。地図リンク用
    pub gps: Option<(f64, f64)>,
}

/// 単位付き表示の種類（[`humanize`] 用）。
#[derive(Clone, Copy)]
enum Unit {
    /// 絞り: `f/5.0`
    Aperture,
    /// シャッター速度: `1/60 s`
    Shutter,
    /// 焦点距離: `24 mm`
    Focal,
}

/// EXIFの数値を人が読む形に整える。
///
/// パーサの整形（`display_value().with_unit()`）は機種によって形がぶれる:
///
/// - **分数のまま出る**: 文脈を跨いで拾ったフィールド（CR3の `CMT2` など）は
///   パーサが意味を知らないので `5/1` `24/1` のように出る
/// - **桁が溢れる**: 有理数を割った結果がそのまま並ぶ。iPhoneの焦点距離は
///   `5.960000038146973 mm` になる（実測）
///
/// 先頭の数を読めたときだけ整形し直し、読めなければそのまま通す。
fn humanize(shown: String, unit: Unit) -> String {
    // 単位が付いている場合は先頭の数だけを見る（"5.96 mm" → "5.96"）。
    // 絞りは "f/" が前に付く形で出るので、それも剥がしてから数として読む
    // （剥がさないと "f/1.7799999713897705" の桁溢れを直せない）
    let head = shown.split_whitespace().next().unwrap_or_default();
    let head = head.strip_prefix("f/").unwrap_or(head);
    let value = match head.split_once('/') {
        Some((n, d)) => {
            let n: f64 = n.trim().parse().ok().unwrap_or(f64::NAN);
            let d: f64 = d.trim().parse().ok().unwrap_or(f64::NAN);
            (d != 0.0).then_some(n / d)
        }
        None => head.parse::<f64>().ok(),
    }
    .filter(|v| v.is_finite());
    let Some(value) = value else {
        return shown; // 数として読めない（"f/5.0" 等の整形済み表記）
    };
    match unit {
        // カメラの表示と同じ形: 10 以上は整数（f/22・f/11）、それ未満は小数 1 桁（f/5.0・f/2.8）。
        // f/22 を「f/22.0」と出していた（win2）。f/5.0 は「f/5」にしない（カメラは f/5.0 と出す）
        Unit::Aperture if value >= 9.95 => format!("f/{}", value.round()),
        Unit::Aperture => format!("f/{value:.1}"),
        Unit::Focal => format!("{} mm", trim_decimals(value)),
        // シャッターは 1/60 のような表記のまま単位だけ足す
        // （`shown` ではなく `head` を使う。既に " s" が付いていると二重になる）
        Unit::Shutter if value < 1.0 => format!("{head} s"),
        // 1秒以上は小数で出る（"1.3 s"）。桁を落とすと 1.3秒が「1 s」になる
        Unit::Shutter => format!("{} s", trim_decimals(value)),
    }
}

/// 小数第2位まで出し、意味のない末尾の0を落とす（`24` / `5.96`）。
fn trim_decimals(value: f64) -> String {
    let s = format!("{value:.2}");
    s.trim_end_matches('0').trim_end_matches('.').to_string()
}

/// タグを**文脈を跨いで**引く。
///
/// CR3の `CMT2` は「Exif IFDの中身」だけを箱に入れているため、TIFFとして読むと
/// パーサからは *IFD0にExifのタグ番号が並んでいる* ように見える。
/// EXIFのタグは (文脈, 番号) の組なので、文脈が違うと同じ番号でも別タグ扱いになる。
/// 通常のファイルでは1つ目の検索で当たるので、余計なコストにならない。
fn field_any_context(exif: &exif::Exif, tag: Tag) -> Option<&exif::Field> {
    exif.get_field(tag, In::PRIMARY).or_else(|| {
        exif.get_field(Tag(exif::Context::Tiff, tag.number()), In::PRIMARY)
            .or_else(|| exif.get_field(Tag(exif::Context::Exif, tag.number()), In::PRIMARY))
    })
}

/// EXIFのASCIIフィールドを文字列として取り出す（末尾のNUL・空白は落とす）。
fn ascii_field(exif: &exif::Exif, tag: Tag) -> Option<String> {
    let field = field_any_context(exif, tag)?;
    let exif::Value::Ascii(values) = &field.value else {
        return None;
    };
    let raw = values.first()?;
    let s = String::from_utf8_lossy(raw);
    let s = s.trim_matches(|c: char| c == '\0' || c.is_whitespace());
    if s.is_empty() {
        None
    } else {
        Some(s.to_string())
    }
}

/// メーカー名と機種名からカメラの表示名を組み立てる。
/// 機種名が既にメーカー名で始まる場合（"NIKON CORPORATION" + "NIKON D850"）は
/// 重ねずに機種名だけを使う。
fn camera_name(make: Option<String>, model: Option<String>) -> Option<String> {
    match (make, model) {
        (Some(make), Some(model)) => {
            // メーカー名の先頭語（NIKON CORPORATION → NIKON）で判定する
            let head = make.split_whitespace().next().unwrap_or(&make);
            if model.to_lowercase().starts_with(&head.to_lowercase()) {
                Some(model)
            } else {
                Some(format!("{make} {model}"))
            }
        }
        (None, Some(model)) => Some(model),
        (Some(make), None) => Some(make),
        (None, None) => None,
    }
}

/// GPS座標（度分秒のRational3つ＋方位）を10進度へ変換する。
fn gps_coord(exif: &exif::Exif, coord: Tag, reference: Tag) -> Option<f64> {
    let field = exif.get_field(coord, In::PRIMARY)?;
    let exif::Value::Rational(parts) = &field.value else {
        return None;
    };
    let dms: Vec<f64> = parts.iter().take(3).map(|r| r.to_f64()).collect();
    if dms.is_empty() {
        return None;
    }
    let degrees = dms.first().copied().unwrap_or(0.0)
        + dms.get(1).copied().unwrap_or(0.0) / 60.0
        + dms.get(2).copied().unwrap_or(0.0) / 3600.0;
    // 南緯・西経は負の値にする
    let negative = ascii_field(exif, reference)
        .map(|r| matches!(r.to_ascii_uppercase().as_str(), "S" | "W"))
        .unwrap_or(false);
    Some(if negative { -degrees } else { degrees })
}

/// 詳細ビューア用に、1ファイルの撮影情報を読む。
/// EXIFが無い・壊れている場合は空の情報を返す（エラーにしない）。
pub fn read_exif_info(path: &Path) -> ExifInfo {
    if let Ok(file) = std::fs::File::open(path) {
        let mut reader = BufReader::new(file);
        if let Ok(exif) = parse_exif_container(&mut reader) {
            return exif_info_from(&exif);
        }
    }

    // CR3のようにTIFFではないRAWは、箱に分かれて入っているメタデータを
    // それぞれ読んで合成する（機種はCMT1、撮影パラメータはCMT2…）
    let mut info = ExifInfo::default();
    for block in crate::raw::bmff_metadata_blocks(path).unwrap_or_default() {
        let Ok(exif) = read_exif_raw(block) else {
            continue;
        };
        let part = exif_info_from(&exif);
        info.camera = info.camera.or(part.camera);
        info.lens = info.lens.or(part.lens);
        info.aperture = info.aperture.or(part.aperture);
        info.shutter = info.shutter.or(part.shutter);
        info.iso = info.iso.or(part.iso);
        info.focal = info.focal.or(part.focal);
        info.gps = info.gps.or(part.gps);
    }
    info
}

/// パース済みEXIFから表示用の撮影情報を組み立てる。
fn exif_info_from(exif: &exif::Exif) -> ExifInfo {
    // display_value().with_unit() は "f/2.8" "1/250 s" "24 mm" のように
    // 単位付きで整形してくれるので、表示用はそのまま使う
    let shown = |tag: Tag| {
        field_any_context(exif, tag).map(|f| f.display_value().with_unit(exif).to_string())
    };
    ExifInfo {
        camera: camera_name(ascii_field(exif, Tag::Make), ascii_field(exif, Tag::Model)),
        lens: ascii_field(exif, Tag::LensModel),
        aperture: shown(Tag::FNumber).map(|v| humanize(v, Unit::Aperture)),
        shutter: shown(Tag::ExposureTime).map(|v| humanize(v, Unit::Shutter)),
        iso: shown(Tag::PhotographicSensitivity),
        focal: shown(Tag::FocalLength).map(|v| humanize(v, Unit::Focal)),
        gps: gps_coord(exif, Tag::GPSLatitude, Tag::GPSLatitudeRef).zip(gps_coord(
            exif,
            Tag::GPSLongitude,
            Tag::GPSLongitudeRef,
        )),
    }
}

/// EXIFの暦日時（タイムゾーンなし）をローカル時刻としてUnixエポックミリ秒へ変換する。
/// DST切替で曖昧な時刻は早い方を採用し、存在しない時刻はNoneを返す。
fn exif_dt_to_local_ms(dt: &exif::DateTime) -> Option<i64> {
    use chrono::offset::LocalResult;
    match chrono::Local.with_ymd_and_hms(
        dt.year as i32,
        dt.month as u32,
        dt.day as u32,
        dt.hour as u32,
        dt.minute as u32,
        dt.second as u32,
    ) {
        LocalResult::Single(d) => Some(d.timestamp_millis()),
        LocalResult::Ambiguous(d, _) => Some(d.timestamp_millis()),
        LocalResult::None => None,
    }
}

/// ファイルからEXIF情報（撮影日時・埋め込みプレビュー）を読む。
/// EXIFがない・壊れている場合は空の結果を返す（エラーにしない）。
///
/// RAWは形式ごとに置き場所が違うので、取れるまで手を替える（第6部 段階F）:
///
/// 1. **コンテナのEXIF**（CR2・NEF・ARW・DNG・PEF・SRW など、素直なTIFF系）
/// 2. **版番号を直したTIFF**（ORF・RW2）。[`crate::raw::patched_tiff_metadata`]
/// 3. **箱の中のTIFF**（CR3）。[`crate::raw::bmff_metadata_blocks`]
/// 4. **埋め込みプレビューJPEGのEXIF**（RAF など）。カメラが書いたJPEGなので
///    撮影日時・カメラ名・向きは実体と同じものが入っている
pub fn read_exif(path: &Path) -> ExifData {
    read_exif_inner(path, Want::Image(crate::raw::USABLE_LONG_EDGE))
}

/// 撮影日時・向き・カメラ名だけを読む（**絵は残さない**）。
///
/// RAWのプレビュー抽出は、形式によってはファイル全体を読む（実測100〜350ms）。
/// 取り込みの日付決めのように絵が要らない場面では、そこを省く。
///
/// ただし**撮影日時がプレビューJPEGにしか無い形式がある**（Fujifilm RAF・
/// Sigma X3F・Kodak KDC）。そこまで省くと、取り込みがその1枚だけ
/// ファイル名かmtimeの日付で**別の日のフォルダへ入れてしまう**ので、
/// 日付が取れなかったときだけプレビューを見る（ゲート1のP2）。**先頭16MBでは
/// 止まらない**——[`crate::raw::USABLE_LONG_EDGE`] を要求するので、必要なら
/// 最大128MBまで読む。Sigmaの sd Quattro は44MBの位置のプレビューにしか
/// 撮影日時を持たないので、そこで止めると日付を落とす。
pub fn read_exif_meta(path: &Path) -> ExifData {
    read_exif_inner(path, Want::Meta)
}

/// 寸法の申告だけが要る場面（段階F-4の後追い）。
///
/// [`read_exif_meta`] との違いは**絵を1枚も探さないこと**。あちらは撮影日時が
/// 取れなかったとき、絵にしか日付を書かない社（Sigma X3F・Hasselblad FFF・
/// Leaf MOS）のために埋め込みプレビューを探しに降り、**最大128MBを読む**
/// （[`crate::raw::embedded_preview_at_least`] の3段目）。後追いに日付は要らない
/// ——書き換えるのは寸法の4列だけなので、その3段目へ降りる理由が無い。
///
/// **それでも「ヘッダだけ」とは限らない。** 入口の [`read_exif_container`] は
/// TIFF系を先頭256KB・1MBの順で読み、それで足りなければ**ファイル全体を読む**（dev #73。
/// 足りないのは EXIF の表をファイルの後ろに置く IIQ・TIFF・一部の DNG・PEF）。
/// 安いのはCR3（箱を辿るだけ）と、TIFFに見えないORF・RW2・RAF・X3F。
/// 以下の実測は **#73 の前、TIFF系を必ず全体で読んでいた頃**の値（cr2・nef・arw・
/// 3fr もまるごと読んでいた）。1件あたり（OSのキャッシュが温まった状態・6回まわして
/// 最小〜最大）は **0.4〜13.1ms**。**CR3とORF・RW2以外は大きさに比例する**:
/// Hasselblad 3FR（51MB）は11.6〜13.1ms、Apple DNG（27MB）は6.2〜9.1ms、
/// Canon CR2（10MB）は2.2〜2.4ms。**CR3は27MBでも1.0〜1.1ms**（箱を辿るだけ）、
/// Olympus ORF（7MB）は0.4ms（TIFFに見えないので先頭だけ）。
///
/// **この数字は下限**。同じファイルを6回続けて読んだ値なので、2回目以降は
/// OSのキャッシュに乗っている（51MBを13.1msは3.9GB/s＝ディスクではなくメモリの
/// 速さ）。掃き寄せは**一生に一度しか触らない**ので、実際には常に冷えた状態で
/// 走り、値段はほぼ**ファイル全体の読み出し時間**になる。読むバイト数は
/// **ライブラリのRAWの総容量**そのものなので、自分のディスクの速さで割れば出る
/// （2万枚・平均25MBなら500GB）。
///
/// それでも作りを変えないのは、**1件あたりの値段が同種で前例がある**ため
/// ——カメラ補完（[`read_exif_info`] を使う第2段）が同じ入口を通る。
/// ただし**対象の行数は違う**（あちらは `camera_id IS NULL` で、既に回った
/// ライブラリでは空）ので、「重い仕事が増えていない」とまでは言えない。
///
/// **読めなかったときは `None`。** 権限・共有ロック・途中で切れた読み出しを
/// 「EXIFが空」に畳むと、呼び出し側が「開けたが申告を持たない社」（Kodak KDC 等）と
/// 見分けられない。前者は読める日が来るが、後者は何度読んでも同じなので、
/// 印を付けてよいのは後者だけ（ゲート1のP2）。
pub fn read_exif_declaration(path: &Path) -> Option<ExifData> {
    let (data, readable) = read_exif_checked(path, Want::Declaration);
    readable.then_some(data)
}

/// 取り込み元の一覧で、長辺 `max_edge` の絵に縮めて出す場面用。RAWのプレビューは
/// **それを満たせば十分**で、原寸を探してファイル全体を読む必要はない
/// （[`Want::SourceImage`]）。
pub fn read_exif_for_preview(path: &Path, max_edge: u32) -> ExifData {
    read_exif_inner(path, Want::SourceImage(max_edge))
}

/// [`read_exif_for_thumbnail`] に「**ファイルを読めたか**」を添えて返す。
///
/// 偽のときは寸法に「確かめた」印（`preview_*`）を付けてはいけない
/// ——[`process_one`] を見よ。
fn read_exif_for_preview_checked(path: &Path, max_edge: u32) -> (ExifData, bool) {
    read_exif_checked(path, Want::Image(max_edge))
}

/// ライブラリのサムネイル生成（[`process_one`]）と同じ読み。
/// [`read_exif_for_preview`]（取り込み元の一覧）と違い、RAWの先頭16MBを一度に
/// 読んで一番大きい絵を探す——掴んだ絵の寸法がビューアの最初の枠になるため
/// （理由は [`Want::SourceImage`] に）。`bench` が作業者の読みを再現するのに使う。
pub fn read_exif_for_thumbnail(path: &Path, max_edge: u32) -> ExifData {
    read_exif_for_preview_checked(path, max_edge).0
}

/// [`process_one`] がDBへ書く寸法を決める。**「確かめた」印を付けるかどうか**も
/// ここ——印は `preview` が非NULLであること自体で、付けた行は後追い
/// （[`crate::Db::dimensions_to_backfill`]）から永久に外れる。
///
/// - **RAWは原本と同じ寸法でも書く。** NULLは「まだ確かめていない」印で、
///   段階F-4より前に取り込んだ行を後追いで拾うのに使う。RAW以外は配るのが
///   原本そのものなので、確かめてもNULLのまま
/// - **読み切れなかったファイルには印を付けない**（ゲート2のP2）。原寸の申告が
///   コンテナのExif IFDにしか無い社（Canon CR2・Sony ARW・Apple DNG・
///   Phase One IIQ）は、コンテナ読みが途中で落ちると `original` が空のまま——
///   絵のほうは先頭16MBから見つかるので、印を付けると**プレビューの寸法を
///   原寸と名乗った行が確定してしまう**。付けなければ後追いが読める日に直す
/// - Orientation 5〜8 は90度系の回転 → 表示上の幅・高さは入れ替わる
fn recorded_dimensions(
    is_raw: bool,
    readable: bool,
    original: (u32, u32),
    preview: (u32, u32),
    orientation: u8,
) -> crate::db::Dimensions {
    let rotated = (5..=8).contains(&orientation);
    let upright = |(w, h): (u32, u32)| if rotated { (h, w) } else { (w, h) };
    let (disp_w, disp_h) = upright(original);
    crate::db::Dimensions {
        width: i64::from(disp_w),
        height: i64::from(disp_h),
        preview: (is_raw && readable)
            .then(|| upright(preview))
            .map(|(w, h)| (i64::from(w), i64::from(h))),
    }
}

/// プレビューを作れなかったファイルにも、**読めた素性だけは**記録する。
///
/// **読めたときだけ書く。** 読めていないなら何もしない——外付けが未接続・
/// 共有ロック・権限で `ExifData` が空のまま呼ぶと、`camera` が `None` →
/// `CAMERA_NONE`（＝「確認済みだがカメラ情報なし」）が焼き付き、起動時の
/// カメラ後追い（[`Db::cameras_to_backfill`] は `camera_id IS NULL` を見る）から
/// **永久に外れる**。ドライブを挿し忘れた1回の起動で、
/// そのライブラリのカメラ絞り込みが死ぬ。
///
/// 読めたなら、**書ける列だけを書く**。原寸の申告
/// （[`ExifData::original`]）が無ければ寸法には0しか書けず、
/// [`Db::update_metadata`] は列を**無条件に上書きする**ので、
/// OSから借りて入れた寸法を潰してしまう（[`Db::update_shell_metadata`] が
/// わざわざ「0で既存の値を消さない」形にしているのと逆になる）。
/// そこは寸法に触らない [`Db::update_metadata_keeping_dimensions`] へ回す。
///
/// **申告が無いことを理由に撮影日時とカメラまで捨てない。** 旧Panasonicの
/// `.RAW`（DMC-LX1 / DMC-FZ8）は絵も `PixelXDimension` も持たないが、
/// カメラ名と撮影日時は読める。以前ここで丸ごと抜けていたので、
/// 2枚とも取り込んだ日の束に並び、カメラの絞り込みからも消えていた。
///
/// **`readable` だけではEXIFが解けた証拠にならない。** 申告が読めた道
/// （[`Db::update_metadata`]）はそれ自体が証拠だが、申告が無い道には無い
/// ——ここはRAW以外も通り（申告を信じるのはRAWだけ）、途中まで同期された
/// HEIFのように**中身が読めなくても `readable` が真**のまま来る個体がある
/// （`InvalidFormat` は読み出しの失敗ではない）。だから
/// [`Db::update_metadata_keeping_dimensions`] は、カメラ名が取れなかったときは
/// `camera_id` を**未確認のまま残す**。
fn record_metadata_without_preview(
    db: &mut Db,
    id: i64,
    record: &crate::MediaRecord,
    src: &Path,
    exif: &ExifData,
    readable: bool,
) -> Result<bool, ThumbError> {
    // 読めていないなら**何も知らない**。知らないことを書きに行かない
    if !readable {
        return Ok(true);
    }
    // 順番は EXIF → OSのプロパティ → **前に読めた値** → 名前 → mtime。
    //
    // **ここは同じ行に何度も来る。** 絵を作れないファイルは `width` が埋まらないので
    // [`Db::ids_missing_metadata`] が起動のたびに投げ直す。1周目に正しい撮影日が
    // 入り、2周目にたまたま何も取れない（EXIFが空・同期の途中でShellが黙る）
    // ことがある。そこで既にある値を見ずに先へ落ちると:
    //
    // - `mtime` まで落ちれば、**正しい日付が取り込んだ日になる**
    // - 名前に日付らしき文字列があれば、**そちらが正しい日付を上書きする**。
    //   [`crate::namedate::guess_taken_at`] は最後の手段の推測であって、
    //   EXIFやOSのプロパティより強いことは無い
    //
    // どちらも「読めなかった今回」が「読めていた前回」を消す形で、
    // [`Db::update_shell_metadata`] がわざわざ避けているのと逆になる
    // （PRコメント側のCodexのP2、2件）。
    //
    // **ただし `mtime` と同じ値は「まだ何も分かっていない」印**なので、
    // そこは名前に譲る——[`Db::rows_with_fallback_taken_at`] が
    // `taken_at_ms = mtime_ms` の行を投げ直しているのは、名前で直させるためである。
    //
    // 「前に読めた値」と「mtime」は出どころで見分ける（F2、[`TakenSource`]）
    let taken = TakenAt::tag(exif.taken_at_ms, TakenSource::Exif)
        .or_else(|| {
            TakenAt::tag(
                crate::shell::metadata(src).and_then(|m| m.taken_at_ms),
                TakenSource::Os,
            )
        })
        .or_else(|| known_taken(record))
        .or_else(|| TakenAt::tag(crate::namedate::guess_taken_at(src), TakenSource::Name))
        .or_else(|| Some(mtime_taken(record)));
    // 申告が無いなら**寸法だけ**を諦める。読めている日付とカメラはここで書く
    // 連写の材料（dev #32）。撮影日時と同じ1回で書く（[`shot_of`]）
    let shot = shot_of(exif);
    // 行がまだ同じ版のときだけ書く（F1、[`Db::guarded`]）。変わっていたら偽を返し、呼ぶ側は積み直す
    let Some(original) = exif.original else {
        let wrote = db.guarded(id, record.version(), |db| {
            db.update_metadata_keeping_dimensions(id, taken, exif.camera.as_deref(), shot)?;
            Ok::<_, ThumbError>(())
        })?;
        return Ok(wrote.is_some());
    };
    let dims = recorded_dimensions(
        // 申告が入るのはRAWだけなので、ここまで来たならRAW
        true,
        // **掴んでいないプレビューの寸法は書かない。** `preview_*` は
        // 「掴んだプレビューの寸法」で、0x0 を入れれば嘘になる。
        // （後追い [`Db::dimensions_to_backfill`] は `thumb_path IS NOT NULL` を
        //  要求するので、絵の無いこの行はそもそも対象外。以前ここに
        //  「後追いから外れないため」と書いていたのは誤り）
        false,
        original,
        original,
        exif.orientation,
    );
    let wrote = db.guarded(id, record.version(), |db| {
        db.update_metadata_shot(id, dims, taken, exif.camera.as_deref(), shot)?;
        Ok::<_, ThumbError>(())
    })?;
    Ok(wrote.is_some())
}

/// 行が持っている、**本当に分かっている**撮影日時（[`crate::MediaRecord::taken_at_is_real`]）。
/// 今回何も読めなかったときに、前に読めた値を残すために使う
fn known_taken(record: &crate::MediaRecord) -> Option<TakenAt> {
    if !record.taken_at_is_real() {
        return None;
    }
    TakenAt::tag(record.taken_at_ms, record.taken_source?)
}

/// 何も分からなかったときの最後の値。**前に更新日時で埋めた値があれば、それを保つ**——今の更新日時を
/// 拾い直すと、pictkura が回した（更新日時を新しくした）写真が今日の束へ跳ぶ（F2、ゲート2 P1-1）。
/// 走査が中身の変化を見つけた行は日時が空にされている（`CHANGED_ROW_RESET`）ので、今の更新日時を拾う
fn mtime_taken(record: &crate::MediaRecord) -> TakenAt {
    let ms = match (record.taken_source, record.taken_at_ms) {
        (Some(TakenSource::Mtime), Some(ms)) => ms,
        _ => record.mtime_ms,
    };
    TakenAt {
        ms,
        source: TakenSource::Mtime,
    }
}

/// 撮影日時に添える連写の材料（dev #32）。**秒未満を言えるのは、撮影日時が EXIF から来たとき
/// だけ**（呼ぶ側の日時の選び方は「EXIF → OS → 名前 → mtime」で、EXIF に日時があれば
/// それが選ばれる）。EXIF に日時が無ければ未確認——OS・名前・mtime は秒までだが、
/// 読めなかっただけかもしれないので、後追いに EXIF を読み直させる
fn shot_of(exif: &ExifData) -> crate::db::Shot<'_> {
    crate::db::Shot {
        subsec: exif.taken_at_ms.map(|_| exif.taken_subsec),
        body_serial: exif.body_serial.as_deref(),
    }
}

/// EXIFを何のために読むか。**絵を探すかどうか**がここで決まる。
#[derive(Clone, Copy)]
enum Want {
    /// 撮影日時・カメラ名・向き。絵にしか日付が無い形式のためだけに、
    /// 日付が取れなかったときは絵も探す
    Meta,
    /// 寸法の申告だけ。**絵は探さない**（段階F-4の後追い）。
    /// 向きは正方形のプレビューを起こすときにだけ使う
    Declaration,
    /// 表示に使う絵。長辺がこれ以上あるものを探す
    Image(u32),
    /// 取り込み元（USB・SD）の一覧に出す絵。[`Want::Image`] との違いは、RAWの
    /// 先頭を広げながら探し、足りる絵が見つかった時点で止めること（dev #73、
    /// [`crate::raw::search_source_preview`]）。ライブラリのサムネイルは
    /// [`Want::Image`] のまま——あちらが掴んだ絵の寸法はビューアの最初の枠になる
    /// （[`preview_dimensions`]）ので、小さい絵で止めると枠が変わる
    SourceImage(u32),
    /// 撮影日時・カメラ名・向き。**絵は1枚も探さない**。
    ///
    /// [`Want::Meta`] との違いはそこだけ。あちらは日付が取れなかったときに
    /// 絵を探しに降りて最大128MBを読むが、[`THUMB_STATE_NO_PREVIEW`] の印が
    /// 付いた行は**探しても無いと分かっている**ので、その値段を払わない。
    /// 素性の直し（OSのプロパティ・名前の日付）は続けたいので、
    /// [`Want::Declaration`] ではなくこちらを使う
    MetaOnly,
}

/// `want` は「絵を探すか、探すなら長辺どれだけ要るか」。
fn read_exif_inner(path: &Path, want: Want) -> ExifData {
    read_exif_checked(path, want).0
}

/// [`read_exif_inner`] に「**ファイルを読めたか**」を添えて返す。
///
/// 添える相手は後追いだけ（[`read_exif_declaration`]）。読めなかったのに
/// 空の [`ExifData`] を返すと、呼び出し側が「開けたが申告が無い社」と
/// 見分けられず、**一時的に読めないだけの行に「確かめた」印**を付けてしまう。
///
/// 真になるのは**読み出しが1つも失敗しなかった**とき。「読み通した」ではない
/// ——CR3・RAF・X3F・ORF・RW2 では、コンテナ読みは先頭4096バイトを見て
/// 「知らない形式」と言うだけで、実際に中身を担保しているのは後段の読み
/// （ORF・RW2 は `patched_tiff_metadata` の 256KB、CR3 は
/// `bmff_metadata_blocks` の箱の渡り歩き）のほう。
///
/// 開き直しが挟まる経路は**後の読みが失敗したら偽へ落とす**（開けた瞬間から
/// 共有ロックが掛かるまでの隙間で嘘を付かないため）。
fn read_exif_checked(path: &Path, want: Want) -> (ExifData, bool) {
    // RAWは絵を求めない読みでは切手を最後に落とす（[`read_exif_from`]）。
    // 落とす切手のためにファイル全体を読まない（dev #73）
    let keeps_thumbnail =
        matches!(want, Want::Image(_) | Want::SourceImage(_)) || !crate::raw::is_raw_path(path);
    let heads: &[u64] = if matches!(want, Want::Image(_) | Want::SourceImage(_)) {
        &EXIF_TIFF_HEADS_FOR_PICTURES
    } else {
        &EXIF_TIFF_HEADS_FOR_FACTS
    };
    read_exif_from(
        path,
        read_exif_container(path, keeps_thumbnail, heads),
        want,
    )
}

/// [`read_exif_checked`] の本体。**コンテナ読みの結果を外から渡せる形**にして
/// ある——読み出しが途中で落ちる筋（[`Container::ReadFailed`]）は移植性のある
/// 形では起こせないので、テストはここへ直に渡して見張る（ゲート2のP2）。
fn read_exif_from(path: &Path, container: Container, want: Want) -> (ExifData, bool) {
    let (container, mut readable) = match container {
        Container::Found(data) => (Some(data), true),
        Container::FoundButReadFailed(data) => (Some(data), false),
        Container::Empty => (None, true),
        // **開けないと分かった時点で降りる。** この先は開き直しが2回
        // （`patched_tiff_metadata` と `bmff_metadata_blocks`）あり、
        // どちらも同じ理由で落ちる。外付けが繋がっていないライブラリで
        // 1件あたり2回の無駄な `File::open` を積まない
        Container::Unopenable => return (ExifData::default(), false),
        // **開けたのに途中で落ちたときは先へ進む。** TIFF系RAWのコンテナ読みは
        // 先頭（256KB・1MB）で足りなければファイル全体を読む（dev #73）ので、巨大なRAWや
        // 外付けの一瞬の切断でここへ来る。
        // 降りると絵を探す経路まで諦めることになり、作れたはずのサムネイルを
        // 落とす（ゲート2のP3）——一覧のサムネイルが要求する長辺
        // （[`process_one`] は `thumb_size`、既定512）なら、探索は**小さくても
        // 絵を1枚掴めたところで**先頭16MBで止まる。
        // [`crate::raw::USABLE_LONG_EDGE`]（1600）以上を要求する経路——ビューア
        // （[`raw_display_jpeg`]）と、`performance.thumbnail_size` を1600以上に
        // した設定——では最大128MBまで読む（ゲート2のP3）。**1枚も掴めない
        // ときは要求の大小に関わらず最後まで読む**（`dev` の Issue #6）
        // ——先頭16MBにJPEGを1枚も置かない機種があるため。
        //
        // 取り下げた「読めた」は2か所へ効く: 後追い（[`read_exif_declaration`]）は
        // 印を付けず、[`process_one`] は寸法の「確かめた」印を書かない
        Container::ReadFailed => (None, false),
    };

    // HEIFは**コンテナ自身が向きを持つ**（`irot`）。OSのデコーダはそれを適用して
    // 返すので、EXIF Orientationをそのまま流すと絵に二重に掛かって横倒しになる。
    // 撮影日時・カメラ名はEXIFのものをそのまま使う（第7部 段階G）
    if crate::heif::is_bmff_image_path(path) {
        let data = ExifData {
            orientation: 1,
            // 埋め込みJPEGサムネイルは（あっても）回転前の絵なので使わない。
            // 一覧用の小さい絵は heif::decode_thumbnail から作る
            thumbnail: None,
            // 寸法はコンテナの `ispe` から取る（[`preview_dimensions`]）。
            // HEIFの原本は配信する絵そのものなので、申告を持ち込む意味が無い
            original: None,
            ..container.unwrap_or_default()
        };
        return (data, readable);
    }

    let had_container = container.is_some();
    let mut result = container.unwrap_or_default();
    if !crate::raw::is_raw_path(path) {
        // **申告はRAWでしか信じない。** JPEGは編集で縮めても
        // `PixelXDimension` が古いまま残ることがあり、実物と食い違う
        // （そもそも実ファイルのヘッダから正確な寸法が読める）
        result.original = None;
        return (result, readable);
    }

    // ORF・RW2はTIFFの版番号が独自で、パーサに素通しされる。版番号だけ直せば
    // 読める——直さないと**撮影日時もカメラ名も向きも丸ごと落ちる**
    //
    // **ここも2度目の `File::open`**。コンテナ読みが通った直後に共有ロックが
    // 掛かると読み直しだけが落ちるので、そのときは「読めた」を取り下げる
    // ——取り下げないとORF・RW2が申告なしの印を付けられて二度と直らない
    // （ゲート1の4周目のP2）
    //
    // TIFF の頭を持たない形式（CR3・RAF・X3F）は、先頭の数バイトを見た所で
    // `NotApplicable` が返る（続きの 256KB は読まない）
    if !had_container {
        match crate::raw::patched_tiff_metadata(path) {
            crate::raw::PatchedTiff::Patched(buf) => {
                if let Some(exif) = read_raw_partial(buf) {
                    result = exif_data_from(&exif);
                    // **`PixelXDimension` が無い個体は、まだ諦めない。**
                    // 旧Panasonicの `.RAW`（DMC-LX1 / DMC-FZ8）は絵も申告も
                    // 持たないが、センサーの縁は自分のタグで書いている
                    // （[`crate::raw::panasonic_declared_dimensions`]）。
                    // 読み直しは無い——このEXIFに入っている
                    if result.original.is_none() && crate::raw::is_panasonic_raw_path(path) {
                        result.original = crate::raw::panasonic_declared_dimensions(&exif);
                    }
                }
            }
            crate::raw::PatchedTiff::NotApplicable => {}
            crate::raw::PatchedTiff::Unreadable => readable = false,
        }
    }

    // CR3等のISO-BMFFは、TIFF形式のメタデータを箱に入れて持っている。
    // 複数の箱に分かれている（機種はCMT1、撮影日時はCMT2）ので、
    // 取れた項目だけを拾って埋めていく
    //
    // **原寸の申告も `CMT1` にある**（[`crate::raw::cr3_declared_dimensions`]）ので、
    // 撮影日時が既に取れていてもCR3なら見に行く。TIFF系RAWを巻き込むと、
    // 申告を持たない社のために毎回開き直して読むことになるので、拡張子で切る。
    //
    // **後追い（[`Want::Declaration`]）は日付のために辿らない**（PRコメント側の
    // CodexのP2）。要るのは寸法の申告と向きだけなのに「撮影日時が空だから」で
    // 入ると、**箱を持たない社でも1件ごとに開き直して読む**ことになる。当たるのは
    // コンテナに日付を持たない社——Fujifilm RAF・Sigma X3F・Kodak KDC・
    // Hasselblad FFF・Leaf MOS。いずれも箱は無いので、読んでも空が返るだけ
    let wants_date = !matches!(want, Want::Declaration);
    if (wants_date && result.taken_at_ms.is_none())
        || (result.original.is_none() && crate::raw::is_bmff_raw_path(path))
    {
        // **箱を辿れたかどうかで読めたかを言い直す。** CR3はコンテナ読みも
        // 版番号の直しも素通りするので、ここが**3度目の `File::open`**
        // （コンテナ読み → `patched_tiff_metadata` の先頭8バイト → ここ）。前の2回が通った
        // 後に共有ロックが掛かると箱は空で返り、そのまま進むと
        // **読めていないのに印を付ける**
        let blocks = crate::raw::bmff_metadata_blocks(path);
        readable = readable && blocks.is_some();
        for block in blocks.unwrap_or_default() {
            let Ok(exif) = read_exif_raw(block) else {
                continue;
            };
            let from_block = exif_data_from(&exif);
            merge_capture(&mut result, &from_block);
            result.camera = result.camera.or(from_block.camera);
            if result.orientation == 1 {
                result.orientation = from_block.orientation;
            }
            // CR3のIFD0は絵を持たないので、`ImageWidth` が原本の寸法になる
            // （TIFF系RAWでこれをやるとサムネイルの寸法を掴む）
            result.original = result
                .original
                .or_else(|| crate::raw::cr3_declared_dimensions(&exif));
        }
    }

    let (Want::Image(min_long_edge) | Want::SourceImage(min_long_edge)) = want else {
        // 絵は要らないが、**日付がプレビューにしか無い形式**はここで拾う。
        // 撮影日時がもう取れているならプレビューには触らない（大多数はこちら）
        //
        // 「先頭16MBだけ」に絞ると、後ろに置いた原寸プレビューにしか日付を
        // 書かない機種（Sigmaの sd Quattro・sd Quattro H。実測で撮影日時は
        // 44MB／48MBの位置のプレビューからしか取れない）を落とす——
        // 取り込みがその1枚だけ
        // **別の日のフォルダ**へ入れてしまう。先頭→全体の二段も測ったが、
        // 先頭を二度読むぶん遅かった（x3f 123→152ms・mos 68→96ms）。
        // 払うのは**コンテナに日付が無い社だけ**（x3f 123ms・fff 194ms・
        // mos 68ms）で、大多数は0〜30msで素通りする。そもそも取り込みは
        // このあとファイル全体を読んで写す
        //
        // **[`Want::Declaration`] はここへ来ても降りない**。後追いが要るのは
        // 寸法の申告と向きだけで、日付のために全体を読む理由が無い（ゲート2のP2）
        // **読めていないファイルではここへ降りない**（ゲート2のP3）。この
        // 探索は要求する長辺が [`crate::raw::USABLE_LONG_EDGE`] なので**16MBで
        // 止まらず、最大128MBまで読む**。読み出しが落ちた直後のファイルに
        // それを払う意味は無い。素通りする社（CR3・ORF・RW2・X3F）は
        // コンテナ読みが `Empty` なので `readable` は真のまま＝従来どおり降りる
        if result.taken_at_ms.is_none() && readable && matches!(want, Want::Meta) {
            if let Some(preview) =
                crate::raw::embedded_preview_at_least(path, crate::raw::USABLE_LONG_EDGE)
            {
                merge_preview_exif(&mut result, &preview);
            }
        }
        // この入口は「絵は残さない」と約束している。コンテナのIFD1に切手が
        // 入っていた場合はここまで載ったままなので、明示的に落とす（ゲート2のP3）
        result.thumbnail = None;
        return (result, readable);
    };

    // サムネイルは埋め込みプレビューJPEGを使う（カメラが書いた表示用の絵）。
    // **コンテナのIFD1に入っている切手（160x120）で上書きさせない**のが要点:
    // Nikonはそこに切手だけを申告し、原寸のJPEGは申告の無い場所に置く
    let found = if matches!(want, Want::SourceImage(_)) {
        crate::raw::search_source_preview(path, min_long_edge)
    } else {
        crate::raw::search_embedded_preview(path, min_long_edge)
    };
    result.preview_exhausted = found.exhausted;
    if let Some(preview) = found.preview {
        if preview_exif_may_fill(&result) {
            merge_preview_exif(&mut result, &preview);
        }
        result.thumbnail = Some(preview);
    }
    (result, readable)
}

/// EXIF を読む（入れ物ごと）。[`tolerate_stray_next_ifd`] を見よ
pub fn parse_exif_container<R: std::io::BufRead + std::io::Seek>(
    reader: &mut R,
) -> Result<exif::Exif, exif::Error> {
    tolerate_stray_next_ifd(
        exif::Reader::new()
            .continue_on_error(true)
            .read_from_container(reader),
    )
}

/// EXIF を読む（TIFF の並び）。[`tolerate_stray_next_ifd`] を見よ
pub fn read_exif_raw(data: Vec<u8>) -> Result<exif::Exif, exif::Error> {
    tolerate_stray_next_ifd(exif::Reader::new().continue_on_error(true).read_raw(data))
}

/// **子 IFD（Exif・GPS・Interop）の「次の IFD」の欄が 0 でない EXIF だけは受け取る。**
///
/// 規格では子 IFD の次は 0 だが、piexif などの道具はこの欄にデータを置く。kamadak-exif は
/// `Unexpected next IFD` で**EXIF を丸ごと**拒むので、向き・撮影日時・埋め込みサムネイルが全部落ちていた
/// （win2 の試験データ、2026-11-18。ブラウザと PIL は読む）。子 IFD の中身はこの誤りの前に読み終えている
/// （kamadak の `parse_child_ifd`）ので、誤りを集めて続けた結果はそのまま使える。
///
/// **ほかの誤りが 1 つでも混じれば、これまでどおり読まない**——許す形を広げると、壊れた EXIF から
/// でたらめな日付や向きを拾う。返す誤りは、そのまま読んだときに返ったものと同じ（最初の誤り）。
///
/// 子 IFD へのポインタが**よその IFD を指している**壊れ方でも、同じ誤りだけが出ることがある（指した先が
/// IFD0 なら、その次は IFD1 で 0 でない）。そのとき読まれる項目は**子の文脈のタグ**として入る（IFD0 の
/// 向き 0x0112 は Exif 文脈では別のタグ）ので、こちらが引く撮影日時・寸法の申告・シリアル（Exif 文脈の番号）
/// には当たらない。偶然その番号の項目が並ぶ形まで拒む手立ては無く、そこは受け入れる（PR #349 の /code-review）。
/// 誤りの見分けは kamadak の文言に頼る——版を上げて文言が変わると許しが黙って外れるが、試験の対照
/// （そのままの読み手がこの形を `Unexpected next IFD` で拒むこと）が落ちて気付ける
fn tolerate_stray_next_ifd(
    result: Result<exif::Exif, exif::Error>,
) -> Result<exif::Exif, exif::Error> {
    match result {
        Err(exif::Error::PartialResult(partial)) => {
            let (exif, errors) = partial.into_inner();
            if errors.iter().all(is_stray_next_ifd) {
                Ok(exif)
            } else {
                Err(errors
                    .into_iter()
                    .next()
                    .unwrap_or(exif::Error::InvalidFormat("partial result")))
            }
        }
        other => other,
    }
}

/// **前の版で EXIF を丸ごと拒んでいた JPEG を探して、読み直しへ回す**（一度きり。呼ぶ側が済んだ印を持つ）。
///
/// [`tolerate_stray_next_ifd`] より前の版は、子 IFD の「次の IFD」の欄が 0 でない EXIF を読めず、向き・撮影日時・
/// 埋め込みサムネイルを落として行に記録した。ファイルは変わっていないので、走査は読み直さない（PR #349 の
/// /code-review）。JPEG のうち、**厳密な読み手がこの誤りで拒み、今の読み手が読めるもの**だけを、中身が
/// 変わった行と同じに空にする（回っていない向きで作ったサムネイルも外れる）。候補を行の状態で絞らないのは
/// [`Db::exif_container_rows`] を見よ。読むのは EXIF の頭だけ（一度きり）。
///
/// クラウドにしか無いファイルは開かない（開くとダウンロードが走る）。読み直しが要る id を返す
pub fn reread_stray_exif(
    db: &mut Db,
    is_cloud_only: &dyn Fn(&Path) -> bool,
    only: Option<&[i64]>,
) -> Result<StrayReread, DbError> {
    let candidates: Vec<(i64, std::path::PathBuf)> = match only {
        None => db.exif_container_rows()?,
        Some(ids) => ids
            .iter()
            .filter_map(|&id| db.get_by_id(id).ok().flatten().map(|r| (id, r.path)))
            .collect(),
    };
    let mut out = StrayReread::default();
    for (id, path) in candidates {
        // 開けない（クラウドにしか無い・ドライブが外れている）写真は保留にする。呼ぶ側が、次の起動でこれだけを
        // 見直す（PR #349 の /code-review: 保留を捨てると、ファイルが変わらない限り二度と直らない）
        if is_cloud_only(&path) {
            out.deferred.push(id);
            continue;
        }
        let Ok(file) = std::fs::File::open(&path) else {
            out.deferred.push(id);
            continue;
        };
        // 1回の読みで「そのままの読み手はこの誤りで拒み、今の読み手は読む」かを見る: 誤りを集めて続けた結果、
        // 集まった誤りがこの1種類だけ（そのままの読み手が返すのは最初の誤り＝これ）
        let read = exif::Reader::new()
            .continue_on_error(true)
            .read_from_container(&mut BufReader::new(file));
        if let Err(exif::Error::PartialResult(partial)) = read {
            let (_, errors) = partial.into_inner();
            if !errors.is_empty() && errors.iter().all(is_stray_next_ifd) {
                out.reset.push(id);
            }
        }
    }
    if !out.reset.is_empty() {
        db.reset_for_reread(&out.reset)?;
    }
    Ok(out)
}

/// [`reread_stray_exif`] の結果
#[derive(Debug, Default, PartialEq, Eq)]
pub struct StrayReread {
    /// 読み直しへ回した（行を空にした）id
    pub reset: Vec<i64>,
    /// 開けなかったので見ていない id（クラウドにしか無い・開けない）
    pub deferred: Vec<i64>,
}

/// kamadak-exif の「子 IFD の次の IFD の欄が 0 でない」誤りか（[`tolerate_stray_next_ifd`]）。見分けは文言に頼る
fn is_stray_next_ifd(e: &exif::Error) -> bool {
    matches!(e, exif::Error::InvalidFormat("Unexpected next IFD"))
}

/// 先頭ぶんだけを渡されたTIFFを読む。
///
/// [`crate::raw::patched_tiff_metadata`] はファイルの先頭しか返さないので、
/// 画素データのように**その外を指す項目**は必ず「切れている」と言われる。
/// そこで打ち切らず、読めた項目だけを受け取る——ORFで62項目、RW2で85項目が
/// これで読める（撮影日時・カメラ名・向きはいずれも先頭側にある）。
fn read_raw_partial(buf: Vec<u8>) -> Option<exif::Exif> {
    match exif::Reader::new().continue_on_error(true).read_raw(buf) {
        Ok(exif) => Some(exif),
        Err(exif::Error::PartialResult(partial)) => Some(partial.into_inner().0),
        Err(_) => None,
    }
}

/// 別の置き場所（CR3 の2つ目の箱・RAW の埋め込みプレビュー）から、**撮影時刻を秒未満と組で**
/// 取り込む（dev #32、#158 のゲート2）。
///
/// - 時刻がまだ無い、または**あちらだけが秒未満を持つ**なら、時刻ごと差し替える。CR3 は1つ目の
///   箱（CMT1）に秒未満の無い `DateTime`、2つ目（CMT2）に `DateTimeOriginal`＋`SubSecTimeOriginal`
///   を持つ——先に見つけた方で止まると、秒未満もシリアルも永久に落ちた（実物の CR3 11本すべて）
/// - **時刻と秒未満の印は必ず一緒に動かす**。時刻だけ借りると、ミリ秒が入っているのに
///   「秒まで」と記録される（RAF の実物で起きた）
/// - 本体シリアルは、まだ無ければ取る
fn merge_capture(result: &mut ExifData, from: &ExifData) {
    // 格は **(撮影した瞬間か, 秒未満があるか)** の辞書順。秒未満より先に `DateTimeOriginal` を
    // 見る——プレビューの `DateTime`（書き換えた時刻）が秒未満を持っていても、コンテナの
    // `DateTimeOriginal` を上書きしない（#158 のゲート2）
    let rank = |d: &ExifData| (d.taken_from_original, d.taken_subsec);
    let take =
        from.taken_at_ms.is_some() && (result.taken_at_ms.is_none() || rank(from) > rank(result));
    if take {
        result.taken_at_ms = from.taken_at_ms;
        result.taken_subsec = from.taken_subsec;
        result.taken_from_original = from.taken_from_original;
    }
    if result.body_serial.is_none() {
        result.body_serial = from.body_serial.clone();
    }
}

/// 撮影時刻・秒未満・本体シリアルだけを読む（dev #32 の後追い）。**絵は探さない**
/// （[`read_exif_declaration`] と同じ読み方）。**読めなかったときは `None`**——共有ロックや
/// 権限で開けなかった1回を「秒まで・シリアルなし」と記録すると、読める日が来ても
/// 二度と拾い直さない
pub fn read_exif_capture(path: &Path) -> Option<ExifData> {
    read_exif_declaration(path)
}

/// 手元にある埋め込みプレビューのEXIFを当たる価値があるか。撮影日時・向きのほか、
/// **秒未満と本体シリアル**もプレビューにしか無い社がある（dev #32）——コンテナが秒までの
/// 時刻と縦位置の向きを持つと、以前の条件では当たらず、秒未満もシリアルも永久に落ちた（codex の P2）。
/// プレビューは既にメモリに在るので、当たる費用はEXIFの解析1回
///
/// **`Want::Meta` の経路には使わない。** あちらはプレビューをファイルから読む（最大128MB）ので、
/// 時刻が無いときだけに絞ってある
fn preview_exif_may_fill(result: &ExifData) -> bool {
    result.taken_at_ms.is_none()
        || result.orientation == 1
        || !result.taken_subsec
        || result.body_serial.is_none()
}

/// プレビューJPEGのEXIFで、**まだ埋まっていない項目だけ**を埋める。
/// カメラが書いたJPEGなので、入っている値は実体と同じもの。
fn merge_preview_exif(result: &mut ExifData, preview: &[u8]) {
    let mut cursor = std::io::Cursor::new(preview);
    let Ok(exif) = parse_exif_container(&mut cursor) else {
        return;
    };
    let from_preview = exif_data_from(&exif);
    merge_capture(result, &from_preview);
    if result.camera.is_none() {
        result.camera = from_preview.camera;
    }
    if result.orientation == 1 {
        result.orientation = from_preview.orientation;
    }
}

/// コンテナ読みの結果。**「ファイルを読めなかった」と「読めたがEXIFが無い」を
/// 分ける**——RAWは前者だけ版番号を直して読み直すし、後追い
/// （[`backfilled_dimensions`]）は前者に「確かめた」印を付けてはいけない。
enum Container {
    /// EXIFが取れた
    Found(ExifData),
    /// 最後まで読めたが、EXIFとして解釈できなかった
    /// （CR3・ORF・RW2 のようにここを素通りする形式と、EXIFの無い写真）
    Empty,
    /// そもそも開けなかった（権限・外付けが未接続・消えた）。
    /// この先の開き直しも同じ理由で落ちるので、呼び出し側はここで降りる
    Unopenable,
    /// **開けたが、読んでいる途中で落ちた**（巨大なRAWでの割り当て失敗や、
    /// 外付け・ネットワークの一瞬の切断）。開き直せば通ることがあるので、
    /// 呼び出し側は「読めた」を取り下げるだけで**先へ進む**（ゲート2のP3）
    ReadFailed,
    /// 先頭で EXIF は取れたが、切手を探して残りを読む途中で落ちた。**取れた分は使い、
    /// 「読めた」は取り下げる**——使わなければ先頭に在った日付まで捨て、取り下げなければ
    /// 後追いが「確かめた」印を付けて二度と読み直さない（PR #266 の codex P2）
    FoundButReadFailed(ExifData),
}

/// コンテナ（ファイル本体）のEXIFヘッダを読む。
///
/// `keeps_thumbnail` が偽なら、IFD1の切手は要らない（呼び出し側が捨てる）。
fn read_exif_container(path: &Path, keeps_thumbnail: bool, heads: &[u64]) -> Container {
    let Ok(file) = std::fs::File::open(path) else {
        return Container::Unopenable;
    };
    read_exif_container_from(&mut BufReader::new(file), keeps_thumbnail, heads)
}

/// TIFF系のファイルで、順に読み足す先頭の長さ（dev #73）。
///
/// kamadak-exif 0.6.1 の `read_from_container` はTIFFと分かると**ファイル全体**を
/// 読む。取り込みのスキャンはカードの全件で撮影日時を読む（[`crate::import`] の
/// 「済」の判定）ので、USB・SDのTIFF系RAWを**写す前にまるごと1回読んでいた**
/// ——win の実測（dev/measure73-copy-baseline.md）でスキャンが媒体から読んだ量は
/// 全体の0.33倍、TIFF系RAWの合計は0.249倍。
///
/// 段は手元の実測から。全体と同じ答えを出せる最短の先頭は、最初の 285 件で
/// CR2・NEF・ARW・SRW・3FR が最大でも 0.6MB 以下、DNG は中央値 30KB だった。
/// TIFF の頭を持つ 293 件を掃き直すと（2026-10-23）、NEF 6 件・ARW 6 件・PEF 36 件・
/// DNG 145 件・3FR 10 件が **256KB 以内**で通り（どの段でも通らない PEF 6 件・DNG 16 件・
/// IIQ・TIFF は除く）、1MB を要るのは CR2 3 件中 1・FFF 8 件・MOS 1 件・SRF 1 件だった。だから 256KB で試し、通らなければ 1MB まで読み足す（読み直さない）。
/// IIQ・TIFF・一部のDNG・PEF は EXIF の表をファイルの後ろに置くので、何MBにしても
/// 届かない（そちらは従来どおり全体を読む）。もう1つ全体を読むのは、絵を求める読みで
/// IFD1 の切手が先頭より後ろにあるとき。
///
/// **段は読みの目的で分ける。** 256KB から始めるのは日付・機種・向きだけを読むとき
/// （[`EXIF_TIFF_HEADS_FOR_FACTS`]）。絵を探す読み（[`EXIF_TIFF_HEADS_FOR_PICTURES`]）は
/// 1MB から——申告されたプレビューは 256KB〜1MB に置かれることが多く、バッファの
/// 外に出ると、その範囲をファイルから読み直す往復が増える（ゲート2）
pub(crate) const EXIF_TIFF_HEADS_FOR_FACTS: [u64; 2] = [256 << 10, 1 << 20];
/// [`EXIF_TIFF_HEADS_FOR_FACTS`] を見よ。
pub(crate) const EXIF_TIFF_HEADS_FOR_PICTURES: [u64; 1] = [1 << 20];

/// [`read_exif_container`] の本体。読み手を外から渡せるのは、**どこまで読んだか**を
/// テストが数えるため。
///
/// TIFFは `heads` の段の先頭だけで**厳密に**パースし、通ればそれを使う。厳密とは、
/// 誤りを1つでも出せば通さないこと——許すのは子 IFD の「次の IFD」の誤りだけで（[`read_exif_raw`]）、
/// これは位置ではなく形の誤りなので、先頭だけでも全体でも同じに出る。**全体を読んだときと同じ答えになる**: パーサは
/// 申告された位置しか読まず、1つでも範囲の外を指せば失敗する。先頭で通ったという
/// ことは、全体で読んでも同じバイトを同じ順に読む。通らなければ残りを読み足して
/// 従来と同じ全体のパースへ進む（失敗の形も従来どおり）。段の途中で通らなければ、
/// 次の段まで読み足してもう一度試す。
///
/// ただし IFD1 の切手（[`exif_data_from`] が `exif.buf()` から切り出す）は
/// パーサが位置を確かめない値なので、範囲の外を指していたら全体を読む
/// ——`keeps_thumbnail` が偽（どうせ捨てる）なら読まない。
///
/// **TIFFかどうかは BufReader に溜まった分を覗いて決める**（読み進めない）。
/// TIFF以外（JPEG・HEIF・PNG・WebP、TIFFに見えないRAW）は従来の
/// `read_from_container` へそのまま渡す——先に1MB読むと、EXIFが先頭にある
/// JPEGまで1枚1MB読むことになり、その途中の読み出し失敗で日付を落とす（ゲート2）。
fn read_exif_container_from<R: std::io::BufRead + std::io::Seek>(
    reader: &mut R,
    keeps_thumbnail: bool,
    heads: &[u64],
) -> Container {
    let parsed = read_exif_head_first_checked(reader, keeps_thumbnail, heads);
    match parsed {
        Ok((exif, true)) => Container::Found(exif_data_from(&exif)),
        Ok((exif, false)) => Container::FoundButReadFailed(exif_data_from(&exif)),
        // 読み出しそのものが落ちたときだけ取り下げる。**形として読めなかった
        // （`InvalidFormat` 等）は「読めた」に入れる**——CR3・ORF・RW2 は
        // 正常な個体でも必ずここへ来るし、切れたファイルも何度読めば同じなので、
        // 取り下げると後追いが毎回の起動でファイル全体を読み直す
        //
        // **`UnexpectedEof` の除外は 0.6.1 では発火しない。** 4つのコンテナ
        // パーサ（jpeg・isobmff・png・webp）がEOFを `InvalidFormat` に畳んでから
        // 返し、TIFF系は `read_to_end` なのでEOFを出さない——実物のソースで
        // 確かめた。次の版で漏れてきたときに切れたファイルを読み直し続けない
        // ための備えとして残す（`exif::Error` は `#[non_exhaustive]`）
        Err(exif::Error::Io(e)) if e.kind() != std::io::ErrorKind::UnexpectedEof => {
            Container::ReadFailed
        }
        Err(_) => Container::Empty,
    }
}

/// `exif::Reader::read_from_container` の代わり。TIFFは先頭から読む
/// （[`read_exif_container_from`] を見よ）。
///
/// `keeps_thumbnail` が偽なら、`exif.buf()` は `heads` の段のどれかだけの
/// ことがある——バッファから値の外を切り出す呼び出し側は、外れたら
/// ファイルから読み直すこと（[`crate::raw`] の申告されたプレビュー）。
pub(crate) fn read_exif_head_first<R: std::io::BufRead + std::io::Seek>(
    reader: &mut R,
    keeps_thumbnail: bool,
    heads: &[u64],
) -> Result<exif::Exif, exif::Error> {
    read_exif_head_first_checked(reader, keeps_thumbnail, heads).map(|(exif, _)| exif)
}

/// [`read_exif_head_first`] に「**最後まで読めたか**」を添えて返す。偽は、先頭の段で
/// EXIF が取れ、切手を探して残りを読む途中で落ちたとき（[`Container::FoundButReadFailed`]）
fn read_exif_head_first_checked<R: std::io::BufRead + std::io::Seek>(
    reader: &mut R,
    keeps_thumbnail: bool,
    heads: &[u64],
) -> Result<(exif::Exif, bool), exif::Error> {
    let is_tiff = match reader.fill_buf() {
        Ok(buf) => buf.starts_with(b"II*\0") || buf.starts_with(b"MM\0*"),
        // 従来の経路に読ませて、同じ形で失敗させる
        Err(_) => false,
    };
    let whole = |exif| (exif, true);
    if !is_tiff {
        return parse_exif_container(reader).map(whole);
    }
    let mut head = Vec::with_capacity(heads.last().copied().unwrap_or(0) as usize);
    // 日付まで読めたのに切手だけが外れた段。残りを読む途中で落ちたら、これを
    // 「最後までは読めなかった」と添えて返す——一瞬の切断で、先頭に在った日付まで捨てない
    let mut without_thumbnail = None;
    let partial = |without: Option<exif::Exif>, e| {
        without.map(|exif| (exif, false)).ok_or(exif::Error::Io(e))
    };
    for &step in heads {
        if let Err(e) = crate::raw::fill_to(reader, &mut head, step as usize) {
            return partial(without_thumbnail, e);
        }
        // 段より短い＝ファイルを読み切った。従来どおり全体としてパースする
        if (head.len() as u64) < step {
            return read_exif_raw(head).map(whole);
        }
        match read_exif_raw(head.clone()) {
            Ok(exif) if !keeps_thumbnail || thumbnail_in_buf(&exif) => return Ok((exif, true)),
            Ok(exif) => without_thumbnail = Some(exif),
            Err(_) => {}
        }
    }
    // どの段でも通らなかった。残りを読み足して全体をパースする
    match reader.read_to_end(&mut head) {
        Ok(_) => read_exif_raw(head).map(whole),
        Err(e) => partial(without_thumbnail, e),
    }
}

/// IFD1の切手が、パーサの持っているバッファに収まっているか（切手が無ければ真）。
fn thumbnail_in_buf(exif: &exif::Exif) -> bool {
    let at = |tag| {
        exif.get_field(tag, In::THUMBNAIL)
            .and_then(|f| f.value.get_uint(0))
    };
    match (
        at(Tag::JPEGInterchangeFormat),
        at(Tag::JPEGInterchangeFormatLength),
    ) {
        (Some(offset), Some(len)) => {
            (offset as usize).saturating_add(len as usize) <= exif.buf().len()
        }
        _ => true,
    }
}

/// パース済みEXIFから必要な項目を取り出す。
fn exif_data_from(exif: &exif::Exif) -> ExifData {
    // 撮影日時と、**同じ時刻の秒未満**（dev #32）。`DateTimeOriginal` には
    // `SubSecTimeOriginal`、`DateTime` には `SubSecTime` が対になる——組を取り違えると、
    // 別の時刻の秒未満を足すことになる
    let (dt_field, subsec_tag) = match field_any_context(exif, Tag::DateTimeOriginal) {
        Some(f) => (Some(f), Tag::SubSecTimeOriginal),
        None => (field_any_context(exif, Tag::DateTime), Tag::SubSecTime),
    };
    let base_ms = dt_field
        .and_then(|field| match &field.value {
            exif::Value::Ascii(v) => v.first().cloned(),
            _ => None,
        })
        .and_then(|ascii| exif::DateTime::from_ascii(&ascii).ok())
        .and_then(|dt| exif_dt_to_local_ms(&dt))
        // 「日時なし」の印（時計を合わせていないカメラの 1980-01-01。#296）は日時として読まない。秒未満も付けない——
        // 付けると、更新日時で埋めた時刻に「秒未満まで分かっている」と残り、連写の束ね役が別々の写真をつないだ
        .filter(|&ms| !crate::db::is_placeholder_taken_at(ms));
    let subsec = base_ms
        .and_then(|_| ascii_field(exif, subsec_tag))
        .and_then(|raw| crate::burst::subsec_ms(&raw));
    let taken_at_ms = base_ms.map(|ms| ms + subsec.unwrap_or(0));

    let orientation = field_any_context(exif, Tag::Orientation)
        .and_then(|f| f.value.get_uint(0))
        .map(|v| v as u8)
        .filter(|v| (1..=8).contains(v))
        .unwrap_or(1);

    // IFD1（サムネイルIFD）のJPEGオフセット＋長さから埋め込みJPEGを切り出す
    let thumbnail = (|| {
        let offset = exif
            .get_field(Tag::JPEGInterchangeFormat, In::THUMBNAIL)?
            .value
            .get_uint(0)? as usize;
        let len = exif
            .get_field(Tag::JPEGInterchangeFormatLength, In::THUMBNAIL)?
            .value
            .get_uint(0)? as usize;
        let buf = exif.buf();
        buf.get(offset..offset + len).map(|b| b.to_vec())
    })();

    ExifData {
        taken_at_ms,
        taken_subsec: subsec.is_some(),
        taken_from_original: base_ms.is_some() && subsec_tag == Tag::SubSecTimeOriginal,
        body_serial: ascii_field(exif, Tag::BodySerialNumber),
        thumbnail,
        // ここはコンテナのIFD1を読んだだけで、**まだ何も探していない**。
        // 決めるのは [`read_exif_from`] の最後（RAWの探索を終えたところ）
        preview_exhausted: false,
        orientation,
        camera: camera_name(ascii_field(exif, Tag::Make), ascii_field(exif, Tag::Model)),
        // RAW以外はこの後 [`read_exif_inner`] が落とす
        original: crate::raw::exif_declared_dimensions(exif),
    }
}

/// RAWの**原寸表示用**JPEGを取り出す（第6部 段階F）。
///
/// ビューアは `.CR3` や `.DNG` をそのまま描けないので、埋め込みプレビューを返す。
/// このとき**向きを適用してから返す**必要がある: 埋め込みプレビューはカメラが
/// 回転前の状態で書いており、しかもEXIFを持たないことが多い（CanonのCR3や
/// AppleのProRAWがそう）。普通のJPEGならブラウザがEXIFを見て回してくれるが、
/// 向き情報の無いJPEGを渡すと**縦位置の写真が横倒しで表示される**。
///
/// 「プレビューは回転前」は**11社16枚の実物で確かめた**（Canon CR2/CR3・
/// Nikon NEF/NRW・Sony ARW・Fujifilm RAF・OM ORF・Panasonic RW2・
/// Pentax PEF・Leica DNG・Ricoh DNG・Samsung SRW・Sigma X3F・Hasselblad 3FR）。
/// **回転済みのプレビューを書く社は1つも無かった**ので、ここで回して二重に
/// なる心配は要らない。確かめ直すときは `bench --raw-orient <フォルダ>`。
///
/// 回転が要らない（Orientation=1）ときは、カメラが書いたJPEGをそのまま返す
/// （再エンコードしない）。
pub fn raw_display_jpeg(path: &Path) -> Option<Vec<u8>> {
    let exif = read_exif(path);
    let bytes = exif.thumbnail?;
    if exif.orientation == 1 {
        return Some(bytes);
    }
    rotate_raw_preview(&bytes, exif.orientation)
}

/// 埋め込みプレビューを**展開して回して詰め直す**（[`raw_display_jpeg`] の後半）。
///
/// 切り出してあるのは、**測る側に同じ仕事だけを測らせる**ため。
/// `bench --raw-matrix` は `read_exif` を測ったあと、向きが1でない行だけ
/// 続けてここを測る。[`raw_display_jpeg`] を呼び直すと中で `read_exif` が
/// もう1度走り、**ファイル全体の探索が倍**になって `ms` が2回ぶんの値段になる。
///
/// 向きが1のときはここへ来ない（カメラが書いたJPEGをそのまま返せばよく、
/// 再エンコードしないのが [`raw_display_jpeg`] の約束）。
pub fn rotate_raw_preview(preview: &[u8], orientation: u8) -> Option<Vec<u8>> {
    // 元のプレビューが**すでに間引かれているときだけ**間引く。すでに4:2:0の絵を
    // 4:4:4で詰め直しても上げ底の色差を運ぶだけだが、4:2:2で書く機種もあるので
    // 決め打ちはしない。読めなければ間引かない側へ倒す
    let chroma = crate::jpeg::chroma_of(preview).unwrap_or(crate::jpeg::ChromaSampling::Full);
    let img = image::load_from_memory(preview).ok()?;
    crate::raw::encode_jpeg(apply_orientation(img, orientation), chroma)
}

/// HEIFを原寸表示用のJPEGにする（第7部 段階G）。
///
/// `.heic` をそのまま返してもWebViewは描けないので、OSのデコーダで展開して
/// JPEGに詰め直す。向きは [`crate::heif::decode`] が適用済み。
pub fn heif_display_jpeg(path: &Path) -> Option<Vec<u8>> {
    // 元が4:2:0のときだけ間引く（iPhoneはこちら）。Canonの `.HIF` は4:2:2で、
    // 規格上は4:4:4もある。コンテナから読めなければ間引かない側へ倒す
    let chroma = crate::heif::stored_chroma(path).unwrap_or(crate::jpeg::ChromaSampling::Full);
    crate::raw::encode_jpeg(crate::heif::decode(path)?, chroma)
}

/// 拡張子がTIFFか。
pub fn is_tiff_path(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("tif") || e.eq_ignore_ascii_case("tiff"))
}

/// 原本をそのまま返してもWebViewが描けない形式か。
///
/// 描けないもの（RAW・HEIC・TIFF）は [`display_jpeg`] でJPEGへ詰め直す。
/// AVIF・SVG・BMP・GIF はブラウザが直接描けるので原本を返す。
pub fn needs_display_transcode(path: &Path) -> bool {
    crate::raw::is_raw_path(path) || crate::heif::is_heif_path(path) || is_tiff_path(path)
}

/// 配信するTIFFの長辺の上限。
///
/// 1億画素のスキャンTIFFのような極端なものでも、**画面で見る大きさに収める**
/// （原寸のまま詰め直すと数百MBを抱える）。
///
/// **変えるときは `ui/src/App.tsx` の `DISPLAY_MAX_EDGE` も直す**。
/// ビューアの先読みは、TIFFが配信後に丸められる寸法で画素の予算を数えている。
///
/// 丸めるのは**配信の都合**であって、ファイルの中身の限界ではない。抽出
/// （[`crate::extract`]）は [`display_jpeg_full`] で上限なしを取る。
pub const MAX_DISPLAY_EDGE: u32 = 4096;

/// 原寸表示用のJPEGを作る。[`needs_display_transcode`] が真の形式に使う。
///
/// TIFFだけは [`MAX_DISPLAY_EDGE`] へ丸める。
pub fn display_jpeg(path: &Path) -> Option<Vec<u8>> {
    display_jpeg_within(path, Some(MAX_DISPLAY_EDGE))
}

/// 丸めずに作る（抽出用。[`crate::extract`]）。
///
/// 違いが出るのは**TIFFだけ**。RAWは埋め込みプレビューをそのまま出すので
/// 元から丸めていないし、HEIFはOSのデコーダが返した原寸をそのまま詰め直す。
pub fn display_jpeg_full(path: &Path) -> Option<Vec<u8>> {
    display_jpeg_within(path, None)
}

pub(crate) fn display_jpeg_within(path: &Path, max_edge: Option<u32>) -> Option<Vec<u8>> {
    if crate::raw::is_raw_path(path) {
        return raw_display_jpeg(path);
    }
    if crate::heif::is_heif_path(path) {
        return heif_display_jpeg(path);
    }
    // TIFFは image クレートが読む。向きはEXIFのOrientationに従う
    let exif = read_exif(path);
    let img = image::open(path).ok()?;
    let img = match max_edge {
        Some(edge) if img.width().max(img.height()) > edge => {
            let (w, h) = crate::resize::fit_within(img.width(), img.height(), edge);
            crate::resize::box_filter(&img, w, h)
        }
        _ => img,
    };
    // TIFFは色差を間引かない形式。スキャンした文字や線画が混ざるので、
    // ここだけ4:4:4のまま出す（圧縮は50msほど高くつくが、通る枚数が少ない）
    crate::raw::encode_jpeg(
        apply_orientation(img, exif.orientation),
        crate::jpeg::ChromaSampling::Full,
    )
}

/// EXIF Orientation（1〜8）をデコード済み画像へ適用する。
pub fn apply_orientation(img: image::DynamicImage, orientation: u8) -> image::DynamicImage {
    match orientation {
        2 => img.fliph(),
        3 => img.rotate180(),
        4 => img.flipv(),
        5 => img.rotate90().fliph(),
        6 => img.rotate90(),
        7 => img.rotate270().fliph(),
        8 => img.rotate270(),
        _ => img,
    }
}

/// サムネイルの元になる画像を得る。
///
/// **RAWは現像しない**。カメラが埋め込んだ表示用JPEG（`ExifData::thumbnail`）を
/// 「その画像」として扱う。デモザイクは1枚数百ms〜秒かかり、爆速と両立しないうえ、
/// 一覧に出す絵としては埋め込みプレビューで十分（第6部 段階F）。
fn source_image(
    path: &Path,
    exif: &ExifData,
    max_edge: Option<u32>,
) -> Result<image::DynamicImage, ThumbError> {
    // AVIFは**同梱のデコーダ**で展開する（第7部 段階G-6）。OSの拡張機能に
    // 頼らないので環境を選ばず、しかも縮小を展開と融合できるぶん速い。
    // 一覧用なら目標の2倍まで落として返るので、この後の縮小が軽くなる
    if crate::heif::is_avif_path(path) {
        return crate::av1::decode_file(path, max_edge, crate::av1::Threads::One)
            .ok_or_else(|| ThumbError::Io(std::io::Error::other("AVIFを展開できない")));
    }
    // HEIF（HEVC）はOSのデコーダに任せる（向きは適用済みで返る）。
    // HEVCは特許プールがデコーダの配布にも課金するので同梱しない
    if crate::heif::is_heif_path(path) {
        return crate::heif::decode(path).ok_or_else(|| {
            ThumbError::Io(std::io::Error::other(
                "デコードできない（HEIFの拡張機能が要る）",
            ))
        });
    }
    if crate::raw::is_raw_path(path) {
        let bytes = exif
            .thumbnail
            .as_ref()
            .ok_or_else(|| ThumbError::Io(std::io::Error::other("RAWにプレビューが無い")))?;
        // 埋め込みプレビューは原寸のJPEGで入っていることが多い。ここも間引く
        if let Some(edge) = max_edge {
            if let Some(img) = crate::jpeg::decode_scaled_mem(bytes, edge) {
                return Ok(img);
            }
        }
        return Ok(image::load_from_memory(bytes)?);
    }
    // JPEGは**間引きながら**展開する（第8部）。原寸で起こしてから縮めるより
    // 2倍以上速く、しかも中間の縮小が1段減るぶん結果もわずかに素直になる。
    // 扱えない中身（CMYK等）は `None` が返るので、そのまま下の image::open へ落ちる
    if let Some(edge) = max_edge {
        if crate::jpeg::is_jpeg_path(path) {
            if let Some(img) = crate::jpeg::decode_scaled(path, edge) {
                return Ok(img);
            }
        }
    }
    Ok(image::open(path)?)
}

/// **いま手にしている絵**の寸法を、起こさずに読む（向きは当てていない）。
///
/// RAW以外は原本そのもの。RAWだけ違って、返るのは `exif` を取ったときに掴んだ
/// 埋め込みプレビューの寸法で、**原本より小さいことが多い**（HDR PQのCR3は
/// 6000x4000 に対して 1620x1080）。原本の寸法は [`ExifData::original`] に別で入る。
///
/// ビューアはこの値で下敷きの大きさ・等倍の倍率・先読みの予算を決める
/// （`ui/src/App.tsx` の `servedSize`）。原本のほうを渡すと、届いた絵と枠が
/// 合わずに**差し替えの瞬間に絵が縮む**。
///
/// **配信される絵と一致する保証は無い。** ここへ来る `exif` は一覧のために
/// 長辺512で探したもので、ビューアは長辺1600で探し直す——ファイル後方に
/// 原寸プレビューを置く形式（Ricoh GR IIIのDNG）は、一覧が720x480を
/// 掴んだ後にビューアが6000x4000を見つける。だからビューア側は絵が届いた時点で
/// 実寸を測り直す（`servedNatural`）。
fn preview_dimensions(path: &Path, exif: &ExifData) -> Result<(u32, u32), ThumbError> {
    // HEIFはコンテナの `ispe` を読むだけで分かる（デコード不要・実測0.2ms）。
    // 返すのは**回転を反映した表示上の寸法**なので、呼び出し側で入れ替えない
    // SVGはルート要素の width/height（無ければ viewBox）から読む
    if crate::svg::is_svg_path(path) {
        return crate::svg::dimensions(path)
            .ok_or_else(|| ThumbError::Io(std::io::Error::other("SVGの寸法が読めない")));
    }
    if crate::heif::is_bmff_image_path(path) {
        return crate::heif::display_dimensions(path)
            .ok_or_else(|| ThumbError::Io(std::io::Error::other("HEIFのコンテナが読めない")));
    }
    if crate::raw::is_raw_path(path) {
        let bytes = exif
            .thumbnail
            .as_ref()
            .ok_or_else(|| ThumbError::Io(std::io::Error::other("RAWにプレビューが無い")))?;
        // ヘッダだけ読む（デコードしない）
        let reader = image::ImageReader::new(std::io::Cursor::new(bytes))
            .with_guessed_format()
            .map_err(ThumbError::Io)?;
        return Ok(reader.into_dimensions()?);
    }
    Ok(image::image_dimensions(path)?)
}

/// 段階F-4の後追い: **寸法の列だけ**を入れ直す。
///
/// 段階F-4より前に取り込んだRAWは、`width/height` に埋め込みプレビューの寸法が
/// 入ったままで、原本の寸法（CR3なら `CMT1` の申告）を持っていない。
/// メタデータ抽出済みなので、通常のキューからは漏れる。
///
/// **絵には触らない。** サムネイルは既に正しく、作り直しても同じものが出る。
/// 絵を1枚も起こさないので[`process_one`]より桁で安いが、**ヘッダだけで済むとは
/// 限らない**——値段は [`read_exif_declaration`] に書いた。
///
/// 引数の `width`/`height` はDBに入っている値（＝掴んだプレビューの寸法で、
/// 向きは適用済み）。原本の申告が読めたときだけ、原本を `width/height` へ、
/// 今の値を `preview_*` へ移す。申告が無ければ**今の値をそのまま両方へ**入れる
/// ——確かめた印になり、次の起動では拾われない。
///
/// **読めなかったときは `None`。** 権限や共有ロックで一時的に読めないだけの
/// ファイルに「確かめた」印を付けると、読める日が来ても二度と拾い直せない
/// （ゲート1のP2）。「読めたが申告が無い」（Kodak KDC 等）とは区別する
/// ——あちらは何度読んでも同じなので、印を付けて終わらせてよい。
///
/// 見分けるのは**読んだ本人**（[`read_exif_declaration`]）。ここで先に
/// `File::open` を試すやり方は3周目まで入れていたが、試し開きと本番の読み出しの
/// 間に共有ロックが掛かると同じ穴が開く（PRコメント側のCodexの指摘）。
pub fn backfilled_dimensions(
    path: &Path,
    width: i64,
    height: i64,
) -> Option<crate::db::Dimensions> {
    let current = (width, height);
    // **読んだ本人に聞く。** 先に `File::open` で試し開きをしても、その後の
    // 読み出しが失敗すれば同じ穴が開く——試し開きと本番の間に共有ロックが
    // 掛かるのが典型で、[`read_exif_declaration`] はその失敗を返してくる
    let exif = read_exif_declaration(path)?;
    // **向きは基本的にDBの値に合わせる**（`current` は [`process_one`] が向きを
    // 当てた後の値で、原本とプレビューは同じ絵だから縦横の向きも同じ）。
    //
    // **正方形のプレビューだけは縦横から向きを推せない**ので、そこは
    // Orientationの申告に頼る。1:1で撮ったRAWは実在し（Leica D-LUX 5・
    // Panasonic LX7）、推すと縦位置の1枚が横枠で記録されて**印まで付く**
    // （ゲート1とゲート2が同時に指摘）
    let upright = |(w, h): (u32, u32)| {
        let (w, h) = (i64::from(w), i64::from(h));
        let flip = if current.0 == current.1 {
            (5..=8).contains(&exif.orientation)
        } else {
            (current.0 > current.1) != (w > h)
        };
        if flip {
            (h, w)
        } else {
            (w, h)
        }
    };
    // 申告が今の値より小さいときは信じない（[`process_one`] と同じ門）
    let original = exif
        .original
        .map(upright)
        .filter(|(w, h)| *w >= current.0 && *h >= current.1)
        .unwrap_or(current);
    Some(crate::db::Dimensions {
        width: original.0,
        height: original.1,
        preview: Some(current),
    })
}

/// process_oneの結果: どの品質段階まで進んだか。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ThumbOutcome {
    /// 作業の途中で行の中身が変わった（[`crate::db::Db::guarded`]）。何も書いていない。
    /// 呼ぶ側は新しい行で積み直す
    Stale,
    /// メタデータ（幅・高さ・撮影日時）のみ書いた。サムネイルは未生成
    /// （埋め込みサムネイルが無く、高品質生成は可視要求までしない: 段階B-3）
    MetadataOnly,
    /// クラウドにしか実体が無いので、自動パスでは何もしなかった。
    /// ユーザーがその場所を見たとき（可視要求）に初めて処理する
    Deferred,
    /// クラウドにしか実体が無い写真が見えたので OS に絵を頼んだが、OS がまだ作っている途中だった。
    /// 何も書いていない（素性は書いたことがある）。少し後で頼み直す（[`ThumbQueue::retry_later`]）
    CloudPending,
    /// サムネイルが要らない形式（SVG）。原本をそのまま一覧へ出す
    NotNeeded,
    /// **出せる絵が無い**RAW。ファイルを最後まで探してプレビューが1枚も
    /// 無かったので、二度と開かない印（[`THUMB_STATE_NO_PREVIEW`]）を残した
    NoPreview,
    /// EXIF埋め込みの即席サムネイルを書いた（高品質版の再処理が必要）
    Provisional,
    /// 高品質サムネイルまで生成完了
    Final,
    /// 前もって作る仕事（[`Job::Pregen`]）が来たときには、もう本番があった（見えたタイルが先に作った）。何もしていない
    AlreadyBuilt,
}

/// サムネイルの保存先。`thumbs/{id % 256}/{id}.<ext>` に分散配置し、
/// 1フォルダに数十万ファイルが並ぶ問題（FS性能劣化）を回避する。
fn thumb_path_for(thumbs_dir: &Path, id: i64, ext: &str) -> PathBuf {
    thumbs_dir
        .join(format!("{:02x}", (id % 256) as u8))
        .join(format!("{id}.{ext}"))
}

/// 作業ごとの一時ファイル（[`publish_thumb`] が本当の名前へ付け替える）。同じ id の作業は1本ずつだが、
/// 名前に通し番号を入れて、落ちた作業の残りと混ざらないようにする
fn temp_thumb_path(final_path: &Path) -> PathBuf {
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let n = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let mut name = final_path.as_os_str().to_owned();
    name.push(format!("{PARTIAL_MARK}{}-{n}", std::process::id()));
    PathBuf::from(name)
}

/// 一時ファイルの印（[`temp_thumb_path`] が名前に足す）
const PARTIAL_MARK: &str = ".part-";

/// サムネイルを一時ファイルに書く。**書いている途中で失敗したら、その場で消す**——残ると
/// 掃除の相手（`thumb_path` が指すもの）にならず、置き場に溜まり続ける（PR のゲート2）
fn write_temp_thumb(
    final_path: &Path,
    write: impl FnOnce(&Path) -> Result<(), ThumbError>,
) -> Result<PathBuf, ThumbError> {
    let tmp = temp_thumb_path(final_path);
    match write(&tmp) {
        Ok(()) => Ok(tmp),
        Err(e) => {
            let _ = std::fs::remove_file(&tmp);
            Err(e)
        }
    }
}

/// 落ちた作業が残した一時ファイルを掃く（[`ThumbnailService::start`] が裏の糸で1回）。置き場は `thumbs/xx/`
/// の2段なので、2段だけ見る。
///
/// **このプロセスの一時ファイル（名前に今の pid が入ったもの）は消さない**——働き手と並んで走るので、書いている
/// 途中のものを消してはいけない。落ちた作業の残りは前のプロセスの pid を持つ。たまたま同じ pid が回ってきた
/// 残りは、次の起動（別の pid）で掃かれる
fn sweep_partial_thumbs(thumbs_dir: &Path) {
    let Ok(dirs) = std::fs::read_dir(thumbs_dir) else {
        return;
    };
    let mine = format!("{PARTIAL_MARK}{}-", std::process::id());
    for dir in dirs.flatten() {
        let Ok(files) = std::fs::read_dir(dir.path()) else {
            continue;
        };
        for f in files.flatten() {
            let name = f.file_name();
            let name = name.to_string_lossy();
            if name.contains(PARTIAL_MARK) && !name.contains(&mine) {
                let _ = std::fs::remove_file(f.path());
            }
        }
    }
}

/// **持ち主の居ないサムネイルを消す。** 写真を消す（ゴミ箱へ・外で消した・フォルダを外した）と DB の行は消えるが、
/// サムネイルのファイルは残っていた。どこからも数えられないので、置き場の上限（`thumb_cache_mb`）の管理からも
/// 外れ、ディスクを使い続けた（2026-11-18 利用者「対象ファイル実体を消したら一緒に削除するんだっけ？」）。
/// 行を消す道は多い（走査・監視・ゴミ箱・ルートを外す・パスの正規化）ので、道ごとに消すのでなく、置き場の側から
/// 突き合わせる。
///
/// 消すのは `{2桁の16進}/{id}.{拡張子}` の形のファイルで、その id の行が無いか、行のサムネイルが別の名前
/// （作り直して拡張子が変わった古い方）のものだけ。
/// - **名前で突き合わせる**（パス全体ではない）。データのフォルダを動かしたポータブル版では、記録のパスの頭が
///   今の置き場と違う。パスで比べると、全部を孤児と見て消してしまう
/// - **新しいファイルは消さない**（`min_age`）。[`publish_thumb`] は記録を書いてから付け替え、その後で確定する
///   ——付け替えから確定までの間、ほかの接続からは記録が見えない
/// - **作業中の id は消さない**（`active`）。一時ファイル（[`PARTIAL_MARK`]）と形の違う名前には触らない
///
/// 返り値は（消した数, 見送った数）。見送ったのは、新しすぎる・作業中・消せなかった候補——呼ぶ側は、見送りが
/// 0 になるまで「済んだ」としない（PR の codex）
pub fn sweep_orphan_thumbs(
    db: &Db,
    thumbs_dir: &Path,
    min_age: std::time::Duration,
    is_active: &dyn Fn(i64) -> bool,
) -> Result<(usize, usize), DbError> {
    let known = db.thumb_file_names()?;
    let now = std::time::SystemTime::now();
    // 候補: 行が無い・行のサムネイルが別の名前のファイル。置き場の直下（古い平らな置き方）と、`id % 256` の
    // 2桁の16進のフォルダの中だけを見る（違うフォルダに居る同じ名前は、行があっても誰も読まないので候補）
    let mut candidates: Vec<(i64, std::fs::DirEntry)> = Vec::new();
    let mut look = |entry: std::fs::DirEntry, bucket: Option<&str>| {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if name.contains(PARTIAL_MARK) {
            return;
        }
        let Some(id) = name
            .split_once('.')
            .and_then(|(stem, _)| stem.parse::<i64>().ok())
        else {
            return;
        };
        let in_its_bucket = bucket.is_none_or(|b| b == format!("{:02x}", (id % 256) as u8));
        if in_its_bucket && known.get(&id).is_some_and(|n| *n == name) {
            return;
        }
        candidates.push((id, entry));
    };
    let Ok(top) = std::fs::read_dir(thumbs_dir) else {
        return Ok((0, 0));
    };
    for entry in top.flatten() {
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_file() {
            look(entry, None);
            continue;
        }
        let bucket = entry.file_name().to_string_lossy().into_owned();
        if bucket.len() != 2 || !bucket.chars().all(|c| c.is_ascii_hexdigit()) {
            continue;
        }
        let Ok(files) = std::fs::read_dir(entry.path()) else {
            continue;
        };
        for f in files.flatten() {
            look(f, Some(&bucket));
        }
    }
    let mut removed = 0;
    let mut deferred = 0;
    for (id, entry) in candidates {
        let old_enough = entry
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| now.duration_since(t).ok())
            .is_some_and(|age| age >= min_age);
        if !old_enough {
            deferred += 1;
            continue;
        }
        // **消す直前に確かめ直す**（上の一覧は歩き始めの写し）。歩いている間に働き手が同じ名前で作り直して
        // 記録していれば、それは使われている絵（/code-review）。作業中なら触らない
        if is_active(id) {
            deferred += 1;
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let path = entry.path();
        let at_home = path
            .parent()
            .and_then(|p| p.file_name())
            .map(|b| b.to_string_lossy().into_owned())
            == Some(format!("{:02x}", (id % 256) as u8));
        if at_home && db.thumb_file_name(id)?.is_some_and(|n| n == name) {
            continue;
        }
        match std::fs::remove_file(&path) {
            Ok(()) => removed += 1,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(_) => deferred += 1,
        }
    }
    Ok((removed, deferred))
}

/// 捨てるサムネイルの控え（DB の `thumb_trash`）を片付ける。消すのは、その名前をどの行も使っていない
/// ファイルだけ——控えた後で同じ名前に作り直された（回した写真の作り直し）なら、ファイルは残して控えだけ外す。
/// 作業中の id は次の回へ回す。記録のパスの頭ではなく、今の置き場で名前を引く（データのフォルダを動かした
/// ポータブル版）。返り値は消したファイルの数
pub fn drain_thumb_trash(
    db: &mut Db,
    thumbs_dir: &Path,
    limit: usize,
    is_active: &dyn Fn(i64) -> bool,
) -> Result<usize, DbError> {
    let mut done = Vec::new();
    let mut removed = 0;
    // 見送った控えも片付けた控えも、外すのは最後なので表に残っている。読んだ数だけ先へ進む（先頭が作業中ばかり
    // でも、後ろが詰まらない）
    let mut offset = 0;
    'pages: while done.len() < limit {
        let batch = db.thumb_trash_batch(limit, offset)?;
        if batch.is_empty() {
            break;
        }
        offset += batch.len();
        for (recorded, id, _queued_ms) in batch {
            if is_active(id) {
                continue;
            }
            let recorded_path = Path::new(&recorded);
            let Some(name) = recorded_path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
            else {
                done.push(recorded);
                continue;
            };
            // 置き場の中の場所: `{2桁の16進}/{名前}`、古い平らな置き方なら直下
            let bucket = recorded_path
                .parent()
                .and_then(|p| p.file_name())
                .map(|b| b.to_string_lossy().into_owned())
                .filter(|b| b.len() == 2 && b.chars().all(|c| c.is_ascii_hexdigit()));
            let here = match &bucket {
                Some(b) => thumbs_dir.join(b).join(&name),
                None => thumbs_dir.join(&name),
            };
            // **書き手の順番を持ったまま確かめて消す**（PR の codex）。付け替えは書き手の順番の中で「記録→付け替え→
            // 確定」をするので、この中では付け替えの途中と入れ違わない: 見えるのは付け替えの前（古いファイル）か、
            // 確定した後（行がその名前を持つ＝使っている）のどちらか
            enum Outcome {
                Done(bool),
                Keep,
            }
            let outcome = db.holding_write_lock(|db| {
                let in_use = bucket.is_some()
                    && db
                        .thumb_file_name(id)
                        .ok()
                        .flatten()
                        .is_some_and(|n| n == name);
                if in_use {
                    return Outcome::Done(false);
                }
                match std::fs::remove_file(&here) {
                    Ok(()) => Outcome::Done(true),
                    Err(e) if e.kind() == std::io::ErrorKind::NotFound => Outcome::Done(false),
                    // 消せなかった（Windows で開かれている・置き場の媒体が外れた）。控えは残して次の回に試す——外すと
                    // 二度と拾わない（PR の codex）
                    Err(_) => Outcome::Keep,
                }
            })?;
            match outcome {
                Outcome::Done(deleted) => removed += usize::from(deleted),
                Outcome::Keep => continue,
            }
            done.push(recorded);
            if done.len() >= limit {
                break 'pages;
            }
        }
    }
    db.thumb_trash_done(&done)?;
    Ok(removed)
}

/// サムネイルの絵を 4x4 に縮めた色（RGB、上の行から [`crate::db::TINY_PX_LEN`] バイト）。一覧は絵が届くまで
/// タイルの地にこれを引き伸ばして敷く（pictkura-dev #76）。**縦横比は捨てる**——タイルは写真と同じ縦横比なので、
/// 4x4 をタイルいっぱいに伸ばせば元の配置に戻る
pub fn tiny_px(rgb: &image::RgbImage) -> Vec<u8> {
    image::imageops::thumbnail(rgb, 4, 4).into_raw()
}

/// 回す前の絵 `img` の中央を、写真の縦横比（表示の向きの `width`×`height`。向き 5〜8 は回す前に縦横が逆）に
/// 切る。寸法が分からない・比がほぼ同じ（2% 以内）ならそのまま
fn crop_to_aspect(
    img: &image::DynamicImage,
    width: i64,
    height: i64,
    orientation: u8,
) -> image::DynamicImage {
    if width <= 0 || height <= 0 || img.width() == 0 || img.height() == 0 {
        return img.clone();
    }
    let (aw, ah) = if (5..=8).contains(&orientation) {
        (height as f64, width as f64)
    } else {
        (width as f64, height as f64)
    };
    let (iw, ih) = (f64::from(img.width()), f64::from(img.height()));
    let want = aw / ah;
    let have = iw / ih;
    if (have / want - 1.0).abs() <= 0.02 {
        return img.clone();
    }
    let (cw, ch) = if have > want {
        ((ih * want).round().max(1.0), ih)
    } else {
        (iw, (iw / want).round().max(1.0))
    };
    let (cw, ch) = (cw as u32, ch as u32);
    img.crop_imm((img.width() - cw) / 2, (img.height() - ch) / 2, cw, ch)
}

/// 置いてあるサムネイルのファイルから [`tiny_px`] を作る（前の版で作ったサムネイルを埋める掃除役が使う）。
/// 読めなければ `None`
pub fn tiny_px_of_file(path: &Path) -> Option<Vec<u8>> {
    let img = image::open(path).ok()?;
    Some(tiny_px(&crate::resize::flatten_onto_white(&img)))
}

/// 一時ファイルに書いたサムネイルを、**行がまだ同じ版のときだけ**本当の名前へ付け替えて記録する（F1）。
///
/// 以前は本当の名前へ直接書いてから行を更新していた。作業の途中で行が新しくなる（回した・外で書き換えた）と、
/// 古い向きの絵が新しい行の絵として残り、URL は immutable なので直らなかった（2ゲート、2026-10-16）。
/// 版が変わっていたら一時ファイルを消し、古いサムネイルの掃除もしない
#[allow(clippy::too_many_arguments)]
fn publish_thumb(
    db: &mut Db,
    id: i64,
    record: &crate::MediaRecord,
    tmp: &Path,
    final_path: &Path,
    thumb_state: i64,
    thumb_bytes: Option<i64>,
    tiny: &[u8],
) -> Result<bool, ThumbError> {
    // **記録を書いてから付け替える**。付け替えの後で記録が失敗すると、取り消された行の裏で本当の名前の
    // ファイルだけが差し替わり、同じ URL の中身が変わる（PR のゲート2）。逆なら付け替えの失敗で記録も取り消せる。
    //
    // 付け替えた後の COMMIT の失敗（落ちた・ディスクが満杯）だけは取り消せない。それでも置いた絵は、
    // 書き込みロックの中で版が一致した**同じ中身の**絵である: 古い thumb_state の URL がより良い絵を返すか、
    // 行に記録の無いファイルが残るだけで、違う写真が出ることはない。行は後の可視の要求で作り直されうる
    // （PR #208 の codex。版ごとの名前にはしない）
    let published = db.guarded(id, record.version(), |db| {
        db.update_thumb_path(id, final_path, thumb_state, thumb_bytes)?;
        // 4x4 の色はサムネイルと同じ書き込みで置く。**飾りなので、置けなくてもサムネイルは止めない**
        // （置けなかった色は掃除役が後で埋める。PR #366 の /code-review）
        if let Err(e) = db.set_tiny(id, tiny) {
            crate::applog::note(&format!("tiny colours not written for {id}: {e}"));
        }
        std::fs::rename(tmp, final_path)?;
        Ok::<_, ThumbError>(())
    });
    match published {
        Ok(Some(())) => {
            if let Some(old) = &record.thumb_path {
                if old != final_path {
                    let _ = std::fs::remove_file(old);
                }
            }
            Ok(true)
        }
        Ok(None) => {
            let _ = std::fs::remove_file(tmp);
            Ok(false)
        }
        Err(e) => {
            let _ = std::fs::remove_file(tmp);
            Err(e)
        }
    }
}

/// 動画1件を処理する（第9部）。
///
/// 画像と違って**段階を分けない**。理由は2つ:
///
/// - コンテナ読み（`moov`）は画素を1バイトも読まないので、寸法・長さ・撮影日時は
///   ヘッダ読みと同じ速さで揃う（実測0.2ms）
/// - 絵はOSのサムネイル機構から借りる。自前で展開しないので、
///   「即席で出しておいて後から作り直す」意味が無い
///
/// OSが絵を出せなかったときはメタデータだけ書いて終わる。一覧には
/// 枠が出て絵の場所は空くが、**汎用アイコンで埋めるよりは良い**。
///
/// 絵の取得は画像と同じく**可視要求（`want_final`）まで待つ**。
/// OSに問い合わせると1本あたり190ms（Windowsのサムネイルキャッシュに
/// 載っていれば29ms）かかり、起動直後に全部やると数百本で数十秒動き続ける。
/// 段階B-3でやめたはずの「全件事前生成」がここだけ復活してしまう。
fn process_video(
    db: &mut Db,
    thumbs_dir: &Path,
    thumb_size: u32,
    id: i64,
    record: &crate::MediaRecord,
    want_final: bool,
) -> Result<ThumbOutcome, ThumbError> {
    let src = &record.path;
    let mut info = crate::video::read_info(src).unwrap_or_default();

    // コンテナから読めなかったぶんをOSのプロパティで補う（段階H）。
    // 自前のコンテナ読みが効かない相手が2種類ある:
    //
    // - **`.m2ts` / `.avi`** … MPEG-TS も RIFF も ISO-BMFF ではないので
    //   `read_info` が何も返せない。Shellは長さも寸法も返す
    //   （実測: 合成した m2ts で 10秒・1920x1080）
    // - **実体がクラウドにしか無い動画** … 開けないのでコンテナを読めていない。
    //   Shellは同期クライアントが置いたぶんだけを返すので、実体を落とさずに
    //   寸法と撮影日時が埋まる（長さは返らない。詳しくは `shell::metadata`）
    // コンテナの日時はファイルの中のメタデータ（[`TakenSource::Exif`]）、Shell の日時は OS（F2）
    let mut taken = TakenAt::tag(info.taken_at_ms, TakenSource::Exif);
    if info.width == 0 || taken.is_none() || info.duration_ms.is_none() {
        if let Some(meta) = crate::shell::metadata(src) {
            if info.width == 0 {
                info.width = meta.width;
                info.height = meta.height;
            }
            taken = taken.or(TakenAt::tag(meta.taken_at_ms, TakenSource::Os));
            info.duration_ms = info.duration_ms.or(meta.duration_ms);
        }
    }

    // それでも寸法が読めなければ0のまま。グリッドは既定の縦横比で並べる。
    // 動画は原本をそのまま配るので、プレビューの寸法は持たない
    // 動画は連写に入らない（dev #32）。「秒まで」と記録する
    let wrote = db.guarded(id, record.version(), |db| {
        db.update_metadata_shot(
            id,
            crate::db::Dimensions::original(i64::from(info.width), i64::from(info.height)),
            taken
                .or_else(|| TakenAt::tag(crate::namedate::guess_taken_at(src), TakenSource::Name))
                .or_else(|| Some(mtime_taken(record))),
            None,
            crate::db::Shot {
                subsec: Some(false),
                body_serial: None,
            },
        )?;
        db.update_duration(id, info.duration_ms)?;
        Ok::<_, ThumbError>(())
    })?;
    if wrote.is_none() {
        return Ok(ThumbOutcome::Stale);
    }

    // 自動パスはここまで。寸法が入ったので、一覧は枠を確保して並べられる
    if !want_final {
        return Ok(ThumbOutcome::MetadataOnly);
    }

    let Some(img) = crate::shell::thumbnail(src, thumb_size) else {
        // **ここを Ok で返してはいけない**。thumb_state は0のままなので、
        // 可視領域の通知（`thumb_state < 2` を投げ直す）が同じIDを拾い続け、
        // OSへの問い合わせ→media-updated→再投入 が延々回る。
        //
        // Err にすると ThumbQueue が失敗として数え、セッション内で
        // MAX_FAILURES 回で見切りをつける（壊れた画像と同じ扱い）。
        // 状態を0のまま残すのは意図的で、HEVCの拡張機能を後から入れた場合に
        // **次回起動で取り直せる**ようにするため
        return Err(ThumbError::Io(std::io::Error::other(
            "OSがこの動画のサムネイルを出せない（対応するデコーダが無い可能性）",
        )));
    };

    publish_os_thumb(db, thumbs_dir, thumb_size, id, record, &img)
}

/// OSから借りた絵（動画のコマ・クラウドにしか無い写真）を、そのまま本番のサムネイルとして置く
fn publish_os_thumb(
    db: &mut Db,
    thumbs_dir: &Path,
    thumb_size: u32,
    id: i64,
    record: &crate::MediaRecord,
    img: &image::DynamicImage,
) -> Result<ThumbOutcome, ThumbError> {
    let thumb = crate::resize::shrink_to_fit(img, thumb_size);
    let webp_path = thumb_path_for(thumbs_dir, id, "webp");
    ensure_parent(&webp_path)?;
    let rgb = crate::resize::flatten_onto_white(&thumb);
    let encoded = webp::Encoder::from_rgb(&rgb, rgb.width(), rgb.height()).encode(82.0);
    let tmp = write_temp_thumb(&webp_path, |p| Ok(std::fs::write(p, &*encoded)?))?;

    // OSから借りた絵がそのまま最終形なので、高品質（2）として記録する。
    // LRUの管理対象に入れておけば、増えすぎたときに消してもらえる
    if !publish_thumb(
        db,
        id,
        record,
        &tmp,
        &webp_path,
        2,
        Some(encoded.len() as i64),
        &tiny_px(&rgb),
    )? {
        return Ok(ThumbOutcome::Stale);
    }
    Ok(ThumbOutcome::Final)
}

/// 置き先のフォルダを作る。
///
/// 親が無いパス（`"a.webp"` のような相対名）は**断る**。置き先は必ずアプリが
/// 組み立てた絶対パスなのでここに来ることは無いが、黙って通すと
/// **カレントディレクトリに書く**ことになる——「落とさない」は
/// 「別の場所に置く」と同義ではない（ゲート1の指摘）。
fn ensure_parent(path: &Path) -> std::io::Result<()> {
    match path.parent() {
        Some(dir) if !dir.as_os_str().is_empty() => std::fs::create_dir_all(dir),
        _ => Err(std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            format!("置き先に親フォルダが無い: {}", path.display()),
        )),
    }
}

/// 1件分のサムネイル＋メタデータ処理（2段階）。
///
/// - 段階0→1: ヘッダ読みで幅・高さ、EXIF撮影日時をDBへ。埋め込みサムネイルが
///   あれば**即書き出して返す**（一覧の初期表示を最速にする）
/// - 段階1→2: フル画像をデコードし、Lanczos3で高品質サムネイルを生成して差し替える
///
/// `want_final` = false（バックグラウンドの自動パス）では高品質生成へ進まない:
/// 埋め込みサムネイルの無い画像（PNG・スクリーンショット等）をここでフルデコード
/// すると、全件事前生成をやめた意味（CPU・ディスク節約）が失われるため、
/// メタデータだけ書いて [`ThumbOutcome::MetadataOnly`] を返す。
/// 高品質は可視領域の要求（優先キュー経由、want_final = true）でのみ生成する。
pub fn process_one(
    db: &mut Db,
    thumbs_dir: &Path,
    thumb_size: u32,
    id: i64,
    want_final: bool,
) -> Result<ThumbOutcome, ThumbError> {
    let job = if want_final { Job::Visible } else { Job::Auto };
    process_one_job(db, thumbs_dir, thumb_size, id, job)
}

/// [`process_one`] を仕事の種類で呼ぶ。[`Job::Pregen`] は本番まで作るが、クラウドにしか無いファイルは開かない
pub fn process_one_job(
    db: &mut Db,
    thumbs_dir: &Path,
    thumb_size: u32,
    id: i64,
    job: Job,
) -> Result<ThumbOutcome, ThumbError> {
    let want_final = job != Job::Auto;
    let record = db.get_by_id(id)?.ok_or(ThumbError::NotFound(id))?;
    // 配り手が候補を読んでから、見えたタイルが先に本番を作った。作り直さない——作り直すと、利用者が見た絵を
    // 「まだ見ていない」に戻してしまう（上限で先に消える。PR #348 の /code-review）
    if job == Job::Pregen && record.thumb_state >= 2 {
        return Ok(ThumbOutcome::AlreadyBuilt);
    }
    let src = &record.path;

    // 実体がクラウドにしか無いファイルは、**開いた瞬間にダウンロードが走る**。
    // 起動直後の自動パスがこれを片端から開くと、ユーザーが何もしていないのに
    // 数GBの通信とディスク消費が始まる（実測: ライブラリ内のHEIC 3322枚のうち
    // 94%がクラウドのみだった）。自動パスでは触らず、ユーザーがその場所を
    // 実際に見たとき（可視要求 = want_final）に初めて取りに行く。
    // Windowsのサムネイルキャッシュも同じ理由でオフライン属性のファイルを飛ばす。
    //
    // 代償: 幅・高さ・撮影日時が埋まらないので、一覧では既定の縦横比で並び、
    // 日付は `COALESCE(taken_at_ms, mtime_ms)` の mtime になる。可視要求で
    // 実物を読んだ瞬間に撮影日へ直るため、**タイルが別の日へ移ることがある**。
    // 同期クライアント経由のmtimeは撮影日に近いことが多く実害は小さいが、
    // Windows は下で Shell から素性を借りるので、この代償はほぼ消えている
    // 前もって作る仕事（[`Job::Pregen`]）も開かない——利用者はまだ見ていない（2026-11-18 利用者）
    //
    // **見えたタイルも開かない**（Windows。2026-12-02 利用者「サムネイルだけなら落としてほしくない」、
    // pictkura-dev #59）。絵は OneDrive がエクスプローラーに渡すものを Shell から借りる。落としてよいのは
    // 利用者が写真を大きく開いたときだけ。ほかの OS はまだ借りる道が無いので、見えたら今までどおり開く
    let cloud_only = crate::cloud::is_cloud_only_path(src);
    if cloud_only && (job != Job::Visible || CLOUD_THUMBS_FROM_OS) {
        // 絵は諦めるが、**素性はOSが持っている**（段階H）。同期クライアントが
        // 置いたぶんだけが返るので、ここで問い合わせても
        // 1バイトも落ちない（根拠は `shell::metadata` の説明。長さだけが
        // 返らない＝コンテナを解釈するハンドラが動いていない）。実測ではクラウドのみのHEIC・MOVでも
        // 寸法と撮影日時が返り、上の「並びがmtimeに落ちる」代償がほぼ消える。
        //
        // 一度埋まれば `width` が入るので次の起動からは聞き直さない。
        // Shellも何も持っていないファイルだけは毎回聞くことになるが、
        // 1件あたり20ms程度で、キューに載るのは起動時の1回きり
        // `taken_at_ms == mtime_ms` も「読めなくて落ちた」印なので拾い直す。
        // これが無いと、一度実体が落ちてきた後に同期クライアントへ戻された
        // ファイル（Storage Sense等）が、寸法も日時も入っているせいで
        // 永久にこの門を素通りする（段階H-2）
        if record.width.is_none() || !record.taken_at_is_real() {
            let mut meta = crate::shell::metadata(src).unwrap_or_default();
            // OSも知らないならファイル名に聞く（段階H-2）。開かずに済む点は同じ
            let taken = TakenAt::tag(meta.taken_at_ms, TakenSource::Os)
                .or_else(|| TakenAt::tag(crate::namedate::guess_taken_at(src), TakenSource::Name));
            meta.taken_at_ms = taken.map(|t| t.ms);
            if !meta.is_empty() {
                let wrote = db.guarded(id, record.version(), |db| {
                    db.update_shell_metadata(
                        id,
                        i64::from(meta.width),
                        i64::from(meta.height),
                        taken,
                    )?;
                    if meta.duration_ms.is_some() {
                        db.update_duration(id, meta.duration_ms)?;
                    }
                    Ok::<_, ThumbError>(())
                })?;
                if wrote.is_none() {
                    return Ok(ThumbOutcome::Stale);
                }
            }
        }
        if job != Job::Visible {
            return Ok(ThumbOutcome::Deferred);
        }
        // 素性を書いたので行の版が進んでいることがある。置くときの照合は読み直した行で
        let record = db.get_by_id(id)?.ok_or(ThumbError::NotFound(id))?;
        return match crate::shell::cloud_thumbnail(&record.path, thumb_size) {
            crate::shell::CloudThumb::Ready(img) => {
                publish_os_thumb(db, thumbs_dir, thumb_size, id, &record, &img)
            }
            crate::shell::CloudThumb::Pending => Ok(ThumbOutcome::CloudPending),
            // 失敗として数える（3回でこの起動の間は頼まない）。タイルは枠のまま、大きく開けば落ちてくる
            crate::shell::CloudThumb::Unavailable => Err(ThumbError::Io(std::io::Error::other(
                "OSがクラウドにしか無いファイルのサムネイルを出せない",
            ))),
        };
    }

    // 動画は画素の道が根本的に違う（第9部）。EXIFも無いので、
    // コンテナを読んで寸法・長さ・撮影日時を取り、絵はOSから借りる
    if crate::video::is_video_path(src) {
        return process_video(db, thumbs_dir, thumb_size, id, &record, want_final);
    }

    // ここで要るのは**サムネイル1枚ぶんの絵**であって原寸ではない。
    // [`read_exif`]（長辺1600を要求）で来ると、原寸プレビューを探して
    // ファイル全体を読む段まで降りてしまう——小さいプレビューしか持たない社
    // （Minolta MRW・Sony SRF・Phase One IIQ 等）はその先に大きい絵が無いので、
    // タイル1枚ごとに最大128MBを読んで空振りする。クラウドにしか実体が無い
    // ファイルなら**丸ごとハイドレート**にもなる（ゲート2のP2）。
    // 原寸が要るのはビューア（[`raw_display_jpeg`]）だけ
    //
    // **一度「絵は無い」と分かった行では、そもそも探さない。**
    // 印（[`THUMB_STATE_NO_PREVIEW`]）が付いてもこの行が投げ直されるのは、
    // 寸法の申告を持たないRAWだと `width` が埋まらず
    // [`Db::ids_missing_metadata`] が起動のたびに拾うため。素通りさせると
    // **毎回ファイル全体を読み直して空振りする**。素性の直しは続ける
    let marked_without_preview = record.thumb_state == THUMB_STATE_NO_PREVIEW;
    let (exif_data, readable) = if marked_without_preview {
        read_exif_checked(src, Want::MetaOnly)
    } else {
        read_exif_for_preview_checked(src, thumb_size)
    };
    // **絵が作れないことと、素性が分からないことは別。**
    //
    // ここを `?` で抜けると、読めているEXIF（撮影日時・カメラ・原寸の申告）ごと
    // 捨てて、下の `update_metadata` に届かない。すると撮影日がNULLのまま
    // `COALESCE(taken_at_ms, mtime_ms)` が mtime を拾い、**取り込んだ日の束に並ぶ**。
    // カメラの絞り込みからも消える（`camera_id` のNULLは「未確認」の意味）。
    //
    // 踏むのはプレビューを持たないRAW（CinemaDNG等）と、HDR PQのCR3を
    // 起こせない環境。**macOSで実物を動かして気付いたが、OS固有ではない**
    // ——手元にプレビューの無いRAWがあればWindowsでも同じことが起きる。
    let (prev_w, prev_h) = match preview_dimensions(src, &exif_data) {
        Ok(size) => size,
        Err(err) => {
            if !record_metadata_without_preview(db, id, &record, src, &exif_data, readable)? {
                return Ok(ThumbOutcome::Stale);
            }
            // **「今回は作れなかった」と「この先も作れない」は別。**
            //
            // 探索がファイルを最後まで見たうえで空振りしたときだけ、
            // 二度と開かない印を残す（[`THUMB_STATE_NO_PREVIEW`]）。読めなかった
            // だけの行や、HEVCのデコーダを後から入れれば絵が出る行には付けない
            // ——[`crate::raw::PreviewSearch::exhausted`] がそこを分けている。
            //
            // 印を付けたら `Err` では返さない。失敗として数える意味が無いうえ、
            // 可視のたびに投げ直される行でもなくなる
            if marked_without_preview {
                return Ok(ThumbOutcome::NoPreview);
            }
            if readable && exif_data.preview_exhausted {
                let wrote = db.guarded(id, record.version(), |db| {
                    db.update_thumb_state(id, THUMB_STATE_NO_PREVIEW)?;
                    Ok::<_, ThumbError>(())
                })?;
                return Ok(if wrote.is_some() {
                    ThumbOutcome::NoPreview
                } else {
                    ThumbOutcome::Stale
                });
            }
            return Err(err);
        }
    };
    // **原本の寸法は別物**。RAWで配信するのは埋め込みプレビューなので、
    // 原本（6000x4000）とプレビュー（1620x1080）の両方をDBへ書く。
    // 申告がプレビューより小さいときは信じない——申告を読み違えたか、
    // 原寸プレビューを持つ社（Samsung SRW）で丸め違いが出たときに、
    // 記録が実物より小さくなるのを防ぐ
    let (orig_w, orig_h) = exif_data
        .original
        .filter(|(w, h)| *w >= prev_w && *h >= prev_h)
        .unwrap_or((prev_w, prev_h));
    // RAWは埋め込みプレビューが「表示用の絵」そのもの。即席として書き出すと
    // フルサイズJPEG（数MB）がサムネイル置き場に溜まるので、最初から縮小して作る
    let is_raw = crate::raw::is_raw_path(src);
    // HEIFも元ファイルをWebViewが描けない。サムネイルを作らないと一覧に何も出ない。
    // AVIFはブラウザが描けるので、ここではHEIFだけを「一覧に何も出せない形式」
    // として扱う。デコーダを同梱した後（段階G-6）もこの線引きは変えない:
    // AVIFまで含めると、起動直後の背景パスで全AVIFを展開してしまい、
    // 段階B-3のオンデマンド化が効かなくなる（展開は可視要求まで待つ）
    let is_heif = crate::heif::is_heif_path(src);
    let dims = recorded_dimensions(
        is_raw,
        readable,
        (orig_w, orig_h),
        (prev_w, prev_h),
        exif_data.orientation,
    );
    // 連写の材料（dev #32）も**撮影日時と同じ1回で**書く（[`shot_of`]）。別の書き込みにすると、
    // 読めなかった回に時刻だけが秒止まりへ書き換わり、「秒未満あり」が残った（#158 のゲート2）
    let taken = {
        // EXIF → OSのプロパティ → 名前 → mtime（段階H-2）。`or_else` なので
        // EXIFで決まればOSには聞きに行かない。
        //
        // **OSを挟むのが要点**。XMPにしか撮影日を持たない書き出し（Lightroom・
        // Google フォト）は `read_exif` が何も返さないが、Shellのハンドラは読める。
        // ここを飛ばすと、背景の門がOSから正しい日付を入れた後で、可視要求の
        // この経路が mtime で**上書きし直してしまう**（タイルが同期日へ飛ぶ）
        //
        // 出どころも一緒に書く（F2）。mtime まで落ちたら、前に mtime で埋めた値を保つ（[`mtime_taken`]）
        TakenAt::tag(exif_data.taken_at_ms, TakenSource::Exif)
            .or_else(|| {
                TakenAt::tag(
                    crate::shell::metadata(src).and_then(|m| m.taken_at_ms),
                    TakenSource::Os,
                )
            })
            .or_else(|| TakenAt::tag(crate::namedate::guess_taken_at(src), TakenSource::Name))
            .or_else(|| Some(mtime_taken(&record)))
    };
    let wrote = db.guarded(id, record.version(), |db| {
        db.update_metadata_shot(
            id,
            dims,
            taken,
            exif_data.camera.as_deref(),
            shot_of(&exif_data),
        )?;
        Ok::<_, ThumbError>(())
    })?;
    if wrote.is_none() {
        return Ok(ThumbOutcome::Stale);
    }

    // SVGはブラウザがそのまま描けるので、サムネイルを作らない。
    // 一覧にも原本を配れば足りるうえ、拡大しても劣化しない。
    //
    // ここで**終わった印**（THUMB_STATE_NOT_NEEDED）を付けるのが要点。
    // 可視領域の通知は `thumb_state < 2` の行を投げ直すので、0のままだと
    // スクロールのたびにファイルを開き直してDBへ書き続ける（無限に繰り返す）
    if crate::svg::is_svg_path(src) {
        let wrote = db.guarded(id, record.version(), |db| {
            db.update_thumb_state(id, THUMB_STATE_NOT_NEEDED)?;
            Ok::<_, ThumbError>(())
        })?;
        return Ok(if wrote.is_some() {
            ThumbOutcome::NotNeeded
        } else {
            ThumbOutcome::Stale
        });
    }

    // 旧配置（フラット/旧拡張子）のサムネイルの掃除は [`publish_thumb`] が、付け替えが通ったときだけする

    // 段階1(HEIF): iPhoneのHEICは主画像とは別に**小さいHEVCのサムネイル**を持つ。
    // JPEGではないのでバイト列のままでは使えないが、小さいまま展開すれば
    // 主画像を展開するより速い（実測 148ms 対 455ms）。
    // 展開済みなので再エンコードは避けられず、そのままWebPで書く
    // 前もって作る仕事は即席を飛ばして本番へ（即席を書いて返すと、同じファイルを次の周でもう一度開いて解く）
    if record.thumb_state == 0 && is_heif && job != Job::Pregen {
        if let Some(img) = crate::heif::decode_thumbnail(src) {
            let webp_path = thumb_path_for(thumbs_dir, id, "webp");
            ensure_parent(&webp_path)?;
            let rgb = crate::resize::flatten_onto_white(&img);
            let encoded = webp::Encoder::from_rgb(&rgb, rgb.width(), rgb.height()).encode(82.0);
            let tmp = write_temp_thumb(&webp_path, |p| Ok(std::fs::write(p, &*encoded)?))?;
            // 即席（state=1）なので、可視になったら主画像から作り直す
            if !publish_thumb(db, id, &record, &tmp, &webp_path, 1, None, &tiny_px(&rgb))? {
                return Ok(ThumbOutcome::Stale);
            }
            return Ok(ThumbOutcome::Provisional);
        }
    }

    // 段階1: まだサムネイルが無ければ、埋め込みサムネイルを即席として書き出す（爆速パス）。
    // EXIF埋め込みJPEGは再エンコードせずそのまま書く（デコード回避）ため拡張子はjpg
    if record.thumb_state == 0 && !is_raw && !is_heif && job != Job::Pregen {
        if let Some(bytes) = &exif_data.thumbnail {
            if let Ok(embedded) = image::load_from_memory(bytes) {
                let jpg_path = thumb_path_for(thumbs_dir, id, "jpg");
                ensure_parent(&jpg_path)?;
                // 写真の縦横比に切ってから 4x4 に縮め、回す（回した後の向きで並べる。4x4 を回すだけなので安い）。
                // 埋め込みの絵は 4:3 の枠に 3:2 の写真を入れ、上下に黒い帯を持つことが多い——切らないと地の
                // 上下が黒くなる（PR #366 の /code-review）
                let tiny = tiny_px(
                    &apply_orientation(
                        crop_to_aspect(&embedded, dims.width, dims.height, exif_data.orientation)
                            .thumbnail_exact(4, 4),
                        exif_data.orientation,
                    )
                    .to_rgb8(),
                );
                let tmp = write_temp_thumb(&jpg_path, |p| {
                    if exif_data.orientation == 1 {
                        std::fs::write(p, bytes)?;
                    } else {
                        let rotated = apply_orientation(embedded, exif_data.orientation);
                        let mut out = std::io::BufWriter::new(std::fs::File::create(p)?);
                        let encoder =
                            image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 85);
                        rotated.to_rgb8().write_with_encoder(encoder)?;
                        use std::io::Write as _;
                        out.flush()?;
                    }
                    Ok(())
                })?;
                if !publish_thumb(db, id, &record, &tmp, &jpg_path, 1, None, &tiny)? {
                    return Ok(ThumbOutcome::Stale);
                }
                return Ok(ThumbOutcome::Provisional);
            }
        }
    }

    // 自動パス（want_final = false）はここまで: 高品質生成は可視要求まで保留。
    // ただしRAWは、埋め込みプレビューのデコード1回で済むうえ、
    // これを作らないと一覧に何も出せない（元ファイルはWebViewが表示できない）ので進む。
    // HEIFも同じ理由で進む（ここへ来るのは埋め込みサムネイルが取れなかったときだけ）
    if !want_final && !is_raw && !is_heif {
        return Ok(ThumbOutcome::MetadataOnly);
    }

    // 段階2: フル画像から高品質サムネイルを生成する。
    // 大きい画像はまず高速に2倍サイズへ落とし、仕上げにLanczos3でシャープに縮小する
    let img = source_image(src, &exif_data, Some(thumb_size))?;
    let (iw, ih) = (img.width(), img.height());
    let thumb = if iw.max(ih) <= thumb_size {
        img // 元がサムネイルより小さい: 拡大はしない
    } else {
        // 目標の3倍より大きいまま仕上げると、Lanczos3の窓が広がって重いうえ
        // 細かい模様に縞が出る。先に面積平均でざっと落としてから仕上げる。
        // JPEGとAVIFは展開の時点で目標付近まで落ちているので通らない。
        // HEIFはOSのデコーダに大きさを指定できず原寸で返るので、ここを通る
        let pre = if iw.max(ih) > thumb_size * 3 {
            let (pw, ph) = crate::resize::fit_within(iw, ih, thumb_size * 2);
            crate::resize::box_filter(&img, pw, ph)
        } else {
            img
        };
        let (tw, th) = crate::resize::fit_within(pre.width(), pre.height(), thumb_size);
        crate::resize::lanczos3(&pre, tw, th)
    };

    // WebP(lossy)で書く: JPEG比でほぼ半分の容量（100万枚で数十GBの差になる）
    let webp_path = thumb_path_for(thumbs_dir, id, "webp");
    ensure_parent(&webp_path)?;
    let rgb = crate::resize::flatten_onto_white(&apply_orientation(thumb, exif_data.orientation));
    let encoded = webp::Encoder::from_rgb(&rgb, rgb.width(), rgb.height()).encode(82.0);
    let tmp = write_temp_thumb(&webp_path, |p| Ok(std::fs::write(p, &*encoded)?))?;

    // 高品質サムネイルはLRUキャッシュ管理対象: サイズを記録する（段階B-3）
    if !publish_thumb(
        db,
        id,
        &record,
        &tmp,
        &webp_path,
        2,
        Some(encoded.len() as i64),
        &tiny_px(&rgb),
    )? {
        return Ok(ThumbOutcome::Stale);
    }
    Ok(ThumbOutcome::Final)
}

/// 「サムネイルは要らない」印（SVGのように原本をそのまま出せる形式）。
///
/// 2（高品質生成済み）より大きくすることで、
/// - 可視領域の再投入（`thumb_state < 2`）に入らない
/// - LRUの削除対象（`thumb_state = 2`）にも入らない
///
/// の両方を満たす。原本をサムネイル置き場と誤認して消す事故を避けるため、
/// `thumb_path` は書かない。
pub const THUMB_STATE_NOT_NEEDED: i64 = 3;

/// 「この行に絵は無い」印（**ファイルを最後まで探して**プレビューが1枚も
/// 無かったRAW）。
///
/// [`THUMB_STATE_NOT_NEEDED`] と同じく2より大きいので、可視領域の再投入
/// （`thumb_state < 2`）にもLRUの削除対象（`thumb_state = 2`）にも入らない。
/// **別の値にしてあるのは意味が違うから**——あちらは「原本をそのまま一覧へ出せる」
/// （SVG）で、こちらは**出せる絵が無い**（枠だけ出る）。
///
/// **印が要るのは値段のため。** この印が無いと、絵を持たない大きいRAWは
/// スクロールで可視になるたびに [`crate::raw::search_embedded_preview`] の
/// 最後の段へ落ち、**1枚ごとに最大128MBを読んで空振りする**。
/// ファイルが変われば [`Db`] が `thumb_state` を0へ戻すので、
/// 差し替えられた行はここから自然に抜ける
pub const THUMB_STATE_NO_PREVIEW: i64 = 4;

/// 同一IDの処理失敗をこの回数まで許容する（超えたら以後の投入を無視する）。
/// 壊れた画像が可視領域にあると、UIの可視通知のたびに再投入されて
/// フルデコード失敗を延々繰り返すため、セッション内で見切りをつける。
const MAX_FAILURES: u32 = 3;

/// 見えたタイルのクラウドにしか無い写真を、開かずに OS から借りるか（[`process_one_job`]）。道が在るのは Windows だけ
const CLOUD_THUMBS_FROM_OS: bool = cfg!(windows);

/// OS が「作っている途中」と答えた写真を頼み直すまでの間（[`ThumbQueue::retry_later`]）。spike では 1 秒で
/// ほぼ届き、PNG は数分かかった。合わせて約1分で諦めて失敗として数える
const CLOUD_RETRY_DELAYS_MS: [u64; 7] = [500, 1_000, 2_000, 4_000, 8_000, 15_000, 30_000];

/// 優先の列（原寸を解いて本番を作る仕事）の長さの上限。画面と前後の控え（4K のいちばん小さいタイルで数百枚）は
/// 収まり、帯を速く送ったときの通り過ぎた写真は残さない長さ
const PRIORITY_MAX: usize = 512;

/// 可視領域優先のジョブキュー。
struct QueueState {
    /// 優先ジョブ（可視領域のID）。先頭から処理され、高品質生成まで行う
    priority: VecDeque<i64>,
    /// 通常ジョブ（バックグラウンドの自動パス）。メタデータ＋即席まで
    pending: VecDeque<i64>,
    /// キュー内のID（重複投入防止）
    queued: HashSet<i64>,
    /// ワーカーが処理中のID。complete()まで再投入を防ぎ、
    /// 同一サムネイルファイルへの並行書き込みを避ける
    processing: HashSet<i64>,
    /// ID別の処理失敗回数（壊れた画像の無限リトライ防止。セッション内のみ）
    failures: HashMap<i64, u32>,
    /// **新しく読む写真**（まだサムネイルの無い行）として積まれた id。済んだら外す（pictkura-dev #64 の「残り n枚」）
    fresh: HashSet<i64>,
    /// **前もって作る列**（設定「サムネイルを自動生成」）。いちばん後ろ——優先の列も自動の列も空のときだけ取る
    pregen: VecDeque<i64>,
    /// 前もって作る仕事のうち処理中の id。同時に走らせる数を [`QueueState::pregen_limit`] までに抑える
    /// （働き手を全部取ると、見えたタイルの仕事が1枚ぶん待たされる）
    pregen_running: HashSet<i64>,
    pregen_limit: usize,
    /// 前もって作ろうとして作らなかった id（クラウドにしか無い・絵が無い・失敗）。この起動の間は配り直さない
    pregen_skip: HashSet<i64>,
    /// 画面から去ったので優先の列から自動の列へ降ろした id（[`ThumbQueue::demote`]）。読み終えた写真なので、また
    /// 見えたら優先の列へ戻す（自動の列に居ても「未読」とは見なさない）。取り出されたら外す
    demoted: HashSet<i64>,
    /// OS が「作っている途中」と答えた、クラウドにしか無い写真（[`ThumbQueue::retry_later`]）。時刻が来たら優先の列へ戻す
    later: Vec<(std::time::Instant, i64)>,
    /// 上の頼み直しの回数。絵が届くか、諦めるか、画面から去ったら外す
    later_tries: HashMap<i64, u32>,
    shutdown: bool,
}

impl QueueState {
    fn blocked(&self, id: i64) -> bool {
        self.failures.get(&id).copied().unwrap_or(0) >= MAX_FAILURES
    }

    /// 頼み直す時刻の来た写真を優先の列へ戻す。処理中のものは待たせる（次の周で戻す）。
    /// 返すのは、まだ時刻の来ていない中でいちばん早い時刻
    fn promote_due(&mut self, now: std::time::Instant) -> Option<std::time::Instant> {
        let mut next: Option<std::time::Instant> = None;
        let mut i = 0;
        while i < self.later.len() {
            let (at, id) = self.later[i];
            if at > now || self.processing.contains(&id) {
                // 時刻は来たが処理中: 少し置いて見直す。過ぎた時刻を返すと、眠らずに回り続ける（PR #384 の /code-review）
                let at = at.max(now + std::time::Duration::from_millis(100));
                next = Some(next.map_or(at, |n| n.min(at)));
                i += 1;
                continue;
            }
            self.later.swap_remove(i);
            if self.blocked(id) || self.priority.contains(&id) {
                continue;
            }
            // 自動の列に居たら優先の列へ移す（自動の列はクラウドにしか無い写真の絵を作らない）
            self.pending.retain(|&p| p != id);
            self.pregen.retain(|&p| p != id);
            self.queued.insert(id);
            self.priority.push_back(id);
        }
        next
    }
}

struct QueueInner {
    state: Mutex<QueueState>,
    cvar: Condvar,
}

#[derive(Clone)]
pub struct ThumbQueue {
    inner: Arc<QueueInner>,
}

impl Default for ThumbQueue {
    fn default() -> Self {
        Self::new()
    }
}

/// ジョブを終え、作業の間に行が新しくなっていたら積み直す（F1）。
///
/// 走査は行を初期化してから積むが、処理中の id は積めない（[`ThumbQueue::enqueue`] が捨てる）。
/// 作業が最後の書き込みを終えた後に初期化が来ると、`Stale` にもならず行が空のまま残る。そこで
/// **`complete` の後で**版を読み比べる: それより前の初期化はここで見え、後の初期化は走査の積み込みが
/// 拾う。「処理中に積まれた」を印にすると、取りこぼしを拾い直すだけの一括の積み込みでも重い
/// RAW を解き直すので、印ではなく版で決める（PR #208 の codex）。
///
/// **先頭へは割り込ませない**——書き換えが続くファイル（同期中・テザー撮影）が、見えているタイルの
/// 前に何度も入り込む。見えていれば、次の可視の知らせが引き上げる（PR のゲート2）
///
/// `before` は `pop` の直後に読む。`process_one` が行を読むまでの間に初期化が来ると、作業は新しい行で
/// 正しく済んだのに、ここで「変わった」と見てもう1回解く。まれで1回きりなので許す（PR のゲート2）
fn finish_job(
    queue: &ThumbQueue,
    db: &Db,
    id: i64,
    before: Option<crate::RowVersion>,
    stale: bool,
) {
    let changed = match (before, db.version_of(id)) {
        (Some(b), Ok(Some(now))) => b != now,
        _ => false,
    };
    if stale || changed {
        // 積み直す。**新しい写真の印は残す**——まだ読み終えていない（pictkura-dev #64 のゲート2）
        queue.requeue(id);
    } else {
        queue.complete(id);
    }
}

/// 前もって作った仕事の後始末（[`Job::Pregen`]）。
///
/// - 本番ができた: 「まだ見ていない」にする（上限を超えたら、見た絵より先に消える）
/// - 即席だけ書いた・作業中に行が変わった: 何もしない。行はまだ本番が無いので、配り手の次の周がもう一度配る。
///   **即席を「見送り」にしてはいけない**——サムネイルの無い行（「作り直す」の後・上限で消えた後）は、埋め込みの
///   サムネイルがあると本番の前に必ず即席で1回返る。見送ると、その写真はこの起動の間ずっと作られない
/// - それ以外（クラウドにしか無い・絵が無い・失敗）: この起動の間は配り直さない
fn pregen_settle(
    queue: &ThumbQueue,
    db: &mut Db,
    id: i64,
    result: &Result<ThumbOutcome, ThumbError>,
) {
    match result {
        Ok(ThumbOutcome::Final) => {
            let _ = db.mark_thumb_unviewed(id);
        }
        Ok(ThumbOutcome::Provisional | ThumbOutcome::Stale | ThumbOutcome::AlreadyBuilt) => {}
        _ => queue.skip_pregen(id),
    }
}

impl ThumbQueue {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(QueueInner {
                state: Mutex::new(QueueState {
                    priority: VecDeque::new(),
                    pending: VecDeque::new(),
                    queued: HashSet::new(),
                    processing: HashSet::new(),
                    failures: HashMap::new(),
                    fresh: HashSet::new(),
                    pregen: VecDeque::new(),
                    pregen_running: HashSet::new(),
                    pregen_limit: 1,
                    pregen_skip: HashSet::new(),
                    demoted: HashSet::new(),
                    later: Vec::new(),
                    later_tries: HashMap::new(),
                    shutdown: false,
                }),
                cvar: Condvar::new(),
            }),
        }
    }

    /// ポイズニングされていてもロックを取得する（パニックの連鎖を防ぐ）。
    fn lock_state(&self) -> std::sync::MutexGuard<'_, QueueState> {
        self.inner.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// ジョブを末尾に追加する（キュー済み・処理中・失敗上限超えのIDは無視）。
    pub fn enqueue(&self, ids: &[i64]) {
        let mut state = self.lock_state();
        for &id in ids {
            if state.blocked(id) {
                continue;
            }
            if !state.processing.contains(&id) && state.queued.insert(id) {
                state.pending.push_back(id);
            } else if let Some(at) = state.pregen.iter().position(|&p| p == id) {
                // 前もって作る列で待っていた写真に、素性の読み直しが来た（ファイルが変わった）。自動の列へ移す——
                // 残すと読み直しが前もって作る速さでしか進まず、一時停止で列ごと捨てると読み直しも消える
                // （PR #348 の /code-review）
                state.pregen.remove(at);
                state.pending.push_back(id);
            }
        }
        drop(state);
        self.inner.cvar.notify_all();
    }

    /// 可視領域のIDを最優先で積む。**キューに無ければ、ここで入れる。**
    /// 優先キューのジョブは高品質生成まで行う（段階B-3のオンデマンド経路）。
    ///
    /// **投入と引き上げを分けてはいけない**（dev #22）。[`Self::enqueue`] は
    /// 最後にロックを放してから `notify_all` するので、呼び出し側が続けて
    /// これを呼んでも、**起きたワーカーが先にロックを取って `pending` から
    /// そのIDを取ってしまう**。取られた側は自動パス（`want_final = false`）
    /// なので、埋め込みサムネイルを持たないJPEG/PNGは
    /// [`ThumbOutcome::MetadataOnly`] で絵を書かずに終わり、`thumb_state` は
    /// 0のまま残る——可視要求は毎回同じ競争をして、**負けるあいだ絵が出ない**。
    /// ワーカーが暇なときほど負ける（起こした相手がすぐ走れる）ので、
    /// **1〜2枚だけ足したときに当たり、大量に足したときは当たらない**。
    /// Windows実機で140〜355秒の停止として観測した。macOSでは同じ手順で
    /// 出ない——どちらが先にロックを取るかはOSの寝起きの作り次第で、
    /// **手元で出ないことは直さない理由にならない**。
    ///
    /// 積むのも上げるのも**1回のロックの中**で行い、`notify_all` は最後の1回だけ。
    pub fn prioritize(&self, ids: &[i64]) {
        let mut state = self.lock_state();
        // OS が「作っている途中」と答えて待っている写真は、待ちの列に置いたまま（時刻が来たら [`QueueState::promote_due`]
        // が戻す）。一覧は行が変わるたびに見えている写真を頼み直すので、ここで拾うと待たずに OS を叩き、
        // 頼み直しの回数を数秒で使い切る（PR #384 の /code-review）
        let waiting: HashSet<i64> = state.later.iter().map(|&(_, id)| id).collect();
        let target: HashSet<i64> = ids
            .iter()
            .copied()
            .filter(|id| !waiting.contains(id))
            .collect();
        let ids: Vec<i64> = ids
            .iter()
            .copied()
            .filter(|id| !waiting.contains(id))
            .collect();
        let ids = ids.as_slice();
        // 自動の列で順番を待っている（＝働き手がまだ読んでいない）写真。下で素性を先に読ませる。降ろすついでに拾う。
        // 画面から去って降ろした写真（`demoted`）は読み終えているので、未読には数えない
        let mut unread: HashSet<i64> = HashSet::new();
        let st = &mut *state;
        st.pending.retain(|id| {
            let hit = target.contains(id);
            if hit && !st.demoted.contains(id) {
                unread.insert(*id);
            }
            !hit
        });
        for id in &target {
            st.demoted.remove(id);
        }
        state.priority.retain(|id| !target.contains(id));
        // 前もって作る列で待っていた写真は、見えたので優先の列へ移す（下で載せ直す）
        state.pregen.retain(|id| !target.contains(id));
        // 積み直すぶんは「キュー内」からいったん降ろす。下で載せたものだけが戻る。
        // **降ろしたまま積まないIDを残さないこと**——`queued` に居るのに列に
        // 居ないIDが出来ると、[`Self::enqueue`] の重複防止に永久に弾かれて、
        // そのIDだけ二度とサムネイルが作られなくなる
        state.queued.retain(|id| !target.contains(id));
        // 表示順（引数順）を保って先頭へ
        for &id in ids.iter().rev() {
            // **処理中のIDは積み直さない**。同じサムネイルファイルへ2本が
            // 書きに行く。自動パスとして走っている最中なら、それが終わった後の
            // 要求で載せ直せばよい（可視である限り要求は繰り返し来る）。
            // 失敗が上限に達したIDを載せないのも [`Self::enqueue`] と同じ
            if state.blocked(id) || state.processing.contains(&id) {
                continue;
            }
            if !state.queued.insert(id) {
                continue;
            }
            // **自動の列で順番を待っている写真（まだ読んでいない）は、素性（撮影日・寸法）を先に読む。** 原寸を解くのは、
            // 日付が分かって本当の場所に並んでからでよい。新しいライブラリでは撮影日の分からない写真が
            // ファイルの日付（コピーした今日）で一覧の先頭に固まり、見えた写真を原寸から作る→日付が分かって
            // 去る→次の写真が見える、を繰り返して**全部を原寸から作っていた**（win2: 3万枚で約220秒。帯で
            // 下へ逃げると素性だけになり約20秒）。自動の列の先頭へ積み、済めば `media-updated` で
            // タイルが問い直し、まだ見えていれば今度は本番を作る。印（`fresh`）ではなく列で見る——監視が足した
            // 写真や、読み途中で再起動した後の写真も、自動の列に居るので同じ扱いになる（/code-review）。
            // いまは未読の写真は一覧の末尾の「読み込み中」の束に居る（`db::UNREAD_DAY_KEY`）ので先頭には固まらないが、
            // 末尾まで送って未読の束を見たときに同じことが起きる
            if unread.contains(&id) {
                state.pending.push_front(id);
            } else {
                state.priority.push_front(id);
            }
        }
        // **優先の列は長くしない。** 一覧のタイルは要求のたびに1枚ずつ先頭へ押すので、帯で端から端まで送ると、
        // 通り過ぎただけの写真が数千枚、原寸を解く仕事として残る（「開いた時だけ作る」に反する）。古い側
        // （いちばん前に押されたもの）から自動の列の末尾へ降ろす——素性だけ読まれ、まだ画面にあれば
        // タイルの問い直しか `set_visible_priority` がまた押す
        while state.priority.len() > PRIORITY_MAX {
            let Some(id) = state.priority.pop_back() else {
                break;
            };
            // 優先の列に居たのは読み終えた写真——また見えたら未読扱いせず優先の列へ戻す（[`Self::demote`] と同じ）
            state.demoted.insert(id);
            state.pending.push_back(id);
        }
        drop(state);
        self.inner.cvar.notify_all();
    }

    /// 次のジョブを取り出す（[`Self::pop_job`]）。bool は「高品質生成まで行う」か（試験の書きやすさのため）
    pub fn pop(&self) -> Option<(i64, bool)> {
        self.pop_job().map(|(id, job)| (id, job != Job::Auto))
    }

    /// 次のジョブを取り出す。キューが空なら待機し、shutdownでNoneを返す。
    /// 優先の列 → 自動の列 → 前もって作る列（同時に [`QueueState::pregen_limit`] 本まで）の順
    pub fn pop_job(&self) -> Option<(i64, Job)> {
        let mut state = self.lock_state();
        loop {
            if state.shutdown {
                return None;
            }
            let wake_at = state.promote_due(std::time::Instant::now());
            let next = match state.priority.pop_front() {
                Some(id) => Some((id, Job::Visible)),
                None => match state.pending.pop_front() {
                    Some(id) => Some((id, Job::Auto)),
                    None if state.pregen_running.len() < state.pregen_limit => {
                        state.pregen.pop_front().map(|id| (id, Job::Pregen))
                    }
                    None => None,
                },
            };
            if let Some((id, job)) = next {
                state.queued.remove(&id);
                state.demoted.remove(&id);
                state.processing.insert(id);
                state.later.retain(|&(_, l)| l != id);
                if job == Job::Pregen {
                    state.pregen_running.insert(id);
                }
                return Some((id, job));
            }
            state = match wake_at {
                // 頼み直しを待つ写真が在る: その時刻までに誰も起こさなければ、自分で起きて戻す
                Some(at) => {
                    let wait = at.saturating_duration_since(std::time::Instant::now());
                    self.inner
                        .cvar
                        .wait_timeout(state, wait)
                        .unwrap_or_else(|e| e.into_inner())
                        .0
                }
                None => self
                    .inner
                    .cvar
                    .wait(state)
                    .unwrap_or_else(|e| e.into_inner()),
            };
        }
    }

    /// 処理完了（成功・失敗とも）を通知し、そのIDの再投入を許可する。
    pub fn complete(&self, id: i64) {
        let mut state = self.lock_state();
        state.processing.remove(&id);
        state.fresh.remove(&id);
        // 前もって作る仕事の枠が空いたら、待っている働き手を起こす
        if state.pregen_running.remove(&id) {
            drop(state);
            self.inner.cvar.notify_all();
        }
    }

    /// OS が「作っている途中」と答えた写真を、少し後で優先の列へ戻す（[`ThumbOutcome::CloudPending`]）。
    /// 何回目の頼み直しかを返す。回数を使い切ったら `None`（呼ぶ側は失敗として数える）
    pub fn retry_later(&self, id: i64) -> Option<u32> {
        let mut state = self.lock_state();
        let tries = state.later_tries.get(&id).copied().unwrap_or(0) + 1;
        let Some(&delay) = CLOUD_RETRY_DELAYS_MS.get(tries as usize - 1) else {
            state.later_tries.remove(&id);
            return None;
        };
        state.later_tries.insert(id, tries);
        state.later.retain(|&(_, l)| l != id);
        let at = std::time::Instant::now() + std::time::Duration::from_millis(delay);
        state.later.push((at, id));
        drop(state);
        // 眠っている働き手に、起きる時刻を計り直させる
        self.inner.cvar.notify_all();
        Some(tries)
    }

    /// 頼み直しの回数を忘れる（絵が届いた・失敗として数えた）
    pub fn forget_retry(&self, id: i64) {
        let mut state = self.lock_state();
        state.later_tries.remove(&id);
        state.later.retain(|&(_, l)| l != id);
    }

    /// 処理を終えたが、もう一度解く（ファイルが書き換え途中・行が変わった）。[`Self::complete`] と違い、
    /// 新しい写真の印は外さない
    pub fn requeue(&self, id: i64) {
        let mut state = self.lock_state();
        state.processing.remove(&id);
        state.pregen_running.remove(&id);
        if !state.blocked(id) && state.queued.insert(id) {
            state.pending.push_back(id);
        }
        drop(state);
        self.inner.cvar.notify_all();
    }

    /// 処理失敗を記録する。上限（MAX_FAILURES）を超えたIDは以後投入されない。
    pub fn record_failure(&self, id: i64) {
        *self.lock_state().failures.entry(id).or_insert(0) += 1;
    }

    /// 失敗が上限に達し、もう作り直さないIDか（一覧のタイルが待つかどうかの判定に使う）
    pub fn is_blocked(&self, id: i64) -> bool {
        self.lock_state().blocked(id)
    }

    /// 絵が出る前に画面から去った写真を、優先の列から降ろす（自動の列の末尾へ。素性だけ読まれる）。優先の列に
    /// 居ない写真には何もしない。降ろした数を返す。
    ///
    /// 一覧をホイールで一気に送ると、通り過ぎたタイルが1枚ずつ優先の列へ押し、送り終えた画面の写真が、通り
    /// 過ぎた写真の本番の後ろで待った（win2: 3万枚の一気送りで積まれた 145〜180 枚を全部作り、画面に残ったのは
    /// 65 枚。働き手の時間の 55〜64% が通り過ぎた写真で、列の待ちが 20〜150ms）。降ろし方は
    /// [`Self::prioritize`] が長すぎる列を切るときと同じ——まだ画面にあれば、タイルの問い直しか
    /// `set_visible_priority` がまた押す
    pub fn demote(&self, ids: &[i64]) -> usize {
        let mut state = self.lock_state();
        let target: HashSet<i64> = ids.iter().copied().collect();
        let mut moved = Vec::new();
        state.priority.retain(|id| {
            let hit = target.contains(id);
            if hit {
                moved.push(*id);
            }
            !hit
        });
        // 頼み直しを待っていた写真も、見えなくなったので頼まない。また見えたら一覧が頼み直す
        state.later.retain(|(_, id)| !target.contains(id));
        state.later_tries.retain(|id, _| !target.contains(id));
        let n = moved.len();
        // `queued` には居たまま（列を移るだけ）なので、重複防止も崩れない
        state.demoted.extend(moved.iter().copied());
        state.pending.extend(moved);
        n
    }

    /// このIDがキュー内または処理中か（LRU削除の競合回避用）。
    pub fn is_active(&self, id: i64) -> bool {
        let state = self.lock_state();
        state.queued.contains(&id) || state.processing.contains(&id)
    }

    /// キュー内＋処理中のIDのスナップショット。
    /// LRU削除が「これから生成される/されつつあるサムネイル」を巻き込まないための除外集合。
    pub fn active_ids(&self) -> HashSet<i64> {
        let state = self.lock_state();
        state.queued.union(&state.processing).copied().collect()
    }

    /// 積まれている id のうち、**新しく読む写真**の印を付ける（列に居るもの・処理中のものだけ）
    pub fn mark_fresh(&self, ids: &[i64]) {
        let mut state = self.lock_state();
        for &id in ids {
            if state.queued.contains(&id) || state.processing.contains(&id) {
                state.fresh.insert(id);
            }
        }
    }

    /// 新しく読む写真のうち、まだ済んでいない数（列に居る・処理中。pictkura-dev #64 の「残り n枚」）。
    /// 列から黙って落ちたものを数え続けないよう、いま居るものとの重なりで数える
    pub fn fresh_pending(&self) -> usize {
        let mut guard = self.lock_state();
        let state = &mut *guard;
        // 列から黙って抜けたもの（失敗の上限で優先から落ちた等）は印ごと捨てる。集合は済むほど小さくなる
        let (queued, processing) = (&state.queued, &state.processing);
        state
            .fresh
            .retain(|id| queued.contains(id) || processing.contains(id));
        state.fresh.len()
    }

    /// 前もって作る列へ積む（キュー済み・処理中・失敗上限・この起動で見送ったものは無視）
    /// 積んだ数を返す
    pub fn enqueue_pregen(&self, ids: &[i64]) -> usize {
        let mut state = self.lock_state();
        let mut added = 0;
        for &id in ids {
            if state.blocked(id) || state.pregen_skip.contains(&id) {
                continue;
            }
            if !state.processing.contains(&id) && state.queued.insert(id) {
                state.pregen.push_back(id);
                added += 1;
            }
        }
        drop(state);
        if added > 0 {
            self.inner.cvar.notify_all();
        }
        added
    }

    /// 見送りを取り消す（利用者が開いて本番ができた）
    pub fn unskip_pregen(&self, id: i64) {
        self.lock_state().pregen_skip.remove(&id);
    }

    /// 前もって作る列を空にする（一時停止・設定をオフ）。処理中の分はそのまま終わらせる
    pub fn clear_pregen(&self) {
        let mut state = self.lock_state();
        let QueueState { pregen, queued, .. } = &mut *state;
        for id in pregen.drain(..) {
            queued.remove(&id);
        }
    }

    /// 前もって作る仕事で、待っている数と処理中の数の和（配り手が足すかどうかの目安）
    pub fn pregen_backlog(&self) -> usize {
        let state = self.lock_state();
        state.pregen.len() + state.pregen_running.len()
    }

    /// 前もって作る仕事を同時に何本まで走らせるか（1以上）
    pub fn set_pregen_limit(&self, limit: usize) {
        self.lock_state().pregen_limit = limit.max(1);
        self.inner.cvar.notify_all();
    }

    /// この起動の間は前もって作らない（クラウドにしか無い・絵が無い・失敗した）
    pub fn skip_pregen(&self, id: i64) {
        self.lock_state().pregen_skip.insert(id);
    }

    /// 見送った数（「残り」から引く）
    pub fn pregen_skipped(&self) -> usize {
        self.lock_state().pregen_skip.len()
    }

    /// 見送った id か（配り手が同じ写真を拾い直さないように）
    pub fn is_pregen_skipped(&self, id: i64) -> bool {
        self.lock_state().pregen_skip.contains(&id)
    }

    /// 素性の読み込みが一段落したか: 優先の列・自動の列が空で、処理中なのは前もって作る仕事だけ。
    /// 「読み込み中」の束を片付ける合図（`src-tauri` の配り手）
    pub fn metadata_idle(&self) -> bool {
        let state = self.lock_state();
        state.pending.is_empty()
            && state.priority.is_empty()
            && state.processing.is_subset(&state.pregen_running)
    }

    /// 自動の列（新しい写真の素性の読み込み）と優先の列が空か。前もって作るのはその後
    pub fn foreground_idle(&self) -> bool {
        let state = self.lock_state();
        state.pending.is_empty() && state.priority.is_empty()
    }

    /// 「作り直す」の後: 失敗の数と見送りを忘れる（壊れていた写真も、もう一度試す）
    pub fn forget_failures(&self) {
        let mut state = self.lock_state();
        state.failures.clear();
        state.pregen_skip.clear();
    }

    pub fn shutdown(&self) {
        self.lock_state().shutdown = true;
        self.inner.cvar.notify_all();
    }
}

/// 働き手が取る仕事の種類
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Job {
    /// 自動の列: 素性（撮影日・寸法）と、埋め込みの即席サムネイルまで
    Auto,
    /// 見えたタイル: 本番のサムネイルまで作る。クラウドにしか無いファイルも開く（利用者が見ている）
    Visible,
    /// 前もって作る（設定「サムネイルを自動生成」）: 本番まで作るが、**クラウドにしか無いファイルは開かない**。
    /// 作ったサムネイルは「まだ見ていない」として残す（上限を超えたら先に消える）
    Pregen,
}

/// 1件の処理で、その行の `camera_id` がどう動いたか（dev #28）。
///
/// 完了の通知は**絵を作り直しただけのとき**（可視要求の高品質版・消えた絵の作り直し・
/// 失敗）にも来る。カメラの数え直しを「完了のたび」に掛けると、眺めているだけで
/// 全件の `GROUP BY` が回る。だから**処理の前後で読み比べ**、動いたときだけ知らせる。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CameraWrite {
    /// 動かなかった（未確認のまま残ったときも）
    Unchanged,
    /// 動いた。値は生の `camera_id`（`None`＝未確認、`Some(0)`＝カメラなし）
    Changed { from: Option<i64>, to: Option<i64> },
    /// 前後どちらかが読めなかった。動いたかどうか分からない
    Unknown,
}

impl CameraWrite {
    /// **未確認のまま残った行（NULL→NULL）は `Unchanged`。** クラウドにしか無いファイル・
    /// 抜いたドライブ・名乗らない RAW は、処理しても `camera_id` が埋まらない。
    /// それを「動いた」にすると、何も変わらないのに処理のたびに数え直す（#152 の3周目）。
    ///
    /// 走査は、中身の変わったファイルのカメラを**空にしない**（`Db::upsert_files`、dev #31）。
    /// だから読み直しは「前のカメラ→今のカメラ」として見え、同じなら `Unchanged`、
    /// 違えば `Changed` になる。読み直せなければ前のカメラのまま（`Unchanged`）
    pub fn between(
        before: Result<Option<i64>, DbError>,
        after: Result<Option<i64>, DbError>,
    ) -> Self {
        match (before, after) {
            (Ok(from), Ok(to)) if from == to => Self::Unchanged,
            (Ok(from), Ok(to)) => Self::Changed { from, to },
            _ => Self::Unknown,
        }
    }
}

/// サムネイル生成ワーカー群。
pub struct ThumbnailService {
    queue: ThumbQueue,
    workers: Vec<std::thread::JoinHandle<()>>,
}

impl ThumbnailService {
    /// ワーカースレッドを起動する。各ワーカーは自前のDB接続を持つ（WALで並行動作）。
    /// `on_done(id, camera)` は1件完了ごとに呼ばれる（UIへの通知用）。
    /// `camera` はその処理で `camera_id` が動いたかどうか（[`CameraWrite`]）。
    pub fn start(
        db_path: PathBuf,
        thumbs_dir: PathBuf,
        thumb_size: u32,
        worker_count: usize,
        on_done: impl Fn(i64, CameraWrite) + Send + Sync + 'static,
    ) -> Self {
        // 前回の作業が落ちて残した一時ファイル（[`temp_thumb_path`]）を掃く。**裏の糸で、働き手と並べて**——
        // 置き場の全ファイルを見るので、サムネが 3 万を超える台の Windows（NTFS）では 0.3〜0.4 秒かかり、
        // その間ずっと起動を止めていた（2026-11-15 win2 の実測。mac の 118 件では 3 ms）。掃除は**このプロセスの
        // 一時ファイルを飛ばす**ので、働き手が書いている途中のものを消さない（[`sweep_partial_thumbs`]）。
        // 糸が作れなければ、ここでそのまま掃く（前と同じ）
        let sweep_dir = thumbs_dir.clone();
        if std::thread::Builder::new()
            .name("thumb-sweep".into())
            .spawn(move || {
                let _ = crate::panics::catching("sweep partial thumbnails", || {
                    sweep_partial_thumbs(&sweep_dir)
                });
            })
            .is_err()
        {
            sweep_partial_thumbs(&thumbs_dir);
        }
        let queue = ThumbQueue::new();
        let on_done = Arc::new(on_done);
        let count = if worker_count == 0 {
            std::thread::available_parallelism()
                .map(|n| (n.get() / 2).max(2))
                .unwrap_or(2)
        } else {
            worker_count
        };

        let workers = (0..count)
            .map(|_| {
                let queue = queue.clone();
                let db_path = db_path.clone();
                let thumbs_dir = thumbs_dir.clone();
                let on_done = on_done.clone();
                std::thread::spawn(move || {
                    let Ok(mut db) = Db::open(&db_path) else {
                        return;
                    };
                    while let Some((id, job)) = queue.pop_job() {
                        // 段階B-3: 自動パス（want_final=false）はメタデータ＋即席まで。
                        // 高品質生成は可視領域の要求（優先キュー）時のみ行う
                        //
                        // **1枚のパニックでワーカーを死なせない**（`dev/loadmap.md` 1.3）。
                        // 解読器（rav1d・`image`・libjpeg）は規格外のバイト列に当たると
                        // `Err` ではなくパニックで知らせてくることがある。そのまま
                        // 巻き戻すと**このスレッドが1本消え**、`queue.complete(id)` にも
                        // 届かないので、そのIDは「処理中」のまま残って**キューが詰まる**
                        // ——以後そのフォルダのサムネイルが永久に出てこない。
                        // 1枚の失敗（下で回数を数える側）へ均す
                        //
                        // カメラは処理の前後で読み比べる（[`CameraWrite`]）
                        let camera_before = db.camera_id_of_media(id);
                        let version_before = db.version_of(id).ok().flatten();
                        let result = crate::panics::catching(&format!("thumbnail id={id}"), || {
                            process_one_job(&mut db, &thumbs_dir, thumb_size, id, job)
                        })
                        .unwrap_or(Err(ThumbError::Panicked(id)));
                        if job == Job::Pregen {
                            pregen_settle(&queue, &mut db, id, &result);
                        } else if matches!(result, Ok(ThumbOutcome::Final)) {
                            // 見送った写真（クラウドにしか無い等）を利用者が開いて本番ができた。見送りの数から外す
                            // （「残り」は本番の無い数から見送りを引くので、残すと少なく数える）
                            queue.unskip_pregen(id);
                            queue.forget_retry(id);
                        }
                        let camera = CameraWrite::between(camera_before, db.camera_id_of_media(id));
                        let stale = matches!(result, Ok(ThumbOutcome::Stale));
                        // OS がまだ作っている: 少し後で頼み直す。知らせるのは最初の1回だけ（素性を書いたのはその回）
                        // ——毎回知らせると、一覧が描き直して同じ写真をすぐ頼み、待たずに OS を叩き続ける
                        let mut result = result;
                        let mut notify = true;
                        if matches!(result, Ok(ThumbOutcome::CloudPending)) {
                            match queue.retry_later(id) {
                                Some(tries) => notify = tries == 1,
                                None => {
                                    result = Err(ThumbError::Io(std::io::Error::other(
                                        "OSがクラウドにしか無いファイルのサムネイルを作り終えなかった",
                                    )));
                                }
                            }
                        } else if result.is_err() {
                            queue.forget_retry(id);
                        }
                        // 待ちの列へ入れてから処理中を外す。逆だと、その間に一覧の頼みが同じ写真を取り、待たずに OS を叩く
                        finish_job(&queue, &db, id, version_before, stale);
                        // 失敗（壊れた画像等）は回数を記録する。上限を超えたIDは
                        // 以後の再投入が無視される（無限リトライ防止）
                        // 読めなかった新しい写真は「読み込み中」の束に残り、読み込みが一段落したところでまとめて
                        // ファイルの日付の日へ出る（`src-tauri` の配り手、`Db::settle_all_unread`）
                        if result.is_err() {
                            queue.record_failure(id);
                        }
                        // **成否にかかわらず通知する**。途中で失敗しても
                        // 寸法・撮影日時までは書けていることがあり（動画で
                        // 絵が取れなかった場合がまさにそれ）、黙っていると
                        // グリッドが既定の縦横比と古い日付のまま取り残される。
                        // 再投入は上の失敗回数が止めるので、通知が無限に続くことはない
                        // **通知も網に入れる**（ゲート1の指摘）。`on_done` は
                        // アプリ側の閉包で、共有状態を引きに行く。ここで落ちると
                        // ワーカーが1本静かに消え、しかも「落ちない」ぶん誰も
                        // 気付かない。詰まりを戻さないよう、`complete` は
                        // 網の外（上）に置いたまま通知だけを包む
                        if notify {
                            let _ = crate::panics::catching(&format!("notify id={id}"), || {
                                on_done(id, camera)
                            });
                        }
                    }
                })
            })
            .collect();

        Self { queue, workers }
    }

    pub fn enqueue(&self, ids: &[i64]) {
        self.queue.enqueue(ids);
    }

    /// 可視領域のIDを最優先で積む（キューに無ければ入れる）。
    /// **[`Self::enqueue`] と組にして呼ばないこと**——理由は
    /// [`ThumbQueue::prioritize`] に書いた（dev #22）。
    pub fn prioritize(&self, ids: &[i64]) {
        self.queue.prioritize(ids);
    }

    /// 失敗が上限に達し、もう作り直さないIDか（[`ThumbQueue::is_blocked`]）。
    pub fn is_blocked(&self, id: i64) -> bool {
        self.queue.is_blocked(id)
    }

    /// 画面から去った写真を優先の列から降ろす（[`ThumbQueue::demote`]）
    pub fn demote(&self, ids: &[i64]) -> usize {
        self.queue.demote(ids)
    }

    /// キュー内＋処理中のIDのスナップショット（LRU削除の除外集合用）。
    pub fn active_ids(&self) -> HashSet<i64> {
        self.queue.active_ids()
    }

    /// 新しく読む写真の印を付ける（[`ThumbQueue::mark_fresh`]）。
    pub fn mark_fresh(&self, ids: &[i64]) {
        self.queue.mark_fresh(ids);
    }

    /// 新しく読む写真の残り（[`ThumbQueue::fresh_pending`]）。
    pub fn fresh_pending(&self) -> usize {
        self.queue.fresh_pending()
    }

    /// このIDがキュー内または処理中か（LRU削除ファイル消去直前の再確認用）。
    pub fn is_active(&self, id: i64) -> bool {
        self.queue.is_active(id)
    }

    /// 列そのもの（前もって作る列の操作: [`ThumbQueue::enqueue_pregen`] ほか）
    pub fn queue(&self) -> &ThumbQueue {
        &self.queue
    }

    /// 働き手の数
    pub fn worker_count(&self) -> usize {
        self.workers.len()
    }

    /// 全ワーカーを停止して合流する。
    pub fn shutdown(self) {
        self.queue.shutdown();
        for w in self.workers {
            let _ = w.join();
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn rational_values_get_their_unit() {
        // CR3のように文脈を跨いで拾った値（パーサが意味を知らない形）
        assert_eq!(humanize("5/1".into(), Unit::Aperture), "f/5.0");
        assert_eq!(humanize("63/10".into(), Unit::Aperture), "f/6.3");
        assert_eq!(humanize("22/1".into(), Unit::Aperture), "f/22");
        assert_eq!(humanize("11/1".into(), Unit::Aperture), "f/11");
        assert_eq!(humanize("8/1".into(), Unit::Aperture), "f/8.0");
        assert_eq!(humanize("24/1".into(), Unit::Focal), "24 mm");
        assert_eq!(humanize("1/60".into(), Unit::Shutter), "1/60 s");
        assert_eq!(humanize("2/1".into(), Unit::Shutter), "2 s");
        // 既に整形済みの表記は触らない（普通のJPEGの経路）
        assert_eq!(humanize("f/2.8".into(), Unit::Aperture), "f/2.8");
        assert_eq!(humanize("24 mm".into(), Unit::Focal), "24 mm");
        assert_eq!(humanize("1/250 s".into(), Unit::Shutter), "1/250 s");
    }

    use super::*;
    use crate::scanner::ScannedFile;

    /// 読んだ位置の最大値を覚える読み手（dev #73: TIFFを先頭で止めているか）。
    struct Reach {
        inner: std::io::Cursor<Vec<u8>>,
        furthest: u64,
    }

    impl std::io::Read for Reach {
        fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
            let n = self.inner.read(buf)?;
            self.furthest = self.furthest.max(self.inner.position());
            Ok(n)
        }
    }

    impl std::io::Seek for Reach {
        fn seek(&mut self, to: std::io::SeekFrom) -> std::io::Result<u64> {
            self.inner.seek(to)
        }
    }

    /// little-endian のTIFF。IFD0 → Exif IFD（`DateTimeOriginal`）、IFD0 の次に
    /// IFD1（切手）。表と値を置く位置を選べる。
    fn tiff_at(exif_ifd: usize, date: usize, thumb: Option<usize>, total: usize) -> Vec<u8> {
        let mut b = vec![0u8; total];
        let put16 =
            |b: &mut Vec<u8>, at: usize, v: u16| b[at..at + 2].copy_from_slice(&v.to_le_bytes());
        let put32 =
            |b: &mut Vec<u8>, at: usize, v: u32| b[at..at + 4].copy_from_slice(&v.to_le_bytes());
        let entry = |b: &mut Vec<u8>, at: usize, tag: u16, typ: u16, count: u32, value: u32| {
            put16(b, at, tag);
            put16(b, at + 2, typ);
            put32(b, at + 4, count);
            put32(b, at + 8, value);
        };
        b[..4].copy_from_slice(b"II*\0");
        put32(&mut b, 4, 8);
        // IFD0: Exif IFD への指し示し1つ
        put16(&mut b, 8, 1);
        entry(&mut b, 10, 0x8769, 4, 1, exif_ifd as u32);
        put32(&mut b, 22, if thumb.is_some() { 64 } else { 0 });
        if let Some(at) = thumb {
            put16(&mut b, 64, 2);
            entry(&mut b, 66, 0x0201, 4, 1, at as u32);
            entry(&mut b, 78, 0x0202, 4, 1, 4);
            put32(&mut b, 90, 0);
            b[at..at + 4].copy_from_slice(&[0xFF, 0xD8, 0xFF, 0xD9]);
        }
        put16(&mut b, exif_ifd, 1);
        entry(&mut b, exif_ifd + 2, 0x9003, 2, 20, date as u32);
        put32(&mut b, exif_ifd + 14, 0);
        b[date..date + 20].copy_from_slice(b"2024:05:06 07:08:09\0");
        b
    }

    /// 日付と切手（比べる2項目）。
    type DateAndThumb = (Option<i64>, Option<Vec<u8>>);

    /// 先頭で止める読みと、従来の全体の読みを、同じバイト列で比べる。
    /// 3つ目は読み手が届いた位置。
    fn read_both(bytes: Vec<u8>) -> (DateAndThumb, DateAndThumb, u64) {
        // 比べる相手は製品と同じ読み手（「次の IFD」の誤りだけは許す）。厳密な読み手と比べると、piexif が書いた
        // ファイルが「違う」と出る（PR #349 の /code-review）
        let full = parse_exif_container(&mut std::io::Cursor::new(bytes.clone()))
            .map(|e| exif_data_from(&e))
            .expect("全体では読める");
        let mut reach = Reach {
            inner: std::io::Cursor::new(bytes),
            furthest: 0,
        };
        let Container::Found(ours) = read_exif_container_from(
            &mut BufReader::new(&mut reach),
            true,
            &EXIF_TIFF_HEADS_FOR_FACTS,
        ) else {
            panic!("先頭で止める読みでも読める");
        };
        (
            (ours.taken_at_ms, ours.thumbnail),
            (full.taken_at_ms, full.thumbnail),
            reach.furthest,
        )
    }

    const MB: usize = 1 << 20;

    #[test]
    fn a_tiff_whose_exif_is_near_the_start_is_not_read_to_the_end() {
        let (ours, full, furthest) = read_both(tiff_at(200, 300, Some(400), 8 * MB));
        assert_eq!(ours, full, "全体を読んだときと同じ答え");
        assert!(
            ours.0.is_some() && ours.1.is_some(),
            "日付も切手も取れている"
        );
        // 最初の段（256KB）で止まる。BufReader の 8KB ぶんだけ先へ読むことはある
        assert!(
            furthest <= (256 * 1024 + 8 * 1024) as u64,
            "読んだ位置 {furthest}"
        );
    }

    #[test]
    fn a_tiff_whose_exif_is_past_the_first_step_stops_at_the_second() {
        // NEF・CR2 の一部の形: 表が 256KB より後ろ、1MB より前
        let (ours, full, furthest) = read_both(tiff_at(600 * 1024, 600 * 1024 + 100, None, 8 * MB));
        assert_eq!(ours, full, "全体を読んだときと同じ答え");
        assert!(ours.0.is_some());
        assert!(
            furthest > (256 * 1024) as u64 && furthest <= (MB + 8 * 1024) as u64,
            "読んだ位置 {furthest}"
        );
        // 切手が 1 段目の外、2 段目の中にあっても同じ
        let (ours, full, furthest) = read_both(tiff_at(200, 300, Some(600 * 1024), 8 * MB));
        assert_eq!(ours, full);
        assert!(ours.1.is_some());
        assert!(furthest <= (MB + 8 * 1024) as u64, "読んだ位置 {furthest}");
    }

    #[test]
    fn a_tiff_ending_between_the_steps_or_on_one_reads_as_before() {
        // 2 段目の途中で終わるファイルは、読み切ってから全体としてパースする
        let (ours, full, furthest) =
            read_both(tiff_at(300 * 1024, 300 * 1024 + 100, None, 600 * 1024));
        assert_eq!(ours, full);
        assert!(ours.0.is_some());
        assert_eq!(furthest, (600 * 1024) as u64);
        // ちょうど段の長さのファイル（切手は先頭）
        let (ours, full, _) = read_both(tiff_at(200, 300, Some(400), 256 * 1024));
        assert_eq!(ours, full);
        assert!(ours.0.is_some() && ours.1.is_some());
    }

    #[test]
    fn a_picture_read_keeps_the_first_megabyte_in_its_buffer() {
        // 申告されたプレビューを探す側は 1MB から読む。256KB〜1MB の絵をバッファから切り出せる
        let bytes = tiff_at(200, 300, Some(600 * 1024), 8 * MB);
        let exif = read_exif_head_first(
            &mut BufReader::new(std::io::Cursor::new(bytes.clone())),
            false,
            &EXIF_TIFF_HEADS_FOR_PICTURES,
        )
        .expect("読める");
        assert_eq!(exif.buf().len(), MB);
        let exif = read_exif_head_first(
            &mut BufReader::new(std::io::Cursor::new(bytes)),
            false,
            &EXIF_TIFF_HEADS_FOR_FACTS,
        )
        .expect("読める");
        assert_eq!(
            exif.buf().len(),
            256 * 1024,
            "日付を読む側は 256KB で止まる"
        );
    }

    #[test]
    fn a_failed_tail_read_keeps_the_date_the_head_already_gave() {
        // 切手だけが先頭の外。残りを読む途中で媒体が落ちても、日付は捨てない
        struct Breaks {
            inner: std::io::Cursor<Vec<u8>>,
            at: u64,
        }
        impl std::io::Read for Breaks {
            fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
                if self.inner.position() >= self.at {
                    return Err(std::io::Error::other("抜かれた"));
                }
                self.inner.read(buf)
            }
        }
        impl std::io::Seek for Breaks {
            fn seek(&mut self, to: std::io::SeekFrom) -> std::io::Result<u64> {
                self.inner.seek(to)
            }
        }
        let mut reader = BufReader::new(Breaks {
            inner: std::io::Cursor::new(tiff_at(200, 300, Some(3 * MB), 8 * MB)),
            at: (2 * MB) as u64,
        });
        let Container::FoundButReadFailed(data) =
            read_exif_container_from(&mut reader, true, &EXIF_TIFF_HEADS_FOR_FACTS)
        else {
            panic!("先頭で読めた日付を、読みが落ちた印と一緒に返す");
        };
        assert!(data.taken_at_ms.is_some());
        // 「読めた」は取り下げる（後追いが「確かめた」印を付けないように）
        let (data, readable) = read_exif_from(
            Path::new("x.tif"),
            Container::FoundButReadFailed(data),
            Want::Meta,
        );
        assert!(data.taken_at_ms.is_some());
        assert!(!readable);
    }

    #[test]
    fn a_tiff_whose_exif_table_is_at_the_back_is_still_read_whole() {
        // IIQ・TIFF・一部のDNG・PEF の形: 表がファイルの後ろにある
        let (ours, full, furthest) = read_both(tiff_at(6 * MB, 6 * MB + 100, None, 8 * MB));
        assert_eq!(ours, full);
        assert!(ours.0.is_some(), "後ろの表から日付が取れている");
        assert_eq!(furthest, (8 * MB) as u64);
    }

    #[test]
    fn a_tiff_whose_date_value_is_at_the_back_is_still_read_whole() {
        // 表は先頭、値（20バイトの日時）だけ後ろ。先頭で厳密に読むと失敗する
        let (ours, full, _) = read_both(tiff_at(200, 5 * MB, None, 8 * MB));
        assert_eq!(ours, full);
        assert!(ours.0.is_some());
    }

    #[test]
    fn a_thumbnail_past_the_first_megabyte_is_still_cut_out() {
        // 切手の位置はパーサが確かめないので、先頭で通っても全体を読み直す
        let (ours, full, furthest) = read_both(tiff_at(200, 300, Some(3 * MB), 8 * MB));
        assert_eq!(ours, full);
        assert_eq!(ours.1.as_deref(), Some(&[0xFF, 0xD8, 0xFF, 0xD9][..]));
        assert_eq!(furthest, (8 * MB) as u64);
    }

    #[test]
    fn a_tiff_shorter_than_the_head_is_read_as_before() {
        let (ours, full, _) = read_both(tiff_at(200, 300, Some(400), 4096));
        assert_eq!(ours, full);
        assert!(ours.0.is_some() && ours.1.is_some());
    }

    /// 従来の `read_from_container` が届いた位置と答え。
    fn old_reach(bytes: &[u8]) -> (Option<i64>, u64) {
        let mut reach = Reach {
            inner: std::io::Cursor::new(bytes.to_vec()),
            furthest: 0,
        };
        let date = parse_exif_container(&mut BufReader::new(&mut reach))
            .ok()
            .and_then(|e| exif_data_from(&e).taken_at_ms);
        (date, reach.furthest)
    }

    fn new_reach(bytes: &[u8], keeps_thumbnail: bool) -> (Option<i64>, u64) {
        let mut reach = Reach {
            inner: std::io::Cursor::new(bytes.to_vec()),
            furthest: 0,
        };
        let date = match read_exif_container_from(
            &mut BufReader::new(&mut reach),
            keeps_thumbnail,
            &EXIF_TIFF_HEADS_FOR_FACTS,
        ) {
            Container::Found(d) => d.taken_at_ms,
            _ => None,
        };
        (date, reach.furthest)
    }

    #[test]
    fn a_jpeg_is_read_no_further_than_before() {
        // ゲート2: 先に1MB読んでからTIFFかを見ると、EXIFが先頭にあるJPEGまで1MB読んだ
        let tiff = tiff_at(200, 300, None, 400);
        let mut jpeg = vec![0xFF, 0xD8, 0xFF, 0xE1];
        jpeg.extend_from_slice(&((tiff.len() + 8) as u16).to_be_bytes());
        jpeg.extend_from_slice(b"Exif\0\0");
        jpeg.extend_from_slice(&tiff);
        jpeg.extend_from_slice(&[0xFF, 0xDA]);
        jpeg.resize(4 * MB, 0);
        let (old, new) = (old_reach(&jpeg), new_reach(&jpeg, true));
        assert!(old.0.is_some(), "見本のJPEGから日付が取れる");
        assert_eq!(new, old);
    }

    #[test]
    fn a_raw_that_does_not_look_like_tiff_is_read_no_further_than_before() {
        // ORF（`IIRO`）の形。従来は先頭4KBで「知らない形式」と言われるだけ
        let mut orf = tiff_at(200, 300, None, 4 * MB);
        orf[2..4].copy_from_slice(b"RO");
        let (old, new) = (old_reach(&orf), new_reach(&orf, true));
        assert_eq!(new, old);
        assert!(new.1 <= 16 * 1024, "読んだ位置 {}", new.1);
    }

    #[test]
    fn a_thumbnail_that_will_be_dropped_does_not_make_it_read_the_whole() {
        // 取り込みの日付読み（RAW・`Want::Meta`）は切手を捨てる
        let bytes = tiff_at(200, 300, Some(3 * MB), 8 * MB);
        let (date, furthest) = new_reach(&bytes, false);
        assert_eq!(date, old_reach(&bytes).0);
        assert!(date.is_some());
        assert!(furthest <= (MB + 8 * 1024) as u64, "読んだ位置 {furthest}");
    }

    /// 実物の山で、先頭で止める読みが従来の全体の読みと同じ答えを出すか（dev #73）。
    /// `PK_EXIF_CORPUS=<フォルダ> cargo test -p pictkura-core --lib -- --ignored real_files_read_the_same`
    #[test]
    #[ignore]
    fn real_files_read_the_same_from_the_head_as_from_the_whole() {
        let root = std::env::var("PK_EXIF_CORPUS").expect("PK_EXIF_CORPUS");
        let mut stack = vec![PathBuf::from(root)];
        let (mut files, mut tiff, mut stopped, mut differ) = (0, 0, 0, Vec::new());
        while let Some(dir) = stack.pop() {
            for entry in std::fs::read_dir(&dir).unwrap().flatten() {
                let path = entry.path();
                if path.is_dir() {
                    stack.push(path);
                    continue;
                }
                let Ok(bytes) = std::fs::read(&path) else {
                    continue;
                };
                files += 1;
                let old: Option<ExifData> =
                    match parse_exif_container(&mut std::io::Cursor::new(bytes.clone())) {
                        Ok(e) => Some(exif_data_from(&e)),
                        Err(_) => None,
                    };
                let len = bytes.len() as u64;
                let is_tiff = bytes.starts_with(b"II*\0") || bytes.starts_with(b"MM\0*");
                // 切手を残す読み（一覧・ビューア）と、捨てる読み（取り込みの日付）の両方
                let read = |keeps_thumbnail| {
                    let mut reach = Reach {
                        inner: std::io::Cursor::new(bytes.clone()),
                        furthest: 0,
                    };
                    let found = match read_exif_container_from(
                        &mut BufReader::new(&mut reach),
                        keeps_thumbnail,
                        &EXIF_TIFF_HEADS_FOR_FACTS,
                    ) {
                        Container::Found(d) => Some(d),
                        _ => None,
                    };
                    (found, reach.furthest)
                };
                let (new, _) = read(true);
                let (dropped, furthest) = read(false);
                if is_tiff {
                    tiff += 1;
                    stopped += usize::from(furthest < len);
                }
                let key = |d: &Option<ExifData>| {
                    d.as_ref().map(|d| {
                        (
                            d.taken_at_ms,
                            d.taken_subsec,
                            d.taken_from_original,
                            d.body_serial.clone(),
                            d.thumbnail.clone(),
                            d.orientation,
                            d.camera.clone(),
                            d.original,
                        )
                    })
                };
                // 捨てる読みは切手以外を比べる
                let without_thumbnail = |d: &Option<ExifData>| {
                    key(d).map(|mut k| {
                        k.4 = None;
                        k
                    })
                };
                if key(&old) != key(&new) || without_thumbnail(&old) != without_thumbnail(&dropped)
                {
                    differ.push(path.display().to_string());
                }
            }
        }
        eprintln!(
            "files {files} / tiff {tiff} / tiff stopped before the end {stopped} / differ {}",
            differ.len()
        );
        assert!(differ.is_empty(), "{differ:#?}");
    }

    fn make_test_jpeg(path: &Path, w: u32, h: u32) {
        let img = image::RgbImage::from_fn(w, h, |x, y| {
            image::Rgb([(x % 256) as u8, (y % 256) as u8, 128])
        });
        img.save(path).unwrap();
    }

    #[test]
    fn exif_timestamps_round_trip_as_local_wall_clock() {
        use chrono::{Datelike, TimeZone, Timelike};
        let dt = exif::DateTime::from_ascii(b"2024:08:11 15:30:45").unwrap();
        let ms = exif_dt_to_local_ms(&dt).unwrap();
        // ローカルタイムゾーンで読み戻すと元の壁時計時刻に一致する
        // （フロントの new Date(ms) のローカル表示と揃うことを保証）
        let back = chrono::Local.timestamp_millis_opt(ms).unwrap();
        assert_eq!(
            (back.year(), back.month(), back.day()),
            (2024, 8, 11),
            "日付が一致"
        );
        assert_eq!(
            (back.hour(), back.minute(), back.second()),
            (15, 30, 45),
            "時刻が一致"
        );
    }

    #[test]
    fn applying_orientation_swaps_the_dimensions() {
        let img = image::DynamicImage::ImageRgb8(image::RgbImage::new(40, 30));
        let rotated = apply_orientation(img.clone(), 6);
        assert_eq!((rotated.width(), rotated.height()), (30, 40));
        let flipped = apply_orientation(img.clone(), 2);
        assert_eq!((flipped.width(), flipped.height()), (40, 30));
        let same = apply_orientation(img, 1);
        assert_eq!((same.width(), same.height()), (40, 30));
    }

    #[test]
    fn the_camera_name_folds_a_repeated_maker() {
        let name = |mk: Option<&str>, md: Option<&str>| {
            camera_name(mk.map(String::from), md.map(String::from))
        };
        // 機種名が既にメーカー名で始まる → 機種名だけ（"NIKON CORPORATION NIKON D850" にしない）
        assert_eq!(
            name(Some("NIKON CORPORATION"), Some("NIKON D850")),
            Some("NIKON D850".into())
        );
        assert_eq!(
            name(Some("SONY"), Some("ILCE-7M3")),
            Some("SONY ILCE-7M3".into())
        );
        assert_eq!(
            name(Some("Apple"), Some("iPhone 15 Pro")),
            Some("Apple iPhone 15 Pro".into())
        );
        // 片方しか無い場合はある方を使う
        assert_eq!(name(None, Some("EOS R5")), Some("EOS R5".into()));
        assert_eq!(name(Some("Canon"), None), Some("Canon".into()));
        assert_eq!(name(None, None), None);
    }

    #[test]
    fn a_file_without_exif_info_yields_an_empty_info() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("plain.jpg");
        make_test_jpeg(&path, 32, 24);
        let info = read_exif_info(&path);
        assert!(info.camera.is_none() && info.gps.is_none() && info.lens.is_none());
        // 存在しないファイルでもパニックしない
        let missing = read_exif_info(&dir.path().join("nope.jpg"));
        assert!(missing.camera.is_none());
    }

    /// 「IFD0にJPEGを申告するTIFF」を書く。版番号を差し替えられる。
    fn raw_with_preview(path: &Path, version: [u8; 2], jpeg: &[u8]) {
        let mut buf: Vec<u8> = b"II".to_vec();
        buf.extend_from_slice(&version);
        buf.extend_from_slice(&8u32.to_le_bytes()); // IFD0の位置
        let entries: [(u16, u16, u32); 3] = [
            (274, 3, 6),                 // Orientation = 90度回す
            (513, 4, 0),                 // JPEGInterchangeFormat（後で埋める）
            (514, 4, jpeg.len() as u32), // その長さ
        ];
        let ifd_size = 2 + entries.len() * 12 + 4;
        let jpeg_offset = (8 + ifd_size) as u32;
        buf.extend_from_slice(&(entries.len() as u16).to_le_bytes());
        for (tag, kind, value) in entries {
            let value = if tag == 513 { jpeg_offset } else { value };
            buf.extend_from_slice(&tag.to_le_bytes());
            buf.extend_from_slice(&kind.to_le_bytes());
            buf.extend_from_slice(&1u32.to_le_bytes());
            if kind == 3 {
                buf.extend_from_slice(&(value as u16).to_le_bytes());
                buf.extend_from_slice(&[0, 0]);
            } else {
                buf.extend_from_slice(&value.to_le_bytes());
            }
        }
        buf.extend_from_slice(&0u32.to_le_bytes()); // 次のIFDは無し
        buf.extend_from_slice(jpeg);
        std::fs::write(path, &buf).unwrap();
    }

    fn test_jpeg_bytes(width: u32, height: u32) -> Vec<u8> {
        let img = image::DynamicImage::ImageRgb8(image::RgbImage::new(width, height));
        let mut out = std::io::Cursor::new(Vec::new());
        img.write_to(&mut out, image::ImageFormat::Jpeg).unwrap();
        out.into_inner()
    }

    /// 作業の間に行が新しくなったときだけ積み直す（`finish_job`）。処理中に積まれたことは印にしない
    /// ——取りこぼしを拾い直す一括の積み込みで、重い RAW を解き直すことになる（PR #208 の codex）
    #[test]
    fn a_job_whose_row_was_reset_meanwhile_runs_again() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("t.db")).unwrap();
        let photo = dir.path().join("a.jpg");
        let file = |size, mtime_ms| ScannedFile {
            path: photo.clone(),
            size,
            mtime_ms,
        };
        db.upsert_files(&[file(10, 1)]).unwrap();
        let id: i64 = db.list_all().unwrap()[0].id;
        let q = ThumbQueue::new();

        // 行が変わらなければ、作業の途中で一括の積み込みが来ても積み直さない
        q.enqueue(&[id]);
        assert_eq!(q.pop(), Some((id, false)));
        let before = db.version_of(id).unwrap();
        q.enqueue(&[id]); // 取りこぼしの拾い直し（処理中なので捨てられる）
        finish_job(&q, &db, id, before, false);
        assert!(!q.is_active(id), "行が同じなら解き直さない");

        // 最後の書き込みの後で走査が行を初期化した
        q.enqueue(&[id]);
        assert_eq!(q.pop(), Some((id, false)));
        let before = db.version_of(id).unwrap();
        db.upsert_files(&[file(11, 2)]).unwrap();
        q.enqueue(&[id]); // 走査の積み込み（処理中なので捨てられる）
        finish_job(&q, &db, id, before, false);
        assert!(q.is_active(id), "新しい行で積み直す");

        // 作業が Stale を返したら、版の読み比べに関わらず積み直す
        assert_eq!(q.pop(), Some((id, false)));
        let before = db.version_of(id).unwrap();
        finish_job(&q, &db, id, before, true);
        assert!(q.is_active(id), "Stale は積み直す");
    }

    /// 起動時の掃除は、**前のプロセスの**一時ファイルだけを消す。このプロセスが書いている途中のもの
    /// （働き手と並んで走る）と、出来上がったサムネは残す
    #[test]
    fn the_startup_sweep_removes_only_partial_thumbnails_of_earlier_runs() {
        let dir = tempfile::tempdir().unwrap();
        let sub = dir.path().join("07");
        std::fs::create_dir_all(&sub).unwrap();
        let kept = sub.join("7.webp");
        std::fs::write(&kept, b"x").unwrap();
        let in_flight = temp_thumb_path(&kept);
        std::fs::write(&in_flight, b"y").unwrap();
        let other_pid = std::process::id().wrapping_add(1);
        let left_over = sub.join(format!("7.webp{PARTIAL_MARK}{other_pid}-0"));
        std::fs::write(&left_over, b"z").unwrap();
        sweep_partial_thumbs(dir.path());
        assert!(kept.exists());
        assert!(in_flight.exists(), "このプロセスの書きかけは消さない");
        assert!(!left_over.exists(), "前のプロセスの残りは消す");
    }

    /// F1: 作業の途中で行の版が進んだら、古い作業の絵は付け替えず、一時ファイルも残さず、行も書き換えない。
    /// 版が同じなら付け替えて記録する（`publish_thumb`）
    #[test]
    fn a_stale_job_does_not_publish_its_thumbnail() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("t.db")).unwrap();
        let photo = dir.path().join("a.jpg");
        std::fs::write(&photo, test_jpeg_bytes(16, 16)).unwrap();
        db.upsert_files(&[ScannedFile {
            path: photo.clone(),
            size: 10,
            mtime_ms: 1,
        }])
        .unwrap();
        let id: i64 = db.list_all().unwrap()[0].id;
        let before = db.get_by_id(id).unwrap().unwrap();

        // 行が新しくなる（走査が中身の変化を見つけた）
        db.upsert_files(&[ScannedFile {
            path: photo.clone(),
            size: 11,
            mtime_ms: 2,
        }])
        .unwrap();
        let final_path = dir.path().join("thumbs").join("1.webp");
        std::fs::create_dir_all(final_path.parent().unwrap()).unwrap();
        let tmp = temp_thumb_path(&final_path);
        std::fs::write(&tmp, b"old picture").unwrap();
        assert!(!publish_thumb(
            &mut db,
            id,
            &before,
            &tmp,
            &final_path,
            2,
            Some(11),
            &[1; 48]
        )
        .unwrap());
        assert!(!tmp.exists(), "一時ファイルは消す");
        assert!(!final_path.exists(), "古い絵を本当の名前に置かない");
        assert!(
            db.get_by_id(id).unwrap().unwrap().thumb_path.is_none(),
            "行は書き換えない"
        );
        assert!(
            db.tiny_for_days(&[db.get_by_id(id).unwrap().unwrap().day_key])
                .unwrap()
                .is_empty(),
            "4x4 の色も書かない"
        );

        // 新しい行で作り直した作業は付け替える
        let now = db.get_by_id(id).unwrap().unwrap();
        let tmp = temp_thumb_path(&final_path);
        std::fs::write(&tmp, b"new picture").unwrap();
        assert!(
            publish_thumb(&mut db, id, &now, &tmp, &final_path, 2, Some(11), &[1; 48]).unwrap()
        );
        assert_eq!(std::fs::read(&final_path).unwrap(), b"new picture");
        let row = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(row.thumb_path.as_deref(), Some(final_path.as_path()));
        assert_eq!(row.thumb_state, 2);
        // 4x4 の色もサムネイルと同じ書き込みで入る（古い版の作業は入れていない）
        assert_eq!(
            db.tiny_for_days(&[row.day_key])
                .unwrap()
                .get(&id)
                .map(|t| &t.1),
            Some(&vec![1u8; 48])
        );
    }

    #[test]
    fn orientation_is_read_even_from_raw_with_its_own_version_number() {
        // ORF（Olympus/OM）・RW2（Panasonic）はTIFFの版番号が独自で、
        // 直さないと**撮影日時もカメラ名も向きも丸ごと落ちる**。
        // 実物のOM-1で縦位置が横倒しになっていた（0.2・`dev/loadmap.md` 1.3）
        let dir = tempfile::tempdir().unwrap();
        let jpeg = test_jpeg_bytes(1600, 1200);
        for (name, version) in [("photo.orf", *b"RO"), ("photo.rw2", [b'U', 0])] {
            let path = dir.path().join(name);
            raw_with_preview(&path, version, &jpeg);
            let data = read_exif(&path);
            assert_eq!(data.orientation, 6, "{name}: 向きが読める");
            assert!(data.thumbnail.is_some(), "{name}: 絵も取れる");
        }
    }

    #[test]
    fn orientation_is_read_even_when_a_field_points_past_the_head() {
        // ORF・RW2は画素データの項目がファイルのずっと後ろを指す。渡すのは
        // 先頭ぶんだけなので必ず「切れている」と言われる——そこで打ち切ると
        // **向きが丸ごと落ちて縦位置が横倒しになる**（ゲート1のP1）
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("far.orf");
        let far = 1024 * 1024; // 先頭に読む256KBの、ずっと外

        let mut buf: Vec<u8> = b"IIRO".to_vec(); // 版番号は独自（42ではない）
        buf.extend_from_slice(&8u32.to_le_bytes());
        buf.extend_from_slice(&2u16.to_le_bytes());
        // Orientation = 6（値は項目の中に収まる）
        buf.extend_from_slice(&274u16.to_le_bytes());
        buf.extend_from_slice(&3u16.to_le_bytes());
        buf.extend_from_slice(&1u32.to_le_bytes());
        buf.extend_from_slice(&6u16.to_le_bytes());
        buf.extend_from_slice(&[0, 0]);
        // Model（値は先頭の外を指す＝読めない項目）
        buf.extend_from_slice(&272u16.to_le_bytes());
        buf.extend_from_slice(&2u16.to_le_bytes());
        buf.extend_from_slice(&8u32.to_le_bytes());
        buf.extend_from_slice(&(far as u32).to_le_bytes());
        buf.extend_from_slice(&0u32.to_le_bytes()); // 次のIFDは無し
        buf.resize(far + 8, 0);
        buf[far..far + 8].copy_from_slice(b"OM-1\x00\x00\x00\x00");
        std::fs::write(&path, &buf).unwrap();

        let data = read_exif_meta(&path);
        assert_eq!(data.orientation, 6, "読めた項目は使う");
        assert!(data.camera.is_none(), "読めない項目は無いものとして扱う");
    }

    #[test]
    fn no_raw_picture_is_extracted_when_only_the_date_is_needed() {
        // 取り込みの日付決めは全ファイルに1枚ずつ走る。RAWのプレビュー抽出は
        // 形式によってはファイル全体を読む（実測100〜350ms）ので、そこは省く
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("photo.nef");
        raw_with_preview(&path, *b"*\x00", &test_jpeg_bytes(1600, 1200));

        assert!(
            read_exif_meta(&path).thumbnail.is_none(),
            "絵は取り出さない"
        );
        assert_eq!(read_exif_meta(&path).orientation, 6, "向きは読む");
        assert!(
            read_exif(&path).thumbnail.is_some(),
            "絵が要るときは取り出す"
        );
    }

    #[test]
    fn a_file_without_exif_yields_empty_exif_data() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("plain.jpg");
        make_test_jpeg(&path, 64, 48);
        let data = read_exif(&path);
        assert!(data.taken_at_ms.is_none());
        assert!(data.thumbnail.is_none());
    }

    #[test]
    fn process_one_extracts_dimensions_and_builds_a_thumbnail() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("photo.jpg");
        make_test_jpeg(&src, 800, 600);

        let db_path = dir.path().join("test.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;

        let thumbs = dir.path().join("thumbs");
        // EXIF埋め込みサムネイルなし → 一発で高品質(Final)まで進む
        let outcome = process_one(&mut db, &thumbs, 320, id, true).unwrap();
        assert_eq!(outcome, ThumbOutcome::Final);

        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(rec.width, Some(800));
        assert_eq!(rec.height, Some(600));
        // EXIFなし → mtimeがtaken_atへフォールバック。出どころは mtime（F2）
        assert_eq!(rec.taken_at_ms, Some(42));
        assert_eq!(rec.taken_source, Some(TakenSource::Mtime));
        assert_eq!(rec.thumb_state, 2);
        let thumb_path = rec.thumb_path.unwrap();
        assert!(thumb_path.exists());
        // 分散配置（thumbs/{id%256}/{id}.webp）で書かれている
        assert_eq!(thumb_path.extension().unwrap(), "webp");
        assert_eq!(
            thumb_path.parent().unwrap(),
            thumbs.join(format!("{:02x}", (id % 256) as u8)),
        );
        let (tw, th) = image::image_dimensions(&thumb_path).unwrap();
        assert!(tw <= 320 && th <= 320);
    }

    /// F2: 更新日時で埋めた行は、作り直しで**今の**更新日時を拾い直さない。pictkura が回した写真は
    /// 更新日時が新しくなるが、走査の初期化は通らない（行を pictkura が書く）ので、作り直しの後も
    /// 前の日付の束に残る（ゲート2 P1-1）。走査が初期化した行は今の更新日時を拾う
    #[test]
    fn a_date_filled_from_mtime_does_not_jump_when_the_mtime_moves() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("photo.jpg");
        make_test_jpeg(&src, 800, 600);
        let db_path = dir.path().join("test.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let thumbs = dir.path().join("thumbs");
        process_one(&mut db, &thumbs, 320, id, true).unwrap();
        let before = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(
            (before.taken_at_ms, before.taken_source),
            (Some(42), Some(TakenSource::Mtime))
        );

        // 回転の書き方: 更新日時と版を進め、日時は保ち、サムネイルを作り直しへ（R がする UPDATE の形）
        let later = 1_700_000_000_000_i64;
        rusqlite::Connection::open(&db_path)
            .unwrap()
            .execute(
                "UPDATE media SET mtime_ms = ?1, rev = rev + 1, thumb_state = 0 WHERE id = ?2",
                rusqlite::params![later, id],
            )
            .unwrap();
        process_one(&mut db, &thumbs, 320, id, true).unwrap();
        let after = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(after.mtime_ms, later);
        assert_eq!(
            (after.taken_at_ms, after.taken_source, after.day_key),
            (Some(42), Some(TakenSource::Mtime), before.day_key),
            "今日の束へ跳ばない"
        );
        assert!(!after.taken_at_is_real(), "不明のまま");

        // 走査が中身の変化を見つけた行は、今の更新日時を拾う
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 2,
            mtime_ms: later + 5000,
        }])
        .unwrap();
        process_one(&mut db, &thumbs, 320, id, true).unwrap();
        assert_eq!(
            db.get_by_id(id).unwrap().unwrap().taken_at_ms,
            Some(later + 5000)
        );
    }

    #[test]
    fn process_one_does_not_read_a_whole_raw_for_one_tile() {
        // ライブラリのサムネイル生成が原寸（長辺1600）を要求すると、
        // 小さいプレビューしか持たない社ではファイル全体を読んで空振りする。
        // クラウドにしか実体が無ければ丸ごとハイドレートになる（ゲート2のP2）
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("sample.mrw");

        let jpeg_of = |w: u32, h: u32| {
            let img = image::RgbImage::from_fn(w, h, |x, y| {
                image::Rgb([(x % 256) as u8, (y % 256) as u8, 128])
            });
            let mut bytes = std::io::Cursor::new(Vec::new());
            image::DynamicImage::ImageRgb8(img)
                .write_to(&mut bytes, image::ImageFormat::Jpeg)
                .unwrap();
            bytes.into_inner()
        };
        // 先頭に小さい絵、16MBの走査範囲より後ろに大きい絵を置く
        let mut bytes = jpeg_of(160, 120);
        bytes.resize(bytes.len() + 16 * 1024 * 1024, 0);
        bytes.extend(jpeg_of(1600, 1200));
        std::fs::write(&src, &bytes).unwrap();

        let db_path = dir.path().join("test.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: bytes.len() as i64,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;

        process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).unwrap();
        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(
            rec.width,
            Some(160),
            "タイルは手前の絵で足りる。後ろまで探しに行くと全体を読んだ証拠になる"
        );

        // ビューアの経路は今までどおり後ろの原寸を掴む
        let full = read_exif(&src);
        let preview = full.thumbnail.expect("原寸を要求すれば後ろの絵が出る");
        assert_eq!(image::load_from_memory(&preview).unwrap().width(), 1600);
    }

    /// CR3の最小再現。`moov > uuid > CMT1` に原寸の申告を入れ、
    /// その後ろに埋め込みプレビューのJPEGを置く。
    fn fake_cr3(orig: Option<(u32, u32)>, preview: (u32, u32)) -> Vec<u8> {
        fake_cr3_oriented(orig, Some(preview), 1)
    }

    /// 向きを指定できる版。Orientation 6 は「90度回して表示する」＝縦位置。
    /// `preview` が `None` なら**絵を持たない**CR3（[`fake_cr3_without_preview`]）。
    fn fake_cr3_oriented(
        orig: Option<(u32, u32)>,
        preview: Option<(u32, u32)>,
        orientation: u32,
    ) -> Vec<u8> {
        fake_cr3_full(orig, preview, orientation, None)
    }

    /// CMT1に入れるタグの値。ASCIIは4バイトに収まらなければ
    /// IFDの後ろへ置いてオフセットで指す（TIFFの規則）。
    enum Cmt1<'a> {
        Long(u32),
        Ascii(&'a str),
    }

    /// メーカー名と機種名まで指定できる版。
    /// `camera` は `(Make, Model)`——旧Panasonicの `.RAW` と同じく、
    /// **寸法の申告は無いがカメラ名は読める**ファイルを作るために要る。
    fn fake_cr3_full(
        orig: Option<(u32, u32)>,
        preview: Option<(u32, u32)>,
        orientation: u32,
        camera: Option<(&str, &str)>,
    ) -> Vec<u8> {
        fn box_of(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
            let mut out = ((body.len() + 8) as u32).to_be_bytes().to_vec();
            out.extend_from_slice(kind);
            out.extend_from_slice(body);
            out
        }
        // ImageWidth(0x0100) / ImageLength(0x0101) 等を持つTIFF（リトルエンディアン）
        let mut cmt1 = b"II*\x00".to_vec();
        cmt1.extend(8u32.to_le_bytes());
        let mut entries: Vec<(u16, Cmt1)> = match orig {
            Some((w, h)) => vec![(0x0100, Cmt1::Long(w)), (0x0101, Cmt1::Long(h))],
            None => Vec::new(),
        };
        if let Some((make, model)) = camera {
            entries.push((0x010F, Cmt1::Ascii(make)));
            entries.push((0x0110, Cmt1::Ascii(model)));
        }
        if orientation != 1 {
            entries.push((0x0112, Cmt1::Long(orientation))); // Orientation
        }
        // TIFFのIFDはタグ番号の昇順
        entries.sort_by_key(|(tag, _)| *tag);
        // 4バイトに収まらない値を置く場所は、IFD（2 + 12*件数 + 4）の直後
        let tail_start = 8 + 2 + 12 * entries.len() as u32 + 4;
        let mut tail: Vec<u8> = Vec::new();
        cmt1.extend((entries.len() as u16).to_le_bytes());
        for (tag, value) in &entries {
            cmt1.extend(tag.to_le_bytes());
            match value {
                Cmt1::Long(v) => {
                    cmt1.extend(4u16.to_le_bytes()); // LONG
                    cmt1.extend(1u32.to_le_bytes());
                    cmt1.extend(v.to_le_bytes());
                }
                Cmt1::Ascii(text) => {
                    let mut bytes = text.as_bytes().to_vec();
                    bytes.push(0); // NUL終端まで数える
                    cmt1.extend(2u16.to_le_bytes()); // ASCII
                    cmt1.extend((bytes.len() as u32).to_le_bytes());
                    if bytes.len() <= 4 {
                        // 収まるなら埋め込む（規則。オフセットにすると読めない）
                        bytes.resize(4, 0);
                        cmt1.extend(bytes);
                    } else {
                        cmt1.extend((tail_start + tail.len() as u32).to_le_bytes());
                        tail.extend(bytes);
                    }
                }
            }
        }
        cmt1.extend(0u32.to_le_bytes()); // 次のIFDは無し
        cmt1.extend(tail);

        let mut uuid_body = vec![0u8; 16];
        uuid_body.extend(box_of(b"CMT1", &cmt1));
        let mut out = box_of(b"ftyp", b"crx ");
        out.extend(box_of(b"moov", &box_of(b"uuid", &uuid_body)));
        let Some(preview) = preview else {
            // **プレビューを持たないCR3**。CinemaDNGや、HDR PQのCR3を
            // 起こせない環境と同じ形（申告は読めるが絵が無い）
            return out;
        };

        let img = image::RgbImage::from_fn(preview.0, preview.1, |x, y| {
            image::Rgb([(x % 256) as u8, (y % 256) as u8, 128])
        });
        let mut jpeg = std::io::Cursor::new(Vec::new());
        image::DynamicImage::ImageRgb8(img)
            .write_to(&mut jpeg, image::ImageFormat::Jpeg)
            .unwrap();
        out.extend(jpeg.into_inner());
        out
    }

    /// プレビューを持たないCR3（申告は読めるが絵が無い）。
    fn fake_cr3_without_preview(orig: Option<(u32, u32)>) -> Vec<u8> {
        fake_cr3_oriented(orig, None, 1)
    }

    /// `process_one` が**絵を作れなくても**レコードを返す版。
    ///
    /// [`record_after_process`] は `unwrap()` するので使えない
    /// ——絵を作れないファイルは `Err` か [`ThumbOutcome::NoPreview`] で返る。
    /// **絵が出なかったこと自体も返す**——「素性は書いたが絵は無い」を
    /// 両方確かめたいので。
    fn record_after_failed_process(
        dir: &Path,
        name: &str,
        bytes: &[u8],
    ) -> (crate::MediaRecord, bool) {
        let src = dir.join(name);
        std::fs::write(&src, bytes).unwrap();
        let mut db = Db::open(&dir.join(format!("{name}.db"))).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: bytes.len() as i64,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let failed = !matches!(
            process_one(&mut db, &dir.join("thumbs"), 320, id, true),
            Ok(ThumbOutcome::Final | ThumbOutcome::Provisional)
        );
        (db.get_by_id(id).unwrap().unwrap(), failed)
    }

    /// 1件だけ入ったDBを作り、`process_one` まで通してレコードを返す。
    fn record_after_process(dir: &Path, name: &str, bytes: &[u8]) -> crate::MediaRecord {
        let src = dir.join(name);
        std::fs::write(&src, bytes).unwrap();
        let mut db = Db::open(&dir.join(format!("{name}.db"))).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: bytes.len() as i64,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        process_one(&mut db, &dir.join("thumbs"), 320, id, true).unwrap();
        db.get_by_id(id).unwrap().unwrap()
    }

    #[test]
    fn a_raw_without_a_preview_still_records_what_it_knows() {
        // **絵が作れないことと、素性が分からないことは別。**
        // 以前はプレビューの取得に失敗した時点で関数を抜けていたので、
        // 読めているEXIF（撮影日時・カメラ・原寸の申告）ごと捨てていた。
        // 撮影日がNULLだと mtime の日に並び、カメラの絞り込みからも消える。
        let dir = tempfile::tempdir().unwrap();
        // 名前に日付を入れて、日付が**どこか**から入ることを見る
        // （このCR3はEXIFに日時を持たないので、名前からの救済が働く）
        let (rec, failed) = record_after_failed_process(
            dir.path(),
            "2024-08-20 12.34.56.cr3",
            &fake_cr3_without_preview(Some((6000, 4000))),
        );

        assert!(failed, "絵は作れない（失敗として数えられること）");
        assert_eq!(
            (rec.width, rec.height),
            (Some(6000), Some(4000)),
            "原寸の申告は読めているので記録する"
        );
        assert_eq!(
            rec.preview_width, None,
            "絵を掴めていないので「確かめた」印は付けない（後追いの対象に残す）"
        );
        assert_ne!(
            rec.taken_at_ms,
            Some(rec.mtime_ms),
            "撮影日は mtime へ落ちない（名前の日付を拾う）"
        );
        assert_eq!(
            rec.thumb_state, THUMB_STATE_NO_PREVIEW,
            "最後まで探して無かったので、二度と探さない印が付く"
        );
    }

    /// Panasonicの `.rw2` / `.raw` の最小再現。版番号に `U`（0x55）を書き、
    /// IFD0にセンサーの縁を置く——**絵を持たない**個体。
    fn fake_panasonic_raw(borders: [u16; 6]) -> Vec<u8> {
        fake_panasonic_raw_declaring(borders, None)
    }

    /// `PixelXDimension` を持たせられる版。手元の実物（`.raw`・`.rwl`・`.rw2`
    /// のいずれも）は申告を持たないが、**申告が縁より優先される**という
    /// 決めごとは、実物が出てくる前に固めておく。
    fn fake_panasonic_raw_declaring(borders: [u16; 6], declared: Option<(u16, u16)>) -> Vec<u8> {
        let short = |tag: u16, value: u16| -> Vec<u8> {
            let mut e = tag.to_le_bytes().to_vec();
            e.extend(3u16.to_le_bytes()); // SHORT
            e.extend(1u32.to_le_bytes());
            e.extend(value.to_le_bytes());
            e.extend([0, 0]); // 4バイトぶんの残り
            e
        };
        let count = borders.len() as u16 + u16::from(declared.is_some());
        // Exif IFDは、IFD0（2 + 12*件数 + 4）の直後に置く
        let exif_ifd = 8 + 2 + 12 * u32::from(count) + 4;

        let mut out = b"II\x55\x00".to_vec(); // 版番号が42ではないのがPanasonic
        out.extend(8u32.to_le_bytes());
        out.extend(count.to_le_bytes());
        for (i, value) in borders.iter().enumerate() {
            out.extend(short(0x0002 + i as u16, *value));
        }
        if declared.is_some() {
            let mut e = 0x8769u16.to_le_bytes().to_vec(); // ExifIFDPointer
            e.extend(4u16.to_le_bytes()); // LONG
            e.extend(1u32.to_le_bytes());
            e.extend(exif_ifd.to_le_bytes());
            out.extend(e);
        }
        out.extend(0u32.to_le_bytes()); // 次のIFDは無し
        if let Some((w, h)) = declared {
            out.extend(2u16.to_le_bytes());
            out.extend(short(0xA002, w)); // PixelXDimension
            out.extend(short(0xA003, h)); // PixelYDimension
            out.extend(0u32.to_le_bytes());
        }
        out
    }

    #[test]
    fn a_panasonic_raw_without_a_preview_still_records_its_size() {
        // 絵も `PixelXDimension` も無いが、**縁は書いてある**。
        // 埋まれば `ids_missing_metadata`（`width IS NULL OR width = 0`）から
        // 恒久的に外れ、絵の無い枠も正しい縦横比で並ぶ
        let dir = tempfile::tempdir().unwrap();
        //                        センサー幅  高さ  上  左   下     右
        let bytes = fake_panasonic_raw([3880, 2170, 4, 12, 2164, 3852]);
        let (rec, failed) = record_after_failed_process(dir.path(), "lx1.rw2", &bytes);
        assert!(failed, "絵は無いので作れない");
        assert_eq!(
            (rec.width, rec.height),
            (Some(3840), Some(2160)),
            "縁の内側が原本の寸法（DMC-LX1と同じ値）"
        );
        assert_eq!(rec.preview_width, None, "掴んでいない絵の寸法は書かない");
    }

    #[test]
    fn only_panasonic_extensions_have_their_borders_read() {
        // 拡張子で切っている。同じ中身でもPanasonic系でなければ見に行かない
        // ——0x0002〜0x0007 は他社のIFD0では別の意味を持ちうる
        let dir = tempfile::tempdir().unwrap();
        let bytes = fake_panasonic_raw([3880, 2170, 4, 12, 2164, 3852]);
        let (rec, failed) = record_after_failed_process(dir.path(), "notpana.nef", &bytes);
        assert!(failed);
        assert_eq!(rec.width, None, "Panasonic以外では縁を寸法として読まない");
    }

    #[test]
    fn a_declaration_still_wins_over_the_borders() {
        // 縁を見るのは**申告が無いときだけ**。手元のPanasonic系は
        // `.raw`・`.rwl`・`.rw2` のどれも `PixelXDimension` を持たないので、
        // この枝を踏む実物はまだ無い——だから決めごとのほうを留めておく。
        // 逆にすると、申告を持つ新しい機種が出た日に黙って縁が勝つ
        let dir = tempfile::tempdir().unwrap();
        let bytes = fake_panasonic_raw_declaring(
            [3880, 2170, 4, 12, 2164, 3852], // 縁は 3840x2160
            Some((3000, 2000)),              // 申告は別の値
        );
        let (rec, failed) = record_after_failed_process(dir.path(), "declared.rw2", &bytes);
        assert!(failed);
        assert_eq!(
            (rec.width, rec.height),
            (Some(3000), Some(2000)),
            "申告があるなら縁は見に行かない"
        );
    }

    #[test]
    fn a_raw_with_no_declaration_keeps_its_date_and_camera() {
        // 旧Panasonicの `.RAW`（DMC-LX1 / DMC-FZ8）と同じ形——**絵も寸法の申告も
        // 無いが、カメラ名と撮影日時は読める**。以前はここで丸ごと抜けていたので、
        // 2枚とも取り込んだ日の束に並び、カメラの絞り込みからも消えていた。
        //
        // 寸法に触らない判断そのものは正しい: 申告が無ければ0しか書けず、
        // `update_metadata` は列を**無条件に**上書きするので、OSから借りて
        // 入れた寸法まで潰す。諦めるのは寸法**だけ**でよい
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("2018-06-19 10.11.12.raw.cr3");
        std::fs::write(
            &src,
            fake_cr3_full(None, None, 1, Some(("Panasonic", "DMC-LX1"))),
        )
        .unwrap();
        let mut db = Db::open(&dir.path().join("bare.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        // OSから寸法だけ借りている状態（申告が無いので、これが唯一の寸法）
        db.update_shell_metadata(id, 4224, 2376, None::<i64>)
            .unwrap();

        assert_eq!(
            process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).unwrap(),
            ThumbOutcome::NoPreview,
            "絵は無いので作れない"
        );

        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(
            (rec.width, rec.height),
            (Some(4224), Some(2376)),
            "OSから借りた寸法を0で潰さない"
        );
        assert_eq!(
            db.list_cameras().unwrap(),
            vec![("Panasonic DMC-LX1".to_string(), 1)],
            "読めているカメラ名は記録する（カメラの絞り込みに出る）"
        );
        assert_eq!(
            rec.taken_at_ms,
            crate::namedate::guess_taken_at(&rec.path),
            "撮影日は名前から拾った日付そのもの（mtime へ落ちていない）"
        );
    }

    #[test]
    fn a_raw_with_nothing_readable_still_gets_a_date() {
        // 申告もカメラ名も日付も無い個体。それでも `taken_at_ms` は
        // 絵のある道と同じ順（EXIF → OSのプロパティ → 名前 → mtime）で
        // 決めておく。この行は `width` がNULLのままなので、
        // `ids_missing_metadata` が起動のたびに投げ直す
        // （`rows_with_fallback_taken_at` のほうは、名前から mtime と違う日時を
        //  拾える行だけに絞られるので、この個体は通らない）
        let dir = tempfile::tempdir().unwrap();
        let (rec, failed) =
            record_after_failed_process(dir.path(), "bare.cr3", &fake_cr3_without_preview(None));
        assert!(failed);
        assert_eq!(rec.width, None, "申告が無いので寸法は触らない");
        assert_eq!(rec.taken_at_ms, Some(rec.mtime_ms), "最後の手段の mtime");
    }

    #[test]
    fn a_date_we_already_had_survives_a_pass_that_reads_nothing() {
        // **同じ行に何度も来る。** 絵を作れないファイルは `width` が埋まらないので、
        // `ids_missing_metadata` が起動のたびに投げ直す。1周目にOSのプロパティから
        // 正しい撮影日が入り、2周目にたまたま何も取れなかった（同期の途中で
        // Shellが黙る等）とき、最後の mtime へ落とすと**正しい日付を
        // 取り込んだ日で塗り潰す**——取り込んだ日の束に並び直してしまう
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("bare.cr3");
        std::fs::write(&src, fake_cr3_without_preview(None)).unwrap();
        let mut db = Db::open(&dir.path().join("again.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        // 1周目にOSのプロパティから入った日付（寸法は返らなかった）
        db.update_shell_metadata(id, 0, 0, Some(1_500_000_000_000))
            .unwrap();

        // 2周目。EXIFも名前も何も出さない
        assert_eq!(
            process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).unwrap(),
            ThumbOutcome::NoPreview
        );

        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(
            rec.taken_at_ms,
            Some(1_500_000_000_000),
            "前に読めた日付を mtime で塗り潰さない"
        );
        assert_eq!(rec.day_key, 20170714, "並ぶ日も動かない");
        assert_eq!(rec.width, None, "申告が無いので寸法は触らないまま");
    }

    #[test]
    fn a_misleading_filename_does_not_move_a_date_we_already_read() {
        // 名前からの日付は**最後の手段の推測**で、EXIFやOSのプロパティより
        // 強いことは無い。ところがこの行は投げ直され続けるので、
        // 1周だけ何も読めなければ、名前の日付が正しい日付を追い出せてしまう。
        // 実物の名前は当てにならない——コピー時に付け直された日付、
        // 別の写真から引き継いだ連番、機種名に紛れた数字
        let dir = tempfile::tempdir().unwrap();
        // 名前は2024-08-20と言っているが、前に読めた日付は2017-07-14
        let src = dir.path().join("2024-08-20 12.34.56.cr3");
        std::fs::write(&src, fake_cr3_without_preview(None)).unwrap();
        let mut db = Db::open(&dir.path().join("named.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        db.update_shell_metadata(id, 0, 0, Some(1_500_000_000_000))
            .unwrap();

        assert_eq!(
            process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).unwrap(),
            ThumbOutcome::NoPreview
        );

        assert_eq!(
            db.get_by_id(id).unwrap().unwrap().taken_at_ms,
            Some(1_500_000_000_000),
            "名前の推測が、前に読めた日付を追い出さない"
        );
    }

    #[test]
    fn a_row_still_sitting_on_its_mtime_can_still_be_fixed_by_its_name() {
        // 逆側の歯止め。出どころ `mtime` は「まだ何も分かっていない」印で（F2）、
        // `rows_with_fallback_taken_at` が名前で直させるために投げ直している行。
        // ここを「前に読めた値」として守ると、その道を塞ぐ
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("2024-08-20 12.34.56.cr3");
        std::fs::write(&src, fake_cr3_without_preview(None)).unwrap();
        let mut db = Db::open(&dir.path().join("stale.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        // 前の周が mtime まで落ちた後の状態（＝まだ何も分かっていない行）
        db.update_shell_metadata(id, 0, 0, TakenAt::tag(Some(42), TakenSource::Mtime))
            .unwrap();

        assert_eq!(
            process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).unwrap(),
            ThumbOutcome::NoPreview
        );

        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(
            rec.taken_at_ms,
            crate::namedate::guess_taken_at(&src),
            "mtimeのままの行は、名前で直る"
        );
        assert_eq!(rec.taken_source, Some(TakenSource::Name));
    }

    #[test]
    fn a_half_synced_file_keeps_its_place_in_the_camera_sweep() {
        // **`readable` はEXIFが解けた証拠にならない。** 途中まで同期された
        // ファイルは、パーサが `UnexpectedEof` を `InvalidFormat` に畳むので
        // 「読み出しは1つも失敗していない」＝ `readable` が真のまま、
        // `ExifData` だけが空で来る。ここで「確認済みだがカメラ情報なし」を
        // 焼き付けると、実体が揃った後も `cameras_to_backfill`
        // （`camera_id IS NULL AND width IS NOT NULL`）から**永久に外れる**
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("still-syncing.jpg");
        std::fs::write(&src, b"not a jpeg yet").unwrap();
        let mut db = Db::open(&dir.path().join("half.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 14,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        // OSのプロパティからは寸法だけ返っている（カメラは未確認のまま）
        db.update_shell_metadata(id, 4032, 3024, None::<i64>)
            .unwrap();

        assert!(
            process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).is_err(),
            "中身が無いので絵は作れない"
        );

        assert_eq!(
            db.get_by_id(id).unwrap().unwrap().width,
            Some(4032),
            "OSが入れた寸法を潰さない"
        );
        assert_eq!(
            db.cameras_to_backfill(0, 10).unwrap().len(),
            1,
            "カメラ後追いの対象に残る（camera_id はNULLのまま）"
        );
    }

    #[test]
    fn a_file_we_cannot_read_keeps_its_place_in_the_camera_sweep() {
        // 読めない理由はいくらでもある——外付けが未接続・共有ロック・権限。
        // そこへ「確認済みだがカメラ情報なし」を焼き付けると、
        // `cameras_to_backfill` は `camera_id IS NULL` を見るので、
        // **次に読める日が来ても二度と拾わない**（ドライブを挿し忘れた1回の
        // 起動で、そのライブラリのカメラ絞り込みが死ぬ）
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("unplugged.cr3");
        std::fs::write(&src, fake_cr3(Some((6000, 4000)), (480, 320))).unwrap();
        let mut db = Db::open(&dir.path().join("sweep.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        // OSから借りた寸法と日付だけが入っている状態（カメラは未確認のまま）
        db.update_shell_metadata(id, 6000, 4000, Some(1_500_000_000_000))
            .unwrap();

        // ここでドライブが抜ける
        std::fs::remove_file(&src).unwrap();
        assert!(
            process_one(&mut db, &dir.path().join("thumbs"), 320, id, true).is_err(),
            "読めないので絵は作れない"
        );

        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(rec.width, Some(6000), "OSが入れた寸法を0で潰さない");
        assert_eq!(
            rec.taken_at_ms,
            Some(1_500_000_000_000),
            "OSが入れた日付を mtime で上書きしない"
        );
        assert_eq!(
            db.cameras_to_backfill(0, 10).unwrap().len(),
            1,
            "カメラ後追いの対象に残る（camera_id がNULLのまま）"
        );
    }

    #[test]
    fn raw_records_the_original_and_preview_sizes_separately() {
        // HDR PQのCR3と同じ形: 原寸6000x4000に対して、配るのは小さいプレビュー。
        // 数字だけ小さくして同じ縦横比（3:2）にしてある
        let dir = tempfile::tempdir().unwrap();
        let rec = record_after_process(
            dir.path(),
            "declared.cr3",
            &fake_cr3(Some((6000, 4000)), (480, 320)),
        );
        assert_eq!(
            (rec.width, rec.height),
            (Some(6000), Some(4000)),
            "width/height は原本（CMT1の申告）"
        );
        assert_eq!(
            (rec.preview_width, rec.preview_height),
            (Some(480), Some(320)),
            "配る絵の寸法は別の列。ビューアの下敷きと先読みの予算がこれで決まる"
        );
    }

    #[test]
    fn without_a_declaration_the_preview_size_is_recorded_as_the_original() {
        // 原寸の申告を持たない社（Nikon NEF・Olympus ORF 等）は今までどおり。
        // 分からない値をでっち上げるより、掴んでいる絵の寸法を入れる
        let dir = tempfile::tempdir().unwrap();
        let rec = record_after_process(dir.path(), "plain.cr3", &fake_cr3(None, (480, 320)));
        assert_eq!((rec.width, rec.height), (Some(480), Some(320)));
        assert_eq!(
            (rec.preview_width, rec.preview_height),
            (Some(480), Some(320)),
            "RAWは同じ値でも書く。NULLのままだと後追いが毎回拾ってしまう"
        );
    }

    #[test]
    fn outside_raw_the_real_size_wins_over_the_declaration() {
        // 編集で縮めた写真は `PixelXDimension` が古いまま残ることがある。
        // 40x30 の絵に 8000x6000 と申告させて、実物のほうが勝つことを見る
        let dir = tempfile::tempdir().unwrap();
        let img = image::RgbImage::new(40, 30);
        let mut jpeg = std::io::Cursor::new(Vec::new());
        image::DynamicImage::ImageRgb8(img)
            .write_to(&mut jpeg, image::ImageFormat::Jpeg)
            .unwrap();
        let bytes = jpeg_with_lying_exif(&jpeg.into_inner(), 8000, 6000);
        // 仕込みが効いているか（効いていなければこのテストは何も見張らない）
        let exif = exif::Reader::new()
            .read_from_container(&mut std::io::Cursor::new(&bytes))
            .expect("仕込んだEXIFが読める");
        assert_eq!(
            crate::raw::exif_declared_dimensions(&exif),
            Some((8000, 6000)),
            "申告そのものは読める状態にある"
        );

        let rec = record_after_process(dir.path(), "a.jpg", &bytes);
        assert_eq!(
            (rec.width, rec.height),
            (Some(40), Some(30)),
            "RAW以外は申告を捨てて実物のヘッダを読む"
        );
        assert_eq!(
            (rec.preview_width, rec.preview_height),
            (None, None),
            "配るのが原本そのものなら列は空のまま"
        );
    }

    /// JPEGの先頭に APP1(Exif) を挿し込み、`PixelXDimension` に嘘を書く。
    fn jpeg_with_lying_exif(jpeg: &[u8], width: u32, height: u32) -> Vec<u8> {
        // Exif IFD（0xA002/0xA003）を IFD0 の 0x8769 からぶら下げる
        const EXIF_AT: u32 = 0x100;
        let mut tiff = b"II*\x00".to_vec();
        tiff.extend(8u32.to_le_bytes());
        tiff.extend(1u16.to_le_bytes()); // IFD0 は1件
        tiff.extend(0x8769u16.to_le_bytes());
        tiff.extend(4u16.to_le_bytes()); // LONG
        tiff.extend(1u32.to_le_bytes());
        tiff.extend(EXIF_AT.to_le_bytes());
        tiff.extend(0u32.to_le_bytes()); // 次のIFDは無し
        tiff.resize(EXIF_AT as usize, 0);
        tiff.extend(2u16.to_le_bytes()); // Exif IFD は2件
        for (tag, value) in [(0xA002u16, width), (0xA003, height)] {
            tiff.extend(tag.to_le_bytes());
            tiff.extend(4u16.to_le_bytes());
            tiff.extend(1u32.to_le_bytes());
            tiff.extend(value.to_le_bytes());
        }
        tiff.extend(0u32.to_le_bytes());

        let mut payload = b"Exif\x00\x00".to_vec();
        payload.extend_from_slice(&tiff);
        let mut out = jpeg[..2].to_vec(); // SOI
        out.extend(0xFFE1u16.to_be_bytes()); // APP1
        out.extend(((payload.len() + 2) as u16).to_be_bytes());
        out.extend_from_slice(&payload);
        out.extend_from_slice(&jpeg[2..]);
        out
    }

    /// TIFF系RAWの最小再現。Exif IFDに申告を置き、後ろにプレビューJPEGを付ける。
    ///
    /// CR3（`CMT1`）とは**別の経路**（`read_exif_container` → Exif IFD）を通るので、
    /// こちらも端から端まで1本要る。
    fn fake_cr2(declared: (u32, u32), preview: (u32, u32)) -> Vec<u8> {
        const EXIF_AT: u32 = 0x100;
        let le = |v: u32| v.to_le_bytes();
        let mut tiff = b"II*".to_vec();
        tiff.push(0);
        tiff.extend(le(8));
        tiff.extend(1u16.to_le_bytes()); // IFD0 は ExifIFDPointer だけ
        tiff.extend(0x8769u16.to_le_bytes());
        tiff.extend(4u16.to_le_bytes()); // LONG
        tiff.extend(le(1));
        tiff.extend(le(EXIF_AT));
        tiff.extend(le(0));
        tiff.resize(EXIF_AT as usize, 0);
        tiff.extend(2u16.to_le_bytes());
        for (tag, value) in [(0xA002u16, declared.0), (0xA003, declared.1)] {
            tiff.extend(tag.to_le_bytes());
            tiff.extend(4u16.to_le_bytes());
            tiff.extend(le(1));
            tiff.extend(le(value));
        }
        tiff.extend(le(0));

        let img = image::RgbImage::from_fn(preview.0, preview.1, |x, y| {
            image::Rgb([(x % 256) as u8, (y % 256) as u8, 128])
        });
        let mut jpeg = std::io::Cursor::new(Vec::new());
        image::DynamicImage::ImageRgb8(img)
            .write_to(&mut jpeg, image::ImageFormat::Jpeg)
            .unwrap();
        tiff.extend(jpeg.into_inner());
        tiff
    }

    #[test]
    fn raw_declaring_in_the_container_also_moves_to_the_original_size() {
        // CR3の `CMT1` ではなく Exif IFD の `PixelXDimension` を通る経路。
        // `read_exif_inner` はRAW以外を落とす早期returnと `patched_tiff_metadata`
        // による丸ごと差し替えを持つので、`original` がそこを生き延びるかを見る
        let dir = tempfile::tempdir().unwrap();
        let bytes = fake_cr2((3504, 2336), (480, 320));
        let rec = record_after_process(dir.path(), "a.cr2", &bytes);
        assert_eq!((rec.width, rec.height), (Some(3504), Some(2336)));
        assert_eq!(
            (rec.preview_width, rec.preview_height),
            (Some(480), Some(320))
        );

        // 後追いの経路も同じ答えを出す
        let src = dir.path().join("b.cr2");
        std::fs::write(&src, &bytes).unwrap();
        let dims = backfilled_dimensions(&src, 480, 320).expect("開ける");
        assert_eq!((dims.width, dims.height), (3504, 2336));
        assert_eq!(dims.preview, Some((480, 320)));
    }

    #[test]
    fn a_portrait_raw_records_both_sizes_the_right_way_up() {
        // 向きを当て忘れると、一覧の枠だけ横向きのまま縦の絵が入る
        let dir = tempfile::tempdir().unwrap();
        let rec = record_after_process(
            dir.path(),
            "portrait.cr3",
            &fake_cr3_oriented(Some((6000, 4000)), Some((480, 320)), 6),
        );
        assert_eq!(
            (rec.width, rec.height),
            (Some(4000), Some(6000)),
            "原本も入れ替わる"
        );
        assert_eq!(
            (rec.preview_width, rec.preview_height),
            (Some(320), Some(480)),
            "プレビューも同じ向きで揃える（片方だけ回すと縦横比が食い違う）"
        );
    }

    #[test]
    fn the_backfill_applies_orientation_too() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("portrait.cr3");
        std::fs::write(
            &src,
            fake_cr3_oriented(Some((6000, 4000)), Some((480, 320)), 6),
        )
        .unwrap();
        // DBに入っているのは向きを当てた後の値（320x480）
        let dims = backfilled_dimensions(&src, 320, 480).expect("開ける");
        assert_eq!((dims.width, dims.height), (4000, 6000));
        assert_eq!(dims.preview, Some((320, 480)));
    }

    #[test]
    fn the_backfill_swaps_in_the_original_size_when_the_declaration_reads() {
        // 段階F-4より前に取り込んだ行の想定: width/height にプレビューの寸法が
        // 入っていて、preview_* は空
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("old.cr3");
        std::fs::write(&src, fake_cr3(Some((6000, 4000)), (480, 320))).unwrap();
        let dims = backfilled_dimensions(&src, 480, 320).expect("開ける");
        assert_eq!((dims.width, dims.height), (6000, 4000));
        assert_eq!(dims.preview, Some((480, 320)));
    }

    #[test]
    fn without_a_declaration_the_backfill_marks_the_current_value_as_checked() {
        // 印を残さないと、申告を持たない社（NEF・ORF 等）を毎回の起動で読み直す
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("old.cr3");
        std::fs::write(&src, fake_cr3(None, (480, 320))).unwrap();
        let dims = backfilled_dimensions(&src, 480, 320).expect("開ける");
        assert_eq!((dims.width, dims.height), (480, 320));
        assert_eq!(
            dims.preview,
            Some((480, 320)),
            "確かめた印として同じ値を書く"
        );
    }

    #[test]
    fn the_backfill_follows_the_db_even_with_no_orientation_declared() {
        // 3周目で変えたところ。Orientationを読み直す実装では拾えない形
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("noorient.cr3");
        // 向きの申告は入れない（Orientation は 1 のまま）
        std::fs::write(&src, fake_cr3(Some((6000, 4000)), (480, 320))).unwrap();
        // DBに入っているのは縦位置として記録された値
        let dims = backfilled_dimensions(&src, 320, 480).expect("開ける");
        assert_eq!(
            (dims.width, dims.height),
            (4000, 6000),
            "申告が横長でも、DBが縦なら縦へ揃える"
        );
    }

    #[test]
    fn a_square_preview_is_decided_by_the_declared_orientation() {
        // 縦横から向きを推せない唯一の形。推すと縦位置が横枠で記録され、
        // しかも確かめた印が付いて二度と直らない。
        //
        // **見張るのは横位置の側**（ゲート2の5周目のP2）。縦位置（Orientation 6）
        // だけを試しても、正方形の枝を丸ごと消したときの答えと一致してしまう
        // ——推す式は「DBが正方形で申告が横長」を向きが違うと読んで裏返すので、
        // たまたま正しい (4000, 6000) を返す。差が出るのは申告が90度系でないとき
        let dir = tempfile::tempdir().unwrap();

        // 横位置（申告なし＝Orientation 1）。推す式なら裏返して縦にしてしまう
        let flat = dir.path().join("square-flat.cr3");
        std::fs::write(
            &flat,
            fake_cr3_oriented(Some((6000, 4000)), Some((320, 320)), 1),
        )
        .unwrap();
        let dims = backfilled_dimensions(&flat, 320, 320).expect("開ける");
        assert_eq!((dims.width, dims.height), (6000, 4000), "横位置のまま");

        // 縦位置（Orientation 6）
        let upright = dir.path().join("square-upright.cr3");
        std::fs::write(
            &upright,
            fake_cr3_oriented(Some((6000, 4000)), Some((320, 320)), 6),
        )
        .unwrap();
        let dims = backfilled_dimensions(&upright, 320, 320).expect("開ける");
        assert_eq!((dims.width, dims.height), (4000, 6000), "縦位置へ揃える");
    }

    #[test]
    fn the_backfill_does_not_walk_the_boxes_for_a_date() {
        // 後追いに要るのは寸法の申告と向きだけ。「撮影日時が空だから」で箱を
        // 辿ると、箱を持たない社（X3F・FFF・MOS）でも1件あたり1MB読み直す。
        // 辿ったかどうかは**箱の中身が拾えたか**で分かるので、CR3の箱を
        // わざと別の拡張子で置いて見る
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("boxed.x3f");
        std::fs::write(&src, fake_cr3(Some((6000, 4000)), (480, 320))).unwrap();

        assert!(
            read_exif_declaration(&src).unwrap().original.is_none(),
            "後追いは箱を辿らない（CR3の拡張子でないので用も無い）"
        );
        assert_eq!(
            read_exif_meta(&src).original,
            Some((6000, 4000)),
            "日付が要る経路は今までどおり辿る"
        );
    }

    #[test]
    fn a_read_that_failed_midway_still_looks_for_a_picture() {
        // コンテナ読みは開けた後に落ちることがある（TIFF系RAWはファイル全体を
        // 読むので、巨大なRAWや外付けの一瞬の切断）。降りてしまうと、先頭16MBに
        // ある埋め込みプレビューから作れたはずのサムネイルまで落とす
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("halfread.cr2");
        std::fs::write(&src, fake_cr2((3504, 2336), (480, 320))).unwrap();

        let (data, readable) = read_exif_from(&src, Container::ReadFailed, Want::Image(320));
        assert!(data.thumbnail.is_some(), "絵は先へ進んで見つける");
        assert!(!readable, "「読めた」は取り下げたまま");
        assert!(
            data.original.is_none(),
            "原寸の申告はコンテナにしか無いので取れない"
        );

        // 開けなかったほうは先を読まない（この先の開き直し2回も同じ理由で落ちる）
        let (data, readable) = read_exif_from(&src, Container::Unopenable, Want::Image(320));
        assert!(data.thumbnail.is_none(), "絵も探さずに降りる");
        assert!(!readable);
    }

    #[test]
    fn a_file_whose_read_failed_is_not_read_whole_for_a_date() {
        // 日付が絵の中にしか無い社のための探索は、要求する長辺が大きいので
        // **16MBで止まらず最大128MBまで読む**。読み出しが落ちた直後の
        // ファイルにそれを払う意味は無い
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("photo.raf");
        let mut buf = b"FUJIFILMCCD-RAW ".to_vec(); // TIFFではないヘッダ
        buf.extend_from_slice(&jpeg_with_taken_at(64, 48, "2019:08:11 12:00:00"));
        std::fs::write(&path, &buf).unwrap();

        // 素通りする社（コンテナ読みは `Empty`）は従来どおり降りて日付を拾う
        let (data, _) = read_exif_from(&path, Container::Empty, Want::Meta);
        assert!(data.taken_at_ms.is_some(), "正常時は今までどおり拾う");

        let (data, readable) = read_exif_from(&path, Container::ReadFailed, Want::Meta);
        assert!(data.taken_at_ms.is_none(), "落ちた直後は降りない");
        assert!(!readable);
    }

    #[test]
    fn a_raw_that_could_not_be_read_through_is_not_marked_as_checked() {
        // 上の続き: 絵が見つかっても、原寸の申告が取れていないのに印を付けると
        // 「プレビューの寸法を原寸と名乗る行」が確定して二度と直らない
        let readable = recorded_dimensions(true, true, (3504, 2336), (480, 320), 1);
        assert_eq!(
            (readable.width, readable.height, readable.preview),
            (3504, 2336, Some((480, 320)))
        );
        let broken = recorded_dimensions(true, false, (480, 320), (480, 320), 1);
        assert_eq!(
            broken.preview, None,
            "印が付かなければ後追いが読める日に直す"
        );
        // RAW以外は配るのが原本そのものなので、読めていても印は付かない
        assert_eq!(
            recorded_dimensions(false, true, (480, 320), (480, 320), 1).preview,
            None
        );
        // 90度系の向きは原本にもプレビューにも掛かる
        let turned = recorded_dimensions(true, true, (6000, 4000), (1620, 1080), 6);
        assert_eq!(
            (turned.width, turned.height, turned.preview),
            (4000, 6000, Some((1080, 1620)))
        );
    }

    #[test]
    fn a_file_that_cannot_be_opened_is_not_marked_as_checked() {
        // 権限や共有ロックで一時的に読めないだけなら、読める日に拾い直す
        let dir = tempfile::tempdir().unwrap();
        let missing = dir.path().join("gone.cr3");
        assert!(backfilled_dimensions(&missing, 480, 320).is_none());
    }

    #[cfg(windows)]
    #[test]
    fn a_raw_under_a_sharing_lock_is_not_marked_as_checked() {
        // **見ているのは入口だけ**——ロックを先に握るので、最初の
        // `File::open` で落ちる。「1度目は通ったのに2度目が落ちる」隙間は
        // ここからは作れないので、そちらは下位の関数を直接見る側で見張る
        // （`raw::a_cr3_whose_boxes_cannot_be_walked_is_told_apart_from_an_empty_one`
        // と `raw::an_unreadable_orf_is_told_apart_from_a_non_applicable_one`）。
        // それでも `is_file()` の門を通った後で読めなくなる筋は実在するので、
        // 後追いの入口として1本置いておく
        use std::os::windows::fs::OpenOptionsExt;
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("locked.cr3");
        std::fs::write(&src, fake_cr3(Some((6000, 4000)), (480, 320))).unwrap();
        // ロック前は読める（テストの仕込みが効いていることの確認）
        assert!(backfilled_dimensions(&src, 480, 320).is_some());

        // 共有を許さずに開いたまま持つ（他のプロセスが編集中のRAWと同じ状態）
        let _lock = std::fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(&src)
            .unwrap();
        assert!(
            backfilled_dimensions(&src, 480, 320).is_none(),
            "読めないうちは印を付けない（読める日に拾い直す）"
        );
    }

    #[test]
    fn the_backfill_distrusts_a_declaration_smaller_than_the_current_value() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("old.cr3");
        std::fs::write(&src, fake_cr3(Some((160, 120)), (480, 320))).unwrap();
        let dims = backfilled_dimensions(&src, 480, 320).expect("開ける");
        assert_eq!((dims.width, dims.height), (480, 320));
        assert_eq!(
            dims.preview,
            Some((480, 320)),
            "拒んだときも確かめた印は残す（残さないと毎回読み直す）"
        );
    }

    #[test]
    fn a_declaration_smaller_than_the_preview_is_distrusted() {
        // 申告を読み違えたときに、記録が実物より小さくなるのを防ぐ門
        let dir = tempfile::tempdir().unwrap();
        let rec = record_after_process(
            dir.path(),
            "shrunk.cr3",
            &fake_cr3(Some((160, 120)), (480, 320)),
        );
        assert_eq!((rec.width, rec.height), (Some(480), Some(320)));
        assert_eq!(
            (rec.preview_width, rec.preview_height),
            (Some(480), Some(320)),
            "RAWなので確かめた印は残る"
        );
    }

    #[test]
    fn thumbnails_in_the_old_layout_are_deleted_on_rebuild() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("photo.jpg");
        make_test_jpeg(&src, 800, 600);

        let db_path = dir.path().join("test.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 1,
            mtime_ms: 42,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;

        // 旧配置（フラットなthumbs/{id}.jpg）にサムネイルがある状態を再現
        let thumbs = dir.path().join("thumbs");
        std::fs::create_dir_all(&thumbs).unwrap();
        let old_path = thumbs.join(format!("{id}.jpg"));
        std::fs::write(&old_path, b"old-thumb").unwrap();
        db.update_thumb_path(id, &old_path, 1, None).unwrap();

        process_one(&mut db, &thumbs, 320, id, true).unwrap();
        assert!(!old_path.exists(), "旧サムネイルが削除される");
        let rec = db.get_by_id(id).unwrap().unwrap();
        assert!(rec.thumb_path.unwrap().extension().unwrap() == "webp");
    }

    #[test]
    fn the_queue_hands_out_visible_work_first() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2, 3, 4, 5]);
        queue.prioritize(&[4, 3]);
        // 見えている順に先に渡す。自動の列で待っていた（まだ読んでいない）写真なので、まず素性だけ
        assert_eq!(queue.pop(), Some((4, false)));
        assert_eq!(queue.pop(), Some((3, false)));
        queue.complete(4);
        queue.complete(3);
        // 読み終えた写真を頼み直すと、優先キュー由来の want_final = true（高品質まで生成）
        queue.prioritize(&[4]);
        assert_eq!(queue.pop(), Some((4, true)));
        assert_eq!(queue.pop(), Some((1, false)));
        assert_eq!(queue.pop(), Some((2, false)));
        assert_eq!(queue.pop(), Some((5, false)));
    }

    #[test]
    fn the_queue_ignores_duplicate_pushes() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2]);
        queue.enqueue(&[2, 3]);
        assert_eq!(queue.pop(), Some((1, false)));
        assert_eq!(queue.pop(), Some((2, false)));
        assert_eq!(queue.pop(), Some((3, false)));
    }

    #[test]
    fn an_id_in_flight_is_not_pushed_again_until_complete() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[1]);
        assert_eq!(queue.pop(), Some((1, false))); // 1は処理中になる
        queue.enqueue(&[1]); // 処理中 → 無視される
        queue.enqueue(&[2]);
        assert_eq!(queue.pop(), Some((2, false)));
        queue.complete(1); // 処理完了 → 再投入可能に
        queue.enqueue(&[1]);
        assert_eq!(queue.pop(), Some((1, false)));
    }

    /// [`ThumbQueue::pop`] を**固まらずに**試すための包み。
    ///
    /// `pop` はキューが空なら返らない。ここで見張っているのは
    /// **仕事が黙って消える**類の壊れ方（dev #22）なので、素で呼ぶと
    /// 壊れたときに試験が落ちずに固まり、CIの時間を食い切ってしまう。
    /// **試験は落ちて教えるものである。**
    fn pop_within(queue: &ThumbQueue, secs: u64) -> Option<(i64, bool)> {
        let queue = queue.clone();
        let (tx, rx) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            let _ = tx.send(queue.pop());
        });
        rx.recv_timeout(std::time::Duration::from_secs(secs))
            .expect("キューから仕事が出てこない（消えている）")
    }

    /// 「残り n枚」は新しく読む写真だけを数え、済んだら減る（pictkura-dev #64）。列に居ない id には印を付けない
    #[test]
    fn fresh_pending_counts_only_marked_ids_until_they_complete() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2, 3]);
        // 2 と 3 だけが新しい写真。9 は列に居ないので数えない
        queue.mark_fresh(&[2, 3, 9]);
        assert_eq!(queue.fresh_pending(), 2);
        // 処理中も数える（最後の重い数枚を読んでいる間に「終わった」と言わない）
        let (first, _) = pop_within(&queue, 10).unwrap();
        assert_eq!(first, 1);
        let (second, _) = pop_within(&queue, 10).unwrap();
        assert_eq!(queue.fresh_pending(), 2);
        queue.complete(second);
        assert_eq!(queue.fresh_pending(), 1);
        let (third, _) = pop_within(&queue, 10).unwrap();
        queue.complete(third);
        assert_eq!(queue.fresh_pending(), 0);
        // 済んだ写真が（寸法を持たないまま）次の走査で積み直されても、もう新しい写真ではない——印は残さない
        queue.enqueue(&[second]);
        assert_eq!(queue.fresh_pending(), 0);
    }

    /// 書き換え途中で解き直す（Stale・行が変わった）ときは、新しい写真の印を残したまま積み直す（pictkura-dev #64）
    #[test]
    fn a_requeued_fresh_photo_is_still_counted() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[5]);
        queue.mark_fresh(&[5]);
        let (id, _) = pop_within(&queue, 10).unwrap();
        queue.requeue(id);
        assert_eq!(queue.fresh_pending(), 1, "まだ読み終えていない");
        let (id, _) = pop_within(&queue, 10).unwrap();
        queue.complete(id);
        assert_eq!(queue.fresh_pending(), 0);
    }

    #[test]
    fn a_visible_id_that_was_never_queued_is_put_straight_to_the_front() {
        // 可視になったばかりの行は、まだキューのどこにも居ない。
        // ここで取りこぼすと、その行は自動パスの順番待ちに落ちる（dev #22）
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2]);
        queue.prioritize(&[7]);
        assert!(queue.is_active(7), "投入まで引き受ける");
        assert_eq!(pop_within(&queue, 10), Some((7, true)));
        assert_eq!(pop_within(&queue, 10), Some((1, false)));
    }

    #[test]
    fn an_id_in_flight_is_not_put_to_the_front_either() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2]);
        assert_eq!(queue.pop(), Some((1, false))); // 1は処理中になる
        queue.prioritize(&[1, 2]);
        assert_eq!(
            pop_within(&queue, 10),
            Some((2, false)),
            "処理中の1は積み直されない（2はまだ読んでいないので素性から）"
        );
        queue.complete(1);
        queue.prioritize(&[1]);
        assert_eq!(
            pop_within(&queue, 10),
            Some((1, true)),
            "終わっていれば載る"
        );
    }

    #[test]
    fn an_id_the_front_will_not_take_is_not_left_marked_as_queued() {
        // `prioritize` は列から降ろしたIDを「キュー内」に残さない。残すと
        // `enqueue` の重複防止（`queued.insert`）に永久に弾かれ、列にも居ないので
        // 誰も取り出さない——**そのIDだけ二度とサムネイルが作られなくなる**
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2]);
        for _ in 0..MAX_FAILURES {
            queue.record_failure(1);
        }
        queue.prioritize(&[1, 2]);
        assert_eq!(pop_within(&queue, 10), Some((2, false)));
        assert!(!queue.is_active(1), "載せないIDをキュー内に残さない");
    }

    #[test]
    fn a_visible_request_is_never_handed_out_as_background_work() {
        // 投入と引き上げを2回のロックに分けると、間で起きたワーカーが
        // そのIDを自動パス（want_final = false）として取っていく。取られた側は
        // 絵を書かずに終わるので、可視要求は負け続けるあいだ実らない（dev #22）。
        // Windows実機で140〜355秒の停止として出た。**macOSでは同じ手順で出ない**
        // ——どちらが先にロックを取るかはOSの寝起き次第なので、ここで縛る
        use std::sync::mpsc;
        const ROUNDS: i64 = 200;
        let queue = ThumbQueue::new();
        let (tx, rx) = mpsc::channel();
        let workers: Vec<_> = (0..4)
            .map(|_| {
                let queue = queue.clone();
                let tx = tx.clone();
                std::thread::spawn(move || {
                    while let Some((id, want_final)) = queue.pop() {
                        queue.complete(id);
                        if tx.send((id, want_final)).is_err() {
                            break;
                        }
                    }
                })
            })
            .collect();
        drop(tx);
        for id in 1..=ROUNDS {
            queue.prioritize(&[id]);
        }
        for _ in 0..ROUNDS {
            let (id, want_final) = rx
                .recv_timeout(std::time::Duration::from_secs(10))
                .expect("可視要求がキューに載っていない");
            assert!(want_final, "可視要求のid={id}が自動パスとして配られた");
        }
        queue.shutdown();
        for w in workers {
            w.join().unwrap();
        }
    }

    #[test]
    fn pop_returns_none_after_shutdown() {
        let queue = ThumbQueue::new();
        let q2 = queue.clone();
        let handle = std::thread::spawn(move || q2.pop());
        std::thread::sleep(std::time::Duration::from_millis(50));
        queue.shutdown();
        assert_eq!(handle.join().unwrap(), None);
    }

    #[test]
    fn the_service_background_path_stops_at_metadata() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("svc.db");
        let mut db = Db::open(&db_path).unwrap();

        let mut files = Vec::new();
        for i in 0..6 {
            let p = dir.path().join(format!("img{i}.jpg"));
            make_test_jpeg(&p, 400, 300);
            files.push(ScannedFile {
                path: p,
                size: 1,
                mtime_ms: i,
            });
        }
        db.upsert_files(&files).unwrap();
        let ids: Vec<i64> = db.list_all().unwrap().iter().map(|r| r.id).collect();

        let done = Arc::new(Mutex::new(Vec::new()));
        let done2 = done.clone();
        let svc = ThumbnailService::start(
            db_path.clone(),
            dir.path().join("thumbs"),
            160,
            2,
            move |id, _| done2.lock().unwrap().push(id),
        );
        svc.enqueue(&ids);

        // 全件完了を待つ（最大5秒）
        for _ in 0..100 {
            if done.lock().unwrap().len() == ids.len() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
        svc.shutdown();
        assert_eq!(done.lock().unwrap().len(), ids.len());

        let db = Db::open(&db_path).unwrap();
        for rec in db.list_all().unwrap() {
            // 埋め込みサムネイルなし＋自動パス → メタデータのみ（段階B-3）
            assert_eq!(rec.width, Some(400), "メタデータは抽出される");
            assert!(rec.thumb_path.is_none(), "高品質は自動では作らない");
            assert_eq!(rec.thumb_state, 0);
        }
    }

    #[test]
    fn a_visible_request_builds_the_high_quality_thumbnail() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("vis.db");
        let mut db = Db::open(&db_path).unwrap();
        let p = dir.path().join("img.jpg");
        make_test_jpeg(&p, 400, 300);
        db.upsert_files(&[ScannedFile {
            path: p,
            size: 1,
            mtime_ms: 1,
        }])
        .unwrap();
        let ids: Vec<i64> = db.list_all().unwrap().iter().map(|r| r.id).collect();

        let done = Arc::new(Mutex::new(0usize));
        let done2 = done.clone();
        let svc = ThumbnailService::start(
            db_path.clone(),
            dir.path().join("thumbs"),
            160,
            1,
            move |_, _| *done2.lock().unwrap() += 1,
        );
        // 可視フロー（UIと同じ）: 高品質になるまで prioritize を繰り返す。
        // **`enqueue` と組にしない**——[`ThumbQueue::prioritize`] が投入まで
        // 引き受ける形にしたので、組で呼ぶとここが本番の道と違う道を試すことになり、
        // `prioritize` が投入をやめても（＝dev #22 に戻っても）この試験は緑のままになる
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(5);
        loop {
            let db = Db::open(&db_path).unwrap();
            let rec = db.get_by_id(ids[0]).unwrap().unwrap();
            if rec.thumb_state == 2 {
                assert!(rec.thumb_path.unwrap().exists());
                break;
            }
            assert!(
                std::time::Instant::now() < deadline,
                "高品質生成がタイムアウト"
            );
            svc.prioritize(&ids);
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
        svc.shutdown();
    }

    /// 完了の通知は、絵を作り直しただけのときにも来る（dev #28）。
    /// カメラが動いたのは最初の1回だけで、高品質版の作り直しは「動かなかった」になる
    #[test]
    fn the_done_callback_reports_a_camera_change_only_when_the_row_changes() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("cam.db");
        let mut db = Db::open(&db_path).unwrap();
        let p = dir.path().join("img.jpg");
        make_test_jpeg(&p, 400, 300);
        db.upsert_files(&[ScannedFile {
            path: p,
            size: 1,
            mtime_ms: 1,
        }])
        .unwrap();
        let ids: Vec<i64> = db.list_all().unwrap().iter().map(|r| r.id).collect();

        let seen = Arc::new(Mutex::new(Vec::new()));
        let seen2 = seen.clone();
        let svc = ThumbnailService::start(
            db_path.clone(),
            dir.path().join("thumbs"),
            160,
            1,
            move |id, camera| seen2.lock().unwrap().push((id, camera)),
        );
        // 自動パス: メタデータを書く。EXIF の無い絵なので、未確認→「カメラなし」
        svc.enqueue(&ids);
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(5);
        while seen.lock().unwrap().is_empty() {
            assert!(
                std::time::Instant::now() < deadline,
                "自動パスがタイムアウト"
            );
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        assert_eq!(
            seen.lock().unwrap()[0],
            (
                ids[0],
                CameraWrite::Changed {
                    from: None,
                    to: Some(0)
                }
            )
        );

        // 可視要求で高品質版を作る。カメラは同じ値で書き直されるだけ
        loop {
            let rec = Db::open(&db_path)
                .unwrap()
                .get_by_id(ids[0])
                .unwrap()
                .unwrap();
            if rec.thumb_state == 2 {
                break;
            }
            assert!(
                std::time::Instant::now() < deadline,
                "高品質生成がタイムアウト"
            );
            svc.prioritize(&ids);
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
        svc.shutdown();
        let seen = seen.lock().unwrap();
        assert!(seen.len() >= 2, "高品質版の完了も通知される: {seen:?}");
        assert!(
            seen[1..]
                .iter()
                .all(|(_, camera)| *camera == CameraWrite::Unchanged),
            "{seen:?}"
        );
    }

    #[test]
    fn a_camera_write_compares_the_two_reads() {
        let err = || Err(DbError::Sqlite(rusqlite::Error::InvalidQuery));
        assert_eq!(
            CameraWrite::between(err(), Ok(Some(3))),
            CameraWrite::Unknown
        );
        assert_eq!(CameraWrite::between(Ok(None), err()), CameraWrite::Unknown);
        assert_eq!(
            CameraWrite::between(Ok(Some(3)), Ok(Some(3))),
            CameraWrite::Unchanged
        );
        assert_eq!(
            CameraWrite::between(Ok(Some(0)), Ok(Some(0))),
            CameraWrite::Unchanged
        );
        // 未確認のまま残った（クラウドのみ・抜いたドライブ）。処理のたびに数え直さない
        assert_eq!(
            CameraWrite::between(Ok(None), Ok(None)),
            CameraWrite::Unchanged
        );
        assert_eq!(
            CameraWrite::between(Ok(Some(1)), Ok(Some(2))),
            CameraWrite::Changed {
                from: Some(1),
                to: Some(2)
            }
        );
        assert_eq!(
            CameraWrite::between(Ok(Some(3)), Ok(None)),
            CameraWrite::Changed {
                from: Some(3),
                to: None
            }
        );
    }

    #[test]
    fn the_background_path_stops_at_metadata_for_images_with_no_embedded_preview() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("plain.jpg");
        make_test_jpeg(&src, 640, 480);
        let db_path = dir.path().join("meta.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 5,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;

        let thumbs = dir.path().join("thumbs");
        let outcome = process_one(&mut db, &thumbs, 320, id, false).unwrap();
        assert_eq!(outcome, ThumbOutcome::MetadataOnly);
        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(rec.width, Some(640));
        assert_eq!((rec.thumb_state, rec.thumb_path), (0, None));

        // 可視要求（want_final）で高品質まで進む
        let outcome = process_one(&mut db, &thumbs, 320, id, true).unwrap();
        assert_eq!(outcome, ThumbOutcome::Final);
        assert_eq!(db.get_by_id(id).unwrap().unwrap().thumb_state, 2);
    }

    /// 動画はコンテナも絵も読めなくても、処理として破綻しない（第9部）。
    ///
    /// 中身が動画でないファイルを渡すと、寸法0・長さ不明のまま
    /// メタデータだけが入る。撮影日時はmtimeへ落ちる。
    /// 一覧では既定の縦横比の枠が並び、絵の場所が空くのが期待動作
    #[test]
    fn a_video_still_writes_metadata_when_the_container_cannot_be_read() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("broken.mp4");
        std::fs::write(&src, b"not really a video").unwrap();
        let db_path = dir.path().join("video.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 12_345,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let thumbs = dir.path().join("thumbs");

        // 自動パスは寸法・長さを書いて止まる（OSへの問い合わせはしない）
        let outcome = process_one(&mut db, &thumbs, 320, id, false).unwrap();
        assert_eq!(outcome, ThumbOutcome::MetadataOnly);
        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(rec.duration_ms, None, "読めないコンテナの長さはNULL");
        assert_eq!(rec.taken_at_ms, Some(12_345), "撮影日時はmtimeへ落ちる");

        // 可視要求でOSが絵を出せなければ**失敗として返す**。
        // Okで返すと、可視通知のたびに同じIDが投げ直されて延々回る
        assert!(
            process_one(&mut db, &thumbs, 320, id, true).is_err(),
            "絵が取れないときはErrで返し、キューに失敗を数えさせる"
        );
        // 状態は0のまま＝デコーダを後から入れれば次回取り直せる
        assert_eq!(db.get_by_id(id).unwrap().unwrap().thumb_state, 0);
    }

    /// **絵が1枚も無いRAWは、印を付けて二度と開かない。**
    ///
    /// 印（[`THUMB_STATE_NO_PREVIEW`]）が無いと、寸法の申告を持たないRAWは
    /// `width` が埋まらないので [`Db::ids_missing_metadata`] が起動のたびに
    /// 投げ直し、可視領域の再投入（`thumb_state < 2`）もこの行を拾う。
    /// そのたびに [`crate::raw::search_embedded_preview`] の最後の段が
    /// **ファイル全体を読んで空振りする**。
    #[test]
    fn a_raw_with_no_picture_anywhere_is_marked_and_not_reopened() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("nothing.x3f");
        std::fs::write(&src, vec![0u8; 1024]).unwrap();
        let mut db = Db::open(&dir.path().join("raw.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src.clone(),
            size: 1024,
            mtime_ms: 12_345,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let thumbs = dir.path().join("thumbs");

        let outcome = process_one(&mut db, &thumbs, 320, id, false).unwrap();
        assert_eq!(outcome, ThumbOutcome::NoPreview);
        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(rec.thumb_state, THUMB_STATE_NO_PREVIEW);
        assert_eq!(rec.taken_at_ms, Some(12_345), "絵が無くても素性は書く");

        // 印が付いた後は**ファイルを開き直さない**。中身を絵のあるものへ
        // 差し替えても結果が変わらないことで確かめる——実際に差し替わった
        // ファイルは、スキャンが `thumb_state` を0へ戻して拾い直す
        let mut bytes = vec![0u8; 32];
        bytes.extend_from_slice(&test_jpeg_bytes(640, 480));
        std::fs::write(&src, &bytes).unwrap();
        assert_eq!(
            process_one(&mut db, &thumbs, 320, id, true).unwrap(),
            ThumbOutcome::NoPreview,
            "可視要求でも絵を探し直さない"
        );
        assert_eq!(
            db.get_by_id(id).unwrap().unwrap().thumb_state,
            THUMB_STATE_NO_PREVIEW
        );
    }

    /// 原本をそのまま返して良い形式か（第7部の形式追加）。
    /// SVGは「サムネイル不要」の印が付き、可視要求で作り直されない。
    ///
    /// 印が無いと `thumb_state < 2` の再投入に毎回引っかかり、
    /// スクロールのたびにファイルを開き直してDBへ書き続ける（レビュー指摘）。
    #[test]
    fn svg_stops_with_the_no_thumbnail_needed_mark() {
        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("v.svg");
        std::fs::write(&src, br#"<svg width="800" height="600"></svg>"#).unwrap();
        let db_path = dir.path().join("svg.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 5,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let thumbs = dir.path().join("thumbs");

        for want_final in [false, true] {
            let outcome = process_one(&mut db, &thumbs, 320, id, want_final).unwrap();
            assert_eq!(outcome, ThumbOutcome::NotNeeded);
            let rec = db.get_by_id(id).unwrap().unwrap();
            assert_eq!(rec.thumb_state, THUMB_STATE_NOT_NEEDED);
            assert_eq!(rec.thumb_path, None, "原本をサムネイル置き場に見せない");
            assert_eq!(rec.width, Some(800));
        }
    }

    #[test]
    fn only_the_formats_that_need_repacking_are_singled_out() {
        // WebViewが描けない: JPEGへ詰め直す
        for name in [
            "a.cr3", "a.CR2", "a.heic", "a.HEIF", "a.hif", "a.tif", "a.TIFF",
        ] {
            assert!(
                needs_display_transcode(Path::new(name)),
                "{name} は詰め直しが要る"
            );
        }
        // ブラウザが直接描ける: 原本を返す
        for name in [
            "a.jpg", "a.png", "a.webp", "a.bmp", "a.gif", "a.svg", "a.avif",
        ] {
            assert!(
                !needs_display_transcode(Path::new(name)),
                "{name} は原本を返せる"
            );
        }
    }

    #[test]
    fn capture_info_numbers_are_shaped_for_people_to_read() {
        // 分数のまま出る形（CR3の CMT2 など）
        assert_eq!(humanize("24/1".into(), Unit::Focal), "24 mm");
        assert_eq!(humanize("5/1".into(), Unit::Aperture), "f/5.0");
        assert_eq!(humanize("1/250".into(), Unit::Shutter), "1/250 s");

        // 桁が溢れる形（iPhoneの焦点距離。実測値）
        assert_eq!(
            humanize("5.960000038146973 mm".into(), Unit::Focal),
            "5.96 mm"
        );
        // 単位が既に付いていても二重にしない
        assert_eq!(humanize("1/250 s".into(), Unit::Shutter), "1/250 s");
        assert_eq!(humanize("24 mm".into(), Unit::Focal), "24 mm");

        // 数として読めない整形済み表記はそのまま通す
        assert_eq!(humanize("f/2.8".into(), Unit::Aperture), "f/2.8");

        // 0除算で壊れない
        assert_eq!(humanize("5/0".into(), Unit::Focal), "5/0");
    }

    /// クラウドのみのファイルは自動パスで開かない（ダウンロードを誘発しない）。
    ///
    /// 実物のプレースホルダは同期クライアントしか作れないので、
    /// `OFFLINE` 属性を立てたローカルファイルで代用する。
    #[cfg(windows)]
    #[test]
    fn the_background_path_leaves_cloud_only_files_alone() {
        use std::os::windows::ffi::OsStrExt;

        let dir = tempfile::tempdir().unwrap();
        let src = dir.path().join("cloud.jpg");
        // 中身は JPEG ではない。自前の解読器が開けば解読の失敗、Shell に頼めば Shell の答えになるので、
        // どちらの道を通ったかが答えで分かる
        std::fs::write(&src, b"not a jpeg").unwrap();
        let wide: Vec<u16> = src
            .as_os_str()
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        const FILE_ATTRIBUTE_OFFLINE: u32 = 0x0000_1000;
        unsafe {
            windows_sys::Win32::Storage::FileSystem::SetFileAttributesW(
                wide.as_ptr(),
                FILE_ATTRIBUTE_OFFLINE,
            );
        }

        let db_path = dir.path().join("cloud.db");
        let mut db = Db::open(&db_path).unwrap();
        db.upsert_files(&[ScannedFile {
            path: src,
            size: 1,
            mtime_ms: 5,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let thumbs = dir.path().join("thumbs");

        // 自動パスは何もしない（寸法もサムネイルも書かない＝ファイルを開いていない）
        let outcome = process_one(&mut db, &thumbs, 320, id, false).unwrap();
        assert_eq!(outcome, ThumbOutcome::Deferred);
        let rec = db.get_by_id(id).unwrap().unwrap();
        assert_eq!(rec.width, None);
        assert_eq!((rec.thumb_state, rec.thumb_path), (0, None));

        // 見えても開かない。絵は Shell に頼む（pictkura-dev #59）。この偽物には Shell も絵を出せない
        match process_one(&mut db, &thumbs, 320, id, true) {
            Ok(ThumbOutcome::CloudPending) => {}
            Err(ThumbError::Io(e)) if e.to_string().contains("OSがクラウドにしか無い") => {
            }
            other => panic!("見えたタイルがファイルを開いた: {other:?}"),
        }
    }

    #[test]
    fn an_id_past_the_failure_limit_is_not_pushed_again() {
        let queue = ThumbQueue::new();
        for _ in 0..3 {
            queue.record_failure(7);
        }
        queue.enqueue(&[7, 8]);
        assert_eq!(
            queue.pop(),
            Some((8, false)),
            "失敗上限超えの7は投入されない"
        );
        queue.complete(8);
        // 2回までの失敗なら再投入できる
        queue.record_failure(8);
        queue.record_failure(8);
        queue.enqueue(&[8]);
        assert_eq!(queue.pop(), Some((8, false)));
    }

    /// 写真の行が消える・サムネイルが外れると、そのファイルが控えに積まれ、片付けで消える。同じ名前に作り直した
    /// ものは残す。作業中は次の回へ
    #[test]
    fn the_trash_removes_thumbnails_whose_row_let_go_of_them() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("t.db")).unwrap();
        let files: Vec<ScannedFile> = (1..=3)
            .map(|i| ScannedFile {
                path: dir.path().join(format!("p{i}.jpg")),
                size: 1,
                mtime_ms: 1,
            })
            .collect();
        db.upsert_files(&files).unwrap();
        let ids: Vec<i64> = db.list_all().unwrap().iter().map(|r| r.id).collect();
        let (a, b, c) = (ids[0], ids[1], ids[2]);
        let thumbs = dir.path().join("thumbs");
        let put = |id: i64| {
            let p = thumb_path_for(&thumbs, id, "webp");
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b"x").unwrap();
            p
        };
        let (pa, pb, pc) = (put(a), put(b), put(c));
        for (id, p) in [(a, &pa), (b, &pb), (c, &pc)] {
            db.update_thumb_path(id, p, 2, None).unwrap();
        }
        // a: 写真を消した。b: 回して外れ、同じ名前で作り直された。c: 外れたが作業中
        let path_a = db.get_by_id(a).unwrap().unwrap().path;
        db.remove_paths(&[path_a]).unwrap();
        db.clear_thumb_path(b, &pb).unwrap();
        db.update_thumb_path(b, &pb, 2, None).unwrap();
        db.clear_thumb_path(c, &pc).unwrap();
        assert_eq!(db.thumb_trash_batch(10, 0).unwrap().len(), 3);

        let n = drain_thumb_trash(&mut db, &thumbs, 10, &|id| id == c).unwrap();
        assert_eq!(n, 1);
        assert!(!pa.exists(), "行の消えた写真のサムネイルは消す");
        assert!(pb.exists(), "同じ名前で作り直したものは残す");
        assert!(pc.exists(), "作業中は触らない");
        assert_eq!(
            db.thumb_trash_batch(10, 0).unwrap().len(),
            1,
            "作業中の控えは次の回へ残る"
        );
        let n = drain_thumb_trash(&mut db, &thumbs, 10, &|_| false).unwrap();
        assert_eq!(n, 1);
        assert!(!pc.exists());
        assert!(db.thumb_trash_batch(10, 0).unwrap().is_empty());
    }

    /// 先頭の控えが作業中で見送られても、後ろの控えは片付く（先頭で詰まらない）
    #[test]
    fn the_trash_reads_past_entries_it_has_to_skip() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("t.db")).unwrap();
        let files: Vec<ScannedFile> = (1..=2)
            .map(|i| ScannedFile {
                path: dir.path().join(format!("p{i}.jpg")),
                size: 1,
                mtime_ms: 1,
            })
            .collect();
        db.upsert_files(&files).unwrap();
        let thumbs = dir.path().join("thumbs");
        let mut made = Vec::new();
        for r in db.list_all().unwrap() {
            let p = thumb_path_for(&thumbs, r.id, "webp");
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b"x").unwrap();
            db.update_thumb_path(r.id, &p, 2, None).unwrap();
            made.push((r.id, p));
        }
        for (id, p) in &made {
            db.clear_thumb_path(*id, p).unwrap();
        }
        let first = db.thumb_trash_batch(1, 0).unwrap()[0].1;
        let n = drain_thumb_trash(&mut db, &thumbs, 1, &|id| id == first).unwrap();
        assert_eq!(n, 1, "見送った先頭の後ろを片付ける");
        assert_eq!(
            db.thumb_trash_batch(10, 0).unwrap().len(),
            1,
            "見送った控えは残る"
        );
    }

    /// 持ち主の居ないサムネイルだけを消す: 行が無い・行のサムネイルが別の名前。行のある名前、新しいファイル、
    /// 作業中の id、一時ファイル、形の違う名前・フォルダには触らない
    #[test]
    fn only_thumbnails_nobody_owns_are_swept() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("t.db")).unwrap();
        let files: Vec<ScannedFile> = (1..=4)
            .map(|i| ScannedFile {
                path: dir.path().join(format!("p{i}.jpg")),
                size: 1,
                mtime_ms: 1,
            })
            .collect();
        db.upsert_files(&files).unwrap();
        let ids: Vec<i64> = db.list_all().unwrap().iter().map(|r| r.id).collect();
        let (a, b, c) = (ids[0], ids[1], ids[2]);
        // 記録のパスは**別の置き場**（データのフォルダを動かした後）。名前で突き合わせるので消えない
        let elsewhere = dir.path().join("old-data").join("thumbs");
        db.update_thumb_path(a, &thumb_path_for(&elsewhere, a, "webp"), 2, None)
            .unwrap();
        db.update_thumb_path(b, &thumb_path_for(&elsewhere, b, "webp"), 2, None)
            .unwrap();
        let thumbs = dir.path().join("thumbs");
        let put = |id: i64, ext: &str| {
            let p = thumb_path_for(&thumbs, id, ext);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b"x").unwrap();
            p
        };
        let owned = put(a, "webp");
        let stale_variant = put(b, "jpg"); // 行は webp。作り直す前の jpg が残った
        let gone = put(9_999, "webp"); // 行が無い（写真を消した）
        let in_flight = put(c, "webp"); // 行に記録は無いが作業中
        let partial = {
            let p = thumbs.join("0f").join(format!("15.webp{PARTIAL_MARK}1-0"));
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b"x").unwrap();
            p
        };
        let odd = {
            let p = thumbs.join("notes").join("1.webp");
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b"x").unwrap();
            p
        };
        let active = |id: i64| id == c;
        let flat_orphan = {
            // 古い平らな置き方（置き場の直下）の、行の無いもの
            let p = thumbs.join("8888.jpg");
            std::fs::write(&p, b"x").unwrap();
            p
        };
        let wrong_bucket = {
            // 行のある名前でも、その id のフォルダでなければ誰も読まない
            let other = format!("{:02x}", ((a % 256 + 1) % 256) as u8);
            let p = thumbs.join(other).join(format!("{a}.webp"));
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b"x").unwrap();
            p
        };

        // 新しいファイルは消さない
        let n = sweep_orphan_thumbs(&db, &thumbs, std::time::Duration::from_secs(3600), &active)
            .unwrap();
        assert_eq!(n, (0, 5), "候補5つはどれも新しいので見送り、その数を返す");
        assert!(gone.exists());

        let n = sweep_orphan_thumbs(&db, &thumbs, std::time::Duration::ZERO, &active).unwrap();
        assert_eq!(n, (4, 1), "作業中の1つは見送り");
        assert!(!flat_orphan.exists(), "古い置き方の孤児も消す");
        assert!(!wrong_bucket.exists(), "違うフォルダの同じ名前は消す");
        assert!(
            owned.exists(),
            "行のある名前は残す（記録のパスの頭が違っても）"
        );
        assert!(!stale_variant.exists(), "行のサムネイルと違う名前は消す");
        assert!(!gone.exists(), "行の無いものは消す");
        assert!(in_flight.exists(), "作業中は消さない");
        assert!(partial.exists(), "一時ファイルは別の掃除が受け持つ");
        assert!(odd.exists(), "形の違うフォルダには触らない");
    }

    /// 優先の列は上限まで。溢れたぶんは古い側から自動の列（素性だけ）へ降り、新しい要求が先に作られる
    /// 前もって作る列は、優先の列も自動の列も空のときだけ、決めた本数まで取られる
    #[test]
    fn the_pregen_lane_waits_behind_everything_and_is_capped() {
        let queue = ThumbQueue::new();
        queue.set_pregen_limit(1);
        queue.enqueue_pregen(&[10, 11]);
        queue.enqueue(&[1]);
        queue.prioritize(&[2]);
        assert_eq!(queue.pop_job(), Some((2, Job::Visible)));
        assert_eq!(queue.pop_job(), Some((1, Job::Auto)));
        assert_eq!(queue.pop_job(), Some((10, Job::Pregen)));
        // 1 本走っている間は、2 本目を取らない（見えたタイルの仕事は取れる）
        queue.prioritize(&[3]);
        assert_eq!(queue.pop_job(), Some((3, Job::Visible)));
        let q2 = queue.clone();
        let waiter = std::thread::spawn(move || q2.pop_job());
        std::thread::sleep(std::time::Duration::from_millis(50));
        assert!(!waiter.is_finished(), "枠が埋まっている間は待つ");
        queue.complete(10);
        assert_eq!(waiter.join().unwrap(), Some((11, Job::Pregen)));
    }

    /// piexif などが書く形の EXIF を持つ JPEG: Exif IFD の「次の IFD」の欄が 0 でない（規格では 0）。
    /// IFD0 に向き、Exif IFD に撮影日時、IFD1 に埋め込みサムネイル（win2 の試験データと同じ形、2026-11-18）
    fn jpeg_with_stray_exif_next_ifd(width: u32, height: u32, orientation: u16) -> Vec<u8> {
        let thumb = test_jpeg_bytes(160, 120);
        let mut t: Vec<u8> = b"II".to_vec();
        let u16le = |t: &mut Vec<u8>, v: u16| t.extend_from_slice(&v.to_le_bytes());
        let u32le = |t: &mut Vec<u8>, v: u32| t.extend_from_slice(&v.to_le_bytes());
        u16le(&mut t, 42);
        u32le(&mut t, 8);
        // IFD0（8〜38）: 向き・Exif IFD へのポインタ。次は IFD1（76）
        u16le(&mut t, 2);
        u16le(&mut t, 0x0112);
        u16le(&mut t, 3);
        u32le(&mut t, 1);
        u16le(&mut t, orientation);
        u16le(&mut t, 0);
        u16le(&mut t, 0x8769);
        u16le(&mut t, 4);
        u32le(&mut t, 1);
        u32le(&mut t, 38);
        u32le(&mut t, 76);
        // Exif IFD（38〜56）: 撮影日時（56 から 20 バイト）。**次の欄が 0 でない**
        u16le(&mut t, 1);
        u16le(&mut t, 0x9003);
        u16le(&mut t, 2);
        u32le(&mut t, 20);
        u32le(&mut t, 56);
        u32le(&mut t, 0x0000_dead);
        t.extend_from_slice(b"2021:05:06 07:08:09\0");
        // IFD1（76〜106）: 埋め込みサムネイル（106 から）
        u16le(&mut t, 2);
        u16le(&mut t, 0x0201);
        u16le(&mut t, 4);
        u32le(&mut t, 1);
        u32le(&mut t, 106);
        u16le(&mut t, 0x0202);
        u16le(&mut t, 4);
        u32le(&mut t, 1);
        u32le(&mut t, thumb.len() as u32);
        u32le(&mut t, 0);
        assert_eq!(t.len(), 106);
        t.extend_from_slice(&thumb);
        let body = test_jpeg_bytes(width, height);
        let mut out: Vec<u8> = vec![0xFF, 0xD8, 0xFF, 0xE1];
        out.extend_from_slice(&((2 + 6 + t.len()) as u16).to_be_bytes());
        out.extend_from_slice(b"Exif\x00\x00");
        out.extend_from_slice(&t);
        out.extend_from_slice(&body[2..]);
        out
    }

    /// Exif IFD の「次の IFD」の欄が 0 でない EXIF（piexif が書く形）でも、向き・撮影日時・埋め込みサムネイルを読む。
    /// kamadak-exif はこの形を丸ごと拒むので、以前は全部落ちていた（向き 1・撮影日は OS・本番を初回の読みで作る）
    #[test]
    fn exif_with_a_stray_next_ifd_in_the_exif_ifd_is_still_read() {
        let jpeg = jpeg_with_stray_exif_next_ifd(800, 600, 6);
        // 対照: そのままの読み手はこの形を拒む（試験データがバグを再現していることの確かめ）
        assert!(matches!(
            exif::Reader::new().read_from_container(&mut std::io::Cursor::new(&jpeg)),
            Err(exif::Error::InvalidFormat("Unexpected next IFD"))
        ));
        let dir = tempfile::tempdir().unwrap();
        let p = dir.path().join("piexif.jpg");
        std::fs::write(&p, &jpeg).unwrap();
        let data = read_exif(&p);
        assert_eq!(data.orientation, 6);
        assert!(data.taken_at_ms.is_some(), "撮影日時");
        assert!(data.thumbnail.is_some(), "埋め込みサムネイル");
        let info = read_exif_info(&p);
        assert!(info.camera.is_none() && info.gps.is_none());

        // 一覧の経路でも: 寸法が向きで回り、本番のサムネイルも縦長
        let mut db = Db::open(&dir.path().join("x.db")).unwrap();
        db.upsert_files(&[ScannedFile {
            path: p,
            size: 1,
            mtime_ms: 1,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let thumbs = dir.path().join("thumbs");
        assert!(matches!(
            process_one(&mut db, &thumbs, 160, id, false).unwrap(),
            ThumbOutcome::Provisional
        ));
        process_one(&mut db, &thumbs, 160, id, true).unwrap();
        let r = db.get_by_id(id).unwrap().unwrap();
        assert_eq!((r.width, r.height), (Some(600), Some(800)), "向き6で縦長");
        let (tw, th) = image::image_dimensions(r.thumb_path.as_ref().unwrap()).unwrap();
        assert!(th > tw, "本番のサムネイルも縦長: {tw}x{th}");
    }

    /// 走査で入った新しい写真は「読み込み中」の束（一覧の末尾）に居て、読むと本当の日へ移る。読めなければ束に残り、
    /// 読み込みが一段落したところで（`settle_unread_day` で代わりに）ファイルの日付の日へ出る。
    /// 中身が変わった既存の写真は束へ戻らない
    #[test]
    fn new_photos_wait_at_the_end_until_their_date_is_read() {
        use crate::db::UNREAD_DAY_KEY;
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("u.db")).unwrap();
        let good = dir.path().join("good.jpg");
        std::fs::write(&good, jpeg_with_stray_exif_next_ifd(80, 60, 1)).unwrap();
        let gone = dir.path().join("gone.jpg"); // 走査の後に消えた（開けない）
        let scan = |p: &Path, mtime_ms| ScannedFile {
            path: p.to_path_buf(),
            size: 1,
            mtime_ms,
        };
        db.upsert_files(&[
            scan(&good, 1_557_057_600_000),
            scan(&gone, 1_557_057_600_000),
        ])
        .unwrap();
        let id_of = |db: &Db, p: &Path| {
            db.list_all()
                .unwrap()
                .into_iter()
                .find(|r| r.path == p)
                .unwrap()
                .id
        };
        let (g, x) = (id_of(&db, &good), id_of(&db, &gone));
        let day = |db: &Db, id| db.get_by_id(id).unwrap().unwrap().day_key;
        assert_eq!((day(&db, g), day(&db, x)), (UNREAD_DAY_KEY, UNREAD_DAY_KEY));
        assert_eq!(
            db.timeline_summary(crate::MediaFilter::All).unwrap()[0].day_key,
            UNREAD_DAY_KEY
        );

        // 読めた写真は EXIF の撮影日（2021-05-06）の日へ
        process_one(&mut db, &dir.path().join("thumbs"), 160, g, false).unwrap();
        assert_eq!(day(&db, g), 20210506);
        // 開けない写真は読みが失敗し、日は動かない（束に残り、読み込みが一段落したら出る）
        let r = process_one(&mut db, &dir.path().join("thumbs"), 160, x, false);
        assert!(r.is_err());
        assert_eq!(day(&db, x), UNREAD_DAY_KEY, "失敗した読みは日を動かさない");
        db.settle_unread_day(x).unwrap();
        assert_eq!(day(&db, x) / 10000, 2019);
        // 読み終えた行に、もう一度「束から出す」を当てても動かない
        db.settle_unread_day(g).unwrap();
        assert_eq!(day(&db, g), 20210506);

        // 中身が変わった既存の写真は、束へ戻らず、今の日に居る（読み直しで撮影日へ）
        db.upsert_files(&[ScannedFile {
            path: good.clone(),
            size: 2,
            mtime_ms: 1_557_057_600_000,
        }])
        .unwrap();
        assert_eq!(
            day(&db, g),
            20210506,
            "読んだ写真の中身が変わっても日は動かない"
        );
        assert!(db
            .timeline_summary(crate::MediaFilter::All)
            .unwrap()
            .iter()
            .all(|d| d.day_key != UNREAD_DAY_KEY));
    }

    /// 書き込み中のファイル（大きさが変わった）でも、まだ読んでいない行は「読み込み中」の束から出ない
    #[test]
    fn a_file_still_being_written_stays_in_the_unread_day() {
        use crate::db::UNREAD_DAY_KEY;
        let mut db = Db::open_in_memory().unwrap();
        let f = |size| ScannedFile {
            path: "a.jpg".into(),
            size,
            mtime_ms: 1_557_057_600_000,
        };
        db.upsert_files(&[f(1)]).unwrap();
        db.upsert_files(&[f(2)]).unwrap();
        let id = db.list_all().unwrap()[0].id;
        assert_eq!(db.get_by_id(id).unwrap().unwrap().day_key, UNREAD_DAY_KEY);
    }

    /// 前の版で EXIF を拒まれていた JPEG だけを、一度きり読み直しへ回す（クラウドにしか無いものは開かない）
    #[test]
    fn photos_read_before_the_fix_are_sent_back_once() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("r.db")).unwrap();
        let files: [(&str, Vec<u8>); 4] = [
            ("stray.jpg", jpeg_with_stray_exif_next_ifd(80, 60, 6)),
            ("cloud.JPG", jpeg_with_stray_exif_next_ifd(80, 60, 6)),
            ("good.jpg", jpeg_with_embedded_thumbnail(80, 60)),
            ("plain.jpeg", test_jpeg_bytes(80, 60)),
        ];
        let mut ids = std::collections::HashMap::new();
        for (name, bytes) in &files {
            let p = dir.path().join(name);
            std::fs::write(&p, bytes).unwrap();
            db.upsert_files(&[ScannedFile {
                path: p.clone(),
                size: 1,
                mtime_ms: 1,
            }])
            .unwrap();
            let id = db
                .list_all()
                .unwrap()
                .into_iter()
                .find(|r| r.path == p)
                .unwrap()
                .id;
            // 前の版が読み終えた形: 寸法・本番のサムネイルあり
            db.update_shell_metadata(id, 80, 60, None::<TakenAt>)
                .unwrap();
            db.update_thumb_path(id, &dir.path().join(format!("{id}.webp")), 2, Some(10))
                .unwrap();
            ids.insert(*name, id);
        }
        // 起動時の後追い（連写の材料）が、直った読み手で撮影日時の出どころを先に exif へ書き換えた形
        // （win2 の実機。出どころで候補を絞ると、ここで漏れた）
        db.update_shell_metadata(
            ids["stray.jpg"],
            80,
            60,
            TakenAt::tag(Some(1_620_000_000_000), TakenSource::Exif),
        )
        .unwrap();
        let cloud = dir.path().join("cloud.JPG");
        let sent = reread_stray_exif(&mut db, &|p| p == cloud, None).unwrap();
        assert_eq!(
            sent,
            StrayReread {
                reset: vec![ids["stray.jpg"]],
                deferred: vec![ids["cloud.JPG"]],
            }
        );
        let r = db.get_by_id(ids["stray.jpg"]).unwrap().unwrap();
        assert_eq!((r.width, r.thumb_state, r.thumb_path), (None, 0, None));
        for name in ["cloud.JPG", "good.jpg", "plain.jpeg"] {
            let r = db.get_by_id(ids[name]).unwrap().unwrap();
            assert_eq!(r.thumb_state, 2, "{name} は触らない");
        }
        assert!(db
            .ids_missing_metadata()
            .unwrap()
            .contains(&ids["stray.jpg"]));
        // 保留にした写真は、後で（クラウドから落ちてきた後に）それだけを見直せる
        let later = reread_stray_exif(&mut db, &|_| false, Some(&[ids["cloud.JPG"]])).unwrap();
        assert_eq!(
            later,
            StrayReread {
                reset: vec![ids["cloud.JPG"]],
                deferred: vec![],
            }
        );
    }

    /// 許すのは「次の IFD」の誤りだけ。ほかの誤り（値が範囲の外を指す等）が混じれば、これまでどおり読まない
    #[test]
    fn other_exif_errors_are_still_rejected() {
        let mut t: Vec<u8> = b"II".to_vec();
        t.extend_from_slice(&42u16.to_le_bytes());
        t.extend_from_slice(&8u32.to_le_bytes());
        t.extend_from_slice(&1u16.to_le_bytes());
        t.extend_from_slice(&0x010fu16.to_le_bytes()); // Make, ASCII 40 → 範囲の外
        t.extend_from_slice(&2u16.to_le_bytes());
        t.extend_from_slice(&40u32.to_le_bytes());
        t.extend_from_slice(&0x1000u32.to_le_bytes());
        t.extend_from_slice(&0u32.to_le_bytes());
        assert!(exif::Reader::new().read_raw(t.clone()).is_err(), "対照");
        assert!(read_exif_raw(t).is_err());
    }

    /// 「次の IFD」の誤りに、ほかの誤りが混じっていたら読まない（許すのは前者だけのとき）
    #[test]
    fn a_stray_next_ifd_with_another_error_is_still_rejected() {
        let jpeg = jpeg_with_stray_exif_next_ifd(80, 60, 6);
        // TIFF の部分（APP1 の "Exif\0\0" の後）を取り出し、Exif IFD の撮影日時の値の位置を範囲の外へずらす
        let len = u16::from_be_bytes([jpeg[4], jpeg[5]]) as usize;
        let mut tiff = jpeg[12..4 + len].to_vec();
        // Exif IFD(38) の1つ目の項目の値の位置: 38+2+8
        let at = 38 + 2 + 8;
        tiff[at..at + 4].copy_from_slice(&0x0010_0000u32.to_le_bytes());
        // 2つの誤りが集まることの確かめ（片方だけなら、この試験は何も見張らない）
        match exif::Reader::new()
            .continue_on_error(true)
            .read_raw(tiff.clone())
        {
            Err(exif::Error::PartialResult(p)) => {
                let (_, errors) = p.into_inner();
                assert!(errors.len() >= 2, "{errors:?}");
            }
            other => panic!("部分の結果にならない: ok={}", other.is_ok()),
        }
        assert!(read_exif_raw(tiff).is_err());
    }

    /// TIFF の並びで渡す道（TIFF・RAW の先頭読み、CR3 の箱）でも、「次の IFD」の誤りだけなら読む
    #[test]
    fn a_stray_next_ifd_is_tolerated_on_the_raw_path_too() {
        let jpeg = jpeg_with_stray_exif_next_ifd(80, 60, 6);
        let len = u16::from_be_bytes([jpeg[4], jpeg[5]]) as usize;
        let tiff = jpeg[12..4 + len].to_vec();
        assert!(exif::Reader::new().read_raw(tiff.clone()).is_err(), "対照");
        let exif = read_exif_raw(tiff).unwrap();
        assert_eq!(exif_data_from(&exif).orientation, 6);
    }

    /// 埋め込みサムネイル（IFD1）のある JPEG（向きは 1）
    fn jpeg_with_embedded_thumbnail(width: u32, height: u32) -> Vec<u8> {
        let thumb = test_jpeg_bytes(160, 120);
        // TIFF: ヘッダ8 + IFD0（項目1）18 + IFD1（項目2）30 → サムネイルは56バイト目から
        let mut tiff: Vec<u8> = b"II".to_vec();
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x0112u16.to_le_bytes()); // Orientation, SHORT, 1
        tiff.extend_from_slice(&3u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0u16.to_le_bytes());
        tiff.extend_from_slice(&26u32.to_le_bytes()); // 次は IFD1
        tiff.extend_from_slice(&2u16.to_le_bytes());
        tiff.extend_from_slice(&0x0201u16.to_le_bytes());
        tiff.extend_from_slice(&4u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&56u32.to_le_bytes());
        tiff.extend_from_slice(&0x0202u16.to_le_bytes());
        tiff.extend_from_slice(&4u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&(thumb.len() as u32).to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes());
        assert_eq!(tiff.len(), 56);
        tiff.extend_from_slice(&thumb);
        let body = test_jpeg_bytes(width, height);
        let mut out: Vec<u8> = vec![0xFF, 0xD8, 0xFF, 0xE1];
        out.extend_from_slice(&((2 + 6 + tiff.len()) as u16).to_be_bytes());
        out.extend_from_slice(b"Exif\x00\x00");
        out.extend_from_slice(&tiff);
        out.extend_from_slice(&body[2..]);
        out
    }

    /// 前もって作る仕事は、サムネイルの無い行でも即席を飛ばして本番まで作る（見えたタイルは即席を先に返す）。
    /// もう本番がある行は作り直さず、利用時刻にも触らない
    #[test]
    fn a_pregen_job_builds_the_final_at_once_and_leaves_built_rows_alone() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("p.db")).unwrap();
        let mut ids = Vec::new();
        for name in ["a.jpg", "b.jpg"] {
            let p = dir.path().join(name);
            std::fs::write(&p, jpeg_with_embedded_thumbnail(800, 600)).unwrap();
            db.upsert_files(&[ScannedFile {
                path: p.clone(),
                size: 1,
                mtime_ms: 1,
            }])
            .unwrap();
            ids.push(
                db.list_all()
                    .unwrap()
                    .into_iter()
                    .find(|r| r.path == p)
                    .unwrap()
                    .id,
            );
        }
        let thumbs = dir.path().join("thumbs");
        // 対照: 見えたタイルは、埋め込みがあれば即席を先に返す（この写真で即席の道が通ることの確かめ）
        assert!(matches!(
            process_one_job(&mut db, &thumbs, 160, ids[0], Job::Visible).unwrap(),
            ThumbOutcome::Provisional
        ));
        assert!(matches!(
            process_one_job(&mut db, &thumbs, 160, ids[1], Job::Pregen).unwrap(),
            ThumbOutcome::Final
        ));
        db.touch_thumbs(&[(ids[1], 777)]).unwrap();
        assert!(matches!(
            process_one_job(&mut db, &thumbs, 160, ids[1], Job::Pregen).unwrap(),
            ThumbOutcome::AlreadyBuilt
        ));
        let queue = ThumbQueue::new();
        pregen_settle(&queue, &mut db, ids[1], &Ok(ThumbOutcome::AlreadyBuilt));
        assert!(!queue.is_pregen_skipped(ids[1]));
        let used = db.thumb_used_ms_of(ids[1]).unwrap_or(0);
        assert!(
            used >= 777,
            "見た時刻を「まだ見ていない」へ戻さない: {used}"
        );
    }

    /// 前もって作る列で待っている写真に素性の読み直しが来たら、自動の列へ移る（列を空にしても読み直しは残る）
    #[test]
    fn a_reread_moves_a_photo_out_of_the_pregen_lane() {
        let queue = ThumbQueue::new();
        queue.set_pregen_limit(4);
        assert_eq!(queue.enqueue_pregen(&[5, 6]), 2);
        assert_eq!(queue.enqueue_pregen(&[5]), 0, "もう列に居る");
        queue.enqueue(&[5]);
        queue.clear_pregen();
        assert!(queue.is_active(5), "読み直しは列に残る");
        assert_eq!(queue.pop_job(), Some((5, Job::Auto)));
        assert!(!queue.is_active(6));
    }

    /// 前もって作った仕事の後始末: 即席だけ書いた写真は見送らない（次の周でもう一度配る）。本番は「まだ見ていない」に
    #[test]
    fn a_provisional_pregen_result_is_not_skipped() {
        let dir = tempfile::tempdir().unwrap();
        let mut db = Db::open(&dir.path().join("t.db")).unwrap();
        db.upsert_files(&[crate::ScannedFile {
            path: dir.path().join("a.jpg"),
            size: 1,
            mtime_ms: 1,
        }])
        .unwrap();
        let id = db.list_all().unwrap()[0].id;
        let queue = ThumbQueue::new();
        pregen_settle(&queue, &mut db, id, &Ok(ThumbOutcome::Provisional));
        pregen_settle(&queue, &mut db, id, &Ok(ThumbOutcome::Stale));
        assert!(!queue.is_pregen_skipped(id), "即席・入れ違いは見送らない");
        pregen_settle(&queue, &mut db, id, &Ok(ThumbOutcome::Deferred));
        assert!(
            queue.is_pregen_skipped(id),
            "クラウドにしか無い写真は見送る"
        );
    }

    /// OS が「作っている途中」と答えた写真は、待ってから優先の列へ戻る。待つ間は列に居ない（pictkura-dev #59）
    #[test]
    fn a_cloud_photo_the_os_is_still_making_comes_back_after_a_wait() {
        let queue = ThumbQueue::new();
        queue.prioritize(&[1]);
        assert_eq!(queue.pop_job(), Some((1, Job::Visible)));
        queue.complete(1);
        let asked = std::time::Instant::now();
        assert_eq!(queue.retry_later(1), Some(1));
        assert!(!queue.is_active(1), "待つ間は列に居ない");
        // 一覧が描き直して頼み直しても、待ちの列に置いたまま（待たずに OS を叩かない）
        queue.prioritize(&[1]);
        assert!(!queue.is_active(1), "一覧の頼みで待ちを飛ばした");
        // 誰も起こさなくても、時刻が来たら働き手が自分で起きて取る
        assert_eq!(queue.pop_job(), Some((1, Job::Visible)));
        let waited = asked.elapsed();
        assert!(
            waited >= std::time::Duration::from_millis(CLOUD_RETRY_DELAYS_MS[0]),
            "待たずに戻った: {waited:?}"
        );
        queue.complete(1);
        // 回数は数え続ける
        assert_eq!(queue.retry_later(1), Some(2));
    }

    /// 頼み直しは回数で尽きる。尽きたら `None`（失敗として数える）で、列にも戻らない
    #[test]
    fn retries_for_a_cloud_photo_run_out() {
        let queue = ThumbQueue::new();
        for n in 1..=CLOUD_RETRY_DELAYS_MS.len() as u32 {
            assert_eq!(queue.retry_later(7), Some(n));
        }
        assert_eq!(queue.retry_later(7), None);
        // 尽きたら待ちの列からも消える。ほかの写真はすぐ取れる
        queue.prioritize(&[8]);
        assert_eq!(queue.pop_job(), Some((8, Job::Visible)));
        // 数え直しは1から（次に見えたときの分）
        assert_eq!(queue.retry_later(7), Some(1));
    }

    /// 画面から去った写真は頼み直さない。また見えたら一覧が頼み、回数も1から
    #[test]
    fn a_cloud_photo_that_left_the_screen_is_not_retried() {
        let queue = ThumbQueue::new();
        assert_eq!(queue.retry_later(3), Some(1));
        assert_eq!(queue.retry_later(3), Some(2));
        queue.demote(&[3]);
        queue.prioritize(&[4]);
        assert_eq!(queue.pop_job(), Some((4, Job::Visible)));
        queue.complete(4);
        // 待ちの列が空なら、働き手は時刻待ちをせずに眠る——ここでは止めるために閉じる
        let q = queue.clone();
        let popped = std::thread::spawn(move || q.pop_job());
        std::thread::sleep(std::time::Duration::from_millis(
            CLOUD_RETRY_DELAYS_MS[1] + 300,
        ));
        queue.shutdown();
        assert_eq!(popped.join().unwrap(), None, "去った写真が戻ってきた");
        assert_eq!(queue.retry_later(3), Some(1));
    }

    /// 絵が届いたら回数を忘れる
    #[test]
    fn a_cloud_photo_that_arrived_forgets_its_retries() {
        let queue = ThumbQueue::new();
        assert_eq!(queue.retry_later(5), Some(1));
        queue.forget_retry(5);
        assert_eq!(queue.retry_later(5), Some(1));
    }

    /// 画面から去った写真は優先の列から自動の列の末尾へ降りる。優先の列に居ない写真・処理中の写真には触らない
    #[test]
    fn demote_moves_passed_tiles_out_of_the_priority_lane() {
        let queue = ThumbQueue::new();
        queue.prioritize(&[1, 2, 3]);
        assert_eq!(queue.demote(&[2, 9]), 1, "優先の列に居た 2 だけ");
        // 残った優先の列が先、降ろした 2 は自動の列から
        assert_eq!(queue.pop_job(), Some((1, Job::Visible)));
        assert_eq!(queue.pop_job(), Some((3, Job::Visible)));
        assert_eq!(queue.pop_job(), Some((2, Job::Auto)));
        // 処理中の写真は降ろさない（もう走っている）
        queue.prioritize(&[4]);
        assert_eq!(queue.pop_job(), Some((4, Job::Visible)));
        assert_eq!(queue.demote(&[4]), 0);
        // 長すぎて切った写真も、また見えたら優先の列へ戻る（未読扱いしない）
        let over: Vec<i64> = (100..100 + PRIORITY_MAX as i64 + 1).collect();
        queue.prioritize(&over);
        // 引数順に先頭へ積むので、切られるのは最後の 1 枚
        let cut = *over.last().unwrap();
        queue.prioritize(&[cut]);
        assert_eq!(queue.pop_job(), Some((cut, Job::Visible)));
        queue.complete(cut);
        for _ in 0..PRIORITY_MAX {
            let (id, _) = queue.pop_job().unwrap();
            queue.complete(id);
        }
        // 降ろした写真がまた見えたら、優先の列へ戻る
        queue.complete(1);
        queue.complete(3);
        queue.complete(2);
        queue.complete(4);
        queue.prioritize(&[5]);
        queue.demote(&[5]);
        queue.prioritize(&[5]);
        assert_eq!(queue.pop_job(), Some((5, Job::Visible)));
    }

    /// 素性の読み込みが一段落した（自動・優先の列が空で、処理中は前もって作る仕事だけ）
    #[test]
    fn metadata_idle_ignores_only_pregen_work() {
        let queue = ThumbQueue::new();
        assert!(queue.metadata_idle());
        queue.enqueue(&[1]);
        assert!(!queue.metadata_idle(), "自動の列に居る");
        assert_eq!(queue.pop_job(), Some((1, Job::Auto)));
        assert!(!queue.metadata_idle(), "素性を読んでいる");
        queue.complete(1);
        queue.enqueue_pregen(&[2]);
        assert_eq!(queue.pop_job(), Some((2, Job::Pregen)));
        assert!(queue.metadata_idle(), "前もって作る仕事は数えない");
    }

    /// 見えた写真は前もって作る列から優先の列へ移る。列を空にしても、積み直せなくなる id を残さない
    #[test]
    fn the_pregen_lane_yields_to_visible_tiles_and_clears_cleanly() {
        let queue = ThumbQueue::new();
        queue.set_pregen_limit(4);
        queue.enqueue_pregen(&[1, 2, 3]);
        queue.prioritize(&[2]);
        assert_eq!(queue.pop_job(), Some((2, Job::Visible)));
        queue.clear_pregen();
        assert_eq!(queue.pregen_backlog(), 0);
        assert!(!queue.is_active(1) && !queue.is_active(3));
        // 空にした後も、同じ写真をまた積める
        queue.enqueue_pregen(&[3]);
        assert_eq!(queue.pop_job(), Some((3, Job::Pregen)));
        // 見送った写真は積まない。「作り直す」で忘れる
        queue.skip_pregen(7);
        queue.enqueue_pregen(&[7]);
        assert_eq!(queue.pregen_backlog(), 1);
        queue.forget_failures();
        queue.enqueue_pregen(&[7]);
        assert_eq!(queue.pregen_backlog(), 2);
        assert_eq!(queue.pregen_skipped(), 0);
        // 前もって作る列だけが積まれている間は「手前は空いている」
        assert!(queue.foreground_idle());
        queue.enqueue(&[20]);
        assert!(!queue.foreground_idle());
    }

    #[test]
    fn the_priority_queue_keeps_only_the_newest_requests() {
        let queue = ThumbQueue::new();
        let n = PRIORITY_MAX as i64 + 3;
        for id in 1..=n {
            queue.prioritize(&[id]); // 一覧のタイルが1枚ずつ押す形
        }
        assert_eq!(queue.pop(), Some((n, true)), "いちばん新しい要求が先");
        for _ in 1..PRIORITY_MAX {
            let (_, want_final) = queue.pop().unwrap();
            assert!(want_final);
        }
        // 最初の3枚は自動の列へ降りている（消えてはいない）
        assert_eq!(queue.pop(), Some((1, false)));
        assert_eq!(queue.pop(), Some((2, false)));
        assert_eq!(queue.pop(), Some((3, false)));
    }

    /// 自動の列で待っている（まだ読んでいない）写真は、見えても先に素性だけ読む（原寸から作るのは日付が
    /// 分かってから）。読み終えた写真・列に居なかった写真は今までどおり本番を作る
    #[test]
    fn an_unread_photo_is_read_for_metadata_before_it_is_built() {
        let queue = ThumbQueue::new();
        queue.enqueue(&[1, 2, 3]);
        queue.prioritize(&[3]);
        assert_eq!(
            queue.pop(),
            Some((3, false)),
            "自動の列の先頭へ（素性だけ）"
        );
        queue.complete(3);
        queue.prioritize(&[3]);
        assert_eq!(queue.pop(), Some((3, true)), "読み終えたら本番");
        queue.complete(3);
        queue.prioritize(&[9]); // 列に居なかった写真（サムネイルが消えた等）
        assert_eq!(queue.pop(), Some((9, true)));
    }

    /// 一覧のタイルは、失敗が上限に達した写真を待たない（`is_blocked` で見分ける）
    #[test]
    fn is_blocked_turns_on_exactly_at_the_failure_limit() {
        let queue = ThumbQueue::new();
        for _ in 0..MAX_FAILURES - 1 {
            queue.record_failure(7);
        }
        assert!(!queue.is_blocked(7), "上限の手前では、まだ作り直す");
        queue.record_failure(7);
        assert!(queue.is_blocked(7));
        assert!(!queue.is_blocked(8), "失敗していない写真は待ってよい");
    }

    /// 撮影日時のEXIFを付けたJPEG（カメラが書くプレビューに相当）。
    fn jpeg_with_taken_at(width: u32, height: u32, date: &str) -> Vec<u8> {
        let mut tiff: Vec<u8> = b"II".to_vec();
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        // IFD0: ExifIFDへのポインタ1本だけ（26バイト目から）
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x8769u16.to_le_bytes());
        tiff.extend_from_slice(&4u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&26u32.to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes());
        // ExifIFD: DateTimeOriginal（文字列は44バイト目から20バイト）
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x9003u16.to_le_bytes());
        tiff.extend_from_slice(&2u16.to_le_bytes());
        tiff.extend_from_slice(&20u32.to_le_bytes());
        tiff.extend_from_slice(&44u32.to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes());
        tiff.extend_from_slice(date.as_bytes());
        tiff.push(0);

        // SOIの直後にAPP1を挟む（APP1の長さだけはビッグエンディアン）
        let body = test_jpeg_bytes(width, height);
        let mut out: Vec<u8> = vec![0xFF, 0xD8, 0xFF, 0xE1];
        out.extend_from_slice(&((2 + 6 + tiff.len()) as u16).to_be_bytes());
        out.extend_from_slice(b"Exif\x00\x00");
        out.extend_from_slice(&tiff);
        out.extend_from_slice(&body[2..]);
        out
    }

    /// 連写の材料（dev #32）を付けたJPEG。ExifIFD に `DateTimeOriginal`・`SubSecTimeOriginal`・
    /// `BodySerialNumber` を**あるものだけ**タグ順に並べる。4バイトを超える値は IFD の後ろに置く
    fn jpeg_with_shot_exif(date: &str, subsec: Option<&str>, serial: Option<&str>) -> Vec<u8> {
        let mut entries: Vec<(u16, Vec<u8>)> = vec![(0x9003, date.as_bytes().to_vec())];
        if let Some(v) = subsec {
            entries.push((0x9291, v.as_bytes().to_vec()));
        }
        if let Some(v) = serial {
            entries.push((0xA431, v.as_bytes().to_vec()));
        }
        for (_, v) in entries.iter_mut() {
            v.push(0);
        }
        let mut tiff: Vec<u8> = b"II".to_vec();
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        // IFD0: ExifIFDへのポインタ1本（ExifIFD は 26 バイト目から）
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x8769u16.to_le_bytes());
        tiff.extend_from_slice(&4u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&26u32.to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes());
        let mut data_at = 26 + 2 + 12 * entries.len() + 4;
        let mut data: Vec<u8> = Vec::new();
        tiff.extend_from_slice(&(entries.len() as u16).to_le_bytes());
        for (tag, value) in &entries {
            tiff.extend_from_slice(&tag.to_le_bytes());
            tiff.extend_from_slice(&2u16.to_le_bytes()); // ASCII
            tiff.extend_from_slice(&(value.len() as u32).to_le_bytes());
            if value.len() <= 4 {
                let mut inline = value.clone();
                inline.resize(4, 0);
                tiff.extend_from_slice(&inline);
            } else {
                tiff.extend_from_slice(&(data_at as u32).to_le_bytes());
                data.extend_from_slice(value);
                data_at += value.len();
            }
        }
        tiff.extend_from_slice(&0u32.to_le_bytes());
        tiff.extend_from_slice(&data);

        let body = test_jpeg_bytes(64, 48);
        let mut out: Vec<u8> = vec![0xFF, 0xD8, 0xFF, 0xE1];
        out.extend_from_slice(&((2 + 6 + tiff.len()) as u16).to_be_bytes());
        out.extend_from_slice(b"Exif\x00\x00");
        out.extend_from_slice(&tiff);
        out.extend_from_slice(&body[2..]);
        out
    }

    /// 別の置き場所から撮影時刻を**秒未満と組で**取り込む（dev #32、#158 のゲート2）
    #[test]
    fn capture_time_is_merged_together_with_its_sub_seconds() {
        let at = |ms: i64, subsec: bool, serial: Option<&str>| ExifData {
            taken_at_ms: Some(ms),
            taken_subsec: subsec,
            body_serial: serial.map(str::to_string),
            ..ExifData::default()
        };
        // CR3: 1つ目の箱は秒未満の無い DateTime、2つ目は DateTimeOriginal＋秒未満＋シリアル
        let mut r = ExifData::default();
        merge_capture(&mut r, &at(1_000_000, false, None));
        merge_capture(&mut r, &at(1_000_820, true, Some("158202001999")));
        assert_eq!((r.taken_at_ms, r.taken_subsec), (Some(1_000_820), true));
        assert_eq!(r.body_serial.as_deref(), Some("158202001999"));
        // 秒未満を持つ時刻は、秒未満の無い時刻で上書きしない
        merge_capture(&mut r, &at(2_000_000, false, Some("other")));
        assert_eq!((r.taken_at_ms, r.taken_subsec), (Some(1_000_820), true));
        assert_eq!(
            r.body_serial.as_deref(),
            Some("158202001999"),
            "先に見つけたシリアルを残す"
        );
        // RAF: 時刻はプレビューにしか無い——時刻と印を一緒に借りる
        let mut raf = ExifData::default();
        merge_capture(&mut raf, &at(3_000_010, true, Some("33000054")));
        assert_eq!((raf.taken_at_ms, raf.taken_subsec), (Some(3_000_010), true));
        // 時刻の無い置き場所からはシリアルだけ
        let mut none = ExifData::default();
        merge_capture(
            &mut none,
            &ExifData {
                body_serial: Some("s".into()),
                ..ExifData::default()
            },
        );
        assert_eq!((none.taken_at_ms, none.taken_subsec), (None, false));
        assert_eq!(none.body_serial.as_deref(), Some("s"));
    }

    /// 手元のプレビューのEXIFを当たるのは、何か1つでもまだ埋まっていないとき（codex の P2）。
    /// 縦位置で秒までの時刻を持つコンテナでも、秒未満かシリアルが無ければ当たる
    #[test]
    fn a_portrait_raw_still_reads_its_preview_for_sub_seconds_and_serial() {
        let known = || ExifData {
            taken_at_ms: Some(1_000_000),
            taken_subsec: true,
            body_serial: Some("s".into()),
            orientation: 6,
            ..ExifData::default()
        };
        assert!(
            !preview_exif_may_fill(&known()),
            "全部あればプレビューは当たらない"
        );
        let cases = [
            (
                "時刻なし",
                ExifData {
                    taken_at_ms: None,
                    taken_subsec: false,
                    ..known()
                },
            ),
            (
                "向き未確定",
                ExifData {
                    orientation: 1,
                    ..known()
                },
            ),
            (
                "秒まで",
                ExifData {
                    taken_subsec: false,
                    ..known()
                },
            ),
            (
                "シリアルなし",
                ExifData {
                    body_serial: None,
                    ..known()
                },
            ),
        ];
        for (what, r) in &cases {
            assert!(preview_exif_may_fill(r), "{what}");
        }
    }

    /// 格は秒未満より先に「撮影した瞬間か」を見る。プレビューの `DateTime`（書き換えた時刻の
    /// ことがある）が秒未満を持っていても、コンテナの `DateTimeOriginal` を上書きしない（#158 のゲート2）
    #[test]
    fn a_container_date_time_original_beats_a_preview_date_time_with_sub_seconds() {
        let at = |ms: i64, original: bool, subsec: bool| ExifData {
            taken_at_ms: Some(ms),
            taken_subsec: subsec,
            taken_from_original: original,
            ..ExifData::default()
        };
        let mut r = at(1_000_000, true, false);
        merge_capture(&mut r, &at(9_000_480, false, true));
        assert_eq!(
            (r.taken_at_ms, r.taken_subsec, r.taken_from_original),
            (Some(1_000_000), false, true)
        );
        // 逆向き: コンテナが `DateTime` だけなら、プレビューの `DateTimeOriginal` を取る
        let mut r = at(1_000_000, false, true);
        merge_capture(&mut r, &at(9_000_000, true, false));
        assert_eq!(
            (r.taken_at_ms, r.taken_subsec, r.taken_from_original),
            (Some(9_000_000), false, true)
        );
    }

    /// 開けなかったファイルは `None`——「秒まで・シリアルなし」と記録すると、読める日が来ても
    /// 後追いが二度と拾わない（#158 のゲート2）。root で走らせると権限を外しても開けるので、
    /// そのときは升が成り立たないと言って降りる
    #[cfg(unix)]
    #[test]
    fn capture_read_is_none_when_the_file_cannot_be_opened() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("locked.jpg");
        std::fs::write(
            &path,
            jpeg_with_shot_exif("2026:09:25 10:00:00", Some("48"), Some("S1")),
        )
        .unwrap();
        let readable = read_exif_capture(&path).expect("開けるうちは読める");
        assert!(readable.taken_subsec, "対照: 権限があれば秒未満まで読む");
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o000)).unwrap();
        let still_openable = std::fs::File::open(&path).is_ok();
        let got = read_exif_capture(&path);
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o644)).unwrap();
        if still_openable {
            eprintln!("権限を外しても開ける（root?）——この升は成り立たないので降りる");
            return;
        }
        assert!(got.is_none(), "{got:?}");
    }

    /// 撮影日時は秒未満まで入り、連写の材料（秒未満まで分かったか・本体シリアル）も書く（dev #32）
    #[test]
    fn the_worker_records_sub_second_time_and_the_body_serial() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("shot.db");
        let mut db = Db::open(&db_path).unwrap();
        let thumbs = dir.path().join("thumbs");
        let with = dir.path().join("with.jpg");
        let without = dir.path().join("without.jpg");
        std::fs::write(
            &with,
            jpeg_with_shot_exif("2026:09:20 17:46:39", Some("48"), Some("051022000405")),
        )
        .unwrap();
        std::fs::write(
            &without,
            jpeg_with_shot_exif("2026:09:20 17:46:39", None, None),
        )
        .unwrap();
        db.upsert_files(&[
            ScannedFile {
                path: with.clone(),
                size: 1,
                mtime_ms: 1,
            },
            ScannedFile {
                path: without.clone(),
                size: 1,
                mtime_ms: 1,
            },
        ])
        .unwrap();
        let id_of = |db: &Db, p: &Path| db.get_meta_by_path(p).unwrap().unwrap().id;
        let (a, b) = (id_of(&db, &with), id_of(&db, &without));
        process_one(&mut db, &thumbs, 160, a, false).unwrap();
        process_one(&mut db, &thumbs, 160, b, false).unwrap();

        let ra = db.get_by_id(a).unwrap().unwrap();
        let rb = db.get_by_id(b).unwrap().unwrap();
        assert_eq!(
            ra.taken_at_ms.unwrap() - rb.taken_at_ms.unwrap(),
            480,
            "0.48 秒ぶん後"
        );
        assert_eq!(ra.taken_subsec, Some(true));
        assert_eq!(ra.body_serial.as_deref(), Some("051022000405"));
        assert_eq!(
            rb.taken_subsec,
            Some(false),
            "秒までと分かった（未確認ではない）"
        );
        assert_eq!(rb.body_serial, None);
        assert!(
            db.shots_to_backfill(0, 10).unwrap().is_empty(),
            "どちらも後追いの対象外"
        );
    }

    /// 時計を合わせていないカメラの 1980-01-01 は、EXIF から撮影日時として読まない（#296）。秒未満の印も付けない
    #[test]
    fn exif_reader_drops_a_clock_never_set() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("CRW_0001.jpg");
        std::fs::write(&path, jpeg_with_taken_at(64, 48, "1980:01:01 00:04:45")).unwrap();
        let data = read_exif(&path);
        assert_eq!((data.taken_at_ms, data.taken_subsec), (None, false));
        // 対照: ふつうの日時は読む
        std::fs::write(&path, jpeg_with_taken_at(64, 48, "2019:08:11 12:00:00")).unwrap();
        assert!(read_exif(&path).taken_at_ms.is_some());
    }

    #[test]
    fn import_finds_the_date_even_when_only_the_picture_carries_it() {
        // Fujifilm RAF・Sigma X3F・Kodak KDCは、撮影日時をコンテナに持たず
        // **埋め込みプレビューJPEGのEXIFにしか書かない**。日付だけ要る経路で
        // ここを省くと、取り込みがその1枚だけファイル名かmtimeの日付で
        // 別の日のフォルダへ入れる（ゲート1のP2・実物3枚で再現した）
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("photo.raf");
        let mut buf = b"FUJIFILMCCD-RAW ".to_vec(); // TIFFではないヘッダ
        buf.extend_from_slice(&jpeg_with_taken_at(64, 48, "2019:08:11 12:00:00"));
        std::fs::write(&path, &buf).unwrap();

        let data = read_exif_meta(&path);
        assert!(data.taken_at_ms.is_some(), "プレビューのEXIFから日付を拾う");
        assert!(data.thumbnail.is_none(), "それでも絵は残さない");
    }
}

#[cfg(test)]
mod tiny_tests {
    /// 4x4 は上の行から RGB で並び、色の場所を保つ（左半分が赤、右半分が青）
    #[test]
    fn tiny_px_keeps_where_the_colours_are() {
        let img = image::RgbImage::from_fn(64, 48, |x, _| {
            if x < 32 {
                image::Rgb([255, 0, 0])
            } else {
                image::Rgb([0, 0, 255])
            }
        });
        let px = super::tiny_px(&img);
        assert_eq!(px.len(), crate::db::TINY_PX_LEN);
        for row in 0..4 {
            assert_eq!(&px[row * 12..row * 12 + 3], &[255, 0, 0], "行 {row} の左端");
            assert_eq!(
                &px[row * 12 + 9..row * 12 + 12],
                &[0, 0, 255],
                "行 {row} の右端"
            );
        }
    }

    /// 4:3 の枠に入った 3:2 の写真（上下に黒い帯）: 写真の比に切ると帯が落ちる。縦の写真（向き 6）は回す前の
    /// 縦横で切る。寸法が分からなければ切らない
    #[test]
    fn crop_to_aspect_drops_letterbox_bars() {
        // 160x120 の枠、上下 13px ずつ黒
        let img = image::DynamicImage::ImageRgb8(image::RgbImage::from_fn(160, 120, |_, y| {
            if !(13..107).contains(&y) {
                image::Rgb([0, 0, 0])
            } else {
                image::Rgb([200, 100, 50])
            }
        }));
        let c = super::crop_to_aspect(&img, 6000, 4000, 1);
        assert_eq!((c.width(), c.height()), (160, 107));
        let px = super::tiny_px(&c.thumbnail_exact(4, 4).to_rgb8());
        assert!(
            px[0] > 100 && px[45] > 100,
            "上の行も下の行も帯の黒ではない: {px:?}"
        );
        // 縦の写真（表示 4000x6000、向き 6）: 回す前は 6000x4000 の比で切る
        let c6 = super::crop_to_aspect(&img, 4000, 6000, 6);
        assert_eq!((c6.width(), c6.height()), (160, 107));
        // 寸法が分からない・比が同じ: そのまま
        assert_eq!(super::crop_to_aspect(&img, 0, 0, 1).height(), 120);
        assert_eq!(super::crop_to_aspect(&img, 4000, 3000, 1).height(), 120);
    }

    /// ファイルから作っても同じ（埋め役の道）。読めないファイルは None
    #[test]
    fn tiny_px_of_file_reads_a_thumbnail() {
        let dir = tempfile::tempdir().unwrap();
        let p = dir.path().join("t.png");
        image::RgbImage::from_pixel(16, 16, image::Rgb([10, 20, 30]))
            .save(&p)
            .unwrap();
        assert_eq!(
            super::tiny_px_of_file(&p).unwrap(),
            [10u8, 20, 30].repeat(16)
        );
        assert!(super::tiny_px_of_file(&dir.path().join("none.webp")).is_none());
    }
}
