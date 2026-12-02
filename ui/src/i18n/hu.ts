/**
 * ハンガリー語の辞書。キーの正は `ja.ts`——抜けや余りがあればコンパイルエラーになる。
 *
 * **ハンガリーの標準語で書く。** 語は発明せず、既にハンガリーで使われているものへ合わせる:
 *
 * - **文体は Microsoft・Apple の hu と同じ敬体（önözés）**。代名詞の `Ön` は書かず、動詞の形で表す
 *   （`Válassza ki`・`Nyomja meg`）。釦とメニューは動作名詞（`Törlés`・`Mentés`・`Mégsem`）
 * - **⚑ は `megjelölés`**（旗を付ける）、**複数選択は `kijelölés`**（Windows・Apple の Select と同じ）。
 *   語根が違うので混ざらない。✕ は **`elvetendő`**（捨てる予定＝ボツの候補）。種類の絞り込みは `Típus`
 * - **OSの用語は引いてくる**。Apple の hu（loctable で確認）: `Mégsem`・`Törlés`・`Beállítások…`・
 *   `Mentés`・`Másolás`・`Teljes képernyő`・`Dokumentumok`・`Fotók`・
 *   `Importálás`・`Exportálás`・`Kedvencek`・`Diabemutató`・`Forgatás balra` / `jobbra`・
 *   macOS の `Rendszerbeállítások → Adatvédelem és biztonság`。Windows の hu: `Megnyitás ezzel`・`Lomtár`・
 *   `Automatikus lejátszás`・`Fájlkezelő`・`miniatűr`・OneDrive の `Csak online`。
 *   Microsoft Store の名（hu-HU の店のページで確かめた）: `HEIF képkiterjesztés`・`HEVC-videobővítmények`
 * - **ゴミ箱は Windows の `Lomtár`**——macOS は `Kuka` だが、配布の主戦場が Windows なので1つの語に揃える
 *   （韓国語の `인쇄` と同じ判断）
 * - **送り出しは `Kimenő mappa`、書き出しは `exportálás`**——ja が「送り出し」と「書き出し」を分けるのと同じく割る
 * - **金額は言わない**（`fizetős`）。ja の「数百円」を forint に直さない
 * - **確認画面の取消は `Mégsem`**（AppKit の Cancel。違うと macOS で Esc が効かない）
 * - 引用符は `„…”`
 *
 * **数詞の後ろの名詞も、それを受ける動詞・指示語も単数**（`5 fotó nem található, ezért a helyén maradt`）。
 * 後ろの文で `ezek`・`őket`・`-nak/-nek` の複数で指し直すと、1件のときに壊れる（agy、#385 の次の周）。
 * 単数で受ければ場合分けは要らない（`NO_PLURAL`）。
 *
 * **語尾と冠詞は前の語の音で形が変わる**（`-ba/-be`・`-val/-vel`（子音に同化）・`a/az`）。
 * 変数（名前・パス・数）の**直後には語尾を付けない**——名詞を後ろに置いてそちらに付ける
 * （`a(z) „${name}” mappát`）。冠詞は Microsoft の hu の慣用どおり `a(z)` と書く。
 * 数には語尾を付けず、後ろの名詞に付ける（`${n} fotót`）。試験がこれを見張る。
 */
import { folderExample } from "./folderExample.ts";
import { num } from "./plural.ts";
import type { Dict } from "./ja.ts";

