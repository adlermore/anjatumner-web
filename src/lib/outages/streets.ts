import { skeleton } from "./search";

/**
 * Finds the streets and houses of an outage notice on the map.
 *
 * A notice names streets in words ("Կոմիտասի պողոտա 41, 43, 45"). The street
 * index (`public/map/streets/`, built from OpenStreetMap) knows where streets
 * and houses are. This file reads the notice, and looks its streets up in the
 * index of the place the notice is for.
 *
 * It only ever shows what it is sure of. A street is drawn when the place has
 * exactly one street by that name: a name that could be two streets, or a
 * street the index does not have, is left off the map and stays in the list.
 */

export type Position = [lon: number, lat: number];

/* ------------------------------------------------------------ the index file */

/** A place's file, as `scripts/make-streets.mjs` writes it. */
export type RawStreetIndex = {
  places: [name: string, kind: string, lon: number, lat: number, others: string[]][];
  streets: [name: string, place: number, lines: string[], others: string[]][];
  houses: [street: string, place: number, numbers: string, points: string][];
};

type IndexPlace = { name: string; at: Position; names: NameWord[][] };
type IndexStreet = { name: string; place: number; lines: string[]; keys: StreetName[] };
type IndexHouses = {
  name: string;
  place: number;
  numbers: string[];
  points: string;
  key: StreetName;
};

/** A place's file with every name already read: made once, used for each notice. */
export type StreetIndex = {
  places: IndexPlace[];
  streets: IndexStreet[];
  houses: IndexHouses[];
};

export function readStreetIndex(raw: RawStreetIndex): StreetIndex {
  return {
    places: raw.places.map(([name, , lon, lat, others]) => ({
      name,
      at: [lon, lat],
      names: [name, ...others].map((text) => nameWords(text)).filter((words) => words.length > 0),
    })),
    streets: raw.streets.map(([name, place, lines, others]) => ({
      name,
      place,
      lines,
      keys: [name, ...others].map(streetName),
    })),
    houses: raw.houses.map(([name, place, numbers, points]) => ({
      name,
      place,
      numbers: numbers.toLowerCase().split("|"),
      points,
      key: streetName(name),
    })),
  };
}

