/**
 * 声調記号・アクセントを外して比べるための畳み込み（#386）。純関数。`scripts/paletteOrder.test.ts` が見る。
 *
 * **ベトナム語は記号を付けずに打つ人が多い**（Telex でも、確定前は `nhap` のように記号が無い）。
 * 「nhap」で「Nhập từ USB」に当たるよう、比べる両側から記号を外す。仏・西・葡の é と e、洪の ő と o も同じ。
 *
 * **外すのはラテン文字の結合記号（U+0300–U+036F）だけ。** NFD はタイ語の声調記号・日本語の濁点（U+3099）
 * ・ヘブライ語やアラビア語の母音記号も分けるが、あれらは**別の語を作る字**なので残す（外すと「か」が「が」に、
 * タイ語の別の語どうしが当たる）。`đ` は結合記号ではなく別の字なので、`d` へ読み替える
 */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .normalize("NFC");
}