export const hu: Dict = {
  appName: "pictkura",
  viewThumbnails: "Miniatűrök",
  viewCalendar: "Naptár",
  searchPlaceholder: "Keresés (fájlnév, mappa, kamera, 2019-08, year:2019)",
  searchClear: "Keresés törlése (Esc)",
  commandPalette: "Parancspaletta",
  importFromUsb: "Importálás USB-ről",
  rescan: "Újraolvasás",
  size: "Méret",
  packDays: "A kevés fotós napok egy sorban",
  itemsCount: (n: number) => `${num(n)} elem`,
  navPlaces: "Képek helye",
  navAllPhotos: "Összes kép",
  navFavorites: "★ Kedvencek",
  navPicked: "⚑ Megjelöltek",
  navOutgoing: "Kimenő mappa",
  outgoingGuide:
    "Ezt a kimenő mappát adja meg a fotószolgáltatás alkalmazásában biztonsági mentésre (szinkronizálásra) szánt mappaként. Ezután minden importáláskor a szolgáltatás innen veszi át az ide kerülő fotókat. Ha a Google Fotókat használja: adja hozzá ezt a mappát a Google Fotókban a „Mappák biztonsági mentése” lehetőséggel.",
  navKinds: "Típus",
  kindAll: "Összes",
  kindPhoto: "Képek",
  kindRaw: "RAW",
  kindVideo: "Videók",
  shortcutsTitle: "Billentyűparancsok (?)",
  keyCtrl: "Ctrl",
  actionShortcuts: "Billentyűparancsok megjelenítése",
  shortcutGroups: [
    {
      title: "Lista",
      keys: [
        ["Ctrl+K / ⌘K", "Parancspaletta (ugrás dátumra vagy kamerára, keresés, importálás)"],
        ["Ctrl+, / ⌘,", "Beállítások megnyitása (ugyanaz, mint az eszköztár fogaskereke)"],
        ["Ctrl+A / ⌘A", "Minden kijelölése, ami megfelel a keresésnek és a szűrésnek"],
        ["Shift + kattintás", "Kijelölés az utoljára kattintott csempétől idáig"],
        ["Ctrl + kattintás", "Egy fotó kijelölése vagy a kijelölés megszüntetése (macOS-en ⌘ + kattintás)"],
        ["Kattintás a dátumra", "Az egész nap kijelölése (még egy kattintás megszünteti)"],
        ["Esc", "Kijelölés megszüntetése"],
      ],
    },
    {
      title: "Fotó nagy nézetben",
      keys: [
        ["← / →", "Előző / következő fotó"],
        ["P", "Megjelölés (⚑). Alapértelmezés szerint utána a következő fotó jön"],
        ["X", "Elvetendőnek jelölés (✕). Bezáráskor egyszerre a Lomtárba kerülnek"],
        ["U", "A fotó értékelésének visszavonása (⚑ és ✕ levétele)"],
        ["Ctrl+C / ⌘C", "A látható kép másolása a vágólapra"],
        ["Ctrl+S / ⌘S", "A látható kép mentése fájlba"],
        ["Ctrl+P / ⌘P", "A látható fotó nyomtatása"],
        ["Ctrl+1–3 / ⌘1–3", "Megnyitás a jobb gombos menü „Megnyitás ezzel: …” listájának 1–3. alkalmazásával"],
        ["F", "Kedvenc (★) be- és kikapcsolása"],
        ["I", "Fájl- és felvételi adatok (kamera, objektív, rekesz, záridő, ISO, gyújtótávolság, GPS)"],
        ["Szóköz", "Diabemutató. Videónál lejátszás / szünet"],
        ["1 / 0", "Az 1 vált a 100%-os tényleges méret ⇔ képernyőhöz igazítás között, a 0 mindig a képernyőhöz igazít"],
        ["L", "Videó ismétlése (ki → minden videó → ez a videó)"],
        ["Shift+← / →", "Videó: 5 másodperc vissza vagy előre"],
        ["↑ / ↓", "Videó: hangerő fel vagy le"],
        ["M", "Videó: némítás be vagy ki"],
        ["F11", "Teljes képernyő"],
        ["Esc", "Bezárás"],
      ],
    },
    {
      title: "Egér (fotó nagy nézetben)",
      keys: [
        ["Dupla kattintás", "100%-os tényleges méret ⇔ képernyőhöz igazítás"],
        ["Görgő", "Nagyítás / kicsinyítés"],
        ["Húzás", "Mozgatás nagyított nézetben"],
        ["Jobb kattintás", "Menü (megnyitás, másolás, forgatás, nyomtatás, adatok, törlés stb.)"],
        ["Kattintás az alsó sávra", "Ugrás az előző vagy a következő fotókra"],
      ],
    },
  ] as { title: string; keys: [string, string][] }[],
  navCameras: "Kamerák és média",
  navLibraryFolders: "Könyvtármappák",
  navDrives: "Meghajtók",
  navAddFolder: "Mappa hozzáadása",
  add: "Hozzáadás",
  browse: "Tallózás…",
  addFolderPlaceholder: folderExample("Például: ", "felhasznalo"),
  pickLibraryFolder: "Válassza ki a könyvtárhoz adandó mappát",
  showMore: (n: number) => `További ${num(n)}`,
  collapse: "Kevesebb",
  photosCount: (n: number) => `${num(n)} fotó`,
  memoriesTitle: (years: number) => `Ezen a napon, ${num(years)} éve`,
  viewerFavorite: "Kedvenc (F)",
  viewerShowLibrary: "Megjelenítés a listában",
  viewerPick: "Megjelölés (P)",
  viewerUnpick: "Megjelölés levétele (U)",
  viewerPicked: "Megjelölt fotó",
  judgeFav: "Kedvenc",
  judgeUnfav: "Kedvenc levéve",
  judgePick: "Megjelölve",
  judgeUnflag: "Értékelés visszavonva",
  viewerReject: "Elvetendő (X)",
  viewerRejected: "Elvetendő",
  favoriteMark: "Kedvenc",
  viewerMutedHint: "Némítva — kattintson a hang bekapcsolásához",
  rejectChip: (n: number) => `✕ ${num(n)}`,
  rejectChipTitle: "Az elvetendő fotók átnézése",
  rejectGateTitle: (n: number) => `${num(n)} fotó áthelyezése a Lomtárba`,
  rejectGateNote: "A Lomtárból visszaállíthatók (ekkor a listába is visszakerülnek)",
  rejectGateRestore: "Megtartás",
  rejectGateBack: "Vissza",
  rejectGateDiscard: "Bezárás törlés nélkül",
  rejectGateConfirm: (n: number) => `${num(n)} fotó a Lomtárba`,
  rejectGateTrashing: (done: number, total: number) =>
    `Áthelyezés… (${num(done)} / ${num(total)})`,
  updateFound: (v: string) => `Új verzió érhető el: ${v}`,
  updateOpenPage: "A letöltési oldal megnyitása",
  updateLater: "Később",
  updateCheckNow: "Frissítések keresése",
  updateChecking: "Ellenőrzés…",
  updateUpToDate: "Ez a legújabb verzió",
  updateFailed: "Az ellenőrzés nem sikerült",
  updateOnStart: "Új verzió keresése indításkor",
  updateOnStartNote:
    "Megkérdezi a GitHubtól a legújabb verzió nevét (naponta egyszer). Sem fotót, sem fájlnevet nem küld. Ha kikapcsolja, az alkalmazás egyáltalán nem használja a hálózatot, kivéve, ha a fenti „Frissítések keresése” gombra kattint",
  viewerSlideshow: "Diabemutató (Szóköz)",
  extractSave: (key: string) => `A kép mentése fájlba (${key})`,
  extractCopy: (key: string) => `A kép másolása a vágólapra (${key})`,
  extractSaveTitle: "A kép mentési helye",
  extractFilter: "Kép",
  extractSaved: "Mentve",
  extractCopied: "Másolva",
  extractCopying: "Másolás…",
  extractFailed: "A képet nem sikerült kinyerni",
  extractSameFile: "Az eredeti fájl nem írható felül",
  viewerExif: "Felvételi adatok (I)",
  viewerFullscreen: "Teljes képernyő (F11)",
  viewerRepeatOff: "Ismétlés: ki (L)",
  viewerRepeatAll: "Ismétlés: minden videó (L)",
  viewerRepeatOne: "Ismétlés: ez a videó (L)",
  videoPlay: "Lejátszás (Szóköz)",
  videoPause: "Szünet (Szóköz)",
  videoBack: (n: number) => `${num(n)} másodperc vissza`,
  videoForward: (n: number) => `${num(n)} másodperc előre`,
  videoSeek: "Lejátszási pozíció",
  videoMute: "Némítás (M)",
  videoUnmute: "Némítás megszüntetése (M)",
  videoVolume: "Hangerő (↑ / ↓)",
  videoSpeed: "Lejátszási sebesség",
  videoSpeedNormal: "Normál",
  videoPip: "Kép a képben",
  viewerClose: "Bezárás (Esc)",
  viewerPrev: "Előző (←)",
  viewerNext: "Következő (→)",
  viewerFitToScreen: "Képernyőhöz igazítás (0)",
  viewerActualSize: "Tényleges méret, 100% (1) — vagy dupla kattintás",
  actualSizeBadge: "1:1",
  videoUnsupported: "Ez a formátum az alkalmazásban nem játszható le",
  fileMissing: "Ez a fájl nem található (lehet, hogy az USB-meghajtót vagy az SD-kártyát kihúzták, vagy a fájlt áthelyezték, illetve törölték)",
  fileUnreachable: "Ez a fájl nem nyitható meg (a meghajtó nem áll készen, vagy a hozzáférés nem engedélyezett)",
  fileNotShown: "Ez a fájl nem jeleníthető meg (a fájl sérült, vagy a pictkura nem tudja olvasni ezt a formátumot)",
  fileNotDownloaded: "Ez a fájl még nincs letöltve (nyissa meg újra, amikor online lesz)",
  videoCloudOnly: "Ez a videó a felhőben van",
  videoCloudOnlyNote:
    "Ha az alkalmazásban játssza le, elindul a letöltés, és amíg be nem fejeződik, semmi sem jelenik meg. Ha az alapértelmezett alkalmazásban nyitja meg, követheti a letöltés állását.",
  videoFailed: "A videót nem sikerült lejátszani",
  videoOpenExternal: "Megnyitás az alapértelmezett alkalmazásban",
  videoCodecNote:
    "Az iPhone és hasonló eszközök videói HEVC (H.265) formátumúak. A lejátszáshoz az operációs rendszer dekóderére van szükség; Windowson ez egy fizetős bővítmény a Microsoft Store-ban.",
  videoCodecNoteMac:
    "A macOS eleve lejátssza a HEVC-t, ezért lehet, hogy olyan rögzítési formátumról van szó, amelyet nem támogat.",
  videoCodecNoteOther:
    "Lehet, hogy ebben a környezetben nincs telepítve dekóder ehhez a rögzítési formátumhoz.",
  videoCodecHelp: "HEVC-videobővítmények megtekintése (fizetős)",
  loading: "Betöltés…",
  exifTitle: "Felvételi adatok",
  exifCamera: "Kamera",
  exifLens: "Objektív",
  exifAperture: "Rekesz",
  exifShutter: "Záridő",
  exifIso: "ISO",
  exifFocal: "Gyújtótávolság",
  exifLocation: "Helyszín",
  exifNone: "Nincsenek EXIF-adatok",
  paletteInput: "Dátum, kamera, kulcsszó, művelet…",
  paletteNoResults: "Nincs találat",
  paletteGroupJumpDate: "Ugrás dátumra",
  paletteGroupRecentDays: "Legutóbbi napok",
  paletteGroupCameras: "Szűrés kamera szerint",
  paletteGroupSearch: "Keresés",
  paletteGroupActions: "Műveletek",
  paletteSearchFor: (q: string) => `Keresés: „${q}”`,
  paletteSearchHint: "Fájlnév, mappa, kamera",
  paletteSelect: "Kiválasztás",
  paletteRun: "Futtatás",
  paletteCloseHint: "Bezárás",
  actionShowFavorites: "Csak a kedvencek megjelenítése",
  actionShowPicked: "Csak a megjelöltek megjelenítése",
  actionShowAll: "Az összes kép megjelenítése",
  actionCalendar: "Naptárnézet",
  actionThumbnails: "Miniatűrnézet",
  indexBuilding: "A keresési index készül… ",
  bgScanning: "A könyvtár frissítése…",
  bgThumbs: (n: number) => `Fotók beolvasása (még ${num(n)})`,
  bgScanningShort: "Frissítés",
  bgThumbsShort: (n: number) => `Még ${num(n)}`,
  cameraScanning: "Kameraadatok beolvasása… ",
  indexIncompleteWarning:
    "⚠︎ A keresési index készítése megszakadt — a keresési eredmények hiányosak (a következő indításkor folytatódik)",
  indexProgressSuffix: "% — amíg el nem készül, a keresési eredmények hiányosak",
  removeRoot: (path: string) => `Eltávolítás a könyvtárból: ${path}`,
  rootMissingNotice: (name: string, count: number) =>
    `A(z) „${name}” mappa nem található${count > 0 ? ` (a benne lévő ${num(count)} fotó nem nyitható meg)` : ""}. Ha USB-meghajtón vagy SD-kártyán van, csatlakoztassa, majd kattintson az „Újraolvasás” gombra.`,
  rootsMissingNotice: (names: string, count: number) =>
    `Egyes mappák nem találhatók: ${names}${count > 0 ? ` (összesen ${num(count)} fotó nem nyitható meg)` : ""}. Ha USB-meghajtón vagy SD-kártyán vannak, csatlakoztassa, majd kattintson az „Újraolvasás” gombra. A nem használt mappákat a bal oldali lista ✕ jelével eltávolíthatja a könyvtárból (a fotófájlok nem törlődnek).`,
  rootRemoveFromLibrary: "Eltávolítás a könyvtárból",
  rootRemoveKeepsFiles: "Csak a könyvtár listájából távolítja el. A fotófájlok nem törlődnek",
  rootRemoveConfirm: (name: string) =>
    `Eltávolítja a(z) „${name}” mappát a könyvtárból?\nA fotófájlok nem törlődnek, de a benne lévő fotók ★ és ⚑ jelölései elvesznek.`,
  rootTempConfirm: (path: string) =>
    `A(z) „${path}” mappa egy ideiglenes mappán belül van.\nAz operációs rendszer vagy más alkalmazások szó nélkül törölhetik az itt lévő fájlokat. Mégis hozzáadja a könyvtárhoz?`,
  rootTempConfirmOk: "Hozzáadás",
  destTempConfirm: (path: string) =>
    `A(z) „${path}” mappa egy ideiglenes mappán belül van.\nAz ide importált fotókat az operációs rendszer vagy más alkalmazások szó nélkül törölhetik. A kártya törlése után ezek a fotók sehol máshol nem lesznek meg. Mégis ezt választja célmappának?`,
  destTempConfirmOk: "Legyen ez a célmappa",
  destTempWarning:
    "⚠︎ A célmappa egy ideiglenes mappán belül van. Az importált fotók figyelmeztetés nélkül eltűnhetnek.",
  rootTempTip: (path: string) =>
    `${path} — ideiglenes mappán belül van. Az operációs rendszer vagy más alkalmazások szó nélkül törölhetik az itt lévő fájlokat`,
  rootMissingTempTip: (path: string) =>
    `${path} — nem található. Ideiglenes mappán belül volt, így lehet, hogy az operációs rendszer vagy egy másik alkalmazás törölte`,
  rootMissingTip: (path: string) =>
    `${path} — nem található. Ha USB-meghajtón vagy SD-kártyán van, csatlakoztassa, majd kattintson az „Újraolvasás” gombra`,
  importFrom: (path: string) => `Importálás innen: ${path}`,
  filterByCamera: (name: string) => `Csak az ezzel készült fotók megjelenítése: ${name}`,
  scrubRailLabel: "Idővonal (húzással mozgatható)",
  importing: (done: number, total: number) => `Importálás… ${num(done)}/${num(total)}`,
  importDone: (copied: number, skipped: number) =>
    `Az importálás kész: másolva ${num(copied)}, kihagyva ${num(skipped)}`,
  importFailed: (n: number) => `, sikertelen ${num(n)}`,
  importIncomplete: " ⚠︎ Egyes mappák nem olvashatók (ne törölje a kártyát)",
  syncDone: (added: number, changed: number, removed: number) =>
    `Új ${num(added)}, módosult ${num(changed)}, törölve ${num(removed)}`,
  drivesReturnedScanned: (added: number, changed: number) =>
    `A csatlakoztatott meghajtó mappái újra beolvasva (új ${num(added)}, módosult ${num(changed)})`,
  pickSource: "Válassza ki az importálandó mappát (USB / DCIM)",
  pickDestination: "Válassza ki a célmappát",
  wizardTitle: "Importálás",
  wizardSources: "Forrás",
  wizardOtherFolder: "Másik mappa…",
  wizardRefresh: "Meghajtók frissítése",
  wizardRemovable: "Cserélhető",
  wizardNoDrives: "Nem található meghajtó",
  emptyTitle: "Még nincsenek fotók",
  emptyTitleFailed: "A lista nem jeleníthető meg",
  emptyTitleChecking: "Ellenőrzés",
  emptyTitleStartupFailed: "Az indításkori szinkronizálás nem fejeződött be",
  emptyStartupFailed:
    "Az indításkor futó szinkronizálás nem fejeződött be. Lehetnek fotók, amelyek még nem kerültek a listába. Kattintson az „Újraolvasás” gombra; ha ez sem segít, nyissa meg újra az alkalmazást.",
  emptyTitleMissing: "Egyes helyek nem találhatók",
  emptyTitleUnreadable: "Egyes helyek nem nyithatók meg",
  emptyNoRoots:
    "Még nincs beállítva könyvtármappa. Importáljon kártyáról, vagy válasszon egy mappát, amelyben fotók vannak.",
  emptyMissing: (names: string) =>
    `A következő helyek nem találhatók: ${names}. Ha USB-meghajtón vagy SD-kártyán vannak, csatlakoztassa, majd kattintson az „Újraolvasás” gombra.`,
  emptyUnreadableMac: (names: string) =>
    `A következő helyek nem nyithatók meg: ${names}. A „Rendszerbeállítások → Adatvédelem és biztonság” alatt engedélyezze a pictkura számára a mappa (Íróasztal, Dokumentumok, külső meghajtó stb.) elérését. Ha hálózati mappáról van szó, ellenőrizze a kapcsolatot, majd kattintson az „Újraolvasás” gombra.`,
  emptyUnreadableWin: (names: string) =>
    `A következő helyek nem nyithatók meg: ${names}. Ellenőrizze a mappa hozzáférési engedélyeit. Ha hálózati meghajtóról van szó, ellenőrizze a kapcsolatot, majd kattintson az „Újraolvasás” gombra.`,
  emptyUnreadableOther: (names: string) =>
    `A következő helyek nem nyithatók meg: ${names}. Ellenőrizze, hogy van-e olvasási jogosultsága, majd kattintson az „Újraolvasás” gombra.`,
  listSeparator: ", ",
  /** `andMore` が `és` で始まるので、その前は空白だけ（ハンガリー語は `és` の前にカンマを打たない） */
  listLastSeparator: " ",
  andMore: (n: number) => `és további ${num(n)}`,
  emptyRootIsPackage:
    "A könyvtármappák egyike maga a Fotók alkalmazás könyvtára. A pictkura nem olvassa annak belsejét, ezért abból a mappából semmi sem fog megjelenni. Válasszon egy mappát, amelyben fotók vannak, vagy importáljon kártyáról.",
  emptyPhotoLibrary:
    "A Fotók alkalmazás könyvtárán kívül nem található semmi olyasmi, amit a pictkura kezelni tud. A pictkura alapértelmezés szerint nem olvassa a Fotók belsejét (az eredetik többsége az iCloudban van, nem ezen a gépen). Importáljon kártyáról, vagy válasszon egy mappát, amelyben fotók vannak.",
  emptyManagedLibrary:
    "A fotókezelő alkalmazások (Fotók, iPhoto, Aperture stb.) könyvtárain kívül nem található semmi olyasmi, amit a pictkura kezelni tud. A pictkura ezek belsejét nem olvassa (ha indexelné is, a későbbi változások nem jutnának el hozzá, és az index elavulna). Importáljon kártyáról, vagy válasszon egy mappát, amelyben fotók vannak.",
  emptyRootIsManagedLibrary:
    "A könyvtármappák egyike maga egy fotókezelő alkalmazás (Fotók, iPhoto, Aperture stb.) könyvtára. A pictkura nem olvassa annak belsejét, ezért abból a mappából semmi sem fog megjelenni. Válasszon egy mappát, amelyben fotók vannak, vagy importáljon kártyáról.",
  emptyAllExcluded: (names: string) =>
    `Minden megtalált elemet kihagy a kizárási beállítás (például: ${names}). Ez a beállítások mappájában lévő pictkura.toml fájlban módosítható.`,
  emptyNothingHere:
    "Még nem található olyan kép, amelyet a pictkura kezelni tud. Importáljon kártyáról, vagy válasszon egy mappát, amelyben fotók vannak.",
  calendarChecking: "Ellenőrzés…",
  emptyTitleStalled: "Egyes helyek nem válaszolnak",
  emptyStalled: (names: string) =>
    `A következő helyek nem válaszolnak: ${names}. Ha hálózati mappáról van szó, ellenőrizze a kapcsolatot, majd kattintson az „Újraolvasás” gombra. Ha leválasztva hagyja, távolítsa el a könyvtármappák közül, és megjelennek a többi hely eredményei.`,
  emptyChecking:
    "A mappák ellenőrzése folyamatban van. Ha hálózati mappáról van szó, ellenőrizze a kapcsolatot, majd kattintson az „Újraolvasás” gombra.",
  emptyLoadFailed:
    "A listát nem sikerült betölteni. Kattintson az „Újraolvasás” gombra, vagy nyissa meg újra az alkalmazást.",
  wizardPickFolderHint: "Válasszon bal oldalt egy mappát, és itt megjelennek a benne lévő képek",
  wizardNoImages: "Ebben a mappában nincsenek képek",
  wizardUnreadable: "A mappa nem olvasható (lehet, hogy eltávolították)",
  wizardCounting: "Betöltés…",
  wizardSelectAll: "Összes kijelölése",
  wizardSelectNew: "Csak az újak kijelölése",
  wizardClearSelection: "Kijelölés megszüntetése",
  wizardSelected: (n: number) => `${num(n)} kijelölve`,
  wizardImportedBadge: "✓",
  wizardImportedTitle: "Már importálva (a célmappában ugyanez a fájl megvan)",
  wizardUnsureBadge: "?",
  wizardUnsureTitle:
    "Ez a név többször is szerepel a kártyán. Hogy a célmappában lévő fájl ez a fotó-e, csak a tartalom beolvasása után derül ki (importáláskor ellenőrizzük; ha ugyanaz, nem készül második példány)",
  wizardDestination: "Célmappa",
  wizardChangeDestination: "Módosítás",
  wizardStructure: "Mappaszerkezet",
  wizardImportButton: (n: number) => `${num(n)} elem importálása`,
  wizardImportAll: "Az egész mappa importálása (az almappákkal együtt)",
  wizardImportAllShort: "Egész mappa",
  wizardDeep: "Almappákkal együtt",
  wizardDeepHint: "Az egész adathordozót átnézi, így nem kell tudnia, hol vannak a fotók",
  wizardScanning: "Keresés az adathordozón…",
  wizardTruncated: (n: number) =>
    `Túl sok, ezért csak az első ${num(n)} látható. Az összes importálásához használja az „Egész mappa” lehetőséget`,
  wizardScanIncomplete: "⚠︎ Egyes mappák nem olvashatók (fotók maradhattak ki)",
  decoderHeifNotice: (n: number) =>
    `⚠︎ ${num(n)} HEIC/HEIF fotóhoz ebben a környezetben nem készíthető miniatűr (megnyitáskor a fotó sem jelenik meg). Az ingyenes „HEIF képkiterjesztés” mellett a képpontok dekódolásához a fizetős „HEVC-videobővítmények” csomag is kell`,
  decoderHeifNoticeMac: (n: number) =>
    `⚠︎ ${num(n)} HEIC/HEIF fotóhoz ebben a környezetben nem készíthető miniatűr (megnyitáskor a fotó sem jelenik meg)`,
  decoderHeifNoticeOther: (n: number) =>
    `⚠︎ ${num(n)} HEIC/HEIF fotóhoz ebben a környezetben nem készíthető miniatűr (megnyitáskor a fotó sem jelenik meg). Lehet, hogy nincs telepítve HEIC/HEVC dekóder`,
  decoderHeifHow: "HEIF képkiterjesztés (ingyenes)",
  decoderHevcHow: "HEVC-videobővítmények (fizetős)",
  decoderNoticeDismiss: "Ne jelenjen meg többé",
  wizardOfflineTitle:
    "Ez a fájl a felhőben van (itt nem jelenik meg előnézet; importáláskor letöltődik)",
  wizardHideImported: "A már importáltak elrejtése",
  wizardAllImported: "Nincs új fotó (ebben a mappában már minden importálva van)",
  wizardHiddenCount: (n: number) => `${num(n)} már importált fotó elrejtve`,
  wizardEtaSeconds: (n: number) => `még kb. ${num(n)} mp`,
  wizardEtaMinutes: (n: number) => `még kb. ${num(n)} perc`,
  wizardEtaCalculating: "a hátralévő idő becslése…",
  wizardCapped: (n: number) => `${num(n)}+`,
  wizardMoreFiles: (n: number) => `még ${num(n)} (görgessen a megjelenítéshez)`,
  menuOpen: "Megnyitás",
  menuOpenWith: (name: string) => `Megnyitás ezzel: ${name}`,
  menuOpenWithOther: "Megnyitás más alkalmazással…",
  pickAnotherApp: "Másik alkalmazás választása…",
  menuReveal: "Fájl helyének megnyitása",
  menuMoreOptions: "További beállítások megjelenítése",
  menuCopyImage: "Kép másolása a vágólapra",
  menuRotateRight: "Forgatás jobbra",
  menuRotateLeft: "Forgatás balra",
  menuRotateRestore: "Eredeti tájolás visszaállítása",
  menuPrint: "Nyomtatás…",
  printTitle: "Nyomtatás",
  printFitContain: "Igazítás a laphoz",
  printFitContainHint: "A teljes fotó ráfér. Ha a fotó és a papír oldalaránya eltér, margó marad.",
  printFitCover: "Kitöltés vágással",
  printFitCoverHint: "Nincs margó, de a fotó papírról lelógó részei levágódnak.",
  printFitStretch: "Kitöltés nyújtással (arány nélkül)",
  printFitStretchHint: "Nincs margó és vágás sem, de a fotó függőlegesen vagy vízszintesen megnyúlik.",
  printBorderless: "Szegély nélküli nyomtatáshoz a következő nyomtatási párbeszédpanelen válasszon szegély nélküli papírméretet.",
  printGo: "Nyomtatás…",
  printPreparing: "Nyomtatás előkészítése…",
  printSheetTitle: (n: number) => `${num(n)} fotó nyomtatása`,
  printPerPage: "Fotók laponként",
  printCaptions: "Fájlnév és felvétel dátuma",
  printTooMany: (max: number) =>
    `Laponként ennyi fotóval egyszerre legfeljebb ${num(max)} fotó nyomtatható. Növelje a laponkénti számot, vagy jelöljön ki kevesebb fotót.`,
  printPreparingN: (done: number, total: number) => `Nyomtatás előkészítése… ${num(done)}/${num(total)}`,
  printSkipped: (n: number) => `${num(n)} elem nem nyomtatható (videók stb.), ezért kimaradt.`,
  errPrint: "A nyomtatáshoz szükséges képet nem sikerült előkészíteni.",
  errShellMenu: "A Fájlkezelő menüje nem jeleníthető meg.",
  menuDelete: "Törlés (a Lomtárba)",
  menuInfo: "Adatok",
  fileInfoTitle: "Fájl",
  fileInfoName: "Név",
  fileInfoFolder: "Hely",
  fileInfoSize: "Méret",
  fileInfoTaken: "Felvétel ideje",
  fileInfoTakenUnknown: "Ismeretlen",
  fileInfoModified: "Módosítva",
  fileInfoDimensions: "Képméret",
  fileInfoDuration: "Hossz",
  fileInfoType: "Formátum",
  selectionTotal: (size: string) => `Összesen ${size}`,
  menuFavoriteOn: "Hozzáadás a kedvencekhez",
  menuFavoriteOff: "Eltávolítás a kedvencek közül",
  pickEditor: "Válassza ki a szerkesztéshez használt alkalmazást",
  appFilter: "Alkalmazások",
  deleteConfirm: (n: number) =>
    n === 1 ? "Áthelyezi ezt a fotót a Lomtárba?" : `Áthelyez ${num(n)} fotót a Lomtárba?`,
  deleted: (n: number) => `${num(n)} fotó a Lomtárba került`,
  deletedSomeLeft: (n: number, left: number) =>
    `${num(n)} fotó a Lomtárba került (${num(left)} fotó nem található, ezért a helyén maradt)`,
  deletedMissing: (n: number, missing: number) =>
    `${num(n)} fotó a Lomtárba került (${num(missing)} fotó már nincs a könyvtárban, ezért nem lett áthelyezve)`,
  selectItem: "Kijelölés",
  selectedCount: (n: number) => `${num(n)} kijelölve`,
  selectAll: "Összes kijelölése",
  clearSelection: "Kijelölés megszüntetése (Esc)",
  selectDay: "Az egész nap kijelölése",
  bulkFavoriteOn: "Hozzáadás a kedvencekhez",
  bulkFavoriteOff: "Eltávolítás a kedvencek közül",
  bulkDelete: "A Lomtárba",
  bulkCopy: "Másolás mappába",
  bulkMove: "Áthelyezés mappába",
  bulkViewer: "A kijelöltek megtekintése",
  pickExportFolder: "Válassza ki az exportálás célmappáját",
  pickMoveFolder: "Válassza ki az áthelyezés célmappáját",
  moveConfirm: (n: number) =>
    n === 1
      ? "Áthelyezi ezt a fotót a következő lépésben választott mappába?\nEltűnik a jelenlegi helyéről, és kikerül a könyvtárból is.\nA ★ és ⚑ jelölések nem kerülnek át."
      : `Áthelyez ${num(n)} fotót a következő lépésben választott mappába?\nEltűnnek a jelenlegi helyükről, és kikerülnek a könyvtárból is.\nA ★ és ⚑ jelölések nem kerülnek át.`,
  confirmCancel: "Mégsem",
  deleteConfirmOk: "Lomtárba helyezés",
  moveConfirmOk: "Célhely kiválasztása",
  rootRemoveConfirmOk: "Eltávolítás",
  exporting: (done: number, total: number, name: string) =>
    `Exportálás… ${num(done)}/${num(total)} ${name}`,
  exportDone: (done: number, skipped: number, failed: number, missing: number) => {
    const parts: string[] = [];
    // 書き出すものが無かったときに「0枚を書き出しました」から始めない（pictkura-dev #33）
    if (done > 0 || skipped + failed + missing === 0) parts.push(`${num(done)} fotó exportálva`);
    if (skipped > 0) parts.push(`${num(skipped)} már megvolt`);
    if (failed > 0) parts.push(`${num(failed)} sikertelen`);
    if (missing > 0) parts.push(`${num(missing)} már nincs a könyvtárban, nem exportáltuk`);
    return parts.join(". ") + ".";
  },
  moving: (done: number, total: number, name: string) =>
    `Áthelyezés… ${num(done)}/${num(total)} ${name}`,
  moveDone: (moved: number, skipped: number, failed: number, leftBehind: number, missing: number) => {
    const parts: string[] = [];
    if (moved > 0 || skipped + failed + leftBehind + missing === 0) parts.push(`${num(moved)} fotó áthelyezve`);
    if (skipped > 0) parts.push(`${num(skipped)} már megvolt a célhelyen, ezért az eredeti helyén maradt`);
    if (failed > 0) parts.push(`${num(failed)} nem helyezhető át, az eredeti helyén maradt`);
    if (leftBehind > 0) parts.push(`${num(leftBehind)} átmásolva a célhelyre, de az eredetit nem sikerült törölni`);
    if (missing > 0) parts.push(`${num(missing)} már nincs a könyvtárban, nem helyeztük át`);
    return parts.join(". ") + ".";
  },
  bulkPickOn: "Megjelölés",
  bulkPickOff: "Megjelölés levétele",
  bulkPickDone: (n: number) => `${num(n)} fotó megjelölve`,
  bulkUnpickDone: (n: number) => `${num(n)} fotóról levéve a megjelölés`,
  bulkFavoriteDone: (n: number) => `${num(n)} fotó a kedvencekhez adva`,
  bulkUnfavoriteDone: (n: number) => `${num(n)} fotó eltávolítva a kedvencek közül`,
  settings: "Beállítások",
  close: "Bezárás",
  settingsTitle: "Beállítások",
  settingsImportStructure: "Az importálás mappaszerkezete",
  settingsImportStructureNote:
    "Hogyan rendezze el a pictkura az USB-ről importált fotókat a felvétel dátuma szerint. Több ezer fájlra hat, ezért később csak jelentős munkával változtatható meg. Ha a mappanév dátumot tartalmaz, az minden nyelven év-hónap-nap sorrendben áll, így a név szerinti rendezés egyben időrend is.",
  settingsDestination: "Célmappa",
  settingsDestinationUnset: "(nincs beállítva — az első importáláskor választja ki)",
  settingsFlatExample: "IMG_0001.JPG (almappák nélkül)",
  settingsCustomPattern: "Egyéni",
  settingsCustomPatternNote:
    "A {year} {month} {day} helyére a dátum kerül. A / almappát hoz létre. A nem használható karaktereket és a szülőmappába lépést (..) automatikusan elhagyja.",
  settingsCustomPatternResult: "Az így létrejövő mappa",
  settingsGrid: "Lista",
  settingsStackRawJpegToggle: "RAW+JPEG párok egy csempébe",
  settingsStackRawJpegNote:
    "Az azonos mappában lévő, azonos nevű RAW és JPEG fájl a listában egy csempeként, a JPEG-gel jelenik meg. A listában a ★, a ⚑, a törlés és a kijelölés a pár mindkét tagjára vonatkozik. Hogy nagy nézetben melyik fájl látszik, azt „A fotó nagy nézetben” beállításnál választhatja ki.",
  stackRawChipTitle: (files: number) => `RAW és JPEG egy csempében (${num(files)} fájl)`,
  settingsStackBurstsToggle: "Sorozatfelvételek egy csempébe",
  settingsStackBurstsNote:
    "Az ugyanazzal a kamerával gyors egymásutánban készült fotók a listában egy csempeként jelennek meg. Csak azokra a fotókra vonatkozik, amelyeknél a felvétel ideje a másodperc törtrészéig rögzítve van (egyes kamerák ezt nem rögzítik). A listában a jobb gombos menüből adott ★ és ⚑ csak a borítófotóra kerül; a törlés és a kijelölés az egész sorozatra vonatkozik. Nagy nézetben a sorozat nincs összevonva, a fotók egyenként követik egymást.",
  settingsBurstGap: "Sorozaton belüli legnagyobb szünet",
  settingsOutgoing: "Kimenő mappa",
  settingsGoogleToggle: "Az importált fotók a kimenő mappába is",
  settingsGoogleNote:
    "Minden importáláskor a fotók a kimenő mappába is bekerülnek (ez nem foglal több lemezterületet). RAW+JPEG párokból csak a JPEG. Ha a Google Fotókat használja: vegye fel ezt a mappát a Google Fotók „Mappák biztonsági mentése” beállításába.",
  settingsGoogleFolder: "Mappa",
  settingsGoogleOpenFolder: "Mappa megnyitása",
  settingsGoogleCopyPath: "Elérési út másolása",
  settingsGoogleCopied: "Másolva",
  settingsGoogleCopyFailed: "A másolás nem sikerült. Jelölje ki az elérési utat, és másolja ki kézzel.",
  settingsGoogleFolderNote:
    "Ugyanazon a meghajtón van, mint az importálás célmappája. Olyan helyet válasszon, amelyet más biztonsági mentés (NAS, Amazon Photos stb.) nem figyel.",
  settingsGoogleFoldersNote:
    "Kimenő mappák, amelyekbe a pictkura eddig fotókat tett (meghajtónként egy). Ha a Google Fotókat használja: minden használt mappát vegyen fel a „Mappák biztonsági mentése” beállításba.",
  settingsGoogleVideo: "Videók is",
  settingsGoogleRawOnly: "Csak RAW felvételek",
  googleRawOnlyNone: "Kimaradnak",
  googleRawOnlyEmbedded: "A beágyazott JPEG kerül be",
  settingsGoogleRawOnlyNote:
    "JPEG nélkül készült RAW fájlok kezelése. A „beágyazott JPEG” a kamera által a RAW fájlba mentett előnézeti képet veszi ki, és a felvétel dátumával teszi a mappába. A kivett JPEG külön fájl, ezért lemezterületet foglal.",
  settingsGoogleOneDrive: "A OneDrive-on belüli fotók is",
  settingsGoogleOneDriveNote: "Ha bekerülnek, a OneDrive ezeket a fotókat többé nem tudja „Csak online” állapotba tenni.",
  settingsGoogleAfterNote:
    "Ha a pictkurában egy fotót a Lomtárba helyez, a kimenő mappából is kikerül. Ha a Google Fotókat használja: a Google Fotókból nem törlődik. A feltöltést a Google Fotók weboldala (photos.google.com) végzi, ezért csak akkor halad, amikor az oldal nyitva van a böngészőben.",
  pickGoogleFolder: "Válassza ki a kimenő mappát",
  importGoogle: (n: number) => ` · ${num(n)} a kimenő mappába`,
  importGoogleFailed: (n: number) => `${num(n)} nem került a kimenő mappába (lásd a naplót)`,
  importGoogleError: (why: string) => `Nem sikerült a kimenő mappába helyezni: ${why}`,
  bulkSendGoogle: "A kimenő mappába",
  bulkRemoveGoogle: "Eltávolítás a kimenő mappából",
  calendarSendMonth: "Ez a hónap a kimenő mappába",
  /** 年は数ではなく名前（2 010 にしない）——文字列で受ける */
  calendarSendYear: (year: string) => `Az egész év a kimenő mappába: ${year}`,
  googleSendSummary: (photos: number, videos: number, rawOnly: number, size: string) => {
    const parts: string[] = [];
    if (photos > 0) parts.push(`${num(photos)} fotó`);
    if (videos > 0) parts.push(`${num(videos)} videó`);
    const items: string[] = [];
    if (parts.length > 0) items.push(`${parts.join(", ")}${size ? ` (${size})` : ""}`);
    if (rawOnly > 0) items.push(`${num(rawOnly)} RAW-ból kivett JPEG`);
    return `A kimenő mappába kerül: ${items.join("; ")}.`;
  },
  googleSendLeftOut: (n: number) =>
    `A kijelöltek közül ${num(n)} elem kimarad (RAW+JPEG pár RAW fájlja, OneDrive-on belüli fájlok stb.).`,
  googleSendFolders: (list: string) => `Célhely: ${list}`,
  googleSendNewFolder: (path: string) => `Új mappa jön létre: ${path}`,
  googleSendGoogleNote:
    "Ha a Google Fotókat használja: a feltöltést a Google Fotók weboldala (photos.google.com) végzi, ezért sorban halad, amíg az oldal nyitva van a böngészőben.",
  googleSendGoogleNoteNew:
    "Ha a Google Fotókat használja: minden új mappát vegyen fel a Google Fotók „Mappák biztonsági mentése” beállításába. A feltöltést a Google Fotók weboldala (photos.google.com) végzi, ezért sorban halad, amíg az oldal nyitva van a böngészőben.",
  googleFolderCreated: (path: string) =>
    `Új mappa jött létre: ${path}. Ha a Google Fotókat használja: ezt a mappát is vegye fel a „Mappák biztonsági mentése” beállításba.`,
  googleSendNothing: "Nincs mit a mappába tenni.",
  googleSendConfirmOk: "Elhelyezés",
  googleSent: (total: number, already: number) =>
    `${num(total)} elem a kimenő mappába került${already > 0 ? ` (ebből ${num(already)} már ott volt)` : ""}`,
  googleSentCloudOnly: (n: number) =>
    `${num(n)} elem csak a felhőben van, ezért nem került a mappába. Letöltés után küldje újra.`,
  googleRemoved: (n: number) => `${num(n)} elem eltávolítva a kimenő mappából`,
  googleRemoveFailed: (n: number) =>
    `${num(n)} elem most nem távolítható el (például nincs csatlakoztatva a meghajtó). A pictkura a következő indításkor újra megpróbálja.`,
  googleSentLeftOut: (n: number) =>
    `${num(n)} elem kimaradt (RAW+JPEG pár RAW fájlja, OneDrive-on belüli fájlok stb.).`,
  burstGapOption: (seconds: number) => `${num(seconds)} mp-en belül`,
  burstChip: (frames: number) => `▤ Sorozat ${num(frames)}`,
  burstChipShort: (frames: number) => `▤ ${num(frames)}`,
  spreadStack: "Kibontás, hogy egyenként lássa őket",
  foldStack: "Összecsukás",
  burstTitle: (frames: number, spanMs: number, files: number) =>
    `Sorozat: ${num(frames)} kocka ${num(Math.round(spanMs / 100) / 10)} mp alatt (${num(files)} fájl)`,
  burstTitleRawJpeg: (frames: number, spanMs: number, files: number) =>
    `Sorozat: ${num(frames)} kocka ${num(Math.round(spanMs / 100) / 10)} mp alatt, RAW+JPEG (${num(files)} fájl)`,
  settingsViewer: "A fotó nagy nézetben",
  settingsAutoAdvanceToggle: "A P / U értékelés után a következő fotó",
  settingsAutoAdvanceNote:
    "Teljes képernyőn a P megjelöli a fotót ⚑ jellel (ez más polc, mint a ★ kedvencek), az U leveszi. Ha ez be van kapcsolva, rögtön a következő fotó jön, így a válogatás fotónként egy billentyű. Ha ki van kapcsolva, ugyanazon a fotón marad.",
  settingsPairView: "Mi látszódjon egy RAW+JPEG párból",
  pairViewJpeg: "Csak a JPEG",
  pairViewRaw: "Csak a RAW",
  pairViewBoth: "Mindkettő (előbb RAW, aztán JPEG)",
  settingsPairViewNote:
    "Hogyan lépked nagy nézetben a listában egy csempébe vont párokon. Ha csak az egyik látszik, a ★, ⚑, ✕ és a törlés a pár mindkét fájljára vonatkozik. Ha mindkettő látszik, csak az éppen nézett fájlra. Nagy nézetben a RAW / JPEG gombokkal is válthat. Ha a párok a listában nincsenek összevonva, mindkét fájl megjelenik.",
  viewerPairSide: "A pár melyik fájlja látszódjon (a beállításokba is mentődik)",
  settingsTransition: "Lépés a következő fotóra",
  settingsSlideshowTransition: "Diabemutató átmenete",
  transitionNone: "Nincs",
  transitionSlide: "Csúsztatás",
  transitionFade: "Áttűnés",
  settingsTransitionNote:
    "Így vált a nagy nézet a következő fotóra (nyílbillentyűk, léptető gombok, alsó sáv, továbblépés értékelés után), és így lép tovább a diabemutató. A csúsztatás a lépés irányába halad. Ha a rendszerben be van kapcsolva a mozgás csökkentése, a fotók animáció nélkül váltanak, bármit választ itt.",
  settingsAutoplay: "USB-meghajtó vagy SD-kártya csatlakoztatásakor",
  settingsAutoplayNote:
    "A telepítővel vagy a Microsoft Store-ból telepített pictkura esetén csatlakoztatáskor a lehetőségek között megjelenik a „pictkura で写真を取り込む” (fotók importálása a pictkurával) elem; az elem neve japánul látható, kivéve az angol MSI-t, ahol „Import photos with pictkura”. A hordozható változatnál nem jelenik meg. Amíg nem választja ki, a pictkura nem indul el. Ha egyszer kiválasztja, a Windows megjegyzi alapértelmezett műveletként az adott eszköztípushoz (a memóriakártya és az USB-meghajtó külön beállítás), és ezután minden csatlakoztatáskor megnyílik az importálási ablak. Az alapértelmezett műveletet a Windows „Automatikus lejátszás” beállításainál módosíthatja.",
  settingsAutoplayOpenWindows: "Automatikus lejátszás megnyitása (Windows)",
  settingsGraphics: "Grafika",
  settingsHardwareAccelerationToggle: "Grafikus gyorsítás használata",
  bgAutoThumbs: (n: number) => `Miniatűrök automatikus készítése (még ${num(n)})`,
  bgAutoThumbsShort: (n: number) => `Miniatűrök: még ${num(n)}`,
  bgAutoThumbsPaused: (n: number) => `A miniatűrök készítése szünetel (még ${num(n)})`,
  bgAutoThumbsPausedShort: (n: number) => `Szünetel: még ${num(n)}`,
  autoThumbsHeading: "Miniatűrök automatikus készítése",
  autoThumbsPausedHeading: "A miniatűrök készítése szünetel",
  autoThumbsBody: (n: number) =>
    `Még ${num(n)} fotó. Így a fotók akkor is gördülékenyen jelennek meg, ha gyorsan görget az idővonalon. A csak a felhőben lévő fotókhoz nem készül miniatűr.`,
  autoThumbsPause: "Szünet",
  autoThumbsResume: "Folytatás",
  autoThumbsOpenSettings: "Beállítások megnyitása",
  settingsThumbnails: "Miniatűrök",
  settingsAutoThumbsToggle: "Miniatűrök automatikus készítése",
  settingsAutoThumbsNote:
    "A háttérben elkészíti a teljes könyvtár miniatűrjeit, a legújabb fotóktól kezdve. Így a fotók akkor is gördülékenyen jelennek meg, ha gyorsan görget olyan évekre, amelyeket még nem nyitott meg. Közben használja a processzort és a lemezt. A csak a felhőben lévő fotókat (például a OneDrive „Csak online” fájljait) nem tölti le, és miniatűrt sem készít hozzájuk. Kikapcsolva csak a képernyőn megjelenített fotókhoz készül miniatűr.",
  settingsAutoThumbsAtCap: "A miniatűrök tárhelye elérte a korlát 80%-át, ezért az automatikus készítés leállt.",
  settingsThumbCap: "A miniatűrök tárhelyének korlátja",
  settingsThumbCapUnlimited: "Korlátlan",
  settingsThumbCapUsage: (size: string, n: number) => `Jelenleg ${size} van használatban (${num(n)} miniatűr). `,
  settingsThumbCapFits: (n: number) =>
    `A korlát nagyjából ${num(n)} miniatűrnek elég. Ha túllépi, először a régóta nem nézett fotók miniatűrjei törlődnek (az eredeti fotófájlok nem).`,
  settingsThumbCapNoLimit: "Nincs korlát; a miniatűrök nem törlődnek automatikusan.",
  settingsRebuildThumbs: "Miniatűrök újraépítése",
  settingsRebuildThumbsNote:
    "Akkor használja, ha a miniatűrök hibásan jelennek meg, vagy a fotók tájolása nem jól látszik. Minden meglévő miniatűrt töröl és újra elkészít (az eredeti fotófájlok nem törlődnek).",
  settingsRebuildThumbsButton: "Újraépítés…",
  rebuildThumbsConfirm:
    "Törli az összes meglévő miniatűrt, és újra elkészíti őket? Az eredeti fotófájlok nem törlődnek. A miniatűrök a fotók megjelenítésekor, sorban készülnek el.",
  rebuildThumbsOk: "Újraépítés",
  dayUnread: "Beolvasás alatt álló fotók",
  calendarUnread: (n: number) =>
    `${num(n)} fotó felvételi dátumának beolvasása folyamatban van. Ha elkészül, itt jelenik meg.`,
  searchKeyHint: {
    year: "Szűrés a felvétel éve szerint",
    camera: "Szűrés kamera szerint",
    kind: "Szűrés típus szerint (photo, raw, video)",
    folder: "Szűrés mappanév szerint",
    fav: "Csak a kedvencek (★)",
    pick: "Csak a megjelöltek (⚑)",
  },
  settingsHardwareAccelerationNote:
    "Általában hagyja bekapcsolva. Ha a képernyőn valami rosszul jelenik meg, kipróbálhatja kikapcsolva. Kikapcsolva a videólejátszás jobban terheli a processzort. A változás a pictkura következő indításakor lép életbe.",
  settingsImportWaitingFrom: (path: string) =>
    `Importálás vár innen: ${path}. A Beállítások bezárásakor megnyílik.`,
  settingsImportWaiting: "Importálás várakozik. A Beállítások bezárásakor megnyílik.",
  settingsImportWaitingOpen: "Bezárás és importálás",
  settingsAbout: "Névjegy",
  settingsAboutLicense: "MIT-licenc alatt terjesztjük.",
  settingsManual: "Kézikönyv",
  settingsOssLicenses: "Felhasznált nyílt forráskód",
  settingsDocNotBundled: "(fejlesztői futtatásban nincs mellékelve)",
  settingsLog: "Napló megnyitása",
  settingsLogNone: "(még nincs bejegyzés)",
  settingsOpenFailed: "Nem sikerült megnyitni.",
  settingsLogNote:
    "Csak hiba esetén ír egy-egy sort, és csak ezen a gépen tárolja. Semmit sem küld el.",
  settingsLanguage: "Nyelv",
  settingsLanguageSystem: "A rendszer szerint",
  settingsLanguageNote:
    "Választáskor az ablak újratöltődik. A másolás a háttérben folytatódik, de az importálási ablak bezárul, és nem látja az előrehaladást, ezért ha éppen importál, várja meg a végét, mielőtt nyelvet vált.",
  settingsLanguageMacNote:
    "A macOS ablakai, például a mentési panel és a megerősítő párbeszédpanelek, a pictkura következő indításától lesznek ezen a nyelven.",
  settingsTheme: "Téma",
  themeSystem: "A rendszer szerint",
  themeLight: "Világos",
  themeDark: "Sötét",
  settingsEditors: "Szerkesztőalkalmazások",
  settingsEditorsNote: "A „Megnyitás más alkalmazással…” menüben kiválasztott alkalmazások.",
  settingsForgetEditor: "Eltávolítás a listából",
  calendarEmpty: "Nincsenek fotók",
  filterEmptyTitle: (conds: string) => `Nincs a szűrésnek megfelelő fotó: ${conds}`,
  filterEmptyMessage: "Ha törli a keresést vagy a bal oldalt kiválasztott szűrőket, a többi fotó is megjelenik.",
  filterEmptyStillIndexing: "Az importálás vagy az indexelés még folyamatban van, ezért később további fotók is megjelenhetnek.",
  filterCondQuery: (q: string) => `keresés: „${q}”`,
  filterCondCamera: (name: string) => `kamera: ${name}`,
  filterEmptyClearSearch: "Keresés törlése",
  errGoogleOverlapsRoot: "Nem választható könyvtármappa, benne lévő mappa, sem azt tartalmazó mappa.",
  errGoogleInsideSync: "Szinkronizált mappán (OneDrive, Google Drive, Dropbox, iCloud Drive stb.) belüli hely nem választható.",
  errGoogleNoHardLinks: "Erre a meghajtóra nem tehető (az exFAT, a FAT és hasonlók nem támogatják a rögzített hivatkozásokat).",
  errGoogleWholeVolume: "Az importálás célja egy teljes meghajtó, így nincs rajta külön hely, ahová a kimenő mappa kerülhetne. Változtassa meg az importálás célmappáját.",
  errGoogleNoName: "Magát a meghajtót nem lehet kiválasztani. Válasszon egy mappát rajta.",
  errGoogleLinkInTheWay: "A kimenő mappa szimbolikus hivatkozás. Válasszon másik helyet.",
  errGoogleIo: "A kimenő mappa nem olvasható vagy nem írható.",
  errGoogleOtherDrive: "Az importálás célmappájával azonos meghajtón lévő mappát válasszon.",
  errNotFound: "A fotó bejegyzése nem található.",
  errAppGone: "Ez az alkalmazás már nem szerepel a fotó megnyitási lehetőségei között. Próbálja újra.",
  errOpenWith: "Ezzel az alkalmazással nem sikerült megnyitni.",
  errRotateNoOrientation: "A fotó nem tartalmaz tájolási adatot, ezért nem forgatható.",
  errRotateXmp: "A forgatás ütközne a képszerkesztők által használt tájolási adattal (XMP), ezért a fotó nem forgatható.",
  errRotateCloudOnly: "A fotó csak a felhőben van, ezért nem forgatható. Töltse le, majd próbálja újra.",
  errRotateCameraCard: "A kamera kártyáján lévő fotókat importálási forrásként változatlanul hagyjuk, ezért nem forgathatók. Importálja, majd forgassa el.",
  errRotateNotReady: "A fotó adatainak beolvasása folyamatban van. Várjon egy kicsit, majd próbálja újra.",
  errRotateChanged: "A forgatás közben a fájl máshol megváltozott. Próbálja újra.",
  errRotateBusy: "A mappák ellenőrzése folyamatban van. Várjon egy kicsit, majd próbálja újra.",
  errRotateWrite: "A fájlba nem sikerült írni, ezért nem lett elforgatva. Ellenőrizze, hogy nincs-e megnyitva más alkalmazásban, és nem írásvédett-e.",
  errRotateLeftChanged: "Az újraírás után hiba történt, és nem sikerült visszaállítani, ezért lehet, hogy a fotó elforgatva maradt. A részleteket a naplóban találja.",
  errRotateCannotRestore: "Például egy másik alkalmazás módosítása miatt a fotó már nem állítható vissza a pictkura általi forgatás előtti tájolásra.",
  errDb: "Az index olvasása vagy írása nem sikerült.",
  errConfigIo: "A beállításfájl nem olvasható vagy nem írható.",
  errConfigFormat: "A beállításfájl tartalma nem értelmezhető.",
  errNoDestination: "Még nincs kiválasztva célmappa.",
  errRootManaged:
    "Egy másik alkalmazás által kezelt könyvtár nem adható hozzá mappaként (a tartalma az alkalmazás belső fájljaiból áll).",
  errDestManaged:
    "Egy másik alkalmazás által kezelt könyvtár nem lehet célmappa (a tartalma az alkalmazás belső fájljaiból áll).",
  errNoImageToExtract: "Ebből a fájlból nem nyerhető ki kép.",
  errSourceUnreadable: "A forrásmappa nem olvasható.",
  errSourceManaged:
    "Egy másik alkalmazás által kezelt könyvtár belsejéből nem lehet importálni. Vegye le a kiterjesztést (.photoslibrary stb.) a mappa nevéről, majd válassza ki újra.",
  errExportDest: "Az exportálás célmappáját nem sikerült létrehozni.",
  errExportManaged: "Ide nem lehet exportálni (ez egy másik alkalmazás által kezelt csomag).",
  errFolderMissing: "A mappa nem található.",
  fileOpBusy: "Várja meg az előző művelet végét, majd próbálja újra.",
  errFolderNotAbsolute: "Adja meg a mappa teljes elérési útját.",
  errTrashFailed: "Nem sikerült a Lomtárba helyezni.",
  errTrashUnreachable: "A meghajtó vagy a mappa nem található, ezért nem sikerült a Lomtárba helyezni.",
  errTrashPartly: (n: number) =>
    `${num(n)} fotó a Lomtárba került; a többit nem sikerült áthelyezni.`,
  errNoLogYet: "Még nincs bejegyzés.",
  errOutgoingFolderMissing:
    "A kimenő mappa nem található. A kimenő mappa beállításának bekapcsolásakor létrejön (ha már be van kapcsolva, kapcsolja ki, majd be).",
  errOpenOutgoingFailed:
    "A kimenő mappát nem sikerült megnyitni. Az „Elérési út másolása” gombbal másolja ki a helyét, és nyissa meg onnan.",
  errNotBundled: "Ebben a futtatási környezetben nincs mellékelve.",
  errNoStoreLink: "Ehhez az operációs rendszerhez nincs letöltési hely, ahová irányíthatnánk.",
  errBadKind: "Nem állapítható meg, hogyan kell megnyitni.",
  errTooManyIds: (n: number) => `Egyszerre legfeljebb ${num(n)} elem kezelhető.`,
};