/** An encoded polyline (precision 5, latitude first) as points. */
export function decodeLine(text: string): Position[] {
  const points: Position[] = [];
  let [lat, lon, at] = [0, 0, 0];
  const next = () => {
    let [result, shift, byte] = [0, 0, 0];
    do {
      byte = text.charCodeAt(at++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (at < text.length) {
    lat += next();
    lon += next();
    points.push([lon / 1e5, lat / 1e5]);
  }
  return points;
}

/* ------------------------------------------------------------ reading a name
   "Կոմիտասի պողոտա 1-ին նրբանցք" is the words [Կոմիտասի], the number 1 and
   the kinds street + lane. Two names are the same street when all three agree. */

type NameWord = {
  /** Lower case, as written. */
  text: string;
  skeleton: string;
  /** "Ն." for Նիկողայոս: stands for any word that begins with it. */
  initial: boolean;
};

export type StreetName = {
  /** "street", "lane", "quarter+street" … */
  kinds: string;
  /** The numbers in the name, in order: "2-րդ նրբանցք" → "2". */
  ordinals: string;
  words: NameWord[];
  /** The text has no word for a kind: "Մոսկովյան", which is read as a street. */
  bare: boolean;
};

type Kind = "street" | "lane" | "deadEnd" | "row" | "quarter" | "square";

const KIND_STEMS: ReadonlyArray<[string, Kind]> = [
  ["նրբանցք", "lane"],
  ["փակուղ", "deadEnd"],
  ["շարք", "row"],
  ["թաղամաս", "quarter"],
  ["զանգված", "quarter"],
  ["միկրոշրջան", "quarter"],
  ["հրապարակ", "square"],
  ["փողոց", "street"],
  ["պողոտա", "street"],
  ["խճուղ", "street"],
  ["մայրուղ", "street"],
  ["ճանապարհ", "street"],
  ["ծառուղ", "street"],
  ["անցուղ", "street"],
];
/** What may follow a stem: the cases and the plural ("փողոցների", "պողոտայի", "խճուղու"). */
const ENDING = /^(?:(?:ն?եր)?(?:ի|ը|ն|ով|ում|ից|ին)?|ու|յի|յով|յում)$/;

const KIND_SHORT: Readonly<Record<string, Kind>> = {
  փող: "street",
  պող: "street",
  խճ: "street",
  նրբ: "lane",
  փակ: "deadEnd",
  թաղ: "quarter",
  թղմ: "quarter",
  հրպ: "square",
};
/** One letter is a street kind only where a kind can stand: after the name. */
const KIND_LETTER: Readonly<Record<string, Kind>> = { փ: "street", պ: "street" };

/** Words about buildings and counting, never part of a street's name. */
const FILLER_STEMS = [
  "շենք",
  "տուն",
  "տներ",
  "տան",
  "համար",
  "թիվ",
  "կենտ",
  "զույգ",
  "բազմաբնակարան",
  "առանձնատ",
  "հասցե",
  "մասնավոր",
  "հատված",
  "բնակել",
  "ամբողջ",
];
const FILLER_WORDS = new Set(["եվ", "ու", "հ", "շ", "տ", "բն", "թ"]);
/** Words that say where, not which street: dropped when the place is already known. */
const WHERE_STEMS = [
  "երևան",
  "քաղաք",
  "գյուղ",
  "բնակավայր",
  "համայնք",
  "վարչական",
  "շրջան",
  "մարզ",
];

const ORDINAL = /^(\d+)(?:-?(?:ին|րդ|ի|ը))?$/;

const lower = (text: string): string =>
  text.toLowerCase().replaceAll("և", "եվ").replace(/\s+/g, " ").trim();

function kindOf(word: string): Kind | null {
  for (const [stem, kind] of KIND_STEMS) {
    if (word.startsWith(stem) && ENDING.test(word.slice(stem.length))) return kind;
  }
  return null;
}

const startsWithAny = (word: string, stems: readonly string[]) =>
  stems.some((stem) => word.startsWith(stem));

type Token = { type: "ordinal"; value: string } | { type: "word"; text: string; short: boolean };

function tokens(text: string): Token[] {
  const out: Token[] = [];
  // "Ն.Տիգրանյան": the dot ends a shortened word even without a space.
  const pieces = lower(text)
    .replace(/[.․]/g, ". ")
    .split(/[\s,;:։«»"“”„()՝]+/);
  for (const piece of pieces) {
    const short = piece.endsWith(".");
    const bare = short ? piece.slice(0, -1) : piece;
    if (!bare) continue;
    const ordinal = ORDINAL.exec(bare);
    if (ordinal) {
      out.push({ type: "ordinal", value: ordinal[1] });
      continue;
    }
    // "Սայաթ-Նովա" is two words of a name.
    for (const part of bare.split(/[-–/]/)) {
      if (part) out.push({ type: "word", text: part, short });
    }
  }
  return out;
}

/** The words of a name alone, for towns and villages. */
function nameWords(text: string): NameWord[] {
  return tokens(text).flatMap((token) =>
    token.type === "word"
      ? [{ text: token.text, skeleton: skeleton(token.text), initial: false }]
      : [],
  );
}

export function streetName(text: string): StreetName {
  const list = tokens(text);
  const kinds = new Set<Kind>();
  const ordinals: string[] = [];
  const words: NameWord[] = [];

  list.forEach((token, index) => {
    if (token.type === "ordinal") {
      ordinals.push(token.value);
      return;
    }
    const { text: word, short } = token;
    const next = list[index + 1];
    const nameFollows = next?.type === "word" && kindOf(next.text) === null;

    const kind =
      kindOf(word) ?? KIND_SHORT[word] ?? (short && !nameFollows ? KIND_LETTER[word] : undefined);
    if (kind) {
      kinds.add(kind);
      return;
    }
    if (FILLER_WORDS.has(word) && !nameFollows) return;
    if (startsWithAny(word, FILLER_STEMS)) return;

    words.push({
      text: word,
      skeleton: skeleton(word),
      initial: word.length === 1 || (short && word.length <= 3),
    });
  });

  const bare = kinds.size === 0;
  if (bare) kinds.add("street");
  return { kinds: [...kinds].sort().join("+"), ordinals: ordinals.join(","), words, bare };
}

/* ----------------------------------------------------------- comparing names */

/** The same word, whatever its case ending: "Քոչարի" and "Քոչար". */
const sameWord = (a: NameWord, b: NameWord): boolean =>
  !a.initial &&
  !b.initial &&
  a.text[0] === b.text[0] &&
  (a.skeleton === b.skeleton || a.text === b.text);

const fits = (a: NameWord, b: NameWord): boolean =>
  sameWord(a, b) ||
  (a.initial && b.text.startsWith(a.text)) ||
  (b.initial && a.text.startsWith(b.text));

/**
 * How well a notice's street fits a street of the index: 2 when every word
 * agrees, 1 when one of them has a first name or a title the other leaves
 * out ("Տերյան" and "Վահան Տերյան"), 0 when they are different streets.
 */
function fit(notice: StreetName, known: StreetName): 0 | 1 | 2 {
  if (notice.kinds !== known.kinds || notice.ordinals !== known.ordinals) return 0;
  const [a, b] = [notice.words, known.words];
  if (b.length === 0) return a.length === 0 ? 2 : 0;
  if (a.length === 0 || !sameWord(a[a.length - 1], b[b.length - 1])) return 0;

  let [i, j] = [a.length - 2, b.length - 2];
  for (; i >= 0 && j >= 0; i--, j--) {
    if (!fits(a[i], b[j])) return 0;
  }
  return i < 0 && j < 0 ? 2 : 1;
}

/** The same test when the notice repeats the place's own name: "Նուբարաշեն 9-րդ փողոց". */
function fitIn(notice: StreetName, known: StreetName, placeWords: ReadonlySet<string>): 0 | 1 | 2 {
  const direct = fit(notice, known);
  if (direct > 0) return direct;
  const own = notice.words.filter((word) => !placeWords.has(word.skeleton));
  return own.length === notice.words.length ? 0 : fit({ ...notice, words: own }, known);
}

const wordsKey = (name: StreetName) => name.words.map((word) => word.skeleton).join(" ");

/**
 * The entries of `list` that are the notice's street. Exact fits win. Loose
 * fits count only when they are all one street: "Տիգրանյան" in a place with
 * both Նիկողայոս Տիգրանյան and Արմեն Տիգրանյան streets is nobody's.
 */
function pick<T>(
  list: readonly T[],
  keysOf: (item: T) => readonly StreetName[],
  notice: StreetName,
  placeWords: ReadonlySet<string>,
): T[] {
  const exact: T[] = [];
  const loose: { item: T; key: string }[] = [];
  for (const item of list) {
    let best: 0 | 1 | 2 = 0;
    let bestKey = "";
    for (const key of keysOf(item)) {
      const score = fitIn(notice, key, placeWords);
      if (score > best) [best, bestKey] = [score, wordsKey(key)];
    }
    if (best === 2) exact.push(item);
    else if (best === 1) loose.push({ item, key: bestKey });
  }
  if (exact.length > 0) return exact;
  return new Set(loose.map((entry) => entry.key)).size === 1
    ? loose.map((entry) => entry.item)
    : [];
}

/* ------------------------------------------------------------ house numbers */

type Houses = {
  exact: Set<string>;
  ranges: { from: number; to: number; parity: 0 | 1 | null }[];
};

const NUMBER = "\\d+[ա-ֆ]?(?:/\\d+[ա-ֆ]?)?";
const HOUSE = new RegExp(`(${NUMBER})(?:\\s*[-–]\\s*(${NUMBER}))?`, "g");

/** "41, 43, 45" and "12-20" as numbers to look for. */
function readHouses(text: string): Houses {
  const clean = lower(text);
  const parity = /զույգ/.test(clean) ? 0 : /կենտ/.test(clean) ? 1 : null;
  const houses: Houses = { exact: new Set(), ranges: [] };
  for (const match of clean.matchAll(HOUSE)) {
    const [, first, last] = match;
    if (last === undefined) {
      houses.exact.add(first);
      continue;
    }
    const [from, to] = [parseInt(first, 10), parseInt(last, 10)];
    if (to >= from && to - from <= 600) houses.ranges.push({ from, to, parity });
    else houses.exact.add(first).add(last);
  }
  return houses;
}

function isListed(houses: Houses, number: string): boolean {
  if (houses.exact.has(number)) return true;
  const base = parseInt(number, 10);
  return houses.ranges.some(
    ({ from, to, parity }) =>
      base >= from && base <= to && (parity === null || base % 2 === parity),
  );
}

/* ---------------------------------------------------------- reading a notice */

/** A piece that goes on with the street before it: "86", "86/7", "47-49", "թիվ 7". */
const CONTINUES = /^(?:թիվ\s*)?\d+[ա-ֆԱ-Ֆ]?(?:[/\-–]\d+[ա-ֆԱ-Ֆ]?)*(?=[\s,]|$)/;
const SEPARATORS = /\s*(?:[,;\n]|\sև\s|\sու\s)\s*/;
/** "ք. Աբովյան", "գ.Չիվա": a town or a village follows. */
const PLACE_SHORT = /^(?:ք|գ)\s*[.․]\s*/i;
const PLACE_WORD = /^(?:քաղաք|գյուղ|բնակավայր|համայնք)/;
/** "բնակավայրերի": the names before it, back to the last street, are all towns or villages. */
const PLACE_WORD_PLURAL = /^(?:քաղաքներ|գյուղեր|բնակավայրեր|համայնքներ)/;

type NoticeStreet = {
  /** The street as the notice names it, with its houses. */
  label: string;
  name: StreetName;
  houses: Houses | null;
  /** Index of the town or village in the place's file; -1: the notice names none. */
  place: number;
};

type Notice = {
  streets: NoticeStreet[];
  /** Towns and villages the notice names without any street. */
  wholePlaces: number[];
};

/** Where a place's name begins among the words, when the words before `end` are that name. */
function placeBefore(
  words: NameWord[],
  end: number,
  places: readonly IndexPlace[],
): [number, number] | null {
  for (let length = Math.min(3, end); length >= 1; length--) {
    const slice = words.slice(end - length, end);
    const found = places.findIndex((place) =>
      place.names.some(
        (name) => name.length === length && name.every((word, i) => sameWord(word, slice[i])),
      ),
    );
    if (found !== -1) return [found, end - length];
  }
  return null;
}

function placeAfter(
  words: NameWord[],
  start: number,
  places: readonly IndexPlace[],
): [number, number] | null {
  for (let length = Math.min(3, words.length - start); length >= 1; length--) {
    const slice = words.slice(start, start + length);
    const found = places.findIndex((place) =>
      place.names.some(
        (name) => name.length === length && name.every((word, i) => sameWord(word, slice[i])),
      ),
    );
    if (found !== -1) return [found, start + length];
  }
  return null;
}

/**
 * The town or village a piece of text names, and the text that is left.
 * A name counts only next to a word that says it is one ("ք.", "քաղաք",
 * "գյուղ" …): many towns share their name with a street.
 */
function takePlace(
  piece: string,
  places: readonly IndexPlace[],
): { place: number; rest: string; plural: boolean } | null {
  if (places.length === 0) return null;
  const raw = piece.split(" ").filter(Boolean);

  const short = PLACE_SHORT.exec(piece);
  if (short) {
    const after = piece.slice(short[0].length).split(" ").filter(Boolean);
    const words = after.map(
      (text) => nameWords(text)[0] ?? { text: "", skeleton: "", initial: false },
    );
    const found = placeAfter(words, 0, places);
    if (found) return { place: found[0], rest: after.slice(found[1]).join(" "), plural: false };
    return null;
  }

  const at = raw.findIndex((word) => PLACE_WORD.test(lower(word)));
  if (at > 0) {
    const words = raw
      .slice(0, at)
      .map((text) => nameWords(text)[0] ?? { text: "", skeleton: "", initial: false });
    const found = placeBefore(words, at, places);
    if (found) {
      return {
        place: found[0],
        rest: raw.slice(at + 1).join(" "),
        plural: PLACE_WORD_PLURAL.test(lower(raw[at])),
      };
    }
  }
  return null;
}

/** The towns and villages a region line names: "Լոռու մարզի Վանաձոր քաղաք" → Վանաձոր. */
function placesOfRegion(region: string, places: readonly IndexPlace[]): number[] {
  const raw = region.split(/[\s,]+/).filter(Boolean);
  // The word before "մարզ" is the province: Ararat is also a town in Ararat.
  const province = raw.findIndex((word) => lower(word).startsWith("մարզ"));
  const words = raw
    .filter((_, index) => index !== province - 1)
    .flatMap((text) => nameWords(text))
    .filter((word) => !startsWithAny(word.text, WHERE_STEMS));

  const found: number[] = [];
  for (let start = 0; start < words.length;) {
    const match = placeAfter(words, start, places);
    if (match) {
      found.push(match[0]);
      start = match[1];
    } else {
      start += 1;
    }
  }
  return [...new Set(found)];
}

function readNotice(
  addresses: string,
  region: string | null,
  index: StreetIndex,
  placeWords: ReadonlySet<string>,
): Notice {
  const fromRegion = region ? placesOfRegion(region, index.places) : [];
  let place = fromRegion.length === 1 ? fromRegion[0] : -1;

  const streets: NoticeStreet[] = [];
  const named = new Set<number>();
  const withStreets = new Set<number>();

  for (const rawPiece of addresses.split(SEPARATORS)) {
    let piece = rawPiece.replace(/\s+/g, " ").trim();
    if (!piece) continue;

    const last = streets.at(-1);
    if (last && CONTINUES.test(piece)) {
      last.label += `, ${piece}`;
      const more = readHouses(piece);
      last.houses ??= { exact: new Set(), ranges: [] };
      more.exact.forEach((number) => last.houses?.exact.add(number));
      last.houses.ranges.push(...more.ranges);
      continue;
    }

    const taken = takePlace(piece, index.places);
    if (taken) {
      if (taken.plural) {
        // "Նոր Կեսարիա, Բերքաշատ, Տանձուտ բնակավայրերի": the names read as streets were villages.
        for (let street = streets.at(-1); street?.name.bare && !street.houses;) {
          const words = street.name.words;
          const found = placeBefore(words, words.length, index.places);
          const lead = found ? words.slice(0, found[1]) : [];
          if (!found || !lead.every((word) => placeWords.has(word.skeleton))) break;
          named.add(found[0]);
          streets.pop();
          street = streets.at(-1);
        }
      }
      place = taken.place;
      named.add(place);
      piece = taken.rest.trim();
      if (!piece) continue;
    }

    // The name ends where the house numbers begin.
    const words = piece.split(" ");
    let cut = words.length;
    for (let i = 1; i < words.length; i++) {
      if (CONTINUES.test(words.slice(i).join(" "))) {
        cut = i;
        break;
      }
    }
    // "Երևան քաղաքի Աջափնյակ վարչական շրջանի Աբելյան": the street begins after the place.
    let from = 0;
    for (let i = 0; i < cut; i++) {
      if (startsWithAny(lower(words[i]), WHERE_STEMS)) from = i + 1;
    }
    if (from >= cut) continue;
    piece = words.slice(from).join(" ");
    const name = streetName(words.slice(from, cut).join(" "));
    name.words = name.words.filter(
      (word) => !placeWords.has(word.skeleton) || name.words.length === 1,
    );
    if (name.words.length === 0 && name.ordinals === "") continue;
    // "Ավան" before the streets of Avan: the place again, not a street.
    const onlyPlace =
      name.bare &&
      name.ordinals === "" &&
      name.words.every((word) => placeWords.has(word.skeleton));
    if (onlyPlace && cut === words.length) continue;

    streets.push({
      label: piece,
      name,
      houses: cut < words.length ? readHouses(words.slice(cut).join(" ")) : null,
      place,
    });
    if (place !== -1) withStreets.add(place);
  }

  if (fromRegion.length === 1) named.add(fromRegion[0]);
  return { streets, wholePlaces: [...named].filter((id) => !withStreets.has(id)) };
}

/* ------------------------------------------------------------- the result */

export type LocatedStreet = {
  /** The street as the notice names it, with its house numbers. */
  label: string;
  lines: Position[][];
  /** The houses of the notice that the map knows. */
  houses: Position[];
  /** The notice names the street without numbers: all of it is affected. */
  whole: boolean;
};

export type LocatedOutage = {
  streets: LocatedStreet[];
  /** Towns and villages: the ones named whole, or the one the streets are in. */
  places: { name: string; at: Position; whole: boolean }[];
  /** How many streets the notice names, found or not. */
  named: number;
  /** A point to show the outage at, and the box around everything found. */
  at: Position | null;
  box: [west: number, south: number, east: number, north: number] | null;
};

const MAX_HOUSES = 400;

/**
 * Looks up everything a notice names in the index of its place: a district
 * of Yerevan, or a province with its towns and villages.
 */
export function locate(
  outage: { addresses: string; region: string | null },
  index: StreetIndex,
): LocatedOutage {
  const provincial = index.places.length > 0;
  const placeWords = new Set(
    (outage.region ? nameWords(outage.region) : [])
      .filter((word) => !startsWithAny(word.text, WHERE_STEMS))
      .map((word) => word.skeleton),
  );
  const notice = readNotice(outage.addresses, outage.region, index, placeWords);

  const located: LocatedStreet[] = [];
  const usedPlaces = new Set<number>();

  for (const street of notice.streets) {
    let streets = index.streets;
    let houses = index.houses;
    if (provincial && street.place !== -1) {
      streets = streets.filter((item) => item.place === street.place);
      houses = houses.filter((item) => item.place === street.place);
    }

    let foundStreets = pick(streets, (item) => item.keys, street.name, placeWords);
    let foundHouses = pick(houses, (item) => [item.key], street.name, placeWords);

    // A province-wide search must end in one town: the same name in two is nobody's.
    if (provincial && street.place === -1) {
      const towns = new Set([...foundStreets, ...foundHouses].map((item) => item.place));
      if (towns.size !== 1) [foundStreets, foundHouses] = [[], []];
    }
    if (foundStreets.length === 0 && foundHouses.length === 0) continue;

    const points: Position[] = [];
    if (street.houses) {
      for (const group of foundHouses) {
        const all = decodeLine(group.points);
        group.numbers.forEach((number, i) => {
          if (street.houses && isListed(street.houses, number) && points.length < MAX_HOUSES) {
            points.push(all[i]);
          }
        });
      }
    }
    const lines = foundStreets.flatMap((item) => item.lines.map(decodeLine));
    if (lines.length === 0 && points.length === 0) continue;

    [...foundStreets, ...foundHouses].forEach((item) => usedPlaces.add(item.place));
    located.push({ label: street.label, lines, houses: points, whole: street.houses === null });
  }

  const places = [
    ...notice.wholePlaces.map((id) => ({ ...index.places[id], whole: true })),
    ...[...usedPlaces]
      .filter((id) => id !== -1 && !notice.wholePlaces.includes(id))
      .map((id) => ({ ...index.places[id], whole: false })),
  ].map(({ name, at, whole }) => ({ name, at, whole }));

  // The box around what was found. Houses say more than the street they are on.
  const marks: Position[] = [];
  for (const street of located) {
    if (street.houses.length > 0) marks.push(...street.houses);
    else marks.push(...street.lines.flat());
  }
  for (const place of places) if (place.whole) marks.push(place.at);

  let box: LocatedOutage["box"] = null;
  if (marks.length > 0) {
    box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [lon, lat] of marks) {
      box[0] = Math.min(box[0], lon);
      box[1] = Math.min(box[1], lat);
      box[2] = Math.max(box[2], lon);
      box[3] = Math.max(box[3], lat);
    }
  }

  return {
    streets: located,
    places,
    named: notice.streets.length,
    at: anchor(located) ?? places[0]?.at ?? null,
    box,
  };
}

/** A point that is on the outage itself: a house, or the middle of its longest line. */
function anchor(streets: readonly LocatedStreet[]): Position | null {
  const withHouses = streets.find((street) => street.houses.length > 0);
  if (withHouses) return withHouses.houses[Math.floor(withHouses.houses.length / 2)];

  let best: Position[] | null = null;
  for (const street of streets) {
    for (const line of street.lines) {
      if (!best || line.length > best.length) best = line;
    }
  }
  return best ? best[Math.floor(best.length / 2)] : null;
}
