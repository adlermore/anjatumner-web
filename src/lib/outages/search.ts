/**
 * Search across three alphabets. A street name written in Armenian, Russian
 * or English is reduced to the same consonant skeleton, so "Կոմիտասի",
 * "Комитаса" and "Komitas" all become `kmts`.
 *
 * Ported from the app (`packages/outage_core/lib/src/street_skeleton_utils.dart`).
 * It only narrows the list. Whether a building is affected is decided on the
 * server, by the app's own matcher.
 */

// prettier-ignore
const ARMENIAN: Record<string, string> = {
  ա: "a", բ: "b", գ: "g", դ: "d", ե: "e", զ: "z", է: "e", ը: "e", թ: "t", ժ: "zh",
  ի: "i", լ: "l", խ: "kh", ծ: "ts", կ: "k", հ: "h", ձ: "dz", ղ: "gh", ճ: "ch", մ: "m",
  յ: "y", ն: "n", շ: "sh", ո: "o", չ: "ch", պ: "p", ջ: "j", ռ: "r", ս: "s", վ: "v",
  տ: "t", ր: "r", ց: "ts", ւ: "u", փ: "p", ք: "k", օ: "o", ֆ: "f",
};

// prettier-ignore
const CYRILLIC: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "",
  э: "e", ю: "yu", я: "ya",
};

/** Order matters: "dzh" must be folded before "zh". */
// prettier-ignore
const DIGRAPHS: ReadonlyArray<[string, string]> = [
  ["dzh", "j"], ["kh", "x"], ["gh", "g"], ["zh", "j"], ["sh", "w"],
  ["ch", "c"], ["ts", "c"], ["tz", "c"], ["dz", "c"], ["ph", "p"],
];

/** Words that name no particular street. */
// prettier-ignore
const STREET_WORDS = new Set([
  "փողոց", "փողոցի", "փող", "պողոտա", "պողոտայի", "պող", "նրբանցք", "նրբանցքի", "նրբ",
  "խճուղի", "խճ", "թաղամաս", "թաղ", "շենք", "շենքեր",
  "улица", "ул", "проспект", "пр", "просп", "переулок", "пер", "шоссе", "тупик", "квартал",
  "street", "st", "avenue", "ave", "av", "lane", "ln", "road", "rd", "highway", "blind", "alley",
]);

/** A street name shorter than this is too vague to match by its start. */
const MIN_SKELETON = 3;

/** Lower case, the `և` ligature spelled out, single spaces. */
export const normalize = (text: string): string =>
  text.toLowerCase().replaceAll("և", "եվ").replace(/\s+/g, " ").trim();

/** One word as its consonant skeleton: "Կոմիտասի" → `kmts`. */
export function skeleton(word: string): string {
  let latin = "";
  for (const char of normalize(word).replaceAll("ու", "u")) {
    latin += ARMENIAN[char] ?? CYRILLIC[char] ?? char;
  }
  for (const [from, to] of DIGRAPHS) latin = latin.replaceAll(from, to);
  if (/^\d/.test(latin)) return latin.replace(/[^0-9a-z/]/g, "");
  return latin
    .replace(/[aeiouyh]/g, "")
    .replace(/[^a-z0-9/]/g, "")
    .replace(/(.)\1+/g, "$1");
}

/** The skeleton of each meaningful word, street-type words left out. */
export function skeletons(text: string): string[] {
  return text
    .split(/[\s,;«»"()]+/)
    .filter((word) => word && !STREET_WORDS.has(normalize(word).replaceAll(".", "")))
    .map(skeleton)
    .filter(Boolean);
}

/**
 * Whether the words of `needle` appear in `haystack`, in order. The last word
 * may carry a case ending on either side ("Komitas" / "Կոմիտասի").
 */
export function containsSkeletons(haystack: readonly string[], needle: readonly string[]): boolean {
  if (needle.length === 0) return false;
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    const found = needle.every((part, j) => {
      const word = haystack[i + j];
      if (j < needle.length - 1) return word === part;
      return word.startsWith(part) || (word.length >= MIN_SKELETON && part.startsWith(word));
    });
    if (found) return true;
  }
  return false;
}
