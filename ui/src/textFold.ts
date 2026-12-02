/**
 * 声調記号・アクセントを外して比べるための畳み込み（#386）。純関数。`scripts/paletteOrder.test.ts` が見る。
 *
 * **ベトナム語は記号を付けずに打つ人が多い**（Telex でも、確定前は `nhap` のように記号が無い）。
 * 「nhap」で「Nhập từ USB」に当たるよう、比べる両側から記号を外す。仏・西・葡の é と e、洪の ő と o も同じ。
 *
 * **外すのは、ラテン文字に付いた結合記号（U+0300–U+036F）だけ。** 同じ範囲の記号はキリル文字にも付く——
 * 露語の `й` は NFD で `и` ＋ U+0306 に分かれるが、`й` と `и` は**別の字**なので外さない（/code-review）。
 * 日本語の濁点（U+3099）は範囲の外なので、`か` と `が` も別のまま。タイ語の字は NFD で分かれない。
 * 結合記号ではない独立した字のうち、`đ`・`ø`・`ł` はラテン文字の素の字へ、`ß` は `ss` へ読み替える
 */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, "$1")
    .replace(/đ/g, "d")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/ß/g, "ss")
    .normalize("NFC");
}
